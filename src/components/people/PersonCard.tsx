import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Mail, Globe, ExternalLink, GraduationCap } from 'lucide-react';
import type { Person } from '../../types';
import { getSpecialPhoto } from '../../data/people';
import { assetUrl } from '../../utils/asset';
import {
  PoseCardSparkles,
  PoseKeypointStage,
  playPosePpyororongChime,
} from './PoseKeypointEasterEgg';
import { VlaSo101Stage } from './VlaSo101EasterEgg';
import { AutonomousDrivingStage } from './AutonomousDrivingEasterEgg';
import { VitalSignStage } from './VitalSignEasterEgg';
import { RoboticSarStage } from './RoboticSarEasterEgg';
import { DigitalTwinStage } from './DigitalTwinEasterEgg';
import { WifiBfiStage } from './WifiBfiEasterEgg';
import { RadarFusionDepthStage } from './RadarFusionDepthEasterEgg';
import { AiDspStage } from './AiDspEasterEgg';

interface PersonCardProps {
  person: Person;
  compact?: boolean;
  onNavigate?: (page: string, anchorId?: string) => void;
}

const getRoleBadgeClass = (role: string): string => {
  switch (role) {
    case 'Professor':
      return 'role-badge-prof';
    case 'Postdoc Fellow':
      return 'role-badge-postdoc';
    case 'Ph.D. Student':
    case 'Integrated M.S./Ph.D.':
    case 'Integrated Ph.D.':
    case 'Joint MS & PhD':
      return 'role-badge-phd';
    case 'MS Student':
      return 'role-badge-ms';
    case 'Undergraduate Researcher':
      return 'role-badge-intern';
    case 'Alumni':
      return 'role-badge-alumni';
    default:
      return 'role-badge-default';
  }
};

