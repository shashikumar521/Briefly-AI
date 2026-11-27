import type { CSSProperties } from 'react';
import { Clock, FileText, Hash, Tag } from 'lucide-react';
import { useAnimatedNumber } from '../utils/motion';

interface DocumentIntelligenceProps {
  words: number;
  chars: number;
  readingMinutes: number;
  topics: string[];
  isAnalyzing?: boolean;
}

export function DocumentIntelligence({
  words,
  chars,
  readingMinutes,
  topics,
  isAnalyzing = false,
}: DocumentIntelligenceProps) {
  const animatedWords = useAnimatedNumber(words, 360, true);
  const animatedChars = useAnimatedNumber(chars, 360, true);
  const animatedMinutes = useAnimatedNumber(readingMinutes, 320, true);

  const stagger = (index: number): CSSProperties =>
    ({ '--stagger-index': index }) as CSSProperties;

  return (
    <section
      id="document-intelligence"
      aria-labelledby="document-intelligence-heading"
      className="py-10 sm:py-12 border-t border-slate-200/80 bg-slate-50/60 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-6">
        <div className="briefly-fade-up flex flex-col gap-1 max-w-2xl">
          <h2
            id="document-intelligence-heading"
            className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900"
          >
            Document Intelligence
          </h2>
          <p className="text-sm sm:text-base text-slate-600">
            A quick overview of your document.
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 items-stretch">
          {/* 1. Word Count */}
          <article
            style={stagger(0)}
            className="briefly-fade-up briefly-card-hover rounded-xl bg-white border border-slate-200 hover:border-slate-300 p-4 sm:p-5 flex flex-col justify-between gap-2.5 sm:gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">Word Count</span>
              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-violet-50 text-violet-700 flex items-center justify-center shrink-0">
                <FileText className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
              </span>
            </div>
            <p className="font-display text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">
              {animatedWords.toLocaleString()}
            </p>
          </article>

          {/* 2. Character Count */}
          <article
            style={stagger(1)}
            className="briefly-fade-up briefly-card-hover rounded-xl bg-white border border-slate-200 hover:border-slate-300 p-4 sm:p-5 flex flex-col justify-between gap-2.5 sm:gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">Character Count</span>
              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-violet-50 text-violet-700 flex items-center justify-center shrink-0">
                <Hash className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
              </span>
            </div>
            <p className="font-display text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">
              {animatedChars.toLocaleString()}
            </p>
          </article>

          {/* 3. Reading Time */}
          <article
            style={stagger(2)}
            className="briefly-fade-up briefly-card-hover rounded-xl bg-white border border-slate-200 hover:border-slate-300 p-4 sm:p-5 flex flex-col justify-between gap-2.5 sm:gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">Reading Time</span>
              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-violet-50 text-violet-700 flex items-center justify-center shrink-0">
                <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
              </span>
            </div>
            <p className="font-display text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">
              {animatedMinutes} {animatedMinutes === 1 ? 'min' : 'mins'}
            </p>
          </article>

          {/* 4. Key Topics */}
          <article
            style={stagger(3)}
            className="briefly-fade-up briefly-card-hover rounded-xl bg-white border border-slate-200 hover:border-slate-300 p-4 sm:p-5 flex flex-col justify-between gap-2.5 sm:gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">Key Topics</span>
              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-violet-50 text-violet-700 flex items-center justify-center shrink-0">
                <Tag className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
              </span>
            </div>

            {isAnalyzing ? (
              <div className="flex items-center gap-2 pt-1" aria-label="Extracting topics">
                <div className="h-5 w-20 rounded bg-slate-200" />
                <div className="h-5 w-16 rounded bg-slate-200" />
              </div>
            ) : topics.length === 0 ? (
              <p className="text-xs sm:text-sm font-medium text-slate-500">No topics extracted</p>
            ) : (
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs sm:text-sm font-semibold text-slate-900 leading-snug">
                {topics.map((topic, idx) => (
                  <span
                    key={`${topic}-${idx}`}
                    style={stagger(idx)}
                    className="briefly-fade-up inline-flex items-center gap-2"
                  >
                    {idx > 0 && (
                      <span className="text-slate-300 font-normal" aria-hidden="true">
                        ·
                      </span>
                    )}
                    <span className={idx === 0 ? 'text-violet-700' : 'text-slate-900'}>
                      {topic}
                    </span>
                  </span>
                ))}
              </div>
            )}
          </article>
        </div>
      </div>
    </section>
  );
}
