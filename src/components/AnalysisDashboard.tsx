import { useRef, type KeyboardEvent } from 'react';
import { AlertCircle, BookOpen, CheckSquare, RotateCcw, ShieldCheck } from 'lucide-react';
import { ActionableIntelligence } from './ActionableIntelligence';
import { InsightTrace } from './InsightTrace';
import { SmartStudyMode } from './SmartStudyMode';
import type { AnalysisTab, DocumentAnalysis } from '../types/workspace';

interface AnalysisDashboardProps {
  activeTab: AnalysisTab;
  onTabChange: (tab: AnalysisTab) => void;
  analysis: DocumentAnalysis | null;
  isAnalyzing: boolean;
  analysisError: string | null;
  isDemoPreview: boolean;
  onRetryAnalysis: () => void;
  onCopiedAction?: (label: string) => void;
}

const TAB_ORDER: AnalysisTab[] = ['insights', 'actions', 'study'];

export function AnalysisDashboard({
  activeTab,
  onTabChange,
  analysis,
  isAnalyzing,
  analysisError,
  isDemoPreview,
  onRetryAnalysis,
  onCopiedAction,
}: AnalysisDashboardProps) {
  const tabRefs = useRef<Partial<Record<AnalysisTab, HTMLButtonElement | null>>>({});

  const insightsCount = analysis?.insights.length ?? 0;
  const actionsCount = analysis
    ? analysis.actions.tasks.length +
      analysis.actions.decisions.length +
      analysis.actions.recommendations.length
    : 0;
  const studyCount = analysis
    ? analysis.study.flashcards.length + analysis.study.quiz.length
    : 0;

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, currentTab: AnalysisTab) => {
    const currentIndex = TAB_ORDER.indexOf(currentTab);
    let nextIndex = -1;

    if (e.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % TAB_ORDER.length;
    } else if (e.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    } else if (e.key === 'Home') {
      nextIndex = 0;
    } else if (e.key === 'End') {
      nextIndex = TAB_ORDER.length - 1;
    }

    if (nextIndex !== -1) {
      e.preventDefault();
      const nextTab = TAB_ORDER[nextIndex];
      onTabChange(nextTab);
      tabRefs.current[nextTab]?.focus();
    }
  };

  return (
    <section
      id="analysis-results"
      aria-labelledby="analysis-results-heading"
      className="py-10 sm:py-12 border-t border-slate-200/80 bg-white scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-6">
        {/* Section Heading & Description */}
        <div className="briefly-fade-up flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1 max-w-2xl">
            <h2
              id="analysis-results-heading"
              className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900"
            >
              Analysis Results
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Explore verified insights, practical recommendations, and study resources generated
              from your document.
            </p>
          </div>

          {!isAnalyzing && !analysisError && analysis && (
            <span className="text-xs font-medium text-slate-500">
              {isDemoPreview ? 'Demo preview results' : 'Verified against current source text'}
            </span>
          )}
        </div>

        {/* Loading / Error / Tabbed Results */}
        {isAnalyzing ? (
          <div
            className="rounded-xl border border-slate-200 bg-slate-50/40 p-6 flex flex-col gap-4"
            aria-busy="true"
            aria-live="polite"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <span>Extracting insights, action items, and study materials...</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-violet-100 overflow-hidden">
              <div className="w-2/5 h-full rounded-full bg-violet-700 animate-progress-sweep" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2" aria-hidden="true">
              <div className="h-28 rounded-lg bg-slate-100" />
              <div className="h-28 rounded-lg bg-slate-100" />
            </div>
          </div>
        ) : analysisError ? (
          <div className="rounded-xl border border-red-200 bg-red-50/40 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Structured analysis unavailable
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 mt-0.5">{analysisError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onRetryAnalysis}
              className="briefly-btn-press inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Retry Analysis</span>
            </button>
          </div>
        ) : analysis ? (
          <div className="briefly-fade-up flex flex-col gap-6">
            {/* Three Clearly Separated Tabs */}
            <div className="overflow-x-auto no-scrollbar">
              <div
                className="inline-flex min-w-full sm:min-w-0 p-1 rounded-xl bg-slate-100 border border-slate-200 gap-1"
                role="tablist"
                aria-label="Analysis result views"
              >
                <button
                  ref={(el) => {
                    tabRefs.current.insights = el;
                  }}
                  id="tab-insights"
                  type="button"
                  role="tab"
                  tabIndex={activeTab === 'insights' ? 0 : -1}
                  aria-selected={activeTab === 'insights'}
                  aria-controls="panel-insights"
                  onClick={() => onTabChange('insights')}
                  onKeyDown={(e) => handleTabKeyDown(e, 'insights')}
                  className={`briefly-btn-press flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg text-xs sm:text-sm font-semibold transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
                    activeTab === 'insights'
                      ? 'bg-white text-violet-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Insight Trace</span>
                  <span className="font-mono text-xs text-slate-400 tabular-nums">
                    ({insightsCount})
                  </span>
                </button>

                <button
                  ref={(el) => {
                    tabRefs.current.actions = el;
                  }}
                  id="tab-actions"
                  type="button"
                  role="tab"
                  tabIndex={activeTab === 'actions' ? 0 : -1}
                  aria-selected={activeTab === 'actions'}
                  aria-controls="panel-actions"
                  onClick={() => onTabChange('actions')}
                  onKeyDown={(e) => handleTabKeyDown(e, 'actions')}
                  className={`briefly-btn-press flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg text-xs sm:text-sm font-semibold transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
                    activeTab === 'actions'
                      ? 'bg-white text-violet-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <CheckSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Actionable Intelligence</span>
                  <span className="font-mono text-xs text-slate-400 tabular-nums">
                    ({actionsCount})
                  </span>
                </button>

                <button
                  ref={(el) => {
                    tabRefs.current.study = el;
                  }}
                  id="tab-study"
                  type="button"
                  role="tab"
                  tabIndex={activeTab === 'study' ? 0 : -1}
                  aria-selected={activeTab === 'study'}
                  aria-controls="panel-study"
                  onClick={() => onTabChange('study')}
                  onKeyDown={(e) => handleTabKeyDown(e, 'study')}
                  className={`briefly-btn-press flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg text-xs sm:text-sm font-semibold transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
                    activeTab === 'study'
                      ? 'bg-white text-violet-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Smart Study Mode</span>
                  <span className="font-mono text-xs text-slate-400 tabular-nums">
                    ({studyCount})
                  </span>
                </button>
              </div>
            </div>

            {/* Strictly render ONLY the selected tab content */}
            <div
              key={activeTab}
              id={`panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`tab-${activeTab}`}
              className="briefly-fade-in"
            >
              {activeTab === 'insights' && (
                <InsightTrace insights={analysis.insights} sourceText={analysis.sourceText} />
              )}
              {activeTab === 'actions' && (
                <ActionableIntelligence actions={analysis.actions} onCopied={onCopiedAction} />
              )}
              {activeTab === 'study' && <SmartStudyMode study={analysis.study} />}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
