import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { db, auth } from '../services/firebase';
import { collection, query, where, onSnapshot, deleteDoc, doc, updateDoc, writeBatch, getDocs } from 'firebase/firestore';
import { ActiveQuiz, AppMode } from '../types';
import { ThemeColors, isDarkTheme } from '../themes';
import { 
  BookOpen, Users, Clock, Archive, MonitorPlay, Copy, CheckCircle2, AlertTriangle, 
  CalendarClock, CalendarPlus, MessageCircle, Share2, TrendingUp, Edit, X, 
  PlayCircle, Layers, AlertCircle, Search, Sparkles, Filter, Check, Rocket,
  MoreVertical, Trash2, Edit3, BarChart2
} from 'lucide-react';
import { LiveQuizDashboard } from './LiveQuizDashboard';
import { QuizPreviewModal } from './QuizPreviewModal';
import { QuizEditor } from './QuizEditor';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { motion, AnimatePresence } from 'motion/react';
import { parseBulkQuestions } from '../utils/quizUtils';
import { useDialog } from './GlobalDialogContext';
import { useToast } from './GlobalToastContext';
import { ExtendAssignmentModal } from './ExtendAssignmentModal';

const AvatarDisplay = ({ avatar, name, className = "w-8 h-8" }: { avatar?: string, name?: string, className?: string }) => {
  if (!avatar) {
    const initial = name ? name.charAt(0).toUpperCase() : '?';
    return <div className={`${className} bg-[#1e243d] text-slate-300 rounded-full flex items-center justify-center font-bold border-2 border-[#111422]`}>{initial}</div>;
  }
  if (/\p{Extended_Pictographic}/u.test(avatar)) {
    return <div className={`${className} flex items-center justify-center text-sm shadow-sm rounded-full bg-[#1e243d] border-2 border-[#111422]`}>{avatar}</div>;
  }
  return <img src={`https://api.navii.dev/avatar/${avatar}?size=128&tileBg=auto`} alt="avatar" className={`${className} rounded-full object-cover shadow-sm border-2 border-[#111422]`} />;
};

interface ActiveAssignmentsProps {
  theme: ThemeColors;
  onSaveQuizResult: (result: ActiveQuiz) => void;
}

const formatDueDate = (dueDate: number) => {
  const now = Date.now();
  const diff = dueDate - now;
  if (diff <= 0) return { label: 'Overdue', isOverdue: true };
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  if (days > 0) return { label: `Due in ${days}d ${hours}h`, isOverdue: false };
  const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  if (hours > 0) return { label: `Due in ${hours}h ${mins}m`, isOverdue: false };
  return { label: `Due in ${mins}m`, isOverdue: false };
};

const getSubjectTag = (subject: string = '', isDark: boolean = false) => {
  const s = subject.toLowerCase();
  if (s.includes('math') || s.includes('num') || s.includes('alg') || s.includes('geom')) {
    return {
      bg: isDark ? 'bg-blue-950/80 text-blue-200 border-blue-800' : 'bg-blue-50 text-[#1E40AF] border-blue-300 font-extrabold',
      icon: '📐'
    };
  }
  if (s.includes('sci') || s.includes('bio') || s.includes('chem') || s.includes('phy')) {
    return {
      bg: isDark ? 'bg-emerald-950/80 text-emerald-200 border-emerald-800' : 'bg-emerald-50 text-[#065F46] border-emerald-300 font-extrabold',
      icon: '🔬'
    };
  }
  if (s.includes('eng') || s.includes('lit') || s.includes('word') || s.includes('read') || s.includes('lang')) {
    return {
      bg: isDark ? 'bg-purple-950/80 text-purple-200 border-purple-800' : 'bg-purple-50 text-[#5B21B6] border-purple-300 font-extrabold',
      icon: '📚'
    };
  }
  if (s.includes('hist') || s.includes('gov') || s.includes('geo') || s.includes('soc')) {
    return {
      bg: isDark ? 'bg-amber-950/80 text-amber-200 border-amber-800' : 'bg-amber-50 text-[#92400E] border-amber-300 font-extrabold',
      icon: '🏛️'
    };
  }
  if (s.includes('art') || s.includes('mus') || s.includes('crea')) {
    return {
      bg: isDark ? 'bg-pink-950/80 text-pink-200 border-pink-800' : 'bg-pink-50 text-[#9D174D] border-pink-300 font-extrabold',
      icon: '🎨'
    };
  }
  return {
    bg: isDark ? 'bg-teal-950/80 text-teal-200 border-teal-800' : 'bg-teal-50 text-[#0F766E] border-teal-300 font-extrabold',
    icon: '📖'
  };
};

