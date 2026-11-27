import {
  BookOpen,
  CheckSquare,
  FileSearch,
  Gauge,
  SlidersHorizontal,
  Zap,
} from 'lucide-react';

export function FeaturesAndHowItWorks() {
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

  return (
    <>
      {/* HOW IT WORKS */}
      <section
        id="how-it-works"
        className="py-10 sm:py-12 border-t border-slate-200 bg-slate-50/70 scroll-mt-16"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-6">
          <div className="flex flex-col gap-1.5 max-w-2xl">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              How It Works
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Go from raw documents to verified insights in three focused steps.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
            {steps.map((step) => (
              <article
                key={step.number}
                className="p-5 rounded-xl bg-white border border-slate-200 flex flex-col gap-2"
              >
                <span className="font-mono text-xs font-semibold text-violet-700 tabular-nums">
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
      <section id="features" className="py-10 sm:py-12 border-t border-slate-200 bg-white scroll-mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-6">
          <div className="flex flex-col gap-1.5 max-w-2xl">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              Built for Trustworthy Reading
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Designed to keep every summary, action item, and study card anchored to your source
              text.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <article
                  key={feat.title}
                  className="p-5 rounded-xl bg-slate-50/60 border border-slate-200 flex flex-col gap-2.5"
                >
                  <div className="w-9 h-9 rounded-lg bg-violet-50 border border-violet-200/80 text-violet-700 flex items-center justify-center">
                    <Icon className="w-4 h-4" aria-hidden="true" />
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
