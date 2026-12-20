# 공개 화면에서 사람의 선택을 예측한 실험

**UI PICK 적용을 보류했다.** 최종 150쌍에서 사람의 선택과 일치한 비율은 57.76%였다. 두 화면이 같은 모바일 자료 출처에 속한 48쌍에서는 48.96%로 떨어졌다. 전체 결과도 우연한 선택보다 우수하다고 확정하기 어려웠다. 이번 실험은 이미 있는 두 화면에 순위를 매긴다. UI PICK의 새 시안 중 사람이 실제로 쓸 만하다고 평가한 비율은 따로 측정해야 한다.

## 자료와 분리

[CMU BIG Lab의 UIClip 사람 평가 자료](https://huggingface.co/datasets/biglab/uiclip_human_data_hf/tree/166cc0bb9d1620fa3f3553eb394cd28b9eef2be1/data)에서 비교 방향이 있는 기록만 사용했다. [자료 처리 코드](discern_data.py)는 연속 번호의 긍정·부정 표기가 서로 보완되고, 결함 표시를 뺀 과업 설명이 같은 경우에만 한 쌍으로 복원한다. 비교 방향은 화면 식별자 순으로 다시 정한다. 모델은 실제 설명문, 파일명, 행 번호와 평가 문구를 입력받지 않는다.

| 공식 분할 | 방향 있는 원자료 | 필터 후 선택 기록 | 고유 화면 쌍 | 득표 동률 | 화면 수 | 연결 묶음 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 훈련 | 618 | 466 | 380 | 15 | 447 | 124 |
| 개발 | 157 | 134 | 113 | 4 | 145 | 41 |
| 최종 | 201 | 200 | 150 | 3 | 210 | 68 |

- 분할 사이 중복을 걸러내려 세 분할의 화면 특징을 미리 계산했다. 12×20 축소 RGB 값의 평균제곱근 차이가 0.04 미만인 그림을 연결하고 연결된 전체 묶음을 최종, 개발, 훈련 순으로 한 분할에만 남겼다. 두 그림이 같은 묶음이거나 한쪽이라도 해당 분할에서 빠진 비교는 제외했다. 최종 선택 정답은 두 번째 모델의 설정과 예측 점수를 고정한 뒤 열었다.
- 같은 쌍에 표가 여러 개면 각 표에 반복 횟수의 역수를 곱한다. 한 쌍의 총 가중치는 1이다. 모델 점수가 같으면 0.5점을 준다. 일치율과 함께 선택 확률의 평균제곱오차인 브라이어 점수를 본다. 점수가 낮을수록 좋고 항상 반반으로 예측하면 0.25다.
- 모바일은 양쪽 모두 `mixtral` 이외의 출처인 비교다. 같은 출처는 Android, iphone, Rico, uplabs 중 동일한 분류를 뜻한다. 같은 앱·디자이너·참여자까지 분리됐다고 볼 근거는 없다. 사전학습 자료와의 중복 가능성도 남아 있다.

## 학습과 결과

1. [첫 실험](discern_fit.py)은 픽셀 통계와 동결한 DINOv2 특징을 비교했다. 개발에서 고른 혼합 모델은 전체 50.81%, 브라이어 0.253718이었다. 같은 출처 모바일은 48.41%, 0.257915였다. 개발 기준을 넘지 못해 이 모델의 최종 시험은 진행하지 않았다.
2. [두 번째 실험](discern_transfer.py)은 웹 비교 자료로 학습된 UIClip을 동결했다. [특징 추출기](interface_features.py)가 화면의 긴 변 끝까지 224×224 조각으로 읽고 전체 표현, 처음과 끝의 차이, 패치 통계를 뽑는다. 여기에 DINOv2 특징과 모든 화면에 공통인 고정 문구 점수를 조합했다. 비교 출처의 효과는 훈련에서만 보정했다. 정규화 기준은 훈련 이미지에서 계산했다.
3. 같은 화면과 그 근접 복사본을 포함한 비교를 연결해 훈련 묶음 단위로 5분할했다. 각 분할 밖 예측으로 비음수 결합 계수를 학습하고 훈련 전체로 다시 계산했다. 개발과 최종에서 분할 서명과 소수 일곱 자리 점수의 해시가 일치했다. 기존 인코더 가중치는 바꾸지 않았다.

| 비교 범위 | 개발 일치율 | 최종 쌍 수 | 최종 고정 문구 기준 | 최종 학습 모델 | 최종 학습 모델 브라이어 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 전체 | 60.25% | 150 | 56.86% | 57.76% | 0.239267 |
| 모바일 전체 | 60.83% | 112 | 59.23% | 55.06% | 0.243568 |
| 같은 출처 모바일 | 56.35% | 48 | 63.54% | 48.96% | 0.251635 |
| 다른 출처 모바일 | 67.23% | 64 | 55.99% | 59.64% | 0.237518 |
| 한쪽 이상 mixtral | 50.00% | 38 | 49.88% | 65.73% | 0.226587 |

주 평가 범위 세 곳인 전체·모바일·같은 출처 모바일에서 각각 일치율 55% 이상, 브라이어 0.25 미만을 요구했다. 최종에서는 두 지표 모두 우연 대비 개선 폭의 95% 구간 하한도 0을 넘어야 했다. 화면이 연결된 묶음을 5,000번 복원 추출했을 때 일치율 개선 폭 구간은 순서대로 −0.17~14.89%p, −4.28~14.03%p, −16.67~15.86%p였다. 세 범위 모두 0을 포함했다. 특히 같은 출처 모바일의 결과를 고려해 자동 시안 채택과 제작 모델의 보상 신호로 사용하지 않는다.

## 재현 순서

저장소 루트의 `.local/learnenv/Scripts/python.exe`를 사용한다. 다음 경로는 로컬 의존성 위치다.

| 위치 | 실험 버전 |
| --- | --- |
| `.local/torch-deps` | torch 2.12.1+cu130. CUDA가 있으면 GPU, 없으면 CPU 선택 |
| `.local/ui-clip-deps` | transformers 4.57.6, safetensors 0.8.0, tokenizers 0.22.2 |
| `.local/vision-deps` | onnxruntime 1.32.0 |
| 실험 Python에서 import 가능해야 하는 패키지 | pyarrow 26.0.1과 기존 NumPy·SciPy·scikit-learn·Pillow 환경 |

입력과 집계 파일의 기준 폴더는 `.local/night-1221/`이다. 원본과 인코더는 별도 준비하며 아래 명령은 네트워크에서 자료를 가져오지 않는다.

| 고정 출처 | 준비할 파일 |
| --- | --- |
| [UIClip 사람 평가 자료](https://huggingface.co/datasets/biglab/uiclip_human_data_hf/tree/166cc0bb9d1620fa3f3553eb394cd28b9eef2be1/data) | `{split}-00000-of-00001.parquet`를 `discern-{split}.parquet`로 둔다. split은 train, validation, test다. 아래 sources 명령이 직접 주소와 SHA-256을 출력한다. |
| [DINOv2 small 고정 ONNX 변환본](https://huggingface.co/onnx-community/dinov2-small/tree/8b1f705a3a7f6f062f6bdd21986c1583d3ef105d) | `dinov2-small.onnx`에 [기존 실험의 인코더](appearance_protocol.md)를 둔다. [visual_encoder.py](visual_encoder.py)의 `DIGEST`와 맞아야 한다. |
| [BIG Lab UIClip 웹 비교용 가중치](https://huggingface.co/biglab/uiclip_jitteredwebsites-2-224-paraphrased_webpairs/resolve/619672e7a6b52f6c0cf5015bb1cb188383457b9b/model.safetensors) | `interface.safetensors` |
| [OpenAI CLIP 토크나이저](https://huggingface.co/openai/clip-vit-base-patch32/resolve/3d74acf9a28c67741b2f4f2ea7635f0aaf6f0268/tokenizer.json) | `interface-words.json` |

독립 재현 환경에서 다음 순서로 실행한다. 첫 실험에서는 development까지만 사용한다.

```powershell
$python = ".local/learnenv/Scripts/python.exe"
& $python -B -m training.discern_data sources
& $python -B -m training.discern_data check
& $python -B -m training.discern_data measure
& $python -B -m training.discern_fit development
& $python -B -m training.interface_features
& $python -B -m training.discern_transfer development
& $python -B -m training.discern_transfer test
```

특징 캐시는 `discern-v1-{split}.npz`와 `ui-vision-1-{split}.npz`다. 집계는 `discern-locked.json`, `ui-expert-development.json`, `ui-expert-held.json`에 남는다. 마지막 명령은 결과가 있으면 기존 값을 읽고, 새 실행에서는 개발 통과와 점수 서명을 확인한 뒤 `ui-expert-read.json`으로 열람을 기록한다. 장치나 수치 환경이 바뀌면 서명이 달라질 수 있다. 기존 열람 기록과 결과는 유지하고 후속 모델은 별도 비교 자료로 검증한다.
