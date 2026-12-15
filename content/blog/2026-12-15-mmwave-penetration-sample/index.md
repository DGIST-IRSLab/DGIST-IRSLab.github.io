---
title: "mmWave 데이터셋 수집기: 재질별 투과 특성과 실험 셋업 개선"
date: "2026.12.15"
authors:
  - "Seungeun Kang"
summary: "유리·합판·석고보드 차폐 환경에서 수신 신호 감쇠 원인을 실측하고, 안테나 입사각 조정으로 정반사 다중경로 왜곡을 해결한 과정을 정리합니다."
thumbnail: "./after-15deg.svg"
draft: true
---

비시선(NLOS) 환경 레이더 데이터셋을 수집하면서 가장 먼저 마주친 문제는 장애물 재질에 따라 예상과 전혀 다른 투과·반사 패턴이 나타난다는 점이었습니다. 일반 합판이나 석고보드 뒤에서는 안정적으로 잡히던 타겟 피크가 복층유리 뒤에서는 두 개로 갈라지거나 노이즈 플로어 아래로 묻히는 현상이 반복되었습니다.

## 1. 재질별 투과 감쇠 실측 비교

동일 거리($d = 1.8\text{ m}$), 수직 입사($\theta = 0^\circ$) 조건에서 장애물 재질만 교체하며 측정한 수신 SNR 변화는 아래와 같았습니다.

| 장애물 재질 | 두께 | 수신 SNR 변화 | 관찰된 신호 특성 |
| --- | --- | --- | --- |
| 석고보드 (Drywall) | 9.5 mm | -1.8 dB | 단일 피크 유지, 위상 흔들림 최소 |
| 합판 (Plywood) | 12.0 mm | -2.4 dB | 투과 양호, 미세 거리 오프셋만 발생 |
| 복층유리 (Double Glass) | 16.0 mm | -11.8 dB | 전면 정반사 포화 및 내부 다중 반사 고스트 발생 |
| 금속 파티션 | 1.2 mm | 투과 불가 | 완전 차폐 (회절 경로 외 직접 투과 성분 없음) |

복층유리의 경우 단순 매질 흡수 손실보다 두 유리면 사이 공기층에서 발생하는 다중 반사와 전면 정반사 전력($P_{\text{spec}}$)이 수신단 근거리 빈(Range bin)을 지배하는 것이 핵심 원인이었습니다.

$$
P_r(\theta) \propto \frac{|T(\theta)|^2}{(4\pi)^3 d^4} \cdot \sigma_{\text{target}}
$$

## 2. 안테나 15° 틸팅과 정적 배경 차분을 통한 해결

수직 배치($\theta = 0^\circ$)에서는 유리 표면에서 반사된 강한 정반사파가 수신 안테나 보어사이트로 그대로 되돌아왔습니다. 레이더 마운트를 수평면 기준 $\theta = 15^\circ$ 비스듬히 배치해 유리면 정반사 성분이 안테나 주빔 밖으로 비켜가도록 셋업을 수정하자 근거리 포화와 고스트 피크가 동시에 줄어들었습니다.

<div class="blog-grid-2">
  <figure>
    <img src="./before-0deg.svg" alt="수직 배치(0도) 시 유리면 스파이크 및 고스트 피크" />
    <figcaption>Figure 1(a). 변경 전 수직 입사(0°): 유리면 직접 반사와 내부 다중경로 고스트 피크가 함께 나타남.</figcaption>
  </figure>
  <figure>
    <img src="./after-15deg.svg" alt="15도 틸팅 후 깨끗해진 단일 타겟 피크" />
    <figcaption>Figure 1(b). 변경 후 15° 틸팅 배치: 정반사 경로가 분리되어 1.8 m 타겟 피크만 선명하게 복원됨.</figcaption>
  </figure>
</div>

추가로 수집 파이프라인 시작 직전 무인 상태에서 64프레임 캘리브레이션 버퍼를 받아 정적 유리면 반사 성분을 빼주도록 전처리 스크립트를 보강했습니다.

```python
import numpy as np

def suppress_static_wall_clutter(range_fft_frames: np.ndarray, calib_count: int = 64) -> np.ndarray:
    """초기 무인 구간 평균 복소 스펙트럼을 차분해 고정 장애물 반사 성분을 억제합니다."""
    static_profile = np.mean(range_fft_frames[:calib_count], axis=0, keepdims=True)
    return range_fft_frames - static_profile
```

이 두 가지 변경 이후 복층유리 환경에서도 추가 하드웨어 변경 없이 평균 SNR을 9 dB 이상 회복해 본 데이터셋 수집을 마무리할 수 있었습니다.
