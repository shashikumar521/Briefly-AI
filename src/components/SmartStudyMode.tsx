import { useEffect, useState, type CSSProperties } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  HelpCircle,
  Info,
  Layers,
  RotateCw,
  XCircle,
} from 'lucide-react';
import type { StudyData } from '../types/workspace';

interface SmartStudyModeProps {
  study: StudyData;
}

export function SmartStudyMode({ study }: SmartStudyModeProps) {
  const [cardIdx, setCardIdx] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);

  const [quizIdx, setQuizIdx] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);

  useEffect(() => {
    setCardIdx(0);
    setCardFlipped(false);
    setQuizIdx(0);
    setQuizScore(0);
    setSelectedOption(null);
  }, [study]);

  const flashcards = study.flashcards;
  const currentCard = flashcards[cardIdx] ?? flashcards[0];

  const quizItems = study.quiz;
  const currentQuiz = quizItems[quizIdx] ?? quizItems[0];
  const quizAnswered = selectedOption !== null;
  const quizProgressPercent =
    quizItems.length > 0
      ? Math.round(((quizIdx + (quizAnswered ? 1 : 0)) / quizItems.length) * 100)
      : 0;

  const handleAnswerOption = (optionIdx: number) => {
    if (quizAnswered || !currentQuiz) return;
    setSelectedOption(optionIdx);
    if (optionIdx === currentQuiz.correct) {
      setQuizScore((prev) => prev + 1);
    }
  };

  const handleNextQuestion = () => {
    if (quizItems.length === 0) return;
    const nextIdx = (quizIdx + 1) % quizItems.length;
    if (nextIdx === 0) {
      setQuizScore(0);
    }
    setQuizIdx(nextIdx);
    setSelectedOption(null);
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
                    Question {quizIdx + 1} of {quizItems.length}
                  </span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono font-semibold text-violet-700 tabular-nums">
                    Score: {quizScore} / {quizItems.length}
                  </span>
                </div>
              )}
            </div>
            {quizItems.length > 0 && (
              <div className="w-full h-1 rounded-full bg-slate-100 overflow-hidden" aria-hidden="true">
                <div
                  className="h-full rounded-full bg-violet-700 transition-[width] duration-300 ease-out"
                  style={{ width: `${quizProgressPercent}%` }}
                />
              </div>
            )}
          </div>

          {currentQuiz ? (
            <>
              <div key={quizIdx} className="briefly-fade-in flex flex-col gap-3 flex-1">
                <h4 className="font-display text-sm sm:text-base font-semibold text-slate-900 leading-snug">
                  {currentQuiz.q}
                </h4>

                <div className="grid grid-cols-1 gap-2">
                  {currentQuiz.options.map((opt, idx) => {
                    const isSelected = selectedOption === idx;
                    const isCorrect = idx === currentQuiz.correct;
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
                        className={`briefly-btn-press flex items-center justify-between gap-2 text-left px-3.5 py-2.5 min-h-[40px] rounded-lg border text-sm transition-[background-color,border-color,color,transform] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 disabled:cursor-default cursor-pointer ${stateClasses}`}
                      >
                        <span>{opt}</span>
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

              <div className="flex justify-end pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleNextQuestion}
                  className="briefly-btn-press inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 cursor-pointer"
                >
                  <span>{quizIdx + 1 === quizItems.length ? 'Restart Quiz' : 'Next Question'}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-6 text-center">
              <p className="text-sm text-slate-600">
                No comprehension quiz questions could be generated from this text.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
