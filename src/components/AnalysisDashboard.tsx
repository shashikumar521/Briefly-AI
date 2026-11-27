import { AlertCircle, BookOpen, CheckSquare, RotateCcw, ShieldCheck } from 'lucide-react';
import { ActionableIntelligence } from './ActionableIntelligence';
import { DocumentIntelligence } from './DocumentIntelligence';
import { InsightTrace } from './InsightTrace';
import { SmartStudyMode } from './SmartStudyMode';
import type { AnalysisTab, DocumentAnalysis } from '../types/workspace';

interface AnalysisDashboardProps {
  activeTab: AnalysisTab;
  onTabChange: (tab: AnalysisTab) => void;
  words: number;
  chars: number;
  readingMinutes: number;
  analysis: DocumentAnalysis | null;
  isAnalyzing: boolean;
  analysisError: string | null;
  isDemoPreview: boolean;
  onRetryAnalysis: () => void;
}

export function AnalysisDashboard({
  activeTab,
  onTabChange,
  words,
  chars,
  readingMinutes,
  analysis,
  isAnalyzing,
  analysisError,
  isDemoPreview,
  onRetryAnalysis,
}: AnalysisDashboardProps) {
  const insightsCount = analysis?.insights.length ?? 0;
  const actionsCount = analysis
    ? analysis.actions.tasks.length +
      analysis.actions.decisions.length +
      analysis.actions.recommendations.length
    : 0;
  const studyCount = analysis
    ? analysis.study.flashcards.length + analysis.study.quiz.length
    : 0;

  return (
    <section id="analysis-results" className="pb-10 sm:pb-12 scroll-mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          {/* Dashboard Header */}
          <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
                Analysis Results
              </h2>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="text-xs font-medium text-slate-500">
                {isAnalyzing
                  ? 'Extracting document intelligence...'
                  : isDemoPreview
                    ? 'Demo preview results'
                    : 'Verified against current source text'}
              </span>
            </div>
          </div>

          {/* A. Document Intelligence Strip */}
          <DocumentIntelligence
            words={words}
            chars={chars}
            readingMinutes={readingMinutes}
            topics={analysis?.topics ?? []}
            isAnalyzing={isAnalyzing}
          />

          {/* Dashboard Tabs & Active View */}
          {isAnalyzing ? (
            <div className="p-6 flex flex-col gap-4" aria-busy="true" aria-live="polite">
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
            <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-red-50/40">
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
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Retry Analysis</span>
              </button>
            </div>
          ) : analysis ? (
            <div className="flex flex-col">
              {/* Segmented Tab Bar */}
              <div className="px-4 sm:px-6 pt-3 border-b border-slate-200 bg-white overflow-x-auto">
                <div
                  className="flex items-center gap-2 sm:gap-6"
                  role="tablist"
                  aria-label="Analysis result views"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'insights'}
                    onClick={() => onTabChange('insights')}
                    className={`inline-flex items-center gap-2 pb-3 px-1 border-b-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
                      activeTab === 'insights'
                        ? 'border-violet-700 text-violet-700'
                        : 'border-transparent text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    <span>Insight Trace</span>
                    <span className="font-mono text-xs text-slate-400 tabular-nums">
                      ({insightsCount})
                    </span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'actions'}
                    onClick={() => onTabChange('actions')}
                    className={`inline-flex items-center gap-2 pb-3 px-1 border-b-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
                      activeTab === 'actions'
                        ? 'border-violet-700 text-violet-700'
                        : 'border-transparent text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <CheckSquare className="w-4 h-4" aria-hidden="true" />
                    <span>Actionable Intelligence</span>
                    <span className="font-mono text-xs text-slate-400 tabular-nums">
                      ({actionsCount})
                    </span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'study'}
                    onClick={() => onTabChange('study')}
                    className={`inline-flex items-center gap-2 pb-3 px-1 border-b-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
                      activeTab === 'study'
                        ? 'border-violet-700 text-violet-700'
                        : 'border-transparent text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <BookOpen className="w-4 h-4" aria-hidden="true" />
                    <span>Smart Study Mode</span>
                    <span className="font-mono text-xs text-slate-400 tabular-nums">
                      ({studyCount})
                    </span>
                  </button>
                </div>
              </div>

              {/* Active Tab Panel */}
              <div className="p-4 sm:p-6">
                {activeTab === 'insights' && (
                  <InsightTrace insights={analysis.insights} sourceText={analysis.sourceText} />
                )}
                {activeTab === 'actions' && (
                  <ActionableIntelligence actions={analysis.actions} />
                )}
                {activeTab === 'study' && <SmartStudyMode study={analysis.study} />}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
