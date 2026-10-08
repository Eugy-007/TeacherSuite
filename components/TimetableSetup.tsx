import React, { useState } from 'react';
import { TimetableEntry } from '../types';
import { 
  Plus, Trash2, Save, Calendar, Clock, BookOpen, GraduationCap, 
  Copy, Zap, AlertTriangle, Sparkles, Check
} from 'lucide-react';

interface TimetableSetupProps {
  timetable: TimetableEntry[];
  onSave: (timetable: TimetableEntry[]) => void;
  onClose: () => void;
  initialPreset?: 'primary' | 'jhs' | null;
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

const COMMON_SUBJECTS = [
  { name: 'Mathematics', color: 'border-sky-200 bg-sky-50 text-sky-800' },
  { name: 'English Language', color: 'border-purple-200 bg-purple-50 text-purple-800' },
  { name: 'Integrated Science', color: 'border-emerald-200 bg-emerald-50 text-emerald-800' },
  { name: 'Social Studies', color: 'border-amber-300 bg-amber-50 text-amber-900' },
  { name: 'Computing', color: 'border-indigo-200 bg-indigo-50 text-indigo-800' },
  { name: 'Religious & Moral Education', color: 'border-rose-200 bg-rose-50 text-rose-800' },
  { name: 'Creative Arts & Design', color: 'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-800' },
  { name: 'Career Technology', color: 'border-orange-200 bg-orange-50 text-orange-800' },
  { name: 'Ghanaian Language', color: 'border-teal-200 bg-teal-50 text-teal-800' },
  { name: 'French', color: 'border-blue-200 bg-blue-50 text-blue-800' },
  { name: 'Physical Education', color: 'border-lime-300 bg-lime-50 text-lime-900' }
];

export const TimetableSetup: React.FC<TimetableSetupProps> = ({ timetable: initialTimetable, onSave, onClose, initialPreset }) => {
  const [entries, setEntries] = useState<TimetableEntry[]>(initialTimetable);
  const [presetNotification, setPresetNotification] = useState<string | null>(null);

  const notify = (msg: string) => {
    setPresetNotification(msg);
    setTimeout(() => setPresetNotification(null), 3000);
  };

  React.useEffect(() => {
    if (initialPreset === 'primary') {
      handleLoadPrimaryPreset();
    } else if (initialPreset === 'jhs') {
      handleLoadJHSPreset();
    }
  }, [initialPreset]);

  const handleAddEntry = (day: string) => {
    const dayEntries = entries.filter(e => e.dayOfWeek === day).sort((a, b) => a.endTime.localeCompare(b.endTime));
    let nextStart = '08:00';
    let nextEnd = '09:00';

    if (dayEntries.length > 0) {
      const lastEnd = dayEntries[dayEntries.length - 1].endTime;
      nextStart = lastEnd;
      const [h, m] = lastEnd.split(':').map(Number);
      const endH = (h + 1).toString().padStart(2, '0');
      nextEnd = `${endH}:${m.toString().padStart(2, '0')}`;
    }

    const newEntry: TimetableEntry = {
      id: crypto.randomUUID ? crypto.randomUUID() : Date.now().toString() + Math.random().toString(36).substring(7),
      dayOfWeek: day,
      startTime: nextStart,
      endTime: nextEnd,
      subject: '',
      gradeLevel: dayEntries.length > 0 ? dayEntries[0].gradeLevel : 'JHS 1',
      classSize: ''
    };
    setEntries([...entries, newEntry]);
  };

  const handleDuplicateEntry = (entryToDuplicate: TimetableEntry) => {
    const newEntry: TimetableEntry = {
      ...entryToDuplicate,
      id: crypto.randomUUID ? crypto.randomUUID() : Date.now().toString() + Math.random().toString(36).substring(7)
    };
    setEntries([...entries, newEntry]);
    notify(`Duplicated period in ${entryToDuplicate.dayOfWeek}`);
  };

  const handleUpdateEntry = (id: string, field: keyof TimetableEntry, value: string) => {
    setEntries(entries.map(e => e.id === id ? { ...e, [field]: value } : e));
  };

  const handleDeleteEntry = (id: string) => {
    setEntries(entries.filter(e => e.id !== id));
  };

  const handleClearDay = (day: string) => {
    setEntries(entries.filter(e => e.dayOfWeek !== day));
    notify(`Cleared all slots for ${day}`);
  };

  const handleCopyDayToAllWeekdays = (sourceDay: string) => {
    const sourceEntries = entries.filter(e => e.dayOfWeek === sourceDay);
    if (sourceEntries.length === 0) {
      notify(`No periods in ${sourceDay} to copy.`);
      return;
    }

    const otherDays = DAYS.filter(d => d !== sourceDay);
    let updated = entries.filter(e => e.dayOfWeek === sourceDay);

    otherDays.forEach(targetDay => {
      sourceEntries.forEach(se => {
        updated.push({
          ...se,
          id: crypto.randomUUID ? crypto.randomUUID() : Date.now().toString() + Math.random().toString(36).substring(7),
          dayOfWeek: targetDay
        });
      });
    });

    setEntries(updated);
    notify(`Copied ${sourceDay}'s schedule to all weekdays!`);
  };

  const handleLoadPrimaryPreset = () => {
    const defaultGrade = 'Basic 4';
    const primarySchedule = [
      { subject: 'English Language', start: '08:00', end: '09:00' },
      { subject: 'Mathematics', start: '09:00', end: '10:00' },
      { subject: 'Integrated Science', start: '10:30', end: '11:30' },
      { subject: 'Computing', start: '11:30', end: '12:30' },
      { subject: 'Religious & Moral Education', start: '13:00', end: '14:00' }
    ];

    const presetEntries: TimetableEntry[] = [];
    DAYS.forEach(day => {
      primarySchedule.forEach(ps => {
        presetEntries.push({
          id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2),
          dayOfWeek: day,
          startTime: ps.start,
          endTime: ps.end,
          subject: ps.subject,
          gradeLevel: defaultGrade
        });
      });
    });

    setEntries(presetEntries);
    notify('Loaded GES Primary School Preset schedule!');
  };

