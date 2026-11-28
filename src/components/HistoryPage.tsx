import { useMemo, useState, type CSSProperties } from 'react';
import {
  FileSearch,
  FileText,
  GraduationCap,
  History,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { AppPage, HistoryEntry } from '../types/workspace';
import { isValidQuizItem } from '../utils/quiz';
import { BrieflyLogoMark } from './BrieflyLogo';

interface HistoryPageProps {
  entries: HistoryEntry[];
  activeDocumentId: string | null;
  onOpenEntry: (entry: HistoryEntry, targetPage: AppPage) => void;
  onDeleteEntry: (id: string) => void;
  onClearHistory: () => void;
  onGoToSummarizer: () => void;
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function formatTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Saved recently';
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

export function HistoryPage({
  entries,
  activeDocumentId,
  onOpenEntry,
  onDeleteEntry,
  onClearHistory,
  onGoToSummarizer,
}: HistoryPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmingClear, setConfirmingClear] = useState(false);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter((entry) => {
      const inTitle = entry.title.toLowerCase().includes(q);
      const inSource = entry.sourceText.toLowerCase().includes(q);
      const inSummary = entry.summaryParagraphs.some((p) => p.toLowerCase().includes(q));
      const inTopics = entry.analysis?.topics.some((t) => t.toLowerCase().includes(q)) ?? false;
      return inTitle || inSource || inSummary || inTopics;
    });
  }, [entries, searchQuery]);

  const handleConfirmClear = () => {
    setConfirmingClear(false);
    setSearchQuery('');
    onClearHistory();
  };

  return (
    <div className="bg-slate-50/40 min-h-[calc(100vh-4rem)]">
      {/* Page Header */}
      <section className="bg-white border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-4">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="flex flex-col gap-1.5 max-w-3xl min-w-0">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <span>Workspace</span>
                <span aria-hidden="true">/</span>
                <span className="text-violet-700 font-semibold">History</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
                Document History
              </h1>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Reopen previously generated summaries, evidence-backed analyses, and study sessions
                saved locally in your browser.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {entries.length > 0 && (
                <>
                  {confirmingClear ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-slate-600 whitespace-nowrap">
                        Clear all {entries.length} items?
                      </span>
                      <button
                        type="button"
                        onClick={handleConfirmClear}
                        className="briefly-btn-press inline-flex items-center gap-1 px-3 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Confirm Clear
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingClear(false)}
                        className="briefly-btn-press inline-flex items-center gap-1 px-3 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmingClear(true)}
                      className="briefly-btn-press inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] sm:min-h-[40px] rounded-lg border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-red-700 hover:border-red-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Clear History</span>
                    </button>
                  )}
                </>
              )}

              <button
                type="button"
                onClick={onGoToSummarizer}
                className="briefly-btn-press inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] sm:min-h-[40px] rounded-lg bg-violet-700 text-white text-xs sm:text-sm font-semibold shadow-xs hover:bg-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>New Summary</span>
              </button>
            </div>
          </div>

          {entries.length > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <div className="relative flex-1 max-w-md">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by title, topic, or summary text..."
                  aria-label="Filter saved documents"
                  className="w-full pl-9 pr-10 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg border border-slate-200 bg-slate-50/70 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-violet-600 focus:outline-none focus:ring-2 focus:ring-violet-600/15 transition-[border-color,background-color,box-shadow] duration-200"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              <span className="font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                Showing {filteredEntries.length} of {entries.length}{' '}
                {entries.length === 1 ? 'document' : 'documents'}
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {entries.length === 0 ? (
          <section className="briefly-fade-up rounded-xl border border-slate-200 bg-white p-6 sm:p-12 flex flex-col items-center text-center gap-4">
            <BrieflyLogoMark size="lg" animated />

            <div className="flex flex-col gap-1.5 max-w-lg">
              <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">
                No saved documents yet
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Every summary and analysis you generate is automatically stored here with its
                original source text, insights, actions, and study tools so you can return to it
                instantly.
              </p>
            </div>

            <button
              type="button"
              onClick={onGoToSummarizer}
              className="briefly-btn-press mt-1 inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] sm:min-h-[42px] rounded-lg bg-violet-700 text-white text-sm font-semibold shadow-xs hover:bg-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>Create Your First Summary</span>
            </button>
          </section>
        ) : filteredEntries.length === 0 ? (
          <section className="briefly-fade-up rounded-xl border border-slate-200 bg-white p-6 sm:p-10 flex flex-col items-center text-center gap-3">
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
              No matching documents found
            </h2>
            <p className="text-sm text-slate-600 max-w-md break-words">
              No saved documents matched &ldquo;{searchQuery}&rdquo;. Try another keyword or clear
              your filter.
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="briefly-btn-press mt-1 inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 cursor-pointer"
            >
              Clear Search
            </button>
          </section>
        ) : (
          <div className="flex flex-col gap-4">
            {filteredEntries.map((entry, idx) => {
              const isActive = entry.id === activeDocumentId;
              const previewText =
                entry.summaryParagraphs.length > 0
                  ? entry.summaryParagraphs.join(' ')
                  : entry.sourceText;
              const insightsCount = entry.analysis?.insights.length ?? 0;
              const actionsCount = entry.analysis
                ? entry.analysis.actions.tasks.length +
                  entry.analysis.actions.decisions.length +
                  entry.analysis.actions.recommendations.length
                : 0;
              const quizCount = entry.analysis
                ? entry.analysis.study.quiz.filter(isValidQuizItem).length
                : 0;

              return (
                <article
                  key={entry.id}
                  style={{ '--stagger-index': Math.min(idx, 6) } as CSSProperties}
                  className={`briefly-fade-up briefly-card-hover rounded-xl border bg-white p-4 sm:p-6 min-w-0 flex flex-col gap-3.5 ${
                    isActive
                      ? 'border-violet-400 ring-1 ring-violet-600/15'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {/* Row 1: Title & Delete */}
                  <div className="flex items-start justify-between gap-3 sm:gap-4">
                    <div className="flex flex-col gap-1 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 font-mono tabular-nums">
                        <span>{formatTimestamp(entry.updatedAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-sans">{capitalize(entry.perspective)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-sans">{capitalize(entry.summaryLength)}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {entry.wordsCount.toLocaleString()}{' '}
                          {entry.wordsCount === 1 ? 'word' : 'words'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          ~{entry.readingMinutes} {entry.readingMinutes === 1 ? 'min' : 'mins'} read
                        </span>
                        {isActive && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-sans font-semibold text-violet-700">
                              Currently open
                            </span>
                          </>
                        )}
                      </div>

                      <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 leading-snug break-words [overflow-wrap:anywhere]">
                        {entry.title}
                      </h2>
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteEntry(entry.id)}
                      aria-label={`Delete ${entry.title}`}
                      className="briefly-btn-press inline-flex items-center justify-center w-11 h-11 sm:w-9 sm:h-9 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Row 2: Summary Preview */}
                  <p className="text-sm text-slate-600 leading-relaxed line-clamp-2 max-w-4xl break-words [overflow-wrap:anywhere]">
                    {previewText}
                  </p>

                  {/* Row 3: Topics, Analysis Status & Actions */}
                  <div className="pt-3 border-t border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 min-w-0">
                      {entry.analysis && entry.analysis.topics.length > 0 && (
                        <>
                          <span className="font-semibold text-violet-700 break-words">
                            {entry.analysis.topics.join(' · ')}
                          </span>
                          <span aria-hidden="true">/</span>
                        </>
                      )}

                      {entry.analysis ? (
                        <span className="font-mono tabular-nums text-slate-600">
                          {insightsCount} {insightsCount === 1 ? 'insight' : 'insights'} ·{' '}
                          {actionsCount} {actionsCount === 1 ? 'action' : 'actions'} · {quizCount}{' '}
                          quiz {quizCount === 1 ? 'question' : 'questions'}
                        </span>
                      ) : (
                        <span className="text-slate-500">
                          Summary saved · Analysis not yet generated
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenEntry(entry, 'summarizer')}
                        className="briefly-btn-press flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[44px] sm:min-h-[36px] rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                        <span>Open Summary</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenEntry(entry, 'analysis')}
                        className="briefly-btn-press flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[44px] sm:min-h-[36px] rounded-lg border border-violet-200 bg-violet-50/70 text-xs font-semibold text-violet-700 hover:bg-violet-100/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <FileSearch className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>View Analysis</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenEntry(entry, 'study')}
                        className="briefly-btn-press flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[44px] sm:min-h-[36px] rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <GraduationCap className="w-3.5 h-3.5 text-violet-700" aria-hidden="true" />
                        <span>Study Mode</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
