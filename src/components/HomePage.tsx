import type { CSSProperties } from 'react';
import {
  ArrowRight,
  BookOpen,
  Cpu,
  FileSearch,
  FileText,
  History,
  Layers,
  type LucideIcon,
} from 'lucide-react';
import type { AppPage } from '../types/workspace';
import { useInViewOnce, usePrefersReducedMotion } from '../utils/motion';
import { getPathForPage } from '../utils/navigation';
import { BrieflyLogoFull } from './BrieflyLogo';

interface HomePageProps {
  onNavigate: (page: AppPage) => void;
  onStartSummarizing: () => void;
}

interface QuickAccessCard {
  page: Exclude<AppPage, 'home'>;
  title: string;
  description: string;
  actionLabel: string;
  icon: LucideIcon;
}

const QUICK_ACCESS_CARDS: QuickAccessCard[] = [
  {
    page: 'summarizer',
    title: 'Summarizer',
    description:
      'Stream concise, tailored summaries by length and audience with instant word count and reading time.',
    actionLabel: 'Open Summarizer',
    icon: FileText,
  },
  {
    page: 'analysis',
    title: 'Analysis Results',
    description:
      'Review core topics, verbatim Insight Trace quotes, action items, key decisions, and recommendations.',
    actionLabel: 'View Analysis Results',
    icon: FileSearch,
  },
  {
    page: 'study',
    title: 'Smart Study Mode',
    description:
      'Reinforce retention with structured revision notes, interactive flashcards, and source-grounded quizzes.',
    actionLabel: 'Open Study Mode',
    icon: BookOpen,
  },
  {
    page: 'history',
    title: 'History',
    description:
      'Revisit previously generated summaries and reopen their complete analysis results whenever you need them.',
    actionLabel: 'Browse History',
    icon: History,
  },
];

const WORKFLOW_STEPS = [
  {
    number: '01',
    title: 'Paste or provide your document',
    description:
      'Drop in an article, research paper, report, or meeting notes directly inside the Summarizer.',
  },
  {
    number: '02',
    title: 'Generate an AI summary',
    description:
      'Select your summary length and audience perspective to stream a clear, faithful summary in real time.',
  },
  {
    number: '03',
    title: 'Explore detailed analysis',
    description:
      'Inspect extracted topics, evidence-backed Insight Trace quotes, action items, decisions, and recommendations.',
  },
  {
    number: '04',
    title: 'Study using notes, flashcards and quizzes',
    description:
      'Switch to Smart Study Mode to review revision notes, flip flashcards, and check comprehension with quizzes.',
  },
];

const ARCHITECTURE_STACK = [
  {
    name: 'React & TypeScript',
    role: 'Typed five-page single-page workspace (Home, Summarizer, Analysis Results, Smart Study Mode, History) with client-side navigation and browser-local history.',
  },
  {
    name: 'Vite',
    role: 'Development middleware integration and optimized production bundling for fast initial loads.',
  },
  {
    name: 'Express (Node.js)',
    role: 'Server-side API layer enforcing input validation, sliding-window rate limiting, SSE streaming, and verbatim source-quote verification.',
  },
  {
    name: 'Groq AI',
    role: 'Server-side OpenAI-compatible inference powering real-time streamed summaries, structured analysis extraction, flashcards, and configurable quizzes.',
  },
];

