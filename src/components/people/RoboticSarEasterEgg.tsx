import React, { useEffect, useId, useRef } from 'react';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (t: number) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};

interface Waypoint {
  x: number;
  y: number;
}

// Horizontal 2D Planar Synthetic Aperture (X-Y overhead plane at fixed Z height above the box!)
// 3-row S-pattern raster scan in 3D perspective: back row -> middle row -> front row
const SAR_WAYPOINTS: Waypoint[] = [
  { x: 74, y: 115 },
  { x: 93, y: 115 },
  { x: 112, y: 115 },
  { x: 114, y: 120.5 },
  { x: 93, y: 120.5 },
  { x: 72, y: 120.5 },
  { x: 70, y: 126 },
  { x: 93, y: 126 },
  { x: 116, y: 126 },
];

function sampleRasterPath(u: number): Waypoint {
  const scaled = clamp(u, 0, 1) * (SAR_WAYPOINTS.length - 1);
  const idx = Math.min(Math.floor(scaled), SAR_WAYPOINTS.length - 2);
  const localT = smoothstep(scaled - idx);
  return {
    x: lerp(SAR_WAYPOINTS[idx].x, SAR_WAYPOINTS[idx + 1].x, localT),
    y: lerp(SAR_WAYPOINTS[idx].y, SAR_WAYPOINTS[idx + 1].y, localT),
  };
}

interface RoboticSarStageProps {
  isClosing: boolean;
}

