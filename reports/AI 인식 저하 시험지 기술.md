# 종이·PDF 시험지로는 최신 AI를 막을 수 없다

사람은 평소처럼 읽고 ChatGPT·Gemini·Claude 같은 최신 AI만 못 읽게 하는 시험지 기술이 있는지, 2026년 12월까지 나온 연구를 조사한 보고서입니다. (예전 제목: 정적 시험지로는 최신 MLLM을 막을 수 없다)

## 한눈에 보기

- 사람은 정상적으로 읽고 최신 AI의 읽기와 풀이만 막는 시험지는, 확인한 연구 중 **종이나 일반 이미지·PDF로 성공한 사례가 없다**.
- 2018~2023년의 '글자 인식 방해' 연구(Song & Shmatikov, FAWA, RTC, UDUP, ProTegO, Boucher 등)는 Tesseract 같은 **옛 글자 인식 프로그램(OCR)만 속였다**. 저자들이 최신 AI로 다시 확인한 사례는 찾지 못했다.
- 최신 AI를 겨냥해 계산한 속임 노이즈도 글자 읽기에서는 잘 통하지 않았다. 노이즈 세기 8/255로 정해 둔 오답을 말하게 한 비율은 GPT 계열 약 25%, Claude 계열 4~5%였다(Omni-Attack, 2차 자료 수치).
- "사람 95% 이상, AI 거의 0% 또는 찍기 수준"을 원문 수치로 보인 것은 **글자를 점의 움직임으로만 보여 주는 영상**(SpookyBench, MVCAP)뿐이다. 이 방식은 1초에 20장 이상 재생하는 전용 화면이 필요하고, 단어나 4글자 정도만 담으며, 휴대폰 촬영에도 버티는지는 확인되지 않았다.
- 멈춰 있는 착시 글자는 그림을 작게 줄이거나 살짝 흐리게 하는 것만으로 41.9~100%가 다시 읽혔다.
- 그래서 이 조사에서 세운 여섯 조건(4장)을 한꺼번에 만족한 연구는 **없다**.
- 우리 팀이 직접 해 본 네 가지 실패도 연구 결과와 정확히 맞는다. 사람 눈이 시간에 걸쳐 합쳐 읽는 신호는 비슷한 노출 시간의 카메라도 합쳐서 찍는다. 무작위로 넣은 미세한 변형은 다시 찍기, 크기 조절, AI의 문맥 짐작 앞에서 사라진다.
- 2026년 연구 흐름은 **'AI가 못 풀게'에서 'AI로 풀면 들키게'로** 옮겨 가고 있다. Fighting Fire with Fire는 AI 정답률을 90% 이상 그대로 둔 채, 20문항 과제에서 AI 답을 베낀 학생을 통계로 가려냈다. 이것은 우리 앱의 방향(숨은 규칙으로 AI가 쓴 답에 흔적 남기기)에 직접적인 학술 근거가 된다.

## 이 보고서를 읽는 법

### 자주 나오는 말

| 이 보고서의 말 | 뜻 | 원래 학술 용어 |
|---|---|---|
| 최신 AI | 글과 그림을 함께 읽는 AI. ChatGPT, Gemini, Claude, Qwen-VL 등 | 멀티모달 대형언어모델(MLLM), VLM |
| 실제 AI 서비스 | 회사가 서비스하는 AI(GPT, Claude, Gemini 등) | 상용 MLLM |
| 공개 AI | 누구나 내려받아 돌릴 수 있는 AI(Qwen, Gemma 등) | 오픈웨이트·오픈소스 모델 |
| 옛 OCR | 그림 속 글자를 문자로 바꾸는 예전 방식 프로그램. Tesseract, CRNN, TrOCR, 상용 OCR API 등 | Classical OCR |
| 속임 노이즈 | AI가 틀리게 보도록 계산해서 넣은, 사람 눈엔 잘 안 띄는 노이즈 | 적대적 섭동(adversarial perturbation) |
| 노이즈 세기 8/255 | 픽셀 밝기(0~255)를 최대 8만큼만 바꿈. 숫자가 클수록 눈에 띔 | ε(엡실론), L∞ |
| 속임 성공률 | AI가 노린 대로 틀린 비율 | ASR(attack success rate) |
| 정해 둔 오답으로 유도 | 그냥 틀리게가 아니라 미리 고른 특정 답을 말하게 함 | targeted attack |
| 제작용 AI | 속임 노이즈를 만들 때 기준으로 삼는 AI | 대리 모델(surrogate) |
| 다른 AI에도 통함 | 제작용 AI로 만든 노이즈가 다른 AI도 속임 | 전이(transfer) |
| 내부를 보고 만든 공격 / 모른 채 만든 공격 | AI 내부 계산을 들여다보며 만든 공격 / 입력과 출력만 보고 만든 공격 | white-box / black-box |
| 문맥 짐작 | 일부 글자가 깨져도 앞뒤 문맥으로 원래 글을 맞히는 AI의 능력 | 언어 prior |
| 줄이기·흐리기 | 그림을 작게 줄이거나 살짝 흐리게 해 자잘한 무늬를 지우는 처리 | 다운스케일, 저역통과 필터 |
| 움직임으로만 보이는 글자 | 멈춘 화면 한 장은 모래알 같은 점뿐이고, 점들이 움직일 때만 글자가 드러나는 영상 | motion-defined 텍스트 |
| 움직임 계산 | 영상에서 점들이 어느 쪽으로 움직이는지 계산하는 기법 | optical flow |
| 화면 한 장 | 화면이 1초에 수십~수백 번 바꿔 그리는 그림 하나 | 프레임, 서브프레임 |
| 사람 확인 퀴즈 | 웹사이트가 사람인지 확인하려고 내는 일그러진 글자·그림 문제 | CAPTCHA |
| 잘못 의심할 확률 | AI를 안 쓴 정직한 학생을 AI 사용자로 잘못 가려낼 확률 | 오탐률, Type-I error |
| 찾아낼 확률 | AI 답을 베낀 학생을 실제로 가려낼 확률 | 검정력 |
| 글자 오류율 / 완전 일치 | 읽은 글자 중 틀린 비율 / 문장을 통째로 정확히 읽은 비율 | CER / exact match |
| 추가 학습 | 이미 만든 AI를 특정 과제 자료로 더 학습시키는 것 | fine-tuning |
| 웹 접근성 지침 | 장애가 있어도 웹을 쓸 수 있게 W3C가 정한 기준 | WCAG |

### 출처 표시

문장 끝의 표시는 근거가 어디까지 확인됐는지를 뜻한다. 원래 조사 노트의 표시를 그대로 옮겼다.

- **[옛 OCR]**: 옛 글자 인식 프로그램에서만 확인된 결과
- **[최신 AI]**: GPT·Claude·Gemini·Qwen-VL 같은 최신 AI에서 확인된 결과
- **[원문 확인]**: 논문 원문을 직접 열어 확인한 수치
- **[2차 자료]**: 다른 사람이 정리한 요약에서만 확인한 수치
- **[검색 요약]**: 검색 결과 요약 수준으로만 확인
- **[수치 미확인]**: 원문의 수치를 확인하지 못함
- **[철회 논문]**: arXiv에서 철회된 논문
- **[회사 주장]·[제작자 주장]·[언론 보도]**: 출처의 성격
- **[심사 전 논문]**: 학회·학술지 심사를 아직 거치지 않은 논문(프리프린트)
- **(해석)**: 실험 결과가 아니라 여러 연구를 보고 내린 판단

숨은 지시문으로 AI에게 "풀지 마라"고 시키는 방법(프롬프트 인젝션)은 조사에서 뺐다. 그림 노이즈로 AI를 정해 둔 오답으로 이끄는 연구는 넣었다.

## 1. 아홉 개 연구 분야 가운데, 실제 AI 서비스를 직접 시험한 연구는 2025년 이후 몇 편뿐이다

