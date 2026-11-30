import React, { useCallback, useEffect, useRef, useState } from 'react';
import { labInfo } from '../data/labInfo';

function playWoodenDoorKnock() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // Create a short woody noise buffer for authentic knuckle-on-oak impact
    const noiseLen = Math.floor(ctx.sampleRate * 0.03);
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (noiseLen * 0.28));
    }

    // Two distinct knocks 165ms apart ("똑 · 똑!") synced to CSS keyframes
    [0, 0.165].forEach((offset, idx) => {
      const t0 = now + offset;

      // 1. Hollow wooden door body resonance
      const bodyOsc = ctx.createOscillator();
      const bodyGain = ctx.createGain();
      bodyOsc.type = 'triangle';
      bodyOsc.frequency.setValueAtTime(idx === 0 ? 158 : 176, t0);
      bodyOsc.frequency.exponentialRampToValueAtTime(58, t0 + 0.075);

      bodyGain.gain.setValueAtTime(0.0001, t0);
      bodyGain.gain.linearRampToValueAtTime(idx === 0 ? 0.2 : 0.24, t0 + 0.004);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.085);

      bodyOsc.connect(bodyGain);
      bodyGain.connect(ctx.destination);
      bodyOsc.start(t0);
      bodyOsc.stop(t0 + 0.09);

      // 2. Bandpass-filtered knuckle tap transient
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(idx === 0 ? 780 : 920, t0);
      filter.Q.setValueAtTime(2.2, t0);

      const tapGain = ctx.createGain();
      tapGain.gain.setValueAtTime(0.22, t0);
      tapGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.03);

      noiseSrc.connect(filter);
      filter.connect(tapGain);
      tapGain.connect(ctx.destination);
      noiseSrc.start(t0);
    });

    window.setTimeout(() => ctx.close().catch(() => {}), 550);
  } catch {
    // ignore
  }
}

