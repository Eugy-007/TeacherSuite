import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  CheckCircle2, Plus, Clock, BookOpen, GraduationCap, Calendar, Copy, Pencil, 
  AlertCircle, Bell, Layers, ArrowRight, RotateCcw, 
  FileText, Check, X, ChevronRight, Search, SlidersHorizontal, Shield,
  CheckSquare, ArrowUpRight, LayoutGrid, ListFilter, Printer, ArrowDownRight,
  ExternalLink, ScanText, HelpCircle
} from 'lucide-react';
import { HistoryEntry, TimetableEntry, LessonSlot } from '../types';
import { ThemeColors, isDarkTheme } from '../themes';

import { User } from 'firebase/auth';
import { doc, getDoc, collection, onSnapshot } from 'firebase/firestore';
import { db } from '../services/firebase';

interface DashboardProps {
  history: HistoryEntry[];
  timetable: TimetableEntry[];
  lessons: LessonSlot[];
  subscriptionActive?: boolean;
  onRequestPaywall?: () => void;
  onGenerateWeekly?: () => void;
  onFixLesson: (topic: string, grade: string, subject?: string, timetableEntryId?: string, lessonSlotId?: string) => void;
  onSetupTimetable: () => void;
  onDuplicateLesson: (lesson: HistoryEntry, targetEntry: TimetableEntry) => void;
  onGenerateWeeklyLessons: () => void;
  onEditLesson?: (historyEntryId: string) => void;
  onOpenHistoryEntry?: (entry: HistoryEntry) => void;
  onOpenRevision?: (entry: HistoryEntry) => void;
  onOpenAdminPortal?: () => void;
  onNavigateTab?: (tab: string) => void;
  onOpenChalkboardNotes?: (topic?: string, grade?: string, subject?: string) => void;
  activeAssignments?: import('../types').ActiveQuiz[];
  theme: ThemeColors;
  user?: User | null;
}

type FilterType = 'All' | 'Subject' | 'Grade';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

// Calm, neutral subject styling
const getSubjectTheme = (_subject: string = '', isDark: boolean = true) => {
  return { 
    badgeBg: isDark 
      ? 'bg-slate-800 text-slate-200 border-slate-700' 
      : 'bg-slate-100 text-slate-800 border-slate-200', 
    cardBorder: isDark 
      ? 'border-slate-800 hover:border-slate-700' 
      : 'border-slate-200 hover:border-slate-300',
    accentText: isDark ? 'text-slate-300' : 'text-slate-700'
  };
};

