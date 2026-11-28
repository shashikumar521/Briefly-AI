import type { CSSProperties } from 'react';
import { ArrowRight, CheckCircle2, FileSearch, ListChecks } from 'lucide-react';
import { usePrefersReducedMotion } from '../utils/motion';
import { BrieflyLogoMark } from './BrieflyLogo';

interface HeroSectionProps {
  onStartSummarizing: () => void;
  onExploreFeatures?: () => void;
}

export function HeroSection({ onStartSummarizing, onExploreFeatures }: HeroSectionProps) {
  const prefersReducedMotion = usePrefersReducedMotion();

  const stagger = (index: number): CSSProperties =>
    ({ '--stagger-index': index }) as CSSProperties;

  const handleExploreFeatures = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    if (onExploreFeatures) {
      e.preventDefault();
      onExploreFeatures();
      return;
    }
    const target = document.getElementById('home-features');
    if (target) {
      e.preventDefault();
      target.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'start',
      });
    }
  };

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-violet-50/60 via-white to-white pt-4 pb-4 sm:pt-5 sm:pb-4">
      {/* Subtle Ambient Gradient & Decorative Float Layer */}
      <div
        aria-hidden="true"
        className="briefly-hero-ambient pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[min(720px,140vw)] h-[220px] rounded-full bg-radial from-violet-200/35 via-sky-100/20 to-transparent blur-2xl"
      />
      <div
        aria-hidden="true"
        className="briefly-hero-float pointer-events-none hidden md:block absolute top-6 right-[14%] w-28 h-28 rounded-full bg-radial from-sky-200/25 via-violet-200/20 to-transparent blur-xl"
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center flex flex-col items-center gap-2.5">
          <div
            style={stagger(0)}
            className="briefly-fade-up inline-flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-2.5"
          >
            <BrieflyLogoMark size="sm" animated />
            <h1 className="font-display text-2xl sm:text-4xl lg:text-[40px] font-bold tracking-tight text-slate-900 leading-[1.15] text-balance">
              Understand More. Read Less.
            </h1>
          </div>

          <p
            style={stagger(1)}
            className="briefly-fade-up text-sm sm:text-base text-slate-600 max-w-2xl leading-relaxed text-pretty"
          >
            Transform lengthy documents into clear summaries, evidence-backed insights and
            actionable knowledge with AI.
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 w-full sm:w-auto pt-0.5">
            <button
              type="button"
              style={stagger(2)}
              onClick={onStartSummarizing}
              className="briefly-fade-up group briefly-btn-press w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] sm:min-h-[42px] rounded-lg bg-violet-700 text-white text-sm font-semibold shadow-xs hover:bg-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Start Summarizing</span>
              <ArrowRight
                className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>

            <a
              href="/#home-features"
              style={stagger(3)}
              onClick={handleExploreFeatures}
              className="briefly-fade-up briefly-btn-press w-full sm:w-auto inline-flex items-center justify-center px-5 py-2.5 min-h-[44px] sm:min-h-[42px] rounded-lg border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 hover:text-slate-900 hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
            >
              Explore Features
            </a>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 pt-2 text-xs sm:text-sm font-medium text-slate-600">
            <span
              style={stagger(4)}
              className="briefly-fade-up inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <CheckCircle2 className="w-4 h-4 text-violet-700 shrink-0" aria-hidden="true" />
              <span>AI-Powered Summaries</span>
            </span>
            <span className="hidden sm:inline text-slate-300" aria-hidden="true">
              |
            </span>
            <span
              style={stagger(5)}
              className="briefly-fade-up inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileSearch className="w-4 h-4 text-violet-700 shrink-0" aria-hidden="true" />
              <span>Evidence-Backed Insights</span>
            </span>
            <span className="hidden sm:inline text-slate-300" aria-hidden="true">
              |
            </span>
            <span
              style={stagger(6)}
              className="briefly-fade-up inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <ListChecks className="w-4 h-4 text-violet-700 shrink-0" aria-hidden="true" />
              <span>Actionable Results</span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
