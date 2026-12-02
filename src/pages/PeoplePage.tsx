import React from 'react';
import { professor, postdocs, graduateStudents, undergraduateResearchers, alumni, internHistory } from '../data/people';
import { PersonCard } from '../components/people/PersonCard';
import { SectionHeader } from '../components/common/SectionHeader';
import { HardwareEasterEggSection } from '../components/people/HardwareEasterEggSection';

interface PeoplePageProps {
  onNavigate: (page: string, anchorId?: string) => void;
}

export const PeoplePage: React.FC<PeoplePageProps> = ({ onNavigate }) => {
  return (
    <div className="people-page-root" style={{ paddingBottom: 'var(--space-section)' }}>
      {/* Header */}
      <section
        style={{
          paddingTop: 'var(--space-2xl)',
          paddingBottom: 'var(--space-sm)',
        }}
      >
        <div className="container">
          <h1 className="h1-title">
            Members
          </h1>
        </div>
      </section>

      {/* Principal Investigator */}
      <section className="members-section" style={{ paddingTop: 'var(--space-xs)' }}>
        <div className="container">
          <SectionHeader
            title="Principal Investigator"
          />
          <div className="members-grid">
            <PersonCard person={professor} onNavigate={onNavigate} />
          </div>
        </div>
      </section>

      {/* Postdoctoral Fellows */}
      <section className="members-section">
        <div className="container">
          <SectionHeader
            title="Postdoctoral Fellows"
          />

          <div className="members-grid">
            {postdocs.map((person) => (
              <PersonCard key={person.id} person={person} />
            ))}
          </div>
        </div>
      </section>

      {/* Graduate Students */}
      <section className="members-section">
        <div className="container">
          <SectionHeader
            title="Graduate Students"
            rightContent={
              <span className="grad-badge-easter-hint">
                <span className="grad-hint-spark" aria-hidden="true">
                  ✦
                </span>
                <span>
                  Click a <span className="grad-hint-badge-chip">role badge</span> to preview research
                </span>
              </span>
            }
          />

          <div className="members-grid">
            {graduateStudents.map((person) => (
              <PersonCard key={person.id} person={person} />
            ))}
          </div>
        </div>
      </section>

      {/* Undergraduate Researchers */}
      <section className="members-section">
        <div className="container">
          <SectionHeader
            title="Undergraduate Researchers"
          />

          <div className="members-grid">
            {undergraduateResearchers.map((person) => (
              <PersonCard key={person.id} person={person} />
            ))}
          </div>
        </div>
      </section>

      {/* Alumni Section */}
      <section className="members-section">
        <div className="container">
          <SectionHeader
            title="Alumni"
          />

          <div className="members-grid">
            {alumni.map((person) => (
              <PersonCard key={person.id} person={person} />
            ))}
          </div>
        </div>
      </section>

      {/* Intern History */}
      <section className="members-section">
        <div className="container">
          <SectionHeader
            title="Research Interns"
            actionText="Join the Lab"
            onActionClick={() => onNavigate('join')}
          />

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
              fontSize: 'var(--text-body)',
              color: 'var(--color-text-primary)',
              lineHeight: 1.7,
            }}
          >
            {internHistory.map((cohort, i) => (
              <div key={i} className="intern-row">
                <strong style={{ fontWeight: 700 }}>[{cohort.period}]</strong>{' '}
                <span>{cohort.names.join(', ')}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Hardware Members */}
      <HardwareEasterEggSection />

      <style>{`
        .members-section {
          padding-top: var(--space-2xl);
        }

        .grad-badge-easter-hint {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-family: var(--font-sans);
          font-size: 0.82rem;
          font-weight: 450;
          letter-spacing: -0.01em;
          color: #64748b;
          line-height: 1.4;
          user-select: none;
        }

        [data-theme='dark'] .grad-badge-easter-hint {
          color: #94a3b8;
        }

        .grad-hint-spark {
          display: inline-block;
          font-size: 0.78rem;
          color: var(--key-blue-2);
          opacity: 0.95;
          animation: gradHintSparklePulse 3.2s ease-in-out infinite;
        }

        [data-theme='dark'] .grad-hint-spark {
          color: #38bdf8;
        }

        .grad-hint-badge-chip {
          display: inline-block;
          padding: 0.14em 0.5em;
          margin: 0 1px;
          border-radius: 0.32rem;
          background-color: rgba(23, 145, 255, 0.12);
          border: 1px solid rgba(23, 145, 255, 0.28);
          color: var(--key-blue-2);
          font-weight: 600;
          font-size: 0.76rem;
          line-height: 1.25;
          vertical-align: baseline;
        }

        [data-theme='dark'] .grad-hint-badge-chip {
          background-color: rgba(56, 189, 248, 0.14);
          border-color: rgba(56, 189, 248, 0.34);
          color: #38bdf8;
        }

        @keyframes gradHintSparklePulse {
          0%, 100% {
            transform: scale(0.92);
            opacity: 0.72;
          }
          50% {
            transform: scale(1.16);
            opacity: 1;
          }
        }

        .members-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
          gap: var(--space-lg);
        }

        @media (max-width: 1024px) {
          .members-grid {
            grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
            gap: var(--space-md);
          }
        }

        @media (max-width: 640px) {
          .members-section {
            padding-top: var(--space-xl);
          }

          .grad-badge-easter-hint {
            font-size: 0.74rem;
            gap: 4px;
          }

          .grad-hint-badge-chip {
            font-size: 0.7rem;
            padding: 0.1em 0.42em;
          }

          .members-grid {
            grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
            gap: 8px !important;
          }

          .intern-row {
            flex-direction: column !important;
            align-items: flex-start !important;
            gap: 4px !important;
          }

          .intern-period {
            min-width: auto !important;
          }
        }

        @media (max-width: 380px) {
          .members-grid {
            gap: 6px !important;
          }
        }
      `}</style>
    </div>
  );
};

export const MembersPage = PeoplePage;
