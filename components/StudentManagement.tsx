import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Users, Plus, Trash2, GraduationCap, ChevronRight, X,
  Loader2, AlertCircle, School, Edit2, CheckCircle, UserPlus, ArrowLeft,
  Info, Eye, EyeOff, Search, ArrowUpDown, BookOpen, Tag, MoreVertical,
  Upload, Printer, BarChart2, Hash, Award, Key, Download, AlertTriangle, CheckCircle2, Check, Copy
} from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, Tooltip as RechartsTooltip, ResponsiveContainer } from 'recharts';
import { db, auth } from '../services/firebase';
import { functions } from '../services/firebase';
import { httpsCallable } from 'firebase/functions';
import {
  collection, addDoc, doc, deleteDoc, onSnapshot, query, where,
  serverTimestamp, orderBy, updateDoc, getDoc, getDocs, documentId,
  arrayUnion, arrayRemove, writeBatch, limit
} from 'firebase/firestore';
import { onAuthStateChanged, User } from 'firebase/auth';
import { ClassDef, StudentProfileDoc, HistoryEntry } from '../types';
import { saveAs } from 'file-saver';
import { isDarkTheme } from '../themes';
import { Skeleton, RosterListSkeleton } from './ui/skeleton';

// ─── Helpers ──────────────────────────────────────────────────────────────────
function getInitials(name: string) {
  return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
}

// Consistent gradient based on name
function getGradient(name: string) {
  const gradients = [
    'from-indigo-500 to-purple-600',
    'from-emerald-500 to-teal-600',
    'from-orange-500 to-rose-600',
    'from-sky-500 to-blue-600',
    'from-pink-500 to-fuchsia-600',
    'from-amber-500 to-orange-600',
    'from-lime-500 to-green-600',
    'from-cyan-500 to-indigo-600',
  ];
  const idx = (name || 'A').charCodeAt(0) % gradients.length;
  return gradients[idx];
}

const GRADE_LEVELS = [
  'Kindergarten', 'Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6',
  'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12',
  'JHS 1', 'JHS 2', 'JHS 3', 'SHS 1', 'SHS 2', 'SHS 3', 'Primary 1', 'Primary 2',
  'Primary 3', 'Primary 4', 'Primary 5', 'Primary 6',
];
const SUBJECTS = [
  'Mathematics', 'Science', 'English', 'Social Studies', 'ICT', 'Creative Arts',
  'French', 'Ghanaian Language', 'Religious and Moral Education', 'Physical Education',
  'Career Technology', 'History', 'Geography', 'Biology', 'Chemistry', 'Physics',
];

// ─── Modal ────────────────────────────────────────────────────────────────────
const ModalOverlay: React.FC<{ onClose: () => void; children: React.ReactNode; isDark: boolean }> = ({ onClose, children, isDark }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={onClose}>
    <div
      className={`relative w-full max-w-md ${isDark ? 'bg-[#0c0e1a] border border-[#1e243d]' : 'bg-white border border-[#e1e7f0]'} rounded-2xl shadow-2xl`}
      onClick={e => e.stopPropagation()}
    >
      {children}
    </div>
  </div>
);

// ─── Error Banner ─────────────────────────────────────────────────────────────
const ErrorBanner: React.FC<{ msg: string }> = ({ msg }) => (
  <div className="flex items-center gap-2 bg-red-500/10 text-red-400 border border-red-500/20 px-4 py-2.5 rounded-xl text-sm">
    <AlertCircle size={16} className="shrink-0" /> {msg}
  </div>
);

// ─── Avatar ───────────────────────────────────────────────────────────────────
const StudentAvatar: React.FC<{ student: StudentProfileDoc; size?: string }> = ({ student, size = 'w-10 h-10' }) => {
  const initials = student.name ? getInitials(student.name) : '?';
  const gradient = getGradient(student.name || '');
  if (student.avatar && student.avatar.startsWith('http')) {
    return <img src={student.avatar} alt={student.name} className={`${size} rounded-xl object-cover`} />;
  }
  // Use navii avatar API (same as ClassAnalytics)
  const avatarSeed = student.avatar && !['🎓', ''].includes(student.avatar) ? student.avatar : (student.name || 'Nova');
  return (
    <div className={`${size} rounded-xl bg-gradient-to-br ${gradient} flex items-center justify-center text-white font-black text-sm shrink-0 select-none overflow-hidden`}>
      {avatarSeed.length > 2 ? (
        <img
          src={`https://api.navii.dev/avatar/${encodeURIComponent(avatarSeed)}?size=40&tileBg=auto`}
          alt={student.name}
          className="w-full h-full object-cover"
          onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
        />
      ) : initials}
    </div>
  );
};

// ─── Student Row ──────────────────────────────────────────────────────────────
const StudentRow: React.FC<{
  student: StudentProfileDoc;
  isDark: boolean;
  onDelete: () => void;
  onAssignClass?: () => void;
  classes?: ClassDef[];
  isLegacy?: boolean;
  selected?: boolean;
  onToggleSelect?: () => void;
  onEdit?: () => void;
  onRemoveFromClass?: () => void;
  onAnalytics?: () => void;
  onAwardBadge?: () => void;
  onResetPassword?: () => void;
  onPrintCard?: () => void;
}> = ({ student, isDark, onDelete, onAssignClass, classes, isLegacy, selected, onToggleSelect, onEdit, onRemoveFromClass, onAnalytics, onAwardBadge, onResetPassword, onPrintCard }) => {
  const classNames = classes
    ? (student.classIds || []).map(id => classes.find(c => c.id === id)?.name).filter(Boolean) as string[]
    : [];

  const avg = useMemo(() => {
    const h = student.history || [];
    if (!h.length) return null;
    const scored = h.filter((e: any) => e.score != null && e.maxScore != null);
    if (!scored.length) return null;
    return Math.round((scored.reduce((s: number, e: any) => s + (e.score / e.maxScore) * 100, 0) / scored.length));
  }, [student.history]);

  return (
    <div className={`flex items-center gap-4 px-5 py-4 group transition-colors ${selected ? (isDark ? 'bg-indigo-500/10' : 'bg-indigo-50/50') : (isDark ? 'hover:bg-white/[0.02]' : 'hover:bg-slate-50/80')}`}>
      {onToggleSelect && (
        <button 
          onClick={onToggleSelect}
          className={`shrink-0 w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${selected ? 'bg-indigo-500 border-indigo-500 text-white' : (isDark ? 'border-slate-600 hover:border-slate-500' : 'border-slate-300 hover:border-slate-400')}`}
        >
          {selected && <CheckCircle size={14} />}
        </button>
      )}
      <StudentAvatar student={student} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <p className={`font-bold text-sm truncate ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
            {student.realName ? `${student.realName} (${student.name})` : student.name}
          </p>
          {isLegacy && (
            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${isDark ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' : 'bg-amber-50 text-amber-600 border border-amber-200'}`}>
              legacy
            </span>
          )}
        </div>
        <div className="flex items-center flex-wrap gap-2 mt-0.5">
          <span className={`text-xs flex items-center gap-1 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
            🏆 {student.totalPoints || 0} pts
          </span>
          <span className={`text-xs ${isDark ? 'text-slate-600' : 'text-slate-300'}`}>·</span>
          <span className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
            {student.quizzesCompleted || 0} quizzes
          </span>
          {avg !== null && (
            <>
              <span className={`text-xs ${isDark ? 'text-slate-600' : 'text-slate-300'}`}>·</span>
              <span className={`text-xs font-semibold ${avg >= 70 ? 'text-emerald-500' : avg >= 50 ? 'text-amber-500' : 'text-red-400'}`}>
                {avg}% avg
              </span>
            </>
          )}
          {classNames.map(cn => (
            <span key={cn} className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isDark ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' : 'bg-indigo-50 text-indigo-600 border border-indigo-100'}`}>
              {cn}
            </span>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-1 opacity-60 sm:opacity-0 sm:group-hover:opacity-100 transition-all">
        {onAssignClass && (
          <button
            onClick={onAssignClass}
            className={`p-2 rounded-lg transition-all ${isDark ? 'hover:bg-indigo-500/10 text-indigo-400' : 'hover:bg-indigo-50 text-indigo-500'}`}
            title="Assign to class"
            aria-label={`Assign ${student.name} to a class`}
          >
            <Tag size={15} />
          </button>
        )}
        {onEdit && (
          <button
            onClick={onEdit}
            className={`p-2 rounded-lg transition-all ${isDark ? 'hover:bg-slate-700 text-slate-400' : 'hover:bg-slate-200 text-slate-500'}`}
            title="Edit student"
          >
            <Edit2 size={15} />
          </button>
        )}
        {onAnalytics && (
          <button
            onClick={onAnalytics}
            className={`p-2 rounded-lg transition-all ${isDark ? 'hover:bg-blue-500/10 text-blue-400' : 'hover:bg-blue-50 text-blue-500'}`}
            title="View Analytics"
          >
            <BarChart2 size={15} />
          </button>
        )}
        {onAwardBadge && (
          <button
            onClick={onAwardBadge}
            className={`p-2 rounded-lg transition-all ${isDark ? 'hover:bg-amber-500/10 text-amber-400' : 'hover:bg-amber-50 text-amber-500'}`}
            title="Award Badge"
          >
            <Award size={15} />
          </button>
        )}
        {onPrintCard && (
          <button
            onClick={onPrintCard}
            className={`p-2 rounded-lg transition-all ${isDark ? 'hover:bg-indigo-500/10 text-indigo-400' : 'hover:bg-indigo-50 text-indigo-600'}`}
            title="Print Login Card"
            aria-label={`Print login card for ${student.name}`}
          >
            <Printer size={15} />
          </button>
        )}
        {onResetPassword && (
          <button
            onClick={onResetPassword}
            className={`p-2 rounded-lg transition-all ${isDark ? 'hover:bg-pink-500/10 text-pink-400' : 'hover:bg-pink-50 text-pink-500'}`}
            title="Reset Password"
          >
            <Key size={15} />
          </button>
        )}
        {onRemoveFromClass && (
          <button
            onClick={onRemoveFromClass}
            className="p-2 rounded-lg transition-all hover:bg-orange-500/10 text-orange-400"
            title="Remove from this class"
          >
            <X size={15} />
          </button>
        )}
        <button
          onClick={onDelete}
          className="p-2 rounded-lg transition-all hover:bg-red-500/10 text-red-400"
          title="Delete student"
          aria-label={`Delete student ${student.name}`}
        >
          <Trash2 size={15} />
        </button>
      </div>
    </div>
  );
};

// ─── Main Component ───────────────────────────────────────────────────────────
interface StudentManagementProps {
  currentTheme: { id: string };
  history: HistoryEntry[];
  schoolName?: string;
}
interface NewStudentForm { displayName: string; username: string; password: string; realName?: string; }
interface NewClassForm { name: string; gradeLevel: string; subject: string; }

const DEFAULT_STUDENT: NewStudentForm = { displayName: '', username: '', password: '', realName: '' };
const DEFAULT_CLASS: NewClassForm = { name: '', gradeLevel: GRADE_LEVELS[0], subject: SUBJECTS[0] };

type SortKey = 'name' | 'points' | 'quizzes' | 'avg';

const AVAILABLE_BADGES = [
  { id: 'star_student', name: 'Star Student', icon: '🌟', description: 'Exceptional performance and participation.', earnedAt: 0 },
  { id: 'homework_hero', name: 'Homework Hero', icon: '📚', description: 'Always completes homework on time.', earnedAt: 0 },
  { id: 'most_improved', name: 'Most Improved', icon: '📈', description: 'Shown great improvement over time.', earnedAt: 0 },
  { id: 'team_player', name: 'Team Player', icon: '🤝', description: 'Helps others and collaborates well.', earnedAt: 0 },
  { id: 'creative_thinker', name: 'Creative Thinker', icon: '💡', description: 'Thinks outside the box.', earnedAt: 0 }
];

