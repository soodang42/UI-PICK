# UI PICK 시각·언어 모델 실험 요약

**웹 첫인상 점수 예측은 개선됐다. 모바일 화면과 디자이너의 시안 선택에서는 같은 효과를 확인하지 못해 서비스 반영을 보류했다.** 한국어 의뢰를 이해하는 실험도 항목에 따라 결과가 달랐다.

이번 작업은 공개 화면과 사람이 매긴 점수, 연구용으로 작성한 한국어 의뢰를 사용했다. DINOv2와 E5의 가중치를 고정한 채 추출한 특징으로 작은 예측 모델을 학습했다. 생성 모델의 가중치와 서비스 순서는 그대로다. 사용자가 새 시안 10개 중 8개 이상을 실제로 쓸 만하다고 판단하는지는 별도 평가가 필요하다.

## 화면의 첫인상을 예측할 수 있나

[시각 특징 추출기](visual_encoder.py)는 [사전 계획](appearance_protocol.md)에 기록한 DINOv2 small로 전체 화면 표현, 부분별 특징의 평균과 표준편차, 상하·좌우 차이를 각각 384개 수치로 요약한다. 화면을 자르지 않고 웹은 280×168, 모바일은 196×336, 그래픽은 224×224로 크기를 맞췄다. 웹과 모바일은 별도로 학습했다.

평균제곱근오차(RMSE)는 작을수록, 스피어만 순위 상관과 점수가 다른 두 화면의 순서 일치율은 클수록 좋다. 예측 동점은 0.5점이다. 두 자료의 평점 척도가 달라 오차는 같은 자료 안에서 비교한다.

| 분리 시험 | 화면 수 | 비교 방식 | RMSE | 순위 상관 | 순서 일치율 |
| --- | ---: | --- | ---: | ---: | ---: |
| 웹 | 313 | 기존 웹 모델 | 0.6657 | 0.6872 | 75.09% |
| 웹 | 313 | DINOv2 특징 회귀 | 0.6394 | 0.7213 | 76.67% |
| 웹 | 313 | 두 예측을 절반씩 결합 | **0.6313** | **0.7331** | **77.07%** |
| 모바일 | 177 | 학습 화면 평균 | 0.6189 | 0.0000 | 50.00% |
| 모바일 | 177 | 색·경계·밀도 특징 회귀 | **0.6136** | **0.1202** | **54.52%** |
| 모바일 | 177 | DINOv2 특징 회귀 | 0.6242 | 0.0836 | 53.28% |

### 웹에서의 개선과 한계

[웹 학습](appearance_transfer.py)은 [기존 웹 평점 자료](web_appeal.md)의 유사 화면 분할을 유지했다. 훈련 955장 안에서 5겹 검증으로 특징 조합 5개와 규제 강도 4개를 비교했다. 선택된 회귀는 전체 표현 45%, 부분 평균 40%, 표준편차 15%를 사용한다. 기존 모델과의 결합 비율은 검증 전부터 반반으로 고정했다.

개발 238장에서 결합 후 오차는 0.6678에서 0.6271로 줄었다. [재현 및 전이 검사](appearance_check.py)에서 분리 시험의 유사 화면 묶음을 2,000회 복원 추출한 결과, 오차 감소의 95% 구간은 0.01389~0.05476, 순위 상관 증가 구간은 0.01468~0.08192였다.

반면 [Contra Labs HCB](expert_appeal.md)의 데스크톱 앱과 랜딩 페이지 의뢰 13개에서는 의뢰별 평균 일치율이 떨어졌다. 시각적 매력 순서 318건은 54.93%에서 54.81%로, 종합 선택 543건은 56.29%에서 55.64%로 변했다. 두 차이의 95% 구간 모두 0을 포함했다. 웹페이지 평점 예측의 개선만으로 같은 의뢰의 시안 순서를 바꾸기 어렵다.

### 모바일에서의 재검증

[모바일 학습](appearance_mobile.py)은 [Rico 화면과 UICrit 평점](appearance_protocol.md) 1,000장·885개 앱을 연결했다. 같은 앱, 같은 정규화 과제 문구, 거의 같은 화면을 한 묶음으로 두었다. 개발 823장·726개 앱에서 중첩 5겹 검증을 진행하고 나머지 177장·159개 앱은 모델 선택 후 비교했다.

개발에서는 기본 시각 특징 대비 오차가 0.6424에서 0.6405로 줄었으나 분리 시험에서는 0.6136에서 0.6242로 커졌다. 오차 감소의 95% 구간은 −0.02658~+0.00540이었다. 같은 앱 안에서 점수가 다른 화면의 순서는 기본 특징 69.44%, DINOv2 11.11%로 나타났다. 비교 가능한 표본이 12개 앱의 14쌍뿐이라 일반화하기 어렵다. [이전 주석 기반 실험](mobile_appeal.md)과 공개 평점 출처가 일부 겹친다.

## 질감과 그래픽 선호는 어떤가