export const PersonCard: React.FC<PersonCardProps> = ({ person, onNavigate }) => {
  const [imageError, setImageError] = useState(false);
  const [specialError, setSpecialError] = useState(false);
  const [showPoseEgg, setShowPoseEgg] = useState(false);
  const [isPoseClosing, setIsPoseClosing] = useState(false);
  const [showPoseSparkles, setShowPoseSparkles] = useState(false);
  const [poseSeq, setPoseSeq] = useState(0);

  const closeStartTimerRef = useRef<number | null>(null);
  const unmountTimerRef = useRef<number | null>(null);
  const sparkleTimerRef = useRef<number | null>(null);

  const isPI = person.id === 'jaeho-choi' || person.role === 'Professor';
  const isJaehyeon = person.id === 'jaehyeon-kim';
  const isSeungeun = person.id === 'seungeun-kang';
  const isEunchan = person.id === 'eunchan-kim';
  const isMinkyoung = person.id === 'minkyoung-shim';
  const isJeongwoo = person.id === 'jeongwoo-han';
  const isJihyuck = person.id === 'jihyuck-hong';
  const isBumjoon = person.id === 'bumjoon-kim';
  const isJaeryong = person.id === 'jaeryong-lee';
  const isDonguk = person.id === 'donguk-ko';
  const hasRoleEasterEgg =
    isJaehyeon ||
    isSeungeun ||
    isEunchan ||
    isMinkyoung ||
    isJeongwoo ||
    isJihyuck ||
    isBumjoon ||
    isJaeryong ||
    isDonguk;
  const homeUrl = isPI && onNavigate ? undefined : (person.website || person.googleScholar || person.cvUrl || person.github);
  const specialPhoto = getSpecialPhoto(person);
  const hasSpecial = Boolean(specialPhoto && !specialError);

  const clearPoseTimers = useCallback(() => {
    if (closeStartTimerRef.current !== null) {
      window.clearTimeout(closeStartTimerRef.current);
      closeStartTimerRef.current = null;
    }
    if (unmountTimerRef.current !== null) {
      window.clearTimeout(unmountTimerRef.current);
      unmountTimerRef.current = null;
    }
    if (sparkleTimerRef.current !== null) {
      window.clearTimeout(sparkleTimerRef.current);
      sparkleTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearPoseTimers();
  }, [clearPoseTimers]);

  const handleRoleBadgeClick = useCallback(() => {
    if (!hasRoleEasterEgg) return;
    window.getSelection()?.removeAllRanges();
    clearPoseTimers();

    if (showPoseEgg && !isPoseClosing) {
      playPosePpyororongChime(false);
      setIsPoseClosing(true);
      setShowPoseSparkles(false);
      unmountTimerRef.current = window.setTimeout(() => {
        setShowPoseEgg(false);
        setIsPoseClosing(false);
      }, 320);
      return;
    }

    playPosePpyororongChime(true);
    setPoseSeq((prev) => prev + 1);
    setIsPoseClosing(false);
    setShowPoseEgg(true);
    setShowPoseSparkles(true);

    sparkleTimerRef.current = window.setTimeout(() => {
      setShowPoseSparkles(false);
    }, 920);

    closeStartTimerRef.current = window.setTimeout(() => {
      setIsPoseClosing(true);
    }, 4800);

    unmountTimerRef.current = window.setTimeout(() => {
      setShowPoseEgg(false);
      setIsPoseClosing(false);
    }, 5120);
  }, [clearPoseTimers, hasRoleEasterEgg, isPoseClosing, showPoseEgg]);

  const handleCardClick = (e: React.MouseEvent) => {
    if (isPI && onNavigate) {
      e.preventDefault();
      onNavigate('pi');
    }
  };

  const renderPhotoContent = () => (
    <>
      {!imageError ? (
        <img
          src={assetUrl(person.photo)}
          alt={person.name}
          onError={() => setImageError(true)}
          loading="lazy"
          className={`person-photo-img person-photo-standard ${hasSpecial ? 'has-special' : ''}`}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'center 20%',
            display: 'block',
          }}
        />
      ) : (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--color-text-dim)',
            fontFamily: 'var(--font-mono)',
            fontSize: '13px',
          }}
        >
          TBD
        </div>
      )}

      {hasSpecial && (
        <img
          src={assetUrl(specialPhoto)}
          alt={`${person.name} special`}
          onError={() => setSpecialError(true)}
          loading="lazy"
          className="person-photo-img person-photo-special"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: person.specialPhotoObjectPosition || 'center 20%',
            display: 'block',
          }}
        />
      )}
    </>
  );

  return (
    <div
      className="person-academic-card"
      id={person.id}
      style={{
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Sharp Rectangular Portrait Frame (MIT Editorial Style, 4:5 aspect ratio) */}
      <div className="person-photo-stage-wrap" style={{ position: 'relative', width: '100%' }}>
        {hasRoleEasterEgg && showPoseSparkles && <PoseCardSparkles key={`sp-${poseSeq}`} />}

        <div
          className={`person-photo-container ${
            hasRoleEasterEgg && showPoseSparkles ? 'is-pose-frame-pop' : ''
          }`}
          style={{
            position: 'relative',
            width: '100%',
            aspectRatio: '4 / 5',
            backgroundColor: 'var(--color-bg-tertiary)',
            overflow: 'hidden',
          }}
        >
          {isPI && onNavigate ? (
            <div
              onClick={handleCardClick}
              aria-label={`${person.name}'s PI page`}
              style={{
                position: 'relative',
                display: 'block',
                width: '100%',
                height: '100%',
                cursor: 'pointer',
              }}
            >
              {renderPhotoContent()}
            </div>
          ) : homeUrl ? (
            <a
              href={homeUrl}
              target="_blank"
              rel="noreferrer"
              aria-label={`${person.name}'s homepage`}
              style={{
                position: 'relative',
                display: 'block',
                width: '100%',
                height: '100%',
                cursor: 'pointer',
              }}
            >
              {renderPhotoContent()}
            </a>
          ) : (
            renderPhotoContent()
          )}

          {isJaehyeon && showPoseEgg && (
            <PoseKeypointStage key={`pose-${poseSeq}`} isClosing={isPoseClosing} />
          )}
          {isSeungeun && showPoseEgg && (
            <VlaSo101Stage key={`vla-${poseSeq}`} isClosing={isPoseClosing} />
          )}
          {isEunchan && showPoseEgg && (
            <AutonomousDrivingStage key={`ad-${poseSeq}`} isClosing={isPoseClosing} />
          )}
          {isMinkyoung && showPoseEgg && (
            <VitalSignStage key={`vs-${poseSeq}`} isClosing={isPoseClosing} />
          )}
          {isJeongwoo && showPoseEgg && (
            <RoboticSarStage key={`sar-${poseSeq}`} isClosing={isPoseClosing} />
          )}
          {isJihyuck && showPoseEgg && (
            <DigitalTwinStage key={`dt-${poseSeq}`} isClosing={isPoseClosing} />
          )}
          {isBumjoon && showPoseEgg && (
            <WifiBfiStage key={`bfi-${poseSeq}`} isClosing={isPoseClosing} />
          )}
          {isJaeryong && showPoseEgg && (
            <RadarFusionDepthStage key={`rfd-${poseSeq}`} isClosing={isPoseClosing} />
          )}
          {isDonguk && showPoseEgg && (
            <AiDspStage key={`aidsp-${poseSeq}`} isClosing={isPoseClosing} />
          )}
        </div>
      </div>

      {/* Unboxed Flush-Left Info Body */}
      <div
        className="person-card-body"
        style={{
          padding: '10px 0 2px 0',
          display: 'flex',
          flexDirection: 'column',
          flexGrow: 1,
          gap: '6px',
        }}
      >
        <div
          className="person-name-row"
          style={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            gap: '4px',
            flexWrap: 'wrap',
          }}
        >
          <h4
            className="member-name-heading"
            style={{
              fontFamily: 'var(--font-sans)',
              fontSize: 'var(--text-h3)',
              fontWeight: 600,
              color: 'var(--color-text-primary)',
              lineHeight: 1.3,
              margin: 0,
            }}
          >
            {isPI && onNavigate ? (
              <span
                onClick={handleCardClick}
                className="member-name-link"
                style={{
                  color: 'inherit',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  transition: 'color var(--transition-fast)',
                }}
              >
                <span>{person.name}</span>
                <ExternalLink size={11} className="member-name-icon" style={{ opacity: 0.5, flexShrink: 0 }} />
              </span>
            ) : homeUrl ? (
              <a
                href={homeUrl}
                target="_blank"
                rel="noreferrer"
                className="member-name-link"
                style={{
                  color: 'inherit',
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  transition: 'color var(--transition-fast)',
                }}
              >
                <span>{person.name}</span>
                <ExternalLink size={11} className="member-name-icon" style={{ opacity: 0.5, flexShrink: 0 }} />
              </a>
            ) : (
              <span>{person.name}</span>
            )}
          </h4>
        </div>

        {/* Role Badge under name (Plain text for Alumni like original site) */}
        <div className="person-role-badge-wrap">
          {person.role === 'Alumni' ? (
            <span className="person-alumni-dest-simple">
              {person.title.includes('(') ? (
                <>
                  {person.title.slice(0, person.title.indexOf('(')).trim()}
                  <br />
                  {person.title.slice(person.title.indexOf('('))}
                </>
              ) : (
                <>
                  {person.title}
                  {person.alumniPeriod && (
                    <>
                      <br />
                      ({person.alumniPeriod})
                    </>
                  )}
                </>
              )}
            </span>
          ) : hasRoleEasterEgg ? (
            <span className="person-pose-badge-anchor">
              <span
                className={`person-role-badge ${getRoleBadgeClass(person.role)} is-pose-easter-trigger ${
                  showPoseSparkles ? 'is-pose-badge-pop' : ''
                } ${showPoseEgg && !isPoseClosing ? 'is-pose-badge-active' : ''}`}
                title={`${person.title} — Click to preview research`}
                onClick={handleRoleBadgeClick}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleRoleBadgeClick();
                  }
                }}
                role="button"
                tabIndex={0}
              >
                {person.title}
              </span>
              {showPoseSparkles && (
                <span key={`bs-${poseSeq}`} className="person-pose-badge-stars" aria-hidden="true">
                  <span className="bstar s-left">✦</span>
                  <span className="bstar s-right">✦</span>
                </span>
              )}
            </span>
          ) : (
            <span className={`person-role-badge ${getRoleBadgeClass(person.role)}`} title={person.title}>
              {person.title}
            </span>
          )}
        </div>

        {/* Alumni Destination (Simple text like original site) */}
        {person.alumniDestination && (
          <div className="person-alumni-dest-simple">
            {person.alumniDestination}
          </div>
        )}

        {/* Links & Email row */}
        {(person.email || person.website || person.googleScholar) && (
          <div
            className="person-card-links"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              flexWrap: 'wrap',
              marginTop: '2px',
            }}
          >
            {person.email && (
              <a
                href={`mailto:${person.email}`}
                title={person.email}
                aria-label={`Email ${person.name}`}
                className="person-social-link"
                style={{
                  color: 'var(--color-text-primary)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  transition: 'color var(--transition-fast)',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--color-accent)')}
                onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--color-text-primary)')}
              >
                <Mail size={13} />
              </a>
            )}

            {person.website && (
              <a
                href={person.website}
                target="_blank"
                rel="noreferrer"
                title="Personal Webpage"
                aria-label={`${person.name}'s website`}
                className="person-social-link"
                style={{
                  color: 'var(--color-text-primary)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  transition: 'color var(--transition-fast)',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--color-accent)')}
                onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--color-text-primary)')}
              >
                <Globe size={13} />
              </a>
            )}

            {person.googleScholar && (
              <a
                href={person.googleScholar}
                target="_blank"
                rel="noreferrer"
                title="Google Scholar"
                aria-label={`${person.name}'s Google Scholar`}
                className="person-social-link"
                style={{
                  color: 'var(--color-text-primary)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  transition: 'color var(--transition-fast)',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--color-accent)')}
                onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--color-text-primary)')}
              >
                <GraduationCap size={13} />
              </a>
            )}

            {person.email && (
              <a
                href={`mailto:${person.email}`}
                className="person-email-text"
              >
                {person.email}
              </a>
            )}
          </div>
        )}
      </div>

      <style>{`
        .person-academic-card {
          background: transparent;
          border: none;
          border-radius: 0 !important;
          padding: 0 !important;
        }
        .person-photo-container {
          border-radius: 0 !important;
          overflow: hidden;
          border: 1px solid var(--color-border);
        }
        .person-photo-img {
          transition: opacity 0.35s ease, transform 0.35s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .person-photo-standard {
          opacity: 1;
          z-index: 1;
        }
        .person-academic-card:hover .person-photo-standard:not(.has-special) {
          transform: scale(1.025);
        }
        .person-photo-special {
          opacity: 0;
          z-index: 2;
          transform: scale(1.02);
          pointer-events: none;
        }
        .person-photo-container:hover .person-photo-special {
          opacity: 1;
          transform: scale(1);
        }
        .person-photo-container:hover .person-photo-standard.has-special {
          opacity: 0;
        }

        /* Role Badges (Matched with original site Bootstrap badges) */
        .person-role-badge-wrap {
          display: flex;
          align-items: center;
          gap: 5px;
          margin-top: 1px;
          margin-bottom: 1px;
        }

        .person-photo-container.is-pose-frame-pop {
          animation: personPoseFramePop 0.56s cubic-bezier(0.34, 1.56, 0.64, 1);
        }

        @keyframes personPoseFramePop {
          0% {
            transform: scale(0.92) translateY(6px) rotate(-1.6deg);
          }
          52% {
            transform: scale(1.035) translateY(-4px) rotate(0.8deg);
            box-shadow: 0 10px 26px rgba(23, 145, 255, 0.28);
            border-color: rgba(71, 255, 255, 0.65);
          }
          100% {
            transform: scale(1) translateY(0) rotate(0deg);
          }
        }

        .person-role-badge.is-pose-easter-trigger {
          cursor: pointer;
          user-select: none;
          -webkit-user-select: none;
          transition: transform 0.18s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.2s ease,
            filter 0.18s ease;
        }

        .person-role-badge.is-pose-easter-trigger:hover {
          transform: translateY(-1px);
          box-shadow: 0 3px 10px rgba(23, 145, 255, 0.34);
          filter: brightness(1.06);
        }

        .person-role-badge.is-pose-easter-trigger:active {
          transform: scale(0.94);
        }

        .person-role-badge.is-pose-badge-pop {
          animation: personPoseBadgePop 0.44s cubic-bezier(0.34, 1.56, 0.64, 1);
        }

        .person-role-badge.is-pose-badge-active {
          box-shadow: 0 0 0 1.5px rgba(71, 255, 255, 0.7), 0 3px 12px rgba(23, 145, 255, 0.35);
        }

        @keyframes personPoseBadgePop {
          0% {
            transform: scale(0.9);
          }
          50% {
            transform: scale(1.08) translateY(-1.5px);
          }
          100% {
            transform: scale(1);
          }
        }

        .person-pose-badge-anchor {
          position: relative;
          display: inline-flex;
          align-items: center;
          max-width: 100%;
        }

        .person-pose-badge-stars {
          position: absolute;
          inset: 0;
          pointer-events: none;
          overflow: visible;
        }

        .person-pose-badge-stars .bstar {
          position: absolute;
          font-size: 0.78rem;
          line-height: 1;
          opacity: 0;
          animation: personPoseBadgeStarTwinkle 0.82s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        .person-pose-badge-stars .bstar.s-left {
          left: -6px;
          top: -6px;
          color: #fbbf24;
          text-shadow: 0 0 6px rgba(251, 191, 36, 0.75);
        }

        .person-pose-badge-stars .bstar.s-right {
          right: -9px;
          top: -5px;
          color: var(--key-blue-2);
          text-shadow: 0 0 8px rgba(71, 255, 255, 0.85);
          animation-delay: 55ms;
        }

        @keyframes personPoseBadgeStarTwinkle {
          0% {
            opacity: 0;
            transform: scale(0.2) rotate(-45deg);
          }
          38% {
            opacity: 1;
            transform: scale(1.3) rotate(20deg);
          }
          100% {
            opacity: 0;
            transform: translateY(-6px) scale(0.4) rotate(95deg);
          }
        }

        .person-role-badge {
          display: inline-block;
          font-family: var(--font-sans);
          font-size: 0.75rem;
          font-weight: 500;
          padding: 0.35em 0.65em;
          border-radius: 0.375rem;
          line-height: 1;
          color: #ffffff;
          text-align: center;
          white-space: nowrap;
          vertical-align: baseline;
          border: none;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 100%;
        }

        /* Professor & Postdoc Fellow Badge (--key-blue-1: #003BD1) */
        .role-badge-prof,
        .role-badge-postdoc {
          background-color: var(--key-blue-1);
          color: #ffffff;
        }

        /* Ph.D. / Integrated / M.S. Student Badge (--key-blue-2: #1791FF) */
        .role-badge-phd,
        .role-badge-ms {
          background-color: var(--key-blue-2);
          color: #ffffff;
        }

        /* Undergraduate Researcher & Alumni Badge (Bootstrap secondary #6c757d) */
        .role-badge-intern,
        .role-badge-alumni,
        .role-badge-default {
          background-color: #6c757d;
          color: #ffffff;
        }

        /* Simple Alumni Destination Text */
        .person-alumni-dest-simple {
          font-family: var(--font-sans);
          font-size: var(--text-body);
          color: var(--color-text-primary);
          line-height: 1.4;
        }

        /* Email Address Text next to Icons */
        .person-email-text {
          font-family: var(--font-sans);
          font-size: clamp(0.72rem, 1.4vw, 0.88rem);
          color: var(--color-text-primary);
          text-decoration: none;
          line-height: 1.4;
          overflow-wrap: anywhere;
          word-break: break-word;
          transition: color var(--transition-fast);
        }

        .person-email-text:hover {
          color: var(--color-accent);
        }

        .member-name-link:hover {
          color: var(--color-accent) !important;
          text-decoration: underline;
        }
        .member-name-link:hover .member-name-icon {
          opacity: 1 !important;
          color: var(--color-accent);
        }
        .person-social-link {
          transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), color 0.15s ease !important;
        }
        .person-social-link:hover {
          transform: scale(1.15);
        }

        @media (max-width: 640px) {
          .person-photo-container {
            max-height: 200px;
          }
          .person-card-body {
            padding: 6px 0 1px 0 !important;
            gap: 3px !important;
          }
          .person-role-badge {
            font-size: 0.62rem !important;
            padding: 0.3em 0.5em !important;
          }
          .member-name-heading {
            font-size: 12px !important;
            line-height: 1.25 !important;
          }
          .person-alumni-dest-simple {
            font-size: 0.72rem !important;
            line-height: 1.3 !important;
          }
          .person-email-text {
            display: none !important;
          }
          .person-card-links {
            gap: 6px !important;
          }
        }
      `}</style>
    </div>
  );
};
