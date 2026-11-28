import type { AppPage } from '../types/workspace';
import { getPathForPage } from '../utils/navigation';
import { BrieflyLogoMark } from './BrieflyLogo';

export type FooterVariant = 'full' | 'minimal';

export function getFooterVariant(page: AppPage): FooterVariant {
  return page === 'home' ? 'full' : 'minimal';
}

interface FooterProps {
  variant: FooterVariant;
  activePage?: AppPage;
  onNavigate?: (page: AppPage) => void;
}

const FOOTER_NAV_ITEMS: { id: AppPage; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'summarizer', label: 'Summarizer' },
  { id: 'analysis', label: 'Analysis Results' },
  { id: 'study', label: 'Smart Study Mode' },
  { id: 'history', label: 'History' },
];

export function Footer({ variant, activePage, onNavigate }: FooterProps) {
  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, page: AppPage) => {
    if (!onNavigate || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    onNavigate(page);
  };

  if (variant === 'minimal') {
    return (
      <footer
        data-footer-variant="minimal"
        className="bg-[#131B2E] border-t border-white/10 text-slate-300"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
          <a
            href={getPathForPage('home')}
            onClick={(e) => handleLinkClick(e, 'home')}
            className="group inline-flex items-center gap-2 py-1 sm:py-0 text-white hover:text-violet-300 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#131B2E] rounded whitespace-nowrap shrink-0"
          >
            <BrieflyLogoMark size="xs" surface="dark" />
            <span className="font-display font-semibold tracking-tight">Briefly AI</span>
          </a>

          <p className="text-slate-400 text-center sm:text-right">
            © 2026 Briefly AI. All rights reserved.
          </p>
        </div>
      </footer>
    );
  }

  return (
    <footer
      data-footer-variant="full"
      className="bg-[#131B2E] border-t border-white/10 text-slate-300"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-8 pb-8 border-b border-white/10">
          {/* Brand & Tagline */}
          <div className="flex flex-col gap-2.5 max-w-sm">
            <a
              href={getPathForPage('home')}
              onClick={(e) => handleLinkClick(e, 'home')}
              className="group inline-flex items-center gap-2.5 w-fit focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#131B2E] rounded-md whitespace-nowrap shrink-0"
            >
              <BrieflyLogoMark size="sm" surface="dark" animated />
              <span className="font-display text-lg font-bold tracking-tight text-white group-hover:text-violet-200 transition-colors duration-150">
                Briefly AI
              </span>
            </a>

            <p className="font-display text-sm font-semibold text-violet-300">
              Understand More. Read Less.
            </p>

            <p className="text-sm text-slate-300 leading-relaxed">
              Clear AI summaries, evidence-backed document analysis, and structured study tools in
              one focused workspace.
            </p>
          </div>

          {/* Navigation Links (Real Pages Only) */}
          <nav aria-label="Footer navigation" className="flex flex-col gap-3">
            <h3 className="font-display text-xs font-semibold tracking-wider text-slate-400">
              Navigation
            </h3>
            <ul className="flex flex-wrap items-center gap-x-5 sm:gap-x-6 gap-y-1 sm:gap-y-2.5 text-sm">
              {FOOTER_NAV_ITEMS.map((item) => {
                const isActive = activePage === item.id;
                return (
                  <li key={item.id}>
                    <a
                      href={getPathForPage(item.id)}
                      onClick={(e) => handleLinkClick(e, item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`inline-flex items-center py-2 sm:py-0.5 whitespace-nowrap transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#131B2E] rounded ${
                        isActive
                          ? 'text-violet-300 font-semibold'
                          : 'text-slate-300 hover:text-violet-300 font-medium'
                      }`}
                    >
                      {item.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-400">
          <p>© 2026 Briefly AI. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
