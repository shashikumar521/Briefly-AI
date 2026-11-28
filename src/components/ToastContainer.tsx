import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastVariant = 'success' | 'error' | 'info';

export interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
}

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Notifications"
      className="fixed bottom-20 left-4 right-4 sm:left-auto sm:right-5 sm:bottom-20 z-50 flex flex-col items-stretch sm:items-end gap-2 pointer-events-none"
    >
      {toasts.map((toast) => {
        const isError = toast.variant === 'error';
        const isSuccess = toast.variant === 'success';

        return (
          <div
            key={toast.id}
            role={isError ? 'alert' : 'status'}
            className={`briefly-toast-enter pointer-events-auto w-full sm:w-auto sm:max-w-sm rounded-lg border px-3.5 py-2.5 shadow-lg shadow-slate-900/10 backdrop-blur-sm flex items-center gap-2.5 ${
              isError
                ? 'bg-red-50/95 border-red-200 text-red-900'
                : isSuccess
                  ? 'bg-slate-900/95 border-slate-800 text-white'
                  : 'bg-white/95 border-slate-200 text-slate-900'
            }`}
          >
            {isError ? (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
            ) : isSuccess ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            ) : (
              <Info className="w-4 h-4 text-violet-700 shrink-0" aria-hidden="true" />
            )}

            <span className="text-xs sm:text-sm font-medium leading-snug flex-1 min-w-0 break-words">
              {toast.message}
            </span>

            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className={`inline-flex items-center justify-center w-9 h-9 sm:w-7 sm:h-7 rounded-md transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                isSuccess
                  ? 'text-slate-300 hover:text-white hover:bg-slate-800'
                  : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200/60'
              }`}
            >
              <X className="w-4 h-4 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