export const RoboticSarStage: React.FC<RoboticSarStageProps> = ({ isClosing }) => {
  const uid = useId().replace(/:/g, '');
  const glowId = `sar-glow-${uid}`;
  const veryBlurId = `sar-vblur-${uid}`;
  const srBlurId = `sar-lr-blur-${uid}`;
  const screenClipId = `sar-screen-clip-${uid}`;
  const tableGradId = `sar-table-${uid}`;
  const jetHotGradId = `sar-jet-hot-${uid}`;
  const jetMidGradId = `sar-jet-mid-${uid}`;

  const sceneGroupRef = useRef<SVGGElement>(null);

  // Top SAR Reconstruction Monitor refs (Progressive global defocus -> Super-Resolved HR focus)
  const vlrVeryBlurryGroupRef = useRef<SVGGElement>(null);
  const lrBlurryGroupRef = useRef<SVGGElement>(null);
  const hrSharpGroupRef = useRef<SVGGElement>(null);
  const sarReticleRef = useRef<SVGRectElement>(null);
  const cablePacketRef = useRef<SVGCircleElement>(null);

  // Right-mounted RB5-850B Cobot Arm IK refs (overhead downward-looking SAR posture)
  const upperArmGroupRef = useRef<SVGGElement>(null);
  const forearmGroupRef = useRef<SVGGElement>(null);
  const eeGroupRef = useRef<SVGGElement>(null);
  const radarLedRef = useRef<SVGCircleElement>(null);

  // Overhead Horizontal Synthetic Aperture Grid & Vertical FMCW Waves & Box X-ray
  const apertureDotsRef = useRef<(SVGCircleElement | null)[]>([]);
  const txChirpRefs = useRef<(SVGPathElement | null)[]>([]);
  const rxEchoRefs = useRef<(SVGPathElement | null)[]>([]);
  const boxXrayGroupRef = useRef<SVGGElement>(null);

  useEffect(() => {
    let rafId = 0;
    const tStart = performance.now();

    // Right-mounted RB5-850B Shoulder pivot & link lengths (matching IRS Lab's vertical SAR setup!)
    const sx = 162;
    const sy = 169;
    const L1 = 56;
    const L2 = 60;

    // Cable routing from RB5 Base (172, 188) -> Right Margin (184, 188) -> SAR Monitor (184, 41) -> (174, 41)
    const cablePts = [
      { x: 172, y: 188 },
      { x: 184, y: 188 },
      { x: 184, y: 41 },
      { x: 174, y: 41 },
    ];
    const cableLens = [12, 147, 10];
    const cableTotal = 169;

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

      // Timeline:
      // 0.15s - 2.55s: RB5-850B sweeps horizontal 2D overhead synthetic aperture above the box (rawScan: 0 -> 1)
      //                Whole SAR image starts VERY BLURRY (wide sub-aperture PSF) and progressively focuses & sharpens
      //                across the entire viewport into a crisp Super-Resolved HR Jet-colormap image!
      // 2.55s - 4.80s: Gentle overhead fine-scan hover while displaying crisp HR SAR reconstruction
      const rawScan = clamp((elapsed - 0.15) / 2.4, 0, 1);

      const radarPos =
        elapsed <= 2.55
          ? sampleRasterPath(rawScan)
          : {
              x: 93 + Math.sin((elapsed - 2.55) * 2.5) * 11,
              y: 120.5 + Math.cos((elapsed - 2.55) * 1.8) * 3.2,
            };

      // 1. Exact 2-Link Analytical Inverse Kinematics for Right-Mounted RB5-850B (High-Elbow Overhead Nadir Posture!)
      // Downward-facing TI radar + DCA1000 sits directly under the wrist flange (wx, wy) at (wx, wy + 18)
      const wx = radarPos.x;
      const wy = radarPos.y - 18;
      const dx = wx - sx;
      const dy = wy - sy;
      const dist = clamp(Math.hypot(dx, dy), 14, L1 + L2 - 0.6);
      const baseAng = Math.atan2(dy, dx);
      const cosAlpha = clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1);
      // +acos puts the elbow HIGH UP & RIGHT so Upper Arm rises vertically and Forearm reaches horizontally over the box!
      const theta1Rad = baseAng + Math.acos(cosAlpha);
      const ex = sx + L1 * Math.cos(theta1Rad);
      const ey = sy + L1 * Math.sin(theta1Rad);
      const theta2Rad = Math.atan2(wy - ey, wx - ex);

      const theta1Deg = (theta1Rad * 180) / Math.PI;
      const theta2Deg = (theta2Rad * 180) / Math.PI;

      if (upperArmGroupRef.current) {
        upperArmGroupRef.current.setAttribute(
          'transform',
          `translate(${sx} ${sy}) rotate(${theta1Deg.toFixed(2)})`
        );
      }
      if (forearmGroupRef.current) {
        forearmGroupRef.current.setAttribute(
          'transform',
          `translate(${ex.toFixed(2)} ${ey.toFixed(2)}) rotate(${theta2Deg.toFixed(2)})`
        );
      }
      if (eeGroupRef.current) {
        eeGroupRef.current.setAttribute(
          'transform',
          `translate(${wx.toFixed(2)} ${wy.toFixed(2)})`
        );
      }

      if (radarLedRef.current) {
        radarLedRef.current.setAttribute(
          'opacity',
          (0.6 + 0.4 * Math.sin(elapsed * 10)).toFixed(2)
        );
      }

      // 2. Light up Horizontal Synthetic Aperture Sampled Waypoints along the overhead scan
      SAR_WAYPOINTS.forEach((_, idx) => {
        const dot = apertureDotsRef.current[idx];
        if (!dot) return;
        const threshold = idx / (SAR_WAYPOINTS.length - 1);
        const lit = smoothstep((rawScan - threshold + 0.06) / 0.1);
        dot.setAttribute('opacity', (0.22 + 0.78 * lit).toFixed(2));
        dot.setAttribute('r', (1.25 + 0.75 * lit).toFixed(2));
      });

      // 3. VERTICAL Nadir FMCW Radar Chirp Arcs (↓ straight down from Radar into Top Lid of Cardboard Box!)
      const txX = radarPos.x;
      const txY = radarPos.y + 1.2;
      const downRad = Math.PI * 0.5; // +90 deg = straight vertically DOWN!
      const halfSpan = 0.34;

      for (let i = 0; i < 3; i++) {
        const arcEl = txChirpRefs.current[i];
        if (!arcEl) continue;
        const p = (elapsed * 1.45 + i / 3) % 1;
        const r = lerp(7, 52, p);
        const x1 = txX + Math.cos(downRad - halfSpan) * r;
        const y1 = txY + Math.sin(downRad - halfSpan) * r;
        const x2 = txX + Math.cos(downRad + halfSpan) * r;
        const y2 = txY + Math.sin(downRad + halfSpan) * r;
        const alpha = Math.sin(p * Math.PI) * 0.84;
        // Sweep flag 1 from (+angle) to (-angle) around +90 deg curves convexly downward:
        // At downRad - halfSpan (69 deg, right-down) -> downRad + halfSpan (111 deg, left-down), clockwise (sweep=1) bows downward!
        arcEl.setAttribute(
          'd',
          `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r.toFixed(1)} ${r.toFixed(
            1
          )} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`
        );
        arcEl.setAttribute('opacity', alpha.toFixed(2));
      }

      // Subtle Upward Backscattered SAR Echo Arcs (↑ from concealed horizontal target inside box up toward radar!)
      const tgtX = lerp(93, radarPos.x, 0.35);
      const tgtY = 171;
      const upRad = -Math.PI * 0.5; // -90 deg = straight vertically UP!
      for (let j = 0; j < 2; j++) {
        const echoEl = rxEchoRefs.current[j];
        if (!echoEl) continue;
        const p = (elapsed * 1.45 + j * 0.5 + 0.25) % 1;
        const r = lerp(8, 46, p);
        const x1 = tgtX + Math.cos(upRad - 0.28) * r;
        const y1 = tgtY + Math.sin(upRad - 0.28) * r;
        const x2 = tgtX + Math.cos(upRad + 0.28) * r;
        const y2 = tgtY + Math.sin(upRad + 0.28) * r;
        const alpha = Math.sin(p * Math.PI) * 0.58;
        echoEl.setAttribute(
          'd',
          `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r.toFixed(1)} ${r.toFixed(
            1
          )} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`
        );
        echoEl.setAttribute('opacity', alpha.toFixed(2));
      }

      // Subtle through-barrier internal target outline lying flat inside the sealed box
      if (boxXrayGroupRef.current) {
        boxXrayGroupRef.current.setAttribute('opacity', (0.15 + rawScan * 0.72).toFixed(2));
      }

      // 4. Top Jet-Colormap SAR Reconstruction Monitor:
      //    Global Coherent Focusing & Super-Resolution (Very Blurry Blob -> Medium LR -> Crisp HR!)
      const wVeryBlur = 1 - smoothstep((rawScan - 0.08) / 0.54);
      const wMidBlur =
        lerp(0.28, 0.96, smoothstep(rawScan / 0.44)) *
        (1 - 0.92 * smoothstep((rawScan - 0.52) / 0.42));
      const wSharpHr = smoothstep((rawScan - 0.48) / 0.48);
      const wReticle = smoothstep((rawScan - 0.74) / 0.26) * 0.9;

      if (vlrVeryBlurryGroupRef.current) {
        vlrVeryBlurryGroupRef.current.setAttribute('opacity', wVeryBlur.toFixed(2));
      }
      if (lrBlurryGroupRef.current) {
        lrBlurryGroupRef.current.setAttribute('opacity', wMidBlur.toFixed(2));
      }
      if (hrSharpGroupRef.current) {
        hrSharpGroupRef.current.setAttribute('opacity', wSharpHr.toFixed(2));
      }
      if (sarReticleRef.current) {
        sarReticleRef.current.setAttribute('opacity', wReticle.toFixed(2));
      }

      // 5. Raw ADC / SAR Phase Data Packet traveling up right-side cable into Monitor
      if (cablePacketRef.current) {
        const d = ((elapsed * 1.55) % 1) * cableTotal;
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
        cablePacketRef.current.setAttribute('cx', px.toFixed(1));
        cablePacketRef.current.setAttribute('cy', py.toFixed(1));
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div
      className={`sar-kp-overlay ${isClosing ? 'is-closing' : ''}`}
      aria-label="Jeongwoo Han Vertical Robotic mmWave SAR and Super-Resolution Imaging"
      role="status"
    >
      <svg
        viewBox="0 0 200 250"
        preserveAspectRatio="xMidYMid meet"
        className="sar-kp-svg"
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

          <filter id={veryBlurId} x="-45%" y="-45%" width="190%" height="190%">
            <feGaussianBlur stdDeviation="5.2" />
          </filter>

          <filter id={srBlurId} x="-35%" y="-35%" width="170%" height="170%">
            <feGaussianBlur stdDeviation="2.3" />
          </filter>

          <clipPath id={screenClipId}>
            <rect x="26" y="17" width="134" height="46" rx="2.5" />
          </clipPath>

          <linearGradient id={tableGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(15, 23, 42, 0.42)" />
            <stop offset="100%" stopColor="rgba(30, 41, 59, 0.80)" />
          </linearGradient>

          <linearGradient id={jetMidGradId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="45%" stopColor="#4ade80" />
            <stop offset="100%" stopColor="#facc15" />
          </linearGradient>

          <linearGradient id={jetHotGradId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#fde047" />
            <stop offset="55%" stopColor="#f97316" />
            <stop offset="100%" stopColor="#ef4444" />
          </linearGradient>
        </defs>

        <g ref={sceneGroupRef}>
          {/* ================================================================
              1. 3D PERSPECTIVE WORKSPACE TABLETOP GRID
              ================================================================ */}
          <polygon
            points="22,163 178,163 192,199 8,199"
            fill={`url(#${tableGradId})`}
            stroke="rgba(71, 255, 255, 0.24)"
            strokeWidth="0.85"
          />
          <g stroke="rgba(71, 255, 255, 0.13)" strokeWidth="0.65">
            <line x1="17" y1="174" x2="183" y2="174" />
            <line x1="12" y1="186" x2="188" y2="186" />
            <line x1="54" y1="163" x2="42" y2="199" />
            <line x1="86" y1="163" x2="80" y2="199" />
            <line x1="114" y1="163" x2="120" y2="199" />
            <line x1="146" y1="163" x2="158" y2="199" />
          </g>

          {/* ================================================================
              2. TOP JET-COLORMAP mmWave SAR RECONSTRUCTION DISPLAY
              ================================================================ */}
          <g>
            {/* Outer Monitor Bezel */}
            <rect
              x="22"
              y="13"
              width="152"
              height="54"
              rx="5"
              fill="rgba(8, 13, 24, 0.9)"
              stroke="rgba(71, 255, 255, 0.36)"
              strokeWidth="1"
            />
            {/* Deep Royal-Blue Jet-Colormap SAR Viewport (matching isac_sar_super_resolution.png) */}
            <rect x="26" y="17" width="134" height="46" rx="2.5" fill="#041247" />

            {/* Jet Colormap Reference Scale Bar on Right Edge */}
            <defs>
              <linearGradient id={`${jetHotGradId}-bar`} x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor="#041247" />
                <stop offset="28%" stopColor="#0ea5e9" />
                <stop offset="55%" stopColor="#4ade80" />
                <stop offset="78%" stopColor="#facc15" />
                <stop offset="100%" stopColor="#ef4444" />
              </linearGradient>
            </defs>
            <rect
              x="164"
              y="17"
              width="5"
              height="46"
              rx="1.5"
              fill={`url(#${jetHotGradId}-bar)`}
              stroke="rgba(148, 163, 184, 0.35)"
              strokeWidth="0.5"
            />

            {/* Subtle SAR Cross-Range (X-Y) Grid */}
            <g stroke="rgba(56, 189, 248, 0.14)" strokeWidth="0.55">
              <line x1="26" y1="32" x2="160" y2="32" />
              <line x1="26" y1="48" x2="160" y2="48" />
              <line x1="60" y1="17" x2="60" y2="63" />
              <line x1="93" y1="17" x2="93" y2="63" />
              <line x1="126" y1="17" x2="126" y2="63" />
            </g>

            {/* Reconstructed Top-Down Through-Box Clamp Silhouette:
                Starts VERY BLURRY across the whole viewport -> progressively focuses into Super-Resolved HR! */}
            <g clipPath={`url(#${screenClipId})`}>
              {/* Stage 0: Very Blurry / Heavily Defocused Sub-Aperture SAR Energy Cloud */}
              <g ref={vlrVeryBlurryGroupRef} opacity="1" filter={`url(#${veryBlurId})`}>
                <ellipse cx="96" cy="40" rx="34" ry="15" fill="#0284c7" opacity="0.72" />
                <path
                  d="M 65 25 L 92 38 L 65 55 M 92 38 C 105 29 120 33 125 40 C 120 47 105 51 92 42"
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <ellipse cx="98" cy="40" rx="18" ry="8" fill="#4ade80" opacity="0.75" />
                <ellipse cx="95" cy="40" rx="9" ry="5" fill="#facc15" opacity="0.75" />
              </g>

              {/* Stage 1: Medium Blurry Low-Resolution (LR) Full-Aperture SAR */}
              <g ref={lrBlurryGroupRef} opacity="0.28" filter={`url(#${srBlurId})`}>
                <path
                  d="M 66 25 L 92 37 L 66 55 M 92 37 C 104 30 119 33 124 40 C 119 47 104 50 92 43"
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="6.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M 72 28 L 93 38 L 72 52 M 93 38 C 104 32 116 35 121 40 C 116 45 104 48 93 42"
                  fill="none"
                  stroke="#facc15"
                  strokeWidth="3.6"
                  strokeLinecap="round"
                />
              </g>

              {/* Stage 2: High-Resolution (HR) Super-Resolved Jet-Colormap Clamp Signature */}
              <g ref={hrSharpGroupRef} opacity="0">
                <path
                  d="M 68 24.5 L 93 37.5 L 68 55.5 M 93 37.5 C 104 30.5 118 33.5 123 40 C 118 46.5 104 49.5 93 42.5"
                  fill="none"
                  stroke={`url(#${jetMidGradId})`}
                  strokeWidth="4.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M 70 25.8 L 93 38 L 70 54.2 M 93 38 C 103.5 31.5 116.5 34.2 121.5 40 C 116.5 45.8 103.5 48.5 93 42"
                  fill="none"
                  stroke={`url(#${jetHotGradId})`}
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="93" cy="40" r="2.8" fill="#ef4444" />
                <circle cx="93" cy="40" r="1.2" fill="#fef08a" />
                <circle cx="121" cy="40" r="2.1" fill="#ef4444" />
              </g>

              {/* Super-Resolution ROI Highlight Box */}
              <rect
                ref={sarReticleRef}
                x="61"
                y="21"
                width="67"
                height="38"
                rx="2"
                fill="none"
                stroke="#fbbf24"
                strokeWidth="0.9"
                strokeDasharray="3 2"
                opacity="0"
              />
            </g>
          </g>

          {/* Routed Data Cable: Right-Side RB5 Controller -> Top SAR Monitor */}
          <polyline
            points="172,188 184,188 184,41 174,41"
            fill="none"
            stroke="rgba(56, 189, 248, 0.44)"
            strokeWidth="1.15"
            strokeDasharray="2.5 2.5"
          />
          <circle ref={cablePacketRef} cx="184" cy="115" r="2.0" fill="#47FFFF" filter={`url(#${glowId})`} />

          {/* ================================================================
              3. FLAT-RESTING SEALED CARDBOARD BOX UNDER VERTICAL SAR SCAN!
                 (Matches IRS Lab photo in research_3.png & isac_sar_super_resolution.png)
              ================================================================ */}
          <g>
            {/* Box Contact Shadow on Tabletop */}
            <ellipse cx="93" cy="192" rx="34" ry="4.8" fill="rgba(2, 6, 23, 0.58)" />

            {/* Perspective Rectangular Kraft Cardboard Box lying flat under the radar */}
            {/* Top Lid (facing STRAIGHT UP toward the vertical downward-looking radar!) */}
            <polygon
              points="66,155 120,155 125,168 61,168"
              fill="#c8945c"
              stroke="#e5b887"
              strokeWidth="0.75"
              strokeLinejoin="round"
            />
            {/* Horizontal Center Packing Tape Seam across Top Lid (matching Camera Image!) */}
            <polygon
              points="63.5,160.2 122.5,160.2 123.3,162.8 62.7,162.8"
              fill="rgba(245, 222, 179, 0.55)"
            />

            {/* Front Face of Cardboard Box */}
            <polygon
              points="61,168 125,168 125,191 61,191"
              fill="#9a6635"
              stroke="#d6a36c"
              strokeWidth="0.75"
              strokeLinejoin="round"
            />
            {/* Dark Printed Label Patch / Folded Tape Tab on Front Face (just like lab photo!) */}
            <rect x="86" y="168" width="14" height="8" fill="rgba(28, 25, 23, 0.38)" />
            <line x1="108" y1="172" x2="119" y2="172" stroke="#fcd34d" strokeWidth="0.8" opacity="0.55" />

            {/* Perspective Horizontal X-Ray Outline of Concealed Clamp lying FLAT inside the box! */}
            <g ref={boxXrayGroupRef} opacity="0.2">
              {/* Subtle internal horizontal floor plane cue */}
              <polygon
                points="68,167 118,167 121,177 65,177"
                fill="none"
                stroke="rgba(253, 224, 71, 0.18)"
                strokeWidth="0.55"
                strokeDasharray="2 2"
              />
              <path
                d="M 76 168.2 L 94 172.0 L 76 176.2 M 94 172.0 C 101.5 169.8 109.5 170.8 112.5 172.3 C 109.5 173.8 101.5 174.8 94 172.8"
                fill="none"
                stroke="#fde047"
                strokeWidth="1.4"
                strokeDasharray="2 1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="94" cy="172.4" r="1.5" fill="#47FFFF" />
            </g>
          </g>

          {/* ================================================================
              4. HORIZONTAL 2D OVERHEAD SYNTHETIC APERTURE PLANE & VERTICAL FMCW WAVES
              ================================================================ */}
          {/* Subtle Vertical Alignment Guides showing Nadir Incidence (Aperture Plane -> Box Top Lid) */}
          <line x1="70" y1="126" x2="63" y2="168" stroke="rgba(71, 255, 255, 0.14)" strokeWidth="0.6" strokeDasharray="2 2" />
          <line x1="116" y1="126" x2="123" y2="168" stroke="rgba(71, 255, 255, 0.14)" strokeWidth="0.6" strokeDasharray="2 2" />

          {/* Perspective Horizontal 2D Synthetic Aperture Plane Frame (parallel to tabletop!) */}
          <polygon
            points="72,113 114,113 119,128 67,128"
            fill="rgba(56, 189, 248, 0.06)"
            stroke="rgba(71, 255, 255, 0.24)"
            strokeWidth="0.7"
          />

          {/* 3-Row S-Pattern Horizontal Synthetic Aperture Trajectory */}
          <polyline
            points="74,115 112,115 114,120.5 72,120.5 70,126 116,126"
            fill="none"
            stroke="rgba(71, 255, 255, 0.45)"
            strokeWidth="1.05"
            strokeDasharray="2.5 2"
            strokeLinejoin="round"
          />
          {SAR_WAYPOINTS.map((wp, idx) => (
            <circle
              key={idx}
              ref={(el) => {
                apertureDotsRef.current[idx] = el;
              }}
              cx={wp.x}
              cy={wp.y}
              r="1.4"
              fill="#47FFFF"
              opacity="0.25"
            />
          ))}

          {/* Vertically Downward Incident FMCW Chirp Arcs (↓ from Radar straight down into Box!) */}
          <g fill="none" stroke="#47FFFF" strokeWidth="1.25" strokeLinecap="round">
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

          {/* Vertically Upward Backscattered Echo Arcs (↑ from concealed target back to Radar!) */}
          <g fill="none" stroke="#fde047" strokeWidth="1.0" strokeDasharray="2.2 1.8" strokeLinecap="round">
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
              5. RIGHT-MOUNTED RAINBOW ROBOTICS RB5-850B 6-DOF COBOT
                 + OVERHEAD CANTILEVER BRACKET + DOWNWARD-LOOKING TI mmWave RADAR!
                 (Exact hardware layout from IRS Lab's research_3.png photo!)
              ================================================================ */}
          <g>
            {/* Cobot Base Shadow on Right Side of Tabletop */}
            <ellipse cx="162" cy="193" rx="16" ry="3.8" fill="rgba(2, 6, 23, 0.58)" />

            {/* Flared Silver Bell Pedestal & Black Torque Ring (Authentic RB5-850B Base) */}
            <path
              d="M 150 192 L 153 182 L 171 182 L 174 192 Z"
              fill="#cbd5e1"
              stroke="#64748b"
              strokeWidth="0.75"
              strokeLinejoin="round"
            />
            <rect x="153" y="179.5" width="18" height="2.8" fill="#0f172a" />
            {/* White Shoulder Turret Housing */}
            <rect
              x="154"
              y="163.5"
              width="16"
              height="16"
              rx="4"
              fill="#e2e8f0"
              stroke="#64748b"
              strokeWidth="0.8"
            />

            {/* Link 1: Vertical Dark-Graphite Cylindrical Upper Arm + 3 Signature White LEDs */}
            <g ref={upperArmGroupRef} transform="translate(162 169) rotate(-100)">
              <line x1="0" y1="0" x2="56" y2="0" stroke="#1e293b" strokeWidth="9.2" strokeLinecap="round" />
              <line x1="0" y1="0" x2="56" y2="0" stroke="#475569" strokeWidth="7.0" strokeLinecap="round" />
              {/* White Cobot Joint Collars at Ends */}
              <line x1="0" y1="0" x2="6.5" y2="0" stroke="#e2e8f0" strokeWidth="7.2" strokeLinecap="round" />
              <line x1="49.5" y1="0" x2="56" y2="0" stroke="#e2e8f0" strokeWidth="7.2" strokeLinecap="round" />
              {/* RB5-850B Signature 3-Dot LED Strip along Vertical Upper Arm */}
              <rect x="25" y="-1.3" width="10.5" height="2.6" rx="1.3" fill="#0f172a" />
              <circle cx="27.5" cy="0" r="0.65" fill="#ffffff" />
              <circle cx="30.2" cy="0" r="0.65" fill="#ffffff" />
              <circle cx="32.9" cy="0" r="0.65" fill="#ffffff" />
            </g>

            {/* Shoulder Joint Cap + Glowing Keypoint */}
            <circle cx="162" cy="169" r="5.2" fill="#94a3b8" stroke="#1e293b" strokeWidth="0.85" />
            <circle cx="162" cy="169" r="2.1" fill="#1791FF" />
            <circle cx="162" cy="169" r="0.95" fill="#ffffff" />

            {/* Link 2: Overhead Horizontal Forearm reaching out over the Box */}
            <g ref={forearmGroupRef} transform="translate(152 114) rotate(-169)">
              <line x1="0" y1="0" x2="60" y2="0" stroke="#1e293b" strokeWidth="8.0" strokeLinecap="round" />
              <line x1="0" y1="0" x2="60" y2="0" stroke="#475569" strokeWidth="5.8" strokeLinecap="round" />
              {/* Protective Black Cable Sleeve Wrap along Forearm (exact match to lab photo!) */}
              <line x1="8" y1="0" x2="29" y2="0" stroke="#0f172a" strokeWidth="7.0" strokeLinecap="round" />
              <line x1="0" y1="0" x2="6" y2="0" stroke="#e2e8f0" strokeWidth="6.0" strokeLinecap="round" />
              <line x1="54" y1="0" x2="60" y2="0" stroke="#e2e8f0" strokeWidth="6.0" strokeLinecap="round" />

              {/* High-Elbow Cobot Joint Cap + Glowing Keypoint */}
              <circle cx="0" cy="0" r="4.8" fill="#94a3b8" stroke="#1e293b" strokeWidth="0.85" />
              <circle cx="0" cy="0" r="2.0" fill="#38bdf8" />
              <circle cx="0" cy="0" r="0.9" fill="#ffffff" />
            </g>

            {/* Downward-Pointing RB5 Wrist + Dual-Sensor White Plate:
                Directly Under Wrist (x=0): Stacked TI mmWave Radar + DCA1000
                Right Cantilever (x=+12): 4 Brass Standoffs + Auxiliary RGB Camera (exact match to research_3.png!) */}
            <g ref={eeGroupRef} transform="translate(93 102.5)">
              {/* 90-Degree Downward RB5-850B Wrist Cylinder + Black Torque Ring */}
              <path
                d="M -4.5 -3.5 L 5 -3.5 L 5 5.8 L -4.5 5.8 Z"
                fill="#cbd5e1"
                stroke="#475569"
                strokeWidth="0.75"
              />
              <line x1="-4.8" y1="4.4" x2="4.8" y2="4.4" stroke="#0f172a" strokeWidth="1.5" />

              {/* White & Black Sensor Cables looping from Radar Stack over Wrist into Forearm */}
              <path d="M 4 -3.2 C -5 -6.5, -10.5 1.5, -6.5 13" fill="none" stroke="#0f172a" strokeWidth="1.25" />
              <path d="M 3 -2.6 C -4.5 -5.2, -9.2 2.5, -5.8 14.5" fill="none" stroke="#e2e8f0" strokeWidth="0.8" />

              {/* White Horizontal Acrylic/3D-Printed Mounting Plate extending Right */}
              <rect
                x="-6.8"
                y="6.2"
                width="22.8"
                height="2.1"
                rx="0.7"
                fill="#f8fafc"
                stroke="#64748b"
                strokeWidth="0.55"
              />

              {/* LEFT / CENTER (Directly Under Wrist, x = 0): Stacked DCA1000 + TI mmWave Radar Cage */}
              <line x1="-4.8" y1="8.3" x2="-4.8" y2="15.8" stroke="#94a3b8" strokeWidth="0.9" />
              <line x1="4.8" y1="8.3" x2="4.8" y2="15.8" stroke="#94a3b8" strokeWidth="0.9" />
              {/* Upper DCA1000 Capture PCB */}
              <rect
                x="-5.8"
                y="11.0"
                width="11.6"
                height="2.6"
                rx="0.6"
                fill="#0f172a"
                stroke="#475569"
                strokeWidth="0.55"
              />
              {/* Lower Crimson TI mmWave Radar PCB facing STRAIGHT DOWN (↓) */}
              <rect
                x="-5.8"
                y="15.0"
                width="11.6"
                height="2.8"
                rx="0.6"
                fill="#dc2626"
                stroke="#fca5a5"
                strokeWidth="0.6"
              />
              {/* Downward-Facing 77GHz Gold MIMO Patch Antenna Array */}
              <line x1="-3.8" y1="18.1" x2="-2.2" y2="18.1" stroke="#fbbf24" strokeWidth="1.2" strokeLinecap="round" />
              <line x1="-0.8" y1="18.1" x2="0.8" y2="18.1" stroke="#fbbf24" strokeWidth="1.2" strokeLinecap="round" />
              <line x1="2.2" y1="18.1" x2="3.8" y2="18.1" stroke="#fbbf24" strokeWidth="1.2" strokeLinecap="round" />
              <circle ref={radarLedRef} cx="0" cy="16.4" r="0.9" fill="#47FFFF" />

              {/* RIGHT CANTILEVER (x = +11.8): Vertical Brass Standoffs + Downward Optical Camera Cube */}
              <line x1="9.8" y1="4.5" x2="9.8" y2="12.2" stroke="#d97706" strokeWidth="0.95" />
              <line x1="11.8" y1="4.5" x2="11.8" y2="12.2" stroke="#fbbf24" strokeWidth="0.95" />
              <line x1="13.8" y1="4.5" x2="13.8" y2="12.2" stroke="#b45309" strokeWidth="0.95" />
              <rect
                x="8.8"
                y="12.2"
                width="6.2"
                height="4.2"
                rx="0.7"
                fill="#0f172a"
                stroke="#475569"
                strokeWidth="0.55"
              />

              {/* Wrist Joint Keypoint */}
              <circle cx="0" cy="0" r="3.3" fill="#94a3b8" stroke="#1e293b" strokeWidth="0.8" />
              <circle cx="0" cy="0" r="1.6" fill="#47FFFF" />
              <circle cx="0" cy="0" r="0.75" fill="#ffffff" />
            </g>
          </g>
        </g>
      </svg>

      {/* Bottom Research Interest Caption in Lab Font */}
      <div className="sar-kp-research-caption">
        <span className="sar-kp-ri-label">Research Interest :</span>{' '}
        <span className="sar-kp-ri-value">Robotic mmWave SAR, SAR Super-Resolution</span>
      </div>

      <style>{`
        .sar-kp-overlay {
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
          animation: sarOverlayEnter 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        .sar-kp-overlay.is-closing {
          animation: sarOverlayExit 0.32s cubic-bezier(0.4, 0, 0.2, 1) forwards;
        }

        @keyframes sarOverlayEnter {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes sarOverlayExit {
          from {
            opacity: 1;
          }
          to {
            opacity: 0;
          }
        }

        .sar-kp-svg {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          display: block;
        }

        .sar-kp-research-caption {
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
          font-size: clamp(9.5px, 0.85vw, 11px);
          line-height: 1.32;
          letter-spacing: -0.015em;
          color: #ffffff;
          animation: sarCaptionSlideUp 0.36s cubic-bezier(0.16, 1, 0.3, 1) 0.1s both;
        }

        .sar-kp-ri-label {
          display: inline-block;
          font-weight: 600;
          color: #60a5fa;
        }

        .sar-kp-ri-value {
          display: inline-block;
          font-weight: 700;
          color: #ffffff;
        }

        @keyframes sarCaptionSlideUp {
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
          .sar-kp-research-caption {
            padding: 4px 3px 5px;
            font-size: 7.8px;
            line-height: 1.22;
          }

          .sar-kp-ri-label,
          .sar-kp-ri-value {
            display: inline;
          }
        }
      `}</style>
    </div>
  );
};
