import {
  VALID_QUIZ_COUNTS,
  type QuizItem,
  type QuizQuestionCount,
} from '../types/workspace';

export const QUIZ_OPTION_COUNT = 4;
export const DEFAULT_QUIZ_COUNT: QuizQuestionCount = 10;

export interface QuizResultsSummary {
  total: number;
  answered: number;
  correct: number;
  incorrect: number;
  percentage: number;
}

export function isValidQuizCount(value: unknown): value is QuizQuestionCount {
  return (
    typeof value === 'number' &&
    (VALID_QUIZ_COUNTS as readonly number[]).includes(value)
  );
}

export function isValidQuizItem(item: QuizItem | null | undefined): item is QuizItem {
  if (!item || typeof item !== 'object') return false;
  if (typeof item.q !== 'string' || !item.q.trim()) return false;
  if (!Array.isArray(item.options) || item.options.length !== QUIZ_OPTION_COUNT) return false;
  const normalizedOptions = new Set<string>();
  for (const option of item.options) {
    if (typeof option !== 'string') return false;
    const cleaned = option
      .trim()
      .replace(/^[A-Da-d][\.\):]\s+/, '')
      .replace(/[.,;:!?]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleaned || /^[\W_]+$/.test(cleaned)) return false;
    normalizedOptions.add(cleaned.toLowerCase());
  }
  if (normalizedOptions.size !== QUIZ_OPTION_COUNT) return false;
  if (
    typeof item.correct !== 'number' ||
    !Number.isInteger(item.correct) ||
    item.correct < 0 ||
    item.correct >= QUIZ_OPTION_COUNT
  ) {
    return false;
  }
  if (typeof item.explanation !== 'string' || !item.explanation.trim()) return false;
  return true;
}

/**
 * Records a user's selected option for a question only if that question has not
 * already been answered and the option index is valid.
 */
export function recordQuizAnswer(
  answers: Record<number, number>,
  questionIndex: number,
  optionIndex: number,
  quizItems: readonly QuizItem[]
): Record<number, number> {
  if (questionIndex < 0 || questionIndex >= quizItems.length) return answers;
  if (answers[questionIndex] !== undefined) return answers;
  const question = quizItems[questionIndex];
  if (!question || optionIndex < 0 || optionIndex >= question.options.length) return answers;
  return {
    ...answers,
    [questionIndex]: optionIndex,
  };
}

export function areAllQuestionsAnswered(
  quizItems: readonly QuizItem[],
  answers: Record<number, number>
): boolean {
  if (quizItems.length === 0) return false;
  for (let i = 0; i < quizItems.length; i++) {
    if (answers[i] === undefined) return false;
  }
  return true;
}

export function getPreviousQuestionIndex(currentIndex: number): number {
  return Math.max(0, currentIndex - 1);
}

export function getNextQuestionIndex(currentIndex: number, totalQuestions: number): number {
  if (totalQuestions <= 0) return 0;
  return Math.min(totalQuestions - 1, currentIndex + 1);
}

export function computeQuizSummary(
  quizItems: readonly QuizItem[],
  answers: Record<number, number>
): QuizResultsSummary {
  const total = quizItems.length;
  let answered = 0;
  let correct = 0;

  for (let i = 0; i < total; i++) {
    const selected = answers[i];
    if (selected !== undefined) {
      answered += 1;
      if (selected === quizItems[i].correct) {
        correct += 1;
      }
    }
  }

  const incorrect = total - correct;
  const percentage = total > 0 ? Math.round((correct / total) * 100) : 0;

  return {
    total,
    answered,
    correct,
    incorrect,
    percentage,
  };
}
