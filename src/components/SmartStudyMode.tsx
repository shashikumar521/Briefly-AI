import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  HelpCircle,
  Info,
  Layers,
  Loader2,
  RotateCcw,
  RotateCw,
  XCircle,
} from 'lucide-react';
import {
  VALID_QUIZ_COUNTS,
  type QuizQuestionCount,
  type StudyData,
} from '../types/workspace';
import {
  areAllQuestionsAnswered,
  computeQuizSummary,
  DEFAULT_QUIZ_COUNT,
  getNextQuestionIndex,
  getPreviousQuestionIndex,
  isValidQuizItem,
  recordQuizAnswer,
} from '../utils/quiz';
import { BrieflyLogoMark } from './BrieflyLogo';

interface SmartStudyModeProps {
  study: StudyData;
  selectedQuizCount?: QuizQuestionCount;
  isGeneratingQuiz?: boolean;
  quizError?: string | null;
  onSelectQuizCount?: (count: QuizQuestionCount) => void;
  onRetryQuiz?: () => void;
}

export function SmartStudyMode({
  study,
  selectedQuizCount = DEFAULT_QUIZ_COUNT,
  isGeneratingQuiz = false,
  quizError = null,
  onSelectQuizCount,
  onRetryQuiz,
}: SmartStudyModeProps) {
  const [cardIdx, setCardIdx] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);

  const [quizIdx, setQuizIdx] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizCompleted, setQuizCompleted] = useState(false);

  useEffect(() => {
    setCardIdx(0);
    setCardFlipped(false);
  }, [study.flashcards]);

  useEffect(() => {
    setQuizIdx(0);
    setQuizAnswers({});
    setQuizCompleted(false);
  }, [study.quiz]);

  const flashcards = study.flashcards;
  const currentCard = flashcards[cardIdx] ?? flashcards[0];

  const quizItems = useMemo(() => study.quiz.filter(isValidQuizItem), [study.quiz]);
  const currentQuiz = quizItems[quizIdx] ?? quizItems[0];
  const selectedOption = quizAnswers[quizIdx] ?? null;
  const quizAnswered = selectedOption !== null;
  const quizSummary = useMemo(
    () => computeQuizSummary(quizItems, quizAnswers),
    [quizItems, quizAnswers]
  );
  const allAnswered = useMemo(
    () => areAllQuestionsAnswered(quizItems, quizAnswers),
    [quizItems, quizAnswers]
  );
  const firstUnansweredIndex = useMemo(() => {
    for (let i = 0; i < quizItems.length; i++) {
      if (quizAnswers[i] === undefined) return i;
    }
    return -1;
  }, [quizItems.length, quizAnswers]);

  const quizProgressPercent =
    quizItems.length > 0
      ? quizCompleted
        ? 100
        : Math.round((quizSummary.answered / quizItems.length) * 100)
      : 0;

  const activeRequestedCount = study.quizMeta?.requestedCount ?? selectedQuizCount;
  const isIncompleteQuiz =
    !isGeneratingQuiz &&
    !quizError &&
    ((study.quizMeta ? !study.quizMeta.isComplete : false) ||
      (quizItems.length > 0 && quizItems.length < activeRequestedCount));

  const incompleteNotice =
    study.quizMeta?.notice ||
    (isIncompleteQuiz
      ? `Only ${quizItems.length} of ${activeRequestedCount} requested questions are available for this source text without inventing facts. You can regenerate or select a smaller question count.`
      : null);

  const handleAnswerOption = (optionIdx: number) => {
    if (quizCompleted || quizAnswered || !currentQuiz) return;
    setQuizAnswers((prev) => recordQuizAnswer(prev, quizIdx, optionIdx, quizItems));
  };

  const handlePreviousQuestion = () => {
    setQuizIdx((prev) => getPreviousQuestionIndex(prev));
  };

  const handleNextQuestion = () => {
    setQuizIdx((prev) => getNextQuestionIndex(prev, quizItems.length));
  };

  const handleViewResults = () => {
    if (!allAnswered) return;
    setQuizCompleted(true);
  };

  const handleRetakeQuiz = () => {
    setQuizIdx(0);
    setQuizAnswers({});
    setQuizCompleted(false);
  };

  const canGoPrevious = quizIdx > 0;
  const isLastQuestion = quizItems.length > 0 && quizIdx === quizItems.length - 1;
  const remainingUnanswered = quizItems.length - quizSummary.answered;

  return (
    <div id="smart-study-mode" className="flex flex-col gap-6">
      {/* GROUP 1: REVISION NOTES */}
      <section
        aria-labelledby="study-notes-heading"
        className="briefly-fade-up rounded-xl border border-slate-200 bg-white p-4 sm:p-6 min-w-0 flex flex-col gap-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-violet-700 shrink-0" aria-hidden="true" />
            <h3 id="study-notes-heading" className="font-display text-base font-bold text-slate-900">
              Revision Notes
            </h3>
          </div>
          <span className="text-xs font-medium text-slate-500">
            Structured key concepts &amp; takeaways
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="flex flex-col gap-2.5 min-w-0">
            <h4 className="font-display text-sm font-semibold text-slate-900 pb-2 border-b border-slate-100 break-words">
              {study.notes.leftTitle}
            </h4>
            {study.notes.leftItems.length === 0 ? (
              <p className="text-sm text-slate-500">No items available for this section.</p>
            ) : (
              <ul className="flex flex-col gap-2.5 text-sm text-slate-700 leading-relaxed">
                {study.notes.leftItems.map((item, idx) => (
                  <li
                    key={idx}
                    style={{ '--stagger-index': idx } as CSSProperties}
                    className="briefly-fade-up break-words"
                  >
                    <span className="font-semibold text-slate-900">{item.term}:</span> {item.detail}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-col gap-2.5 min-w-0">
            <h4 className="font-display text-sm font-semibold text-slate-900 pb-2 border-b border-slate-100 break-words">
              {study.notes.rightTitle}
            </h4>
            {study.notes.rightItems.length === 0 ? (
              <p className="text-sm text-slate-500">No items available for this section.</p>
            ) : (
              <ul className="flex flex-col gap-2.5 text-sm text-slate-700 leading-relaxed">
                {study.notes.rightItems.map((item, idx) => (
                  <li
                    key={idx}
                    style={{ '--stagger-index': idx } as CSSProperties}
                    className="briefly-fade-up break-words"
                  >
                    <span className="font-semibold text-slate-900">{item.term}:</span> {item.detail}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* GROUPS 2 & 3: INTERACTIVE FLASHCARDS + QUIZ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* GROUP 2: FLASHCARDS */}
        <section
          aria-labelledby="study-flashcards-heading"
          style={{ '--stagger-index': 1 } as CSSProperties}
          className="briefly-fade-up rounded-xl border border-slate-200 bg-white p-4 sm:p-6 min-w-0 flex flex-col justify-between gap-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-violet-700 shrink-0" aria-hidden="true" />
              <h3
                id="study-flashcards-heading"
                className="font-display text-base font-bold text-slate-900"
              >
                Flashcards
              </h3>
            </div>
            {flashcards.length > 0 && (
              <div className="flex items-center gap-2 text-xs">
                <span className="font-mono font-medium text-slate-500 tabular-nums">
                  Card {cardIdx + 1} of {flashcards.length}
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span
                  className={`font-semibold transition-colors duration-200 ${
                    cardFlipped ? 'text-emerald-700' : 'text-violet-700'
                  }`}
                >
                  {cardFlipped ? 'Answer' : 'Question'}
                </span>
              </div>
            )}
          </div>

          {currentCard ? (
            <>
              <div key={cardIdx} className="briefly-flashcard-scene briefly-fade-in">
                <button
                  type="button"
                  onClick={() => setCardFlipped((prev) => !prev)}
                  aria-pressed={cardFlipped}
                  aria-label={cardFlipped ? 'Show flashcard question' : 'Reveal flashcard answer'}
                  className="briefly-flashcard-inner w-full text-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 cursor-pointer"
                  data-flipped={cardFlipped}
                >
                  <span className="briefly-flashcard-face flex items-center justify-center px-4 sm:px-5 py-5 rounded-lg bg-slate-50/80 border border-slate-200/80 min-w-0">
                    <span className="font-display text-sm sm:text-base font-semibold text-slate-900 text-balance leading-snug break-words">
                      {currentCard.q}
                    </span>
                  </span>

                  <span className="briefly-flashcard-face briefly-flashcard-back flex items-center justify-center px-4 sm:px-5 py-5 rounded-lg bg-violet-50/70 border border-violet-200 min-w-0">
                    <span className="font-display text-sm sm:text-base font-semibold text-slate-900 text-balance leading-snug break-words">
                      {currentCard.a}
                    </span>
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center sm:justify-between gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={flashcards.length <= 1}
                  onClick={() => {
                    setCardIdx((prev) => (prev - 1 + flashcards.length) % flashcards.length);
                    setCardFlipped(false);
                  }}
                  className="briefly-btn-press sm:order-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Previous</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCardFlipped((prev) => !prev)}
                  className="briefly-btn-press col-span-2 sm:col-span-1 sm:order-2 inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg bg-violet-700 text-white text-xs font-semibold hover:bg-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 cursor-pointer"
                >
                  <RotateCw
                    className={`w-3.5 h-3.5 transition-transform duration-300 ${
                      cardFlipped ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                  <span>{cardFlipped ? 'Show Question' : 'Reveal Answer'}</span>
                </button>

                <button
                  type="button"
                  disabled={flashcards.length <= 1}
                  onClick={() => {
                    setCardIdx((prev) => (prev + 1) % flashcards.length);
                    setCardFlipped(false);
                  }}
                  className="briefly-btn-press sm:order-3 inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 cursor-pointer"
                >
                  <span>Next</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-6 text-center">
              <p className="text-sm text-slate-600">
                No flashcards could be generated from this text.
              </p>
            </div>
          )}
        </section>

        {/* GROUP 3: QUIZ */}
        <section
          aria-labelledby="study-quiz-heading"
          style={{ '--stagger-index': 2 } as CSSProperties}
          className="briefly-fade-up rounded-xl border border-slate-200 bg-white p-4 sm:p-6 min-w-0 flex flex-col justify-between gap-4"
        >
          {/* Quiz Header & Configuration Selector */}
          <div className="flex flex-col gap-3 pb-3 border-b border-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-violet-700 shrink-0" aria-hidden="true" />
                <h3
                  id="study-quiz-heading"
                  className="font-display text-base font-bold text-slate-900"
                >
                  Quiz
                </h3>
              </div>

              {!isGeneratingQuiz && quizItems.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                  <span className="font-mono font-medium text-slate-500 tabular-nums">
                    {quizCompleted
                      ? `Completed (${quizItems.length} of ${quizItems.length})`
                      : `Question ${quizIdx + 1} of ${quizItems.length}`}
                  </span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono font-semibold text-violet-700 tabular-nums">
                    Score: {quizSummary.correct} / {quizItems.length}
                  </span>
                </div>
              )}
            </div>

            {/* Question Count Selector: 10 (default), 15, or 20 Questions */}
            {onSelectQuizCount && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600">Quiz Length</span>
                <div
                  className="grid sm:inline-grid grid-cols-3 w-full sm:w-auto p-0.5 rounded-lg bg-slate-100 border border-slate-200"
                  role="radiogroup"
                  aria-label="Quiz question count"
                >
                  {VALID_QUIZ_COUNTS.map((count) => {
                    const active = selectedQuizCount === count;
                    const alreadyLoadedComplete =
                      active && !isIncompleteQuiz && !quizError && quizItems.length === count;
                    return (
                      <button
                        key={count}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        aria-label={`${count} Questions`}
                        disabled={isGeneratingQuiz}
                        onClick={() => {
                          if (!alreadyLoadedComplete) {
                            onSelectQuizCount(count);
                          }
                        }}
                        className={`briefly-btn-press px-1.5 sm:px-2.5 py-1.5 min-h-[44px] sm:min-h-[32px] rounded-md text-xs font-semibold transition-all duration-150 whitespace-nowrap cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
                          active
                            ? 'bg-white text-violet-700 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <span className="min-[380px]:hidden">{count} Qs</span>
                        <span className="hidden min-[380px]:inline">{count} Questions</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Progress Bar */}
            {!isGeneratingQuiz && quizItems.length > 0 && (
              <div className="flex flex-col gap-1">
                <div
                  className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden"
                  role="progressbar"
                  aria-label="Quiz progress"
                  aria-valuenow={quizCompleted ? quizItems.length : quizSummary.answered}
                  aria-valuemin={0}
                  aria-valuemax={quizItems.length}
                >
                  <div
                    className="h-full rounded-full bg-violet-700 transition-[width] duration-300 ease-out"
                    style={{ width: `${quizProgressPercent}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono tabular-nums">
                  <span>
                    {quizSummary.answered} of {quizItems.length} answered
                  </span>
                  <span>{quizProgressPercent}%</span>
                </div>
              </div>
            )}
          </div>

          {/* Insufficient Source / Incomplete Quiz Warning */}
          {isIncompleteQuiz && incompleteNotice && (
            <div
              role="status"
              className="briefly-fade-in rounded-lg border border-amber-200 bg-amber-50/70 p-3 flex flex-col gap-2"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle
                  className="w-4 h-4 text-amber-700 mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <p className="text-xs text-amber-950 leading-relaxed break-words">{incompleteNotice}</p>
              </div>
              {onSelectQuizCount && (
                <div className="flex flex-wrap items-center gap-2 pl-0 sm:pl-6">
                  {onRetryQuiz && (
                    <button
                      type="button"
                      onClick={onRetryQuiz}
                      className="briefly-btn-press inline-flex items-center gap-1 px-3 sm:px-2.5 py-2 sm:py-1 min-h-[40px] sm:min-h-0 rounded-md border border-amber-300 bg-white text-xs font-semibold text-amber-900 hover:bg-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>Retry {selectedQuizCount} Questions</span>
                    </button>
                  )}
                  {selectedQuizCount > 10 && (
                    <button
                      type="button"
                      onClick={() => onSelectQuizCount(10)}
                      className="briefly-btn-press inline-flex items-center gap-1 px-3 sm:px-2.5 py-2 sm:py-1 min-h-[40px] sm:min-h-0 rounded-md bg-violet-700 text-white text-xs font-semibold hover:bg-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 cursor-pointer"
                    >
                      <span>Switch to 10 Questions</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* QUIZ BODY STATES */}
          {isGeneratingQuiz ? (
            <div
              role="status"
              aria-live="polite"
              className="flex-1 flex flex-col justify-center gap-4 py-6"
            >
              <div className="flex items-center gap-3 text-slate-900">
                <BrieflyLogoMark size="sm" processing />
                <span className="text-sm font-semibold">
                  Generating {selectedQuizCount} distinct source-grounded questions...
                </span>
              </div>
              <div
                className="w-full h-1.5 rounded-full bg-violet-100 overflow-hidden"
                role="progressbar"
                aria-label="Generating quiz questions"
              >
                <div className="w-2/5 h-full rounded-full animate-progress-sweep" />
              </div>
              <div className="flex flex-col gap-2" aria-hidden="true">
                {[0, 1, 2, 3].map((slot) => (
                  <div key={slot} className="h-10 w-full rounded-lg bg-slate-100" />
                ))}
              </div>
            </div>
          ) : quizError ? (
            <div
              role="alert"
              className="flex-1 flex flex-col items-center justify-center text-center rounded-lg border border-red-200 bg-red-50/40 p-6 gap-3"
            >
              <AlertCircle className="w-6 h-6 text-red-600" aria-hidden="true" />
              <div className="flex flex-col gap-1 max-w-sm">
                <h4 className="text-sm font-semibold text-slate-900">
                  Unable to generate {selectedQuizCount}-question quiz
                </h4>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{quizError}</p>
              </div>
              {onRetryQuiz && (
                <button
                  type="button"
                  onClick={onRetryQuiz}
                  className="briefly-btn-press inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Try Again</span>
                </button>
              )}
            </div>
          ) : quizItems.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-6 text-center gap-3">
              <p className="text-sm text-slate-600 max-w-sm leading-relaxed">
                {study.quizMeta?.notice ||
                  'Not enough distinct factual information was found in this source text to generate comprehension quiz questions without inventing facts.'}
              </p>
              {onRetryQuiz && (
                <button
                  type="button"
                  onClick={onRetryQuiz}
                  className="briefly-btn-press inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg bg-violet-700 text-white text-xs font-semibold hover:bg-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Generate {selectedQuizCount}-Question Quiz</span>
                </button>
              )}
            </div>
          ) : quizCompleted ? (
            <>
              <div className="briefly-pop-in flex flex-col gap-4 flex-1">
                {/* Score Summary */}
                <div className="rounded-lg border border-violet-200/80 bg-violet-50/40 p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Award className="w-4 h-4 text-violet-700 shrink-0" aria-hidden="true" />
                      <h4 className="font-display text-sm sm:text-base font-bold text-slate-900">
                        Quiz Results
                      </h4>
                    </div>
                    <span className="font-mono text-sm font-bold text-violet-700 tabular-nums">
                      {quizSummary.percentage}%
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div
                      style={{ '--stagger-index': 0 } as CSSProperties}
                      className="briefly-fade-up rounded-lg border border-slate-200 bg-white px-3 py-2 min-w-0"
                    >
                      <div className="text-[11px] font-medium text-slate-500">Total</div>
                      <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                        {quizSummary.total}
                      </div>
                    </div>
                    <div
                      style={{ '--stagger-index': 1 } as CSSProperties}
                      className="briefly-fade-up rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2 min-w-0"
                    >
                      <div className="text-[11px] font-medium text-emerald-800">Correct</div>
                      <div className="font-mono text-sm font-bold text-emerald-700 tabular-nums">
                        {quizSummary.correct}
                      </div>
                    </div>
                    <div
                      style={{ '--stagger-index': 2 } as CSSProperties}
                      className="briefly-fade-up rounded-lg border border-red-200 bg-red-50/60 px-3 py-2 min-w-0"
                    >
                      <div className="text-[11px] font-medium text-red-800">Incorrect</div>
                      <div className="font-mono text-sm font-bold text-red-700 tabular-nums">
                        {quizSummary.incorrect}
                      </div>
                    </div>
                    <div
                      style={{ '--stagger-index': 3 } as CSSProperties}
                      className="briefly-fade-up rounded-lg border border-violet-200 bg-white px-3 py-2 min-w-0"
                    >
                      <div className="text-[11px] font-medium text-violet-800">Score</div>
                      <div className="font-mono text-sm font-bold text-violet-700 tabular-nums">
                        {quizSummary.correct}/{quizSummary.total}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Answer & Explanation Review */}
                <div className="flex flex-col gap-2">
                  <h5 className="text-xs font-semibold text-slate-600">
                    Answer Review ({quizItems.length}{' '}
                    {quizItems.length === 1 ? 'question' : 'questions'})
                  </h5>
                  <div className="briefly-scrollbar flex flex-col gap-2.5 max-h-80 overflow-y-auto pr-1">
                    {quizItems.map((item, idx) => {
                      const userChoice = quizAnswers[idx];
                      const isCorrect = userChoice === item.correct;
                      return (
                        <div
                          key={idx}
                          className={`rounded-lg border p-3 min-w-0 flex flex-col gap-1.5 text-xs sm:text-sm ${
                            isCorrect
                              ? 'border-emerald-200 bg-emerald-50/30'
                              : 'border-red-200 bg-red-50/30'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-semibold text-slate-900 leading-snug min-w-0 break-words">
                              <span className="font-mono text-slate-500 mr-1.5">Q{idx + 1}.</span>
                              {item.q}
                            </p>
                            {isCorrect ? (
                              <CheckCircle2
                                className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
                                aria-label="Correct"
                              />
                            ) : (
                              <XCircle
                                className="w-4 h-4 text-red-600 shrink-0 mt-0.5"
                                aria-label="Incorrect"
                              />
                            )}
                          </div>

                          {!isCorrect && userChoice !== undefined && (
                            <p className="text-xs text-red-800 break-words">
                              <span className="font-semibold">Your answer:</span>{' '}
                              {item.options[userChoice]}
                            </p>
                          )}

                          <p className="text-xs text-emerald-900 break-words">
                            <span className="font-semibold">Correct answer:</span>{' '}
                            {item.options[item.correct]}
                          </p>

                          <p className="text-xs text-slate-600 leading-relaxed break-words">
                            {item.explanation}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setQuizCompleted(false)}
                  className="briefly-btn-press inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Review Questions</span>
                </button>

                <button
                  type="button"
                  onClick={handleRetakeQuiz}
                  className="briefly-btn-press inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg bg-violet-700 text-white text-xs font-semibold hover:bg-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Retake Quiz</span>
                </button>
              </div>
            </>
          ) : currentQuiz ? (
            <>
              <div key={quizIdx} className="briefly-question-enter flex flex-col gap-3 flex-1 min-w-0">
                <h4 className="font-display text-sm sm:text-base font-semibold text-slate-900 leading-snug break-words">
                  {currentQuiz.q}
                </h4>

                <div className="grid grid-cols-1 gap-2">
                  {currentQuiz.options.map((opt, idx) => {
                    const isSelected = selectedOption === idx;
                    const isCorrect = idx === currentQuiz.correct;
                    const optionLetter = String.fromCharCode(65 + idx);
                    let stateClasses =
                      'border-slate-200 bg-slate-50/70 hover:bg-slate-100 text-slate-800';

                    if (quizAnswered && isSelected) {
                      stateClasses = isCorrect
                        ? 'bg-emerald-50 text-emerald-950 border-emerald-500 font-medium'
                        : 'bg-red-50 text-red-950 border-red-400 font-medium';
                    } else if (quizAnswered && isCorrect) {
                      stateClasses =
                        'bg-emerald-50/70 text-emerald-950 border-emerald-400 font-medium';
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleAnswerOption(idx)}
                        disabled={quizAnswered}
                        aria-pressed={isSelected}
                        className={`briefly-btn-press flex items-center justify-between gap-2 text-left px-3.5 py-2.5 min-h-[44px] rounded-lg border text-sm transition-[background-color,border-color,color,transform] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 disabled:cursor-default cursor-pointer ${stateClasses}`}
                      >
                        <span className="flex items-start gap-2.5 min-w-0">
                          <span className="font-mono text-xs font-semibold text-slate-500 mt-0.5 shrink-0">
                            {optionLetter}.
                          </span>
                          <span className="break-words">{opt}</span>
                        </span>
                        {quizAnswered && isCorrect && (
                          <CheckCircle2
                            className="w-4 h-4 text-emerald-700 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        {quizAnswered && isSelected && !isCorrect && (
                          <XCircle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {quizAnswered && (
                  <div className="briefly-fade-up p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-start gap-2.5">
                    <Info className="w-4 h-4 text-violet-700 mt-0.5 shrink-0" aria-hidden="true" />
                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed min-w-0 break-words">
                      {currentQuiz.explanation}
                    </p>
                  </div>
                )}

                {isLastQuestion && !allAnswered && firstUnansweredIndex !== -1 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                    <span className="min-w-0">
                      {remainingUnanswered}{' '}
                      {remainingUnanswered === 1 ? 'question' : 'questions'} still unanswered
                      before viewing results.
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuizIdx(firstUnansweredIndex)}
                      className="font-semibold text-violet-700 hover:underline py-1 sm:py-0 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Go to Q{firstUnansweredIndex + 1}
                    </button>
                  </div>
                )}
              </div>

              {/* Navigation Footer: Previous, Next, and View Results */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={!canGoPrevious}
                  onClick={handlePreviousQuestion}
                  className="briefly-btn-press inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Previous</span>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  {allAnswered && (
                    <button
                      type="button"
                      onClick={handleViewResults}
                      className="briefly-btn-press inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg bg-violet-700 text-white text-xs font-semibold hover:bg-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Award className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>View Results</span>
                    </button>
                  )}

                  {!isLastQuestion && (
                    <button
                      type="button"
                      onClick={handleNextQuestion}
                      className="briefly-btn-press inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Next Question</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            </>
          ) : null}
        </section>
      </div>
    </div>
  );
}
