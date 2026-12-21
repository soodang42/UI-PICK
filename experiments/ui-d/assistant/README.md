# 개인 PC용 AI 기획 실험

이미 검증한 홈 디자인을 앱 설명과 연결하기 전에 생성형 AI가 요청을 읽고 서비스 이름, 요구사항, 필요한 화면 흐름과 추가 질문을 제안하도록 한 선택 기능입니다. 외부 AI는 기획을 맡고, 이후 사용자가 답한 내용과 기획 요약을 바탕으로 기기에서 기존 홈을 찾습니다. 새로운 화면 목록이 실제 편집기에 모두 구현되는 기능은 아직 없습니다.

## 실행

팀의 비공개 저장소를 내려받고 저장소 최상위에서 실행하세요. Node 24 이상, pnpm, Chrome, Python 가상 환경을 사용합니다. 의존성이 설치되어 있으면 설치 명령을 건너뛰세요. 서버 패키지 버전은 팀 저장소가 지정한 값을 따릅니다.

```powershell
pnpm install --frozen-lockfile
python -m pip install -r server/requirements.txt
node experiments/ui-d/screens/build.mjs --assistant
python experiments/ui-d/assistant/serve.py
```

1. [이 PC에서 열기](http://127.0.0.1:8776/)를 누르세요. 변경한 홈을 쓰려면 빌드 직전에 `node experiments/ui-d/review/assemble.mjs`로 캡처를 갱신합니다.
2. **말로 앱 찾기**에 앱 설명을 적으세요. **예시 찾기**나 Enter는 입력을 기기에서만 처리합니다.
3. **AI로 기획하기**를 누르면 보내려는 문장을 먼저 확인할 수 있습니다. 개인정보와 코드를 빼세요. **동의하고 한 번 분석하기**를 눌렀을 때만 기존 서버에서 사용 가능한 모델과 한도를 확인하고 전송합니다. 기존 계정의 API 사용료가 발생할 수 있습니다. 창을 닫아도 전송한 요청의 요금은 취소되지 않을 수 있습니다.
4. 조건과 제안된 화면을 펼쳐 살펴보고 원하는 질문에만 답하세요. **이 계획으로 예시 찾기**에서 가까운 주제를 확인하고 첫 행동과 시안을 고르세요.
5. **요소 바꾸기 → 개발 지시서**에서 요청 원문, AI가 제안한 계획과 현재 실제로 선택한 홈의 사용 흐름을 구분해 보세요. 내용은 같은 탭에서 복원됩니다. 파일을 외부에 전달하기 전에 문장을 확인하세요.
6. 서버 실행 창에서 Ctrl+C로 종료합니다.

팀의 기존 서버에 설정된 OpenAI 모델과 한도를 사용합니다. 서버 환경변수 이름은 `OPENAI_API_KEY`입니다. 다른 업체로 자동 전환하지 않습니다. 이미 설정한 키가 있으면 별도로 복사할 필요가 없습니다. 키가 없는 PC에서는 **AI 없이 기기에서 찾기**를 사용하세요. 키나 비밀 파일은 HTML이나 GitHub에 넣지 않습니다. 팀에 배포하는 공개 비교 링크와 내려받는 `preview.html`에는 이 서버 기능이 없습니다.

## 과금 없는 검증

```powershell
node node_modules/typescript/bin/tsc -p experiments/ui-d/assistant
python -B experiments/ui-d/assistant/test_serve.py -v
node experiments/ui-d/assistant/browser.mjs
```

마지막 검사는 위 빌드로 생성한 `.local/mobile-ai/studio.html`을 사용합니다. 실제 서버를 켜지 않아도 됩니다. 브라우저 요청을 검사 안에서 가로채고 서버에는 가짜 서비스를 주입합니다. 한도 부족, 잘못된 응답, 중단, 중복 클릭, 요청 내용, 계획 선택 및 지시서 저장을 검사합니다. 실제 모델의 응답 품질이나 비용을 측정하는 검사는 아닙니다.
