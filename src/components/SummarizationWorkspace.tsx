import { useEffect, useState, type RefObject } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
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
  wordsCount: number;
  charsCount: number;
  isDemoContent: boolean;
  isDemoPreviewOutput: boolean;
  onSummarize: () => void;
  onSelectPreviewState: (state: PreviewState) => void;
}

const STATE_SWITCHER_OPTIONS: { id: PreviewState; label: string }[] = [
  { id: 'empty', label: 'Empty' },
  { id: 'validation', label: 'Validation' },
  { id: 'loading', label: 'Loading' },
  { id: 'streaming', label: 'Streaming' },
  { id: 'success', label: 'Success' },
  { id: 'error', label: 'API Error' },
  { id: 'ratelimit', label: 'Rate Limit' },
];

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
  wordsCount,
  charsCount,
  isDemoContent,
  isDemoPreviewOutput,
  onSummarize,
  onSelectPreviewState,
}: SummarizationWorkspaceProps) {
  const [copied, setCopied] = useState(false);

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

  const handleCopySummary = () => {
    const fullText = summaryParagraphs.join('\n\n');
    if (!fullText) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(fullText).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const isBusy = outputState === 'loading' || outputState === 'streaming';
  const isOverLimit = charsCount > MAX_INPUT_LENGTH;

  return (
    <section id="workspace" className="pb-8 sm:pb-10 scroll-mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          {/* Compact Workspace Toolbar */}
          <div className="px-4 sm:px-6 py-2.5 bg-slate-50/90 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <FileText className="w-4 h-4 text-violet-700 shrink-0" aria-hidden="true" />
              <span className="text-sm font-semibold text-slate-900 whitespace-nowrap">
                Summarization Workspace
              </span>
              {isDemoContent && (
                <span className="text-xs font-medium text-violet-700 whitespace-nowrap">
                  · Demo sample loaded
                </span>
              )}
            </div>

            {/* 7-State Preview Switcher */}
            <div
              className="flex flex-wrap items-center gap-1"
              role="group"
              aria-label="Preview workspace states"
            >
              <span className="text-xs font-medium text-slate-500 mr-1 hidden sm:inline">
                State Preview:
              </span>
              {STATE_SWITCHER_OPTIONS.map((item) => {
                const isActive = activePreviewState === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectPreviewState(item.id)}
                    aria-pressed={isActive}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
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

          {/* Two-Column Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            {/* LEFT PANEL: Source Input & Controls */}
            <div className="p-4 sm:p-6 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="source-textarea"
                  className="font-display text-base font-semibold text-slate-900"
                >
                  Source Text
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onInsertSample}
                    disabled={isBusy}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold text-violet-700 hover:bg-violet-50 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Try Sample Article</span>
                  </button>

                  <button
                    type="button"
                    onClick={onClearText}
                    disabled={!sourceText && outputState === 'empty' && !validationError}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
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
                  rows={9}
                  value={sourceText}
                  onChange={(e) => onSourceTextChange(e.target.value)}
                  placeholder="Paste an article, research paper, meeting notes, or report here (up to 50,000 characters)..."
                  aria-describedby="char-word-counter input-validation-error"
                  aria-invalid={validationError || isOverLimit ? 'true' : undefined}
                  className={`w-full min-h-[220px] flex-1 rounded-lg border p-3.5 text-sm sm:text-[15px] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 resize-y transition-colors duration-150 ${
                    validationError || isOverLimit
                      ? 'border-red-400 bg-red-50/40 focus:border-red-500 focus:ring-red-200'
                      : 'border-slate-200 bg-slate-50/60 focus:border-violet-600 focus:ring-violet-600/15'
                  }`}
                />

                {validationError && (
                  <div
                    id="input-validation-error"
                    role="alert"
                    className="flex items-center gap-2 px-3 py-2 rounded-lg bg-red-50 text-red-800 border border-red-200"
                  >
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
                    <span className="text-xs sm:text-sm font-medium">{validationMessage}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span
                    id="char-word-counter"
                    className={`font-mono tabular-nums ${
                      isOverLimit ? 'text-red-600 font-medium' : 'text-slate-500'
                    }`}
                  >
                    {wordsCount.toLocaleString()} {wordsCount === 1 ? 'word' : 'words'} ·{' '}
                    {charsCount.toLocaleString()} / {MAX_INPUT_LENGTH.toLocaleString()} chars
                  </span>

                  {isDemoContent && (
                    <span className="text-xs font-medium text-violet-700">
                      Demo content ready · Click Summarize with AI for live analysis
                    </span>
                  )}
                </div>
              </div>

              {/* Configuration Controls & Primary CTA */}
              <div className="pt-3.5 border-t border-slate-200 flex flex-col gap-3.5">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  {/* Summary Length */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold text-slate-600">Summary Length</span>
                    <div
                      className="inline-flex p-0.5 rounded-lg bg-slate-100 border border-slate-200"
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
                            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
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
                      className="inline-flex p-0.5 rounded-lg bg-slate-100 border border-slate-200"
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
                            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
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
                  className="w-full sm:w-auto sm:self-end inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-violet-700 text-white text-sm font-semibold shadow-xs hover:bg-violet-600 disabled:opacity-65 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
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

            {/* RIGHT PANEL: AI Summary Output */}
            <div className="p-4 sm:p-6 bg-slate-50/50 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    AI Summary
                  </h2>
                  {outputState === 'success' && isDemoPreviewOutput && (
                    <span className="text-xs font-medium text-violet-700 whitespace-nowrap">
                      · Demo preview
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleCopySummary}
                  disabled={outputState !== 'success' || summaryParagraphs.length === 0}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{copied ? 'Copied' : 'Copy Summary'}</span>
                </button>
              </div>

              <div className="flex-1 min-h-[290px] rounded-lg border border-slate-200 bg-white p-5 flex flex-col justify-between">
                {/* 1. EMPTY / VALIDATION STATE */}
                {outputState === 'empty' && (
                  <div className="flex-1 flex flex-col items-center justify-center text-center py-8 gap-3">
                    <div className="w-11 h-11 rounded-lg bg-violet-50 border border-violet-200/80 text-violet-700 flex items-center justify-center">
                      <Sparkles className="w-5 h-5" aria-hidden="true" />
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
                          : 'Choose a summary length and audience perspective, then click Summarize with AI.'}
                      </p>
                    </div>
                  </div>
                )}

                {/* 2. LOADING STATE */}
                {outputState === 'loading' && (
                  <div className="flex-1 flex flex-col justify-center gap-5 py-6">
                    <div className="flex items-center gap-2.5 text-slate-900">
                      <Sparkles
                        className="w-4 h-4 text-violet-700 shrink-0"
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
                      <div className="h-3 w-11/12 rounded bg-slate-100" />
                      <div className="h-3 w-full rounded bg-slate-100" />
                      <div className="h-3 w-4/5 rounded bg-slate-100" />
                      <div className="h-3 w-3/5 rounded bg-slate-100" />
                    </div>
                  </div>
                )}

                {/* 3. STREAMING STATE */}
                {outputState === 'streaming' && (
                  <div className="flex-1 flex flex-col gap-3.5">
                    <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                      <span
                        role="status"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-700"
                      >
                        <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Streaming response</span>
                      </span>
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {summaryLength.charAt(0).toUpperCase() + summaryLength.slice(1)} ·{' '}
                        {perspective.charAt(0).toUpperCase() + perspective.slice(1)}
                      </span>
                    </div>
                    <div className="text-[15px] text-slate-800 leading-relaxed whitespace-pre-line max-w-prose">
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
                  <div className="flex-1 flex flex-col gap-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                      <span
                        role="status"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700"
                      >
                        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Summary Ready</span>
                      </span>
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {summaryMeta}
                      </span>
                    </div>

                    <div className="flex flex-col gap-3 text-[15px] text-slate-800 leading-relaxed max-w-prose">
                      {summaryParagraphs.map((paragraph, idx) => {
                        const isBullet = paragraph.startsWith('• ');
                        return isBullet ? (
                          <div key={idx} className="flex items-start gap-2 pl-1">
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
                  </div>
                )}

                {/* 5. API ERROR STATE */}
                {outputState === 'error' && (
                  <div className="flex-1 flex flex-col items-center justify-center text-center py-8 gap-3.5">
                    <div className="w-11 h-11 rounded-full bg-red-50 border border-red-200 text-red-600 flex items-center justify-center">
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
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Try Again</span>
                    </button>
                  </div>
                )}

                {/* 6. RATE LIMIT STATE */}
                {outputState === 'ratelimit' && (
                  <div className="flex-1 flex flex-col items-center justify-center text-center py-8 gap-3.5">
                    <div className="w-11 h-11 rounded-full bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center">
                      <Clock className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="flex flex-col gap-1 max-w-sm">
                      <h3 className="text-sm font-semibold text-slate-900">Rate limit reached</h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        Temporary request limit exceeded. Please wait briefly before sending another
                        request.
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-2.5">
                      <span className="font-mono text-xs font-medium text-slate-600 tabular-nums">
                        {rateLimitSeconds > 0 ? `Retry in ${rateLimitSeconds}s` : 'Ready to retry'}
                      </span>
                      <button
                        type="button"
                        onClick={onSummarize}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Retry Now</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
