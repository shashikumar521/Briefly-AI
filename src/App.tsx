import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { AnalysisResultsPage } from './components/AnalysisResultsPage';
import { Footer, getFooterVariant } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { HistoryPage } from './components/HistoryPage';
import { HomePage } from './components/HomePage';
import { Navbar } from './components/Navbar';
import { SmartStudyModePage } from './components/SmartStudyModePage';
import { SummarizationWorkspace } from './components/SummarizationWorkspace';
import { ToastContainer, type ToastItem, type ToastVariant } from './components/ToastContainer';
import {
  DEFAULT_SUMMARIES,
  PERSPECTIVE_LABEL,
  PERSPECTIVE_PREFIX,
  SAMPLE_ARTICLE,
} from './data/defaultContent';
import {
  MAX_INPUT_LENGTH,
  type AppPage,
  type DocumentAnalysis,
  type HistoryEntry,
  type OutputState,
  type Perspective,
  type PreviewState,
  type QuizQuestionCount,
  type SummaryLength,
} from './types/workspace';
import { DEFAULT_QUIZ_COUNT } from './utils/quiz';
import {
  attachAnalysisToHistory,
  clearAllHistory,
  createDocumentId,
  loadHistory,
  removeHistoryEntry,
  saveHistory,
  upsertSummaryHistory,
} from './utils/history';
import { usePrefersReducedMotion, useScrolledPast, useScrollProgress } from './utils/motion';
import { getPageFromPath, pushPageUrl } from './utils/navigation';

const IS_DEV_PREVIEW = import.meta.env.DEV || import.meta.env.MODE === 'development';

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function estimateReadingMinutes(words: number): number {
  return words === 0 ? 0 : Math.max(1, Math.ceil(words / 200));
}

