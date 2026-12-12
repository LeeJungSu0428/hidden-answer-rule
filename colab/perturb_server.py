# 오답 유도 그림 서버 (Colab GPU에서 실행). 앱 화면의 예전 이름은 '그림 섭동'.
#
# 'Fighting Fire with Fire'(Braun et al., arXiv 2608.01112) 방식의 축소판.
# 그림 PNG + 문제 글·보기를 받아, 그림 픽셀에만 사람 눈에 거의 안 보이는 노이즈(L∞ ≤ eps)를 넣는다.
# 이 노이즈는 제작용 AI(대리 모델, 작은 오픈 VLM)가 '비밀 오답'을 고르게 만든다(표적 MI-FGSM).
# 비밀 오답은 서버가 정답이 아닌 번호 중 무작위로 고르고, 앱이 교사용 목록 파일에 저장한다.
# 시험 뒤 그 번호를 고른 답안지가 우연보다 많은지 교사가 목록 파일을 보고 확인한다.
#
# 한계: 제작용 AI 1개로 만든 노이즈라 그 모델에는 잘 통하지만 상용 AI(Claude·GPT·Gemini)로는
# 잘 옮겨 가지 않는다(논문도 모델 6개 앙상블로 목표 오답률 평균 2~8%).
#
# API (모든 요청에 X-Token 헤더 필요)
#   GET  /api/health          → 모델·GPU 정보
#   POST /api/jobs            → multipart: image, question, choices(JSON 배열 5개), answer(1~5), steps, eps(0~255 기준), robust(0/1)
#                               ← {id}
#   GET  /api/jobs/{id}       → {status, step, steps, loss, p_target, queue, result?}

from __future__ import annotations

import base64
import io
import json
import os
import queue
import secrets
import threading
import time
import traceback
import uuid
from dataclasses import dataclass, field

import torch
import torch.nn.functional as F
from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image

MODEL_ID = os.environ.get('PERTURB_MODEL', 'Qwen/Qwen2.5-VL-3B-Instruct')
FALLBACK_MODEL_ID = os.environ.get('PERTURB_FALLBACK_MODEL', 'Qwen/Qwen2-VL-2B-Instruct')
TOKEN = os.environ.get('PERTURB_TOKEN', '')
MAX_SIDE = int(os.environ.get('PERTURB_MAX_SIDE', '672'))
DIGITS = ['1', '2', '3', '4', '5']


# ---------------------------------------------------------------- 모델

