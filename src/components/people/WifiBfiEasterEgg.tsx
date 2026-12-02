import React, { useEffect, useId, useRef } from 'react';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const SUBCARRIER_CONFIGS = [
  { color: '#47FFFF', freq: 1.55, phaseOff: 0.0, amp: 10.5, width: 1.65 },
  { color: '#38bdf8', freq: 1.55, phaseOff: 0.52, amp: 8.8, width: 1.35 },
  { color: '#a78bfa', freq: 1.55, phaseOff: 1.08, amp: 7.4, width: 1.3 },
  { color: '#fbbf24', freq: 1.55, phaseOff: 1.68, amp: 9.2, width: 1.4 },
];

// 3x3 Compressed Beamforming Matrix V(phi, psi) cells in Left Mini-Panel
const MATRIX_CELLS = Array.from({ length: 9 }, (_, i) => ({
  col: i % 3,
  row: Math.floor(i / 3),
  ph: i * 0.85,
}));

interface WifiBfiStageProps {
  isClosing: boolean;
}

export const WifiBfiStage: React.FC<WifiBfiStageProps> = ({ isClosing }) => {
  const uid = useId().replace(/:/g, '');
  const glowId = `bfi-glow-${uid}`;
  const floorGradId = `bfi-floor-${uid}`;
  const beamLobeGradId = `bfi-lobe-${uid}`;

  const sceneGroupRef = useRef<SVGGElement>(null);

  // Top Monitor: BFI Matrix Heatmap + Multi-Subcarrier Waveforms
  const matrixCellRefs = useRef<(SVGRectElement | null)[]>([]);
  const subPathRefs = useRef<(SVGPathElement | null)[]>([]);

  // Wi-Fi Downlink Sounding Waves (AP -> Room/Client) & Multipath Scatter
  const wifiArcRefs = useRef<(SVGPathElement | null)[]>([]);
  const scatterTopRef = useRef<SVGPolylineElement>(null);
  const scatterBotRef = useRef<SVGPolylineElement>(null);
  const bfiReturnArcRef = useRef<SVGPathElement>(null);
  const bfiPacket1Ref = useRef<SVGGElement>(null);
  const bfiPacket2Ref = useRef<SVGGElement>(null);
  const snifferPacketRef = useRef<SVGCircleElement>(null);

  // Walking Human Keypoint Figure in Ambient Wi-Fi Field
  const humanHeadRef = useRef<SVGGElement>(null);
  const spineLineRef = useRef<SVGLineElement>(null);
  const armLRef = useRef<SVGPolylineElement>(null);
  const armRRef = useRef<SVGPolylineElement>(null);
  const legLRef = useRef<SVGPolylineElement>(null);
  const legRRef = useRef<SVGPolylineElement>(null);
  const humanKpRefs = useRef<(SVGCircleElement | null)[]>([]);

  useEffect(() => {
    let rafId = 0;
    const tStart = performance.now();

    // AP Antenna Array center & Client Laptop Antenna center
    const apTx = { x: 35, y: 146 };
    const clientRx = { x: 164, y: 152 };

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
          `translate(100 122) scale(${popScale.toFixed(3)}) translate(-100 -122)`
        );
      }

      // 1. Walking / Moving Human in the Center of the Wi-Fi Link (x ≈ 100)
      const walkPhase = elapsed * 5.2;
      const swayX = Math.sin(elapsed * 1.8) * 4.5;
      const bobY = -Math.abs(Math.sin(walkPhase)) * 2.4;

      const hx = 100 + swayX;
      const neckY = 123 + bobY;
      const hipY = 150 + bobY;
      const headY = 111 + bobY;

      const swing = Math.sin(walkPhase);
      // Articulated walking limbs
      const elbowL = { x: hx - 6 * swing, y: neckY + 13 };
      const wristL = { x: hx - 12 * swing + 2, y: neckY + 23 - 3 * Math.abs(swing) };
      const elbowR = { x: hx + 6 * swing, y: neckY + 13 };
      const wristR = { x: hx + 12 * swing + 2, y: neckY + 23 - 3 * Math.abs(swing) };

      const kneeL = { x: hx + 7 * swing, y: hipY + 15 - 2 * Math.max(0, swing) };
      const ankleL = { x: hx + 11 * swing - 2, y: 181 - 3 * Math.max(0, swing) };
      const kneeR = { x: hx - 7 * swing, y: hipY + 15 - 2 * Math.max(0, -swing) };
      const ankleR = { x: hx - 11 * swing - 2, y: 181 - 3 * Math.max(0, -swing) };

      if (humanHeadRef.current) {
        humanHeadRef.current.setAttribute(
          'transform',
          `translate(${hx.toFixed(1)} ${headY.toFixed(1)})`
        );
      }
      if (spineLineRef.current) {
        spineLineRef.current.setAttribute('x1', hx.toFixed(1));
        spineLineRef.current.setAttribute('y1', neckY.toFixed(1));
        spineLineRef.current.setAttribute('x2', hx.toFixed(1));
        spineLineRef.current.setAttribute('y2', hipY.toFixed(1));
      }
      if (armLRef.current) {
        armLRef.current.setAttribute(
          'points',
          `${hx.toFixed(1)},${(neckY + 2).toFixed(1)} ${elbowL.x.toFixed(1)},${elbowL.y.toFixed(
            1
          )} ${wristL.x.toFixed(1)},${wristL.y.toFixed(1)}`
        );
      }
      if (armRRef.current) {
        armRRef.current.setAttribute(
          'points',
          `${hx.toFixed(1)},${(neckY + 2).toFixed(1)} ${elbowR.x.toFixed(1)},${elbowR.y.toFixed(
            1
          )} ${wristR.x.toFixed(1)},${wristR.y.toFixed(1)}`
        );
      }
      if (legLRef.current) {
        legLRef.current.setAttribute(
          'points',
          `${hx.toFixed(1)},${hipY.toFixed(1)} ${kneeL.x.toFixed(1)},${kneeL.y.toFixed(
            1
          )} ${ankleL.x.toFixed(1)},${ankleL.y.toFixed(1)}`
        );
      }
      if (legRRef.current) {
        legRRef.current.setAttribute(
          'points',
          `${hx.toFixed(1)},${hipY.toFixed(1)} ${kneeR.x.toFixed(1)},${kneeR.y.toFixed(
            1
          )} ${ankleR.x.toFixed(1)},${ankleR.y.toFixed(1)}`
        );
      }

      const kpList = [
        { x: hx, y: neckY + 2 },
        { x: hx, y: hipY },
        wristL,
        wristR,
        ankleL,
        ankleR,
      ];
      kpList.forEach((pt, idx) => {
        const el = humanKpRefs.current[idx];
        if (!el) return;
        el.setAttribute('cx', pt.x.toFixed(1));
        el.setAttribute('cy', pt.y.toFixed(1));
      });

      // 2. Beamformed Wi-Fi Wavefronts (AP -> Room) & Human Multipath Scattering -> Client
      const halfSpan = 0.34;
      for (let i = 0; i < 3; i++) {
        const arcEl = wifiArcRefs.current[i];
        if (!arcEl) continue;
        const p = (elapsed * 1.15 + i / 3) % 1;
        const r = lerp(12, 62, p);
        const x1 = apTx.x + Math.cos(-halfSpan) * r;
        const y1 = apTx.y + Math.sin(-halfSpan) * r;
        const x2 = apTx.x + Math.cos(halfSpan) * r;
        const y2 = apTx.y + Math.sin(halfSpan) * r;
        const alpha = Math.sin(p * Math.PI) * 0.76;
        arcEl.setAttribute(
          'd',
          `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r.toFixed(1)} ${r.toFixed(
            1
          )} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`
        );
        arcEl.setAttribute('opacity', alpha.toFixed(2));
      }

      // Dynamic Multipath Bounce Paths off Moving Human Torso & Limbs -> Client Laptop
      const dashScroll = (-(elapsed * 38) % 10).toFixed(1);
      if (scatterTopRef.current) {
        scatterTopRef.current.setAttribute(
          'points',
          `${apTx.x},${apTx.y} ${wristR.x.toFixed(1)},${wristR.y.toFixed(1)} ${clientRx.x},${clientRx.y}`
        );
        scatterTopRef.current.setAttribute('stroke-dashoffset', dashScroll);
      }
      if (scatterBotRef.current) {
        scatterBotRef.current.setAttribute(
          'points',
          `${apTx.x},${apTx.y} ${kneeL.x.toFixed(1)},${kneeL.y.toFixed(1)} ${clientRx.x},${clientRx.y}`
        );
        scatterBotRef.current.setAttribute('stroke-dashoffset', dashScroll);
      }

      // 3. Over-the-Air Compressed BFI Feedback Frame Return Arc (Client Laptop -> AP & Sniffer)
      // Quadratic Bezier from Client (164, 142) arcing cleanly above head via (100, 52) back to AP (35, 138)
      const p0 = { x: 164, y: 142 };
      const pCtrl = { x: 100, y: 52 };
      const p2 = { x: 35, y: 138 };

      const evalQuad = (u: number) => {
        const inv = 1 - u;
        return {
          x: inv * inv * p0.x + 2 * inv * u * pCtrl.x + u * u * p2.x,
          y: inv * inv * p0.y + 2 * inv * u * pCtrl.y + u * u * p2.y,
        };
      };

      [bfiPacket1Ref.current, bfiPacket2Ref.current].forEach((pkt, idx) => {
        if (!pkt) return;
        const u = (elapsed * 0.85 + idx * 0.5) % 1;
        const pos = evalQuad(u);
        const alpha = Math.sin(u * Math.PI);
        pkt.setAttribute('transform', `translate(${pos.x.toFixed(1)} ${pos.y.toFixed(1)})`);
        pkt.setAttribute('opacity', clamp(alpha * 1.25, 0, 1).toFixed(2));
      });

      // Intercepted BFI Frame rising from overhead arc apex (100, 96) into Top Monitor (100, 64)
      if (snifferPacketRef.current) {
        const uSniff = (elapsed * 1.7) % 1;
        snifferPacketRef.current.setAttribute('cy', lerp(96, 64, uSniff).toFixed(1));
        snifferPacketRef.current.setAttribute(
          'opacity',
          (Math.sin(uSniff * Math.PI) * 0.95).toFixed(2)
        );
      }

      // 4. Top Monitor: Compressed Beamforming Matrix V(phi, psi) + Multi-Subcarrier BFI Streams!
      MATRIX_CELLS.forEach((cell, idx) => {
        const rect = matrixCellRefs.current[idx];
        if (!rect) return;
        const v = 0.5 + 0.5 * Math.sin(elapsed * 4.8 + cell.ph + swing * 0.8);
        const col =
          v > 0.72 ? '#fde047' : v > 0.48 ? '#47FFFF' : v > 0.26 ? '#1791FF' : '#312e81';
        rect.setAttribute('fill', col);
        rect.setAttribute('opacity', (0.55 + 0.45 * v).toFixed(2));
      });

      const xStart = 66;
      const xEnd = 177;
      const samples = 44;
      SUBCARRIER_CONFIGS.forEach((cfg, sIdx) => {
        const pathEl = subPathRefs.current[sIdx];
        if (!pathEl) return;
        let d = '';
        for (let i = 0; i <= samples; i++) {
          const frac = i / samples;
          const x = lerp(xStart, xEnd, frac);
          const tWave = elapsed * 3.8 - (1 - frac) * 5.6 + cfg.phaseOff;
          // Multi-subcarrier BFI angle/gain modulation driven by human walking Doppler
          const env = 0.65 + 0.35 * Math.sin(tWave * 0.45 + sIdx);
          const y = 39 - (Math.sin(tWave * cfg.freq) * 0.72 + Math.cos(tWave * 2.6) * 0.28) * cfg.amp * env;
          d += `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)} `;
        }
        pathEl.setAttribute('d', d);
      });

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div
      className={`bfi-kp-overlay ${isClosing ? 'is-closing' : ''}`}
      aria-label="Bumjoon Kim Wi-Fi CSI/BFI Sensing and RF Sensing Systems animation"
      role="status"
    >
      <svg
        viewBox="0 0 200 250"
        preserveAspectRatio="xMidYMid meet"
        className="bfi-kp-svg"
        aria-hidden="true"
      >
        <defs>
          <filter id={glowId} x="-35%" y="-35%" width="170%" height="170%">
            <feGaussianBlur stdDeviation="1.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <linearGradient id={floorGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(15, 23, 42, 0.38)" />
            <stop offset="100%" stopColor="rgba(30, 41, 59, 0.78)" />
          </linearGradient>

          <linearGradient id={beamLobeGradId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#47FFFF" stopOpacity="0.24" />
            <stop offset="55%" stopColor="#1791FF" stopOpacity="0.09" />
            <stop offset="100%" stopColor="#1791FF" stopOpacity="0" />
          </linearGradient>
        </defs>

        <g ref={sceneGroupRef}>
          {/* ================================================================
              1. 3D PERSPECTIVE INDOOR ROOM FLOOR GRID
              ================================================================ */}
          <polygon
            points="24,160 176,160 190,197 10,197"
            fill={`url(#${floorGradId})`}
            stroke="rgba(71, 255, 255, 0.24)"
            strokeWidth="0.85"
          />
          <g stroke="rgba(71, 255, 255, 0.14)" strokeWidth="0.7">
            <line x1="19" y1="172" x2="181" y2="172" />
            <line x1="14" y1="184" x2="186" y2="184" />
            <line x1="56" y1="160" x2="44" y2="197" />
            <line x1="86" y1="160" x2="80" y2="197" />
            <line x1="114" y1="160" x2="120" y2="197" />
            <line x1="144" y1="160" x2="156" y2="197" />
          </g>

          {/* ================================================================
              2. TOP MONITOR: BFI STEERING MATRIX V + OFDM SUBCARRIER STREAMS
              ================================================================ */}
          <g>
            <rect
              x="16"
              y="14"
              width="168"
              height="50"
              rx="5"
              fill="rgba(8, 13, 24, 0.88)"
              stroke="rgba(71, 255, 255, 0.35)"
              strokeWidth="1"
            />

            {/* Left Sub-Panel: 3x3 Compressed Beamforming Matrix V(phi, psi) */}
            <rect
              x="21"
              y="19"
              width="38"
              height="40"
              rx="3"
              fill="rgba(15, 23, 42, 0.9)"
              stroke="rgba(148, 163, 184, 0.25)"
              strokeWidth="0.65"
            />
            {MATRIX_CELLS.map((c, idx) => (
              <rect
                key={idx}
                ref={(el) => {
                  matrixCellRefs.current[idx] = el;
                }}
                x={24 + c.col * 11}
                y={22.5 + c.row * 11.5}
                width="9.2"
                height="9.6"
                rx="1.5"
                fill="#1791FF"
              />
            ))}

            {/* Right Sub-Panel: Multi-Subcarrier Wi-Fi BFI Time-Series Waveforms */}
            <g stroke="rgba(148, 163, 184, 0.12)" strokeWidth="0.55">
              <line x1="65" y1="27" x2="178" y2="27" />
              <line x1="65" y1="39" x2="178" y2="39" />
              <line x1="65" y1="51" x2="178" y2="51" />
              <line x1="102" y1="19" x2="102" y2="59" />
              <line x1="140" y1="19" x2="140" y2="59" />
            </g>
            <g fill="none" strokeLinecap="round" strokeLinejoin="round">
              {SUBCARRIER_CONFIGS.map((cfg, idx) => (
                <path
                  key={idx}
                  ref={(el) => {
                    subPathRefs.current[idx] = el;
                  }}
                  d=""
                  stroke={cfg.color}
                  strokeWidth={cfg.width}
                  opacity={idx === 0 ? 0.95 : 0.78}
                />
              ))}
            </g>
          </g>

          {/* Passive BFI Sniffer Intercept Tap (Overhead BFI Feedback -> Top Monitor) */}
          <line
            x1="100"
            y1="96"
            x2="100"
            y2="64"
            stroke="rgba(167, 139, 250, 0.45)"
            strokeWidth="1.15"
            strokeDasharray="2.5 2.5"
          />
          <circle ref={snifferPacketRef} cx="100" cy="80" r="2.0" fill="#fde047" filter={`url(#${glowId})`} />

          {/* ================================================================
              3. DOWNLINK BEAMFORMING + HUMAN MULTIPATH + BFI FEEDBACK LOOP
              ================================================================ */}
          {/* MU-MIMO Directed Beamforming Lobe from AP */}
          <path
            d="M 35 146 C 68 124, 118 126, 162 148 C 118 168, 68 168, 35 146 Z"
            fill={`url(#${beamLobeGradId})`}
          />

          {/* Propagating Wi-Fi OFDM Wavefronts */}
          <g fill="none" stroke="#47FFFF" strokeWidth="1.3" strokeLinecap="round">
            {[0, 1, 2].map((idx) => (
              <path
                key={idx}
                ref={(el) => {
                  wifiArcRefs.current[idx] = el;
                }}
                d=""
                opacity="0"
              />
            ))}
          </g>

          {/* Multipath Scattered Paths off Walking Human -> Client Device */}
          <polyline
            ref={scatterTopRef}
            points="35,146 105,138 164,152"
            fill="none"
            stroke="rgba(56, 189, 248, 0.52)"
            strokeWidth="1.1"
            strokeDasharray="3 2.5"
          />
          <polyline
            ref={scatterBotRef}
            points="35,146 96,164 164,152"
            fill="none"
            stroke="rgba(71, 255, 255, 0.45)"
            strokeWidth="1.1"
            strokeDasharray="3 2.5"
          />

          {/* Over-the-Air Compressed BFI Action Frame Feedback Arc (Client -> AP) */}
          <path
            ref={bfiReturnArcRef}
            d="M 164 142 Q 100 52 35 138"
            fill="none"
            stroke="rgba(251, 191, 36, 0.42)"
            strokeWidth="1.2"
            strokeDasharray="3 2.5"
          />

          {/* Animated BFI Feedback Matrix Capsules flying from Client -> AP */}
          {[bfiPacket1Ref, bfiPacket2Ref].map((refObj, idx) => (
            <g key={idx} ref={refObj} transform="translate(100 108)" filter={`url(#${glowId})`}>
              <rect
                x="-5.5"
                y="-3.2"
                width="11"
                height="6.4"
                rx="2"
                fill="#0f172a"
                stroke="#fbbf24"
                strokeWidth="0.95"
              />
              <line x1="-3" y1="-1" x2="3" y2="-1" stroke="#fde047" strokeWidth="0.85" />
              <line x1="-3" y1="1.2" x2="1.5" y2="1.2" stroke="#47FFFF" strokeWidth="0.85" />
            </g>
          ))}

          {/* ================================================================
              4. WALKING HUMAN KEYPOINT SILHOUETTE IN MULTIPATH ZONE (Center)
              ================================================================ */}
          <g filter={`url(#${glowId})`}>
            <ellipse cx="100" cy="184" rx="14" ry="3.4" fill="rgba(2, 6, 23, 0.5)" />

            {/* Limbs & Spine */}
            <polyline ref={legLRef} points="" fill="none" stroke="#1791FF" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            <polyline ref={legRRef} points="" fill="none" stroke="#fb7185" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            <line ref={spineLineRef} x1="100" y1="123" x2="100" y2="150" stroke="#47FFFF" strokeWidth="2.9" strokeLinecap="round" />
            <polyline ref={armLRef} points="" fill="none" stroke="#38bdf8" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            <polyline ref={armRRef} points="" fill="none" stroke="#fb923c" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

            {/* Head + COCO Crown */}
            <g ref={humanHeadRef} transform="translate(100 111)">
              <circle cx="0" cy="0" r="7.5" fill="rgba(23, 145, 255, 0.18)" stroke="#47FFFF" strokeWidth="1.25" />
              <polyline
                points="-4.5,-0.5 -2,-2 0.8,0.8 3.2,-2 5.2,-0.5"
                fill="none"
                stroke="#47FFFF"
                strokeWidth="0.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="0.8" cy="0.8" r="1.2" fill="#ffffff" />
            </g>

            {/* Keypoint Joint Cores */}
            {['#47FFFF', '#47FFFF', '#38bdf8', '#fbbf24', '#1791FF', '#fb7185'].map((col, idx) => (
              <circle
                key={idx}
                ref={(el) => {
                  humanKpRefs.current[idx] = el;
                }}
                cx="100"
                cy="140"
                r="2.1"
                fill={col}
                stroke="#ffffff"
                strokeWidth="0.65"
              />
            ))}
          </g>

          {/* ================================================================
              5. LEFT: 3-ANTENNA MIMO Wi-Fi ACCESS POINT (AP)
              ================================================================ */}
          <g transform="translate(29 166)">
            <ellipse cx="0" cy="17" rx="14" ry="3.2" fill="rgba(2, 6, 23, 0.55)" />
            {/* Pedestal Stand */}
            <line x1="0" y1="4" x2="0" y2="16" stroke="#475569" strokeWidth="3" strokeLinecap="round" />
            <rect x="-9" y="14.5" width="18" height="3.2" rx="1.2" fill="#334155" stroke="#64748b" strokeWidth="0.65" />

            {/* 3 MIMO Dipole Antennas */}
            <line x1="-7" y1="-2" x2="-9" y2="-19" stroke="#cbd5e1" strokeWidth="1.6" strokeLinecap="round" />
            <line x1="0" y1="-2" x2="0" y2="-21" stroke="#cbd5e1" strokeWidth="1.6" strokeLinecap="round" />
            <line x1="7" y1="-2" x2="9" y2="-19" stroke="#cbd5e1" strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="-9" cy="-19" r="1.5" fill="#47FFFF" />
            <circle cx="0" cy="-21" r="1.6" fill="#47FFFF" />
            <circle cx="9" cy="-19" r="1.5" fill="#47FFFF" />

            {/* Router Body */}
            <rect x="-12" y="-3.5" width="24" height="8" rx="2.2" fill="#1e293b" stroke="#60a5fa" strokeWidth="0.8" />
            <circle cx="-6.5" cy="0.5" r="1.1" fill="#34d399" />
            <circle cx="-2.5" cy="0.5" r="1.1" fill="#38bdf8" />
            <circle cx="1.5" cy="0.5" r="1.1" fill="#47FFFF" />
          </g>

          {/* ================================================================
              6. RIGHT: CLIENT DEVICE (OPEN LAPTOP TRANSMITTING BFI FEEDBACK)
              ================================================================ */}
          <g transform="translate(168 166)">
            <ellipse cx="0" cy="17" rx="14" ry="3.2" fill="rgba(2, 6, 23, 0.55)" />
            {/* Small Desk Pedestal */}
            <line x1="0" y1="4" x2="0" y2="16" stroke="#475569" strokeWidth="2.8" strokeLinecap="round" />
            <rect x="-9" y="14.5" width="18" height="3.2" rx="1.2" fill="#334155" stroke="#64748b" strokeWidth="0.65" />

            {/* Open Laptop Silhouette facing left toward AP */}
            {/* Laptop Keyboard Base */}
            <polygon
              points="-13,3.5 5,3.5 8,6 -11,6"
              fill="#475569"
              stroke="#cbd5e1"
              strokeWidth="0.65"
              strokeLinejoin="round"
            />
            {/* Tilted Laptop Screen */}
            <polygon
              points="4,3.5 9,-12 11.5,-11.5 6.5,4"
              fill="#1e293b"
              stroke="#93c5fd"
              strokeWidth="0.7"
              strokeLinejoin="round"
            />
            {/* Glowing Client Wi-Fi NIC Keypoint */}
            <circle cx="-4" cy="-11" r="2.2" fill="#fbbf24" />
            <circle cx="-4" cy="-11" r="0.95" fill="#ffffff" />
            <line x1="-4" y1="-8.8" x2="-4" y2="3.5" stroke="#fbbf24" strokeWidth="1" strokeDasharray="1.5 1.5" />
          </g>
        </g>
      </svg>

      {/* Bottom Research Interest Caption in Lab Font */}
      <div className="bfi-kp-research-caption">
        <span className="bfi-kp-ri-label">Research Interest :</span>{' '}
        <span className="bfi-kp-ri-value">Wi-Fi CSI/BFI Sensing, RF Sensing Systems</span>
      </div>

      <style>{`
        .bfi-kp-overlay {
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
          animation: bfiOverlayEnter 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        .bfi-kp-overlay.is-closing {
          animation: bfiOverlayExit 0.32s cubic-bezier(0.4, 0, 0.2, 1) forwards;
        }

        @keyframes bfiOverlayEnter {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes bfiOverlayExit {
          from {
            opacity: 1;
          }
          to {
            opacity: 0;
          }
        }

        .bfi-kp-svg {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          display: block;
        }

        .bfi-kp-research-caption {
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
          font-size: clamp(9.2px, 0.84vw, 10.8px);
          line-height: 1.32;
          letter-spacing: -0.015em;
          color: #ffffff;
          animation: bfiCaptionSlideUp 0.36s cubic-bezier(0.16, 1, 0.3, 1) 0.1s both;
        }

        .bfi-kp-ri-label {
          display: inline-block;
          font-weight: 600;
          color: #60a5fa;
        }

        .bfi-kp-ri-value {
          display: inline-block;
          font-weight: 700;
          color: #ffffff;
        }

        @keyframes bfiCaptionSlideUp {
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
          .bfi-kp-research-caption {
            padding: 4px 3px 5px;
            font-size: 7.6px;
            line-height: 1.22;
          }

          .bfi-kp-ri-label,
          .bfi-kp-ri-value {
            display: inline;
          }
        }
      `}</style>
    </div>
  );
};