function splitParagraphs(text: string): string[] {
  return text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export default function App() {
  const [activePage, setActivePage] = useState<AppPage>(() =>
    typeof window !== 'undefined' ? getPageFromPath(window.location.pathname) : 'home'
  );

  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const [activeDocumentId, setActiveDocumentId] = useState<string | null>(null);
  const activeDocumentIdRef = useRef<string | null>(null);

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
  const [quizCount, setQuizCount] = useState<QuizQuestionCount>(DEFAULT_QUIZ_COUNT);
  const [isGeneratingQuiz, setIsGeneratingQuiz] = useState(false);
  const [quizError, setQuizError] = useState<string | null>(null);
  const [isDemoPreviewOutput, setIsDemoPreviewOutput] = useState(false);

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastIdRef = useRef(0);
  const toastTimersRef = useRef<Map<number, number>>(new Map());

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const streamAbortRef = useRef<AbortController | null>(null);
  const analyzeAbortRef = useRef<AbortController | null>(null);
  const quizAbortRef = useRef<AbortController | null>(null);
  const inFlightAnalyzeKeyRef = useRef<string | null>(null);
  const inFlightQuizKeyRef = useRef<string | null>(null);
  const lastAnalyzedTextRef = useRef<string>('');
  const lastAnalyzedPerspectiveRef = useRef<Perspective | null>(null);

  const prefersReducedMotion = usePrefersReducedMotion();
  const scrollProgress = useScrollProgress();
  const showBackToTop = useScrolledPast(360);

  const { wordsCount, charsCount, readingMinutes } = useMemo(() => {
    const words = countWords(sourceText);
    const chars = sourceText.length;
    const mins = estimateReadingMinutes(words);
    return { wordsCount: words, charsCount: chars, readingMinutes: mins };
  }, [sourceText]);

  const isDemoContent = sourceText.trim() === SAMPLE_ARTICLE;

  const setActiveDocId = useCallback((id: string | null) => {
    activeDocumentIdRef.current = id;
    setActiveDocumentId(id);
  }, []);

  const updateHistory = useCallback((updater: (prev: HistoryEntry[]) => HistoryEntry[]) => {
    setHistory((prev) => {
      const next = updater(prev);
      saveHistory(next);
      return next;
    });
  }, []);

  // Sync browser back/forward navigation with activePage without triggering API calls
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      setActivePage(getPageFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateToPage = useCallback(
    (page: AppPage) => {
      setActivePage(page);
      pushPageUrl(page);
      if (typeof window !== 'undefined') {
        window.scrollTo({
          top: 0,
          behavior: prefersReducedMotion ? 'auto' : 'smooth',
        });
      }
    },
    [prefersReducedMotion]
  );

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
    if (quizAbortRef.current) {
      quizAbortRef.current.abort();
      quizAbortRef.current = null;
    }
    inFlightAnalyzeKeyRef.current = null;
    inFlightQuizKeyRef.current = null;
    setIsAnalyzing(false);
    setIsGeneratingQuiz(false);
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
    if (activePage !== 'summarizer') {
      setActivePage('summarizer');
      pushPageUrl('summarizer');
      window.setTimeout(() => {
        const el = document.getElementById('workspace');
        if (el) {
          el.scrollIntoView({
            behavior: prefersReducedMotion ? 'auto' : 'smooth',
            block: 'start',
          });
        }
        textareaRef.current?.focus({ preventScroll: true });
      }, 60);
      return;
    }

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
  }, [activePage, prefersReducedMotion]);

  const handleExploreFeatures = useCallback(() => {
    setActivePage('home');
    pushPageUrl('home');
    window.setTimeout(() => {
      const target = document.getElementById('home-features');
      if (target) {
        target.scrollIntoView({
          behavior: prefersReducedMotion ? 'auto' : 'smooth',
          block: 'start',
        });
      }
    }, 60);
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
    async (
      text: string,
      persp: Perspective,
      documentId: string | null = activeDocumentIdRef.current,
      targetLength: SummaryLength = summaryLength,
      targetQuizCount: QuizQuestionCount = quizCount
    ) => {
      const trimmed = text.trim();
      if (!trimmed) return;

      const requestKey = `${persp}:${targetQuizCount}:${trimmed}`;
      if (analyzeAbortRef.current && inFlightAnalyzeKeyRef.current === requestKey) {
        return;
      }

      if (analyzeAbortRef.current) {
        analyzeAbortRef.current.abort();
      }
      if (quizAbortRef.current) {
        quizAbortRef.current.abort();
        quizAbortRef.current = null;
        inFlightQuizKeyRef.current = null;
      }
      const controller = new AbortController();
      analyzeAbortRef.current = controller;
      inFlightAnalyzeKeyRef.current = requestKey;
      setIsAnalyzing(true);
      setIsGeneratingQuiz(false);
      setAnalysisError(null);
      setQuizError(null);
      setAnalysis(null);
      setIsDemoPreviewOutput(false);

      try {
        const response = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: trimmed,
            perspective: persp,
            quizCount: targetQuizCount,
          }),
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
          const builtAnalysis: DocumentAnalysis = {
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
            grounding: data.grounding
              ? {
                  supportedFacts: Array.isArray(data.grounding.supportedFacts)
                    ? data.grounding.supportedFacts
                    : [],
                  interpretations: Array.isArray(data.grounding.interpretations)
                    ? data.grounding.interpretations
                    : [],
                  informationGaps: Array.isArray(data.grounding.informationGaps)
                    ? data.grounding.informationGaps
                    : [],
                }
              : undefined,
          };

          lastAnalyzedTextRef.current = trimmed;
          lastAnalyzedPerspectiveRef.current = persp;
          setAnalysis(builtAnalysis);

          const words = countWords(trimmed);
          const resolvedId = documentId ?? activeDocumentIdRef.current ?? createDocumentId();
          let savedEntryId = resolvedId;

          updateHistory((prev) => {
            const result = attachAnalysisToHistory(prev, resolvedId, builtAnalysis, persp, {
              summaryLength: targetLength,
              wordsCount: words,
              charsCount: trimmed.length,
              readingMinutes: estimateReadingMinutes(words),
            });
            savedEntryId = result.entry.id;
            return result.entries;
          });
          setActiveDocId(savedEntryId);

          addToast('Analysis Results & Smart Study Mode ready', 'success');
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
          inFlightAnalyzeKeyRef.current = null;
        }
      }
    },
    [addToast, quizCount, setActiveDocId, summaryLength, updateHistory]
  );

  const runQuizGeneration = useCallback(
    async (targetCount: QuizQuestionCount) => {
      setQuizCount(targetCount);
      const trimmed = sourceText.trim();
      if (!trimmed) return;

      const quizRequestKey = `${perspective}:${targetCount}:${trimmed}`;
      if (quizAbortRef.current && inFlightQuizKeyRef.current === quizRequestKey) {
        return;
      }

      if (quizAbortRef.current) {
        quizAbortRef.current.abort();
      }
      const controller = new AbortController();
      quizAbortRef.current = controller;
      inFlightQuizKeyRef.current = quizRequestKey;
      setIsGeneratingQuiz(true);
      setQuizError(null);

      try {
        const response = await fetch('/api/quiz', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: trimmed,
            perspective,
            count: targetCount,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          const errPayload = await response.json().catch(() => null);
          setQuizError(
            errPayload?.message ||
              `Unable to generate a ${targetCount}-question quiz right now. Please try again.`
          );
          return;
        }

        const data = await response.json();
        if (!data || !Array.isArray(data.quiz)) {
          setQuizError('Received an incomplete quiz payload from the server.');
          return;
        }

        const nextAnalysis: DocumentAnalysis | null =
          analysis && analysis.sourceText === trimmed
            ? {
                ...analysis,
                study: {
                  ...analysis.study,
                  quiz: data.quiz,
                  quizMeta: data.quizMeta,
                },
              }
            : null;

        setAnalysis((prev) => {
          if (!prev || prev.sourceText !== trimmed) return prev;
          return {
            ...prev,
            study: {
              ...prev.study,
              quiz: data.quiz,
              quizMeta: data.quizMeta,
            },
          };
        });

        if (nextAnalysis) {
          const words = countWords(trimmed);
          updateHistory((prev) => {
            const result = attachAnalysisToHistory(
              prev,
              activeDocumentIdRef.current,
              nextAnalysis,
              perspective,
              {
                summaryLength,
                wordsCount: words,
                charsCount: trimmed.length,
                readingMinutes: estimateReadingMinutes(words),
              }
            );
            return result.entries;
          });
        }

        const countGenerated = data.quiz.length;
        if (countGenerated >= targetCount) {
          addToast(`${countGenerated}-question quiz ready`, 'success');
        } else if (countGenerated > 0) {
          addToast(
            `Generated ${countGenerated} of ${targetCount} questions from available source facts`,
            'info'
          );
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setQuizError('Unable to reach the quiz generation service. Please try again.');
        }
      } finally {
        if (quizAbortRef.current === controller) {
          setIsGeneratingQuiz(false);
          quizAbortRef.current = null;
          inFlightQuizKeyRef.current = null;
        }
      }
    },
    [addToast, analysis, perspective, sourceText, summaryLength, updateHistory]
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

      const historyReusableAnalysis =
        history.find(
          (item) =>
            item.sourceText.trim() === trimmed &&
            item.perspective === targetPerspective &&
            item.analysis !== null
        )?.analysis ?? null;

      const reusableAnalysis =
        analysis &&
        !isDemoPreviewOutput &&
        analysis.sourceText === trimmed &&
        lastAnalyzedPerspectiveRef.current === targetPerspective
          ? analysis
          : historyReusableAnalysis;

      cancelActiveRequests();
      setValidationError(false);
      setIsDemoPreviewOutput(false);
      setStreamingText('');
      setErrorMessage('');
      setOutputState('loading');
      setActivePreviewState('loading');

      const matchingExisting = history.find(
        (item) =>
          item.sourceText.trim() === trimmed &&
          item.perspective === targetPerspective &&
          item.summaryLength === targetLength
      );
      const runDocId = matchingExisting?.id ?? createDocumentId();
      setActiveDocId(runDocId);

      const streamController = new AbortController();
      streamAbortRef.current = streamController;

      if (reusableAnalysis) {
        setAnalysis(reusableAnalysis);
        lastAnalyzedTextRef.current = trimmed;
        lastAnalyzedPerspectiveRef.current = targetPerspective;
      } else {
        void runLiveAnalysis(trimmed, targetPerspective, runDocId, targetLength);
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
              const resolvedParagraphs = paragraphs.length > 0 ? paragraphs : [finalResult];
              const sourceWords = countWords(trimmed);
              const summaryWords = countWords(finalResult);
              const reduction =
                sourceWords > 0
                  ? Math.max(1, Math.min(99, Math.round((1 - summaryWords / sourceWords) * 100)))
                  : 0;
              const lengthLabel = targetLength.charAt(0).toUpperCase() + targetLength.slice(1);
              const resolvedMeta = `${PERSPECTIVE_LABEL[targetPerspective]} · ${lengthLabel} · ${reduction}% shorter`;

              setSummaryParagraphs(resolvedParagraphs);
              setSummaryMeta(resolvedMeta);
              setOutputState('success');
              setActivePreviewState('success');

              let persistedId = runDocId;
              updateHistory((prev) => {
                const result = upsertSummaryHistory(prev, {
                  id: runDocId,
                  sourceText: trimmed,
                  summaryLength: targetLength,
                  perspective: targetPerspective,
                  summaryParagraphs: resolvedParagraphs,
                  summaryMeta: resolvedMeta,
                  wordsCount: sourceWords,
                  charsCount: trimmed.length,
                  readingMinutes: estimateReadingMinutes(sourceWords),
                  ...(reusableAnalysis ? { analysis: reusableAnalysis } : {}),
                });
                persistedId = result.entry.id;
                return result.entries;
              });
              setActiveDocId(persistedId);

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
    [
      addToast,
      analysis,
      cancelActiveRequests,
      history,
      isDemoPreviewOutput,
      perspective,
      runLiveAnalysis,
      setActiveDocId,
      sourceText,
      summaryLength,
      updateHistory,
    ]
  );

  const resetDependentResults = useCallback(() => {
    setStreamingText('');
    setSummaryParagraphs([]);
    setSummaryMeta('');
    setErrorMessage('');
    setAnalysis(null);
    setAnalysisError(null);
    setQuizError(null);
    setIsDemoPreviewOutput(false);
    setActiveDocId(null);
    lastAnalyzedTextRef.current = '';
    lastAnalyzedPerspectiveRef.current = null;
  }, [setActiveDocId]);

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

    // Never associate stale summaries or analysis with modified source text
    if (trimmed !== lastAnalyzedTextRef.current) {
      setAnalysis(null);
      setAnalysisError(null);
      setIsDemoPreviewOutput(false);
      setActiveDocId(null);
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

  const handleOpenHistoryEntry = useCallback(
    (entry: HistoryEntry, targetPage: AppPage) => {
      cancelActiveRequests();
      setValidationError(false);
      setIsDemoPreviewOutput(false);
      setErrorMessage('');
      setStreamingText('');

      setActiveDocId(entry.id);
      setSourceText(entry.sourceText);
      setSummaryLength(entry.summaryLength);
      setPerspective(entry.perspective);
      setSummaryParagraphs(entry.summaryParagraphs);
      setSummaryMeta(entry.summaryMeta);

      const hasSummary = entry.summaryParagraphs.length > 0;
      setOutputState(hasSummary ? 'success' : 'empty');
      setActivePreviewState(hasSummary ? 'success' : 'empty');

      setAnalysis(entry.analysis);
      setAnalysisError(null);
      setQuizError(null);
      setIsAnalyzing(false);
      setIsGeneratingQuiz(false);
      setQuizCount(entry.analysis?.study.quizMeta?.requestedCount ?? DEFAULT_QUIZ_COUNT);

      if (entry.analysis) {
        lastAnalyzedTextRef.current = entry.sourceText.trim();
        lastAnalyzedPerspectiveRef.current = entry.perspective;
      } else {
        lastAnalyzedTextRef.current = '';
        lastAnalyzedPerspectiveRef.current = null;
      }

      navigateToPage(targetPage);
    },
    [cancelActiveRequests, navigateToPage, setActiveDocId]
  );

  const handleDeleteHistoryEntry = useCallback(
    (id: string) => {
      updateHistory((prev) => removeHistoryEntry(prev, id));
      if (activeDocumentIdRef.current === id) {
        setActiveDocId(null);
      }
      addToast('Document removed from history', 'info');
    },
    [addToast, setActiveDocId, updateHistory]
  );

  const handleClearHistory = useCallback(() => {
    clearAllHistory();
    setHistory([]);
    setActiveDocId(null);
    addToast('History cleared', 'info');
  }, [addToast, setActiveDocId]);

  const handleSelectPreviewState = (targetState: PreviewState) => {
    if (!IS_DEV_PREVIEW) return;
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
      setSourceText(SAMPLE_ARTICLE);
      setIsDemoPreviewOutput(true);
      applySampleSummary(summaryLength, perspective);
      setAnalysis(null);
      setAnalysisError(null);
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

  // Strictly expose only real generated analysis matching the active source document
  const activeAnalysis = useMemo(() => {
    if (
      !analysis ||
      isDemoPreviewOutput ||
      sourceText.trim().length === 0 ||
      analysis.sourceText !== sourceText.trim()
    ) {
      return null;
    }
    return analysis;
  }, [analysis, isDemoPreviewOutput, sourceText]);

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

      <Navbar
        activePage={activePage}
        historyCount={history.length}
        onNavigate={navigateToPage}
        onStartSummarizing={scrollToWorkspaceAndFocus}
      />

      <main className="flex-1">
        {activePage === 'home' && (
          <HomePage
            onNavigate={navigateToPage}
            onStartSummarizing={scrollToWorkspaceAndFocus}
          />
        )}

        {activePage === 'summarizer' && (
          <>
            <HeroSection
              onStartSummarizing={scrollToWorkspaceAndFocus}
              onExploreFeatures={handleExploreFeatures}
            />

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
              activePreviewState={IS_DEV_PREVIEW ? activePreviewState : undefined}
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
              hasAnalysis={Boolean(activeAnalysis)}
              isAnalyzing={isAnalyzing}
              analysisError={analysisError}
              onSummarize={() => void runSummarization()}
              onViewAnalysisResults={() => navigateToPage('analysis')}
              onOpenStudyMode={() => navigateToPage('study')}
              onSelectPreviewState={IS_DEV_PREVIEW ? handleSelectPreviewState : undefined}
              onCopiedSummary={() => addToast('Summary copied to clipboard', 'success')}
              onCopyError={() => addToast('Unable to copy automatically in this browser', 'error')}
            />
          </>
        )}

        {activePage === 'analysis' && (
          <AnalysisResultsPage
            sourceText={sourceText}
            summaryParagraphs={isDemoPreviewOutput ? [] : summaryParagraphs}
            summaryMeta={isDemoPreviewOutput ? '' : summaryMeta}
            perspective={perspective}
            summaryLength={summaryLength}
            wordsCount={wordsCount}
            charsCount={charsCount}
            readingMinutes={readingMinutes}
            analysis={activeAnalysis}
            isAnalyzing={isAnalyzing}
            analysisError={analysisError}
            historyCount={history.length}
            onGenerateAnalysis={() =>
              void runLiveAnalysis(sourceText, perspective, activeDocumentIdRef.current, summaryLength)
            }
            onGoToSummarizer={() => navigateToPage('summarizer')}
            onGoToStudyMode={() => navigateToPage('study')}
            onGoToHistory={() => navigateToPage('history')}
            onCopiedAction={(label) => addToast(label, 'success')}
          />
        )}

        {activePage === 'study' && (
          <SmartStudyModePage
            sourceText={sourceText}
            perspective={perspective}
            wordsCount={wordsCount}
            readingMinutes={readingMinutes}
            analysis={activeAnalysis}
            isAnalyzing={isAnalyzing}
            analysisError={analysisError}
            selectedQuizCount={quizCount}
            isGeneratingQuiz={isGeneratingQuiz}
            quizError={quizError}
            historyCount={history.length}
            onGenerateAnalysis={() =>
              void runLiveAnalysis(
                sourceText,
                perspective,
                activeDocumentIdRef.current,
                summaryLength,
                quizCount
              )
            }
            onSelectQuizCount={(nextCount) => void runQuizGeneration(nextCount)}
            onRetryQuiz={() => void runQuizGeneration(quizCount)}
            onGoToSummarizer={() => navigateToPage('summarizer')}
            onGoToAnalysis={() => navigateToPage('analysis')}
            onGoToHistory={() => navigateToPage('history')}
          />
        )}

        {activePage === 'history' && (
          <HistoryPage
            entries={history}
            activeDocumentId={activeDocumentId}
            onOpenEntry={handleOpenHistoryEntry}
            onDeleteEntry={handleDeleteHistoryEntry}
            onClearHistory={handleClearHistory}
            onGoToSummarizer={scrollToWorkspaceAndFocus}
          />
        )}
      </main>

      <Footer
        variant={getFooterVariant(activePage)}
        activePage={activePage}
        onNavigate={navigateToPage}
      />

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
