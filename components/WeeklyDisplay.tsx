import React, { useRef, useState, useMemo, useEffect, useCallback } from 'react';
import { WeeklyPlan, WeeklyLesson } from '../types';
import { ThemeColors, isDarkTheme } from '../themes';
import { 
  Calendar as CalendarIcon, Download, Printer, Edit3, Save, X, GripVertical, 
  Sparkles, ArrowRight, BookOpen, Clock, Layers, Plus, Check, Undo2
} from 'lucide-react';
import FileSaver from 'file-saver';
import { useToast } from './GlobalToastContext';

// Declare html2pdf
declare var html2pdf: any;

const SUBJECTS = [
  'Science',
  'Mathematics',
  'English Language',
  'Social Studies',
  'Computing / ICT',
  'Religious and Moral Education (RME)',
  'Creative Arts and Design',
  'Our World Our People (OWOP)',
  'Ghanaian Language',
  'Physical and Health Education',
  'Career Technology',
  'French'
];

const GRADE_LEVELS = [
  'Kindergarten 1 (KG 1)',
  'Kindergarten 2 (KG 2)',
  'Basic 1 (Class 1)',
  'Basic 2 (Class 2)',
  'Basic 3 (Class 3)',
  'Basic 4 (Class 4)',
  'Basic 5 (Class 5)',
  'Basic 6 (Class 6)',
  'JHS 1 (Basic 7)',
  'JHS 2 (Basic 8)',
  'JHS 3 (Basic 9)',
  'SHS 1',
  'SHS 2',
  'SHS 3'
];

const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

interface WeeklyDisplayProps {
  plan: WeeklyPlan | null;
  isLoading: boolean;
  loadingStatus?: string;
  theme: ThemeColors;
  onPlanUpdate?: (plan: WeeklyPlan) => void;
  // Studio Creation Form Props
  topic?: string;
  setTopic?: (topic: string) => void;
  grade?: string;
  setGrade?: (grade: string) => void;
  subject?: string;
  setSubject?: (subject: string) => void;
  selectedDays?: string[];
  setSelectedDays?: (days: string[]) => void;
  onGenerate?: () => void;
  onNewPlan?: () => void;
  savedHistory?: any[];
  onOpenHistoryEntry?: (entry: any) => void;
}

