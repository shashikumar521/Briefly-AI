import type { PreviewState } from '../types/workspace';

export interface DeveloperStatePreviewProps {
  activePreviewState: PreviewState;
  onSelectPreviewState: (state: PreviewState) => void;
}

const PREVIEW_STATES: readonly { id: PreviewState; label: string }[] = [
  { id: 'empty', label: 'Empty' },
  { id: 'validation', label: 'Validation' },
  { id: 'loading', label: 'Loading' },
  { id: 'streaming', label: 'Streaming' },
  { id: 'success', label: 'Success' },
  { id: 'error', label: 'API Error' },
  { id: 'ratelimit', label: 'Rate Limit' },
];

export function isDeveloperPreviewEnabled(env: {
  DEV?: boolean;
  MODE?: string;
}): boolean {
  return Boolean(env.DEV || env.MODE === 'development');
}

export function DeveloperStatePreview({
  activePreviewState,
  onSelectPreviewState,
}: DeveloperStatePreviewProps) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/90 px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2">
      <span className="text-xs font-semibold text-slate-600">Developer State Preview</span>
      <div
        className="flex flex-wrap items-center gap-1"
        role="group"
        aria-label="Preview workspace states"
      >
        {PREVIEW_STATES.map((item) => {
          const isActive = activePreviewState === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectPreviewState(item.id)}
              aria-pressed={isActive}
              className={`briefly-btn-press px-2.5 py-1.5 sm:py-1 min-h-[36px] sm:min-h-0 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
