---
title: "새 기술 블로그 글 제목을 입력하세요"
date: "2026.12.15"
authors:
  - "Seungeun Kang"
summary: "목록 화면과 링크 공유 미리보기에 노출될 한두 문장 요약을 적습니다."
# thumbnail: "./cover.png"
draft: true
---

여기에 실험 배경이나 마주쳤던 기술적 문제를 자연스럽게 서술합니다.

## 1. 관찰된 현상 및 원인 분석

재질이나 파라미터 비교는 일반 마크다운 표로 작성하면 학술 표(Booktabs) 스타일로 렌더링됩니다.

| 조건 | 측정값 | 비고 |
| --- | --- | --- |
| 기본 셋업 | -11.8 dB | 다중 반사 간섭 발생 |
| 개선 셋업 | -2.4 dB | 단일 피크 복원 |

인라인 수식($f_c = 60\text{ GHz}$)과 블록 수식 모두 사용할 수 있습니다.

$$
\Delta R = \frac{c}{2B}
$$

## 2. 해결 방법 및 코드/셋업 변경

```python
import numpy as np

# 정적 클러터 성분 제거 예시
clean_fft = raw_fft - np.mean(calib_frames, axis=0)
```
