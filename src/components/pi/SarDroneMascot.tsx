import React, { useEffect, useRef, useState } from 'react';

const DRONE_W = 50;
const DRONE_H = 34;
const GRAVITY = 940;
const HOVER_ALT = -22; // px above rail baseline (negative = upward)

type DroneMode = 'patrol' | 'drag' | 'recover';

interface PointerSample {
  x: number;
  y: number;
  t: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export const SarDroneMascot: React.FC = () => {
  const railRef = useRef<HTMLDivElement>(null);
  const droneWrapRef = useRef<HTMLDivElement>(null);
  const droneBodyRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const sarFootprintRef = useRef<HTMLDivElement>(null);

  const propLeftRef = useRef<SVGGElement>(null);
  const propRightRef = useRef<SVGGElement>(null);
  const sarBeamGroupRef = useRef<SVGGElement>(null);
  const ledRef = useRef<SVGCircleElement>(null);

  const [isDraggingUi, setIsDraggingUi] = useState(false);

  const stateRef = useRef({
    initialized: false,
    mode: 'patrol' as DroneMode,
    x: 420,
    y: HOVER_ALT,
    vx: 0,
    vy: 0,
    angle: 0,
    omega: 0,
    propPhase: 0,
    thrustRatio: 1.0,
    targetX: 560,
    pauseTimer: 0.9,
    scanActive: false,
    scanAlpha: 0,
    flightClock: 0,
    dragOffsetX: 0,
    dragOffsetY: 0,
    samples: [] as PointerSample[],
    movedDuringDrag: false,
  });

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;

    let rafId = 0;
    let lastTs = performance.now();

    const getBounds = () => {
      const rect = rail.getBoundingClientRect();
      const w = Math.max(260, rect.width);
      const minPatrolX = Math.min(w - 60, Math.max(165, w * 0.34));
      const maxPatrolX = Math.max(minPatrolX + 30, w - 34);
      return { w, minPatrolX, maxPatrolX };
    };

    const pickNextWaypoint = () => {
      const { minPatrolX, maxPatrolX } = getBounds();
      const st = stateRef.current;
      let next = minPatrolX + Math.random() * (maxPatrolX - minPatrolX);
      if (Math.abs(next - st.x) < 70 && maxPatrolX - minPatrolX > 120) {
        next = st.x < (minPatrolX + maxPatrolX) * 0.5 ? maxPatrolX - 18 : minPatrolX + 18;
      }
      st.targetX = next;
      st.scanActive = Math.abs(next - st.x) > 80 && Math.random() < 0.7;
    };

    const initPos = () => {
      const st = stateRef.current;
      if (st.initialized) return;
      const { minPatrolX, maxPatrolX } = getBounds();
      st.x = minPatrolX + (maxPatrolX - minPatrolX) * 0.68;
      st.y = HOVER_ALT;
      pickNextWaypoint();
      st.initialized = true;
    };

    initPos();

    const step = (now: number) => {
      const dt = clamp((now - lastTs) * 0.001, 0.001, 0.045);
      lastTs = now;

      const st = stateRef.current;
      st.flightClock += dt;
      const { w, minPatrolX, maxPatrolX } = getBounds();

      if (st.mode === 'drag') {
        st.scanAlpha += (0 - st.scanAlpha) * (1 - Math.exp(-dt * 12));
        let dragVx = 0;
        if (st.samples.length >= 2) {
          const a = st.samples[0];
          const b = st.samples[st.samples.length - 1];
          const span = Math.max(0.008, (b.t - a.t) * 0.001);
          dragVx = (b.x - a.x) / span;
        }
        const targetTilt = clamp(dragVx * 0.035, -28, 28);
        st.angle += (targetTilt - st.angle) * (1 - Math.exp(-dt * 14));
        st.thrustRatio = 1.35;
      } else if (st.mode === 'recover') {
        st.scanAlpha += (0 - st.scanAlpha) * (1 - Math.exp(-dt * 10));

        const clampedHomeX = clamp(st.x, minPatrolX, maxPatrolX);
        const errX = clampedHomeX - st.x;
        const errY = HOVER_ALT - st.y;

        const axDes = clamp(errX * 5.5 - st.vx * 3.8, -680, 680);
        const ayDes = clamp(errY * 14.0 - st.vy * 6.4, -950, 650);

        const upAcc = Math.max(120, GRAVITY - ayDes);
        const desiredPitchDeg = clamp(Math.atan2(axDes, upAcc) * (180 / Math.PI), -44, 44);

        const angErr = desiredPitchDeg - st.angle;
        const alphaDeg = angErr * 95 - st.omega * 13.5;
        st.omega += alphaDeg * dt;
        st.angle += st.omega * dt;

        const pitchRad = (st.angle * Math.PI) / 180;
        const thrustMag = clamp(Math.hypot(axDes, upAcc), 180, GRAVITY * 2.2);
        st.thrustRatio = clamp(thrustMag / GRAVITY, 0.55, 2.1);

        const ax = Math.sin(pitchRad) * thrustMag - st.vx * 1.15;
        const ay = GRAVITY - Math.cos(pitchRad) * thrustMag - st.vy * 0.85;

        st.vx += ax * dt;
        st.vy += ay * dt;
        st.x += st.vx * dt;
        st.y += st.vy * dt;

        if (st.y > 0) {
          st.y = 0;
          if (st.vy > 40) {
            st.vy = -st.vy * 0.36;
            st.vx *= 0.72;
            st.omega += (Math.random() - 0.5) * 140;
          } else {
            st.vy = 0;
          }
        }

        if (st.x < 18) {
          st.x = 18;
          st.vx = Math.abs(st.vx) * 0.45;
        } else if (st.x > w - 18) {
          st.x = w - 18;
          st.vx = -Math.abs(st.vx) * 0.45;
        }

        if (
          Math.abs(st.y - HOVER_ALT) < 3.5 &&
          Math.hypot(st.vx, st.vy) < 22 &&
          Math.abs(st.angle) < 4 &&
          Math.abs(st.omega) < 18 &&
          st.x >= minPatrolX - 8 &&
          st.x <= maxPatrolX + 8
        ) {
          st.mode = 'patrol';
          st.pauseTimer = 0.65;
          pickNextWaypoint();
        }
      } else {
        const bobY = HOVER_ALT + Math.sin(st.flightClock * 2.7) * 1.8;

        if (st.pauseTimer > 0) {
          st.pauseTimer -= dt;
          st.vx *= Math.exp(-dt * 6);
          st.x += st.vx * dt;
          st.scanAlpha += (0 - st.scanAlpha) * (1 - Math.exp(-dt * 8));
        } else {
          const dx = st.targetX - st.x;
          if (Math.abs(dx) < 6) {
            st.pauseTimer = 1.4 + Math.random() * 1.8;
            st.scanActive = false;
            pickNextWaypoint();
          } else {
            const cruiseSpeed = 46;
            const desiredVx = clamp(dx * 2.4, -cruiseSpeed, cruiseSpeed);
            st.vx += (desiredVx - st.vx) * (1 - Math.exp(-dt * 5.0));
            st.x = clamp(st.x + st.vx * dt, minPatrolX, maxPatrolX);

            const shouldScan = st.scanActive && Math.abs(st.vx) > 20 && Math.abs(dx) > 22;
            st.scanAlpha += ((shouldScan ? 1 : 0) - st.scanAlpha) * (1 - Math.exp(-dt * 6.5));
          }
        }

        st.vy = (bobY - st.y) * 8;
        st.y += (bobY - st.y) * (1 - Math.exp(-dt * 8));

        const cruisePitch = clamp(st.vx * 0.16, -9, 9) + Math.sin(st.flightClock * 3.4) * 0.6;
        const angErr = cruisePitch - st.angle;
        st.omega = (st.omega + angErr * 70 * dt) * Math.exp(-dt * 11);
        st.angle += st.omega * dt;
        st.thrustRatio = 1.0 + Math.abs(st.vx) * 0.004;
      }

      st.propPhase += dt * 38 * st.thrustRatio;
      const propScaleL = 0.35 + 0.65 * Math.abs(Math.sin(st.propPhase));
      const propScaleR = 0.35 + 0.65 * Math.abs(Math.cos(st.propPhase * 1.07));

      if (droneWrapRef.current) {
        droneWrapRef.current.style.transform = `translate3d(${(st.x - DRONE_W * 0.5).toFixed(2)}px, ${(
          st.y - DRONE_H
        ).toFixed(2)}px, 0)`;
      }
      if (droneBodyRef.current) {
        droneBodyRef.current.style.transform = `rotate(${st.angle.toFixed(2)}deg)`;
      }
      if (propLeftRef.current) {
        propLeftRef.current.setAttribute('transform', `translate(10.5 11.2) scale(${propScaleL.toFixed(2)} 1)`);
      }
      if (propRightRef.current) {
        propRightRef.current.setAttribute('transform', `translate(39.5 11.2) scale(${propScaleR.toFixed(2)} 1)`);
      }

      const altPx = Math.max(0, -st.y);
      if (shadowRef.current) {
        const sScale = clamp(1.08 - altPx / 130, 0.32, 1.15);
        const sAlpha = clamp(0.36 * (1 - altPx / 165), 0.05, 0.38);
        shadowRef.current.style.transform = `translate3d(${(st.x - 16).toFixed(2)}px, 0, 0) scaleX(${sScale.toFixed(2)})`;
        shadowRef.current.style.opacity = sAlpha.toFixed(3);
      }

      if (sarBeamGroupRef.current) {
        sarBeamGroupRef.current.style.opacity = st.scanAlpha.toFixed(3);
      }
      if (sarFootprintRef.current) {
        if (st.scanAlpha > 0.02) {
          sarFootprintRef.current.style.opacity = (st.scanAlpha * 0.85).toFixed(3);
          sarFootprintRef.current.style.transform = `translate3d(${(st.x - 18).toFixed(2)}px, 0, 0)`;
        } else {
          sarFootprintRef.current.style.opacity = '0';
        }
      }
      if (ledRef.current) {
        const blink = st.scanAlpha > 0.2 || Math.sin(st.flightClock * 5.5) > 0.15;
        ledRef.current.setAttribute('fill', st.scanAlpha > 0.2 ? '#47FFFF' : blink ? '#38bdf8' : '#0284c7');
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const rail = railRef.current;
    if (!rail) return;
    e.currentTarget.setPointerCapture(e.pointerId);

    const rect = rail.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.bottom;
    const st = stateRef.current;

    st.mode = 'drag';
    st.dragOffsetX = st.x - px;
    st.dragOffsetY = st.y - py;
    st.vx = 0;
    st.vy = 0;
    st.omega = 0;
    st.movedDuringDrag = false;
    st.samples = [{ x: st.x, y: st.y, t: performance.now() }];
    setIsDraggingUi(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = stateRef.current;
    if (st.mode !== 'drag') return;
    const rail = railRef.current;
    if (!rail) return;

    const rect = rail.getBoundingClientRect();
    const now = performance.now();
    const nx = e.clientX - rect.left + st.dragOffsetX;
    const ny = Math.min(0, e.clientY - rect.bottom + st.dragOffsetY);

    if (st.samples.length > 0) {
      const first = st.samples[0];
      if (Math.hypot(nx - first.x, ny - first.y) > 4) {
        st.movedDuringDrag = true;
      }
    }

    st.x = nx;
    st.y = ny;
    st.samples.push({ x: nx, y: ny, t: now });
    while (st.samples.length > 6 && now - st.samples[0].t > 90) {
      st.samples.shift();
    }
  };

  const handlePointerUp = () => {
    const st = stateRef.current;
    if (st.mode !== 'drag') return;

    let releaseVx = 0;
    let releaseVy = 0;
    if (st.movedDuringDrag && st.samples.length >= 2) {
      const a = st.samples[0];
      const b = st.samples[st.samples.length - 1];
      const dt = Math.max(0.01, (b.t - a.t) * 0.001);
      releaseVx = clamp((b.x - a.x) / dt, -950, 950);
      releaseVy = clamp((b.y - a.y) / dt, -950, 950);
    } else {
      releaseVy = -155;
      st.omega = (Math.random() < 0.5 ? -1 : 1) * 340;
    }

    st.vx = releaseVx;
    st.vy = releaseVy;
    if (st.movedDuringDrag) {
      st.omega = clamp(releaseVx * 0.35, -320, 320);
    }
    st.mode = 'recover';
    setIsDraggingUi(false);
  };

  return (
    <div ref={railRef} className="sar-drone-rail" aria-hidden="true">
      <div ref={shadowRef} className="sar-drone-shadow" />
      <div ref={sarFootprintRef} className="sar-swath-footprint" />

      <div
        ref={droneWrapRef}
        className={`sar-drone-hitbox ${isDraggingUi ? 'is-dragging' : ''}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <div ref={droneBodyRef} className="sar-drone-body">
          <svg
            viewBox="0 0 50 34"
            width={DRONE_W}
            height={DRONE_H}
            className="sar-drone-svg"
            style={{ overflow: 'visible' }}
          >
            <defs>
              <linearGradient id="sar-cone-grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1791FF" stopOpacity="0.26" />
                <stop offset="65%" stopColor="#38bdf8" stopOpacity="0.10" />
                <stop offset="100%" stopColor="#47FFFF" stopOpacity="0" />
              </linearGradient>
            </defs>

            <g ref={sarBeamGroupRef} style={{ opacity: 0, pointerEvents: 'none' }}>
              <polygon points="25,27 8,55 42,55" fill="url(#sar-cone-grad)" />
              <path
                d="M 18.5 36 A 9 9 0 0 0 31.5 36"
                fill="none"
                stroke="#1791FF"
                strokeWidth="1.05"
                strokeLinecap="round"
                opacity="0.72"
              />
              <path
                d="M 14.5 43.5 A 15 15 0 0 0 35.5 43.5"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="0.95"
                strokeLinecap="round"
                opacity="0.58"
              />
              <path
                d="M 11 50.5 A 21 21 0 0 0 39 50.5"
                fill="none"
                stroke="#47FFFF"
                strokeWidth="0.85"
                strokeLinecap="round"
                opacity="0.42"
              />
            </g>

            <path
              d="M 17.5 23.5 L 15.2 29.2 M 32.5 23.5 L 34.8 29.2 M 13.0 29.2 L 18.0 29.2 M 32.0 29.2 L 37.0 29.2"
              stroke="#334155"
              strokeWidth="1.35"
              strokeLinecap="round"
            />

            <line x1="10.5" y1="15.8" x2="39.5" y2="15.8" stroke="#0f172a" strokeWidth="3.2" strokeLinecap="round" />
            <line x1="10.5" y1="15.8" x2="39.5" y2="15.8" stroke="#64748b" strokeWidth="1.8" strokeLinecap="round" />

            <rect x="7.8" y="12.2" width="5.4" height="4.4" rx="1.1" fill="#475569" stroke="#0f172a" strokeWidth="0.75" />
            <line x1="10.5" y1="10.5" x2="10.5" y2="12.2" stroke="#0f172a" strokeWidth="1.2" />

            <rect x="36.8" y="12.2" width="5.4" height="4.4" rx="1.1" fill="#475569" stroke="#0f172a" strokeWidth="0.75" />
            <line x1="39.5" y1="10.5" x2="39.5" y2="12.2" stroke="#0f172a" strokeWidth="1.2" />

            <ellipse cx="10.5" cy="11.2" rx="9.2" ry="1.35" fill="#94a3b8" opacity="0.22" />
            <g ref={propLeftRef} transform="translate(10.5 11.2)">
              <path
                d="M -9.0 0 Q -4.5 -1.3 0 0 Q 4.5 1.3 9.0 0 Q 4.5 -0.9 0 0 Q -4.5 0.9 -9.0 0 Z"
                fill="#1e293b"
                stroke="#0f172a"
                strokeWidth="0.45"
              />
              <circle r="1.25" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.55" />
            </g>

            <ellipse cx="39.5" cy="11.2" rx="9.2" ry="1.35" fill="#94a3b8" opacity="0.22" />
            <g ref={propRightRef} transform="translate(39.5 11.2)">
              <path
                d="M -9.0 0 Q -4.5 -1.3 0 0 Q 4.5 1.3 9.0 0 Q 4.5 -0.9 0 0 Q -4.5 0.9 -9.0 0 Z"
                fill="#1e293b"
                stroke="#0f172a"
                strokeWidth="0.45"
              />
              <circle r="1.25" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.55" />
            </g>

            <rect x="19.2" y="11.0" width="11.6" height="3.8" rx="1.0" fill="#2563eb" stroke="#1e3a8a" strokeWidth="0.65" />
            <rect x="20.4" y="11.8" width="6.6" height="0.95" rx="0.45" fill="#60a5fa" opacity="0.85" />

            <rect x="16.2" y="14.2" width="17.6" height="7.6" rx="2.3" fill="#64748b" stroke="#0f172a" strokeWidth="0.8" />
            <line x1="18.2" y1="16.4" x2="31.8" y2="16.4" stroke="#94a3b8" strokeWidth="0.8" />
            <circle ref={ledRef} cx="25" cy="18.6" r="1.15" fill="#38bdf8" />

            <rect x="20.0" y="21.6" width="10.0" height="4.2" rx="0.9" fill="#dc2626" stroke="#7f1d1d" strokeWidth="0.7" />
            <line x1="21.8" y1="24.6" x2="23.0" y2="24.6" stroke="#fbbf24" strokeWidth="0.95" />
            <line x1="24.4" y1="24.6" x2="25.6" y2="24.6" stroke="#fbbf24" strokeWidth="0.95" />
            <line x1="27.0" y1="24.6" x2="28.2" y2="24.6" stroke="#fbbf24" strokeWidth="0.95" />
          </svg>
        </div>
      </div>

      <style>{`
        .sar-drone-rail {
          position: absolute;
          left: 0;
          right: 0;
          bottom: 0;
          height: 0;
          overflow: visible;
          pointer-events: none;
          z-index: 28;
          user-select: none;
          -webkit-user-select: none;
        }

        .sar-drone-shadow {
          position: absolute;
          left: 0;
          bottom: -2px;
          width: 32px;
          height: 4px;
          border-radius: 999px;
          background: radial-gradient(ellipse at center, rgba(15, 23, 42, 0.42) 0%, rgba(15, 23, 42, 0) 75%);
          transform-origin: center;
          pointer-events: none;
          will-change: transform, opacity;
        }

        [data-theme='dark'] .sar-drone-shadow {
          background: radial-gradient(ellipse at center, rgba(56, 189, 248, 0.38) 0%, rgba(56, 189, 248, 0) 75%);
        }

        .sar-swath-footprint {
          position: absolute;
          left: 0;
          bottom: -1.5px;
          width: 36px;
          height: 3px;
          border-radius: 999px;
          background: linear-gradient(90deg, rgba(23, 145, 255, 0) 0%, #38bdf8 50%, rgba(71, 255, 255, 0) 100%);
          box-shadow: 0 0 8px rgba(56, 189, 248, 0.65);
          opacity: 0;
          pointer-events: none;
          will-change: transform, opacity;
        }

        .sar-drone-hitbox {
          position: absolute;
          left: 0;
          top: 0;
          width: ${DRONE_W}px;
          height: ${DRONE_H}px;
          pointer-events: auto;
          cursor: grab;
          touch-action: none;
          will-change: transform;
        }

        .sar-drone-hitbox.is-dragging {
          cursor: grabbing;
        }

        .sar-drone-body {
          width: 100%;
          height: 100%;
          transform-origin: 50% 54%;
          will-change: transform;
          filter: drop-shadow(0 3px 5px rgba(15, 23, 42, 0.16));
        }

        [data-theme='dark'] .sar-drone-body {
          filter: drop-shadow(0 0 1px rgba(226, 232, 240, 0.35))
            drop-shadow(0 4px 7px rgba(0, 0, 0, 0.48));
        }
      `}</style>
    </div>
  );
};
