# 벡터 그림의 어느 면에 빛을 겹칠까

[학습 코드](vector_lighting.py) · [수치 모델](../src/composed/vector-lighting.json) · [브라우저 추론](../src/composed/vectorLighting.ts)

서로 다른 면이 있는 그림에서 어디에 여러 겹의 빛을 표현할지 비교하는 작은 로지스틱 회귀 모델이다. 그림의 경로나 고유색을 생성하지 않는다. 같은 그림 안에서 점수가 상대적으로 높은 면을 정교하게 다루기 위한 참고 신호다.

## 출처와 처리

[Microsoft Fluent Emoji](https://github.com/microsoft/fluentui-emoji/tree/1ffb34c752ecf5d402f04cfb4b392c77f57c54bc) 공개 저장소의 [MIT 라이선스](https://github.com/microsoft/fluentui-emoji/blob/1ffb34c752ecf5d402f04cfb4b392c77f57c54bc/LICENSE)를 확인한 뒤 Color SVG만 읽었다. 고정 버전의 기본 아이콘 중 이름이 영문 한 단어이고 파일 크기가 80,000바이트 이하인 463개를 경로의 SHA-256 순으로 정렬해 340개를 선택했다. 글자 수와 파일 크기 조건으로 제외되는 그림이 있어 전체 자료의 무작위 표본으로 간주할 수 없다.

- 원본은 각 파일의 크기, 목록과 전체 자료의 체크섬을 확인한 뒤 로컬 폴더에만 둔다. SVG를 실행하거나 브라우저에서 열지 않는다. 앱에는 회귀 계수와 표준화 값, 평가 통계, 원본 버전과 체크섬만 포함한다.
- 변환이 없는 SVG 경로에서 채움색과 선형·방사형 그라데이션 참조를 읽고, 경로 데이터가 같은 도형을 하나로 묶는다. 선만 있는 도형, 클리핑 경로, 정의 영역, 원과 사각형 태그 등은 제외한다. 경로가 하나도 남지 않은 그림 2개를 뺐다. 합계 338개 그림에서 3,205개 도형을 분석했다.
- 정답은 한 도형에 사용한 그라데이션 채움이 두 겹 이상인지다. 각 도형의 기준은 제어점을 포함한 좌표 범위다. 가로·세로를 화면 크기로 나누고, 그 곱에 100을 곱한 값의 log1p, 짧은 변과 긴 변의 비율, 등장 순서의 상대 위치와 그 제곱을 사용했다. 그림 하나마다 전체 가중치 합이 같도록 정했다. 정답에 사용한 실제 색이나 그라데이션 이름은 입력에 포함하지 않는다.
- 첫 220개로 단일 그라데이션 사용 여부도 예측해 보았으나 이 집합 내 평가에서 평균보다 나빴다. 부가적인 빛 표현에 초점을 옮겨, 같은 개발 자료에서 두 겹과 세 겹 기준, 상대 크기와 순서 등 여러 입력을 탐색했다. 두 겹 기준과 입력 네 개를 결정한 후 이전 실험에 쓰지 않은 120개를 새로 읽었다. 이 중 유효한 훈련 자료는 219개 그림의 2,009개 도형이고, 평가 자료는 119개 그림의 1,196개 도형이다. 같은 파일이 두 집합에 들어가지 않는다. 서로 다른 파일에 비슷한 도형이 있을 수 있다.

## 확인한 결과

평가용 그림 119개 중 두 종류의 도형이 함께 있는 95개에서, 그라데이션을 두 겹 이상 사용한 면과 그렇지 않은 면을 한 쌍으로 비교했다. 각 그림 안에서 모든 쌍의 순위 일치율을 평균하고 다시 각 그림의 평균을 냈다. 동점은 0.5로 셌다.

| 지표 | 기준 | 모델 |
| --- | ---: | ---: |
| 그림 안에서 면의 순위 일치율 | 50% | 73.53% |
| 평가 전체의 확률 예측 오차(Brier) | 0.25027 | 0.24334 |

그림 단위로 5,000번 복원 추출한 95% 구간은 순위 일치율 68.00~78.57%다. 확률 오차 감소 폭의 구간은 −0.00609~0.01915로 0을 포함한다. 점수를 절대적인 확률로 해석하기에는 불확실성이 남는다. 이 평가로 실제 시안의 선호도나 미적 완성도가 얼마나 개선됐는지는 알 수 없다. 다른 크기와 구조의 앱 일러스트에 적용한 결과는 별도로 확인해야 한다.

## 그림자색은 어떻게 정할까

[색상 학습 코드](pigment.py)와 [브라우저 계산식](../src/composed/pigment.ts)은 색이 달라질 때 그림자 쪽의 색조가 얼마나 바뀌는지를 추정한다. 같은 340개 파일을 순서대로 220개와 120개로 나눈다. 두 개 이상의 색 지점이 있고 모든 지점의 불투명도가 0.98 이상인 선형 그라데이션에서 양 끝의 RGB를 뽑는다. 가중 밝기 차가 0.06보다 크고 0.56보다 작은 쌍만 남긴다. 한 파일 안의 중복과 훈련 자료에 있던 평가 쌍은 제외한다.

훈련용 581쌍에서 먼저 모든 채널에 공통인 밝기 배율을 적합한다. 그다음 밝은 쪽 RGB와 이차항을 사용해 어두운 쪽에서 남는 오차를 릿지 회귀로 학습한다. 그림마다 같은 비중을 준다. 무채색에는 색조를 더하지 않고 채도가 낮아질수록 학습한 보정량을 줄인다. 평가는 브라우저에서 사용하는 이 보정까지 포함한 그림자색을 기준으로 한다.

별도 아이콘 87개의 319쌍에서 그림별 평균제곱오차를 평균한 뒤 제곱근을 구했다. 이 오차는 공통 배율로 색을 어둡게 할 때 0.09801, 학습한 보정을 사용할 때 0.08879로 약 9.4% 줄었다. 그림 단위로 5,000번 복원 추출한 평균제곱오차 감소량의 95% 구간은 0.00108~0.00241이다. 평가 그림 65개 이상, 오차 감소율 3% 초과, 이 구간의 하한 양수를 모두 충족해야 활성화된다. 이 결과는 그림자 끝색의 예측 오차이며 완성된 일러스트 전체의 평가 결과로 해석할 수 없다.

## 화면에 적용되는 범위

일반 그림에서는 면의 크기와 순서로 빛을 받는 정도를 정하고 일부 면에만 투명한 빛과 그림자를 더한다. 유리 같은 투명 소재는 원래 도형 경계와 두 모델의 출력을 바탕으로 브라우저에서 굴절광과 테두리를 계산한다. 흰 덧칠이 여러 색의 면을 그대로 덮었는지 확인하는 기하 검사, 광택과 반사광을 그리는 수식은 프로그램으로 작성한 부분이다. 그림의 소재와 도형은 생성 AI가 정한다. 원본 경로는 저장된 프로젝트에 그대로 남으며 정적인 그림을 위한 재질 계산에 실패하더라도 벡터 경로는 표시된다. 단색 스타일과 선화 요청에는 이 효과를 적용하지 않는다.

## 재현

Python과 NumPy가 필요하다. 첫 실행은 저장소 루트에서 아래 명령으로 한다. 이미 자료가 있으면 --fetch를 생략할 수 있다. 자료를 확인하지 못하면 저장된 모델을 덮어쓰기 전에 중단한다.

~~~powershell
python -B training/vector_lighting.py --fetch
python -B training/pigment.py
node --import tsx --test tests/vector-lighting.ts tests/pigment.ts tests/paint-order.ts
node tests/illustration-light.mjs
~~~

## 원자료의 라이선스

~~~text
MIT License

Copyright (c) Microsoft Corporation.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE
~~~
