# 앱 비교와 편집 · 팀 검토용 영상

[영상 내려받기](./UI-PICK-demo.mp4) · [녹화 중 내보낸 개발 지시서](./sample-brief.md) · [재생 확인 기록](./playback.json)

자막이 있는 1분 18초 영상입니다. Chrome에서 [촬영 당시 팀 통합본](https://github.com/soodang42/UI-PICK/blob/fae8d32/experiments/ui-d/screens/preview.html)을 오프라인으로 열고 실제로 진행한 조작 29회를 장면별로 캡처했습니다. 휴대폰 기기 화면은 브라우저 미리보기입니다. 내레이션과 오디오는 없습니다. 1600×900 H.264 MP4를 FFmpeg로 변환하고 Chrome과 VLC에서 확인했습니다.

| 순서 | 영상에서 확인할 내용 |
|---|---|
| 앱 찾기 | 한 문장 입력, 날짜와 기종 비교 중 우선순위 변경, 추천 이유 확인 |
| 홈 선택 | 세 안 비교, 두 기종과 이틀 요금 28,000원 확인 |
| 편집 | 표 교체와 되돌리기, 잠금, 버튼 교체와 크기 축소 |
| 예약 체험 | 픽업 시간 변경, 모의 예약 결과 확인 |
| 전달 | 개발 지시서 저장, 새로고침 후 잠금과 선택값 확인 |

영상에 나온 추천과 대화 편집은 기기 내 규칙을 사용합니다. 실제 예약과 결제, 학습 결과나 생성형 AI 호출을 보여 주는 영상이 아닙니다. 제출 전 담당자가 실제 분석 장면과 최종 버전을 대조하세요. 촬영용 개인 계정이나 키가 필요하지 않습니다.

## 재현

저장소 최상위 폴더에서 통합 검사 후 실행합니다. 두 번째 명령은 녹화까지 진행하며 파일은 `.local/day12`에 생성됩니다. Chrome 창 크기나 기기 속도에 따라 길이가 달라질 수 있습니다. FFmpeg와 VLC는 해당 PC에 설치된 경로를 사용하세요. VLC 옵션은 Windows에서 두 번째 재생을 검사할 때 사용합니다.

```powershell
node experiments/ui-d/review/day12/record.mjs --check
node experiments/ui-d/review/day12/record.mjs
python -X utf8 experiments/ui-d/review/day12/encode.py --ffmpeg ffmpeg --vlc "C:/Program Files/VideoLAN/VLC/vlc.exe"
```
