import React, { useEffect, useId, useRef } from 'react';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Realistic physiological P-Q-R-S-T cardiac waveform kernel for one beat cycle u in [0, 1).
 */
function ecgWaveform(u: number): number {
  const gauss = (center: number, width: number, amp: number) => {
    const d = (u - center) / width;
    return amp * Math.exp(-0.5 * d * d);
  };
  return (
    gauss(0.18, 0.035, 0.18) + // P wave
    gauss(0.28, 0.014, -0.18) + // Q dip
    gauss(0.32, 0.016, 1.0) + // R spike
    gauss(0.36, 0.016, -0.28) + // S dip
    gauss(0.54, 0.048, 0.3) // T wave
  );
}

interface VitalSignStageProps {
  isClosing: boolean;
}

export const VitalSignStage: React.FC<VitalSignStageProps> = ({ isClosing }) => {
  const uid = useId().replace(/:/g, '');
  const glowId = `vs-glow-${uid}`;
  const tableGradId = `vs-floor-${uid}`;
  const optConeGradId = `vs-opt-cone-${uid}`;
  const torsoGradId = `vs-torso-${uid}`;
  const heartGlowGradId = `vs-heart-glow-${uid}`;

  const sceneGroupRef = useRef<SVGGElement>(null);

  // Top Oscilloscope Live Traces
  const ecgPathRef = useRef<SVGPathElement>(null);
  const ecgLeadDotRef = useRef<SVGCircleElement>(null);
  const monitorHeartRef = useRef<SVGGElement>(null);

  const respPathRef = useRef<SVGPathElement>(null);
  const respLeadDotRef = useRef<SVGCircleElement>(null);

  // Multi-Sensor Rig & Waves
  const signalPacketRef = useRef<SVGCircleElement>(null);
  const txChirpRefs = useRef<(SVGPathElement | null)[]>([]);
  const rxEchoRefs = useRef<(SVGPathElement | null)[]>([]);
  const radarLedRef = useRef<SVGCircleElement>(null);

  // Subject Breathing Torso & Beating Heart
  const chestGroupRef = useRef<SVGGElement>(null);
  const breathHaloRef = useRef<SVGEllipseElement>(null);
  const heartGroupRef = useRef<SVGGElement>(null);
  const heartPulseRingRef = useRef<SVGCircleElement>(null);
  const chestDotsRef = useRef<(SVGCircleElement | null)[]>([]);

  useEffect(() => {
    let rafId = 0;
    const tStart = performance.now();

    const beatFreq = 1.28; // ~77 BPM physiological heart rate
    const respFreq = 0.45; // smooth visible respiration rhythm

    // Cable waypoints: Sensor Stand (30, 118) -> Left Margin (22, 118) -> Monitor Bottom (22, 61)
    const cablePts = [
      { x: 30, y: 118 },
      { x: 22, y: 118 },
      { x: 22, y: 61 },
    ];
    const cableLens = [8, 57];
    const cableTotal = 65;

    const chestScatter = [
      { dx: -9, dy: -6, ph: 0.4 },
      { dx: -11, dy: 3, ph: 1.5 },
      { dx: -6, dy: 9, ph: 2.7 },
      { dx: 4, dy: -8, ph: 3.9 },
      { dx: 7, dy: 5, ph: 5.1 },
    ];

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
          `translate(100 120) scale(${popScale.toFixed(3)}) translate(-100 -120)`
        );
      }

      // 1. Live Scrolling ECG/PPG & Respiration Waveforms on Top Monitor (x = 38..172)
      const xStart = 38;
      const xEnd = 172;
      const samples = 56;
      const timeWindow = 2.1; // seconds visible across oscilloscope width

      let ecgD = '';
      let lastEcgY = 30;
      for (let i = 0; i <= samples; i++) {
        const frac = i / samples;
        const x = lerp(xStart, xEnd, frac);
        const tSample = elapsed - (1 - frac) * timeWindow;
        const beatPhase = (((tSample * beatFreq) % 1) + 1) % 1;
        const y = 31.5 - ecgWaveform(beatPhase) * 11.5;
        ecgD += `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)} `;
        if (i === samples) lastEcgY = y;
      }
      if (ecgPathRef.current) ecgPathRef.current.setAttribute('d', ecgD);
      if (ecgLeadDotRef.current) {
        ecgLeadDotRef.current.setAttribute('cx', xEnd.toFixed(1));
        ecgLeadDotRef.current.setAttribute('cy', lastEcgY.toFixed(1));
      }

      let respD = '';
      let lastRespY = 49;
      for (let i = 0; i <= 48; i++) {
        const frac = i / 48;
        const x = lerp(xStart, xEnd, frac);
        const phase = elapsed * Math.PI * 2 * respFreq - (1 - frac) * Math.PI * 4.2;
        const y = 49.5 - Math.sin(phase) * 5.0;
        respD += `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)} `;
        if (i === 48) lastRespY = y;
      }
      if (respPathRef.current) respPathRef.current.setAttribute('d', respD);
      if (respLeadDotRef.current) {
        respLeadDotRef.current.setAttribute('cx', xEnd.toFixed(1));
        respLeadDotRef.current.setAttribute('cy', lastRespY.toFixed(1));
      }

      // Current instantaneous heartbeat & respiration states (phase-locked to leading edge!)
      const nowBeatU = ((elapsed * beatFreq) % 1 + 1) % 1;
      const rPeakPulse = Math.exp(-Math.pow((nowBeatU - 0.32) / 0.065, 2));
      const tWavePulse = 0.35 * Math.exp(-Math.pow((nowBeatU - 0.54) / 0.08, 2));
      const heartScale = 1 + 0.24 * rPeakPulse + 0.08 * tWavePulse;

      const respSin = Math.sin(elapsed * Math.PI * 2 * respFreq); // [-1, 1]

      if (monitorHeartRef.current) {
        const ms = 1 + 0.22 * rPeakPulse;
        monitorHeartRef.current.setAttribute(
          'transform',
          `translate(28 29) scale(${ms.toFixed(2)})`
        );
      }

      // 2. Subject Breathing Chest & Phase-Locked Beating Heart (centered around 146, 152)
      const chestScaleX = 1 + 0.032 * respSin;
      const chestLiftY = -1.6 * respSin;
      if (chestGroupRef.current) {
        chestGroupRef.current.setAttribute(
          'transform',
          `translate(148 ${(160 + chestLiftY).toFixed(2)}) scale(${chestScaleX.toFixed(3)} 1) translate(-148 -160)`
        );
      }

      if (breathHaloRef.current) {
        breathHaloRef.current.setAttribute('rx', (19 + 3.2 * respSin).toFixed(1));
        breathHaloRef.current.setAttribute('ry', (13 + 2.2 * respSin).toFixed(1));
        breathHaloRef.current.setAttribute('opacity', (0.28 + 0.14 * respSin).toFixed(2));
      }

      if (heartGroupRef.current) {
        heartGroupRef.current.setAttribute(
          'transform',
          `translate(145 ${(151 + chestLiftY).toFixed(2)}) scale(${heartScale.toFixed(3)})`
        );
      }

      if (heartPulseRingRef.current) {
        const ringPhase = ((nowBeatU - 0.32 + 1) % 1);
        const ringR = lerp(5, 20, clamp(ringPhase * 1.8, 0, 1));
        const ringAlpha = Math.max(0, 1 - ringPhase * 1.8) * 0.7;
        heartPulseRingRef.current.setAttribute('cy', (151 + chestLiftY).toFixed(1));
        heartPulseRingRef.current.setAttribute('r', ringR.toFixed(1));
        heartPulseRingRef.current.setAttribute('opacity', ringAlpha.toFixed(2));
      }

      // Micro-Doppler chest-wall scatter points
      chestScatter.forEach((pt, idx) => {
        const dot = chestDotsRef.current[idx];
        if (!dot) return;
        const cx = 145 + pt.dx - 1.5 * respSin;
        const cy = 151 + pt.dy + chestLiftY;
        const tw = 0.42 + 0.55 * (0.5 + 0.5 * Math.sin(elapsed * 6.5 + pt.ph));
        dot.setAttribute('cx', cx.toFixed(1));
        dot.setAttribute('cy', cy.toFixed(1));
        dot.setAttribute('opacity', tw.toFixed(2));
      });

      // 3. Forward Concentric FMCW Radar Arcs (from Sensor at 56, 129 aimed +14 deg toward Chest 145, 151)
      const txX = 56;
      const txY = 129;
      const aimRad = (14 * Math.PI) / 180;
      const halfSpan = 0.34;

      for (let i = 0; i < 3; i++) {
        const arcEl = txChirpRefs.current[i];
        if (!arcEl) continue;
        const p = (elapsed * 1.15 + i / 3) % 1;
        const r = lerp(12, 78, p);
        const a1 = aimRad - halfSpan;
        const a2 = aimRad + halfSpan;
        const x1 = txX + Math.cos(a1) * r;
        const y1 = txY + Math.sin(a1) * r;
        const x2 = txX + Math.cos(a2) * r;
        const y2 = txY + Math.sin(a2) * r;
        const alpha = Math.sin(p * Math.PI) * 0.8;
        arcEl.setAttribute(
          'd',
          `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r.toFixed(1)} ${r.toFixed(
            1
          )} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`
        );
        arcEl.setAttribute('opacity', alpha.toFixed(2));
      }

      // Subtle Reflected Physiological Micro-Doppler Echo Arcs (returning from Chest -> Sensor)
      const rxOriginX = 138;
      const rxOriginY = 149 + chestLiftY;
      const backRad = Math.PI + aimRad;
      for (let i = 0; i < 2; i++) {
        const echoEl = rxEchoRefs.current[i];
        if (!echoEl) continue;
        const p = (elapsed * 1.15 + i * 0.5 + 0.25) % 1;
        const r = lerp(12, 66, p);
        const a1 = backRad - 0.26;
        const a2 = backRad + 0.26;
        const x1 = rxOriginX + Math.cos(a1) * r;
        const y1 = rxOriginY + Math.sin(a1) * r;
        const x2 = rxOriginX + Math.cos(a2) * r;
        const y2 = rxOriginY + Math.sin(a2) * r;
        const alpha = Math.sin(p * Math.PI) * 0.62;
        echoEl.setAttribute(
          'd',
          `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r.toFixed(1)} ${r.toFixed(
            1
          )} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`
        );
        echoEl.setAttribute('opacity', alpha.toFixed(2));
      }

      if (radarLedRef.current) {
        radarLedRef.current.setAttribute(
          'opacity',
          (0.6 + 0.4 * Math.sin(elapsed * 9)).toFixed(2)
        );
      }

      // 4. Data Packet along Stand Cable -> Live Vital Monitor
      if (signalPacketRef.current) {
        const d = ((elapsed * 1.6) % 1) * cableTotal;
        let acc = 0;
        let px = cablePts[0].x;
        let py = cablePts[0].y;
        for (let s = 0; s < cableLens.length; s++) {
          if (d <= acc + cableLens[s]) {
            const u = (d - acc) / cableLens[s];
            px = lerp(cablePts[s].x, cablePts[s + 1].x, u);
            py = lerp(cablePts[s].y, cablePts[s + 1].y, u);
            break;
          }
          acc += cableLens[s];
        }
        signalPacketRef.current.setAttribute('cx', px.toFixed(1));
        signalPacketRef.current.setAttribute('cy', py.toFixed(1));
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div
      className={`vs-kp-overlay ${isClosing ? 'is-closing' : ''}`}
      aria-label="Minkyoung Shim Contactless Multi-Sensor Vital Sign and SpO2 Monitoring"
      role="status"
    >
      <svg
        viewBox="0 0 200 250"
        preserveAspectRatio="xMidYMid meet"
        className="vs-kp-svg"
        aria-hidden="true"
      >
        <defs>
          <filter id={glowId} x="-35%" y="-35%" width="170%" height="170%">
            <feGaussianBlur stdDeviation="1.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <linearGradient id={tableGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(15, 23, 42, 0.35)" />
            <stop offset="100%" stopColor="rgba(30, 41, 59, 0.72)" />
          </linearGradient>

          <linearGradient id={optConeGradId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#60a5fa" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#60a5fa" stopOpacity="0" />
          </linearGradient>

          <linearGradient id={torsoGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(56, 189, 248, 0.24)" />
            <stop offset="100%" stopColor="rgba(23, 145, 255, 0.08)" />
          </linearGradient>

          <radialGradient id={heartGlowGradId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#f43f5e" stopOpacity="0" />
          </radialGradient>
        </defs>

        <g ref={sceneGroupRef}>
          {/* ================================================================
              1. 3D PERSPECTIVE FLOOR GRID
              ================================================================ */}
          <polygon
            points="26,166 174,166 190,198 10,198"
            fill={`url(#${tableGradId})`}
            stroke="rgba(71, 255, 255, 0.22)"
            strokeWidth="0.85"
          />
          <g stroke="rgba(71, 255, 255, 0.13)" strokeWidth="0.7">
            <line x1="21" y1="176" x2="179" y2="176" />
            <line x1="16" y1="187" x2="184" y2="187" />
            <line x1="56" y1="166" x2="44" y2="198" />
            <line x1="86" y1="166" x2="80" y2="198" />
            <line x1="114" y1="166" x2="120" y2="198" />
            <line x1="144" y1="166" x2="156" y2="198" />
          </g>

          {/* ================================================================
              2. LIVE PHYSIOLOGICAL OSCILLOSCOPE MONITOR (HEARTBEAT + RESP)
              ================================================================ */}
          <g>
            {/* Monitor Screen Frame */}
            <rect
              x="16"
              y="14"
              width="168"
              height="47"
              rx="5"
              fill="rgba(8, 13, 24, 0.86)"
              stroke="rgba(71, 255, 255, 0.34)"
              strokeWidth="1"
            />
            {/* Subtle Oscilloscope Grid */}
            <g stroke="rgba(148, 163, 184, 0.12)" strokeWidth="0.6">
              <line x1="36" y1="26" x2="176" y2="26" />
              <line x1="36" y1="38" x2="176" y2="38" />
              <line x1="36" y1="50" x2="176" y2="50" />
              <line x1="72" y1="18" x2="72" y2="57" />
              <line x1="108" y1="18" x2="108" y2="57" />
              <line x1="144" y1="18" x2="144" y2="57" />
            </g>

            {/* Pulsing Mini Heart Icon for ECG Row */}
            <g ref={monitorHeartRef} transform="translate(28 29)">
              <path
                d="M 0 3.2 C -0.4 2.8 -4.2 0.2 -4.2 -2.0 C -4.2 -3.5 -3.0 -4.5 -1.7 -4.5 C -0.8 -4.5 -0.2 -4.0 0 -3.3 C 0.2 -4.0 0.8 -4.5 1.7 -4.5 C 3.0 -4.5 4.2 -3.5 4.2 -2.0 C 4.2 0.2 0.4 2.8 0 3.2 Z"
                fill="#fb7185"
              />
            </g>

            {/* Cyan Breathing Indicator Icon for Respiration Row */}
            <circle cx="28" cy="49.5" r="2.6" fill="rgba(71, 255, 255, 0.25)" stroke="#47FFFF" strokeWidth="1" />
            <circle cx="28" cy="49.5" r="1.1" fill="#47FFFF" />

            {/* Live Scrolling Cardiac ECG/PPG Trace */}
            <path
              ref={ecgPathRef}
              d=""
              fill="none"
              stroke="#fb7185"
              strokeWidth="1.65"
              strokeLinecap="round"
              strokeLinejoin="round"
              filter={`url(#${glowId})`}
            />
            <circle ref={ecgLeadDotRef} cx="172" cy="31" r="2.1" fill="#ffffff" stroke="#fb7185" strokeWidth="0.9" />

            {/* Live Scrolling Sinusoidal Respiration Trace */}
            <path
              ref={respPathRef}
              d=""
              fill="none"
              stroke="#47FFFF"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle ref={respLeadDotRef} cx="172" cy="49.5" r="1.9" fill="#ffffff" stroke="#47FFFF" strokeWidth="0.8" />
          </g>

          {/* Routed Multi-Sensor Signal Cable -> Monitor */}
          <polyline
            points="30,118 22,118 22,61"
            fill="none"
            stroke="rgba(56, 189, 248, 0.44)"
            strokeWidth="1.2"
            strokeDasharray="2.5 2.5"
          />
          <circle ref={signalPacketRef} cx="22" cy="90" r="2.0" fill="#47FFFF" filter={`url(#${glowId})`} />

          {/* ================================================================
              3. OPTICAL + mmWave MULTI-SENSING BEAMS & MICRO-DOPPLER WAVES
              ================================================================ */}
          {/* Subtle Optical Camera FOV (RealSense / NIR Optical Fusion) */}
          <polygon points="56,116 146,102 146,144" fill={`url(#${optConeGradId})`} />

          {/* Forward Concentric FMCW Radar Chirp Arcs */}
          <g fill="none" stroke="#47FFFF" strokeWidth="1.35" strokeLinecap="round">
            {[0, 1, 2].map((idx) => (
              <path
                key={`tx-${idx}`}
                ref={(el) => {
                  txChirpRefs.current[idx] = el;
                }}
                d=""
                opacity="0"
              />
            ))}
          </g>

          {/* Reflected Physiological Micro-Doppler Echo Arcs */}
          <g fill="none" stroke="#fb7185" strokeWidth="1.2" strokeDasharray="3 2.5" strokeLinecap="round">
            {[0, 1].map((idx) => (
              <path
                key={`rx-${idx}`}
                ref={(el) => {
                  rxEchoRefs.current[idx] = el;
                }}
                d=""
                opacity="0"
              />
            ))}
          </g>

          {/* ================================================================
              4. CONTACTLESS SUBJECT SILHOUETTE + BREATHING CHEST + HEART
              ================================================================ */}
          <g>
            {/* Base Contact Shadow */}
            <ellipse cx="148" cy="189" rx="28" ry="4.8" fill="rgba(2, 6, 23, 0.55)" />

            {/* Natural Head, Neck & COCO Face Keypoint Crown (consistent with Lab Pose style) */}
            <path
              d="M 143.5 120 L 143 131 L 153 131 L 152.5 120 Z"
              fill="rgba(56, 189, 248, 0.18)"
              stroke="#38bdf8"
              strokeWidth="1.25"
              strokeLinejoin="round"
            />
            <ellipse
              cx="148"
              cy="107.5"
              rx="11.5"
              ry="13.5"
              fill="rgba(23, 145, 255, 0.16)"
              stroke="#38bdf8"
              strokeWidth="1.45"
            />
            {/* Subtle COCO Facial Keypoint Crown (Eyes, Nose, Ears — optical rPPG landmarks!) */}
            <polyline
              points="138.5,107 143.5,104.5 147,109 151.5,104.5 156.5,107"
              fill="none"
              stroke="rgba(71, 255, 255, 0.65)"
              strokeWidth="1.0"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="143.5" cy="104.5" r="1.4" fill="#47FFFF" />
            <circle cx="151.5" cy="104.5" r="1.4" fill="#47FFFF" />
            <circle cx="147" cy="109" r="1.5" fill="#ffffff" />

            {/* Breathing Upper-Body Torso & Ribcage */}
            <g ref={chestGroupRef}>
              <path
                d="M 121 188 L 123 148 C 124 136 134 131 148 131 C 162 131 172 136 173 148 L 175 188 Z"
                fill={`url(#${torsoGradId})`}
                stroke="#38bdf8"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />

              {/* Subtle Thoracic Respiration Halo */}
              <ellipse
                ref={breathHaloRef}
                cx="146"
                cy="152"
                rx="19"
                ry="13"
                fill="none"
                stroke="#47FFFF"
                strokeWidth="1.0"
                strokeDasharray="2.5 2"
                opacity="0.3"
              />

              {/* Glowing Shoulder Keypoints (matching lab keypoint motif) */}
              <circle cx="127" cy="141" r="2.6" fill="#1791FF" />
              <circle cx="127" cy="141" r="1.15" fill="#ffffff" />
              <circle cx="169" cy="141" r="2.6" fill="#1791FF" />
              <circle cx="169" cy="141" r="1.15" fill="#ffffff" />
            </g>

            {/* Heartbeat Expanding Pulse Ring & Ambient Glow */}
            <circle cx="145" cy="151" r="15" fill={`url(#${heartGlowGradId})`} />
            <circle
              ref={heartPulseRingRef}
              cx="145"
              cy="151"
              r="8"
              fill="none"
              stroke="#fb7185"
              strokeWidth="1.2"
              opacity="0"
            />

            {/* Phase-Locked Beating Heart */}
            <g ref={heartGroupRef} transform="translate(145 151)" filter={`url(#${glowId})`}>
              <path
                d="M 0 6.8 C -0.9 5.9 -8.6 0.5 -8.6 -4.1 C -8.6 -7.2 -6.1 -9.3 -3.5 -9.3 C -1.6 -9.3 -0.4 -8.2 0 -6.8 C 0.4 -8.2 1.6 -9.3 3.5 -9.3 C 6.1 -9.3 8.6 -7.2 8.6 -4.1 C 8.6 0.5 0.9 5.9 0 6.8 Z"
                fill="#f43f5e"
                stroke="#ffe4e6"
                strokeWidth="0.75"
              />
              <circle cx="-2.8" cy="-5.2" r="1.3" fill="#fda4af" opacity="0.85" />
            </g>

            {/* Micro-Doppler Chest-Wall Point-Cloud Reflections */}
            <g>
              {[0, 1, 2, 3, 4].map((idx) => (
                <circle
                  key={idx}
                  ref={(el) => {
                    chestDotsRef.current[idx] = el;
                  }}
                  cx="145"
                  cy="151"
                  r="1.7"
                  fill={idx % 2 === 0 ? '#fde047' : '#47FFFF'}
                  opacity="0"
                />
              ))}
            </g>
          </g>

          {/* ================================================================
              5. MULTI-SENSOR STAND (RealSense Optical Camera + TI mmWave Radar)
              ================================================================ */}
          <g>
            {/* Stand Base on Floor Grid */}
            <ellipse cx="32" cy="190" rx="14" ry="3.4" fill="rgba(2, 6, 23, 0.55)" />
            <rect x="20" y="186" width="24" height="3.8" rx="1.3" fill="#334155" stroke="#64748b" strokeWidth="0.7" />

            {/* Vertical Stand Pole + Articulated Boom Arm */}
            <line x1="30" y1="186" x2="30" y2="118" stroke="#475569" strokeWidth="3.6" strokeLinecap="round" />
            <line x1="30" y1="118" x2="46" y2="122" stroke="#64748b" strokeWidth="3.2" strokeLinecap="round" />
            <circle cx="30" cy="118" r="3.1" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.75" />
            <circle cx="30" cy="118" r="1.2" fill="#1791FF" />

            {/* Tilted Multi-Sensor Head (Camera on top + TI AWR2944 Radar below) */}
            <g transform="translate(48 122) rotate(14)">
              {/* Mounting Backplate */}
              <rect x="-3.5" y="-11" width="5" height="22" rx="1.2" fill="#334155" stroke="#94a3b8" strokeWidth="0.6" />

              {/* Top Unit: Optical / NIR Depth Camera (RealSense D455f style) */}
              <rect x="0.5" y="-10.5" width="9.5" height="7.5" rx="1.6" fill="#1e293b" stroke="#cbd5e1" strokeWidth="0.7" />
              <circle cx="8.2" cy="-6.8" r="2.1" fill="#0f172a" stroke="#60a5fa" strokeWidth="0.7" />
              <circle cx="8.6" cy="-7.2" r="0.65" fill="#e0f2fe" />

              {/* Bottom Unit: Crimson TI mmWave Radar + DCA1000 */}
              <rect x="0.5" y="-1.5" width="8.5" height="11.5" rx="1.3" fill="#dc2626" stroke="#fca5a5" strokeWidth="0.65" />
              {/* Gold MIMO Patch Antenna Array */}
              <line x1="8.8" y1="0.8" x2="8.8" y2="2.6" stroke="#fbbf24" strokeWidth="1.2" strokeLinecap="round" />
              <line x1="8.8" y1="4.1" x2="8.8" y2="5.9" stroke="#fbbf24" strokeWidth="1.2" strokeLinecap="round" />
              <line x1="8.8" y1="7.4" x2="8.8" y2="9.0" stroke="#fbbf24" strokeWidth="1.2" strokeLinecap="round" />
              {/* Radar Status LED & Glowing Sensor Core */}
              <circle ref={radarLedRef} cx="4.5" cy="1.8" r="1.1" fill="#47FFFF" />
              <circle cx="8.8" cy="4.8" r="2.2" fill="#47FFFF" />
              <circle cx="8.8" cy="4.8" r="0.95" fill="#ffffff" />
            </g>
          </g>
        </g>
      </svg>

      {/* Bottom Research Interest Caption in Lab Font */}
      <div className="vs-kp-research-caption">
        <span className="vs-kp-ri-label">Research Interest :</span>{' '}
        <span className="vs-kp-ri-value">Contactless Vital Sign &amp; SpO2 Monitoring</span>
      </div>

      <style>{`
        .vs-kp-overlay {
          position: absolute;
          inset: 0;
          z-index: 6;
          background: radial-gradient(
            circle at 52% 46%,
            rgba(15, 27, 48, 0.87) 0%,
            rgba(9, 15, 28, 0.95) 100%
          );
          backdrop-filter: blur(3.5px);
          -webkit-backdrop-filter: blur(3.5px);
          pointer-events: none;
          overflow: hidden;
          animation: vsOverlayEnter 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        .vs-kp-overlay.is-closing {
          animation: vsOverlayExit 0.32s cubic-bezier(0.4, 0, 0.2, 1) forwards;
        }

        @keyframes vsOverlayEnter {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes vsOverlayExit {
          from {
            opacity: 1;
          }
          to {
            opacity: 0;
          }
        }

        .vs-kp-svg {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          display: block;
        }

        .vs-kp-research-caption {
          position: absolute;
          left: 0;
          right: 0;
          bottom: 0;
          z-index: 4;
          padding: 6px 6px 8px;
          background: rgba(8, 13, 24, 0.90);
          border-top: 1px solid rgba(71, 255, 255, 0.24);
          text-align: center;
          font-family: var(--font-sans);
          font-size: clamp(9.5px, 0.86vw, 11px);
          line-height: 1.32;
          letter-spacing: -0.015em;
          color: #ffffff;
          animation: vsCaptionSlideUp 0.36s cubic-bezier(0.16, 1, 0.3, 1) 0.1s both;
        }

        .vs-kp-ri-label {
          display: inline-block;
          font-weight: 600;
          color: #60a5fa;
        }

        .vs-kp-ri-value {
          display: inline-block;
          font-weight: 700;
          color: #ffffff;
        }

        @keyframes vsCaptionSlideUp {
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
          .vs-kp-research-caption {
            padding: 4px 3px 5px;
            font-size: 7.8px;
            line-height: 1.22;
          }

          .vs-kp-ri-label,
          .vs-kp-ri-value {
            display: inline;
          }
        }
      `}</style>
    </div>
  );
};
