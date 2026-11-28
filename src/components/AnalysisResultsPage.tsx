import { useState, type CSSProperties } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Clock,
  FileSearch,
  FileText,
  GraduationCap,
  Hash,
  History,
  ListChecks,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Tag,
} from 'lucide-react';
import type { DocumentAnalysis, Perspective, SummaryLength } from '../types/workspace';
import { deriveDocumentTitle } from '../utils/history';
import { useAnimatedNumber } from '../utils/motion';
import { ActionableIntelligence } from './ActionableIntelligence';
import { BrieflyLogoMark } from './BrieflyLogo';
import { InsightTrace } from './InsightTrace';
import { UnderstandingReportPanel } from './UnderstandingReportPanel';

interface AnalysisResultsPageProps {
  sourceText: string;
  summaryParagraphs: string[];
  summaryMeta: string;
  perspective: Perspective;
  summaryLength: SummaryLength;
  wordsCount: number;
  charsCount: number;
  readingMinutes: number;
  analysis: DocumentAnalysis | null;
  isAnalyzing: boolean;
  analysisError: string | null;
  historyCount: number;
  onGenerateAnalysis: () => void;
  onGoToSummarizer: () => void;
  onGoToStudyMode: () => void;
  onGoToHistory: () => void;
  onCopiedAction?: (label: string) => void;
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function AnalysisResultsPage({
  sourceText,
  summaryParagraphs,
  summaryMeta,
  perspective,
  summaryLength,
  wordsCount,
  charsCount,
  readingMinutes,
  analysis,
  isAnalyzing,
  analysisError,
  historyCount,
  onGenerateAnalysis,
  onGoToSummarizer,
  onGoToStudyMode,
  onGoToHistory,
  onCopiedAction,
}: AnalysisResultsPageProps) {
  const [viewMode, setViewMode] = useState<'overview' | 'report'>('overview');
  const hasSourceText = sourceText.trim().length > 0;
  const animatedWords = useAnimatedNumber(wordsCount, 300, true);
  const animatedChars = useAnimatedNumber(charsCount, 300, true);
  const animatedMinutes = useAnimatedNumber(readingMinutes, 280, true);

  const documentTitle = hasSourceText
    ? deriveDocumentTitle(sourceText, analysis?.topics)
    : null;

  const stagger = (index: number): CSSProperties =>
    ({ '--stagger-index': index }) as CSSProperties;

  return (
    <div className="bg-slate-50/40 min-h-[calc(100vh-4rem)]">
      {/* Page Header */}
      <section className="bg-white border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-4">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="flex flex-col gap-1.5 max-w-3xl min-w-0">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <span>Workspace</span>
                <span aria-hidden="true">/</span>
                <span className="text-violet-700 font-semibold">Analysis Results</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
                Analysis Results
              </h1>
              {documentTitle ? (
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed line-clamp-2 sm:truncate break-words">
                  {documentTitle}
                </p>
              ) : (
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                  Key topics, evidence-backed quotations, and actionable intelligence extracted from
                  your source document.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onGoToSummarizer}
                className="briefly-btn-press inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] sm:min-h-[40px] rounded-lg border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Summarizer</span>
              </button>

              {analysis && !isAnalyzing && (
                <>
                  <button
                    type="button"
                    onClick={onGenerateAnalysis}
                    className="briefly-btn-press inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] sm:min-h-[40px] rounded-lg border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Refresh Analysis</span>
                  </button>

                  <button
                    type="button"
                    onClick={onGoToStudyMode}
                    className="group briefly-btn-press inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] sm:min-h-[40px] rounded-lg bg-violet-700 text-white text-xs sm:text-sm font-semibold shadow-xs hover:bg-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <GraduationCap className="w-4 h-4" aria-hidden="true" />
                    <span>Smart Study Mode</span>
                    <ArrowRight
                      className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </button>
                </>
              )}
            </div>
          </div>

          {hasSourceText && (
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 font-mono tabular-nums pt-1 border-t border-slate-100">
              <span className="font-sans font-medium text-slate-700">
                {capitalize(perspective)} audience
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-sans">{capitalize(summaryLength)} summary</span>
              <span aria-hidden="true">·</span>
              <span>
                {wordsCount.toLocaleString()} {wordsCount === 1 ? 'word' : 'words'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                ~{readingMinutes} {readingMinutes === 1 ? 'min' : 'mins'} read
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 flex flex-col gap-8">
        {/* 1. LOADING STATE */}
        {isAnalyzing && (
          <section
            aria-label="Analyzing document"
            role="status"
            aria-live="polite"
            className="briefly-fade-in rounded-xl border border-slate-200 bg-white p-6 sm:p-8 flex flex-col gap-6"
          >
            <div className="flex items-center gap-3.5">
              <BrieflyLogoMark size="md" processing />
              <div className="flex flex-col gap-0.5">
                <h2 className="font-display text-base font-bold text-slate-900">
                  Generating Analysis Results...
                </h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  Extracting key topics, verifying verbatim source quotations, and identifying
                  action items, decisions, and recommendations.
                </p>
              </div>
            </div>

            <div
              className="w-full h-1.5 rounded-full bg-violet-100 overflow-hidden"
              role="progressbar"
              aria-label="Analysis in progress"
            >
              <div className="w-2/5 h-full rounded-full animate-progress-sweep" />
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-hidden="true">
              {[0, 1, 2, 3].map((slot) => (
                <div
                  key={slot}
                  className="rounded-lg border border-slate-100 bg-slate-50/70 p-4 flex flex-col gap-3"
                >
                  <div className="h-3 w-20 rounded bg-slate-200/80" />
                  <div className="h-6 w-28 rounded bg-slate-200/80" />
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5" aria-hidden="true">
              <div className="lg:col-span-5 flex flex-col gap-3">
                {[0, 1, 2].map((slot) => (
                  <div
                    key={slot}
                    className="rounded-lg border border-slate-100 bg-slate-50/70 p-4 flex flex-col gap-2"
                  >
                    <div className="h-3 w-24 rounded bg-slate-200/80" />
                    <div className="h-3 w-full rounded bg-slate-200/70" />
                    <div className="h-3 w-4/5 rounded bg-slate-200/70" />
                  </div>
                ))}
              </div>
              <div className="lg:col-span-7 rounded-lg border border-slate-100 bg-slate-50/70 p-5 flex flex-col gap-2.5">
                <div className="h-4 w-44 rounded bg-slate-200/80" />
                <div className="h-3 w-full rounded bg-slate-200/70" />
                <div className="h-3 w-11/12 rounded bg-slate-200/70" />
                <div className="h-3 w-5/6 rounded bg-slate-200/70" />
                <div className="h-3 w-3/4 rounded bg-slate-200/70" />
              </div>
            </div>
          </section>
        )}

        {/* 2. ERROR STATE */}
        {!isAnalyzing && analysisError && (
          <section
            role="alert"
            className="briefly-fade-up rounded-xl border border-red-200 bg-white p-6 sm:p-8 flex flex-col items-center text-center gap-4"
          >
            <div className="w-11 h-11 rounded-full bg-red-50 border border-red-200 text-red-600 flex items-center justify-center">
              <AlertCircle className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-1.5 max-w-md">
              <h2 className="font-display text-lg font-bold text-slate-900">
                Unable to load analysis results
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">{analysisError}</p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              {hasSourceText && (
                <button
                  type="button"
                  onClick={onGenerateAnalysis}
                  className="briefly-btn-press inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[40px] rounded-lg bg-violet-700 text-white text-sm font-semibold hover:bg-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Retry Analysis</span>
                </button>
              )}
              <button
                type="button"
                onClick={onGoToSummarizer}
                className="briefly-btn-press inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[40px] rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Back to Summarizer</span>
              </button>
            </div>
          </section>
        )}

        {/* 3. EMPTY STATE (NO ANALYSIS GENERATED YET) */}
        {!isAnalyzing && !analysisError && !analysis && (
          <section className="briefly-fade-up rounded-xl border border-slate-200 bg-white p-8 sm:p-12 flex flex-col items-center text-center gap-4">
            <BrieflyLogoMark size="lg" animated />

            <div className="flex flex-col gap-1.5 max-w-lg">
              <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">
                {hasSourceText
                  ? 'Analysis has not been generated for this document yet'
                  : 'No document analysis available yet'}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {hasSourceText
                  ? 'Generate analysis to extract Key Topics, source-verified Insight Trace quotations, Action Items, Important Decisions, and Recommendations from your active source text.'
                  : 'Paste or summarize a document on the Summarizer page first, or reopen a saved document from your History.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              {hasSourceText ? (
                <>
                  <button
                    type="button"
                    onClick={onGenerateAnalysis}
                    className="briefly-btn-press inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] rounded-lg bg-violet-700 text-white text-sm font-semibold shadow-xs hover:bg-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    <span>Generate Analysis</span>
                  </button>
                  <button
                    type="button"
                    onClick={onGoToSummarizer}
                    className="briefly-btn-press inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Edit Source Text</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onGoToSummarizer}
                    className="briefly-btn-press inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] rounded-lg bg-violet-700 text-white text-sm font-semibold shadow-xs hover:bg-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    <span>Go to Summarizer</span>
                  </button>
                  {historyCount > 0 && (
                    <button
                      type="button"
                      onClick={onGoToHistory}
                      className="briefly-btn-press inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <History className="w-4 h-4" aria-hidden="true" />
                      <span>Open from History ({historyCount})</span>
                    </button>
                  )}
                </>
              )}
            </div>
          </section>
        )}

        {/* 4. POPULATED REAL ANALYSIS RESULTS */}
        {!isAnalyzing && !analysisError && analysis && (
          <>
            {/* Mode Switcher: Analysis Overview vs Source-Grounded Understanding Report */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                className="grid grid-cols-1 min-[390px]:grid-cols-2 sm:inline-flex w-full sm:w-auto items-center p-1 rounded-lg bg-slate-200/70 gap-1"
                role="tablist"
                aria-label="Analysis results view"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'overview'}
                  onClick={() => setViewMode('overview')}
                  className={`briefly-btn-press inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 min-h-[44px] sm:min-h-[38px] rounded-md text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
                    viewMode === 'overview'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileSearch className="w-4 h-4 text-violet-700 shrink-0" aria-hidden="true" />
                  <span>Analysis Overview</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'report'}
                  onClick={() => setViewMode('report')}
                  className={`briefly-btn-press inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 min-h-[44px] sm:min-h-[38px] rounded-md text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
                    viewMode === 'report'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 text-violet-700 shrink-0" aria-hidden="true" />
                  <span>Understanding Report</span>
                </button>
              </div>
            </div>

            {viewMode === 'report' ? (
              <div key="report-view" className="briefly-fade-in">
                <UnderstandingReportPanel
                  sourceText={sourceText}
                  summaryParagraphs={summaryParagraphs}
                  summaryMeta={summaryMeta}
                  perspective={perspective}
                  summaryLength={summaryLength}
                  wordsCount={wordsCount}
                  readingMinutes={readingMinutes}
                  analysis={analysis}
                  onGoToStudyMode={onGoToStudyMode}
                  onCopiedAction={onCopiedAction}
                />
              </div>
            ) : (
              <div key="overview-view" className="briefly-fade-in flex flex-col gap-8">
                {/* SECTION A: KEY TOPICS & DOCUMENT METRICS */}
                <section aria-labelledby="analysis-topics-heading" className="flex flex-col gap-4">
                  <div className="flex flex-col gap-1">
                    <h2
                      id="analysis-topics-heading"
                      className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900"
                    >
                      Key Topics &amp; Document Overview
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600">
                      Core subject areas and reading metrics derived from your source text.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 items-stretch">
                    <article
                      style={stagger(0)}
                      className="briefly-fade-up min-w-0 rounded-xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-col justify-between gap-2.5"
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

                    <article
                      style={stagger(1)}
                      className="briefly-fade-up min-w-0 rounded-xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-col justify-between gap-2.5"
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

                    <article
                      style={stagger(2)}
                      className="briefly-fade-up min-w-0 rounded-xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-col justify-between gap-2.5"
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

                    <article
                      style={stagger(3)}
                      className="briefly-fade-up min-w-0 rounded-xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-col justify-between gap-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-500">Key Topics</span>
                        <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-violet-50 text-violet-700 flex items-center justify-center shrink-0">
                          <Tag className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
                        </span>
                      </div>
                      {analysis.topics.length === 0 ? (
                        <p className="text-xs sm:text-sm font-medium text-slate-500">
                          No topics extracted
                        </p>
                      ) : (
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs sm:text-sm font-semibold text-slate-900 leading-snug break-words">
                          {analysis.topics.map((topic, idx) => (
                            <span
                              key={`${topic}-${idx}`}
                              className="inline-flex items-center gap-1.5"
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
                </section>

                {/* SECTION B: INSIGHT TRACE */}
                <section
                  aria-labelledby="analysis-insight-trace-heading"
                  className="flex flex-col gap-4 pt-6 border-t border-slate-200/80"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-2">
                        <FileSearch className="w-4 h-4 text-violet-700 shrink-0" aria-hidden="true" />
                        <h2
                          id="analysis-insight-trace-heading"
                          className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900"
                        >
                          Insight Trace
                        </h2>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-600">
                        Evidence-backed findings linked directly to verbatim passages in your source
                        document.
                      </p>
                    </div>
                  </div>

                  <InsightTrace insights={analysis.insights} sourceText={analysis.sourceText} />
                </section>

                {/* SECTION C: ACTIONABLE INTELLIGENCE */}
                <section
                  aria-labelledby="analysis-actionable-heading"
                  className="flex flex-col gap-4 pt-6 border-t border-slate-200/80"
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <ListChecks className="w-4 h-4 text-violet-700 shrink-0" aria-hidden="true" />
                      <h2
                        id="analysis-actionable-heading"
                        className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900"
                      >
                        Actionable Intelligence
                      </h2>
                    </div>
                  </div>

                  <ActionableIntelligence
                    actions={analysis.actions}
                    onCopied={onCopiedAction}
                  />
                </section>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
