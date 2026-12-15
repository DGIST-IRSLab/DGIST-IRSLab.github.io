---
title: "A Practical Calibration Checklist for Indoor 60 GHz FMCW Radar Experiments"
date: "2026.10.19"
category: "RF Calibration"
authors:
  - "Jeongwoo Han"
summary: "Five quick sanity checks—from DC range-bin coupling and cable thermal warm-up to ceiling-duct multipath—that save days of corrupted data collection."
draft: true
---

Before launching a multi-day radar collection campaign, five minutes of spectrum verification routinely prevents days of unusable captures. Below is the pre-flight checklist we now run before recording any indoor 60 GHz or 77 GHz sequence.

## 1. Wait 8 Minutes for RF Front-End Thermal Equilibrium

Cold-booting an integrated CMOS mmWave transceiver and immediately recording calibration frames introduces a slow phase drift over the first few minutes as die temperature rises from ambient to steady state ($\Delta T \approx 18^\circ\text{C}$). Letting idle chirps run for 8 minutes before capturing background references stabilizes zero-Doppler phase variance by more than $6\text{ dB}$.

## 2. Check Azimuth Sidelobes Against Overhead Metal Ducts

In laboratory rooms with exposed HVAC ducts or steel cable trays, vertical elevation sidelobes can inject strong stationary returns at $2.2\text{–}3.0\text{ m}$ range—the exact range zone where human subjects stand. Checking an empty-room Range–Azimuth heatmap first makes it obvious whether a thin absorber sheet above the mount is needed.