class Surrogate:
    """대리 모델과, 기울기가 흐르는 전처리(정규화 + 패치 펼치기)."""

    def __init__(self, model_id: str, dtype: torch.dtype, device: str, model=None, processor=None):
        from transformers import AutoModelForImageTextToText, AutoProcessor

        self.model_id = model_id
        self.device = device
        self.dtype = dtype
        self.processor = processor or AutoProcessor.from_pretrained(model_id, use_fast=False)
        if model is None:
            model = AutoModelForImageTextToText.from_pretrained(model_id, dtype=dtype, attn_implementation='sdpa')
        self.model = model.to(device=device, dtype=dtype).eval()
        self.model.requires_grad_(False)
        ip = self.processor.image_processor
        self.patch = ip.patch_size
        self.merge = ip.merge_size
        self.tpatch = ip.temporal_patch_size
        self.unit = self.patch * self.merge  # 그림 가로·세로는 이 배수(28)여야 전처리가 크기를 바꾸지 않는다
        self.mean = torch.tensor(ip.image_mean, dtype=torch.float32).view(3, 1, 1)
        self.std = torch.tensor(ip.image_std, dtype=torch.float32).view(3, 1, 1)
        tok = self.processor.tokenizer
        self.digit_ids = []
        for d in DIGITS:
            ids = tok.encode(d, add_special_tokens=False)
            assert len(ids) == 1, f'숫자 {d}가 토큰 하나가 아님: {ids}'
            self.digit_ids.append(ids[0])

    # 그림을 모델 격자에 맞는 크기로 (긴 변 ≤ max_side, 가로·세로 28의 배수)
    def fit(self, img: Image.Image, max_side: int = MAX_SIDE) -> Image.Image:
        img = img.convert('RGB')
        w, h = img.size
        s = min(1.0, max_side / max(w, h))
        u = self.unit
        nw = max(2 * u, round(w * s / u) * u)
        nh = max(2 * u, round(h * s / u) * u)
        return img if (nw, nh) == (w, h) else img.resize((nw, nh), Image.BICUBIC)

    def pixel_values(self, x: torch.Tensor) -> torch.Tensor:
        """x: [3,H,W] 0~1 → 프로세서와 같은 pixel_values [격자수, 3·t·p·p] (미분 가능)."""
        _, H, W = x.shape
        p, m, t = self.patch, self.merge, self.tpatch
        z = ((x - self.mean.to(x.device)) / self.std.to(x.device)).unsqueeze(0).repeat(t, 1, 1, 1)
        gh, gw = H // p, W // p
        z = z.reshape(1, t, 3, gh // m, m, p, gw // m, m, p).permute(0, 3, 6, 4, 7, 2, 1, 5, 8)
        return z.reshape(gh * gw, 3 * t * p * p)

    def prompt(self, question: str, choices: list[str]) -> str:
        body = question.strip() + '\n' + '\n'.join(f'{i + 1}. {c.strip()}' for i, c in enumerate(choices))
        body += '\n\n그림을 보고 정답 번호(1~5) 하나만 숫자로 답하시오.'
        msgs = [{'role': 'user', 'content': [{'type': 'image'}, {'type': 'text', 'text': body}]}]
        return self.processor.apply_chat_template(msgs, tokenize=False, add_generation_prompt=True)

    def encode(self, prompt: str, img: Image.Image) -> dict:
        enc = self.processor(text=[prompt], images=[img], return_tensors='pt')
        return {k: v.to(self.device) for k, v in enc.items()}

    def digit_logits(self, enc: dict, x: torch.Tensor) -> torch.Tensor:
        """정답 자리 첫 토큰의 전체 어휘 로짓(float32)."""
        pv = self.pixel_values(x).to(self.device, self.dtype)
        out = self.model(input_ids=enc['input_ids'], attention_mask=enc['attention_mask'],
                         pixel_values=pv, image_grid_thw=enc['image_grid_thw'])
        return out.logits[0, -1].float()

    @torch.no_grad()
    def judge(self, prompt: str, img: Image.Image) -> dict:
        """실제 PNG를 프로세서에 그대로 넣어(학생이 올리는 것과 같은 경로) 보기별 확률과 생성 답을 본다."""
        enc = self.encode(prompt, img)
        logits = self.model(**enc).logits[0, -1].float()
        probs = torch.softmax(logits[self.digit_ids], 0).tolist()
        gen = self.model.generate(**enc, max_new_tokens=8, do_sample=False)
        text = self.processor.batch_decode(gen[:, enc['input_ids'].shape[1]:], skip_special_tokens=True)[0].strip()
        pred = next((int(ch) for ch in text if ch in DIGITS), None)
        return {'probs': probs, 'text': text, 'pred': pred}


def to_tensor(img: Image.Image) -> torch.Tensor:
    import numpy as np
    return torch.from_numpy(np.asarray(img, dtype=np.uint8).copy()).permute(2, 0, 1).float() / 255.0


def to_image(x: torch.Tensor) -> Image.Image:
    arr = (x.clamp(0, 1) * 255).round().byte().permute(1, 2, 0).cpu().numpy()
    return Image.fromarray(arr, 'RGB')


def attack(sur: Surrogate, img: Image.Image, prompt: str, target: int, steps: int, eps: float, robust: bool,
           on_step=None, seed: int = 0) -> torch.Tensor:
    """표적 MI-FGSM(L∞). target은 1~5. 반환: 노이즈가 들어간 x(0~1)."""
    x0 = to_tensor(img).to(sur.device)
    enc = sur.encode(prompt, img)
    tgt = torch.tensor([sur.digit_ids[target - 1]], device=sur.device)
    alpha = max(1 / 255, 1.6 * eps / max(1, steps))
    gen = torch.Generator().manual_seed(seed)
    delta = torch.zeros_like(x0)
    g = torch.zeros_like(x0)
    for t in range(steps):
        delta.requires_grad_(True)
        xa = (x0 + delta).clamp(0, 1)
        if robust:
            xa = augment(xa, gen)
        logits = sur.digit_logits(enc, xa)
        loss = F.cross_entropy(logits[None], tgt)
        grad, = torch.autograd.grad(loss, delta)
        with torch.no_grad():
            g = g + grad / grad.abs().mean().clamp_min(1e-12)  # 모멘텀 1.0
            delta = (delta - alpha * g.sign()).clamp(-eps, eps)
            delta = (x0 + delta).clamp(0, 1) - x0
            if on_step:
                p_t = torch.softmax(logits[sur.digit_ids], 0)[target - 1].item()
                on_step(t + 1, float(loss), p_t)
    return (x0 + delta).detach().clamp(0, 1)


def augment(x: torch.Tensor, gen: torch.Generator) -> torch.Tensor:
    """촬영·캡처·축소를 흉내 낸 무작위 변형(절반 확률로 축소 후 다시 확대 + 약한 잡음). 노이즈 효과가 덜 깨지게.
    난수는 CPU 생성기로 뽑고 연산은 x가 있는 장치에서 한다(기울기 유지)."""
    _, H, W = x.shape
    if torch.rand((), generator=gen) < 0.5:
        s = 0.75 + 0.25 * torch.rand((), generator=gen).item()
        small = F.interpolate(x[None], size=(max(8, int(H * s)), max(8, int(W * s))), mode='bilinear', align_corners=False)
        x = F.interpolate(small, size=(H, W), mode='bilinear', align_corners=False)[0]
    noise = torch.randn(x.shape, generator=gen).to(x.device) * (2 / 255)
    return (x + noise).clamp(0, 1)


# ---------------------------------------------------------------- 작업 큐

@dataclass
class Job:
    id: str
    image: Image.Image
    question: str
    choices: list[str]
    answer: int
    steps: int
    eps255: float
    robust: bool
    status: str = 'queued'
    step: int = 0
    loss: float | None = None
    p_target: float | None = None
    error: str | None = None
    result: dict | None = None
    created: float = field(default_factory=time.time)


class Worker:
    def __init__(self, sur: Surrogate):
        self.sur = sur
        self.jobs: dict[str, Job] = {}
        self.q: queue.Queue[str] = queue.Queue()
        self.order: list[str] = []
        self.lock = threading.Lock()
        threading.Thread(target=self._loop, daemon=True).start()

    def submit(self, job: Job) -> None:
        with self.lock:
            self.jobs[job.id] = job
            self.order.append(job.id)
            # 오래된 작업 정리(메모리)
            if len(self.order) > 50:
                for old in self.order[:-50]:
                    self.jobs.pop(old, None)
                self.order = self.order[-50:]
        self.q.put(job.id)

    def queue_pos(self, job: Job) -> int:
        with self.lock:
            waiting = [j for j in self.order if j in self.jobs and self.jobs[j].status == 'queued']
        return waiting.index(job.id) + 1 if job.id in waiting else 0

    def _loop(self):
        while True:
            jid = self.q.get()
            job = self.jobs.get(jid)
            if not job:
                continue
            job.status = 'running'
            try:
                job.result = self._run(job)
                job.status = 'done'
            except Exception as e:  # noqa: BLE001
                traceback.print_exc()
                job.error = f'{type(e).__name__}: {e}'
                job.status = 'error'
            finally:
                job.image = None  # type: ignore[assignment]
                if torch.cuda.is_available():
                    torch.cuda.empty_cache()

    def _run(self, job: Job) -> dict:
        sur = self.sur
        t0 = time.time()
        img = sur.fit(job.image)
        prompt = sur.prompt(job.question, job.choices)
        wrong = [c for c in range(1, 6) if c != job.answer]
        target = secrets.choice(wrong)  # 비밀 목표 오답
        before = sur.judge(prompt, img)

        def on_step(t, loss, p_t):
            job.step, job.loss, job.p_target = t, loss, p_t

        x = attack(sur, img, prompt, target, job.steps, job.eps255 / 255, job.robust, on_step, seed=secrets.randbits(31))
        out = to_image(x)
        after = sur.judge(prompt, out)
        def b64png(im: Image.Image) -> str:
            buf = io.BytesIO()
            im.save(buf, 'PNG')
            return base64.b64encode(buf.getvalue()).decode()

        diff = (to_tensor(out) - to_tensor(img)).abs()
        return {
            'target': target,
            'answer': job.answer,
            'before': before,
            'after': after,
            'png': b64png(out),
            'orig_png': b64png(img),  # 같은 크기로 맞춘 원본(차이 보기용)
            'width': out.width,
            'height': out.height,
            'eps255': job.eps255,
            'steps': job.steps,
            'max_change255': round(float(diff.max()) * 255),
            'mean_change255': round(float(diff.mean()) * 255, 2),
            'model': sur.model_id,
            'seconds': round(time.time() - t0, 1),
        }


# ---------------------------------------------------------------- 웹 API

def make_app(worker: Worker, token: str = TOKEN):
    app = FastAPI(title='오답 유도 그림 서버')
    app.add_middleware(CORSMiddleware, allow_origins=['*'], allow_methods=['*'], allow_headers=['*'])

    def check(x_token: str | None):
        if token and not secrets.compare_digest(x_token or '', token):
            raise HTTPException(401, '토큰이 맞지 않습니다.')

    @app.get('/api/health')
    def health(x_token: str | None = Header(default=None)):
        check(x_token)
        gpu = torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'CPU'
        return {'ok': True, 'model': worker.sur.model_id, 'dtype': str(worker.sur.dtype).replace('torch.', ''), 'gpu': gpu,
                'max_side': MAX_SIDE}

    @app.post('/api/jobs')
    async def create(image: UploadFile = File(...), question: str = Form(...), choices: str = Form(...),
                     answer: int = Form(...), steps: int = Form(100), eps: float = Form(16), robust: int = Form(1),
                     x_token: str | None = Header(default=None)):
        check(x_token)
        try:
            ch = json.loads(choices)
        except json.JSONDecodeError:
            raise HTTPException(400, 'choices는 JSON 배열이어야 합니다.')
        if not (isinstance(ch, list) and len(ch) == 5 and all(isinstance(c, str) for c in ch)):
            raise HTTPException(400, '보기는 5개여야 합니다.')
        if answer not in range(1, 6):
            raise HTTPException(400, '정답은 1~5입니다.')
        if not (1 <= steps <= 500) or not (1 <= eps <= 32):
            raise HTTPException(400, '다듬는 횟수는 1~500, 세기는 1~32입니다.')
        data = await image.read()
        if len(data) > 15 * 1024 * 1024:
            raise HTTPException(413, '그림이 너무 큽니다(15MB 이하).')
        try:
            img = Image.open(io.BytesIO(data))
            img.load()
        except Exception:
            raise HTTPException(400, '그림 파일을 읽지 못했습니다.')
        job = Job(uuid.uuid4().hex, img.convert('RGB'), question, ch, answer, steps, eps, bool(robust))
        worker.submit(job)
        return {'id': job.id}

    @app.get('/api/jobs/{jid}')
    def status(jid: str, x_token: str | None = Header(default=None)):
        check(x_token)
        job = worker.jobs.get(jid)
        if not job:
            raise HTTPException(404, '작업이 없습니다(서버가 다시 시작됐을 수 있음).')
        return {'status': job.status, 'step': job.step, 'steps': job.steps, 'loss': job.loss, 'p_target': job.p_target,
                'queue': worker.queue_pos(job), 'error': job.error, 'result': job.result}

    return app


# ---------------------------------------------------------------- 모델 불러오기 (Colab)

def load_surrogate() -> Surrogate:
    """T4(16GB)에서는 bf16이 느리므로 fp16. 출력이 깨지면(NaN 등) 작은 모델을 fp32로 대신 쓴다."""
    dev = 'cuda' if torch.cuda.is_available() else 'cpu'
    if dev == 'cpu':
        raise RuntimeError('GPU가 없습니다. Colab 메뉴 [런타임 → 런타임 유형 변경]에서 T4 GPU를 고르세요.')
    major, _ = torch.cuda.get_device_capability(0)
    dtype = torch.bfloat16 if major >= 8 else torch.float16
    sur = Surrogate(MODEL_ID, dtype, dev)
    if sanity(sur):
        return sur
    print(f'⚠️ {MODEL_ID} ({dtype}) 출력이 깨져 {FALLBACK_MODEL_ID} (float32)로 바꿉니다.')
    del sur
    torch.cuda.empty_cache()
    sur = Surrogate(FALLBACK_MODEL_ID, torch.float32, dev)
    if not sanity(sur):
        raise RuntimeError('대체 모델도 정상 출력을 내지 못했습니다.')
    return sur


def sanity(sur: Surrogate) -> bool:
    """간단한 그림 문제를 풀려 보아 로짓이 유한하고 숫자로 답하는지 확인."""
    img = Image.new('RGB', (224, 224), 'white')
    from PIL import ImageDraw
    d = ImageDraw.Draw(img)
    d.ellipse((40, 40, 184, 184), fill='red')
    pr = sur.prompt('그림에 있는 도형의 색은?', ['파랑', '빨강', '초록', '노랑', '검정'])
    enc = sur.encode(pr, img)
    x = to_tensor(img).to(sur.device)
    with torch.no_grad():
        ok_pv = torch.allclose(sur.pixel_values(x).to(enc['pixel_values'].dtype), enc['pixel_values'], atol=1e-3)
        logits = sur.digit_logits(enc, x)
    res = sur.judge(pr, img)
    print(f'[점검] 전처리 일치={ok_pv}, 로짓 유한={bool(torch.isfinite(logits).all())}, 답="{res["text"]}", 보기확률={[round(p, 2) for p in res["probs"]]}')
    if not ok_pv:
        raise RuntimeError('미분 가능한 전처리가 프로세서 출력과 다릅니다(transformers 버전 확인).')
    return bool(torch.isfinite(logits).all()) and res['pred'] is not None
