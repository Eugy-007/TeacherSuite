import React, { createContext, useContext, useState, useCallback } from 'react';
import { Bell, CheckCircle, AlertCircle, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: string;
  title?: string;
  message: string;
  type: ToastType;
  duration?: number;
}

interface ToastContextType {
  showToast: (message: Omit<ToastMessage, 'id'>) => void;
  showSuccess: (message: string, title?: string) => void;
  showError: (message: string, title?: string) => void;
  showInfo: (message: string, title?: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within a GlobalToastProvider');
  return context;
};

const ToastItem: React.FC<{ toast: ToastMessage; onRemove: (id: string) => void }> = ({ toast, onRemove }) => {
  const [isClosing, setIsClosing] = useState(false);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      handleClose();
    }, toast.duration || 5000);
    return () => clearTimeout(timer);
  }, [toast.duration]);

  const handleClose = () => {
    setIsClosing(true);
    setTimeout(() => onRemove(toast.id), 300);
  };

  const icons = {
    success: <CheckCircle size={20} className="text-emerald-500" />,
    error: <AlertCircle size={20} className="text-rose-500" />,
    info: <Bell size={20} className="text-indigo-500" />
  };

  const bgColors = {
    success: 'bg-emerald-500/10 dark:bg-emerald-500/20',
    error: 'bg-rose-500/10 dark:bg-rose-500/20',
    info: 'bg-indigo-500/10 dark:bg-indigo-500/20'
  };

  return (
    <div className={`pointer-events-auto flex items-center gap-3 w-full bg-white/90 dark:bg-[#1A1825]/90 backdrop-blur-xl border border-slate-200/50 dark:border-slate-700/50 shadow-2xl rounded-2xl p-4 transition-all duration-300 ease-out origin-top ${
      isClosing ? 'opacity-0 -translate-y-4 scale-95' : 'opacity-100 translate-y-0 scale-100 animate-fade-in-up'
    }`}>
      <div className={`flex-shrink-0 flex items-center justify-center w-10 h-10 rounded-full ${bgColors[toast.type]}`}>
        {icons[toast.type]}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
          {toast.title || (toast.type.charAt(0).toUpperCase() + toast.type.slice(1))}
        </p>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {toast.message}
        </p>
      </div>
      <button 
        onClick={handleClose}
        className="flex-shrink-0 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors"
      >
        <X size={16} />
      </button>
    </div>
  );
};

export const GlobalToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback((message: Omit<ToastMessage, 'id'>) => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => {
      const newToasts = [...prev, { ...message, id }];
      return newToasts.slice(-4); // Keep only the 4 most recent toasts
    });
  }, []);

  const showSuccess = useCallback((message: string, title?: string) => {
    showToast({ type: 'success', message, title });
  }, [showToast]);

  const showError = useCallback((message: string, title?: string) => {
    showToast({ type: 'error', message, title });
  }, [showToast]);

  const showInfo = useCallback((message: string, title?: string) => {
    showToast({ type: 'info', message, title });
  }, [showToast]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ showToast, showSuccess, showError, showInfo }}>
      {children}
      <div className="fixed top-8 left-1/2 -translate-x-1/2 z-[150] px-4 w-full max-w-sm pointer-events-none flex flex-col gap-3 items-center">
        {toasts.map(toast => (
          <ToastItem key={toast.id} toast={toast} onRemove={removeToast} />
        ))}
      </div>
    </ToastContext.Provider>
  );
};
