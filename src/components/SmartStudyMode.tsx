import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  HelpCircle,
  Info,
  Layers,
  RotateCw,
} from 'lucide-react';
import type { StudyData } from '../types/workspace';

interface SmartStudyModeProps {
  study: StudyData;
}

type StudyTab = 'notes' | 'flashcards' | 'quiz';

export function SmartStudyMode({ study }: SmartStudyModeProps) {
  const [activeTab, setActiveTab] = useState<StudyTab>('notes');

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
    <div id="smart-study-mode" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs sm:text-sm text-slate-600">
          Review structured notes, flip interactive flashcards, and test comprehension with a
          source-grounded quiz.
        </p>

        <div
          className="inline-flex p-0.5 rounded-lg bg-slate-100 border border-slate-200"
          role="tablist"
          aria-label="Smart Study Mode tools"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'notes'}
            onClick={() => setActiveTab('notes')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
              activeTab === 'notes'
                ? 'bg-white text-violet-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Revision Notes</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'flashcards'}
            onClick={() => setActiveTab('flashcards')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
              activeTab === 'flashcards'
                ? 'bg-white text-violet-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Flashcards ({flashcards.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'quiz'}
            onClick={() => setActiveTab('quiz')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
              activeTab === 'quiz'
                ? 'bg-white text-violet-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Quiz ({quizItems.length})</span>
          </button>
        </div>
      </div>

      {/* 1. REVISION NOTES */}
      {activeTab === 'notes' && (
        <div className="rounded-lg border border-slate-200 bg-slate-50/40 p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="flex flex-col gap-2.5">
            <h3 className="font-display text-sm font-semibold text-slate-900 pb-2 border-b border-slate-200">
              {study.notes.leftTitle}
            </h3>
            {study.notes.leftItems.length === 0 ? (
              <p className="text-sm text-slate-500">No items available for this section.</p>
            ) : (
              <ul className="flex flex-col gap-2.5 text-sm text-slate-700 leading-relaxed">
                {study.notes.leftItems.map((item, idx) => (
                  <li key={idx}>
                    <span className="font-semibold text-slate-900">{item.term}:</span> {item.detail}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-col gap-2.5">
            <h3 className="font-display text-sm font-semibold text-slate-900 pb-2 border-b border-slate-200">
              {study.notes.rightTitle}
            </h3>
            {study.notes.rightItems.length === 0 ? (
              <p className="text-sm text-slate-500">No items available for this section.</p>
            ) : (
              <ul className="flex flex-col gap-2.5 text-sm text-slate-700 leading-relaxed">
                {study.notes.rightItems.map((item, idx) => (
                  <li key={idx}>
                    <span className="font-semibold text-slate-900">{item.term}:</span> {item.detail}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* 2. FLASHCARDS */}
      {activeTab === 'flashcards' && (
        <div className="flex flex-col items-center">
          {currentCard ? (
            <div className="w-full max-w-2xl rounded-lg border border-slate-200 bg-white p-5 sm:p-6 flex flex-col gap-5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-mono font-medium text-slate-500 tabular-nums">
                  Card {cardIdx + 1} of {flashcards.length}
                </span>
                <span
                  className={`font-semibold ${
                    cardFlipped ? 'text-emerald-700' : 'text-violet-700'
                  }`}
                >
                  {cardFlipped ? 'Answer' : 'Question'}
                </span>
              </div>

              <div className="min-h-[120px] flex items-center justify-center text-center px-4 py-2 rounded-lg bg-slate-50/70 border border-slate-100">
                <p className="font-display text-lg font-semibold text-slate-900 text-balance leading-snug">
                  {cardFlipped ? currentCard.a : currentCard.q}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setCardIdx((prev) => (prev - 1 + flashcards.length) % flashcards.length);
                    setCardFlipped(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Previous</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCardFlipped((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-violet-700 text-white text-xs font-semibold hover:bg-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 transition-colors cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{cardFlipped ? 'Show Question' : 'Reveal Answer'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCardIdx((prev) => (prev + 1) % flashcards.length);
                    setCardFlipped(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 transition-colors cursor-pointer"
                >
                  <span>Next</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : (
            <div className="w-full rounded-lg border border-slate-200 bg-slate-50 p-6 text-center">
              <p className="text-sm text-slate-600">
                No flashcards could be generated from this text.
              </p>
            </div>
          )}
        </div>
      )}

      {/* 3. QUIZ */}
      {activeTab === 'quiz' &&
        (currentQuiz ? (
          <div className="rounded-lg border border-slate-200 bg-white p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 text-xs">
              <span className="font-mono font-medium text-slate-500 tabular-nums">
                Question {quizIdx + 1} of {quizItems.length}
              </span>
              <span className="font-mono font-semibold text-violet-700 tabular-nums">
                Score: {quizScore} / {quizItems.length}
              </span>
            </div>

            <div className="flex flex-col gap-3">
              <h3 className="font-display text-base font-semibold text-slate-900">
                {currentQuiz.q}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                    stateClasses = 'bg-emerald-50/70 text-emerald-950 border-emerald-400 font-medium';
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleAnswerOption(idx)}
                      disabled={quizAnswered}
                      className={`text-left px-4 py-3 rounded-lg border text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 disabled:cursor-default cursor-pointer ${stateClasses}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {quizAnswered && (
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex items-start gap-2.5">
                  <Info className="w-4 h-4 text-violet-700 mt-0.5 shrink-0" aria-hidden="true" />
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                    {currentQuiz.explanation}
                  </p>
                </div>
              )}
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={handleNextQuestion}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 transition-colors cursor-pointer"
              >
                <span>{quizIdx + 1 === quizItems.length ? 'Restart Quiz' : 'Next Question'}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-6 text-center">
            <p className="text-sm text-slate-600">
              No comprehension quiz questions could be generated from this text.
            </p>
          </div>
        ))}
    </div>
  );
}
