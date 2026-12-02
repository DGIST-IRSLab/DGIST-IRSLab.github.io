import React, { useEffect, useId, useRef } from 'react';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (t: number) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};

// Sparse projected 3D mmWave radar pillars in camera image coordinates (x, yTop, yBot)
const RADAR_PILLARS = [
  // Near Car (~12m, right lane around x=128, y=97..121)
  { x: 118, yTop: 101, yBot: 119, color: '#fde047', ph: 0.2 },
  { x: 128, yTop: 97, yBot: 120, color: '#fef08a', ph: 1.1 },
  { x: 138, yTop: 101, yBot: 119, color: '#fb923c', ph: 2.0 },
  // Mid Car (~26m, left lane around x=64, y=81..97)
  { x: 59, yTop: 83, yBot: 96, color: '#fb923c', ph: 2.9 },
  { x: 69, yTop: 82, yBot: 96, color: '#f472b6', ph: 3.8 },
  // Far Car (~52m, center lane around x=96, y=66..75)
  { x: 96, yTop: 66, yBot: 75, color: '#c084fc', ph: 4.7 },
  // Roadside streetlamp poles / guardrail returns
  { x: 38, yTop: 72, yBot: 95, color: '#e879f9', ph: 1.6 },
  { x: 154, yTop: 74, yBot: 97, color: '#e879f9', ph: 3.3 },
];

// Subtle adverse-weather night rain streaks on the RGB input side
const RAIN_STREAKS = [
  { x1: 32, y1: 24, x2: 27, y2: 39 },
  { x1: 58, y1: 22, x2: 53, y2: 37 },
  { x1: 86, y1: 28, x2: 81, y2: 43 },
  { x1: 118, y1: 23, x2: 113, y2: 38 },
  { x1: 148, y1: 27, x2: 143, y2: 42 },
  { x1: 45, y1: 48, x2: 40, y2: 63 },
  { x1: 106, y1: 46, x2: 101, y2: 61 },
  { x1: 138, y1: 50, x2: 133, y2: 65 },
  { x1: 34, y1: 104, x2: 29, y2: 120 },
  { x1: 88, y1: 98, x2: 83, y2: 114 },
];

interface RadarFusionDepthStageProps {
  isClosing: boolean;
}

