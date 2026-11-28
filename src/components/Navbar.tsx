import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Menu, X } from 'lucide-react';
import type { AppPage } from '../types/workspace';
import { useScrolledPast } from '../utils/motion';
import { getPathForPage } from '../utils/navigation';
import { BrieflyLogoMark } from './BrieflyLogo';

interface NavbarProps {
  activePage: AppPage;
  historyCount: number;
  onNavigate: (page: AppPage) => void;
  onStartSummarizing: () => void;
}

const NAV_ITEMS: { id: AppPage; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'summarizer', label: 'Summarizer' },
  { id: 'analysis', label: 'Analysis Results' },
  { id: 'study', label: 'Smart Study Mode' },
  { id: 'history', label: 'History' },
];

export function Navbar({
  activePage,
  historyCount,
  onNavigate,
  onStartSummarizing,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);
  const toggleButtonRef = useRef<HTMLButtonElement | null>(null);
  const isScrolled = useScrolledPast(8);

  const closeMenu = () => setMobileMenuOpen(false);

  // Close mobile menu when route changes
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [activePage]);

  // Support Escape key, outside click, and desktop resize cleanup for the mobile drawer
  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        toggleButtonRef.current?.focus();
      }
    };

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (headerRef.current && target && !headerRef.current.contains(target)) {
        setMobileMenuOpen(false);
      }
    };

    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      window.removeEventListener('resize', handleResize);
    };
  }, [mobileMenuOpen]);

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, page: AppPage) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    closeMenu();
    onNavigate(page);
  };

  const handlePrimaryCtaClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    closeMenu();
    onStartSummarizing();
  };

  const primaryCtaLabel =
    activePage === 'home' || activePage === 'summarizer' ? 'Start Summarizing' : 'New Summary';

  return (
    <header
      ref={headerRef}
      className={`briefly-nav-enter sticky top-0 z-30 border-b transition-[box-shadow,border-color,background-color] duration-200 ${
        isScrolled
          ? 'bg-white/95 backdrop-blur-md border-slate-200 shadow-sm shadow-slate-900/[0.06]'
          : 'bg-white/90 backdrop-blur-xs border-slate-200/80 shadow-none'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-3 sm:gap-5 xl:gap-8">
        {/* Zone 1: Brand */}
        <a
          href={getPathForPage('home')}
          onClick={(e) => handleNavClick(e, 'home')}
          className="group inline-flex items-center gap-2 min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 rounded-md whitespace-nowrap shrink-0"
        >
          <BrieflyLogoMark size="sm" animated />
          <span className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 group-hover:text-violet-800 transition-colors duration-150">
            Briefly AI
          </span>
        </a>

        {/* Zone 2: Primary Page Navigation Links (Desktop >= 1024px) */}
        <nav className="hidden lg:flex items-center gap-5 xl:gap-8" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const isActive = activePage === item.id;
            return (
              <a
                key={item.id}
                href={getPathForPage(item.id)}
                onClick={(e) => handleNavClick(e, item.id)}
                data-active={isActive}
                aria-current={isActive ? 'page' : undefined}
                className={`briefly-nav-link text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 rounded inline-flex items-center gap-1.5 ${
                  isActive ? 'text-violet-700 font-semibold' : 'text-slate-600 hover:text-violet-700'
                }`}
              >
                <span>{item.label}</span>
                {item.id === 'history' && historyCount > 0 && (
                  <span className="font-mono text-xs text-slate-400 tabular-nums">
                    ({historyCount})
                  </span>
                )}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Primary CTA & Mobile Toggle */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <a
            href={getPathForPage('summarizer')}
            onClick={handlePrimaryCtaClick}
            className="group briefly-btn-press hidden sm:inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg bg-violet-700 text-white text-sm font-semibold hover:bg-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
          >
            <span>{primaryCtaLabel}</span>
            <ArrowRight
              className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </a>

          <button
            ref={toggleButtonRef}
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            className="briefly-btn-press lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 cursor-pointer"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Smooth Collapsible Mobile Menu Drawer */}
      <div
        className={`lg:hidden grid transition-[grid-template-rows,opacity] duration-250 ease-out motion-reduce:transition-none ${
          mobileMenuOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
        }`}
        aria-hidden={!mobileMenuOpen}
      >
        <div className="overflow-hidden">
          <nav
            id="mobile-nav-drawer"
            className="border-t border-slate-200 bg-white px-4 py-3 shadow-sm max-h-[calc(100dvh-3.5rem)] overflow-y-auto"
            aria-label="Mobile navigation"
          >
            <div className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => {
                const isActive = activePage === item.id;
                return (
                  <a
                    key={item.id}
                    href={getPathForPage(item.id)}
                    tabIndex={mobileMenuOpen ? 0 : -1}
                    onClick={(e) => handleNavClick(e, item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`px-3 py-2.5 min-h-[44px] flex items-center justify-between gap-2 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
                      isActive
                        ? 'bg-violet-50/70 text-violet-700 font-semibold'
                        : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <span className="truncate">{item.label}</span>
                    {item.id === 'history' && historyCount > 0 && (
                      <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                        {historyCount}
                      </span>
                    )}
                  </a>
                );
              })}
              <a
                href={getPathForPage('summarizer')}
                tabIndex={mobileMenuOpen ? 0 : -1}
                onClick={handlePrimaryCtaClick}
                className="briefly-btn-press mt-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-lg bg-violet-700 text-white text-sm font-semibold hover:bg-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600"
              >
                <span>{primaryCtaLabel}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          </nav>
        </div>
      </div>
    </header>
  );
}
