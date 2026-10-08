import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import { AlertCircle, HelpCircle, CheckCircle } from 'lucide-react';

export type DialogType = 'confirm' | 'prompt' | 'alert';

interface DialogConfig {
  id: string;
  type: DialogType;
  title: string;
  message: string;
  defaultValue?: string;
  onConfirm: (value?: string) => void;
  onCancel: () => void;
  confirmText?: string;
  cancelText?: string;
}

interface DialogContextType {
  confirm: (message: string, title?: string, options?: { confirmText?: string, cancelText?: string }) => Promise<boolean>;
  prompt: (message: string, title?: string, defaultValue?: string, options?: { confirmText?: string, cancelText?: string }) => Promise<string | null>;
  alert: (message: string, title?: string, options?: { confirmText?: string }) => Promise<void>;
}

const DialogContext = createContext<DialogContextType | undefined>(undefined);

export const useDialog = () => {
  const context = useContext(DialogContext);
  if (!context) throw new Error('useDialog must be used within a GlobalDialogProvider');
  return context;
};

const DialogModal: React.FC<{ dialog: DialogConfig; onClose: () => void }> = ({ dialog, onClose }) => {
  const [inputValue, setInputValue] = useState(dialog.defaultValue || '');
  const [isClosing, setIsClosing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (dialog.type === 'prompt' && inputRef.current) {
      inputRef.current.focus();
    }
  }, [dialog.type]);

  const handleClose = (result?: string | boolean) => {
    setIsClosing(true);
    setTimeout(() => {
      if (result === undefined || result === false) {
        dialog.onCancel();
      } else if (result === true) {
        dialog.onConfirm(dialog.type === 'prompt' ? inputValue : undefined);
      } else {
         dialog.onConfirm(result as string);
      }
      onClose();
    }, 300);
  };

  const isDark = document.documentElement.classList.contains('dark'); // or relying on Tailwind dark mode

  return (
    <div className={`fixed inset-0 z-[200] flex items-center justify-center bg-black/60 p-4 transition-opacity duration-300 ${isClosing ? 'opacity-0' : 'opacity-100'}`}>
      <div 
        className={`w-full max-w-sm p-6 rounded-3xl shadow-2xl border bg-white dark:bg-[#111422] border-slate-200 dark:border-slate-800 transition-all duration-300 ${isClosing ? 'scale-95 opacity-0 translate-y-4' : 'scale-100 opacity-100 translate-y-0'}`}
      >
        <div className="w-12 h-12 rounded-full flex items-center justify-center mb-4 mx-auto bg-indigo-100 text-indigo-500 dark:bg-indigo-500/20 dark:text-indigo-400">
          {dialog.type === 'confirm' ? <HelpCircle size={24} /> : dialog.type === 'prompt' ? <HelpCircle size={24} /> : <AlertCircle size={24} />}
        </div>
        
        <h3 className="text-xl font-bold text-center mb-2 text-slate-900 dark:text-white">
          {dialog.title || (dialog.type === 'confirm' ? 'Confirm' : dialog.type === 'prompt' ? 'Input Required' : 'Alert')}
        </h3>
        
        <p className="text-sm text-slate-600 dark:text-slate-400 text-center mb-6">
          {dialog.message}
        </p>

        {dialog.type === 'prompt' && (
          <input 
            ref={inputRef}
            type="text" 
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 text-slate-900 dark:text-white mb-6 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleClose(true);
              if (e.key === 'Escape') handleClose(false);
            }}
          />
        )}
        
        <div className="flex gap-3">
          {dialog.type !== 'alert' && (
            <button 
              onClick={() => handleClose(false)} 
              className="flex-1 py-2.5 rounded-xl font-bold opacity-70 hover:opacity-100 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white transition-colors"
            >
              {dialog.cancelText || 'Cancel'}
            </button>
          )}
          <button 
            onClick={() => handleClose(true)} 
            className="flex-1 py-2.5 rounded-xl font-bold bg-indigo-500 hover:bg-indigo-600 text-white transition-colors"
          >
            {dialog.confirmText || 'OK'}
          </button>
        </div>
      </div>
    </div>
  );
};

export const GlobalDialogProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [dialogs, setDialogs] = useState<DialogConfig[]>([]);

  const addDialog = (dialog: Omit<DialogConfig, 'id'>) => {
    const id = Math.random().toString(36).substring(2, 9);
    setDialogs(prev => [...prev, { ...dialog, id }]);
  };

  const confirm = useCallback((message: string, title?: string, options?: { confirmText?: string, cancelText?: string }) => {
    return new Promise<boolean>((resolve) => {
      addDialog({
        type: 'confirm',
        title: title || 'Confirm',
        message,
        confirmText: options?.confirmText,
        cancelText: options?.cancelText,
        onConfirm: () => resolve(true),
        onCancel: () => resolve(false)
      });
    });
  }, []);

  const prompt = useCallback((message: string, title?: string, defaultValue?: string, options?: { confirmText?: string, cancelText?: string }) => {
    return new Promise<string | null>((resolve) => {
      addDialog({
        type: 'prompt',
        title: title || 'Input Required',
        message,
        defaultValue,
        confirmText: options?.confirmText,
        cancelText: options?.cancelText,
        onConfirm: (val) => resolve(val || ''),
        onCancel: () => resolve(null)
      });
    });
  }, []);

  const alert = useCallback((message: string, title?: string, options?: { confirmText?: string }) => {
    return new Promise<void>((resolve) => {
      addDialog({
        type: 'alert',
        title: title || 'Alert',
        message,
        confirmText: options?.confirmText,
        onConfirm: () => resolve(),
        onCancel: () => resolve() // Not really used for alert, but needed for type
      });
    });
  }, []);

  const removeDialog = useCallback((id: string) => {
    setDialogs(prev => prev.filter(d => d.id !== id));
  }, []);

  return (
    <DialogContext.Provider value={{ confirm, prompt, alert }}>
      {children}
      {dialogs.map(dialog => (
        <DialogModal key={dialog.id} dialog={dialog} onClose={() => removeDialog(dialog.id)} />
      ))}
    </DialogContext.Provider>
  );
};