export const Dashboard: React.FC<DashboardProps> = ({ 
  history = [], 
  timetable = [],
  lessons = [], 
  subscriptionActive = false,
  onRequestPaywall = () => {},
  onGenerateWeekly = () => {},
  onFixLesson, 
  onSetupTimetable,
  onDuplicateLesson,
  onGenerateWeeklyLessons,
  onEditLesson,
  onOpenHistoryEntry,
  onOpenRevision,
  onOpenAdminPortal,
  onNavigateTab,
  onOpenChalkboardNotes,
  activeAssignments = [],
  theme,
  user
}) => {
  const isDark = isDarkTheme(theme.id);
  const [readinessPercentage, setReadinessPercentage] = useState(0);
  const [duplicatingSlot, setDuplicatingSlot] = useState<TimetableEntry | null>(null);
  const [duplicatingLessonId, setDuplicatingLessonId] = useState<string | null>(null);
  const [schoolNotices, setSchoolNotices] = useState<any[]>([]);
  const [submittedPlans, setSubmittedPlans] = useState<any[]>([]);
  const [isHeadteacher, setIsHeadteacher] = useState(false);
  
  // Dashboard Interactive States
  const [quickTopic, setQuickTopic] = useState('');
  const [viewMode, setViewMode] = useState<'kanban' | 'agenda'>('kanban');
  const currentDayName = useMemo(() => {
    const dayNames = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
    const name = dayNames[new Date().getDay()];
    return DAYS.includes(name) ? name : 'Monday';
  }, []);
  const [mobileActiveDay, setMobileActiveDay] = useState<string>(currentDayName);

  useEffect(() => {
    if (!user || !db) return;

    let unsub: () => void = () => {};

    const fetchSubmissions = async () => {
      try {
        const uSnap = await getDoc(doc(db, 'users', user.uid));
        const uData = uSnap.exists() ? uSnap.data() : null;
        const sId = uData?.school_id;
        const isHT = !!(uData?.isHeadteacher || uData?.role === 'headteacher' || uData?.role === 'admin');
        setIsHeadteacher(isHT);

        if (sId) {
          const colRef = collection(db, 'schools', sId, 'submitted_plans');
          unsub = onSnapshot(colRef, (snap) => {
            const list: any[] = [];
            snap.forEach(d => {
              const data = d.data();
              if (isHT || data.teacherUid === user.uid) {
                list.push({ id: d.id, ...data });
              }
            });
            list.sort((a, b) => new Date(b.submittedAt || 0).getTime() - new Date(a.submittedAt || 0).getTime());
            setSubmittedPlans(list);
          });
        }
      } catch (err) {
        console.warn('Could not load submitted plans for dashboard radar:', err);
      }
    };

    fetchSubmissions();
    return () => unsub();
  }, [user]);
  
  // Filtering & Search states
  const [filterType, setFilterType] = useState<FilterType>('All');
  const [filterValue, setFilterValue] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  
  // Inline custom topic prompts for slots
  const [customTopics, setCustomTopics] = useState<Record<string, string>>({});

  const uniqueSubjects = useMemo(() => Array.from(new Set(timetable.map(t => t.subject))).filter(Boolean), [timetable]);
  const uniqueGrades = useMemo(() => Array.from(new Set(timetable.map(t => t.gradeLevel))).filter(Boolean), [timetable]);


  const weekLabel = useMemo(() => {
    const today = new Date();
    const dayOfWeek = today.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const daysToMonday = isWeekend ? (dayOfWeek === 0 ? 1 : 2) : (1 - dayOfWeek);
    const targetMonday = new Date(today);
    targetMonday.setDate(today.getDate() + daysToMonday);

    const targetFriday = new Date(targetMonday);
    targetFriday.setDate(targetMonday.getDate() + 4);

    const options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };
    return `${targetMonday.toLocaleDateString(undefined, options)} – ${targetFriday.toLocaleDateString(undefined, options)}`;
  }, []);

  const todayClass = useMemo(() => {
    const now = new Date();
    const dayNames = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
    const todayName = dayNames[now.getDay()];
    const hhmm = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    return timetable
      .filter(t => t.dayOfWeek === todayName)
      .find(t => t.startTime <= hhmm && t.endTime >= hhmm) ||
      timetable.filter(t => t.dayOfWeek === todayName).sort((a,b) => a.startTime.localeCompare(b.startTime))[0] || null;
  }, [timetable]);

  // --- Streak counter ---
  const streak = useMemo(() => {
    if (!history.length) return 0;
    const weekSet = new Set(history.map(h => {
      const d = new Date(h.createdAt || Date.now());
      const mon = new Date(d); mon.setDate(d.getDate() - ((d.getDay() + 6) % 7));
      return `${mon.getFullYear()}-W${String(Math.ceil((mon.getDate())/7)).padStart(2,'0')}`;
    }));
    return weekSet.size;
  }, [history]);

  // --- Pending homework ---
  const pendingCount = useMemo(() => {
    return activeAssignments.filter(a => {
      const students = Object.values(a.students || {});
      return students.length > 0 && students.some(s => !s.completed);
    }).length;
  }, [activeAssignments]);

  // Target week lessons
  const targetWeekLessons = useMemo(() => {
    const today = new Date();
    const dayOfWeek = today.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const daysToMonday = isWeekend ? (dayOfWeek === 0 ? 1 : 2) : (1 - dayOfWeek);
    const targetMonday = new Date(today);
    targetMonday.setDate(today.getDate() + daysToMonday);
    targetMonday.setHours(0, 0, 0, 0);

    const targetFriday = new Date(targetMonday);
    targetFriday.setDate(targetMonday.getDate() + 4);
    targetFriday.setHours(23, 59, 59, 999);

    return lessons.filter(l => {
      const d = new Date(l.date);
      return d >= targetMonday && d <= targetFriday;
    });
  }, [lessons]);

  // Per-subject readiness breakdown
  const subjectReadiness = useMemo(() => {
    return uniqueSubjects.map(sub => {
      const subLessons = targetWeekLessons.filter(l => l.subject === sub);
      const ready = subLessons.filter(l => l.status === 'complete').length;
      const total = subLessons.length;
      const pct = total > 0 ? Math.round((ready / total) * 100) : 0;
      return { subject: sub, ready, total, pct };
    });
  }, [uniqueSubjects, targetWeekLessons]);

  // Filter & Search target week lessons
  const filteredLessons = useMemo(() => {
    let result = targetWeekLessons;
    
    if (filterType === 'Subject' && filterValue) {
      result = result.filter(t => t.subject === filterValue);
    } else if (filterType === 'Grade' && filterValue) {
      result = result.filter(t => t.gradeLevel === filterValue);
    }
    
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(t => 
        (t.subject && t.subject.toLowerCase().includes(query)) ||
        (t.gradeLevel && t.gradeLevel.toLowerCase().includes(query)) ||
        (t.topic && t.topic.toLowerCase().includes(query)) ||
        (customTopics[t.id] && customTopics[t.id].toLowerCase().includes(query))
      );
    }

    return result;
  }, [targetWeekLessons, filterType, filterValue, searchQuery, customTopics]);

  // Group filtered lessons by day
  const scheduledSlots = useMemo(() => {
    const slotsByDay: Record<string, LessonSlot[]> = {};
    DAYS.forEach(day => slotsByDay[day] = []);

    filteredLessons.forEach(slot => {
      if (slotsByDay[slot.dayOfWeek]) {
        slotsByDay[slot.dayOfWeek].push(slot);
      }
    });

    DAYS.forEach(day => {
      slotsByDay[day].sort((a, b) => a.startTime.localeCompare(b.startTime));
    });

    return slotsByDay;
  }, [filteredLessons]);

  useEffect(() => {
    if (targetWeekLessons.length === 0) {
      setReadinessPercentage(0);
      return;
    }

    let completeCount = 0;
    targetWeekLessons.forEach(slot => {
       if (slot.status === 'complete') completeCount++;
    });

    const percentage = Math.round((completeCount / targetWeekLessons.length) * 100);
    setReadinessPercentage(percentage);
  }, [targetWeekLessons]);

  const totalLessons = targetWeekLessons.length;
  const readyLessons = Math.round((readinessPercentage / 100) * totalLessons) || 0;
  const missingLessons = totalLessons - readyLessons;
  const totalUniqueSubjects = uniqueSubjects.length;

  const recentTeachingAssets = useMemo(() => {
    return history.slice(0, 3);
  }, [history]);

  return (
    <div className={`h-full w-full overflow-y-auto ${theme.bgBody} p-4 sm:p-6 md:p-8 pb-32 animate-in fade-in duration-200 custom-scrollbar relative font-sans`}>
      <div className="mx-auto max-w-7xl space-y-6 relative z-10">
        
        {/* School Broadcast Notice Banner */}
        {schoolNotices.length > 0 && (
          <div className={`p-3.5 rounded-xl border flex items-start gap-3 shadow-xs ${
            isDark ? 'bg-slate-900/70 border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'
          }`}>
            <Bell size={16} className="text-amber-500 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-semibold truncate">{schoolNotices[0].title}</h4>
                <span className="text-[11px] text-slate-500 shrink-0">{new Date(schoolNotices[0].createdAt).toLocaleDateString()}</span>
              </div>
              <p className="text-xs mt-0.5 leading-relaxed text-slate-600 dark:text-slate-400">{schoolNotices[0].content}</p>
            </div>
          </div>
        )}

        {/* 1. UNIFIED WEEKLY PULSE HEADER */}
        <div className={`p-5 rounded-2xl border transition-all ${
          isDark ? 'bg-slate-900/60 border-slate-800/80 shadow-lg shadow-black/20' : 'bg-white border-slate-200 shadow-xs'
        }`}>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            
            {/* Left Info & Actions */}
            <div className="space-y-3 flex-1 min-w-0">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                    Weekly Teaching Schedule
                  </h1>
                  <span className="text-xs px-2.5 py-0.5 rounded-full font-medium border bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/80">
                    {weekLabel}
                  </span>
                </div>
                <p className="text-xs sm:text-[13px] text-slate-500 dark:text-slate-400">
                  Plan your week, track teaching readiness, and manage scheduled classes.
                </p>
              </div>

              {targetWeekLessons.length > 0 ? (
                <div className="space-y-2 text-xs sm:text-[13px] text-slate-600 dark:text-slate-400">
                  <p>
                    <strong className="text-slate-900 dark:text-white font-semibold">{targetWeekLessons.length} lessons</strong> scheduled across <strong className="text-slate-900 dark:text-white font-semibold">{totalUniqueSubjects} subject{totalUniqueSubjects === 1 ? '' : 's'}</strong> · <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{readyLessons} complete</span>, <span className="text-amber-600 dark:text-amber-400 font-semibold">{missingLessons} need plans</span>.
                  </p>

                  {/* Subject Readiness Pills */}
                  {subjectReadiness.length > 0 && (
                    <div className="pt-1 flex flex-wrap gap-1.5 items-center">
                      <span className="text-xs text-slate-400 dark:text-slate-500 mr-1">Filter subject:</span>
                      {subjectReadiness.map(sub => {
                        const isSelected = filterType === 'Subject' && filterValue === sub.subject;
                        return (
                          <button 
                            key={sub.subject}
                            onClick={() => {
                              if (isSelected) {
                                setFilterType('All');
                                setFilterValue('');
                              } else {
                                setFilterType('Subject');
                                setFilterValue(sub.subject);
                              }
                            }}
                            className={`text-xs px-2.5 py-1 rounded-lg border font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                                : isDark 
                                  ? 'bg-slate-800/70 border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white' 
                                  : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                            }`}
                            title={`Filter by ${sub.subject} (${sub.pct}% ready)`}
                          >
                            <span>{sub.subject}:</span> 
                            <span className={`font-bold ${isSelected ? 'text-white' : sub.pct === 100 ? 'text-emerald-500' : 'text-slate-500 dark:text-slate-400'}`}>
                              {sub.pct}%
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs sm:text-[13px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Your weekly timetable is ready to be configured. Set up your periods and subjects to organize your classes and notes.
                </p>
              )}

              {/* Action Buttons */}
              <div className="pt-1 flex flex-wrap gap-2.5">
                {timetable.length === 0 ? (
                  <button 
                    onClick={onSetupTimetable} 
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-[13px] font-semibold rounded-lg transition-all flex items-center gap-2 cursor-pointer shadow-xs active:scale-98"
                  >
                    <Plus size={15} /> Set up your timetable
                  </button>
                ) : (
                  <>
                    {targetWeekLessons.length === 0 ? (
                      <button 
                        onClick={subscriptionActive ? onGenerateWeeklyLessons : onRequestPaywall} 
                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-[13px] font-semibold rounded-lg transition-all flex items-center gap-2 cursor-pointer shadow-xs active:scale-98"
                      >
                        <Calendar size={15} /> {subscriptionActive ? 'Plan your week' : 'Subscribe to Plan Week'}
                      </button>
                    ) : (
                      missingLessons > 0 && (
                        <button 
                          onClick={subscriptionActive ? onGenerateWeeklyLessons : onRequestPaywall} 
                          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-[13px] font-semibold rounded-lg transition-all flex items-center gap-2 cursor-pointer shadow-xs active:scale-98"
                        >
                          <Plus size={15} /> {subscriptionActive ? `Plan ${missingLessons} remaining lessons` : 'Subscribe to Plan'}
                        </button>
                      )
                    )}
                    <button 
                      onClick={onSetupTimetable} 
                      className={`px-3.5 py-2 rounded-lg border text-xs sm:text-[13px] font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
                        isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700' : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      <Pencil size={13} /> Edit timetable
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Right: Next Up Today Spotlight & Readiness Card */}
            <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0 lg:w-72">
              {/* Today's Class Spotlight */}
              <div className={`p-3.5 rounded-xl border flex items-start justify-between gap-3 ${
                isDark ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50/80 border-slate-200'
              }`}>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">
                    <Clock size={12} className="text-indigo-500" />
                    <span>Today's Class ({currentDayName})</span>
                  </div>
                  {todayClass ? (
                    <div>
                      <p className="font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100 truncate">{todayClass.subject}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{todayClass.gradeLevel} · {todayClass.startTime}–{todayClass.endTime}</p>
                    </div>
                  ) : (
                    <div>
                      <p className="font-semibold text-xs sm:text-sm text-slate-900 dark:text-slate-100">No Class Today</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Free preparation time</p>
                    </div>
                  )}
                </div>
                {todayClass && onOpenChalkboardNotes && (
                  <button
                    onClick={() => onOpenChalkboardNotes(todayClass.subject, todayClass.gradeLevel, todayClass.subject)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors shrink-0 shadow-2xs"
                    title="Open Chalkboard Notes for this class"
                  >
                    <BookOpen size={14} />
                  </button>
                )}
              </div>

              {/* Readiness Progress Bar */}
              {targetWeekLessons.length > 0 && (
                <div className={`p-3.5 rounded-xl border ${
                  isDark ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50/80 border-slate-200'
                }`}>
                  <div className="flex items-center justify-between text-xs mb-1.5 font-medium">
                    <span className="text-slate-500 dark:text-slate-400">Weekly Readiness</span>
                    <span className="font-bold text-slate-900 dark:text-white">{readinessPercentage}%</span>
                  </div>
                  <div className="w-full bg-slate-200 dark:bg-slate-800 h-2 rounded-full overflow-hidden mb-1.5">
                    <div 
                      className={`h-full rounded-full transition-all duration-300 ${
                        readinessPercentage === 100 ? 'bg-emerald-500' : 'bg-indigo-600'
                      }`}
                      style={{ width: `${readinessPercentage}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {readyLessons} of {totalLessons} lessons planned
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Quick Topic Planner Inline Bar */}
          <div className="mt-4 pt-3.5 border-t border-slate-150 dark:border-slate-800/80">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={quickTopic}
                  onChange={(e) => setQuickTopic(e.target.value)}
                  placeholder="Quick plan: enter topic (e.g. Photosynthesis, Fractions, 1992 Constitution)..."
                  className={`w-full px-3.5 py-2 text-xs sm:text-[13px] rounded-lg border focus:outline-none focus:ring-1 focus:ring-indigo-500 transition-colors ${
                    isDark 
                      ? 'bg-slate-950 border-slate-800 text-white placeholder-slate-500' 
                      : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400'
                  }`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && quickTopic.trim()) {
                      onFixLesson(quickTopic, 'Basic 4 (Class 4)', 'Science');
                    }
                  }}
                />
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={!quickTopic.trim()}
                  onClick={() => {
                    if (quickTopic.trim()) {
                      onFixLesson(quickTopic, 'Basic 4 (Class 4)', 'Science');
                    }
                  }}
                  className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs sm:text-[13px] font-medium rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <FileText size={14} />
                  <span>Create Lesson</span>
                </button>

                {onOpenChalkboardNotes && (
                  <button
                    type="button"
                    disabled={!quickTopic.trim()}
                    onClick={() => {
                      if (quickTopic.trim()) {
                        onOpenChalkboardNotes(quickTopic);
                      }
                    }}
                    className={`px-3.5 py-2 rounded-lg text-xs sm:text-[13px] font-medium border transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700' : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-200'
                    }`}
                  >
                    <BookOpen size={14} />
                    <span>Revision Notes</span>
                  </button>
                )}
              </div>
            </div>

            {/* Common Quick Topics */}
            <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 dark:text-slate-400 pt-2">
              <span className="text-slate-400 dark:text-slate-500 text-[11px]">Suggestions:</span>
              {['Living & Non-Living Things', 'Fractions & Decimals', '1992 Constitution', 'Magnetism', 'Cell Biology'].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setQuickTopic(t)}
                  className="text-xs text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline cursor-pointer"
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 2. MAIN STAGE: TIMETABLE SCHEDULE BOARD */}
        <div className="space-y-4 pt-1">
          {/* Board Title & Controls Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>Timetable Schedule</span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  {filteredLessons.length} {filteredLessons.length === 1 ? 'lesson' : 'lessons'}
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Scheduled lessons and planning status for each day of the school week.
              </p>
            </div>
          </div>

          {/* FILTER, SEARCH & VIEW MODE BAR */}
          {targetWeekLessons.length > 0 && (
            <div className={`flex flex-col md:flex-row md:items-center justify-between gap-3 p-2.5 rounded-xl border ${
              isDark ? 'bg-slate-900/60 border-slate-800/80' : 'bg-white border-slate-200 shadow-2xs'
            }`}>
              <div className="flex flex-wrap items-center gap-1.5">
                <button 
                  onClick={() => { setFilterType('All'); setFilterValue(''); }}
                  className={`px-3 py-1.5 rounded-lg text-xs sm:text-[13px] font-medium transition-all cursor-pointer ${
                    filterType === 'All' 
                      ? 'bg-indigo-600 text-white shadow-2xs' 
                      : isDark ? 'text-slate-400 hover:text-white hover:bg-slate-800' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  All ({targetWeekLessons.length})
                </button>
                
                {uniqueSubjects.map(subject => (
                  <button 
                    key={subject}
                    onClick={() => { setFilterType('Subject'); setFilterValue(subject); }}
                    className={`px-3 py-1.5 rounded-lg text-xs sm:text-[13px] font-medium transition-all cursor-pointer ${
                      filterType === 'Subject' && filterValue === subject 
                        ? 'bg-indigo-600 text-white shadow-2xs' 
                        : isDark ? 'text-slate-400 hover:text-white hover:bg-slate-800' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    {subject}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {/* Search Input Bar */}
                <div className="relative flex items-center min-w-[180px] w-full md:w-auto">
                  <Search size={14} className="absolute left-3 text-slate-400 pointer-events-none" />
                  <input 
                    type="text" 
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="Search topics..."
                    className={`w-full rounded-lg pl-8 pr-7 py-1.5 text-xs sm:text-[13px] font-medium border focus:outline-none transition-all ${
                      isDark 
                        ? 'bg-slate-950 border-slate-800 text-white placeholder-slate-500 focus:border-indigo-500' 
                        : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 focus:border-indigo-500'
                    }`}
                  />
                  {searchQuery && (
                    <button 
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2 p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>

                {/* View Mode Toggle */}
                <div className={`flex items-center p-0.5 rounded-lg border ${
                  isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'
                }`}>
                  <button
                    type="button"
                    onClick={() => setViewMode('kanban')}
                    className={`p-1.5 rounded-md text-xs transition-colors cursor-pointer ${
                      viewMode === 'kanban'
                        ? 'bg-indigo-600 text-white'
                        : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                    title="Kanban Board View"
                  >
                    <LayoutGrid size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('agenda')}
                    className={`p-1.5 rounded-md text-xs transition-colors cursor-pointer ${
                      viewMode === 'agenda'
                        ? 'bg-indigo-600 text-white'
                        : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                    title="Agenda List View"
                  >
                    <ListFilter size={14} />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* SCHEDULE BOARD CONTENT */}
          {targetWeekLessons.length === 0 ? (
            <div className={`flex flex-col items-center justify-center rounded-2xl border border-dashed p-8 sm:p-12 text-center ${
              isDark ? 'bg-slate-900/30 border-slate-800' : 'bg-white border-slate-200'
            }`}>
              <Calendar size={28} className="text-slate-400 mb-3" />
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-200 mb-1">
                {timetable.length === 0 ? 'No Timetable Configured' : 'No Lessons Planned For This Week'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 max-w-sm">
                {timetable.length === 0 
                  ? 'Set up your timetable to plan lessons and schedule classes.' 
                  : 'Click below to plan lessons for your weekly timetable.'}
              </p>
              <button 
                onClick={timetable.length === 0 ? onSetupTimetable : (subscriptionActive ? onGenerateWeeklyLessons : onRequestPaywall)}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs rounded-lg transition-colors cursor-pointer shadow-xs"
              >
                {timetable.length === 0 ? 'Set up your timetable' : 'Plan your week'}
              </button>
            </div>
          ) : viewMode === 'agenda' ? (
            /* AGENDA LIST VIEW */
            <div className={`p-4 rounded-xl border space-y-4 ${
              isDark ? 'bg-slate-900/50 border-slate-800/80' : 'bg-white border-slate-200 shadow-2xs'
            }`}>
              {DAYS.map(day => {
                const slots = scheduledSlots[day];
                if (slots.length === 0) return null;

                return (
                  <div key={day} className="space-y-2">
                    <div className="flex items-center gap-2 pb-1 border-b border-slate-150 dark:border-slate-800">
                      <span className="font-bold text-sm sm:text-[15px] text-slate-900 dark:text-white">{day}</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">({slots.length} {slots.length === 1 ? 'Class' : 'Classes'})</span>
                      {currentDayName === day && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">Today</span>
                      )}
                    </div>

                    <div className="space-y-2">
                      {slots.map((slot, idx) => {
                        const st = getSubjectTheme(slot.subject, isDark);
                        const customTopicVal = customTopics[slot.id] || '';

                        return (
                          <div
                            key={idx}
                            className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                              isDark ? 'bg-slate-950/60 border-slate-800/80 hover:border-slate-700' : 'bg-slate-50/70 border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            <div className="flex items-start sm:items-center gap-3">
                              <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 font-medium shrink-0">
                                <Clock size={12} className="text-slate-400" />
                                <span>{slot.startTime}–{slot.endTime}</span>
                              </div>
                              <span className={`text-xs px-2 py-0.5 rounded-md border shrink-0 font-medium ${st.badgeBg}`}>
                                {slot.subject}
                              </span>
                              <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0 font-medium">
                                {slot.gradeLevel}
                              </span>
                              <h4 className="text-sm sm:text-[15px] font-medium text-slate-900 dark:text-slate-100 truncate">
                                {customTopicVal ? customTopicVal : (slot.topic || 'Topic Pending')}
                              </h4>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {slot.status === 'complete' ? (
                                <>
                                  <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                                    <CheckCircle2 size={13} /> Ready
                                  </span>
                                  <button
                                    onClick={() => {
                                      if (slot.historyEntryId && onEditLesson) {
                                        onEditLesson(slot.historyEntryId);
                                      }
                                    }}
                                    className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                                      isDark ? 'bg-slate-800 text-slate-200 hover:bg-slate-700' : 'bg-slate-200 text-slate-800 hover:bg-slate-300'
                                    }`}
                                  >
                                    Edit Plan
                                  </button>
                                  {onOpenChalkboardNotes && (
                                    <button
                                      onClick={() => onOpenChalkboardNotes(slot.topic, slot.gradeLevel, slot.subject)}
                                      className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1 cursor-pointer transition-colors ${
                                        isDark ? 'bg-slate-800 text-slate-200 hover:bg-slate-700' : 'bg-slate-200 text-slate-800 hover:bg-slate-300'
                                      }`}
                                      title="Chalkboard Notes"
                                    >
                                      <BookOpen size={12} /> Notes
                                    </button>
                                  )}
                                </>
                              ) : (
                                <button
                                  onClick={subscriptionActive ? () => onFixLesson(customTopicVal || slot.topic || "", slot.gradeLevel, slot.subject, slot.timetableEntryId, slot.id) : onRequestPaywall}
                                  className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer shadow-2xs"
                                >
                                  Create Lesson
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* KANBAN BOARD VIEW */
            <div>
              {/* MOBILE DAY SELECTOR PILL STRIP (sm:hidden) */}
              <div className="flex sm:hidden items-center gap-1.5 p-1 rounded-xl border bg-slate-100/90 dark:bg-slate-900/90 border-slate-200 dark:border-slate-800 mb-3 overflow-x-auto">
                {DAYS.map(day => {
                  const count = scheduledSlots[day]?.length || 0;
                  const isSelected = mobileActiveDay === day;
                  const isToday = currentDayName === day;
                  const shortDay = day.slice(0, 3);

                  return (
                    <button
                      key={day}
                      onClick={() => setMobileActiveDay(day)}
                      className={`flex-1 min-w-[58px] py-1.5 px-2 rounded-lg text-xs font-semibold flex flex-col items-center justify-center transition-all cursor-pointer ${
                        isSelected 
                          ? 'bg-indigo-600 text-white shadow-2xs' 
                          : isDark 
                            ? 'text-slate-400 hover:text-white hover:bg-slate-800/60' 
                            : 'text-slate-600 hover:text-slate-900 hover:bg-white'
                      }`}
                    >
                      <span className="flex items-center gap-1">
                        {shortDay}
                        {isToday && <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-white' : 'bg-indigo-500'}`} />}
                      </span>
                      <span className={`text-[10px] ${isSelected ? 'text-indigo-100' : 'text-slate-400'}`}>
                        {count} {count === 1 ? 'class' : 'classes'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* MOBILE SINGLE DAY CARD LIST (sm:hidden) */}
              <div className="block sm:hidden space-y-2.5">
                {scheduledSlots[mobileActiveDay]?.length === 0 ? (
                  <div className={`p-6 text-center rounded-xl border ${
                    isDark ? 'bg-slate-900/40 border-slate-800 text-slate-400' : 'bg-white border-slate-200 text-slate-500'
                  }`}>
                    <p className="text-xs">No classes scheduled for {mobileActiveDay}.</p>
                  </div>
                ) : (
                  scheduledSlots[mobileActiveDay]?.map((slot, idx) => {
                    const st = getSubjectTheme(slot.subject, isDark);
                    const customTopicVal = customTopics[slot.id] || '';

                    return (
                      <div 
                        key={idx} 
                        className={`flex flex-col rounded-xl border p-3 transition-colors ${
                          isDark ? 'bg-slate-900/60 border-slate-800/80' : 'bg-white border-slate-200 shadow-2xs'
                        }`}
                      >
                        {/* Time & Status */}
                        <div className="flex justify-between items-center gap-1.5 mb-1.5">
                          <div className="flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                            <Clock size={11} className="text-slate-400" /> 
                            <span>{slot.startTime} - {slot.endTime}</span>
                          </div>
                          
                          {slot.status === 'complete' ? (
                            <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                              <CheckCircle2 size={12} /> Ready
                            </span>
                          ) : slot.status === 'draft' ? (
                            <span className="text-xs text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-1">
                              <Pencil size={12} /> Draft
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400 font-medium flex items-center gap-1">
                              <AlertCircle size={12} /> Needs plan
                            </span>
                          )}
                        </div>

                        {/* Subject & Grade */}
                        <div className="flex justify-between items-center gap-1.5 mb-2">
                          <span className={`text-xs px-2 py-0.5 rounded-md border truncate font-medium ${st.badgeBg}`}>
                            {slot.subject}
                          </span>
                          <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                            {slot.gradeLevel}
                          </span>
                        </div>

                        {/* Topic */}
                        <div className="mb-2 space-y-1">
                          <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                            {customTopicVal ? (
                              <span className="text-indigo-600 dark:text-indigo-300">{customTopicVal}</span>
                            ) : slot.topic && slot.topic.trim().toLowerCase() !== slot.subject.trim().toLowerCase() ? (
                              <span>{slot.topic}</span>
                            ) : (
                              <span className="text-slate-400 font-normal italic text-xs">Topic pending</span>
                            )}
                          </h4>

                          {slot.status !== 'complete' && (
                            <input 
                              type="text" 
                              value={customTopicVal}
                              onChange={e => setCustomTopics({ ...customTopics, [slot.id]: e.target.value })}
                              placeholder="Enter topic..."
                              className={`w-full rounded-md px-2 py-1 text-xs border focus:outline-none focus:border-indigo-500 ${
                                isDark 
                                  ? 'bg-slate-950 border-slate-800 text-white placeholder-slate-500' 
                                  : 'bg-white border-slate-200 text-slate-900 placeholder-slate-400'
                              }`}
                            />
                          )}
                        </div>

                        {/* Card Actions */}
                        {slot.status === 'complete' ? (
                          <div className="mt-auto flex items-center gap-1.5 pt-2 border-t border-slate-150 dark:border-slate-800/60">
                            <button
                              onClick={() => {
                                if (slot.historyEntryId && onEditLesson) {
                                  onEditLesson(slot.historyEntryId);
                                }
                              }}
                              className={`flex-1 py-1 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                                isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-200' : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                              }`}
                            >
                              <Pencil size={11} /> Edit Plan
                            </button>

                            {onOpenChalkboardNotes && (
                              <button
                                onClick={() => onOpenChalkboardNotes(slot.topic, slot.gradeLevel, slot.subject)}
                                className={`px-2 py-1 rounded-lg text-xs font-medium flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                                  isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-300' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                                }`}
                                title="Open Chalkboard Notes"
                              >
                                <BookOpen size={11} /> Notes
                              </button>
                            )}

                            <button
                              onClick={() => {
                                const entry = timetable.find(t => t.id === slot.timetableEntryId);
                                if (entry) {
                                  setDuplicatingSlot(entry);
                                  setDuplicatingLessonId(slot.historyEntryId || null);
                                }
                              }}
                              className={`px-2 py-1 rounded-lg text-xs cursor-pointer ${
                                isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900'
                              }`}
                              title="Duplicate to another Class"
                            >
                              <Copy size={12} />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={subscriptionActive ? () => onFixLesson(customTopicVal || slot.topic || "", slot.gradeLevel, slot.subject, slot.timetableEntryId, slot.id) : onRequestPaywall}
                            className="mt-auto w-full py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors flex items-center justify-center cursor-pointer shadow-2xs"
                          >
                            {subscriptionActive ? 'Create a Lesson' : 'Subscribe to Plan'}
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* DESKTOP 5-COLUMN KANBAN (hidden sm:grid) */}
              <div className="hidden sm:grid sm:grid-cols-5 gap-3">
                {DAYS.map(day => {
                  const slots = scheduledSlots[day] || [];
                  const isToday = currentDayName === day;

                  return (
                    <div 
                      key={day} 
                      className={`rounded-xl p-3 flex flex-col justify-between border transition-all ${
                        isDark ? 'bg-slate-900/50 border-slate-800/80' : 'bg-white border-slate-200 shadow-2xs'
                      } ${isToday ? 'ring-1 ring-indigo-500/40' : ''}`}
                    >
                      <div>
                        {/* Day Column Header */}
                        <div className="mb-2.5 flex items-center justify-between pb-2 border-b border-slate-150 dark:border-slate-800">
                          <div className="flex items-center gap-1.5">
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white">{day}</h3>
                            {isToday && (
                              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" title="Today" />
                            )}
                          </div>
                          <span className="text-xs font-semibold px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                            {slots.length}
                          </span>
                        </div>

                        {/* Day's Lessons List */}
                        {slots.length === 0 ? (
                          <div className="py-6 text-center text-xs text-slate-400 italic">
                            No classes
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {slots.map((slot, idx) => {
                              const st = getSubjectTheme(slot.subject, isDark);
                              const customTopicVal = customTopics[slot.id] || '';
                              
                              return (
                                <div 
                                  key={idx} 
                                  className={`flex flex-col rounded-lg border p-2.5 transition-all ${
                                    isDark ? 'bg-slate-950/60 border-slate-800/80 hover:border-slate-700' : 'bg-slate-50/70 border-slate-200 hover:border-slate-300'
                                  }`}
                                >
                                  {/* Card Header Row 1: Time Range & Status */}
                                  <div className="flex justify-between items-center gap-1.5 mb-1.5">
                                    <div className="flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                      <Clock size={11} className="text-slate-400" /> 
                                      <span>{slot.startTime} - {slot.endTime}</span>
                                    </div>
                                    
                                    {slot.status === 'complete' ? (
                                      <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-0.5">
                                        <CheckCircle2 size={11} /> Ready
                                      </span>
                                    ) : slot.status === 'draft' ? (
                                      <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-0.5">
                                        <Pencil size={11} /> Draft
                                      </span>
                                    ) : (
                                      <span className="text-[11px] text-slate-400 font-medium flex items-center gap-0.5">
                                        <AlertCircle size={11} /> Needs plan
                                      </span>
                                    )}
                                  </div>

                                  {/* Card Header Row 2: Subject Badge & Grade Level */}
                                  <div className="flex justify-between items-center gap-1.5 mb-2">
                                    <span className={`text-[11px] px-1.5 py-0.5 rounded border truncate font-medium ${st.badgeBg}`}>
                                      {slot.subject}
                                    </span>

                                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                                      {slot.gradeLevel}
                                    </span>
                                  </div>

                                  {/* Card Body */}
                                  <div className="mb-2 space-y-1">
                                    <h4 className="text-xs sm:text-[13px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                                      {customTopicVal ? (
                                        <span className="text-indigo-600 dark:text-indigo-300">{customTopicVal}</span>
                                      ) : slot.topic && slot.topic.trim().toLowerCase() !== slot.subject.trim().toLowerCase() ? (
                                        <span>{slot.topic}</span>
                                      ) : (
                                        <span className="text-slate-400 font-normal italic text-xs">Topic pending</span>
                                      )}
                                    </h4>

                                    {/* Custom Topic Input for pending slots */}
                                    {slot.status !== 'complete' && (
                                      <div className="pt-0.5">
                                        <input 
                                          type="text" 
                                          value={customTopicVal}
                                          onChange={e => setCustomTopics({ ...customTopics, [slot.id]: e.target.value })}
                                          placeholder="Enter topic..."
                                          className={`w-full rounded px-2 py-1 text-xs border focus:outline-none focus:border-indigo-500 ${
                                            isDark 
                                              ? 'bg-slate-900 border-slate-800 text-white placeholder-slate-500' 
                                              : 'bg-white border-slate-200 text-slate-900 placeholder-slate-400'
                                          }`}
                                        />
                                      </div>
                                    )}
                                  </div>

                                  {/* Action Buttons */}
                                  {slot.status === 'complete' ? (
                                    <div className="mt-auto flex items-center gap-1 pt-2 border-t border-slate-150 dark:border-slate-800/60">
                                      <button
                                        onClick={() => {
                                          if (slot.historyEntryId && onEditLesson) {
                                            onEditLesson(slot.historyEntryId);
                                          }
                                        }}
                                        className={`flex-1 py-1 rounded text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                                          isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-200' : 'bg-slate-200/80 hover:bg-slate-300 text-slate-800'
                                        }`}
                                      >
                                        <Pencil size={10} /> Edit
                                      </button>

                                      {onOpenChalkboardNotes && (
                                        <button
                                          onClick={() => onOpenChalkboardNotes(slot.topic, slot.gradeLevel, slot.subject)}
                                          className={`px-1.5 py-1 rounded text-[11px] font-medium flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                                            isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-300' : 'bg-slate-200/80 hover:bg-slate-300 text-slate-700'
                                          }`}
                                          title="Chalkboard Notes"
                                        >
                                          <BookOpen size={10} />
                                        </button>
                                      )}

                                      <button
                                        onClick={() => {
                                          const entry = timetable.find(t => t.id === slot.timetableEntryId);
                                          if (entry) {
                                            setDuplicatingSlot(entry);
                                            setDuplicatingLessonId(slot.historyEntryId || null);
                                          }
                                        }}
                                        className={`px-1.5 py-1 rounded text-xs cursor-pointer ${
                                          isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white' : 'bg-slate-200/80 hover:bg-slate-300 text-slate-600 hover:text-slate-900'
                                        }`}
                                        title="Duplicate to another Class"
                                      >
                                        <Copy size={11} />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      onClick={subscriptionActive ? () => onFixLesson(customTopicVal || slot.topic || "", slot.gradeLevel, slot.subject, slot.timetableEntryId, slot.id) : onRequestPaywall}
                                      className="mt-auto w-full py-1 rounded text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors flex items-center justify-center cursor-pointer shadow-2xs"
                                    >
                                      {subscriptionActive ? 'Create Lesson' : 'Subscribe'}
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* 3. DOCKED UTILITIES: RECENT RESOURCES & SUBMISSIONS */}
        <div className="pt-6 border-t border-slate-200 dark:border-slate-800/80 space-y-6">
          {/* Recent Teaching Resources */}
          {recentTeachingAssets.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Recent Resources
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigateTab && onNavigateTab('history')}
                  className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer flex items-center gap-1 font-medium transition-colors"
                >
                  <span>View all history</span>
                  <ArrowRight size={12} />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {recentTeachingAssets.map((asset) => {
                  const isQuiz = asset.type === 'quiz';
                  const isWeekly = asset.type === 'weekly';

                  return (
                    <div
                      key={asset.id}
                      onClick={() => onOpenHistoryEntry && onOpenHistoryEntry(asset)}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-2.5 cursor-pointer transition-all ${
                        isDark 
                          ? 'bg-slate-900/50 border-slate-800/80 hover:bg-slate-800/60 hover:border-slate-700' 
                          : 'bg-white border-slate-200 hover:bg-slate-50 hover:border-slate-300 shadow-2xs'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {isQuiz ? <Layers size={15} className="text-slate-400 shrink-0" /> : isWeekly ? <Calendar size={15} className="text-slate-400 shrink-0" /> : <FileText size={15} className="text-slate-400 shrink-0" />}
                        <div className="min-w-0">
                          <h4 className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {asset.topic || 'Untitled Asset'}
                          </h4>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {asset.grade} {asset.date ? `· ${asset.date}` : ''}
                          </p>
                        </div>
                      </div>

                      <span className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 font-medium shrink-0">Continue →</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Lesson Plan Submissions Status */}
          {submittedPlans.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Shield size={15} className="text-slate-400" />
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    Lesson Plan Submissions
                  </h3>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-600 dark:text-slate-400">
                    <strong className="text-slate-900 dark:text-white font-semibold">{submittedPlans.filter(p => p.status === 'approved').length}</strong> Approved
                  </span>
                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <span className="text-slate-600 dark:text-slate-400">
                    <strong className="text-slate-900 dark:text-white font-semibold">{submittedPlans.filter(p => p.status !== 'approved' && p.status !== 'rejected').length}</strong> Pending
                  </span>
                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <span className="text-slate-600 dark:text-slate-400">
                    <strong className="text-slate-900 dark:text-white font-semibold">{submittedPlans.filter(p => p.status === 'rejected').length}</strong> Revisions
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {submittedPlans.slice(0, 3).map((plan) => {
                  const isApproved = plan.status === 'approved';
                  const isRejected = plan.status === 'rejected';

                  return (
                    <div
                      key={plan.id}
                      className={`p-3.5 rounded-xl border text-xs flex flex-col justify-between gap-2.5 transition-colors ${
                        isDark ? 'border-slate-800/80 bg-slate-900/50' : 'border-slate-200 bg-white shadow-2xs'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-xs sm:text-sm text-slate-900 dark:text-slate-100 truncate">{plan.topic || 'Untitled Plan'}</span>
                          {isApproved && <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold shrink-0">Approved</span>}
                          {isRejected && <span className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold shrink-0">Revision Needed</span>}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{plan.subject} · {plan.gradeLevel}</p>
                      </div>

                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                        {isRejected ? (
                          <button
                            type="button"
                            onClick={() => onOpenRevision && onOpenRevision(plan)}
                            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
                          >
                            <span>Open & Revise</span> <ArrowUpRight size={12} />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onOpenHistoryEntry && onOpenHistoryEntry(plan)}
                            className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer font-medium"
                          >
                            View Plan
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Duplication Modal */}
      {duplicatingSlot && duplicatingLessonId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-md p-4 animate-in fade-in">
          <div className={`border rounded-2xl p-6 max-w-md w-full shadow-2xl ${
            isDark ? 'bg-[#0f1422] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className="flex justify-between items-center mb-3">
              <h3 className="text-base font-bold">Duplicate Lesson Plan</h3>
              <button 
                onClick={() => { setDuplicatingSlot(null); setDuplicatingLessonId(null); }}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
              >
                <X size={16} />
              </button>
            </div>
            
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Select a scheduled class slot to copy this lesson plan into.
            </p>
            
            <div className="space-y-2 mb-5 max-h-56 overflow-y-auto custom-scrollbar">
              {timetable
                .filter(t => t.id !== duplicatingSlot.id && t.subject === duplicatingSlot.subject)
                .map(t => {
                  const existingLesson = targetWeekLessons.some(l => l.timetableEntryId === t.id && l.status === 'complete');
                  return (
                    <button 
                      key={t.id}
                      disabled={existingLesson}
                      onClick={() => {
                        const lessonToCopy = history.find(l => l.id === duplicatingLessonId);
                        if (lessonToCopy) {
                          onDuplicateLesson(lessonToCopy, t);
                          setDuplicatingSlot(null);
                          setDuplicatingLessonId(null);
                        }
                      }}
                      className={`w-full flex items-center justify-between p-3 rounded-lg border text-left text-xs transition-all ${
                        existingLesson 
                          ? (isDark ? 'bg-slate-900/40 border-slate-800 text-slate-500' : 'bg-slate-100 border-slate-200 text-slate-400') + ' cursor-not-allowed'
                          : isDark ? 'bg-slate-900 border-slate-800 hover:border-indigo-500/50 hover:bg-slate-800 text-slate-200 cursor-pointer' : 'bg-slate-50 border-slate-200 hover:border-indigo-400 hover:bg-slate-100 text-slate-800 cursor-pointer'
                      }`}
                    >
                      <div>
                        <p className="font-bold">{t.dayOfWeek} · {t.gradeLevel}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{t.startTime} - {t.endTime}</p>
                      </div>
                      {existingLesson && (
                        <span className="text-[10px] font-semibold bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-2 py-0.5 rounded">
                          Has Plan
                        </span>
                      )}
                    </button>
                  );
                })}
              
              {timetable.filter(t => t.id !== duplicatingSlot.id && t.subject === duplicatingSlot.subject).length === 0 && (
                <div className="p-4 text-center bg-slate-50 dark:bg-slate-900/50 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-xs italic">
                  No other classes scheduled for {duplicatingSlot.subject}.
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <button 
                onClick={() => { setDuplicatingSlot(null); setDuplicatingLessonId(null); }} 
                className={`w-full font-semibold py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                  isDark ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