export function HomePage({ onNavigate, onStartSummarizing }: HomePageProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [featuresRef, featuresVisible] = useInViewOnce<HTMLElement>();
  const [stepsRef, stepsVisible] = useInViewOnce<HTMLElement>();
  const [aboutRef, aboutVisible] = useInViewOnce<HTMLElement>();

  const stagger = (index: number): CSSProperties =>
    ({ '--stagger-index': index }) as CSSProperties;

  const handleExploreFeatures = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const target = document.getElementById('home-features');
    if (target) {
      e.preventDefault();
      target.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'start',
      });
    }
  };

  const handleCardClick = (e: React.MouseEvent<HTMLAnchorElement>, page: AppPage) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    onNavigate(page);
  };

  return (
    <div className="bg-white text-slate-900">
      {/* Welcome / Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-violet-50/70 via-white to-white pt-10 pb-12 sm:pt-16 sm:pb-20 lg:pt-20 lg:pb-24">
        <div
          aria-hidden="true"
          className="briefly-hero-ambient pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[min(780px,140vw)] h-[260px] rounded-full bg-radial from-violet-200/40 via-sky-100/25 to-transparent blur-2xl"
        />
        <div
          aria-hidden="true"
          className="briefly-hero-float pointer-events-none hidden md:block absolute top-12 right-[12%] w-32 h-32 rounded-full bg-radial from-sky-200/30 via-violet-200/20 to-transparent blur-xl"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mx-auto text-center flex flex-col items-center gap-4 sm:gap-5">
            {/* Official Briefly AI Brand Showcase */}
            <BrieflyLogoFull animated />

            <h1
              style={stagger(1)}
              className="briefly-fade-up font-display text-3xl sm:text-5xl lg:text-[56px] font-bold tracking-tight text-slate-900 leading-[1.1] sm:leading-[1.08] text-balance"
            >
              Understand More. Read Less.
            </h1>

            <p
              style={stagger(2)}
              className="briefly-fade-up text-sm sm:text-lg text-slate-600 max-w-2xl leading-relaxed text-pretty"
            >
              Briefly AI turns lengthy articles, papers, and reports into clear summaries,
              evidence-backed analysis, and structured study materials in one focused workspace.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 w-full sm:w-auto pt-1">
              <button
                type="button"
                style={stagger(3)}
                onClick={onStartSummarizing}
                className="briefly-fade-up group briefly-btn-press w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[46px] rounded-lg bg-violet-700 text-white text-sm sm:text-base font-semibold shadow-xs hover:bg-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Start Summarizing</span>
                <ArrowRight
                  className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </button>

              <a
                href="#home-features"
                style={stagger(4)}
                onClick={handleExploreFeatures}
                className="briefly-fade-up briefly-btn-press w-full sm:w-auto inline-flex items-center justify-center px-6 py-3 min-h-[46px] rounded-lg border border-slate-200 bg-white text-slate-700 text-sm sm:text-base font-semibold hover:bg-slate-50 hover:text-slate-900 hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
              >
                Explore Features
              </a>
            </div>

            <div
              style={stagger(5)}
              className="briefly-fade-up flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 pt-2 text-xs sm:text-sm text-slate-500"
            >
              <span>Real-Time AI Summaries</span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span>Evidence-Backed Analysis</span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span>Notes, Flashcards &amp; Quizzes</span>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Access Feature Cards */}
      <section
        id="home-features"
        ref={featuresRef}
        className="py-12 sm:py-16 border-t border-slate-200 bg-white scroll-mt-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
          <div
            data-visible={featuresVisible}
            className="briefly-reveal flex flex-col gap-1.5 max-w-2xl"
          >
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Explore the Workspace
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Open any Briefly AI tool directly to summarize documents, inspect grounded insights,
              study interactively, or return to saved work.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {QUICK_ACCESS_CARDS.map((card, idx) => {
              const Icon = card.icon;
              return (
                <a
                  key={card.page}
                  href={getPathForPage(card.page)}
                  onClick={(e) => handleCardClick(e, card.page)}
                  data-visible={featuresVisible}
                  style={stagger(idx + 1)}
                  className="group briefly-reveal briefly-card-hover min-w-0 flex flex-col justify-between gap-5 p-5 sm:p-6 rounded-xl bg-white border border-slate-200 hover:border-violet-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 text-left"
                >
                  <div className="flex flex-col gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-violet-50 border border-violet-200/80 text-violet-700 flex items-center justify-center transition-colors duration-200 group-hover:bg-violet-100/80 group-hover:border-violet-300 shrink-0">
                      <Icon
                        className="w-5 h-5 transition-transform duration-200 group-hover:scale-105"
                        aria-hidden="true"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5 min-w-0">
                      <h3 className="font-display text-base font-semibold text-slate-900 group-hover:text-violet-700 transition-colors duration-150 break-words">
                        {card.title}
                      </h3>
                      <p className="text-sm text-slate-600 leading-relaxed break-words">{card.description}</p>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-700 min-h-[28px]">
                    <span>{card.actionLabel}</span>
                    <ArrowRight
                      className="w-4 h-4 shrink-0 transition-transform duration-150 group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </span>
                </a>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section
        id="home-how-it-works"
        ref={stepsRef}
        className="py-12 sm:py-16 border-t border-slate-200 bg-slate-50/70 scroll-mt-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
          <div
            data-visible={stepsVisible}
            className="briefly-reveal flex flex-col gap-1.5 max-w-2xl"
          >
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              How It Works
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Move from raw text to verified understanding in four simple steps.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {WORKFLOW_STEPS.map((step, idx) => (
              <article
                key={step.number}
                data-visible={stepsVisible}
                style={stagger(idx + 1)}
                className="group briefly-reveal briefly-card-hover min-w-0 p-5 sm:p-6 rounded-xl bg-white border border-slate-200 hover:border-slate-300 flex flex-col gap-2.5"
              >
                <span className="inline-block font-mono text-xs font-semibold text-violet-700 tabular-nums transition-transform duration-200 group-hover:translate-x-0.5">
                  {step.number}
                </span>
                <h3 className="font-display text-base font-semibold text-slate-900 leading-snug break-words">
                  {step.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed break-words">{step.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* About Briefly AI & Architecture Section */}
      <section
        id="home-about"
        ref={aboutRef}
        aria-labelledby="home-about-heading"
        className="py-12 sm:py-16 border-t border-slate-200 bg-white scroll-mt-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
          <div
            data-visible={aboutVisible}
            className="briefly-reveal flex flex-col gap-1.5 max-w-3xl"
          >
            <h2
              id="home-about-heading"
              className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900"
            >
              About Briefly AI
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Briefly AI is a full-stack document reading, verification, and study workspace built
              for students, researchers, and professionals who need clear takeaways grounded in the
              original text.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Document-Processing Workflow */}
            <article
              data-visible={aboutVisible}
              style={stagger(1)}
              className="briefly-reveal lg:col-span-5 min-w-0 p-5 sm:p-6 rounded-xl bg-slate-50/70 border border-slate-200 flex flex-col gap-4"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-violet-50 border border-violet-200/80 text-violet-700 flex items-center justify-center shrink-0">
                  <Layers className="w-4 h-4" aria-hidden="true" />
                </div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Document-Processing Workflow
                </h3>
              </div>

              <ol className="flex flex-col gap-3 text-sm text-slate-600 leading-relaxed">
                <li className="flex items-start gap-2.5 min-w-0">
                  <span className="font-mono text-xs font-semibold text-violet-700 mt-0.5 shrink-0">
                    1.
                  </span>
                  <span className="break-words">
                    <strong className="font-semibold text-slate-900">Input validation:</strong>{' '}
                    Plain-text documents (up to 50,000 characters) are sanitized and validated on
                    the server alongside your chosen length and audience.
                  </span>
                </li>
                <li className="flex items-start gap-2.5 min-w-0">
                  <span className="font-mono text-xs font-semibold text-violet-700 mt-0.5 shrink-0">
                    2.
                  </span>
                  <span className="break-words">
                    <strong className="font-semibold text-slate-900">Real-time streaming:</strong>{' '}
                    Summaries stream incrementally over Server-Sent Events (SSE) while structured
                    analysis runs in parallel.
                  </span>
                </li>
                <li className="flex items-start gap-2.5 min-w-0">
                  <span className="font-mono text-xs font-semibold text-violet-700 mt-0.5 shrink-0">
                    3.
                  </span>
                  <span className="break-words">
                    <strong className="font-semibold text-slate-900">Evidence verification:</strong>{' '}
                    The Express backend checks Insight Trace quotes verbatim against your source
                    text and labels explicit versus AI-inferred actions and recommendations.
                  </span>
                </li>
                <li className="flex items-start gap-2.5 min-w-0">
                  <span className="font-mono text-xs font-semibold text-violet-700 mt-0.5 shrink-0">
                    4.
                  </span>
                  <span className="break-words">
                    <strong className="font-semibold text-slate-900">Study &amp; local history:</strong>{' '}
                    Revision notes, flashcards, and configurable 10/15/20-question quizzes are
                    validated server-side and saved with your document in browser local storage.
                  </span>
                </li>
              </ol>
            </article>

            {/* Technology Stack & Architecture */}
            <article
              data-visible={aboutVisible}
              style={stagger(2)}
              className="briefly-reveal lg:col-span-7 min-w-0 p-5 sm:p-6 rounded-xl bg-white border border-slate-200 flex flex-col gap-4"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-violet-50 border border-violet-200/80 text-violet-700 flex items-center justify-center shrink-0">
                  <Cpu className="w-4 h-4" aria-hidden="true" />
                </div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Architecture &amp; Technology Stack
                </h3>
              </div>

              <p className="text-sm text-slate-600 leading-relaxed break-words">
                Briefly AI keeps all AI provider credentials strictly on the server. The browser
                communicates only with local Express API endpoints (
                <code className="font-mono text-xs text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded">
                  /api/summarize/stream
                </code>
                ,{' '}
                <code className="font-mono text-xs text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded">
                  /api/analyze
                </code>
                , and{' '}
                <code className="font-mono text-xs text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded">
                  /api/quiz
                </code>
                ).
              </p>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {ARCHITECTURE_STACK.map((layer) => (
                  <div
                    key={layer.name}
                    className="min-w-0 p-3.5 rounded-lg bg-slate-50/70 border border-slate-200/80 flex flex-col gap-1"
                  >
                    <dt className="font-display text-sm font-semibold text-slate-900 break-words">
                      {layer.name}
                    </dt>
                    <dd className="text-xs sm:text-sm text-slate-600 leading-relaxed break-words">
                      {layer.role}
                    </dd>
                  </div>
                ))}
              </dl>
            </article>
          </div>
        </div>
      </section>
    </div>
  );
}
