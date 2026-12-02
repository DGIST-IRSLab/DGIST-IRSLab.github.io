import React, { useEffect, useId, useRef } from 'react';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (t: number) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};

// 5-Layer Neural DSP Architecture inside IC Die (x = 42..158, y = 84..132)
const NN_LAYERS: { x: number; ys: number[]; color: string }[] = [
  { x: 43, ys: [90, 102, 114, 126], color: '#38bdf8' },
  { x: 71, ys: [86, 97, 108, 119, 130], color: '#60a5fa' },
  { x: 100, ys: [84, 93.6, 103.2, 112.8, 122.4, 132], color: '#a78bfa' },
  { x: 129, ys: [86, 97, 108, 119, 130], color: '#47FFFF' },
  { x: 157, ys: [90, 102, 114, 126], color: '#fde047' },
];

interface SynapseEdge {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  layerIdx: number;
  phase: number;
}

const NN_EDGES: SynapseEdge[] = (() => {
  const edges: SynapseEdge[] = [];
  for (let l = 0; l < NN_LAYERS.length - 1; l++) {
    const src = NN_LAYERS[l];
    const dst = NN_LAYERS[l + 1];
    src.ys.forEach((y1, i) => {
      dst.ys.forEach((y2, j) => {
        // Dense structured connectivity (connect nearby indices for crisp visual lattice)
        const normI = i / (src.ys.length - 1);
        const normJ = j / (dst.ys.length - 1);
        if (Math.abs(normI - normJ) <= 0.46) {
          edges.push({
            x1: src.x,
            y1,
            x2: dst.x,
            y2,
            layerIdx: l,
            phase: (i * 1.3 + j * 0.9 + l * 0.7) % (Math.PI * 2),
          });
        }
      });
    });
  }
  return edges;
})();

// Deterministic clutter cells in 2D Range-Doppler Map (x=124..180, y=160..206)
const RD_CLUTTER_CELLS = [
  { x: 128, y: 165, c: '#3b82f6' },
  { x: 162, y: 166, c: '#6366f1' },
  { x: 133, y: 188, c: '#3b82f6' },
  { x: 154, y: 196, c: '#0ea5e9' },
  { x: 173, y: 174, c: '#6366f1' },
  { x: 129, y: 199, c: '#38bdf8' },
  { x: 146, y: 164, c: '#0284c7' },
  { x: 174, y: 201, c: '#3b82f6' },
];

const gaussian = (x: number, mu: number, sigma: number) => {
  const d = (x - mu) / sigma;
  return Math.exp(-0.5 * d * d);
};

// Classical blurry + noisy spectrum helper (x in 22..110)
const evalClassicalSpectrumY = (x: number, ph: number): number => {
  // Merged fat mainlobe around x=45 & x=57 + sidelobes + weak target buried at x=90
  const fatMain = 26 * gaussian(x, 50.8, 7.2);
  const sidelobe1 = 7.5 * gaussian(x, 34.5, 3.2);
  const sidelobe2 = 7.2 * gaussian(x, 67.0, 3.4);
  const weakBuried = 6.8 * gaussian(x, 90.0, 4.5);
  const ripple =
    3.2 * Math.sin(x * 0.55 + ph) +
    2.4 * Math.cos(x * 1.15 - ph * 0.7) +
    3.5;
  const height = clamp(fatMain + sidelobe1 + sidelobe2 + weakBuried + ripple, 1.5, 42);
  return 205 - height;
};

// Neural DSP super-resolved, clutter-suppressed spectrum helper (x in 22..110)
const evalNeuralSpectrumY = (x: number, ph: number): number => {
  // Two cleanly separated Dirac-like super-resolved peaks + recovered weak target!
  const peak1 = 39.5 * gaussian(x, 44.5, 2.05);
  const peak2 = 34.5 * gaussian(x, 57.5, 2.05);
  const peak3 = 26.5 * gaussian(x, 90.0, 2.15);
  const cleanFloor = 0.55 + 0.25 * Math.sin(x * 0.4 + ph);
  const height = clamp(peak1 + peak2 + peak3 + cleanFloor, 0.4, 43);
  return 205 - height;
};

