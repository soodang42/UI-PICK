# 비슷한 홈이 반복되는지 화면을 그리기 전에 판단하기

63개 앱에서 각 9개의 기기 시안을 만든 뒤 Chrome에서 캡처했다. 567장, 같은 앱 안의 2,268쌍이다. 버전은 [729fb85](https://github.com/soodang42/UI-PICK/tree/729fb85df27717c42468e1223ae119e58f1a9054)이고 번들 해시는 [검증 결과](report.json)에 있다. 팀 투표, 별도 평가 10장, 개발 비교 15개 요청은 학습 행에 포함하지 않았다.

- 목표값은 360×760 화면 중 상태 표시줄과 하단 메뉴를 뺀 영역에서 가로·세로 경계가 얼마나 겹치는지다. 30px과 60px 칸에서 채널 변화가 16 이상인 픽셀 수를 센다. 전체 빈도에 대한 비율의 제곱근을 구하고 두 벡터의 내적으로 유사도를 구한다. 사진 질감도 영향을 줄 수 있다.
- 화면을 그리기 전에 각 블록의 높이를 추정하고 제목과 콘텐츠의 상대적 위치, 조작 버튼의 형태, 글자 크기 등을 비교한다. 회귀식은 앱 이름과 시안 번호를 입력으로 쓰지 않는다. [예측 코드](../../src/composed/homeContrast.ts)는 완성된 HTML을 서버에 보내지 않는다.
- 앱 단위 7분할에서 기존 거리의 선형 보정과 새 릿지 회귀를 비교했다. 절대오차는 0.0719에서 0.0600으로 감소했다. 앱별 순위 상관 평균은 0.163에서 0.523으로, 실제 경계가 가장 비슷한 5쌍을 예측 상위 5쌍에서 찾은 비율은 24.1%에서 42.9%로 올랐다. 5위에서 동점인 후보에는 남은 자리 수만큼 같은 비율로 점수를 줬다. 분할 결과를 보며 특성과 알고리즘을 선택한 개발 실험이다.
- 배치 시 앞서 만든 모든 후보를 비교한다. 요청에서 허용한 기능, 첫 행동, 내용 폭, 하단 메뉴에 가리지 않는 위치를 고려하고 유사도가 높으면 가능한 다른 조합을 탐색한다. 3장에서 9장으로 늘려도 처음 고른 시안은 유지한다. 이 점수는 완성 화면에 대한 사람의 선호도를 판정하지 못한다.

## 재현

저장된 [숫자 자료](pairs.csv)만 쓸 때는 저장소 루트에서 `python training/home_contrast/train.py`를 실행한다. 실제 계수를 다시 쓸 때만 `--write`를 붙인다. 이번 환경은 NumPy 2.5.5, SciPy 1.18.1, scikit-learn 1.10.0이다.

캡처를 재현하려면 저장소 안의 비어 있는 `.local/before12`에 `git archive 729fb85`의 내용을 풀어 둔다. 해당 경로의 빌드로 만든 단일 HTML을 현재 작업 사본의 `dist/index.html`에 넣고 아래 순서대로 실행한다. 현재 트리에서 만든 새 시안은 학습용 기존 자료와 섞지 않는다. 기준 HTML이 다르면 원본 커밋의 `demo/UI-PICK.html`을 사용한다. 기준 파일이 이미 있으면 덮어쓰지 않는다. Chrome 버전과 글꼴이 달라지면 픽셀 수가 달라질 수 있다.

```sh
node tests/mobile-perception.mjs baseline --all
node --import tsx training/home_contrast/sample.mjs .local/before12
python training/home_contrast/train.py
node build.mjs
node tests/mobile-perception.mjs after --all
node scripts/mobile-compare.mjs after
node tests/mobile-compare.mjs after
```
