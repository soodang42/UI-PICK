# 공개 색상 토큰에서 배우는 배색 관계

처음 프로젝트를 만드는 시점에 앱과 웹 모두 참고할 수 있는 배색 보조 모델이다. 하트 기록, 비공개 화면, 사용자 설명을 훈련에 쓰지 않는다.

## 자료와 권리

- [daisyUI의 공식 테마 설명](https://daisyui.com/docs/themes/)과 [CSS 원본 예시](https://github.com/saadeghi/daisyui/blob/master/packages/daisyui/src/themes/light.css). 실제 학습에는 [공식 npm 배포본 5.8.3](https://registry.npmjs.org/daisyui/-/daisyui-5.8.3.tgz)의 `package/theme/*.css`를 사용했다.
- [MIT 라이선스](https://github.com/saadeghi/daisyui/blob/master/LICENSE), Copyright (c) 2020 Pouya Saadeghi. 배포물에는 테마 원본 대신 모델 계수와 검증 정보를 담는다. 원본을 재배포할 때는 원본의 라이선스 고지문을 유지한다.
- 색공간 변환은 [Björn Ottosson의 Oklab 행렬](https://bottosson.github.io/posts/oklab/)을 적용한다.

## 모델과 평가

35개 테마에서 주색, 보조색, 포인트색을 하나씩 배경색과 조합한다. 주어진 바탕 및 강조색으로부터 보조 표면, 본문색, 강조 위 글자색의 OKLab 좌표 9개를 추정한다. 선형 성분, 명도 구간, 강조색 채도를 포함한 입력 10개에 릿지 회귀를 쓴다. 절편을 제외한 정규화 강도는 0.12다. 완성된 원본 테마를 검색하거나 복사하지 않는다.

| 자료 | 테마 수 | 조합 수 |
|---|---:|---:|
| 학습 | 25 | 75 |
| 고정 평가 | 10 | 30 |

한 테마의 세 조합은 반드시 한쪽에만 둔다. 밝은 6종과 어두운 4종의 고정 평가 테마는 [HELDOUT](open_palette.py)에 명시했다. 같은 3단계 바탕색 조합이 양쪽에 걸치면 학습을 중단한다. 5.8.3 평가에서 9개 좌표의 RMSE는 밝은 바탕과 어두운 바탕별 학습 평균 **0.12447684**, 모델 **0.09704310**이다. 나중에 자료가 바뀌면 [모델의 metrics](../server/open_palette.json)를 확인한다.

이 수치는 공개 토큰 예측 오차다. 실제 디자이너의 선택 데이터나 사용자 선호도 점수가 아니며, 한 라이브러리 안의 소규모 평가로 다른 브랜드나 생성 화면의 미적 품질 개선을 검증할 수 없다. 반복해서 쓰는 고정 평가 세트는 업데이트 감시용으로 해석한다.

## 생성 시 적용

바탕과 강조색 요구가 분명하면 글자 대비를 검사한 색 조합을 참고용으로 보낸다. 명도나 색상 조건이 모호하면 학습한 표면과 본문의 상대 명도 차를 참고값으로 제안한다. 생성기가 사용자의 요청에 맞게 색상과 구성을 결정한다. 안내 문구에는 외부 JSON의 문자열이 들어가지 않는다. 최종 렌더링의 대비는 별도 검사해야 한다.

## 재현과 안전한 갱신

프로젝트 루트에서 Python 3.10 이상 표준 라이브러리만 사용한다.

```sh
python training/open_palette.py
python training/open_palette.py --archive /path/to/daisyui-5.8.3.tgz --output scratch/open_palette.json
python training/open_palette.py --latest --previous server/open_palette.json --output scratch/open_palette.json
python -m unittest server.tests.test_open_palette
```

기본 명령은 5.8.3의 고정 SHA-512 해시를 검증한다. `--latest`는 공개 npm에서 안정판 5.x의 버전, MIT 표기, 고정 출처와 배포본 무결성을 확인한다. 원본의 라이선스 파일 해시가 바뀌면 사람이 검토할 때까지 중단한다. 압축 및 해제 크기, 파일 수, 이름과 토큰 범위를 제한한다. 배포본은 메모리에서만 읽으며 패키지 설치, 파일 추출과 외부 코드 실행을 하지 않는다.

같은 원본은 학습을 건너뛴다. 새 배포본이 나오면 후보 모델과 이전 모델을 새 배포본의 같은 고정 평가 테마에서 비교한다. 기준 오차보다 5% 넘게 감소하고 이전 모델보다 오차가 작아야 교체한다. 미개선 시 이전 파일을 바이트 그대로 유지한다. 로그인, 유료 호출, 시각 정보 전송 없이 작동한다. 새 버전이 매일 있다는 보장은 없다. 네트워크와 검증 오류는 실패로 끝내고 출력 파일을 그대로 둔다.
