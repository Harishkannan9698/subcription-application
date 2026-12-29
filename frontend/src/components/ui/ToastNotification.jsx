import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

const TOAST_ICONS = {
  success: <CheckCircle2 size={18} color="#22C55E" aria-hidden="true" />,
  error: <XCircle size={18} color="#EF4444" aria-hidden="true" />,
  warning: <AlertTriangle size={18} color="#F59E0B" aria-hidden="true" />,
  info: <Info size={18} color="#3B82F6" aria-hidden="true" />,
};

export function ToastNotification({ toast, onDismiss }) {
  return (
    <div className={`toast toast--${toast.variant || 'info'}`} role="status">
      <span className="toast__icon">{TOAST_ICONS[toast.variant] || TOAST_ICONS.info}</span>
      <div className="toast__content">
        <div className="toast__title">{toast.title}</div>
        {toast.message ? <div className="toast__message">{toast.message}</div> : null}
      </div>
      <button
        type="button"
        className="toast__close"
        aria-label="Dismiss notification"
        onClick={() => onDismiss(toast.id)}
      >
        <X size={15} aria-hidden="true" />
      </button>
    </div>
  );
}

export function ToastContainer({ toasts, onDismiss }) {
  if (!toasts.length) return null;

  return (
    <div className="toast-container" aria-live="polite" aria-label="Notifications">
      {toasts.map((toast) => (
        <ToastNotification key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

