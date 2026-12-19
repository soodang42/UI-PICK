# 역사적인 배색에 함께 등장하는 색쌍 예측

**자동 추천을 보류했다.** 검증과 테스트 모두에서 원래 배색에 등장하는 색쌍을 무작위로 다시 만든 색쌍과 뚜렷하게 구분할 근거가 부족했다. [서버의 제안 함수](../server/pairing.py)는 현재 빈 배열을 반환한다. [서버의 결과 파일](../server/pairing.json)에는 평가 기록만 있고 학습 가중치와 색 목록은 없다.

## 자료와 출처

산조 와다(Sanzo Wada)가 편찬한 *A Dictionary of Colour Combinations*의 배색을 Dain M. Blodorn Kim이 디지털로 정리했다. 이번 실험에서는 Matt DesLauriers가 데이터와 색 변환을 보완해 공개한 [dictionary-of-colour-combinations](https://github.com/mattdesl/dictionary-of-colour-combinations)의 [colors.json](https://github.com/mattdesl/dictionary-of-colour-combinations/blob/master/colors.json)을 사용했다. 이 저장소는 [MIT 라이선스](https://github.com/mattdesl/dictionary-of-colour-combinations/blob/master/LICENSE.md)로 공개되어 있다. [라이선스 원문](PAIRING-LICENSE.md)을 함께 보존했다. Copyright (c) 2020 Matt DesLauriers.

공개 파일의 sRGB 근삿값과 도판 식별자를 사용했다. 인쇄 색과 화면 색은 다를 수 있다. 책의 이미지, 글이나 스캔은 포함하지 않았다. 원본 데이터 파일의 SHA-256은 `555f11c32eb8133078fd470dd7d5320533aaa8b636f12fa06a8dd3d0ee2703b4`다.

## 실험

1. 색 159개를 도판 348개에 대응시켰다. 2색 도판 120개, 3색 도판 120개, 4색 도판 108개에서 생기는 무순서 색쌍은 1,128개다. 같은 쌍의 반복을 제거하면 1,045개가 남는다.
2. 같은 색쌍을 포함한 도판들을 연결해 한 그룹으로 묶었다. 그룹을 시드 9031로 섞어 학습·검증·테스트로 나눴다. 같은 도판이나 같은 두 색의 조합이 분할을 넘지 않는다. 색 하나는 여러 분할에 등장할 수 있다.
3. 각 분할의 실제 쌍마다 양쪽 순서를 무작위로 정한 뒤 오른쪽 색을 다시 배정했다. 같은 색끼리 묶거나 전체 원본에 존재하는 쌍, 이미 만든 대조 쌍이 나오면 제외했다. 두 집단의 색별 등장 횟수가 완전히 같고 모든 분할의 실제 쌍과 대조 쌍이 중복되지 않는지 코드에서 검사한다.
4. sRGB를 Oklab으로 변환했다. 명도와 채도 차이, 색 간 거리, 색상각 차이 등을 표현하는 순서 불변 수치 특징 18개를 사용했다. 학습 집합에서 표준화한 뒤 L2 규제 로지스틱 회귀를 학습했다. 규제 강도는 scikit-learn 1.10.0에서 `alpha=10`으로 고정했다.
5. 검증과 테스트 각각에서 ROC AUC 0.58 이상과 정확도 52% 이상을 모두 충족할 때만 제안에 쓴다는 조건을 실행 전 정했다. 모델을 변경해 테스트 점수에 맞추지 않았다.

| 분할 | 도판 | 실제 쌍 | 대조 쌍 | ROC AUC | 정확도 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 학습 | 222 | 693 | 693 | 0.55915 | 55.34% |
| 검증 | 57 | 151 | 151 | 0.50827 | 51.33% |
| 테스트 | 69 | 201 | 201 | 0.55561 | 52.49% |

동일한 점수를 출력하는 기준선의 ROC AUC는 0.5이며 양쪽 수가 같아서 한쪽만 예측하는 정확도는 50%다. 현재 조건을 충족하지 못했다.

## 해석의 범위

실험은 특정 역사적 배색 자료에서 두 색이 함께 등장했는지만 예측한다. 합성 대조 쌍이 못생겼다는 사람의 판단은 없다. 사용자 선호, 실제 모바일·웹 화면의 완성도와 가독성은 측정하지 않았다. 3색·4색의 조합을 두 색씩 나누면 전체적인 비율과 역할을 잃는다. 학습에 사용한 원본도 단일 자료집이다. 따라서 현재 모델을 근거로 사용자 선택색을 덮어쓰거나 글자색을 결정하지 않는다.

## 재현

공식 저장소의 `colors.json`을 `.local/wada/colors.json`에 준비한다. [훈련 환경](requirements.txt)에서 실행하면 [학습 스크립트](pairing.py)가 입력 해시를 확인하고 로컬 실험 계수를 `.local/wada/fit.json`에 기록한다. 서버용 파일은 위 조건에 따라 따로 생성한다.

```sh
python -B training/pairing.py
python -B -m unittest server.tests.test_pairing
```
