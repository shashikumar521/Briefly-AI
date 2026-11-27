import { useEffect, useState, type CSSProperties, type RefObject } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  GraduationCap,
  Loader2,
  RotateCcw,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import {
  MAX_INPUT_LENGTH,
  type OutputState,
  type Perspective,
  type PreviewState,
  type SummaryLength,
} from '../types/workspace';
import { copyTextToClipboard } from '../utils/clipboard';
import { useAnimatedNumber } from '../utils/motion';

interface SummarizationWorkspaceProps {
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  sourceText: string;
  onSourceTextChange: (value: string) => void;
  onClearText: () => void;
  onInsertSample: () => void;
  summaryLength: SummaryLength;
  onLengthChange: (length: SummaryLength) => void;
  perspective: Perspective;
  onPerspectiveChange: (perspective: Perspective) => void;
  outputState: OutputState;
  activePreviewState: PreviewState;
  validationError: boolean;
  validationMessage?: string;
  streamingText: string;
  summaryParagraphs: string[];
  summaryMeta: string;
  errorMessage: string;
  rateLimitSeconds: number;
  rateLimitMessage?: string;
  wordsCount: number;
  charsCount: number;
  readingMinutes: number;
  isDemoContent: boolean;
  isDemoPreviewOutput: boolean;
  hasAnalysis: boolean;
  isAnalyzing: boolean;
  analysisError: string | null;
  onSummarize: () => void;
  onViewAnalysisResults: () => void;
  onOpenStudyMode: () => void;
  onSelectPreviewState: (state: PreviewState) => void;
  onCopiedSummary?: () => void;
  onCopyError?: () => void;
}

const LENGTH_OPTIONS: { id: SummaryLength; label: string }[] = [
  { id: 'short', label: 'Short' },
  { id: 'medium', label: 'Medium' },
  { id: 'detailed', label: 'Detailed' },
];

const PERSPECTIVE_OPTIONS: { id: Perspective; label: string }[] = [
  { id: 'student', label: 'Student' },
  { id: 'researcher', label: 'Researcher' },
  { id: 'professional', label: 'Professional' },
];

