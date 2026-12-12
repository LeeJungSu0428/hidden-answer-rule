# perturb_server.py를 그대로 넣어 Colab 노트북(오답유도그림_서버.ipynb)을 만든다. 서버 코드를 고치면 다시 실행.
#   python colab/make_notebook.py
import json
from pathlib import Path

here = Path(__file__).parent
server = (here / 'perturb_server.py').read_text(encoding='utf-8')


def md(text):
    return {'cell_type': 'markdown', 'metadata': {}, 'source': text.strip('\n').splitlines(keepends=True)}


def code(text):
    return {'cell_type': 'code', 'metadata': {}, 'execution_count': None, 'outputs': [],
            'source': text.strip('\n').splitlines(keepends=True)}


cells = [
    md('''
# 오답 유도 그림 서버 (숨은 답안 표기 규칙 앱용)

그림 문항의 그림(PNG)에 사람 눈에는 거의 안 보이는 노이즈를 넣어, AI가 미리 몰래 정해 둔 오답(**비밀 오답**)을 고르게 만드는 서버입니다.
(연구 'Fighting Fire with Fire', Braun 외 2026을 작게 줄인 판: 작은 공개 AI 1개로 노이즈를 만들고, 픽셀 밝기는 0~255 중 최대 16까지만 바꿈)

**쓰는 법**
1. 메뉴 **[런타임 → 런타임 유형 변경]** 에서 **T4 GPU**를 고릅니다.
2. **[런타임 → 모두 실행]** 을 누릅니다. AI 모델을 내려받는 데 몇 분 걸립니다.
3. 맨 아래 칸에 나오는 **서버 주소**와 **토큰(접속 암호)** 을 앱의 ‘오답 유도 그림’ 화면에 붙여 넣고 ‘연결 확인’을 누릅니다.

**알아 둘 점**
- 이 Colab 창(브라우저 탭)이 켜져 있는 동안만 주소가 작동합니다. 다시 실행하면 주소와 토큰이 바뀝니다.
- 무료 Colab은 한동안 쓰지 않으면 연결이 끊깁니다. 끊기면 다시 [모두 실행]하세요.
- 작은 AI 하나로 만든 노이즈라 그 AI에게는 잘 통하지만, Claude·ChatGPT·Gemini 같은 실제 AI 서비스에는 잘 통하지 않을 수 있습니다.
'''),
    md('## 1. GPU 확인'),
    code('''
!nvidia-smi --query-gpu=name,memory.total --format=csv
'''),
    md('## 2. 필요한 프로그램 설치 (앱을 만들 때 확인한 버전으로 고정)'),
    code('''
!pip -q install "transformers==4.57.6" "fastapi==0.115.*" uvicorn python-multipart
'''),
    md('## 3. 서버 코드'),
    code('%%writefile perturb_server.py\n' + server),
    md('## 4. 제작용 AI 불러오기\n\n노이즈를 만들 때 기준으로 삼는 작은 공개 AI(Qwen2.5-VL-3B)를 불러옵니다. 점검 줄에 `전처리 일치=True`가 나오면 정상입니다. T4에서 결과가 깨지면 자동으로 Qwen2-VL-2B로 바꿉니다.'),
    code('''
import os, secrets, importlib
import perturb_server as ps
importlib.reload(ps)
TOKEN = secrets.token_urlsafe(9)
sur = ps.load_surrogate()
worker = ps.Worker(sur)
app = ps.make_app(worker, TOKEN)
print('준비됨:', sur.model_id, sur.dtype)
'''),
    md('## 5. 서버 켜고 접속 주소 만들기 (Cloudflare 임시 주소, 가입 필요 없음)'),
    code('''
import re, subprocess, threading, time, urllib.request, json
import uvicorn

server = uvicorn.Server(uvicorn.Config(app, host='127.0.0.1', port=8000, log_level='warning'))
threading.Thread(target=server.run, daemon=True).start()
time.sleep(2)

!wget -q -O cloudflared https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 && chmod +x cloudflared
tunnel = subprocess.Popen(['./cloudflared', 'tunnel', '--url', 'http://127.0.0.1:8000', '--no-autoupdate'],
                          stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
URL = None
t0 = time.time()
while time.time() - t0 < 90:
    line = tunnel.stdout.readline()
    m = re.search(r'https://[a-z0-9-]+\\.trycloudflare\\.com', line or '')
    if m:
        URL = m.group(0)
        break
# 터널 로그를 계속 비워 줘야 멈추지 않는다
threading.Thread(target=lambda: [None for _ in tunnel.stdout], daemon=True).start()
if not URL:
    raise RuntimeError('터널 주소를 받지 못했습니다. 이 칸을 다시 실행하세요.')

# 공개 주소가 실제로 열렸는지 확인(처음 몇 초는 DNS가 늦을 수 있음)
for i in range(20):
    try:
        req = urllib.request.Request(URL + '/api/health', headers={'X-Token': TOKEN})
        print('연결 확인:', json.loads(urllib.request.urlopen(req, timeout=10).read()))
        break
    except Exception as e:
        time.sleep(3)
else:
    print('⚠️ 공개 주소 확인이 늦습니다. 잠시 뒤 앱에서 연결 확인을 눌러 보세요.')

print()
print('=' * 60)
print('서버 주소 :', URL)
print('토큰      :', TOKEN)
print('=' * 60)
print('앱의 [오답 유도 그림] 화면에 위 두 값을 붙여 넣으세요. 이 탭을 닫으면 서버가 꺼집니다.')
'''),
    md('''
## (선택) 노트북 안에서 바로 시험하기

앱 없이 그림 한 장을 올려 결과를 보려면 아래 칸을 실행하세요. 문제 글·보기·정답은 직접 고쳐 넣습니다.
'''),
    code('''
from google.colab import files
from PIL import Image
import io
up = files.upload()
name, data = next(iter(up.items()))
QUESTION = '다음은 어느 학교 다섯 반의 한 달 독서량을 나타낸 막대그래프이다. 한 달 독서량이 다섯 반의 평균보다 많은 반은 몇 개인가?'
CHOICES = ['1개', '2개', '3개', '4개', '5개']
ANSWER = 2
job = ps.Job('local-' + secrets.token_hex(4), Image.open(io.BytesIO(data)).convert('RGB'), QUESTION, CHOICES, ANSWER, 100, 16, True)
res = worker._run(job)
print('비밀 오답:', res['target'], '| 노이즈 넣기 전 답:', res['before']['pred'], '→ 넣은 뒤 답:', res['after']['pred'], '|', res['seconds'], '초')
import base64
out = name.rsplit('.', 1)[0] + '_오답유도.png'
open(out, 'wb').write(base64.b64decode(res['png']))
files.download(out)
'''),
]

nb = {
    'cells': cells,
    'metadata': {
        'accelerator': 'GPU',
        'colab': {'gpuType': 'T4', 'provenance': []},
        'kernelspec': {'display_name': 'Python 3', 'name': 'python3'},
        'language_info': {'name': 'python'},
    },
    'nbformat': 4,
    'nbformat_minor': 0,
}
out = here / '오답유도그림_서버.ipynb'
out.write_text(json.dumps(nb, ensure_ascii=False, indent=1), encoding='utf-8')
print('저장:', out)
