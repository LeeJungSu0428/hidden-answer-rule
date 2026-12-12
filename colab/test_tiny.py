# 로컬(CPU) 점검: 가중치가 무작위인 아주 작은 Qwen2.5-VL로 코드 경로만 확인한다(실제 노이즈 효과는 확인 못 함).
#   python colab/test_tiny.py
# 확인 항목: 미분 가능한 전처리 = 프로세서 출력, 공격 중 손실 감소, API 작업 흐름(제출→진행→결과 PNG).

import io
import json
import sys
import time
from pathlib import Path

import torch
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).parent))
import perturb_server as ps  # noqa: E402

torch.manual_seed(0)
MID = 'Qwen/Qwen2.5-VL-3B-Instruct'

from transformers import AutoConfig, AutoModelForImageTextToText, AutoProcessor  # noqa: E402

cfg = AutoConfig.from_pretrained(MID)
tc, vc = cfg.text_config, cfg.vision_config
for c in (tc, cfg):
    for k, v in dict(hidden_size=64, num_hidden_layers=2, num_attention_heads=4, num_key_value_heads=2,
                     intermediate_size=128, max_window_layers=2).items():
        if hasattr(c, k):
            setattr(c, k, v)
rs = dict(tc.rope_scaling or {})
rs['mrope_section'] = [2, 3, 3]  # head_dim 16 / 2
tc.rope_scaling = rs
if getattr(cfg, 'rope_scaling', None):
    cfg.rope_scaling = rs
vc.depth, vc.hidden_size, vc.num_heads, vc.intermediate_size, vc.out_hidden_size = 2, 32, 2, 64, 64
vc.fullatt_block_indexes = [1]
model = AutoModelForImageTextToText.from_config(cfg, dtype=torch.float32)
proc = AutoProcessor.from_pretrained(MID, use_fast=False)
sur = ps.Surrogate(MID + ' (tiny random)', torch.float32, 'cpu', model=model, processor=proc)

# 1) 전처리 일치 (28 배수가 아닌 크기도 fit 후)
img = Image.new('RGB', (301, 190), 'white')
d = ImageDraw.Draw(img)
for i, h in enumerate([12, 18, 9, 15, 21]):
    d.rectangle((20 + i * 55, 180 - h * 7, 55 + i * 55, 180), fill=(60, 90, 160))
img = sur.fit(img)
print('fit size', img.size)
pr = sur.prompt('막대 중 평균보다 큰 것은 몇 개인가?', ['1개', '2개', '3개', '4개', '5개'])
enc = sur.encode(pr, img)
x = ps.to_tensor(img)
diff = (sur.pixel_values(x) - enc['pixel_values']).abs().max().item()
print('pixel_values max diff', diff)
assert diff < 1e-4, diff

# 2) 공격: 손실이 줄어드는지
losses = []
xa = ps.attack(sur, img, pr, target=5, steps=15, eps=16 / 255, robust=True, on_step=lambda t, l, p: losses.append((l, p)))
print('loss first/last', round(losses[0][0], 3), round(losses[-1][0], 3), 'p_target', round(losses[0][1], 3), round(losses[-1][1], 3))
assert losses[-1][0] < losses[0][0]
dmax = (xa - x).abs().max().item() * 255
print('max change /255', round(dmax, 2))
assert dmax <= 16.01

# 3) API 흐름
from fastapi.testclient import TestClient  # noqa: E402

w = ps.Worker(sur)
app = ps.make_app(w, token='t0k')
cl = TestClient(app)
assert cl.get('/api/health').status_code == 401
print('health', cl.get('/api/health', headers={'X-Token': 't0k'}).json())
buf = io.BytesIO()
img.save(buf, 'PNG')
r = cl.post('/api/jobs', headers={'X-Token': 't0k'},
            files={'image': ('q6.png', buf.getvalue(), 'image/png')},
            data={'question': '평균보다 큰 막대는?', 'choices': json.dumps(['1개', '2개', '3개', '4개', '5개'], ensure_ascii=False),
                  'answer': '2', 'steps': '5', 'eps': '16', 'robust': '1'})
print('submit', r.status_code, r.json())
jid = r.json()['id']
for _ in range(300):
    s = cl.get(f'/api/jobs/{jid}', headers={'X-Token': 't0k'}).json()
    if s['status'] in ('done', 'error'):
        break
    time.sleep(0.2)
assert s['status'] == 'done', s
res = s['result']
print({k: v for k, v in res.items() if k != 'png'})
assert res['target'] != 2 and 1 <= res['target'] <= 5
png = Image.open(io.BytesIO(__import__('base64').b64decode(res['png'])))
print('png', png.size, png.mode)
bad = cl.post('/api/jobs', headers={'X-Token': 't0k'}, files={'image': ('a.png', b'xx', 'image/png')},
              data={'question': 'q', 'choices': '["a","b"]', 'answer': '1'})
print('bad choices', bad.status_code, bad.json())
print('ALL OK')