- [질감 학습](texture_quality.py)은 웹 훈련 화면에서 세 크기의 밝기·색상 무늬를 각각 32개 군집으로 요약했다. 5겹 내부 검증으로 회귀 설정을 고른 뒤 개발 238장에서 비교했다. 기존 모델과 새 후보를 반반 섞었을 때 오차는 0.6678에서 0.6740으로 증가했고 순위 상관은 0.6740에서 0.6678로 낮아졌다. 개발 기준에 미달해 분리 시험은 진행하지 않았다.
- [그래픽 비교](panel_encoder.py)는 [Lica TASTE의 디자이너 순위](graphic_rank.md)에서 같은 요청의 그림 4개를 비교했다. [기존 픽셀 특징](graphic_challenger.md) 25%와 DINOv2 특징 75%를 결합해 쌍별 순위 차이를 학습했다. 훈련 중 생성기별 평균 차이를 보정한 조건과 한 생성기를 훈련에서 제외한 조건도 비교했다.

| 그래픽 종합 선호 79개 의뢰·474쌍 | 분할 시드 27 | 분할 시드 73 |
| --- | ---: | ---: |
| 기존 픽셀 특징의 과반 선택 일치율 | 58.86% | 57.81% |
| 시각 특징 결합 | 52.95% | 54.85% |
| 결합 후 생성기 차이 보정 | 51.69% | 51.69% |
| 비교할 생성기 하나를 제외하고 학습 | 50.21% | 49.05% |

활자 항목은 보정 후 58.54%와 56.88%였으나 미지의 생성기에선 53.23%와 53.75%였고 두 구간 모두 50%를 포함했다. 두 분할은 같은 자료를 재사용한다. 그림 쌍도 한 순위에서 여러 개가 파생되므로 독립된 사람 투표 수로 해석하지 않는다.

## 한국어 의뢰에서 행동과 시각 방향을 읽을 수 있나

[문장 학습](semantic_briefs.py)은 [기존 문자 단위 모델과 의뢰 자료](brief_challenger.md)를 사용했다. 한국어 의뢰 336개에서 출처 한 묶음씩 제외하고 나머지로 학습했다. E5 토큰 표현의 평균을 정규화해 항목별 회귀를 학습하고 내부 4겹 검증으로 규제와 확률 변환 강도를 정했다. 아래는 각 항목에서 작성자가 지정한 값과 1순위가 일치한 건수다.

| 모델 | 행동 | 표현 매체 | 시점 | 조명 | 화면 구성 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 문자 단위 | 266 | 92 | 83 | 92 | 63 |
| E5 | 236 | 113 | 88 | 130 | 70 |
| 두 확률을 절반씩 결합 | 271 | 113 | 94 | 130 | 67 |

기존 개발용 36건에서 E5의 일치 건수는 각각 25·15·9·6·7건이었다. 출처별 검증에서 개선이 컸던 조명도 여기서는 6건만 일치했다. 과거에 살펴본 개발 자료이며 매체와 시점에는 여러 타당한 선택이 있을 수 있다. 단일 작성자의 선택과 맞는 정도를 미감이나 사용자 만족도로 환산하지 않는다.

## 팀 재현 순서

1. 저장소 루트에서 [기존 학습 환경](requirements.txt)과 Pillow, PyArrow를 준비한다. 이번 실행은 CPU를 사용했고 `.local/vision-deps`의 `onnxruntime 1.32.0`과 `.local/language-deps`의 `tokenizers 1.0.0`을 사용했다.
2. [웹 평점](web_appeal.md), [HCB 정적 화면](designer.md), [모바일 원자료와 고정 DINOv2 모델](appearance_protocol.md), [TASTE](graphic_rank.md)의 준비 및 이용 조건을 따른다. [multilingual-e5-small](https://huggingface.co/intfloat/multilingual-e5-small)의 `onnx/model_qint8_avx512_vnni.onnx`와 토크나이저를 준비한다. 로컬 모델 파일명은 `dinov2-small.onnx`, `e5-model_qint8_avx512_vnni.onnx`, `e5-tokenizer.json`이다. 두 인코더 코드에 고정된 SHA-256과 일치해야 한다.
3. 준비된 자료로 아래 순서대로 실행한다. 웹과 모바일은 개발 조건이 통과된 고정 설정으로만 분리 시험을 진행한다. 질감 실험은 개발 단계까지만 실행한다.

```powershell
.local/learnenv/Scripts/python.exe -B -m training.visual_encoder
.local/learnenv/Scripts/python.exe -B -m training.appearance_transfer
.local/learnenv/Scripts/python.exe -B -m training.appearance_transfer --test
.local/learnenv/Scripts/python.exe -B -m training.appearance_check
.local/learnenv/Scripts/python.exe -B -m training.appearance_mobile capture
.local/learnenv/Scripts/python.exe -B -m training.appearance_mobile development
.local/learnenv/Scripts/python.exe -B -m training.appearance_mobile test
.local/learnenv/Scripts/python.exe -B -m training.texture_quality
.local/learnenv/Scripts/python.exe -B -m training.panel_encoder
.local/learnenv/Scripts/python.exe -B -m training.semantic_briefs
```

결과 대조에는 `.local/night-1221/`의 `web-summary.json`, `phone-development.json`, `phone-held.json`, `texture-selection.json`, `panel-results.json`, `semantic-metrics.json`을 사용한다. 개발 통과 표시는 다음 평가를 진행할 수 있다는 뜻이다. 이번 후보는 모두 연구용으로 유지했다.
