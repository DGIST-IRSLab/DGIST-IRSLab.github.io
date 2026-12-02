import React, { useEffect, useId, useRef } from 'react';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (t: number) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};

// Deterministic pseudo-random Diffusion Noise particles inside Right Spectrogram (x: 118..180, y: 19..59)
const DIFFUSION_NOISE = Array.from({ length: 28 }, (_, i) => ({
  x: 121 + ((i * 19.3 + (i % 5) * 3.7) % 56),
  y: 21 + ((i * 13.7 + (i % 3) * 5.1) % 36),
  color: i % 3 === 0 ? '#a78bfa' : i % 3 === 1 ? '#38bdf8' : '#fde047',
  ph: i * 0.9,
}));

interface DigitalTwinStageProps {
  isClosing: boolean;
}

export const DigitalTwinStage: React.FC<DigitalTwinStageProps> = ({ isClosing }) => {
  const uid = useId().replace(/:/g, '');
  const glowId = `dt-glow-${uid}`;
  const realFloorGradId = `dt-real-floor-${uid}`;
  const twinFloorGradId = `dt-twin-floor-${uid}`;
  const specBandGradId = `dt-spec-band-${uid}`;

  const sceneGroupRef = useRef<SVGGElement>(null);

  // Synchronized Real Drone (Left) & Digital Twin Mesh Drone (Right)
  const realDroneRef = useRef<SVGGElement>(null);
  const twinDroneRef = useRef<SVGGElement>(null);
  const realPropLRef = useRef<SVGEllipseElement>(null);
  const realPropRRef = useRef<SVGEllipseElement>(null);
  const twinPropLRef = useRef<SVGEllipseElement>(null);
  const twinPropRRef = useRef<SVGEllipseElement>(null);
  const syncLaserTopRef = useRef<SVGLineElement>(null);
  const syncLaserBotRef = useRef<SVGLineElement>(null);

  // Left Physical Continuous FMCW Chirp Arcs vs Right Ray-Tracing Bounce Paths
  const realChirpRefs = useRef<(SVGPathElement | null)[]>([]);
  const rayDirectRef = useRef<SVGLineElement>(null);
  const rayRotorLRef = useRef<SVGLineElement>(null);
  const rayRotorRRef = useRef<SVGLineElement>(null);
  const rayBounceRef = useRef<SVGPolylineElement>(null);
  const rayHitDotsRef = useRef<(SVGCircleElement | null)[]>([]);

  // Top Spectrograms (Real vs Generative/Simulated Micro-Doppler)
  const realBladeStreaksRef = useRef<(SVGLineElement | null)[]>([]);
  const simCleanGroupRef = useRef<SVGGElement>(null);
  const simBladeStreaksRef = useRef<(SVGLineElement | null)[]>([]);
  const noiseDotsRef = useRef<(SVGCircleElement | null)[]>([]);
  const genBridgePulseRef = useRef<SVGCircleElement>(null);

  useEffect(() => {
    let rafId = 0;
    const tStart = performance.now();

    const realRadar = { x: 28, y: 183 };
    const twinRadar = { x: 172, y: 183 };
    const bounceGround = { x: 152, y: 185 };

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

      // 1. 1:1 Phase-Locked Hovering Flight Dynamics (Physical <-> Digital Twin)
      const hoverY = 117 + Math.sin(elapsed * 3.1) * 4.2;
      const hoverXOffset = Math.cos(elapsed * 2.1) * 2.2;
      const rollDeg = Math.sin(elapsed * 2.6) * 4.8;

      const realCx = 53 + hoverXOffset;
      const twinCx = 147 + hoverXOffset;

      if (realDroneRef.current) {
        realDroneRef.current.setAttribute(
          'transform',
          `translate(${realCx.toFixed(2)} ${hoverY.toFixed(2)}) rotate(${rollDeg.toFixed(2)})`
        );
      }
      if (twinDroneRef.current) {
        twinDroneRef.current.setAttribute(
          'transform',
          `translate(${twinCx.toFixed(2)} ${hoverY.toFixed(2)}) rotate(${rollDeg.toFixed(2)})`
        );
      }

      // High-speed spinning rotor blade width modulation (creates micro-Doppler!)
      const propRxL = 6.5 + 4.5 * Math.abs(Math.sin(elapsed * 26));
      const propRxR = 6.5 + 4.5 * Math.abs(Math.cos(elapsed * 26));
      if (realPropLRef.current) realPropLRef.current.setAttribute('rx', propRxL.toFixed(1));
      if (realPropRRef.current) realPropRRef.current.setAttribute('rx', propRxR.toFixed(1));
      if (twinPropLRef.current) twinPropLRef.current.setAttribute('rx', propRxL.toFixed(1));
      if (twinPropRRef.current) twinPropRRef.current.setAttribute('rx', propRxR.toFixed(1));

      // Horizontal Digital-Twin Synchronization Threads across x = 100 boundary
      if (syncLaserTopRef.current) {
        syncLaserTopRef.current.setAttribute('x1', (realCx + 19).toFixed(1));
        syncLaserTopRef.current.setAttribute('y1', (hoverY - 6).toFixed(1));
        syncLaserTopRef.current.setAttribute('x2', (twinCx - 19).toFixed(1));
        syncLaserTopRef.current.setAttribute('y2', (hoverY - 6).toFixed(1));
      }
      if (syncLaserBotRef.current) {
        syncLaserBotRef.current.setAttribute('x1', (realCx + 12).toFixed(1));
        syncLaserBotRef.current.setAttribute('y1', (hoverY + 7).toFixed(1));
        syncLaserBotRef.current.setAttribute('x2', (twinCx - 12).toFixed(1));
        syncLaserBotRef.current.setAttribute('y2', (hoverY + 7).toFixed(1));
      }

      // 2. Left Physical World: Continuous Concentric FMCW Radar Chirp Arcs
      const aimRad = Math.atan2(hoverY - realRadar.y, realCx - realRadar.x);
      const halfSpan = 0.34;
      for (let i = 0; i < 3; i++) {
        const arcEl = realChirpRefs.current[i];
        if (!arcEl) continue;
        const p = (elapsed * 1.25 + i / 3) % 1;
        const r = lerp(11, 68, p);
        const x1 = realRadar.x + Math.cos(aimRad - halfSpan) * r;
        const y1 = realRadar.y + Math.sin(aimRad - halfSpan) * r;
        const x2 = realRadar.x + Math.cos(aimRad + halfSpan) * r;
        const y2 = realRadar.y + Math.sin(aimRad + halfSpan) * r;
        const alpha = Math.sin(p * Math.PI) * 0.78;
        arcEl.setAttribute(
          'd',
          `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r.toFixed(1)} ${r.toFixed(
            1
          )} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`
        );
        arcEl.setAttribute('opacity', alpha.toFixed(2));
      }

      // 3. Right Digital Twin World: Geometric SBR Ray-Tracing Paths (Direct + Blade + Multipath)
      const radRoll = (rollDeg * Math.PI) / 180;
      const cosR = Math.cos(radRoll);
      const sinR = Math.sin(radRoll);
      const rotPt = (lx: number, ly: number) => ({
        x: twinCx + lx * cosR - ly * sinR,
        y: hoverY + lx * sinR + ly * cosR,
      });

      const hitBody = rotPt(0, 2);
      const hitRotorL = rotPt(-15, -7.5);
      const hitRotorR = rotPt(15, -7.5);
      const hitBelly = rotPt(4, 6.5);

      const setRay = (
        el: SVGLineElement | null,
        p1: { x: number; y: number },
        p2: { x: number; y: number }
      ) => {
        if (!el) return;
        el.setAttribute('x1', p1.x.toFixed(1));
        el.setAttribute('y1', p1.y.toFixed(1));
        el.setAttribute('x2', p2.x.toFixed(1));
        el.setAttribute('y2', p2.y.toFixed(1));
        el.setAttribute('stroke-dashoffset', (-(elapsed * 38) % 10).toFixed(1));
      };

      setRay(rayDirectRef.current, twinRadar, hitBody);
      setRay(rayRotorLRef.current, twinRadar, hitRotorL);
      setRay(rayRotorRRef.current, twinRadar, hitRotorR);

      if (rayBounceRef.current) {
        rayBounceRef.current.setAttribute(
          'points',
          `${twinRadar.x},${twinRadar.y} ${bounceGround.x},${bounceGround.y} ${hitBelly.x.toFixed(
            1
          )},${hitBelly.y.toFixed(1)}`
        );
        rayBounceRef.current.setAttribute('stroke-dashoffset', (-(elapsed * 34) % 10).toFixed(1));
      }

      const hits = [hitBody, hitRotorL, hitRotorR, hitBelly];
      hits.forEach((hp, idx) => {
        const dot = rayHitDotsRef.current[idx];
        if (!dot) return;
        const pulse = 0.55 + 0.45 * Math.sin(elapsed * 9 + idx * 1.4);
        dot.setAttribute('cx', hp.x.toFixed(1));
        dot.setAttribute('cy', hp.y.toFixed(1));
        dot.setAttribute('opacity', pulse.toFixed(2));
      });

      // 4. Top Spectrograms: Real Hovering Micro-Doppler vs. Generative Denoised Spectrogram!
      // Periodic scrolling blade-flash vertical micro-Doppler streaks (matching wfm_digital_twin.png!)
      for (let i = 0; i < 6; i++) {
        const scrollX = ((i * 10.5 - elapsed * 22) % 62 + 62) % 62;
        const flashAmp = 9 + 5.5 * Math.abs(Math.sin(i * 1.7 + elapsed * 3));

        const rLine = realBladeStreaksRef.current[i];
        if (rLine) {
          const rx = 20 + scrollX;
          rLine.setAttribute('x1', rx.toFixed(1));
          rLine.setAttribute('x2', rx.toFixed(1));
          rLine.setAttribute('y1', (39 - flashAmp).toFixed(1));
          rLine.setAttribute('y2', (39 + flashAmp).toFixed(1));
        }

        const sLine = simBladeStreaksRef.current[i];
        if (sLine) {
          const sxSpec = 118 + scrollX;
          sLine.setAttribute('x1', sxSpec.toFixed(1));
          sLine.setAttribute('x2', sxSpec.toFixed(1));
          sLine.setAttribute('y1', (39 - flashAmp).toFixed(1));
          sLine.setAttribute('y2', (39 + flashAmp).toFixed(1));
        }
      }

      // Generative Denoising Transition: Gaussian noise -> clean Physics-Guided Simulated Spectrogram!
      const genClean = smoothstep((elapsed - 0.55) / 1.15);
      if (simCleanGroupRef.current) {
        simCleanGroupRef.current.setAttribute('opacity', (0.15 + 0.85 * genClean).toFixed(2));
      }

      DIFFUSION_NOISE.forEach((np, idx) => {
        const nd = noiseDotsRef.current[idx];
        if (!nd) return;
        const noiseFade = (1 - genClean * 0.88) * (0.45 + 0.55 * Math.abs(Math.sin(elapsed * 8 + np.ph)));
        const jx = np.x + Math.sin(elapsed * 11 + np.ph) * 2.2 * (1 - genClean);
        const jy = np.y + Math.cos(elapsed * 10 + np.ph) * 2.2 * (1 - genClean);
        nd.setAttribute('cx', jx.toFixed(1));
        nd.setAttribute('cy', jy.toFixed(1));
        nd.setAttribute('opacity', noiseFade.toFixed(2));
      });

      if (genBridgePulseRef.current) {
        const bx = lerp(87, 113, (elapsed * 1.6) % 1);
        genBridgePulseRef.current.setAttribute('cx', bx.toFixed(1));
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div
      className={`dt-kp-overlay ${isClosing ? 'is-closing' : ''}`}
      aria-label="Ji-Hyuck Hong Radar Simulation, Digital Twin, and Generative Models animation"
      role="status"
    >
      <svg
        viewBox="0 0 200 250"
        preserveAspectRatio="xMidYMid meet"
        className="dt-kp-svg"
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

          <linearGradient id={realFloorGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(15, 23, 42, 0.45)" />
            <stop offset="100%" stopColor="rgba(30, 41, 59, 0.82)" />
          </linearGradient>

          <linearGradient id={twinFloorGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(30, 27, 75, 0.42)" />
            <stop offset="100%" stopColor="rgba(14, 116, 144, 0.36)" />
          </linearGradient>

          {/* Viridis Micro-Doppler Sideband Envelope (matching wfm_digital_twin.png!) */}
          <linearGradient id={specBandGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#14b8a6" stopOpacity="0" />
            <stop offset="28%" stopColor="#14b8a6" stopOpacity="0.55" />
            <stop offset="50%" stopColor="#84cc16" stopOpacity="0.85" />
            <stop offset="72%" stopColor="#14b8a6" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#14b8a6" stopOpacity="0" />
          </linearGradient>
        </defs>

        <g ref={sceneGroupRef}>
          {/* ================================================================
              1. TOP PAIRED MICRO-DOPPLER SPECTROGRAMS (Real <-> Generative Sim)
              ================================================================ */}
          {/* Left Screen: Real Hovering Spectrogram (Amber frame like wfm_digital_twin.png) */}
          <g>
            <rect
              x="17"
              y="15"
              width="68"
              height="48"
              rx="4"
              fill="#1b2352"
              stroke="#fb923c"
              strokeWidth="1.1"
            />
            <rect x="19" y="25" width="64" height="28" fill={`url(#${specBandGradId})`} />
            <g stroke="#a3e635" strokeWidth="1.2" opacity="0.55">
              {Array.from({ length: 6 }).map((_, idx) => (
                <line
                  key={`rb-${idx}`}
                  ref={(el) => {
                    realBladeStreaksRef.current[idx] = el;
                  }}
                  x1="30"
                  y1="28"
                  x2="30"
                  y2="50"
                />
              ))}
            </g>
            {/* Central Zero-Doppler Fuselage Line */}
            <line x1="19" y1="39" x2="83" y2="39" stroke="#fde047" strokeWidth="1.8" />
          </g>

          {/* Center Generative Latent Bridge (Neural Encoder-Decoder / Diffusion Link) */}
          <g>
            <line x1="86" y1="31" x2="100" y2="36" stroke="rgba(167, 139, 250, 0.55)" strokeWidth="0.9" />
            <line x1="86" y1="47" x2="100" y2="42" stroke="rgba(167, 139, 250, 0.55)" strokeWidth="0.9" />
            <line x1="100" y1="36" x2="114" y2="31" stroke="rgba(71, 255, 255, 0.6)" strokeWidth="0.9" />
            <line x1="100" y1="42" x2="114" y2="47" stroke="rgba(71, 255, 255, 0.6)" strokeWidth="0.9" />
            <line x1="86" y1="39" x2="114" y2="39" stroke="rgba(71, 255, 255, 0.45)" strokeWidth="1" strokeDasharray="2 2" />

            <circle cx="90" cy="33" r="1.7" fill="#fb923c" />
            <circle cx="90" cy="45" r="1.7" fill="#fb923c" />
            <circle cx="100" cy="39" r="2.6" fill="#a78bfa" stroke="#ffffff" strokeWidth="0.6" />
            <circle cx="110" cy="33" r="1.7" fill="#47FFFF" />
            <circle cx="110" cy="45" r="1.7" fill="#47FFFF" />
            <circle ref={genBridgePulseRef} cx="100" cy="39" r="1.9" fill="#ffffff" filter={`url(#${glowId})`} />
          </g>

          {/* Right Screen: Generative / Digital-Twin Simulated Spectrogram */}
          <g>
            <rect
              x="115"
              y="15"
              width="68"
              height="48"
              rx="4"
              fill="#1b2352"
              stroke="#47FFFF"
              strokeWidth="1.1"
            />
            {/* Synthesized Clean Micro-Doppler Pattern (emerges as noise denoises!) */}
            <g ref={simCleanGroupRef} opacity="0.2">
              <rect x="117" y="25" width="64" height="28" fill={`url(#${specBandGradId})`} />
              <g stroke="#a3e635" strokeWidth="1.2" opacity="0.58">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <line
                    key={`sb-${idx}`}
                    ref={(el) => {
                      simBladeStreaksRef.current[idx] = el;
                    }}
                    x1="130"
                    y1="28"
                    x2="130"
                    y2="50"
                  />
                ))}
              </g>
              <line x1="117" y1="39" x2="181" y2="39" stroke="#fde047" strokeWidth="1.8" />
            </g>

            {/* Generative Diffusion Stochastic Noise Particles */}
            <g>
              {DIFFUSION_NOISE.map((np, idx) => (
                <circle
                  key={idx}
                  ref={(el) => {
                    noiseDotsRef.current[idx] = el;
                  }}
                  cx={np.x}
                  cy={np.y}
                  r="1.15"
                  fill={np.color}
                  opacity="0.7"
                />
              ))}
            </g>
          </g>

          {/* ================================================================
              2. SPLIT WORLD STAGE: PHYSICAL (Left) <-> 3D DIGITAL TWIN (Right)
              ================================================================ */}
          {/* Left Physical World Ground Plane */}
          <polygon
            points="22,164 98,164 98,197 10,197"
            fill={`url(#${realFloorGradId})`}
            stroke="rgba(148, 163, 184, 0.28)"
            strokeWidth="0.8"
          />
          <g stroke="rgba(148, 163, 184, 0.12)" strokeWidth="0.65">
            <line x1="18" y1="175" x2="98" y2="175" />
            <line x1="14" y1="186" x2="98" y2="186" />
            <line x1="52" y1="164" x2="42" y2="197" />
            <line x1="76" y1="164" x2="72" y2="197" />
          </g>

          {/* Right Virtual Digital-Twin 3D Voxel / CAD Environment */}
          <rect
            x="102"
            y="76"
            width="78"
            height="88"
            fill="rgba(30, 27, 75, 0.22)"
            stroke="rgba(71, 255, 255, 0.16)"
            strokeWidth="0.65"
          />
          {/* Back CAD Wall Grid */}
          <g stroke="rgba(71, 255, 255, 0.12)" strokeWidth="0.6">
            <line x1="102" y1="98" x2="180" y2="98" />
            <line x1="102" y1="120" x2="180" y2="120" />
            <line x1="102" y1="142" x2="180" y2="142" />
            <line x1="122" y1="76" x2="122" y2="164" />
            <line x1="142" y1="76" x2="142" y2="164" />
            <line x1="162" y1="76" x2="162" y2="164" />
          </g>
          {/* Right Digital-Twin Floor Grid */}
          <polygon
            points="102,164 180,164 190,197 102,197"
            fill={`url(#${twinFloorGradId})`}
            stroke="rgba(71, 255, 255, 0.34)"
            strokeWidth="0.85"
          />
          <g stroke="rgba(71, 255, 255, 0.22)" strokeWidth="0.65">
            <line x1="102" y1="175" x2="183" y2="175" />
            <line x1="102" y1="186" x2="187" y2="186" />
            <line x1="124" y1="164" x2="128" y2="197" />
            <line x1="148" y1="164" x2="156" y2="197" />
            <line x1="168" y1="164" x2="178" y2="197" />
          </g>

          {/* Horizontal Real <-> Digital Twin Phase-Lock Laser Threads */}
          <line
            ref={syncLaserTopRef}
            x1="72"
            y1="111"
            x2="128"
            y2="111"
            stroke="rgba(167, 139, 250, 0.48)"
            strokeWidth="0.95"
            strokeDasharray="2 2.5"
          />
          <line
            ref={syncLaserBotRef}
            x1="65"
            y1="124"
            x2="135"
            y2="124"
            stroke="rgba(71, 255, 255, 0.42)"
            strokeWidth="0.95"
            strokeDasharray="2 2.5"
          />

          {/* Center Vertical Digital-Twin Portal Divider (x = 100) */}
          <line
            x1="100"
            y1="72"
            x2="100"
            y2="199"
            stroke="#47FFFF"
            strokeWidth="1.35"
            strokeDasharray="4 2.5"
            filter={`url(#${glowId})`}
          />
          <circle cx="100" cy="118" r="3.1" fill="#0f172a" stroke="#a78bfa" strokeWidth="1" />
          <circle cx="100" cy="118" r="1.3" fill="#47FFFF" />

          {/* ================================================================
              3. LEFT PHYSICAL WORLD: REAL UAV + CONTINUOUS FMCW RADAR WAVES
              ================================================================ */}
          {/* Continuous FMCW Chirp Arcs */}
          <g fill="none" stroke="#38bdf8" strokeWidth="1.25" strokeLinecap="round">
            {[0, 1, 2].map((idx) => (
              <path
                key={idx}
                ref={(el) => {
                  realChirpRefs.current[idx] = el;
                }}
                d=""
                opacity="0"
              />
            ))}
          </g>

          {/* Physical Ground TI mmWave Radar Tripod at (28, 183) */}
          <g transform="translate(28 183)">
            <line x1="0" y1="2" x2="-6" y2="10" stroke="#64748b" strokeWidth="1.6" strokeLinecap="round" />
            <line x1="0" y1="2" x2="6" y2="10" stroke="#64748b" strokeWidth="1.6" strokeLinecap="round" />
            <line x1="0" y1="2" x2="0" y2="10.5" stroke="#475569" strokeWidth="1.5" strokeLinecap="round" />
            <g transform="rotate(-38)">
              <rect x="-3" y="-5.5" width="6.2" height="9.5" rx="1.2" fill="#dc2626" stroke="#fca5a5" strokeWidth="0.6" />
              <circle cx="3.2" cy="-1" r="1.8" fill="#38bdf8" />
              <circle cx="3.2" cy="-1" r="0.8" fill="#ffffff" />
            </g>
          </g>

          {/* Physical Solid Hovering Quadcopter UAV */}
          <g ref={realDroneRef} transform="translate(53 117)">
            {/* Rotor Arms */}
            <line x1="-16" y1="-4.5" x2="16" y2="-4.5" stroke="#475569" strokeWidth="2.6" strokeLinecap="round" />
            <rect x="-17.5" y="-7" width="3" height="3.2" rx="0.6" fill="#94a3b8" />
            <rect x="14.5" y="-7" width="3" height="3.2" rx="0.6" fill="#94a3b8" />
            {/* Spinning Physical Rotor Blades */}
            <ellipse ref={realPropLRef} cx="-16" cy="-7.8" rx="9.5" ry="1.5" fill="rgba(226, 232, 240, 0.72)" />
            <ellipse ref={realPropRRef} cx="16" cy="-7.8" rx="9.5" ry="1.5" fill="rgba(226, 232, 240, 0.72)" />
            {/* Landing Skids */}
            <path
              d="M -8 4 L -11 10.5 M 8 4 L 11 10.5 M -13.5 10.5 L -8.5 10.5 M 8.5 10.5 L 13.5 10.5"
              stroke="#64748b"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            {/* Solid Matte Carbon Fuselage */}
            <path
              d="M -10.5 -1 C -9 -5.5 9 -5.5 10.5 -1 L 8.5 4.2 L -8.5 4.2 Z"
              fill="#334155"
              stroke="#cbd5e1"
              strokeWidth="0.85"
              strokeLinejoin="round"
            />
            <rect x="-4.5" y="-2.2" width="9" height="3.2" rx="1.2" fill="#1e293b" />
            <circle cx="-6.5" cy="1.2" r="1.05" fill="#fb923c" />
            <circle cx="6.5" cy="1.2" r="1.05" fill="#34d399" />
          </g>

          {/* ================================================================
              4. RIGHT DIGITAL TWIN WORLD: 3D CAD MESH UAV + SBR RAY-TRACING
              ================================================================ */}
          {/* Geometric Ray-Tracing Paths (Direct + Rotor Micro-Doppler + Ground Bounce) */}
          <g strokeLinecap="round">
            <line
              ref={rayDirectRef}
              x1="172"
              y1="183"
              x2="147"
              y2="119"
              stroke="#47FFFF"
              strokeWidth="1.25"
              strokeDasharray="3 2"
            />
            <line
              ref={rayRotorLRef}
              x1="172"
              y1="183"
              x2="132"
              y2="110"
              stroke="#fde047"
              strokeWidth="1.15"
              strokeDasharray="3 2"
            />
            <line
              ref={rayRotorRRef}
              x1="172"
              y1="183"
              x2="162"
              y2="110"
              stroke="#fde047"
              strokeWidth="1.15"
              strokeDasharray="3 2"
            />
            <polyline
              ref={rayBounceRef}
              points="172,183 152,185 151,124"
              fill="none"
              stroke="#a78bfa"
              strokeWidth="1.15"
              strokeDasharray="2.5 2"
            />
            {/* Ground Specular Bounce Vertex */}
            <circle cx="152" cy="185" r="2.0" fill="#a78bfa" />
          </g>

          {/* Holographic 3D Triangle-Mesh Digital Twin UAV */}
          <g ref={twinDroneRef} transform="translate(147 117)" filter={`url(#${glowId})`}>
            {/* Wireframe Rotor Arms */}
            <line x1="-16" y1="-4.5" x2="16" y2="-4.5" stroke="#47FFFF" strokeWidth="1.6" />
            {/* Wireframe Rotor Discs */}
            <ellipse
              ref={twinPropLRef}
              cx="-16"
              cy="-7.8"
              rx="9.5"
              ry="1.6"
              fill="rgba(71, 255, 255, 0.14)"
              stroke="#fde047"
              strokeWidth="1.0"
            />
            <ellipse
              ref={twinPropRRef}
              cx="16"
              cy="-7.8"
              rx="9.5"
              ry="1.6"
              fill="rgba(71, 255, 255, 0.14)"
              stroke="#fde047"
              strokeWidth="1.0"
            />
            {/* Wireframe Landing Skids */}
            <path
              d="M -8 4.2 L -11 10.5 M 8 4.2 L 11 10.5 M -13.5 10.5 L -8.5 10.5 M 8.5 10.5 L 13.5 10.5"
              stroke="#38bdf8"
              strokeWidth="1.1"
              strokeLinecap="round"
            />
            {/* Triangulated 3D CAD Polygon Mesh Fuselage */}
            <polygon
              points="0,-5.5 10.5,-1 8.5,4.4 -8.5,4.4 -10.5,-1"
              fill="rgba(71, 255, 255, 0.14)"
              stroke="#47FFFF"
              strokeWidth="1.15"
              strokeLinejoin="round"
            />
            {/* Internal CAD Triangulation Facet Edges */}
            <path
              d="M 0 -5.5 L -8.5 4.4 M 0 -5.5 L 8.5 4.4 M -10.5 -1 L 10.5 -1 M 0 -5.5 L 0 4.4"
              fill="none"
              stroke="#a78bfa"
              strokeWidth="0.75"
            />
            {/* Glowing Mesh Vertex Keypoints */}
            <circle cx="0" cy="-5.5" r="1.4" fill="#ffffff" />
            <circle cx="-10.5" cy="-1" r="1.3" fill="#47FFFF" />
            <circle cx="10.5" cy="-1" r="1.3" fill="#47FFFF" />
            <circle cx="-16" cy="-7.8" r="1.4" fill="#fde047" />
            <circle cx="16" cy="-7.8" r="1.4" fill="#fde047" />
          </g>

          {/* Ray-Tracing Specular Scatterer Hit Sparks */}
          <g>
            {[0, 1, 2, 3].map((idx) => (
              <circle
                key={idx}
                ref={(el) => {
                  rayHitDotsRef.current[idx] = el;
                }}
                cx="147"
                cy="117"
                r="2.1"
                fill={idx === 0 ? '#47FFFF' : idx === 3 ? '#a78bfa' : '#fde047'}
                opacity="0.8"
              />
            ))}
          </g>

          {/* Virtual Ray-Tracing Transceiver Node at (172, 183) */}
          <g transform="translate(172 183)">
            <polygon
              points="0,-6 6,5 -6,5"
              fill="rgba(71, 255, 255, 0.18)"
              stroke="#47FFFF"
              strokeWidth="1.0"
              strokeLinejoin="round"
            />
            <circle cx="0" cy="-1" r="2.3" fill="#47FFFF" />
            <circle cx="0" cy="-1" r="1.0" fill="#ffffff" />
          </g>
        </g>
      </svg>

      {/* Bottom Research Interest Caption in Lab Font */}
      <div className="dt-kp-research-caption">
        <span className="dt-kp-ri-label">Research Interest :</span>{' '}
        <span className="dt-kp-ri-value">Radar Simulation, Generative Models</span>
      </div>

      <style>{`
        .dt-kp-overlay {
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
          animation: dtOverlayEnter 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        .dt-kp-overlay.is-closing {
          animation: dtOverlayExit 0.32s cubic-bezier(0.4, 0, 0.2, 1) forwards;
        }

        @keyframes dtOverlayEnter {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes dtOverlayExit {
          from {
            opacity: 1;
          }
          to {
            opacity: 0;
          }
        }

        .dt-kp-svg {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          display: block;
        }

        .dt-kp-research-caption {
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
          animation: dtCaptionSlideUp 0.36s cubic-bezier(0.16, 1, 0.3, 1) 0.1s both;
        }

        .dt-kp-ri-label {
          display: inline-block;
          font-weight: 600;
          color: #60a5fa;
        }

        .dt-kp-ri-value {
          display: inline-block;
          font-weight: 700;
          color: #ffffff;
        }

        @keyframes dtCaptionSlideUp {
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
          .dt-kp-research-caption {
            padding: 4px 3px 5px;
            font-size: 7.8px;
            line-height: 1.22;
          }

          .dt-kp-ri-label,
          .dt-kp-ri-value {
            display: inline;
          }
        }
      `}</style>
    </div>
  );
};
