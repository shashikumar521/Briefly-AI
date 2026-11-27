import type { CSSProperties } from 'react';
import {
  BookOpen,
  CheckSquare,
  FileSearch,
  Gauge,
  SlidersHorizontal,
  Zap,
} from 'lucide-react';
import { useInViewOnce } from '../utils/motion';

export function FeaturesAndHowItWorks() {
  const [stepsRef, stepsVisible] = useInViewOnce<HTMLElement>();
  const [featuresRef, featuresVisible] = useInViewOnce<HTMLElement>();

  const steps = [
    {
      number: '01',
      title: 'Paste or load your document',
      description:
        'Enter an article, research paper, or meeting notes up to 50,000 characters, or load the sample article.',
    },
    {
      number: '02',
      title: 'Select length and audience',
      description:
        'Pick Short, Medium, or Detailed output and tailor the framing for Student, Researcher, or Professional readers.',
    },
    {
      number: '03',
      title: 'Stream summary and trace evidence',
      description:
        'Read the real-time summary as it streams, then inspect Insight Trace quotes, action items, and study tools.',
    },
  ];

  const features = [
    {
      icon: Zap,
      title: 'Real-Time SSE Streaming',
      description:
        'Watch summaries stream progressively as tokens arrive instead of waiting on a blank loading screen.',
    },
    {
      icon: SlidersHorizontal,
      title: 'Tailored Length & Perspective',
      description:
        'Switch between Short, Medium, and Detailed formats tuned for Student, Researcher, or Professional audiences.',
    },
    {
      icon: FileSearch,
      title: 'Insight Trace Verification',
      description:
        'Every key finding is checked against your input so you can click View Source and highlight the exact passage.',
    },
    {
      icon: Gauge,
      title: 'Document Intelligence',
      description:
        'Instant word count, character count, estimated reading time, and extracted core topics for your current input.',
    },
    {
      icon: CheckSquare,
      title: 'Actionable Intelligence',
      description:
        'Automatically separates tasks, decisions, and strategic recommendations with one-click copy support.',
    },
    {
      icon: BookOpen,
      title: 'Smart Study Mode',
      description:
        'Turns dense reading into structured revision notes, interactive flashcards, and source-grounded quiz questions.',
    },
  ];

  const stagger = (index: number): CSSProperties =>
    ({ '--stagger-index': index }) as CSSProperties;

  return (
    <>
      {/* HOW IT WORKS */}
      <section
        id="how-it-works"
        ref={stepsRef}
        className="py-12 sm:py-14 border-t border-slate-200 bg-slate-50/70 scroll-mt-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-6">
          <div
            data-visible={stepsVisible}
            className="briefly-reveal flex flex-col gap-1.5 max-w-2xl"
          >
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              How It Works
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Go from raw documents to verified insights in three focused steps.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
            {steps.map((step, idx) => (
              <article
                key={step.number}
                data-visible={stepsVisible}
                style={stagger(idx + 1)}
                className="group briefly-reveal briefly-card-hover p-5 rounded-xl bg-white border border-slate-200 hover:border-slate-300 flex flex-col gap-2"
              >
                <span className="inline-block font-mono text-xs font-semibold text-violet-700 tabular-nums transition-transform duration-200 group-hover:translate-x-0.5">
                  {step.number}
                </span>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  {step.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">{step.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section
        id="features"
        ref={featuresRef}
        className="py-12 sm:py-14 border-t border-slate-200 bg-white scroll-mt-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-6">
          <div
            data-visible={featuresVisible}
            className="briefly-reveal flex flex-col gap-1.5 max-w-2xl"
          >
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              Built for Trustworthy Reading
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Designed to keep every summary, action item, and study card anchored to your source
              text.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {features.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <article
                  key={feat.title}
                  data-visible={featuresVisible}
                  style={stagger(idx + 1)}
                  className="group briefly-reveal briefly-card-hover p-5 rounded-xl bg-slate-50/60 border border-slate-200 flex flex-col gap-2.5 hover:bg-white hover:border-slate-300"
                >
                  <div className="w-9 h-9 rounded-lg bg-violet-50 border border-violet-200/80 text-violet-700 flex items-center justify-center transition-colors duration-200 group-hover:bg-violet-100/80 group-hover:border-violet-300">
                    <Icon
                      className="w-4 h-4 transition-transform duration-200 group-hover:scale-110 group-hover:-translate-y-0.5"
                      aria-hidden="true"
                    />
                  </div>
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    {feat.title}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{feat.description}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