export const getAssignmentDisplayTitle = (assignment: ActiveQuiz): string => {
  const rawTopic = assignment.topic?.trim() || '';
  const isGeneric = !rawTopic || /^interactive\s*quiz$/i.test(rawTopic) || /^quiz$/i.test(rawTopic) || /^assignment$/i.test(rawTopic) || /^untitled/i.test(rawTopic);

  const rawSubject = assignment.subject?.trim() || '';
  const grade = (assignment as any).gradeLevel?.trim() || '';

  // If topic is already meaningful (e.g. "Adjectives & Adverbs")
  if (!isGeneric) {
    if (grade && !rawTopic.toLowerCase().includes(grade.toLowerCase())) {
      return `${rawTopic} — ${grade}`;
    }
    return rawTopic;
  }

  // If generic, promote the subject / grade
  if (rawSubject) {
    // Format all-caps if needed: "ENGLISH LANGUAGE" -> "English Language"
    const formattedSubject = rawSubject.length > 3 && rawSubject === rawSubject.toUpperCase()
      ? rawSubject.toLowerCase().replace(/\b\w/g, c => c.toUpperCase())
      : rawSubject;

    if (grade) {
      return `${formattedSubject} — ${grade}`;
    }
    return `${formattedSubject} Assessment`;
  }

  if (grade) {
    return `Class Assessment — ${grade}`;
  }

  return 'Interactive Quiz';
};

interface AssignmentCardProps {
  assignment: ActiveQuiz;
  theme: ThemeColors;
  isDark: boolean;
  copiedPin: string | null;
  onShare: (pin: string, topic?: string) => void;
  onCopy: (pin: string) => void;
  onPreview: (assignment: ActiveQuiz) => void;
  onEdit: (assignment: ActiveQuiz) => void;
  onExtend: (assignment: ActiveQuiz) => void;
  onMonitor: (pin: string) => void;
  onClose: (assignment: ActiveQuiz) => void;
}

