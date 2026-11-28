export const MAX_INPUT_LENGTH = 50_000;
export const VALID_QUIZ_COUNTS = [10, 15, 20] as const;
export type QuizQuestionCount = (typeof VALID_QUIZ_COUNTS)[number];

export type SummaryLength = 'short' | 'medium' | 'detailed';
export type Perspective = 'student' | 'researcher' | 'professional';
export type OutputState = 'empty' | 'loading' | 'streaming' | 'success' | 'error' | 'ratelimit';
export type PreviewState = OutputState | 'validation';
export type AnalysisTab = 'insights' | 'actions' | 'study';
export type AppPage = 'home' | 'summarizer' | 'analysis' | 'study' | 'history';

export interface InsightItem {
  id: number;
  category:
    | 'Key Finding'
    | 'Important Fact'
    | 'Direct Recommendation'
    | 'Inferred Recommendation'
    | 'Recommendation'
    | 'Conclusion'
    | string;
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

export interface QuizMetadata {
  requestedCount: QuizQuestionCount;
  generatedCount: number;
  isComplete: boolean;
  insufficientSource: boolean;
  notice: string | null;
}

export interface StudyData {
  notes: StudyNotesData;
  flashcards: FlashcardItem[];
  quiz: QuizItem[];
  quizMeta?: QuizMetadata;
}

export interface GroundedFactItem {
  statement: string;
  exactQuote: string;
  hasEvidence: boolean;
}

export interface DocumentGrounding {
  supportedFacts: GroundedFactItem[];
  interpretations: string[];
  informationGaps: string[];
}

export interface DocumentAnalysis {
  sourceText: string;
  topics: string[];
  insights: InsightItem[];
  actions: ActionableData;
  study: StudyData;
  grounding?: DocumentGrounding;
}

export interface HistoryEntry {
  id: string;
  title: string;
  sourceText: string;
  summaryLength: SummaryLength;
  perspective: Perspective;
  summaryParagraphs: string[];
  summaryMeta: string;
  wordsCount: number;
  charsCount: number;
  readingMinutes: number;
  analysis: DocumentAnalysis | null;
  createdAt: string;
  updatedAt: string;
}
