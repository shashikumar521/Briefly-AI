import {
  AlertCircle,
  ArrowLeft,
  FileSearch,
  GraduationCap,
  History,
  Loader2,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type { DocumentAnalysis, Perspective, QuizQuestionCount } from '../types/workspace';
import { deriveDocumentTitle } from '../utils/history';
import { isValidQuizItem } from '../utils/quiz';
import { BrieflyLogoMark } from './BrieflyLogo';
import { SmartStudyMode } from './SmartStudyMode';

interface SmartStudyModePageProps {
  sourceText: string;
  perspective: Perspective;
  wordsCount: number;
  readingMinutes: number;
  analysis: DocumentAnalysis | null;
  isAnalyzing: boolean;
  analysisError: string | null;
  selectedQuizCount: QuizQuestionCount;
  isGeneratingQuiz: boolean;
  quizError: string | null;
  historyCount: number;
  onGenerateAnalysis: () => void;
  onSelectQuizCount: (count: QuizQuestionCount) => void;
  onRetryQuiz: () => void;
  onGoToSummarizer: () => void;
  onGoToAnalysis: () => void;
  onGoToHistory: () => void;
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function SmartStudyModePage({
  sourceText,
  perspective,
  wordsCount,
  readingMinutes,
  analysis,
  isAnalyzing,
  analysisError,
  selectedQuizCount,
  isGeneratingQuiz,
  quizError,
  historyCount,
  onGenerateAnalysis,
  onSelectQuizCount,
  onRetryQuiz,
  onGoToSummarizer,
  onGoToAnalysis,
  onGoToHistory,
}: SmartStudyModePageProps) {
  const hasSourceText = sourceText.trim().length > 0;
  const documentTitle = hasSourceText
    ? deriveDocumentTitle(sourceText, analysis?.topics)
    : null;

  const flashcardCount = analysis?.study.flashcards.length ?? 0;
  const quizCount = analysis ? analysis.study.quiz.filter(isValidQuizItem).length : 0;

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
                <span className="text-violet-700 font-semibold">Smart Study Mode</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
                Smart Study Mode
              </h1>
              {documentTitle ? (
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed line-clamp-2 sm:truncate break-words">
                  {documentTitle}
                </p>
              ) : (
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                  Structured revision notes, key data, implications, flashcards, and a
                  multi-question comprehension quiz generated from your document.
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

              <button
                type="button"
                onClick={onGoToAnalysis}
                className="briefly-btn-press inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] sm:min-h-[40px] rounded-lg border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileSearch className="w-4 h-4 text-violet-700" aria-hidden="true" />
                <span>Analysis Results</span>
              </button>
            </div>
          </div>

          {hasSourceText && (
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 font-mono tabular-nums pt-1 border-t border-slate-100">
              <span className="font-sans font-medium text-slate-700">
                {capitalize(perspective)} audience
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {wordsCount.toLocaleString()} {wordsCount === 1 ? 'word' : 'words'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                ~{readingMinutes} {readingMinutes === 1 ? 'min' : 'mins'} read
              </span>
              {analysis && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {flashcardCount} {flashcardCount === 1 ? 'flashcard' : 'flashcards'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-violet-700 font-semibold">
                    {quizCount} quiz {quizCount === 1 ? 'question' : 'questions'}
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {/* 1. LOADING STATE */}
        {isAnalyzing && (
          <section
            aria-label="Generating study materials"
            role="status"
            aria-live="polite"
            className="briefly-fade-in rounded-xl border border-slate-200 bg-white p-6 sm:p-8 flex flex-col gap-6"
          >
            <div className="flex items-center gap-3.5">
              <BrieflyLogoMark size="md" processing />
              <div className="flex flex-col gap-0.5">
                <h2 className="font-display text-base font-bold text-slate-900">
                  Building Smart Study Materials...
                </h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  Preparing structured revision notes, interactive flashcards, and a 10-question
                  comprehension quiz grounded in your source text.
                </p>
              </div>
            </div>

            <div
              className="w-full h-1.5 rounded-full bg-violet-100 overflow-hidden"
              role="progressbar"
              aria-label="Generating study mode"
            >
              <div className="w-2/5 h-full rounded-full animate-progress-sweep" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4" aria-hidden="true">
              {[0, 1].map((slot) => (
                <div
                  key={slot}
                  className="rounded-lg border border-slate-100 bg-slate-50/70 p-5 flex flex-col gap-2.5"
                >
                  <div className="h-4 w-36 rounded bg-slate-200/80" />
                  <div className="h-3 w-full rounded bg-slate-200/70" />
                  <div className="h-3 w-11/12 rounded bg-slate-200/70" />
                  <div className="h-3 w-4/5 rounded bg-slate-200/70" />
                </div>
              ))}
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
                Unable to load study materials
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">{analysisError}</p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              {hasSourceText && (
                <button
                  type="button"
                  onClick={onGenerateAnalysis}
                  className="briefly-btn-press inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] sm:min-h-[40px] rounded-lg bg-violet-700 text-white text-sm font-semibold hover:bg-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Retry Generation</span>
                </button>
              )}
              <button
                type="button"
                onClick={onGoToSummarizer}
                className="briefly-btn-press inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] sm:min-h-[40px] rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Back to Summarizer</span>
              </button>
            </div>
          </section>
        )}

        {/* 3. EMPTY STATE */}
        {!isAnalyzing && !analysisError && !analysis && (
          <section className="briefly-fade-up rounded-xl border border-slate-200 bg-white p-6 sm:p-12 flex flex-col items-center text-center gap-4">
            <BrieflyLogoMark size="lg" animated />

            <div className="flex flex-col gap-1.5 max-w-lg">
              <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">
                {hasSourceText
                  ? 'Study materials have not been generated yet'
                  : 'No study session loaded yet'}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {hasSourceText
                  ? 'Generate analysis for your active source text to unlock Revision Notes, Key Data & Implications, Flashcards, and a 10-question Comprehension Quiz.'
                  : 'Start on the Summarizer page with your document, or reopen a saved document from History to resume studying.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              {hasSourceText ? (
                <>
                  <button
                    type="button"
                    onClick={onGenerateAnalysis}
                    className="briefly-btn-press inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] sm:min-h-[42px] rounded-lg bg-violet-700 text-white text-sm font-semibold shadow-xs hover:bg-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    <span>Generate Study Materials</span>
                  </button>
                  <button
                    type="button"
                    onClick={onGoToSummarizer}
                    className="briefly-btn-press inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] sm:min-h-[42px] rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 whitespace-nowrap shrink-0 cursor-pointer"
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
                    className="briefly-btn-press inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] sm:min-h-[42px] rounded-lg bg-violet-700 text-white text-sm font-semibold shadow-xs hover:bg-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    <span>Go to Summarizer</span>
                  </button>
                  {historyCount > 0 && (
                    <button
                      type="button"
                      onClick={onGoToHistory}
                      className="briefly-btn-press inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] sm:min-h-[42px] rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 whitespace-nowrap shrink-0 cursor-pointer"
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

        {/* 4. POPULATED REAL STUDY MODE */}
        {!isAnalyzing && !analysisError && analysis && (
          <SmartStudyMode
            study={analysis.study}
            selectedQuizCount={selectedQuizCount}
            isGeneratingQuiz={isGeneratingQuiz}
            quizError={quizError}
            onSelectQuizCount={onSelectQuizCount}
            onRetryQuiz={onRetryQuiz}
          />
        )}
      </div>
    </div>
  );
}