export const JoinUsPage: React.FC = () => {
  const [knockSeq, setKnockSeq] = useState(0);
  const [isKnocking, setIsKnocking] = useState(false);
  const [showDoorReply, setShowDoorReply] = useState(false);

  const knockAnimRef = useRef<number | null>(null);
  const replyDelayRef = useRef<number | null>(null);
  const replyHideRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (knockAnimRef.current !== null) window.clearTimeout(knockAnimRef.current);
      if (replyDelayRef.current !== null) window.clearTimeout(replyDelayRef.current);
      if (replyHideRef.current !== null) window.clearTimeout(replyHideRef.current);
    };
  }, []);

  const handleRoomKnock = useCallback(() => {
    window.getSelection()?.removeAllRanges();
    playWoodenDoorKnock();
    setKnockSeq((k) => k + 1);
    setIsKnocking(true);
    setShowDoorReply(false);

    if (knockAnimRef.current !== null) window.clearTimeout(knockAnimRef.current);
    if (replyDelayRef.current !== null) window.clearTimeout(replyDelayRef.current);
    if (replyHideRef.current !== null) window.clearTimeout(replyHideRef.current);

    knockAnimRef.current = window.setTimeout(() => {
      setIsKnocking(false);
    }, 520);

    replyDelayRef.current = window.setTimeout(() => {
      setShowDoorReply(true);
      replyHideRef.current = window.setTimeout(() => {
        setShowDoorReply(false);
      }, 2300);
    }, 460);
  }, []);

  return (
    <div className="join-page-root" style={{ paddingBottom: 'var(--space-section)' }}>
      {/* Header */}
      <section
        style={{
          paddingTop: 'var(--space-2xl)',
          paddingBottom: 'var(--space-md)',
        }}
      >
        <div className="container">
          <h1 className="h1-title">
            Join Us
          </h1>
        </div>
      </section>

      {/* Main Content */}
      <section>
        <div className="container join-simple-content">
          <div className="join-prose-block">
            <p>
              <strong>
                We are currently looking for passionate students (PhD/MS students and Undergrad. interns) to join IRS Lab!
              </strong>
              <br />
              <strong>
                (
                <a
                  href={labInfo.notionContactLink}
                  target="_blank"
                  rel="noreferrer"
                  className="join-inline-link"
                >
                  See this
                </a>{' '}
                for more info!)
              </strong>
            </p>

            <p>
              <strong>
                We&apos;re also actively hiring Postdocs in the field of radio systems/signal processing and AI.
              </strong>
              <br />
              <strong>
                (Please refer to{' '}
                <a
                  href={labInfo.notionPostdocLink}
                  target="_blank"
                  rel="noreferrer"
                  className="join-inline-link"
                >
                  this link
                </a>{' '}
                for more details!)
              </strong>
            </p>

            <p>
              Our mission is to develop new sensing technologies that perceive the world through entirely new perspectives, prioritizing radio-frequency (RF) signals over conventional optical methods. To achieve this, we pursue interdisciplinary research in various research areas including AI, RF/Radar Signal Processing, Wireless Technologies, and Sensor Fusion.
              <br />
              If you are interested in joining our lab, please contact{' '}
              <strong>
                Prof. Jae-Ho Choi (
                <a href="mailto:jhochoi@dgist.ac.kr" className="join-inline-link">
                  <u>jhochoi@dgist.ac.kr</u>
                </a>
                ) along with your CV and a brief introduction
              </strong>
              .
            </p>
          </div>

          <div className="join-subsection">
            <h2 className="join-subheading">Contact Information</h2>
            <ul className="join-bullet-list">
              <li>Prof. Jae-Ho Choi</li>
              <li>
                E-mail:{' '}
                <a href="mailto:jhochoi@dgist.ac.kr" className="join-inline-link">
                  jhochoi@dgist.ac.kr
                </a>
              </li>
              <li>TEL: {labInfo.phone}</li>
              <li>
                Office: Engineering Building E3,{' '}
                <span
                  className="join-room-anchor"
                  onDoubleClick={handleRoomKnock}
                >
                  <span
                    key={knockSeq}
                    className={`join-room-door-text ${isKnocking ? 'is-knocking' : ''}`}
                  >
                    Room 406
                  </span>

                  {isKnocking && (
                    <span key={`fx-${knockSeq}`} className="join-knock-fx" aria-hidden="true">
                      <span className="join-knock-ring r1" />
                      <span className="join-knock-ring r2" />
                      <span className="join-knock-word w1">똑</span>
                      <span className="join-knock-word w2">똑!</span>
                    </span>
                  )}

                  {showDoorReply && (
                    <span className="join-door-reply" role="status">
                      네, 들어오세요 ☕
                    </span>
                  )}
                </span>
                , DGIST, Daegu 42988, Republic of Korea
              </li>
            </ul>
          </div>

          <div className="join-subsection">
            <h2 className="join-subheading">Location</h2>
            <div className="map-frame">
              <iframe
                title="DGIST IRS Lab Location"
                src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d812.5!2d128.4533465!3d35.7060902!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x356f587a086a08df%3A0x8feff7c081d19e7c!2z7KCE6riw7KCE7J6Q7Lu07ZOo7YSw6rO17ZWZ6rO8IChFMyk!5e0!3m2!1sen!2skr!4v1"
                width="100%"
                height="100%"
                style={{ border: 0, display: 'block' }}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>
        </div>
      </section>

      <style>{`
        .join-simple-content {
          display: flex;
          flex-direction: column;
          gap: var(--space-xl);
          font-family: var(--font-sans);
          font-size: var(--text-body);
          line-height: 1.7;
          color: var(--color-text-primary);
        }

        .join-prose-block {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .join-prose-block p {
          margin: 0;
        }

        .join-inline-link {
          color: var(--color-accent);
          text-decoration: none;
        }

        .join-inline-link:hover {
          text-decoration: underline;
        }

        .join-subsection {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .join-subheading {
          font-family: var(--font-heading);
          font-size: var(--text-h2);
          font-weight: 600;
          color: var(--color-text-primary);
          margin: 0;
        }

        .join-bullet-list {
          list-style: disc;
          padding-left: 22px;
          margin: 0;
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .join-room-anchor {
          position: relative;
          display: inline-block;
          perspective: 240px;
          cursor: pointer;
          user-select: none;
          -webkit-user-select: none;
        }

        .join-room-door-text {
          display: inline-block;
          transform-origin: left center;
          will-change: transform;
        }

        /* Two distinct inward door-hinge pushes + elastic rebounds synced to 0ms & 165ms audio knocks */
        .join-room-door-text.is-knocking {
          animation: joinDoorHingeKnock 0.46s cubic-bezier(0.22, 1, 0.36, 1);
        }

        @keyframes joinDoorHingeKnock {
          0% {
            transform: rotateY(0deg) scale(1) translateX(0);
          }
          12% {
            transform: rotateY(-24deg) scale(0.9) translateX(2.5px) translateY(0.5px);
            color: var(--color-accent);
          }
          26% {
            transform: rotateY(7deg) scale(1.04) translateX(-1px);
          }
          36% {
            transform: rotateY(0deg) scale(1) translateX(0);
          }
          48% {
            transform: rotateY(-28deg) scale(0.88) translateX(3.5px) translateY(-0.5px);
            color: var(--color-accent);
          }
          68% {
            transform: rotateY(9deg) scale(1.05) translateX(-1.2px);
          }
          84% {
            transform: rotateY(-3deg) scale(0.99);
          }
          100% {
            transform: rotateY(0deg) scale(1) translateX(0);
          }
        }

        .join-knock-fx {
          position: absolute;
          inset: 0;
          pointer-events: none;
          z-index: 9;
        }

        .join-knock-ring {
          position: absolute;
          left: 52%;
          top: 50%;
          width: 14px;
          height: 14px;
          border-radius: 50%;
          border: 1.5px solid var(--color-accent);
          transform: translate(-50%, -50%) scale(0.4);
          opacity: 0;
        }

        .join-knock-ring.r1 {
          animation: joinKnockRipple 0.28s ease-out 0s forwards;
        }

        .join-knock-ring.r2 {
          animation: joinKnockRipple 0.3s ease-out 0.165s forwards;
        }

        @keyframes joinKnockRipple {
          0% {
            opacity: 0.85;
            transform: translate(-50%, -50%) scale(0.45);
          }
          100% {
            opacity: 0;
            transform: translate(-50%, -50%) scale(2.6);
          }
        }

        .join-knock-word {
          position: absolute;
          font-family: var(--font-sans);
          font-size: 10.5px;
          font-weight: 700;
          color: var(--color-accent);
          white-space: nowrap;
          opacity: 0;
        }

        .join-knock-word.w1 {
          left: 18%;
          bottom: calc(100% + 1px);
          animation: joinKnockWordPop1 0.32s cubic-bezier(0.22, 1, 0.36, 1) 0s forwards;
        }

        .join-knock-word.w2 {
          left: 62%;
          bottom: calc(100% + 3px);
          animation: joinKnockWordPop2 0.34s cubic-bezier(0.22, 1, 0.36, 1) 0.165s forwards;
        }

        @keyframes joinKnockWordPop1 {
          0% { opacity: 0; transform: translate(-50%, 5px) rotate(-10deg) scale(0.6); }
          35% { opacity: 1; transform: translate(-50%, -3px) rotate(-8deg) scale(1.08); }
          100% { opacity: 0; transform: translate(-50%, -8px) rotate(-12deg) scale(0.92); }
        }

        @keyframes joinKnockWordPop2 {
          0% { opacity: 0; transform: translate(-50%, 5px) rotate(8deg) scale(0.6); }
          35% { opacity: 1; transform: translate(-50%, -4px) rotate(10deg) scale(1.14); }
          100% { opacity: 0; transform: translate(-50%, -10px) rotate(13deg) scale(0.95); }
        }

        .join-door-reply {
          position: absolute;
          left: 50%;
          bottom: calc(100% + 6px);
          transform: translateX(-50%);
          padding: 3px 9px;
          border-radius: 999px;
          background: var(--color-text-primary);
          color: var(--color-bg);
          font-size: 11.5px;
          font-weight: 500;
          line-height: 1.35;
          white-space: nowrap;
          pointer-events: none;
          box-shadow: 0 4px 12px rgba(15, 23, 42, 0.16);
          animation: joinReplyFade 2.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
          z-index: 10;
        }

        @keyframes joinReplyFade {
          0% { opacity: 0; transform: translate(-50%, 4px) scale(0.94); }
          12% { opacity: 1; transform: translate(-50%, 0) scale(1); }
          84% { opacity: 1; transform: translate(-50%, 0) scale(1); }
          100% { opacity: 0; transform: translate(-50%, -2px) scale(0.97); }
        }

        .map-frame {
          width: 100%;
          max-width: 760px;
          height: 360px;
          border: 1px solid var(--color-border);
          border-radius: 6px;
          overflow: hidden;
        }

        @media (max-width: 640px) {
          .map-frame {
            height: 260px;
          }
        }
      `}</style>
    </div>
  );
};