export const WeeklyDisplay: React.FC<WeeklyDisplayProps> = ({ 
  plan, 
  isLoading, 
  loadingStatus, 
  theme, 
  onPlanUpdate,
  topic = '',
  setTopic,
  grade = 'Basic 4 (Class 4)',
  setGrade,
  subject = 'Science',
  setSubject,
  selectedDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
  setSelectedDays,
  onGenerate,
  onNewPlan,
  savedHistory = [],
  onOpenHistoryEntry
}) => {
  const contentRef = useRef<HTMLDivElement>(null);
  const isDark = theme ? isDarkTheme(theme.id) : true;
  const { showError, showSuccess } = useToast();

  const [isEditingHeader, setIsEditingHeader] = useState(false);
  const [headerValues, setHeaderValues] = useState<{weekTopic: string, gradeLevel: string, subject: string} | null>(null);

  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editValues, setEditValues] = useState<WeeklyLesson | null>(null);

  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  // Global keyboard shortcut: Cmd+N / Ctrl+N to start a new weekly plan
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'n') {
        const target = e.target as HTMLElement;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
          return;
        }
        e.preventDefault();
        if (onNewPlan) {
          onNewPlan();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onNewPlan]);

  const displayLessons = useMemo(() => {
    return plan?.lessons || [];
  }, [plan?.lessons]);

  const getSubjectIcon = (sub: string) => {
    const s = sub?.toLowerCase() || '';
    if (s.includes('science')) return '🧪';
    if (s.includes('math')) return '🔢';
    if (s.includes('art')) return '🎨';
    if (s.includes('english') || s.includes('literacy') || s.includes('writing')) return '📖';
    if (s.includes('history') || s.includes('social')) return '🏛️';
    if (s.includes('geo') || s.includes('world')) return '🌍';
    if (s.includes('music')) return '🎵';
    if (s.includes('pe') || s.includes('phys')) return '⚽';
    if (s.includes('tech') || s.includes('computer') || s.includes('ict')) return '💻';
    return '📚';
  };

  const startEditingHeader = () => {
    if (!plan) return;
    setIsEditingHeader(true);
    setHeaderValues({
      weekTopic: plan.weekTopic,
      gradeLevel: plan.gradeLevel,
      subject: plan.subject
    });
  };

  const cancelEditingHeader = () => {
    setIsEditingHeader(false);
    setHeaderValues(null);
  };

  const saveHeader = () => {
    if (!plan || !headerValues || !onPlanUpdate) return;
    onPlanUpdate({
      ...plan,
      ...headerValues
    });
    setIsEditingHeader(false);
    setHeaderValues(null);
  };

  const startEditing = (index: number) => {
    if (!plan || !plan.lessons[index]) return;
    setEditingIndex(index);
    setEditValues({ ...plan.lessons[index], learningObjectives: [...plan.lessons[index].learningObjectives] }); 
  };

  const cancelEditing = () => {
    setEditingIndex(null);
    setEditValues(null);
  };

  const saveRow = () => {
    if (!plan || !editValues || editingIndex === null || !onPlanUpdate) return;
    const newLessons = [...plan.lessons];
    newLessons[editingIndex] = editValues;
    onPlanUpdate({ ...plan, lessons: newLessons });
    setEditingIndex(null);
    setEditValues(null);
  };

  const onDragStart = (idx: number) => {
    setDraggedIdx(idx);
  };

  const onDragEnter = (idx: number) => {
    setDragOverIdx(idx);
  };

  const onDragEnd = () => {
    if (draggedIdx !== null && dragOverIdx !== null && draggedIdx !== dragOverIdx && plan && onPlanUpdate) {
      const newLessons = [...plan.lessons];
      const movedItem = newLessons.splice(draggedIdx, 1)[0];
      newLessons.splice(dragOverIdx, 0, movedItem);
      onPlanUpdate({ ...plan, lessons: newLessons });
    }
    setDraggedIdx(null);
    setDragOverIdx(null);
  };

  const toggleDay = (day: string) => {
    if (!setSelectedDays) return;
    if (selectedDays.includes(day)) {
      if (selectedDays.length > 1) {
        setSelectedDays(selectedDays.filter(d => d !== day));
      } else {
        showError('You must select at least one instructional day.');
      }
    } else {
      setSelectedDays([...selectedDays, day]);
    }
  };

  const handlePrint = () => {
    if (!plan) return;
    
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.visibility = 'hidden';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) return;

    const htmlContent = `
      <html>
        <head>
          <title>Weekly Plan - ${plan.weekTopic}</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;700;800&display=swap');
            @page { size: landscape; margin: 0.5in; }
            body { font-family: 'Inter', sans-serif; color: #1e293b; padding: 20px; line-height: 1.4; }
            .header { margin-bottom: 20px; border-bottom: 3px solid #0f172a; padding-bottom: 10px; }
            h1 { margin: 0; font-size: 24px; font-weight: 800; }
            .meta { font-size: 12px; color: #64748b; font-weight: 600; text-transform: uppercase; margin-top: 5px; }
            table { width: 100%; border-collapse: collapse; margin-top: 15px; font-size: 10px; }
            th, td { border: 1px solid #cbd5e1; padding: 10px; vertical-align: top; text-align: left; }
            th { background: #f8fafc; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em; color: #475569; }
            .bold { font-weight: 700; color: #0f172a; }
            .date { font-size: 0.8em; color: #94a3b8; font-weight: normal; margin-top: 4px; }
            ul { padding-left: 15px; margin: 0; }
            li { margin-bottom: 5px; }
            @media print {
              body { padding: 0; }
            }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>WEEKLY CURRICULUM PACING MAP</h1>
            <div class="meta">${plan.gradeLevel} • ${plan.subject} • TOPIC: ${plan.weekTopic}</div>
          </div>
          <table>
            <thead>
              <tr>
                <th style="width: 10%;">Day & Duration</th>
                <th style="width: 15%;">Lesson Topic</th>
                <th style="width: 25%;">Learning Objectives</th>
                <th style="width: 25%;">Instructional Strategy (Starter & Main)</th>
                <th style="width: 15%;">Differentiation & Plenary</th>
                <th style="width: 10%;">Cross-Curricular</th>
              </tr>
            </thead>
            <tbody>
              ${displayLessons.map(lesson => `
                <tr>
                  <td>
                    <div class="bold">${lesson.day}</div>
                    <div class="date">${lesson.duration || '60 mins'}</div>
                  </td>
                  <td class="bold">${lesson.topic}</td>
                  <td>
                    <ul>
                      ${lesson.learningObjectives.map(obj => `<li>${obj}</li>`).join('')}
                    </ul>
                  </td>
                  <td>
                    <div><strong>Starter:</strong> ${lesson.introduction}</div>
                    <div style="margin-top: 8px;"><strong>Main:</strong> ${lesson.mainActivity}</div>
                  </td>
                  <td>
                    <div><strong>Support:</strong> ${lesson.differentiation.support}</div>
                    <div><strong>Core:</strong> ${lesson.differentiation.core}</div>
                    <div><strong>Challenge:</strong> ${lesson.differentiation.challenge}</div>
                    <div style="margin-top: 8px;"><strong>Plenary:</strong> <em>"${lesson.plenary}"</em></div>
                  </td>
                  <td>${lesson.crossCurricular || 'None'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </body>
      </html>
    `;

    doc.open();
    doc.write(htmlContent);
    doc.close();

    iframe.contentWindow?.focus();
    setTimeout(() => {
      iframe.contentWindow?.print();
      document.body.removeChild(iframe);
    }, 500);
  };

  const handleExportCSV = () => {
    if (!plan) return;
    const escapeCsv = (val?: string) => {
      const sanitized = (val || '').replace(/"/g, '""');
      return `"${sanitized}"`;
    };

    let csvContent = "Day,Duration,Topic,Learning Objectives,Starter Activity,Main Activity,Support,Core,Challenge,Plenary,Cross Curricular\n";

    displayLessons.forEach(l => {
      const objectives = l.learningObjectives.join('; ');
      csvContent += `${escapeCsv(l.day)},${escapeCsv(l.duration)},${escapeCsv(l.topic)},${escapeCsv(objectives)},${escapeCsv(l.introduction)},${escapeCsv(l.mainActivity)},${escapeCsv(l.differentiation.support)},${escapeCsv(l.differentiation.core)},${escapeCsv(l.differentiation.challenge)},${escapeCsv(l.plenary)},${escapeCsv(l.crossCurricular)}\n`;
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    FileSaver.saveAs(blob, `weekly_plan_${plan.weekTopic.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase()}.csv`);
  };

  const inputStyle = `w-full px-3 py-2 text-xs font-semibold rounded-lg border ${
    isDark ? 'bg-slate-900 border-slate-700 text-white focus:border-indigo-500' : 'bg-white border-slate-300 text-slate-900 focus:border-indigo-500'
  } outline-none transition-all`;
  
  const textareaStyle = `w-full px-3 py-2 text-xs rounded-lg border ${
    isDark ? 'bg-slate-900 border-slate-700 text-white focus:border-indigo-500' : 'bg-white border-slate-300 text-slate-900 focus:border-indigo-500'
  } outline-none transition-all h-20 resize-none`;

  if (isLoading) {
    return (
      <div className={`flex-1 overflow-y-auto ${theme.bgBody} h-full w-full custom-scrollbar flex flex-col justify-center items-center p-4 sm:p-6`}>
        <div className="w-full max-w-2xl animate-fade-in space-y-4 my-auto">
          <div className="space-y-1 text-center">
            <h2 className={`text-xl font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
              Designing Weekly Curriculum Sequence
            </h2>
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {loadingStatus || 'Distributing strand outcomes across instructional days...'}
            </p>
          </div>

          <div className={`rounded-xl border p-5 space-y-4 ${
            isDark ? 'bg-[#0f1422] border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-indigo-500 animate-ping" />
                <span className={`text-xs font-semibold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                  Synthesizing weekly objectives & scaffolding layers
                </span>
              </div>
              <span className="text-[11px] font-mono text-slate-400">NaCCA Curriculum Framework</span>
            </div>

            <div className="space-y-2.5">
              {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].map((d, i) => (
                <div key={d} className={`p-3 rounded-lg border flex items-center justify-between ${
                  isDark ? 'bg-slate-950/60 border-slate-800/80' : 'bg-slate-50/70 border-slate-200/80'
                }`}>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-indigo-500">{d}</span>
                    <span className="text-xs text-slate-400">·</span>
                    <div className={`h-2.5 rounded w-32 animate-pulse ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} style={{ animationDelay: `${i * 150}ms` }} />
                  </div>
                  <div className={`h-2 rounded w-16 animate-pulse ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} style={{ animationDelay: `${i * 200}ms` }} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // STUDIO EMPTY STATE: Clean, distraction-free creation canvas
  if (!plan) {
    const handleBuildWeekly = () => {
      if (!topic.trim()) {
        showError('Please enter a weekly topic or theme.');
        return;
      }
      if (onGenerate) {
        onGenerate();
      }
    };

    const currentSubjectKey = subject.toLowerCase().includes('math') ? 'Mathematics' :
      subject.toLowerCase().includes('sci') ? 'Science' :
      subject.toLowerCase().includes('eng') || subject.toLowerCase().includes('lit') ? 'English' :
      subject.toLowerCase().includes('soc') || subject.toLowerCase().includes('hist') ? 'Social Studies' :
      subject.toLowerCase().includes('comp') || subject.toLowerCase().includes('ict') ? 'Computing' :
      subject.toLowerCase().includes('rme') || subject.toLowerCase().includes('relig') ? 'RME' : 'Science';

    const TOPIC_SUGGESTIONS: Record<string, string[]> = {
      'Science': ['Living & Non-Living Things', 'Photosynthesis & Plant Systems', 'Forces, Energy & Simple Machines', 'Human Respiratory & Circulatory Systems'],
      'Mathematics': ['Fractions, Decimals & Percentages', 'Linear Equations & Expressions', 'Plane Geometry & Angle Properties', 'Data Representation & Statistics'],
      'English': ['Narrative Writing & Story Structure', 'Reading Comprehension & Inferences', 'Nouns, Verbs & Tenses Mastery', 'Direct & Reported Speech'],
      'Social Studies': ['The 1992 Constitution & Governance', 'Ghanaian Independence & Big Six', 'Environmental Protection & Forest Conservation', 'Our Cultural Heritage & Chieftaincy'],
      'Computing': ['Computer Hardware & Peripherals', 'Internet Safety & Cyber Hygiene', 'Introduction to Algorithms & Logic', 'Word Processing & Document Design'],
      'RME': ['God and Creation across Religions', 'Moral Values, Honesty & Integrity', 'Religious Festivals & Social Harmony']
    };

    const suggestedItems = TOPIC_SUGGESTIONS[currentSubjectKey] || TOPIC_SUGGESTIONS['Science'];
    const recentWeeklyDrafts = savedHistory ? savedHistory.filter(h => h.type === 'weekly').slice(0, 3) : [];

    return (
      <div 
        className={`flex-1 overflow-y-auto ${theme.bgBody} h-full w-full custom-scrollbar flex flex-col justify-center items-center p-4 sm:p-6`}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            e.preventDefault();
            handleBuildWeekly();
          }
        }}
      >
        <div className="w-full max-w-2xl animate-fade-in space-y-5 my-auto">
          
          {/* Header */}
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className={`text-[11px] font-semibold tracking-wide uppercase px-2 py-0.5 rounded ${
                isDark ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'
              }`}>
                Weekly Scheme
              </span>
              <span className="text-xs text-slate-400">Pacing & Outcome Alignment</span>
            </div>
            <h1 className={`text-2xl font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
              New Weekly Lesson Plan
            </h1>
            <p className={`text-xs sm:text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Enter a week theme to generate an aligned 5-day curriculum progression roadmap.
            </p>
          </div>

          {/* Clean Card Form */}
          <div className={`rounded-xl border p-5 shadow-xs space-y-4 ${
            isDark ? 'bg-[#0f1422] border-slate-800' : 'bg-white border-slate-200'
          }`}>
            
            {/* Topic Input */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Week Topic / Unit Theme
                </label>
                <span className="text-[11px] text-slate-400">e.g. Human Organ Systems</span>
              </div>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic && setTopic(e.target.value)}
                placeholder="e.g. Living and Non-Living Things, Photosynthesis, Fractions..."
                className={`w-full px-3.5 py-2.5 rounded-lg text-sm transition-colors border ${
                  isDark 
                    ? 'bg-slate-950 border-slate-800 text-white placeholder:text-slate-600 focus:border-indigo-500 focus:bg-slate-900/60' 
                    : 'bg-white border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-indigo-500'
                } outline-none`}
                autoFocus
              />

              {/* Clean Inline Topic Suggestions */}
              {suggestedItems && suggestedItems.length > 0 && (
                <div className="flex items-center gap-1.5 pt-1 text-[11px] text-slate-400 flex-wrap">
                  <span className="text-slate-500">Try:</span>
                  {suggestedItems.map((sug, i) => (
                    <React.Fragment key={sug}>
                      <button
                        type="button"
                        onClick={() => setTopic && setTopic(sug)}
                        className="text-indigo-500 hover:text-indigo-400 hover:underline cursor-pointer transition-colors"
                      >
                        {sug}
                      </button>
                      {i < suggestedItems.length - 1 && <span className="text-slate-600">·</span>}
                    </React.Fragment>
                  ))}
                </div>
              )}
            </div>

            {/* 2-Column Select Grid: Subject & Grade */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              
              {/* Subject */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Subject Area
                </label>
                <select
                  value={subject}
                  onChange={(e) => setSubject && setSubject(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg text-xs font-medium border ${
                    isDark ? 'bg-slate-950 border-slate-800 text-slate-200 focus:border-indigo-500' : 'bg-white border-slate-200 text-slate-800 focus:border-indigo-500'
                  } outline-none cursor-pointer`}
                >
                  {SUBJECTS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              {/* Class / Grade */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Class / Grade Level
                </label>
                <select
                  value={grade}
                  onChange={(e) => setGrade && setGrade(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg text-xs font-medium border ${
                    isDark ? 'bg-slate-950 border-slate-800 text-slate-200 focus:border-indigo-500' : 'bg-white border-slate-200 text-slate-800 focus:border-indigo-500'
                  } outline-none cursor-pointer`}
                >
                  {GRADE_LEVELS.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>

            </div>

            {/* Instructional Days Selector */}
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Instructional Days
                </label>
                <span className="text-[11px] text-slate-400">
                  {selectedDays.length} {selectedDays.length === 1 ? 'day' : 'days'} selected
                </span>
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {DAYS_OF_WEEK.map((day) => {
                  const isSelected = selectedDays.includes(day);
                  const shortDay = day.substring(0, 3);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleDay(day)}
                      className={`py-2 rounded-lg text-xs font-semibold border transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                        isSelected
                          ? isDark ? 'bg-indigo-950/50 border-indigo-500 text-white font-bold shadow-xs' : 'bg-indigo-50/80 border-indigo-300 text-indigo-950 font-bold shadow-xs'
                          : isDark ? 'bg-slate-950 border-slate-800 text-slate-500 hover:text-slate-300 hover:border-slate-700' : 'bg-slate-50 border-slate-200 text-slate-400 hover:bg-slate-100 hover:text-slate-700'
                      }`}
                    >
                      <span>{shortDay}</span>
                      <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-indigo-500' : 'bg-transparent'}`} />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Primary Submit Action */}
            <div className="pt-2">
              <button
                type="button"
                onClick={handleBuildWeekly}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm"
              >
                <span>Generate Weekly Plan</span>
                <span className="text-[10px] opacity-70 font-mono">⌘↵</span>
              </button>
            </div>

          </div>

          {/* Minimal Recent Drafts Strip */}
          {recentWeeklyDrafts.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-0.5">
                <span className="font-medium">Recent weekly plans</span>
              </div>
              <div className="space-y-1.5">
                {recentWeeklyDrafts.map((d: any) => (
                  <div
                    key={d.id}
                    onClick={() => onOpenHistoryEntry && onOpenHistoryEntry(d)}
                    className={`px-3 py-2 rounded-lg border flex items-center justify-between text-xs cursor-pointer transition-colors ${
                      isDark 
                        ? 'bg-slate-950/40 border-slate-800 hover:bg-slate-900/60 hover:border-slate-700' 
                        : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <CalendarIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className={`font-medium truncate ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                        {d.topic || 'Untitled Plan'}
                      </span>
                      <span className="text-[11px] text-slate-400 shrink-0">· {d.grade}</span>
                    </div>
                    <span className="text-[11px] text-indigo-500 shrink-0 font-medium">Open →</span>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>
      </div>
    );
  }

  // GENERATED PLAN VIEW
  return (
    <div className={`flex-1 overflow-y-auto p-4 md:p-8 transition-colors duration-300 custom-scrollbar ${theme.bgBody}`}>
      <div className="max-w-[1600px] mx-auto space-y-4">
        
        {/* Top Breadcrumbs & Action Toolbar */}
        <div className={`px-4 py-3 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
          isDark ? 'bg-[#0f1422] border-slate-800 text-slate-300' : 'bg-white border-slate-200 text-slate-700 shadow-xs'
        }`}>
          {/* Left Breadcrumbs */}
          <div className="flex items-center gap-2 flex-wrap text-xs">
            <button
              type="button"
              onClick={onNewPlan}
              className="font-bold text-indigo-500 hover:text-indigo-400 flex items-center gap-1 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>← Studio Canvas (⌘N)</span>
            </button>
            <span className="text-slate-400">/</span>
            <span className="font-semibold">{plan.gradeLevel}</span>
            <span className="text-slate-400">/</span>
            <span className="font-semibold">{plan.subject}</span>
            <span className="text-slate-400">/</span>
            <span className="font-bold truncate max-w-xs text-slate-900 dark:text-white">{plan.weekTopic}</span>
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-2 self-end sm:self-auto">
            <button
              type="button"
              onClick={onNewPlan}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all flex items-center gap-1.5 cursor-pointer ${
                isDark ? 'bg-slate-900 border-slate-700 hover:bg-slate-800 text-white' : 'bg-slate-100 border-slate-300 hover:bg-slate-200 text-slate-900'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ New Plan</span>
            </button>

            <button 
              onClick={handlePrint} 
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border bg-white text-slate-800 border-slate-300 hover:bg-slate-50 transition-all cursor-pointer"
            >
              <Printer size={14} /> 
              <span>Print</span>
            </button>

            <button 
              onClick={handleExportCSV} 
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border bg-slate-900 text-white border-slate-800 hover:bg-slate-800 transition-all cursor-pointer"
            >
              <Download size={14} /> 
              <span>CSV</span>
            </button>
          </div>
        </div>

        {/* Plan Content Document */}
        <div ref={contentRef} className="shadow-xl bg-white p-6 md:p-12 text-[#0f172a] min-h-[800px] rounded-2xl border border-[#e1e7f0]">
          <div className="mb-8 relative group/header">
            {!isEditingHeader && (
              <button 
                onClick={startEditingHeader} 
                className="absolute -top-2 -right-2 p-2 bg-[#e1e7f0] text-[#94a3b8] hover:text-indigo-600 hover:bg-white hover:shadow-md rounded-full opacity-0 group-hover:opacity-100 transition-all cursor-pointer" 
                data-html2canvas-ignore="true"
                title="Edit Plan Header"
              >
                <Edit3 size={16} />
              </button>
            )}
            {isEditingHeader && headerValues ? (
              <div className="p-5 bg-[#f6f8fc] border border-indigo-100 rounded-xl space-y-4 mb-6">
                <div className="flex justify-between items-center">
                  <h3 className="text-xs font-bold uppercase text-indigo-900 tracking-wider">Edit Plan Header</h3>
                  <div className="flex gap-2">
                    <button onClick={saveHeader} className="px-3 py-1.5 bg-indigo-600 text-white text-xs font-bold rounded-lg hover:bg-indigo-700 transition-all cursor-pointer">Save</button>
                    <button onClick={cancelEditingHeader} className="px-3 py-1.5 bg-white border border-slate-300 text-xs font-semibold rounded-lg text-slate-600 hover:bg-slate-100 transition-all cursor-pointer">Cancel</button>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-400 mb-1 block">Week Theme</label>
                    <input className={inputStyle} value={headerValues.weekTopic} onChange={e => setHeaderValues({...headerValues, weekTopic: e.target.value})} />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-400 mb-1 block">Target Grade</label>
                    <input className={inputStyle} value={headerValues.gradeLevel} onChange={e => setHeaderValues({...headerValues, gradeLevel: e.target.value})} />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-400 mb-1 block">Subject Area</label>
                    <input className={inputStyle} value={headerValues.subject} onChange={e => setHeaderValues({...headerValues, subject: e.target.value})} />
                  </div>
                </div>
              </div>
            ) : (
              <div className="border-b-2 border-slate-900 pb-4 mb-6">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-indigo-600">
                      NaCCA Standards-Based Weekly Plan
                    </span>
                    <h2 className="text-2xl md:text-3xl font-black uppercase tracking-tight text-slate-900 mt-0.5">
                      {plan.weekTopic}
                    </h2>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold text-slate-600 uppercase tracking-wider block">
                      {plan.gradeLevel} · {plan.subject}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {displayLessons.length} Instructional Days
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-slate-950 text-left">
              <thead>
                <tr className="bg-slate-100 text-slate-900 border-b-2 border-slate-950 text-[11px] font-black uppercase tracking-wider">
                  <th className="p-3 border-r border-slate-950 w-24">Day</th>
                  <th className="p-3 border-r border-slate-950 w-48">Lesson Topic</th>
                  <th className="p-3 border-r border-slate-950 w-64">Learning Objectives</th>
                  <th className="p-3 border-r border-slate-950">Instructional Strategy</th>
                  <th className="p-3 border-r border-slate-950 w-64">Differentiation & Plenary</th>
                  <th className="p-3 w-40">Cross-Curricular</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-300">
                {displayLessons.map((lesson, index) => {
                  const isEditing = editingIndex === index;
                  return (
                    <tr 
                      key={index} 
                      className={`text-xs hover:bg-slate-50/80 transition-colors ${
                        dragOverIdx === index ? 'border-t-2 border-indigo-500' : ''
                      }`}
                      draggable
                      onDragStart={() => onDragStart(index)}
                      onDragEnter={() => onDragEnter(index)}
                      onDragEnd={onDragEnd}
                    >
                      {/* Day Column */}
                      <td className="p-3 border-r border-slate-950 align-top font-bold bg-slate-50/50">
                        <div className="flex items-center gap-1.5">
                          <GripVertical className="w-3.5 h-3.5 text-slate-300 cursor-grab hover:text-slate-500" />
                          <span>{lesson.day}</span>
                        </div>
                        <span className="text-[10px] text-slate-400 font-normal block mt-1">
                          {lesson.duration || '60 mins'}
                        </span>
                        {!isEditing && (
                          <button
                            onClick={() => startEditing(index)}
                            className="mt-3 text-[10px] text-indigo-600 hover:text-indigo-700 font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 size={11} /> Edit
                          </button>
                        )}
                      </td>

                      {/* Topic Column */}
                      <td className="p-3 border-r border-slate-950 align-top">
                        {isEditing && editValues ? (
                          <input 
                            className={inputStyle} 
                            value={editValues.topic} 
                            onChange={e => setEditValues({...editValues, topic: e.target.value})} 
                          />
                        ) : (
                          <span className="font-bold text-slate-900 block leading-snug">{lesson.topic}</span>
                        )}
                      </td>

                      {/* Objectives Column */}
                      <td className="p-3 border-r border-slate-950 align-top">
                        {isEditing && editValues ? (
                          <textarea 
                            className={textareaStyle} 
                            value={editValues.learningObjectives.join('\n')} 
                            onChange={e => setEditValues({...editValues, learningObjectives: e.target.value.split('\n')})} 
                            placeholder="One objective per line"
                          />
                        ) : (
                          <ul className="list-disc pl-4 space-y-1 text-slate-700">
                            {lesson.learningObjectives.map((obj, oi) => (
                              <li key={oi} className="leading-snug">{obj}</li>
                            ))}
                          </ul>
                        )}
                      </td>

                      {/* Instruction Column */}
                      <td className="p-3 border-r border-slate-950 align-top space-y-3">
                        {isEditing && editValues ? (
                          <div className="space-y-2">
                            <div>
                              <label className="text-[9px] font-bold uppercase text-slate-400 block mb-0.5">Starter Activity</label>
                              <textarea className={textareaStyle} value={editValues.introduction} onChange={e => setEditValues({...editValues, introduction: e.target.value})} />
                            </div>
                            <div>
                              <label className="text-[9px] font-bold uppercase text-slate-400 block mb-0.5">Main Teaching Experience</label>
                              <textarea className={textareaStyle} value={editValues.mainActivity} onChange={e => setEditValues({...editValues, mainActivity: e.target.value})} />
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-2.5">
                            <div>
                              <span className="text-[9px] font-bold uppercase tracking-wider text-indigo-600 block mb-0.5">
                                Starter (10 min)
                              </span>
                              <p className="text-slate-800 leading-relaxed">{lesson.introduction}</p>
                            </div>
                            <div className="border-t border-slate-200 pt-2">
                              <span className="text-[9px] font-bold uppercase tracking-wider text-indigo-600 block mb-0.5">
                                Main Experience (35-40 min)
                              </span>
                              <p className="text-slate-800 leading-relaxed">{lesson.mainActivity}</p>
                            </div>
                          </div>
                        )}
                      </td>

                      {/* Differentiation & Plenary Column */}
                      <td className="p-3 border-r border-slate-950 align-top space-y-2">
                        {isEditing && editValues ? (
                          <div className="space-y-2">
                            <div>
                              <label className="text-[9px] font-bold uppercase text-slate-400 block mb-0.5">Support</label>
                              <input className={inputStyle} value={editValues.differentiation.support} onChange={e => setEditValues({...editValues, differentiation: {...editValues.differentiation, support: e.target.value}})} />
                            </div>
                            <div>
                              <label className="text-[9px] font-bold uppercase text-slate-400 block mb-0.5">Core</label>
                              <input className={inputStyle} value={editValues.differentiation.core} onChange={e => setEditValues({...editValues, differentiation: {...editValues.differentiation, core: e.target.value}})} />
                            </div>
                            <div>
                              <label className="text-[9px] font-bold uppercase text-slate-400 block mb-0.5">Challenge</label>
                              <input className={inputStyle} value={editValues.differentiation.challenge} onChange={e => setEditValues({...editValues, differentiation: {...editValues.differentiation, challenge: e.target.value}})} />
                            </div>
                            <div>
                              <label className="text-[9px] font-bold uppercase text-slate-400 block mb-0.5">Plenary</label>
                              <textarea className={textareaStyle} value={editValues.plenary} onChange={e => setEditValues({...editValues, plenary: e.target.value})} />
                            </div>
                            <div className="flex gap-2 pt-1">
                              <button onClick={saveRow} className="px-2.5 py-1 bg-indigo-600 text-white text-[11px] font-bold rounded hover:bg-indigo-700 cursor-pointer">Save Row</button>
                              <button onClick={cancelEditing} className="px-2.5 py-1 bg-slate-100 text-slate-600 text-[11px] font-semibold rounded hover:bg-slate-200 cursor-pointer">Cancel</button>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-2 text-[11px]">
                            <div className="space-y-1">
                              <div className="flex gap-1.5"><span className="bg-emerald-100 text-emerald-800 px-1 py-0.2 rounded text-[9px] font-black shrink-0">SUPPORT</span> <span className="text-slate-700">{lesson.differentiation.support}</span></div>
                              <div className="flex gap-1.5"><span className="bg-blue-100 text-blue-800 px-1 py-0.2 rounded text-[9px] font-black shrink-0">CORE</span> <span className="text-slate-700">{lesson.differentiation.core}</span></div>
                              <div className="flex gap-1.5"><span className="bg-purple-100 text-purple-800 px-1 py-0.2 rounded text-[9px] font-black shrink-0">HIGH</span> <span className="text-slate-700">{lesson.differentiation.challenge}</span></div>
                            </div>
                            <div className="border-t border-slate-200 pt-1.5 mt-1.5">
                              <span className="text-[9px] font-bold uppercase tracking-wider text-indigo-600 block">Plenary</span>
                              <p className="italic text-slate-600 mt-0.5">"{lesson.plenary}"</p>
                            </div>
                          </div>
                        )}
                      </td>

                      {/* Cross Curricular Column */}
                      <td className="p-3 align-top">
                        {isEditing && editValues ? (
                          <textarea 
                            className={textareaStyle} 
                            value={editValues.crossCurricular} 
                            onChange={e => setEditValues({...editValues, crossCurricular: e.target.value})} 
                            placeholder="Links to other subjects"
                          />
                        ) : (
                          <span className="text-slate-600 leading-snug block">
                            {lesson.crossCurricular || "None"}
                          </span>
                        )}
                      </td>

                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-200 flex justify-between items-center text-[10px] font-bold uppercase tracking-widest text-slate-400">
            <span>TeacherSuite Curriculum Architect</span>
            <span>GES NaCCA Standard Weekly Pacing Table</span>
          </div>
        </div>

        {/* End of Document Completion Strip */}
        <div className={`p-4 rounded-xl border flex items-center justify-between ${
          isDark ? 'bg-[#0f1422] border-slate-800' : 'bg-white border-slate-200'
        }`}>
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-500" />
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Weekly Pacing Map complete
            </span>
          </div>
          <button
            type="button"
            onClick={onNewPlan}
            className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Plan Another Week</span>
          </button>
        </div>

      </div>
    </div>
  );
};
