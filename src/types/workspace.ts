export const MAX_INPUT_LENGTH = 50_000;

export type SummaryLength = 'short' | 'medium' | 'detailed';
export type Perspective = 'student' | 'researcher' | 'professional';
export type OutputState = 'empty' | 'loading' | 'streaming' | 'success' | 'error' | 'ratelimit';
export type PreviewState = OutputState | 'validation';
export type AnalysisTab = 'insights' | 'actions' | 'study';

export interface InsightItem {
  id: number;
  category: 'Key Finding' | 'Important Fact' | 'Recommendation' | 'Conclusion' | string;
  summary: string;
  exactQuote: string;
  hasEvidence?: boolean;
}

export interface ActionableData {
  tasks: string[];
  decisions: string[];
  recommendations: string[];
}

export interface StudyNoteItem {
  term: string;
  detail: string;
}

export interface StudyNotesData {
  leftTitle: string;
  leftItems: StudyNoteItem[];
  rightTitle: string;
  rightItems: StudyNoteItem[];
}

export interface FlashcardItem {
  q: string;
  a: string;
}

export interface QuizItem {
  q: string;
  options: string[];
  correct: number;
  explanation: string;
}

export interface StudyData {
  notes: StudyNotesData;
  flashcards: FlashcardItem[];
  quiz: QuizItem[];
}

export interface DocumentAnalysis {
  sourceText: string;
  topics: string[];
  insights: InsightItem[];
  actions: ActionableData;
  study: StudyData;
}