  const handleLoadJHSPreset = () => {
    const defaultGrade = 'JHS 1';
    const jhsSchedule = [
      { subject: 'English Language', start: '08:00', end: '09:00' },
      { subject: 'Mathematics', start: '09:00', end: '10:00' },
      { subject: 'Integrated Science', start: '10:20', end: '11:20' },
      { subject: 'Social Studies', start: '11:20', end: '12:20' },
      { subject: 'Computing', start: '13:00', end: '14:00' },
      { subject: 'Career Technology', start: '14:00', end: '15:00' }
    ];

    const presetEntries: TimetableEntry[] = [];
    DAYS.forEach(day => {
      jhsSchedule.forEach(js => {
        presetEntries.push({
          id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2),
          dayOfWeek: day,
          startTime: js.start,
          endTime: js.end,
          subject: js.subject,
          gradeLevel: defaultGrade
        });
      });
    });

    setEntries(presetEntries);
    notify('Loaded GES JHS Schedule Preset!');
  };

  const handleClearAll = () => {
    if (entries.length === 0) return;
    setEntries([]);
    notify('Cleared entire timetable.');
  };

  const calculateDurationMins = (start: string, end: string) => {
    if (!start || !end) return 0;
    const [sh, sm] = start.split(':').map(Number);
    const [eh, em] = end.split(':').map(Number);
    const totalStart = sh * 60 + sm;
    const totalEnd = eh * 60 + em;
    return totalEnd - totalStart;
  };

  const checkTimeOverlap = (dayEntries: TimetableEntry[], currentEntry: TimetableEntry) => {
    const curStart = calculateMinutes(currentEntry.startTime);
    const curEnd = calculateMinutes(currentEntry.endTime);
    if (curEnd <= curStart) return true;

    return dayEntries.some(other => {
      if (other.id === currentEntry.id) return false;
      const othStart = calculateMinutes(other.startTime);
      const othEnd = calculateMinutes(other.endTime);
      return Math.max(curStart, othStart) < Math.min(curEnd, othEnd);
    });
  };

  const calculateMinutes = (timeStr: string) => {
    if (!timeStr) return 0;
    const [h, m] = timeStr.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  };

  const getSubjectBadgeColor = (subjectName: string) => {
    const found = COMMON_SUBJECTS.find(s => s.name.toLowerCase() === subjectName.trim().toLowerCase());
    return found ? found.color : 'border-slate-200 bg-slate-100 text-slate-700';
  };

  const handleSave = () => {
    const validEntries = entries.filter(e => e.subject.trim() !== '' && e.gradeLevel.trim() !== '');
    onSave(validEntries);
  };

  // Stats
  const totalSlots = entries.length;
  const uniqueSubjects = Array.from(new Set(entries.map(e => e.subject.trim()).filter(Boolean))).length;
  const totalMinsWeekly = entries.reduce((acc, curr) => acc + Math.max(0, calculateDurationMins(curr.startTime, curr.endTime)), 0);
  const totalHoursWeekly = (totalMinsWeekly / 60).toFixed(1);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-2 sm:p-4 md:p-6 animate-fade-in overflow-y-auto">
      <div className="w-full max-w-[1400px] bg-white border border-slate-200 rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden relative">
        
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 shrink-0">
              <Calendar size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-bold tracking-tight text-slate-900">
                  Timetable Workspace
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200">
                  NaCCA Aligned
                </span>
              </div>
              <p className="text-xs font-medium text-slate-600 mt-0.5">
                Configure your weekly recurring period slots for Weekly Schedule readiness tracking.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <button 
              onClick={onClose} 
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button 
              onClick={handleSave} 
              className="flex items-center gap-2 px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm transition-all transform active:scale-95"
            >
              <Save size={15} /> Save Timetable
            </button>
          </div>
        </div>

        {/* Top Notification Toast */}
        {presetNotification && (
          <div className="bg-emerald-50 border-b border-emerald-200 text-emerald-800 text-xs font-semibold px-5 py-2 flex items-center justify-between shrink-0 animate-fade-in">
            <span className="flex items-center gap-2"><Check size={14} className="text-emerald-600" /> {presetNotification}</span>
            <button onClick={() => setPresetNotification(null)} className="text-emerald-600 hover:text-emerald-900 font-bold">✕</button>
          </div>
        )}

        {/* Toolbar & Presets Bar */}
        <div className="p-3 sm:p-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3 shrink-0">
          
          {/* Stats Badges */}
          <div className="flex items-center gap-2 sm:gap-3 overflow-x-auto py-0.5">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 shadow-xs">
              <span className="w-2 h-2 rounded-full bg-indigo-600"></span>
              <span>{totalSlots} Period Slots</span>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 shadow-xs">
              <BookOpen size={13} className="text-indigo-600" />
              <span>{uniqueSubjects} Subjects</span>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 shadow-xs">
              <Clock size={13} className="text-emerald-600" />
              <span>{totalHoursWeekly} Hrs / Week</span>
            </div>
          </div>

          {/* Preset Buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-bold uppercase text-slate-600 tracking-wider">Quick Presets:</span>
            <button 
              onClick={handleLoadPrimaryPreset}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition-all flex items-center gap-1.5 shadow-xs"
              title="Load standard 8:00 - 14:00 Primary schedule"
            >
              <Zap size={13} className="text-amber-500 fill-amber-500" /> GES Primary
            </button>
            <button 
              onClick={handleLoadJHSPreset}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition-all flex items-center gap-1.5 shadow-xs"
              title="Load standard 8:00 - 15:00 JHS schedule"
            >
              <Sparkles size={13} className="text-indigo-600" /> GES JHS
            </button>
            {totalSlots > 0 && (
              <button 
                onClick={handleClearAll}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition-all flex items-center gap-1.5 shadow-xs"
              >
                <Trash2 size={13} /> Clear All
              </button>
            )}
          </div>
        </div>

        {/* 5-Column Weekly Grid Board */}
        <div className="p-3 sm:p-4 overflow-y-auto flex-1 bg-slate-100/60 custom-scrollbar">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3.5 items-start">
            {DAYS.map(day => {
              const dayEntries = entries
                .filter(e => e.dayOfWeek === day)
                .sort((a, b) => a.startTime.localeCompare(b.startTime));
              
              const dayMins = dayEntries.reduce((acc, curr) => acc + Math.max(0, calculateDurationMins(curr.startTime, curr.endTime)), 0);
              const dayHrs = (dayMins / 60).toFixed(1);

              return (
                <div 
                  key={day} 
                  className="bg-white rounded-2xl p-3 border border-slate-200 shadow-sm flex flex-col flex-1 min-h-[380px]"
                >
                  {/* Column Header */}
                  <div className="flex items-center justify-between gap-1 pb-2.5 mb-2.5 border-b border-slate-100">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 tracking-tight">{day}</h3>
                      <p className="text-[10px] font-semibold text-slate-500">
                        {dayEntries.length} {dayEntries.length === 1 ? 'period' : 'periods'} · {dayHrs}h
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
                      {dayEntries.length > 0 && (
                        <>
                          <button
                            onClick={() => handleCopyDayToAllWeekdays(day)}
                            className="p-1 rounded-lg text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 border border-transparent hover:border-indigo-100 transition-all"
                            title={`Copy ${day}'s periods to Monday - Friday`}
                          >
                            <Copy size={13} />
                          </button>
                          <button
                            onClick={() => handleClearDay(day)}
                            className="p-1 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50 border border-transparent hover:border-rose-100 transition-all"
                            title={`Clear ${day}`}
                          >
                            <Trash2 size={13} />
                          </button>
                        </>
                      )}

                      <button 
                        onClick={() => handleAddEntry(day)}
                        className="px-2 py-1 rounded-lg text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition-all flex items-center gap-1 shadow-xs"
                        title={`Add period to ${day}`}
                      >
                        <Plus size={13} /> Add Period
                      </button>
                    </div>
                  </div>

                  {/* Column Body: Entries or Empty State */}
                  {dayEntries.length === 0 ? (
                    <div className="border-2 border-dashed border-slate-200 bg-slate-50/50 rounded-xl p-4 text-center text-slate-500 text-xs font-medium flex flex-col items-center justify-center flex-1 min-h-[180px] gap-2">
                      <Calendar size={22} className="text-slate-400 opacity-60" />
                      <span>No classes scheduled</span>
                      <button 
                        type="button"
                        onClick={handleLoadPrimaryPreset}
                        className="mt-1 text-[11px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-2.5 py-1 rounded-lg transition-all flex items-center gap-1 cursor-pointer"
                      >
                        <Zap size={11} className="text-amber-500 fill-amber-500" /> Fill GES Primary
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2.5 overflow-y-auto max-h-[58vh] pr-0.5 custom-scrollbar">
                      {dayEntries.map((entry, idx) => {
                        const duration = calculateDurationMins(entry.startTime, entry.endTime);
                        const isOverlap = checkTimeOverlap(dayEntries, entry);
                        const colorBadge = getSubjectBadgeColor(entry.subject);

                        return (
                          <div 
                            key={entry.id} 
                            className={`p-2.5 bg-slate-50/80 border ${isOverlap ? 'border-rose-300 bg-rose-50/40 ring-1 ring-rose-200' : 'border-slate-200'} rounded-xl transition-all space-y-2 hover:border-slate-300 shadow-xs`}
                          >
                            {/* Card Top: Period #, Subject Badge, Overlap warning, Actions */}
                            <div className="flex items-center justify-between gap-1 border-b border-slate-200/80 pb-1.5">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[10px] font-bold text-slate-600 bg-slate-200/80 px-1.5 py-0.5 rounded">
                                  P{idx + 1}
                                </span>
                                {entry.subject.trim() && (
                                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border max-w-[120px] truncate ${colorBadge}`}>
                                    {entry.subject}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-0.5">
                                <button 
                                  onClick={() => handleDuplicateEntry(entry)}
                                  className="p-1 text-slate-500 hover:text-indigo-700 hover:bg-white rounded transition-colors"
                                  title="Duplicate Period"
                                >
                                  <Copy size={12} />
                                </button>
                                <button 
                                  onClick={() => handleDeleteEntry(entry.id)}
                                  className="p-1 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors"
                                  title="Remove Period"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </div>

                            {/* Overlap Alert */}
                            {isOverlap && (
                              <div className="text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded flex items-center gap-1">
                                <AlertTriangle size={11} className="shrink-0" /> Overlap Conflict
                              </div>
                            )}

                            {/* Time Controls */}
                            <div>
                              <div className="flex items-center justify-between mb-1">
                                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1">
                                  <Clock size={10} /> Time
                                </label>
                                <span className="text-[10px] font-semibold text-slate-500">
                                  {duration > 0 ? `${duration}m` : 'Invalid'}
                                </span>
                              </div>
                              <div className="grid grid-cols-2 gap-1.5">
                                <input 
                                  type="time" 
                                  className="w-full px-2 py-1 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 bg-white focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-none" 
                                  value={entry.startTime} 
                                  onChange={e => handleUpdateEntry(entry.id, 'startTime', e.target.value)} 
                                />
                                <input 
                                  type="time" 
                                  className="w-full px-2 py-1 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 bg-white focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-none" 
                                  value={entry.endTime} 
                                  onChange={e => handleUpdateEntry(entry.id, 'endTime', e.target.value)} 
                                />
                              </div>
                            </div>

                            {/* Subject */}
                            <div>
                              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1 flex items-center gap-1">
                                <BookOpen size={10} /> Subject
                              </label>
                              <input 
                                type="text" 
                                placeholder="e.g. Mathematics" 
                                className="w-full px-2.5 py-1 border border-slate-200 rounded-lg text-xs font-bold text-slate-900 bg-white placeholder:text-slate-400 placeholder:font-normal focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-none" 
                                value={entry.subject} 
                                onChange={e => handleUpdateEntry(entry.id, 'subject', e.target.value)} 
                              />
                            </div>

                            {/* Class / Form */}
                            <div>
                              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1 flex items-center gap-1">
                                <GraduationCap size={10} /> Class / Form
                              </label>
                              <input 
                                type="text" 
                                placeholder="e.g. JHS 1A" 
                                className="w-full px-2.5 py-1 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 bg-white placeholder:text-slate-400 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-none" 
                                value={entry.gradeLevel} 
                                onChange={e => handleUpdateEntry(entry.id, 'gradeLevel', e.target.value)} 
                              />
                            </div>

                            {/* Quick Subject Suggestions */}
                            <div className="pt-1 border-t border-slate-200/80">
                              <span className="text-[9px] font-bold uppercase text-slate-500 tracking-wider block mb-1">
                                Quick Fill:
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {COMMON_SUBJECTS.slice(0, 4).map(s => (
                                  <button
                                    key={s.name}
                                    type="button"
                                    onClick={() => handleUpdateEntry(entry.id, 'subject', s.name)}
                                    className={`text-[9px] font-semibold px-1.5 py-0.5 rounded border transition-all ${
                                      entry.subject === s.name 
                                        ? 'border-indigo-400 bg-indigo-50 text-indigo-800' 
                                        : 'border-slate-200 bg-white text-slate-600 hover:text-indigo-700 hover:border-indigo-200 hover:bg-indigo-50/50'
                                    }`}
                                  >
                                    {s.name.split(' ')[0]}
                                  </button>
                                ))}
                              </div>
                            </div>

                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

      </div>
    </div>
  );
};
