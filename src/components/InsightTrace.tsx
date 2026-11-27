import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Eye, FileCheck2, Info, ShieldCheck } from 'lucide-react';
import type { InsightItem } from '../types/workspace';

interface InsightTraceProps {
  insights: InsightItem[];
  sourceText: string;
}

function getCategoryStyle(category: string): string {
  switch (category) {
    case 'Key Finding':
      return 'text-violet-700';
    case 'Important Fact':
      return 'text-slate-700';
    case 'Recommendation':
      return 'text-emerald-700';
    default:
      return 'text-slate-600';
  }
}

export function InsightTrace({ insights, sourceText }: InsightTraceProps) {
  const [selectedId, setSelectedId] = useState<number>(insights[0]?.id ?? 1);
  const highlightRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (insights.length > 0 && !insights.some((item) => item.id === selectedId)) {
      setSelectedId(insights[0].id);
    }
  }, [insights, selectedId]);

  const activeInsight = insights.find((item) => item.id === selectedId) ?? insights[0];
  const activeHasEvidence = Boolean(
    activeInsight?.exactQuote && activeInsight.hasEvidence !== false
  );
  const verifiedCount = insights.filter(
    (item) => Boolean(item.exactQuote && item.hasEvidence !== false)
  ).length;

  useEffect(() => {
    if (activeHasEvidence && highlightRef.current) {
      highlightRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [activeInsight?.id, activeHasEvidence]);

  const handleSelectInsight = (id: number) => {
    setSelectedId(id);
  };

  const renderHighlightedPassage = (text: string, quote: string) => {
    if (!quote || !text) {
      return <span>{text}</span>;
    }

    let startIndex = text.indexOf(quote);
    let matchLength = quote.length;

    if (startIndex === -1) {
      startIndex = text.toLowerCase().indexOf(quote.toLowerCase());
    }

    if (startIndex === -1) {
      const cleanQuote = quote.replace(/^[•\-\s"']+|["'\s]+$/g, '').trim();
      if (cleanQuote.length > 10) {
        startIndex = text.toLowerCase().indexOf(cleanQuote.toLowerCase());
        matchLength = cleanQuote.length;
      }
    }

    if (startIndex === -1) {
      return <span>{text}</span>;
    }

    const before = text.slice(0, startIndex);
    const matched = text.slice(startIndex, startIndex + matchLength);
    const after = text.slice(startIndex + matchLength);

    return (
      <>
        <span>{before}</span>
        <mark
          ref={highlightRef}
          className="rounded px-1 py-0.5 bg-violet-100 text-violet-950 ring-1 ring-violet-300 font-medium"
        >
          {matched}
        </mark>
        <span>{after}</span>
      </>
    );
  };

  return (
    <div id="insight-trace" className="flex flex-col gap-4">
      {/* Signature Differentiator Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-lg bg-violet-50/70 border border-violet-200/80">
        <div className="flex items-start sm:items-center gap-2.5">
          <ShieldCheck className="w-4 h-4 text-violet-700 mt-0.5 sm:mt-0 shrink-0" aria-hidden="true" />
          <p className="text-xs sm:text-sm text-slate-700">
            <span className="font-semibold text-slate-900">Source-Verified Insights:</span> Select
            any finding or click <span className="font-semibold">View Source</span> to inspect its
            exact verbatim passage in your text.
          </p>
        </div>

        {insights.length > 0 && (
          <span className="font-mono text-xs font-medium text-violet-800 tabular-nums whitespace-nowrap shrink-0">
            {verifiedCount} / {insights.length} verbatim verified
          </span>
        )}
      </div>

      {/* Split View: Insights List + Highlighted Source Passage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: Insights List */}
        <div className="lg:col-span-5 flex flex-col gap-2.5">
          {insights.length === 0 ? (
            <div className="p-6 rounded-lg border border-slate-200 bg-slate-50 text-center">
              <p className="text-sm text-slate-600">
                No structured insights were extracted from this document.
              </p>
            </div>
          ) : (
            insights.map((insight) => {
              const active = insight.id === activeInsight?.id;
              const hasEvidence = Boolean(insight.exactQuote && insight.hasEvidence !== false);
              return (
                <div
                  key={insight.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={active}
                  onClick={() => handleSelectInsight(insight.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectInsight(insight.id);
                    }
                  }}
                  className={`p-4 rounded-lg border text-left transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
                    active
                      ? 'border-violet-600 bg-violet-50/40 ring-1 ring-violet-600/20'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className={`text-xs font-semibold ${getCategoryStyle(insight.category)}`}>
                      {insight.category}
                    </span>

                    {hasEvidence ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectInsight(insight.id);
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
                          active
                            ? 'bg-violet-700 text-white'
                            : 'bg-slate-100 text-violet-700 hover:bg-violet-100'
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>View Source</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
                        <Info className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>No verbatim match</span>
                      </span>
                    )}
                  </div>

                  <p className="text-sm text-slate-800 leading-relaxed">{insight.summary}</p>
                </div>
              );
            })
          )}
        </div>

        {/* Right: Supporting Source Passage */}
        <div className="lg:col-span-7 rounded-lg border border-slate-200 bg-slate-50/50 p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-violet-700 shrink-0" aria-hidden="true" />
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Supporting Source Passage
              </h3>
            </div>

            {activeInsight && (
              <div className="flex items-center gap-2 text-xs">
                {activeHasEvidence && (
                  <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Matched</span>
                  </span>
                )}
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="font-mono font-medium text-violet-700 tabular-nums">
                  Insight #{activeInsight.id}
                </span>
              </div>
            )}
          </div>

          {activeInsight && !activeHasEvidence && (
            <div
              role="status"
              className="px-3 py-2 rounded-md bg-white border border-slate-200 text-xs text-slate-600"
            >
              No verbatim supporting passage matched in the original text for this insight.
            </div>
          )}

          <div className="max-h-[340px] overflow-y-auto pr-1 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
            {renderHighlightedPassage(
              sourceText,
              activeHasEvidence ? activeInsight?.exactQuote ?? '' : ''
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
