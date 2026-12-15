---
title: "Your Technical Post Title"
date: "2026.12.15"
category: "Dataset Engineering"
authors:
  - "Seungeun Kang"
summary: "One or two crisp sentences summarizing the engineering problem, measurement insight, and what changed."
# thumbnail: "./cover.png"
draft: true
---

Open with the concrete engineering or experimental problem you ran into—what broke, what surprised you in the measurements, and why textbook assumptions did not hold up in the lab.

## 1. Empirical Observations

Standard Markdown tables render in academic Booktabs style:

| Barrier Material | Thickness | Measured SNR Delta | Dominant Artifact |
| --- | --- | --- | --- |
| Drywall | 9.5 mm | -1.8 dB | Clean single peak |
| Double-Pane Glass | 16.0 mm | -11.8 dB | Specular saturation & multipath ghost |

Inline equations ($f_c = 60\text{ GHz}$) and display equations are compiled at build time via KaTeX:

$$
\Delta R = \frac{c}{2B}
$$

## 2. Fixing the Setup

```python
import numpy as np

# Subtract static clutter estimated from empty-room calibration frames
clean_range_fft = raw_range_fft - np.mean(calib_frames[:64], axis=0, keepdims=True)
```
