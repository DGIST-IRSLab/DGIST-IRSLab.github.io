import React, { useState, useEffect } from 'react';
import { Menu, X } from 'lucide-react';
import { ThemeToggle } from '../common/ThemeToggle';
import { GithubIcon } from '../common/GithubIcon';
import { assetUrl } from '../../utils/asset';

interface HeaderProps {
  currentPage: string;
  onNavigate: (page: string) => void;
}

export const Header: React.FC<HeaderProps> = ({ currentPage, onNavigate }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 8);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navItems = [
    { id: 'home', label: 'Home' },
    { id: 'research', label: 'Research' },
    { id: 'pi', label: 'P.I' },
    { id: 'members', label: 'Members' },
    { id: 'publications', label: 'Publications' },
    { id: 'notes', label: 'Notes' },
    { id: 'gallery', label: 'Gallery' },
    { id: 'join', label: 'Join Us' },
  ];

  const handleNavClick = (pageId: string) => {
    onNavigate(pageId);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 100,
        width: '100%',
        height: 'var(--header-height)',
        backgroundColor: scrolled
          ? 'color-mix(in srgb, var(--color-surface) 92%, transparent)'
          : 'var(--color-bg)',
        borderBottom:
          scrolled || mobileMenuOpen ? '1px solid var(--color-border)' : '1px solid transparent',
        backdropFilter: scrolled ? 'blur(10px)' : 'none',
        WebkitBackdropFilter: scrolled ? 'blur(10px)' : 'none',
        transition: 'background-color 0.28s ease, border-bottom-color 0.28s ease',
      }}
    >
      <div
        className="container"
        style={{
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        {/* Left: Affiliation & Identity (DGIST | IRS Lab) */}
        <div className="header-brand-group">
          <a
            href="https://www.dgist.ac.kr/kor/index.do"
            target="_blank"
            rel="noreferrer"
            className="header-dgist-link"
            title="DGIST (Daegu Gyeongbuk Institute of Science and Technology)"
          >
            <img
              src={assetUrl('/images/logopic/dgist_header_light.png')}
              alt="DGIST"
              className="header-dgist-logo logo-light-only"
            />
            <img
              src={assetUrl('/images/logopic/dgist_header_dark.png')}
              alt="DGIST"
              className="header-dgist-logo logo-dark-only"
            />
          </a>

          <span className="header-brand-divider" aria-hidden="true" />

          <div
            onClick={() => handleNavClick('home')}
            className="header-brand-wrap"
            title="IRS Lab — DGIST"
          >
            <img
              src={assetUrl('/images/logopic/lab_text_light.png')}
              alt="IRS Lab"
              className="header-lab-logo logo-light-only"
            />
            <img
              src={assetUrl('/images/logopic/lab_text_dark.png')}
              alt="IRS Lab"
              className="header-lab-logo logo-dark-only"
            />
          </div>
        </div>

        {/* Center / Right: Desktop Navigation */}
        <nav className="desktop-nav">
          {navItems.map((item) => {
            const isActive =
              currentPage === item.id ||
              (item.id === 'members' && currentPage === 'people') ||
              (item.id === 'notes' && currentPage === 'blog');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`desktop-nav-link ${isActive ? 'is-active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
              >
                <span className="nav-label-text" data-label={item.label}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Right Utilities: GitHub & Theme Toggle */}
        <div className="header-utils-group">

          {/* GitHub Organization Link */}
          <a
            href="https://github.com/DGIST-IRSLab"
            target="_blank"
            rel="noreferrer"
            className="header-github-btn"
            title="DGIST IRS Lab on GitHub (DGIST-IRSLab)"
            aria-label="DGIST IRS Lab on GitHub"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '34px',
              height: '34px',
              color: 'var(--color-text-secondary)',
              transition: 'color var(--transition-fast), transform var(--transition-fast)',
              borderRadius: 'var(--radius-xs)',
              textDecoration: 'none',
            }}
          >
            <GithubIcon size={18} />
          </a>

          {/* Theme Switcher */}
          <ThemeToggle />

          {/* Mobile Menu Trigger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="mobile-nav-toggle"
            aria-label="Toggle navigation menu"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '34px',
              height: '34px',
              padding: 0,
              background: 'none',
              border: 'none',
              color: 'var(--color-text-secondary)',
              cursor: 'pointer',
            }}
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div
          className="mobile-drawer"
          style={{
            position: 'absolute',
            top: 'var(--header-height)',
            left: 0,
            width: '100%',
            backgroundColor: 'var(--color-surface)',
            borderBottom: '1px solid var(--color-border)',
            padding: 'var(--space-md) var(--space-lg)',
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-xs)',
            boxShadow: '0 10px 25px rgba(0,0,0,0.1)',
          }}
        >
          {navItems.map((item) => {
            const isActive =
              currentPage === item.id ||
              (item.id === 'members' && currentPage === 'people') ||
              (item.id === 'notes' && currentPage === 'blog');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'transparent',
                  border: 'none',
                  fontFamily: 'var(--font-sans)',
                  fontSize: '15px',
                  fontWeight: isActive ? 700 : 400,
                  color: isActive ? 'var(--color-text-primary)' : 'rgba(128, 128, 128, 0.85)',
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
              >
                <span
                  style={{
                    lineHeight: 1.18,
                    paddingBottom: '0px',
                    borderBottom: isActive
                      ? '1.25px solid #000000'
                      : '1.25px solid transparent',
                  }}
                  className="mobile-nav-label-span"
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <style>{`
        .header-brand-group {
          display: flex;
          align-items: center;
          gap: 11px;
          flex-shrink: 0;
        }
        .header-brand-wrap {
          cursor: pointer;
          display: flex;
          align-items: center;
          user-select: none;
          transition: opacity var(--transition-fast), transform var(--transition-fast);
        }
        .header-brand-wrap:hover {
          opacity: 0.88;
          transform: translateY(-0.5px);
        }
        .header-brand-divider {
          width: 1px;
          height: 16px;
          background-color: var(--color-border-strong);
          opacity: 0.7;
          flex-shrink: 0;
        }
        .header-lab-logo {
          height: clamp(13.78px, 1.76vw, 16.63px);
          width: auto;
          object-fit: contain;
          display: block;
          transition: opacity var(--transition-fast), transform var(--transition-fast);
        }
        .header-dgist-link {
          display: inline-flex;
          align-items: center;
          text-decoration: none;
          opacity: 0.9;
          transition: opacity var(--transition-fast), transform var(--transition-fast);
        }
        .header-dgist-link:hover {
          opacity: 1;
          transform: translateY(-0.5px);
        }
        .header-dgist-logo {
          height: clamp(14.5px, 1.85vw, 17.5px);
          width: auto;
          object-fit: contain;
          display: block;
        }
        .header-lab-logo.logo-light-only,
        .header-dgist-logo.logo-light-only {
          display: block;
        }
        .header-lab-logo.logo-dark-only,
        .header-dgist-logo.logo-dark-only {
          display: none;
        }
        [data-theme='dark'] .header-lab-logo.logo-light-only,
        [data-theme='dark'] .header-dgist-logo.logo-light-only {
          display: none;
        }
        [data-theme='dark'] .header-lab-logo.logo-dark-only,
        [data-theme='dark'] .header-dgist-logo.logo-dark-only {
          display: block;
        }

        .desktop-nav {
          display: none;
          align-items: center;
          gap: 6px;
        }

        .desktop-nav-link {
          position: relative;
          background: transparent;
          border: none;
          padding: 0.3rem 0.8rem;
          font-family: var(--font-sans);
          font-size: 0.92rem;
          font-weight: 400;
          color: rgba(33, 37, 41, 0.66);
          cursor: pointer;
          transition: color 0.18s ease;
          outline: none;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }

        [data-theme='dark'] .desktop-nav-link {
          color: rgba(241, 245, 249, 0.66);
        }

        [data-theme='dark'] .mobile-nav-label-span {
          border-bottom-color: #ffffff;
        }

        .desktop-nav-link .nav-label-text {
          position: relative;
          display: inline-flex;
          flex-direction: column;
          align-items: center;
          z-index: 1;
          line-height: 1.18;
          padding-bottom: 0;
          transition: color 0.18s ease;
        }

        /* Reserve bold width so toggling active item never shifts adjacent links */
        .desktop-nav-link .nav-label-text::before {
          content: attr(data-label);
          font-weight: 700;
          height: 0;
          visibility: hidden;
          overflow: hidden;
          user-select: none;
          pointer-events: none;
        }

        /* Crisp pure-black 1.25px underline (exact midpoint between 1px and 1.5px) */
        .desktop-nav-link .nav-label-text::after {
          content: '';
          position: absolute;
          bottom: 0;
          left: 0;
          right: 0;
          height: 1.25px;
          background-color: #000000;
          transform: scaleX(0);
          transform-origin: center;
          transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);
          pointer-events: none;
        }

        [data-theme='dark'] .desktop-nav-link .nav-label-text::after {
          background-color: #ffffff;
        }

        .desktop-nav-link:hover,
        .desktop-nav-link:focus-visible {
          color: #000000;
          background-color: transparent;
        }

        [data-theme='dark'] .desktop-nav-link:hover,
        [data-theme='dark'] .desktop-nav-link:focus-visible {
          color: #ffffff;
          background-color: transparent;
        }

        .desktop-nav-link:hover .nav-label-text::after,
        .desktop-nav-link:focus-visible .nav-label-text::after {
          transform: scaleX(1);
        }

        .desktop-nav-link.is-active {
          color: #000000;
          font-weight: 700;
          background-color: transparent;
        }

        [data-theme='dark'] .desktop-nav-link.is-active {
          color: #ffffff;
          font-weight: 700;
          background-color: transparent;
        }

        .desktop-nav-link.is-active .nav-label-text::after {
          transform: scaleX(1);
        }

        .desktop-nav-link.is-active:hover {
          color: #000000;
          background-color: transparent;
        }

        [data-theme='dark'] .desktop-nav-link.is-active:hover {
          color: #ffffff;
          background-color: transparent;
        }


        .header-utils-group {
          display: flex;
          align-items: center;
          gap: var(--space-md);
          flex-shrink: 0;
        }

        .header-github-btn:hover {
          color: var(--color-text-primary) !important;
          transform: translateY(-1.5px) scale(1.08);
        }

        @media (max-width: 640px) {
          .header-brand-group {
            gap: 7px;
          }
          .header-dgist-logo {
            height: 13px;
          }
          .header-lab-logo {
            height: 12.35px;
          }
          .header-brand-divider {
            height: 12px;
          }
          .header-utils-group {
            gap: 8px;
          }
        }
        @media (max-width: 400px) {
          .header-brand-group {
            gap: 5px;
          }
          .header-dgist-logo {
            height: 11.5px;
          }
          .header-lab-logo {
            height: 10.93px;
          }
          .header-brand-divider {
            height: 11px;
          }
          .header-utils-group {
            gap: 4px;
          }
        }
        @media (min-width: 960px) and (max-width: 1120px) {
          .desktop-nav {
            gap: 2px;
          }
          .desktop-nav-link {
            padding: 0.3rem 0.56rem;
            font-size: 0.89rem;
          }
        }
        @media (min-width: 960px) {
          .desktop-nav {
            display: flex !important;
          }
          .mobile-nav-toggle {
            display: none !important;
          }
        }
        @media (max-width: 959px) {
          .desktop-nav {
            display: none !important;
          }
          .mobile-nav-toggle {
            display: inline-flex !important;
          }
        }
      `}</style>
    </header>
  );
};