function capitalizeLabel(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function SummarizationWorkspace({
  textareaRef,
  sourceText,
  onSourceTextChange,
  onClearText,
  onInsertSample,
  summaryLength,
  onLengthChange,
  perspective,
  onPerspectiveChange,
  outputState,
  activePreviewState,
  validationError,
  validationMessage = 'Please paste or enter some text before summarizing.',
  streamingText,
  summaryParagraphs,
  summaryMeta,
  errorMessage,
  rateLimitSeconds,
  rateLimitMessage = 'Temporary request limit exceeded. Please wait briefly before sending another request.',
  wordsCount,
  charsCount,
  readingMinutes,
  isDemoContent,
  isDemoPreviewOutput,
  hasAnalysis,
  isAnalyzing,
  analysisError,
  onSummarize,
  onViewAnalysisResults,
  onOpenStudyMode,
  onSelectPreviewState,
  onCopiedSummary,
  onCopyError,
}: SummarizationWorkspaceProps) {
  const [copied, setCopied] = useState(false);
  const [sampleHighlighted, setSampleHighlighted] = useState(false);

  const animatedWords = useAnimatedNumber(wordsCount, 220);
  const animatedChars = useAnimatedNumber(charsCount, 220);

  useEffect(() => {
    if (outputState !== 'success') {
      setCopied(false);
    }
  }, [outputState]);

  useEffect(() => {
    if (validationError && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [validationError, textareaRef]);

  const handleSampleClick = () => {
    onInsertSample();
    setSampleHighlighted(true);
    window.setTimeout(() => setSampleHighlighted(false), 450);
  };

  const handleCopySummary = async () => {
    const fullText = summaryParagraphs.join('\n\n');
    if (!fullText) return;
    const ok = await copyTextToClipboard(fullText);
    if (!ok) {
      onCopyError?.();
      return;
    }
    setCopied(true);
    onCopiedSummary?.();
    window.setTimeout(() => setCopied(false), 1800);
  };

  const isBusy = outputState === 'loading' || outputState === 'streaming';
  const isOverLimit = charsCount > MAX_INPUT_LENGTH;
  const isNearLimit = !isOverLimit && charsCount > MAX_INPUT_LENGTH * 0.9;
  const outputViewKey =
    outputState === 'empty' && validationError ? 'validation-empty' : outputState;

  const lengthLabel = capitalizeLabel(summaryLength);
  const perspectiveLabel = capitalizeLabel(perspective);

  const statusIndicator = (() => {
    if (outputState === 'loading') {
      return {
        label: 'Preparing',
        className: 'text-violet-700',
        icon: (
          <Loader2
            className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />
        ),
      };
    }
    if (outputState === 'streaming') {
      return {
        label: 'Streaming',
        className: 'text-violet-700',
        icon: <Zap className="w-3.5 h-3.5" aria-hidden="true" />,
      };
    }
    if (outputState === 'success') {
      return {
        label: 'Ready',
        className: 'text-emerald-700',
        icon: <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />,
      };
    }
    if (outputState === 'error') {
      return {
        label: 'Error',
        className: 'text-red-600',
        icon: <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />,
      };
    }
    if (outputState === 'ratelimit') {
      return {
        label: 'Rate Limited',
        className: 'text-amber-700',
        icon: <Clock className="w-3.5 h-3.5" aria-hidden="true" />,
      };
    }
    if (validationError) {
      return {
        label: 'Input Needed',
        className: 'text-red-600',
        icon: <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />,
      };
    }
    return {
      label: 'Waiting for input',
      className: 'text-slate-500',
      icon: null,
    };
  })();

  return (
    <section
      id="workspace"
      aria-label="Summarization Workspace"
      className="pb-10 sm:pb-12 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-3">
        {/* Development-Only State Preview Switcher (Completely stripped from production builds) */}
        {import.meta.env.DEV && (
          <div className="rounded-lg border border-slate-200 bg-slate-50/90 px-4 py-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-600">
              Developer State Preview
            </span>
            <div
              className="flex flex-wrap items-center gap-1"
              role="group"
              aria-label="Preview workspace states"
            >
              {(
                [
                  { id: 'empty', label: 'Empty' },
                  { id: 'validation', label: 'Validation' },
                  { id: 'loading', label: 'Loading' },
                  { id: 'streaming', label: 'Streaming' },
                  { id: 'success', label: 'Success' },
                  { id: 'error', label: 'API Error' },
                  { id: 'ratelimit', label: 'Rate Limit' },
                ] as const
              ).map((item) => {
                const isActive = activePreviewState === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectPreviewState(item.id)}
                    aria-pressed={isActive}
                    className={`briefly-btn-press px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
                      isActive
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Two Distinct Workspace Panels */}
        <div
          style={{ '--stagger-index': 2 } as CSSProperties}
          className="briefly-fade-up grid grid-cols-1 lg:grid-cols-2 gap-5 lg:gap-6 items-stretch"
        >
          {/* PANEL 1: SOURCE TEXT */}
          <div className="rounded-xl bg-white border border-slate-200 shadow-sm p-5 sm:p-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="w-4 h-4 text-violet-700 shrink-0" aria-hidden="true" />
                <label
                  htmlFor="source-textarea"
                  className="font-display text-base font-bold text-slate-900"
                >
                  Source Text
                </label>
                {isDemoContent && (
                  <span className="briefly-fade-in text-xs font-medium text-violet-700 whitespace-nowrap">
                    · Sample loaded
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={handleSampleClick}
                  disabled={isBusy}
                  className="briefly-btn-press inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] sm:min-h-[32px] rounded-lg text-xs font-semibold text-violet-700 bg-violet-50/80 hover:bg-violet-100/80 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Try Sample Article</span>
                </button>

                <button
                  type="button"
                  onClick={onClearText}
                  disabled={!sourceText && outputState === 'empty' && !validationError}
                  className="briefly-btn-press inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[38px] sm:min-h-[32px] rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Clear Text</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 flex-1">
              <textarea
                ref={textareaRef}
                id="source-textarea"
                rows={7}
                value={sourceText}
                onChange={(e) => onSourceTextChange(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !isBusy) {
                    e.preventDefault();
                    onSummarize();
                  }
                }}
                placeholder="Paste an article, research paper, meeting notes, or report here (up to 50,000 characters)..."
                aria-keyshortcuts="Control+Enter Meta+Enter"
                aria-describedby={
                  validationError ? 'char-word-counter input-validation-error' : 'char-word-counter'
                }
                aria-invalid={validationError || isOverLimit ? 'true' : undefined}
                className={`briefly-scrollbar w-full h-[185px] sm:h-[210px] lg:h-[230px] rounded-lg border p-3.5 text-sm sm:text-[15px] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 resize-y overflow-y-auto transition-[border-color,background-color,box-shadow] duration-200 ${
                  validationError || isOverLimit
                    ? 'border-red-400 bg-red-50/40 focus:border-red-500 focus:ring-red-200'
                    : sampleHighlighted
                      ? 'border-violet-500 bg-violet-50/35 ring-2 ring-violet-500/20'
                      : 'border-slate-200 bg-slate-50/60 focus:border-violet-600 focus:ring-violet-600/15'
                }`}
              />

              {validationError && (
                <div
                  id="input-validation-error"
                  role="alert"
                  className="briefly-fade-up flex items-center gap-2 px-3 py-2 rounded-lg bg-red-50 text-red-800 border border-red-200"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
                  <span className="text-xs sm:text-sm font-medium">{validationMessage}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span
                  id="char-word-counter"
                  className={`font-mono tabular-nums transition-colors duration-150 ${
                    isOverLimit
                      ? 'text-red-600 font-semibold'
                      : isNearLimit
                        ? 'text-amber-700 font-medium'
                        : 'text-slate-500'
                  }`}
                >
                  {animatedWords.toLocaleString()} {wordsCount === 1 ? 'word' : 'words'} ·{' '}
                  {animatedChars.toLocaleString()} / {MAX_INPUT_LENGTH.toLocaleString()} chars
                  {wordsCount > 0 ? ` · ~${readingMinutes} min read` : ''}
                </span>

                <span className="hidden sm:inline text-xs text-slate-400">
                  Press Ctrl/Cmd + Enter to summarize
                </span>
              </div>
            </div>

            {/* Configuration & Primary Action */}
            <div className="pt-3.5 border-t border-slate-100 flex flex-col gap-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Summary Length */}
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-slate-600">Summary Length</span>
                  <div
                    className="grid grid-cols-3 p-0.5 rounded-lg bg-slate-100 border border-slate-200"
                    role="radiogroup"
                    aria-label="Summary Length"
                  >
                    {LENGTH_OPTIONS.map((opt) => {
                      const active = summaryLength === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => onLengthChange(opt.id)}
                          className={`briefly-btn-press px-2.5 py-2 sm:py-1.5 min-h-[38px] sm:min-h-[32px] rounded-md text-xs font-semibold transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
                            active
                              ? 'bg-white text-violet-700 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Audience Perspective */}
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-slate-600">Audience</span>
                  <div
                    className="grid grid-cols-3 p-0.5 rounded-lg bg-slate-100 border border-slate-200"
                    role="radiogroup"
                    aria-label="Audience Perspective"
                  >
                    {PERSPECTIVE_OPTIONS.map((opt) => {
                      const active = perspective === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => onPerspectiveChange(opt.id)}
                          className={`briefly-btn-press px-2 py-2 sm:py-1.5 min-h-[38px] sm:min-h-[32px] rounded-md text-xs font-semibold transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
                            active
                              ? 'bg-white text-violet-700 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onSummarize}
                disabled={isBusy}
                aria-busy={isBusy}
                className="briefly-btn-press w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-lg bg-violet-700 text-white text-sm font-semibold shadow-xs hover:bg-violet-600 disabled:opacity-65 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isBusy ? (
                  <Loader2
                    className="w-4 h-4 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                ) : (
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                )}
                <span>
                  {outputState === 'loading'
                    ? 'Preparing summary...'
                    : outputState === 'streaming'
                      ? 'Streaming summary...'
                      : 'Summarize with AI'}
                </span>
              </button>
            </div>
          </div>

          {/* PANEL 2: AI SUMMARY */}
          <div className="rounded-xl bg-white border border-slate-200 shadow-sm p-5 sm:p-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5 min-w-0">
                <h2 className="font-display text-base font-bold text-slate-900">AI Summary</h2>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span
                  role="status"
                  className={`inline-flex items-center gap-1 text-xs font-semibold ${statusIndicator.className}`}
                >
                  {statusIndicator.icon}
                  <span>{statusIndicator.label}</span>
                </span>
                {outputState === 'success' && isDemoPreviewOutput && (
                  <span className="briefly-fade-in text-xs font-medium text-violet-700 whitespace-nowrap">
                    · Demo preview
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => void handleCopySummary()}
                disabled={outputState !== 'success' || summaryParagraphs.length === 0}
                className={`briefly-btn-press inline-flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[38px] sm:min-h-[32px] rounded-lg border text-xs font-semibold disabled:bg-slate-50 disabled:text-slate-400 disabled:border-slate-200 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 whitespace-nowrap shrink-0 cursor-pointer ${
                  copied
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{copied ? 'Copied' : 'Copy Summary'}</span>
              </button>
            </div>

            {/* Active Configuration & Reduction Metadata */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>
                <span className="font-medium text-slate-700">{lengthLabel}</span> summary ·{' '}
                <span className="font-medium text-slate-700">{perspectiveLabel}</span> audience
              </span>
              {outputState === 'success' && summaryMeta && (
                <span className="font-mono text-xs text-violet-700 font-medium tabular-nums">
                  {summaryMeta}
                </span>
              )}
            </div>

            {/* Summary Content Container (Independently Scrollable) */}
            <div
              tabIndex={outputState === 'success' || outputState === 'streaming' ? 0 : undefined}
              aria-label={
                outputState === 'success' || outputState === 'streaming'
                  ? 'Generated summary content'
                  : undefined
              }
              className="briefly-scrollbar flex-1 min-h-[220px] max-h-[360px] lg:max-h-[400px] overflow-y-auto rounded-lg bg-slate-50/75 p-4 sm:p-5 flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600"
            >
              <div key={outputViewKey} className="briefly-fade-in flex-1 flex flex-col">
                {/* 1. EMPTY / VALIDATION STATE */}
                {outputState === 'empty' && (
                  <div className="flex-1 flex flex-col items-center justify-center text-center py-6 gap-3">
                    <div
                      className={`w-10 h-10 rounded-lg border flex items-center justify-center transition-colors duration-200 ${
                        validationError
                          ? 'bg-red-50 border-red-200 text-red-600'
                          : 'bg-violet-50 border-violet-200/80 text-violet-700'
                      }`}
                    >
                      {validationError ? (
                        <AlertCircle className="w-5 h-5" aria-hidden="true" />
                      ) : (
                        <Sparkles className="w-5 h-5" aria-hidden="true" />
                      )}
                    </div>
                    <div className="flex flex-col gap-1 max-w-sm">
                      <p className="text-sm font-semibold text-slate-900">
                        {validationError
                          ? 'Input required before summarizing'
                          : 'Your AI summary will appear here'}
                      </p>
                      <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                        {validationError
                          ? 'Paste an article or click Try Sample Article on the left, then select Summarize with AI.'
                          : 'Paste your document on the left, choose your length and audience, and click Summarize with AI.'}
                      </p>
                    </div>
                  </div>
                )}

                {/* 2. LOADING STATE */}
                {outputState === 'loading' && (
                  <div className="flex-1 flex flex-col justify-center gap-4 py-4">
                    <div className="flex items-center gap-2.5 text-slate-900">
                      <Loader2
                        className="w-4 h-4 text-violet-700 shrink-0 animate-spin motion-reduce:animate-none"
                        aria-hidden="true"
                      />
                      <span className="text-sm font-semibold">
                        Connecting and analyzing source text...
                      </span>
                    </div>
                    <div
                      className="w-full h-1.5 rounded-full bg-violet-100 overflow-hidden"
                      role="progressbar"
                      aria-label="Generating summary"
                    >
                      <div className="w-2/5 h-full rounded-full bg-violet-700 animate-progress-sweep" />
                    </div>
                    <div className="flex flex-col gap-2.5 pt-1" aria-hidden="true">
                      <div className="h-3 w-11/12 rounded bg-slate-200/70" />
                      <div className="h-3 w-full rounded bg-slate-200/70" />
                      <div className="h-3 w-4/5 rounded bg-slate-200/70" />
                    </div>
                  </div>
                )}

                {/* 3. STREAMING STATE */}
                {outputState === 'streaming' && (
                  <div className="flex-1 flex flex-col gap-3">
                    <div
                      className="w-full h-1 rounded-full bg-violet-100 overflow-hidden"
                      aria-hidden="true"
                    >
                      <div className="w-1/3 h-full rounded-full bg-violet-600 animate-progress-sweep" />
                    </div>
                    <div className="text-[15px] text-slate-800 leading-[1.7] whitespace-pre-line max-w-prose">
                      <span>{streamingText}</span>
                      <span
                        className="inline-block w-1.5 h-4 ml-1 bg-violet-700 align-middle animate-caret"
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                )}

                {/* 4. SUCCESS STATE */}
                {outputState === 'success' && (
                  <div className="flex-1 flex flex-col gap-3.5 text-[15px] text-slate-800 leading-[1.7] max-w-prose">
                    {summaryParagraphs.map((paragraph, idx) => {
                      const isBullet = paragraph.startsWith('• ');
                      return isBullet ? (
                        <div key={idx} className="flex items-start gap-2.5 pl-1">
                          <span
                            className="text-violet-700 font-semibold select-none"
                            aria-hidden="true"
                          >
                            •
                          </span>
                          <p>{paragraph.slice(2)}</p>
                        </div>
                      ) : (
                        <p key={idx}>{paragraph}</p>
                      );
                    })}
                  </div>
                )}

                {/* 5. API ERROR STATE */}
                {outputState === 'error' && (
                  <div className="flex-1 flex flex-col items-center justify-center text-center py-6 gap-3.5">
                    <div className="w-10 h-10 rounded-full bg-red-50 border border-red-200 text-red-600 flex items-center justify-center">
                      <AlertCircle className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="flex flex-col gap-1 max-w-sm">
                      <h3 className="text-sm font-semibold text-slate-900">
                        Unable to generate summary
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        {errorMessage ||
                          'The AI service returned an unexpected error. Please verify your input and try again.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onSummarize}
                      className="briefly-btn-press inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Try Again</span>
                    </button>
                  </div>
                )}

                {/* 6. RATE LIMIT STATE */}
                {outputState === 'ratelimit' && (
                  <div className="flex-1 flex flex-col items-center justify-center text-center py-6 gap-3.5">
                    <div className="w-10 h-10 rounded-full bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center">
                      <Clock className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="flex flex-col gap-1 max-w-sm">
                      <h3 className="text-sm font-semibold text-slate-900">Rate limit reached</h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        {rateLimitMessage}
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-2.5">
                      <span className="font-mono text-xs font-medium text-slate-600 tabular-nums">
                        {rateLimitSeconds > 0 ? `Retry in ${rateLimitSeconds}s` : 'Ready to retry'}
                      </span>
                      <button
                        type="button"
                        onClick={onSummarize}
                        className="briefly-btn-press inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Retry Now</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Post-Generation Action Bar: Navigate to Dedicated Analysis & Study Pages */}
            {outputState === 'success' && (
              <div className="briefly-fade-up pt-3.5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-slate-600 min-w-0">
                  {isAnalyzing ? (
                    <>
                      <Loader2
                        className="w-3.5 h-3.5 text-violet-700 shrink-0 animate-spin motion-reduce:animate-none"
                        aria-hidden="true"
                      />
                      <span className="truncate font-medium text-slate-700">
                        Finalizing analysis &amp; study materials...
                      </span>
                    </>
                  ) : analysisError ? (
                    <>
                      <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
                      <span className="truncate font-medium text-slate-700">
                        Summary ready · Open Analysis Results to retry extraction
                      </span>
                    </>
                  ) : hasAnalysis ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                      <span className="truncate font-medium text-slate-700">
                        Topics, Insight Trace, Actions &amp; Study Mode ready
                      </span>
                    </>
                  ) : (
                    <span className="truncate text-slate-500">
                      Inspect evidence-backed insights, actions, and study tools
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={onOpenStudyMode}
                    className="briefly-btn-press inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <GraduationCap className="w-3.5 h-3.5 text-violet-700" aria-hidden="true" />
                    <span>Smart Study Mode</span>
                  </button>

                  <button
                    type="button"
                    onClick={onViewAnalysisResults}
                    className="group briefly-btn-press inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[38px] rounded-lg bg-violet-700 text-white text-xs font-semibold shadow-xs hover:bg-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>View Analysis Results</span>
                    <ArrowRight
                      className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
