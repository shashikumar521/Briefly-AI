import { useState } from 'react';
import { Check, CheckSquare, Copy, Lightbulb, Scale } from 'lucide-react';
import type { ActionableData } from '../types/workspace';

interface ActionableIntelligenceProps {
  actions: ActionableData;
}

export function ActionableIntelligence({ actions }: ActionableIntelligenceProps) {
  const [copiedKey, setCopiedKey] = useState<'all' | 'tasks' | 'decisions' | 'recommendations' | null>(
    null
  );

  const copyText = (text: string, key: 'all' | 'tasks' | 'decisions' | 'recommendations') => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1500);
  };

  const hasAnyActions =
    actions.tasks.length > 0 ||
    actions.decisions.length > 0 ||
    actions.recommendations.length > 0;

  const handleCopyAll = () => {
    if (!hasAnyActions) return;
    const sections = [
      actions.tasks.length > 0 ? `Tasks: ${actions.tasks.join('; ')}` : '',
      actions.decisions.length > 0 ? `Decisions: ${actions.decisions.join('; ')}` : '',
      actions.recommendations.length > 0
        ? `Recommendations: ${actions.recommendations.join('; ')}`
        : '',
    ].filter(Boolean);
    copyText(sections.join('\n'), 'all');
  };

  return (
    <div id="actionable-intelligence" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs sm:text-sm text-slate-600">
          Tasks, key decisions, and strategic recommendations extracted from your source text.
        </p>

        <button
          type="button"
          onClick={handleCopyAll}
          disabled={!hasAnyActions}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copiedKey === 'all' ? (
            <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
          ) : (
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>{copiedKey === 'all' ? 'Copied All' : 'Copy All Actions'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
        {/* Tasks */}
        <article className="flex flex-col gap-3 p-4 rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-violet-700 shrink-0" aria-hidden="true" />
              <h3 className="font-display text-sm font-semibold text-slate-900">Tasks</h3>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                ({actions.tasks.length})
              </span>
            </div>
            <button
              type="button"
              disabled={actions.tasks.length === 0}
              onClick={() => copyText(`Tasks: ${actions.tasks.join('; ')}`, 'tasks')}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-slate-600 disabled:opacity-40 disabled:cursor-not-allowed hover:text-slate-900 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 transition-colors cursor-pointer"
            >
              {copiedKey === 'tasks' ? (
                <Check className="w-3 h-3 text-emerald-700" aria-hidden="true" />
              ) : (
                <Copy className="w-3 h-3" aria-hidden="true" />
              )}
              <span>{copiedKey === 'tasks' ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          {actions.tasks.length === 0 ? (
            <p className="text-xs sm:text-sm text-slate-500">
              No specific tasks identified in this text.
            </p>
          ) : (
            <ul className="flex flex-col gap-2 text-sm text-slate-700 leading-relaxed">
              {actions.tasks.map((task, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-violet-700 font-semibold mt-0.5" aria-hidden="true">
                    •
                  </span>
                  <span>{task}</span>
                </li>
              ))}
            </ul>
          )}
        </article>

        {/* Decisions */}
        <article className="flex flex-col gap-3 p-4 rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Scale className="w-4 h-4 text-slate-700 shrink-0" aria-hidden="true" />
              <h3 className="font-display text-sm font-semibold text-slate-900">Decisions</h3>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                ({actions.decisions.length})
              </span>
            </div>
            <button
              type="button"
              disabled={actions.decisions.length === 0}
              onClick={() => copyText(`Decisions: ${actions.decisions.join('; ')}`, 'decisions')}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-slate-600 disabled:opacity-40 disabled:cursor-not-allowed hover:text-slate-900 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 transition-colors cursor-pointer"
            >
              {copiedKey === 'decisions' ? (
                <Check className="w-3 h-3 text-emerald-700" aria-hidden="true" />
              ) : (
                <Copy className="w-3 h-3" aria-hidden="true" />
              )}
              <span>{copiedKey === 'decisions' ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          {actions.decisions.length === 0 ? (
            <p className="text-xs sm:text-sm text-slate-500">
              No key decisions identified in this text.
            </p>
          ) : (
            <ul className="flex flex-col gap-2 text-sm text-slate-700 leading-relaxed">
              {actions.decisions.map((decision, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-slate-500 font-semibold mt-0.5" aria-hidden="true">
                    •
                  </span>
                  <span>{decision}</span>
                </li>
              ))}
            </ul>
          )}
        </article>

        {/* Recommendations */}
        <article className="flex flex-col gap-3 p-4 rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Recommendations
              </h3>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                ({actions.recommendations.length})
              </span>
            </div>
            <button
              type="button"
              disabled={actions.recommendations.length === 0}
              onClick={() =>
                copyText(
                  `Recommendations: ${actions.recommendations.join('; ')}`,
                  'recommendations'
                )
              }
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-slate-600 disabled:opacity-40 disabled:cursor-not-allowed hover:text-slate-900 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 transition-colors cursor-pointer"
            >
              {copiedKey === 'recommendations' ? (
                <Check className="w-3 h-3 text-emerald-700" aria-hidden="true" />
              ) : (
                <Copy className="w-3 h-3" aria-hidden="true" />
              )}
              <span>{copiedKey === 'recommendations' ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          {actions.recommendations.length === 0 ? (
            <p className="text-xs sm:text-sm text-slate-500">
              No recommendations identified in this text.
            </p>
          ) : (
            <ul className="flex flex-col gap-2 text-sm text-slate-700 leading-relaxed">
              {actions.recommendations.map((rec, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-emerald-700 font-semibold mt-0.5" aria-hidden="true">
                    •
                  </span>
                  <span>{rec}</span>
                </li>
              ))}
            </ul>
          )}
        </article>
      </div>
    </div>
  );
}
