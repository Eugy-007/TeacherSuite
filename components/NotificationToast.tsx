import React, { useEffect, useState } from 'react';
import { Bell, X } from 'lucide-react';

interface NotificationToastProps {
  title?: string;
  message: string;
  icon?: React.ReactNode;
  onClose: () => void;
  duration?: number;
  actionLabel?: string;
  onAction?: () => void;
}

export const NotificationToast: React.FC<NotificationToastProps> = ({ 
  title = "New Notification", 
  message, 
  icon = <Bell size={20} className="animate-pulse text-cyan-400" />, 
  onClose, 
  duration = 7000,
  actionLabel,
  onAction
}) => {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsVisible(false);
      setTimeout(onClose, 300); // wait for exit animation
    }, duration);
    return () => clearTimeout(timer);
  }, [duration, onClose]);

  const handleClose = () => {
    setIsVisible(false);
    setTimeout(onClose, 300);
  };

  return (
    <div className="fixed bottom-20 left-4 right-4 sm:bottom-6 sm:right-6 sm:left-auto sm:px-4 sm:w-full sm:max-w-md z-50 pointer-events-none animate-fade-in">
      <div 
        className={`pointer-events-auto flex items-start gap-3.5 w-full bg-[#12162b]/95 backdrop-blur-2xl border border-cyan-500/40 shadow-[0_0_35px_rgba(6,182,212,0.3)] rounded-3xl p-4 transition-all duration-300 ease-out origin-bottom ${
          isVisible ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-4 scale-95'
        }`}
      >
        <div className="flex-shrink-0 flex items-center justify-center w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-500/20 to-indigo-600/20 text-cyan-300 border border-cyan-500/40 shadow-inner mt-0.5">
          {icon}
        </div>
        
        <div className="flex-1 min-w-0">
          <p className="text-sm font-black text-white leading-snug tracking-tight">
            {title}
          </p>
          <p className="text-xs text-slate-300 mt-1 leading-relaxed line-clamp-2 font-medium">
            {message}
          </p>
          {actionLabel && onAction && (
            <button
              onClick={() => {
                onAction();
                handleClose();
              }}
              className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-500 text-black shadow-md shadow-emerald-500/25 hover:scale-105 transition-all active:scale-95"
            >
              {actionLabel}
            </button>
          )}
        </div>

        <button 
          onClick={handleClose}
          className="flex-shrink-0 p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-xl transition-colors"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
};
