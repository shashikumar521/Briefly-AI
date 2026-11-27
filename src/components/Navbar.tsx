import { useState } from 'react';
import { ArrowRight, Menu, X } from 'lucide-react';
import type { AppPage } from '../types/workspace';
import { useScrolledPast } from '../utils/motion';
import { getPathForPage } from '../utils/navigation';

interface NavbarProps {
  activePage: AppPage;
  historyCount: number;
  onNavigate: (page: AppPage) => void;
  onStartSummarizing: () => void;
}

const NAV_ITEMS: { id: AppPage; label: string }[] = [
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
  const isScrolled = useScrolledPast(8);

  const closeMenu = () => setMobileMenuOpen(false);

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

  const primaryCtaLabel = activePage === 'summarizer' ? 'Start Summarizing' : 'New Summary';

  return (
    <header
      className={`briefly-nav-enter sticky top-0 z-30 border-b transition-[box-shadow,border-color,background-color] duration-200 ${
        isScrolled
          ? 'bg-white/95 backdrop-blur-md border-slate-200 shadow-sm shadow-slate-900/[0.06]'
          : 'bg-white/90 backdrop-blur-xs border-slate-200/80 shadow-none'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand */}
        <a
          href={getPathForPage('summarizer')}
          onClick={(e) => handleNavClick(e, 'summarizer')}
          className="group inline-flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 rounded-md whitespace-nowrap shrink-0"
        >
          <span
            className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shadow-xs ring-1 ring-slate-900/10 transition-transform duration-200 group-hover:scale-105"
            aria-hidden="true"
          >
            <svg
              className="w-4 h-4 text-violet-300"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="8" y1="13" x2="14" y2="13" />
              <line x1="8" y1="17" x2="11" y2="17" />
              <path
                d="M17.5 14.5l.6 1.2 1.2.6-1.2.6-.6 1.2-.6-1.2-1.2-.6 1.2-.6z"
                fill="currentColor"
                stroke="none"
              />
            </svg>
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-slate-900">
            Briefly AI
          </span>
        </a>

        {/* Zone 2: Primary Page Navigation Links */}
        <nav className="hidden md:flex items-center gap-7 lg:gap-8" aria-label="Primary navigation">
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
        <div className="flex items-center gap-2.5 shrink-0">
          <a
            href={getPathForPage('summarizer')}
            onClick={handlePrimaryCtaClick}
            className="group briefly-btn-press hidden sm:inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-violet-700 text-white text-sm font-semibold hover:bg-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
          >
            <span>{primaryCtaLabel}</span>
            <ArrowRight
              className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </a>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            className="briefly-btn-press md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 cursor-pointer"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Smooth Mobile Menu Drawer */}
      <div
        className={`md:hidden grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
          mobileMenuOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
        }`}
        aria-hidden={!mobileMenuOpen}
      >
        <div className="overflow-hidden">
          <nav
            id="mobile-nav-drawer"
            className="border-t border-slate-200 bg-white px-4 py-3 shadow-sm"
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
                    className={`px-3 py-2.5 min-h-[44px] flex items-center justify-between rounded-lg text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-violet-50/70 text-violet-700 font-semibold'
                        : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.id === 'history' && historyCount > 0 && (
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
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
                className="briefly-btn-press mt-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-lg bg-violet-700 text-white text-sm font-semibold hover:bg-violet-600"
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
