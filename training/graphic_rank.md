# 그래픽 시안의 디자이너 선호 순위 학습

**검증 결과가 불충분해 생성과 추천에는 반영하지 않았다.** 실제 디자이너가 내린 판단을 학습해도 단순한 픽셀 특징만으로 같은 판단을 재현하기 어려웠다. [결과 파일](../server/graphic_rank.json)은 집계와 미채택 상태를 기록하는 용도다. 생성에 보낼 단서 목록은 비어 있다.

## 어떤 자료를 썼나

[Lica의 TASTE](https://huggingface.co/datasets/purvanshi/TASTE)에서 미감 트랙의 순위표와 324개 원본 시안을 가져왔다. [연구 논문](https://arxiv.org/abs/2605.20731)은 전문 디자이너 10명을 두 집단으로 나눠 진행한 연구를 설명한다. 여기서는 미감 집단 5명이 같은 요청에 대해 이미지 생성기 4종이 만든 결과에 순위를 매긴 부분만 썼다. 광고, 포스터, 안내물 등이 포함되므로 모바일 UI만의 통계로 해석하지 않는다. [연구자 코드](https://github.com/purvanshi/taste)와 달리 로컬에서 간단한 색과 구도 특징으로 학습했다.

- 공개 순위표의 미감 트랙 8,060행을 문항·평가자별로 묶었다. 종합 선호 문항 두 개는 각 평가자에게 시안이 8개씩 중복 매칭돼 그 문항 전체 80행을 제외했다.
- 유효한 4개 시안 순위는 1,995개다. 각 순위에서 6개의 상대 선호를 유도해 11,970개의 비교 관계를 얻었다. 직접 수집한 11,970표가 아니다. 동일한 시안 쌍에 대해 동일한 사람이 여러 측면을 평가했으므로 각 관계는 서로 독립적이지 않다.
- 다섯 기준에 모두 공통으로 나타난 79개 과제에서는 기준별 지지 비율을 같은 비중으로 합산하는 추가 실험을 했다. 새로운 응답이나 독립된 검증 자료가 추가된 것은 없다.

## 학습과 검증

[훈련 코드](graphic_rank.py)는 원본의 SHA-256을 검증한 후 각 그림을 192×192로 축소한다. OKLab 밝기·색의 집중도, 국소 대비, 큰 형태의 비중, 디테일의 분포, 선명도, 대칭성 등 14개 수치를 추출한다. 두 그림의 차이로 상대 선호를 추정하는 로지스틱 회귀를 학습한다. 생성기 고유의 효과를 일부 분리하기 위해 학습에만 생성기별 보정항을 넣고 예측 시 제거한다.

동일 요청과 공유 이미지, 16×16에서 RGB 평균 절대 차이가 0.035 미만인 유사 이미지를 하나의 연결 집단으로 묶어 5겹 교차검증했다. 특징 스케일은 각 훈련 폴드에서만 계산했다. 과제 집단을 복원 추출해 95% 구간을 추정했다. 같은 평가자의 반복 판단이 포함되고 다른 과제에 적용한 별도 외부 검증은 없다. 구간은 과제에 따른 변동을 대략 보여 준다.

| 평가 기준 | 과제 수 | 과반 선택과 일치 | 과제 재표집 95% 구간 | 개별 선택과 일치 |
|---|---:|---:|---:|---:|
| 색 조화 | 80 | 47.92% | 43.13~52.71% | 48.58% |
| 무드와 색조 | 80 | 46.04% | 40.63~51.67% | 48.13% |
| 시각적 위계 | 80 | 54.38% | 48.96~59.58% | 53.46% |
| 타이포그래피 | 80 | 51.46% | 46.04~56.88% | 51.00% |
| 종합 선호 | 79 | 51.05% | 45.78~56.54% | 50.34% |
| 추가 실험 · 다섯 기준 평균 | 79 | 48.95% | 43.88~54.01% | 48.42% |

과반 일치율 55% 이상, 재표집 구간 하한 50% 초과, 개별 일치율 51% 초과, 평균 로그 손실이 균등 추측보다 낮아야 통과할 수 있게 했다. 어느 기준도 모두 충족하지 못했다. 훈련 자료에서 관찰한 일부 특징의 방향을 디자인 지시문으로 쓰지 않았다. 이 결과는 본 실험의 특징 및 추정 방식에 국한된다.

## 재현 방법

저장소 루트에서 training/requirements.txt와 pyarrow 26.0.1, Pillow 13을 준비한다. 첫 명령은 Hugging Face에서 순위표, 미감 자료와 라이선스를 .local/designer/taste에 약 809MB 내려받는다. 이후에는 두 번째 명령만 사용해 오프라인으로 반복할 수 있다.

~~~powershell
python -B training/graphic_rank.py --download
python -B training/graphic_rank.py
~~~

공개 카드가 명시한 생성기별 재배포 조건을 고려해 원본 이미지와 개별 평가 기록은 저장소에 포함하지 않았다. 아래는 원 배포물에 첨부된 라이선스다.

~~~text
MIT License

Copyright (c) 2026 Lica

Permission is hereby granted, free of charge, to any person obtaining a copy
of this dataset and associated documentation files (the "Dataset"), to deal
in the Dataset without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Dataset, and to permit persons to whom the Dataset is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Dataset.

THE DATASET IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE DATASET OR THE USE OR OTHER DEALINGS IN THE
DATASET.
~~~
