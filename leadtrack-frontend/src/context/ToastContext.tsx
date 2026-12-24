import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X, AlertTriangle } from 'lucide-react';
import { generateId } from '../utils/formatters';

type ToastKind = 'success' | 'error' | 'info' | 'warning';

interface ToastItem {
  id: string;
  message: string;
  kind: ToastKind;
}

interface ToastContextValue {
  showToast: (message: string, kind?: ToastKind) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, kind: ToastKind = 'info') => {
      const id = generateId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, message, kind }]);
      window.setTimeout(() => dismiss(id), 4200);
    },
    [dismiss]
  );

  const iconFor = (kind: ToastKind) => {
    switch (kind) {
      case 'success':
        return <CheckCircle2 className="w-4 h-4 text-status-success shrink-0" />;
      case 'error':
        return <AlertCircle className="w-4 h-4 text-status-danger shrink-0" />;
      case 'warning':
        return <AlertTriangle className="w-4 h-4 text-status-warning shrink-0" />;
      default:
        return <Info className="w-4 h-4 text-brand-primary shrink-0" />;
    }
  };

  const borderFor = (kind: ToastKind) => {
    switch (kind) {
      case 'success':
        return 'border-l-4 border-l-status-success';
      case 'error':
        return 'border-l-4 border-l-status-danger';
      case 'warning':
        return 'border-l-4 border-l-status-warning';
      default:
        return 'border-l-4 border-l-brand-primary';
    }
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        className="fixed top-4 right-4 z-[90] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-2.5 bg-white border border-slate-200 rounded-lg shadow-elevated px-3.5 py-3 text-sm text-ink-main ${borderFor(
              t.kind
            )}`}
          >
            {iconFor(t.kind)}
            <p className="flex-1 leading-snug">{t.message}</p>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              className="text-ink-muted hover:text-ink-main p-0.5"
              aria-label="Close notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