const AssignmentCard: React.FC<AssignmentCardProps> = ({
  assignment, theme, isDark, copiedPin,
  onShare, onCopy, onPreview, onEdit, onExtend, onMonitor, onClose
}) => {
  const [liveStudents, setLiveStudents] = useState<Record<string, any>>({});
  const [menuOpen, setMenuOpen] = useState(false);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleInput, setTitleInput] = useState('');
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  useEffect(() => {
    if (!assignment?.id) return;
    const unsub = onSnapshot(collection(db, 'active_quizzes', assignment.id, 'students'), (snap) => {
      const live: Record<string, any> = {};
      snap.docs.forEach(doc => {
        live[doc.id] = doc.data();
      });
      setLiveStudents(live);
    });
    return () => unsub();
  }, [assignment.id]);

  const students = useMemo(() => {
    const legacy = assignment.students || {};
    const map = new Map<string, any>();
    
    Object.entries(legacy).forEach(([k, v]: [string, any]) => {
      const id = v.profileId || v.name || k;
      map.set(id, v);
    });

    Object.entries(liveStudents).forEach(([k, v]: [string, any]) => {
      const id = v.profileId || v.name || k;
      map.set(id, v);
    });

    return Array.from(map.values());
  }, [assignment.students, liveStudents]);

  const studentCount = students.length;
  const completedStudents = students.filter(s => s.completed);
  const completedCount = completedStudents.length;
  const dueDateInfo = assignment.dueDate ? formatDueDate(assignment.dueDate) : null;
  const totalQ = assignment.questions?.length || 1;
  const averagePercent = completedCount > 0
    ? Math.round(completedStudents.reduce((acc, s) => acc + ((s.score || 0) / totalQ), 0) / completedCount * 100)
    : 0;

  const displayAvatars = students.slice(0, 4);
  const remainingAvatars = Math.max(0, studentCount - 4);
  const tag = getSubjectTag(assignment.subject || '', isDark);
  const displayTitle = getAssignmentDisplayTitle(assignment);

  const handleSaveTitle = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = titleInput.trim();
    if (!trimmed || trimmed === assignment.topic) {
      setIsEditingTitle(false);
      return;
    }
    try {
      await updateDoc(doc(db, 'active_quizzes', assignment.id), {
        topic: trimmed
      });
      assignment.topic = trimmed;
    } catch (err) {
      console.error('Failed to update assignment topic:', err);
    } finally {
      setIsEditingTitle(false);
    }
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.25 }}
      className={`relative flex flex-col lg:flex-row items-start lg:items-center justify-between p-3.5 sm:p-4 md:p-5 rounded-2xl sm:rounded-3xl border backdrop-blur-2xl transition-all duration-300 shadow-md group hover:shadow-xl hover:-translate-y-0.5 ${
        dueDateInfo?.isOverdue
          ? isDark
            ? 'bg-rose-950/20 border-rose-800/40 hover:border-rose-600/60'
            : 'bg-rose-50/70 border-rose-200 hover:border-rose-300'
          : `${theme.cardBg} ${theme.cardBorder} hover:border-indigo-500/40`
      }`}
    >
      {/* Top/Left Section */}
      <div className="flex-1 min-w-0 mb-3 lg:mb-0 w-full pr-0 lg:pr-5">
        {/* Badges / Pill Meta Row */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-2">
          {/* PIN Badge (Darkened high-contrast #1E3A8A blue) */}
          <span className={`text-[11px] sm:text-xs font-mono font-black tracking-wider px-2.5 py-0.5 sm:px-3 sm:py-0.5 rounded-full border shadow-2xs ${
            isDark
              ? 'bg-blue-950/80 text-blue-200 border-blue-800'
              : 'bg-blue-50 text-[#1E3A8A] border-blue-300'
          }`}>
            PIN: {assignment.id}
          </span>

          {/* Subject Badge */}
          {assignment.subject && (
            <span className={`text-[11px] sm:text-xs font-extrabold px-2.5 py-0.5 sm:px-3 sm:py-0.5 rounded-full border flex items-center gap-1.5 shadow-2xs ${tag.bg}`}>
              <span>{tag.icon}</span> {assignment.subject}
            </span>
          )}

          {/* Created Date Badge */}
          <span className={`text-[11px] sm:text-xs font-bold px-2.5 py-0.5 sm:px-3 sm:py-0.5 rounded-full border flex items-center gap-1.5 shadow-2xs ${
            isDark
              ? 'bg-slate-800/80 text-slate-200 border-slate-700'
              : 'bg-slate-100 text-[#374151] border-slate-300'
          }`}>
            <Clock size={12} className={isDark ? 'text-indigo-400' : 'text-[#4B5563]'} />
            {new Date(assignment.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
          </span>

          {/* Status / Due Date Badge */}
          {dueDateInfo && (
            <button
              type="button"
              onClick={() => onExtend(assignment)}
              title={dueDateInfo.isOverdue ? "Assignment expired. Click to reopen and extend deadline" : "Click to view or extend deadline"}
              className={`text-[11px] sm:text-xs font-black px-2.5 py-0.5 sm:px-3 sm:py-0.5 rounded-full border flex items-center gap-1.5 shadow-2xs transition-all hover:scale-105 active:scale-95 cursor-pointer ${
                dueDateInfo.isOverdue
                  ? isDark
                    ? 'bg-rose-950/80 text-rose-300 border-rose-800 hover:border-rose-600'
                    : 'bg-rose-50 text-[#991B1B] border-rose-300 hover:border-rose-400'
                  : isDark
                    ? 'bg-amber-950/80 text-amber-300 border-amber-800 hover:border-amber-600'
                    : 'bg-amber-50 text-[#92400E] border-amber-300 hover:border-amber-400'
              }`}
            >
              <CalendarClock size={12} className={dueDateInfo.isOverdue ? (isDark ? 'text-rose-400' : 'text-[#991B1B]') : (isDark ? 'text-amber-400' : 'text-[#92400E]')} />
              <span>{dueDateInfo.label}</span>
              {dueDateInfo.isOverdue ? (
                <span className="text-[10px] uppercase font-black px-1.5 py-0.2 rounded bg-rose-500 text-white ml-0.5">
                  Expired
                </span>
              ) : (
                <span className="text-[10px] opacity-75 underline decoration-dotted ml-0.5">Extend</span>
              )}
            </button>
          )}
        </div>

        {/* Primary Header: Promoted Topic / Subject (Allows 2-line wrap without premature truncation) */}
        {isEditingTitle ? (
          <form onSubmit={handleSaveTitle} className="flex items-center gap-1.5 mb-2 w-full max-w-md">
            <input
              type="text"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              autoFocus
              placeholder="e.g. Adjectives & Adverbs - Grade 4"
              className={`flex-1 px-2.5 py-1 rounded-lg text-sm font-bold border outline-none ${theme.inputBg} ${theme.cardBorder} ${theme.textBody} focus:border-indigo-500`}
            />
            <button
              type="submit"
              className="p-1 rounded-lg bg-emerald-500 text-white hover:bg-emerald-600 transition-colors"
              title="Save title"
            >
              <Check size={14} />
            </button>
            <button
              type="button"
              onClick={() => setIsEditingTitle(false)}
              className="p-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-300 transition-colors"
              title="Cancel"
            >
              <X size={14} />
            </button>
          </form>
        ) : (
          <div className="flex items-start gap-2 mb-2 group/title">
            <h3 
              className={`font-black text-base sm:text-lg lg:text-xl line-clamp-2 break-words group-hover/title:text-indigo-500 transition-colors leading-snug ${theme.textBody}`} 
              title={displayTitle}
            >
              {displayTitle}
            </h3>
            <button
              onClick={() => {
                setTitleInput(assignment.topic || displayTitle);
                setIsEditingTitle(true);
              }}
              className="opacity-0 group-hover/title:opacity-100 p-1 rounded-md text-slate-400 hover:text-indigo-500 hover:bg-indigo-500/10 transition-all shrink-0 mt-0.5"
              title="Rename assignment topic"
            >
              <Edit3 size={13} />
            </button>
          </div>
        )}
        
        {/* Class Metrics Row */}
        <div className={`flex flex-wrap items-center gap-3 sm:gap-5 p-2 sm:p-2.5 rounded-xl border backdrop-blur-md ${theme.inputBg} ${theme.cardBorder}`}>
          {/* Student Stack */}
          <div className="flex items-center gap-2.5">
            {studentCount > 0 ? (
              <div className="flex items-center -space-x-2.5">
                {displayAvatars.map((s, i) => (
                  <div key={s.name || i} className="relative z-10 transition-transform hover:-translate-y-0.5 hover:z-20" title={s.realName ? `${s.realName} (${s.name})` : s.name}>
                    <AvatarDisplay avatar={s.avatar} name={s.name} className="w-6 h-6 sm:w-7 sm:h-7" />
                  </div>
                ))}
                {remainingAvatars > 0 && (
                  <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center text-[10px] font-black z-10 border-2 border-[#111422] bg-[#1e243d] text-indigo-300 shadow-xs">
                    +{remainingAvatars}
                  </div>
                )}
              </div>
            ) : (
              <div className={`flex items-center gap-1.5 text-xs font-bold ${isDark ? 'text-slate-400' : 'text-[#4B5563]'}`}>
                <Users size={14} /> No students joined yet
              </div>
            )}

            {studentCount > 0 && (
              <span className={`text-xs font-extrabold ${isDark ? 'text-indigo-300' : 'text-[#1E40AF]'}`}>
                {studentCount} Joined
              </span>
            )}
          </div>

          {/* Completion Progress Bar */}
          {studentCount > 0 && (
            <>
              <div className={`h-4 w-px ${isDark ? 'bg-white/10' : 'bg-slate-300'} hidden sm:block`} />
              <div className="flex items-center gap-2.5 flex-1 min-w-[130px]">
                <span className={`flex items-center gap-1.5 text-xs font-black ${
                  completedCount === studentCount 
                    ? (isDark ? 'text-emerald-400' : 'text-[#065F46]') 
                    : (isDark ? 'text-slate-300' : 'text-[#374151]')
                }`}>
                  <CheckCircle2 size={14} className={completedCount === studentCount ? (isDark ? "text-emerald-400" : "text-[#065F46]") : (isDark ? "text-emerald-400/70" : "text-[#059669]")} />
                  {completedCount}/{studentCount} Done
                </span>
                <div className={`w-20 sm:w-24 h-1.5 sm:h-2 rounded-full overflow-hidden shrink-0 ${isDark ? 'bg-white/10' : 'bg-slate-200'}`}>
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
                    style={{ width: `${(completedCount / studentCount) * 100}%` }}
                  />
                </div>
              </div>
              
              {/* Class Average */}
              {completedCount > 0 && (
                <>
                  <div className={`h-4 w-px ${isDark ? 'bg-white/10' : 'bg-slate-300'} hidden sm:block`} />
                  <div className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border ${isDark ? 'bg-white/5 border-white/10' : 'bg-slate-100 border-slate-200'}`}>
                    <TrendingUp size={13} className={averagePercent >= 70 ? (isDark ? 'text-emerald-400' : 'text-[#065F46]') : averagePercent < 50 ? (isDark ? 'text-rose-400' : 'text-[#991B1B]') : (isDark ? 'text-amber-400' : 'text-[#92400E]')} />
                    <span className={`text-xs font-extrabold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Avg:</span>
                    <span className={`text-xs font-black ${averagePercent >= 70 ? (isDark ? 'text-emerald-400' : 'text-[#065F46]') : averagePercent < 50 ? (isDark ? 'text-rose-400' : 'text-[#991B1B]') : (isDark ? 'text-amber-400' : 'text-[#92400E]')}`}>
                      {averagePercent}%
                    </span>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {/* Action Buttons Cluster: Context-Aware Primary CTA + Kebab More Menu */}
      <div className="flex items-center gap-2 w-full lg:w-auto pt-3 lg:pt-0 border-t lg:border-t-0 border-slate-200 dark:border-white/10 justify-end shrink-0">
        {/* Context-Aware Primary CTA */}
        {dueDateInfo?.isOverdue || (studentCount > 0 && completedCount === studentCount) ? (
          // 1. Overdue / Completed: Extend Deadline (if overdue) + View Results / Analytics
          <div className="flex items-center gap-2">
            {dueDateInfo?.isOverdue && (
              <button
                onClick={() => onExtend(assignment)}
                className="flex items-center justify-center gap-1.5 sm:gap-2 px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-xl font-black text-xs transition-all border active:scale-95 shrink-0 shadow-md bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:from-amber-400 hover:to-orange-500 text-white border-amber-400/40 shadow-amber-500/25"
                title="Reopen and extend this expired assignment"
              >
                <CalendarPlus size={15} />
                <span>Extend Deadline</span>
              </button>
            )}
            <button
              onClick={() => onMonitor(assignment.id)}
              className={`flex items-center justify-center gap-1.5 sm:gap-2 px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-xl font-bold text-xs transition-all border active:scale-95 shrink-0 shadow-sm ${
                isDark
                  ? 'bg-slate-800 hover:bg-slate-700 text-white border-slate-700'
                  : 'bg-slate-900 hover:bg-slate-800 text-white border-slate-900'
              }`}
              title="View student results and analytics"
            >
              <BarChart2 size={15} className="text-cyan-400" />
              <span>View Results</span>
            </button>
          </div>
        ) : studentCount === 0 ? (
          // 2. No students joined: Share PIN / Start (outline / neutral)
          <button
            onClick={() => onShare(assignment.id, assignment.topic || displayTitle)}
            className={`flex items-center justify-center gap-1.5 sm:gap-2 px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-xl font-bold text-xs transition-all border active:scale-95 shrink-0 shadow-xs ${
              isDark
                ? 'bg-slate-800/80 hover:bg-slate-700 border-slate-700 text-slate-100'
                : 'bg-white hover:bg-slate-50 border-slate-300 text-slate-800'
            }`}
            title="Share PIN and link with learners to get started"
          >
            <Share2 size={14} className={isDark ? 'text-indigo-400' : 'text-indigo-600'} />
            <span>Share PIN / Start</span>
          </button>
        ) : (
          // 3. Active with joined students: Monitor Live (solid blue)
          <button
            onClick={() => onMonitor(assignment.id)}
            className="flex items-center justify-center gap-1.5 sm:gap-2 px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-500 hover:to-indigo-500 text-white font-black text-xs transition-all shadow-md shadow-blue-500/25 hover:shadow-blue-500/40 hover:scale-[1.02] active:scale-95 shrink-0"
            title="Monitor live student progress in real-time"
          >
            <MonitorPlay size={15} />
            <span>Monitor Live</span>
          </button>
        )}

        {/* Secondary Action: Preview */}
        <button
          onClick={() => onPreview(assignment)}
          className={`hidden sm:flex items-center justify-center gap-1.5 px-3 py-2 sm:py-2.5 rounded-xl font-bold text-xs transition-all border active:scale-95 shrink-0 ${theme.inputBg} ${theme.cardBorder} ${theme.textBody} hover:border-indigo-400/50`}
          title="Preview exactly as students see it"
        >
          <PlayCircle size={15} />
          <span>Preview</span>
        </button>

        {/* Secondary Action: Edit */}
        <button
          onClick={() => onEdit(assignment)}
          className={`hidden sm:flex items-center justify-center gap-1.5 px-3 py-2 sm:py-2.5 rounded-xl font-bold text-xs transition-all border active:scale-95 shrink-0 ${theme.inputBg} ${theme.cardBorder} ${theme.textBody} hover:border-indigo-400/50`}
          title="Edit questions"
        >
          <Edit size={14} />
          <span>Edit</span>
        </button>

        {/* Kebab / More Menu (···) grouping secondary actions */}
        <div className="relative" ref={menuRef}>
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className={`p-2 sm:py-2.5 rounded-xl transition-all border active:scale-95 shrink-0 flex items-center justify-center ${
              menuOpen
                ? 'bg-indigo-500/10 border-indigo-400/50 text-indigo-500'
                : `${theme.inputBg} ${theme.cardBorder} ${theme.textBody} hover:opacity-80`
            }`}
            title="More actions"
            aria-label="More actions"
          >
            <MoreVertical size={16} />
          </button>

          {/* Dropdown Menu */}
          <AnimatePresence>
            {menuOpen && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: -4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: -4 }}
                transition={{ duration: 0.15 }}
                className={`absolute right-0 top-full mt-1.5 w-56 rounded-2xl border shadow-2xl py-1.5 z-40 backdrop-blur-xl ${
                  isDark ? 'bg-[#181d33] border-slate-700/80 text-slate-200' : 'bg-white border-slate-200 text-slate-800'
                }`}
                onClick={(e) => e.stopPropagation()}
              >
                {/* Mobile-only Preview and Edit */}
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onPreview(assignment);
                  }}
                  className={`sm:hidden w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-bold transition-colors ${
                    isDark ? 'hover:bg-white/10 text-slate-200' : 'hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  <PlayCircle size={15} className="text-indigo-400" />
                  <span>Preview Quiz</span>
                </button>

                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onEdit(assignment);
                  }}
                  className={`sm:hidden w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-bold transition-colors ${
                    isDark ? 'hover:bg-white/10 text-slate-200' : 'hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  <Edit size={14} className="text-purple-400" />
                  <span>Edit Questions</span>
                </button>

                {/* Copy PIN & Link */}
                <button
                  onClick={() => {
                    onCopy(assignment.id);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2 text-xs font-bold transition-colors ${
                    isDark ? 'hover:bg-white/10 text-slate-200' : 'hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    {copiedPin === assignment.id ? (
                      <CheckCircle2 size={15} className="text-emerald-500" />
                    ) : (
                      <Copy size={15} className="text-blue-500" />
                    )}
                    <span>{copiedPin === assignment.id ? 'Copied Link & PIN!' : 'Copy Link & PIN'}</span>
                  </div>
                  <span className="font-mono text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-500">
                    {assignment.id}
                  </span>
                </button>

                {/* Share Assignment */}
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onShare(assignment.id, assignment.topic || displayTitle);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-bold transition-colors ${
                    isDark ? 'hover:bg-white/10 text-slate-200' : 'hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  <Share2 size={15} className="text-emerald-500" />
                  <span>Share Assignment</span>
                </button>

                {/* Extend Deadline */}
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onExtend(assignment);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2 text-xs font-bold transition-colors ${
                    isDark ? 'hover:bg-white/10 text-slate-200' : 'hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <CalendarPlus size={15} className={dueDateInfo?.isOverdue ? 'text-amber-400' : 'text-amber-500'} />
                    <span>{dueDateInfo?.isOverdue ? 'Reopen & Extend Deadline' : 'Extend Deadline'}</span>
                  </div>
                  {dueDateInfo?.isOverdue && (
                    <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-400 border border-rose-500/30">
                      Expired
                    </span>
                  )}
                </button>

                {/* Rename Topic */}
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    setTitleInput(assignment.topic || displayTitle);
                    setIsEditingTitle(true);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-bold transition-colors ${
                    isDark ? 'hover:bg-white/10 text-slate-200' : 'hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  <Edit3 size={15} className="text-indigo-400" />
                  <span>Rename Topic</span>
                </button>

                {/* Divider */}
                <div className={`my-1 border-t ${isDark ? 'border-white/10' : 'border-slate-200'}`} />

                {/* Delete / End Assignment */}
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onClose(assignment);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-bold transition-colors text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                >
                  <Trash2 size={15} />
                  <span>Delete Assignment</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
};

export const ActiveAssignments: React.FC<ActiveAssignmentsProps> = ({ theme, onSaveQuizResult }) => {
  const { confirm } = useDialog();
  const { showSuccess, showError } = useToast();
  const [assignments, setAssignments] = useState<ActiveQuiz[]>([]);
  const [loading, setLoading] = useState(true);
  const [monitoringPin, setMonitoringPin] = useState<string | null>(null);
  const [copiedPin, setCopiedPin] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<ActiveQuiz | null>(null);
  const [previewAssignment, setPreviewAssignment] = useState<ActiveQuiz | null>(null);
  const [editingAssignment, setEditingAssignment] = useState<ActiveQuiz | null>(null);
  const [extendingAssignment, setExtendingAssignment] = useState<ActiveQuiz | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'dueSoon' | 'overdue'>('all');

  const isDark = theme ? isDarkTheme(theme.id) : true;

  useEffect(() => {
    if (!auth.currentUser) return;
    setLoading(true);
    const q = query(
      collection(db, 'active_quizzes'),
      where('teacherId', '==', auth.currentUser.uid),
      where('mode', '==', 'student-paced')
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetched = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as ActiveQuiz));
      fetched.sort((a, b) => b.createdAt - a.createdAt);
      setAssignments(fetched);
      setLoading(false);
    }, (error) => {
      console.error('Failed to fetch assignments realtime:', error);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [auth.currentUser]);

  const copyLink = (pin: string) => {
    navigator.clipboard.writeText(`${window.location.origin}/join?pin=${pin}`);
    setCopiedPin(pin);
    setTimeout(() => setCopiedPin(null), 2000);
  };

  const handleShare = async (pin: string, topic?: string) => {
    const text = topic ? `Join my class assignment on "${topic}"! PIN: ${pin}` : `Join my class assignment! PIN: ${pin}`;
    const url = `${window.location.origin}/join?pin=${pin}`;
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Class Assignment',
          text: text,
          url: url
        });
      } catch (err) {
        console.log('Share canceled or failed', err);
      }
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(text + ' ' + url)}`, '_blank');
    }
  };

  const handleEndAssignment = useCallback(async () => {
    if (!confirmTarget) return;
    try {
      const finalState = { ...confirmTarget, status: 'completed' as const };
      onSaveQuizResult(finalState);
      
      try {
        const studentsSnap = await getDocs(collection(db, 'active_quizzes', confirmTarget.id, 'students'));
        if (!studentsSnap.empty) {
          const batch = writeBatch(db);
          studentsSnap.forEach(d => batch.delete(d.ref));
          await batch.commit();
        }
      } catch (e) {
        console.error("Failed to clean up students subcollection in assignments", e);
      }
      
      await deleteDoc(doc(db, 'active_quizzes', confirmTarget.id));
      setAssignments(prev => prev.filter(a => a.id !== confirmTarget.id));
    } catch (err) {
      console.error('Error ending assignment:', err);
    } finally {
      setConfirmTarget(null);
    }
  }, [confirmTarget, onSaveQuizResult]);

  // Overall analytics metrics across active assignments
  const totalSubmissions = useMemo(() => {
    return assignments.reduce((acc, a) => {
      const s = Object.values(a.students || {});
      return acc + s.filter((item: any) => item.completed).length;
    }, 0);
  }, [assignments]);

  const overallClassAverage = useMemo(() => {
    let sumScore = 0;
    let totalDone = 0;
    assignments.forEach(a => {
      const s = Object.values(a.students || {});
      const totalQ = a.questions?.length || 1;
      s.forEach((item: any) => {
        if (item.completed) {
          sumScore += (item.score || 0) / totalQ;
          totalDone++;
        }
      });
    });
    return totalDone > 0 ? Math.round((sumScore / totalDone) * 100) : 0;
  }, [assignments]);

  // Filtered assignments list
  const filteredAssignments = useMemo(() => {
    let result = assignments;
    const now = Date.now();

    if (statusFilter === 'dueSoon') {
      result = result.filter(a => a.dueDate && a.dueDate > now && (a.dueDate - now) <= 86400000 * 2);
    } else if (statusFilter === 'overdue') {
      result = result.filter(a => a.dueDate && a.dueDate <= now);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(a => 
        a.id.toLowerCase().includes(q) || 
        a.topic.toLowerCase().includes(q) ||
        (a.subject && a.subject.toLowerCase().includes(q))
      );
    }

    return result;
  }, [assignments, statusFilter, searchQuery]);

  if (monitoringPin) {
    return (
      <div className={`flex-1 min-h-0 flex flex-col overflow-y-auto custom-scrollbar ${theme.bgBody} p-6 animate-fade-in`}>
        <div className="w-full max-w-5xl mx-auto">
          <LiveQuizDashboard
            pin={monitoringPin}
            theme={theme}
            isDark={isDark}
            onClose={() => setMonitoringPin(null)}
            onSaveQuizResult={(res) => {
              onSaveQuizResult(res);
              setMonitoringPin(null);
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className={`flex-1 min-h-0 flex flex-col items-center overflow-y-auto custom-scrollbar ${theme.bgBody} p-4 sm:p-6 md:p-10 pb-36 animate-fade-in`}>
      <ConfirmDialog
        isOpen={!!confirmTarget}
        title="Close Assignment & Save"
        message={confirmTarget ? `"${getAssignmentDisplayTitle(confirmTarget)}" will be closed. Students can no longer submit and final results will be saved to the Gradebook.` : ''}
        confirmLabel="Save to Gradebook"
        cancelLabel="Keep Open"
        isDark={isDark}
        onConfirm={handleEndAssignment}
        onCancel={() => setConfirmTarget(null)}
      />

      <div className="w-full max-w-5xl space-y-8">
        {/* Glassmorphic Hero & Analytics Bar */}
        <div className={`relative overflow-hidden rounded-[2.5rem] p-6 sm:p-8 md:p-10 border backdrop-blur-2xl transition-all duration-300 shadow-xl ${theme.cardBg} ${theme.cardBorder}`}>
          <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-[100px] pointer-events-none" />
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-xs font-bold uppercase tracking-wider mb-3">
                <Rocket size={13} className="text-amber-400" /> Assignment Hub
              </div>
              <h1 className={`text-3xl sm:text-4xl font-black tracking-tight ${theme.textBody}`}>Active Homework</h1>
              <p className={`font-medium text-xs sm:text-sm mt-1 max-w-lg leading-relaxed ${theme.textMuted}`}>
                Manage your currently running student-paced assignments with real-time participation tracking and live monitoring.
              </p>
            </div>

            {/* Quick Metrics Cluster */}
            <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
              <div className={`p-4 rounded-2xl border flex items-center gap-3 min-w-[120px] ${theme.inputBg} ${theme.cardBorder}`}>
                <div className="w-10 h-10 rounded-xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center font-black">
                  <BookOpen size={20} />
                </div>
                <div>
                  <p className={`text-[10px] uppercase font-bold ${theme.textMuted}`}>Active</p>
                  <p className={`text-lg font-black ${theme.textBody}`}>{assignments.length}</p>
                </div>
              </div>

              <div className={`p-4 rounded-2xl border flex items-center gap-3 min-w-[120px] ${theme.inputBg} ${theme.cardBorder}`}>
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center font-black">
                  <CheckCircle2 size={20} />
                </div>
                <div>
                  <p className={`text-[10px] uppercase font-bold ${theme.textMuted}`}>Submissions</p>
                  <p className={`text-lg font-black ${theme.textBody}`}>{totalSubmissions}</p>
                </div>
              </div>

              <div className={`p-4 rounded-2xl border flex items-center gap-3 min-w-[120px] ${theme.inputBg} ${theme.cardBorder}`}>
                <div className="w-10 h-10 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 flex items-center justify-center font-black">
                  <TrendingUp size={20} />
                </div>
                <div>
                  <p className={`text-[10px] uppercase font-bold ${theme.textMuted}`}>Class Avg</p>
                  <p className={`text-lg font-black ${theme.textBody}`}>{overallClassAverage}%</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Filter & Search Bar - Anchored Sticky Sub-Header */}
        {assignments.length > 0 && (
          <div className={`sticky top-0 z-30 flex flex-col md:flex-row md:items-center justify-between gap-4 p-3 sm:p-3.5 rounded-2xl sm:rounded-[2rem] border shadow-md backdrop-blur-2xl transition-all duration-200 ${
            isDark 
              ? 'bg-[#0b0f19]/95 border-slate-800 shadow-slate-950/60' 
              : 'bg-white/95 border-slate-200 shadow-slate-200/60'
          }`}>
            {/* Status Pills */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setStatusFilter('all')}
                className={`px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-xl text-xs font-black transition-all ${
                  statusFilter === 'all' 
                    ? 'bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-md shadow-indigo-500/25 border border-indigo-400/30' 
                    : isDark 
                      ? 'text-slate-300 hover:text-white hover:bg-slate-800/60 font-bold' 
                      : 'text-[#374151] hover:text-slate-900 hover:bg-slate-100 font-bold'
                }`}
              >
                All Active ({assignments.length})
              </button>
              
              <button
                onClick={() => setStatusFilter('dueSoon')}
                className={`px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-xl text-xs font-black transition-all ${
                  statusFilter === 'dueSoon' 
                    ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-md shadow-amber-500/25 border border-amber-400/30' 
                    : isDark 
                      ? 'text-slate-300 hover:text-white hover:bg-slate-800/60 font-bold' 
                      : 'text-[#374151] hover:text-slate-900 hover:bg-slate-100 font-bold'
                }`}
              >
                ⏳ Due Soon
              </button>

              <button
                onClick={() => setStatusFilter('overdue')}
                className={`px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-xl text-xs font-black transition-all ${
                  statusFilter === 'overdue' 
                    ? 'bg-gradient-to-r from-rose-500 to-red-600 text-white shadow-md shadow-rose-500/25 border border-rose-400/30' 
                    : isDark 
                      ? 'text-slate-300 hover:text-white hover:bg-slate-800/60 font-bold' 
                      : 'text-[#374151] hover:text-slate-900 hover:bg-slate-100 font-bold'
                }`}
              >
                🚨 Overdue
              </button>
            </div>

            {/* Search Input */}
            <div className="relative flex items-center min-w-[220px] md:max-w-xs w-full sm:w-auto">
              <Search size={15} className={`absolute left-3.5 ${isDark ? 'text-slate-400' : 'text-slate-500'} pointer-events-none`} />
              <input 
                type="text" 
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search PIN or topic..."
                className={`w-full border rounded-xl pl-9 pr-8 py-2 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all ${
                  isDark 
                    ? 'bg-slate-900/90 border-slate-700 text-white placeholder-slate-500' 
                    : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400'
                }`}
              />
              {searchQuery && (
                <button 
                  onClick={() => setSearchQuery('')}
                  className={`absolute right-2.5 p-1 rounded-full ${isDark ? 'text-slate-400 hover:text-white' : 'text-slate-400 hover:text-slate-700'} transition-colors`}
                >
                  <X size={12} />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Assignments List / Empty State */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4">
            {[1, 2].map(i => (
              <div key={i} className="h-36 rounded-[2.5rem] bg-[#12162b]/80 border border-white/10 animate-pulse" />
            ))}
          </div>
        ) : filteredAssignments.length === 0 ? (
          <div className={`flex flex-col items-center justify-center rounded-[2.5rem] border border-dashed p-12 sm:p-16 text-center shadow-2xl backdrop-blur-xl relative overflow-hidden ${theme.cardBg} ${theme.cardBorder}`}>
            <div className={`w-20 h-20 mx-auto rounded-3xl flex items-center justify-center mb-6 border ${theme.inputBg} ${theme.cardBorder} shadow-lg`}>
              <BookOpen size={38} className={theme.primaryText} />
            </div>
            <h2 className={`text-2xl font-black mb-2 ${theme.textBody}`}>No Active Homework Assignments</h2>
            <p className={`text-sm font-medium max-w-md mx-auto leading-relaxed ${theme.textMuted}`}>
              When you assign a quiz as homework from the Quizzes & Flashcards tab, it will appear here in real-time.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <AnimatePresence>
              {filteredAssignments.map((assignment) => (
                <AssignmentCard
                  key={assignment.id}
                  assignment={assignment}
                  theme={theme}
                  isDark={isDark}
                  copiedPin={copiedPin}
                  onShare={handleShare}
                  onCopy={copyLink}
                  onPreview={(a) => setPreviewAssignment(a)}
                  onEdit={(a) => setEditingAssignment(a)}
                  onExtend={(a) => setExtendingAssignment(a)}
                  onMonitor={(pin) => setMonitoringPin(pin)}
                  onClose={(a) => setConfirmTarget(a)}
                />
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      {previewAssignment && (
        <QuizPreviewModal
          quiz={previewAssignment.questions || []}
          title={getAssignmentDisplayTitle(previewAssignment)}
          onClose={() => setPreviewAssignment(null)}
          onSaveQuizQuestions={async (newQuestions) => {
            try {
              await updateDoc(doc(db, 'active_quizzes', previewAssignment.id), {
                questions: newQuestions
              });
            } catch (err) {
              console.error('Failed to update active quiz from preview:', err);
            }
          }}
        />
      )}

      {editingAssignment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in overflow-y-auto" onClick={() => setEditingAssignment(null)}>
          <div className={`relative w-full max-w-4xl p-6 sm:p-8 rounded-[2.5rem] shadow-2xl border ${theme.cardBg} ${theme.cardBorder} my-auto max-h-[90vh] overflow-y-auto custom-scrollbar`} onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/10">
              <div>
                <h3 className={`font-black text-xl ${theme.textBody}`}>Edit Assignment Questions</h3>
                <p className={`text-xs ${theme.textMuted}`}>{getAssignmentDisplayTitle(editingAssignment)} (PIN: {editingAssignment.id})</p>
              </div>
              <button 
                onClick={() => setEditingAssignment(null)}
                className={`p-2 rounded-full transition-colors ${theme.inputBg} ${theme.textMuted} hover:${theme.textBody}`}
              >
                <X size={20} />
              </button>
            </div>
            
            <QuizEditor
              quiz={editingAssignment.questions || []}
              onQuizUpdate={async (newQuestions) => {
                try {
                  await updateDoc(doc(db, 'active_quizzes', editingAssignment.id), {
                    questions: newQuestions
                  });
                  setEditingAssignment(null);
                } catch (err) {
                  console.error('Failed to update active quiz:', err);
                }
              }}
              theme={theme}
              isDark={isDark}
            />
          </div>
        </div>
      )}

      {extendingAssignment && (
        <ExtendAssignmentModal
          isOpen={!!extendingAssignment}
          assignment={extendingAssignment}
          theme={theme}
          isDark={isDark}
          onClose={() => setExtendingAssignment(null)}
          onExtend={async (targetAssignment, newDueDate) => {
            try {
              await updateDoc(doc(db, 'active_quizzes', targetAssignment.id), {
                dueDate: newDueDate,
                status: 'active',
                isPaused: false
              });
              const formattedDate = new Date(newDueDate).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric'
              });
              const formattedTime = new Date(newDueDate).toLocaleTimeString('en-US', {
                hour: 'numeric',
                minute: '2-digit'
              });
              showSuccess(`Assignment "${getAssignmentDisplayTitle(targetAssignment)}" extended until ${formattedDate} at ${formattedTime}!`);
            } catch (err: any) {
              console.error('Failed to extend assignment:', err);
              showError('Failed to extend assignment deadline. Please try again.');
              throw err;
            }
          }}
        />
      )}
    </div>
  );
};
