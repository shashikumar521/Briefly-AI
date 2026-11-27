import { useState } from 'react';
import { ArrowRight, Menu, X } from 'lucide-react';

interface NavbarProps {
  onGetStarted?: () => void;
}

export function Navbar({ onGetStarted }: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const closeMenu = () => setMobileMenuOpen(false);

  const handleGetStartedClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    closeMenu();
    if (onGetStarted) {
      e.preventDefault();
      onGetStarted();
    }
  };

  return (
    <header
      id="home"
      className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200/90"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand */}
        <a
          href="#home"
          className="inline-flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 rounded-md whitespace-nowrap shrink-0"
        >
          <span
            className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shadow-xs ring-1 ring-slate-900/10"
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

        {/* Zone 2: Primary Navigation Links */}
        <nav className="hidden md:flex items-center gap-8" aria-label="Primary navigation">
          <a
            href="#home"
            className="text-sm font-medium text-slate-700 hover:text-violet-700 underline-offset-4 hover:underline transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 rounded"
          >
            Home
          </a>
          <a
            href="#how-it-works"
            className="text-sm font-medium text-slate-600 hover:text-violet-700 underline-offset-4 hover:underline transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 rounded"
          >
            How It Works
          </a>
          <a
            href="#features"
            className="text-sm font-medium text-slate-600 hover:text-violet-700 underline-offset-4 hover:underline transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 rounded"
          >
            Features
          </a>
        </nav>

        {/* Zone 3: Primary CTA & Mobile Toggle */}
        <div className="flex items-center gap-2.5 shrink-0">
          <a
            href="#workspace"
            onClick={handleGetStartedClick}
            className="hidden sm:inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-violet-700 text-white text-sm font-semibold shadow-xs hover:bg-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            <span>Get Started</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </a>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 transition-colors duration-150"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileMenuOpen && (
        <nav
          id="mobile-nav-drawer"
          className="md:hidden border-t border-slate-200 bg-white px-4 py-3 shadow-sm"
          aria-label="Mobile navigation"
        >
          <div className="flex flex-col gap-1">
            <a
              href="#home"
              onClick={closeMenu}
              className="px-3 py-2.5 rounded-lg text-sm font-medium text-slate-900 hover:bg-slate-50 transition-colors"
            >
              Home
            </a>
            <a
              href="#how-it-works"
              onClick={closeMenu}
              className="px-3 py-2.5 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
            >
              How It Works
            </a>
            <a
              href="#features"
              onClick={closeMenu}
              className="px-3 py-2.5 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
            >
              Features
            </a>
            <a
              href="#workspace"
              onClick={handleGetStartedClick}
              className="mt-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-violet-700 text-white text-sm font-semibold hover:bg-violet-600 transition-colors"
            >
              <span>Get Started</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>
        </nav>
      )}
    </header>
  );
}