조사한 아홉 분야는 크게 두 가지 기준으로 정리된다. 첫째는 **무엇을 속이려 했나**다. 옛 OCR에서 시작해 공개 AI를 거쳐 실제 AI 서비스로 옮겨 왔다. 둘째는 **무엇을 바꿨나**다. 픽셀에 노이즈를 넣는 방식에서 글꼴·표현을 바꾸는 방식으로, 다시 시간과 사람의 보는 방식을 이용하는 방식으로 옮겨 왔다. 2018~2023년 연구는 대부분 "옛 OCR + 픽셀 노이즈"에 몰려 있다. 실제 AI 서비스를 상대로 "사람은 읽고 AI는 못 읽는 글자"를 잰 연구는 2025년 이후 몇 편뿐이다: ACIVS 2025, IllusionCAPTCHA, SpookyBench, MVCAP, IlluChar([ACIVS 2025 PDF](https://openrepository.aut.ac.nz/bitstreams/98926a6a-4bcc-4abb-aabc-9592ad5ec666/download); [IllusionCAPTCHA](https://arxiv.org/html/2502.05461v2); [SpookyBench](https://arxiv.org/html/2505.24867v1); [MVCAP](https://arxiv.org/html/2609.27461v2); [SMSP/IlluChar](https://arxiv.org/html/2603.23118v1)). 최신 AI에 효과가 있었던 경우에도 공통점이 있다. 미세한 노이즈가 아니라 큰 구조 변화였다. 캡처 한 장에서 정보를 아예 지우거나(커서 주변만 선명하게 보여 주기), 멀리서 크게 봐야 보이는 형태나 움직임에만 숨겼다.

| 연구 분야 | 핵심 생각 | 대표 연구 | 어디서 확인됐나 |
|---|---|---|---|
| 글자 인식기 속이기 | 인식기 내부 계산을 이용해 글자 그림에 노이즈를 넣어 잘못 읽게 함 | Song & Shmatikov 2018, Xu et al. CVPR 2020, FAWA 2020, Counterfeit Answers 2025, WASP 2026, Sun et al. 2026 | 옛 OCR, 공개 문서 AI. 실제 AI 서비스는 없음 |
| 글자 추출 막기(방어용) | 배경이나 워터마크에 노이즈를 넣어 OCR이 글자를 못 뽑게 함 | UDUP·ProTegO (ACM MM 2023), AIRRI 2026, ZXX 2012 | 옛 OCR, 상용 OCR API, 휴대폰 내장 OCR |
| 사람만 읽는 글자 | 사람만의 보는 방식(주의 옮기기, 조각을 묶어 보는 능력)이 있어야 읽히는 표시 | ACIVS 2025, Visible Yet Unreadable [철회 논문], Decoy/Ghost Font [제작자 주장] | 최신 AI (적은 표본) |
| 글꼴 바꿔 속이기 | 글꼴, 글자 모양, 유니코드 결합 문자를 변형 | Boucher et al. 2023/2025, ACIVS의 OCR 방해 글꼴 | TrOCR [옛 OCR]. ACIVS만 [최신 AI] |
| 글자 표현 바꿔 숨기기 | 글자를 나타내는 방식을 바꿔 읽기나 해석을 막음 | SmuggleBench (ACL 2026), OCR-Robust 2026, KOTOX(한국어, 텍스트 수준) | 최신 AI |
| AI가 못 푸는 사람 확인 퀴즈 | 사람은 풀고 AI는 못 푸는 그림 과제 | IllusionCAPTCHA (WWW 2025), MVCAP (ACM MM 2026), GestaltBench, MCA-Bench, Open CaptchaWorld, COGNITION | 최신 AI, 화면을 조작하는 AI 에이전트 |
| 최신 AI 속이는 노이즈 | 공개 AI 여러 개(CLIP 계열)를 제작용 AI로 써서 만든 노이즈를 실제 AI 서비스에 통하게 함 | Attack-Bard 2023, M-Attack (NeurIPS 2025), FOA 2025, Omni-Attack (CVPR 2026), Hu et al. 2025 | 최신 AI (디지털 파일 입력만) |
| 캡처·촬영 막는 문서 | 캡처·촬영 단계에서 읽기를 막는 표시·인쇄 기법 | Temporal Pixel Masking (IEEE Access 2026), ProTegO, Kaleido·LiShield(영상) | 주로 옛 OCR, 공개 AI 간단 시험 1건 |
| 교육 현장의 AI 부정행위 대응 | 과제·시험을 AI 부정행위로부터 지키거나 찾아냄 | Fighting Fire with Fire 2026, Salim et al. 2024, AIRRI 2026, Urbanski & Peters (CSEDU 2025) | 최신 AI(FFwF), 글 AI(Salim), 옛 OCR(AIRRI) |

## 2. 앞선 연구: 옛 OCR은 쉽게 속았지만, 최신 AI에는 '정보가 아예 없을 때'만 통했다

### 2-1. 옛 OCR 속이기는 특정 프로그램에서만 강했고, 다른 인식기에는 통하지 않았다

처음 시작한 연구는 Song & Shmatikov(코넬대, arXiv 1802.05385, 2018)다 **[옛 OCR]**. Tesseract 4.0의 내부를 들여다보며 공격해, 단어를 반대말로 읽게 만들었다. 글꼴 16개에서 노린 대로 읽게 한 비율은 **79.17%(Courier)~96.67%(Arial Bold)**였다. 인쇄한 뒤 스캔해도 효과가 남은 예시는 **단 1건**이었고, 그마저 노이즈를 디지털 때보다 약 5배(L2 14.3) 키워야 했다. 저자들은 다른 버전의 Tesseract나 GOCR에는 통하지 않았고, OCRopus는 흑백 변환 과정에서 노이즈가 대부분 지워진다고 밝혔다. 사람이 읽기 쉬운지도 평가하지 않았다([ar5iv](https://ar5iv.labs.arxiv.org/html/1802.05385)).

같은 계열의 후속 연구도 모두 특정 인식기에 맞춘 결과다. Xu et al.(CVPR 2020)은 장면 속 글자 인식 AI 5종과 Baidu OCR을 공격했지만, 표의 수치는 확인하지 못했다 **[옛 OCR, 수치 미확인]**([CVF](https://openaccess.thecvf.com/content_CVPR_2020/html/Xu_What_Machines_See_Is_Not_What_They_Get_Fooling_Scene_CVPR_2020_paper.html)). FAWA(Chen, Sun, Xu, ECML PKDD 2020)는 노이즈를 워터마크처럼 꾸며 Calamari-OCR 한 프로그램에서 노린 대로 읽게 하는 데 100% 성공했다. 그러나 워터마크를 10픽셀만 옮겨도 대부분의 글꼴에서 성공률이 50% 아래로 떨어졌다. 중국어 문단은 원본과 얼마나 비슷한지 나타내는 화질 점수가 PSNR 19.46, SSIM 0.697로, 영어(PSNR 38.42)보다 노이즈가 훨씬 커야 했다 **[옛 OCR]**([ar5iv](https://ar5iv.labs.arxiv.org/html/2012.08096)). RTC(Shao et al., 2021)는 제작용 AI로 만든 노이즈로 글자형 사람 확인 퀴즈를 만들었다. 한 자리 기준 인식률은 Baidu OCR 0.00, Huawei OCR 0.03이었다. 사람 정확도 **91.25%와 풀이 시간 8.5초**를 보고한, 드물게 사람 실험 수치가 있는 연구다 **[옛 OCR + 상용 OCR 프로그램]**([ar5iv](https://ar5iv.labs.arxiv.org/html/2101.02483)).

Boucher, Blessing, Shumailov, Anderson, Papernot의 "When Vision Fails"(arXiv 2306.07033, ACM LAMPS 워크숍)는 글자 위아래에 붙는 유니코드 결합 기호(발음 구별 기호)를 덧붙여, TrOCR 기반 번역 성능을 60.9에서 24.2로 낮췄다. 온라인 참가자 194명이 이 글자를 다시 타이핑한 정확도는 **93.3~97.9%**였다. 하지만 공격 대상은 모두 내 컴퓨터에서 돌리는 AI였고 최신 AI는 시험하지 않았다. 결합 문자(U+0300~U+036F)를 지우기만 하면 막힌다 **[옛 OCR]**([arXiv HTML v2](https://arxiv.org/html/2306.07033v2); [code](https://github.com/nickboucher/diacritics)).

2023년에는 방어 목적의 '글자 추출 막기'가 나왔다. UDUP(Deng et al., ACM MM 2023)은 배경에 작은 무늬 조각을 반복해서 깐다. 크기 조절과 압축에 강하고 OnePlus9 휴대폰 내장 OCR에도 통한다고 주장했다 **[옛 OCR, 수치 미확인]**([arXiv](https://arxiv.org/abs/2308.02369); [GitHub](https://github.com/QRICKDD/UDUP)). ProTegO(He et al., ACM MM 2023)는 온라인 문서를 캡처한 뒤 OCR로 글자를 뽑는 것을 막으려고, 글자 밑에 속임 무늬를 깐다. Baidu OCR API를 대상으로 했고, WeChat 내장 OCR 시험에서는 "보호된 화면 두 장을 번갈아 띄운 뒤 캡처"하는 절차를 썼다 **[옛 OCR + 상용 OCR API, 수치 미확인]**([GitHub](https://github.com/Ruby-He/ProTegO); [DOI](https://doi.org/10.1145/3581783.3612076)). 이렇게 번갈아 띄우는 방식은 우리 팀이 시도한 '시간 나눠 보여 주기'와 구조가 같다. 하지만 상대는 옛 OCR이었다. **이 계열 논문(Song & Shmatikov, FAWA, CVPR 2020, RTC, UDUP, ProTegO, Boucher) 가운데, 저자가 GPT-4o·Claude·Gemini로 다시 확인했거나 다른 연구진이 재현한 사례는 찾지 못했다.**

### 2-2. 최신 AI를 속이는 노이즈: 글자 읽기는 가장 어려운 표적이다

사진의 의미를 바꾸는 속임 노이즈는 실제 AI 서비스에서도 효과가 확인됐다. Attack-Bard(Dong et al., arXiv 2309.11751)는 Bard 22%, GPT-4V 45%의 속임 성공률을 보고했다 **[최신 AI, 원문 확인]**([arXiv](https://arxiv.org/abs/2309.11751)). M-Attack(Li, Zhao, Wu, Cui, Shen, NeurIPS 2025)은 224×224 크기의 일반 사진에 세기 16의 노이즈를 넣어 **GPT-4o 0.95, Gemini-2.0 0.78, Claude-3.5 0.29**의 성공률을 냈다. 거의 안 보이는 세기 4에서는 각각 0.26, 0.11, 0.01로 떨어졌다 **[최신 AI, 원문 확인]**([arXiv HTML](https://arxiv.org/html/2503.10635v2); [code](https://github.com/VILA-Lab/M-Attack)). 성공 판정 기준을 엄격하게(GPTScore 0.5) 잡은 FOA-Attack(Jia et al., 2025)에서는 같은 M-Attack이 GPT-4o 60.3%에 그쳤다. FOA 자신도 Claude-3.7에서는 15.8%였다. 그림을 JPEG로 압축해 막았을 때 Claude 성공률은 표 기준 14.0~22.0%로, 본문의 주장("50% 이상 유지")과 맞지 않았다 **[최신 AI, 원문 확인]**([arXiv HTML](https://arxiv.org/html/2505.21494)). 판정 방법 하나에 숫자가 크게 바뀐다는 점, 그리고 Claude가 늘 가장 잘 버틴다는 점이 중요하다.

글자로 좁히면 수치는 더 떨어진다. Hu et al.(CMU, arXiv 2505.01050)은 영수증 사진 20장에 질문을 2개씩 붙여, 정해 둔 오답을 말하게 했다. 노이즈 세기를 16/255에서 32/255로 키울 때 성공률은 **GPT-4o 27.5→52.5%, Claude 3.5 Sonnet 17.5→32.5%, Claude 3.7 Sonnet 22.5→37.5%, Gemini 1.5 Pro 25.0→37.5%**였다. 저자들도 이 정도 노이즈는 눈에 띈다고 인정했다. 같은 논문에서 계산 없이 무작위로 넣은 노이즈는 GPT-4o와 Claude 3.5에 거의 0%였다 **[최신 AI, 원문 확인]**([arXiv HTML](https://arxiv.org/html/2505.01050)). 같은 연구진의 Omni-Attack(CVPR 2026)은 그림 보고 답하기 과제 전체에서 GPT-4.1을 최대 71.8%(세기 8/255) 속였다([CVPR poster](https://cvpr.thecvf.com/virtual/2026/poster/39441)). 그런데 글자 읽기 과제(OCRBench-v2 범주)가 가장 어려웠다. 세기 8/255에서 **GPT-4.1 25.2, GPT-4o 24.6, Gemini 2.0 22.8, Claude 3.7 4.6, Claude 3.5 4.3**에 그쳤다. 저자들은 이유를 두 가지로 들었다. 노이즈를 만들 때 쓰는 공개 AI(CLIP)는 글자에 약하고, 글자 그림은 흑백 대비가 커서 노이즈를 넣을 만한 픽셀이 적다는 것이다 **[최신 AI, 2차 자료]**([papernotes 요약](https://en.papernotes.org/CVPR2026/llm_safety/omni-attack_adversarial_attacks_on_open-ended_vqa_in_black-box_multimodal_llms/); [code](https://github.com/hukkai/transferable_mllm_attack)). 흰 바탕에 검은 글씨인 시험지는 이 "대비가 큰" 조건의 극단이다(해석).

문서를 읽는 AI의 내부를 보고 공격한 연구도 있지만, 대상은 모두 공개 AI다. Counterfeit Answers(Pintore et al., arXiv 2512.04554)는 Pix2Struct에서 거의 100%, Donut에서 80%에 조금 못 미치게 정해 둔 오답을 말하게 했다. 그러나 사람이 읽기 쉬운지와 화질이 얼마나 나빠지는지를 재지 않았고, 실제 AI 서비스·JPEG·인쇄 조건도 시험하지 않았다([arXiv HTML](https://arxiv.org/html/2512.04554v1)). WASP(Han et al., arXiv 2610.15728)는 눈에 보이는 워터마크 선 안에만 노이즈를 숨겨 Qwen2.5-VL 문서 질문 과제에서 96.81% 성공했다. 같은 계열 AI끼리만 통한다고 밝혔고 실제 AI 서비스는 평가하지 않았다([arXiv](https://arxiv.org/abs/2610.15728)). DeepSeek-OCR을 내부를 모른 채 공격한 Sun et al.(arXiv 2608.07636)은 글을 반복하거나 중간에 끊는 식의 무너짐은 관찰했다. 다만 원하는 문장으로 바꿔 쓰게 하는 것은 "훨씬 어렵다"고 했고, 수치 결과는 아직 없다([arXiv](https://arxiv.org/abs/2608.07636)).

픽셀에 노이즈를 넣는 대신 **글자를 나타내는 방식 자체를 바꾸면** 실제 AI 서비스에도 훨씬 잘 통했다. SmuggleBench("Making MLLMs Blind", ACL 2026)는 해로운 문구를 사람은 읽지만 AI 검열기는 못 읽게 그림으로 숨겼다. 1,700개 사례에서 **GPT-5와 Qwen3-VL 등을 90% 넘게 속였다** **[최신 AI, 원문 확인]**. 다만 과제가 시험 풀이가 아니라 검열 피하기다. 어떤 방식으로 바꿨는지와 Claude·Gemini 결과는 초록에서 확인하지 못했다. AI를 이런 사례로 추가 학습시키면 효과가 줄어든다는 점도 함께 보고됐다([arXiv](https://arxiv.org/abs/2604.06950); [code](https://github.com/zhihengli-casia/smugglebench)).

그림 보호 분야의 연구는 노이즈로 지키는 방식이 왜 구조적으로 불리한지 보여 준다. Hönig, Rando, Carlini, Tramèr(arXiv 2406.12027)는 그림 도용을 막는 노이즈 도구(Glaze·Mist·Anti-DreamBooth)가 **노이즈를 살짝 더한 뒤 확대하기(Noisy Upscaling)** 같은 값싼 처리만으로 무력해짐을 사람 평가로 보였다. 그리고 "AI 속임 기술로는 작가를 믿을 만하게 보호할 수 없다"고 결론 내렸다. 핵심은 비대칭이다. 지키는 쪽은 노이즈를 먼저 정해 내놓아야 하지만, 뚫는 쪽은 나중에 얼마든지 맞춰 대응할 수 있다([arXiv HTML](https://arxiv.org/html/2406.12027v2); [code](https://github.com/ethz-spylab/robust-style-mimicry)). 학회 표기는 조사 노트마다 ICLR 2025로 적힌 곳과 확인하지 못했다고 적힌 곳이 섞여 있다.

### 2-3. 가장 가까운 앞선 연구 ACIVS 2025: 멈춘 방해물은 실패했고, 커서 주변만 선명하게 보여 주는 방식만 통했다

Nguyen, Tran, Huynh(오클랜드 공대)의 "Legibility vs. Extractability: Crafting Visual Defenses Against Automated OCR"(ACIVS 2025, 도쿄, 3~14쪽, DOI 10.1007/978-3-032-07343-3_1)은 이 조사의 목적에 가장 가까운 논문이다. 연구를 시작한 이유부터 **학생이 시험·제한 자료를 캡처해 AI로 글자를 뽑아내는 문제**다([AUT repository](https://openrepository.aut.ac.nz/items/88371f0d-0b46-492f-86e9-c297836e1135); [live demo](https://cv.aut.ac.nz/nFonts)). 시험한 기법은 네 가지다. OCR이 읽기 어렵게 만든 글꼴 3종, 시간에 따라 색·대비가 바뀌는 왜곡, 글자 위를 지나가는 움직이는 선, 그리고 마우스 커서 주변만 선명하고 나머지는 흐린 "구름 흐림(cloud blur)"이다. 결과는 아래와 같다(AI 칸은 글자를 읽어 낸 비율) **[최신 AI, 원문 수치가 "약(∼)" 어림값]**([ACIVS PDF](https://openrepository.aut.ac.nz/bitstreams/98926a6a-4bcc-4abb-aabc-9592ad5ec666/download)).

| 글자 모양 | ChatGPT | DeepSeek | Claude | Gemini | 사람이 읽기 쉬운 정도(1~5) |
|---|---|---|---|---|---|
| Arial(기준) | 약 100% | 약 100% | 약 100% | 약 100% | 5 |
| OCR 방해 글꼴 1 / 2 | 약 20% / 약 15% | 약 100% | 약 100% | 약 100% | 3 |
| OCR 방해 글꼴 3 | 약 5% | 약 5% | 약 5% | 약 90% | 2 |
| Arial + 색 왜곡 | 약 90% | 약 90% | 약 90% | 약 90% | 3 |
| Arial + 움직이는 선 | 약 0% | 약 90% | 약 90% | 약 90% | 3 |
| Arial + 구름 흐림 | 약 5% | 약 5% | 약 5% | 약 5% | 4 |

저자 결론은 "최신 OCR 도구는 맞춤 글꼴, 가림 선, 색 왜곡에 거의 영향을 받지 않는다"였다. 멈춘 방해물이 실패한 이유는, 화면 한 장에 가림막이 있어도 남은 획과 문맥 짐작으로 원래 글을 되살릴 수 있기 때문이다(해석). 구름 흐림만 네 AI 모두 약 5%였다. 캡처 한 장에는 커서 주변 글자만 선명하게 남기 때문이다. 다만 연구 방법의 한계가 크다. 표본 수, 참가자 수, AI 버전, 질문 문장을 적지 않았다. 결론에서는 "DeepSeek, Claude, Gemini는 거의 완벽하게 읽었다"고 쓰면서 표의 글꼴 3 줄에는 DeepSeek·Claude를 약 5%로 적어 **앞뒤가 맞지 않는다**. 그래서 글꼴 3으로 Claude를 막았다는 결과는 믿기 어렵다([ACIVS PDF](https://openrepository.aut.ac.nz/bitstreams/98926a6a-4bcc-4abb-aabc-9592ad5ec666/download)). 구름 흐림은 커서를 움직여야 하는 전용 화면이 필요하므로 종이 시험지에는 쓸 수 없다.

### 2-4. 사람과 AI가 보는 방식의 차이: 움직임과 착시만 큰 차이를 만들었고, 착시는 몇 달 만에 깨졌다

**움직임으로만 보이는 글자.** "Time Blindness: Why Video-Language Models Can't See What Humans Can?"(SpookyBench; Upadhyay, Ranjan, Shen, Elhoseiny; KAUST·MBZUAI; CVPR 2026)은 모래알 같은 흑백 점 화면에서 글자 부분과 배경 부분의 점이 서로 반대 방향으로 흐르게 만들었다. 그래서 멈춘 화면 한 장은 그냥 점이고, 글자는 움직일 때만 드러난다. 사람은 **98.0%**(글자 과제 98.9%, 참가자 6명)를 맞혔다. 표에 있는 AI(GPT-4o, Gemini 1.5 Pro, Gemini 2.0 Flash, Qwen2.5-VL 3B~72B, InternVL 등)는 바로 답하게 해도, 단계별로 생각하게 해도 모두 **0%**였다. Qwen2.5-VL-7B를 이런 영상 400개로 추가 학습시켜도 0%였다 **[최신 AI, 원문 확인]**. 사람의 성적은 1초에 몇 장을 보여 주느냐에 크게 좌우됐다. 1초에 5장이면 33.33%, 10장이면 63.33%, 20장 이상이면 96%대였다. 평가한 AI 수는 원문 안에서도 15·17·27개로 엇갈린다([arXiv HTML](https://arxiv.org/html/2505.24867v1); [CVF](https://openaccess.thecvf.com/content/CVPR2026/html/Upadhyay_Time_Blindness_Why_Video-Language_Models_Cant_See_What_Humans_Can_CVPR_2026_paper.html); [project](https://timeblindness.github.io/); [HF dataset](https://huggingface.co/datasets/timeblindness/spooky-bench)). 다만 학회 발표 슬라이드에는, 옛 방식의 움직임 계산으로 움직임 경계를 미리 그려 점 화면 위에 겹치면 같은 AI가 "50점대"까지 오른다고 나온다. 간단한 처리만으로도 일부 뚫린다는 뜻이다 **[슬라이드에서만 확인]**([CVPR slides](https://cvpr.thecvf.com/media/cvpr-2026/Slides/38892.pdf)).

"Invisible in Space, Visible in Time"(MVCAP; Zhang et al.; ACM Multimedia 2026)은 같은 원리로 사람 확인 퀴즈를 만들었다. 1초에 30장으로 3초 동안 반복되는 영상에 4글자 문자열을 움직임으로만 넣었다. 사람 30명은 **평균 99.6%**를 맞혔다. 보기 6개 중 고르는 문제(찍으면 16.7%)에서, 화면을 직접 조작하는 최신 AI 에이전트의 첫 시도 정답률은 GPT-5.4 16.8, Claude-Opus-4.6 15.3, Claude-Sonnet-4.6 15.7, Gemini-3.1-Pro 13.8이었다. 가장 높은 것도 GPT-5.4 computer-use 20.8로 사실상 찍기 수준이었다 **[최신 AI, 원문 확인]**. 저자들은 AI가 영원히 못 푼다고 주장하지 않는다고 밝혔다. 여러 장 평균 내기, 장면 사이 차이 보기, 움직임 계산 같은 공격과 녹화·압축에 대한 강함, 장애 학생 접근성은 모두 평가하지 않았다([arXiv](https://arxiv.org/abs/2609.27461); [HTML v2](https://arxiv.org/html/2609.27461v2); [code](https://github.com/zeyu1998/MVCAP)). 서로 다른 두 연구진이 같은 방식으로 "사람 95% 이상, AI 거의 0~찍기 수준"을 거듭 확인한 유일한 사례다. Mixfont의 Ghost Font도 같은 원리다. 제작자는 Claude Fable과 GPT-Sol 5.6 Ultra가 미끼 문구만 읽었다고 주장한다. 동시에 "사람이 읽기도 꽤 어렵다", 내 컴퓨터에서 코드를 돌리는 AI 에이전트는 풀 수 있다고 인정했다 **[제작자 주장, 비공식 시험]**([Mixfont Ghost Font](https://www.mixfont.com/ghost-font)).

**멈춘 착시 글자.** IllusionCAPTCHA(Ding et al., WWW 2025)는 그림 생성 AI(ControlNet 기반 IllusionDiffusion)로 "day", "sun" 같은 단어를 숲 그림 속에 숨겼다. GPT-4o와 Gemini는 바로 답하게 해도, 단계별로 생각하게 해도 **0.00%** 읽었다. 사람은 23명 중 86.95%만 첫 시도에 통과했다. 흐리기·크기 조절·JPEG 압축에 대한 강함은 다루지 않았다 **[최신 AI, 원문 확인]**([arXiv HTML](https://arxiv.org/html/2502.05461v2)). IlluChar 벤치마크(SMSP 논문, Tu et al., 칭화대, arXiv 2603.23118)에서는 사람이 99.0~99.5%를 맞혔다. 노이즈 배경 기준으로 최신 AI는 **GPT-5.2 9.3%, Gemini-2.5-Pro 25.8%, Claude-Sonnet-4.5 1.2%**였다. 그런데 같은 논문은 추가 학습 없이 흐리기와 줄이기만으로 읽는 비율을 되살렸다. Claude는 1.2→58.6%, GPT-5.2는 9.3→62.9%, Qwen3-VL-235B는 20.0→88.6%로 올랐다 **[최신 AI, 원문 확인]**([arXiv HTML](https://arxiv.org/html/2603.23118v1); [code](https://github.com/Tujz2023/SMSP)). SemVink(Li, Cai, Wang, EMNLP 2025)는 이보다 앞서 그림을 32~128픽셀로 줄이기만 하면 AI 12개가 숨긴 글자를 **91.07~100%** 읽는다고 보였다([arXiv HTML v3](https://arxiv.org/html/2506.02803v3); [ACL Anthology](https://aclanthology.org/2025.emnlp-main.1381/)). IllusionCAPTCHA가 2025년 2월에 나왔고, 같은 계열이 2025년 6~10월에 줄이기 한 번으로 깨졌다. 사람이 눈을 가늘게 뜨거나 멀리서 보는 것은 곧 흐리기와 같아서, 간단한 그림 처리로 흉내 낼 수 있다. Decoy Font(Mixfont)는 선명한 가짜 글자 윤곽에 흐린 진짜 글자를 겹친 글꼴이다(가까이서 볼 때와 멀리서 볼 때 다른 그림이 보이는 '하이브리드 이미지' 원리). 해설 기사는 줄이기와 흐리기가 숨은 글자를 드러낸다고 지적했다 **[제작자 시연, 통제 실험 아님]**([Mixfont](https://www.mixfont.com/experiments/decoy-font); [remio 해설](https://www.remio.ai/post/decoy-font-hides-text-from-ai-but-its-spatial-frequency-trick-has-an-expiration-date)).

**그 밖의 차이 연구.** "Visible Yet Unreadable"(Zhang et al., arXiv 2509.06996)은 한자 조각을 다른 글자 조각과 섞어 다시 붙였다. GPT-4o 0.7%, Claude Opus 4.1 5.2%, 원어민 100%를 보고했지만, **arXiv 관리자가 생성형 AI 저작 정책 위반으로 철회했다** **[철회 논문, 믿기 어려움]**([HTML v2](https://arxiv.org/html/2509.06996v2)). GestaltBench(arXiv 2611.35723)는 AI 평균 18.68%를 보였지만 사람도 66.43%에 그쳐 시험에 쓸 기준에 못 미친다([arXiv HTML](https://arxiv.org/html/2611.35723v1)).

**사람 확인 퀴즈 연구가 보여 주는 쫓고 쫓기기.** 이 분야는 "글자·그림을 알아보는 퀴즈는 이미 뚫렸다"는 데 의견이 모인다. MCA-Bench(AAAI 2026)에서 일그러진 글자 퀴즈는 GPT-4o가 0.920으로 풀었다. Qwen2.5-VL-7B는 가벼운 추가 학습(LoRA)만으로 0.025에서 0.995가 됐다([arXiv v6](https://arxiv.org/html/2506.05982v6)). COGNITION(USENIX Security 2026)은 GPT-5.1·Claude Sonnet 4.5·Gemini 2.5 Pro 등 최신 AI 7개가 알아보기형 퀴즈를 "안정적으로 푼다"고 분류했다. 아직 버티는 것은 순서대로 누르기, 점 찍기, 개수 세기처럼 정확한 위치를 짚어야 하는 과제뿐이었다(첫 시도 정답률 20% 미만)([arXiv HTML](https://arxiv.org/html/2512.02318v2)). 따로 학습하지 않고도 26종 2,600개 퀴즈의 60.7%를 푼 Halligan(USENIX Security 2025)([USENIX](https://www.usenix.org/conference/usenixsecurity25/presentation/teoh)), 물체 찾기 AI(YOLO)로 reCAPTCHA v2를 100% 푼 연구(COMPSAC 2024)([arXiv](https://arxiv.org/abs/2409.08831v1))도 같은 흐름이다. 저해상도 글자도 추가 학습한 Hawkeye가 더 큰 AI를 이겼다. 화질을 떨어뜨려 막는 방식은 학습으로 따라잡힌다는 뜻이다([arXiv 2610.41254](https://arxiv.org/abs/2610.41254)).

### 2-5. 화면과 카메라: 시간을 나눠 보여 주는 방식은 카메라 노출 앞에서 무너진다

Huang & Xing의 "Temporal Pixel Masking for Mitigating OCR-Based Text Recovery From Short-Exposure Screen Photography"(IEEE Access 14권, 179162~179181쪽, 2026, DOI 10.1109/ACCESS.2026.3749588)는 우리 팀이 해 본 '시간 나눠 가리기'와 가장 비슷하다. 실제 카메라, 사람 실험, 최신 AI 간단 시험까지 갖춘 유일한 연구다([Crossref](https://api.crossref.org/works/10.1109/ACCESS.2026.3749588); [GitHub](https://github.com/docandyc/temporal-pixel-masking)). 1초에 240장을 보여 주는 화면에서, 원래 화면을 무작위로 나눈 서로 보완하는 여러 장으로 쪼개 번갈아 보여 준다. 웹캠으로 약 1/256초 동안 짧게 찍었을 때, 세 OCR(Tesseract·EasyOCR·Surya) 중 가장 잘 읽은 것의 글자 복원율은 **94.1%에서 16.2%(읽기 쉬움 우선)와 5.0%(강하게 가림)**로 떨어졌다 **[옛 OCR]**. 하지만 **150장을 평균 내면 47.9~73.4%가 다시 읽혔다**. 1/32초로 길게 찍으면 가림 처리가 오히려 무보호보다 복원율을 높이기도 했다. 최신 AI 간단 시험에서는 0.5m 거리에서 세 AI 중 가장 좋은 것이 **문구를 77.8% 정확히** 읽었다 **[최신 AI, 공개 AI]**. 코드의 기본 AI는 Qwen3-VL-32B, Kimi-K2.6, GLM-4.5V이고, 어느 AI가 가장 잘했는지는 확인하지 못했다. 106명 사용성 평가에서 타이핑 정확도는 95.98%였다. 속도는 1분에 1.38단어 줄었고, 화면 안정감 2.62/5, 편안함 3.06/5였다. 저자 스스로 "시간을 합쳐 찍는 공격이나 최신 AI 공격은 막지 못한다"고 적었다([abstract](https://api.semanticscholar.org/graph/v1/paper/DOI:10.1109/ACCESS.2026.3749588?fields=title,abstract,year,venue,authors); [protocol.json](https://github.com/docandyc/temporal-pixel-masking/blob/master/data/ablations/protocol.json); [AI 평가 코드](https://github.com/docandyc/temporal-pixel-masking/blob/master/experiments/real_capture_vlm_evaluation.py)). 저장소에 공개된 사용자 실험은 56명, 1분에 1.14단어 느려짐으로 초록의 106명과 맞지 않는다. 이 차이는 설명되지 않았다([analysis_report.json](https://github.com/docandyc/temporal-pixel-masking/blob/master/data/webstudy/analysis_formal/analysis_report.json)).

다른 "눈에는 보이지만 녹화는 안 되는" 시스템도 모두 카메라의 약점에 기댄다. Kaleido(MobiCom 2015)는 1초에 120장 화면에서, 카메라가 위에서 아래로 한 줄씩 찍는 방식(롤링 셔터)과 영상 장수 변환을 이용해 녹화본 화질 점수(PSNR)를 60% 넘게 떨어뜨렸다. 그러나 화면 전체를 한 번에 찍는 카메라(글로벌 셔터)에는 통하지 않았고, 평가도 멈춘 장면 속 글자를 읽을 수 있는지가 아니라 영상 화질이었다([PDF](https://old.sigmobile.org/mobicom/2015/papers/p372-zhangA.pdf)). LiShield는 글로벌 셔터 카메라와 강한 햇빛에 무력하다([SIGMOBILE](https://sigmobile.org/grav/research-highlight/lishield)). 사람 눈에 안 보이는 근적외선 빛을 쓰는 방식은 카메라의 적외선 차단 필터에 막힌다([NII](https://www.nii.ac.jp/en/news/2011/0704.html)). 한편 휴대폰 카메라는 HDR+처럼 여러 장을 맞춰 겹쳐 한 장을 만든다([Google Research](https://research.google/pubs/pub45586/)).

인쇄·촬영을 거치면 속임 노이즈가 얼마나 살아남는지는 2022년 이전의 기초 연구가 숫자로 정리해 두었다. Kurakin, Goodfellow, Bengio는 인쇄한 뒤 Nexus 5X 휴대폰으로 찍었을 때, 여러 번 다듬어 만든 노이즈가 세기 8에서 **86.3%** 망가진다고 보고했다. 결론 문장은 "여러 번 다듬은 노이즈는 미세하게 서로 맞물려 있어 사진 촬영에 따른 변화를 견디지 못한다"다([arXiv PDF](https://arxiv.org/pdf/1607.02533v4)). EOT(Athalye et al., ICML 2018)는 일어날 수 있는 변형 전체를 고려해 노이즈를 만들면 촬영에도 버틸 수 있다고 보였다. 다만 고려할 변형이 넓을수록 "노이즈가 더 커야 한다"고 밝혔다. 이것도 내부를 보고 만든 분류 AI 기준이다([arXiv PDF](https://arxiv.org/pdf/1707.07397v3)). 인쇄·촬영을 견디는 것은 숨기는 쪽과 읽는 쪽 프로그램을 함께 학습시키는 **서로 돕는 경로**뿐이다. StegaStamp는 실제 프린터·화면 6종과 카메라 3종에서 숨긴 정보의 95.9~99.8%를 정확히 읽었다([arXiv](https://arxiv.org/abs/1904.05343)). 시험지 보호는 정반대로, 모르는 AI, 계속 업데이트되는 AI, 내부를 볼 수 없는 AI를 속여야 하는 **맞서는 경로**다(해석).

AI가 그림을 받아들이는 처리 과정도 미세한 노이즈에 불리하다. Claude는 그림을 28×28픽셀 조각으로 나누고, 긴 쪽을 1,568픽셀(Claude 4.7 이상은 2,576픽셀) 이하로 줄인다([Claude vision docs](https://platform.claude.com/docs/en/build-with-claude/vision)). OpenAI도 2048픽셀 정사각형 안에 맞춘 뒤 512픽셀 타일이나 32픽셀 조각으로 처리한다([OpenAI vision guide](https://developers.openai.com/api/docs/guides/images-vision)). 4000×3000 휴대폰 사진은 1.5~2.6배 줄어든다. 이 과정에서 2~3픽셀보다 가는 노이즈는 평균으로 사라지고, 훨씬 굵은 글자 획은 남는다(해석).

### 2-6. 교육 연구: 학계는 '못 풀게'에서 '풀면 들키게'로 옮겨 갔다

"Fighting Fire with Fire: On the Feasibility of Protecting Exercises Against AI Cheating"(Braun, Grebe, Rethfeld, Rohrbach; 다름슈타트 공대·hessian.AI; arXiv 2608.01112, 2판 2026-12-06)은 우리 방향과 가장 가까운 학술 근거다 **[독립 연구, 심사 전 논문]**([arXiv](https://arxiv.org/abs/2608.01112); [HTML](https://arxiv.org/html/2608.01112); [code](https://github.com/multimodal-ai-lab/fighting-fire-with-fire)). 그림이 들어간 객관식 문항의 **그림에만** 정해 둔 오답으로 이끄는 노이즈를 넣는다(세기 16, MI-FGSM 방식으로 50번 다듬기). 제작용 AI로는 공개 AI 6개(Gemma-3-27B, Qwen3-VL-8B 등)를 쓴다. 문항마다 비밀 오답을 정해 두고, AI 답을 베낀 학생이 그 오답들을 우연보다 자주 고르는지 통계로 검사한다. 보호한 뒤에도 실제 AI 서비스의 정답률은 MMBench 91.28%, MMMU 90.36%, ScienceQA 96.04%로 거의 그대로였다. 비밀 오답을 고른 비율도 8.18%, 3.57%, 1.87%로 낮았다. 그런데도 20문항 과제에서 AI 답을 베낀 학생을 95% 이상 찾아내도록 기준을 잡았을 때, 정직한 학생을 잘못 의심할 확률은 **Claude Opus 4.8 9.10×10⁻⁷(약 110만 명 중 1명), Gemini 3.5 Flash 3.74×10⁻⁴(약 2,700명 중 1명), GPT-5.6 Sol 3.47×10⁻⁴(약 2,900명 중 1명)**였다. 한계도 분명하다. 노이즈를 만들 때 쓰지 않은 **GPT-5.4와 GPT-5.4 Nano는 잘못 의심할 확률이 약 0.26(4명 중 1명꼴)으로, 거의 가려내지 못했다**. 가정을 느슨하게 잡으면 여러 문항을 함께 볼 때 잘못 의심할 확률의 상한이 0.21까지 오른다. 일부 문항만 베끼거나 AI 답을 고쳐 쓰는 학생은 다루지 않았다. 휴대폰 재촬영, 캡처, 인쇄, JPEG에 대한 강함은 본문에서 확인되지 않았다(노이즈를 만들 때 무작위 자르기·크기 조절만 섞음).

이보다 앞선 Salim et al.(arXiv 2410.09318, 2024)은 입문 프로그래밍 과제의 **글(텍스트)**에 변형을 넣어, 글 AI 5종의 평균 정답률을 77% 낮췄다. 2024년 AI 기준이고, 효과는 변형이 얼마나 눈에 띄는지에 따라 달랐다([arXiv](https://arxiv.org/abs/2410.09318)). AIRRI(Salaun et al., arXiv 2610.18724)는 교육 평가를 위해 만든 "사람은 읽고 기계는 버티는 읽기 화면"이다. 평가 대상은 Tesseract, EasyOCR, GOT-OCR2뿐이었고(글자 오류율 2.3~100%) **GPT·Gemini·Claude는 평가하지 않았다** **[옛 OCR]**([arXiv](https://arxiv.org/abs/2610.18724)). Urbanski & Peters(CSEDU 2025)는 스마트 안경으로 찍은 것처럼 만든 시험 사진에서 GPT-4o 정답률이 87.22%에서 75.69%로 떨어지는 데 그쳤다고 보고했다. 그리고 "스마트 안경은 AI 입력 수단으로 충분히 쓸 만하다"고 결론 내렸다. 사람 확인 퀴즈처럼 "사람에게는 그대로, AI 풀이만 어렵게" 하는 방향은 앞으로의 과제로 제안만 했다([CSEDU 2025](https://www.scitepress.org/publishedPapers/2025/132061/pdf/index.html)).

AI의 기본 실력도 보호할 여지를 줄이고 있다. MMMU-Pro(ACL 2025)는 실제 사진과 캡처로만 문제를 넣는 설정을 만들었다. GPT-4o는 글자를 이미 92.3% 정확히 읽었고, 걸림돌은 읽기가 아니라 추론이라고 결론 내렸다([MMMU-Pro HTML v3](https://arxiv.org/html/2409.02813v3)). 2026년에는 최상위 AI가 MMMU-Pro에서 90.64%를 기록해, 이 평가는 "다 풀린 시험"으로 보관 처리됐다([Vals.ai](https://vals.ai/benchmarks/mmmu)). 한국 시험에서는 KoNET이 수능 그림 문항으로 GPT-4o 66.1%를 보고했다([arXiv](https://arxiv.org/html/2502.15422v1)). 2026학년도 수능 수학에서는 GPT-5 계열이 일부 설정에서 만점을 받았고, 문제를 글로 넣을 때가 그림으로 넣을 때보다 늘 더 잘 풀었다([arXiv](https://arxiv.org/abs/2511.18649)).

### 2-7. 학교 사례와 상용 서비스: 시험지 자체를 AI가 못 읽게 만든 곳은 없다

한국 대학의 2025년 대응은 대면 시험 전환, 시험 무효, 가이드라인 제정이 중심이었다 **[언론 보도]**. 연세대 '자연어 처리와 챗GPT'(약 600명)에서는 손과 얼굴을 찍게 하는 비대면 감독을 카메라 각도를 바꿔 피하고 AI로 푼 사례가 드러났다. 고려대(약 1,400명)는 시험 화면이 단체 대화방에 공유돼 중간고사를 전부 무효로 했다([서울신문](https://m.seoul.co.kr/news/2025/11/10/20251110500166); [뉴시스](https://www.newsis.com/view/NISX20251110_0003396288)). 서울대 통계학실험은 성적을 무효로 하고 재시험을 봤다 **[검색 요약]**([세계일보](https://www.segye.com/newsView/20251112515442)). 한국교육과정평가원은 2027학년도 수능부터 스마트 안경을 갖고만 있어도 시험을 무효로 하기로 했다. 적발은 감독관이 눈으로 확인하는 데 기댄다([Korea JoongAng Daily](https://www.koreajoongangdaily.com/korea/ai-glasses-could-cost-students-two-csats/12922933)). 해외의 대표 사례는 시드니대의 "두 갈래(two-lane)" 방식이다. 감독하는 평가와 AI를 허용하는 평가를 나누고, "감독 없음 + AI 금지" 조합은 쓸 수 없다고 표시한다. 감독 없는 평가에서 AI를 막거나 찾아낼 믿을 만한 방법이 없다는 전제다([Sydney](https://educational-innovation.sydney.edu.au/teaching@sydney/?p=24402)). 미주리대 평가표는 스마트 안경에 대해, 대면 종이 시험을 포함해 어떤 방식도 "막아 냄(Defeats)"으로 분류하지 않았다([UMSystem KB 2118](https://tdx.umsystem.edu/TDClient/66/MOOnline/KB/ArticleDet?ID=2118)). 레딩대 실험에서는 GPT-4가 쓴 재택 시험 답안의 94%가 들키지 않았다([PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC11206930)).

상용 서비스는 모두 시험 보는 기기 안의 소프트웨어 경로만 막는다. Respondus LockDown Browser는 "허가되지 않은 AI 도구", 화면 공유, 가상 컴퓨터 등을 막는다고 주장한다 **[회사 주장]**([Respondus](https://web.respondus.com/he/lockdownbrowser/)). Honorlock은 두 번째 기기를 감지하고, 문제를 검색하면 걸리는 함정 페이지(honeypot)를 쓴다 **[회사 주장·언론 보도]**([State Press](https://www.statepress.com/article/2022/01/honorlock-lockdown-browser-test-surveillance-concerns-asu)). 운영체제의 캡처 차단 기능(Windows `SetWindowDisplayAffinity`, Android `FLAG_SECURE`)도 같은 기기에서 찍는 캡처만 막는다. Microsoft 문서는 "누군가 화면을 사진으로 찍는 경우"는 보호를 보장하지 않는다고 밝힌다([Microsoft Learn](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-setwindowdisplayaffinity); [Android](https://developer.android.com/security/fraud-prevention/activities)). **"AI가 못 읽는 PDF"나 "AI 방지 시험 글꼴"을 내건 상용 서비스는 찾지 못했다.** Mixfont의 Decoy·Ghost Font는 실험 프로젝트이고, 제작자 스스로 보안 도구가 아니라고 밝혔다.

## 3. 기술별 비교: 일곱 가지 기준을 모두 통과한 기법은 없다

아래 두 표는 2장의 근거를 기준별로 다시 묶은 것이다. 표 A는 효과(사람이 읽기 쉬운지, 옛 OCR과 최신 AI에 통하는지, 여러 AI에서 같은 결과가 나오는지), 표 B는 실제로 쓸 때의 조건(압축·캡처·촬영에 버티는지, 어떤 내용과 매체에 쓸 수 있는지, 장애 학생 접근성)이다. "—"는 그 연구가 다루지 않은 항목이다.

**표 A. 효과: 사람이 읽기 쉬운가, 옛 OCR과 최신 AI에 통하나, 여러 AI에서 같은 결과가 나오나**

| 기법 (대표 연구) | 사람이 읽기 쉬운가 | 옛 OCR에 통하나 | 최신 AI에 통하나 | 여러 AI에서 같은 결과 |
|---|---|---|---|---|
| 특정 인식기 맞춤 노이즈 (Song & Shmatikov, FAWA, RTC) | 사람 실험 대부분 없음. RTC 91.25%, 8.5초 | 강함: 속임 성공 79~100%, 내부를 보고 만듦 [옛 OCR] | 다시 확인한 연구 없음 | 다른 OCR에는 안 통함 |
| 글자 밑 무늬 깔기 (UDUP, ProTegO) | [수치 미확인] | 상용 OCR API에도 통한다고 주장 | 다시 확인한 연구 없음 | OCR끼리는 통한다고 주장 |
| 유니코드 결합 기호 (Boucher) | 다시 타이핑 93.3~97.9% (194명) | TrOCR·ViT 처리 성능 57.7~63.7% 하락 | 시험 안 함 | 내 컴퓨터용 AI만. 결합 기호를 지우면 막힘 |
| 공개 AI로 만든 속임 노이즈 (M-Attack, FOA, Omni-Attack, Hu 2025) | 세기 16/255 이상이면 눈에 띔 | — | 글자에서 정해 둔 오답: 세기 8에서 GPT 약 25%, Claude 4~5% [2차 자료]. 세기 16~32에서 17.5~52.5% | GPT·Gemini가 가장 잘 속고, Claude가 3~15배 잘 버팀 |
| OCR 방해 글꼴·색·움직이는 선 (ACIVS) | 3/5 (글꼴 3은 2/5) | OCR을 노리고 설계 | 대부분 약 90~100% 읽힘. ChatGPT만 예외 | AI마다 차이가 큼 |
| 구름 흐림 (ACIVS) | 4/5 | — | 4개 AI 약 5% | 4개 AI 공통(표본·버전 안 적음) |
| 착시·숨긴 글자 (IllusionCAPTCHA, IlluChar, SemVink) | 86.95%(첫 시도)~99.5% | — | 0~25.8%, 줄인 뒤 41.9~100% | 처음엔 함께 막혔고, 간단한 처리로 함께 깨짐 |
| 겹친 그림 글꼴 (Decoy Font) | 개별 시연 | — | ChatGPT·Gemini 시연 [제작자 주장] | 코드를 돌리는 AI 에이전트는 알아챔(제작자 인정) |
| 글자 조각 다시 붙이기 (Visible Yet Unreadable) | 원어민 100% (10명) | — | 0~5.2% (중국어) | 여러 AI [철회 논문] |
| 표현 바꿔 숨기기 (SmuggleBench) | 사람은 읽을 수 있다고 함(수치 미확인) | — | GPT-5·Qwen3-VL 90% 넘게 속음 | 추가 학습으로 효과 줄어듦 |
| 움직임으로만 보이는 글자 (SpookyBench, MVCAP) | 98.0% (6명), 99.6% (30명) | — | 0%, 보기 6개 중 13.8~20.8% | AI 10~27개 공통. 움직임 계산을 거치면 50점대 |
| 시간 나눠 가리기 (TPM) | 타이핑 95.98%, 1분에 1.38단어 느려짐 (106명) | 짧게 찍으면 94.1→5.0~16.2%. 150장 평균이면 47.9~73.4% 복원 [옛 OCR] | 공개 AI 최고 77.8% 정확히 읽음 | 카메라 1대 설정 |
| 노이즈 + 통계로 찾아내기 (FFwF) | 사람 실험은 조사 노트에서 확인 못 함(그림 노이즈 세기 16) | — | 정답률 90~96% 그대로, 비밀 오답 1.87~8.18% → 20문항으로 찾아냄 | GPT-5.4 계열은 가려내지 못함 |
| 읽기 화면 변형 (AIRRI) | 초기 평가만 | 글자 오류율 2.3~100% | 평가 안 함 | — |

**표 B. 실제로 쓸 때: 압축·캡처·촬영, 내용 종류, 매체, 접근성**

| 기법 | 압축·크기 조절 | 화면 캡처 | 인쇄·화면 → 휴대폰 촬영 | 한글·수식·표·그래프 | 일반 이미지·PDF·인쇄 | 접근성 |
|---|---|---|---|---|---|---|
| 특정 인식기 맞춤 노이즈 | FAWA는 10픽셀만 옮겨도 성공 50% 미만. RTC는 필터 15종을 거치면 최대 0.1771 | — | 인쇄·스캔 성공 예시 1건(노이즈 5배 필요) | 중국어는 노이즈가 훨씬 커짐(PSNR 19.46) | 그림으로는 가능, 문서마다 따로 만들어야 함 | 논의 없음 |
| 글자 밑 무늬 깔기 | UDUP는 강하다고 주장 [수치 미확인] | ProTegO는 캡처를 평가 절차로 씀 | 시험 안 함 | UDUP는 언어와 상관없다고 주장 | 디지털 문서 | 논의 없음 |
| 공개 AI로 만든 속임 노이즈 | JPEG에서 Claude 성공 14~22% (FOA 표) | 디지털 입력만 | 시험 안 함 | 한국어·수식 연구 없음 | 그림으로는 가능, 인쇄는 확인 안 됨 | 노이즈가 크면 읽기 어려워짐 |
| 글꼴·색·선 (ACIVS) | 시험 안 함 | 캡처 입력을 전제로 평가 | 시험 안 함 | 영어 알파벳만 | 글꼴은 PDF 가능. 색 변화·움직이는 선은 화면 필요 | 읽기 쉬움 3/5 이하 |
| 구름 흐림 | 시험 안 함 | 설계상 캡처 한 장에 정보가 없음 | 영상 촬영은 시험 안 함 | 시험 안 함 | 불가: 커서를 움직이는 전용 화면 필수 | 저시력·손 사용이 불편한 학생에게 불리 (해석) |
| 착시·숨긴 글자 | 줄이기·흐리기가 오히려 해독을 도움 | 캡처 한 장에 그대로 담김 | 멀리서·흐리게 찍으면 오히려 해독을 도울 수 있음 (해석) | 한 글자(한자 170자 포함)까지. 문단·수식 없음 | 멈춘 그림·인쇄 가능 | 평가 안 함. 문화·나이에 따른 차이를 저자가 인정 |
| 겹친 그림 글꼴 | 줄이기·흐리기로 숨은 글자 드러남 | — | — | 확인 안 됨 | 글꼴이라 복사·붙여넣기 하면 원문이 드러남 | 장애 학생을 배제한다는 경고 |
| 움직임으로만 보이는 글자 | 녹화·압축 평가 안 함 | 설계상 한 장은 점뿐(직접 실험 없음) | 휴대폰 영상 + 움직임 계산이면 50점대 | 단어·4글자 정도 | 불가: 1초 20장 이상 재생 필요, 인쇄 불가 | 웹 접근성 지침 2.2.2와 충돌, 광과민·멀미 우려 (해석) |
| 시간 나눠 가리기 (TPM) | — | 화면 한 장만 담김 | 1/32초 길게 찍기와 150장 평균에서 47.9~73.4% 복원 | 영어 짧은 문구 | 불가: 1초 200~240장 전용 화면 | 화면 안정감 2.62/5, 편안함 3.06/5 |
| 노이즈 + 통계로 찾아내기 (FFwF) | 노이즈를 만들 때 무작위 자르기·크기 조절만 섞음 | 확인 안 됨 | 확인 안 됨 | 그림 있는 객관식. 한국어 없음 | 가능: 일반 그림 | 시험지를 읽기 어렵게 거의 만들지 않음 (해석) |

### 3-1. 일곱 기준별 해석

**사람이 읽기 쉬운가.** 시험에 필요한 기준(모든 학생이 모든 글자를 잘못 읽지 않음)으로 숫자를 잰 기법은 거의 없다. 정확도를 숫자로 낸 것은 RTC(91.25%), Boucher(93.3~97.9%), IllusionCAPTCHA(86.95%), SpookyBench(98.0%), MVCAP(99.6%), IlluChar(99.0~99.5%), TPM(타이핑 95.98%) 정도다. **읽는 시간을 잰 연구는 RTC(8.5초 대 7.5초)와 TPM(1분에 1.38단어 느려짐)뿐이다.** 86~98%라는 숫자는 다시 풀 수 있는 사람 확인 퀴즈에는 충분하다. 하지만 수식 기호 하나만 잘못 읽어도 문제가 바뀌는 시험에서는 1~14%의 잘못 읽기가 치명적이다(해석)([ar5iv RTC](https://ar5iv.labs.arxiv.org/html/2101.02483); [Boucher](https://arxiv.org/html/2306.07033v2)).

**옛 OCR과 최신 AI의 차이.** 이 기준에서 차이가 가장 크다. 옛 OCR은 흑백 변환과 밝기 대비에 기댄다. 그래서 색 대비 조작, 배경 무늬, 미세한 노이즈에 쉽게 무너진다(RTC: Baidu OCR 0.00, TPM: 5.0%). 최신 AI는 색 정보 전체와 문맥 짐작을 함께 쓴다. 그래서 같은 종류의 방해에도 약 90% 넘게 읽어 낸다(ACIVS 색 왜곡). TPM에서도, OCR 복원율이 5.0~16.2%로 떨어진 같은 연구의 0.5m 거리 간단 시험에서 가장 좋은 AI가 77.8%를 읽었다(이 시험의 노출 시간·설정은 확인 못 함). **OCR 성적만 보면 최신 AI에 대한 보호 효과를 부풀리게 된다.**

**여러 AI에서 같은 결과가 나오나.** 속임 노이즈는 모든 논문에서 같은 순서를 보인다. GPT 계열과 Gemini가 가장 잘 속고 Claude가 가장 잘 버틴다. 문서 AI의 내부를 보고 만든 공격(WASP)은 같은 계열 AI끼리만 통한다([WASP](https://arxiv.org/abs/2610.15728)). 여러 회사의 AI가 함께 막힌 것은 움직임으로만 보이는 글자(MVCAP 10개 AI), 처음 나왔을 때의 착시(IlluChar 6개 AI), ACIVS 구름 흐림(4개 AI)뿐이다. 그중 착시는 간단한 처리 한 번에 모든 AI에서 함께 깨졌다.

**압축·크기 조절·캡처·인쇄 후 촬영.** 가장 큰 빈칸이다. **인쇄하거나 화면에 띄운 뒤 휴대폰으로 찍어 GPT-4o·Claude·Gemini에 넣는 과정을 숫자로 평가한 연구는 하나도 찾지 못했다.** 인쇄·스캔 근거는 Tesseract 대상 예시 1건(2018)뿐이다. 최신 AI 공격 논문들은 JPEG 압축을 노이즈를 만들 때 섞는 용도로만 썼다. 멈춘 착시에서는 압축·줄이기가 흐리기처럼 작용해 오히려 뚫는 쪽을 돕는다([SMSP](https://arxiv.org/html/2603.23118v1)). 시간 나눠 보여 주기에서는 길게 찍기와 여러 장 합치기가 보호를 지운다([TPM](https://api.semanticscholar.org/graph/v1/paper/DOI:10.1109/ACCESS.2026.3749588?fields=title,abstract,year,venue,authors)).

**한글·영어·수식·표·그래프.** **한글을 대상으로 한 글자 인식 방해나 최신 AI 속임 연구는 찾지 못했다.** 알파벳이 아닌 글자에 대한 근거는 FAWA의 중국어 예시(노이즈가 커져야 함), IlluChar의 한자 한 글자, 철회된 한자 조각 논문뿐이다. 한국어 근거는 글자 수준에서 단어를 비튼 데이터 KOTOX가 유일하다([KOTOX](https://arxiv.org/html/2510.10961v2)). 수식·표·그래프를 노린 속임 연구도 없다. 일반 노이즈 평가 연구 OCR-Robust가 "차트와 표는 문서형 입력보다 훨씬 깨지기 쉽다"고 보고한 정도가 약한 단서다([arXiv](https://arxiv.org/abs/2606.26041)). 한글 음절은 자음·모음을 2차원으로 조합하므로, 한자 조각 다시 붙이기와 구조가 비슷하다. 하지만 실제 근거는 없다(해석). 수학 문항은 형식이 정해져 있어, 일부만 보여도 최신 AI가 문맥으로 되살리기 쉽다(해석).

**PDF·인쇄 시험지에 쓸 수 있나.** 일반 파일(PNG, JPEG, PDF)에 담을 수 있는 것은 위치·색 변형, 워터마크, 배치뿐이다. PDF는 화면을 언제 바꿔 그릴지 정할 수 없어서 시간을 나눠 보여 줄 수 없다. 캡처를 막을 수도 없다. 종이는 눈과 카메라 사이의 거의 유일한 실질적 차이인 '시간'을 포기한 매체다. 남는 위치·색 변형은 인쇄·촬영에 약하다([Kurakin](https://arxiv.org/pdf/1607.02533v4); [Song & Shmatikov](https://ar5iv.labs.arxiv.org/html/1802.05385)). Decoy 같은 글꼴 방식을 디지털 PDF에 쓰면 복사·붙여넣기만으로 원문이 드러난다([remio](https://www.remio.ai/post/decoy-font-hides-text-from-ai-but-its-spatial-frequency-trick-has-an-expiration-date)).

**접근성과 시각장애 학생의 보조 기술.** **"AI가 못 읽는 시험지"는 곧 시각장애 학생이 쓰는 글자 인식·화면 읽기·그림 설명 앱도 못 읽는 시험지다.** 이런 보조 기술 상당수가 같은 계열의 AI를 쓴다(해석). W3C는 일그러진 글자를 읽게 하는 사람 확인 퀴즈가 시각장애·저시력·난독증 사용자에게 가장 어려운 과제라고 지적하고, 대신 풀 수 있는 다른 과제를 꼭 주라고 권고한다([W3C](https://www.w3.org/TR/turingtest/)). 깜빡이는 방식은 웹 접근성 지침 2.3.1(1초에 3번 넘게 깜빡이면 안 됨, 밝기 10% 이상 변화 기준)과 충돌할 수 있다([W3C 2.3.1](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html)). 움직이는 글자는 멈추면 사라지므로, 2.2.2(멈출 수 있는 수단 제공)와 근본적으로 충돌한다([W3C 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html)). 글자를 그림으로 넣으면 1.4.5에도 걸린다([W3C 1.4.5](https://www.w3.org/WAI/WCAG22/Understanding/images-of-text.html)). 광과민 발작 위험 대역은 1초에 3~60번, 특히 15~20번 깜빡일 때다 **[검색 요약]**([Fisher 2022](https://repository.essex.ac.uk/34275/1/Epilepsia%20-%202022%20-%20Fisher%20-%20Visually%20sensitive%20seizures%20An%20updated%20review%20by%20the%20Epilepsy%20Foundation.pdf)). 장애 학생용 시험지를 따로 만들면 그 경로가 곧 AI 우회로가 된다(해석). AI 방지 기법이 시각장애 학생에게 미치는 영향을 **숫자로 잰 연구는 찾지 못했다.** 눈을 쓰지 않는 대안으로는, 시각장애인 36명을 포함한 63명이 첫 시도에 100% 통과한 소리 착시 퀴즈 IllusionAudio가 있다([arXiv](https://arxiv.org/html/2601.08516v1)).

## 4. 여섯 조건을 한꺼번에 만족한 연구는 없다

이 조사에서 세운 여섯 조건은 다음과 같다. ① 사람이 글자를 95% 이상 정확히 읽음, ② 읽는 시간이 거의 늘지 않음, ③ AI의 5지선다 정답률이 찍기 수준(20%)에 가까움, ④ 전용 화면 없이 일반 이미지·PDF에서 쓸 수 있음, ⑤ 특정 AI에만 통하는 게 아님, ⑥ 휴대폰 촬영·화면 캡처를 해도 효과가 남음. 후보 연구를 하나씩 맞춰 본 결과는 아래와 같다.

| 후보 | ① 사람 95% 이상 | ② 읽는 시간 | ③ 5지선다 약 20% | ④ 일반 파일 | ⑤ 특정 AI만이 아님 | ⑥ 촬영·캡처에 강함 |
|---|---|---|---|---|---|---|
| SpookyBench (CVPR 2026) | 만족 98.0% (6명) | 재지 않음 | (읽기 과제) AI 0% | 불만족: 1초 20장 이상 영상 | 만족: 여러 AI, 추가 학습 후에도 0% | 캡처는 설계상 만족(실험 없음). 영상 + 움직임 계산이면 50점대 |
| MVCAP (ACM MM 2026) | 만족 99.6% (30명) | 보고 안 함 | **가장 가까움**: 보기 6개 중 13.8~20.8% (찍기 16.7%) | 불만족: 1초 30장 영상 | 만족: 실제 AI 서비스·공개 AI 10개 | 평가 안 함 |
| IlluChar / IllusionCAPTCHA | 만족 99.0~99.5% / 불만족 86.95% | 재지 않음 | AI 읽기 1.2~25.8% | 만족: 멈춘 그림 | 처음엔 만족 | **불만족**: 줄이기로 41.9~100% |
| ACIVS 구름 흐림 | 5점 중 4 (% 없음) | 재지 않음 | OCR 성공 약 5% (풀이는 재지 않음) | 불만족: 커서 조작 필요 | 4개 AI (버전 안 적음) | 캡처는 설계상 만족. 영상은 평가 안 함 |
| TPM (IEEE Access 2026) | 만족: 타이핑 95.98% (106명) | 가까움: 1분에 1.38단어 느려짐 | **불만족**: AI 77.8% 정확히 읽음 | 불만족: 1초 240장 전용 화면 | 불만족(공개 AI 간단 시험만) | **불만족**: 길게 찍기·평균으로 47.9~73.4% |
| FFwF (2026) | 재지 않음 | 영향 적음 (해석) | **불만족**: 정답률 90~96% 그대로(목적이 찾아내기) | 만족 | 부분: GPT-5.4 계열은 가려내지 못함 | 확인 안 됨 |
| 공개 AI로 만든 속임 노이즈 (Omni-Attack 등) | 재지 않음. 세기 16 이상이면 눈에 띔 | 재지 않음 | **불만족**: 글자 읽기 속임 4.3~25.2% | 만족(디지털) | 불만족: Claude가 3~15배 잘 버팀 | 확인 안 됨. JPEG에서 떨어짐 |

**결론: 여섯 조건을 한꺼번에 만족하는 앞선 연구는 없다.** 조건마다 가장 가까운 연구가 서로 다르고, 그 조건들은 하나를 얻으면 다른 하나를 잃는 관계다. ③(찍기 수준 정답률)에 가장 가까운 MVCAP은 정보를 움직임에만 담기 때문에 ④(일반 파일)를 원리적으로 포기했다. 거꾸로 ④를 만족하는 멈춘 방식(착시, 속임 노이즈, ACIVS 글꼴)은 ⑥(간단한 처리·촬영에 강함)이나 ⑤(특정 AI만이 아님)에서 무너졌다. ①과 ②를 숫자로 잰 유일한 화면·카메라 연구인 TPM은 ③에서 최신 AI에 뚫렸다.

③을 시험 문항 단위로 잰 연구도 FFwF 하나뿐인데, 그마저 보호한 뒤 AI 정답률이 90% 이상이었다([FFwF](https://arxiv.org/html/2608.01112)). 참고로 MMMU-Pro에서는 글만 보고도 풀리는 문항을 걸러내고 보기를 4개에서 10개로 늘리자 GPT-4o 정답률이 64.7에서 54.0으로 떨어졌다. 보기 설계가 AI 점수에 주는 영향은 읽기 방해보다 재기 쉽다([MMMU-Pro](https://arxiv.org/html/2409.02813v3)).

모든 방식에 해당하는 더 근본적인 한계도 있다(해석). 사람이 읽을 수 있는 문항이라면 학생이 직접 타이핑하거나 말로 옮겨 AI에 넣을 수 있다. 사람과 AI가 보는 방식의 차이를 이용하는 기법은 "찍어서 묻기"라는 지름길만 막고 시간을 더 들게 할 뿐이다. 그래서 조건 ⑥을 완벽히 만족하더라도 부정행위 자체를 막지는 못한다.

## 5. 우리 팀의 실험 실패 네 건은 연구들이 보여 준 성공·실패 경계와 맞는다

**60Hz 화면에서 시간 나눠 가리기(2~3장 번갈아 보여 주기)가 실패한 이유.** 60Hz 모니터에서 2장을 번갈아 보여 주면, 한 장은 16.7ms 동안 보이고 한 바퀴는 33.3ms(1초에 30번 교대)다. 화면 캡처는 그중 한 장을 담는데, 그 한 장 안에 글자 픽셀이 상당 부분 남는다. 휴대폰 사진은 수십 ms 동안 노출해 한 바퀴 전체를 합쳐 찍으므로, 서로 보완하던 장들이 합쳐져 원래 글자가 된다(해석, TPM의 장수·노출 설정과 대조: [protocol.json](https://github.com/docandyc/temporal-pixel-masking/blob/master/data/ablations/protocol.json)). TPM은 1초 240장에서도 1/32초 길게 찍기와 150장 평균에서 47.9~73.4%가 다시 읽힘을 쟀다. 길게 찍기에 가장 강했던 '완전 반전 장(α=1.0)'은 사람 눈이 시간에 걸쳐 합쳐 볼 때도 글자 대비를 지울 것이다. 사람 눈이 합쳐 보는 시간도 수십 ms로 카메라의 긴 노출과 같은 규모이기 때문이다(해석). **사람이 시간에 걸쳐 합쳐 읽는 신호는 비슷한 노출 시간의 카메라도 합쳐 찍는다. 이것이 이 방식의 물리적 한계다.** 연구들 가운데 이 한계를 피한 것은, 정보를 장과 장 사이의 움직임에만 담아 한 장도, 여러 장의 평균도 고른 점으로 보이게 만든 SpookyBench·MVCAP 방식뿐이다([SpookyBench](https://arxiv.org/html/2505.24867v1)).

**밝기가 같은 초록↔자홍 색을 번갈아 보여 주는 방식이 실패한 이유.** 글자가 읽히는 것은 주로 밝기 차이 덕분이다. 카메라가 한 바퀴 이상을 합쳐 찍으면 눈이 보는 것과 같은 섞인 색을 기록한다. 한 바퀴의 일부만 담으면 색은 물들어도 **밝기는 그대로인** 글자가 찍히고, 최신 AI는 이것을 쉽게 읽는다(해석). ACIVS의 색 왜곡도 4개 AI에서 약 90% 읽혔다([ACIVS](https://openrepository.aut.ac.nz/bitstreams/98926a6a-4bcc-4abb-aabc-9592ad5ec666/download)). Kaleido의 색 나누기도 영상 화질을 떨어뜨렸을 뿐, 멈춘 장면 속 글자 읽기를 막는 것이 목표가 아니었다([Kaleido](https://old.sigmobile.org/mobicom/2015/papers/p372-zhangA.pdf)). 접근성 점검도 필요하다. 순수한 화면 초록(상대 밝기 약 0.715)과 자홍(약 0.285)을 그대로 쓰면 밝기 차이가 커서 웹 접근성 지침의 깜빡임 기준에 걸릴 수 있다. 실제 색값이 같은 밝기로 맞춰졌는지, 깜빡이는 면적이 기준(약 341×256 CSS 픽셀)을 넘는지 확인해야 한다(해석, [W3C 2.3.1](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html)).

**인쇄물 미세 변형(글자 흔들기, 테두리 깎기, 틈 만들기, 휘게 하기)이 실패한 이유.** 이 변형들은 특정 AI의 내부 계산으로 다듬은 것이 아니라 손으로 정한 변형이다. 무작위 노이즈는 디지털 파일에서도 GPT-4o와 Claude에 거의 0%였다([Hu et al.](https://arxiv.org/html/2505.01050)). 계산해서 다듬은 노이즈도 글자에서는 Claude 4~5%(세기 8/255)에 그쳤다([Omni-Attack 요약](https://en.papernotes.org/CVPR2026/llm_safety/omni-attack_adversarial_attacks_on_open-ended_vqa_in_black-box_multimodal_llms/)). 인쇄한 뒤 찍으면 여러 번 다듬은 노이즈의 86~90%까지 망가진다([Kurakin](https://arxiv.org/pdf/1607.02533v4)). 남은 노이즈마저 Claude가 그림을 1,568픽셀로 줄이면서 평균으로 지운다([Claude docs](https://platform.claude.com/docs/en/build-with-claude/vision)). 연구들을 보면 인쇄물 변형으로 Claude나 ChatGPT를 막을 수 있다고 기대할 근거가 없다.

**숨긴 지시문.** AI에게 몰래 지시하는 방식(프롬프트 인젝션)이라 이 보고서의 조사 범위 밖이고, 연구와 대조하지 않았다. 다만 우리 실험 결과(읽기·풀이를 막지 못함)를 계기로, 우리 방향도 학계 흐름처럼 "읽기를 막는 방어"에서 "흔적을 남기게 하는 방어"로 바뀌었다.

**지금 방향과 연구의 관계.** 우리 방향은 숨긴 답안 표기 규칙으로 AI가 쓴 답에 흔적(밀린 번호)을 남기고, 시험 뒤 그 흔적이 여러 문항에서 나오는지 확인하는 것이다. 여러 문항의 흔적을 모아 판단하는 부분은 FFwF가 직접 근거다. 비밀 오답을 고르게 만든 효과가 2~8%p 정도뿐이어도, 20문항 과제에서 정직한 학생을 잘못 의심할 확률을 약 2,900명 중 1명에서 110만 명 중 1명 수준으로 낮추며 찾아낼 수 있었다([FFwF](https://arxiv.org/html/2608.01112)). Honorlock의 함정 페이지도 "AI를 쓰는 경로에 흔적이 남게 하는" 생각의 선례다([State Press](https://www.statepress.com/article/2022/01/honorlock-lockdown-browser-test-surveillance-concerns-asu)). 노이즈 같은 기술적 보호 대신 다른 해법을 찾으라는 Hönig 외의 권고와도 맞는다([Hönig](https://arxiv.org/html/2406.12027v2)). 주의할 점도 연구에서 나온다. 첫째, 시드니대는 감독 없는 평가에서는 찾아내기를 믿지 않는다는 전제를 둔다([Sydney](https://educational-innovation.sydney.edu.au/teaching@sydney/?p=24402)). 둘째, AI가 쓴 글을 찾는 탐지기는 영어가 모국어가 아닌 학생의 에세이를 평균 61.22% 잘못 의심했고([Liang et al.](https://arxiv.org/html/2304.02819v3)), OpenAI의 탐지기는 정확도가 낮아 서비스를 접었다([OpenAI](https://openai.com/index/new-ai-classifier-for-indicating-ai-written-text/)). 따라서 **정직한 학생을 잘못 의심할 확률을 미리 숫자로 정해 공개하고**, 결과를 단독 징계 근거가 아니라 면담 같은 추가 확인을 시작하는 신호로 쓰도록 설계해야 한다. 셋째, FFwF에서도 일부 AI(GPT-5.4)는 가려내지 못했고, 일부만 베끼거나 고쳐 베끼는 경우는 다루지 않았다. 넷째, 숨긴 규칙이 학생이 문제를 직접 타이핑해 넣는 경우나 AI가 업데이트된 뒤에도 통하는지는 이 보고서 범위에서 검토하지 않았다. 이 부분은 공모전 기획서에서 한계로 밝힐 만하다(해석).

## 6. 연구 가치: 빈칸은 '휴대폰 촬영 × 실제 AI 서비스 × 한국어 시험 문항'이 겹치는 곳에 있다

**아직 아무도 하지 않은 연구(연구 공백).** 조사 노트 다섯 개가 따로따로 같은 빈칸을 가리킨다. 첫째, 인쇄하거나 화면에 띄운 뒤 휴대폰으로 찍어 실제 AI 서비스에 넣는 경로에서, 어떤 방해·속임 기법이든 숫자로 평가한 1차 연구가 없다. 둘째, 옛 OCR 공격(FAWA, RTC, UDUP, ProTegO 등)을 GPT·Claude·Gemini에 다시 넣어 본 독립 재현이 없다. 셋째, 한국어·수식·표·그래프를 대상으로 한 읽기 방해 연구가 없다. 넷째, 시험 문항 단위의 사람 읽기 시간과 정확도, 저시력·난독증 학생 데이터가 없다. 다섯째, "시험 문항 보호가 사람 확인 퀴즈와 어떻게 다른가"를 체계적으로 다룬 연구가 없고, CSEDU 2025가 앞으로의 과제로 언급했을 뿐이다([CSEDU 2025](https://www.scitepress.org/publishedPapers/2025/132061/pdf/index.html)). 가장 가까운 ACIVS 2025도 표본, AI 버전, 질문 문장을 적지 않았다. 따라서 **같은 질문을 엄밀한 방법으로 다시 재기만 해도 연구 기여가 된다.**

**컴퓨터 비전·멀티모달 AI 연구로서의 가치.** 이 주제는 최신 AI의 '눈'(그림을 읽는 부분)이 실제로 무엇에 기대는지를 묻는 진단 연구다. 연구들은 이미 다섯 가지 가설을 내놓았다. SpookyBench는 AI가 한 장 한 장의 모양에 지나치게 기댄다고 진단했다. SMSP는 자잘한 배경 무늬가 크게 봐야 보이는 글자에서 AI의 주의를 빼앗는다는 '자잘한 무늬 쏠림'(high-frequency attention bias)을 제시했다. 수능 지구과학 연구는 AI가 도식 속 기호의 뜻을 해석하지 못하는 '보기와 이해 사이의 틈'(Perception-Cognition Gap)을 지적했다([arXiv](https://arxiv.org/abs/2512.15298)). MMMU-Pro는 글자를 잘 읽는다고 그림과 글을 함께 잘 추론하는 것은 아니라고 보였고, Omni-Attack은 대비가 큰 글자 그림에는 노이즈를 넣을 픽셀이 적다고 설명했다. "사람은 읽는데 AI는 못 읽는 조건"과 "간단한 처리 한 번에 AI가 다시 읽는 조건"의 경계를 재면, 이 가설들을 직접 확인할 수 있다.

**학부 연구생 수준에서 할 수 있는 실험.** 핵심은 기법을 새로 만드는 것보다, **뚫는 쪽이 맞춰 대응하는 경우(적응형 공격자)까지 포함해 재는 것**이다. 대부분의 앞선 논문이 건너뛴 부분이기 때문이다. 아래 설계는 조사 노트의 근거를 조합한 제안이다(해석).

| 요소 | 구성 |
|---|---|
| 문항 | 한국어 5지선다 문항(KoNET 형식을 참고해 직접 만든 문항). 글·수식·표·그래프 유형을 고르게 넣음 |
| 기법 | 아무 처리 안 한 기준, ACIVS식 글꼴·색, SMSP 공개 코드로 만든 착시, 공개된 M-Attack/FOA 코드의 속임 노이즈, FFwF 공개 코드의 비밀 오답 노이즈. 화면 시험이라면 TPM 코드와 SpookyBench 생성기 |
| 경로 | 디지털 원본, JPEG·크기 조절, 화면 캡처, 모니터 → 휴대폰 촬영, 인쇄 → 휴대폰 촬영 |
| AI | 실제 AI 서비스 3종(GPT, Claude, Gemini)과 공개 AI 1~2종(예: Qwen3-VL-8B) |
| 뚫는 쪽의 처리 | 줄이기·흐리기(SemVink, SMSP), 노이즈를 더한 뒤 확대하기(Hönig), 여러 장 평균·움직임 계산(TPM, SpookyBench) |

**데이터, 평가 지표, 계산 자원.**

| 구분 | 내용 |
|---|---|
| 데이터 | KoNET(수능·검정고시 2,377문항, 문항마다 그림 1장)([arXiv](https://arxiv.org/html/2502.15422v1)), 2026 수능 수학 평가 자료([arXiv](https://arxiv.org/abs/2511.18649)), MMMU-Pro 그림 전용 설정([arXiv](https://arxiv.org/abs/2409.02813)), SpookyBench 데이터·생성기([HF](https://huggingface.co/datasets/timeblindness/spooky-bench)), MVCAP·SMSP·TPM·FFwF·UDUP·ProTegO 공개 코드 |
| 읽기 지표 | 글자 오류율, 완전 일치 비율(TPM 방식) |
| 풀이 지표 | 5지선다 정답률, 그리고 찍기(20%)와 차이가 나는지 통계 검사(이항검정) |
| 사람 지표 | 글자 인식 정확도, 읽는 시간(초, 1분에 읽는 단어 수), 읽기 쉬움·안정감·편안함 5점 척도(TPM 방식) |
| 찾아내기 지표 | AI 쓴 학생을 95% 찾아낼 때 정직한 학생을 잘못 의심할 확률(FFwF 방식) |
| 접근성 점검 | 웹 접근성 지침 2.3.1의 밝기 변화량과 깜빡이는 면적 |
| 계산 자원 | 실제 AI 서비스 평가는 인터넷으로 묻는(API) 방식이라 GPU가 거의 필요 없다. 80억 개 매개변수(8B)급 공개 AI 실행과 CLIP 계열 속임 노이즈 만들기에는 GPU 1장이 필요하다. FFwF의 제작용 AI 6개에는 270억 개(27B)짜리가 있어 무겁지만, SmolVLM2-2.2B·Qwen3-VL-8B 같은 작은 AI로 줄인 재현은 학부 수준에서 가능할 것이다(해석) |

**기존 사람 확인 퀴즈 연구와 다른 점.** 근거 논문은 없고, 조사 노트에서 구조를 비교해 나온 차이다(해석). 퀴즈의 답은 출제자가 아는 짧은 무작위 문자열이지만, 시험은 학생이 뜻이 있는 긴 글을 이해해야 한다. 퀴즈는 사람 정확도 87~93%와 다시 풀기를 받아들이지만, 시험은 모든 학생이 모든 글자를 잘못 읽지 않아야 한다. 퀴즈를 뚫는 쪽은 매번 실시간으로 싸게 풀어야 하지만, 시험을 뚫는 쪽은 문항마다 한 번만 읽으면 되고 시간과 처리 방법에도 여유가 있다. 시험에는 학생이 직접 다시 타이핑하는 우회로가 있고, 문항이 매번 새로 만들어지지 않으므로 한 명이 풀면 모두가 나눠 볼 수 있다. IllusionCAPTCHA의 "100% 속임"도 글자를 못 알아보게 한 것만이 아니라, 4지선다의 함정 보기(긴 설명을 고르는 AI의 경향)에 기댔다([IllusionCAPTCHA](https://arxiv.org/html/2502.05461v2)). 이것은 읽기 방해가 아니라 오답 유도라는 점에서 FFwF나 우리 방향과 더 가깝다.

**논문으로 낼 수 있을지와 예상 한계.** 비슷한 문제 설정이 ACIVS 2025와 CSEDU 2025에 실렸으므로, 교육 응용 컴퓨터 비전 학회 수준에서 측정·평가 논문은 현실적이다. 기여는 "휴대폰 촬영 포함, 한국어 문항, 사람 읽기 시간, 맞춰 대응하는 공격자"라는 네 빈칸을 한 번에 채우는 데 있다. 결과가 부정적이어도("어떤 멈춘 기법도 휴대폰 촬영 뒤 최신 AI를 막지 못한다") 가치가 있다. Hönig 외처럼 보호 주장을 체계적으로 반박한 연구가 크게 주목받은 선례가 있기 때문이다(학회 표기는 노트마다 확인 상태가 엇갈림). 예상 한계는 네 가지다. 가장 큰 것은 결과가 금방 낡는다는 점이다. 착시 퀴즈는 나온 지 몇 달 만에 깨졌고, M-Attack 저자도 새 AI에서의 효과를 "완전히 보장할 수 없다"고 썼다([M-Attack](https://arxiv.org/html/2503.10635v2)). 실제 AI 서비스는 같은 질문에도 답이 달라지고 버전이 바뀐다. 사람 실험은 표본이 작고 연구윤리 승인이 필요하며(해석), TPM도 깜빡이는 화면 때문에 참가자 선별 절차와 중단 장치를 두었다([TPM README](https://github.com/docandyc/temporal-pixel-masking/blob/master/README.md)). 수능 문항 같은 실제 시험 문항을 쓰면 저작권 문제도 생긴다(해석).

## 7. 최종 정리: 핵심 논문 15편, TOP 5, 실현 가능성, 앞으로의 연구 방향

### 7-1. 관련 논문 15편 (이 조사의 목적과 가까운 순)

| 순위 | 논문 (연도, 학회) | 저자 | 핵심 내용과 결과 | 링크 | 믿을 만한 정도 |
|---|---|---|---|---|---|
| 1 | Legibility vs. Extractability (2025, ACIVS) | M. Nguyen, K. Tran, T. H. Huynh | 학생 캡처 문제. 글꼴·색·선은 실패, 구름 흐림만 4개 AI 약 5% | [PDF](https://openrepository.aut.ac.nz/bitstreams/98926a6a-4bcc-4abb-aabc-9592ad5ec666/download), [demo](https://cv.aut.ac.nz/nFonts) | [최신 AI], 표본 안 적음·앞뒤 안 맞음 |
| 2 | Fighting Fire with Fire (2026, arXiv) | T. Braun, J. Grebe, L. Rethfeld, M. Rohrbach | 그림 노이즈로 비밀 오답 유도 + 통계로 찾아내기. 20문항으로 잘못 의심할 확률 약 2,900명 중 1명~110만 명 중 1명 | [arXiv](https://arxiv.org/abs/2608.01112), [code](https://github.com/multimodal-ai-lab/fighting-fire-with-fire) | [최신 AI], 심사 전 논문 |
| 3 | Temporal Pixel Masking (2026, IEEE Access) | Z. Huang, C. Xing | 1초 240장, 서로 보완하는 화면 여러 장. OCR 94.1→5.0%, 그러나 평균 내면 47.9~73.4%, AI 77.8% | [DOI](https://doi.org/10.1109/ACCESS.2026.3749588), [code](https://github.com/docandyc/temporal-pixel-masking) | [옛 OCR]+공개 AI, 참가자 수 불일치 |
| 4 | Time Blindness / SpookyBench (2026, CVPR) | U. Upadhyay, M. Ranjan, Z. Shen, M. Elhoseiny | 움직임으로만 보이는 글자. 사람 98%, AI 0%, 움직임 계산이면 50점대 | [arXiv](https://arxiv.org/html/2505.24867v1), [project](https://timeblindness.github.io/) | [최신 AI, 원문 확인] |
| 5 | MVCAP: Invisible in Space, Visible in Time (2026, ACM MM) | Z. Zhang, D. Rong, Z. Chen, Z. Zhang, X. Min, G. Zhai | 사람 99.6%, GPT-5.4·Claude-Opus-4.6·Gemini-3.1-Pro는 보기 6개 중 찍기 수준 | [arXiv](https://arxiv.org/html/2609.27461v2), [code](https://github.com/zeyu1998/MVCAP) | [최신 AI, 원문 확인] |
| 6 | Omni-Attack (2026, CVPR) | K. Hu, W. Yu, L. Zhang, A. Robey, A. Zou, H. Hu, C. Xu, M. Fredrikson | 실제 AI 서비스의 그림 질문 답하기에 통하는 속임 노이즈. 글자 읽기가 가장 어려움(Claude 4.3~4.6%) | [poster](https://cvpr.thecvf.com/virtual/2026/poster/39441), [요약](https://en.papernotes.org/CVPR2026/llm_safety/omni-attack_adversarial_attacks_on_open-ended_vqa_in_black-box_multimodal_llms/) | [최신 AI], 세부 수치는 [2차 자료] |
| 7 | Transferable Adversarial Attacks on Black-Box VLMs (2025, arXiv) | K. Hu 외 (CMU) | 영수증 글자를 정해 둔 오답으로 17.5~52.5%(세기 16~32/255, 눈에 띔), 무작위 노이즈는 거의 0 | [arXiv](https://arxiv.org/html/2505.01050) | [최신 AI, 원문 확인] |
| 8 | SMSP / IlluChar (2026, arXiv) | J. Tu, R. Guo, Z. Guo, J. Yang, S. Cui, M. Huang | 착시 글자 사람 99%, AI 1.2~25.8%. 흐리기·줄이기로 41.9~88.6% 회복 | [arXiv](https://arxiv.org/html/2603.23118v1), [code](https://github.com/Tujz2023/SMSP) | [최신 AI, 원문 확인] |
| 9 | SemVink / HC-Bench (2025, EMNLP) | S. Li, Y. Cai, Y. Wang | 숨긴 글자 0~5.36% → 32~128픽셀로 줄이면 91.07~100% | [arXiv](https://arxiv.org/html/2506.02803v3) | [최신 AI, 원문 확인], 사람 정확도 보고 안 함 |
| 10 | IllusionCAPTCHA (2025, WWW) | Z. Ding, G. Deng, Y. Liu, J. Ding, J. Chen, Y. Sui, Y. Li | 그림 생성 AI로 만든 착시. GPT-4o·Gemini 0.00%, 사람 첫 시도 86.95% | [arXiv](https://arxiv.org/html/2502.05461v2) | [최신 AI, 원문 확인], 적은 표본 |
| 11 | Adversarial Perturbations Cannot Reliably Protect Artists (2024/25) | R. Hönig, J. Rando, N. Carlini, F. Tramèr | Glaze·Mist 등 노이즈 보호가 '노이즈 더한 뒤 확대'로 무력화. 지키는 쪽이 불리한 비대칭 | [arXiv](https://arxiv.org/abs/2406.12027) | [원문 확인], 학회 표기 노트마다 다름 |
| 12 | AIRRI (2026, arXiv) | Salaun, Ayon, Mahmood, Wallace | 교육용 '사람은 읽고 기계는 버티는' 읽기 화면. 글자 오류율 2.3~100%, 최신 AI 평가 없음 | [arXiv](https://arxiv.org/abs/2610.18724) | [옛 OCR] |
| 13 | Making MLLMs Blind / SmuggleBench (2026, ACL) | Z. Li 외 | 표현 바꾸기로 GPT-5·Qwen3-VL 90% 넘게 속임(검열 피하기 과제), 추가 학습으로 줄어듦 | [arXiv](https://arxiv.org/abs/2604.06950), [code](https://github.com/zhihengli-casia/smugglebench) | [최신 AI], 바꾼 방식 세부 확인 못 함 |
| 14 | ProTegO (2023, ACM MM) / UDUP (2023, ACM MM) | Y. He 외 / J. Deng 외 | 캡처 후 OCR로 글자 뽑기를 막는 방어용 밑무늬, 상용 OCR API 대상 | [ProTegO](https://github.com/Ruby-He/ProTegO), [UDUP](https://arxiv.org/abs/2308.02369) | [옛 OCR, 수치 미확인] |
| 15 | MMMU-Pro (2025, ACL) | X. Yue 외 | 사진·캡처로만 문제를 넣는 설정. 글자 읽기 92.3%로 걸림돌은 추론, 2026년 '다 풀린 시험' | [arXiv](https://arxiv.org/abs/2409.02813), [Vals.ai](https://vals.ai/benchmarks/mmmu) | [최신 AI, 원문 확인] |

순위 밖에도 참고할 연구가 있다. "Visible Yet Unreadable"(한자 조각 다시 붙이기, AI 0~5.2%)은 **철회된 논문**이므로 인용하면 안 된다([HTML v2](https://arxiv.org/html/2509.06996v2)). Song & Shmatikov 2018과 Kurakin 외 2016은 2022년 이전이지만, 인쇄·촬영을 거치며 노이즈가 얼마나 망가지는지 이해하는 데 꼭 필요한 기초 연구다.

### 7-2. 가장 참고할 만한 TOP 5

**1. Nguyen 외, ACIVS 2025.** 문제 설정(학생이 캡처 → 최신 AI)이 이 조사와 같다. ChatGPT, DeepSeek, Claude, Gemini를 함께 잰 유일한 글자 방해 논문이다. 멈춘 방해물은 실패하고 '캡처 한 장에 정보가 없을 때'만 통한다는 핵심 교훈을 준다. 연구 방법이 약하다는 점 자체가 재현 연구의 출발점이 된다.

**2. Braun 외, Fighting Fire with Fire 2026.** 그림 노이즈를 '막기'가 아니라 '찾아내기'에 쓰는 전환을 실제 AI 서비스와 엄밀한 통계로 보였다. 코드도 공개돼 있다. 우리 방향에 가장 직접적인 학술 근거이고, 잘못 의심할 확률을 어떻게 설계할지 보여 주는 교본이다.

**3. Huang & Xing, Temporal Pixel Masking 2026.** 실제 카메라, 106명 사용성 평가, 최신 AI 간단 시험을 갖춘 유일한 시간 나눠 가리기 연구다. 길게 찍기와 여러 장 평균이 보호를 지운다는 사실을 숫자로 보여, 우리 팀의 실패를 정량적으로 설명한다. 실험 절차도 공개돼 있다.

**4. Upadhyay 외, SpookyBench (CVPR 2026)과 짝 연구 MVCAP (ACM MM 2026).** "사람 95% 이상, AI 거의 0~찍기 수준"을 서로 다른 연구진이 거듭 확인한 유일한 계열이다. 정보를 한 장의 모양이 아니라 시간에 따른 움직임에만 담는다는 원리를 정했다. 화면 기반 시험이 갈 수 있는 최대치를 보여 준다.

**5. Hönig 외 2024/25.** 노이즈로 지키는 방식이 왜 구조적으로 실패하는지 설명하는 기준점이다. 노이즈를 지우는 처리가 값싸다는 점과, 지키는 쪽이 먼저 정해야 하는 비대칭을 다룬다. 공모전 기획서에서 "왜 시험지를 바꾸는 대신 찾아내기인가"를 설명하는 데 그대로 쓸 수 있다.

### 7-3. 현실적으로 가능한가

매체마다 결론이 다르다. **종이 시험지와 일반 이미지·PDF에서 "사람은 읽고 최신 AI는 못 읽게" 만드는 기술은, 지금까지의 연구로 볼 때 가능성이 매우 낮다.** 이유는 세 가지다. 미세한 노이즈는 촬영·크기 조절·문맥 짐작에 지워진다. 큰 구조 변경은 사람이 먼저 읽기 어려워진다. 사람의 보는 방식을 흉내 낸 착시는 간단한 그림 처리로 깨진다.

**전용 화면 앱에서는 움직임으로만 보이는 글자만 원리적인 차이를 보인다.** 하지만 문항 전체가 아니라 단어 정도만 담을 수 있다. 휴대폰 영상과 움직임 계산에 일부 뚫리고, 접근성 기준과 충돌한다.

어느 매체든 학생이 직접 타이핑하는 우회는 막을 수 없다. 따라서 현실적인 길은 **읽기 방해가 아니라, 시험 뒤 찾아내기(통계적 흔적)와 운영 관리(대면 시험, 기기 금지)를 함께 쓰는 것**이다. 한국 대학과 시드니대의 실제 대응도 이 방향이다.

### 7-4. 앞으로의 연구 방향 3가지

**방향 1: 휴대폰 촬영까지 포함한 한국어 시험 문항의 최신 AI 읽기·풀이 평가.** 멈춘 기법(글꼴, 색, 착시, 속임 노이즈)을 디지털 원본, JPEG, 화면 캡처, 모니터 → 휴대폰 촬영, 인쇄 → 휴대폰 촬영의 다섯 경로에 통과시킨다. 줄이기·확대·여러 장 평균처럼 뚫는 쪽이 맞춰 대응하는 처리를 포함하고, 실제 AI 서비스·공개 AI의 5지선다 정답률과 사람의 정확도·읽는 시간을 함께 기록한다. 연구의 가장 큰 빈칸 세 가지(인쇄·촬영, 한국어, 읽는 시간)를 한 번에 채우며, 학부 수준의 자원으로 할 수 있다.

**방향 2: 통계적 흔적 찾기를 한국어 시험으로 넓히고, 촬영에 버티는지와 잘못 의심할 확률 관리를 확인.** FFwF 방식으로 비밀 오답을 고르게 하는 효과가 휴대폰으로 다시 찍은 뒤에도 남는지, 학생이 일부만 베끼거나 고쳐 쓸 때 찾아낼 확률이 얼마나 떨어지는지 잰다. 보기 수를 늘리면 AI 점수가 낮아지는 동시에 특정 오답이 우연히 겹칠 확률도 낮아져 찾아낼 확률이 오를 수 있는데, 이 효과를 확인할 가치가 있다(해석). 운영 면에서는 미리 정해 둔 '잘못 의심할 확률' 상한 아래에서 결과를 "추가 확인을 시작하는 신호"로 쓰는 설계를 검증한다. 우리 앱의 방향을 학술 연구로 넓히는 길이며, AI가 업데이트될 때마다 다시 맞춰야 한다는 문제(GPT-5.4에는 통하지 않음)를 정면으로 다뤄야 한다.

**방향 3: 화면 시험에서 움직임으로만 보이는 글자를 일부에만 쓰고 접근성을 평가.** 문항 전체가 아니라 핵심 숫자 조건이나 보기 번호만 움직임으로 보여 주는 혼합 방식을 만들고, 사람의 읽기 속도·정확도와, 빠른 휴대폰 영상 + 장면 차이 보기·움직임 계산 공격에 얼마나 버티는지를 함께 잰다. 점들을 같은 축에서 반대 방향으로 흐르게 하고 점마다 사라지는 시간을 무작위로 하면 길게 찍은 사진에 남는 흔적이 줄어드는지도 확인한다(이론상의 가설, 확인 안 됨). 웹 접근성 지침 2.3.1과 2.2.2를 지키는지도 함께 평가해야 한다. 지금 유일하게 원리적인 차이가 있는 방식이 실제로 어디까지 쓸 수 있는지 재는 연구이고, 결과가 부정적이어도 화면 표시 방식의 한계를 확정하는 의미가 있다.

## 결론

이번 조사는 질문을 "어떻게 하면 AI가 못 읽게 할까"에서 "사람이 읽을 수 있는 정보가 AI로 새지 않게 하는 것이 원리적으로 가능한가"로 바꿔 놓는다. 답은 매체에 따라 갈린다. 멈춘 매체에서는 사람이 읽는 정보가 곧 카메라가 담는 정보다. 그 정보는 사람이 다시 타이핑할 수도 있다. 따라서 읽기 방해로 얻을 수 있는 것은 차단이 아니라 시간을 더 들게 하는 것뿐이다. 연구들에서 최신 AI가 실제로 막힌 경우는 두 가지였다. 정보가 한 장의 그림에 아예 없었거나(구름 흐림, 움직임으로만 보이는 글자), AI가 아직 간단한 처리를 배우지 못했을 때다(착시, 몇 달 만에 무너짐). 앞의 경우는 일반 파일·종이와 함께 쓸 수 없고, 뒤의 경우는 효과가 금방 사라진다.

이런 구조에서 오래가는 강점은 '보는 방식'이 아니라 '흔적'과 '운영'에 있다. AI를 거친 답안에 통계적 흔적이 남게 하고, 정직한 학생을 잘못 의심할 확률을 미리 정해 공개하고, 대면 확인으로 마무리하는 설계는 AI가 강해져도 무력해지지 않는다. 오히려 AI가 늘 같은 답을 낼수록 흔적은 더 뚜렷해진다. 우리 팀이 직접 실험해서 얻은 결론(화면 표시 방식으로는 최신 AI를 막을 수 없다)은 TPM, ACIVS, Hönig 외가 각자 다른 길로 도달한 결론과 같다. 이 일치는 공모전 기획서에서 '찾아내기 중심 설계'를 정당화하는 가장 강한 근거가 된다.
