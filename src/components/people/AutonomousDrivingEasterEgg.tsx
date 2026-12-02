import React, { useEffect, useId, useRef } from 'react';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (t: number) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};

interface RadarClusterOffset {
  dx: number;
  dy: number;
  ph: number;
}

// Realistic L-shaped automotive mmWave radar reflections on rear bumper & side flank
const LEAD_CAR_CLUSTER: RadarClusterOffset[] = [
  { dx: -7.5, dy: 18.5, ph: 0.2 },
  { dx: -2.5, dy: 19.2, ph: 1.1 },
  { dx: 3.0, dy: 19.0, ph: 2.0 },
  { dx: 7.5, dy: 18.2, ph: 2.9 },
  { dx: -9.5, dy: 11.0, ph: 3.8 },
  { dx: -9.8, dy: 2.5, ph: 4.7 },
  { dx: -9.2, dy: -7.0, ph: 5.5 },
];

const RIGHT_CAR_CLUSTER: RadarClusterOffset[] = [
  { dx: -7.0, dy: 18.0, ph: 0.7 },
  { dx: 0.5, dy: 18.8, ph: 1.9 },
  { dx: 6.8, dy: 18.0, ph: 3.2 },
  { dx: -9.4, dy: 8.5, ph: 4.4 },
  { dx: -9.4, dy: -3.5, ph: 5.6 },
];

interface AutonomousDrivingStageProps {
  isClosing: boolean;
}

