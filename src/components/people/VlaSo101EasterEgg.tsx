import React, { useEffect, useId, useRef } from 'react';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (t: number) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};

interface VlaSo101StageProps {
  isClosing: boolean;
}

export const VlaSo101Stage: React.FC<VlaSo101StageProps> = ({ isClosing }) => {
  const uid = useId().replace(/:/g, '');
  const glowId = `vla-glow-${uid}`;
  const cupOpaqueGradId = `vla-cup-opaque-${uid}`;
  const cupEmptyGradId = `vla-cup-empty-${uid}`;
  const heatGradId = `vla-heatmap-${uid}`;
  const tableGradId = `vla-table-${uid}`;

  // Animated SVG element refs
  const sceneGroupRef = useRef<SVGGElement>(null);
  const chirpRefs = useRef<(SVGPathElement | null)[]>([]);
  const radarLedRef = useRef<SVGCircleElement>(null);
  const signalPacketRef = useRef<SVGCircleElement>(null);

  // SO-101 articulated link & joint refs
  const upperArmGroupRef = useRef<SVGGElement>(null);
  const forearmGroupRef = useRef<SVGGElement>(null);
  const wristGroupRef = useRef<SVGGElement>(null);
  const upperJawRef = useRef<SVGPathElement>(null);
  const lowerJawRef = useRef<SVGPathElement>(null);
  const servoCableRef = useRef<SVGPathElement>(null);
  const sightlineRef = useRef<SVGLineElement>(null);

  // Occlusion cups & hidden cube refs
  const emptyCupXrayRef = useRef<SVGGElement>(null);
  const targetCupOpaqueRef = useRef<SVGGElement>(null);
  const targetCupXrayRef = useRef<SVGGElement>(null);
  const hiddenCubeGroupRef = useRef<SVGGElement>(null);
  const reticleRef = useRef<SVGPathElement>(null);
  const radarEchoDotsRef = useRef<(SVGCircleElement | null)[]>([]);

  useEffect(() => {
    let rafId = 0;
    const tStart = performance.now();

    // Base Shoulder pivot on the table-mounted SO-101 turret
    const shoulderX = 48;
    const shoulderY = 161;
    const L1 = 40; // Upper arm length
    const L2 = 34; // Forearm length

    // Signal routing waypoints along the aluminum gantry frame:
    // Top Radar (130, 33.5) -> Top-Left Gantry Corner (22.5, 33.5) -> Bottom-Left Post (22.5, 181) -> SO-101 Base (38, 181)
    const routePts = [
      { x: 128, y: 33.5 },
      { x: 22.5, y: 33.5 },
      { x: 22.5, y: 181 },
      { x: 38, y: 181 },
    ];
    const segLens = [105.5, 147.5, 15.5];
    const totalRouteLen = 268.5;

    // Hidden cube target center inside front-right Cup 2
    const cubeX = 149;
    const cubeY = 175.5;

    const echoOffsets = [
      { dx: -5.2, dy: -4.0, ph: 0.3 },
      { dx: 5.4, dy: -2.4, ph: 1.7 },
      { dx: -2.6, dy: 3.6, ph: 3.1 },
      { dx: 4.0, dy: 3.2, ph: 4.5 },
    ];

    const renderFrame = (now: number) => {
      const elapsed = (now - tStart) * 0.001;

      // Elastic "뾰로롱" pop-in scale
      const entryP = clamp(elapsed / 0.4, 0, 1);
      const popScale =
        entryP < 1
          ? 0.84 + 0.16 * (1 - Math.pow(1 - entryP, 3)) + Math.sin(entryP * Math.PI) * 0.035
          : 1;

      if (sceneGroupRef.current) {
        sceneGroupRef.current.setAttribute(
          'transform',
          `translate(100 125) scale(${popScale.toFixed(3)}) translate(-100 -125)`
        );
      }

      // Timeline phases:
      // 0.00s - 0.55s: SO-101 scans curiously; cups are opaque
      // 0.45s - 0.90s: Top mmWave Radar chirps penetrate cups -> X-ray reveals hidden cube in Cup 2!
      // 0.62s - 4.80s: Signal travels along gantry to SO-101 -> SO-101 points & locks onto hidden cube!
      const reveal = smoothstep((elapsed - 0.45) / 0.38);
      const reach = smoothstep((elapsed - 0.62) / 0.48);

      // 1. Clean Downward FMCW Chirp Arcs from Top Radar onto both cups
      for (let i = 0; i < 3; i++) {
        const arcEl = chirpRefs.current[i];
        if (!arcEl) continue;
        const p = (elapsed * 1.15 + i / 3) % 1;
        const y = lerp(49, 130, p);
        const halfW = lerp(7.5, 23, p);
        const bow = lerp(3.0, 6.2, p);
        const alpha = Math.sin(p * Math.PI) * 0.76;
        arcEl.setAttribute(
          'd',
          `M ${(139 - halfW).toFixed(1)} ${y.toFixed(1)} Q 139 ${(y + bow).toFixed(1)} ${(
            139 + halfW
          ).toFixed(1)} ${y.toFixed(1)}`
        );
        arcEl.setAttribute('opacity', alpha.toFixed(2));
      }

      if (radarLedRef.current) {
        const ledPulse = 0.65 + 0.35 * Math.sin(elapsed * 9);
        radarLedRef.current.setAttribute('opacity', ledPulse.toFixed(2));
      }

      // 2. Gantry-Routed Sensor Data Packet (Top Radar -> Gantry Rail -> SO-101 Base)
      if (signalPacketRef.current) {
        const dist = ((elapsed * 1.35) % 1) * totalRouteLen;
        let acc = 0;
        let px = routePts[0].x;
        let py = routePts[0].y;
        for (let s = 0; s < segLens.length; s++) {
          if (dist <= acc + segLens[s]) {
            const u = (dist - acc) / segLens[s];
            px = lerp(routePts[s].x, routePts[s + 1].x, u);
            py = lerp(routePts[s].y, routePts[s + 1].y, u);
            break;
          }
          acc += segLens[s];
        }
        signalPacketRef.current.setAttribute('cx', px.toFixed(1));
        signalPacketRef.current.setAttribute('cy', py.toFixed(1));
      }

      // 3. Occlusion Cups & Hidden Target Cube X-Ray Transition
      if (emptyCupXrayRef.current) {
        emptyCupXrayRef.current.setAttribute('opacity', (reveal * 0.55).toFixed(2));
      }
      if (targetCupOpaqueRef.current) {
        targetCupOpaqueRef.current.setAttribute('opacity', (1 - reveal * 0.85).toFixed(2));
      }
      if (targetCupXrayRef.current) {
        targetCupXrayRef.current.setAttribute('opacity', reveal.toFixed(2));
      }
      if (hiddenCubeGroupRef.current) {
        const floatY = Math.sin(elapsed * 4.5) * 0.8 * reveal;
        hiddenCubeGroupRef.current.setAttribute('opacity', reveal.toFixed(2));
        hiddenCubeGroupRef.current.setAttribute('transform', `translate(0 ${floatY.toFixed(2)})`);
      }
      if (reticleRef.current) {
        const r = 11 + 1.1 * Math.sin(elapsed * 6);
        const b = 3.6;
        const cx = cubeX;
        const cy = cubeY - 1;
        const d = [
          `M ${(cx - r).toFixed(1)} ${(cy - r + b).toFixed(1)} L ${(cx - r).toFixed(1)} ${(cy - r).toFixed(1)} L ${(cx - r + b).toFixed(1)} ${(cy - r).toFixed(1)}`,
          `M ${(cx + r - b).toFixed(1)} ${(cy - r).toFixed(1)} L ${(cx + r).toFixed(1)} ${(cy - r).toFixed(1)} L ${(cx + r).toFixed(1)} ${(cy - r + b).toFixed(1)}`,
          `M ${(cx - r).toFixed(1)} ${(cy + r - b).toFixed(1)} L ${(cx - r).toFixed(1)} ${(cy + r).toFixed(1)} L ${(cx - r + b).toFixed(1)} ${(cy + r).toFixed(1)}`,
          `M ${(cx + r - b).toFixed(1)} ${(cy + r).toFixed(1)} L ${(cx + r).toFixed(1)} ${(cy + r).toFixed(1)} L ${(cx + r).toFixed(1)} ${(cy + r - b).toFixed(1)}`,
        ].join(' ');
        reticleRef.current.setAttribute('d', d);
        reticleRef.current.setAttribute('opacity', (reveal * 0.94).toFixed(2));
      }

      echoOffsets.forEach((eo, idx) => {
        const dot = radarEchoDotsRef.current[idx];
        if (!dot) return;
        const twinkle = (0.4 + 0.6 * (0.5 + 0.5 * Math.sin(elapsed * 7.2 + eo.ph))) * reveal;
        dot.setAttribute('cx', (cubeX + eo.dx + Math.sin(elapsed * 3.5 + eo.ph) * 1.1).toFixed(1));
        dot.setAttribute('cy', (cubeY + eo.dy + Math.cos(elapsed * 3.1 + eo.ph) * 1.1).toFixed(1));
        dot.setAttribute('opacity', twinkle.toFixed(2));
      });

      // 4. Articulated SO-101 2D Planar Kinematics
      // Stops cleanly in open space at x ≈ 111, y ≈ 153 aiming straight at Hidden Cube (149, 175.5) with zero cup collision!
      const curiousNod = Math.sin(elapsed * 7.0) * 6.5 * (1 - reach);
      const lockedBob = Math.sin(elapsed * 4.8) * 2.2 * reach;

      const theta1Deg = lerp(-102, -68, reach) + lockedBob * 0.6;
      const theta2Deg = lerp(-12 + curiousNod, 22 + lockedBob, reach);
      const wristDeg = lerp(8 + curiousNod * 1.3, 30 + lockedBob * 0.8, reach);

      const r1 = (theta1Deg * Math.PI) / 180;
      const r2 = (theta2Deg * Math.PI) / 180;
      const rw = (wristDeg * Math.PI) / 180;

      const elbowX = shoulderX + L1 * Math.cos(r1);
      const elbowY = shoulderY + L1 * L1 / L1 * Math.sin(r1);
      const wristX = elbowX + L2 * Math.cos(r2);
      const wristY = elbowY + L2 * Math.sin(r2);

      if (upperArmGroupRef.current) {
        upperArmGroupRef.current.setAttribute(
          'transform',
          `translate(${shoulderX} ${shoulderY}) rotate(${theta1Deg.toFixed(2)})`
        );
      }
      if (forearmGroupRef.current) {
        forearmGroupRef.current.setAttribute(
          'transform',
          `translate(${elbowX.toFixed(2)} ${elbowY.toFixed(2)}) rotate(${theta2Deg.toFixed(2)})`
        );
      }
      if (wristGroupRef.current) {
        wristGroupRef.current.setAttribute(
          'transform',
          `translate(${wristX.toFixed(2)} ${wristY.toFixed(2)}) rotate(${wristDeg.toFixed(2)})`
        );
      }

      // Gripper finger pinch animation
      const jawDeg = lerp(11, 14 + 6.5 * Math.sin(elapsed * 8.2), reach);
      if (upperJawRef.current) {
        upperJawRef.current.setAttribute('transform', `rotate(${(-jawDeg).toFixed(2)} 6.5 -1.8)`);
      }
      if (lowerJawRef.current) {
        lowerJawRef.current.setAttribute('transform', `rotate(${jawDeg.toFixed(2)} 6.5 1.8)`);
      }

      // Flexible black servo wire loop from base to elbow
      if (servoCableRef.current) {
        const midX = (shoulderX + elbowX) * 0.5 - 9;
        const midY = (shoulderY + elbowY) * 0.5 + 4;
        servoCableRef.current.setAttribute(
          'd',
          `M ${(shoulderX - 5).toFixed(1)} ${(shoulderY + 5).toFixed(1)} Q ${midX.toFixed(
            1
          )} ${midY.toFixed(1)} ${(elbowX - 3).toFixed(1)} ${(elbowY + 2).toFixed(1)}`
        );
      }

      // See-through lock sightline from SO-101 Gripper Tip -> Hidden Cube
      if (sightlineRef.current) {
        const tipX = wristX + 18 * Math.cos(rw);
        const tipY = wristY + 18 * Math.sin(rw);
        sightlineRef.current.setAttribute('x1', tipX.toFixed(1));
        sightlineRef.current.setAttribute('y1', tipY.toFixed(1));
        sightlineRef.current.setAttribute('x2', (cubeX - 4).toFixed(1));
        sightlineRef.current.setAttribute('y2', (cubeY - 2).toFixed(1));
        sightlineRef.current.setAttribute('opacity', (reach * 0.88).toFixed(2));
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div
      className={`vla-kp-overlay ${isClosing ? 'is-closing' : ''}`}
      aria-label="Seungeun Kang Multimodal VLA overhead radar and SO-101 see-through sensing"
      role="status"
    >
      <svg
        viewBox="0 0 200 250"
        preserveAspectRatio="xMidYMid meet"
        className="vla-kp-svg"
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
            <stop offset="0%" stopColor="rgba(15, 23, 42, 0.42)" />
            <stop offset="100%" stopColor="rgba(30, 41, 59, 0.78)" />
          </linearGradient>

          <linearGradient id={cupOpaqueGradId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#cbd5e1" />
            <stop offset="38%" stopColor="#f8fafc" />
            <stop offset="100%" stopColor="#94a3b8" />
          </linearGradient>

          <linearGradient id={cupEmptyGradId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#94a3b8" />
            <stop offset="40%" stopColor="#e2e8f0" />
            <stop offset="100%" stopColor="#64748b" />
          </linearGradient>

          <radialGradient id={heatGradId} cx="50%" cy="55%" r="52%">
            <stop offset="0%" stopColor="#ef4444" stopOpacity="0.55" />
            <stop offset="55%" stopColor="#f59e0b" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
          </radialGradient>
        </defs>

        <g ref={sceneGroupRef}>
          {/* ================================================================
              1. 3D PERSPECTIVE WORKSPACE TABLETOP & RADAR GRID
              ================================================================ */}
          <polygon
            points="28,152 172,152 188,196 12,196"
            fill={`url(#${tableGradId})`}
            stroke="rgba(71, 255, 255, 0.26)"
            strokeWidth="0.9"
          />
          <g stroke="rgba(71, 255, 255, 0.15)" strokeWidth="0.75">
            {/* Horizontal perspective lines */}
            <line x1="24" y1="162" x2="176" y2="162" />
            <line x1="20" y1="173" x2="180" y2="173" />
            <line x1="16" y1="184" x2="184" y2="184" />
            {/* Converging depth lines */}
            <line x1="57" y1="152" x2="45" y2="196" />
            <line x1="86" y1="152" x2="80" y2="196" />
            <line x1="114" y1="152" x2="120" y2="196" />
            <line x1="143" y1="152" x2="155" y2="196" />
          </g>

          {/* ================================================================
              2. ALUMINUM 2020 EXTRUSION OVERHEAD GANTRY ARCH + TI mmWave RADAR
              ================================================================ */}
          <g>
            {/* Left & Right Vertical 2020 Aluminum Extrusion Posts */}
            <rect x="20.4" y="31.5" width="4.2" height="151" rx="0.8" fill="#334155" stroke="#64748b" strokeWidth="0.65" />
            <line x1="22.5" y1="33.5" x2="22.5" y2="181.5" stroke="#0f172a" strokeWidth="0.8" />

            <rect x="175.4" y="31.5" width="4.2" height="151" rx="0.8" fill="#334155" stroke="#64748b" strokeWidth="0.65" />
            <line x1="177.5" y1="33.5" x2="177.5" y2="181.5" stroke="#0f172a" strokeWidth="0.8" />

            {/* Corner Gusset Brackets */}
            <polygon points="24.6,36 31.5,36 24.6,43" fill="#475569" stroke="#64748b" strokeWidth="0.5" />
            <polygon points="175.4,36 168.5,36 175.4,43" fill="#475569" stroke="#64748b" strokeWidth="0.5" />

            {/* Top Horizontal 2020 Crossbar */}
            <rect x="18.5" y="31" width="163" height="5" rx="1" fill="#475569" stroke="#94a3b8" strokeWidth="0.65" />
            <line x1="20.5" y1="33.5" x2="179.5" y2="33.5" stroke="#0f172a" strokeWidth="0.9" />

            {/* Routed Sensor Cable Glow Path along Gantry Frame */}
            <polyline
              points="128,33.5 22.5,33.5 22.5,181 38,181"
              fill="none"
              stroke="rgba(56, 189, 248, 0.44)"
              strokeWidth="1.2"
              strokeDasharray="2.5 2.5"
            />
            <circle ref={signalPacketRef} cx="75" cy="33.5" r="2.1" fill="#47FFFF" filter={`url(#${glowId})`} />

            {/* Overhead TI mmWave Radar Module (mounted under crossbar directly over cups) */}
            <g transform="translate(139 36)">
              {/* T-slot Mounting Bracket */}
              <rect x="-4" y="0" width="8" height="3.5" fill="#334155" stroke="#64748b" strokeWidth="0.55" />
              {/* Carrier Box (DCA1000 / Mount) */}
              <rect x="-11" y="3" width="22" height="5.2" rx="1.2" fill="#1e293b" stroke="#94a3b8" strokeWidth="0.65" />
              {/* Crimson TI IWR6843 Antenna PCB facing straight down */}
              <rect x="-8.5" y="7.5" width="17" height="3.2" rx="0.8" fill="#dc2626" stroke="#fca5a5" strokeWidth="0.5" />
              {/* Gold MIMO Patch Antenna Elements */}
              <line x1="-5" y1="10.7" x2="-3" y2="10.7" stroke="#fbbf24" strokeWidth="1.1" strokeLinecap="round" />
              <line x1="-1" y1="10.7" x2="1" y2="10.7" stroke="#fbbf24" strokeWidth="1.1" strokeLinecap="round" />
              <line x1="3" y1="10.7" x2="5" y2="10.7" stroke="#fbbf24" strokeWidth="1.1" strokeLinecap="round" />
              {/* Status LED */}
              <circle ref={radarLedRef} cx="-6.5" cy="5.5" r="1.1" fill="#47FFFF" />
            </g>

            {/* Clean Downward FMCW Chirp Arcs */}
            <g fill="none" stroke="#47FFFF" strokeWidth="1.35" strokeLinecap="round">
              {[0, 1, 2].map((idx) => (
                <path
                  key={idx}
                  ref={(el) => {
                    chirpRefs.current[idx] = el;
                  }}
                  d=""
                  opacity="0"
                />
              ))}
            </g>
          </g>

          {/* ================================================================
              3. INVERTED CUPS & OCCLUDED TARGET CUBE (Empty vs Cube Inside)
              ================================================================ */}
          {/* Cup 1: Empty Back Cup at (129, 165) — clear of SO-101 gripper! */}
          <g>
            <ellipse cx="129" cy="166.5" rx="10.5" ry="2.6" fill="rgba(2, 6, 23, 0.45)" />
            <path
              d="M 122.5 144 L 119.5 165 A 9.5 2.4 0 0 0 138.5 165 L 135.5 144 Z"
              fill={`url(#${cupEmptyGradId})`}
              stroke="#cbd5e1"
              strokeWidth="0.8"
            />
            <ellipse cx="129" cy="144" rx="6.5" ry="1.7" fill="#e2e8f0" stroke="#cbd5e1" strokeWidth="0.7" />
            <path
              d="M 119 165 A 10 2.5 0 0 0 139 165"
              fill="none"
              stroke="#f8fafc"
              strokeWidth="1.25"
              strokeLinecap="round"
            />
            {/* Subtle empty X-ray scan overlay */}
            <g ref={emptyCupXrayRef} opacity="0">
              <path
                d="M 122.5 144 L 119.5 165 A 9.5 2.4 0 0 0 138.5 165 L 135.5 144 Z"
                fill="rgba(15, 23, 42, 0.5)"
                stroke="rgba(148, 163, 184, 0.72)"
                strokeWidth="0.9"
                strokeDasharray="2 2"
              />
            </g>
          </g>

          {/* Cup 2: Front-Right Occluding Cup at (149, 183) with Hidden Cube! */}
          <g>
            <ellipse cx="149" cy="184.5" rx="15" ry="3.7" fill="rgba(2, 6, 23, 0.54)" />

            {/* Opaque Cup State */}
            <g ref={targetCupOpaqueRef}>
              <path
                d="M 139.5 153 L 135.5 183 A 13.5 3.3 0 0 0 162.5 183 L 158.5 153 Z"
                fill={`url(#${cupOpaqueGradId})`}
                stroke="#e2e8f0"
                strokeWidth="0.85"
              />
              <ellipse cx="149" cy="153" rx="9.5" ry="2.3" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.75" />
              <path
                d="M 135 183 A 14 3.4 0 0 0 163 183"
                fill="none"
                stroke="#ffffff"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </g>

            {/* See-Through X-Ray State + Radar Heatmap Hotspot + Hidden 3D Cube */}
            <g ref={targetCupXrayRef} opacity="0">
              <circle cx="149" cy="174" r="14.5" fill={`url(#${heatGradId})`} />

              <ellipse
                cx="149"
                cy="183"
                rx="13.5"
                ry="3.3"
                fill="none"
                stroke="rgba(71, 255, 255, 0.45)"
                strokeWidth="0.9"
                strokeDasharray="2.5 2"
              />
              <path
                d="M 139.5 153 L 135.5 183 A 13.5 3.3 0 0 0 162.5 183 L 158.5 153 Z"
                fill="rgba(15, 23, 42, 0.58)"
                stroke="#47FFFF"
                strokeWidth="1.2"
                strokeDasharray="3 2"
              />
              <ellipse
                cx="149"
                cy="153"
                rx="9.5"
                ry="2.3"
                fill="rgba(56, 189, 248, 0.16)"
                stroke="#47FFFF"
                strokeWidth="1"
              />
            </g>

            {/* Hidden Glowing 3D Isometric Cube inside Cup 2 */}
            <g ref={hiddenCubeGroupRef} filter={`url(#${glowId})`} opacity="0">
              <polygon
                points="149,167.8 155.5,171.2 149,174.6 142.5,171.2"
                fill="#fde047"
                stroke="#ffffff"
                strokeWidth="0.6"
              />
              <polygon
                points="142.5,171.2 149,174.6 149,182.2 142.5,178.8"
                fill="#f97316"
                stroke="#fed7aa"
                strokeWidth="0.55"
              />
              <polygon
                points="149,174.6 155.5,171.2 155.5,178.8 149,182.2"
                fill="#ef4444"
                stroke="#fecaca"
                strokeWidth="0.55"
              />
            </g>

            {/* High-gain mmWave Point-Cloud Reflections around Hidden Cube */}
            <g>
              {[0, 1, 2, 3].map((idx) => (
                <circle
                  key={idx}
                  ref={(el) => {
                    radarEchoDotsRef.current[idx] = el;
                  }}
                  cx="149"
                  cy="175.5"
                  r="1.8"
                  fill="#fde047"
                  opacity="0"
                />
              ))}
            </g>

            {/* Target Lock Reticle Brackets */}
            <path
              ref={reticleRef}
              d=""
              fill="none"
              stroke="#fde047"
              strokeWidth="1.35"
              strokeLinecap="round"
              opacity="0"
            />
          </g>

          {/* ================================================================
              4. SEE-THROUGH SIGHTLINE (SO-101 -> Hidden Cube)
              ================================================================ */}
          <line
            ref={sightlineRef}
            x1="110"
            y1="152"
            x2="145"
            y2="173.5"
            stroke="#fde047"
            strokeWidth="1.35"
            strokeDasharray="3 2.5"
            strokeLinecap="round"
            opacity="0"
          />

          {/* ================================================================
              5. ARTICULATED BLUE 3D-PRINTED SO-101 ROBOT MANIPULATOR
              ================================================================ */}
          <g>
            {/* Base Contact Shadow */}
            <ellipse cx="48" cy="184" rx="17" ry="4" fill="rgba(2, 6, 23, 0.56)" />

            {/* Flexible Servo Cable Loop */}
            <path
              ref={servoCableRef}
              d=""
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.7"
              strokeLinecap="round"
            />

            {/* Table Mounting Flange & Blue 3D-Printed SO-101 Base Collar */}
            <rect x="33.5" y="179" width="29" height="4.4" rx="1.4" fill="#1e293b" stroke="#64748b" strokeWidth="0.7" />
            <rect x="38" y="173" width="20" height="6.5" rx="1.5" fill="#2563eb" stroke="#60a5fa" strokeWidth="0.7" />

            {/* Base / Shoulder STS3215 Servo Block */}
            <rect x="40" y="156.5" width="16" height="17" rx="2" fill="#0f172a" stroke="#475569" strokeWidth="0.8" />
            <rect x="42" y="158.8" width="12" height="4.2" rx="1" fill="#2563eb" />

            {/* Link 1: Sculpted Blue SO-101 Upper Arm (pivots at Shoulder 48, 161) */}
            <g ref={upperArmGroupRef} transform="translate(48 161) rotate(-68)">
              <line x1="0" y1="0" x2="40" y2="0" stroke="#0f172a" strokeWidth="9.0" strokeLinecap="round" />
              <line x1="0" y1="0" x2="40" y2="0" stroke="#2563eb" strokeWidth="6.8" strokeLinecap="round" />
              <line x1="7.5" y1="0" x2="32.5" y2="0" stroke="#1e3a8a" strokeWidth="2.5" strokeLinecap="round" />
              <line x1="8.5" y1="-1.5" x2="31.5" y2="-1.5" stroke="#60a5fa" strokeWidth="0.95" strokeLinecap="round" />
            </g>

            {/* Shoulder Servo Horn + Glowing Keypoint Core */}
            <circle cx="48" cy="161" r="4.5" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.85" />
            <circle cx="48" cy="161" r="2.2" fill="#1791FF" />
            <circle cx="48" cy="161" r="1.0" fill="#ffffff" />

            {/* Link 2: Sculpted Blue SO-101 Forearm (pivots at Elbow) */}
            <g ref={forearmGroupRef} transform="translate(63 124) rotate(22)">
              <line x1="0" y1="0" x2="34" y2="0" stroke="#0f172a" strokeWidth="8.0" strokeLinecap="round" />
              <line x1="0" y1="0" x2="34" y2="0" stroke="#3b82f6" strokeWidth="5.8" strokeLinecap="round" />
              <line x1="6" y1="-1.3" x2="28" y2="-1.3" stroke="#93c5fd" strokeWidth="1.0" strokeLinecap="round" />

              {/* Elbow STS3215 Servo Horn + Glowing Keypoint */}
              <circle cx="0" cy="0" r="4.3" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.85" />
              <circle cx="0" cy="0" r="2.1" fill="#38bdf8" />
              <circle cx="0" cy="0" r="0.95" fill="#ffffff" />
            </g>

            {/* Wrist Roll/Pitch Servo + Wrist RGB Camera + 2-Finger SO-101 Gripper */}
            <g ref={wristGroupRef} transform="translate(94.5 136.7) rotate(30)">
              {/* Wrist Camera Module mounted on top of wrist bracket */}
              <g transform="translate(1 -7.0)">
                <rect x="-3.6" y="-3.3" width="7.8" height="5.4" rx="1.1" fill="#1e293b" stroke="#94a3b8" strokeWidth="0.65" />
                <circle cx="4.2" cy="-0.6" r="1.75" fill="#0f172a" stroke="#38bdf8" strokeWidth="0.65" />
                <circle cx="4.5" cy="-0.9" r="0.55" fill="#e0f2fe" />
              </g>

              {/* Wrist Servo Housing */}
              <rect x="-2.5" y="-3.7" width="9.6" height="7.4" rx="1.6" fill="#1e293b" stroke="#60a5fa" strokeWidth="0.7" />

              {/* Upper Curved SO-101 Gripper Jaw */}
              <path
                ref={upperJawRef}
                d="M 6.5 -2.0 L 13.5 -4.2 L 18.5 -1.6"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Lower Curved SO-101 Gripper Jaw */}
              <path
                ref={lowerJawRef}
                d="M 6.5 2.0 L 13.5 4.2 L 18.5 1.6"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Wrist Glowing Keypoint */}
              <circle cx="0" cy="0" r="3.5" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.8" />
              <circle cx="0" cy="0" r="1.85" fill="#47FFFF" />
              <circle cx="0" cy="0" r="0.85" fill="#ffffff" />
            </g>
          </g>
        </g>
      </svg>

      {/* Bottom Research Interest Caption in Lab Font */}
      <div className="vla-kp-research-caption">
        <span className="vla-kp-ri-label">Research Interest :</span>{' '}
        <span className="vla-kp-ri-value">Multimodal Vision-Language-Action Models</span>
      </div>

      <style>{`
        .vla-kp-overlay {
          position: absolute;
          inset: 0;
          z-index: 6;
          background: radial-gradient(
            circle at 52% 44%,
            rgba(15, 27, 48, 0.86) 0%,
            rgba(9, 15, 28, 0.94) 100%
          );
          backdrop-filter: blur(3.5px);
          -webkit-backdrop-filter: blur(3.5px);
          pointer-events: none;
          overflow: hidden;
          animation: vlaOverlayEnter 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        .vla-kp-overlay.is-closing {
          animation: vlaOverlayExit 0.32s cubic-bezier(0.4, 0, 0.2, 1) forwards;
        }

        @keyframes vlaOverlayEnter {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes vlaOverlayExit {
          from {
            opacity: 1;
          }
          to {
            opacity: 0;
          }
        }

        .vla-kp-svg {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          display: block;
        }

        .vla-kp-research-caption {
          position: absolute;
          left: 0;
          right: 0;
          bottom: 0;
          z-index: 4;
          padding: 6px 6px 8px;
          background: rgba(8, 13, 24, 0.88);
          border-top: 1px solid rgba(71, 255, 255, 0.24);
          text-align: center;
          font-family: var(--font-sans);
          font-size: clamp(9.5px, 0.85vw, 11px);
          line-height: 1.32;
          letter-spacing: -0.015em;
          color: #ffffff;
          animation: vlaCaptionSlideUp 0.36s cubic-bezier(0.16, 1, 0.3, 1) 0.1s both;
        }

        .vla-kp-ri-label {
          display: inline-block;
          font-weight: 600;
          color: #60a5fa;
        }

        .vla-kp-ri-value {
          display: inline-block;
          font-weight: 700;
          color: #ffffff;
        }

        @keyframes vlaCaptionSlideUp {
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
          .vla-kp-research-caption {
            padding: 4px 3px 5px;
            font-size: 7.8px;
            line-height: 1.22;
          }

          .vla-kp-ri-label,
          .vla-kp-ri-value {
            display: inline;
          }
        }
      `}</style>
    </div>
  );
};
