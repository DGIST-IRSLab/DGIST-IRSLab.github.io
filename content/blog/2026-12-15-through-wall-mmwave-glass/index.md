---
title: "What Breaks When Collecting Through-Wall mmWave Datasets: Specular Saturation and Multi-Pane Glass"
date: "2026.12.15"
category: "Dataset Engineering"
authors:
  - "Seungeun Kang"
  - "Jae-Ho Choi"
summary: "Why targets that look crystal-clear behind drywall split into ghost peaks behind double-pane architectural glass—and how a 15-degree antenna tilt recovered 9.4 dB of usable SNR."
thumbnail: "./after-15deg.svg"
draft: true
---

During our recent non-line-of-sight (NLOS) 60 GHz dataset collection campaign, our first surprise had nothing to do with neural architectures. Targets placed $1.8\text{ m}$ behind standard drywall or plywood produced clean, phase-stable range-Doppler peaks, whereas the exact same human motion behind an interior double-pane glass partition repeatedly split into dual ghost peaks or vanished beneath the receiver noise floor.

This note documents what we measured across common indoor barrier materials, why multi-pane glass behaves differently from matte dielectric walls, and the two hardware-plus-DSP adjustments that stabilized our capture pipeline.

## 1. Penetration Loss Across Indoor Barriers

Keeping target range fixed at $d = 1.8\text{ m}$ under normal boresight incidence ($\theta = 0^\circ$), we benchmarked four barrier materials encountered across office and laboratory hallways:

| Barrier Material | Thickness | Peak SNR Change | Observed Range-Profile Behavior |
| --- | --- | --- | --- |
| Drywall (Gypsum) | 9.5 mm | -1.8 dB | Single clean peak; negligible phase jitter |
| Birch Plywood | 12.0 mm | -2.4 dB | Clean peak with minor group-delay range bias |
| Double-Pane Tempered Glass | 16.0 mm | -11.8 dB | Strong front-surface spike + internal cavity ghost |
| Coated Steel Partition | 1.2 mm | Blocked | Full reflection; only edge-diffracted paths survive |

At $60\text{ GHz}$ ($\lambda \approx 5\text{ mm}$), a $16\text{ mm}$ double-pane window acts like a Fabry–Pérot cavity: two high-permittivity glass sheets separated by an air gap on the order of several half-wavelengths. Worse than bulk dielectric absorption, the specular reflection power $P_{\text{spec}}$ bouncing straight back into the RX array at $\theta = 0^\circ$ dominates the near-range IF bins and compresses dynamic range:

$$
P_r(\theta) \propto \frac{|T(\theta)|^2}{(4\pi)^3 d^4} \cdot \sigma_{\text{target}}
$$

## 2. Deflecting Specular Return with a 15° Grazing Offset

Because glass panels are optically smooth relative to $\lambda = 5\text{ mm}$, nearly all front-surface bounce is concentrated along the specular normal. By rotating the radar gimbal $15^\circ$ off the glass normal while keeping the target inside the wide azimuthal field of view, the direct mirror reflection is steered outside the main RX lobe.

<div class="blog-grid-2">
  <figure>
    <img src="./before-0deg.svg" alt="Normal incidence (0 deg) range profile with specular spike and ghost peak" />
    <figcaption>Figure 1(a). Normal boresight (0°): near-field glass bounce and cavity ringing obscure the 1.8 m target.</figcaption>
  </figure>
  <figure>
    <img src="./after-15deg.svg" alt="15-degree tilted mount range profile showing clean single target peak" />
    <figcaption>Figure 1(b). Tilted mount (15°): specular bounce deflects away from RX boresight, recovering +9.4 dB SNR.</figcaption>
  </figure>
</div>

## 3. Pre-Capture Complex Background Subtraction

Even after mechanical tilting, residual stationary reflections from window mullions remain coherent across chirps. We standardized every recording session to begin with a 64-frame empty-scene calibration burst before subjects enter the room:

```python
import numpy as np

def remove_static_barrier_clutter(
    range_fft: np.ndarray,
    calib_frames: int = 64,
) -> np.ndarray:
    """Subtract coherent complex background estimated from initial empty-scene frames."""
    clutter_phasor = np.mean(range_fft[:calib_frames], axis=0, keepdims=True)
    return range_fft[calib_frames:] - clutter_phasor
```

Combining the $15^\circ$ off-normal mount with coherent complex subtraction eliminated ghost tracks across all glass-hallway scenes without modifying chirp bandwidth or TX power.
