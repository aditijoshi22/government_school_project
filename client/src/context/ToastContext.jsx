import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { CheckCircle2, AlertCircle, X, Flame, Cloud } from 'lucide-react';

const ToastContext = createContext();

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(({ title, message, type = 'firebase', duration = 4500 }) => {
    const id = Date.now() + Math.random().toString(36).substring(7);
    const newToast = { id, title, message, type, duration };

    setToasts((prev) => [...prev, newToast]);

    if (duration > 0) {
      setTimeout(() => {
        removeToast(id);
      }, duration);
    }
    return id;
  }, [removeToast]);

  const showFirebaseSync = useCallback((message, title = 'Firebase Cloud Synced') => {
    return showToast({
      title,
      message,
      type: 'firebase',
      duration: 5000
    });
  }, [showToast]);

  const showSuccess = useCallback((message, title = 'Success') => {
    return showToast({
      title,
      message,
      type: 'success',
      duration: 4000
    });
  }, [showToast]);

  const showError = useCallback((message, title = 'Error') => {
    return showToast({
      title,
      message,
      type: 'error',
      duration: 5000
    });
  }, [showToast]);

  // Bind to window for global access and seamless replacement of alert()
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.__showToast = showToast;
      window.__showFirebaseSync = showFirebaseSync;
      window.__showError = showError;
      
      // Upgrade window.alert to clean toast
      window.alert = (msg) => {
        if (!msg) return;
        const str = String(msg);
        if (str.toLowerCase().includes('firebase') || str.toLowerCase().includes('synced')) {
          showFirebaseSync(str);
        } else if (str.toLowerCase().includes('failed') || str.toLowerCase().includes('error')) {
          showError(str);
        } else {
          showFirebaseSync(str, 'Notification');
        }
      };
    }
  }, [showToast, showFirebaseSync, showError]);

  return (
    <ToastContext.Provider value={{ showToast, showFirebaseSync, showSuccess, showError, removeToast }}>
      {children}
      {/* Toast Floating Notification Container */}
      <div 
        aria-live="polite"
        className="fixed bottom-5 right-5 z-[9999] flex flex-col gap-3 max-w-md w-full pointer-events-none px-4 sm:px-0"
      >
        {toasts.map((toast) => {
          const isFirebase = toast.type === 'firebase';
          const isError = toast.type === 'error';

          return (
            <div
              key={toast.id}
              className={`pointer-events-auto transform transition-all duration-300 ease-out shadow-2xl rounded-2xl border p-4 flex items-start gap-3 backdrop-blur-md ${
                isFirebase
                  ? 'bg-gradient-to-r from-amber-950/90 via-slate-900/95 to-slate-900/95 border-amber-500/40 text-amber-50'
                  : isError
                  ? 'bg-rose-950/95 border-rose-500/40 text-rose-50'
                  : 'bg-emerald-950/95 border-emerald-500/40 text-emerald-50'
              }`}
              style={{
                animation: 'slideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1)'
              }}
            >
              {/* Left Icon Badge */}
              <div
                className={`p-2 rounded-xl flex items-center justify-center shrink-0 ${
                  isFirebase
                    ? 'bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-lg shadow-orange-500/30'
                    : isError
                    ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/30'
                    : 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/30'
                }`}
              >
                {isFirebase ? (
                  <Flame className="w-5 h-5 animate-pulse" />
                ) : isError ? (
                  <AlertCircle className="w-5 h-5" />
                ) : (
                  <CheckCircle2 className="w-5 h-5" />
                )}
              </div>

              {/* Content */}
              <div className="flex-1 pt-0.5">
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-semibold tracking-wide flex items-center gap-1.5">
                    {toast.title}
                    {isFirebase && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-full">
                        <Cloud className="w-3 h-3" /> Live
                      </span>
                    )}
                  </h4>
                </div>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  {toast.message}
                </p>
              </div>

              {/* Dismiss button */}
              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors shrink-0"
                aria-label="Close notification"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};

export default ToastContext;

