import { ArrowRight, CheckCircle2, FileSearch, ListChecks } from 'lucide-react';

interface HeroSectionProps {
  onStartSummarizing: () => void;
}

export function HeroSection({ onStartSummarizing }: HeroSectionProps) {
  return (
    <section className="bg-gradient-to-b from-violet-50/60 via-white to-white pt-6 pb-5 sm:pt-8 sm:pb-6">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center flex flex-col items-center gap-3.5">
          <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-slate-900 leading-[1.15] text-balance">
            Understand More. Read Less.
          </h1>

          <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed text-pretty">
            Transform lengthy documents into clear summaries, evidence-backed insights and
            actionable knowledge with AI.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={onStartSummarizing}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-violet-700 text-white text-sm font-semibold shadow-xs hover:bg-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Start Summarizing</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>

            <a
              href="#features"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              Explore Features
            </a>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 pt-2 text-xs sm:text-sm font-medium text-slate-600">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <CheckCircle2 className="w-4 h-4 text-violet-700 shrink-0" aria-hidden="true" />
              <span>AI-Powered Summaries</span>
            </span>
            <span className="hidden sm:inline text-slate-300" aria-hidden="true">
              |
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <FileSearch className="w-4 h-4 text-violet-700 shrink-0" aria-hidden="true" />
              <span>Evidence-Backed Insights</span>
            </span>
            <span className="hidden sm:inline text-slate-300" aria-hidden="true">
              |
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <ListChecks className="w-4 h-4 text-violet-700 shrink-0" aria-hidden="true" />
              <span>Actionable Results</span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
