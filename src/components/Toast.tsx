import React, { useEffect } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useI18n } from '../lib/i18n';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface ToastProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const Toast: React.FC<ToastProps> = React.memo(({ toasts, onDismiss }) => {
  return (
    <div
      role="region"
      aria-live="polite"
      aria-atomic="false"
      aria-label="Notifications"
      className="fixed top-4 right-3 sm:right-4 left-3 sm:left-auto z-50 flex flex-col gap-2 sm:max-w-sm sm:w-full pointer-events-none"
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
});

Toast.displayName = 'Toast';

const ToastItem: React.FC<{
  toast: ToastMessage;
  onDismiss: (id: string) => void;
}> = React.memo(({ toast, onDismiss }) => {
  const { t } = useI18n();

  useEffect(() => {
    const timer = setTimeout(() => {
      onDismiss(toast.id);
    }, 4000);
    return () => clearTimeout(timer);
  }, [toast.id, onDismiss]);

  return (
    <div
      role={toast.type === 'error' ? 'alert' : 'status'}
      className={`pointer-events-auto p-4 rounded-2xl shadow-xl border flex items-center justify-between gap-3 transform transition-all duration-300 animate-slide-in ${
        toast.type === 'success'
          ? 'bg-emerald-600 dark:bg-emerald-700 text-white border-emerald-500 dark:border-emerald-600 shadow-emerald-500/20'
          : toast.type === 'error'
          ? 'bg-rose-600 dark:bg-rose-700 text-white border-rose-500 dark:border-rose-600 shadow-rose-500/20'
          : 'bg-indigo-600 dark:bg-indigo-700 text-white border-indigo-500 dark:border-indigo-600 shadow-indigo-500/20'
      }`}
    >
      <div className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold">
        {toast.type === 'success' && <CheckCircle2 className="w-5 h-5 flex-shrink-0" aria-hidden="true" />}
        {toast.type === 'error' && <AlertCircle className="w-5 h-5 flex-shrink-0" aria-hidden="true" />}
        {toast.type === 'info' && <Info className="w-5 h-5 flex-shrink-0" aria-hidden="true" />}
        <span>{toast.text}</span>
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label={t('common.close')}
        className="p-1 hover:bg-white/20 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
});

ToastItem.displayName = 'ToastItem';
