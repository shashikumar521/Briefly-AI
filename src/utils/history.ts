import type {
  DocumentAnalysis,
  HistoryEntry,
  Perspective,
  SummaryLength,
} from '../types/workspace';

export const HISTORY_STORAGE_KEY = 'briefly_ai_history_v1';
export const MAX_HISTORY_ITEMS = 25;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface UpsertSummaryHistoryInput {
  id?: string | null;
  sourceText: string;
  summaryLength: SummaryLength;
  perspective: Perspective;
  summaryParagraphs: string[];
  summaryMeta: string;
  wordsCount: number;
  charsCount: number;
  readingMinutes: number;
  analysis?: DocumentAnalysis | null;
  now?: string;
}

export interface AttachAnalysisFallback {
  summaryLength: SummaryLength;
  wordsCount: number;
  charsCount: number;
  readingMinutes: number;
}

function getDefaultStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function createDocumentId(): string {
  const randomSuffix = Math.random().toString(36).slice(2, 8);
  return `doc-${Date.now()}-${randomSuffix}`;
}

export function deriveDocumentTitle(sourceText: string, topics?: string[]): string {
  const cleaned = sourceText
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned) {
    const firstSentenceMatch = cleaned.match(/^(.{12,84}?[.!?])(?:\s|$)/);
    if (firstSentenceMatch?.[1]) {
      return firstSentenceMatch[1].trim();
    }
    if (cleaned.length <= 72) {
      return cleaned;
    }
    const truncated = cleaned.slice(0, 72);
    const lastSpace = truncated.lastIndexOf(' ');
    const safeCut = lastSpace > 36 ? truncated.slice(0, lastSpace) : truncated;
    return `${safeCut.trim()}…`;
  }

  const firstTopic = topics?.find((topic) => typeof topic === 'string' && topic.trim().length > 0);
  if (firstTopic) {
    return firstTopic.trim();
  }

  return 'Untitled Document';
}

function isValidHistoryEntry(value: unknown): value is HistoryEntry {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<HistoryEntry>;
  return (
    typeof candidate.id === 'string' &&
    candidate.id.trim().length > 0 &&
    typeof candidate.title === 'string' &&
    typeof candidate.sourceText === 'string' &&
    candidate.sourceText.trim().length > 0 &&
    (candidate.summaryLength === 'short' ||
      candidate.summaryLength === 'medium' ||
      candidate.summaryLength === 'detailed') &&
    (candidate.perspective === 'student' ||
      candidate.perspective === 'researcher' ||
      candidate.perspective === 'professional') &&
    Array.isArray(candidate.summaryParagraphs) &&
    typeof candidate.summaryMeta === 'string' &&
    typeof candidate.wordsCount === 'number' &&
    typeof candidate.charsCount === 'number' &&
    typeof candidate.readingMinutes === 'number' &&
    typeof candidate.createdAt === 'string' &&
    typeof candidate.updatedAt === 'string'
  );
}

export function loadHistory(storage: Pick<StorageLike, 'getItem'> | null = getDefaultStorage()): HistoryEntry[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidHistoryEntry).slice(0, MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

export function saveHistory(
  entries: HistoryEntry[],
  storage: Pick<StorageLike, 'setItem'> | null = getDefaultStorage()
): void {
  if (!storage) return;
  let capped = entries.slice(0, MAX_HISTORY_ITEMS);
  while (capped.length > 0) {
    try {
      storage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(capped));
      return;
    } catch {
      // Gracefully trim oldest items if browser storage quota is exceeded
      capped = capped.slice(0, Math.max(0, capped.length - 3));
    }
  }
  try {
    storage.setItem(HISTORY_STORAGE_KEY, '[]');
  } catch {
    // Ignore storage write errors in restricted browsing modes
  }
}

export function upsertSummaryHistory(
  entries: HistoryEntry[],
  input: UpsertSummaryHistoryInput
): { entries: HistoryEntry[]; entry: HistoryEntry } {
  const trimmedSource = input.sourceText.trim();
  const timestamp = input.now ?? new Date().toISOString();

  const existingIndex = entries.findIndex((item) => {
    if (input.id && item.id === input.id) return true;
    return (
      item.sourceText.trim() === trimmedSource &&
      item.perspective === input.perspective &&
      item.summaryLength === input.summaryLength
    );
  });

  const existing = existingIndex >= 0 ? entries[existingIndex] : null;
  const resolvedAnalysis =
    input.analysis !== undefined ? input.analysis : existing?.analysis ?? null;

  const entry: HistoryEntry = {
    id: existing?.id ?? input.id ?? createDocumentId(),
    title: deriveDocumentTitle(trimmedSource, resolvedAnalysis?.topics),
    sourceText: trimmedSource,
    summaryLength: input.summaryLength,
    perspective: input.perspective,
    summaryParagraphs: [...input.summaryParagraphs],
    summaryMeta: input.summaryMeta,
    wordsCount: input.wordsCount,
    charsCount: input.charsCount,
    readingMinutes: input.readingMinutes,
    analysis: resolvedAnalysis,
    createdAt: existing?.createdAt ?? timestamp,
    updatedAt: timestamp,
  };

  const remaining = entries.filter((item) => item.id !== entry.id);
  const nextEntries = [entry, ...remaining].slice(0, MAX_HISTORY_ITEMS);
  return { entries: nextEntries, entry };
}

export function attachAnalysisToHistory(
  entries: HistoryEntry[],
  activeDocumentId: string | null,
  analysis: DocumentAnalysis,
  perspective: Perspective,
  fallback: AttachAnalysisFallback,
  now?: string
): { entries: HistoryEntry[]; entry: HistoryEntry } {
  const trimmedSource = analysis.sourceText.trim();
  const timestamp = now ?? new Date().toISOString();

  let targetIndex = -1;
  if (activeDocumentId) {
    targetIndex = entries.findIndex(
      (item) => item.id === activeDocumentId && item.sourceText.trim() === trimmedSource
    );
  }
  if (targetIndex === -1) {
    targetIndex = entries.findIndex(
      (item) => item.sourceText.trim() === trimmedSource && item.perspective === perspective
    );
  }

  const existing = targetIndex >= 0 ? entries[targetIndex] : null;

  const entry: HistoryEntry = existing
    ? {
        ...existing,
        title: existing.title || deriveDocumentTitle(trimmedSource, analysis.topics),
        analysis,
        updatedAt: timestamp,
      }
    : {
        id: activeDocumentId ?? createDocumentId(),
        title: deriveDocumentTitle(trimmedSource, analysis.topics),
        sourceText: trimmedSource,
        summaryLength: fallback.summaryLength,
        perspective,
        summaryParagraphs: [],
        summaryMeta: '',
        wordsCount: fallback.wordsCount,
        charsCount: fallback.charsCount,
        readingMinutes: fallback.readingMinutes,
        analysis,
        createdAt: timestamp,
        updatedAt: timestamp,
      };

  const remaining = entries.filter((item) => item.id !== entry.id);
  const nextEntries = [entry, ...remaining].slice(0, MAX_HISTORY_ITEMS);
  return { entries: nextEntries, entry };
}

export function removeHistoryEntry(entries: HistoryEntry[], id: string): HistoryEntry[] {
  return entries.filter((item) => item.id !== id);
}

export function clearAllHistory(
  storage: Pick<StorageLike, 'removeItem'> | null = getDefaultStorage()
): HistoryEntry[] {
  if (storage) {
    try {
      storage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  return [];
}
