import { Clock, FileText, Hash, Tag } from 'lucide-react';

interface DocumentIntelligenceProps {
  words: number;
  chars: number;
  readingMinutes: number;
  topics: string[];
  isAnalyzing?: boolean;
}

export function DocumentIntelligence({
  words,
  chars,
  readingMinutes,
  topics,
  isAnalyzing = false,
}: DocumentIntelligenceProps) {
  return (
    <div
      id="document-intelligence"
      className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-b border-slate-200 bg-slate-50/70"
    >
      <div className="p-4 flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
          <span>Word Count</span>
          <FileText className="w-3.5 h-3.5 text-violet-700 shrink-0" aria-hidden="true" />
        </div>
        <p className="font-display text-xl font-bold text-slate-900 tabular-nums">
          {words.toLocaleString()}
        </p>
      </div>

      <div className="p-4 flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
          <span>Character Count</span>
          <Hash className="w-3.5 h-3.5 text-violet-700 shrink-0" aria-hidden="true" />
        </div>
        <p className="font-display text-xl font-bold text-slate-900 tabular-nums">
          {chars.toLocaleString()}
        </p>
      </div>

      <div className="p-4 flex flex-col gap-1 border-t lg:border-t-0 border-slate-200">
        <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
          <span>Reading Time</span>
          <Clock className="w-3.5 h-3.5 text-violet-700 shrink-0" aria-hidden="true" />
        </div>
        <p className="font-display text-xl font-bold text-slate-900 tabular-nums">
          {readingMinutes} {readingMinutes === 1 ? 'min' : 'mins'}
        </p>
      </div>

      <div className="p-4 flex flex-col gap-1.5 border-t lg:border-t-0 border-slate-200">
        <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
          <span>Key Topics</span>
          <Tag className="w-3.5 h-3.5 text-violet-700 shrink-0" aria-hidden="true" />
        </div>

        {isAnalyzing ? (
          <div className="flex items-center gap-1.5 pt-1" aria-label="Extracting topics">
            <div className="h-4 w-20 rounded bg-slate-200" />
            <div className="h-4 w-16 rounded bg-slate-200" />
          </div>
        ) : topics.length === 0 ? (
          <p className="text-xs text-slate-500 pt-0.5">No topics extracted</p>
        ) : (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-slate-800">
            {topics.map((topic, idx) => (
              <span key={`${topic}-${idx}`} className="inline-flex items-center gap-2">
                {idx > 0 && (
                  <span className="text-slate-300 font-normal" aria-hidden="true">
                    ·
                  </span>
                )}
                <span className={idx === 0 ? 'text-violet-700' : 'text-slate-800'}>{topic}</span>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
