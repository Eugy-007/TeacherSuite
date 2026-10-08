import React, { useState, useMemo } from 'react';
import { ActiveQuiz } from '../types';
import { ThemeColors } from '../themes';
import { 
  CalendarPlus, Clock, AlertTriangle, CheckCircle2, 
  Calendar, X, Users, Sparkles, AlertCircle, ArrowRight
} from 'lucide-react';
import { getAssignmentDisplayTitle } from './ActiveAssignments';

interface ExtendAssignmentModalProps {
  isOpen: boolean;
  assignment: ActiveQuiz | null;
  theme?: ThemeColors;
  isDark?: boolean;
  onClose: () => void;
  onExtend: (assignment: ActiveQuiz, newDueDate: number) => Promise<void>;
}

type ExtensionPreset = '24h' | '48h' | '3d' | '5d' | '7d' | 'custom';

const PRESET_DURATIONS: { id: ExtensionPreset; label: string; hours: number; sublabel: string }[] = [
  { id: '24h', label: '+24 Hours', hours: 24, sublabel: '1 Day' },
  { id: '48h', label: '+48 Hours', hours: 48, sublabel: '2 Days' },
  { id: '3d', label: '+3 Days', hours: 72, sublabel: '3 Days' },
  { id: '5d', label: '+5 Days', hours: 120, sublabel: '5 Days' },
  { id: '7d', label: '+1 Week', hours: 168, sublabel: '7 Days' },
];

