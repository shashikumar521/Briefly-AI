import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, Loader2 } from 'lucide-react';
import { AnalysisDashboard } from './components/AnalysisDashboard';
import { DocumentIntelligence } from './components/DocumentIntelligence';
import { FeaturesAndHowItWorks } from './components/FeaturesAndHowItWorks';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { Navbar, type NavSectionId } from './components/Navbar';
import { SummarizationWorkspace } from './components/SummarizationWorkspace';
import { ToastContainer, type ToastItem, type ToastVariant } from './components/ToastContainer';
import {
  DEFAULT_ANALYSIS,
  DEFAULT_SUMMARIES,
  PERSPECTIVE_LABEL,
  PERSPECTIVE_PREFIX,
  SAMPLE_ARTICLE,
} from './data/defaultContent';
import {
  MAX_INPUT_LENGTH,
  type AnalysisTab,
  type DocumentAnalysis,
  type OutputState,
  type Perspective,
  type PreviewState,
  type SummaryLength,
} from './types/workspace';
import {
  useActiveSection,
  usePrefersReducedMotion,
  useScrolledPast,
  useScrollProgress,
} from './utils/motion';

const NAV_SECTIONS: readonly NavSectionId[] = ['home', 'how-it-works', 'features'];

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function splitParagraphs(text: string): string[] {
  return text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export default function App() {
  const [sourceText, setSourceText] = useState('');
  const [summaryLength, setSummaryLength] = useState<SummaryLength>('medium');
  const [perspective, setPerspective] = useState<Perspective>('professional');

  const [outputState, setOutputState] = useState<OutputState>('empty');
  const [activePreviewState, setActivePreviewState] = useState<PreviewState>('empty');
  const [validationError, setValidationError] = useState(false);
  const [validationMessage, setValidationMessage] = useState(
    'Please paste or enter some text before summarizing.'
  );

  const [streamingText, setStreamingText] = useState('');
  const [summaryParagraphs, setSummaryParagraphs] = useState<string[]>([]);
  const [summaryMeta, setSummaryMeta] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [rateLimitSeconds, setRateLimitSeconds] = useState(15);
  const [rateLimitMessage, setRateLimitMessage] = useState(
    'Temporary request limit exceeded. Please wait briefly before sending another request.'
  );

  const [analysis, setAnalysis] = useState<DocumentAnalysis | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [activeAnalysisTab, setActiveAnalysisTab] = useState<AnalysisTab>('insights');
  const [isDemoPreviewOutput, setIsDemoPreviewOutput] = useState(false);

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastIdRef = useRef(0);
  const toastTimersRef = useRef<Map<number, number>>(new Map());

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const streamAbortRef = useRef<AbortController | null>(null);
  const analyzeAbortRef = useRef<AbortController | null>(null);
  const lastAnalyzedTextRef = useRef<string>('');
  const lastAnalyzedPerspectiveRef = useRef<Perspective | null>(null);
  const hasRunLiveSummaryRef = useRef<boolean>(false);

  const prefersReducedMotion = usePrefersReducedMotion();
  const scrollProgress = useScrollProgress();
  const showBackToTop = useScrolledPast(360);
  const activeSection = useActiveSection(NAV_SECTIONS, 'home');

  const { wordsCount, charsCount, readingMinutes } = useMemo(() => {
    const words = countWords(sourceText);
    const chars = sourceText.length;
    const mins = words === 0 ? 0 : Math.max(1, Math.ceil(words / 200));
    return { wordsCount: words, charsCount: chars, readingMinutes: mins };
  }, [sourceText]);

  const isDemoContent = sourceText.trim() === SAMPLE_ARTICLE;

  const dismissToast = useCallback((id: number) => {
    const timer = toastTimersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const addToast = useCallback(
    (message: string, variant: ToastVariant = 'info') => {
      const id = ++toastIdRef.current;
      setToasts((prev) => [...prev.slice(-2), { id, message, variant }]);
      const timer = window.setTimeout(() => {
        dismissToast(id);
      }, 3200);
      toastTimersRef.current.set(id, timer);
    },
    [dismissToast]
  );

  const cancelActiveRequests = useCallback(() => {
    if (streamAbortRef.current) {
      streamAbortRef.current.abort();
      streamAbortRef.current = null;
    }
    if (analyzeAbortRef.current) {
      analyzeAbortRef.current.abort();
      analyzeAbortRef.current = null;
    }
    setIsAnalyzing(false);
  }, []);

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      cancelActiveRequests();
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, [cancelActiveRequests]);

  // Countdown timer when in rate-limit state
  useEffect(() => {
    if (outputState !== 'ratelimit') return;
    const timer = window.setInterval(() => {
      setRateLimitSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [outputState]);

  const scrollToWorkspaceAndFocus = useCallback(() => {
    const el = document.getElementById('workspace');
    if (el) {
      el.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'start',
      });
    }
    window.setTimeout(
      () => {
        textareaRef.current?.focus({ preventScroll: true });
      },
      prefersReducedMotion ? 0 : 280
    );
  }, [prefersReducedMotion]);

  const handleBackToTop = useCallback(() => {
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  }, [prefersReducedMotion]);

  const applySampleSummary = useCallback((length: SummaryLength, persp: Perspective) => {
    const data = DEFAULT_SUMMARIES[length];
    const lengthLabel = length.charAt(0).toUpperCase() + length.slice(1);
    setSummaryMeta(`${PERSPECTIVE_LABEL[persp]} · ${lengthLabel} · ${data.meta}`);
    setSummaryParagraphs(
      data.paragraphs.map((p, idx) => (idx === 0 ? `${PERSPECTIVE_PREFIX[persp]}${p}` : p))
    );
  }, []);

  const runLiveAnalysis = useCallback(
    async (text: string, persp: Perspective) => {
      const trimmed = text.trim();
      if (!trimmed) return;

      if (analyzeAbortRef.current) {
        analyzeAbortRef.current.abort();
      }
      const controller = new AbortController();
      analyzeAbortRef.current = controller;
      setIsAnalyzing(true);
      setAnalysisError(null);
      setAnalysis(null);

      try {
        const response = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: trimmed, perspective: persp }),
          signal: controller.signal,
        });

        if (!response.ok) {
          const errPayload = await response.json().catch(() => null);
          setAnalysisError(
            errPayload?.message ||
              'Unable to extract structured insights right now. Please try again.'
          );
          return;
        }

        const data = await response.json();
        if (
          data &&
          Array.isArray(data.topics) &&
          Array.isArray(data.insights) &&
          data.actions &&
          data.study
        ) {
          lastAnalyzedTextRef.current = trimmed;
          lastAnalyzedPerspectiveRef.current = persp;
          setAnalysis({
            sourceText: trimmed,
            topics: data.topics.slice(0, 3),
            insights: data.insights.map(
              (item: DocumentAnalysis['insights'][number], idx: number) => ({
                id: item.id || idx + 1,
                category: item.category || 'Key Finding',
                summary: item.summary || '',
                exactQuote: item.exactQuote || '',
                hasEvidence:
                  typeof item.hasEvidence === 'boolean'
                    ? item.hasEvidence
                    : Boolean(item.exactQuote),
              })
            ),
            actions: {
              tasks: Array.isArray(data.actions.tasks) ? data.actions.tasks : [],
              decisions: Array.isArray(data.actions.decisions) ? data.actions.decisions : [],
              recommendations: Array.isArray(data.actions.recommendations)
                ? data.actions.recommendations
                : [],
            },
            study: data.study,
          });
          addToast('Document analysis ready', 'success');
        } else {
          setAnalysisError('Received an incomplete analysis payload from the server.');
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setAnalysisError('Unable to reach the document analysis service. Please try again.');
        }
      } finally {
        if (analyzeAbortRef.current === controller) {
          setIsAnalyzing(false);
          analyzeAbortRef.current = null;
        }
      }
    },
    [addToast]
  );

  const runSummarization = useCallback(
    async (
      targetText = sourceText,
      targetLength = summaryLength,
      targetPerspective = perspective
    ) => {
      const trimmed = targetText.trim();
      if (!trimmed) {
        const msg = 'Please paste or enter some text before summarizing.';
        setValidationMessage(msg);
        setValidationError(true);
        setActivePreviewState('validation');
        addToast(msg, 'error');
        return;
      }

      if (trimmed.length > MAX_INPUT_LENGTH) {
        const msg = `Input exceeds maximum permitted length of ${MAX_INPUT_LENGTH.toLocaleString()} characters.`;
        setValidationMessage(msg);
        setValidationError(true);
        setActivePreviewState('validation');
        addToast(msg, 'error');
        return;
      }

      cancelActiveRequests();
      setValidationError(false);
      setIsDemoPreviewOutput(false);
      setStreamingText('');
      setErrorMessage('');
      setOutputState('loading');
      setActivePreviewState('loading');
      hasRunLiveSummaryRef.current = true;

      const streamController = new AbortController();
      streamAbortRef.current = streamController;

      const needsAnalysis =
        trimmed !== lastAnalyzedTextRef.current ||
        targetPerspective !== lastAnalyzedPerspectiveRef.current ||
        analysis === null;

      if (needsAnalysis) {
        void runLiveAnalysis(trimmed, targetPerspective);
      }

      try {
        const response = await fetch('/api/summarize/stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: trimmed,
            length: targetLength,
            perspective: targetPerspective,
          }),
          signal: streamController.signal,
        });

        if (!response.ok || !response.body) {
          const errPayload = await response.json().catch(() => null);
          if (response.status === 429 || errPayload?.code === 'RATE_LIMIT') {
            const retryAfter =
              typeof errPayload?.retryAfterSeconds === 'number' &&
              Number.isFinite(errPayload.retryAfterSeconds) &&
              errPayload.retryAfterSeconds > 0
                ? Math.min(120, Math.ceil(errPayload.retryAfterSeconds))
                : 15;
            setRateLimitSeconds(retryAfter);
            setRateLimitMessage(
              errPayload?.message ||
                'Temporary request limit exceeded. Please wait briefly before sending another request.'
            );
            setOutputState('ratelimit');
            setActivePreviewState('ratelimit');
            return;
          }
          setErrorMessage(
            errPayload?.message ||
              'The AI service returned an unexpected error. Please verify your input and try again.'
          );
          setOutputState('error');
          setActivePreviewState('error');
          return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let accumulated = '';
        let switchedToStreaming = false;
        let receivedTerminalEvent = false;

        const processEvents = (chunkText: string) => {
          buffer += chunkText;
          const events = buffer.split('\n\n');
          buffer = events.pop() ?? '';

          for (const rawEvent of events) {
            const line = rawEvent.trim();
            if (!line.startsWith('data:')) continue;
            const jsonText = line.slice(5).trim();
            if (!jsonText) continue;

            let event: {
              type: 'chunk' | 'done' | 'error';
              text?: string;
              fullText?: string;
              status?: number;
              code?: string;
              message?: string;
            };
            try {
              event = JSON.parse(jsonText);
            } catch {
              continue;
            }

            if (event.type === 'chunk' && event.text) {
              accumulated += event.text;
              if (!switchedToStreaming) {
                switchedToStreaming = true;
                setOutputState('streaming');
                setActivePreviewState('streaming');
              }
              setStreamingText(accumulated);
            } else if (event.type === 'error') {
              receivedTerminalEvent = true;
              if (event.status === 429 || event.code === 'RATE_LIMIT') {
                setRateLimitSeconds(15);
                setRateLimitMessage(
                  event.message ||
                    'Temporary request limit exceeded. Please wait briefly before sending another request.'
                );
                setOutputState('ratelimit');
                setActivePreviewState('ratelimit');
              } else {
                setErrorMessage(
                  event.message ||
                    'The AI service returned an unexpected error. Please verify your input and try again.'
                );
                setOutputState('error');
                setActivePreviewState('error');
              }
              return true;
            } else if (event.type === 'done') {
              receivedTerminalEvent = true;
              const finalResult = (event.fullText || accumulated).trim();
              const paragraphs = splitParagraphs(finalResult);
              const sourceWords = countWords(trimmed);
              const summaryWords = countWords(finalResult);
              const reduction =
                sourceWords > 0
                  ? Math.max(1, Math.min(99, Math.round((1 - summaryWords / sourceWords) * 100)))
                  : 0;
              const lengthLabel = targetLength.charAt(0).toUpperCase() + targetLength.slice(1);

              setSummaryParagraphs(paragraphs.length > 0 ? paragraphs : [finalResult]);
              setSummaryMeta(
                `${PERSPECTIVE_LABEL[targetPerspective]} · ${lengthLabel} · ${reduction}% shorter`
              );
              setOutputState('success');
              setActivePreviewState('success');
              return true;
            }
          }
          return false;
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) {
            const tail = decoder.decode();
            if (tail || buffer.trim()) {
              processEvents(`${tail}\n\n`);
            }
            break;
          }
          const finished = processEvents(decoder.decode(value, { stream: true }));
          if (finished) return;
        }

        if (!receivedTerminalEvent) {
          setErrorMessage(
            'The summary stream was interrupted before completing. Please try again.'
          );
          setOutputState('error');
          setActivePreviewState('error');
        }
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        const rawMessage = err instanceof Error ? err.message : '';
        const isNetworkFailure =
          err instanceof TypeError ||
          /failed to fetch|networkerror|load failed/i.test(rawMessage);
        setErrorMessage(
          isNetworkFailure || !rawMessage
            ? 'Unable to reach the summarization service. Please check your connection and try again.'
            : rawMessage
        );
        setOutputState('error');
        setActivePreviewState('error');
      } finally {
        if (streamAbortRef.current === streamController) {
          streamAbortRef.current = null;
        }
      }
    },
    [addToast, analysis, cancelActiveRequests, perspective, runLiveAnalysis, sourceText, summaryLength]
  );

  const resetDependentResults = useCallback(() => {
    setStreamingText('');
    setSummaryParagraphs([]);
    setSummaryMeta('');
    setErrorMessage('');
    setAnalysis(null);
    setAnalysisError(null);
    setIsDemoPreviewOutput(false);
    lastAnalyzedTextRef.current = '';
    lastAnalyzedPerspectiveRef.current = null;
    hasRunLiveSummaryRef.current = false;
  }, []);

  const handleSourceTextChange = (value: string) => {
    setSourceText(value);
    const trimmed = value.trim();

    if (trimmed.length > 0 && validationError && trimmed.length <= MAX_INPUT_LENGTH) {
      setValidationError(false);
    }

    if (!trimmed) {
      cancelActiveRequests();
      resetDependentResults();
      setOutputState('empty');
      setActivePreviewState('empty');
      return;
    }

    // Never display stale analysis results when the input has changed
    if (trimmed !== lastAnalyzedTextRef.current) {
      setAnalysis(null);
      setAnalysisError(null);
      setIsDemoPreviewOutput(false);
      if (outputState === 'success') {
        setSummaryParagraphs([]);
        setSummaryMeta('');
        setOutputState('empty');
        setActivePreviewState('empty');
      }
    }
  };

  const handleClearText = () => {
    cancelActiveRequests();
    setSourceText('');
    setValidationError(false);
    resetDependentResults();
    setOutputState('empty');
    setActivePreviewState('empty');
    textareaRef.current?.focus({ preventScroll: true });
  };

  const handleInsertSample = () => {
    cancelActiveRequests();
    setSourceText(SAMPLE_ARTICLE);
    setValidationError(false);
    resetDependentResults();
    setOutputState('empty');
    setActivePreviewState('empty');
  };

  const handleLengthChange = (nextLength: SummaryLength) => {
    setSummaryLength(nextLength);
    if (outputState === 'success') {
      if (isDemoPreviewOutput && sourceText.trim() === SAMPLE_ARTICLE) {
        applySampleSummary(nextLength, perspective);
      } else if (sourceText.trim()) {
        void runSummarization(sourceText, nextLength, perspective);
      }
    }
  };

  const handlePerspectiveChange = (nextPerspective: Perspective) => {
    setPerspective(nextPerspective);
    if (outputState === 'success') {
      if (isDemoPreviewOutput && sourceText.trim() === SAMPLE_ARTICLE) {
        applySampleSummary(summaryLength, nextPerspective);
      } else if (sourceText.trim()) {
        void runSummarization(sourceText, summaryLength, nextPerspective);
      }
    }
  };

  const handleSelectPreviewState = (targetState: PreviewState) => {
    cancelActiveRequests();
    setActivePreviewState(targetState);

    if (targetState === 'validation') {
      setSourceText('');
      resetDependentResults();
      setValidationMessage('Please paste or enter some text before summarizing.');
      setValidationError(true);
      setOutputState('empty');
      return;
    }

    setValidationError(false);

    if (targetState === 'empty') {
      resetDependentResults();
      setOutputState('empty');
      return;
    }

    if (!sourceText.trim()) {
      setSourceText(SAMPLE_ARTICLE);
    }

    if (targetState === 'loading') {
      setAnalysis(null);
      setAnalysisError(null);
      setIsDemoPreviewOutput(false);
      setOutputState('loading');
    } else if (targetState === 'streaming') {
      hasRunLiveSummaryRef.current = false;
      setIsDemoPreviewOutput(true);
      const data = DEFAULT_SUMMARIES[summaryLength];
      const previewWords = `${PERSPECTIVE_PREFIX[perspective]}${data.paragraphs[0]}`
        .split(' ')
        .slice(0, 18)
        .join(' ');
      setStreamingText(previewWords);
      setAnalysis(null);
      setAnalysisError(null);
      setOutputState('streaming');
    } else if (targetState === 'success') {
      hasRunLiveSummaryRef.current = false;
      setSourceText(SAMPLE_ARTICLE);
      setIsDemoPreviewOutput(true);
      applySampleSummary(summaryLength, perspective);
      setAnalysis(DEFAULT_ANALYSIS);
      setAnalysisError(null);
      lastAnalyzedTextRef.current = SAMPLE_ARTICLE;
      lastAnalyzedPerspectiveRef.current = perspective;
      setOutputState('success');
    } else if (targetState === 'error') {
      setAnalysis(null);
      setAnalysisError(null);
      setIsDemoPreviewOutput(false);
      setErrorMessage(
        'The AI service returned an unexpected error. Please verify your input and try again.'
      );
      setOutputState('error');
    } else if (targetState === 'ratelimit') {
      setAnalysis(null);
      setAnalysisError(null);
      setIsDemoPreviewOutput(false);
      setRateLimitSeconds(15);
      setRateLimitMessage(
        'Temporary request limit exceeded. Please wait briefly before sending another request.'
      );
      setOutputState('ratelimit');
    }
  };

  const showAnalysisDashboard = Boolean(
    analysis &&
      !isAnalyzing &&
      !analysisError &&
      sourceText.trim().length > 0 &&
      analysis.sourceText === sourceText.trim()
  );

  return (
    <div id="home" className="min-h-screen flex flex-col bg-white text-slate-900">
      {/* Subtle Top Scroll Progress Indicator */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 z-50 h-[2.5px] pointer-events-none bg-transparent"
      >
        <div
          className="h-full w-full bg-violet-700 origin-left transition-transform duration-75 ease-out"
          style={{ transform: `scaleX(${scrollProgress})` }}
        />
      </div>

      <Navbar activeSection={activeSection} onGetStarted={scrollToWorkspaceAndFocus} />

      <main className="flex-1">
        <HeroSection onStartSummarizing={scrollToWorkspaceAndFocus} />

        <SummarizationWorkspace
          textareaRef={textareaRef}
          sourceText={sourceText}
          onSourceTextChange={handleSourceTextChange}
          onClearText={handleClearText}
          onInsertSample={handleInsertSample}
          summaryLength={summaryLength}
          onLengthChange={handleLengthChange}
          perspective={perspective}
          onPerspectiveChange={handlePerspectiveChange}
          outputState={outputState}
          activePreviewState={activePreviewState}
          validationError={validationError}
          validationMessage={validationMessage}
          streamingText={streamingText}
          summaryParagraphs={summaryParagraphs}
          summaryMeta={summaryMeta}
          errorMessage={errorMessage}
          rateLimitSeconds={rateLimitSeconds}
          rateLimitMessage={rateLimitMessage}
          wordsCount={wordsCount}
          charsCount={charsCount}
          readingMinutes={readingMinutes}
          isDemoContent={isDemoContent}
          isDemoPreviewOutput={isDemoPreviewOutput}
          onSummarize={() => void runSummarization()}
          onSelectPreviewState={handleSelectPreviewState}
          onCopiedSummary={() => addToast('Summary copied to clipboard', 'success')}
          onCopyError={() => addToast('Unable to copy automatically in this browser', 'error')}
        />

        {outputState === 'success' &&
          isAnalyzing &&
          !analysisError &&
          sourceText.trim().length > 0 && (
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-6">
              <div
                role="status"
                aria-live="polite"
                className="briefly-fade-in rounded-lg border border-violet-200/80 bg-violet-50/50 px-4 py-3 flex items-center gap-2.5"
              >
                <Loader2
                  className="w-4 h-4 text-violet-700 shrink-0 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
                <span className="text-xs sm:text-sm font-medium text-slate-700">
                  Finalizing Insight Trace, Actionable Intelligence, and Smart Study Mode...
                </span>
              </div>
            </div>
          )}

        {outputState === 'success' &&
          analysisError &&
          !isAnalyzing &&
          sourceText.trim().length > 0 && (
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-6">
              <div
                role="alert"
                className="briefly-fade-up rounded-lg border border-red-200 bg-red-50/50 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
              >
                <p className="text-xs sm:text-sm text-red-900 font-medium">{analysisError}</p>
                <button
                  type="button"
                  onClick={() => void runLiveAnalysis(sourceText, perspective)}
                  className="briefly-btn-press px-3 py-1.5 rounded-md border border-slate-200 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 cursor-pointer"
                >
                  Retry Analysis
                </button>
              </div>
            </div>
          )}

        {showAnalysisDashboard && analysis && (
          <>
            <DocumentIntelligence
              words={wordsCount}
              chars={charsCount}
              readingMinutes={readingMinutes}
              topics={analysis.topics}
              isAnalyzing={false}
            />

            <AnalysisDashboard
              activeTab={activeAnalysisTab}
              onTabChange={setActiveAnalysisTab}
              analysis={analysis}
              isAnalyzing={false}
              analysisError={null}
              isDemoPreview={isDemoPreviewOutput}
              onRetryAnalysis={() => void runLiveAnalysis(sourceText, perspective)}
              onCopiedAction={(label) => addToast(label, 'success')}
            />
          </>
        )}

        <FeaturesAndHowItWorks />
      </main>

      <Footer />

      {/* Back to Top Control */}
      <button
        type="button"
        onClick={handleBackToTop}
        aria-label="Back to top"
        tabIndex={showBackToTop ? 0 : -1}
        aria-hidden={!showBackToTop}
        className={`briefly-btn-press fixed bottom-5 right-5 z-40 w-11 h-11 rounded-full border border-slate-200 bg-white/95 backdrop-blur-sm text-slate-700 shadow-md shadow-slate-900/10 hover:text-violet-700 hover:border-violet-300 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 flex items-center justify-center transition-[opacity,transform,border-color,color] duration-200 cursor-pointer ${
          showBackToTop
            ? 'opacity-100 translate-y-0'
            : 'opacity-0 translate-y-3 pointer-events-none'
        }`}
      >
        <ArrowUp className="w-4 h-4" aria-hidden="true" />
      </button>

      {/* Toast Notifications */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
