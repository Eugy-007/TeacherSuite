import React, { useState, useEffect, useMemo } from 'react';
import { 
  Calendar as CalendarIcon, Clock, BookOpen, 
  ChevronLeft, ChevronRight, Plus, Copy, Pencil, 
  FileText, Check, X, Shield, ArrowUpRight, CheckCircle2, AlertCircle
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
  onSetupTimetable: (preset?: 'primary' | 'jhs') => void;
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

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

const QUICK_SUGGESTIONS = [
  'Fractions & Decimals',
  '1992 Constitution',
  'Magnetism',
  'Cell Biology'
];

const PERIOD_ROWS = [
  { id: 1, name: 'Period 1', time: '08:00 – 09:00' },
  { id: 2, name: 'Period 2', time: '09:00 – 10:00' },
  { id: 3, name: 'Period 3', time: '10:30 – 11:30' },
  { id: 4, name: 'Period 4', time: '11:30 – 12:30' },
  { id: 5, name: 'Period 5', time: '13:00 – 14:00' }
];

interface ResourceRow {
  id: string;
  topic: string;
  type: string;
  grade: string;
  lastEditedText: string;
  rawItem?: HistoryEntry;
}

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
  const [weekOffset, setWeekOffset] = useState(0);
  const [quickTopic, setQuickTopic] = useState('');
  const [duplicatingSlot, setDuplicatingSlot] = useState<TimetableEntry | null>(null);
  const [duplicatingLessonId, setDuplicatingLessonId] = useState<string | null>(null);
  const [schoolNotices, setSchoolNotices] = useState<any[]>([]);
  const [submittedPlans, setSubmittedPlans] = useState<any[]>([]);
  const [isHeadteacher, setIsHeadteacher] = useState(false);

  // Fetch school notices & submitted plans if user is linked to a school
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
        console.warn('Could not load submitted plans:', err);
      }
    };

    fetchSubmissions();
    return () => unsub();
  }, [user]);

  // Dynamic Week & Date calculations matching screenshot
  const weekInfo = useMemo(() => {
    const now = new Date();
    const dayOfWeek = now.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const daysToMonday = isWeekend ? (dayOfWeek === 0 ? 1 : 2) : (1 - dayOfWeek);
    
    const monday = new Date(now);
    monday.setDate(now.getDate() + daysToMonday + (weekOffset * 7));
    monday.setHours(0, 0, 0, 0);

    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    const shortMonthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const shortDayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const fullDayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    const days = [0, 1, 2, 3, 4].map(offset => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + offset);
      const isToday = d.toDateString() === now.toDateString();
      return {
        date: d,
        dayNum: d.getDate(),
        shortName: shortDayNames[d.getDay()],
        fullName: fullDayNames[d.getDay()],
        isToday
      };
    });

    const friday = days[4].date;
    const term = 1;
    const weekNum = 5 + weekOffset;

    const headerRange = `Mon ${days[0].dayNum} – Fri ${days[4].dayNum} ${monthNames[friday.getMonth()]} ${friday.getFullYear()} · Term ${term}, Week ${Math.max(1, weekNum)}`;

    const todayDayObj = days.find(d => d.isToday) || {
      fullName: fullDayNames[now.getDay()] || 'Thursday',
      dayNum: now.getDate()
    };
    const todayLabel = `Today · ${todayDayObj.fullName} ${todayDayObj.dayNum} ${shortMonthNames[now.getMonth()]}`;

    return {
      monday,
      friday,
      days,
      headerRange,
      todayLabel,
      term,
      weekNum: Math.max(1, weekNum)
    };
  }, [weekOffset]);

  // Lessons within the target week
  const targetWeekLessons = useMemo(() => {
    const monday = weekInfo.monday;
    const friday = new Date(weekInfo.friday);
    friday.setHours(23, 59, 59, 999);

    return lessons.filter(l => {
      const d = new Date(l.date);
      return d >= monday && d <= friday;
    });
  }, [lessons, weekInfo]);

  // Classes scheduled for today
  const todayClasses = useMemo(() => {
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const todayName = dayNames[new Date().getDay()];
    return timetable.filter(t => t.dayOfWeek === todayName);
  }, [timetable]);

  // Fallback demo recent resources matching user screenshot when history is sparse
  const sampleRecentResources = useMemo<ResourceRow[]>(() => {
    return [
      {
        id: 'sample-1',
        topic: 'Effects of human activities on the environment',
        type: 'weekly',
        grade: 'Grade 4',
        lastEditedText: 'Mon 5 Oct, 16:01'
      },
      {
        id: 'sample-2',
        topic: 'How major kingdoms were formed and re...',
        type: 'weekly',
        grade: 'Grade 4',
        lastEditedText: 'Mon 5 Oct, 15:54'
      },
      {
        id: 'sample-3',
        topic: 'Performing Artworks created by some gh...',
        type: 'weekly',
        grade: 'Grade 4',
        lastEditedText: 'Mon 5 Oct, 15:42'
      }
    ];
  }, []);

  const displayResources = useMemo<ResourceRow[]>(() => {
    if (history.length >= 3) {
      return history.slice(0, 5).map(item => {
        const dateObj = new Date(item.createdAt || Date.now());
        const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const formattedDate = `${days[dateObj.getDay()]} ${dateObj.getDate()} ${months[dateObj.getMonth()]}, ${String(dateObj.getHours()).padStart(2, '0')}:${String(dateObj.getMinutes()).padStart(2, '0')}`;
        return {
          id: item.id,
          topic: item.topic || 'Untitled lesson',
          type: item.type || 'lesson',
          grade: item.grade || 'Grade 4',
          lastEditedText: formattedDate,
          rawItem: item
        };
      });
    }

    if (history.length > 0) {
      const real = history.map(item => {
        const dateObj = new Date(item.createdAt || Date.now());
        const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const formattedDate = `${days[dateObj.getDay()]} ${dateObj.getDate()} ${months[dateObj.getMonth()]}, ${String(dateObj.getHours()).padStart(2, '0')}:${String(dateObj.getMinutes()).padStart(2, '0')}`;
        return {
          id: item.id,
          topic: item.topic || 'Untitled lesson',
          type: item.type || 'lesson',
          grade: item.grade || 'Grade 4',
          lastEditedText: formattedDate,
          rawItem: item
        };
      });
      const remaining = sampleRecentResources.slice(0, 3 - real.length);
      return [...real, ...remaining];
    }

    return sampleRecentResources;
  }, [history, sampleRecentResources]);

  const lastEditedCaption = useMemo(() => {
    if (displayResources.length > 0) {
      return `Last edited ${displayResources[0].lastEditedText.split(',')[0]}`;
    }
    return 'Last edited Mon 5 Oct';
  }, [displayResources]);

  const handleCreateQuickLesson = () => {
    if (!quickTopic.trim()) return;
    onFixLesson(quickTopic.trim(), 'Basic 4 (Class 4)', 'Science');
  };

  const handleOpenRevisionNotes = () => {
    if (onOpenChalkboardNotes) {
      onOpenChalkboardNotes(quickTopic.trim() || 'Science', 'Basic 4 (Class 4)', 'Science');
    } else if (onNavigateTab) {
      onNavigateTab('resources');
    }
  };

  return (
    <div className={`h-full w-full overflow-y-auto ${isDark ? 'bg-[#0b0f19] text-slate-100' : 'bg-[#f8fafc] text-slate-900'} p-4 sm:p-6 md:p-8 pb-32 animate-in fade-in duration-200 custom-scrollbar relative font-sans`}>
      <div className="mx-auto max-w-7xl space-y-6 relative z-10">
        
        {/* TOP HEADER: Weekly schedule */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Weekly schedule
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 font-normal">
              {weekInfo.headerRange}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Segmented Date Navigation [ < ] [ Today ] [ > ] */}
            <div className={`flex items-center rounded-lg border overflow-hidden shadow-2xs divide-x ${
              isDark ? 'bg-slate-900 border-slate-800 divide-slate-800' : 'bg-white border-slate-200 divide-slate-200'
            }`}>
              <button
                type="button"
                onClick={() => setWeekOffset(prev => prev - 1)}
                className={`p-2 transition-colors cursor-pointer ${
                  isDark ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-50 text-slate-600'
                }`}
                title="Previous week"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                onClick={() => setWeekOffset(0)}
                className={`px-3 py-1.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  isDark ? 'hover:bg-slate-800 text-slate-200' : 'hover:bg-slate-50 text-slate-700'
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setWeekOffset(prev => prev + 1)}
                className={`p-2 transition-colors cursor-pointer ${
                  isDark ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-50 text-slate-600'
                }`}
                title="Next week"
              >
                <ChevronRight size={16} />
              </button>
            </div>

            {/* + New lesson button */}
            <button
              type="button"
              onClick={() => onFixLesson('', 'Basic 4 (Class 4)', 'Science')}
              className="px-4 py-2 bg-[#4338CA] hover:bg-[#3730A3] text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-98"
            >
              <Plus size={16} />
              <span>New lesson</span>
            </button>
          </div>
        </div>

        {/* TIMETABLE SETUP CALLOUT BANNER */}
        {timetable.length === 0 && (
          <div className={`p-4 sm:p-5 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all shadow-xs ${
            isDark 
              ? 'bg-[#141b2d] border-indigo-900/50' 
              : 'bg-[#EEF2FF] border-[#E0E7FF]'
          }`}>
            <div className="flex items-center gap-3.5">
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border shadow-2xs ${
                isDark 
                  ? 'bg-slate-800 border-indigo-900/60 text-indigo-400' 
                  : 'bg-white border-[#E0E7FF] text-[#4338CA]'
              }`}>
                <CalendarIcon size={20} />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Your timetable isn't set up yet
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5 font-normal">
                  Add your periods and classes to see today's lessons and track planning for each day.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => onSetupTimetable('primary')}
                className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold border transition-colors shadow-2xs cursor-pointer ${
                  isDark 
                    ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700' 
                    : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                Use a template
              </button>
              <button
                type="button"
                onClick={() => onSetupTimetable()}
                className="px-4 py-2 bg-[#4338CA] hover:bg-[#3730A3] text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors shadow-xs cursor-pointer active:scale-98"
              >
                Set up timetable
              </button>
            </div>
          </div>
        )}

        {/* 3-METRIC EXECUTIVE STATS ROW */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Card 1: Today */}
          <div className={`p-5 rounded-2xl border shadow-xs transition-all ${
            isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200/90'
          }`}>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {weekInfo.todayLabel}
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1.5 mb-1 tracking-tight">
              {timetable.length === 0 ? 'Not available' : `${todayClasses.length} ${todayClasses.length === 1 ? 'class' : 'classes'}`}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {timetable.length === 0 ? "Set up your timetable to see today's classes" : (todayClasses[0] ? `Next: ${todayClasses[0].subject} (${todayClasses[0].startTime})` : 'Free preparation day')}
            </p>
          </div>

          {/* Card 2: Lessons scheduled this week */}
          <div className={`p-5 rounded-2xl border shadow-xs transition-all ${
            isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200/90'
          }`}>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Lessons scheduled this week
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1.5 mb-1 tracking-tight">
              {targetWeekLessons.length}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Week {weekInfo.weekNum} of Term {weekInfo.term}
            </p>
          </div>

          {/* Card 3: Recent resources */}
          <div className={`p-5 rounded-2xl border shadow-xs transition-all ${
            isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200/90'
          }`}>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Recent resources
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1.5 mb-1 tracking-tight">
              {displayResources.length}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lastEditedCaption}
            </p>
          </div>
        </div>

        {/* MAIN SECTION: 2-COLUMN LAYOUT (TIMETABLE GRID + QUICK PLAN & REVISION) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          
          {/* LEFT: Timetable Card (~68% width) */}
          <div className={`lg:col-span-8 p-5 sm:p-6 rounded-2xl border shadow-xs flex flex-col ${
            isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200/90'
          }`}>
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  Timetable
                </h2>
                <p className="text-xs text-slate-400 dark:text-slate-500 font-medium mt-0.5">
                  {targetWeekLessons.length} lessons scheduled · layout preview
                </p>
              </div>

              <button
                type="button"
                onClick={() => onSetupTimetable()}
                className="text-xs sm:text-sm font-semibold text-[#4338CA] dark:text-indigo-400 hover:underline cursor-pointer"
              >
                Edit periods
              </button>
            </div>

            {/* Timetable Grid Table */}
            <div className="overflow-x-auto pt-4 custom-scrollbar">
              <div className="min-w-[560px]">
                {/* Column Headers: Days of the week */}
                <div className="grid grid-cols-6 gap-2 pb-3 items-center text-center">
                  <div className="text-left text-xs font-semibold text-slate-400"></div>
                  {weekInfo.days.map((d) => (
                    <div key={d.fullName} className="flex items-center justify-center gap-1.5">
                      <span className={`text-xs font-bold ${
                        d.isToday 
                          ? 'text-[#4338CA] dark:text-indigo-400' 
                          : 'text-slate-700 dark:text-slate-300'
                      }`}>
                        {d.shortName} <span className="font-normal">{d.dayNum}</span>
                      </span>
                      {d.isToday && (
                        <span className="bg-[#EEF2FF] dark:bg-indigo-950/80 text-[#4338CA] dark:text-indigo-300 text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                          Today
                        </span>
                      )}
                    </div>
                  ))}
                </div>

                {/* Period Rows */}
                <div className="space-y-2.5">
                  {PERIOD_ROWS.map((period, pIdx) => (
                    <div key={period.id} className="grid grid-cols-6 gap-2 items-center">
                      {/* Period Label on Left */}
                      <div className="text-xs font-medium text-slate-500 dark:text-slate-400 text-left pr-2 truncate">
                        {period.name}
                      </div>

                      {/* 5 Day Cells */}
                      {weekInfo.days.map((d) => {
                        const dayLessons = targetWeekLessons.filter(l => l.dayOfWeek === d.fullName);
                        const lessonForSlot = dayLessons[pIdx];

                        const dayTimetable = timetable.filter(t => t.dayOfWeek === d.fullName);
                        const timetableForSlot = dayTimetable[pIdx];

                        if (lessonForSlot) {
                          return (
                            <div
                              key={d.fullName}
                              onClick={() => {
                                if (lessonForSlot.historyEntryId && onEditLesson) {
                                  onEditLesson(lessonForSlot.historyEntryId);
                                } else {
                                  onFixLesson(lessonForSlot.topic || '', lessonForSlot.gradeLevel, lessonForSlot.subject);
                                }
                              }}
                              className={`h-16 rounded-xl border p-2 flex flex-col justify-between transition-all cursor-pointer ${
                                isDark 
                                  ? 'bg-slate-800/80 border-slate-700 hover:border-indigo-500' 
                                  : 'bg-indigo-50/60 border-indigo-200 hover:border-indigo-400'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[10px] font-bold text-indigo-700 dark:text-indigo-300 truncate">
                                  {lessonForSlot.subject}
                                </span>
                                <span className="text-[9px] text-slate-500 shrink-0">
                                  {lessonForSlot.gradeLevel}
                                </span>
                              </div>
                              <p className="text-[11px] font-medium text-slate-900 dark:text-slate-100 truncate">
                                {lessonForSlot.topic || 'Topic pending'}
                              </p>
                            </div>
                          );
                        }

                        if (timetableForSlot) {
                          return (
                            <div
                              key={d.fullName}
                              onClick={() => onFixLesson('', timetableForSlot.gradeLevel, timetableForSlot.subject, timetableForSlot.id)}
                              className={`h-16 rounded-xl border p-2 flex flex-col justify-between transition-all cursor-pointer group ${
                                d.isToday
                                  ? isDark ? 'bg-indigo-950/30 border-indigo-800/80 hover:border-indigo-500' : 'bg-[#F4F7FF] border-indigo-200 hover:border-indigo-400'
                                  : isDark ? 'bg-slate-900/60 border-slate-800 hover:border-slate-700' : 'bg-slate-50/80 border-slate-200 hover:border-slate-300'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[10px] font-semibold text-slate-700 dark:text-slate-300 truncate">
                                  {timetableForSlot.subject}
                                </span>
                                <span className="text-[9px] text-slate-400">
                                  {timetableForSlot.gradeLevel}
                                </span>
                              </div>
                              <div className="flex items-center gap-1 text-[10px] text-indigo-600 dark:text-indigo-400 font-medium">
                                <Plus size={10} />
                                <span>Plan lesson</span>
                              </div>
                            </div>
                          );
                        }

                        // Empty Slot matching screenshot dashed style
                        return (
                          <div
                            key={d.fullName}
                            onClick={() => onFixLesson('', 'Basic 4 (Class 4)', 'Science')}
                            className={`h-16 rounded-xl border border-dashed transition-all cursor-pointer flex items-center justify-center group ${
                              d.isToday
                                ? isDark 
                                  ? 'bg-indigo-950/20 border-indigo-900/60 hover:border-indigo-600' 
                                  : 'bg-[#F4F7FF] border-[#C7D2FE] hover:border-[#818CF8]'
                                : isDark 
                                  ? 'bg-slate-900/40 border-slate-800 hover:border-slate-700' 
                                  : 'bg-slate-50/40 border-slate-200 hover:border-slate-300'
                            }`}
                            title={`Add lesson for ${d.fullName} ${period.name}`}
                          >
                            <Plus size={14} className="text-slate-300 dark:text-slate-700 group-hover:text-indigo-500 transition-colors" />
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: Quick plan & Revision notes cards (~32% width) */}
          <div className="lg:col-span-4 flex flex-col gap-4">
            
            {/* CARD 1: Quick plan */}
            <div className={`p-5 rounded-2xl border shadow-xs ${
              isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200/90'
            }`}>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Quick plan
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Enter a topic to draft a standards-aligned lesson.
              </p>

              <div className="mt-4 space-y-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                  Topic
                </label>
                <input
                  type="text"
                  value={quickTopic}
                  onChange={(e) => setQuickTopic(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCreateQuickLesson();
                  }}
                  placeholder="e.g. Photosynthesis, Fractions"
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 ${
                    isDark 
                      ? 'bg-slate-950 border-slate-700 text-white placeholder-slate-500' 
                      : 'bg-white border-slate-200 text-slate-900 placeholder-slate-400'
                  }`}
                />
              </div>

              {/* Quick Suggestion Pills */}
              <div className="flex flex-wrap gap-1.5 mt-3">
                {QUICK_SUGGESTIONS.map((sug) => (
                  <button
                    key={sug}
                    type="button"
                    onClick={() => setQuickTopic(sug)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      quickTopic === sug
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                        : isDark
                          ? 'bg-slate-800 text-slate-300 border-slate-700 hover:border-indigo-400 hover:text-white'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-400 hover:text-indigo-600'
                    }`}
                  >
                    {sug}
                  </button>
                ))}
              </div>

              {/* Bottom Action Row */}
              <div className="mt-5 flex items-center gap-3">
                <button
                  type="button"
                  disabled={!quickTopic.trim()}
                  onClick={handleCreateQuickLesson}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all shadow-xs flex items-center gap-1.5 ${
                    quickTopic.trim()
                      ? 'bg-[#4338CA] hover:bg-[#3730A3] text-white cursor-pointer active:scale-98'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-700 cursor-not-allowed'
                  }`}
                >
                  Create lesson
                </button>
                <span className="text-xs text-slate-400 dark:text-slate-500 font-normal">
                  {quickTopic.trim() ? 'Press Enter to continue' : 'Enter a topic to continue'}
                </span>
              </div>
            </div>

            {/* CARD 2: Revision notes */}
            <div className={`p-5 rounded-2xl border shadow-xs flex items-center justify-between gap-4 ${
              isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200/90'
            }`}>
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Revision notes
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Turn a topic into short study notes.
                </p>
              </div>

              <button
                type="button"
                onClick={handleOpenRevisionNotes}
                className={`px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold border transition-colors shadow-2xs shrink-0 cursor-pointer ${
                  isDark 
                    ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700' 
                    : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                Open
              </button>
            </div>
          </div>
        </div>

        {/* BOTTOM SECTION: RECENT RESOURCES TABLE */}
        <div className={`p-5 sm:p-6 rounded-2xl border shadow-xs overflow-hidden ${
          isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200/90'
        }`}>
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Recent resources
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab && onNavigateTab('history')}
              className="text-xs sm:text-sm font-semibold text-[#4338CA] dark:text-indigo-400 hover:underline cursor-pointer"
            >
              View all
            </button>
          </div>

          {/* Table */}
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left border-collapse min-w-[560px]">
              <thead>
                <tr className="border-b border-slate-150 dark:border-slate-800 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  <th className="py-3 px-3">Title</th>
                  <th className="py-3 px-3">Type</th>
                  <th className="py-3 px-3">Class</th>
                  <th className="py-3 px-3">Last edited</th>
                  <th className="py-3 px-3 text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs sm:text-sm">
                {displayResources.map((res) => (
                  <tr 
                    key={res.id} 
                    className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors group"
                  >
                    {/* TITLE */}
                    <td className="py-3.5 px-3 font-semibold text-slate-900 dark:text-slate-100 max-w-xs truncate">
                      {res.topic}
                    </td>

                    {/* TYPE */}
                    <td className="py-3.5 px-3">
                      <span className={`inline-block px-2.5 py-1 rounded-md text-xs font-medium ${
                        isDark 
                          ? 'bg-slate-800 text-slate-300' 
                          : 'bg-slate-100 text-slate-600'
                      }`}>
                        Lesson plan
                      </span>
                    </td>

                    {/* CLASS */}
                    <td className="py-3.5 px-3 text-slate-600 dark:text-slate-400 font-medium">
                      {res.grade}
                    </td>

                    {/* LAST EDITED */}
                    <td className="py-3.5 px-3 text-slate-500 dark:text-slate-400">
                      {res.lastEditedText}
                    </td>

                    {/* ACTION */}
                    <td className="py-3.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          if (res.rawItem && onOpenHistoryEntry) {
                            onOpenHistoryEntry(res.rawItem);
                          } else {
                            onFixLesson(res.topic, res.grade, 'Science');
                          }
                        }}
                        className="text-xs sm:text-sm font-semibold text-[#4338CA] dark:text-indigo-400 hover:underline cursor-pointer"
                      >
                        Continue
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Lesson Plan Submissions Status (if school user) */}
        {submittedPlans.length > 0 && (
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield size={15} className="text-slate-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Headteacher Submissions & Approvals
                </h3>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-600 dark:text-slate-400">
                  <strong className="text-slate-900 dark:text-white font-semibold">{submittedPlans.filter(p => p.status === 'approved').length}</strong> Approved
                </span>
                <span>·</span>
                <span className="text-slate-600 dark:text-slate-400">
                  <strong className="text-slate-900 dark:text-white font-semibold">{submittedPlans.filter(p => p.status === 'rejected').length}</strong> Revisions
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {submittedPlans.slice(0, 3).map((plan) => (
                <div
                  key={plan.id}
                  className={`p-3 rounded-xl border text-xs flex flex-col justify-between gap-2 ${
                    isDark ? 'border-slate-800 bg-slate-900/50' : 'border-slate-200 bg-white'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">{plan.topic || 'Untitled Plan'}</span>
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        plan.status === 'approved' ? 'bg-emerald-100 text-emerald-700' : plan.status === 'rejected' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'
                      }`}>
                        {plan.status || 'pending'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">{plan.subject} · {plan.gradeLevel}</p>
                  </div>
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                    <button
                      type="button"
                      onClick={() => onOpenHistoryEntry && onOpenHistoryEntry(plan)}
                      className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      View Plan →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
