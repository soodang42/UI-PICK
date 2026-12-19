# UI PICK의 화면 구성과 미감 점수 학습

서버의 **정밀 설계**가 기획과 화면 제작을 요청할 때 세 가지 화면 구성 문구를 전달한다. [요소별 배치와 색감](design.md)은 미감 점수 없이 독립적으로 학습한다. 기존의 미감 점수 예측은 실험 단계다. 외부 생성 AI의 가중치, 기기에서 조합하는 기능, 기존 HTML 파일은 이 학습으로 바뀌지 않는다.

## 데이터셋 조사와 선택

| 공개 자료 | 배포 조건과 확인한 용도 | 이번 결정 |
|---|---|---|
| [Google Research · Screen Annotation](https://github.com/google-research-datasets/screen_annotation) | CC BY 4.0. [ScreenAI 논문](https://arxiv.org/abs/2402.04615)과 배포 문서에서 화면 이해 모델에 쓰는 주석으로 소개한다. | 채택. 세 CSV에서 UI 종류와 좌표를 추출했다. 원본 RICO 화면은 받지 않았다. |
| [Google Research · UICrit](https://github.com/google-research-datasets/uicrit) | CC BY 4.0. [논문](https://arxiv.org/abs/2407.08850)은 생성 UI 평가 모델 학습을 활용 사례로 제안한다. | 기존 점수 모델에만 채택. 화면 번호로 연결한 1~10점 미감 평가를 썼다. |
| [Google Research · RICO Semantics](https://github.com/google-research-datasets/rico_semantics) | 아이콘과 라벨 등 모델용 주석. [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.ko)은 개작물 공유 시 동일조건이 있다. | 보류. 이번 배포는 CC BY 4.0 자료로 한정했다. |
| [Hugging Face · WebSight](https://huggingface.co/datasets/HuggingFaceM4/WebSight) | CC BY 4.0. 학습 사용 사실 공개와 원자료 조건 준수가 필요하다. | 외부 사진이 없는 v0.1의 첫 파일만 색감 학습에 채택했다. 실제 사진을 사용하는 v0.2는 제외했다. |
| [App Store 미리보기](https://www.apple.com/legal/internet-services/itunes/kr/terms.html) | Apple 미디어 서비스 이용 약관에는 서비스·콘텐츠·출력물을 AI 등의 학습과 개선에 사용하는 제한이 있다. | 제외. 이전 1,121장 관련 수집기를 중단하고 기존 가중치, 추출 통계, 차트 기록을 참조하지 않고 새로 학습했다. |

Google이 공개한 CSV 주석과 WebSight v0.1에 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.ko)이 적용된다. [Creative Commons의 AI 학습 안내](https://creativecommons.org/using-cc-licensed-works-for-ai-training-2/)에 따라 저자·원본 링크·라이선스·변경 내용을 [NOTICE](../learning/NOTICE.txt)와 모델에 기록했다. 배포할 때 이 표시를 유지한다. 별도 원본 앱, 로고, 글, 사진까지 같은 허락을 받은 것으로 확대하지 않는다.

## 기존 화면 구성과 미감 점수 모델의 학습 범위

공식 CSV에는 화면 문구나 비평도 들어 있다. 원본 파일은 Git에서 제외한 `.local/screenai/`와 `.local/uicrit/`에만 저장한다. [입력 검증 코드](visual_data.py)가 공식 저장소 버전과 네 파일의 SHA-256을 고정한다. 지문이 다르면 처리를 중단한다. 새 버전은 허용 범위를 다시 확인한 후 반영한다. 화면 번호는 연결과 중복 제거에만 쓰며 결과 파일에 남기지 않는다. 팀원 평가, 개인 대화, 사용자 프로젝트, API 키는 학습에 쓰지 않는다.

| Screen Annotation 공식 분할 | 실제 CSV 행 | 사용 화면 | 이 중 UICrit 평가가 연결된 화면 |
|---|---:|---:|---:|
| 학습 | 15,548 | 15,479 | 334 |
| 검증 | 2,311 | 2,309 | 41 |
| 시험 | 4,217 | 4,217 | 67 |

- UICrit의 평가 2,981건을 화면 1,000개에 대해 각각 평균 냈다. 화면 번호가 두 자료에 모두 있는 443개 중 필터를 통과한 442개에 점수가 있다. 평가가 없는 화면은 배치 유형을 학습하거나 검사할 때만 썼다.
- 학습, 검증, 시험 순서로 화면 번호와 요소 종류·좌표가 완전히 같은 중복 배치를 걸렀다. 목록 부모를 제외하고 요소가 3개 미만인 화면도 제외했다. 같은 앱의 비슷한 화면이 남아 있을 수 있다.
- [특징 추출](visual_features.py)은 요소 수, 글·조작·목록 비율, 이미지와 최대 요소 면적, 글 상자의 높이와 높이 차, 조작 높이, 정렬, 좌우 여백, 세로 간격, 상·중·하단 점유율 등 16개 숫자를 만든다. 겹친 면적은 60×60 격자에서 한 번만 센다. 글 상자 높이는 글꼴 크기와 다르다. 색, 모서리 반경, 사진·서체의 아름다움은 이 모델에서 알 수 없다.
- [학습](fit_visual.py)은 학습 분할로만 표준화하고 K-means로 배치 유형 20개를 구한다. 점수가 있는 학습 화면으로 릿지 회귀를 학습한다. 규제 강도는 학습 자료 안에서 5겹 교차 검증으로 고른다.
- [서버](../server/visual.py)는 요청 단어와 기능을 연결하는 사람이 작성한 규칙, 학습한 배치 유형과의 거리, 세 제안 사이 차이를 고려한다. 검증에서 유형별 예측이 평균 기준보다 오차가 작고 쌍별 순서가 50%를 넘을 때만 미감 보정을 켠다. 보정 폭은 후보 선택 점수의 ±0.03 이내다. 실제 외부 생성 AI가 그대로 구현한다는 보장은 없다.

## 평가

[전체 집계](visual_metrics.json)에서 오차는 10점 척도의 평균 절대 오차다. 평가 점수가 다른 화면 두 개의 순서를 맞힌 비율도 계산했다. 예측이 같으면 0.5로 센다.

| 방법 | 검증 오차 | 시험 오차 | 시험 쌍별 순서 일치율 |
|---|---:|---:|---:|
| 모든 화면에 학습 평균 적용 | 0.42429 | 0.52809 | 50.0% |
| 화면별 16개 특징으로 예측 | 0.42116 | 0.52535 | 54.9% |
| 서버와 같이 배치 유형 대표값으로 예측 | 0.41984 | 0.52485 | 54.5% |

시험 화면 67개에서 유형별 예측의 오차 감소는 약 0.003점이다. 쌍은 서로 독립적이지 않다. **사용자가 새 시안을 더 좋아한다는 증거로 볼 수 없다.** 새 모델과 기존 모델의 실제 생성 품질도 아직 비교하지 않았다. 이후에는 권한이 확인된 독립적인 평가 자료로 시안 선호도를 검증할 필요가 있다.

## 실행과 인계

저장소 루트의 PowerShell에서 추천 문구만 확인할 때는 Python만 있으면 된다.

```powershell
python server/visual.py "차분한 공부 타이머"
```

학습을 재현하려면 다음을 실행한다. 첫 다운로드와 패키지 설치에는 인터넷이 필요하다. AI API 키는 쓰지 않는다.

```powershell
python -m venv .local/learnenv
.local/learnenv/Scripts/python.exe -m pip install -r training/requirements.txt
.local/learnenv/Scripts/python.exe -B training/fit_visual.py --download --check
.local/learnenv/Scripts/python.exe -B -m unittest training.test_visual
```

`--check`는 기존 산출물을 덮어쓰지 않고 다시 학습한 결과가 같은지 확인한다. 수치 연산 환경에 따라 반올림 결과가 달라질 수 있다. `--check`를 빼면 [서버 모델](../server/visual.json)과 [평가 집계](visual_metrics.json)를 갱신한다. 팀원은 코드, 모델, 평가 집계와 출처 표시를 함께 받아 서버를 시작하거나 재시작하면 된다. 추천을 실행할 때는 원본 CSV나 학습 라이브러리가 필요 없다.