export const ExtendAssignmentModal: React.FC<ExtendAssignmentModalProps> = ({
  isOpen,
  assignment,
  theme,
  isDark = true,
  onClose,
  onExtend,
}) => {
  if (!isOpen || !assignment) return null;

  const now = Date.now();
  const currentDueDate = assignment.dueDate;
  const isOverdue = !!currentDueDate && currentDueDate <= now;

  // Base timestamp for extensions:
  // If assignment is overdue/expired, extension MUST start from NOW (otherwise adding 24h to a date 3 days ago is still in the past!).
  // If assignment is still active, extend from the current deadline (or from now, whichever is later).
  const baseTimestamp = isOverdue ? now : Math.max(now, currentDueDate || now);

  const [selectedPreset, setSelectedPreset] = useState<ExtensionPreset>('24h');
  const [customDateTime, setCustomDateTime] = useState<string>(() => {
    // Default to +24 hours from now in local ISO string format for <input type="datetime-local" />
    const target = new Date(baseTimestamp + 24 * 60 * 60 * 1000);
    const tzOffset = target.getTimezoneOffset() * 60000;
    return new Date(target.getTime() - tzOffset).toISOString().slice(0, 16);
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Compute calculated new due date based on preset or custom input
  const calculatedNewDueDate = useMemo(() => {
    if (selectedPreset === 'custom') {
      const parsed = new Date(customDateTime).getTime();
      return isNaN(parsed) ? 0 : parsed;
    }
    const preset = PRESET_DURATIONS.find(p => p.id === selectedPreset);
    if (!preset) return now + 24 * 60 * 60 * 1000;
    return baseTimestamp + preset.hours * 60 * 60 * 1000;
  }, [selectedPreset, customDateTime, baseTimestamp, now]);

  const handleSelectPreset = (preset: ExtensionPreset) => {
    setSelectedPreset(preset);
    setError(null);
    if (preset !== 'custom') {
      const p = PRESET_DURATIONS.find(x => x.id === preset);
      if (p) {
        const target = new Date(baseTimestamp + p.hours * 60 * 60 * 1000);
        const tzOffset = target.getTimezoneOffset() * 60000;
        setCustomDateTime(new Date(target.getTime() - tzOffset).toISOString().slice(0, 16));
      }
    }
  };

  const handleCustomDateTimeChange = (val: string) => {
    setCustomDateTime(val);
    setSelectedPreset('custom');
    setError(null);
  };

  const handleConfirm = async () => {
    if (calculatedNewDueDate <= Date.now()) {
      setError('Please choose a deadline that is in the future.');
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);
      await onExtend(assignment, calculatedNewDueDate);
      onClose();
    } catch (err: any) {
      console.error('Error extending assignment:', err);
      setError(err?.message || 'Failed to extend assignment deadline. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const displayTitle = getAssignmentDisplayTitle(assignment);
  const students = Object.values(assignment.students || {});
  const totalStudents = students.length;
  const completedStudents = students.filter((s: any) => s.completed).length;

  const minDateTime = useMemo(() => {
    const minD = new Date(Date.now() + 5 * 60 * 1000); // at least 5 mins in future
    const tzOffset = minD.getTimezoneOffset() * 60000;
    return new Date(minD.getTime() - tzOffset).toISOString().slice(0, 16);
  }, []);

  const formatRemainingTime = (timestamp: number) => {
    const diff = timestamp - Date.now();
    if (diff <= 0) return 'Past';
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    if (days > 0) return `${days} day${days > 1 ? 's' : ''}${hours > 0 ? `, ${hours} hr${hours > 1 ? 's' : ''}` : ''}`;
    if (hours > 0) return `${hours} hr${hours > 1 ? 's' : ''}${mins > 0 ? `, ${mins} min${mins > 1 ? 's' : ''}` : ''}`;
    return `${mins} min${mins > 1 ? 's' : ''}`;
  };

  return (
    <div 
      className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-6 animate-fade-in overflow-y-auto"
      onClick={onClose}
    >
      <div className="fixed inset-0 bg-black/60 backdrop-blur-md transition-opacity" />

      <div
        className={`relative w-full max-w-lg rounded-3xl shadow-2xl border p-6 sm:p-8 my-auto backdrop-blur-xl transition-all duration-200 z-10 ${
          isDark
            ? 'bg-[#101426] border-slate-700/80 text-white shadow-black/60'
            : 'bg-white border-slate-200 text-slate-900 shadow-slate-300/50'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-5 pb-4 border-b border-slate-200 dark:border-white/10">
          <div className="flex items-center gap-3">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border ${
              isOverdue
                ? 'bg-rose-500/20 text-rose-400 border-rose-500/30 shadow-lg shadow-rose-500/10'
                : 'bg-amber-500/20 text-amber-400 border-amber-500/30 shadow-lg shadow-amber-500/10'
            }`}>
              <CalendarPlus size={24} />
            </div>
            <div>
              <h3 className="text-lg sm:text-xl font-black tracking-tight leading-snug">
                {isOverdue ? 'Extend Expired Assignment' : 'Extend Assignment Deadline'}
              </h3>
              <p className={`text-xs font-medium mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Reopen and extend submission window for students
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className={`p-2 rounded-xl transition-colors ${
              isDark 
                ? 'hover:bg-white/10 text-slate-400 hover:text-white' 
                : 'hover:bg-slate-100 text-slate-400 hover:text-slate-700'
            }`}
            title="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Assignment Card Info */}
        <div className={`p-4 rounded-2xl border mb-5 space-y-2.5 ${
          isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-slate-50 border-slate-200'
        }`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-bold text-sm truncate max-w-[280px]" title={displayTitle}>
              {displayTitle}
            </h4>
            <span className={`text-[11px] font-mono font-black px-2.5 py-0.5 rounded-full border ${
              isDark ? 'bg-blue-950/80 text-blue-200 border-blue-800' : 'bg-blue-50 text-[#1E3A8A] border-blue-300'
            }`}>
              PIN: {assignment.id}
            </span>
          </div>

          {/* Current Expiration Status Alert */}
          {currentDueDate && (
            <div className={`flex items-center gap-2 p-2.5 rounded-xl text-xs font-semibold border ${
              isOverdue
                ? isDark
                  ? 'bg-rose-950/50 text-rose-300 border-rose-800/60'
                  : 'bg-rose-50 text-[#991B1B] border-rose-200'
                : isDark
                  ? 'bg-amber-950/50 text-amber-300 border-amber-800/60'
                  : 'bg-amber-50 text-[#92400E] border-amber-200'
            }`}>
              {isOverdue ? (
                <>
                  <AlertTriangle size={15} className="shrink-0 text-rose-400" />
                  <span>
                    <strong>Expired:</strong> Closed on{' '}
                    {new Date(currentDueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}. Submissions are locked.
                  </span>
                </>
              ) : (
                <>
                  <Clock size={15} className="shrink-0 text-amber-400" />
                  <span>
                    <strong>Current deadline:</strong> Closes on{' '}
                    {new Date(currentDueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} ({formatRemainingTime(currentDueDate)} left).
                  </span>
                </>
              )}
            </div>
          )}

          {/* Student Status Summary */}
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 pt-1">
            <Users size={13} className="shrink-0" />
            <span>
              <strong>{completedStudents}</strong> of <strong>{totalStudents}</strong> students completed
              {totalStudents - completedStudents > 0 && (
                <span className="text-amber-500 dark:text-amber-400 font-bold ml-1">
                  ({totalStudents - completedStudents} pending)
                </span>
              )}
            </span>
          </div>
        </div>

        {/* Extension Presets */}
        <div className="space-y-3 mb-5">
          <label className={`block text-xs font-black uppercase tracking-wider ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
            Select Extension Period
          </label>

          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {PRESET_DURATIONS.map((preset) => {
              const isSelected = selectedPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset.id)}
                  className={`flex flex-col items-center justify-center p-2.5 rounded-xl border text-center transition-all cursor-pointer active:scale-95 ${
                    isSelected
                      ? 'bg-gradient-to-b from-indigo-600 to-indigo-700 text-white border-indigo-400 shadow-md shadow-indigo-500/25 ring-2 ring-indigo-400/50'
                      : isDark
                        ? 'bg-slate-900/60 hover:bg-slate-800 border-slate-800 text-slate-300 hover:text-white'
                        : 'bg-slate-100/80 hover:bg-slate-200 border-slate-200 text-slate-700 hover:text-slate-900'
                  }`}
                >
                  <span className="text-xs font-black leading-tight">{preset.label}</span>
                  <span className={`text-[10px] mt-0.5 ${isSelected ? 'text-indigo-200' : isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    {preset.sublabel}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Custom Date & Time Picker */}
          <div className="pt-2">
            <div className="flex items-center justify-between mb-1.5">
              <span className={`text-xs font-bold flex items-center gap-1.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                <Calendar size={13} /> Or Choose Exact Date & Time
              </span>
              {selectedPreset === 'custom' && (
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                  Custom Selected
                </span>
              )}
            </div>

            <input
              type="datetime-local"
              min={minDateTime}
              value={customDateTime}
              onChange={(e) => handleCustomDateTimeChange(e.target.value)}
              className={`w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold border outline-none transition-all ${
                selectedPreset === 'custom'
                  ? 'border-indigo-500 ring-2 ring-indigo-500/30'
                  : isDark
                    ? 'border-slate-700 hover:border-slate-600'
                    : 'border-slate-300 hover:border-slate-400'
              } ${
                isDark 
                  ? 'bg-slate-900 text-white [color-scheme:dark]' 
                  : 'bg-white text-slate-900 [color-scheme:light]'
              }`}
            />
          </div>
        </div>

        {/* Live Preview Box */}
        {calculatedNewDueDate > Date.now() && (
          <div className={`p-4 rounded-2xl border mb-5 backdrop-blur-md ${
            isDark ? 'bg-indigo-950/30 border-indigo-800/40' : 'bg-indigo-50/80 border-indigo-200'
          }`}>
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <span className={`text-[10px] uppercase font-black tracking-wider block ${
                  isDark ? 'text-indigo-300' : 'text-indigo-700'
                }`}>
                  New Submission Deadline
                </span>
                <p className={`text-sm sm:text-base font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {new Date(calculatedNewDueDate).toLocaleDateString('en-US', {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric'
                  })} at {new Date(calculatedNewDueDate).toLocaleTimeString('en-US', {
                    hour: 'numeric',
                    minute: '2-digit'
                  })}
                </p>
                <p className={`text-xs font-semibold ${isDark ? 'text-indigo-200/80' : 'text-indigo-800'}`}>
                  Reopens for <strong className="underline">{formatRemainingTime(calculatedNewDueDate)}</strong> from now
                </p>
              </div>

              <div className={`p-2 rounded-xl shrink-0 ${isDark ? 'bg-indigo-500/20 text-indigo-300' : 'bg-indigo-100 text-indigo-700'}`}>
                <Sparkles size={18} />
              </div>
            </div>

            <div className="mt-3 pt-2.5 border-t border-indigo-200/40 dark:border-indigo-800/40 flex items-center gap-1.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 size={13} className="shrink-0" />
              <span>Students can immediately join with PIN {assignment.id} and submit their work.</span>
            </div>
          </div>
        )}

        {/* Error message */}
        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold flex items-center gap-2">
            <AlertCircle size={15} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex items-center gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className={`flex-1 py-3 px-4 rounded-xl font-bold text-xs transition-colors border ${
              isDark 
                ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700' 
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
            }`}
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleConfirm}
            disabled={isSubmitting || calculatedNewDueDate <= Date.now()}
            className="flex-1 py-3 px-4 rounded-xl font-black text-xs transition-all shadow-lg flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50 disabled:pointer-events-none bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:from-amber-400 hover:to-orange-500 text-white shadow-amber-500/25"
          >
            {isSubmitting ? (
              <>
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Extending...</span>
              </>
            ) : (
              <>
                <CalendarPlus size={15} />
                <span>{isOverdue ? 'Reopen & Extend' : 'Confirm Extension'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