const STATIC_CLASSICAL_GHOST_PATH = (() => {
  const pts: string[] = [];
  for (let i = 0; i <= 56; i++) {
    const x = lerp(22, 110, i / 56);
    const y = evalClassicalSpectrumY(x, 0.8);
    pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return pts.join(' ');
})();

interface AiDspStageProps {
  isClosing: boolean;
}

export const AiDspStage: React.FC<AiDspStageProps> = ({ isClosing }) => {
  const uid = useId().replace(/:/g, '');
  const glowId = `aidsp-glow-${uid}`;
  const chipGradId = `aidsp-chip-${uid}`;
  const specFillId = `aidsp-spec-fill-${uid}`;
  const classicalClipId = `aidsp-cls-clip-${uid}`;
  const neuralClipId = `aidsp-nn-clip-${uid}`;

  const sceneGroupRef = useRef<SVGGElement>(null);

  // Tier 1: Raw ADC I/Q waveforms + incoming RF echo arcs
  const rawIPathRef = useRef<SVGPathElement>(null);
  const rawQPathRef = useRef<SVGPathElement>(null);
  const rfEcho1Ref = useRef<SVGPathElement>(null);
  const rfEcho2Ref = useRef<SVGPathElement>(null);

  // Bus droplets (Top ADC -> DSP Chip -> Bottom Outputs)
  const topDropRefs = useRef<(SVGCircleElement | null)[]>([]);
  const botDropRefs = useRef<(SVGCircleElement | null)[]>([]);

  // Tier 2: Morphing DSP Chip (Classical DSP Blocks -> Neural Network DSP Core)
  const chipBorderRef = useRef<SVGRectElement>(null);
  const clsClipRectRef = useRef<SVGRectElement>(null);
  const nnClipRectRef = useRef<SVGRectElement>(null);
  const morphScanLineRef = useRef<SVGLineElement>(null);
  const edgeRefs = useRef<(SVGLineElement | null)[]>([]);
  const nodeRefs = useRef<(SVGCircleElement | null)[]>([]);

  // Tier 3 Left: 1D Spectrum Analyzer
  const liveSpecPathRef = useRef<SVGPathElement>(null);
  const liveSpecAreaRef = useRef<SVGPathElement>(null);
  const ghostSpecPathRef = useRef<SVGPathElement>(null);
  const peakMarkersGroupRef = useRef<SVGGElement>(null);

  // Tier 3 Right: 2D Range-Doppler Map (Classical Smeared Blob -> Pinpoint Super-Resolved Targets)
  const rdClassicalGroupRef = useRef<SVGGElement>(null);
  const rdNeuralGroupRef = useRef<SVGGElement>(null);

  useEffect(() => {
    let rafId = 0;
    const tStart = performance.now();

    const dieLeft = 30;
    const dieRight = 170;

    const renderFrame = (now: number) => {
      const elapsed = (now - tStart) * 0.001;

      // Elastic "뾰로롱" pop-in
      const entryP = clamp(elapsed / 0.4, 0, 1);
      const popScale =
        entryP < 1
          ? 0.85 + 0.15 * (1 - Math.pow(1 - entryP, 3)) + Math.sin(entryP * Math.PI) * 0.035
          : 1;

      if (sceneGroupRef.current) {
        sceneGroupRef.current.setAttribute(
          'transform',
          `translate(100 116) scale(${popScale.toFixed(3)}) translate(-100 -116)`
        );
      }

      // ------------------------------------------------------------------
      // 1. TIER 1: Raw Noisy Complex I/Q Baseband Signal + Mutual Interference Spikes
      // ------------------------------------------------------------------
      const nSamples = 64;
      let dI = '';
      let dQ = '';
      for (let i = 0; i <= nSamples; i++) {
        const u = i / nSamples;
        const x = lerp(50, 180, u);
        const phase = u * Math.PI * 7.5 - elapsed * 6.8;

        // Multi-target beat tones + high-freq AWGN clutter + periodic FMCW interference bursts
        const beatI =
          5.6 * Math.cos(phase) +
          3.4 * Math.cos(phase * 1.28 + 0.6) +
          1.9 * Math.sin(u * 43 - elapsed * 19);
        const beatQ =
          5.6 * Math.sin(phase) +
          3.4 * Math.sin(phase * 1.28 + 0.6) +
          1.9 * Math.cos(u * 41 - elapsed * 18);

        // Moving interference spike bursts across ADC buffer
        const spikeCenter1 = 0.28 + 0.12 * Math.sin(elapsed * 2.3);
        const spikeCenter2 = 0.73 + 0.10 * Math.cos(elapsed * 1.9);
        const spikeEnv =
          9.5 * gaussian(u, spikeCenter1, 0.022) * Math.sin(u * 130 - elapsed * 30) +
          8.5 * gaussian(u, spikeCenter2, 0.020) * Math.cos(u * 120 + elapsed * 26);

        const yI = clamp(36 - (beatI + spikeEnv), 18.5, 53.5);
        const yQ = clamp(36 - (beatQ - spikeEnv * 0.75), 18.5, 53.5);

        dI += `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${yI.toFixed(1)} `;
        dQ += `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${yQ.toFixed(1)} `;
      }
      if (rawIPathRef.current) rawIPathRef.current.setAttribute('d', dI);
      if (rawQPathRef.current) rawQPathRef.current.setAttribute('d', dQ);

      // Pulsing incoming RF echoes into left Radar RX patch antenna
      const rfP = (elapsed * 2.2) % 1;
      if (rfEcho1Ref.current) {
        rfEcho1Ref.current.setAttribute('opacity', (0.35 + 0.55 * Math.sin(rfP * Math.PI)).toFixed(2));
      }
      if (rfEcho2Ref.current) {
        const rfP2 = (rfP + 0.5) % 1;
        rfEcho2Ref.current.setAttribute('opacity', (0.35 + 0.55 * Math.sin(rfP2 * Math.PI)).toFixed(2));
      }

      // ------------------------------------------------------------------
      // 2. TIER 2: Classical DSP Module -> AI Neural DSP Transformation!
      //    0.00s - 1.25s: Classical DSP [Filter -> FFT Butterfly -> CFAR] (uAi = 0)
      //    1.25s - 2.15s: Sweeping Neural Upgrade Curtain across IC Die (uAi: 0 -> 1)
      //    2.15s - 4.80s: Full AI Neural DSP Engine running live! (uAi = 1)
      // ------------------------------------------------------------------
      const uAi = smoothstep((elapsed - 1.25) / 0.9);
      const scanX = lerp(dieLeft, dieRight, uAi);

      // Left of scanX = Neural Network revealed! Right of scanX = Classical DSP blocks!
      if (nnClipRectRef.current) {
        nnClipRectRef.current.setAttribute('width', (scanX - dieLeft).toFixed(1));
      }
      if (clsClipRectRef.current) {
        clsClipRectRef.current.setAttribute('x', scanX.toFixed(1));
        clsClipRectRef.current.setAttribute('width', (dieRight - scanX).toFixed(1));
      }
      if (morphScanLineRef.current) {
        const scanActive = elapsed >= 1.22 && elapsed <= 2.18;
        morphScanLineRef.current.setAttribute('x1', scanX.toFixed(1));
        morphScanLineRef.current.setAttribute('x2', scanX.toFixed(1));
        morphScanLineRef.current.setAttribute(
          'opacity',
          scanActive ? Math.sin(((elapsed - 1.22) / 0.96) * Math.PI).toFixed(2) : '0'
        );
      }

      if (chipBorderRef.current) {
        chipBorderRef.current.setAttribute(
          'stroke',
          uAi > 0.5 ? 'rgba(71, 255, 255, 0.72)' : 'rgba(148, 163, 184, 0.55)'
        );
      }

      // Forward-propagation activation waves rippling through the 5 Neural DSP layers
      const wavePos = ((elapsed * 2.3) % 1.35) * 4; // sweeps across layer indices 0..4
      NN_EDGES.forEach((edge, idx) => {
        const el = edgeRefs.current[idx];
        if (!el) return;
        const dist = Math.abs(edge.layerIdx + 0.5 - wavePos);
        const pulse = Math.max(0, 1 - dist * 1.15);
        const baseOp = 0.22 + 0.12 * Math.sin(elapsed * 4 + edge.phase);
        const op = clamp(baseOp + pulse * 0.65, 0.15, 0.95);
        el.setAttribute('opacity', op.toFixed(2));
        el.setAttribute('stroke', pulse > 0.35 ? '#47FFFF' : '#818cf8');
        el.setAttribute('stroke-width', (0.55 + pulse * 0.65).toFixed(2));
      });

      let flatNodeIdx = 0;
      NN_LAYERS.forEach((layer, lIdx) => {
        const dist = Math.abs(lIdx - wavePos);
        const pulse = Math.max(0, 1 - dist * 1.1);
        layer.ys.forEach(() => {
          const circle = nodeRefs.current[flatNodeIdx++];
          if (!circle) return;
          circle.setAttribute('r', (2.35 + pulse * 0.95).toFixed(2));
        });
      });

      // Flowing ADC input & Processed output droplets along chip buses
      const topBusXs = [82, 94, 106, 118];
      topBusXs.forEach((_, i) => {
        const d = topDropRefs.current[i];
        if (!d) return;
        const p = (elapsed * 2.6 + i * 0.25) % 1;
        d.setAttribute('cy', lerp(57, 72, p).toFixed(1));
      });
      const botBusXs = [59, 71, 146, 158];
      botBusXs.forEach((_, i) => {
        const d = botDropRefs.current[i];
        if (!d) return;
        const p = (elapsed * 2.6 + i * 0.25 + 0.4) % 1;
        d.setAttribute('cy', lerp(144, 156, p).toFixed(1));
      });

      // ------------------------------------------------------------------
      // 3. TIER 3: 1D Super-Resolved Spectrum & 2D Range-Doppler Output!
      // ------------------------------------------------------------------
      const specPts: string[] = [];
      const areaPts: string[] = ['M 22.0 205.5'];
      const specSteps = 64;
      for (let i = 0; i <= specSteps; i++) {
        const x = lerp(22, 110, i / specSteps);
        const yCls = evalClassicalSpectrumY(x, elapsed * 7.5);
        const yNn = evalNeuralSpectrumY(x, elapsed * 3.0);
        const y = lerp(yCls, yNn, uAi);
        specPts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
        areaPts.push(`L ${x.toFixed(1)} ${y.toFixed(1)}`);
      }
      areaPts.push('L 110.0 205.5 Z');

      if (liveSpecPathRef.current) {
        liveSpecPathRef.current.setAttribute('d', specPts.join(' '));
        liveSpecPathRef.current.setAttribute('stroke', uAi > 0.5 ? '#47FFFF' : '#94a3b8');
      }
      if (liveSpecAreaRef.current) {
        liveSpecAreaRef.current.setAttribute('d', areaPts.join(' '));
        liveSpecAreaRef.current.setAttribute('opacity', (0.2 + 0.35 * uAi).toFixed(2));
      }
      if (ghostSpecPathRef.current) {
        ghostSpecPathRef.current.setAttribute('opacity', (uAi * 0.48).toFixed(2));
      }
      if (peakMarkersGroupRef.current) {
        peakMarkersGroupRef.current.setAttribute('opacity', smoothstep((uAi - 0.55) / 0.45).toFixed(2));
      }

      // 2D Range-Doppler Heatmap transition (Classical Smeared Sidelobes -> Neural Pinpoint Peaks)
      if (rdClassicalGroupRef.current) {
        rdClassicalGroupRef.current.setAttribute('opacity', (1 - uAi * 0.92).toFixed(2));
      }
      if (rdNeuralGroupRef.current) {
        rdNeuralGroupRef.current.setAttribute('opacity', smoothstep((uAi - 0.25) / 0.75).toFixed(2));
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div
      className={`aidsp-kp-overlay ${isClosing ? 'is-closing' : ''}`}
      aria-label="Donguk Ko AI-Based Signal Processing and Neural DSP Animation"
      role="status"
    >
      <svg
        viewBox="0 0 200 250"
        preserveAspectRatio="xMidYMid meet"
        className="aidsp-kp-svg"
        aria-hidden="true"
      >
        <defs>
          <filter id={glowId} x="-35%" y="-35%" width="170%" height="170%">
            <feGaussianBlur stdDeviation="1.4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <linearGradient id={chipGradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0f172a" />
            <stop offset="55%" stopColor="#131c36" />
            <stop offset="100%" stopColor="#090f1f" />
          </linearGradient>

          <linearGradient id={specFillId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#47FFFF" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#47FFFF" stopOpacity="0.02" />
          </linearGradient>

          <clipPath id={classicalClipId}>
            <rect ref={clsClipRectRef} x="30" y="76" width="0" height="64" />
          </clipPath>

          <clipPath id={neuralClipId}>
            <rect ref={nnClipRectRef} x="30" y="76" width="140" height="64" />
          </clipPath>
        </defs>

        <g ref={sceneGroupRef}>
          {/* ================================================================
              1. TIER 1: MMWAVE RADAR RX FRONT-END + RAW ADC I/Q SCOPE
              ================================================================ */}
          {/* Incoming RF Echo Waves arriving at Radar RX Patch Array */}
          <path
            ref={rfEcho1Ref}
            d="M 14 28 A 10 10 0 0 0 14 44"
            fill="none"
            stroke="#47FFFF"
            strokeWidth="1.05"
            strokeLinecap="round"
          />
          <path
            ref={rfEcho2Ref}
            d="M 10 24 A 14.5 14.5 0 0 0 10 48"
            fill="none"
            stroke="#fbbf24"
            strokeWidth="0.9"
            strokeLinecap="round"
          />

          {/* Compact TI mmWave RX Patch Antenna Module */}
          <g transform="translate(26 36)">
            <rect x="-8" y="-13" width="16" height="26" rx="2.2" fill="#dc2626" stroke="#fca5a5" strokeWidth="0.75" />
            <line x1="-3.5" y1="-8.5" x2="3.5" y2="-8.5" stroke="#fde047" strokeWidth="1.3" strokeLinecap="round" />
            <line x1="-3.5" y1="0" x2="3.5" y2="0" stroke="#fde047" strokeWidth="1.3" strokeLinecap="round" />
            <line x1="-3.5" y1="8.5" x2="3.5" y2="8.5" stroke="#fde047" strokeWidth="1.3" strokeLinecap="round" />
            <circle cx="0" cy="0" r="2.1" fill="#1e293b" stroke="#47FFFF" strokeWidth="0.7" />
          </g>
          {/* Coax Trace into Raw ADC Scope */}
          <line x1="34" y1="36" x2="46" y2="36" stroke="#60a5fa" strokeWidth="1.4" />
          <circle cx="40" cy="36" r="1.4" fill="#47FFFF" />

          {/* Raw Complex I/Q Time-Domain Oscilloscope (x=46..184, y=15..57) */}
          <rect
            x="46"
            y="15"
            width="138"
            height="42"
            rx="4"
            fill="rgba(8, 13, 24, 0.92)"
            stroke="rgba(96, 165, 250, 0.38)"
            strokeWidth="0.95"
          />
          {/* Graticule Grid */}
          <line x1="48" y1="36" x2="182" y2="36" stroke="rgba(148, 163, 184, 0.22)" strokeWidth="0.6" strokeDasharray="2.5 2.5" />
          <line x1="82" y1="17" x2="82" y2="55" stroke="rgba(148, 163, 184, 0.14)" strokeWidth="0.5" />
          <line x1="115" y1="17" x2="115" y2="55" stroke="rgba(148, 163, 184, 0.14)" strokeWidth="0.5" />
          <line x1="148" y1="17" x2="148" y2="55" stroke="rgba(148, 163, 184, 0.14)" strokeWidth="0.5" />

          {/* Quadrature Q(t) & In-phase I(t) Raw Noisy Beat Waveforms */}
          <path
            ref={rawQPathRef}
            d="M 50 36 L 180 36"
            fill="none"
            stroke="#f472b6"
            strokeWidth="1.05"
            opacity="0.82"
            strokeLinejoin="round"
          />
          <path
            ref={rawIPathRef}
            d="M 50 36 L 180 36"
            fill="none"
            stroke="#38bdf8"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />

          {/* ================================================================
              2. TOP DATA BUS: RAW ADC SAMPLES -> DSP IC MODULE
              ================================================================ */}
          {[82, 94, 106, 118].map((bx, i) => (
            <g key={`tbus-${bx}`}>
              <line x1={bx} y1="57" x2={bx} y2="72" stroke="rgba(96, 165, 250, 0.38)" strokeWidth="1.0" />
              <rect x={bx - 1.6} y="68" width="3.2" height="4" rx="0.6" fill="#94a3b8" />
              <circle
                ref={(el) => {
                  topDropRefs.current[i] = el;
                }}
                cx={bx}
                cy="64"
                r="1.4"
                fill={i % 2 === 0 ? '#38bdf8' : '#f472b6'}
              />
            </g>
          ))}

          {/* ================================================================
              3. TIER 2: HARDWARE DSP IC PACKAGE MORPHING INTO AI NEURAL DSP!
              ================================================================ */}
          {/* Left & Right Metallic IC Leads (Pins) */}
          {[82, 92, 102, 112, 122, 132].map((py) => (
            <g key={`pins-${py}`}>
              <rect x="20" y={py - 1.5} width="6" height="3" rx="0.6" fill="#94a3b8" />
              <line x1="15" y1={py} x2="20" y2={py} stroke="rgba(71, 255, 255, 0.22)" strokeWidth="0.7" />
              <rect x="174" y={py - 1.5} width="6" height="3" rx="0.6" fill="#94a3b8" />
              <line x1="180" y1={py} x2="185" y2={py} stroke="rgba(71, 255, 255, 0.22)" strokeWidth="0.7" />
            </g>
          ))}

          {/* Outer Silicon IC Chip Package */}
          <rect
            ref={chipBorderRef}
            x="26"
            y="72"
            width="148"
            height="72"
            rx="6"
            fill={`url(#${chipGradId})`}
            stroke="rgba(71, 255, 255, 0.72)"
            strokeWidth="1.25"
          />
          {/* Inner Die Cavity Frame & Pin-1 Fiducial Dot */}
          <rect
            x="30"
            y="76"
            width="140"
            height="64"
            rx="3.5"
            fill="rgba(7, 11, 22, 0.85)"
            stroke="rgba(99, 102, 241, 0.28)"
            strokeWidth="0.7"
          />
          <circle cx="34.5" cy="80.5" r="1.3" fill="rgba(148, 163, 184, 0.55)" />

          {/* -------- CORE A: CLASSICAL RIGID DSP BLOCKS [FILTER -> FFT BUTTERFLY -> CFAR] -------- */}
          <g clipPath={`url(#${classicalClipId})`}>
            {/* Block 1: RF/Baseband Bandpass Filter Symbol (x=36..70, y=86..130) */}
            <rect x="36" y="86" width="34" height="44" rx="3" fill="#131f35" stroke="#64748b" strokeWidth="0.85" />
            <path d="M 41 97 Q 47 92, 53 97 T 65 97" fill="none" stroke="#64748b" strokeWidth="1" />
            <line x1="51" y1="94" x2="55" y2="100" stroke="#94a3b8" strokeWidth="0.9" />
            <path d="M 41 108 Q 47 102, 53 108 T 65 108" fill="none" stroke="#38bdf8" strokeWidth="1.15" />
            <path d="M 41 119 Q 47 114, 53 119 T 65 119" fill="none" stroke="#64748b" strokeWidth="1" />
            <line x1="51" y1="116" x2="55" y2="122" stroke="#94a3b8" strokeWidth="0.9" />

            {/* Arrow 1 -> 2 */}
            <line x1="70" y1="108" x2="79" y2="108" stroke="#94a3b8" strokeWidth="1.0" />
            <polygon points="80,108 77,106.2 77,109.8" fill="#94a3b8" />

            {/* Block 2: Classic 4-Point Radix-2 Cooley-Tukey FFT Butterfly (x=80..120, y=84..132) */}
            <rect x="80" y="84" width="40" height="48" rx="3" fill="#131f35" stroke="#64748b" strokeWidth="0.85" />
            {/* Stage 1 & Stage 2 Horizontal Pass Lines */}
            {[91, 102, 113, 124].map((by) => (
              <line key={`fft-h-${by}`} x1="86" y1={by} x2="114" y2={by} stroke="rgba(148, 163, 184, 0.45)" strokeWidth="0.75" />
            ))}
            {/* Stage 1 Butterfly Crosses (span 2: 91<->113, 102<->124) */}
            <line x1="86" y1="91" x2="100" y2="113" stroke="#38bdf8" strokeWidth="0.85" />
            <line x1="86" y1="113" x2="100" y2="91" stroke="#38bdf8" strokeWidth="0.85" />
            <line x1="86" y1="102" x2="100" y2="124" stroke="#38bdf8" strokeWidth="0.85" />
            <line x1="86" y1="124" x2="100" y2="102" stroke="#38bdf8" strokeWidth="0.85" />
            {/* Stage 2 Butterfly Crosses (span 1: 91<->102, 113<->124) */}
            <line x1="100" y1="91" x2="114" y2="102" stroke="#60a5fa" strokeWidth="0.85" />
            <line x1="100" y1="102" x2="114" y2="91" stroke="#60a5fa" strokeWidth="0.85" />
            <line x1="100" y1="113" x2="114" y2="124" stroke="#60a5fa" strokeWidth="0.85" />
            <line x1="100" y1="124" x2="114" y2="113" stroke="#60a5fa" strokeWidth="0.85" />
            {/* Butterfly Nodes */}
            {[86, 100, 114].map((bx) =>
              [91, 102, 113, 124].map((by) => (
                <circle key={`fft-n-${bx}-${by}`} cx={bx} cy={by} r="1.35" fill="#e2e8f0" />
              ))
            )}

            {/* Arrow 2 -> 3 */}
            <line x1="120" y1="108" x2="129" y2="108" stroke="#94a3b8" strokeWidth="1.0" />
            <polygon points="130,108 127,106.2 127,109.8" fill="#94a3b8" />

            {/* Block 3: CFAR Threshold Gate Symbol (x=130..164, y=86..130) */}
            <rect x="130" y="86" width="34" height="44" rx="3" fill="#131f35" stroke="#64748b" strokeWidth="0.85" />
            <polyline
              points="135,121 140,117 144,120 147,96 150,119 155,116 159,121"
              fill="none"
              stroke="#94a3b8"
              strokeWidth="1.05"
              strokeLinejoin="round"
            />
            <line x1="134" y1="107" x2="160" y2="107" stroke="#f59e0b" strokeWidth="0.95" strokeDasharray="2 1.5" />
          </g>

          {/* -------- CORE B: AI NEURAL NETWORK DSP ENGINE (5-LAYER DEEP NEURAL DSP) -------- */}
          <g clipPath={`url(#${neuralClipId})`}>
            {/* Subtle IC Bond-Wire Traces linking Top/Bottom Pins into Neural Input/Output Layers */}
            <path d="M 82 76 L 43 90 M 94 76 L 43 102 M 106 76 L 43 114 M 118 76 L 43 126" stroke="rgba(56, 189, 248, 0.24)" strokeWidth="0.65" fill="none" />
            <path d="M 157 90 L 59 140 M 157 102 L 71 140 M 157 114 L 146 140 M 157 126 L 158 140" stroke="rgba(253, 224, 71, 0.24)" strokeWidth="0.65" fill="none" />

            {/* Synaptic Weight Lattice */}
            <g>
              {NN_EDGES.map((edge, idx) => (
                <line
                  key={`edge-${idx}`}
                  ref={(el) => {
                    edgeRefs.current[idx] = el;
                  }}
                  x1={edge.x1}
                  y1={edge.y1}
                  x2={edge.x2}
                  y2={edge.y2}
                  stroke="#818cf8"
                  strokeWidth="0.7"
                  opacity="0.38"
                />
              ))}
            </g>

            {/* 5 Layers of Complex-Valued Neural DSP Nodes */}
            <g filter={`url(#${glowId})`}>
              {(() => {
                let idxCounter = 0;
                return NN_LAYERS.map((layer, lIdx) =>
                  layer.ys.map((ny, nIdx) => {
                    const curIdx = idxCounter++;
                    return (
                      <circle
                        key={`node-${lIdx}-${nIdx}`}
                        ref={(el) => {
                          nodeRefs.current[curIdx] = el;
                        }}
                        cx={layer.x}
                        cy={ny}
                        r="2.5"
                        fill={layer.color}
                        stroke="#ffffff"
                        strokeWidth="0.55"
                      />
                    );
                  })
                );
              })()}
            </g>
          </g>

          {/* Morphing Scan Curtain Line across DSP Die */}
          <line
            ref={morphScanLineRef}
            x1="170"
            y1="76"
            x2="170"
            y2="140"
            stroke="#47FFFF"
            strokeWidth="1.6"
            opacity="0"
            filter={`url(#${glowId})`}
          />

          {/* ================================================================
              4. BOTTOM DATA BUS: NEURAL DSP -> 1D SPECTRUM & 2D RANGE-DOPPLER
              ================================================================ */}
          {[
            { x: 59, c: '#47FFFF' },
            { x: 71, c: '#fde047' },
            { x: 146, c: '#47FFFF' },
            { x: 158, c: '#a78bfa' },
          ].map((b, i) => (
            <g key={`bbus-${b.x}`}>
              <rect x={b.x - 1.6} y="144" width="3.2" height="4" rx="0.6" fill="#94a3b8" />
              <line x1={b.x} y1="144" x2={b.x} y2="156" stroke="rgba(71, 255, 255, 0.38)" strokeWidth="1.0" />
              <circle
                ref={(el) => {
                  botDropRefs.current[i] = el;
                }}
                cx={b.x}
                cy="150"
                r="1.4"
                fill={b.c}
              />
            </g>
          ))}

          {/* ================================================================
              5. TIER 3: PROCESSED RADAR OUTPUTS
                 LEFT  = SUPER-RESOLVED 1D RANGE/DOPPLER SPECTRUM
                 RIGHT = CLEAN PINPOINT 2D RANGE-DOPPLER HEATMAP
              ================================================================ */}
          {/* -------- LEFT PANEL: 1D SPECTRUM ANALYZER (x=16..114, y=156..210) -------- */}
          <rect
            x="16"
            y="156"
            width="98"
            height="54"
            rx="4"
            fill="rgba(8, 13, 24, 0.92)"
            stroke="rgba(71, 255, 255, 0.36)"
            strokeWidth="0.95"
          />
          {/* dB Reference Grid */}
          <line x1="20" y1="170" x2="111" y2="170" stroke="rgba(148, 163, 184, 0.14)" strokeWidth="0.5" strokeDasharray="2 2" />
          <line x1="20" y1="186" x2="111" y2="186" stroke="rgba(148, 163, 184, 0.14)" strokeWidth="0.5" strokeDasharray="2 2" />
          <line x1="20" y1="205.5" x2="111" y2="205.5" stroke="rgba(148, 163, 184, 0.32)" strokeWidth="0.65" />

          {/* Ghost Classical FFT Baseline (dashed grey for clear Before vs After contrast!) */}
          <path
            ref={ghostSpecPathRef}
            d={STATIC_CLASSICAL_GHOST_PATH}
            fill="none"
            stroke="#94a3b8"
            strokeWidth="0.85"
            strokeDasharray="2 1.8"
            opacity="0.48"
          />

          {/* Live Morphing Spectrum Area + Curve */}
          <path ref={liveSpecAreaRef} d="" fill={`url(#${specFillId})`} opacity="0.5" />
          <path
            ref={liveSpecPathRef}
            d=""
            fill="none"
            stroke="#47FFFF"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />

          {/* Super-Resolved Target Peak Lock Markers (Twin close peaks + Recovered weak target!) */}
          <g ref={peakMarkersGroupRef} opacity="1" filter={`url(#${glowId})`}>
            <circle cx="44.5" cy="165.5" r="2.0" fill="#fde047" stroke="#ffffff" strokeWidth="0.5" />
            <circle cx="57.5" cy="170.5" r="2.0" fill="#47FFFF" stroke="#ffffff" strokeWidth="0.5" />
            <circle cx="90.0" cy="178.5" r="1.9" fill="#34d399" stroke="#ffffff" strokeWidth="0.5" />
          </g>

          {/* -------- RIGHT PANEL: 2D RANGE-DOPPLER MAP (x=120..184, y=156..210) -------- */}
          <rect
            x="120"
            y="156"
            width="64"
            height="54"
            rx="4"
            fill="#0b1026"
            stroke="rgba(167, 139, 250, 0.42)"
            strokeWidth="0.95"
          />
          {/* Zero-Doppler & Range Grid Crosshairs */}
          <line x1="152" y1="159" x2="152" y2="207" stroke="rgba(148, 163, 184, 0.18)" strokeWidth="0.55" strokeDasharray="2 2" />
          <line x1="123" y1="183" x2="181" y2="183" stroke="rgba(148, 163, 184, 0.18)" strokeWidth="0.55" strokeDasharray="2 2" />

          {/* Classical 2D-FFT Smeared Sidelobe Cross & Clutter Speckle (fades out as Neural DSP activates) */}
          <g ref={rdClassicalGroupRef} opacity="0.08">
            {RD_CLUTTER_CELLS.map((cell, idx) => (
              <rect key={idx} x={cell.x} y={cell.y} width="3.6" height="3.6" rx="0.6" fill={cell.c} opacity="0.55" />
            ))}
            {/* Smeared FFT sidelobe cross + merged blob around (145, 177) */}
            <rect x="125" y="175.5" width="44" height="3" fill="#38bdf8" opacity="0.35" />
            <rect x="143.5" y="161" width="3" height="36" fill="#38bdf8" opacity="0.35" />
            <ellipse cx="145" cy="177" rx="8.5" ry="5.5" fill="#f59e0b" opacity="0.65" />
          </g>

          {/* Neural DSP Pinpoint Super-Resolved 2D Range-Doppler Detections! */}
          <g ref={rdNeuralGroupRef} opacity="1" filter={`url(#${glowId})`}>
            {/* Target 1 (Close twin A) */}
            <circle cx="140" cy="177" r="3.4" fill="rgba(253, 224, 71, 0.28)" />
            <circle cx="140" cy="177" r="1.9" fill="#fde047" stroke="#ffffff" strokeWidth="0.45" />
            {/* Target 2 (Close twin B - cleanly separated!) */}
            <circle cx="150" cy="177" r="3.2" fill="rgba(71, 255, 255, 0.28)" />
            <circle cx="150" cy="177" r="1.8" fill="#47FFFF" stroke="#ffffff" strokeWidth="0.45" />
            {/* Target 3 (Weak high-Doppler target recovered!) */}
            <circle cx="168" cy="193" r="3.0" fill="rgba(52, 211, 153, 0.28)" />
            <circle cx="168" cy="193" r="1.75" fill="#34d399" stroke="#ffffff" strokeWidth="0.45" />
          </g>
        </g>
      </svg>

      {/* Bottom Research Interest Caption in Lab Font */}
      <div className="aidsp-kp-research-caption">
        <span className="aidsp-kp-ri-label">Research Interest :</span>{' '}
        <span className="aidsp-kp-ri-value">AI-Based Signal Processing, Neural DSP</span>
      </div>

      <style>{`
        .aidsp-kp-overlay {
          position: absolute;
          inset: 0;
          z-index: 6;
          background: radial-gradient(
            circle at 50% 46%,
            rgba(15, 27, 48, 0.88) 0%,
            rgba(9, 15, 28, 0.95) 100%
          );
          backdrop-filter: blur(3.5px);
          -webkit-backdrop-filter: blur(3.5px);
          pointer-events: none;
          overflow: hidden;
          animation: aidspOverlayEnter 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        .aidsp-kp-overlay.is-closing {
          animation: aidspOverlayExit 0.32s cubic-bezier(0.4, 0, 0.2, 1) forwards;
        }

        @keyframes aidspOverlayEnter {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes aidspOverlayExit {
          from {
            opacity: 1;
          }
          to {
            opacity: 0;
          }
        }

        .aidsp-kp-svg {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          display: block;
        }

        .aidsp-kp-research-caption {
          position: absolute;
          left: 0;
          right: 0;
          bottom: 0;
          z-index: 4;
          padding: 6px 5px 8px;
          background: rgba(8, 13, 24, 0.90);
          border-top: 1px solid rgba(71, 255, 255, 0.24);
          text-align: center;
          font-family: var(--font-sans);
          font-size: clamp(9.0px, 0.82vw, 10.6px);
          line-height: 1.32;
          letter-spacing: -0.015em;
          color: #ffffff;
          animation: aidspCaptionSlideUp 0.36s cubic-bezier(0.16, 1, 0.3, 1) 0.1s both;
        }

        .aidsp-kp-ri-label {
          display: inline-block;
          font-weight: 600;
          color: #60a5fa;
        }

        .aidsp-kp-ri-value {
          display: inline-block;
          font-weight: 700;
          color: #ffffff;
        }

        @keyframes aidspCaptionSlideUp {
          from {
            opacity: 0;
            transform: translateY(8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @media (max-width: 640px) {
          .aidsp-kp-research-caption {
            padding: 4px 3px 5px;
            font-size: 7.5px;
            line-height: 1.22;
          }

          .aidsp-kp-ri-label,
          .aidsp-kp-ri-value {
            display: inline;
          }
        }
      `}</style>
    </div>
  );
};
