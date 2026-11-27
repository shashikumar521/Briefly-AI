import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  HelpCircle,
  Info,
  Layers,
  RotateCcw,
  RotateCw,
  XCircle,
} from 'lucide-react';
import type { StudyData } from '../types/workspace';
import { computeQuizSummary, isValidQuizItem, recordQuizAnswer } from '../utils/quiz';

interface SmartStudyModeProps {
  study: StudyData;
}

export function SmartStudyMode({ study }: SmartStudyModeProps) {
  const [cardIdx, setCardIdx] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);

  const [quizIdx, setQuizIdx] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizCompleted, setQuizCompleted] = useState(false);

  useEffect(() => {
    setCardIdx(0);
    setCardFlipped(false);
    setQuizIdx(0);
    setQuizAnswers({});
    setQuizCompleted(false);
  }, [study]);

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
  const quizProgressPercent =
    quizItems.length > 0
      ? quizCompleted
        ? 100
        : Math.round((quizSummary.answered / quizItems.length) * 100)
      : 0;

  const handleAnswerOption = (optionIdx: number) => {
    if (quizCompleted || quizAnswered || !currentQuiz) return;
    setQuizAnswers((prev) => recordQuizAnswer(prev, quizIdx, optionIdx, quizItems));
  };

  const handleNextQuestion = () => {
    if (quizItems.length === 0 || !quizAnswered) return;
    if (quizIdx + 1 >= quizItems.length) {
      setQuizCompleted(true);
      return;
    }
    setQuizIdx((prev) => prev + 1);
  };

  const handleRetakeQuiz = () => {
    setQuizIdx(0);
    setQuizAnswers({});
    setQuizCompleted(false);
  };

  return (
    <div id="smart-study-mode" className="flex flex-col gap-6">
      {/* GROUP 1: REVISION NOTES */}
      <section
        aria-labelledby="study-notes-heading"
        className="briefly-fade-up rounded-xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col gap-4"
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
          <div className="flex flex-col gap-2.5">
            <h4 className="font-display text-sm font-semibold text-slate-900 pb-2 border-b border-slate-100">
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
                    className="briefly-fade-up"
                  >
                    <span className="font-semibold text-slate-900">{item.term}:</span> {item.detail}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-col gap-2.5">
            <h4 className="font-display text-sm font-semibold text-slate-900 pb-2 border-b border-slate-100">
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
                    className="briefly-fade-up"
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
          className="briefly-fade-up rounded-xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col justify-between gap-5"
        >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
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
                  className="briefly-flashcard-inner block w-full text-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 cursor-pointer"
                  data-flipped={cardFlipped}
                >
                  <span className="briefly-flashcard-face absolute inset-0 flex items-center justify-center px-5 py-4 rounded-lg bg-slate-50/80 border border-slate-200/80">
                    <span className="font-display text-base font-semibold text-slate-900 text-balance leading-snug">
                      {currentCard.q}
                    </span>
                  </span>

                  <span className="briefly-flashcard-face briefly-flashcard-back absolute inset-0 flex items-center justify-center px-5 py-4 rounded-lg bg-violet-50/70 border border-violet-200">
                    <span className="font-display text-base font-semibold text-slate-900 text-balance leading-snug">
                      {currentCard.a}
                    </span>
                  </span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={flashcards.length <= 1}
                  onClick={() => {
                    setCardIdx((prev) => (prev - 1 + flashcards.length) % flashcards.length);
                    setCardFlipped(false);
                  }}
                  className="briefly-btn-press inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Previous</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCardFlipped((prev) => !prev)}
                  className="briefly-btn-press inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-lg bg-violet-700 text-white text-xs font-semibold hover:bg-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 cursor-pointer"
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
                  className="briefly-btn-press inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 cursor-pointer"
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
          className="briefly-fade-up rounded-xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col justify-between gap-4"
        >
          <div className="flex flex-col gap-2 pb-3 border-b border-slate-100">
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
              {quizItems.length > 0 && (
                <div className="flex items-center gap-2 text-xs">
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
            {quizItems.length > 0 && (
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
            )}
          </div>

          {quizItems.length === 0 ? (
            <div className="flex-1 flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-6 text-center">
              <p className="text-sm text-slate-600">
                No comprehension quiz questions could be generated from this text.
              </p>
            </div>
          ) : quizCompleted ? (
            <>
              <div className="briefly-fade-in flex flex-col gap-4 flex-1">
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
                    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
                      <div className="text-[11px] font-medium text-slate-500">Total</div>
                      <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                        {quizSummary.total}
                      </div>
                    </div>
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2">
                      <div className="text-[11px] font-medium text-emerald-800">Correct</div>
                      <div className="font-mono text-sm font-bold text-emerald-700 tabular-nums">
                        {quizSummary.correct}
                      </div>
                    </div>
                    <div className="rounded-lg border border-red-200 bg-red-50/60 px-3 py-2">
                      <div className="text-[11px] font-medium text-red-800">Incorrect</div>
                      <div className="font-mono text-sm font-bold text-red-700 tabular-nums">
                        {quizSummary.incorrect}
                      </div>
                    </div>
                    <div className="rounded-lg border border-violet-200 bg-white px-3 py-2">
                      <div className="text-[11px] font-medium text-violet-800">Score</div>
                      <div className="font-mono text-sm font-bold text-violet-700 tabular-nums">
                        {quizSummary.correct}/{quizSummary.total}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Answer & Explanation Review */}
                <div className="flex flex-col gap-2">
                  <h5 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Answer Review
                  </h5>
                  <div className="flex flex-col gap-2.5 max-h-72 overflow-y-auto pr-1">
                    {quizItems.map((item, idx) => {
                      const userChoice = quizAnswers[idx];
                      const isCorrect = userChoice === item.correct;
                      return (
                        <div
                          key={idx}
                          className={`rounded-lg border p-3 flex flex-col gap-1.5 text-xs sm:text-sm ${
                            isCorrect
                              ? 'border-emerald-200 bg-emerald-50/30'
                              : 'border-red-200 bg-red-50/30'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-semibold text-slate-900 leading-snug">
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
                            <p className="text-xs text-red-800">
                              <span className="font-semibold">Your answer:</span>{' '}
                              {item.options[userChoice]}
                            </p>
                          )}

                          <p className="text-xs text-emerald-900">
                            <span className="font-semibold">Correct answer:</span>{' '}
                            {item.options[item.correct]}
                          </p>

                          <p className="text-xs text-slate-600 leading-relaxed">
                            {item.explanation}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleRetakeQuiz}
                  className="briefly-btn-press inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-lg bg-violet-700 text-white text-xs font-semibold hover:bg-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Retake Quiz</span>
                </button>
              </div>
            </>
          ) : currentQuiz ? (
            <>
              <div key={quizIdx} className="briefly-fade-in flex flex-col gap-3 flex-1">
                <h4 className="font-display text-sm sm:text-base font-semibold text-slate-900 leading-snug">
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
                        className={`briefly-btn-press flex items-center justify-between gap-2 text-left px-3.5 py-2.5 min-h-[40px] rounded-lg border text-sm transition-[background-color,border-color,color,transform] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 disabled:cursor-default cursor-pointer ${stateClasses}`}
                      >
                        <span className="flex items-start gap-2.5">
                          <span className="font-mono text-xs font-semibold text-slate-500 mt-0.5 shrink-0">
                            {optionLetter}.
                          </span>
                          <span>{opt}</span>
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
                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                      {currentQuiz.explanation}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <span className="text-xs text-slate-500">
                  {quizAnswered ? 'Answer recorded' : 'Select an option to continue'}
                </span>
                <button
                  type="button"
                  disabled={!quizAnswered}
                  onClick={handleNextQuestion}
                  className="briefly-btn-press inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 cursor-pointer"
                >
                  <span>
                    {quizIdx + 1 === quizItems.length ? 'View Results' : 'Next Question'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </>
          ) : null}
        </section>
      </div>
    </div>
  );
}
