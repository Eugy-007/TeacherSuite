import React from 'react';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isDangerous?: boolean;
  isDark?: boolean;
  theme?: import('../../themes').ThemeColors;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  isDangerous = false,
  isDark = false,
  theme,
  onConfirm,
  onCancel,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4 animate-fade-in"
      onClick={onCancel}
    >
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
      <div
        className={`relative w-full max-w-md rounded-3xl shadow-2xl p-8 animate-scale-in border ${
          theme ? `${theme.cardBg} ${theme.cardBorder}` : (isDark ? 'bg-[#111422] border-[#2a3154]' : 'bg-white border-[#e1e7f0]')
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-5 mx-auto text-3xl ${
            isDangerous
              ? isDark ? 'bg-red-500/10' : 'bg-red-50'
              : isDark ? 'bg-indigo-500/10' : 'bg-indigo-50'
          }`}
        >
          {isDangerous ? '🗑️' : 'ℹ️'}
        </div>
        <h3 className={`text-xl font-black text-center tracking-tight mb-2 ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
          {title}
        </h3>
        <p className={`text-sm text-center leading-relaxed mb-8 ${isDark ? 'text-[#94a3b8]' : 'text-[#64748b]'}`}>
          {message}
        </p>
        <div className="flex gap-3">
          <button
            onClick={onCancel}
            className={`flex-1 py-3 px-4 rounded-2xl font-semibold text-sm transition-colors border ${
              isDark
                ? 'border-[#2a3154] bg-[#1e243d] text-[#94a3b8] hover:bg-[#2a3154]'
                : 'border-[#e1e7f0] bg-[#f6f8fc] text-[#64748b] hover:bg-[#e1e7f0]'
            }`}
          >
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            className={`flex-1 py-3 px-4 rounded-2xl font-semibold text-sm transition-colors shadow-lg ${
              isDangerous
                ? 'bg-red-500 hover:bg-red-600 text-white shadow-red-500/25'
                : 'bg-indigo-500 hover:bg-indigo-600 text-white shadow-indigo-500/25'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