export const AutonomousDrivingStage: React.FC<AutonomousDrivingStageProps> = ({ isClosing }) => {
  const uid = useId().replace(/:/g, '');
  const glowId = `ad-glow-${uid}`;
  const roadGradId = `ad-road-${uid}`;
  const fovGradId = `ad-fov-${uid}`;
  const egoBodyGradId = `ad-ego-body-${uid}`;
  const trafficBodyGradId = `ad-traffic-body-${uid}`;

  const sceneGroupRef = useRef<SVGGElement>(null);
  const laneLeftDashRef = useRef<SVGLineElement>(null);
  const laneRightDashRef = useRef<SVGLineElement>(null);
  const shoulderLeftDashRef = useRef<SVGLineElement>(null);
  const shoulderRightDashRef = useRef<SVGLineElement>(null);

  // Planned trajectory & ego vehicle refs
  const trajGlowPathRef = useRef<SVGPathElement>(null);
  const trajCorePathRef = useRef<SVGPathElement>(null);
  const egoGroupRef = useRef<SVGGElement>(null);
  const chirpRefs = useRef<(SVGPathElement | null)[]>([]);
  const blinkerFrontLRef = useRef<SVGCircleElement>(null);
  const blinkerRearLRef = useRef<SVGCircleElement>(null);

  // Traffic cars & BEV Radar Detection Bounding Boxes
  const leadCarGroupRef = useRef<SVGGElement>(null);
  const leadBboxGroupRef = useRef<SVGGElement>(null);
  const leadClusterRefs = useRef<(SVGCircleElement | null)[]>([]);

  const rightCarGroupRef = useRef<SVGGElement>(null);
  const rightBboxGroupRef = useRef<SVGGElement>(null);
  const rightClusterRefs = useRef<(SVGCircleElement | null)[]>([]);

  useEffect(() => {
    let rafId = 0;
    const tStart = performance.now();

    const laneCenterX = 100;
    const laneLeftX = 52;
    const laneRightX = 148;

    const renderFrame = (now: number) => {
      const elapsed = (now - tStart) * 0.001;

      // Elastic "뾰로롱" pop-in
      const entryP = clamp(elapsed / 0.38, 0, 1);
      const popScale =
        entryP < 1
          ? 0.86 + 0.14 * (1 - Math.pow(1 - entryP, 3)) + Math.sin(entryP * Math.PI) * 0.03
          : 1;

      if (sceneGroupRef.current) {
        sceneGroupRef.current.setAttribute(
          'transform',
          `translate(100 115) scale(${popScale.toFixed(3)}) translate(-100 -115)`
        );
      }

      // 1. Scrolling highway lane markings (simulated forward highway speed)
      const scrollOffset = -(elapsed * 118) % 22;
      [
        laneLeftDashRef.current,
        laneRightDashRef.current,
        shoulderLeftDashRef.current,
        shoulderRightDashRef.current,
      ].forEach((el) => {
        if (el) el.setAttribute('stroke-dashoffset', scrollOffset.toFixed(1));
      });

      // 2. Choreographed Autonomous Overtake Timeline:
      // 0.00s - 0.95s: Ego cruises in Center Lane, radar locks onto slower Lead Car & Right Car
      // 0.85s - 2.65s: Path planner curves into Left Lane, left blinker flashes, Ego smoothly overtakes!
      // 2.65s - 4.80s: Ego cruises ahead in open Left Lane while radar tracks surrounding traffic
      const detectLead = smoothstep((elapsed - 0.25) / 0.35);
      const detectRight = smoothstep((elapsed - 0.38) / 0.35);
      const planShift = smoothstep((elapsed - 0.72) / 0.45);
      const laneChange = smoothstep((elapsed - 0.95) / 1.55);
      const passProgress = smoothstep((elapsed - 1.05) / 2.25);

      // Smooth bicycle-model heading angle derived from lateral velocity dx/dt
      // Derivative of smoothstep(u) = 6u(1-u)
      const uLC = clamp((elapsed - 0.95) / 1.55, 0, 1);
      const lateralVelFactor = 6 * uLC * (1 - uLC); // peaks at 1.5 at midpoint
      const egoHeadingDeg = -11.5 * lateralVelFactor; // negative = steering left

      const egoX = lerp(laneCenterX, laneLeftX, laneChange);
      const egoY = lerp(164, 104, passProgress);

      // Slower Lead Car in Center Lane (drops behind relatively as Ego overtakes)
      const leadX = laneCenterX;
      const leadY = lerp(68, 162, smoothstep(elapsed / 4.2));

      // Right Lane Traffic Car
      const rightX = laneRightX;
      const rightY = lerp(46, 126, smoothstep(elapsed / 4.5));

      // 3. Update Ego Vehicle Transform & Left Turn Signal Blinkers
      if (egoGroupRef.current) {
        egoGroupRef.current.setAttribute(
          'transform',
          `translate(${egoX.toFixed(2)} ${egoY.toFixed(2)}) rotate(${egoHeadingDeg.toFixed(2)})`
        );
      }

      const isChangingLane = elapsed >= 0.78 && elapsed <= 2.55;
      const blinkOn = isChangingLane && Math.sin(elapsed * 19) > 0;
      const blinkOpacity = blinkOn ? '1' : '0.12';
      if (blinkerFrontLRef.current) blinkerFrontLRef.current.setAttribute('opacity', blinkOpacity);
      if (blinkerRearLRef.current) blinkerRearLRef.current.setAttribute('opacity', blinkOpacity);

      // Forward FMCW Radar Chirp Arcs (true concentric circular arcs centered on front bumper radar at 0, -20)
      for (let i = 0; i < 3; i++) {
        const cEl = chirpRefs.current[i];
        if (!cEl) continue;
        const p = (elapsed * 1.25 + i / 3) % 1;
        const r = lerp(12, 68, p);
        const halfAng = 0.48;
        const xL = -Math.sin(halfAng) * r;
        const yArc = -20 - Math.cos(halfAng) * r;
        const xR = Math.sin(halfAng) * r;
        const alpha = Math.sin(p * Math.PI) * 0.82;
        cEl.setAttribute(
          'd',
          `M ${xL.toFixed(1)} ${yArc.toFixed(1)} A ${r.toFixed(1)} ${r.toFixed(
            1
          )} 0 0 1 ${xR.toFixed(1)} ${yArc.toFixed(1)}`
        );
        cEl.setAttribute('opacity', alpha.toFixed(2));
      }

      // 4. Autonomous Planned Trajectory Spline (projects ahead from Ego front bumper)
      const targetLaneX = lerp(laneCenterX, laneLeftX, planShift);
      const startX = egoX;
      const startY = egoY - 18;
      const horizonY = Math.max(18, egoY - 82);
      const midY1 = lerp(startY, horizonY, 0.38);
      const midY2 = lerp(startY, horizonY, 0.68);
      const trajD = `M ${startX.toFixed(1)} ${startY.toFixed(1)} C ${startX.toFixed(
        1
      )} ${midY1.toFixed(1)}, ${targetLaneX.toFixed(1)} ${midY2.toFixed(
        1
      )}, ${targetLaneX.toFixed(1)} ${horizonY.toFixed(1)}`;

      if (trajGlowPathRef.current) trajGlowPathRef.current.setAttribute('d', trajD);
      if (trajCorePathRef.current) {
        trajCorePathRef.current.setAttribute('d', trajD);
        trajCorePathRef.current.setAttribute(
          'stroke-dashoffset',
          (-(elapsed * 42) % 12).toFixed(1)
        );
      }

      // 5. Update Traffic Cars, Radar BEV Bounding Boxes & L-Shaped Point-Cloud Clusters
      if (leadCarGroupRef.current) {
        leadCarGroupRef.current.setAttribute(
          'transform',
          `translate(${leadX.toFixed(1)} ${leadY.toFixed(1)})`
        );
      }
      if (leadBboxGroupRef.current) {
        leadBboxGroupRef.current.setAttribute(
          'transform',
          `translate(${leadX.toFixed(1)} ${leadY.toFixed(1)})`
        );
        leadBboxGroupRef.current.setAttribute('opacity', detectLead.toFixed(2));
      }
      LEAD_CAR_CLUSTER.forEach((pt, idx) => {
        const dot = leadClusterRefs.current[idx];
        if (!dot) return;
        const jx = Math.sin(elapsed * 5.5 + pt.ph) * 0.7;
        const jy = Math.cos(elapsed * 4.8 + pt.ph) * 0.7;
        const tw = (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(elapsed * 7.5 + pt.ph))) * detectLead;
        dot.setAttribute('cx', (leadX + pt.dx + jx).toFixed(1));
        dot.setAttribute('cy', (leadY + pt.dy + jy).toFixed(1));
        dot.setAttribute('opacity', tw.toFixed(2));
      });

      if (rightCarGroupRef.current) {
        rightCarGroupRef.current.setAttribute(
          'transform',
          `translate(${rightX.toFixed(1)} ${rightY.toFixed(1)})`
        );
      }
      if (rightBboxGroupRef.current) {
        rightBboxGroupRef.current.setAttribute(
          'transform',
          `translate(${rightX.toFixed(1)} ${rightY.toFixed(1)})`
        );
        rightBboxGroupRef.current.setAttribute('opacity', (detectRight * 0.88).toFixed(2));
      }
      RIGHT_CAR_CLUSTER.forEach((pt, idx) => {
        const dot = rightClusterRefs.current[idx];
        if (!dot) return;
        const jx = Math.sin(elapsed * 5.2 + pt.ph) * 0.7;
        const jy = Math.cos(elapsed * 4.6 + pt.ph) * 0.7;
        const tw = (0.38 + 0.55 * (0.5 + 0.5 * Math.sin(elapsed * 7.0 + pt.ph))) * detectRight;
        dot.setAttribute('cx', (rightX + pt.dx + jx).toFixed(1));
        dot.setAttribute('cy', (rightY + pt.dy + jy).toFixed(1));
        dot.setAttribute('opacity', tw.toFixed(2));
      });

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div
      className={`ad-kp-overlay ${isClosing ? 'is-closing' : ''}`}
      aria-label="Eunchan Kim Radar Perception and Autonomous Driving animation"
      role="status"
    >
      <svg
        viewBox="0 0 200 250"
        preserveAspectRatio="xMidYMid meet"
        className="ad-kp-svg"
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

          <linearGradient id={roadGradId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(15, 23, 42, 0.85)" />
            <stop offset="50%" stopColor="rgba(22, 33, 52, 0.92)" />
            <stop offset="100%" stopColor="rgba(15, 23, 42, 0.85)" />
          </linearGradient>

          <radialGradient id={fovGradId} cx="50%" cy="100%" r="95%">
            <stop offset="0%" stopColor="#47FFFF" stopOpacity="0.24" />
            <stop offset="60%" stopColor="#1791FF" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#1791FF" stopOpacity="0" />
          </radialGradient>

          <linearGradient id={egoBodyGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#60a5fa" />
            <stop offset="35%" stopColor="#2563eb" />
            <stop offset="100%" stopColor="#1d4ed8" />
          </linearGradient>

          <linearGradient id={trafficBodyGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#94a3b8" />
            <stop offset="50%" stopColor="#64748b" />
            <stop offset="100%" stopColor="#475569" />
          </linearGradient>
        </defs>

        <g ref={sceneGroupRef}>
          {/* ================================================================
              1. BEV 3-LANE AUTONOMOUS HIGHWAY + RADAR COORDINATE GRID
              ================================================================ */}
          {/* Subtle BEV Radar Grid behind highway */}
          <g stroke="rgba(71, 255, 255, 0.08)" strokeWidth="0.7">
            <line x1="0" y1="45" x2="200" y2="45" />
            <line x1="0" y1="90" x2="200" y2="90" />
            <line x1="0" y1="135" x2="200" y2="135" />
            <line x1="0" y1="180" x2="200" y2="180" />
          </g>

          {/* 3-Lane Highway Deck (x = 28..172) */}
          <rect x="28" y="-10" width="144" height="230" fill={`url(#${roadGradId})`} />

          {/* Solid Highway Boundary Lines & Scrolling Guardrail Ticks */}
          <line x1="28" y1="-10" x2="28" y2="220" stroke="rgba(71, 255, 255, 0.36)" strokeWidth="1.5" />
          <line x1="172" y1="-10" x2="172" y2="220" stroke="rgba(71, 255, 255, 0.36)" strokeWidth="1.5" />

          <line
            ref={shoulderLeftDashRef}
            x1="23"
            y1="-10"
            x2="23"
            y2="220"
            stroke="rgba(148, 163, 184, 0.25)"
            strokeWidth="2"
            strokeDasharray="3 19"
          />
          <line
            ref={shoulderRightDashRef}
            x1="177"
            y1="-10"
            x2="177"
            y2="220"
            stroke="rgba(148, 163, 184, 0.25)"
            strokeWidth="2"
            strokeDasharray="3 19"
          />

          {/* Scrolling Dashed Lane Dividers (Left|Center at x=76, Center|Right at x=124) */}
          <line
            ref={laneLeftDashRef}
            x1="76"
            y1="-10"
            x2="76"
            y2="220"
            stroke="rgba(203, 213, 225, 0.38)"
            strokeWidth="1.4"
            strokeDasharray="11 11"
          />
          <line
            ref={laneRightDashRef}
            x1="124"
            y1="-10"
            x2="124"
            y2="220"
            stroke="rgba(203, 213, 225, 0.38)"
            strokeWidth="1.4"
            strokeDasharray="11 11"
          />

          {/* ================================================================
              2. AUTONOMOUS PATH-PLANNING TRAJECTORY SPLINE
              ================================================================ */}
          <path
            ref={trajGlowPathRef}
            d=""
            fill="none"
            stroke="rgba(52, 211, 153, 0.28)"
            strokeWidth="7.5"
            strokeLinecap="round"
          />
          <path
            ref={trajCorePathRef}
            d=""
            fill="none"
            stroke="#34d399"
            strokeWidth="2.0"
            strokeDasharray="5 4"
            strokeLinecap="round"
            filter={`url(#${glowId})`}
          />

          {/* ================================================================
              3. SURROUNDING TRAFFIC VEHICLES + BEV RADAR BOUNDING BOXES
              ================================================================ */}
          {/* Lead Car 1 (Center Lane, slower vehicle) */}
          <g ref={leadCarGroupRef} transform="translate(100 78)">
            <ellipse cx="0" cy="1" rx="11" ry="20" fill="rgba(2, 6, 23, 0.5)" />
            {/* Side Mirrors */}
            <rect x="-11.2" y="-7" width="2.2" height="4" rx="0.8" fill="#64748b" />
            <rect x="9.0" y="-7" width="2.2" height="4" rx="0.8" fill="#64748b" />
            {/* Car Body */}
            <rect
              x="-9.5"
              y="-18.5"
              width="19"
              height="37"
              rx="5.2"
              fill={`url(#${trafficBodyGradId})`}
              stroke="#cbd5e1"
              strokeWidth="0.7"
            />
            {/* Cabin Glass */}
            <path d="M -7.2 -8 L 7.2 -8 L 6.2 9.5 L -6.2 9.5 Z" fill="#0f172a" opacity="0.85" />
            <rect x="-5.8" y="-3.2" width="11.6" height="8.2" rx="1.5" fill="#334155" />
            {/* Headlights & Taillights */}
            <rect x="-7.6" y="-18.2" width="4.2" height="1.6" rx="0.7" fill="#e0f2fe" opacity="0.8" />
            <rect x="3.4" y="-18.2" width="4.2" height="1.6" rx="0.7" fill="#e0f2fe" opacity="0.8" />
            <rect x="-7.8" y="16.8" width="4.8" height="1.6" rx="0.7" fill="#ef4444" />
            <rect x="3.0" y="16.8" width="4.8" height="1.6" rx="0.7" fill="#ef4444" />
          </g>

          {/* Radar BEV Detection Bounding Box on Lead Car 1 (Primary Amber/Gold Lock) */}
          <g ref={leadBboxGroupRef} transform="translate(100 78)" opacity="0">
            <rect
              x="-12.5"
              y="-21.5"
              width="25"
              height="43"
              rx="2"
              fill="rgba(251, 146, 60, 0.10)"
              stroke="#fb923c"
              strokeWidth="1.2"
              strokeDasharray="3.5 2.5"
            />
            {/* Corner Brackets */}
            <path
              d="M -12.5 -16.5 L -12.5 -21.5 L -7.5 -21.5 M 7.5 -21.5 L 12.5 -21.5 L 12.5 -16.5 M -12.5 16.5 L -12.5 21.5 L -7.5 21.5 M 7.5 21.5 L 12.5 21.5 L 12.5 16.5"
              fill="none"
              stroke="#fde047"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            {/* Velocity Heading Vector */}
            <line x1="0" y1="-21.5" x2="0" y2="-29.5" stroke="#fde047" strokeWidth="1.4" strokeLinecap="round" />
            <polyline
              points="-2.6,-26.8 0,-30.0 2.6,-26.8"
              fill="none"
              stroke="#fde047"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>

          {/* Right Lane Car 2 */}
          <g ref={rightCarGroupRef} transform="translate(148 56)">
            <ellipse cx="0" cy="1" rx="11" ry="20" fill="rgba(2, 6, 23, 0.5)" />
            <rect x="-11.0" y="-7" width="2" height="4" rx="0.8" fill="#475569" />
            <rect x="9.0" y="-7" width="2" height="4" rx="0.8" fill="#475569" />
            <rect
              x="-9.2"
              y="-18"
              width="18.4"
              height="36"
              rx="5"
              fill="#334155"
              stroke="#94a3b8"
              strokeWidth="0.7"
            />
            <path d="M -6.8 -7.5 L 6.8 -7.5 L 5.8 9 L -5.8 9 Z" fill="#0f172a" opacity="0.85" />
            <rect x="-5.4" y="-3" width="10.8" height="7.8" rx="1.4" fill="#1e293b" />
            <rect x="-7.4" y="-17.8" width="4" height="1.5" rx="0.7" fill="#e0f2fe" opacity="0.7" />
            <rect x="3.4" y="-17.8" width="4" height="1.5" rx="0.7" fill="#e0f2fe" opacity="0.7" />
            <rect x="-7.4" y="16.3" width="4.5" height="1.5" rx="0.7" fill="#ef4444" opacity="0.9" />
            <rect x="2.9" y="16.3" width="4.5" height="1.5" rx="0.7" fill="#ef4444" opacity="0.9" />
          </g>

          {/* Secondary Radar BEV Detection Bounding Box on Right Lane Car 2 (Cyan Track) */}
          <g ref={rightBboxGroupRef} transform="translate(148 56)" opacity="0">
            <rect
              x="-12"
              y="-21"
              width="24"
              height="42"
              rx="2"
              fill="rgba(56, 189, 248, 0.08)"
              stroke="#38bdf8"
              strokeWidth="1.15"
              strokeDasharray="3.5 2.5"
            />
            <line x1="0" y1="-21" x2="0" y2="-28" stroke="#38bdf8" strokeWidth="1.3" strokeLinecap="round" />
            <polyline
              points="-2.4,-25.5 0,-28.5 2.4,-25.5"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="1.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>

          {/* Realistic L-Shaped mmWave Radar Point-Cloud Reflections on Traffic Vehicles */}
          <g>
            {LEAD_CAR_CLUSTER.map((_, idx) => (
              <circle
                key={`lc-${idx}`}
                ref={(el) => {
                  leadClusterRefs.current[idx] = el;
                }}
                cx="100"
                cy="95"
                r="1.85"
                fill="#fde047"
                opacity="0"
              />
            ))}
            {RIGHT_CAR_CLUSTER.map((_, idx) => (
              <circle
                key={`rc-${idx}`}
                ref={(el) => {
                  rightClusterRefs.current[idx] = el;
                }}
                cx="148"
                cy="72"
                r="1.65"
                fill="#47FFFF"
                opacity="0"
              />
            ))}
          </g>

          {/* ================================================================
              4. EGO AUTONOMOUS VEHICLE + FORWARD 4D mmWave RADAR PERCEPTION
              ================================================================ */}
          <g ref={egoGroupRef} transform="translate(100 160)">
            {/* Forward Wide-Azimuth Automotive Radar FOV Sector */}
            <path
              d="M 0 -20 L -42 -84 A 78 78 0 0 1 42 -84 Z"
              fill={`url(#${fovGradId})`}
            />

            {/* Forward Propagating FMCW Radar Chirp Arcs */}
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

            {/* Ego Vehicle Contact Shadow & Subtle Cyan Underglow */}
            <ellipse cx="0" cy="1" rx="12.5" ry="22" fill="rgba(2, 6, 23, 0.6)" />

            {/* Side Mirrors */}
            <rect x="-12.0" y="-7.5" width="2.4" height="4.4" rx="0.9" fill="#2563eb" stroke="#93c5fd" strokeWidth="0.5" />
            <rect x="9.6" y="-7.5" width="2.4" height="4.4" rx="0.9" fill="#2563eb" stroke="#93c5fd" strokeWidth="0.5" />

            {/* Sculpted Autonomous EV Chassis */}
            <rect
              x="-10.2"
              y="-19.5"
              width="20.4"
              height="39"
              rx="5.8"
              fill={`url(#${egoBodyGradId})`}
              stroke="#93c5fd"
              strokeWidth="0.85"
            />

            {/* Hood Crease Lines */}
            <line x1="-5.5" y1="-17" x2="-4.5" y2="-9.5" stroke="#93c5fd" strokeWidth="0.6" opacity="0.55" />
            <line x1="5.5" y1="-17" x2="4.5" y2="-9.5" stroke="#93c5fd" strokeWidth="0.6" opacity="0.55" />

            {/* Panoramic Glass Cabin + Roof Sensor Pod */}
            <path d="M -7.8 -8.8 L 7.8 -8.8 L 6.8 10.5 L -6.8 10.5 Z" fill="#0f172a" />
            <rect x="-6.2" y="-3.2" width="12.4" height="9.2" rx="1.8" fill="#1e3a8a" stroke="#60a5fa" strokeWidth="0.5" />

            {/* LED Headlights & Rear Taillight Bar */}
            <rect x="-8.4" y="-19.1" width="4.6" height="1.8" rx="0.8" fill="#e0f2fe" />
            <rect x="3.8" y="-19.1" width="4.6" height="1.8" rx="0.8" fill="#e0f2fe" />
            <rect x="-8.2" y="17.6" width="16.4" height="1.6" rx="0.8" fill="#f43f5e" />

            {/* Left Turn Signal Blinkers (Front & Rear Left Corners) */}
            <circle ref={blinkerFrontLRef} cx="-9.2" cy="-17.2" r="1.7" fill="#fbbf24" opacity="0.12" />
            <circle ref={blinkerRearLRef} cx="-9.2" cy="17.2" r="1.7" fill="#fbbf24" opacity="0.12" />

            {/* Front Bumper 4D mmWave Radar Sensor Keypoint */}
            <circle cx="0" cy="-19.8" r="3.1" fill="#0f172a" stroke="#47FFFF" strokeWidth="0.9" />
            <circle cx="0" cy="-19.8" r="1.8" fill="#47FFFF" />
            <circle cx="0" cy="-19.8" r="0.85" fill="#ffffff" />
          </g>
        </g>
      </svg>

      {/* Bottom Research Interest Caption in Lab Font */}
      <div className="ad-kp-research-caption">
        <span className="ad-kp-ri-label">Research Interest :</span>{' '}
        <span className="ad-kp-ri-value">Radar Perception, Autonomous Driving</span>
      </div>

      <style>{`
        .ad-kp-overlay {
          position: absolute;
          inset: 0;
          z-index: 6;
          background: radial-gradient(
            circle at 50% 45%,
            rgba(15, 27, 48, 0.88) 0%,
            rgba(9, 15, 28, 0.95) 100%
          );
          backdrop-filter: blur(3.5px);
          -webkit-backdrop-filter: blur(3.5px);
          pointer-events: none;
          overflow: hidden;
          animation: adOverlayEnter 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        .ad-kp-overlay.is-closing {
          animation: adOverlayExit 0.32s cubic-bezier(0.4, 0, 0.2, 1) forwards;
        }

        @keyframes adOverlayEnter {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes adOverlayExit {
          from {
            opacity: 1;
          }
          to {
            opacity: 0;
          }
        }

        .ad-kp-svg {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          display: block;
        }

        .ad-kp-research-caption {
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
          font-size: clamp(9.5px, 0.88vw, 11.2px);
          line-height: 1.32;
          letter-spacing: -0.015em;
          color: #ffffff;
          animation: adCaptionSlideUp 0.36s cubic-bezier(0.16, 1, 0.3, 1) 0.1s both;
        }

        .ad-kp-ri-label {
          display: inline-block;
          font-weight: 600;
          color: #60a5fa;
        }

        .ad-kp-ri-value {
          display: inline-block;
          font-weight: 700;
          color: #ffffff;
        }

        @keyframes adCaptionSlideUp {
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
          .ad-kp-research-caption {
            padding: 4px 3px 5px;
            font-size: 7.8px;
            line-height: 1.22;
          }

          .ad-kp-ri-label,
          .ad-kp-ri-value {
            display: inline;
          }
        }
      `}</style>
    </div>
  );
};