export const RadarFusionDepthStage: React.FC<RadarFusionDepthStageProps> = ({ isClosing }) => {
  const uid = useId().replace(/:/g, '');
  const glowId = `rfd-glow-${uid}`;
  const rgbClipId = `rfd-rgb-clip-${uid}`;
  const depthClipId = `rfd-depth-clip-${uid}`;
  const depthRoadGradId = `rfd-depth-road-${uid}`;
  const depthSkyGradId = `rfd-depth-sky-${uid}`;
  const depthBarGradId = `rfd-depth-bar-${uid}`;
  const nearCarGradId = `rfd-near-car-${uid}`;
  const midCarGradId = `rfd-mid-car-${uid}`;
  const hoodGradId = `rfd-hood-${uid}`;

  const sceneGroupRef = useRef<SVGGElement>(null);

  // Split-screen before/after clip rects & sweeping Fusion Curtain
  const rgbClipRectRef = useRef<SVGRectElement>(null);
  const depthClipRectRef = useRef<SVGRectElement>(null);
  const splitLineRef = useRef<SVGLineElement>(null);
  const splitHandleRef = useRef<SVGGElement>(null);
  const fusionProjectorBeamRef = useRef<SVGPolygonElement>(null);
  const fusionLinkLineRef = useRef<SVGLineElement>(null);

  // Perspective scrolling road dashes (both RGB & Depth layers)
  const rgbLaneLRef = useRef<SVGLineElement>(null);
  const rgbLaneRRef = useRef<SVGLineElement>(null);
  const depthLaneLRef = useRef<SVGLineElement>(null);
  const depthLaneRRef = useRef<SVGLineElement>(null);

  // Subtle vehicle motion refs & radar pillar twinkle refs
  const rgbNearCarRef = useRef<SVGGElement>(null);
  const depthNearCarRef = useRef<SVGGElement>(null);
  const rgbMidCarRef = useRef<SVGGElement>(null);
  const depthMidCarRef = useRef<SVGGElement>(null);
  const pillarDotRefs = useRef<(SVGCircleElement | null)[]>([]);

  // Bottom Multimodal Sensor-to-Fusion pulses (Camera + 4D Radar + LiDAR 'X')
  const camPulseDotRef = useRef<SVGCircleElement>(null);
  const radPulseDotRef = useRef<SVGCircleElement>(null);
  const lidPulseDotRef = useRef<SVGCircleElement>(null);
  const radarWave1Ref = useRef<SVGPathElement>(null);
  const radarWave2Ref = useRef<SVGPathElement>(null);

  useEffect(() => {
    let rafId = 0;
    const tStart = performance.now();

    const viewLeft = 20;
    const viewRight = 170;
    const viewW = viewRight - viewLeft; // 150px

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
          `translate(100 118) scale(${popScale.toFixed(3)}) translate(-100 -118)`
        );
      }

      // 1. Dynamic Before/After Radar+X -> Dense Metric Depth Curtain!
      // Left = Night/Rain RGB + Sparse Projected 3D Radar Pillars
      // Right = Dense Edge-Preserving Metric Depth Map (Magma/Inferno)
      let splitX: number;
      if (elapsed < 0.25) {
        splitX = 160;
      } else if (elapsed < 1.65) {
        const u = smoothstep((elapsed - 0.25) / 1.4);
        splitX = lerp(160, 42, u);
      } else {
        // Sweeps smoothly across both Mid Car (x=64) and Near Car (x=128)
        const osc = 0.5 - 0.5 * Math.cos((elapsed - 1.65) * 2.05);
        splitX = lerp(42, 146, osc);
      }

      const leftW = clamp(splitX - viewLeft, 0, viewW);
      const rightW = clamp(viewRight - splitX, 0, viewW);

      if (rgbClipRectRef.current) {
        rgbClipRectRef.current.setAttribute('width', leftW.toFixed(1));
      }
      if (depthClipRectRef.current) {
        depthClipRectRef.current.setAttribute('x', splitX.toFixed(1));
        depthClipRectRef.current.setAttribute('width', rightW.toFixed(1));
      }
      if (splitLineRef.current) {
        splitLineRef.current.setAttribute('x1', splitX.toFixed(1));
        splitLineRef.current.setAttribute('x2', splitX.toFixed(1));
      }
      if (splitHandleRef.current) {
        splitHandleRef.current.setAttribute('transform', `translate(${splitX.toFixed(1)} 77)`);
      }

      // Dynamic Fusion Projection Beam from Central Fusion Node (100, 155) up to Split Curtain & Depth side
      if (fusionLinkLineRef.current) {
        fusionLinkLineRef.current.setAttribute('x2', splitX.toFixed(1));
      }
      if (fusionProjectorBeamRef.current) {
        fusionProjectorBeamRef.current.setAttribute(
          'points',
          `100,155 ${splitX.toFixed(1)},136 ${viewRight},136`
        );
      }

      // 2. Perspective Road Scrolling & Subtle Vehicle Driving Dynamics
      const dashOffset = ((elapsed * 36) % 14).toFixed(1);
      [
        rgbLaneLRef.current,
        rgbLaneRRef.current,
        depthLaneLRef.current,
        depthLaneRRef.current,
      ].forEach((el) => {
        if (el) el.setAttribute('stroke-dashoffset', dashOffset);
      });

      const nearBobY = Math.sin(elapsed * 3.4) * 1.1;
      const midBobY = Math.cos(elapsed * 2.8) * 0.85;
      if (rgbNearCarRef.current) {
        rgbNearCarRef.current.setAttribute('transform', `translate(128 ${(110 + nearBobY).toFixed(2)})`);
      }
      if (depthNearCarRef.current) {
        depthNearCarRef.current.setAttribute('transform', `translate(128 ${(110 + nearBobY).toFixed(2)})`);
      }
      if (rgbMidCarRef.current) {
        rgbMidCarRef.current.setAttribute('transform', `translate(64 ${(90 + midBobY).toFixed(2)})`);
      }
      if (depthMidCarRef.current) {
        depthMidCarRef.current.setAttribute('transform', `translate(64 ${(90 + midBobY).toFixed(2)})`);
      }

      // Twinkle sparse projected 3D radar return dots
      RADAR_PILLARS.forEach((p, idx) => {
        const dot = pillarDotRefs.current[idx];
        if (!dot) return;
        const tw = 0.5 + 0.5 * Math.sin(elapsed * 7.2 + p.ph);
        dot.setAttribute('opacity', (0.55 + 0.45 * tw).toFixed(2));
      });

      // 3. Bottom Multimodal Sensor Pulses: Camera (46, 178), Radar (100, 180), LiDAR X (154, 178) -> Fusion Core (100, 155)
      const uCam = (elapsed * 1.65) % 1;
      const uRad = (elapsed * 1.65 + 0.33) % 1;
      const uLid = (elapsed * 1.65 + 0.66) % 1;
      if (camPulseDotRef.current) {
        camPulseDotRef.current.setAttribute('cx', lerp(53, 95, uCam).toFixed(1));
        camPulseDotRef.current.setAttribute('cy', lerp(176, 157, uCam).toFixed(1));
      }
      if (radPulseDotRef.current) {
        radPulseDotRef.current.setAttribute('cx', '100');
        radPulseDotRef.current.setAttribute('cy', lerp(174, 161, uRad).toFixed(1));
      }
      if (lidPulseDotRef.current) {
        lidPulseDotRef.current.setAttribute('cx', lerp(147, 105, uLid).toFixed(1));
        lidPulseDotRef.current.setAttribute('cy', lerp(176, 157, uLid).toFixed(1));
      }

      // Pulsing mini FMCW radar wave arcs on center 4D Radar sensor
      const wPhase = (elapsed * 2.4) % 1;
      if (radarWave1Ref.current) {
        radarWave1Ref.current.setAttribute('opacity', (0.85 * (1 - wPhase * 0.6)).toFixed(2));
      }
      if (radarWave2Ref.current) {
        const wPhase2 = (wPhase + 0.5) % 1;
        radarWave2Ref.current.setAttribute('opacity', (0.75 * (1 - wPhase2 * 0.6)).toFixed(2));
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div
      className={`rfd-kp-overlay ${isClosing ? 'is-closing' : ''}`}
      aria-label="Jaeryong Lee Radar+X Multimodal Fusion and Autonomous Driving Depth Estimation"
      role="status"
    >
      <svg
        viewBox="0 0 200 250"
        preserveAspectRatio="xMidYMid meet"
        className="rfd-kp-svg"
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

          <clipPath id={rgbClipId}>
            <rect ref={rgbClipRectRef} x="20" y="18" width="60" height="118" />
          </clipPath>

          <clipPath id={depthClipId}>
            <rect ref={depthClipRectRef} x="80" y="18" width="90" height="118" />
          </clipPath>

          {/* Iconic Magma / Plasma Metric Depth Map Colormap Gradients (Far = Deep Violet, Near = Bright Gold) */}
          <linearGradient id={depthSkyGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0f0728" />
            <stop offset="100%" stopColor="#2e1065" />
          </linearGradient>

          <linearGradient id={depthRoadGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b0764" />
            <stop offset="30%" stopColor="#9333ea" />
            <stop offset="64%" stopColor="#ec4899" />
            <stop offset="86%" stopColor="#f97316" />
            <stop offset="100%" stopColor="#facc15" />
          </linearGradient>

          <linearGradient id={depthBarGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="28%" stopColor="#f97316" />
            <stop offset="56%" stopColor="#ec4899" />
            <stop offset="82%" stopColor="#7e22ce" />
            <stop offset="100%" stopColor="#1e1b4b" />
          </linearGradient>

          <linearGradient id={nearCarGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f59e0b" />
            <stop offset="48%" stopColor="#fde047" />
            <stop offset="100%" stopColor="#fef08a" />
          </linearGradient>

          <linearGradient id={midCarGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e11d48" />
            <stop offset="50%" stopColor="#fb7185" />
            <stop offset="100%" stopColor="#fb923c" />
          </linearGradient>

          <linearGradient id={hoodGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1e3a8a" />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>
        </defs>

        <g ref={sceneGroupRef}>
          {/* ================================================================
              1. UPPER PANORAMIC DRIVING VIEWPORT:
                 LEFT = ADVERSE NIGHT/RAIN RGB + SPARSE RADAR PILLARS
                 RIGHT = DENSE METRIC DEPTH MAP (MAGMA/INFERNO COLORMAP)
              ================================================================ */}
          {/* Outer Viewport Bezel */}
          <rect
            x="16"
            y="14"
            width="168"
            height="126"
            rx="5"
            fill="rgba(8, 13, 24, 0.92)"
            stroke="rgba(71, 255, 255, 0.36)"
            strokeWidth="1"
          />

          {/* Metric Depth Colorbar on Right Bezel (Top = Near Gold, Bottom = Far Violet) */}
          <rect
            x="174"
            y="18"
            width="5.5"
            height="118"
            rx="1.8"
            fill={`url(#${depthBarGradId})`}
            stroke="rgba(148, 163, 184, 0.38)"
            strokeWidth="0.5"
          />
          {/* Subtle metric ticks along colorbar */}
          <line x1="173" y1="42" x2="175" y2="42" stroke="#cbd5e1" strokeWidth="0.5" />
          <line x1="173" y1="77" x2="175" y2="77" stroke="#cbd5e1" strokeWidth="0.5" />
          <line x1="173" y1="112" x2="175" y2="112" stroke="#cbd5e1" strokeWidth="0.5" />

          {/* ---------------- LAYER A: LOW-LIGHT NIGHT RGB + SPARSE RADAR PILLARS ---------------- */}
          <g clipPath={`url(#${rgbClipId})`}>
            {/* Night Sky */}
            <rect x="20" y="18" width="150" height="44" fill="#09101f" />
            {/* Distant Horizon City/Building Blocks */}
            <polygon points="20,62 20,50 36,50 36,44 52,44 52,54 76,54 76,62" fill="#131e33" />
            <polygon points="114,62 114,52 132,52 132,43 150,43 150,51 170,51 170,62" fill="#131e33" />

            {/* Low-Contrast Dark Asphalt Perspective Highway */}
            <rect x="20" y="62" width="150" height="74" fill="#111827" />
            <polygon points="82,62 108,62 170,136 20,136" fill="#182234" />

            {/* Road Edges & Scrolling Perspective Lane Dividers */}
            <line x1="82" y1="62" x2="20" y2="136" stroke="rgba(148, 163, 184, 0.35)" strokeWidth="1.1" />
            <line x1="108" y1="62" x2="170" y2="136" stroke="rgba(148, 163, 184, 0.35)" strokeWidth="1.1" />
            <line
              ref={rgbLaneLRef}
              x1="90"
              y1="62"
              x2="66"
              y2="136"
              stroke="rgba(148, 163, 184, 0.28)"
              strokeWidth="1"
              strokeDasharray="6 8"
            />
            <line
              ref={rgbLaneRRef}
              x1="100"
              y1="62"
              x2="124"
              y2="136"
              stroke="rgba(148, 163, 184, 0.28)"
              strokeWidth="1"
              strokeDasharray="6 8"
            />

            {/* Highway Overhanging Streetlamps (Dim in Night RGB) */}
            <path d="M 38 96 L 38 71 L 46 69" fill="none" stroke="#334155" strokeWidth="1.3" strokeLinecap="round" />
            <path d="M 154 98 L 154 73 L 146 71" fill="none" stroke="#334155" strokeWidth="1.3" strokeLinecap="round" />

            {/* Far Car (~52m, Dim Silhouette) */}
            <g transform="translate(96 70)">
              <rect x="-5.5" y="-3.8" width="11" height="7.5" rx="1.6" fill="#263349" stroke="#475569" strokeWidth="0.5" />
              <rect x="-4.8" y="3.2" width="2.2" height="1.6" rx="0.4" fill="#090d16" />
              <rect x="2.6" y="3.2" width="2.2" height="1.6" rx="0.4" fill="#090d16" />
              <rect x="-4.5" y="0.6" width="2.3" height="1.1" fill="#ef4444" opacity="0.75" />
              <rect x="2.2" y="0.6" width="2.3" height="1.1" fill="#ef4444" opacity="0.75" />
            </g>

            {/* Mid Car (~26m, Left Lane, Dim Night Silhouette with Tires & Mirrors) */}
            <g ref={rgbMidCarRef} transform="translate(64 90)">
              {/* Tires */}
              <rect x="-9.2" y="5.8" width="3.4" height="3.2" rx="0.7" fill="#090d16" />
              <rect x="5.8" y="5.8" width="3.4" height="3.2" rx="0.7" fill="#090d16" />
              {/* Side mirrors */}
              <rect x="-11.2" y="-1.6" width="2.0" height="1.3" rx="0.5" fill="#334155" />
              <rect x="9.2" y="-1.6" width="2.0" height="1.3" rx="0.5" fill="#334155" />
              {/* Body + Cabin */}
              <path
                d="M -10 6.5 L -9.5 -1 L -6.5 -6.2 L 6.5 -6.2 L 9.5 -1 L 10 6.5 Z"
                fill="#243247"
                stroke="#475569"
                strokeWidth="0.65"
              />
              <polygon points="-5.8,-5.0 5.8,-5.0 7.4,-1 -7.4,-1" fill="#0f172a" />
              <rect x="-8.6" y="1.0" width="3.8" height="1.8" rx="0.5" fill="#ef4444" opacity="0.85" />
              <rect x="4.8" y="1.0" width="3.8" height="1.8" rx="0.5" fill="#ef4444" opacity="0.85" />
            </g>

            {/* Near Car (~12m, Right Lane, Dim Night Silhouette with Tires, Mirrors & Taillight Glare) */}
            <g ref={rgbNearCarRef} transform="translate(128 110)">
              {/* Tires */}
              <rect x="-13.8" y="8.8" width="4.8" height="4.5" rx="0.9" fill="#090d16" />
              <rect x="9.0" y="8.8" width="4.8" height="4.5" rx="0.9" fill="#090d16" />
              {/* Side mirrors */}
              <rect x="-16.8" y="-2.2" width="2.6" height="1.8" rx="0.6" fill="#334155" />
              <rect x="14.2" y="-2.2" width="2.6" height="1.8" rx="0.6" fill="#334155" />
              {/* Body + Cabin */}
              <path
                d="M -15 9.8 L -14.2 -1.5 L -10 -9.8 L 10 -9.8 L 14.2 -1.5 L 15 9.8 Z"
                fill="#29384f"
                stroke="#64748b"
                strokeWidth="0.75"
              />
              <polygon points="-8.8,-8.0 8.8,-8.0 11.6,-1.5 -11.6,-1.5" fill="#0f172a" />
              <rect x="-13.2" y="1.6" width="5.5" height="2.4" rx="0.7" fill="#f43f5e" />
              <rect x="7.7" y="1.6" width="5.5" height="2.4" rx="0.7" fill="#f43f5e" />
            </g>

            {/* Adverse Weather Night Rain Streaks */}
            <g stroke="rgba(148, 163, 184, 0.20)" strokeWidth="0.75" strokeLinecap="round">
              {RAIN_STREAKS.map((r, i) => (
                <line key={i} x1={r.x1} y1={r.y1} x2={r.x2} y2={r.y2} />
              ))}
            </g>

            {/* Sparse Projected 3D mmWave Radar Pillars & Point Cloud Returns (nuScenes style!) */}
            <g>
              {RADAR_PILLARS.map((p, idx) => (
                <g key={idx}>
                  <line
                    x1={p.x}
                    y1={p.yTop}
                    x2={p.x}
                    y2={p.yBot}
                    stroke={p.color}
                    strokeWidth="1.25"
                    opacity="0.85"
                  />
                  <circle
                    ref={(el) => {
                      pillarDotRefs.current[idx] = el;
                    }}
                    cx={p.x}
                    cy={p.yTop}
                    r="1.9"
                    fill={p.color}
                    stroke="#ffffff"
                    strokeWidth="0.45"
                  />
                </g>
              ))}
            </g>
          </g>

          {/* ---------------- LAYER B: FUSED DENSE METRIC DEPTH MAP (MAGMA/PLASMA) ---------------- */}
          <g clipPath={`url(#${depthClipId})`}>
            {/* Far Sky Depth (Deep Indigo-Violet) */}
            <rect x="20" y="18" width="150" height="44" fill={`url(#${depthSkyGradId})`} />

            {/* Distant Horizon Buildings at Far Depth (Purple) */}
            <polygon points="20,62 20,50 36,50 36,44 52,44 52,54 76,54 76,62" fill="#3b0764" />
            <polygon points="114,62 114,52 132,52 132,43 150,43 150,51 170,51 170,62" fill="#3b0764" />

            {/* Continuous Dense Ground Plane Depth Gradient (Violet Horizon -> Bright Gold Near) */}
            <rect x="20" y="62" width="150" height="74" fill={`url(#${depthRoadGradId})`} />

            {/* Subtle Geometric Road Boundary Contours in Depth Map */}
            <line x1="82" y1="62" x2="20" y2="136" stroke="rgba(255, 255, 255, 0.26)" strokeWidth="0.8" />
            <line x1="108" y1="62" x2="170" y2="136" stroke="rgba(255, 255, 255, 0.26)" strokeWidth="0.8" />
            <line
              ref={depthLaneLRef}
              x1="90"
              y1="62"
              x2="66"
              y2="136"
              stroke="rgba(255, 255, 255, 0.18)"
              strokeWidth="0.8"
              strokeDasharray="6 8"
            />
            <line
              ref={depthLaneRRef}
              x1="100"
              y1="62"
              x2="124"
              y2="136"
              stroke="rgba(255, 255, 255, 0.18)"
              strokeWidth="0.8"
              strokeDasharray="6 8"
            />

            {/* Highway Overhanging Streetlamps Sharp Depth Discontinuity */}
            <path d="M 38 96 L 38 71 L 46 69" fill="none" stroke="#d946ef" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M 154 98 L 154 73 L 146 71" fill="none" stroke="#d946ef" strokeWidth="1.8" strokeLinecap="round" />

            {/* Far Car (~52m: Crisp Magenta-Violet 3D Metric Depth Silhouette) */}
            <g transform="translate(96 70)">
              <rect x="-4.8" y="3.2" width="2.2" height="1.6" rx="0.4" fill="#a855f7" />
              <rect x="2.6" y="3.2" width="2.2" height="1.6" rx="0.4" fill="#a855f7" />
              <rect
                x="-5.5"
                y="-3.8"
                width="11"
                height="7.5"
                rx="1.6"
                fill="#9333ea"
                stroke="#e9d5ff"
                strokeWidth="0.6"
              />
            </g>

            {/* Mid Car (~26m: Crisp Coral-Orange 3D Metric Depth Silhouette with Cabin Step, Mirrors & Tires!) */}
            <g ref={depthMidCarRef} transform="translate(64 90)">
              <rect x="-9.2" y="5.8" width="3.4" height="3.2" rx="0.7" fill="#fb923c" stroke="#fed7aa" strokeWidth="0.45" />
              <rect x="5.8" y="5.8" width="3.4" height="3.2" rx="0.7" fill="#fb923c" stroke="#fed7aa" strokeWidth="0.45" />
              <rect x="-11.2" y="-1.6" width="2.0" height="1.3" rx="0.5" fill="#f97316" />
              <rect x="9.2" y="-1.6" width="2.0" height="1.3" rx="0.5" fill="#f97316" />
              <path
                d="M -10 6.5 L -9.5 -1 L -6.5 -6.2 L 6.5 -6.2 L 9.5 -1 L 10 6.5 Z"
                fill={`url(#${midCarGradId})`}
                stroke="#ffedd5"
                strokeWidth="0.75"
                strokeLinejoin="round"
              />
              {/* Sloped Rear Windshield Depth Gradient Step */}
              <polygon points="-5.8,-4.9 5.8,-4.9 7.5,-1.0 -7.5,-1.0" fill="rgba(190, 24, 93, 0.38)" />
              <line x1="-9.2" y1="-0.8" x2="9.2" y2="-0.8" stroke="rgba(255, 237, 213, 0.55)" strokeWidth="0.5" />
            </g>

            {/* Near Car (~12m: Razor-Sharp Bright Gold-Yellow 3D Metric Depth Silhouette!) */}
            <g ref={depthNearCarRef} transform="translate(128 110)">
              {/* Tires at 11.8m */}
              <rect x="-13.8" y="8.8" width="4.8" height="4.5" rx="0.9" fill="#fde047" stroke="#fef9c3" strokeWidth="0.55" />
              <rect x="9.0" y="8.8" width="4.8" height="4.5" rx="0.9" fill="#fde047" stroke="#fef9c3" strokeWidth="0.55" />
              {/* Side mirrors */}
              <rect x="-16.8" y="-2.2" width="2.6" height="1.8" rx="0.6" fill="#facc15" stroke="#fef9c3" strokeWidth="0.45" />
              <rect x="14.2" y="-2.2" width="2.6" height="1.8" rx="0.6" fill="#facc15" stroke="#fef9c3" strokeWidth="0.45" />
              {/* Main 3D Vehicle Hull */}
              <path
                d="M -15 9.8 L -14.2 -1.5 L -10 -9.8 L 10 -9.8 L 14.2 -1.5 L 15 9.8 Z"
                fill={`url(#${nearCarGradId})`}
                stroke="#fefce8"
                strokeWidth="0.95"
                strokeLinejoin="round"
              />
              {/* Upper Cabin Greenhouse (slightly further metric depth ~13.4m vs rear bumper ~11.6m) */}
              <polygon points="-8.8,-8.0 8.8,-8.0 11.6,-1.5 -11.6,-1.5" fill="rgba(217, 119, 6, 0.34)" />
              {/* Crisp Trunk-to-Windshield & Rear Bumper Depth Creases */}
              <line x1="-13.8" y1="-1.3" x2="13.8" y2="-1.3" stroke="rgba(254, 252, 232, 0.7)" strokeWidth="0.6" />
              <line x1="-14.4" y1="5.2" x2="14.4" y2="5.2" stroke="rgba(254, 252, 232, 0.55)" strokeWidth="0.55" />
            </g>
          </g>

          {/* ---------------- SWEEPING MULTIMODAL FUSION SCAN CURTAIN ---------------- */}
          <line
            ref={splitLineRef}
            x1="80"
            y1="18"
            x2="80"
            y2="136"
            stroke="#47FFFF"
            strokeWidth="1.5"
            filter={`url(#${glowId})`}
          />
          <g ref={splitHandleRef} transform="translate(80 77)">
            <circle cx="0" cy="0" r="4.5" fill="#0f172a" stroke="#47FFFF" strokeWidth="1.1" />
            <polyline points="-1.6,-1.6 -2.8,0 -1.6,1.6" fill="none" stroke="#ffffff" strokeWidth="0.8" strokeLinecap="round" />
            <polyline points="1.6,-1.6 2.8,0 1.6,1.6" fill="none" stroke="#ffffff" strokeWidth="0.8" strokeLinecap="round" />
          </g>

          {/* ================================================================
              2. LOWER AUTONOMOUS VEHICLE ROOF RACK:
                 CAMERA (X1) + 4D RADAR + LIDAR (X2) -> MULTIMODAL FUSION CORE
              ================================================================ */}
          {/* Subtle Fusion Projection Fan into Depth Viewport */}
          <polygon
            ref={fusionProjectorBeamRef}
            points="100,155 80,136 170,136"
            fill="rgba(167, 139, 250, 0.14)"
          />
          <line
            ref={fusionLinkLineRef}
            x1="100"
            y1="155"
            x2="80"
            y2="136"
            stroke="#a78bfa"
            strokeWidth="1.2"
            strokeDasharray="2.5 2"
          />

          {/* Autonomous Ego Vehicle Roofline, Side Mirrors & Sensor Rack */}
          {/* Left & Right Ego Side Mirrors */}
          <path d="M 27 195 L 18 192 L 19 197 L 26 199 Z" fill="#1e293b" stroke="rgba(96, 165, 250, 0.5)" strokeWidth="0.75" />
          <path d="M 173 195 L 182 192 L 181 197 L 174 199 Z" fill="#1e293b" stroke="rgba(96, 165, 250, 0.5)" strokeWidth="0.75" />
          {/* Ego Roof / Hood Silhouette */}
          <path
            d="M 22 204 L 31 188 C 46 184, 70 183, 100 183 C 130 183, 154 184, 169 188 L 178 204 Z"
            fill={`url(#${hoodGradId})`}
            stroke="rgba(96, 165, 250, 0.52)"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          {/* Sculpted Ego Roof/Windshield Pillars & Sensor Crossbar */}
          <line x1="42" y1="185" x2="36" y2="203" stroke="rgba(147, 197, 253, 0.28)" strokeWidth="0.85" />
          <line x1="158" y1="185" x2="164" y2="203" stroke="rgba(147, 197, 253, 0.28)" strokeWidth="0.85" />
          <rect x="40" y="181.5" width="120" height="2.4" rx="1.2" fill="#334155" stroke="rgba(148, 163, 184, 0.45)" strokeWidth="0.5" />

          {/* 3-Branch Multimodal Sensor Signal Links -> Center Fusion Core (100, 155) */}
          <line
            x1="53"
            y1="176"
            x2="95"
            y2="157"
            stroke="rgba(96, 165, 250, 0.55)"
            strokeWidth="1.2"
            strokeDasharray="2.5 2"
          />
          <line
            x1="100"
            y1="173"
            x2="100"
            y2="162"
            stroke="rgba(71, 255, 255, 0.65)"
            strokeWidth="1.3"
            strokeDasharray="2 1.8"
          />
          <line
            x1="147"
            y1="176"
            x2="105"
            y2="157"
            stroke="rgba(52, 211, 153, 0.55)"
            strokeWidth="1.2"
            strokeDasharray="2.5 2"
          />
          <circle ref={camPulseDotRef} cx="74" cy="166" r="1.9" fill="#60a5fa" filter={`url(#${glowId})`} />
          <circle ref={radPulseDotRef} cx="100" cy="168" r="2.0" fill="#fde047" filter={`url(#${glowId})`} />
          <circle ref={lidPulseDotRef} cx="126" cy="166" r="1.9" fill="#34d399" filter={`url(#${glowId})`} />

          {/* Left Modality (X1): Automotive RGB Camera Module */}
          <g transform="translate(46 178)">
            <rect x="-7.5" y="-4.8" width="15" height="9.6" rx="2.2" fill="#1e293b" stroke="#93c5fd" strokeWidth="0.8" />
            <circle cx="0" cy="0" r="3.2" fill="#0f172a" stroke="#60a5fa" strokeWidth="0.85" />
            <circle cx="0.9" cy="-0.9" r="0.95" fill="#e0f2fe" />
          </g>

          {/* Center Core Modality: Automotive 4D mmWave Radar Module + Forward Chirp Arcs */}
          <g transform="translate(100 178)">
            <path
              ref={radarWave1Ref}
              d="M -5.5 -6.8 A 8 8 0 0 1 5.5 -6.8"
              fill="none"
              stroke="#47FFFF"
              strokeWidth="1.0"
              strokeLinecap="round"
            />
            <path
              ref={radarWave2Ref}
              d="M -8.2 -9.2 A 11.5 11.5 0 0 1 8.2 -9.2"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="0.85"
              strokeLinecap="round"
            />
            <rect x="-8.5" y="-4.8" width="17" height="9.6" rx="2" fill="#dc2626" stroke="#fca5a5" strokeWidth="0.8" />
            <line x1="-4.8" y1="-2.5" x2="-4.8" y2="2.5" stroke="#fde047" strokeWidth="1.1" strokeLinecap="round" />
            <line x1="0" y1="-2.5" x2="0" y2="2.5" stroke="#fde047" strokeWidth="1.1" strokeLinecap="round" />
            <line x1="4.8" y1="-2.5" x2="4.8" y2="2.5" stroke="#fde047" strokeWidth="1.1" strokeLinecap="round" />
            <circle cx="0" cy="0" r="2.0" fill="#47FFFF" />
            <circle cx="0" cy="0" r="0.85" fill="#ffffff" />
          </g>

          {/* Right Modality (X2): Spinning 3D LiDAR / Auxiliary Sensor Puck */}
          <g transform="translate(154 178)">
            {/* Cylindrical LiDAR Puck */}
            <rect x="-7" y="-4.8" width="14" height="9.6" rx="2" fill="#0f172a" stroke="#6ee7b7" strokeWidth="0.8" />
            <rect x="-7" y="-1.8" width="14" height="3.6" fill="#064e3b" />
            <line x1="-5.2" y1="-0.6" x2="5.2" y2="-0.6" stroke="#34d399" strokeWidth="0.85" strokeDasharray="2 1.2" />
            <line x1="-5.2" y1="0.9" x2="5.2" y2="0.9" stroke="#47FFFF" strokeWidth="0.75" strokeDasharray="1.6 1.4" />
            <ellipse cx="0" cy="-4.8" rx="6.8" ry="1.3" fill="#1e293b" stroke="#6ee7b7" strokeWidth="0.65" />
          </g>

          {/* Center: Diffusion / Multimodal Fusion Transformer Core */}
          <g transform="translate(100 155)" filter={`url(#${glowId})`}>
            <polygon
              points="0,-7.5 6.8,-3.8 6.8,3.8 0,7.5 -6.8,3.8 -6.8,-3.8"
              fill="#1e1b4b"
              stroke="#a78bfa"
              strokeWidth="1.25"
            />
            <circle cx="0" cy="0" r="2.9" fill="#47FFFF" />
            <circle cx="0" cy="0" r="1.2" fill="#ffffff" />
          </g>
        </g>
      </svg>

      {/* Bottom Research Interest Caption in Lab Font */}
      <div className="rfd-kp-research-caption">
        <span className="rfd-kp-ri-label">Research Interest :</span>{' '}
        <span className="rfd-kp-ri-value">Radar+X Multimodal Fusion, Depth Estimation</span>
      </div>

      <style>{`
        .rfd-kp-overlay {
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
          animation: rfdOverlayEnter 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        .rfd-kp-overlay.is-closing {
          animation: rfdOverlayExit 0.32s cubic-bezier(0.4, 0, 0.2, 1) forwards;
        }

        @keyframes rfdOverlayEnter {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes rfdOverlayExit {
          from {
            opacity: 1;
          }
          to {
            opacity: 0;
          }
        }

        .rfd-kp-svg {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          display: block;
        }

        .rfd-kp-research-caption {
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
          animation: rfdCaptionSlideUp 0.36s cubic-bezier(0.16, 1, 0.3, 1) 0.1s both;
        }

        .rfd-kp-ri-label {
          display: inline-block;
          font-weight: 600;
          color: #60a5fa;
        }

        .rfd-kp-ri-value {
          display: inline-block;
          font-weight: 700;
          color: #ffffff;
        }

        @keyframes rfdCaptionSlideUp {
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
          .rfd-kp-research-caption {
            padding: 4px 3px 5px;
            font-size: 7.5px;
            line-height: 1.22;
          }

          .rfd-kp-ri-label,
          .rfd-kp-ri-value {
            display: inline;
          }
        }
      `}</style>
    </div>
  );
};
