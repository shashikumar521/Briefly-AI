import { useState, type CSSProperties } from 'react';
import { Check, CheckSquare, Copy, Lightbulb, Scale } from 'lucide-react';
import type { ActionableData } from '../types/workspace';
import { copyTextToClipboard } from '../utils/clipboard';

interface ActionableIntelligenceProps {
  actions: ActionableData;
  onCopied?: (label: string) => void;
}

function parseGroundedItem(text: string): {
  label: string | null;
  tone: 'inferred' | 'explicit' | 'direct' | 'plain';
  body: string;
} {
  const inferred = text.match(/^AI-inferred:\s*(.+)$/i);
  if (inferred) {
    return { label: 'AI-inferred', tone: 'inferred', body: inferred[1].trim() };
  }
  const explicit = text.match(/^Explicit:\s*(.+)$/i);
  if (explicit) {
    return { label: 'Explicit', tone: 'explicit', body: explicit[1].trim() };
  }
  const direct = text.match(/^Direct:\s*(.+)$/i);
  if (direct) {
    return { label: 'Direct', tone: 'direct', body: direct[1].trim() };
  }
  return { label: null, tone: 'plain', body: text };
}

function renderGroundedText(text: string) {
  const parsed = parseGroundedItem(text);
  if (!parsed.label) return <span className="min-w-0 break-words">{parsed.body}</span>;
  const labelColor =
    parsed.tone === 'inferred'
      ? 'text-amber-700'
      : parsed.tone === 'direct'
        ? 'text-emerald-700'
        : 'text-violet-700';
  return (
    <span className="min-w-0 break-words">
      <span className={`font-semibold mr-1.5 ${labelColor}`}>{parsed.label}:</span>
      {parsed.body}
    </span>
  );
}

export function ActionableIntelligence({ actions, onCopied }: ActionableIntelligenceProps) {
  const [copiedKey, setCopiedKey] = useState<'all' | 'tasks' | 'decisions' | 'recommendations' | null>(
    null
  );

  const copyText = async (
    text: string,
    key: 'all' | 'tasks' | 'decisions' | 'recommendations'
  ) => {
    const ok = await copyTextToClipboard(text);
    if (!ok) return;
    setCopiedKey(key);
    const labelMap: Record<typeof key, string> = {
      all: 'All actionable items copied to clipboard',
      tasks: 'Action items copied to clipboard',
      decisions: 'Important decisions copied to clipboard',
      recommendations: 'Recommendations copied to clipboard',
    };
    onCopied?.(labelMap[key]);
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

  const stagger = (index: number): CSSProperties =>
    ({ '--stagger-index': index }) as CSSProperties;

  return (
    <div id="actionable-intelligence" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs sm:text-sm text-slate-600">
          Explicit vs. AI-inferred actions, source-confirmed decisions, and evidence-grounded recommendations extracted from your source text.
        </p>

        <button
          type="button"
          onClick={handleCopyAll}
          disabled={!hasAnyActions}
          className={`briefly-btn-press inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 min-h-[44px] sm:min-h-[34px] rounded-lg border text-xs font-semibold disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 whitespace-nowrap shrink-0 cursor-pointer ${
            copiedKey === 'all'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900'
          }`}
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
        <article
          style={stagger(0)}
          className="briefly-fade-up briefly-card-hover min-w-0 flex flex-col gap-3 p-4 rounded-lg border border-slate-200 bg-white"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div className="flex items-center gap-2 min-w-0">
              <CheckSquare className="w-4 h-4 text-violet-700 shrink-0" aria-hidden="true" />
              <h3 className="font-display text-sm font-semibold text-slate-900">Action Items</h3>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                ({actions.tasks.length})
              </span>
            </div>
            <button
              type="button"
              disabled={actions.tasks.length === 0}
              onClick={() => copyText(`Action Items: ${actions.tasks.join('; ')}`, 'tasks')}
              className={`briefly-btn-press inline-flex items-center gap-1 px-2.5 sm:px-2 py-2 sm:py-1 min-h-[40px] sm:min-h-0 rounded-md text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 cursor-pointer ${
                copiedKey === 'tasks'
                  ? 'text-emerald-700 bg-emerald-50'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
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
                  <span className="text-violet-700 font-semibold mt-0.5 shrink-0" aria-hidden="true">
                    •
                  </span>
                  {renderGroundedText(task)}
                </li>
              ))}
            </ul>
          )}
        </article>

        {/* Decisions */}
        <article
          style={stagger(1)}
          className="briefly-fade-up briefly-card-hover min-w-0 flex flex-col gap-3 p-4 rounded-lg border border-slate-200 bg-white"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div className="flex items-center gap-2 min-w-0">
              <Scale className="w-4 h-4 text-slate-700 shrink-0" aria-hidden="true" />
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Important Decisions
              </h3>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                ({actions.decisions.length})
              </span>
            </div>
            <button
              type="button"
              disabled={actions.decisions.length === 0}
              onClick={() =>
                copyText(`Important Decisions: ${actions.decisions.join('; ')}`, 'decisions')
              }
              className={`briefly-btn-press inline-flex items-center gap-1 px-2.5 sm:px-2 py-2 sm:py-1 min-h-[40px] sm:min-h-0 rounded-md text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 cursor-pointer ${
                copiedKey === 'decisions'
                  ? 'text-emerald-700 bg-emerald-50'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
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
                  <span className="text-slate-500 font-semibold mt-0.5 shrink-0" aria-hidden="true">
                    •
                  </span>
                  <span className="min-w-0 break-words">{decision}</span>
                </li>
              ))}
            </ul>
          )}
        </article>

        {/* Recommendations */}
        <article
          style={stagger(2)}
          className="briefly-fade-up briefly-card-hover min-w-0 flex flex-col gap-3 p-4 rounded-lg border border-slate-200 bg-white"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div className="flex items-center gap-2 min-w-0">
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
              className={`briefly-btn-press inline-flex items-center gap-1 px-2.5 sm:px-2 py-2 sm:py-1 min-h-[40px] sm:min-h-0 rounded-md text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 cursor-pointer ${
                copiedKey === 'recommendations'
                  ? 'text-emerald-700 bg-emerald-50'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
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
                  <span className="text-emerald-700 font-semibold mt-0.5 shrink-0" aria-hidden="true">
                    •
                  </span>
                  {renderGroundedText(rec)}
                </li>
              ))}
            </ul>
          )}
        </article>
      </div>
    </div>
  );
}