export const StudentManagement: React.FC<StudentManagementProps> = ({ currentTheme, history, schoolName }) => {
  const isDark = currentTheme ? isDarkTheme(currentTheme.id) : true;

  const [user, setUser] = useState<User | null>(null);
  useEffect(() => { if (!auth) return; return onAuthStateChanged(auth, u => setUser(u)); }, []);

  // ── View ────────────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<'classes' | 'students'>('classes');
  const [selectedClass, setSelectedClass] = useState<ClassDef | null>(null);

  // ── Data ────────────────────────────────────────────────────────────────────
  const [classes, setClasses] = useState<ClassDef[]>([]);
  const [studentsInClass, setStudentsInClass] = useState<StudentProfileDoc[]>([]);
  const [allMyStudents, setAllMyStudents] = useState<StudentProfileDoc[]>([]);
  const [legacyIds, setLegacyIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [studentsLoading, setStudentsLoading] = useState(false);

  // ── Search & Sort ───────────────────────────────────────────────────────────
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('name');
  const [sortAsc, setSortAsc] = useState(true);

  // ── Modals ──────────────────────────────────────────────────────────────────
  type ModalKind = 'none' | 'createClass' | 'editClass' | 'createStudent' | 'editStudent' | 'deleteStudent' | 'deleteClass' | 'assignClass' | 'removeFromClass' | 'bulkAssignClass' | 'bulkDeleteStudent' | 'importCSV' | 'printCards' | 'analytics' | 'awardBadge' | 'resetPassword' | 'bulkAwardBadge' | 'bulkResetPassword';
  const [modal, setModal] = useState<{ kind: ModalKind; payload?: any }>({ kind: 'none' });
  const [modalError, setModalError] = useState('');
  const [modalLoading, setModalLoading] = useState(false);
  const [assignClassId, setAssignClassId] = useState('');
  const closeModal = () => { setModal({ kind: 'none' }); setModalError(''); setModalLoading(false); setAssignClassId(''); };

  // ── Selection ───────────────────────────────────────────────────────────────
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(new Set());
  
  // ── File Input ──────────────────────────────────────────────────────────────
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  
  type CsvPreviewRow = {
    id: string;
    name: string;
    username: string;
    password?: string;
  };
  const [csvPreviewData, setCsvPreviewData] = useState<CsvPreviewRow[] | null>(null);
  
  const duplicateUsernamesInPreview = useMemo(() => {
    if (!csvPreviewData) return new Set<string>();
    const counts: Record<string, number> = {};
    csvPreviewData.forEach(r => {
      if (r.username) {
        counts[r.username] = (counts[r.username] || 0) + 1;
      }
    });
    return new Set(Object.keys(counts).filter(k => counts[k] > 1));
  }, [csvPreviewData]);
  
  type ImportResultRow = {
    id: string;
    uid?: string;
    name: string;
    username: string;
    originalPassword?: string;
    status: 'success' | 'error';
    message?: string;
  };
  const [importResults, setImportResults] = useState<ImportResultRow[] | null>(null);
  const lastImportedRecordsRef = useRef<ImportResultRow[]>([]);
  const [importProgress, setImportProgress] = useState<{current: number, total: number} | null>(null);
  const [editingImportRowId, setEditingImportRowId] = useState<string | null>(null);
  const [importRetryForm, setImportRetryForm] = useState({ name: '', username: '', password: '' });
  const [retryingRowId, setRetryingRowId] = useState<string | null>(null);
  const [importedStudentIds, setImportedStudentIds] = useState<string[]>([]);
  const [undoLoading, setUndoLoading] = useState(false);
  const toggleStudentSelection = (id: string) => {
    const next = new Set(selectedStudentIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedStudentIds(next);
  };
  const toggleAllSelection = (ids: string[]) => {
    if (selectedStudentIds.size === ids.length) setSelectedStudentIds(new Set());
    else setSelectedStudentIds(new Set(ids));
  };

  // ── Forms ───────────────────────────────────────────────────────────────────
  const [classForm, setClassForm] = useState<NewClassForm>(DEFAULT_CLASS);
  const [studentForm, setStudentForm] = useState<NewStudentForm>(DEFAULT_STUDENT);
  const [showPassword, setShowPassword] = useState(false);

  // ── Toast ───────────────────────────────────────────────────────────────────
  const [successMsg, setSuccessMsg] = useState('');
  const successTimer = useRef<ReturnType<typeof setTimeout>>();
  const flashSuccess = (msg: string) => {
    clearTimeout(successTimer.current);
    setSuccessMsg(msg);
    successTimer.current = setTimeout(() => setSuccessMsg(''), 3500);
  };
  useEffect(() => () => clearTimeout(successTimer.current), []);

  // ── Load Classes ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!user || !db) { setLoading(false); return; }
    setLoading(true);
    const q = query(collection(db, 'classes'), where('teacherId', '==', user.uid), orderBy('createdAt', 'asc'));
    const unsub = onSnapshot(q,
      snap => { setClasses(snap.docs.map(d => ({ id: d.id, ...d.data() } as ClassDef))); setLoading(false); },
      () => {
        const qf = query(collection(db!, 'classes'), where('teacherId', '==', user.uid));
        onSnapshot(qf, s => {
          setClasses(s.docs.map(d => ({ id: d.id, ...d.data() } as ClassDef)).sort((a, b) => (a.createdAt as any) - (b.createdAt as any)));
          setLoading(false);
        }, () => setLoading(false));
      }
    );
    return unsub;
  }, [user]);

  useEffect(() => {
    if (!selectedClass || !db) { setStudentsInClass([]); return; }
    const ids = selectedClass.studentIds || [];
    if (!ids.length) { setStudentsInClass([]); return; }
    
    setStudentsLoading(true);
    let isMounted = true;
    const unsubs: (() => void)[] = [];
    
    const chunks = [];
    for (let i = 0; i < ids.length; i += 30) {
      chunks.push(ids.slice(i, i + 30));
    }

    const currentMap = new Map<string, StudentProfileDoc>();
    let loadedChunks = 0;

    chunks.forEach(chunk => {
      const q = query(collection(db!, 'student_profiles'), where(documentId(), 'in', chunk));
      const unsub = onSnapshot(q, snap => {
        if (!isMounted) return;
        snap.docs.forEach(d => currentMap.set(d.id, { id: d.id, ...d.data() } as StudentProfileDoc));
        loadedChunks++;
        if (loadedChunks >= chunks.length) {
           setStudentsLoading(false);
           setStudentsInClass(Array.from(currentMap.values()));
        } else if (loadedChunks >= chunks.length || loadedChunks >= 1) {
           setStudentsInClass(Array.from(currentMap.values()));
        }
      }, () => {
         if (isMounted) setStudentsLoading(false);
      });
      unsubs.push(unsub);
    });

    return () => {
      isMounted = false;
      unsubs.forEach(u => u());
    };
  }, [selectedClass?.id, selectedClass?.studentIds?.length]);

  // ── Load All Students (legacy + new) + backfill ─────────────────────────────
  useEffect(() => {
    if (!user || !db || activeTab !== 'students') return;
    setStudentsLoading(true);
    let unsubNew: (() => void) | undefined;

    const load = async () => {
      // 1. Extract legacy profileIds from quiz history
      const ids = new Set<string>();
      history.filter(h => h.type === 'quiz_result').forEach(entry => {
        const qz = entry.data;
        if (qz.students) Object.values(qz.students).forEach((s: any) => { if (s.profileId) ids.add(s.profileId); });
      });
      // Also extract ALL studentIds from ALL classes the teacher owns
      classes.forEach(c => {
        if (c.studentIds) {
          c.studentIds.forEach(id => ids.add(id));
        }
      });
      setLegacyIds(ids);

      // 2. Batch-fetch legacy profiles
      const legacyProfiles: StudentProfileDoc[] = [];
      const legacyArr = Array.from(ids);
      for (let i = 0; i < legacyArr.length; i += 30) {
        const batch = legacyArr.slice(i, i + 30);
        const snap = await getDocs(query(collection(db!, 'student_profiles'), where(documentId(), 'in', batch)));
        snap.docs.forEach(d => legacyProfiles.push({ id: d.id, ...d.data() } as StudentProfileDoc));
      }

      // 3. Silently backfill teacherIds for legacy students so they appear in future queries
      legacyProfiles.forEach(s => {
        if (!(s.teacherIds || []).includes(user!.uid)) {
          updateDoc(doc(db!, 'student_profiles', s.id), {
            teacherIds: arrayUnion(user!.uid)
          }).catch(() => {}); // fire-and-forget
        }
      });

      // 4. Real-time subscription for "owned" students
      const q = query(collection(db!, 'student_profiles'), where('teacherIds', 'array-contains', user!.uid), limit(100));
      unsubNew = onSnapshot(q, snap => {
        const owned = snap.docs.map(d => ({ id: d.id, ...d.data() } as StudentProfileDoc));
        const merged = new Map<string, StudentProfileDoc>();
        legacyProfiles.forEach(s => merged.set(s.id, s));
        owned.forEach(s => merged.set(s.id, s)); // owned wins
        setAllMyStudents(Array.from(merged.values()));
        setStudentsLoading(false);
      }, () => setStudentsLoading(false));
    };

    load().catch(() => setStudentsLoading(false));
    return () => unsubNew?.();
  }, [user, activeTab, history, classes]);

  // ── Filtered + Sorted students ──────────────────────────────────────────────
  const getAvg = (s: StudentProfileDoc) => {
    const h = s.history || [];
    const scored = h.filter((e: any) => e.score != null && e.maxScore != null);
    if (!scored.length) return 0;
    return scored.reduce((acc: number, e: any) => acc + (e.score / e.maxScore) * 100, 0) / scored.length;
  };

  const filteredStudents = useMemo(() => {
    const q = search.toLowerCase();
    return allMyStudents
      .filter(s => !q || (s.name || '').toLowerCase().includes(q))
      .sort((a, b) => {
        let cmp = 0;
        if (sortKey === 'name') cmp = (a.name || '').localeCompare(b.name || '');
        else if (sortKey === 'points') cmp = (a.totalPoints || 0) - (b.totalPoints || 0);
        else if (sortKey === 'quizzes') cmp = (a.quizzesCompleted || 0) - (b.quizzesCompleted || 0);
        else if (sortKey === 'avg') cmp = getAvg(a) - getAvg(b);
        return sortAsc ? cmp : -cmp;
      });
  }, [allMyStudents, search, sortKey, sortAsc]);

  const filteredClassStudents = useMemo(() => {
    const q = search.toLowerCase();
    return studentsInClass.filter(s => !q || (s.name || '').toLowerCase().includes(q));
  }, [studentsInClass, search]);

  const handleAwardBadge = async (badgeId: string) => {
    if (modal.kind !== 'awardBadge' || !modal.payload) return;
    setModalLoading(true);
    setModalError('');
    try {
      const studentId = modal.payload.id;
      const badge = AVAILABLE_BADGES.find(b => b.id === badgeId);
      if (!badge) throw new Error("Badge not found");

      const badgeToAward = { ...badge, earnedAt: Date.now() };

      await updateDoc(doc(db, 'student_profiles', studentId), {
        badges: arrayUnion(badgeToAward)
      });
      flashSuccess(`Awarded ${badge.name} badge!`);
      closeModal();
    } catch (err: any) {
      console.error(err);
      setModalError(err.message || 'Failed to award badge.');
    }
    setModalLoading(false);
  };

  const handleResetPassword = async () => {
    if (modal.kind !== 'resetPassword' || !modal.payload) return;
    setModalLoading(true);
    setModalError('');
    try {
      const resetFn = httpsCallable(functions, 'resetStudentPassword');
      const res = await resetFn({ studentId: modal.payload.id });
      const { tempPassword } = res.data as { tempPassword: string };
      setModal({ ...modal, payload: { ...modal.payload, tempPassword } });
    } catch (err: any) {
      console.error(err);
      setModalError(err.message || 'Failed to reset password.');
    }
    setModalLoading(false);
  };

  const handleBulkAwardBadge = async (badgeId: string) => {
    if (modal.kind !== 'bulkAwardBadge' || selectedStudentIds.size === 0) return;
    setModalLoading(true); setModalError('');
    try {
      const badge = AVAILABLE_BADGES.find(b => b.id === badgeId);
      if (!badge) throw new Error("Badge not found");
      const badgeToAward = { ...badge, earnedAt: Date.now() };

      const batch = writeBatch(db);
      for (const studentId of Array.from(selectedStudentIds)) {
        batch.update(doc(db, 'student_profiles', studentId), {
          badges: arrayUnion(badgeToAward)
        });
      }
      await batch.commit();
      flashSuccess(`Awarded ${badge.name} badge to ${selectedStudentIds.size} students!`);
      closeModal();
      setSelectedStudentIds(new Set());
    } catch (err: any) {
      console.error(err);
      setModalError(err.message || 'Failed to award badges in bulk.');
    }
    setModalLoading(false);
  };

  const handleBulkResetPassword = async () => {
    if (modal.kind !== 'bulkResetPassword' || selectedStudentIds.size === 0) return;
    setModalLoading(true); setModalError('');
    try {
      const resetFn = httpsCallable(functions, 'resetStudentPassword');
      const results: Record<string, string> = {};
      
      const promises = Array.from(selectedStudentIds).map(async (studentId) => {
        try {
          const res = await resetFn({ studentId });
          const { tempPassword } = res.data as { tempPassword: string };
          results[studentId] = tempPassword;
        } catch (e) {
          console.error(`Failed to reset password for ${studentId}`, e);
          results[studentId] = 'Error';
        }
      });
      
      await Promise.all(promises);
      setModal({ ...modal, payload: { ...modal.payload, results } });
    } catch (err: any) {
      console.error(err);
      setModalError(err.message || 'Failed to bulk reset passwords.');
    }
    setModalLoading(false);
  };

  const handleExportGrades = () => {
    if (!selectedClass) return;
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Real Name,Username (Display),Username,Total Points,Quizzes Taken,Average Score\n";
    
    studentsInClass.forEach(s => {
      const h = s.history || [];
      const scored = h.filter((e: any) => e.score != null && e.maxScore != null);
      let avg = 0;
      if (scored.length > 0) {
        avg = Math.round((scored.reduce((sum: number, e: any) => sum + (e.score / e.maxScore) * 100, 0) / scored.length));
      }
      csvContent += `"${s.realName || ''}","${s.name}","${s.username || ''}",${s.totalPoints || 0},${scored.length},${avg}%\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${selectedClass.name.replace(/\s+/g, '_')}_Grades.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // ── Render Helpers ────────────────────────────────────────────────────────────────
  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !db || !classForm.name.trim()) { setModalError('Class name is required.'); return; }
    setModalLoading(true); setModalError('');
    try {
      const joinCode = Math.random().toString(36).substring(2, 8).toUpperCase();
      await addDoc(collection(db, 'classes'), {
        teacherId: user.uid, name: classForm.name.trim(), gradeLevel: classForm.gradeLevel,
        subject: classForm.subject, studentIds: [], joinCode, createdAt: serverTimestamp(),
      });
      const name = classForm.name.trim();
      closeModal(); flashSuccess(`Class "${name}" created!`);
    } catch (e: any) { setModalError(e.message || 'Failed.'); setModalLoading(false); }
  };

  const handleUpdateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    const cls = modal.payload as ClassDef;
    if (!cls || !db || !classForm.name.trim()) { setModalError('Class name is required.'); return; }
    setModalLoading(true); setModalError('');
    try {
      await updateDoc(doc(db, 'classes', cls.id), { name: classForm.name.trim(), gradeLevel: classForm.gradeLevel, subject: classForm.subject });
      closeModal(); flashSuccess('Class updated!');
    } catch (e: any) { setModalError(e.message || 'Failed.'); setModalLoading(false); }
  };

  const handleDeleteClass = async () => {
    const cls = modal.payload as ClassDef;
    if (!cls || !db) return;
    setModalLoading(true); setModalError('');
    try {
      await deleteDoc(doc(db, 'classes', cls.id));
      if (selectedClass?.id === cls.id) setSelectedClass(null);
      closeModal(); flashSuccess('Class deleted.');
    } catch (e: any) { setModalError(e.message || 'Failed.'); setModalLoading(false); }
  };

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentForm.displayName.trim()) { setModalError('Student name is required.'); return; }
    if (!studentForm.username.trim()) { setModalError('Username is required.'); return; }
    if (studentForm.password.length < 6) { setModalError('Password must be at least 6 characters.'); return; }
    setModalLoading(true); setModalError('');
    const studentName = studentForm.displayName.trim();
    try {
      const fn = httpsCallable(functions, 'createStudentAccount');
      await fn({ username: studentForm.username.trim(), password: studentForm.password, displayName: studentName, classId: selectedClass?.id || undefined });
      if (selectedClass) {
        const snap = await getDoc(doc(db!, 'classes', selectedClass.id));
        if (snap.exists()) setSelectedClass({ id: snap.id, ...snap.data() } as ClassDef);
      }
      closeModal(); flashSuccess(`"${studentName}" created! They can log in at /student.`);
    } catch (e: any) { setModalError(e?.message || 'Failed.'); setModalLoading(false); }
  };

  const handleDeleteStudent = async () => {
    const student = modal.payload as StudentProfileDoc;
    if (!student) return;
    setModalLoading(true); setModalError('');
    try {
      const fn = httpsCallable(functions, 'deleteStudentAccount');
      await fn({ studentId: student.id });
      if (selectedClass) {
        const snap = await getDoc(doc(db!, 'classes', selectedClass.id));
        if (snap.exists()) setSelectedClass({ id: snap.id, ...snap.data() } as ClassDef);
      }
      closeModal(); flashSuccess('Student permanently deleted.');
    } catch (e: any) { setModalError(e?.message || 'Failed.'); setModalLoading(false); }
  };

  const handleAssignClass = async () => {
    const student = modal.payload as StudentProfileDoc;
    if (!student || !assignClassId || !db) return;
    setModalLoading(true); setModalError('');
    try {
      // Add student to class
      await updateDoc(doc(db, 'classes', assignClassId), { studentIds: arrayUnion(student.id) });
      // Add classId + teacherId to student profile
      await updateDoc(doc(db, 'student_profiles', student.id), {
        classIds: arrayUnion(assignClassId),
        teacherIds: arrayUnion(user!.uid),
      });
      const className = classes.find(c => c.id === assignClassId)?.name || 'class';
      closeModal(); flashSuccess(`${student.name} assigned to "${className}"!`);
    } catch (e: any) { setModalError(e?.message || 'Failed to assign.'); setModalLoading(false); }
  };

  const handleUpdateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    const student = modal.payload as StudentProfileDoc;
    if (!student || !db) return;
    const newName = studentForm.displayName.trim();
    if (!newName && !studentForm.password) { setModalError('Provide a name or a new password.'); return; }
    if (studentForm.password && studentForm.password.length > 0 && studentForm.password.length < 6) {
      setModalError('Password must be at least 6 characters.'); return;
    }
    setModalLoading(true); setModalError('');
    try {
      const fn = httpsCallable(functions, 'updateStudentAccount');
      await fn({ studentId: student.id, displayName: newName || undefined, password: studentForm.password || undefined });
      if (selectedClass) {
        const snap = await getDoc(doc(db!, 'classes', selectedClass.id));
        if (snap.exists()) setSelectedClass({ id: snap.id, ...snap.data() } as ClassDef);
      }
      closeModal(); flashSuccess('Student updated successfully!');
    } catch (e: any) { setModalError(e?.message || 'Failed to update student.'); setModalLoading(false); }
  };

  const handleRemoveFromClass = async () => {
    const student = modal.payload as StudentProfileDoc;
    if (!student || !selectedClass || !db) return;
    setModalLoading(true); setModalError('');
    try {
      await updateDoc(doc(db, 'classes', selectedClass.id), { studentIds: arrayRemove(student.id) });
      await updateDoc(doc(db, 'student_profiles', student.id), { classIds: arrayRemove(selectedClass.id) });
      const snap = await getDoc(doc(db, 'classes', selectedClass.id));
      if (snap.exists()) setSelectedClass({ id: snap.id, ...snap.data() } as ClassDef);
      closeModal(); flashSuccess(`${student.name} removed from ${selectedClass.name}.`);
    } catch (e: any) { setModalError(e?.message || 'Failed to remove.'); setModalLoading(false); }
  };

  const handleBulkAssignClass = async () => {
    if (selectedStudentIds.size === 0 || !assignClassId || !db) return;
    setModalLoading(true); setModalError('');
    try {
      const batch = writeBatch(db);
      const classRef = doc(db, 'classes', assignClassId);
      const studentIdsArr = Array.from(selectedStudentIds);
      
      batch.update(classRef, { studentIds: arrayUnion(...studentIdsArr) });
      for (const id of studentIdsArr) {
        batch.update(doc(db, 'student_profiles', id), {
          classIds: arrayUnion(assignClassId),
          teacherIds: arrayUnion(user!.uid),
        });
      }
      await batch.commit();
      const className = classes.find(c => c.id === assignClassId)?.name || 'class';
      closeModal(); setSelectedStudentIds(new Set()); flashSuccess(`${studentIdsArr.length} students assigned to "${className}"!`);
    } catch (e: any) { setModalError(e?.message || 'Failed to bulk assign.'); setModalLoading(false); }
  };

  const handleBulkDeleteStudent = async () => {
    if (selectedStudentIds.size === 0 || !db) return;
    setModalLoading(true); setModalError('');
    try {
      const fn = httpsCallable(functions, 'deleteStudentAccount');
      const studentIdsArr = Array.from(selectedStudentIds);
      const deletePromises = studentIdsArr.map(id => fn({ studentId: id }));
      await Promise.allSettled(deletePromises);
      
      if (selectedClass) {
        const snap = await getDoc(doc(db!, 'classes', selectedClass.id));
        if (snap.exists()) setSelectedClass({ id: snap.id, ...snap.data() } as ClassDef);
      }
      closeModal(); setSelectedStudentIds(new Set()); flashSuccess(`${studentIdsArr.length} students deleted.`);
    } catch (e: any) { setModalError(e?.message || 'Failed to bulk delete.'); setModalLoading(false); }
  };

  const handleParseCSV = async (file: File) => {
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n|\r/).map(l => l.trim()).filter(Boolean);
      const rows: CsvPreviewRow[] = [];
      const seenUsernames = new Set<string>();
      
      for (let i = 1; i < lines.length; i++) { // Skip header
        const columns = lines[i].split(',').map(s => s.trim());
        const name = columns[0] || '';
        let username = columns[1] || '';
        let password = columns[2] || '';
        
        if (name && !username) {
           let base = name.toLowerCase().replace(/\s+/g, '.').replace(/[^a-z0-9._-]/g, '');
           username = base;
           let counter = 1;
           while (seenUsernames.has(username)) {
             counter++;
             username = `${base}${counter}`;
           }
        }
        
        if (name && !password) {
           // Auto-generate a secure 6-character password (e.g. j7x9p2)
           password = Math.random().toString(36).slice(-6).padEnd(6, '0');
        }
        
        if (username) {
           // Ensure local uniqueness even if teacher provided duplicates
           let original = username;
           let counter = 1;
           while (seenUsernames.has(username)) {
             counter++;
             username = `${original}${counter}`;
           }
           seenUsernames.add(username);
        }
        
        rows.push({
          id: `row-${i}`,
          name,
          username,
          password,
        });
      }
      setCsvPreviewData(rows);
    } catch (err: any) {
      setModalError('Failed to read CSV file.');
    }
  };

  const handleImportCSV = async () => {
    if (!csvPreviewData || !user || !db) return;
    setModalLoading(true); setModalError('');
    try {
      const results: ImportResultRow[] = [];
      const createdIds: string[] = [];
      const fn = httpsCallable(functions, 'createStudentAccount');
      const total = csvPreviewData.length;
      
      for (let i = 0; i < csvPreviewData.length; i++) {
        const row = csvPreviewData[i];
        setImportProgress({ current: i + 1, total });
        await new Promise(r => setTimeout(r, 10)); // yield for progress UI

        if (row.name && row.username && row.password && row.password.length >= 6) {
          let success = false;
          let currentUsername = row.username;
          let attempts = 0;
          let lastErrorMsg = '';
          
          while (!success && attempts < 3) {
            try {
              const res = await fn({ username: currentUsername, password: row.password, displayName: row.name, classId: selectedClass?.id || undefined });
              const data = res.data as { uid?: string };
              if (data?.uid) createdIds.push(data.uid);
              results.push({ id: row.id, uid: data?.uid, name: row.name, username: currentUsername, originalPassword: row.password, status: 'success' });
              success = true;
            } catch (e: any) {
              const errMsg = e.message?.toLowerCase() || '';
              if (errMsg.includes('already taken') || errMsg.includes('already exists')) {
                attempts++;
                currentUsername = `${row.username}${Math.floor(Math.random() * 900) + 100}`; // append random 3 digits and retry
                lastErrorMsg = e.message;
              } else {
                console.error('Failed creating', currentUsername, e);
                results.push({ id: row.id, name: row.name, username: currentUsername, originalPassword: row.password, status: 'error', message: e.message || 'Unknown error' });
                break; // Break on non-duplicate errors
              }
            }
          }
          
          if (!success && attempts >= 3) {
             results.push({ id: row.id, name: row.name, username: currentUsername, originalPassword: row.password, status: 'error', message: lastErrorMsg || 'Username taken and auto-retry failed' });
          }
        } else {
          results.push({ 
            id: row.id,
            name: row.name || `Row ${i+2}`, 
            username: row.username, 
            originalPassword: row.password,
            status: 'error', 
            message: (row.password?.length || 0) < 6 && row.password ? 'Password < 6 chars' : 'Missing fields'
          });
        }
      }
      
      if (selectedClass) {
        const snap = await getDoc(doc(db, 'classes', selectedClass.id));
        if (snap.exists()) setSelectedClass({ id: snap.id, ...snap.data() } as ClassDef);
      }
      
      // Sort errors to top
      results.sort((a, b) => {
        if (a.status === 'error' && b.status === 'success') return -1;
        if (a.status === 'success' && b.status === 'error') return 1;
        return 0;
      });

      setImportedStudentIds(createdIds);
      lastImportedRecordsRef.current = results.filter(r => r.status === 'success');
      closeModal();
      setImportResults(results);
    } catch (err: any) {
      setModalError(err.message || 'Failed to upload CSV.');
    } finally {
      setModalLoading(false);
      setImportProgress(null);
      setCsvFile(null);
      setCsvPreviewData(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleUndoImport = async () => {
    if (importedStudentIds.length === 0 || !db) return;
    setUndoLoading(true);
    try {
      const fn = httpsCallable(functions, 'deleteStudentAccount');
      await Promise.allSettled(importedStudentIds.map(id => fn({ studentId: id })));
      
      if (selectedClass) {
        const snap = await getDoc(doc(db, 'classes', selectedClass.id));
        if (snap.exists()) setSelectedClass({ id: snap.id, ...snap.data() } as ClassDef);
      }
      
      setImportedStudentIds([]);
      flashSuccess(`Undid import for ${importedStudentIds.length} students.`);
    } catch (e: any) {
      setModalError(e?.message || 'Failed to undo import.');
    } finally {
      setUndoLoading(false);
    }
  };

  const handlePrintImportedCards = () => {
    const successful = (importResults && importResults.filter(r => r.status === 'success')) || lastImportedRecordsRef.current;
    if (!successful || successful.length === 0) return;
    lastImportedRecordsRef.current = successful;
    const ids = successful.map(r => r.uid || r.id);
    setSelectedStudentIds(new Set(ids));
    setImportResults(null);
    setModal({ kind: 'printCards' });
  };

  const getStudentsForPrinting = () => {
    const studentMap = new Map<string, { id: string; name: string; username: string; password?: string; className?: string }>();

    // 1. From allMyStudents
    allMyStudents.forEach(s => {
      studentMap.set(s.id, {
        id: s.id,
        name: s.name,
        username: s.username || s.name.toLowerCase().replace(/\s+/g, ''),
        password: '••••••••',
        className: selectedClass?.name
      });
    });

    // 2. From studentsInClass
    studentsInClass.forEach(s => {
      studentMap.set(s.id, {
        id: s.id,
        name: s.name,
        username: s.username || s.name.toLowerCase().replace(/\s+/g, ''),
        password: '••••••••',
        className: selectedClass?.name
      });
    });

    // 3. From lastImportedRecordsRef (preserves original plaintext passwords)
    if (lastImportedRecordsRef.current && lastImportedRecordsRef.current.length > 0) {
      lastImportedRecordsRef.current.forEach(r => {
        const id = r.uid || r.id;
        if (id) {
          studentMap.set(id, {
            id,
            name: r.name,
            username: r.username,
            password: r.originalPassword || '••••••••',
            className: selectedClass?.name
          });
        }
      });
    }

    // 4. From active importResults
    if (importResults) {
      importResults.forEach(r => {
        const id = r.uid || r.id;
        if (id && r.status === 'success') {
          studentMap.set(id, {
            id,
            name: r.name,
            username: r.username,
            password: r.originalPassword || '••••••••',
            className: selectedClass?.name
          });
        }
      });
    }

    // If specific students are selected, filter to those
    if (selectedStudentIds.size > 0) {
      const list: { id: string; name: string; username: string; password?: string; className?: string }[] = [];
      selectedStudentIds.forEach(id => {
        if (studentMap.has(id)) {
          list.push(studentMap.get(id)!);
        } else {
          const found = studentsInClass.find(s => s.id === id) || allMyStudents.find(s => s.id === id);
          if (found) {
            list.push({
              id: found.id,
              name: found.name,
              username: found.username || found.name.toLowerCase().replace(/\s+/g, ''),
              password: '••••••••',
              className: selectedClass?.name
            });
          }
        }
      });
      if (list.length > 0) return list;
    }

    // If in class view and no specific selection, print all students in that class
    if (selectedClass && studentsInClass.length > 0) {
      return studentsInClass.map(s => studentMap.get(s.id) || {
        id: s.id,
        name: s.name,
        username: s.username || s.name.toLowerCase().replace(/\s+/g, ''),
        password: '••••••••',
        className: selectedClass.name
      });
    }

    return Array.from(studentMap.values());
  };

  const handleExecutePrintCards = (studentsToPrint: { id: string; name: string; username: string; password?: string; className?: string }[]) => {
    if (!studentsToPrint || studentsToPrint.length === 0) {
      alert("No student cards found to print.");
      return;
    }

    const schoolDisplay = schoolName || (selectedClass ? selectedClass.name : 'Basic School Portal');
    const portalUrl = `${window.location.origin}/student`;

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>Student Login Cards - ${schoolDisplay}</title>
          <style>
            @page {
              size: A4 portrait;
              margin: 8mm 10mm;
            }
            * {
              box-sizing: border-box;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            body {
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
              margin: 0;
              padding: 0;
              background: #ffffff;
              color: #0f172a;
            }
            .grid-container {
              display: grid;
              grid-template-columns: repeat(2, 1fr);
              gap: 8mm 6mm;
              width: 100%;
            }
            .login-card {
              page-break-inside: avoid;
              break-inside: avoid;
              border: 1.5px dashed #94a3b8;
              border-radius: 12px;
              padding: 12px 14px;
              background: #ffffff;
              display: flex;
              flex-direction: column;
              justify-content: space-between;
              min-height: 58mm;
              position: relative;
            }
            .cut-marker {
              position: absolute;
              top: -8px;
              right: 12px;
              background: #ffffff;
              padding: 0 4px;
              font-size: 8.5px;
              color: #94a3b8;
              font-weight: 700;
              text-transform: uppercase;
              letter-spacing: 0.05em;
            }
            .card-header {
              display: flex;
              align-items: center;
              justify-content: space-between;
              border-bottom: 1px solid #e2e8f0;
              padding-bottom: 8px;
              margin-bottom: 8px;
            }
            .school-brand {
              display: flex;
              align-items: center;
              gap: 6px;
            }
            .school-icon {
              font-size: 16px;
              line-height: 1;
            }
            .school-title {
              font-size: 11px;
              font-weight: 800;
              color: #1e293b;
              text-transform: uppercase;
              letter-spacing: 0.02em;
              max-width: 170px;
              overflow: hidden;
              text-overflow: ellipsis;
              white-space: nowrap;
            }
            .pass-badge {
              font-size: 8.5px;
              font-weight: 800;
              background: #e0e7ff;
              color: #4338ca;
              padding: 2px 6px;
              border-radius: 6px;
              text-transform: uppercase;
              letter-spacing: 0.04em;
              white-space: nowrap;
            }
            .student-info {
              margin-bottom: 8px;
            }
            .student-name {
              font-size: 14px;
              font-weight: 800;
              color: #0f172a;
              line-height: 1.2;
            }
            .class-name {
              font-size: 9.5px;
              color: #64748b;
              font-weight: 600;
              margin-top: 2px;
            }
            .cred-box {
              background: #f8fafc;
              border: 1px solid #e2e8f0;
              border-radius: 8px;
              padding: 8px 10px;
              margin-bottom: 8px;
            }
            .cred-row {
              display: flex;
              align-items: center;
              justify-content: space-between;
              font-size: 11px;
              padding: 2px 0;
            }
            .cred-row:not(:last-child) {
              border-bottom: 1px dashed #e2e8f0;
              padding-bottom: 4px;
              margin-bottom: 4px;
            }
            .cred-label {
              font-size: 9px;
              font-weight: 800;
              color: #64748b;
              text-transform: uppercase;
              letter-spacing: 0.05em;
            }
            .cred-value {
              font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
              font-weight: 700;
              font-size: 12px;
            }
            .username-val {
              color: #4338ca;
            }
            .password-val {
              color: #059669;
            }
            .password-val.masked {
              color: #94a3b8;
              letter-spacing: 0.1em;
            }
            .card-footer {
              border-top: 1px solid #f1f5f9;
              padding-top: 6px;
              display: flex;
              align-items: center;
              justify-content: space-between;
              font-size: 8px;
              color: #64748b;
            }
            .portal-link {
              font-weight: 700;
              color: #4338ca;
              font-size: 8.5px;
            }
          </style>
        </head>
        <body>
          <div class="grid-container">
            ${studentsToPrint.map(s => `
              <div class="login-card">
                <div class="cut-marker">✂ Cut</div>
                <div>
                  <div class="card-header">
                    <div class="school-brand">
                      <span class="school-icon">🏫</span>
                      <div class="school-title">${schoolDisplay}</div>
                    </div>
                    <span class="pass-badge">Student Pass</span>
                  </div>

                  <div class="student-info">
                    <div class="student-name">${s.name || 'Student'}</div>
                    <div class="class-name">${s.className || (selectedClass ? selectedClass.name : 'Class Roster')}</div>
                  </div>

                  <div class="cred-box">
                    <div class="cred-row">
                      <span class="cred-label">Username:</span>
                      <span class="cred-value username-val">${s.username || '-'}</span>
                    </div>
                    <div class="cred-row">
                      <span class="cred-label">Password:</span>
                      <span class="cred-value password-val ${s.password === '••••••••' ? 'masked' : ''}">${s.password || '••••••••'}</span>
                    </div>
                  </div>
                </div>

                <div class="card-footer">
                  <div>Portal: <span class="portal-link">${portalUrl}</span></div>
                  <div>Keep credentials safe</div>
                </div>
              </div>
            `).join('')}
          </div>
        </body>
      </html>
    `;

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      alert("Unable to open print preview.");
      return;
    }

    doc.open();
    doc.write(htmlContent);
    doc.close();

    iframe.contentWindow?.focus();
    setTimeout(() => {
      try {
        iframe.contentWindow?.print();
      } catch (err) {
        console.error("Print error:", err);
      }
      setTimeout(() => {
        if (document.body.contains(iframe)) {
          document.body.removeChild(iframe);
        }
      }, 2000);
    }, 400);
  };

  const handleRetryImport = async (rowId: string) => {
    if (!importResults) return;
    const row = importResults.find(r => r.id === rowId);
    if (!row) return;

    setRetryingRowId(rowId);
    const fn = httpsCallable(functions, 'createStudentAccount');
    
    try {
      const res = await fn({ 
        username: importRetryForm.username, 
        password: importRetryForm.password, 
        displayName: importRetryForm.name, 
        classId: selectedClass?.id || undefined 
      });
      const data = res.data as { uid?: string };
      if (data?.uid) {
        setImportedStudentIds(prev => [...prev, data.uid!]);
      }
      
      setImportResults(prev => {
        if (!prev) return null;
        const next = [...prev];
        const idx = next.findIndex(r => r.id === rowId);
        if (idx !== -1) {
          next[idx] = { ...next[idx], uid: data?.uid, name: importRetryForm.name, username: importRetryForm.username, originalPassword: importRetryForm.password, status: 'success', message: undefined };
        }
        // Resort so successes drop down
        next.sort((a, b) => {
          if (a.status === 'error' && b.status === 'success') return -1;
          if (a.status === 'success' && b.status === 'error') return 1;
          return 0;
        });
        return next;
      });
      setEditingImportRowId(null);
      
      if (selectedClass) {
        getDoc(doc(db, 'classes', selectedClass.id)).then(snap => {
          if (snap.exists()) setSelectedClass({ id: snap.id, ...snap.data() } as ClassDef);
        });
      }
    } catch (e: any) {
      setImportResults(prev => {
        if (!prev) return null;
        const next = [...prev];
        const idx = next.findIndex(r => r.id === rowId);
        if (idx !== -1) {
          next[idx] = { ...next[idx], name: importRetryForm.name, username: importRetryForm.username, originalPassword: importRetryForm.password, status: 'error', message: e.message || 'Unknown error' };
        }
        return next;
      });
    } finally {
      setRetryingRowId(null);
    }
  };

  const handleDownloadFailedCSV = () => {
    if (!importResults) return;
    const failed = importResults.filter(r => r.status === 'error');
    if (failed.length === 0) return;
    
    const lines = ['Name,Username,Password'];
    failed.forEach(r => {
      lines.push(`"${r.name}","${r.username}","${r.originalPassword || ''}"`);
    });
    
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    saveAs(blob, 'failed_students.csv');
  };

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc(a => !a);
    else { setSortKey(key); setSortAsc(false); } // default desc for numeric
  };

  // ── Shared Styles ───────────────────────────────────────────────────────────
  const card = isDark ? 'bg-[#080a10] border border-[#1e243d] rounded-2xl' : 'bg-white border border-[#e1e7f0] rounded-2xl';
  const inputCls = isDark
    ? 'bg-[#111422] border border-[#1e243d] text-white placeholder:text-slate-500 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none rounded-xl px-3 py-2.5 w-full text-sm transition-all'
    : 'bg-[#f6f8fc] border border-[#e1e7f0] text-[#0f172a] placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none rounded-xl px-3 py-2.5 w-full text-sm transition-all';
  const labelCls = isDark ? 'text-slate-400 text-xs font-semibold mb-1 block' : 'text-slate-500 text-xs font-semibold mb-1 block';
  const selectCls = isDark
    ? 'bg-[#111422] border border-[#1e243d] text-white focus:border-indigo-500 outline-none rounded-xl px-3 py-2.5 w-full text-sm'
    : 'bg-[#f6f8fc] border border-[#e1e7f0] text-[#0f172a] focus:border-indigo-500 outline-none rounded-xl px-3 py-2.5 w-full text-sm';
  const cancelBtn = isDark
    ? 'flex-1 py-2.5 rounded-xl font-bold text-sm bg-white/5 hover:bg-white/10 text-slate-300 transition-all'
    : 'flex-1 py-2.5 rounded-xl font-bold text-sm bg-slate-100 hover:bg-slate-200 text-slate-600 transition-all';

  const SortButton: React.FC<{ label: string; sKey: SortKey }> = ({ label, sKey }) => (
    <button
      onClick={() => toggleSort(sKey)}
      className={`flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg transition-all ${
        sortKey === sKey
          ? isDark ? 'bg-indigo-500/20 text-indigo-400' : 'bg-indigo-50 text-indigo-600'
          : isDark ? 'text-slate-500 hover:text-slate-300 hover:bg-white/5' : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
      }`}
    >
      {label}
      {sortKey === sKey && <ArrowUpDown size={11} className={sortAsc ? '' : 'rotate-180'} />}
    </button>
  );

  return (
    <>
    <div className="flex flex-col h-full w-full max-w-7xl mx-auto px-4 pb-16 pt-8 print:hidden overflow-y-auto custom-scrollbar">
      {/* Header */}
      <header className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className={`text-3xl font-black tracking-tight ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>Student Management</h1>
          <p className={`text-sm mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Create classes, manage students, and build your classroom roster.</p>
        </div>
        {successMsg && (
          <div className="flex items-center gap-2 bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 px-4 py-2 rounded-xl text-sm font-semibold animate-fade-in">
            <CheckCircle size={16} /> {successMsg}
          </div>
        )}
      </header>

      {/* Top Metrics Overview Banner */}
      {!selectedClass && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          <div className={`p-5 rounded-2xl border flex items-center justify-between ${isDark ? 'bg-[#0c0e1a] border-[#1e243d]' : 'bg-white border-[#e1e7f0]'} shadow-sm`}>
            <div>
              <span className={`text-[10px] font-extrabold uppercase tracking-wider block mb-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Total Classes</span>
              <span className="text-3xl font-black">{classes.length}</span>
            </div>
            <div className="p-3 rounded-2xl bg-indigo-500/15 text-indigo-400">
              <School size={24} />
            </div>
          </div>
          
          <div className={`p-5 rounded-2xl border flex items-center justify-between ${isDark ? 'bg-[#0c0e1a] border-[#1e243d]' : 'bg-white border-[#e1e7f0]'} shadow-sm`}>
            <div>
              <span className={`text-[10px] font-extrabold uppercase tracking-wider block mb-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Enrolled Students</span>
              <span className="text-3xl font-black">{allMyStudents.length}</span>
            </div>
            <div className="p-3 rounded-2xl bg-emerald-500/15 text-emerald-400">
              <Users size={24} />
            </div>
          </div>

          <div className={`p-5 rounded-2xl border flex items-center justify-between ${isDark ? 'bg-[#0c0e1a] border-[#1e243d]' : 'bg-white border-[#e1e7f0]'} shadow-sm`}>
            <div>
              <span className={`text-[10px] font-extrabold uppercase tracking-wider block mb-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Active Class Join Codes</span>
              <span className="text-3xl font-black">{classes.filter(c => c.joinCode).length}</span>
            </div>
            <div className="p-3 rounded-2xl bg-amber-500/15 text-amber-400">
              <Hash size={24} />
            </div>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className={`flex gap-1 p-1 rounded-xl mb-6 ${isDark ? 'bg-[#111422]' : 'bg-[#f1f5f9]'} w-fit`}>
        {(['classes', 'students'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => { setActiveTab(tab); setSelectedClass(null); setSearch(''); }}
            className={`px-5 py-2 rounded-lg text-sm font-bold transition-all ${
              activeTab === tab
                ? isDark ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/20' : 'bg-white text-indigo-600 shadow-sm'
                : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {tab === 'classes'
              ? `🏫 Classes${classes.length ? ` (${classes.length})` : ''}`
              : `👨‍🎓 All Students${allMyStudents.length ? ` (${allMyStudents.length})` : ''}`
            }
          </button>
        ))}
      </div>

      {/* ══ CLASSES TAB ═══════════════════════════════════════════════════════ */}
      {activeTab === 'classes' && (
        <div className="flex flex-col gap-6">
          {selectedClass && (
            <div className="flex items-center gap-3">
              <button onClick={() => { setSelectedClass(null); setSearch(''); }} className={`flex items-center gap-2 text-sm font-semibold transition-colors ${isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-800'}`}>
                <ArrowLeft size={16} /> All Classes
              </button>
              <span className={isDark ? 'text-slate-600' : 'text-slate-300'}>/</span>
              <span className={`text-sm font-bold ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>{selectedClass.name}</span>
            </div>
          )}

          {!selectedClass ? (
            <>
              <div className="flex items-center justify-between">
                <h2 className={`text-xl font-black ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>Your Classes</h2>
                <button
                  onClick={() => { setClassForm(DEFAULT_CLASS); setModal({ kind: 'createClass' }); setModalError(''); }}
                  className="flex items-center gap-2 bg-indigo-500 hover:bg-indigo-400 text-white font-bold px-4 py-2.5 rounded-xl text-sm transition-all shadow-lg shadow-indigo-500/20 active:scale-95"
                >
                  <Plus size={16} /> New Class
                </button>
              </div>

              {loading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {[1, 2, 3].map(i => (
                    <div key={i} className={`p-5 rounded-2xl border ${isDark ? 'border-slate-800 bg-[#111422]/60' : 'border-slate-200 bg-white/70'} space-y-4`}>
                      <div className="flex items-center justify-between">
                        <Skeleton className="h-5 w-32 rounded" />
                        <Skeleton className="h-6 w-14 rounded-full" />
                      </div>
                      <div className="space-y-2">
                        <Skeleton className="h-3.5 w-24 rounded" />
                        <Skeleton className="h-3 w-40 rounded" />
                      </div>
                      <div className="pt-2 border-t border-slate-200/50 dark:border-slate-800/50 flex justify-between items-center">
                        <Skeleton className="h-3 w-20 rounded" />
                        <Skeleton className="h-4 w-12 rounded" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : classes.length === 0 ? (
                <div className={`flex flex-col items-center justify-center py-20 ${card} text-center`}>
                  <School size={48} className={isDark ? 'text-slate-700' : 'text-slate-300'} />
                  <h3 className={`mt-4 text-lg font-bold ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>No classes yet</h3>
                  <p className={`mt-1 text-sm ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>Create your first class to start organising students.</p>
                  <button onClick={() => { setClassForm(DEFAULT_CLASS); setModal({ kind: 'createClass' }); setModalError(''); }} className="mt-6 flex items-center gap-2 bg-indigo-500 hover:bg-indigo-400 text-white font-bold px-5 py-2.5 rounded-xl text-sm transition-all">
                    <Plus size={16} /> Create First Class
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {classes.map(cls => {
                    const count = cls.studentIds?.length || 0;
                    return (
                      <div
                        key={cls.id}
                        className={`${card} p-5 flex flex-col justify-between gap-4 cursor-pointer hover:border-indigo-500/50 hover:shadow-xl transition-all group relative overflow-hidden`}
                        onClick={() => { setSelectedClass(cls); setSearch(''); }}
                      >
                        <div>
                          <div className="flex items-start justify-between mb-2">
                            <div className="flex-1 min-w-0 pr-2">
                              <h3 className={`font-black text-lg truncate ${isDark ? 'text-white' : 'text-[#0f172a]'} group-hover:text-indigo-400 transition-colors`}>{cls.name}</h3>
                              <p className={`text-xs mt-0.5 font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{cls.subject} · {cls.gradeLevel}</p>
                            </div>
                            <div className="flex gap-1 shrink-0">
                              <button
                                onClick={e => { e.stopPropagation(); setClassForm({ name: cls.name, gradeLevel: cls.gradeLevel, subject: cls.subject }); setModal({ kind: 'editClass', payload: cls }); setModalError(''); }}
                                className={`p-1.5 rounded-lg transition-all ${isDark ? 'hover:bg-white/10 text-slate-400' : 'hover:bg-slate-100 text-slate-500'}`}
                                title="Edit class"
                              ><Edit2 size={14} /></button>
                              <button
                                onClick={e => { e.stopPropagation(); setModal({ kind: 'deleteClass', payload: cls }); setModalError(''); }}
                                className="p-1.5 rounded-lg transition-all hover:bg-red-500/10 text-red-400"
                                title="Delete class"
                              ><Trash2 size={14} /></button>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-3">
                          {cls.joinCode && (
                            <div className="flex items-center justify-between p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20">
                              <span className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                                <Hash size={13} /> Code: <span className="font-mono text-sm tracking-wider">{cls.joinCode}</span>
                              </span>
                              <button
                                onClick={e => {
                                  e.stopPropagation();
                                  navigator.clipboard.writeText(cls.joinCode || '');
                                  flashSuccess(`Copied class code "${cls.joinCode}" to clipboard!`);
                                }}
                                className="px-2 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1"
                              >
                                <Copy size={11} /> Copy Code
                              </button>
                            </div>
                          )}

                          <div className={`flex items-center justify-between pt-3 border-t ${isDark ? 'border-white/5' : 'border-[#e1e7f0]'}`}>
                            <span className={`text-xs font-bold flex items-center gap-1.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                              <Users size={14} className="text-indigo-400" /> {count} student{count !== 1 ? 's' : ''}
                            </span>
                            <span className={`text-xs flex items-center gap-1 font-extrabold ${isDark ? 'text-indigo-400' : 'text-indigo-600'} group-hover:translate-x-1 transition-transform`}>
                              View roster <ChevronRight size={14} />
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            /* ── Class Roster ── */
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ${isDark ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' : 'bg-indigo-50 text-indigo-600 border border-indigo-100'}`}>
                    {selectedClass.subject} · {selectedClass.gradeLevel}
                  </span>
                  {selectedClass.joinCode && (
                    <span className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1 px-2.5 py-1 rounded-full ${isDark ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' : 'bg-amber-50 text-amber-600 border border-amber-200'}`}>
                      <Hash size={13} /> Join Code: {selectedClass.joinCode}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {studentsInClass.length > 0 && (
                    <button
                      onClick={() => {
                        setSelectedStudentIds(new Set(studentsInClass.map(s => s.id)));
                        setModal({ kind: 'printCards' });
                        setModalError('');
                      }}
                      className={`flex items-center gap-2 font-bold px-4 py-2 rounded-xl text-sm transition-all ${isDark ? 'bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400' : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-600'}`}
                      title="Print login cards for students in this class"
                    >
                      <Printer size={16} /> Print Cards
                    </button>
                  )}
                  <button
                    onClick={handleExportGrades}
                    className={`flex items-center gap-2 font-bold px-4 py-2 rounded-xl text-sm transition-all ${isDark ? 'bg-blue-500/10 hover:bg-blue-500/20 text-blue-400' : 'bg-blue-50 hover:bg-blue-100 text-blue-600'}`}
                  >
                    <Download size={16} /> Export Grades
                  </button>
                  <button
                    onClick={() => setModal({ kind: 'importCSV' })}
                    className={`flex items-center gap-2 font-bold px-4 py-2 rounded-xl text-sm transition-all ${isDark ? 'bg-[#1e243d] hover:bg-slate-700 text-slate-300' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'}`}
                  >
                    <Upload size={16} /> Import CSV
                  </button>
                  <button
                    onClick={() => { setStudentForm(DEFAULT_STUDENT); setShowPassword(false); setModal({ kind: 'createStudent' }); setModalError(''); }}
                    className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-black font-bold px-4 py-2 rounded-xl text-sm transition-all shadow-lg shadow-emerald-500/20 active:scale-95"
                  >
                    <UserPlus size={16} /> Add Student
                  </button>
                </div>
              </div>

              {/* Search within class */}
              {studentsInClass.length > 3 && (
                <div className="relative">
                  <Search size={15} className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDark ? 'text-slate-500' : 'text-slate-400'}`} />
                  <input
                    className={`${inputCls} pl-9`}
                    placeholder="Search students…"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                  />
                </div>
              )}

              {studentsLoading ? (
                <RosterListSkeleton count={4} />
              ) : filteredClassStudents.length === 0 ? (
                <div className={`flex flex-col items-center justify-center py-16 ${card} text-center`}>
                  <GraduationCap size={44} className={isDark ? 'text-slate-700' : 'text-slate-300'} />
                  <h3 className={`mt-4 font-bold ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>{search ? 'No students match your search' : 'No students yet'}</h3>
                  <p className={`mt-1 text-sm ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>{search ? 'Try a different name.' : 'Add students to this class to get started.'}</p>
                  {!search && (
                    <button
                      onClick={() => { setStudentForm(DEFAULT_STUDENT); setShowPassword(false); setModal({ kind: 'createStudent' }); setModalError(''); }}
                      className="mt-6 flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-black font-bold px-5 py-2.5 rounded-xl text-sm transition-all"
                    >
                      <UserPlus size={16} /> Add First Student
                    </button>
                  )}
                </div>
              ) : (
                <div className={`${card} divide-y ${isDark ? 'divide-white/5' : 'divide-[#f1f5f9]'} overflow-hidden`}>
                  {filteredClassStudents.map(student => (
                    <StudentRow
                      key={student.id}
                      student={student}
                      isDark={isDark}
                      onPrintCard={() => {
                        const target = getStudentsForPrinting().find(s => s.id === student.id) || {
                          id: student.id,
                          name: student.name,
                          username: student.username || student.name.toLowerCase().replace(/\s+/g, ''),
                          password: '••••••••',
                          className: selectedClass?.name
                        };
                        handleExecutePrintCards([target]);
                      }}
                      onDelete={() => { setModal({ kind: 'deleteStudent', payload: student }); setModalError(''); }}
                      onRemoveFromClass={() => { setModal({ kind: 'removeFromClass', payload: student }); setModalError(''); }}
                      onAnalytics={() => { setModal({ kind: 'analytics', payload: student }); setModalError(''); }}
                      onAwardBadge={() => { setModal({ kind: 'awardBadge', payload: student }); setModalError(''); }}
                      onResetPassword={() => { setModal({ kind: 'resetPassword', payload: student }); setModalError(''); }}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ══ ALL STUDENTS TAB ══════════════════════════════════════════════════ */}
      {activeTab === 'students' && (
        <div className="flex flex-col gap-5">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center gap-3 justify-between">
            <h2 className={`text-lg font-bold ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
              All My Students
              {allMyStudents.length > 0 && <span className={`ml-2 text-sm font-normal ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>({filteredStudents.length}{filteredStudents.length !== allMyStudents.length ? ` of ${allMyStudents.length}` : ''})</span>}
            </h2>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setModal({ kind: 'importCSV' })}
                className={`flex items-center gap-2 font-bold px-4 py-2 rounded-xl text-sm transition-all ${isDark ? 'bg-[#1e243d] hover:bg-slate-700 text-slate-300' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'}`}
              >
                <Upload size={16} /> Import CSV
              </button>
              <button
                onClick={() => { setStudentForm(DEFAULT_STUDENT); setShowPassword(false); setModal({ kind: 'createStudent' }); setModalError(''); }}
                className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-black font-bold px-4 py-2 rounded-xl text-sm transition-all shadow-lg shadow-emerald-500/20 active:scale-95"
              >
                <UserPlus size={16} /> Add Student
              </button>
            </div>
          </div>

          {/* Search + Sort */}
          {allMyStudents.length > 0 && (
            <div className="flex flex-wrap gap-3">
              <div className="relative flex-1 min-w-[180px]">
                <Search size={15} className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDark ? 'text-slate-500' : 'text-slate-400'}`} />
                <input className={`${inputCls} pl-9`} placeholder="Search by name…" value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              <div className={`flex items-center gap-1 p-1 rounded-xl ${isDark ? 'bg-[#111422]' : 'bg-[#f1f5f9]'}`}>
                <SortButton label="Name" sKey="name" />
                <SortButton label="Points" sKey="points" />
                <SortButton label="Quizzes" sKey="quizzes" />
                <SortButton label="Avg" sKey="avg" />
              </div>
            </div>
          )}

          {studentsLoading ? (
            <RosterListSkeleton count={5} />
          ) : filteredStudents.length === 0 ? (
            <div className={`flex flex-col items-center justify-center py-20 ${card} text-center`}>
              <GraduationCap size={48} className={isDark ? 'text-slate-700' : 'text-slate-300'} />
              <h3 className={`mt-4 text-lg font-bold ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>{search ? 'No students match' : 'No students yet'}</h3>
              <p className={`mt-1 text-sm ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>{search ? 'Try a different name.' : 'Students you create or who joined your quizzes will appear here.'}</p>
            </div>
          ) : (
            <div className={`${card} divide-y ${isDark ? 'divide-white/5' : 'divide-[#f1f5f9]'} overflow-hidden`}>
              {/* Bulk Actions Bar */}
              {selectedStudentIds.size > 0 && (
                <div className={`p-3 flex items-center justify-between border-b ${isDark ? 'bg-indigo-500/10 border-indigo-500/20' : 'bg-indigo-50 border-indigo-100'}`}>
                  <div className="flex items-center gap-3 px-2">
                    <button onClick={() => toggleAllSelection(filteredStudents.map(s => s.id))} className={`w-5 h-5 rounded-md flex items-center justify-center bg-indigo-500 text-white`}>
                      <CheckCircle size={14} />
                    </button>
                    <span className={`text-sm font-bold ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`}>{selectedStudentIds.size} selected</span>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => { setModal({ kind: 'printCards' }); setModalError(''); }} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${isDark ? 'bg-slate-700/50 text-slate-300 hover:bg-slate-700' : 'bg-slate-200/50 text-slate-600 hover:bg-slate-200'}`}>
                      <Printer size={13} /> Print Cards
                    </button>
                    <button onClick={() => { setAssignClassId(''); setModal({ kind: 'bulkAssignClass' }); setModalError(''); }} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${isDark ? 'bg-indigo-500/20 text-indigo-400 hover:bg-indigo-500/30' : 'bg-indigo-100 text-indigo-600 hover:bg-indigo-200'}`}>
                      Assign to Class
                    </button>
                    <button onClick={() => { setModal({ kind: 'bulkAwardBadge' }); setModalError(''); }} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${isDark ? 'bg-amber-500/20 text-amber-400 hover:bg-amber-500/30' : 'bg-amber-100 text-amber-600 hover:bg-amber-200'}`}>
                      Award Badges
                    </button>
                    <button onClick={() => { setModal({ kind: 'bulkResetPassword' }); setModalError(''); }} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${isDark ? 'bg-slate-700/50 text-slate-300 hover:bg-slate-700' : 'bg-slate-200/50 text-slate-600 hover:bg-slate-200'}`}>
                      Reset Passwords
                    </button>
                    <button onClick={() => { setModal({ kind: 'bulkDeleteStudent' }); setModalError(''); }} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all hover:bg-red-500/10 text-red-400`}>
                      Delete
                    </button>
                  </div>
                </div>
              )}
              {/* List */}
              {filteredStudents.map(student => (
                <StudentRow
                  key={student.id}
                  student={student}
                  isDark={isDark}
                  isLegacy={legacyIds.has(student.id) && !(student.teacherIds || []).includes(user?.uid || '')}
                  selected={selectedStudentIds.has(student.id)}
                  onToggleSelect={() => toggleStudentSelection(student.id)}
                  onPrintCard={() => {
                    const target = getStudentsForPrinting().find(s => s.id === student.id) || {
                      id: student.id,
                      name: student.name,
                      username: student.username || student.name.toLowerCase().replace(/\s+/g, ''),
                      password: '••••••••'
                    };
                    handleExecutePrintCards([target]);
                  }}
                  onEdit={() => { setStudentForm({ displayName: student.name, username: '', password: '', realName: student.realName || '' }); setShowPassword(false); setModal({ kind: 'editStudent', payload: student }); setModalError(''); }}
                  onDelete={() => { setModal({ kind: 'deleteStudent', payload: student }); setModalError(''); }}
                  onAssignClass={() => { setAssignClassId(''); setModal({ kind: 'assignClass', payload: student }); setModalError(''); }}
                  onAnalytics={() => { setModal({ kind: 'analytics', payload: student }); setModalError(''); }}
                  onAwardBadge={() => { setModal({ kind: 'awardBadge', payload: student }); setModalError(''); }}
                  onResetPassword={() => { setModal({ kind: 'resetPassword', payload: student }); setModalError(''); }}
                  classes={classes}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ══ MODALS ════════════════════════════════════════════════════════════ */}

      {/* Create Class */}
      {modal.kind === 'createClass' && (
        <ModalOverlay onClose={closeModal} isDark={isDark}>
          <form onSubmit={handleCreateClass} className="p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <h2 className={`text-lg font-black ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>Create New Class</h2>
              <button type="button" onClick={closeModal} className={`p-1.5 rounded-lg ${isDark ? 'hover:bg-white/10 text-slate-400' : 'hover:bg-slate-100 text-slate-500'}`}><X size={18} /></button>
            </div>
            <div>
              <label className={labelCls}>Class Name *</label>
              <input className={inputCls} value={classForm.name} onChange={e => setClassForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Morning Math Group" autoFocus />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Grade Level</label>
                <select className={selectCls} value={classForm.gradeLevel} onChange={e => setClassForm(f => ({ ...f, gradeLevel: e.target.value }))}>
                  {GRADE_LEVELS.map(g => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls}>Subject</label>
                <select className={selectCls} value={classForm.subject} onChange={e => setClassForm(f => ({ ...f, subject: e.target.value }))}>
                  {SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>
            {modalError && <ErrorBanner msg={modalError} />}
            <div className="flex gap-3 pt-1">
              <button type="button" onClick={closeModal} className={cancelBtn}>Cancel</button>
              <button type="submit" disabled={modalLoading} className="flex-1 py-2.5 rounded-xl font-bold text-sm bg-indigo-500 hover:bg-indigo-400 text-white disabled:opacity-60 flex items-center justify-center gap-2 transition-all">
                {modalLoading && <Loader2 size={16} className="animate-spin" />} Create Class
              </button>
            </div>
          </form>
        </ModalOverlay>
      )}

      {/* Edit Class */}
      {modal.kind === 'editClass' && (
        <ModalOverlay onClose={closeModal} isDark={isDark}>
          <form onSubmit={handleUpdateClass} className="p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <h2 className={`text-lg font-black ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>Edit Class</h2>
              <button type="button" onClick={closeModal} className={`p-1.5 rounded-lg ${isDark ? 'hover:bg-white/10 text-slate-400' : 'hover:bg-slate-100 text-slate-500'}`}><X size={18} /></button>
            </div>
            <div>
              <label className={labelCls}>Class Name *</label>
              <input className={inputCls} value={classForm.name} onChange={e => setClassForm(f => ({ ...f, name: e.target.value }))} autoFocus />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Grade Level</label>
                <select className={selectCls} value={classForm.gradeLevel} onChange={e => setClassForm(f => ({ ...f, gradeLevel: e.target.value }))}>
                  {GRADE_LEVELS.map(g => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls}>Subject</label>
                <select className={selectCls} value={classForm.subject} onChange={e => setClassForm(f => ({ ...f, subject: e.target.value }))}>
                  {SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>
            {modalError && <ErrorBanner msg={modalError} />}
            <div className="flex gap-3 pt-1">
              <button type="button" onClick={closeModal} className={cancelBtn}>Cancel</button>
              <button type="submit" disabled={modalLoading} className="flex-1 py-2.5 rounded-xl font-bold text-sm bg-indigo-500 hover:bg-indigo-400 text-white disabled:opacity-60 flex items-center justify-center gap-2 transition-all">
                {modalLoading && <Loader2 size={16} className="animate-spin" />} Save Changes
              </button>
            </div>
          </form>
        </ModalOverlay>
      )}

      {/* Create Student */}
      {modal.kind === 'createStudent' && (
        <ModalOverlay onClose={closeModal} isDark={isDark}>
          <form onSubmit={handleCreateStudent} className="p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <h2 className={`text-lg font-black ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>Add New Student</h2>
              <button type="button" onClick={closeModal} className={`p-1.5 rounded-lg ${isDark ? 'hover:bg-white/10 text-slate-400' : 'hover:bg-slate-100 text-slate-500'}`}><X size={18} /></button>
            </div>
            {selectedClass && (
              <div className={`flex items-center gap-2 text-sm px-4 py-2.5 rounded-xl ${isDark ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' : 'bg-indigo-50 text-indigo-700 border border-indigo-100'}`}>
                <School size={15} className="shrink-0" /> Will be added to <strong>{selectedClass.name}</strong>
              </div>
            )}
            <div>
              <label className={labelCls}>Full Name *</label>
              <input className={inputCls} value={studentForm.displayName} onChange={e => setStudentForm(f => ({ ...f, displayName: e.target.value }))} placeholder="e.g. Ama Mensah" autoFocus />
            </div>
            <div>
              <label className={labelCls}>Username * <span className="font-normal opacity-60">(used to log in)</span></label>
              <input className={inputCls} value={studentForm.username} onChange={e => setStudentForm(f => ({ ...f, username: e.target.value.replace(/\s/g, '') }))} placeholder="e.g. ama.mensah" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
            </div>
            <div>
              <label className={labelCls}>Initial Password * <span className="font-normal opacity-60">(min. 6 chars)</span></label>
              <div className="relative">
                <input className={inputCls} type={showPassword ? 'text' : 'password'} value={studentForm.password} onChange={e => setStudentForm(f => ({ ...f, password: e.target.value }))} placeholder="••••••••" />
                <button type="button" onClick={() => setShowPassword(p => !p)} className={`absolute right-3 top-1/2 -translate-y-1/2 ${isDark ? 'text-slate-500 hover:text-slate-300' : 'text-slate-400 hover:text-slate-600'}`}>
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <div className={`flex items-start gap-2 px-3 py-2.5 rounded-xl text-xs ${isDark ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' : 'bg-amber-50 text-amber-700 border border-amber-100'}`}>
              <Info size={13} className="shrink-0 mt-0.5" />
              <span>Share these credentials with the student. They log in at <strong>/student</strong>.</span>
            </div>
            {modalError && <ErrorBanner msg={modalError} />}
            <div className="flex gap-3 pt-1">
              <button type="button" onClick={closeModal} className={cancelBtn}>Cancel</button>
              <button type="submit" disabled={modalLoading} className="flex-1 py-2.5 rounded-xl font-bold text-sm bg-emerald-500 hover:bg-emerald-400 text-black disabled:opacity-60 flex items-center justify-center gap-2 transition-all">
                {modalLoading ? <Loader2 size={16} className="animate-spin" /> : <UserPlus size={16} />} Create Student
              </button>
            </div>
          </form>
        </ModalOverlay>
      )}

      {/* Edit Student */}
      {modal.kind === 'editStudent' && (
        <ModalOverlay onClose={closeModal} isDark={isDark}>
          <form onSubmit={handleUpdateStudent} className="p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <h2 className={`text-lg font-black ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>Edit Student</h2>
              <button type="button" onClick={closeModal} className={`p-1.5 rounded-lg ${isDark ? 'hover:bg-white/10 text-slate-400' : 'hover:bg-slate-100 text-slate-500'}`}><X size={18} /></button>
            </div>
            <div>
              <label className={labelCls}>Display Name (Username)</label>
              <input className={inputCls} value={studentForm.displayName} onChange={e => setStudentForm(f => ({ ...f, displayName: e.target.value }))} placeholder={(modal.payload as StudentProfileDoc)?.name} autoFocus />
            </div>
            <div>
              <label className={labelCls}>Real Name <span className="font-normal opacity-60">(optional)</span></label>
              <input className={inputCls} value={studentForm.realName || ''} onChange={e => setStudentForm(f => ({ ...f, realName: e.target.value }))} placeholder="Enter student's actual name" />
            </div>
            <div>
              <label className={labelCls}>Reset Password <span className="font-normal opacity-60">(optional)</span></label>
              <div className="relative">
                <input className={inputCls} type={showPassword ? 'text' : 'password'} value={studentForm.password} onChange={e => setStudentForm(f => ({ ...f, password: e.target.value }))} placeholder="Leave blank to keep current" />
                <button type="button" onClick={() => setShowPassword(p => !p)} className={`absolute right-3 top-1/2 -translate-y-1/2 ${isDark ? 'text-slate-500 hover:text-slate-300' : 'text-slate-400 hover:text-slate-600'}`}>
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              <p className={`text-xs mt-1.5 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>Entering a new password here will immediately reset their login credentials.</p>
            </div>
            {modalError && <ErrorBanner msg={modalError} />}
            <div className="flex gap-3 pt-1">
              <button type="button" onClick={closeModal} className={cancelBtn}>Cancel</button>
              <button type="submit" disabled={modalLoading} className="flex-1 py-2.5 rounded-xl font-bold text-sm bg-indigo-500 hover:bg-indigo-400 text-white disabled:opacity-60 flex items-center justify-center gap-2 transition-all">
                {modalLoading ? <Loader2 size={16} className="animate-spin" /> : <Edit2 size={16} />} Save Changes
              </button>
            </div>
          </form>
        </ModalOverlay>
      )}

      {/* Assign to Class */}
      {modal.kind === 'assignClass' && (
        <ModalOverlay onClose={closeModal} isDark={isDark}>
          <div className="p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className={`text-lg font-black ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>Assign to Class</h2>
                <p className={`text-sm mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{(modal.payload as StudentProfileDoc)?.name}</p>
              </div>
              <button onClick={closeModal} className={`p-1.5 rounded-lg ${isDark ? 'hover:bg-white/10 text-slate-400' : 'hover:bg-slate-100 text-slate-500'}`}><X size={18} /></button>
            </div>
            {classes.length === 0 ? (
              <p className={`text-sm ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>You don't have any classes yet. Create one first.</p>
            ) : (
              <div className="flex flex-col gap-2">
                {classes.map(cls => {
                  const alreadyIn = (modal.payload as StudentProfileDoc)?.classIds?.includes(cls.id);
                  return (
                    <button
                      key={cls.id}
                      onClick={() => setAssignClassId(cls.id)}
                      disabled={alreadyIn}
                      className={`flex items-center gap-3 px-4 py-3 rounded-xl border text-left transition-all ${
                        alreadyIn
                          ? isDark ? 'border-white/5 opacity-40 cursor-not-allowed' : 'border-slate-100 opacity-40 cursor-not-allowed'
                          : assignClassId === cls.id
                          ? 'border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500'
                          : isDark ? 'border-[#1e243d] hover:border-indigo-500/50' : 'border-[#e1e7f0] hover:border-indigo-300'
                      }`}
                    >
                      <School size={16} className={assignClassId === cls.id ? 'text-indigo-400' : isDark ? 'text-slate-400' : 'text-slate-500'} />
                      <div className="flex-1">
                        <p className={`text-sm font-bold ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>{cls.name}</p>
                        <p className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>{cls.subject} · {cls.gradeLevel}</p>
                      </div>
                      {alreadyIn && <span className="text-xs font-bold text-emerald-500">Already enrolled</span>}
                      {assignClassId === cls.id && !alreadyIn && <CheckCircle size={16} className="text-indigo-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
            {modalError && <ErrorBanner msg={modalError} />}
            <div className="flex gap-3">
              <button onClick={closeModal} className={cancelBtn}>Cancel</button>
              <button
                onClick={handleAssignClass}
                disabled={!assignClassId || modalLoading}
                className="flex-1 py-2.5 rounded-xl font-bold text-sm bg-indigo-500 hover:bg-indigo-400 text-white disabled:opacity-50 flex items-center justify-center gap-2 transition-all"
              >
                {modalLoading ? <Loader2 size={16} className="animate-spin" /> : <Tag size={16} />} Assign
              </button>
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* Remove From Class */}
      {modal.kind === 'removeFromClass' && (
        <ModalOverlay onClose={closeModal} isDark={isDark}>
          <div className="p-6 flex flex-col gap-5">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-orange-500/10 shrink-0"><X size={22} className="text-orange-500" /></div>
              <div>
                <h2 className={`text-base font-black ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>Remove from Class?</h2>
                <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{(modal.payload as StudentProfileDoc)?.name}</p>
              </div>
            </div>
            <p className={`text-sm leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
              This will remove the student from <strong>{selectedClass?.name}</strong>. Their account and history will not be deleted.
            </p>
            {modalError && <ErrorBanner msg={modalError} />}
            <div className="flex gap-3">
              <button onClick={closeModal} className={cancelBtn}>Cancel</button>
              <button onClick={handleRemoveFromClass} disabled={modalLoading} className="flex-1 py-2.5 rounded-xl font-bold text-sm bg-orange-500 hover:bg-orange-400 text-white disabled:opacity-60 flex items-center justify-center gap-2 transition-all">
                {modalLoading ? <Loader2 size={16} className="animate-spin" /> : <X size={16} />} Remove
              </button>
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* Bulk Assign Class */}
      {modal.kind === 'bulkAssignClass' && (
        <ModalOverlay onClose={closeModal} isDark={isDark}>
          <div className="p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className={`text-lg font-black ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>Assign {selectedStudentIds.size} Students</h2>
                <p className={`text-sm mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Choose a class to assign selected students to.</p>
              </div>
              <button onClick={closeModal} className={`p-1.5 rounded-lg ${isDark ? 'hover:bg-white/10 text-slate-400' : 'hover:bg-slate-100 text-slate-500'}`}><X size={18} /></button>
            </div>
            {classes.length === 0 ? (
              <p className={`text-sm ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>You don't have any classes yet. Create one first.</p>
            ) : (
              <div className="flex flex-col gap-2 max-h-[40vh] overflow-y-auto">
                {classes.map(cls => (
                  <button
                    key={cls.id}
                    onClick={() => setAssignClassId(cls.id)}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl border text-left transition-all ${
                      assignClassId === cls.id
                        ? 'border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500'
                        : isDark ? 'border-[#1e243d] hover:border-indigo-500/50' : 'border-[#e1e7f0] hover:border-indigo-300'
                    }`}
                  >
                    <School size={16} className={assignClassId === cls.id ? 'text-indigo-400' : isDark ? 'text-slate-400' : 'text-slate-500'} />
                    <div className="flex-1">
                      <p className={`text-sm font-bold ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>{cls.name}</p>
                      <p className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>{cls.subject} · {cls.gradeLevel}</p>
                    </div>
                    {assignClassId === cls.id && <CheckCircle size={16} className="text-indigo-400 shrink-0" />}
                  </button>
                ))}
              </div>
            )}
            {modalError && <ErrorBanner msg={modalError} />}
            <div className="flex gap-3">
              <button onClick={closeModal} className={cancelBtn}>Cancel</button>
              <button
                onClick={handleBulkAssignClass}
                disabled={!assignClassId || modalLoading}
                className="flex-1 py-2.5 rounded-xl font-bold text-sm bg-indigo-500 hover:bg-indigo-400 text-white disabled:opacity-50 flex items-center justify-center gap-2 transition-all"
              >
                {modalLoading ? <Loader2 size={16} className="animate-spin" /> : <Tag size={16} />} Assign {selectedStudentIds.size}
              </button>
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* Bulk Delete Student */}
      {modal.kind === 'bulkDeleteStudent' && (
        <ModalOverlay onClose={closeModal} isDark={isDark}>
          <div className="p-6 flex flex-col gap-5">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-red-500/10 shrink-0"><Trash2 size={22} className="text-red-500" /></div>
              <div>
                <h2 className={`text-base font-black ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>Delete {selectedStudentIds.size} Students?</h2>
                <p className={`text-sm text-red-500`}>Warning: Permanent Action</p>
              </div>
            </div>
            <p className={`text-sm leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
              This will <strong>permanently delete</strong> the accounts and history of all {selectedStudentIds.size} selected students. This cannot be undone.
            </p>
            {modalError && <ErrorBanner msg={modalError} />}
            <div className="flex gap-3">
              <button onClick={closeModal} className={cancelBtn}>Cancel</button>
              <button onClick={handleBulkDeleteStudent} disabled={modalLoading} className="flex-1 py-2.5 rounded-xl font-bold text-sm bg-red-500 hover:bg-red-400 text-white disabled:opacity-60 flex items-center justify-center gap-2 transition-all">
                {modalLoading ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />} Delete {selectedStudentIds.size}
              </button>
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* Delete Student */}
      {modal.kind === 'deleteStudent' && (
        <ModalOverlay onClose={closeModal} isDark={isDark}>
          <div className="p-6 flex flex-col gap-5">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-red-500/10 shrink-0"><Trash2 size={22} className="text-red-500" /></div>
              <div>
                <h2 className={`text-base font-black ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>Delete Student?</h2>
                <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{(modal.payload as StudentProfileDoc)?.name}</p>
              </div>
            </div>
            <p className={`text-sm leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
              This will <strong>permanently delete</strong> their account, quiz history, messages, and notifications. This cannot be undone.
            </p>
            {modalError && <ErrorBanner msg={modalError} />}
            <div className="flex gap-3">
              <button onClick={closeModal} className={cancelBtn}>Cancel</button>
              <button onClick={handleDeleteStudent} disabled={modalLoading} className="flex-1 py-2.5 rounded-xl font-bold text-sm bg-red-500 hover:bg-red-400 text-white disabled:opacity-60 flex items-center justify-center gap-2 transition-all">
                {modalLoading ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />} Delete Forever
              </button>
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* Delete Class */}
      {modal.kind === 'deleteClass' && (
        <ModalOverlay onClose={closeModal} isDark={isDark}>
          <div className="p-6 flex flex-col gap-5">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-red-500/10 shrink-0"><School size={22} className="text-red-500" /></div>
              <div>
                <h2 className={`text-base font-black ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>Delete Class?</h2>
                <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{(modal.payload as ClassDef)?.name}</p>
              </div>
            </div>
            <p className={`text-sm leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
              The class will be deleted. <strong>Student accounts will NOT be deleted</strong>, but they will be removed from this class.
            </p>
            {modalError && <ErrorBanner msg={modalError} />}
            <div className="flex gap-3">
              <button onClick={closeModal} className={cancelBtn}>Cancel</button>
              <button onClick={handleDeleteClass} disabled={modalLoading} className="flex-1 py-2.5 rounded-xl font-bold text-sm bg-red-500 hover:bg-red-400 text-white disabled:opacity-60 flex items-center justify-center gap-2 transition-all">
                {modalLoading ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />} Delete Class
              </button>
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* Import CSV */}
      {modal.kind === 'importCSV' && (
        <ModalOverlay onClose={closeModal} isDark={isDark}>
          <div className="p-6 flex flex-col gap-5 w-full max-w-2xl max-h-[85vh]">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-indigo-500/10 shrink-0"><Upload size={22} className="text-indigo-500" /></div>
              <div>
                <h2 className={`text-lg font-black ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>Import Students from CSV</h2>
                <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Upload a .csv file to batch create accounts.</p>
              </div>
            </div>
            
            {modalError && <ErrorBanner msg={modalError} />}
            
            {!csvPreviewData ? (
              <>
                <div 
                  onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={e => { 
                    e.preventDefault(); 
                    setIsDragging(false); 
                    const file = e.dataTransfer.files?.[0]; 
                    if (file && file.name.endsWith('.csv')) { setCsvFile(file); handleParseCSV(file); } 
                    else { setModalError('Please upload a .csv file'); } 
                  }}
                  className={`border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center transition-all ${
                    isDragging ? 'border-indigo-500 bg-indigo-500/10' : 
                    isDark ? 'border-slate-700 bg-slate-800/50 hover:bg-slate-800' : 'border-slate-300 bg-slate-50 hover:bg-slate-100'
                  }`}
                >
                  <div className={`p-4 rounded-full mb-3 ${isDark ? 'bg-slate-800' : 'bg-white'} shadow-sm`}>
                    <Upload size={24} className="text-indigo-500" />
                  </div>
                  <p className={`text-sm font-semibold mb-1 ${isDark ? 'text-white' : 'text-slate-800'}`}>Drag and drop your CSV file here</p>
                  <p className={`text-xs mb-4 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Must contain Name, Username, Password</p>
                  
                  <input
                    type="file"
                    accept=".csv"
                    className="hidden"
                    id="csv-upload"
                    onChange={e => {
                      const file = e.target.files?.[0];
                      if (file) { setCsvFile(file); handleParseCSV(file); }
                    }}
                  />
                  <label 
                    htmlFor="csv-upload" 
                    className="cursor-pointer px-4 py-2 bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-sm rounded-lg transition-colors"
                  >
                    Browse Files
                  </label>
                </div>
                <div className="flex justify-end mt-2">
                  <button onClick={() => { setCsvFile(null); closeModal(); }} className={cancelBtn}>Cancel</button>
                </div>
              </>
            ) : (
              <div className="flex flex-col gap-4 overflow-hidden h-full">
                <div className="flex justify-between items-center">
                  <h3 className={`text-sm font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Preview ({csvPreviewData.length} records)</h3>
                  <button 
                    onClick={() => { setCsvPreviewData(null); setCsvFile(null); }} 
                    className={`text-xs font-bold px-3 py-1 rounded-lg ${isDark ? 'bg-slate-700 text-slate-300 hover:bg-slate-600' : 'bg-slate-200 text-slate-700 hover:bg-slate-300'}`}
                  >
                    Clear
                  </button>
                </div>
                
                <div className={`overflow-y-auto rounded-xl border ${isDark ? 'border-slate-700/50 bg-slate-800/50' : 'border-slate-200 bg-slate-50'} max-h-[40vh]`}>
                  <table className="w-full text-left text-sm">
                    <thead className={`sticky top-0 z-10 ${isDark ? 'bg-slate-800 text-slate-400' : 'bg-slate-100 text-slate-500'}`}>
                      <tr>
                        <th className="px-4 py-3 font-semibold">Name</th>
                        <th className="px-4 py-3 font-semibold">Username</th>
                        <th className="px-4 py-3 font-semibold">Password</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/10">
                      {csvPreviewData.map((r, i) => (
                        <tr key={r.id} className={`${isDark ? 'hover:bg-white/5' : 'hover:bg-black/5'} transition-colors`}>
                          <td className="px-4 py-2">
                            <input 
                              type="text" 
                              value={r.name} 
                              onChange={e => {
                                const next = [...csvPreviewData];
                                next[i].name = e.target.value;
                                setCsvPreviewData(next);
                              }}
                              className={`w-full bg-transparent border-0 p-1 text-sm focus:ring-1 focus:ring-indigo-500 rounded ${isDark ? 'text-slate-200' : 'text-slate-700'}`}
                            />
                          </td>
                          <td className="px-4 py-2">
                            <input 
                              type="text" 
                              value={r.username} 
                              onChange={e => {
                                const next = [...csvPreviewData];
                                next[i].username = e.target.value;
                                setCsvPreviewData(next);
                              }}
                              className={`w-full bg-transparent border-0 p-1 text-sm focus:ring-1 focus:ring-indigo-500 rounded ${
                                duplicateUsernamesInPreview.has(r.username) ? 'text-red-500 font-bold bg-red-500/10' : isDark ? 'text-slate-400' : 'text-slate-500'
                              }`}
                            />
                            {duplicateUsernamesInPreview.has(r.username) && (
                              <p className="text-[10px] text-red-500 font-bold mt-1 leading-tight">Duplicate in CSV</p>
                            )}
                          </td>
                          <td className="px-4 py-2">
                            <input 
                              type="text" 
                              value={r.password} 
                              onChange={e => {
                                const next = [...csvPreviewData];
                                next[i].password = e.target.value;
                                setCsvPreviewData(next);
                              }}
                              className={`w-full bg-transparent border-0 p-1 text-sm focus:ring-1 focus:ring-indigo-500 rounded ${
                                !r.password || r.password.length < 6 ? 'text-red-500 font-bold' : isDark ? 'text-slate-400' : 'text-slate-500'
                              }`}
                              placeholder="Missing password"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {importProgress ? (
                  <div className="mt-2">
                    <div className="flex justify-between text-xs font-bold mb-2">
                      <span className={isDark ? 'text-indigo-400' : 'text-indigo-600'}>Importing students...</span>
                      <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>{importProgress.current} / {importProgress.total}</span>
                    </div>
                    <div className={`h-3 w-full rounded-full overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`}>
                      <div 
                        className="h-full bg-indigo-500 transition-all duration-300 ease-out rounded-full"
                        style={{ width: `${Math.round((importProgress.current / importProgress.total) * 100)}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="flex gap-3 mt-2">
                    <button onClick={() => { setCsvFile(null); setCsvPreviewData(null); closeModal(); }} className={cancelBtn} disabled={modalLoading}>Cancel</button>
                    <button 
                      onClick={handleImportCSV} 
                      disabled={modalLoading || duplicateUsernamesInPreview.size > 0 || !csvPreviewData.every(r => r.name && r.username && r.password && r.password.length >= 6)} 
                      className="flex-1 py-2.5 rounded-xl font-bold text-sm bg-emerald-500 hover:bg-emerald-400 text-black disabled:opacity-60 flex items-center justify-center gap-2 transition-all"
                    >
                      <Upload size={16} /> Start Import
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </ModalOverlay>
      )}

      {/* Import Results Modal */}
      {importResults && (
        <ModalOverlay onClose={() => setImportResults(null)} isDark={isDark}>
          <div className="p-6 flex flex-col gap-5 w-full max-w-3xl max-h-[85vh]">
            <div className="flex items-center gap-3">
              <div className={`p-3 rounded-xl shrink-0 ${importResults.some(r => r.status === 'error') ? 'bg-amber-500/10 text-amber-500' : 'bg-emerald-500/10 text-emerald-500'}`}>
                {importResults.some(r => r.status === 'error') ? <AlertTriangle size={22} /> : <CheckCircle2 size={22} />}
              </div>
              <div>
                <h2 className={`text-lg font-black ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>Import Results</h2>
                <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  {importResults.filter(r => r.status === 'success').length} successful, {importResults.filter(r => r.status === 'error').length} failed
                </p>
              </div>
            </div>
            
            <div className={`overflow-y-auto rounded-xl border ${isDark ? 'border-slate-700/50 bg-slate-800/50' : 'border-slate-200 bg-slate-50'}`}>
              <table className="w-full text-left text-sm">
                <thead className={`sticky top-0 z-10 ${isDark ? 'bg-slate-800 text-slate-400' : 'bg-slate-100 text-slate-500'}`}>
                  <tr>
                    <th className="px-4 py-3 font-semibold w-10"></th>
                    <th className="px-4 py-3 font-semibold w-1/4">Name</th>
                    <th className="px-4 py-3 font-semibold w-1/4">Username</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold w-24 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/10">
                  {importResults.map((r) => {
                    const isEditing = editingImportRowId === r.id;
                    
                    if (isEditing) {
                      return (
                        <tr key={r.id} className={`${isDark ? 'bg-indigo-500/10' : 'bg-indigo-50'} transition-colors`}>
                          <td className="px-4 py-3 text-center">
                            {retryingRowId === r.id ? <Loader2 size={16} className="animate-spin text-indigo-500 mx-auto" /> : <Edit2 size={16} className="text-indigo-500 mx-auto" />}
                          </td>
                          <td className="px-4 py-3">
                            <input 
                              type="text" 
                              className={inputCls} 
                              value={importRetryForm.name} 
                              onChange={e => setImportRetryForm({...importRetryForm, name: e.target.value})} 
                              placeholder="Name"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <input 
                              type="text" 
                              className={inputCls} 
                              value={importRetryForm.username} 
                              onChange={e => setImportRetryForm({...importRetryForm, username: e.target.value})} 
                              placeholder="Username"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <input 
                              type="text" 
                              className={inputCls} 
                              value={importRetryForm.password} 
                              onChange={e => setImportRetryForm({...importRetryForm, password: e.target.value})} 
                              placeholder="Password"
                            />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button onClick={() => setEditingImportRowId(null)} className={`p-1.5 rounded-lg ${isDark ? 'hover:bg-slate-700 text-slate-400' : 'hover:bg-slate-200 text-slate-500'}`} disabled={retryingRowId === r.id}>
                                <X size={16} />
                              </button>
                              <button onClick={() => handleRetryImport(r.id)} className="p-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white" disabled={retryingRowId === r.id}>
                                <Check size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    }
                    
                    return (
                      <tr key={r.id} className={`${isDark ? 'hover:bg-white/5' : 'hover:bg-black/5'} transition-colors`}>
                        <td className="px-4 py-3 text-center">
                          {r.status === 'success' 
                            ? <Check size={16} className="text-emerald-500 mx-auto" /> 
                            : <X size={16} className="text-red-500 mx-auto" />
                          }
                        </td>
                        <td className={`px-4 py-3 font-medium ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>{r.name}</td>
                        <td className={`px-4 py-3 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{r.username || '-'}</td>
                        <td className={`px-4 py-3`}>
                          {r.status === 'success' ? (
                            <span className={`inline-flex items-center px-2 py-1 rounded-md text-xs font-bold bg-emerald-500/10 text-emerald-600 ${isDark && 'text-emerald-400'}`}>Created</span>
                          ) : (
                            <span className={`inline-flex items-center px-2 py-1 rounded-md text-xs font-bold bg-red-500/10 text-red-600 ${isDark && 'text-red-400'}`}>{r.message}</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {r.status === 'error' && (
                            <button 
                              onClick={() => {
                                let initialUsername = r.username;
                                if (r.message?.toLowerCase().includes('already taken') || r.message?.toLowerCase().includes('already exists')) {
                                  initialUsername = `${r.username}${Math.floor(Math.random() * 900) + 100}`;
                                }
                                setImportRetryForm({ name: r.name, username: initialUsername, password: r.originalPassword || '' });
                                setEditingImportRowId(r.id);
                              }} 
                              className={`text-xs font-bold px-3 py-1.5 rounded-lg transition-colors ${isDark ? 'bg-slate-700 hover:bg-slate-600 text-slate-300' : 'bg-slate-200 hover:bg-slate-300 text-slate-700'}`}
                            >
                              Edit
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex justify-between items-center mt-2">
              <div className="flex gap-2">
                {importResults.some(r => r.status === 'error') && (
                  <button 
                    onClick={handleDownloadFailedCSV}
                    className={`px-4 py-2.5 rounded-xl font-bold text-sm flex items-center gap-2 transition-all ${isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-300' : 'bg-slate-200 hover:bg-slate-300 text-slate-700'}`}
                  >
                    <Download size={16} /> Download Failed
                  </button>
                )}
                {importedStudentIds.length > 0 && (
                  <button 
                    onClick={handleUndoImport}
                    disabled={undoLoading}
                    className="px-4 py-2.5 rounded-xl font-bold text-sm bg-red-500/10 hover:bg-red-500/20 text-red-500 flex items-center gap-2 transition-all disabled:opacity-60"
                  >
                    {undoLoading ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />} Undo Import
                  </button>
                )}
              </div>
              
              <div className="flex gap-2">
                {importedStudentIds.length > 0 && (
                  <button 
                    onClick={handlePrintImportedCards}
                    className={`px-4 py-2.5 rounded-xl font-bold text-sm flex items-center gap-2 transition-all ${isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-300' : 'bg-slate-200 hover:bg-slate-300 text-slate-700'}`}
                  >
                    Print Cards
                  </button>
                )}
                <button 
                  onClick={() => setImportResults(null)} 
                  className="px-6 py-2.5 rounded-xl font-bold text-sm bg-indigo-500 hover:bg-indigo-400 text-white transition-all"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* Print Cards */}
      {modal.kind === 'printCards' && (() => {
        const toPrint = getStudentsForPrinting();
        return (
          <ModalOverlay onClose={closeModal} isDark={isDark}>
            <div className="p-6 flex flex-col gap-5">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-indigo-500/10 shrink-0"><Printer size={22} className="text-indigo-500" /></div>
                <div>
                  <h2 className={`text-base font-black ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>Print Student Login Cards</h2>
                  <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Generate printable credentials for {toPrint.length} student{toPrint.length !== 1 ? 's' : ''}.
                  </p>
                </div>
              </div>
              
              <p className={`text-sm leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                This will format ready-to-cut login cards with student usernames, passwords, and portal instructions for standard A4 paper.
              </p>
              <div className="flex gap-3">
                <button onClick={closeModal} className={cancelBtn}>Cancel</button>
                <button 
                  onClick={() => {
                    closeModal();
                    handleExecutePrintCards(toPrint);
                  }} 
                  disabled={toPrint.length === 0}
                  className="flex-1 py-2.5 rounded-xl font-bold text-sm bg-indigo-500 hover:bg-indigo-400 disabled:opacity-50 text-white flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-indigo-500/20 active:scale-95"
                >
                  <Printer size={16} /> Print Now
                </button>
              </div>
            </div>
          </ModalOverlay>
        );
      })()}

      {/* Analytics Modal */}
      {modal.kind === 'analytics' && (
        <ModalOverlay onClose={closeModal} isDark={isDark}>
          <div className="p-6 flex flex-col gap-5 w-full max-w-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h2 className={`text-lg font-black ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>Student Analytics</h2>
                <p className={`text-sm mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{(modal.payload as StudentProfileDoc)?.name}</p>
              </div>
              <div className="flex gap-2">
                <button 
                  onClick={() => {
                    const student = modal.payload as StudentProfileDoc;
                    if (!student) return;
                    
                    const h = student.history || [];
                    const avgScore = h.length ? Math.round(h.reduce((acc, curr) => acc + ((curr.score / curr.totalQuestions) * 100), 0) / h.length) : 0;
                    
                    const subjectScores: Record<string, {total: number, count: number}> = {};
                    h.forEach(entry => {
                      const subject = entry.topic || 'General';
                      if (!subjectScores[subject]) subjectScores[subject] = {total: 0, count: 0};
                      subjectScores[subject].total += (entry.score / entry.totalQuestions) * 100;
                      subjectScores[subject].count += 1;
                    });
                    let strongest = {name: 'N/A', score: 0};
                    let weakest = {name: 'N/A', score: 101};
                    Object.keys(subjectScores).forEach(sub => {
                      const avg = subjectScores[sub].total / subjectScores[sub].count;
                      if (avg > strongest.score) strongest = {name: sub, score: avg};
                      if (avg < weakest.score) weakest = {name: sub, score: avg};
                    });

                    const printWindow = window.open('', '', 'height=600,width=800');
                    if (printWindow) {
                      printWindow.document.write(`
                        <html>
                          <head>
                            <title>${student.name} - Report Card</title>
                            <style>
                              body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; padding: 40px; color: #1e293b; background: #f8fafc; }
                              .container { max-width: 800px; margin: 0 auto; background: white; padding: 40px; border-radius: 16px; box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1); }
                              .header { text-align: center; margin-bottom: 40px; border-bottom: 2px solid #e2e8f0; padding-bottom: 20px; }
                              .header h1 { color: #4f46e5; margin: 0 0 10px 0; font-size: 32px; }
                              .header h2 { color: #0f172a; margin: 0 0 10px 0; font-size: 24px; }
                              .header p { color: #64748b; margin: 0; }
                              .stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; margin-bottom: 40px; }
                              .stat-box { text-align: center; padding: 24px; background: #f1f5f9; border-radius: 12px; }
                              .stat-label { font-size: 14px; font-weight: 600; color: #64748b; text-transform: uppercase; letter-spacing: 0.05em; }
                              .stat-value { font-size: 36px; font-weight: 800; color: #4f46e5; margin-top: 8px; }
                              .details { background: #f1f5f9; padding: 30px; border-radius: 12px; }
                              .details h3 { margin-top: 0; color: #0f172a; font-size: 20px; border-bottom: 1px solid #e2e8f0; padding-bottom: 10px; }
                              .details p { display: flex; justify-content: space-between; font-size: 16px; border-bottom: 1px solid #e2e8f0; padding: 12px 0; margin: 0; }
                              .details p:last-child { border-bottom: none; }
                              @media print {
                                body { background: white; padding: 0; }
                                .container { box-shadow: none; padding: 0; }
                                .stat-box, .details { background: white; border: 1px solid #e2e8f0; }
                              }
                            </style>
                          </head>
                          <body>
                            <div class="container">
                              <div class="header">
                                <h1>Student Report Card</h1>
                                <h2>${student.name}</h2>
                                <p>Generated on ${new Date().toLocaleDateString()}</p>
                              </div>
                              <div class="stats">
                                <div class="stat-box">
                                  <div class="stat-label">Average Score</div>
                                  <div class="stat-value">${avgScore}%</div>
                                </div>
                                <div class="stat-box">
                                  <div class="stat-label">Total Points</div>
                                  <div class="stat-value">${student.totalPoints || 0}</div>
                                </div>
                                <div class="stat-box">
                                  <div class="stat-label">Quizzes Completed</div>
                                  <div class="stat-value">${h.length}</div>
                                </div>
                              </div>
                              <div class="details">
                                <h3>Subject Performance</h3>
                                <p><strong>Strongest Area:</strong> <span>${strongest.name} (${Math.round(strongest.score)}%)</span></p>
                                <p><strong>Area for Improvement:</strong> <span>${weakest.name} (${Math.round(weakest.score)}%)</span></p>
                              </div>
                            </div>
                          </body>
                        </html>
                      `);
                      printWindow.document.close();
                      printWindow.focus();
                      setTimeout(() => {
                        printWindow.print();
                        printWindow.close();
                      }, 250);
                    }
                  }}
                  className={`px-3 py-1.5 rounded-lg font-bold text-sm border ${isDark ? 'border-indigo-500/30 text-indigo-400 hover:bg-indigo-500/10' : 'border-indigo-200 text-indigo-600 hover:bg-indigo-50'}`}
                >
                  Generate Report Card
                </button>
                <button onClick={closeModal} className={`p-1.5 rounded-lg ${isDark ? 'hover:bg-white/10 text-slate-400' : 'hover:bg-slate-100 text-slate-500'}`}><X size={18} /></button>
              </div>
            </div>
            
            {(() => {
              const student = modal.payload as StudentProfileDoc;
              const h = student?.history || [];
              const chartData = h.map(entry => ({
                name: entry.topic.substring(0, 10) + '...',
                score: Math.round((entry.score / entry.totalQuestions) * 100),
                date: new Date(entry.completedAt).toLocaleDateString()
              }));
              
              if (h.length === 0) {
                 return <div className={`py-12 text-center ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>No quiz history available yet.</div>;
              }

              return (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4 mb-2">
                    <div className={`p-4 rounded-xl text-center ${isDark ? 'bg-[#111422]' : 'bg-[#f6f8fc]'}`}>
                      <p className={`text-xs font-bold uppercase tracking-wider mb-1 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>Avg Score</p>
                      <p className={`text-2xl font-black ${isDark ? 'text-white' : 'text-slate-800'}`}>
                        {Math.round(chartData.reduce((acc, curr) => acc + curr.score, 0) / chartData.length)}%
                      </p>
                    </div>
                    <div className={`p-4 rounded-xl text-center ${isDark ? 'bg-[#111422]' : 'bg-[#f6f8fc]'}`}>
                      <p className={`text-xs font-bold uppercase tracking-wider mb-1 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>Quizzes</p>
                      <p className={`text-2xl font-black ${isDark ? 'text-white' : 'text-slate-800'}`}>{h.length}</p>
                    </div>
                    <div className={`p-4 rounded-xl text-center ${isDark ? 'bg-[#111422]' : 'bg-[#f6f8fc]'}`}>
                      <p className={`text-xs font-bold uppercase tracking-wider mb-1 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>Points</p>
                      <p className={`text-2xl font-black ${isDark ? 'text-amber-400' : 'text-amber-500'}`}>{student.totalPoints || 0}</p>
                    </div>
                    {(() => {
                      const subjectScores: Record<string, {total: number, count: number}> = {};
                      h.forEach(entry => {
                        const subject = entry.topic || 'General';
                        if (!subjectScores[subject]) subjectScores[subject] = {total: 0, count: 0};
                        subjectScores[subject].total += (entry.score / entry.totalQuestions) * 100;
                        subjectScores[subject].count += 1;
                      });
                      let strongest = {name: 'N/A', score: 0};
                      let weakest = {name: 'N/A', score: 101};
                      Object.keys(subjectScores).forEach(sub => {
                        const avg = subjectScores[sub].total / subjectScores[sub].count;
                        if (avg > strongest.score) strongest = {name: sub, score: avg};
                        if (avg < weakest.score) weakest = {name: sub, score: avg};
                      });
                      
                      return (
                        <>
                          <div className={`p-4 rounded-xl text-center ${isDark ? 'bg-[#111422]' : 'bg-[#f6f8fc]'}`}>
                            <p className={`text-xs font-bold uppercase tracking-wider mb-1 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>Strongest</p>
                            <p className={`text-sm font-black truncate px-1 ${isDark ? 'text-emerald-400' : 'text-emerald-500'}`} title={strongest.name}>{strongest.name}</p>
                          </div>
                          <div className={`p-4 rounded-xl text-center ${isDark ? 'bg-[#111422]' : 'bg-[#f6f8fc]'}`}>
                            <p className={`text-xs font-bold uppercase tracking-wider mb-1 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>Weakest</p>
                            <p className={`text-sm font-black truncate px-1 ${isDark ? 'text-rose-400' : 'text-rose-500'}`} title={weakest.name}>{weakest.name}</p>
                          </div>
                        </>
                      );
                    })()}
                  </div>
                  
                  <div className={`h-64 mt-4 p-4 rounded-xl ${isDark ? 'bg-[#111422]' : 'bg-[#f6f8fc]'}`}>
                    <h3 className={`text-xs font-bold uppercase tracking-wider mb-4 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>Performance Trend</h3>
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData}>
                        <XAxis dataKey="name" tick={{fontSize: 10, fill: isDark ? '#64748b' : '#94a3b8'}} />
                        <YAxis domain={[0, 100]} tick={{fontSize: 10, fill: isDark ? '#64748b' : '#94a3b8'}} />
                        <RechartsTooltip contentStyle={{ backgroundColor: isDark ? '#1e243d' : '#fff', border: 'none', borderRadius: '8px' }} />
                        <Line type="monotone" dataKey="score" stroke="#6366f1" strokeWidth={3} dot={{r: 4, strokeWidth: 2}} activeDot={{r: 6}} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </>
              );
            })()}
          </div>
        </ModalOverlay>
      )}

      {/* Award Badge Modal */}
      {modal.kind === 'awardBadge' && (
        <ModalOverlay onClose={closeModal} isDark={isDark}>
          <div className="p-6 flex flex-col gap-5 w-full max-w-md">
            <div className="flex items-center justify-between">
              <div>
                <h2 className={`text-lg font-black ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>Award Badge</h2>
                <p className={`text-sm mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>to {(modal.payload as StudentProfileDoc)?.name}</p>
              </div>
              <button onClick={closeModal} className={`p-1.5 rounded-lg ${isDark ? 'hover:bg-white/10 text-slate-400' : 'hover:bg-slate-100 text-slate-500'}`}><X size={18} /></button>
            </div>
            
            {modalError && <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-sm flex items-start gap-2"><AlertCircle size={16} className="mt-0.5 shrink-0" /><p>{modalError}</p></div>}
            
            <div className="flex flex-col gap-3 max-h-[60vh] overflow-y-auto">
              {AVAILABLE_BADGES.map(badge => (
                <button
                  key={badge.id}
                  onClick={() => handleAwardBadge(badge.id)}
                  disabled={modalLoading}
                  className={`flex items-center gap-4 p-4 rounded-xl text-left transition-all border ${isDark ? 'bg-white/5 border-white/10 hover:bg-white/10 hover:border-white/20' : 'bg-slate-50 border-slate-200 hover:bg-slate-100'} ${modalLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <span className="text-3xl">{badge.icon}</span>
                  <div>
                    <h3 className={`font-bold ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>{badge.name}</h3>
                    <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{badge.description}</p>
                  </div>
                </button>
              ))}
            </div>
            
            <div className="flex justify-end gap-3 mt-2">
              <button onClick={closeModal} disabled={modalLoading} className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-colors ${isDark ? 'bg-white/5 hover:bg-white/10 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'}`}>Cancel</button>
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* Reset Password Modal */}
      {modal.kind === 'resetPassword' && (
        <ModalOverlay onClose={closeModal} isDark={isDark}>
          <div className="p-6 flex flex-col gap-5 w-full max-w-md">
            <div className="flex items-center justify-between">
              <div>
                <h2 className={`text-lg font-black ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>Reset Password</h2>
                <p className={`text-sm mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>for {(modal.payload as StudentProfileDoc)?.name}</p>
              </div>
              <button onClick={closeModal} className={`p-1.5 rounded-lg ${isDark ? 'hover:bg-white/10 text-slate-400' : 'hover:bg-slate-100 text-slate-500'}`}><X size={18} /></button>
            </div>
            
            {modalError && <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-sm flex items-start gap-2"><AlertCircle size={16} className="mt-0.5 shrink-0" /><p>{modalError}</p></div>}
            
            {!modal.payload?.tempPassword ? (
              <>
                <p className={`text-sm ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  This will generate a new secure password for <strong>{(modal.payload as StudentProfileDoc)?.name}</strong>. They will need this temporary password to log in next time.
                </p>
                <div className="flex justify-end gap-3 mt-4">
                  <button onClick={closeModal} disabled={modalLoading} className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-colors ${isDark ? 'bg-white/5 hover:bg-white/10 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'}`}>Cancel</button>
                  <button onClick={handleResetPassword} disabled={modalLoading} className="bg-indigo-500 hover:bg-indigo-400 text-white px-5 py-2.5 rounded-xl text-sm font-bold transition-all shadow-lg shadow-indigo-500/20 disabled:opacity-50 flex items-center gap-2">
                    {modalLoading ? <Loader2 size={16} className="animate-spin" /> : <Key size={16} />}
                    Generate Password
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="p-5 border-2 border-dashed border-emerald-500/50 bg-emerald-500/10 rounded-2xl flex flex-col items-center justify-center text-center gap-2">
                  <p className={`text-sm font-bold uppercase tracking-wider ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>New Temporary Password</p>
                  <p className="text-3xl font-mono font-black text-white tracking-widest">{modal.payload.tempPassword}</p>
                </div>
                <p className={`text-xs text-center ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Please copy this password and provide it securely to the student. They should use it along with their username <strong>{(modal.payload as StudentProfileDoc)?.username}</strong> to log in.
                </p>
                <div className="flex justify-end gap-3 mt-2">
                  <button onClick={closeModal} className="bg-emerald-500 hover:bg-emerald-400 text-black px-5 py-2.5 rounded-xl text-sm font-bold transition-all shadow-lg disabled:opacity-50 w-full">Done</button>
                </div>
              </>
            )}
          </div>
        </ModalOverlay>
      )}

      {/* Bulk Award Badge Modal */}
      {modal.kind === 'bulkAwardBadge' && (
        <ModalOverlay onClose={closeModal} isDark={isDark}>
          <div className="p-6 flex flex-col gap-5 w-full max-w-md">
            <div className="flex items-center justify-between">
              <div>
                <h2 className={`text-lg font-black ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>Award Badge to {selectedStudentIds.size} Students</h2>
                <p className={`text-sm mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Select a badge to grant to all selected students.</p>
              </div>
              <button onClick={closeModal} className={`p-1.5 rounded-lg ${isDark ? 'hover:bg-white/10 text-slate-400' : 'hover:bg-slate-100 text-slate-500'}`}><X size={18} /></button>
            </div>
            
            {modalError && <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-sm flex items-start gap-2"><AlertCircle size={16} className="mt-0.5 shrink-0" /><p>{modalError}</p></div>}
            
            <div className="flex flex-col gap-3 max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
              {AVAILABLE_BADGES.map(badge => (
                <button
                  key={badge.id}
                  onClick={() => handleBulkAwardBadge(badge.id)}
                  disabled={modalLoading}
                  className={`flex items-center gap-4 p-4 rounded-xl text-left transition-all border ${isDark ? 'bg-white/5 border-white/10 hover:bg-white/10 hover:border-white/20' : 'bg-slate-50 border-slate-200 hover:bg-slate-100'} ${modalLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <span className="text-3xl">{badge.icon}</span>
                  <div>
                    <h3 className={`font-bold ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>{badge.name}</h3>
                    <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{badge.description}</p>
                  </div>
                </button>
              ))}
            </div>
            
            <div className="flex justify-end gap-3 mt-2">
              <button onClick={closeModal} disabled={modalLoading} className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-colors ${isDark ? 'bg-white/5 hover:bg-white/10 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'}`}>Cancel</button>
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* Bulk Reset Password Modal */}
      {modal.kind === 'bulkResetPassword' && (
        <ModalOverlay onClose={closeModal} isDark={isDark}>
          <div className="p-6 flex flex-col gap-5 w-full max-w-lg">
            <div className="flex items-center justify-between">
              <div>
                <h2 className={`text-lg font-black ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>Reset Passwords in Bulk</h2>
                <p className={`text-sm mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>for {selectedStudentIds.size} students</p>
              </div>
              <button onClick={closeModal} className={`p-1.5 rounded-lg ${isDark ? 'hover:bg-white/10 text-slate-400' : 'hover:bg-slate-100 text-slate-500'}`}><X size={18} /></button>
            </div>
            
            {modalError && <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-sm flex items-start gap-2"><AlertCircle size={16} className="mt-0.5 shrink-0" /><p>{modalError}</p></div>}
            
            {!modal.payload?.results ? (
              <>
                <p className={`text-sm ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  This will generate new secure passwords for <strong>all {selectedStudentIds.size} selected students</strong>. This cannot be undone.
                </p>
                <div className="flex justify-end gap-3 mt-4">
                  <button onClick={closeModal} disabled={modalLoading} className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-colors ${isDark ? 'bg-white/5 hover:bg-white/10 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'}`}>Cancel</button>
                  <button onClick={handleBulkResetPassword} disabled={modalLoading} className="bg-indigo-500 hover:bg-indigo-400 text-white px-5 py-2.5 rounded-xl text-sm font-bold transition-all shadow-lg shadow-indigo-500/20 disabled:opacity-50 flex items-center gap-2">
                    {modalLoading ? <Loader2 size={16} className="animate-spin" /> : <Key size={16} />}
                    Generate Passwords
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className={`text-sm mb-2 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  New passwords have been generated successfully! Please copy them down:
                </p>
                <div className={`p-4 rounded-xl max-h-[40vh] overflow-y-auto space-y-2 border ${isDark ? 'bg-[#111422] border-white/5' : 'bg-slate-50 border-slate-200'}`}>
                  {Array.from(selectedStudentIds).map(studentId => {
                    const student = allMyStudents.find(s => s.id === studentId);
                    const tempPw = (modal.payload.results as Record<string, string>)[studentId];
                    return (
                      <div key={studentId} className={`flex items-center justify-between p-3 rounded-lg ${isDark ? 'bg-white/5' : 'bg-white border border-slate-100'}`}>
                        <div>
                          <p className={`font-bold text-sm ${isDark ? 'text-white' : 'text-slate-800'}`}>{student?.name}</p>
                          <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{student?.username}</p>
                        </div>
                        <div className="font-mono font-black text-emerald-500 tracking-wider">
                          {tempPw}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="flex justify-end gap-3 mt-2">
                  <button onClick={() => { closeModal(); setSelectedStudentIds(new Set()); }} className="bg-emerald-500 hover:bg-emerald-400 text-black px-5 py-2.5 rounded-xl text-sm font-bold transition-all shadow-lg w-full">Done</button>
                </div>
              </>
            )}
          </div>
        </ModalOverlay>
      )}

    </div>
    </>
  );
};
