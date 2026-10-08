import React, { useState, useEffect, useMemo, useRef } from 'react';
import confetti from 'canvas-confetti';
import {
  ClipboardList, Plus, Save, Download, Printer, AlertTriangle, AlertCircle, CheckCircle2,
  Calendar, Users, ShieldAlert, ArrowLeft, Search, Filter, History, Eye,
  Clock, Sparkles, X, ChevronDown, Check, MessageSquare, Send, RefreshCw, FileText,
  FileSpreadsheet, LayoutGrid, Table as TableIcon, SlidersHorizontal, MoreVertical,
  CheckSquare, Square, ChevronRight, ChevronLeft, Keyboard, Phone, MessageCircle,
  Star, Award, TrendingUp, Smartphone, Undo2, CheckCheck, Flag, Share2, ExternalLink,
  Lock, Target, BarChart3, UserCheck, Heart
} from 'lucide-react';
import { db, auth } from '../services/firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection, query, where, getDocs, onSnapshot, doc, getDoc, orderBy, documentId
} from 'firebase/firestore';
import { isDarkTheme } from '../themes';
import { TimelineSkeleton } from './ui/skeleton';
import {
  LearnerObservationEntry,
  ObservationAttendance,
  ObservationParticipation,
  ObservationBehaviour,
  ObservationAcademicProgress,
  ObservationIncident,
  ObservationIntervention,
  ObservationParentEngagement,
  ObservationFollowUp,
  ObservationStatus,
  ObservationSeverity,
  ClassDef,
  StudentProfileDoc,
  RecognitionBadge
} from '../types';
import {
  saveObservationBatch,
  fetchObservations,
  exportObservationsToCSV,
  exportTermSummaryReportCardCSV
} from '../services/behaviourService';

interface LearnerBehaviourTrackerProps {
  currentTheme?: any;
  history?: any;
  onNavigateToHeadteacherPortal?: () => void;
  highlightStudentId?: string | null;
  highlightIncidentId?: string | null;
}

const ATTENDANCE_OPTIONS: ObservationAttendance[] = ['Present', 'Absent', 'Late', 'Excused'];
const PARTICIPATION_OPTIONS: ObservationParticipation[] = ['Active', 'Moderate', 'Needs Encouragement', 'Minimal / Withdrawn'];
const BEHAVIOUR_OPTIONS: ObservationBehaviour[] = ['Excellent', 'Cooperative', 'Restless', 'Inattentive', 'Disruptive', 'Aggressive', 'Withdrawn'];
const ACADEMIC_OPTIONS: ObservationAcademicProgress[] = ['Exceeding', 'Meeting Expectations', 'Approaching', 'Needs Support'];
const INCIDENT_OPTIONS: ObservationIncident[] = ['None', 'Tantrum', 'Bullying', 'Physical Conflict', 'Property Damage', 'Leaving Class', 'Insubordination', 'Safety / Injury', 'Other'];
const INTERVENTION_OPTIONS: ObservationIntervention[] = ['None', 'Verbal Redirection', 'Time-out / Calming Corner', 'One-on-one Counseling', 'Loss of Privilege', 'Parent Contacted', 'Referred to Headteacher'];
const PARENT_ENGAGEMENT_OPTIONS: ObservationParentEngagement[] = ['Not Required', 'Note Sent Home', 'Phone Call', 'SMS / WhatsApp', 'Meeting Scheduled'];
const FOLLOW_UP_OPTIONS: ObservationFollowUp[] = ['No', 'Yes', 'Pending'];
const STATUS_OPTIONS: ObservationStatus[] = ['Open', 'Reported', 'Headteacher Reviewed', 'In Progress', 'Resolved', 'Closed'];

export interface RecognitionBadgeDef {
  badge: RecognitionBadge;
  label: string;
  icon: string;
  desc: string;
  color: string;
}

const RECOGNITION_BADGES: RecognitionBadgeDef[] = [
  { badge: 'Star of the Week', label: 'Star of the Week', icon: '🌟', desc: 'Outstanding conduct & role model', color: 'bg-amber-500/10 text-amber-500 border-amber-500/30' },
  { badge: 'Kindness Star', label: 'Kindness Star', icon: '💖', desc: 'Empathy, sharing, and helping peers', color: 'bg-rose-500/10 text-rose-500 border-rose-500/30' },
  { badge: 'Helper Star', label: 'Helper Star', icon: '🤝', desc: 'Classroom cleanup and teacher assistance', color: 'bg-blue-500/10 text-blue-500 border-blue-500/30' },
  { badge: 'Most Improved', label: 'Most Improved', icon: '📈', desc: 'Tremendous growth in focus and effort', color: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30' },
  { badge: 'Great Participation', label: 'Great Participation', icon: '🚀', desc: 'Enthusiastic responses in every lesson', color: 'bg-purple-500/10 text-purple-500 border-purple-500/30' }
];

export interface LearnerFlag {
  type: 'danger' | 'warning' | 'info' | 'success';
  label: string;
  tooltip: string;
  icon: string;
}

const getLearnerFlags = (entry: LearnerObservationEntry): LearnerFlag[] => {
  const flags: LearnerFlag[] = [];
  
  if (entry.attendance === 'Absent') {
    flags.push({
      type: 'danger',
      label: 'Absent Today',
      tooltip: 'Learner is currently marked absent. Chronic absenteeism risk if repeated.',
      icon: '🚩'
    });
  } else if (entry.attendance === 'Late') {
    flags.push({
      type: 'warning',
      label: 'Tardy',
      tooltip: 'Arrived late after morning assembly.',
      icon: '⏱️'
    });
  }

  if (entry.incident && entry.incident !== 'None') {
    flags.push({
      type: 'danger',
      label: `${entry.incident}`,
      tooltip: `Incident reported: ${entry.incident} (${entry.severity || 'Medium'}). Intervention: ${entry.intervention}`,
      icon: '⚠️'
    });
  }

  if (entry.behaviour === 'Disruptive' || entry.behaviour === 'Aggressive' || entry.behaviour === 'Withdrawn') {
    flags.push({
      type: 'warning',
      label: 'Pastoral Alert',
      tooltip: `Behaviour flagged as ${entry.behaviour}. Follow-up recommended.`,
      icon: '📉'
    });
  }

  if (entry.academicProgress === 'Needs Support') {
    flags.push({
      type: 'info',
      label: 'Needs Support',
      tooltip: 'Requires targeted literacy/numeracy pastoral intervention.',
      icon: '📚'
    });
  }

  if (entry.interventionDueDate) {
    const todayStr = new Date().toISOString().split('T')[0];
    if (entry.interventionDueDate <= todayStr && entry.status !== 'Resolved' && entry.status !== 'Closed') {
      flags.push({
        type: 'danger',
        label: 'Follow-up Due',
        tooltip: `Intervention follow-up date is ${entry.interventionDueDate}. Action required.`,
        icon: '⏰'
      });
    }
  }

  if (entry.recognitionBadge && entry.recognitionBadge !== 'None') {
    flags.push({
      type: 'success',
      label: entry.recognitionBadge,
      tooltip: `Awarded ${entry.recognitionBadge}`,
      icon: '🌟'
    });
  } else if (entry.praisePoints && entry.praisePoints >= 3) {
    flags.push({
      type: 'success',
      label: `${entry.praisePoints} Stars`,
      tooltip: `Earned ${entry.praisePoints} praise points!`,
      icon: '⭐'
    });
  }

  return flags;
};

const FEMALE_NAME_TOKENS = new Set([
  'ama', 'akua', 'esi', 'ewura', 'ewuraba', 'yaa', 'afia', 'adwoa', 'abena',
  'florence', 'melody', 'gracia', 'miracle', 'mary', 'grace', 'elizabeth',
  'owusuwaa', 'boakyewaa', 'esinam', 'enam', 'faustina', 'beatrice', 'joyce',
  'patricia', 'comfort', 'peace', 'mercy', 'gloria', 'dorcas', 'priscilla',
  'victoria', 'vera', 'rita', 'deborah', 'sarah', 'rebecca', 'ruth', 'esther',
  'hannah', 'naa', 'dromo', 'korkor', 'dede', 'mansa', 'ayorkor', 'dzifa',
  'senam', 'selorm', 'sitsofe', 'eyram', 'fafali', 'akpene', 'mawusi', 'delali',
  'dzigbordi', 'serwaa', 'asantewaa', 'abenaa'
]);

const MALE_NAME_TOKENS = new Set([
  'kwame', 'kofi', 'kwabena', 'kojo', 'kwaku', 'yaw', 'jayden', 'collins',
  'collinsia', 'anthony', 'wadie', 'oppong', 'urbanus', 'amponsah', 'dankwa',
  'ofori', 'abubakar', 'ibrahim', 'mohammed', 'emmanuel', 'samuel', 'daniel',
  'michael', 'joseph', 'john', 'david', 'isaac', 'peter', 'paul', 'stephen',
  'richard', 'charles', 'alexander', 'george', 'francis', 'bright', 'prince',
  'godwin', 'prosper', 'wisdom', 'elvis', 'dennis', 'kelvin', 'kelvyn', 'brian',
  'bernard', 'kweku', 'fiifi', 'yoofi', 'nii', 'mensah', 'agyeman'
]);

const detectStudentGender = (student: any): 'Male' | 'Female' | '' => {
  if (student?.gender === 'Female' || student?.gender === 'female' || student?.gender === 'F') return 'Female';
  if (student?.gender === 'Male' || student?.gender === 'male' || student?.gender === 'M') return 'Male';

  const rawName = `${student?.realName || ''} ${student?.name || ''} ${student?.username || ''}`.toLowerCase();
  const words = rawName.split(/[\s_.-]+/).filter(Boolean);
  for (const word of words) {
    if (FEMALE_NAME_TOKENS.has(word)) return 'Female';
  }
  for (const word of words) {
    if (MALE_NAME_TOKENS.has(word)) return 'Male';
  }
  return '';
};

export const LearnerBehaviourTracker: React.FC<LearnerBehaviourTrackerProps> = ({
  currentTheme,
  onNavigateToHeadteacherPortal,
  highlightStudentId,
  highlightIncidentId
}) => {
  const isDark = currentTheme ? isDarkTheme(currentTheme.id) : true;

  // ── View Mode: Mobile Card vs Desktop Spreadsheet Table vs Roll-Call ─────
  const [viewMode, setViewMode] = useState<'cards' | 'table' | 'rollcall'>('cards');
  const [rollCallIndex, setRollCallIndex] = useState(0);
  const [autoAdvanceRollCall, setAutoAdvanceRollCall] = useState(true);
  const [showSessionSettingsModal, setShowSessionSettingsModal] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);

  useEffect(() => {
    // Default to spreadsheet table on larger desktop screens if desired
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setViewMode('table');
    }
  }, []);

  // ── User & School State ───────────────────────────────────────────────────
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [schoolData, setSchoolData] = useState<any>(null);

  // ── Session Controls ──────────────────────────────────────────────────────
  const [classes, setClasses] = useState<ClassDef[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [term, setTerm] = useState<string>('Term 1');
  const [academicYear, setAcademicYear] = useState<string>('2025/2026');
  const [teacherName, setTeacherName] = useState<string>('');

  // ── Grid Data ─────────────────────────────────────────────────────────────
  const [entries, setEntries] = useState<LearnerObservationEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [lastSavedTime, setLastSavedTime] = useState<string | null>(null);
  const [lastSavedByTeacher, setLastSavedByTeacher] = useState<string | null>(null);
  const [hasSavedToRecords, setHasSavedToRecords] = useState<boolean>(false);
  const initialEntriesSnapshotRef = useRef<string>('');
  const [showMarkExcellentConfirm, setShowMarkExcellentConfirm] = useState(false);
  
  // ── Undo Stack for Bulk Operations ────────────────────────────────────────
  const [undoState, setUndoState] = useState<{
    entries: LearnerObservationEntry[];
    actionLabel: string;
  } | null>(null);
  const [showUndoToast, setShowUndoToast] = useState(false);

  // ── Class Analytics Collapsible Summary ───────────────────────────────────
  const [showClassAnalyticsSummary, setShowClassAnalyticsSummary] = useState(false);

  // ── Filters ───────────────────────────────────────────────────────────────
  const [filterQuery, setFilterQuery] = useState('');
  const [incidentOnlyFilter, setIncidentOnlyFilter] = useState(false);
  const [exceptionsOnlyFilter, setExceptionsOnlyFilter] = useState(false);
  const [positiveOnlyFilter, setPositiveOnlyFilter] = useState(false);
  const [touchedRowIds, setTouchedRowIds] = useState<Set<string>>(new Set());
  const [selectedRowKeys, setSelectedRowKeys] = useState<Set<string>>(new Set());
  const [expandedRowKey, setExpandedRowKey] = useState<string | null>(null);
  const [showShortcutsGuide, setShowShortcutsGuide] = useState(false);
  const [quickNoteStudent, setQuickNoteStudent] = useState<LearnerObservationEntry | null>(null);
  const [quickNoteText, setQuickNoteText] = useState('');
  const [expandedCardIds, setExpandedCardIds] = useState<Set<string>>(new Set());

  // ── Parent Contact Modal State ────────────────────────────────────────────
  const [contactStudent, setContactStudent] = useState<LearnerObservationEntry | null>(null);
  const [contactType, setContactType] = useState<'Phone Call' | 'SMS' | 'WhatsApp' | 'Parent Meeting'>('WhatsApp');
  const [contactNotes, setContactNotes] = useState('');
  const [copiedTemplateMsg, setCopiedTemplateMsg] = useState(false);

  // ── Recognition Badge Selector Modal State ────────────────────────────────
  const [badgeStudent, setBadgeStudent] = useState<LearnerObservationEntry | null>(null);

  // ── Learner Goal Modal State ──────────────────────────────────────────────
  const [goalStudent, setGoalStudent] = useState<LearnerObservationEntry | null>(null);
  const [goalText, setGoalText] = useState('');
  const [goalStatusVal, setGoalStatusVal] = useState<'In Progress' | 'Achieved' | 'Needs Attention'>('In Progress');

  // ── Incident Modal State ──────────────────────────────────────────────────
  const [activeIncidentEntry, setActiveIncidentEntry] = useState<LearnerObservationEntry | null>(null);
  const [incidentCategory, setIncidentCategory] = useState<ObservationIncident>('Tantrum');
  const [incidentSeverity, setIncidentSeverity] = useState<ObservationSeverity>('Medium');
  const [incidentNotes, setIncidentNotes] = useState('');
  const [incidentIntervention, setIncidentIntervention] = useState<ObservationIntervention>('Referred to Headteacher');
  const [incidentPersonsInvolved, setIncidentPersonsInvolved] = useState('');
  const [incidentDueDate, setIncidentDueDate] = useState('');
  const [incidentOutcome, setIncidentOutcome] = useState<'Pending Review' | 'Improved' | 'Escalated' | 'Resolved'>('Pending Review');
  const [incidentIsConfidential, setIncidentIsConfidential] = useState(false);
  const [incidentStatusWorkflow, setIncidentStatusWorkflow] = useState<ObservationStatus>('Reported');
  const [notifyHeadteacherChecked, setNotifyHeadteacherChecked] = useState(true);

  // ── Unsaved changes computation ───────────────────────────────────────────
  const unsavedChangesCount = useMemo(() => {
    if (!initialEntriesSnapshotRef.current) return 0;
    try {
      const initial: LearnerObservationEntry[] = JSON.parse(initialEntriesSnapshotRef.current);
      let diffCount = 0;
      entries.forEach(entry => {
        const init = initial.find(i => (i.studentId || i.id) === (entry.studentId || entry.id));
        if (!init) {
          diffCount++;
        } else {
          if (
            init.attendance !== entry.attendance ||
            init.participation !== entry.participation ||
            init.behaviour !== entry.behaviour ||
            init.academicProgress !== entry.academicProgress ||
            init.incident !== entry.incident ||
            init.intervention !== entry.intervention ||
            init.parentEngagement !== entry.parentEngagement ||
            init.teacherComment !== entry.teacherComment ||
            init.praisePoints !== entry.praisePoints ||
            init.recognitionBadge !== entry.recognitionBadge ||
            init.learnerGoal !== entry.learnerGoal ||
            init.goalStatus !== entry.goalStatus ||
            init.incidentPersonsInvolved !== entry.incidentPersonsInvolved ||
            init.interventionDueDate !== entry.interventionDueDate ||
            init.interventionOutcome !== entry.interventionOutcome ||
            init.isConfidential !== entry.isConfidential
          ) {
            diffCount++;
          }
        }
      });
      return diffCount;
    } catch {
      return 0;
    }
  }, [entries]);

  const toggleExpandCard = (rowKey: string) => {
    setExpandedCardIds(prev => {
      const next = new Set(prev);
      if (next.has(rowKey)) {
        next.delete(rowKey);
      } else {
        next.add(rowKey);
      }
      return next;
    });
  };

  const handleToggleExpandAll = () => {
    if (expandedCardIds.size === displayedEntries.length) {
      setExpandedCardIds(new Set());
    } else {
      setExpandedCardIds(new Set(displayedEntries.map((r, idx) => r.studentId || r.id || `row-${idx}`)));
    }
  };

  // ── Student History Drawer ────────────────────────────────────────────────
  const [historyStudent, setHistoryStudent] = useState<{ id: string; name: string } | null>(null);
  const [studentHistoryLogs, setStudentHistoryLogs] = useState<LearnerObservationEntry[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // ── Print Mode ────────────────────────────────────────────────────────────
  const [isPrinting, setIsPrinting] = useState(false);

  // ── Document Export Dropdown ──────────────────────────────────────────────
  const [showExportMenu, setShowExportMenu] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setShowExportMenu(false);
      }
    };
    if (showExportMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showExportMenu]);

  // ── 1. Load User & School Metadata ────────────────────────────────────────
  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        try {
          const userDoc = await getDoc(doc(db, 'users', u.uid));
          if (userDoc.exists()) {
            const uData = userDoc.data();
            setUserProfile(uData);

            let sId = uData?.school_id;
            if (!sId) {
              const qSch = query(collection(db, 'schools'), where('adminEmail', '==', u.email));
              const schSnap = await getDocs(qSch);
              if (!schSnap.empty) {
                sId = schSnap.docs[0].id;
              }
            }

            if (sId) {
              const schDoc = await getDoc(doc(db, 'schools', sId));
              if (schDoc.exists()) {
                setSchoolData({ id: schDoc.id, ...schDoc.data() });
              }
            }
          }
        } catch (e) {
          console.warn('Error loading user/school info in behaviour tracker:', e);
        }
      }
    });
  }, []);

  // ── 2. Load Teacher Classes ───────────────────────────────────────────────
  useEffect(() => {
    if (!user) return;
    const qClasses = query(collection(db, 'classes'), where('teacherId', '==', user.uid));
    const unsub = onSnapshot(qClasses, (snap) => {
      const clsList = snap.docs.map(d => ({ id: d.id, ...d.data() }) as ClassDef);
      setClasses(clsList);
      if (clsList.length > 0) {
        setSelectedClassId(prev => prev || clsList[0].id);
      }
    }, (err) => console.warn('Error fetching classes:', err));

    return () => unsub();
  }, [user]);

  // ── 3. Load or Build Observations for Selected Date & Class ───────────────
  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    const loadObservations = async () => {
      setLoading(true);
      try {
        const activeClass = classes.find(c => c.id === selectedClassId);
        const className = activeClass ? activeClass.name : 'Class';

        // 1. Fetch existing observations strictly scoped to this teacher
        const existingEntries = await fetchObservations({
          teacherId: user.uid,
          classId: selectedClassId || undefined,
          date: selectedDate
        });

        // Filter out any phantom sample entries and verify ownership
        const cleanExisting = existingEntries.filter(e => {
          if (e.studentId === 'sample-1' || e.studentId === 'sample-2') return false;
          if (e.learnerId === 'HDS-001' && (e.learnerName === 'Kwame Mensah' || !e.teacherId)) return false;
          if (e.learnerId === 'HDS-002' && (e.learnerName === 'Ama Serwaa' || !e.teacherId)) return false;
          // Ensure observations belong to this teacher
          if (e.teacherId && e.teacherId !== user.uid) return false;
          // If a class is selected, ensure observation belongs to this class
          if (selectedClassId && e.classId && e.classId !== selectedClassId) return false;
          return true;
        });

        if (cleanExisting.length > 0) {
          setEntries(cleanExisting);
          initialEntriesSnapshotRef.current = JSON.stringify(cleanExisting);
          setTouchedRowIds(new Set(cleanExisting.map(e => e.studentId || e.id || '')));
          setHasSavedToRecords(true);
        } else {
          // If no observations logged yet for this date, load real students belonging to this class
          let students: StudentProfileDoc[] = [];

          if (selectedClassId && activeClass) {
            // A) If class has student IDs in activeClass.studentIds
            if (activeClass.studentIds && activeClass.studentIds.length > 0) {
              const rawIds = activeClass.studentIds;
              const chunks: string[][] = [];
              for (let i = 0; i < rawIds.length; i += 30) {
                chunks.push(rawIds.slice(i, i + 30));
              }
              for (const chunk of chunks) {
                try {
                  const snap = await getDocs(query(collection(db, 'student_profiles'), where(documentId(), 'in', chunk)));
                  snap.docs.forEach(d => {
                    const data = { id: d.id, ...d.data() } as StudentProfileDoc;
                    if (!students.some(s => s.id === data.id)) {
                      students.push(data);
                    }
                  });
                } catch (e) {
                  console.warn('Error fetching student profiles by IDs:', e);
                }
              }
            }

            // B) Also check student_profiles where classIds array contains selectedClassId
            try {
              const qStudents = query(
                collection(db, 'student_profiles'),
                where('classIds', 'array-contains', selectedClassId)
              );
              const snap = await getDocs(qStudents);
              snap.docs.forEach(d => {
                const data = { id: d.id, ...d.data() } as StudentProfileDoc;
                const isMyStudent = (data as any).teacherId === user.uid || (data.teacherIds && data.teacherIds.includes(user.uid));
                if (isMyStudent && !students.some(s => s.id === data.id)) {
                  students.push(data);
                }
              });
            } catch (e) {
              console.warn('Error querying student_profiles by classIds:', e);
            }
          }

          if (students.length > 0) {
            const schoolPrefix = (schoolData?.name || userProfile?.schoolName || 'SCH')
              .split(' ')
              .filter(Boolean)
              .map((w: string) => w[0])
              .join('')
              .toUpperCase()
              .slice(0, 3) || 'STD';

            const initialRoster: LearnerObservationEntry[] = students.map((s, idx) => ({
              teacherId: user.uid,
              teacherName: userProfile?.displayName || user.displayName || user.email || 'Teacher',
              teacherEmail: user.email || '',
              schoolId: schoolData?.id || userProfile?.school_id || '',
              schoolName: schoolData?.name || userProfile?.schoolName || 'School',
              classId: selectedClassId || 'class-default',
              className: className,
              date: selectedDate,
              term: term,
              academicYear: academicYear,
              studentId: s.id || `std-${idx + 1}`,
              learnerId: s.username || `${schoolPrefix}-${String(idx + 1).padStart(3, '0')}`,
              learnerName: s.realName || s.name || `Learner ${idx + 1}`,
              gender: detectStudentGender(s),
              attendance: 'Present',
              participation: 'Active',
              behaviour: 'Excellent',
              academicProgress: 'Meeting Expectations',
              incident: 'None',
              severity: 'Routine',
              intervention: 'None',
              parentEngagement: 'Not Required',
              teacherComment: '',
              followUp: 'No',
              status: 'Open',
              headteacherNotified: false,
              createdAt: new Date().toISOString()
            }));
            setEntries(initialRoster);
            initialEntriesSnapshotRef.current = JSON.stringify(initialRoster);
            setTouchedRowIds(new Set()); // New defaults start as untouched
            setHasSavedToRecords(false);
          } else {
            // NEVER inject fake mock/sample rows (e.g. Kwame Mensah / Ama Serwaa)!
            // Keep entries empty so teachers never see unfamiliar students.
            setEntries([]);
            initialEntriesSnapshotRef.current = JSON.stringify([]);
            setTouchedRowIds(new Set());
            setHasSavedToRecords(false);
          }
        }
      } catch (err) {
        console.error('Error loading observation entries:', err);
      } finally {
        setLoading(false);
      }
    };

    loadObservations();
  }, [user, selectedClassId, selectedDate, schoolData, classes]);

  // ── Update Single Cell Value (Safe by studentId/id) ───────────────────────
  const handleCellChange = <K extends keyof LearnerObservationEntry>(
    studentIdentifier: string,
    field: K,
    value: LearnerObservationEntry[K]
  ) => {
    // Mark row as actively touched/reviewed by the teacher
    setTouchedRowIds(prev => new Set(prev).add(studentIdentifier));

    let updatedRowForModal: LearnerObservationEntry | null = null;

    setEntries(prev => prev.map(row => {
      if (row.studentId !== studentIdentifier && row.id !== studentIdentifier) {
        return row;
      }

      const updated: LearnerObservationEntry = {
        ...row,
        [field]: value
      };

      // Auto-adjust severity & followUp if incident is selected
      if (field === 'incident') {
        if (value !== 'None') {
          if (updated.severity === 'Routine') {
            updated.severity = 'Medium';
          }
          if (updated.followUp === 'No') {
            updated.followUp = 'Yes';
          }
          if (updated.status === 'Closed') {
            updated.status = 'Reported';
          }
          updatedRowForModal = updated;
        } else {
          updated.severity = 'Routine';
        }
      }

      return updated;
    }));

    // Auto-open structured incident modal if teacher selected an incident
    if (field === 'incident' && value !== 'None' && updatedRowForModal) {
      const target = updatedRowForModal;
      setTimeout(() => {
        openIncidentModal(target);
      }, 50);
    }
  };

  // ── Undo Stack Management for Bulk Operations ─────────────────────────────
  const pushUndoState = (actionLabel: string) => {
    setUndoState({
      entries: JSON.parse(JSON.stringify(entries)),
      actionLabel
    });
    setShowUndoToast(true);
  };

  const handleUndo = () => {
    if (!undoState) return;
    setEntries(undoState.entries);
    setSaveSuccessMsg(`↺ Restored previous observations (Undid "${undoState.actionLabel}").`);
    setUndoState(null);
    setShowUndoToast(false);
    setTimeout(() => setSaveSuccessMsg(null), 4000);
  };

  // ── Quick-Fill Batch Operations with Undo ─────────────────────────────────
  const handleMarkAllPresent = () => {
    pushUndoState('Mark all Present');
    setEntries(prev => prev.map(e => ({ ...e, attendance: 'Present' })));
    setTouchedRowIds(new Set(entries.map(e => e.studentId || e.id || '')));
    setSaveSuccessMsg('All learners marked as Present. Click Undo if this was accidental.');
    setTimeout(() => setSaveSuccessMsg(null), 5000);
  };

  const handleSetAllGoodBehaviour = () => {
    pushUndoState('Mark all Excellent');
    setEntries(prev => prev.map(e => ({ ...e, behaviour: 'Excellent', incident: 'None', severity: 'Routine' })));
    setTouchedRowIds(new Set(entries.map(e => e.studentId || e.id || '')));
    setSaveSuccessMsg('All learner behaviours set to Excellent. Click Undo to restore.');
    setTimeout(() => setSaveSuccessMsg(null), 5000);
  };

  const handleConfirmAllObserved = () => {
    setTouchedRowIds(new Set(entries.map(e => e.studentId || e.id || '')));
    setSaveSuccessMsg(`Confirmed all ${entries.length} learners as verified.`);
    setTimeout(() => setSaveSuccessMsg(null), 3500);
  };

  const handleConfirmAndSaveDefaults = async () => {
    setTouchedRowIds(new Set(entries.map(e => e.studentId || e.id || '')));
    await handleSaveObservations();
  };

  const handleColumnBulkSet = <K extends keyof LearnerObservationEntry>(
    field: K,
    value: LearnerObservationEntry[K],
    label: string
  ) => {
    pushUndoState(`Set all ${label} to "${value}"`);
    setEntries(prev => prev.map(e => ({ ...e, [field]: value })));
    setTouchedRowIds(new Set(entries.map(e => e.studentId || e.id || '')));
    setSaveSuccessMsg(`Set ${label} for all learners to "${value}". Click Undo if needed.`);
    setTimeout(() => setSaveSuccessMsg(null), 5000);
  };

  // ── Multi-Row Selection & Batch Actions ──────────────────────────────────
  const handleToggleSelectAll = () => {
    if (selectedRowKeys.size === displayedEntries.length && displayedEntries.length > 0) {
      setSelectedRowKeys(new Set());
    } else {
      setSelectedRowKeys(new Set(displayedEntries.map(e => e.studentId || e.id || '')));
    }
  };

  const handleToggleRowSelect = (rowKey: string) => {
    setSelectedRowKeys(prev => {
      const next = new Set(prev);
      if (next.has(rowKey)) {
        next.delete(rowKey);
      } else {
        next.add(rowKey);
      }
      return next;
    });
  };

  const handleBatchActionForSelected = <K extends keyof LearnerObservationEntry>(
    field: K,
    value: LearnerObservationEntry[K],
    label: string
  ) => {
    pushUndoState(`Set ${label} for ${selectedRowKeys.size} learners`);
    setEntries(prev => prev.map(row => {
      const key = row.studentId || row.id || '';
      if (selectedRowKeys.has(key)) {
        return { ...row, [field]: value };
      }
      return row;
    }));
    setTouchedRowIds(prev => {
      const next = new Set(prev);
      selectedRowKeys.forEach(k => next.add(k));
      return next;
    });
    setSaveSuccessMsg(`Updated ${label} to "${value}" for ${selectedRowKeys.size} selected learners.`);
    setSelectedRowKeys(new Set());
    setTimeout(() => setSaveSuccessMsg(null), 4000);
  };

  // ── Positive Behaviour & Recognition Handlers ─────────────────────────────
  const handleAddPraisePoint = (studentIdentifier: string) => {
    setTouchedRowIds(prev => new Set(prev).add(studentIdentifier));
    setEntries(prev => prev.map(row => {
      if (row.studentId !== studentIdentifier && row.id !== studentIdentifier) return row;
      const currentPts = row.praisePoints || 0;
      return {
        ...row,
        praisePoints: currentPts + 1
      };
    }));

    try {
      confetti({
        particleCount: 30,
        spread: 50,
        origin: { y: 0.7 }
      });
    } catch (e) {}

    const match = entries.find(e => e.studentId === studentIdentifier || e.id === studentIdentifier);
    setSaveSuccessMsg(`⭐ +1 Praise point awarded to ${match?.learnerName || 'Learner'}!`);
    setTimeout(() => setSaveSuccessMsg(null), 3000);
  };

  const openBadgeModal = (entry: LearnerObservationEntry) => {
    setBadgeStudent(entry);
  };

  const handleAwardBadge = (badge: RecognitionBadge) => {
    if (!badgeStudent) return;
    const studentKey = badgeStudent.studentId || badgeStudent.id || '';
    setTouchedRowIds(prev => new Set(prev).add(studentKey));
    setEntries(prev => prev.map(row => {
      if (row.studentId !== studentKey && row.id !== studentKey) return row;
      return {
        ...row,
        recognitionBadge: badge
      };
    }));

    if (badge !== 'None') {
      try {
        confetti({
          particleCount: 50,
          spread: 70,
          origin: { y: 0.6 }
        });
      } catch (e) {}
    }

    setBadgeStudent(null);
    setSaveSuccessMsg(`🌟 Awarded "${badge}" to ${badgeStudent.learnerName}!`);
    setTimeout(() => setSaveSuccessMsg(null), 3500);
  };

  const openGoalModal = (entry: LearnerObservationEntry) => {
    setGoalStudent(entry);
    setGoalText(entry.learnerGoal || '');
    setGoalStatusVal(entry.goalStatus || 'In Progress');
  };

  const handleSaveGoal = () => {
    if (!goalStudent) return;
    const studentKey = goalStudent.studentId || goalStudent.id || '';
    setTouchedRowIds(prev => new Set(prev).add(studentKey));
    setEntries(prev => prev.map(row => {
      if (row.studentId !== studentKey && row.id !== studentKey) return row;
      return {
        ...row,
        learnerGoal: goalText,
        goalStatus: goalStatusVal
      };
    }));
    setGoalStudent(null);
    setSaveSuccessMsg(`Goal saved for ${goalStudent.learnerName}.`);
    setTimeout(() => setSaveSuccessMsg(null), 3000);
  };

  // ── Parent Contact & WhatsApp Launcher Handlers ───────────────────────────
  const openContactModal = (entry: LearnerObservationEntry) => {
    setContactStudent(entry);
    setContactType('WhatsApp');
    setContactNotes(entry.parentContactLog || '');
    setCopiedTemplateMsg(false);
  };

  const handleRecordParentContact = () => {
    if (!contactStudent) return;
    const studentKey = contactStudent.studentId || contactStudent.id || '';
    setTouchedRowIds(prev => new Set(prev).add(studentKey));
    const nowStr = new Date().toLocaleDateString('en-GB');
    const logEntry = `${nowStr} [${contactType}]: ${contactNotes || 'Contacted parent regarding daily observation.'}`;
    
    setEntries(prev => prev.map(row => {
      if (row.studentId !== studentKey && row.id !== studentKey) return row;
      return {
        ...row,
        parentEngagement: contactType === 'Phone Call' ? 'Phone Call' : contactType === 'Parent Meeting' ? 'Meeting Scheduled' : 'SMS / WhatsApp',
        parentContactLog: row.parentContactLog ? `${row.parentContactLog}\n${logEntry}` : logEntry
      };
    }));

    setContactStudent(null);
    setSaveSuccessMsg(`Recorded parent contact (${contactType}) for ${contactStudent.learnerName}.`);
    setTimeout(() => setSaveSuccessMsg(null), 3500);
  };

  const handleSendWhatsAppMessage = (entry: LearnerObservationEntry, customNote?: string) => {
    const activeClass = classes.find(c => c.id === selectedClassId);
    const schName = schoolData?.name || userProfile?.schoolName || 'Honey Dew School';
    const tName = teacherName || userProfile?.displayName || user?.displayName || 'Teacher';
    const textMsg = `Dear Parent/Guardian of ${entry.learnerName},\n\nThis is ${tName} from ${schName} (${activeClass?.name || 'Class'}).\n\n📅 Date: ${selectedDate}\n✅ Attendance: ${entry.attendance}\n⭐ Conduct & Participation: ${entry.behaviour} (${entry.participation})\n${entry.praisePoints ? `🌟 Praise Points Earned: ${entry.praisePoints}\n` : ''}${entry.recognitionBadge && entry.recognitionBadge !== 'None' ? `🏆 Award: ${entry.recognitionBadge}\n` : ''}${customNote || entry.teacherComment ? `📝 Note: "${customNote || entry.teacherComment}"\n` : ''}\nThank you for partnering with us in your child's education.`;

    const encoded = encodeURIComponent(textMsg);
    window.open(`https://wa.me/?text=${encoded}`, '_blank');
  };

  // ── Quick Note Modal Handlers ──────────────────────────────────────────────
  const openQuickNoteModal = (entry: LearnerObservationEntry) => {
    setQuickNoteStudent(entry);
    setQuickNoteText(entry.teacherComment || '');
  };

  const saveQuickNote = () => {
    if (!quickNoteStudent) return;
    const key = quickNoteStudent.studentId || quickNoteStudent.id || '';
    if (key) {
      handleCellChange(key, 'teacherComment', quickNoteText);
    }
    setQuickNoteStudent(null);
    setSaveSuccessMsg(`Saved observation note for ${quickNoteStudent.learnerName}.`);
    setTimeout(() => setSaveSuccessMsg(null), 3000);
  };

  const handleAddNewRow = () => {
    const nextIdx = entries.length + 1;
    const activeClass = classes.find(c => c.id === selectedClassId);
    const schoolPrefix = (schoolData?.name || userProfile?.schoolName || 'SCH')
      .split(' ')
      .filter(Boolean)
      .map((w: string) => w[0])
      .join('')
      .toUpperCase()
      .slice(0, 3) || 'STD';

    const newEntry: LearnerObservationEntry = {
      teacherId: user?.uid || '',
      teacherName: userProfile?.displayName || user?.displayName || 'Teacher',
      teacherEmail: user?.email || '',
      schoolId: schoolData?.id || userProfile?.school_id || '',
      schoolName: schoolData?.name || userProfile?.schoolName || 'School',
      classId: selectedClassId || 'class-default',
      className: activeClass ? activeClass.name : 'Class',
      date: selectedDate,
      term: term,
      academicYear: academicYear,
      studentId: `new-${Date.now()}-${nextIdx}`,
      learnerId: `${schoolPrefix}-${String(nextIdx).padStart(3, '0')}`,
      learnerName: `Learner ${nextIdx}`,
      gender: '',
      attendance: 'Present',
      participation: 'Active',
      behaviour: 'Cooperative',
      academicProgress: 'Meeting Expectations',
      incident: 'None',
      severity: 'Routine',
      intervention: 'None',
      parentEngagement: 'Not Required',
      teacherComment: '',
      followUp: 'No',
      status: 'Open',
      headteacherNotified: false,
      createdAt: new Date().toISOString()
    };
    setEntries(prev => [...prev, newEntry]);
    setTouchedRowIds(prev => new Set(prev).add(newEntry.studentId));
  };

  const handleRemoveRow = (studentIdentifier: string) => {
    setEntries(prev => prev.filter(e => e.studentId !== studentIdentifier && e.id !== studentIdentifier));
  };

  // ── Save Batch to Firestore & Trigger Headteacher Notification ─────────────
  const handleSaveObservations = async () => {
    if (!user) return;

    // Check if saving unconfirmed defaults
    if (entries.length > 0 && touchedRowIds.size < entries.length) {
      const untouchedCount = entries.length - touchedRowIds.size;
      const proceed = window.confirm(
        `Exceptions-First Notice:\n\n${untouchedCount} of ${entries.length} learners have default unobserved values (Present / Active / Excellent).\n\nDo you want to confirm all remaining defaults and synchronize with official school records?`
      );
      if (!proceed) return;
      setTouchedRowIds(new Set(entries.map(e => e.studentId || e.id || '')));
    }

    setIsSaving(true);
    try {
      const activeTeacherName = userProfile?.displayName || user.displayName || user.email || 'Teacher';

      // Ensure all rows carry current session date, term, academic year, and audit trail
      const normalizedEntries = entries.map(e => ({
        ...e,
        date: e.date || selectedDate,
        term: e.term || term,
        academicYear: e.academicYear || academicYear,
        className: e.className || (classes.find(c => c.id === selectedClassId)?.name || 'Playgroup'),
        lastSavedBy: activeTeacherName,
        lastSavedAt: new Date().toISOString()
      }));

      const result = await saveObservationBatch(
        normalizedEntries,
        { uid: user.uid, displayName: activeTeacherName, email: user.email },
        { id: schoolData?.id || userProfile?.school_id, name: schoolData?.name, headteacherName: schoolData?.headteacherName }
      );

      initialEntriesSnapshotRef.current = JSON.stringify(normalizedEntries);
      const now = new Date();
      const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setLastSavedTime(timeStr);
      setLastSavedByTeacher(activeTeacherName);
      setHasSavedToRecords(true);

      // Trigger celebratory confetti on successful save
      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.8 }
        });
      } catch (e) {
        // Safe fallback if canvas not available
      }

      if (result.notifiedHeadteacher) {
        setSaveSuccessMsg(`Saved ${result.savedCount} observations at ${timeStr} by ${activeTeacherName}! ⚠️ Headteacher was notified about reported incidents.`);
      } else {
        setSaveSuccessMsg(`Saved at ${timeStr} by ${activeTeacherName} · All observations synchronized.`);
      }
      setTimeout(() => setSaveSuccessMsg(null), 5000);
    } catch (err: any) {
      console.error('Error saving observations:', err);
      alert('Failed to save observations: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  // ── Open Incident Escalation Modal ────────────────────────────────────────
  const openIncidentModal = (entry: LearnerObservationEntry) => {
    setActiveIncidentEntry(entry);
    setIncidentCategory(entry.incident !== 'None' ? entry.incident : 'Tantrum');
    setIncidentSeverity(entry.severity || 'Medium');
    setIncidentNotes(entry.incidentDetails || entry.teacherComment || '');
    setIncidentIntervention(entry.intervention || 'Referred to Headteacher');
    setIncidentPersonsInvolved(entry.incidentPersonsInvolved || '');
    setIncidentDueDate(entry.interventionDueDate || '');
    setIncidentOutcome(entry.interventionOutcome || 'Pending Review');
    setIncidentIsConfidential(entry.isConfidential || false);
    setIncidentStatusWorkflow(entry.status || 'Reported');
    setNotifyHeadteacherChecked(true);
  };

  const submitIncidentEscalation = () => {
    if (!activeIncidentEntry) return;

    const studentKey = activeIncidentEntry.studentId || activeIncidentEntry.id;
    setEntries(prev => prev.map(e => {
      if ((e.studentId || e.id) === studentKey) {
        return {
          ...e,
          incident: incidentCategory,
          severity: incidentSeverity,
          incidentDetails: incidentNotes,
          incidentPersonsInvolved: incidentPersonsInvolved,
          intervention: incidentIntervention,
          interventionDueDate: incidentDueDate,
          interventionOutcome: incidentOutcome,
          isConfidential: incidentIsConfidential,
          teacherComment: incidentNotes,
          followUp: 'Yes',
          status: incidentStatusWorkflow,
          headteacherNotified: notifyHeadteacherChecked
        };
      }
      return e;
    }));

    setTouchedRowIds(prev => new Set(prev).add(studentKey || ''));
    setActiveIncidentEntry(null);
    setSaveSuccessMsg(`Incident details recorded for ${activeIncidentEntry.learnerName}. Click "Save Observations" to synchronize.`);
    setTimeout(() => setSaveSuccessMsg(null), 5000);
  };

  // ── View Student History ──────────────────────────────────────────────────
  const openStudentHistory = async (studentId: string, learnerName: string) => {
    setHistoryStudent({ id: studentId, name: learnerName });
    setLoadingHistory(true);
    try {
      const logs = await fetchObservations({
        studentId: studentId
      });
      setStudentHistoryLogs(logs);
    } catch (err) {
      console.error('Error loading student logs:', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  // ── Auto-Open Highlighted Student / Incident from Deep-Link Notification ──
  useEffect(() => {
    if (highlightIncidentId) {
      setIncidentOnlyFilter(true);
    }
    if (highlightStudentId) {
      const match = entries.find(e => e.studentId === highlightStudentId || e.learnerId === highlightStudentId);
      const name = match?.learnerName || 'Learner';
      openStudentHistory(highlightStudentId, name);
    } else if (highlightIncidentId && entries.length > 0) {
      const match = entries.find(e => e.id === highlightIncidentId);
      if (match) {
        openStudentHistory(match.studentId || match.learnerId || match.id || '', match.learnerName);
      }
    }
  }, [highlightStudentId, highlightIncidentId, entries]);

  // ── Export CSV ────────────────────────────────────────────────────────────
  const handleExportCSV = () => {
    const activeClass = classes.find(c => c.id === selectedClassId);
    const csvContent = exportObservationsToCSV(entries, {
      schoolName: schoolData?.name || userProfile?.schoolName || 'HONEY DEW SCHOOL',
      className: activeClass ? activeClass.name : 'PLAYGROUP',
      teacherName: userProfile?.displayName || user?.displayName || 'Teacher',
      term: term,
      academicYear: academicYear
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Learner_Observation_${selectedDate}_${term}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // ── Export Term Summary for Report Cards (CSV) ───────────────────────────
  const handleExportReportCardSummaryCSV = () => {
    const activeClass = classes.find(c => c.id === selectedClassId);
    const csvContent = exportTermSummaryReportCardCSV(entries, {
      schoolName: schoolData?.name || userProfile?.schoolName || 'HONEY DEW SCHOOL',
      className: activeClass ? activeClass.name : 'PLAYGROUP',
      teacherName: userProfile?.displayName || user?.displayName || 'Teacher',
      term: term,
      academicYear: academicYear
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Term_Report_Card_Summary_${selectedDate}_${term}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setShowExportMenu(false);
  };

  // ── Print Observation Sheet ───────────────────────────────────────────────
  const handlePrint = () => {
    window.print();
  };

  // ── Helper to detect non-routine / exception entries ───────────────────────
  const isException = (e: LearnerObservationEntry) => {
    return (
      e.attendance !== 'Present' ||
      !['Excellent', 'Cooperative'].includes(e.behaviour) ||
      Boolean(e.incident && e.incident !== 'None') ||
      Boolean(e.intervention && e.intervention !== 'None') ||
      ['Needs Support', 'Approaching'].includes(e.academicProgress) ||
      e.parentEngagement !== 'Not Required' ||
      Boolean(e.teacherComment && e.teacherComment.trim().length > 0)
    );
  };

  // ── Filtered Entries ──────────────────────────────────────────────────────
  const displayedEntries = useMemo(() => {
    return entries.filter(e => {
      const matchesSearch = filterQuery === '' ||
        e.learnerName.toLowerCase().includes(filterQuery.toLowerCase()) ||
        e.learnerId.toLowerCase().includes(filterQuery.toLowerCase()) ||
        (e.teacherComment && e.teacherComment.toLowerCase().includes(filterQuery.toLowerCase()));

      const matchesIncident = !incidentOnlyFilter || (e.incident && e.incident !== 'None');
      const matchesExceptions = !exceptionsOnlyFilter || isException(e);
      const matchesPositive = !positiveOnlyFilter || (
        Boolean(e.praisePoints && e.praisePoints > 0) ||
        Boolean(e.recognitionBadge && e.recognitionBadge !== 'None') ||
        e.behaviour === 'Excellent'
      );

      return matchesSearch && matchesIncident && matchesExceptions && matchesPositive;
    });
  }, [entries, filterQuery, incidentOnlyFilter, exceptionsOnlyFilter, positiveOnlyFilter]);

  // ── Stats Summary ─────────────────────────────────────────────────────────
  const stats = useMemo(() => {
    const total = entries.length;
    const present = entries.filter(e => e.attendance === 'Present').length;
    const absent = entries.filter(e => e.attendance === 'Absent').length;
    const late = entries.filter(e => e.attendance === 'Late').length;
    const excused = entries.filter(e => e.attendance === 'Excused').length;
    const active = entries.filter(e => e.participation === 'Active').length;
    const cooperative = entries.filter(e => e.behaviour === 'Cooperative').length;
    const excellent = entries.filter(e => e.behaviour === 'Excellent').length;
    const meets = entries.filter(e => e.academicProgress === 'Meeting Expectations').length;
    const exceeds = entries.filter(e => e.academicProgress === 'Exceeding').length;
    const incidents = entries.filter(e => e.incident && e.incident !== 'None').length;
    const interventions = entries.filter(e => e.intervention && e.intervention !== 'None').length;
    const parentContacts = entries.filter(e => e.parentEngagement && e.parentEngagement !== 'Not Required').length;
    const notesCount = entries.filter(e => e.teacherComment && e.teacherComment.trim().length > 0).length;
    const exceptions = entries.filter(isException).length;
    const openFollowUps = entries.filter(e => e.followUp === 'Yes' && e.status !== 'Resolved' && e.status !== 'Closed').length;
    const presentRate = total > 0 ? Math.round((present / total) * 100) : 0;
    const untouched = Math.max(0, total - touchedRowIds.size);
    const males = entries.filter(e => e.gender === 'Male').length;
    const females = entries.filter(e => e.gender === 'Female').length;
    const praiseCount = entries.filter(e => (e.praisePoints && e.praisePoints > 0) || (e.recognitionBadge && e.recognitionBadge !== 'None')).length;
    const totalPraisePoints = entries.reduce((acc, e) => acc + (e.praisePoints || 0), 0);
    const starsOfTheWeek = entries.filter(e => e.recognitionBadge === 'Star of the Week').length;
    const goalsCount = entries.filter(e => Boolean(e.learnerGoal)).length;
    const confidentialCount = entries.filter(e => e.isConfidential).length;

    return {
      total, present, absent, late, excused, active,
      cooperative, excellent, meets, exceeds,
      incidents, interventions, parentContacts, notesCount,
      exceptions, openFollowUps, presentRate, untouched, males, females,
      praiseCount, totalPraisePoints, starsOfTheWeek, goalsCount, confidentialCount
    };
  }, [entries, touchedRowIds]);

  // Global hotkeys for speed (K = shortcuts guide, Esc = deselect)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA'].includes(target?.tagName)) return;
      if (target?.isContentEditable) return;

      if (e.key === 'k' || e.key === 'K') {
        if (!e.metaKey && !e.ctrlKey) {
          e.preventDefault();
          setShowShortcutsGuide(prev => !prev);
        }
      } else if (e.key === 'Escape') {
        if (selectedRowKeys.size > 0) {
          setSelectedRowKeys(new Set());
        }
        if (showShortcutsGuide) {
          setShowShortcutsGuide(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedRowKeys, showShortcutsGuide]);

  const activeClassName = classes.find(c => c.id === selectedClassId)?.name || 'Playgroup';
  const schoolTitle = schoolData?.name || userProfile?.schoolName || 'HONEY DEW SCHOOL';

  return (
    <div className={`flex-1 min-h-0 h-full w-full overflow-y-auto custom-scrollbar p-3 sm:p-5 md:p-6 lg:p-8 pb-36 sm:pb-28 transition-colors print:overflow-visible print:h-auto ${isDark ? 'bg-[#090b14] text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
      
      {/* ── PRINT-ONLY STYLESHEET ── */}
      <style>{`
        @media print {
          body, html {
            background: white !important;
            color: black !important;
          }
          .no-print {
            display: none !important;
          }
          .printable-table-container {
            box-shadow: none !important;
            border: 1px solid #111 !important;
            background: white !important;
            color: black !important;
            overflow: visible !important;
          }
          table {
            border-collapse: collapse !important;
            width: 100% !important;
            font-size: 8.5pt !important;
          }
          th, td {
            border: 1px solid #333 !important;
            color: black !important;
            background: white !important;
            padding: 3px 4px !important;
          }
          input, select {
            border: none !important;
            background: transparent !important;
            color: black !important;
            font-size: 8.5pt !important;
            -webkit-appearance: none !important;
            appearance: none !important;
          }
          @page {
            size: landscape;
            margin: 8mm;
          }
        }
      `}</style>

      {/* ── CENTERED RESPONSIVE WORKSPACE CONTAINER ── */}
      <div className="max-w-[1440px] mx-auto w-full flex flex-col flex-1">
        {/* ── MOBILE COMPACT EXECUTIVE HEADER (< sm) ── */}
        <div className={`sm:hidden rounded-2xl p-3.5 mb-3 shadow-md border no-print ${isDark ? 'bg-[#0b101e]/90 border-slate-800 backdrop-blur-xl' : 'bg-white border-slate-200'}`}>
        {/* Row 1: School + Class Picker + Overflow button */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 flex items-center justify-center shrink-0">
              <ClipboardList size={16} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-black truncate">
                <span className="truncate max-w-[130px]">{schoolTitle}</span>
                <span className="text-slate-500 font-normal">/</span>
                {classes.length > 1 ? (
                  <select
                    value={selectedClassId}
                    onChange={e => {
                      const newClassId = e.target.value;
                      setSelectedClassId(newClassId);
                      const targetClass = classes.find(c => c.id === newClassId);
                      const newClassName = targetClass ? targetClass.name : 'Playgroup';
                      setEntries(prev => prev.map(entry => ({ ...entry, classId: newClassId, className: newClassName })));
                    }}
                    className={`font-black text-indigo-400 bg-transparent border-none outline-none cursor-pointer p-0 text-xs`}
                  >
                    {classes.map(c => (
                      <option key={c.id} value={c.id} className={isDark ? 'bg-slate-900 text-white' : 'bg-white text-slate-900'}>{c.name}</option>
                    ))}
                  </select>
                ) : (
                  <span className="text-indigo-400 truncate">{activeClassName}</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowSessionSettingsModal(true)}
                className="flex items-center gap-1 text-[10px] font-semibold text-slate-400 hover:text-indigo-300 mt-0.5 transition-colors"
              >
                <Calendar size={10} className="text-indigo-400" />
                <span>{selectedDate} · {term}</span>
                <SlidersHorizontal size={9} className="ml-0.5 text-indigo-400" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setShowMobileMenu(prev => !prev)}
              className={`p-2 rounded-xl border text-slate-400 hover:text-white transition-all active:scale-95 ${
                isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-100 border-slate-200 text-slate-700'
              }`}
              title="More options"
            >
              <MoreVertical size={16} />
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Popup for secondary actions */}
        {showMobileMenu && (
          <div className={`mt-2.5 pt-2.5 border-t flex items-center justify-around gap-2 text-xs font-bold animate-fadeIn ${
            isDark ? 'border-slate-800 text-white' : 'border-slate-100 text-slate-900'
          }`}>
            <button
              type="button"
              onClick={() => { setShowMobileMenu(false); handleExportCSV(); }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-indigo-500/10 text-indigo-400 transition"
            >
              <Download size={13} /> Export CSV
            </button>
            <button
              type="button"
              onClick={() => { setShowMobileMenu(false); handlePrint(); }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-indigo-500/10 text-indigo-400 transition"
            >
              <Printer size={13} /> Print Sheet
            </button>
            <button
              type="button"
              onClick={() => { setShowMobileMenu(false); setShowSessionSettingsModal(true); }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-indigo-500/10 text-indigo-400 transition"
            >
              <SlidersHorizontal size={13} /> Edit Session
            </button>
          </div>
        )}

        {/* Success Alert Banner on Mobile */}
        {saveSuccessMsg && (
          <div className="mt-2.5 p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center gap-2 text-xs font-bold animate-fadeIn">
            <CheckCircle2 size={14} className="shrink-0" />
            <span>{saveSuccessMsg}</span>
          </div>
        )}

        {/* Quick Batch Actions Chip Bar */}
        <div className="flex items-center gap-1.5 pt-2.5 mt-2.5 border-t border-slate-800/40 overflow-x-auto pb-0.5 scrollbar-none">
          <button
            type="button"
            onClick={handleMarkAllPresent}
            disabled={entries.length === 0}
            className="px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Mark All Present
          </button>
          <button
            type="button"
            onClick={handleSetAllGoodBehaviour}
            disabled={entries.length === 0}
            className="px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Mark All Excellent
          </button>
          <button
            type="button"
            onClick={() => setIncidentOnlyFilter(!incidentOnlyFilter)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap active:scale-95 transition-all flex items-center gap-1 border ${
              incidentOnlyFilter
                ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                : 'bg-rose-100/80 dark:bg-rose-950/60 text-rose-900 dark:text-rose-200 border border-rose-300 dark:border-rose-800 hover:bg-rose-200/80'
            }`}
          >
            <AlertTriangle size={11} className={incidentOnlyFilter ? 'text-white' : 'text-rose-700 dark:text-rose-400'} />
            <span>Incidents ({stats.incidents})</span>
          </button>
        </div>
      </div>

      {/* ── DESKTOP & TABLET UNIFIED HEADER CARD (hidden on mobile, visible on sm:) ── */}
      <div className={`hidden sm:block rounded-2xl p-4 sm:p-5 mb-3.5 shadow-sm border printable-table-container ${isDark ? 'bg-[#0b101e] border-slate-800' : 'bg-white border-slate-200'}`}>
        {/* Top Line: Title & Context Breadcrumbs + Action CTAs */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800/60">
          <div className="flex items-center gap-3 min-w-0">
            <ClipboardList size={20} className="text-slate-500 dark:text-slate-400 shrink-0" />
            <div className="min-w-0">
              {/* Hierarchy Breadcrumb */}
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mb-0.5 font-medium">
                <span>School Administration</span>
                <span>/</span>
                <span className="text-slate-700 dark:text-slate-200 font-medium">Learner Behaviour & Observation Tracker</span>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg font-bold tracking-tight flex items-center gap-2 truncate text-slate-900 dark:text-white">
                  <span>{schoolTitle}</span>
                  <span className="text-slate-400 font-normal">/</span>
                  {classes.length > 1 ? (
                    <div className="relative inline-flex items-center">
                      <select
                        value={selectedClassId}
                        onChange={e => {
                          const newClassId = e.target.value;
                          setSelectedClassId(newClassId);
                          const targetClass = classes.find(c => c.id === newClassId);
                          const newClassName = targetClass ? targetClass.name : 'Playgroup';
                          setEntries(prev => prev.map(entry => ({ ...entry, classId: newClassId, className: newClassName })));
                        }}
                        className={`appearance-none rounded-lg pl-2.5 pr-7 py-1 font-semibold text-sm cursor-pointer border outline-none transition-colors ${
                          isDark
                            ? 'bg-slate-900 border-slate-700 text-slate-100 hover:border-slate-600'
                            : 'bg-slate-50 border-slate-300 text-slate-800 hover:border-slate-400'
                        }`}
                        title="Select Grade / Class"
                      >
                        {classes.map(c => (
                          <option key={c.id} value={c.id} className={isDark ? 'text-slate-100 bg-slate-900' : 'text-slate-900 bg-white'}>{c.name}</option>
                        ))}
                      </select>
                      <ChevronDown size={14} className="absolute right-2 pointer-events-none text-slate-400" />
                    </div>
                  ) : (
                    <span className="text-slate-700 dark:text-slate-300 font-semibold">{activeClassName}</span>
                  )}
                </h1>
              </div>

              {/* Context Metadata (high contrast >= 4.5:1) */}
              <div className="flex items-center gap-2.5 flex-wrap text-xs text-slate-700 dark:text-slate-300 font-medium mt-1">
                <span className="inline-flex items-center gap-1">
                  <Calendar size={13} className="text-slate-500 dark:text-slate-400" />
                  <span>{selectedDate}</span>
                </span>
                <span className="text-slate-400">•</span>
                <span>{term}</span>
                <span className="text-slate-400">•</span>
                <span>{academicYear}</span>
                <span className="text-slate-400">•</span>
                <span className="truncate max-w-[160px] sm:max-w-none">{teacherName || userProfile?.displayName || user?.displayName || user?.email || 'Class Teacher'}</span>

                {/* Edit Session Settings CTA */}
                <button
                  type="button"
                  onClick={() => setShowSessionSettingsModal(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 transition-colors shadow-2xs no-print cursor-pointer"
                  title="Configure date, term, school year, and teacher"
                >
                  <SlidersHorizontal size={11} className="text-indigo-500" />
                  <span>Edit Session</span>
                </button>
              </div>
            </div>
          </div>

          {/* Header Action Buttons */}
          <div className="flex items-center gap-2 no-print self-end lg:self-center shrink-0">
            {/* Consolidated Document Exports Dropdown */}
            <div className="relative" ref={exportMenuRef}>
              <button
                type="button"
                onClick={() => setShowExportMenu(prev => !prev)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-all cursor-pointer ${
                  isDark 
                    ? 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700' 
                    : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'
                }`}
                title="Export or print observation reports"
                aria-haspopup="true"
                aria-expanded={showExportMenu}
              >
                <Download size={13} className="text-slate-500" />
                <span>Export</span>
                <ChevronDown size={12} className={`text-slate-500 transition-transform ${showExportMenu ? 'rotate-180' : ''}`} />
              </button>

              {showExportMenu && (
                <div className={`absolute right-0 mt-2 w-64 rounded-xl border shadow-lg z-30 p-1.5 animate-fadeIn ${
                  isDark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
                }`}>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      handleExportCSV();
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-left transition-colors cursor-pointer ${
                      isDark ? 'hover:bg-slate-800 text-slate-200' : 'hover:bg-slate-100 text-slate-800'
                    }`}
                  >
                    <FileSpreadsheet size={15} className="text-emerald-500" />
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">Export CSV / Excel</div>
                      <div className="text-[11px] text-slate-500">Download formatted daily sheet data</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      handleExportReportCardSummaryCSV();
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-left transition-colors cursor-pointer ${
                      isDark ? 'hover:bg-slate-800 text-slate-200' : 'hover:bg-slate-100 text-slate-800'
                    }`}
                  >
                    <Award size={15} className="text-amber-500" />
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">Term Report Card Summary</div>
                      <div className="text-[11px] text-slate-500">NaCCA conduct remarks &amp; totals (CSV)</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      handlePrint();
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-left transition-colors cursor-pointer ${
                      isDark ? 'hover:bg-slate-800 text-slate-200' : 'hover:bg-slate-100 text-slate-800'
                    }`}
                  >
                    <Printer size={15} className="text-indigo-500" />
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">Print Formal Sheet</div>
                      <div className="text-[11px] text-slate-500">GES inspection landscape layout</div>
                    </div>
                  </button>
                </div>
              )}
            </div>

            {/* Primary Save Action with Clear Dirty/Clean State and Audit Author */}
            <button
              onClick={handleSaveObservations}
              disabled={isSaving || (hasSavedToRecords && unsavedChangesCount === 0)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all shadow-xs ${
                !hasSavedToRecords || unsavedChangesCount > 0
                  ? 'bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white cursor-pointer'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 cursor-default'
              }`}
              title={
                !hasSavedToRecords
                  ? 'Save new session observations to school records'
                  : unsavedChangesCount > 0
                  ? `Save ${unsavedChangesCount} unsaved observations`
                  : lastSavedTime
                  ? `All observations saved at ${lastSavedTime}${lastSavedByTeacher ? ` by ${lastSavedByTeacher}` : ''}`
                  : 'All records saved'
              }
            >
              {isSaving ? (
                <>
                  <RefreshCw size={13} className="animate-spin" />
                  <span>Saving...</span>
                </>
              ) : !hasSavedToRecords ? (
                <>
                  <Save size={13} />
                  <span>Save Observations</span>
                </>
              ) : unsavedChangesCount > 0 ? (
                <>
                  <Save size={13} />
                  <span>Save Changes ({unsavedChangesCount})</span>
                </>
              ) : (
                <>
                  <Check size={13} className="text-emerald-500" />
                  <span>{lastSavedTime ? `Saved (${lastSavedTime})` : 'Saved'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Success Alert Banner on Desktop with Undo Option */}
        {saveSuccessMsg && (
          <div className="mt-3 p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 flex items-center justify-between text-xs font-medium animate-fadeIn">
            <div className="flex items-center gap-2">
              <CheckCircle2 size={15} className="shrink-0 text-emerald-500" />
              <span>{saveSuccessMsg}</span>
            </div>
            {undoState && (
              <button
                type="button"
                onClick={handleUndo}
                className="font-black underline text-indigo-600 dark:text-indigo-400 hover:opacity-80 cursor-pointer ml-3 flex items-center gap-1"
              >
                <Undo2 size={13} />
                <span>Undo</span>
              </button>
            )}
          </div>
        )}

        {/* ── EXCEPTIONS-FIRST MODE BANNER ── */}
        {stats.untouched > 0 && (
          <div className={`mt-3 p-3 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-xs no-print ${
            isDark ? 'bg-indigo-950/30 border-indigo-800/60 text-indigo-200' : 'bg-indigo-50/80 border-indigo-200 text-indigo-900'
          }`}>
            <div className="flex items-start sm:items-center gap-2.5">
              <div className="p-2 rounded-xl bg-indigo-500/20 text-indigo-400 shrink-0">
                <Sparkles size={16} />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-black text-xs uppercase tracking-wider text-indigo-600 dark:text-indigo-400">⚡ Exceptions-First Mode</span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full font-bold bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                    {stats.untouched} on standard baseline (Present / Active / Excellent)
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                  Modify only the learners who differ today. Then click &quot;Confirm &amp; Save All&quot; to commit the entire class roster at once.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 self-end md:self-center shrink-0">
              <button
                type="button"
                onClick={handleConfirmAndSaveDefaults}
                disabled={isSaving || entries.length === 0}
                className="px-3.5 py-1.5 rounded-xl text-xs font-black bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 active:scale-95 text-white shadow-sm transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <CheckCheck size={14} />
                <span>Confirm &amp; Save All ({stats.untouched})</span>
              </button>
            </div>
          </div>
        )}

        {/* ── LIVE STATS & QUICK BATCH TOOLS ── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 no-print">
          {/* Left: Clean, subtle status indicators */}
          <div className="flex items-center gap-2.5 flex-wrap text-xs text-slate-600 dark:text-slate-400">
            <div className={`px-2 py-0.5 rounded-md border flex items-center gap-1.5 font-medium ${
              stats.presentRate === 100 
                ? (isDark ? 'bg-emerald-950/40 border-emerald-900 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800')
                : (isDark ? 'bg-slate-900 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700')
            }`}>
              <CheckCircle2 size={12} className="text-emerald-500" />
              <span>{stats.present}/{stats.total} Present ({stats.presentRate}%)</span>
            </div>

            {stats.untouched > 0 ? (
              <div className="px-2 py-0.5 rounded-md border flex items-center gap-1.5 font-semibold bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                <span>{stats.untouched} Untouched Defaults</span>
                <button
                  type="button"
                  onClick={handleConfirmAllObserved}
                  className="ml-1 text-[11px] font-bold underline hover:text-amber-950 dark:hover:text-amber-100 cursor-pointer"
                  title="Confirm and verify all default observations"
                >
                  Confirm All
                </button>
              </div>
            ) : stats.total > 0 ? (
              <div className="px-2 py-0.5 rounded-md border flex items-center gap-1.5 font-semibold bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs">
                <CheckCircle2 size={12} className="text-emerald-600" />
                <span>Observations Verified</span>
              </div>
            ) : null}

            <div className={`px-2 py-0.5 rounded-md border flex items-center gap-1.5 font-medium ${
              stats.incidents > 0
                ? (isDark ? 'bg-rose-950/40 border-rose-900 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-800')
                : (isDark ? 'bg-slate-900 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700')
            }`}>
              <AlertTriangle size={12} className={stats.incidents > 0 ? 'text-rose-500' : 'text-slate-400'} />
              <span>{stats.incidents} {stats.incidents === 1 ? 'Incident' : 'Incidents'}</span>
            </div>

            {stats.openFollowUps > 0 && (
              <div className="px-2 py-0.5 rounded-md border bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300 flex items-center gap-1.5 font-medium">
                <ShieldAlert size={12} className="text-amber-500" />
                <span>{stats.openFollowUps} Pending Action</span>
              </div>
            )}
          </div>

          {/* Right: Quick Batch Actions */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
            {stats.untouched > 0 && (
              <button
                onClick={handleConfirmAllObserved}
                className="px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-colors bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/60 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-700 cursor-pointer"
                title="Verify all default values as observed by teacher"
              >
                Confirm All ({stats.untouched})
              </button>
            )}

            <button
              onClick={handleMarkAllPresent}
              disabled={entries.length === 0}
              className="px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              title="Mark all registered learners as Present"
            >
              Mark All Present
            </button>

            {/* "Mark All Excellent" with Confirmation Dialog to avoid accidental overwrites */}
            <button
              onClick={() => setShowMarkExcellentConfirm(true)}
              disabled={entries.length === 0}
              className="px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors bg-white hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              title="Set all learners' behaviour to Excellent (requires confirmation)"
            >
              Mark All Excellent...
            </button>

            <button
              onClick={handleAddNewRow}
              className="px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap flex items-center gap-1 transition-colors bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 cursor-pointer"
            >
              <Plus size={13} /> Add Learner
            </button>
          </div>
        </div>
      </div>

      {/* Confirmation Modal for Mark All Excellent */}
      {showMarkExcellentConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className={`w-full max-w-md rounded-2xl border p-5 shadow-2xl ${isDark ? 'bg-[#0f172a] border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'}`}>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h3 className="text-sm font-bold">Mark All Learners as Excellent?</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">This will overwrite individual judgments for all {entries.length} learners.</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mb-4 leading-relaxed">
              Applying this bulk action updates attendance and behaviour records across the entire class. You can undo this change immediately if needed.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowMarkExcellentConfirm(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  pushUndoState('Set all Excellent');
                  setEntries(prev => prev.map(e => ({ ...e, behaviour: 'Excellent', incident: 'None', severity: 'Routine' })));
                  setShowMarkExcellentConfirm(false);
                  setSaveSuccessMsg('Set all learners to Excellent. You have unsaved changes.');
                  setTimeout(() => setSaveSuccessMsg(null), 5000);
                }}
                className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-amber-600 hover:bg-amber-500 text-white cursor-pointer"
              >
                Confirm (Mark All Excellent)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── CONSOLIDATED WORKSPACE CONTROLS ── */}
      {/* Mobile Search Bar with counter */}
      <div className="sm:hidden flex items-center gap-2 mb-2 no-print">
        <div className="relative flex-1">
          <Search size={14} className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDark ? 'text-slate-400' : 'text-slate-600'}`} />
          <input
            type="text"
            placeholder="Search learner..."
            value={filterQuery}
            onChange={e => setFilterQuery(e.target.value)}
            className={`w-full text-xs pl-8 pr-7 py-2 rounded-xl border outline-none transition-all placeholder:text-slate-600 dark:placeholder:text-slate-400 ${
              isDark 
                ? 'bg-[#0b101e] border-slate-800 text-white focus:border-indigo-500' 
                : 'bg-white border-slate-300 text-slate-900 focus:border-indigo-500'
            }`}
          />
          {filterQuery && (
            <button
              type="button"
              onClick={() => setFilterQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            >
              <X size={13} />
            </button>
          )}
        </div>
        <span className={`text-[11px] font-bold shrink-0 ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>
          {displayedEntries.length} {displayedEntries.length === 1 ? 'Learner' : 'Learners'}
        </span>
      </div>

      {/* Mobile View Mode Switcher */}
      <div className="sm:hidden flex items-center justify-between gap-1.5 mb-3 p-1 rounded-xl border no-print bg-slate-100 dark:bg-[#0b101e] border-slate-300 dark:border-slate-800 text-xs font-bold">
        <button
          type="button"
          onClick={() => { setViewMode('rollcall'); setRollCallIndex(0); }}
          className={`flex-1 py-1.5 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            viewMode === 'rollcall' ? 'bg-indigo-600 text-white font-black shadow-xs' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <Smartphone size={13} />
          <span>Roll-Call</span>
        </button>
        <button
          type="button"
          onClick={() => setViewMode('cards')}
          className={`flex-1 py-1.5 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            viewMode === 'cards' ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-black shadow-xs' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <LayoutGrid size={13} />
          <span>Cards</span>
        </button>
        <button
          type="button"
          onClick={() => setViewMode('table')}
          className={`flex-1 py-1.5 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            viewMode === 'table' ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-black shadow-xs' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <TableIcon size={13} />
          <span>Table</span>
        </button>
      </div>

      {/* Desktop Workspace Controls (Neutral Segmented Switcher + Scoped Search + Quick Filter) */}
      <div className="hidden sm:flex sm:items-center justify-between gap-2.5 mb-3.5 no-print">
        {/* Left: View Mode Segmented Control + Counter + Expand All */}
        <div className="flex items-center gap-2.5">
          <div className={`p-1 rounded-xl border flex items-center gap-1 text-xs font-bold ${isDark ? 'bg-[#0b101e] border-slate-800' : 'bg-slate-100 border-slate-300'}`}>
            <button
              type="button"
              onClick={() => {
                setViewMode('rollcall');
                setRollCallIndex(0);
              }}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all text-xs cursor-pointer ${
                viewMode === 'rollcall'
                  ? 'bg-indigo-600 text-white shadow-sm font-black'
                  : isDark ? 'text-slate-300 hover:text-white' : 'text-slate-700 hover:text-slate-950 font-bold'
              }`}
              title="Roll-Call Mode: One learner per screen with large tap targets for phone/tablet use in classroom"
            >
              <Smartphone size={13} />
              <span>Roll-Call</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all text-xs cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-sm font-black'
                  : isDark ? 'text-slate-300 hover:text-white' : 'text-slate-700 hover:text-slate-950 font-bold'
              }`}
            >
              <LayoutGrid size={13} />
              <span>Cards</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all text-xs cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-sm font-black'
                  : isDark ? 'text-slate-300 hover:text-white' : 'text-slate-700 hover:text-slate-950 font-bold'
              }`}
            >
              <TableIcon size={13} />
              <span>Spreadsheet</span>
            </button>
          </div>

          <span className={`text-xs font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
            {displayedEntries.length} {displayedEntries.length === 1 ? 'Learner' : 'Learners'}
          </span>

          {/* Class Trends Dashboard Button */}
          <button
            type="button"
            onClick={() => setShowClassAnalyticsSummary(prev => !prev)}
            className={`px-2.5 py-1.5 rounded-xl border flex items-center gap-1.5 transition-all text-xs font-bold cursor-pointer ${
              showClassAnalyticsSummary
                ? 'bg-indigo-600 text-white border-indigo-500 shadow-xs'
                : isDark ? 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 border-slate-700' : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
            }`}
            title="Toggle Class Analytics & Pastoral Trends Summary"
          >
            <BarChart3 size={13} className={showClassAnalyticsSummary ? 'text-white' : 'text-indigo-400'} />
            <span className="hidden md:inline">Class Trends</span>
          </button>

          {/* Quick Entry Shortcuts button */}
          <button
            type="button"
            onClick={() => setShowShortcutsGuide(true)}
            className={`px-2.5 py-1.5 rounded-xl border flex items-center gap-1.5 transition-all text-xs font-bold cursor-pointer ${
              isDark ? 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 border-slate-700' : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
            }`}
            title="Keyboard Quick Entry Shortcuts (Press K)"
          >
            <Keyboard size={13} className="text-indigo-400" />
            <span className="hidden md:inline">Shortcuts</span>
            <span className="text-[10px] px-1 py-0.2 rounded font-mono bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">K</span>
          </button>

          {viewMode === 'cards' && displayedEntries.length > 0 && (
            <button
              type="button"
              onClick={handleToggleExpandAll}
              className={`text-[11px] font-bold px-2.5 py-1.5 rounded-xl border transition-all cursor-pointer ${
                isDark ? 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 border-slate-700' : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
              }`}
              title={expandedCardIds.size === displayedEntries.length ? 'Collapse all student cards to compact rows' : 'Expand all student cards to detailed forms'}
            >
              {expandedCardIds.size === displayedEntries.length ? 'Collapse All' : 'Expand All'}
            </button>
          )}
        </div>

        {/* Right: Search, Positive Stars filter, Incidents filter & Exceptions filter */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:flex-initial">
            <Search size={14} className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDark ? 'text-slate-400' : 'text-slate-500'}`} />
            <input
              type="text"
              placeholder="Search learner..."
              value={filterQuery}
              onChange={e => setFilterQuery(e.target.value)}
              className={`w-full sm:w-56 text-xs pl-8 pr-3 py-2 rounded-xl border outline-none transition-all placeholder:text-slate-400 ${
                isDark 
                  ? 'bg-[#0b101e] border-slate-800 text-white focus:border-indigo-500' 
                  : 'bg-white border-slate-300 text-slate-900 focus:border-indigo-500 shadow-xs'
              }`}
            />
          </div>

          <button
            type="button"
            onClick={() => setPositiveOnlyFilter(!positiveOnlyFilter)}
            className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all shrink-0 cursor-pointer ${
              positiveOnlyFilter 
                ? 'bg-amber-100 border-amber-300 text-amber-950 font-black dark:bg-amber-950/80 dark:border-amber-700 dark:text-amber-100 shadow-sm' 
                : (isDark ? 'bg-[#0b101e] border-slate-800 text-slate-300 hover:text-white' : 'bg-slate-100 border-slate-300 text-slate-800 hover:bg-slate-200 font-bold')
            }`}
            title="Filter to show learners with praise points or recognition awards"
          >
            <Star size={13} className={positiveOnlyFilter ? 'text-amber-500 fill-amber-500' : 'text-slate-500'} />
            <span>Stars ({stats.praiseCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setIncidentOnlyFilter(!incidentOnlyFilter)}
            className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all shrink-0 cursor-pointer ${
              incidentOnlyFilter 
                ? 'bg-rose-100 border-rose-300 text-rose-950 font-black dark:bg-rose-950/80 dark:border-rose-700 dark:text-rose-100 shadow-sm' 
                : (isDark ? 'bg-[#0b101e] border-slate-800 text-slate-300 hover:text-white' : 'bg-slate-100 border-slate-300 text-slate-800 hover:bg-slate-200 font-bold')
            }`}
            title="Filter table to show only learners with logged incidents"
          >
            <AlertTriangle size={13} className={incidentOnlyFilter ? 'text-rose-700 dark:text-rose-400' : 'text-slate-500'} />
            <span>Incidents {stats.incidents > 0 ? `(${stats.incidents})` : '(0)'}</span>
          </button>

          <button
            type="button"
            onClick={() => setExceptionsOnlyFilter(!exceptionsOnlyFilter)}
            className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all shrink-0 cursor-pointer ${
              exceptionsOnlyFilter 
                ? 'bg-amber-100 border-amber-300 text-amber-950 font-black dark:bg-amber-950/80 dark:border-amber-700 dark:text-amber-100 shadow-sm' 
                : (isDark ? 'bg-[#0b101e] border-slate-800 text-slate-300 hover:text-white' : 'bg-slate-100 border-slate-300 text-slate-800 hover:bg-slate-200 font-bold')
            }`}
            title="Filter table to show only exceptions (absent, restless/disruptive, incidents, support needed, or notes)"
          >
            <Filter size={13} className={exceptionsOnlyFilter ? 'text-amber-700 dark:text-amber-400' : 'text-slate-500'} />
            <span>Exceptions ({stats.exceptions})</span>
          </button>
        </div>
      </div>

      {/* ── COLLAPSIBLE CLASS ANALYTICS & PASTORAL TRENDS DASHBOARD ── */}
      {showClassAnalyticsSummary && (
        <div className={`mb-4 p-4 sm:p-5 rounded-2xl border shadow-sm transition-all animate-fadeIn no-print ${
          isDark ? 'bg-[#0b101e] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
        }`}>
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 flex items-center justify-center">
                <BarChart3 size={18} />
              </div>
              <div>
                <h3 className="text-sm font-bold">Class Analytics &amp; Pastoral Summary</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Live attendance rate, incident distribution, and interventions requiring follow-up</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowClassAnalyticsSummary(false)}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4 text-xs">
            {/* Attendance Rate */}
            <div className={`p-3.5 rounded-xl border ${isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
              <span className="text-[11px] font-semibold text-slate-500">Attendance Rate</span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-black text-emerald-500">{stats.presentRate}%</span>
                <span className="text-[11px] text-slate-400 font-medium">({stats.present}/{stats.total})</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 mt-2 overflow-hidden flex">
                <div style={{ width: `${stats.presentRate}%` }} className="bg-emerald-500 h-full" />
                <div style={{ width: `${stats.total > 0 ? (stats.late / stats.total) * 100 : 0}%` }} className="bg-amber-500 h-full" />
                <div style={{ width: `${stats.total > 0 ? (stats.absent / stats.total) * 100 : 0}%` }} className="bg-rose-500 h-full" />
              </div>
            </div>

            {/* Behaviour & Conduct */}
            <div className={`p-3.5 rounded-xl border ${isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
              <span className="text-[11px] font-semibold text-slate-500">Positive Behaviour</span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-black text-indigo-400">
                  {stats.total > 0 ? Math.round(((stats.excellent + stats.cooperative) / stats.total) * 100) : 0}%
                </span>
                <span className="text-[11px] text-slate-400 font-medium">{stats.excellent + stats.cooperative} Positive</span>
              </div>
              <div className="flex items-center gap-2 mt-2 text-[10px] text-slate-400 font-semibold">
                <span className="text-teal-400">{stats.excellent} Excellent</span>
                <span>•</span>
                <span className="text-indigo-400">{stats.cooperative} Cooperative</span>
              </div>
            </div>

            {/* Incidents & Severity */}
            <div className={`p-3.5 rounded-xl border ${isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
              <span className="text-[11px] font-semibold text-slate-500">Incidents Logged</span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className={`text-2xl font-black ${stats.incidents > 0 ? 'text-rose-500' : 'text-slate-400'}`}>{stats.incidents}</span>
                <span className="text-[11px] text-slate-400 font-medium">{stats.openFollowUps} need action</span>
              </div>
              <div className="flex items-center gap-1.5 mt-2">
                <button
                  type="button"
                  onClick={() => { setIncidentOnlyFilter(true); setShowClassAnalyticsSummary(false); }}
                  className="text-[10px] font-bold text-rose-500 hover:underline cursor-pointer"
                >
                  View reported incidents →
                </button>
              </div>
            </div>

            {/* Positive Recognitions */}
            <div className={`p-3.5 rounded-xl border ${isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
              <span className="text-[11px] font-semibold text-slate-500">Praise &amp; Stars</span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-black text-amber-500">⭐ {stats.totalPraisePoints}</span>
                <span className="text-[11px] text-slate-400 font-medium">{stats.praiseCount} learners</span>
              </div>
              <div className="flex items-center gap-2 mt-2 text-[10px] text-slate-400">
                <span className="text-amber-400 font-bold">{stats.starsOfTheWeek} Star of Week</span>
                <span>•</span>
                <span>{stats.goalsCount} with Goals</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── ROLL-CALL CLASSROOM STANDING VIEW (Single-Student Phone Focus) ── */}
      {viewMode === 'rollcall' && (
        <div className="max-w-md mx-auto w-full space-y-4 no-print pb-12 animate-fadeIn">
          {displayedEntries.length === 0 ? (
            <div className={`p-8 text-center rounded-2xl border ${isDark ? 'bg-[#0b101e] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'}`}>
              <Users size={32} className="mx-auto text-slate-400 mb-2" />
              <p className="text-sm font-bold">No learners match current filters</p>
            </div>
          ) : (() => {
            const safeIdx = Math.min(Math.max(0, rollCallIndex), displayedEntries.length - 1);
            const current = displayedEntries[safeIdx];
            const currentKey = current.studentId || current.id || `roll-${safeIdx}`;
            const initials = (current.learnerName || 'Learner')
              .split(' ')
              .filter(Boolean)
              .map(n => n[0])
              .slice(0, 2)
              .join('')
              .toUpperCase() || 'L';
            const flags = getLearnerFlags(current);

            const handleAdvance = (nextIdx: number) => {
              if (nextIdx >= 0 && nextIdx < displayedEntries.length) {
                setRollCallIndex(nextIdx);
              }
            };

            const handleRollCallAttendance = (att: ObservationAttendance) => {
              handleCellChange(currentKey, 'attendance', att);
              if (autoAdvanceRollCall && safeIdx < displayedEntries.length - 1) {
                setTimeout(() => {
                  setRollCallIndex(prev => Math.min(prev + 1, displayedEntries.length - 1));
                }, 280);
              }
            };

            return (
              <div className={`rounded-3xl border shadow-xl p-5 sm:p-6 transition-all ${
                isDark ? 'bg-[#0b101e] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
              }`}>
                {/* Stepper Header & Progress Bar */}
                <div className="mb-4">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-1.5">
                    <span className="flex items-center gap-1.5">
                      <Smartphone size={14} className="text-indigo-400" />
                      <span>Roll Call · {activeClassName}</span>
                    </span>
                    <span className="font-mono text-indigo-400 font-black">
                      {safeIdx + 1} of {displayedEntries.length}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all duration-300"
                      style={{ width: `${((safeIdx + 1) / displayedEntries.length) * 100}%` }}
                    />
                  </div>
                </div>

                {/* Learner Hero Card */}
                <div className="flex items-center gap-3.5 mb-5 pb-4 border-b border-slate-200 dark:border-slate-800">
                  <div className={`w-14 h-14 rounded-2xl flex items-center justify-center font-black text-xl shrink-0 shadow-md ${
                    current.gender === 'Female'
                      ? 'bg-fuchsia-500/20 text-fuchsia-600 dark:text-fuchsia-300 border border-fuchsia-500/30'
                      : 'bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30'
                  }`}>
                    {initials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-lg font-black tracking-tight truncate">{current.learnerName}</h2>
                      {current.recognitionBadge && current.recognitionBadge !== 'None' && (
                        <span className="text-xs px-2 py-0.5 rounded-full font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30">
                          {current.recognitionBadge}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                      <span className="font-mono">{current.learnerId}</span>
                      <span>•</span>
                      <span>{current.gender || 'Learner'}</span>
                      {current.praisePoints ? (
                        <>
                          <span>•</span>
                          <span className="font-bold text-amber-500">⭐ {current.praisePoints} pts</span>
                        </>
                      ) : null}
                    </div>

                    {/* Flags */}
                    {flags.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap mt-2">
                        {flags.map((f, fi) => (
                          <span
                            key={fi}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold border flex items-center gap-1 ${
                              f.type === 'danger'
                                ? 'bg-rose-500/10 text-rose-500 border-rose-500/30'
                                : f.type === 'warning'
                                ? 'bg-amber-500/10 text-amber-500 border-amber-500/30'
                                : f.type === 'success'
                                ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30'
                                : 'bg-blue-500/10 text-blue-500 border-blue-500/30'
                            }`}
                          >
                            <span>{f.icon}</span>
                            <span>{f.label}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Big Attendance Tap Targets (min 48px height) */}
                <div className="space-y-3.5 mb-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-400">1. Attendance Status</span>
                    <span className="text-[11px] font-semibold text-emerald-500">{current.attendance}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {ATTENDANCE_OPTIONS.map(att => {
                      const isSelected = current.attendance === att;
                      const colorMap = {
                        Present: isSelected ? 'bg-emerald-600 text-white border-emerald-500 shadow-lg shadow-emerald-600/30' : 'hover:border-emerald-500/50',
                        Late: isSelected ? 'bg-amber-600 text-white border-amber-500 shadow-lg shadow-amber-600/30' : 'hover:border-amber-500/50',
                        Absent: isSelected ? 'bg-rose-600 text-white border-rose-500 shadow-lg shadow-rose-600/30' : 'hover:border-rose-500/50',
                        Excused: isSelected ? 'bg-indigo-600 text-white border-indigo-500 shadow-lg shadow-indigo-600/30' : 'hover:border-indigo-500/50'
                      };
                      return (
                        <button
                          key={att}
                          type="button"
                          onClick={() => handleRollCallAttendance(att)}
                          className={`min-h-[50px] p-2.5 rounded-2xl border text-xs font-black transition-all active:scale-95 flex items-center justify-center gap-2 cursor-pointer ${
                            isSelected
                              ? colorMap[att]
                              : isDark
                              ? 'bg-slate-800/80 border-slate-700 text-slate-300'
                              : 'bg-slate-100 border-slate-200 text-slate-700'
                          }`}
                        >
                          <span>{att === 'Present' ? '✅' : att === 'Late' ? '⏱️' : att === 'Absent' ? '❌' : '📝'}</span>
                          <span>{att}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Participation Tap Targets */}
                <div className="space-y-2 mb-4">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">2. Participation</span>
                  <div className="grid grid-cols-3 gap-2">
                    {(['Active', 'Moderate', 'Needs Encouragement'] as ObservationParticipation[]).map(p => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => handleCellChange(currentKey, 'participation', p)}
                        className={`h-11 px-2 rounded-xl border text-[11px] font-bold transition-all active:scale-95 text-center cursor-pointer ${
                          current.participation === p
                            ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                            : isDark ? 'bg-slate-800/80 border-slate-700 text-slate-300' : 'bg-slate-100 border-slate-200 text-slate-700'
                        }`}
                      >
                        {p.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Behaviour Tap Targets */}
                <div className="space-y-2 mb-5">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">3. Behaviour &amp; Conduct</span>
                  <div className="grid grid-cols-3 gap-2">
                    {(['Excellent', 'Cooperative', 'Restless'] as ObservationBehaviour[]).map(b => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => handleCellChange(currentKey, 'behaviour', b)}
                        className={`h-11 px-2 rounded-xl border text-[11px] font-bold transition-all active:scale-95 text-center cursor-pointer ${
                          current.behaviour === b
                            ? b === 'Excellent'
                              ? 'bg-emerald-600 text-white border-emerald-500'
                              : b === 'Cooperative'
                              ? 'bg-teal-600 text-white border-teal-500'
                              : 'bg-amber-600 text-white border-amber-500'
                            : isDark ? 'bg-slate-800/80 border-slate-700 text-slate-300' : 'bg-slate-100 border-slate-200 text-slate-700'
                        }`}
                      >
                        {b}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quick Actions Row */}
                <div className="grid grid-cols-4 gap-2 pt-3 border-t border-slate-200 dark:border-slate-800 mb-5">
                  <button
                    type="button"
                    onClick={() => handleAddPraisePoint(currentKey)}
                    className="h-11 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-500 hover:bg-amber-500 hover:text-white font-bold text-xs flex flex-col items-center justify-center transition-all cursor-pointer"
                    title="Add Praise Star"
                  >
                    <span>⭐ +1</span>
                    <span className="text-[9px]">Praise</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openBadgeModal(current)}
                    className="h-11 rounded-xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-400 hover:bg-indigo-600 hover:text-white font-bold text-xs flex flex-col items-center justify-center transition-all cursor-pointer"
                    title="Award Star Badge"
                  >
                    <span>🏅 Award</span>
                    <span className="text-[9px]">Star</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openIncidentModal(current)}
                    className="h-11 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-500 hover:bg-rose-600 hover:text-white font-bold text-xs flex flex-col items-center justify-center transition-all cursor-pointer"
                    title="Report Incident"
                  >
                    <span>🚨 Log</span>
                    <span className="text-[9px]">Incident</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openContactModal(current)}
                    className="h-11 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-500 hover:bg-emerald-600 hover:text-white font-bold text-xs flex flex-col items-center justify-center transition-all cursor-pointer"
                    title="Message Parent"
                  >
                    <span>💬 Parent</span>
                    <span className="text-[9px]">WhatsApp</span>
                  </button>
                </div>

                {/* Bottom Navigation with Auto-Advance Toggle */}
                <div className="flex items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => handleAdvance(safeIdx - 1)}
                    disabled={safeIdx === 0}
                    className="px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <ChevronLeft size={16} />
                    <span>Previous</span>
                  </button>

                  <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={autoAdvanceRollCall}
                      onChange={e => setAutoAdvanceRollCall(e.target.checked)}
                      className="rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />
                    <span>Auto-advance</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => handleAdvance(safeIdx + 1)}
                    disabled={safeIdx === displayedEntries.length - 1}
                    className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black flex items-center gap-1.5 transition-all disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer shadow-md"
                  >
                    <span>Next</span>
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* Floating Undo Toast Notification */}
      {showUndoToast && undoState && (
        <div className="fixed bottom-20 sm:bottom-8 right-4 sm:right-8 z-50 p-3 rounded-2xl bg-slate-900/95 text-white border border-slate-700 shadow-2xl flex items-center gap-3 backdrop-blur-xl animate-fadeIn no-print">
          <div className="flex items-center gap-2">
            <Undo2 size={16} className="text-amber-400" />
            <span className="text-xs font-semibold">{undoState.actionLabel} applied</span>
          </div>
          <button
            type="button"
            onClick={handleUndo}
            className="px-2.5 py-1 rounded-lg text-xs font-black bg-amber-500 hover:bg-amber-400 text-slate-950 transition-all cursor-pointer shadow-xs"
          >
            Undo
          </button>
          <button
            type="button"
            onClick={() => setShowUndoToast(false)}
            className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* ── MOBILE / CARD OBSERVATION VIEW (Optimized for Smartphones & Tablets, Centered Two-Column on Desktop) ── */}
      <div className={`${viewMode === 'cards' ? 'block no-print' : 'hidden'} max-w-5xl mx-auto w-full space-y-3.5`}>
        {displayedEntries.length === 0 ? (
          <div className={`p-8 text-center rounded-2xl border ${isDark ? 'bg-[#0b101e] border-slate-800' : 'bg-white border-slate-200'}`}>
            <div className="w-14 h-14 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 flex items-center justify-center mx-auto mb-3.5 shadow-xs">
              <Users size={28} className="text-slate-300 dark:text-slate-600" />
            </div>
            <h3 className="text-base font-semibold text-slate-800 dark:text-slate-100">
              {entries.length === 0 
                ? `No learners in ${activeClassName} yet` 
                : 'No learners match your search or filter'}
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto mt-1 leading-relaxed">
              {entries.length === 0
                ? 'Add learners to start recording daily attendance, progress, and pastoral notes.'
                : 'Try adjusting your search query or incident filter.'}
            </p>
            {entries.length === 0 ? (
              <button
                type="button"
                onClick={handleAddNewRow}
                className="mt-4 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white transition-all shadow-sm inline-flex items-center gap-1.5"
              >
                <Plus size={14} />
                <span>+ Add First Learner</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => { setFilterQuery(''); setIncidentOnlyFilter(false); }}
                className="mt-3 px-3 py-1.5 rounded-lg text-xs font-bold text-indigo-600 hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {displayedEntries.map((row, idx) => {
            const rowKey = row.studentId || row.id || `row-${idx}`;
            const isExpanded = expandedCardIds.has(rowKey);
            const hasIncident = row.incident && row.incident !== 'None';
            const initials = (row.learnerName || 'Learner')
              .split(' ')
              .filter(Boolean)
              .map(n => n[0])
              .slice(0, 2)
              .join('')
              .toUpperCase() || 'L';

            return (
              <div
                key={rowKey}
                className={`rounded-xl sm:rounded-2xl border transition-all duration-150 relative overflow-hidden shadow-sm ${
                  isExpanded ? 'col-span-full' : ''
                } ${
                  hasIncident
                    ? (isDark ? 'bg-rose-950/20 border-rose-500/40 shadow-rose-950/10' : 'bg-rose-50/90 border-rose-200 shadow-rose-100')
                    : (isDark ? 'bg-[#0d1424] border-slate-800 hover:border-slate-700' : 'bg-white border-slate-200 hover:border-slate-300')
                }`}
              >
                {/* ── Tight List-Item Row (Default State) ── */}
                <div
                  onClick={() => toggleExpandCard(rowKey)}
                  className={`p-3 sm:p-3.5 flex items-center justify-between gap-2.5 sm:gap-4 cursor-pointer select-none transition-colors ${
                    isExpanded 
                      ? (isDark ? 'bg-slate-800/40 border-b border-slate-800' : 'bg-slate-50 border-b border-slate-200/80')
                      : (isDark ? 'hover:bg-slate-800/20' : 'hover:bg-slate-50/80')
                  }`}
                >
                  {/* Left: Avatar, Name, and High-Contrast Subtitle (Male • ID: 5-405) */}
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                    <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center font-black text-xs sm:text-sm shrink-0 shadow-sm ${
                      row.gender === 'Female'
                        ? 'bg-fuchsia-500/20 text-fuchsia-600 dark:text-fuchsia-300 border border-fuchsia-500/30'
                        : 'bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30'
                    }`}>
                      {initials}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                        <span className={`font-black text-xs sm:text-sm whitespace-nowrap overflow-visible ${isDark ? 'text-white' : 'text-slate-900'}`}>
                          {row.learnerName}
                        </span>
                        {hasIncident && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-rose-600 text-white shrink-0 shadow-xs">
                            <AlertTriangle size={10} />
                            <span>{row.incident}</span>
                          </span>
                        )}
                        {/* Auto-flags indicators */}
                        {getLearnerFlags(row).map(flag => (
                          <span
                            key={flag.label}
                            title={flag.tooltip}
                            className={`inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full text-[9px] font-black ${
                              flag.type === 'danger'
                                ? 'bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/30'
                                : flag.type === 'warning'
                                ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                                : flag.type === 'success'
                                ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                                : 'bg-blue-500/20 text-blue-700 dark:text-blue-300 border border-blue-500/30'
                            }`}
                          >
                            <span>{flag.icon}</span>
                            <span className="truncate max-w-[70px]">{flag.label}</span>
                          </span>
                        ))}
                      </div>

                      {/* High-Contrast Secondary Metadata & Trend indicator */}
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 mt-0.5 flex-wrap">
                        <span>{row.gender || 'Learner'}</span>
                        {row.learnerId && (
                          <>
                            <span className="text-slate-400">•</span>
                            <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400">ID: {row.learnerId}</span>
                          </>
                        )}
                        {/* Praise points pill */}
                        {row.praisePoints && row.praisePoints > 0 ? (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-black text-amber-500 bg-amber-500/10 px-1.5 py-0.2 rounded-full border border-amber-500/20">
                            ⭐ {row.praisePoints}
                          </span>
                        ) : null}
                        {/* Recognition badge */}
                        {row.recognitionBadge && row.recognitionBadge !== 'None' ? (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-indigo-400 bg-indigo-500/10 px-1.5 py-0.2 rounded-full border border-indigo-500/20">
                            🏅 {row.recognitionBadge}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {/* Right: Attendance Pill, Mood Badge, Quick Note Button, History, Expand Chevron */}
                  <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                    {/* 1. Attendance Pill (Click to cycle attendance directly) */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const nextIdx = (ATTENDANCE_OPTIONS.indexOf(row.attendance) + 1) % ATTENDANCE_OPTIONS.length;
                        handleCellChange(rowKey, 'attendance', ATTENDANCE_OPTIONS[nextIdx]);
                      }}
                      className={`px-2.5 py-1 rounded-full text-xs font-bold border transition-all active:scale-95 shadow-xs flex items-center gap-1.5 ${
                        row.attendance === 'Present'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800'
                          : row.attendance === 'Absent'
                          ? 'bg-rose-50 text-rose-800 border-rose-300 hover:bg-rose-100 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800'
                          : row.attendance === 'Late'
                          ? 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800'
                          : 'bg-blue-50 text-blue-900 border-blue-300 hover:bg-blue-100 dark:bg-blue-950/70 dark:text-blue-300 dark:border-blue-800'
                      }`}
                      title={`Attendance: ${row.attendance} (Click to toggle)`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${
                        row.attendance === 'Present' ? 'bg-emerald-600' :
                        row.attendance === 'Absent' ? 'bg-rose-600' :
                        row.attendance === 'Late' ? 'bg-amber-600' : 'bg-blue-600'
                      }`} />
                      <span>{row.attendance}</span>
                    </button>

                    {/* 2. Mood / Behaviour Badge */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const nextIdx = (BEHAVIOUR_OPTIONS.indexOf(row.behaviour) + 1) % BEHAVIOUR_OPTIONS.length;
                        handleCellChange(rowKey, 'behaviour', BEHAVIOUR_OPTIONS[nextIdx]);
                      }}
                      className={`hidden xl:inline-flex items-center px-2 py-1 rounded-lg text-xs font-semibold border transition-all active:scale-95 ${
                        row.behaviour === 'Excellent' || row.behaviour === 'Cooperative'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                          : row.behaviour === 'Disruptive' || row.behaviour === 'Aggressive'
                          ? 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800'
                          : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800'
                      }`}
                      title={`Behaviour: ${row.behaviour} (Click to cycle)`}
                    >
                      {row.behaviour === 'Excellent' ? '★ Excellent' : row.behaviour}
                    </button>

                    {/* 3. Quick Note Button */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!isExpanded) toggleExpandCard(rowKey);
                      }}
                      className={`px-2 py-1 rounded-lg text-xs font-semibold border transition-all flex items-center gap-1 active:scale-95 ${
                        row.teacherComment?.trim()
                          ? 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100 dark:bg-indigo-950/70 dark:text-indigo-300 dark:border-indigo-800 font-bold'
                          : 'bg-slate-100 text-slate-700 hover:text-indigo-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700 border-slate-200'
                      }`}
                      title={row.teacherComment?.trim() ? `Note: "${row.teacherComment}"` : 'Add note'}
                    >
                      {row.teacherComment?.trim() ? (
                        <>
                          <FileText size={12} className="text-indigo-600 dark:text-indigo-400" />
                          <span className="hidden sm:inline truncate max-w-[100px]">{row.teacherComment}</span>
                          <span className="sm:hidden">Note</span>
                        </>
                      ) : (
                        <>
                          <Plus size={12} />
                          <span>Note</span>
                        </>
                      )}
                    </button>

                    {/* 4. Student History Drawer Button */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openStudentHistory(row.studentId, row.learnerName);
                      }}
                      className="p-1.5 rounded-lg text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 dark:text-slate-400 dark:hover:text-indigo-300 dark:hover:bg-indigo-950/50 transition-colors"
                      title="View Student History"
                    >
                      <History size={15} />
                    </button>

                    {/* 5. Expand / Collapse Chevron */}
                    <div className={`p-1 rounded-md text-slate-500 dark:text-slate-400 transition-transform duration-200 ${isExpanded ? 'rotate-180 text-indigo-600 dark:text-indigo-400' : ''}`}>
                      <ChevronDown size={18} />
                    </div>
                  </div>
                </div>

                {/* ── Expanded Detailed Form (Visible only when clicked/expanded) ── */}
                {isExpanded && (
                  <div className="p-3.5 sm:p-4 space-y-3.5 bg-slate-50/40 dark:bg-slate-900/20">
                    {/* Quick Attendance Selector (4 Big Finger-Friendly Chips) */}
                    <div>
                      <label className={`block text-[10px] font-black uppercase tracking-wider mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        Attendance Status
                      </label>
                      <div className="grid grid-cols-4 gap-1.5">
                        {ATTENDANCE_OPTIONS.map(att => {
                          const isSelected = row.attendance === att;
                          let activeStyle = '';
                          if (isSelected) {
                            if (att === 'Present') activeStyle = 'bg-emerald-600 text-white font-black shadow-md shadow-emerald-900/30';
                            else if (att === 'Absent') activeStyle = 'bg-rose-600 text-white font-black shadow-md shadow-rose-900/30';
                            else if (att === 'Late') activeStyle = 'bg-amber-600 text-white font-black shadow-md shadow-amber-900/30';
                            else activeStyle = 'bg-blue-600 text-white font-black shadow-md shadow-blue-900/30';
                          } else {
                            activeStyle = isDark
                              ? 'bg-[#090d18] border border-slate-800 text-slate-300 hover:text-white'
                              : 'bg-slate-100 border border-slate-200 text-slate-700 hover:text-black';
                          }

                          return (
                            <button
                              key={att}
                              type="button"
                              onClick={() => handleCellChange(rowKey, 'attendance', att)}
                              className={`py-2 px-1 text-center rounded-xl text-xs font-bold transition-all active:scale-95 ${activeStyle}`}
                            >
                              {att}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Behaviour Quick Chips (1-tap selection) */}
                    <div>
                      <label className={`block text-[10px] font-black uppercase tracking-wider mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        Observed Behaviour
                      </label>
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5 scrollbar-thin">
                        {BEHAVIOUR_OPTIONS.map(beh => {
                          const isSelected = row.behaviour === beh;
                          const isPositive = beh === 'Excellent' || beh === 'Cooperative';
                          const isNegative = beh === 'Disruptive' || beh === 'Aggressive';

                          let chipClass = '';
                          if (isSelected) {
                            if (isPositive) chipClass = 'bg-emerald-100/90 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-950 dark:text-emerald-100 font-black';
                            else if (isNegative) chipClass = 'bg-rose-100/90 dark:bg-rose-950/60 border-rose-300 dark:border-rose-700 text-rose-950 dark:text-rose-100 font-black';
                            else chipClass = 'bg-amber-100/90 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-950 dark:text-amber-100 font-black';
                          } else {
                            chipClass = isDark ? 'bg-slate-900/60 border-slate-800 text-slate-300' : 'bg-slate-100 border-slate-200 text-slate-700';
                          }

                          return (
                            <button
                              key={beh}
                              type="button"
                              onClick={() => handleCellChange(rowKey, 'behaviour', beh)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border transition-all shrink-0 active:scale-95 ${chipClass}`}
                            >
                              {beh === 'Excellent' ? '★ Excellent' : beh}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 2-Column: Participation & Academic Progress */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className={`block text-[10px] font-black uppercase tracking-wider mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                          Class Participation
                        </label>
                        <select
                          value={row.participation}
                          onChange={e => handleCellChange(rowKey, 'participation', e.target.value as ObservationParticipation)}
                          className={`w-full text-xs font-bold px-3 py-2 rounded-xl border outline-none ${isDark ? 'bg-[#090d18] border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'}`}
                        >
                          {PARTICIPATION_OPTIONS.map(p => (
                            <option key={p} value={p}>{p}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className={`block text-[10px] font-black uppercase tracking-wider mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                          Academic Progress
                        </label>
                        <select
                          value={row.academicProgress}
                          onChange={e => handleCellChange(rowKey, 'academicProgress', e.target.value as ObservationAcademicProgress)}
                          className={`w-full text-xs font-bold px-3 py-2 rounded-xl border outline-none ${isDark ? 'bg-[#090d18] border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'}`}
                        >
                          {ACADEMIC_OPTIONS.map(a => (
                            <option key={a} value={a}>{a}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Incident Escalation Box */}
                    <div>
                      {hasIncident ? (
                        <div className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                          isDark ? 'bg-rose-950/40 border-rose-500/40 text-rose-200' : 'bg-rose-50 border-rose-200 text-rose-900'
                        }`}>
                          <div className="flex items-start gap-2">
                            <AlertTriangle size={16} className="text-rose-400 shrink-0 mt-0.5 animate-pulse" />
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-black text-xs">Flagged Incident: {row.incident}</span>
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-rose-600 text-white">
                                  {row.severity || 'Medium'}
                                </span>
                              </div>
                              <p className="text-[11px] opacity-80 mt-0.5">
                                Intervention: <strong>{row.intervention || 'Referred to Headteacher'}</strong>
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => openIncidentModal(row)}
                            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600 text-white hover:bg-rose-500 self-start sm:self-center transition-all shrink-0 active:scale-95"
                          >
                            Edit Incident Details
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openIncidentModal(row)}
                          className={`w-full py-2 px-3 rounded-xl border border-dashed flex items-center justify-center gap-2 text-xs font-bold transition-all active:scale-95 ${
                            isDark
                              ? 'border-slate-800 hover:border-rose-500/50 text-slate-300 hover:text-rose-400 bg-slate-900/30'
                              : 'border-slate-300 hover:border-rose-400 text-slate-700 hover:text-rose-600 bg-slate-50'
                          }`}
                        >
                          <AlertTriangle size={14} className="text-rose-500" />
                          <span>Report Behaviour Incident / Escalation</span>
                        </button>
                      )}
                    </div>

                    {/* Teacher Comment */}
                    <div>
                      <label className={`block text-[10px] font-black uppercase tracking-wider mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        Teacher Note / Anecdotal Observation
                      </label>
                      <textarea
                        rows={2}
                        value={row.teacherComment || ''}
                        onChange={e => handleCellChange(rowKey, 'teacherComment', e.target.value)}
                        placeholder="e.g. Played cooperatively, shared crayons during circle time..."
                        className={`w-full text-xs px-3 py-2 rounded-xl border outline-none transition-all placeholder:text-slate-500 dark:placeholder:text-slate-400 resize-none ${
                          isDark ? 'bg-[#090d18] border-slate-800 text-slate-200 focus:border-indigo-500' : 'bg-white border-slate-300 text-slate-800 focus:border-indigo-500'
                        }`}
                      />
                    </div>

                    {/* Positive Reinforcement & Communication Bar */}
                    <div className="grid grid-cols-4 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => handleAddPraisePoint(rowKey)}
                        className="py-2 px-1 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-500 hover:bg-amber-500 hover:text-white font-bold text-xs flex flex-col items-center justify-center transition-all cursor-pointer"
                        title="Add +1 Praise Point"
                      >
                        <span className="text-xs">⭐ +1</span>
                        <span className="text-[9px] font-semibold">Praise ({row.praisePoints || 0})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openBadgeModal(row)}
                        className="py-2 px-1 rounded-xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-400 hover:bg-indigo-600 hover:text-white font-bold text-xs flex flex-col items-center justify-center transition-all cursor-pointer"
                        title="Award Star Badge"
                      >
                        <span className="text-xs">🏅 Award</span>
                        <span className="text-[9px] font-semibold truncate max-w-full">{row.recognitionBadge && row.recognitionBadge !== 'None' ? 'Badge' : 'Star'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openGoalModal(row)}
                        className="py-2 px-1 rounded-xl border border-blue-500/30 bg-blue-500/10 text-blue-500 hover:bg-blue-600 hover:text-white font-bold text-xs flex flex-col items-center justify-center transition-all cursor-pointer"
                        title="Set or Track Learner Goal"
                      >
                        <span className="text-xs">🎯 Goal</span>
                        <span className="text-[9px] font-semibold truncate max-w-full">{row.learnerGoal ? 'Active' : 'Set'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openContactModal(row)}
                        className="py-2 px-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-500 hover:bg-emerald-600 hover:text-white font-bold text-xs flex flex-col items-center justify-center transition-all cursor-pointer"
                        title="Contact Parent on WhatsApp / Log Outreach"
                      >
                        <span className="text-xs">💬 Parent</span>
                        <span className="text-[9px] font-semibold">WhatsApp</span>
                      </button>
                    </div>

                    {/* Card Footer: Follow-up & Parent Engagement Drawer */}
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                      <div>
                        <span className={`block text-[10px] font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Parent Contact</span>
                        <select
                          value={row.parentEngagement}
                          onChange={e => handleCellChange(rowKey, 'parentEngagement', e.target.value as ObservationParentEngagement)}
                          className={`w-full text-[11px] font-bold mt-0.5 py-1 px-1.5 rounded-lg border outline-none ${isDark ? 'bg-[#090d18] border-slate-800 text-slate-300' : 'bg-white border-slate-300 text-slate-700'}`}
                        >
                          {PARENT_ENGAGEMENT_OPTIONS.map(pe => (
                            <option key={pe} value={pe}>{pe}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <span className={`block text-[10px] font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Follow-up Action</span>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          {(['No', 'Yes'] as ObservationFollowUp[]).map(fu => {
                            const isSelected = row.followUp === fu;
                            return (
                              <button
                                key={fu}
                                type="button"
                                onClick={() => handleCellChange(rowKey, 'followUp', fu)}
                                className={`flex-1 py-1 rounded-lg text-xs font-bold border transition-all ${
                                  isSelected
                                    ? (fu === 'Yes' 
                                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs' 
                                        : 'bg-indigo-600 text-white border-indigo-600 shadow-xs')
                                    : (isDark 
                                        ? 'bg-slate-900 border border-slate-700 text-slate-300 hover:bg-slate-800' 
                                        : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50')
                                }`}
                              >
                                {fu}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        )}
      </div>

      {/* ── ALL-DEFAULTS REVIEW BANNER (Replaces noisy per-row badges) ── */}
      {!hasSavedToRecords && touchedRowIds.size === 0 && entries.length > 0 && (
        <div className="mb-3.5 p-3 sm:p-3.5 rounded-xl border border-amber-300/80 dark:border-amber-800/80 bg-amber-50/90 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs animate-fadeIn">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-400 shrink-0">
              <AlertCircle size={16} />
            </div>
            <div className="text-xs">
              <span className="font-bold">All {entries.length} learners are on initial default values.</span>
              <span className="ml-1 text-amber-800 dark:text-amber-300">Review attendance and behaviour before saving to school records.</span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                const allKeys = new Set(entries.map((e, idx) => e.studentId || e.id || `row-${idx}`));
                setTouchedRowIds(allKeys);
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white transition-all shadow-xs cursor-pointer active:scale-95"
            >
              Confirm All as Reviewed
            </button>
          </div>
        </div>
      )}

      {/* ── SPREADSHEET / OBSERVATION TABLE ── */}
      <div className={`${viewMode === 'table' ? 'flex flex-col' : 'hidden print:block'} rounded-2xl border shadow-sm ${isDark ? 'bg-[#0a0f1d] border-slate-800' : 'bg-white border-slate-200'}`}>
        <div className={`flex-1 flex flex-col justify-between max-h-[calc(100vh-270px)] min-h-[460px] overflow-auto custom-scrollbar relative pb-5`}>
          <table className={`w-full text-left border-collapse text-xs min-w-[1880px] ${entries.length === 0 ? 'table-fixed' : ''}`}>
            {/* Category Groups Header Row - Shown in print for official inspection, hidden on screen for clean modern spreadsheet UX */}
            <thead className="sticky top-0 z-30 shadow-xs">
              <tr className={`hidden print:table-row text-[10px] font-semibold uppercase tracking-wider text-center border-b ${isDark ? 'bg-[#0f172a] text-slate-300 border-slate-800' : 'bg-slate-100 text-slate-800 border-slate-300'}`}>
                <th colSpan={3} className="py-2.5 px-3 border-r border-slate-700/50">
                  Class Roster
                </th>
                <th colSpan={1} className="py-2.5 px-3 border-r border-slate-700/50">
                  Attendance
                </th>
                <th colSpan={1} className="py-2.5 px-3 border-r border-slate-700/50">
                  Participation
                </th>
                <th colSpan={1} className="py-2.5 px-3 border-r border-slate-700/50">
                  Behaviour
                </th>
                <th colSpan={1} className="py-2.5 px-3 border-r border-slate-700/50">
                  Academic Progress
                </th>
                <th colSpan={1} className="py-2.5 px-3 border-r border-slate-700/50 bg-rose-500/10 text-rose-950 dark:text-rose-300 font-semibold">
                  Incident
                </th>
                <th colSpan={1} className="py-2.5 px-3 border-r border-slate-700/50">
                  Intervention
                </th>
                <th colSpan={1} className="py-2.5 px-3 border-r border-slate-700/50">
                  Parent Contact
                </th>
                <th colSpan={4} className="py-2.5 px-3">
                  Follow-Up / Notes
                </th>
              </tr>

              {/* Column Names: Sticky header row with column bulk action dropdowns */}
              <tr className={`text-xs font-bold border-b select-none ${isDark ? 'bg-[#0c1427] text-slate-200 border-slate-800' : 'bg-slate-100 text-slate-800 border-slate-300'}`}>
                <th className="hidden print:table-cell py-3 px-3 whitespace-nowrap">Date</th>

                {/* Master Selection + Roll Call # + Learner Name & ID - FROZEN at top-left intersection */}
                <th className={`py-3 px-3 whitespace-nowrap w-72 min-w-[260px] sticky top-0 left-0 z-40 border-r border-slate-300 dark:border-slate-800 shadow-[4px_0_10px_-3px_rgba(0,0,0,0.08)] ${isDark ? 'bg-[#0c1427] text-slate-200' : 'bg-slate-100 text-slate-900'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleToggleSelectAll}
                        title={selectedRowKeys.size === displayedEntries.length && displayedEntries.length > 0 ? "Deselect all rows" : "Select all rows for batch action"}
                        className="text-slate-400 hover:text-indigo-500 cursor-pointer transition-colors p-0.5 rounded"
                      >
                        {selectedRowKeys.size > 0 && selectedRowKeys.size === displayedEntries.length ? (
                          <CheckSquare size={15} className="text-indigo-500" />
                        ) : selectedRowKeys.size > 0 ? (
                          <div className="w-3.5 h-3.5 rounded bg-indigo-500 flex items-center justify-center text-white text-[9px] font-bold">−</div>
                        ) : (
                          <Square size={15} />
                        )}
                      </button>
                      <span className="font-mono text-[11px] text-slate-400 font-bold" title="Roll-call sequence number">#</span>
                      <span className="font-bold">Learner Name & ID</span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400">({displayedEntries.length})</span>
                  </div>
                </th>

                {/* Gender */}
                <th className="py-3 px-3 whitespace-nowrap w-28 min-w-[95px]">Gender</th>

                {/* Attendance with Bulk Action */}
                <th className="py-3 px-3 whitespace-nowrap w-36 min-w-[130px]">
                  <div className="flex items-center justify-between gap-1">
                    <span>Attendance</span>
                    <select
                      aria-label="Bulk set attendance"
                      defaultValue=""
                      onChange={e => {
                        if (e.target.value) handleColumnBulkSet('attendance', e.target.value as any, 'Attendance');
                        e.target.value = '';
                      }}
                      className={`text-[10px] font-semibold py-0.5 px-1 rounded border outline-none cursor-pointer ${
                        isDark ? 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white' : 'bg-white border-slate-300 text-slate-700 hover:text-slate-900'
                      }`}
                      title="Quick bulk set attendance for all learners"
                    >
                      <option value="" disabled>Bulk...</option>
                      <option value="Present">All Present</option>
                      <option value="Absent">All Absent</option>
                      <option value="Late">All Late</option>
                      <option value="Excused">All Excused</option>
                    </select>
                  </div>
                </th>

                {/* Participation with Bulk Action */}
                <th className="py-3 px-3 whitespace-nowrap w-36 min-w-[130px]">
                  <div className="flex items-center justify-between gap-1">
                    <span>Participation</span>
                    <select
                      aria-label="Bulk set participation"
                      defaultValue=""
                      onChange={e => {
                        if (e.target.value) handleColumnBulkSet('participation', e.target.value as any, 'Participation');
                        e.target.value = '';
                      }}
                      className={`text-[10px] font-semibold py-0.5 px-1 rounded border outline-none cursor-pointer ${
                        isDark ? 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white' : 'bg-white border-slate-300 text-slate-700 hover:text-slate-900'
                      }`}
                      title="Quick bulk set participation for all learners"
                    >
                      <option value="" disabled>Bulk...</option>
                      <option value="Active">All Active</option>
                      <option value="Moderate">All Moderate</option>
                    </select>
                  </div>
                </th>

                {/* Behaviour with Bulk Action */}
                <th className="py-3 px-3 whitespace-nowrap w-36 min-w-[130px]">
                  <div className="flex items-center justify-between gap-1">
                    <span>Behaviour</span>
                    <select
                      aria-label="Bulk set behaviour"
                      defaultValue=""
                      onChange={e => {
                        if (e.target.value) handleColumnBulkSet('behaviour', e.target.value as any, 'Behaviour');
                        e.target.value = '';
                      }}
                      className={`text-[10px] font-semibold py-0.5 px-1 rounded border outline-none cursor-pointer ${
                        isDark ? 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white' : 'bg-white border-slate-300 text-slate-700 hover:text-slate-900'
                      }`}
                      title="Quick bulk set behaviour for all learners"
                    >
                      <option value="" disabled>Bulk...</option>
                      <option value="Cooperative">All Cooperative</option>
                      <option value="Excellent">All Excellent</option>
                    </select>
                  </div>
                </th>

                {/* Academic Progress with Bulk Action */}
                <th className="py-3 px-3 whitespace-nowrap w-48 min-w-[175px]">
                  <div className="flex items-center justify-between gap-1">
                    <span>Academic Progress</span>
                    <select
                      aria-label="Bulk set academic progress"
                      defaultValue=""
                      onChange={e => {
                        if (e.target.value) handleColumnBulkSet('academicProgress', e.target.value as any, 'Academic Progress');
                        e.target.value = '';
                      }}
                      className={`text-[10px] font-semibold py-0.5 px-1 rounded border outline-none cursor-pointer ${
                        isDark ? 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white' : 'bg-white border-slate-300 text-slate-700 hover:text-slate-900'
                      }`}
                      title="Quick bulk set academic progress for all learners"
                    >
                      <option value="" disabled>Bulk...</option>
                      <option value="Meeting Expectations">All Meeting</option>
                      <option value="Exceeding">All Exceeding</option>
                    </select>
                  </div>
                </th>

                {/* Incident (High Consequence) */}
                <th className="py-3 px-3 whitespace-nowrap w-36 min-w-[135px] text-rose-600 dark:text-rose-400 font-bold">
                  Incident
                </th>

                {/* Intervention */}
                <th className="py-3 px-3 whitespace-nowrap w-40 min-w-[150px]">
                  Intervention
                </th>

                {/* Parent Contact */}
                <th className="py-3 px-3 whitespace-nowrap w-44 min-w-[165px]">
                  Parent Contact
                </th>

                {/* Observation Note */}
                <th className="py-3 px-3 whitespace-nowrap w-60 min-w-[220px]">
                  Observation Note
                </th>

                {/* Follow-up */}
                <th className="py-3 px-3 whitespace-nowrap w-28 min-w-[105px]">
                  Follow-up
                </th>

                {/* Status */}
                <th className="py-3 px-3 whitespace-nowrap w-32 min-w-[115px]">
                  Status
                </th>

                {/* Actions */}
                <th className="py-3 px-3 text-center no-print whitespace-nowrap w-32 min-w-[125px]">
                  Actions
                </th>
              </tr>
            </thead>

            {/* Table Rows with Zebra Striping and Noise-Reduced Cells */}
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60">
              {displayedEntries.length === 0 ? (
                <tr>
                  <td colSpan={13} className="col-span-full p-0 border-none">
                    <div className="min-h-[360px] flex flex-col items-center justify-center text-center p-8">
                      <div className="w-14 h-14 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 flex items-center justify-center mb-3.5 shadow-xs">
                        <Users size={28} className="text-slate-300 dark:text-slate-600" />
                      </div>
                      <h3 className="text-base font-semibold text-slate-800 dark:text-slate-100">
                        {entries.length === 0 
                          ? `No learners in ${activeClassName} yet` 
                          : 'No learners match your search or filter'}
                      </h3>
                      <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mt-1 leading-relaxed">
                        {entries.length === 0
                          ? 'Add learners to start recording daily attendance, progress, and pastoral notes.'
                          : 'Try adjusting your search query, incident filter, or exceptions filter.'}
                      </p>
                      {entries.length === 0 ? (
                        <button
                          type="button"
                          onClick={handleAddNewRow}
                          className="mt-4 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white transition-all shadow-sm inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus size={14} />
                          <span>+ Add First Learner</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => { setFilterQuery(''); setIncidentOnlyFilter(false); setExceptionsOnlyFilter(false); }}
                          className="mt-3 px-3 py-1.5 rounded-lg text-xs font-bold text-indigo-600 hover:underline cursor-pointer"
                        >
                          Clear all filters
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                displayedEntries.map((row, idx) => {
                  const hasIncident = row.incident && row.incident !== 'None';
                  const rowKey = row.studentId || row.id || `row-${idx}`;
                  const isTouched = touchedRowIds.has(row.studentId || row.id || '');

                  // Zebra striping background for row scannability
                  const zebraBg = idx % 2 === 1 
                    ? (isDark ? 'bg-slate-900/40' : 'bg-slate-50/70') 
                    : (isDark ? 'bg-[#0a0f1d]' : 'bg-white');

                  const rowBg = hasIncident 
                    ? (isDark ? 'bg-rose-950/20' : 'bg-rose-50/80') 
                    : zebraBg;

                  const stickyBg = hasIncident
                    ? (isDark ? 'bg-[#1b0d18]' : 'bg-rose-50/90')
                    : zebraBg;

                  return (
                    <React.Fragment key={rowKey}>
                      <tr
                        className={`transition-colors hover:bg-indigo-50/70 dark:hover:bg-indigo-950/30 ${rowBg}`}
                      >
                      {/* Date - hidden on screen, preserved for print */}
                      <td className="hidden print:table-cell py-3 px-3.5 whitespace-nowrap font-mono text-[11px] text-slate-700 dark:text-slate-400 align-middle">
                        {row.date || selectedDate}
                      </td>

                      {/* Learner Name & ID - FROZEN Sticky Column with checkbox, roll number, expansion toggle, and quick note */}
                      <td className={`py-2 px-3 whitespace-normal w-72 min-w-[260px] sticky left-0 z-20 border-r border-slate-200 dark:border-slate-800 shadow-[4px_0_10px_-3px_rgba(0,0,0,0.08)] align-middle ${stickyBg}`}>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            {/* Row selection checkbox */}
                            <button
                              type="button"
                              onClick={() => handleToggleRowSelect(rowKey)}
                              className="text-slate-400 hover:text-indigo-500 cursor-pointer transition-colors shrink-0 p-0.5"
                              title={selectedRowKeys.has(rowKey) ? "Deselect learner" : "Select learner for batch action"}
                            >
                              {selectedRowKeys.has(rowKey) ? (
                                <CheckSquare size={15} className="text-indigo-500" />
                              ) : (
                                <Square size={15} />
                              )}
                            </button>

                            {/* Roll Call Sequence Number # */}
                            <span className="font-mono text-[10px] font-semibold text-slate-400 w-5 shrink-0 text-right">
                              {idx + 1}
                            </span>

                            {/* Expand toggle chevron */}
                            <button
                              type="button"
                              onClick={() => setExpandedRowKey(prev => prev === rowKey ? null : rowKey)}
                              className={`p-0.5 rounded text-slate-400 hover:text-indigo-500 transition-transform cursor-pointer shrink-0 ${expandedRowKey === rowKey ? 'rotate-90 text-indigo-500' : ''}`}
                              title={expandedRowKey === rowKey ? "Collapse student drawer" : "Expand student pastoral profile & communication"}
                            >
                              <ChevronRight size={14} />
                            </button>

                            {/* Status dot + Student Name + ID + Flags & Sparkline */}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-bold text-xs text-slate-900 dark:text-slate-100 break-words leading-tight" title={row.learnerName}>
                                  {row.learnerName}
                                </span>
                                {isTouched && (
                                  <span title="Observed and modified by teacher" className="text-[9px] px-1.5 py-0.5 rounded font-bold bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20 shrink-0">
                                    • Edited
                                  </span>
                                )}
                                {/* Auto-Flags */}
                                {getLearnerFlags(row).map(flag => (
                                  <span
                                    key={flag.label}
                                    title={flag.tooltip}
                                    className={`text-[9px] px-1.5 py-0.2 rounded-full font-bold inline-flex items-center gap-0.5 ${
                                      flag.type === 'danger'
                                        ? 'bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/30'
                                        : flag.type === 'warning'
                                        ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                                        : flag.type === 'success'
                                        ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                                        : 'bg-blue-500/20 text-blue-700 dark:text-blue-300 border border-blue-500/30'
                                    }`}
                                  >
                                    <span>{flag.icon}</span>
                                    <span className="truncate max-w-[75px]">{flag.label}</span>
                                  </span>
                                ))}
                              </div>

                              <div className="flex items-center gap-1.5 mt-1 text-[11px] text-slate-500 dark:text-slate-400 flex-wrap">
                                <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400" title={`Full Learner ID: ${row.learnerId}`}>
                                  {row.learnerId}
                                </span>
                                <span className="text-slate-300 dark:text-slate-700">•</span>
                                
                                {/* 5-session inline sparkline trend */}
                                <div
                                  className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60"
                                  title={`Attendance & Conduct Trend: Current ${row.attendance}, ${row.behaviour}`}
                                >
                                  <span className={`w-1.5 h-1.5 rounded-full ${row.attendance === 'Present' ? 'bg-emerald-500' : row.attendance === 'Late' ? 'bg-amber-500' : 'bg-rose-500'}`} />
                                  <span className={`w-1.5 h-1.5 rounded-full ${row.behaviour === 'Excellent' ? 'bg-teal-400' : row.behaviour === 'Cooperative' ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500/40" />
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500/60" />
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                </div>

                                {/* Praise points +1 quick button */}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleAddPraisePoint(rowKey);
                                  }}
                                  className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-black bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500 hover:text-white transition-all cursor-pointer"
                                  title="Award +1 Praise Point"
                                >
                                  <span>⭐ {row.praisePoints || 0}</span>
                                  <span className="text-[8px]">+</span>
                                </button>

                                {/* Awarded Recognition Badge */}
                                {row.recognitionBadge && row.recognitionBadge !== 'None' && (
                                  <span
                                    onClick={() => openBadgeModal(row)}
                                    className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full text-[9px] font-black bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 cursor-pointer"
                                    title="Recognition badge awarded (click to change)"
                                  >
                                    <span>🏅</span>
                                    <span className="truncate max-w-[70px]">{row.recognitionBadge}</span>
                                  </span>
                                )}

                                {/* Learner Goal Chip */}
                                {row.learnerGoal && (
                                  <span
                                    onClick={() => openGoalModal(row)}
                                    className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[9px] font-semibold bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20 cursor-pointer"
                                    title={`Goal: "${row.learnerGoal}" (${row.goalStatus || 'In Progress'})`}
                                  >
                                    <span>🎯</span>
                                    <span className="truncate max-w-[75px]">{row.learnerGoal}</span>
                                  </span>
                                )}

                                <button
                                  type="button"
                                  onClick={() => openStudentHistory(row.studentId, row.learnerName)}
                                  title={`View behaviour timeline & past logs for ${row.learnerName}`}
                                  className="hover:text-indigo-600 dark:hover:text-indigo-400 inline-flex items-center gap-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-400 cursor-pointer"
                                >
                                  <History size={11} />
                                  <span>History</span>
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Quick note launcher */}
                          <button
                            type="button"
                            onClick={() => openQuickNoteModal(row)}
                            title={row.teacherComment ? `Note: "${row.teacherComment}" (Click to edit)` : 'Add quick observation note for this learner'}
                            className={`h-7 w-7 rounded-lg border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                              row.teacherComment 
                                ? 'bg-indigo-50 border-indigo-300 text-indigo-700 dark:bg-indigo-950/60 dark:border-indigo-700 dark:text-indigo-300' 
                                : 'border-slate-200 dark:border-slate-700 text-slate-400 hover:text-indigo-600 hover:border-indigo-400'
                            }`}
                          >
                            <MessageSquare size={12} />
                          </button>
                        </div>
                      </td>

                      {/* Gender - Consistent tinted chip style with empty placeholder */}
                      <td className="py-2 px-3 whitespace-nowrap w-28 min-w-[95px] align-middle">
                        <select
                          value={row.gender}
                          onChange={e => handleCellChange(rowKey, 'gender', e.target.value as any)}
                          className={`h-8 w-full px-2 rounded-lg text-xs font-semibold border outline-none transition-all cursor-pointer ${
                            row.gender === 'Female'
                              ? 'bg-purple-500/10 dark:bg-purple-950/40 text-purple-900 dark:text-purple-200 border-purple-300/70 dark:border-purple-800'
                              : row.gender === 'Male'
                              ? 'bg-sky-500/10 dark:bg-sky-950/40 text-sky-900 dark:text-sky-200 border-sky-300/70 dark:border-sky-800'
                              : 'bg-slate-100/90 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-dashed border-slate-300 dark:border-slate-700'
                          }`}
                        >
                          <option value="" disabled className={isDark ? 'bg-slate-900 text-slate-400' : 'bg-white text-slate-500'}>Select...</option>
                          <option value="Male" className={isDark ? 'bg-slate-900 text-white' : 'bg-white text-slate-900'}>Male</option>
                          <option value="Female" className={isDark ? 'bg-slate-900 text-white' : 'bg-white text-slate-900'}>Female</option>
                        </select>
                      </td>

                      {/* Attendance - Consistent tinted chip style with keyboard entry */}
                      <td className="py-2 px-3 whitespace-nowrap w-36 min-w-[130px] align-middle">
                        <select
                          value={row.attendance}
                          onChange={e => handleCellChange(rowKey, 'attendance', e.target.value as ObservationAttendance)}
                          onKeyDown={e => {
                            const k = e.key.toUpperCase();
                            if (k === 'P') { e.preventDefault(); handleCellChange(rowKey, 'attendance', 'Present'); }
                            else if (k === 'A') { e.preventDefault(); handleCellChange(rowKey, 'attendance', 'Absent'); }
                            else if (k === 'L') { e.preventDefault(); handleCellChange(rowKey, 'attendance', 'Late'); }
                            else if (k === 'E' || k === 'X') { e.preventDefault(); handleCellChange(rowKey, 'attendance', 'Excused'); }
                          }}
                          className={`h-8 w-full px-2 rounded-lg text-xs font-semibold border outline-none transition-all cursor-pointer ${
                            row.attendance === 'Present'
                              ? 'bg-emerald-500/10 dark:bg-emerald-950/40 border-emerald-300/70 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                              : row.attendance === 'Absent'
                              ? 'bg-rose-100 dark:bg-rose-950/80 border-2 border-rose-500 text-rose-900 dark:text-rose-100 font-bold shadow-xs'
                              : row.attendance === 'Late'
                              ? 'bg-amber-100 dark:bg-amber-950/80 border-2 border-amber-500 text-amber-900 dark:text-amber-100 font-bold shadow-xs'
                              : 'bg-blue-500/10 dark:bg-blue-950/40 border-blue-300/70 dark:border-blue-800 text-blue-900 dark:text-blue-200'
                          }`}
                          title="Attendance (Press P for Present, A for Absent, L for Late, E for Excused)"
                        >
                          {ATTENDANCE_OPTIONS.map(opt => (
                            <option key={opt} value={opt} className={isDark ? 'bg-slate-900 text-white' : 'bg-white text-slate-900'}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Participation - Consistent tinted chip style with keyboard entry */}
                      <td className="py-2 px-3 whitespace-nowrap w-36 min-w-[130px] align-middle">
                        <select
                          value={row.participation}
                          onChange={e => handleCellChange(rowKey, 'participation', e.target.value as ObservationParticipation)}
                          onKeyDown={e => {
                            const k = e.key.toUpperCase();
                            if (k === 'A') { e.preventDefault(); handleCellChange(rowKey, 'participation', 'Active'); }
                            else if (k === 'M') { e.preventDefault(); handleCellChange(rowKey, 'participation', 'Moderate'); }
                            else if (k === 'N') { e.preventDefault(); handleCellChange(rowKey, 'participation', 'Needs Encouragement'); }
                            else if (k === 'W') { e.preventDefault(); handleCellChange(rowKey, 'participation', 'Minimal / Withdrawn'); }
                          }}
                          className={`h-8 w-full px-2 rounded-lg text-xs font-semibold border outline-none transition-all cursor-pointer ${
                            row.participation === 'Active'
                              ? 'bg-emerald-500/10 dark:bg-emerald-950/40 border-emerald-300/70 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                              : row.participation === 'Moderate'
                              ? 'bg-sky-500/10 dark:bg-sky-950/40 border-sky-300/70 dark:border-sky-800 text-sky-900 dark:text-sky-200'
                              : row.participation === 'Needs Encouragement'
                              ? 'bg-amber-100 dark:bg-amber-950/80 border-2 border-amber-500 text-amber-900 dark:text-amber-100 font-bold'
                              : 'bg-rose-100 dark:bg-rose-950/80 border-2 border-rose-500 text-rose-900 dark:text-rose-100 font-bold'
                          }`}
                          title="Participation (Press A for Active, M for Moderate, N for Needs Encouragement, W for Withdrawn)"
                        >
                          {PARTICIPATION_OPTIONS.map(opt => (
                            <option key={opt} value={opt} className={isDark ? 'bg-slate-900 text-white' : 'bg-white text-slate-900'}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Behaviour - Consistent tinted chip style with keyboard entry */}
                      <td className="py-2 px-3 whitespace-nowrap w-36 min-w-[130px] align-middle">
                        <select
                          value={row.behaviour}
                          onChange={e => handleCellChange(rowKey, 'behaviour', e.target.value as ObservationBehaviour)}
                          onKeyDown={e => {
                            const k = e.key.toUpperCase();
                            if (k === 'E') { e.preventDefault(); handleCellChange(rowKey, 'behaviour', 'Excellent'); }
                            else if (k === 'C') { e.preventDefault(); handleCellChange(rowKey, 'behaviour', 'Cooperative'); }
                            else if (k === 'R') { e.preventDefault(); handleCellChange(rowKey, 'behaviour', 'Restless'); }
                            else if (k === 'I') { e.preventDefault(); handleCellChange(rowKey, 'behaviour', 'Inattentive'); }
                            else if (k === 'D') { e.preventDefault(); handleCellChange(rowKey, 'behaviour', 'Disruptive'); }
                          }}
                          className={`h-8 w-full px-2 rounded-lg text-xs font-semibold border outline-none transition-all cursor-pointer ${
                            row.behaviour === 'Excellent'
                              ? 'bg-emerald-500/10 dark:bg-emerald-950/40 border-emerald-300/70 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                              : row.behaviour === 'Cooperative'
                              ? 'bg-teal-500/10 dark:bg-teal-950/40 border-teal-300/70 dark:border-teal-800 text-teal-900 dark:text-teal-200'
                              : ['Restless', 'Inattentive'].includes(row.behaviour)
                              ? 'bg-amber-100 dark:bg-amber-950/70 border-2 border-amber-500 text-amber-900 dark:text-amber-100 font-bold'
                              : 'bg-rose-100 dark:bg-rose-950/80 border-2 border-rose-500 text-rose-900 dark:text-rose-100 font-bold'
                          }`}
                          title="Behaviour (Press E for Excellent, C for Cooperative, R for Restless, I for Inattentive, D for Disruptive)"
                        >
                          {BEHAVIOUR_OPTIONS.map(opt => (
                            <option key={opt} value={opt} className={isDark ? 'bg-slate-900 text-white' : 'bg-white text-slate-900'}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Academic Progress - Consistent tinted chip style with keyboard entry */}
                      <td className="py-2 px-3 whitespace-nowrap w-48 min-w-[175px] align-middle">
                        <select
                          value={row.academicProgress}
                          onChange={e => handleCellChange(rowKey, 'academicProgress', e.target.value as ObservationAcademicProgress)}
                          onKeyDown={e => {
                            const k = e.key.toUpperCase();
                            if (k === 'M') { e.preventDefault(); handleCellChange(rowKey, 'academicProgress', 'Meeting Expectations'); }
                            else if (k === 'E') { e.preventDefault(); handleCellChange(rowKey, 'academicProgress', 'Exceeding'); }
                            else if (k === 'A') { e.preventDefault(); handleCellChange(rowKey, 'academicProgress', 'Approaching'); }
                            else if (k === 'N' || k === 'S') { e.preventDefault(); handleCellChange(rowKey, 'academicProgress', 'Needs Support'); }
                          }}
                          className={`h-8 w-full px-2 rounded-lg text-xs font-semibold border outline-none transition-all cursor-pointer ${
                            row.academicProgress === 'Exceeding'
                              ? 'bg-indigo-500/15 dark:bg-indigo-950/50 border-indigo-300/70 dark:border-indigo-800 text-indigo-900 dark:text-indigo-200'
                              : row.academicProgress === 'Meeting Expectations'
                              ? 'bg-emerald-500/10 dark:bg-emerald-950/40 border-emerald-300/70 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                              : row.academicProgress === 'Approaching'
                              ? 'bg-amber-100 dark:bg-amber-950/60 border-2 border-amber-500 text-amber-900 dark:text-amber-200 font-bold'
                              : 'bg-rose-100 dark:bg-rose-950/70 border-2 border-rose-500 text-rose-900 dark:text-rose-100 font-bold'
                          }`}
                          title="Academic Progress (Press M for Meeting, E for Exceeding, A for Approaching, N for Needs Support)"
                        >
                          {ACADEMIC_OPTIONS.map(opt => (
                            <option key={opt} value={opt} className={isDark ? 'bg-slate-900 text-white' : 'bg-white text-slate-900'}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Incident (High Consequence - Highlights red & triggers escalation modal) */}
                      <td className="py-2 px-3 whitespace-nowrap w-36 min-w-[135px] align-middle">
                        <div className="flex items-center gap-1.5">
                          <select
                            value={row.incident}
                            onChange={e => {
                              const val = e.target.value as ObservationIncident;
                              handleCellChange(rowKey, 'incident', val);
                              if (val !== 'None') {
                                openIncidentModal({ ...row, incident: val });
                              }
                            }}
                            className={`h-8 flex-1 px-2 rounded-lg text-xs font-semibold border outline-none transition-all cursor-pointer ${
                              row.incident !== 'None'
                                ? 'border-2 border-rose-500 bg-rose-100 dark:bg-rose-950 text-rose-950 dark:text-rose-100 font-black shadow-xs'
                                : 'bg-slate-100/80 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                            }`}
                            title={row.incident !== 'None' ? 'Flagged incident - alerts Headteacher upon saving' : 'No incident recorded'}
                          >
                            {INCIDENT_OPTIONS.map(opt => (
                              <option key={opt} value={opt} className={isDark ? 'bg-slate-900 text-white' : 'bg-white text-slate-900'}>
                                {opt}
                              </option>
                            ))}
                          </select>
                          {hasIncident && (
                            <button
                              onClick={() => openIncidentModal(row)}
                              title="Escalate incident & alert Headteacher"
                              className="h-8 w-8 rounded-lg bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shrink-0 shadow-xs cursor-pointer"
                            >
                              <ShieldAlert size={14} />
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Intervention (Amber highlight when set) */}
                      <td className="py-2 px-3 whitespace-nowrap w-40 min-w-[150px] align-middle">
                        <select
                          value={row.intervention}
                          onChange={e => handleCellChange(rowKey, 'intervention', e.target.value as ObservationIntervention)}
                          className={`h-8 w-full px-2 rounded-lg text-xs font-semibold border outline-none transition-all cursor-pointer ${
                            row.intervention !== 'None'
                              ? 'border-2 border-amber-500 bg-amber-100 dark:bg-amber-950/70 text-amber-950 dark:text-amber-100 font-bold'
                              : 'bg-slate-100/80 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {INTERVENTION_OPTIONS.map(opt => (
                            <option key={opt} value={opt} className={isDark ? 'bg-slate-900 text-white' : 'bg-white text-slate-900'}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Parent Contact - Widened to 165px, never truncates "Not Required" */}
                      <td className="py-2 px-3 whitespace-nowrap w-44 min-w-[165px] align-middle">
                        <select
                          value={row.parentEngagement}
                          onChange={e => handleCellChange(rowKey, 'parentEngagement', e.target.value as ObservationParentEngagement)}
                          className={`h-8 w-full px-2 rounded-lg text-xs font-semibold border outline-none transition-all cursor-pointer ${
                            row.parentEngagement !== 'Not Required'
                              ? 'border-2 border-blue-500 bg-blue-100 dark:bg-blue-950/70 text-blue-950 dark:text-blue-100 font-bold'
                              : 'bg-slate-100/80 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {PARENT_ENGAGEMENT_OPTIONS.map(opt => (
                            <option key={opt} value={opt} className={isDark ? 'bg-slate-900 text-white' : 'bg-white text-slate-900'}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Teacher Comment Note - High contrast placeholder, widened to 220px */}
                      <td className="py-2 px-3 w-60 min-w-[220px] align-middle">
                        <input
                          type="text"
                          value={row.teacherComment || ''}
                          onChange={e => handleCellChange(rowKey, 'teacherComment', e.target.value)}
                          placeholder="Observation note..."
                          className={`h-8 w-full px-2.5 rounded-lg border text-xs font-medium outline-none transition-all placeholder:text-slate-500 dark:placeholder:text-slate-400 ${
                            row.teacherComment 
                              ? (isDark ? 'bg-slate-900 border-indigo-700 text-white font-semibold' : 'bg-indigo-50/50 border-indigo-300 text-slate-900 font-semibold')
                              : (isDark ? 'bg-transparent border-slate-700/60 hover:border-slate-600 focus:bg-slate-900 focus:border-indigo-500 text-slate-200' : 'bg-transparent border-slate-200 hover:border-slate-300 focus:bg-white focus:border-indigo-500 text-slate-900')
                          }`}
                        />
                      </td>

                      {/* Follow-up */}
                      <td className="py-2 px-3 whitespace-nowrap w-28 min-w-[105px] align-middle">
                        <select
                          value={row.followUp}
                          onChange={e => handleCellChange(rowKey, 'followUp', e.target.value as ObservationFollowUp)}
                          className={`h-8 w-full px-2 rounded-lg text-xs font-semibold border outline-none transition-all cursor-pointer ${
                            row.followUp === 'Yes'
                              ? 'bg-amber-100 dark:bg-amber-950/70 border-2 border-amber-400 text-amber-900 dark:text-amber-100 font-bold'
                              : 'bg-slate-100/80 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {FOLLOW_UP_OPTIONS.map(opt => (
                            <option key={opt} value={opt} className={isDark ? 'bg-slate-900 text-white' : 'bg-white text-slate-900'}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Status */}
                      <td className="py-2 px-3 whitespace-nowrap w-32 min-w-[115px] align-middle">
                        <select
                          value={row.status}
                          onChange={e => handleCellChange(rowKey, 'status', e.target.value as ObservationStatus)}
                          className={`h-8 w-full px-2 rounded-lg text-xs font-semibold border outline-none transition-all cursor-pointer ${
                            row.status === 'Resolved' || row.status === 'Closed'
                              ? 'bg-emerald-500/10 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border-emerald-300/70 dark:border-emerald-800'
                              : row.status === 'In Progress'
                              ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
                              : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                          }`}
                        >
                          {STATUS_OPTIONS.map(opt => (
                            <option key={opt} value={opt} className={isDark ? 'bg-slate-900 text-white' : 'bg-white text-slate-900'}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Actions */}
                      <td className="py-2 px-3 text-center whitespace-nowrap no-print w-32 min-w-[125px] align-middle">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleAddPraisePoint(rowKey)}
                            title="Award Praise Star (+1)"
                            className="h-7 w-7 rounded-lg border border-amber-500/30 bg-amber-500/10 flex items-center justify-center text-amber-500 hover:bg-amber-500 hover:text-white transition-colors cursor-pointer text-xs"
                          >
                            ⭐
                          </button>
                          <button
                            type="button"
                            onClick={() => openBadgeModal(row)}
                            title="Award Star Badge (Star of the week, Kindness, etc.)"
                            className="h-7 w-7 rounded-lg border border-indigo-500/30 bg-indigo-500/10 flex items-center justify-center text-indigo-400 hover:bg-indigo-600 hover:text-white transition-colors cursor-pointer text-xs"
                          >
                            🏅
                          </button>
                          <button
                            type="button"
                            onClick={() => openContactModal(row)}
                            title="Send WhatsApp or log parent contact"
                            className="h-7 w-7 rounded-lg border border-emerald-500/30 bg-emerald-500/10 flex items-center justify-center text-emerald-500 hover:bg-emerald-600 hover:text-white transition-colors cursor-pointer"
                          >
                            <MessageCircle size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => openIncidentModal(row)}
                            title="Log structured incident report"
                            className="h-7 w-7 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-400 dark:hover:text-rose-400 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                          >
                            <AlertTriangle size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(rowKey)}
                            title="Delete row"
                            className="h-7 w-7 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-red-600 hover:bg-red-50 dark:text-slate-400 dark:hover:text-red-400 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>

                    {/* Inline Expansion Drawer (Pastorals, Parent Contact Shortcuts, Fast Notes) */}
                    {expandedRowKey === rowKey && (
                      <tr key={`${rowKey}-drawer`} className={`${isDark ? 'bg-slate-900/90 border-indigo-900/40' : 'bg-indigo-50/50 border-indigo-200'} border-b animate-fadeIn`}>
                        <td colSpan={13} className="py-3 px-4">
                          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                            {/* Profile & Roll info */}
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-indigo-600/10 text-indigo-500 border border-indigo-500/20 flex items-center justify-center font-bold text-sm">
                                #{idx + 1}
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-xs text-slate-900 dark:text-white">{row.learnerName}</span>
                                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                    {row.learnerId}
                                  </span>
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                    {row.gender}
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                  Class: {row.className} · Date: {row.date || selectedDate} · Term: {row.term || term}
                                </p>
                              </div>
                            </div>

                            {/* Quick Communication Actions (Parent WhatsApp / Phone / SMS) */}
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mr-1">Quick Contact:</span>
                              <button
                                type="button"
                                onClick={() => {
                                  handleCellChange(rowKey, 'parentEngagement', 'Phone Call');
                                  setSaveSuccessMsg(`Logged phone call contact for ${row.learnerName}'s parent`);
                                }}
                                className="px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:text-indigo-600 hover:border-indigo-400 cursor-pointer"
                              >
                                <Phone size={12} className="text-emerald-500" />
                                <span>Phone Call</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  handleCellChange(rowKey, 'parentEngagement', 'SMS / WhatsApp');
                                  setSaveSuccessMsg(`Logged WhatsApp/SMS outreach for ${row.learnerName}`);
                                }}
                                className="px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:text-emerald-600 hover:border-emerald-400 cursor-pointer"
                              >
                                <MessageCircle size={12} className="text-emerald-500" />
                                <span>WhatsApp / SMS</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openStudentHistory(row.studentId, row.learnerName)}
                                className="px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:text-indigo-600 hover:border-indigo-400 cursor-pointer"
                              >
                                <History size={12} className="text-indigo-400" />
                                <span>Past History</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openIncidentModal(row)}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 hover:bg-rose-500 hover:text-white cursor-pointer"
                              >
                                <AlertTriangle size={12} />
                                <span>Flag Incident</span>
                              </button>
                            </div>
                          </div>

                          {/* Quick Inline Observation Note Editor */}
                          <div className="mt-2.5 pt-2.5 border-t border-slate-200/60 dark:border-slate-800/80 flex items-center gap-2">
                            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 shrink-0">Observation Note:</span>
                            <input
                              type="text"
                              value={row.teacherComment || ''}
                              onChange={e => handleCellChange(rowKey, 'teacherComment', e.target.value)}
                              placeholder="Type observation note directly without scrolling horizontally..."
                              className={`flex-1 h-8 px-3 rounded-lg border text-xs font-medium outline-none transition-all placeholder:text-slate-400 ${
                                isDark ? 'bg-slate-800 border-slate-700 text-white focus:border-indigo-500' : 'bg-white border-slate-300 text-slate-900 focus:border-indigo-500'
                              }`}
                            />
                            <button
                              type="button"
                              onClick={() => setExpandedRowKey(null)}
                              className="text-xs font-semibold px-2.5 py-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                            >
                              Close
                            </button>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                  );
                })
              )}
              {/* Bottom spacing row ensuring horizontal scrollbar never covers last row */}
              <tr className="h-6 pointer-events-none" aria-hidden="true">
                <td colSpan={14} className="h-6 p-0 border-none"></td>
              </tr>
            </tbody>

            {/* ── STICKY CLASS TOTALS & SUMMARY FOOTER (Pinned to bottom of table viewport) ── */}
            <tfoot className={`sticky bottom-0 z-30 shadow-[0_-4px_10px_-3px_rgba(0,0,0,0.12)] border-t-2 ${isDark ? 'bg-[#0f172a] border-slate-700 text-slate-300' : 'bg-slate-100 border-slate-300 text-slate-800'}`}>
              <tr className="text-xs font-bold divide-x divide-slate-200 dark:divide-slate-800/60">
                {/* Frozen intersection cell */}
                <td className={`py-2.5 px-3 whitespace-nowrap w-72 min-w-[260px] sticky left-0 z-40 border-r border-slate-300 dark:border-slate-700 shadow-[4px_0_10px_-3px_rgba(0,0,0,0.08)] ${isDark ? 'bg-[#0f172a] text-white' : 'bg-slate-100 text-slate-900'}`}>
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold uppercase tracking-wide text-[11px]">Class Summary</span>
                    <span className="text-[11px] font-mono text-slate-400">{displayedEntries.length} Learners</span>
                  </div>
                </td>

                {/* Gender */}
                <td className="py-2.5 px-3 whitespace-nowrap w-28 min-w-[95px] text-[11px] font-mono">
                  {stats.males}M · {stats.females}F
                </td>

                {/* Attendance */}
                <td className="py-2.5 px-3 whitespace-nowrap w-36 min-w-[130px]">
                  <span className="text-emerald-700 dark:text-emerald-400 font-bold">{stats.present} Present</span>
                  {stats.absent > 0 && <span className="text-rose-600 dark:text-rose-400 ml-1.5 font-bold">· {stats.absent} Abs</span>}
                  {stats.late > 0 && <span className="text-amber-600 dark:text-amber-400 ml-1.5 font-bold">· {stats.late} Late</span>}
                </td>

                {/* Participation */}
                <td className="py-2.5 px-3 whitespace-nowrap w-36 min-w-[130px] text-[11px]">
                  <span className="font-bold text-indigo-700 dark:text-indigo-400">{stats.active} Active</span>
                </td>

                {/* Behaviour */}
                <td className="py-2.5 px-3 whitespace-nowrap w-36 min-w-[130px] text-[11px]">
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">{stats.cooperative + stats.excellent} Positive</span>
                </td>

                {/* Academic Progress */}
                <td className="py-2.5 px-3 whitespace-nowrap w-48 min-w-[175px] text-[11px]">
                  <span className="font-bold text-indigo-700 dark:text-indigo-400">{stats.meets} Meets · {stats.exceeds} Exc</span>
                </td>

                {/* Incident */}
                <td className="py-2.5 px-3 whitespace-nowrap w-36 min-w-[135px] text-[11px]">
                  {stats.incidents > 0 ? (
                    <span className="px-1.5 py-0.5 rounded font-black bg-rose-500/20 text-rose-700 dark:text-rose-400">
                      {stats.incidents} Flagged
                    </span>
                  ) : (
                    <span className="text-slate-400">0 Incidents</span>
                  )}
                </td>

                {/* Intervention */}
                <td className="py-2.5 px-3 whitespace-nowrap w-40 min-w-[150px] text-[11px]">
                  <span>{stats.interventions} Active</span>
                </td>

                {/* Parent Contact */}
                <td className="py-2.5 px-3 whitespace-nowrap w-44 min-w-[165px] text-[11px]">
                  <span>{stats.parentContacts} Contacted</span>
                </td>

                {/* Notes */}
                <td className="py-2.5 px-3 whitespace-nowrap w-60 min-w-[220px] text-[11px]">
                  <span>{stats.notesCount} Recorded</span>
                </td>

                {/* Follow-up */}
                <td className="py-2.5 px-3 whitespace-nowrap w-28 min-w-[105px] text-[11px]">
                  <span>{stats.openFollowUps} Pending</span>
                </td>

                {/* Status */}
                <td className="py-2.5 px-3 whitespace-nowrap w-32 min-w-[115px] text-[11px]">
                  <span>{entries.filter(e => e.status === 'Resolved' || e.status === 'Closed').length} Resolved</span>
                </td>

                {/* Actions */}
                <td className="py-2.5 px-3 text-center whitespace-nowrap no-print w-24 min-w-[85px]">
                  <button
                    type="button"
                    onClick={handleSaveObservations}
                    disabled={isSaving || (hasSavedToRecords && unsavedChangesCount === 0)}
                    className="px-2 py-1 rounded-md text-[10px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer shadow-xs disabled:opacity-40"
                    title="Commit current observations"
                  >
                    Save
                  </button>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Quick Note Modal - Allows typing observations without horizontal scrolling */}
        {quickNoteStudent && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
            <div className={`w-full max-w-md rounded-2xl border p-5 shadow-2xl ${isDark ? 'bg-[#0f172a] border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'}`}>
              <div className="flex items-center justify-between gap-3 mb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center shrink-0">
                    <MessageSquare size={18} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold truncate max-w-[260px]">{quickNoteStudent.learnerName}</h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">ID: {quickNoteStudent.learnerId}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setQuickNoteStudent(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Observation Note & Pastoral Comments:
              </label>
              <textarea
                value={quickNoteText}
                onChange={e => setQuickNoteText(e.target.value)}
                rows={4}
                placeholder="Record observations, behavioral cues, interventions, or notes for parents..."
                className={`w-full p-3 rounded-xl border text-xs outline-none focus:border-indigo-500 transition-all resize-none placeholder:text-slate-500 dark:placeholder:text-slate-400 ${
                  isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                }`}
                autoFocus
              />
              <div className="flex justify-end gap-2 mt-4">
                <button
                  type="button"
                  onClick={() => setQuickNoteStudent(null)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveQuickNote}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer shadow-xs"
                >
                  Save Note
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Low Class Size Guidance Prompt (When <= 2 learners exist) */}
        {entries.length > 0 && entries.length <= 2 && (
          <div className={`p-4 mx-4 my-3 rounded-xl border border-dashed flex flex-col sm:flex-row items-center justify-between gap-3 ${
            isDark ? 'bg-slate-900/40 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-300 text-slate-700'
          }`}>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center shrink-0">
                <Users size={18} />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  {entries.length === 1 ? 'Only 1 learner registered in this class roster' : `${entries.length} learners in this class roster`}
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  Add more learners or import your full class roster to track daily observations for your complete class.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleAddNewRow}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Plus size={13} />
                <span>Add Learner</span>
              </button>
            </div>
          </div>
        )}

        {/* Printable Official Sign-Off for GES Inspection */}
        <div className="hidden print:grid grid-cols-2 gap-8 pt-8 px-4 pb-4 border-t border-black text-xs text-black">
          <div>
            <p className="font-bold mb-8">Class Teacher's Sign-Off:</p>
            <div className="border-b border-black w-64 mb-1"></div>
            <p className="text-[10px] text-gray-700">Signature & Date</p>
          </div>
          <div>
            <p className="font-bold mb-8">Headteacher / Supervisor Inspection:</p>
            <div className="border-b border-black w-64 mb-1"></div>
            <p className="text-[10px] text-gray-700">Signature, Stamp & Date</p>
          </div>
        </div>

        {/* Footer info banner - Clean, accessible, real save state */}
        <div className={`py-3 px-4 border-t flex flex-col sm:flex-row items-center justify-between text-xs gap-2 no-print ${isDark ? 'bg-[#080d19] border-slate-800 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-600'}`}>
          {unsavedChangesCount > 0 ? (
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse"></span>
              <span className="font-semibold text-amber-700 dark:text-amber-400">
                Unsaved changes ({unsavedChangesCount}). Click &quot;Save Observations&quot; to commit to school records.
              </span>
            </div>
          ) : !hasSavedToRecords ? (
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
              <span className="font-medium text-amber-800 dark:text-amber-300">
                Session not saved. All {entries.length} learners are on initial default values. Review and click &quot;Save Observations&quot;.
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Observations saved to school records{lastSavedTime ? ` at ${lastSavedTime}` : ''}. Flagged incidents alert the Headteacher.
              </span>
            </div>
          )}

          <div className="flex items-center gap-4 font-medium text-slate-700 dark:text-slate-300">
            <span>Showing {displayedEntries.length} of {entries.length} learners</span>
          </div>
        </div>
      </div>

      {/* ── MODAL: INCIDENT ESCALATION & HEADTEACHER NOTIFICATION (Centered Two-Column) ── */}
      {activeIncidentEntry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn">
          <div className={`w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-2xl border shadow-2xl p-5 sm:p-6 relative ${isDark ? 'bg-[#0f172a] border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'}`}>
            <button
              onClick={() => setActiveIncidentEntry(null)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-3 mb-5">
              <div className="p-3 rounded-2xl bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30">
                <AlertTriangle size={24} />
              </div>
              <div>
                <h3 className="text-lg font-black tracking-tight text-slate-900 dark:text-white">Report Incident: {activeIncidentEntry.learnerName}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 font-medium">Class: {activeIncidentEntry.className} · ID: {activeIncidentEntry.learnerId}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-bold text-slate-800 dark:text-slate-200 mb-1.5">Incident Category</label>
                <select
                  value={incidentCategory}
                  onChange={e => setIncidentCategory(e.target.value as ObservationIncident)}
                  className={`w-full h-10 text-xs font-bold px-3 rounded-xl border outline-none ${isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-800'}`}
                >
                  {INCIDENT_OPTIONS.filter(opt => opt !== 'None').map(opt => (
                    <option key={opt} value={opt} className={isDark ? 'bg-slate-900 text-white' : 'bg-white text-slate-900'}>{opt}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-800 dark:text-slate-200 mb-1.5">Severity Level</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['Routine', 'Low', 'Medium', 'High / Urgent'] as ObservationSeverity[]).map(sev => (
                    <button
                      key={sev}
                      type="button"
                      onClick={() => setIncidentSeverity(sev)}
                      className={`h-10 px-1 rounded-xl text-[11px] font-black text-center border transition-all ${
                        incidentSeverity === sev
                          ? sev === 'High / Urgent'
                            ? 'bg-rose-600 text-white border-rose-500 shadow-md'
                            : sev === 'Medium'
                            ? 'bg-amber-600 text-white border-amber-500 shadow-md'
                            : 'bg-indigo-600 text-white border-indigo-500 shadow-md'
                          : (isDark ? 'bg-slate-800/80 border-slate-700 text-slate-300' : 'bg-slate-100 border-slate-300 text-slate-800 font-bold hover:bg-slate-200')
                      }`}
                    >
                      {sev.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Persons Involved / Witnesses */}
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-800 dark:text-slate-200 mb-1.5">Persons Involved / Witnesses</label>
                <input
                  type="text"
                  value={incidentPersonsInvolved}
                  onChange={e => setIncidentPersonsInvolved(e.target.value)}
                  placeholder="e.g. Peer Kwame B., Assistant Teacher Miss Evelyn"
                  className={`w-full h-10 text-xs px-3 rounded-xl border outline-none placeholder:text-slate-500 dark:placeholder:text-slate-400 ${isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
                />
              </div>

              {/* Incident Description & Observation Notes */}
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-800 dark:text-slate-200 mb-1.5">Incident Narrative & Antecedent (What happened)</label>
                <textarea
                  rows={3}
                  value={incidentNotes}
                  onChange={e => setIncidentNotes(e.target.value)}
                  placeholder="Detail trigger, behavior observed, learner's reaction, and immediate classroom response..."
                  className={`w-full text-xs p-3 rounded-xl border outline-none placeholder:text-slate-500 dark:placeholder:text-slate-400 ${isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
                />
              </div>

              {/* Intervention Protocol */}
              <div>
                <label className="block font-bold text-slate-800 dark:text-slate-200 mb-1.5">Intervention Protocol</label>
                <select
                  value={incidentIntervention}
                  onChange={e => setIncidentIntervention(e.target.value as ObservationIntervention)}
                  className={`w-full h-10 text-xs font-bold px-3 rounded-xl border outline-none ${isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-800'}`}
                >
                  {INTERVENTION_OPTIONS.map(opt => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>

              {/* Follow-up Target Date */}
              <div>
                <label className="block font-bold text-slate-800 dark:text-slate-200 mb-1.5">Follow-up Target Date</label>
                <input
                  type="date"
                  value={incidentDueDate}
                  onChange={e => setIncidentDueDate(e.target.value)}
                  className={`w-full h-10 text-xs font-bold px-3 rounded-xl border outline-none ${isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-800'}`}
                />
              </div>

              {/* Intervention Outcome */}
              <div>
                <label className="block font-bold text-slate-800 dark:text-slate-200 mb-1.5">Intervention Outcome</label>
                <select
                  value={incidentOutcome}
                  onChange={e => setIncidentOutcome(e.target.value as any)}
                  className={`w-full h-10 text-xs font-bold px-3 rounded-xl border outline-none ${isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-800'}`}
                >
                  <option value="Pending Review">Pending Review</option>
                  <option value="Improved">Improved</option>
                  <option value="Escalated">Escalated</option>
                  <option value="Resolved">Resolved</option>
                </select>
              </div>

              {/* Incident Workflow Status */}
              <div>
                <label className="block font-bold text-slate-800 dark:text-slate-200 mb-1.5">Workflow Status</label>
                <select
                  value={incidentStatusWorkflow}
                  onChange={e => setIncidentStatusWorkflow(e.target.value as ObservationStatus)}
                  className={`w-full h-10 text-xs font-bold px-3 rounded-xl border outline-none ${isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-800'}`}
                >
                  <option value="Reported">1. Reported by Teacher</option>
                  <option value="Headteacher Reviewed">2. Headteacher Reviewed</option>
                  <option value="In Progress">3. In Progress (Intervention Active)</option>
                  <option value="Resolved">4. Resolved</option>
                </select>
              </div>

              {/* Headteacher Directives Display (if reviewed by Headteacher) */}
              {activeIncidentEntry.headteacherRemarks && (
                <div className="sm:col-span-2 p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 text-xs">
                  <div className="flex items-center gap-1.5 font-bold mb-1">
                    <ShieldAlert size={14} className="text-emerald-400" />
                    <span>Headteacher Directives & Resolution Comments:</span>
                  </div>
                  <p className="italic text-[11px] leading-relaxed">{activeIncidentEntry.headteacherRemarks}</p>
                </div>
              )}

              {/* Confidentiality & Protection Restriction Toggle */}
              <div className={`sm:col-span-2 p-3 rounded-xl border flex items-center justify-between gap-3 ${isDark ? 'bg-slate-800/40 border-slate-700/80' : 'bg-slate-50 border-slate-200'}`}>
                <div>
                  <p className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
                    <span>🔒 Restrict Record (Confidential Pastoral Record)</span>
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                    Sensitive child protection note; view restricted to Class Teacher & Headteacher only.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={incidentIsConfidential}
                  onChange={e => setIncidentIsConfidential(e.target.checked)}
                  className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                />
              </div>

              {/* Headteacher Notification Toggle */}
              <div className={`sm:col-span-2 p-3 rounded-xl border flex items-center justify-between gap-3 ${isDark ? 'bg-slate-800/60 border-slate-700' : 'bg-slate-100 border-slate-200'}`}>
                <div className="flex items-center gap-2">
                  <ShieldAlert size={18} className="text-amber-500 shrink-0" />
                  <div>
                    <p className="font-bold text-xs text-slate-900 dark:text-white">Notify Headteacher Immediately</p>
                    <p className="text-[10px] text-slate-600 dark:text-slate-400 font-medium">Sends in-app alert & notification to Headteacher / Director of Studies</p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={notifyHeadteacherChecked}
                  onChange={e => setNotifyHeadteacherChecked(e.target.checked)}
                  className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                />
              </div>

              <div className="sm:col-span-2 flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveIncidentEntry(null)}
                  className={`px-4 py-2.5 rounded-xl text-xs font-bold ${isDark ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-200 text-slate-800 hover:bg-slate-300'}`}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={submitIncidentEscalation}
                  className="px-5 py-2.5 rounded-xl text-xs font-black bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-600/30 transition-all cursor-pointer"
                >
                  Confirm Incident & Apply
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: STUDENT BEHAVIOURAL HISTORY TIMELINE ── */}
      {historyStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn">
          <div className={`w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${isDark ? 'bg-[#0f172a] border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'}`}>
            <div className="p-5 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-indigo-500/20 text-indigo-400">
                  <History size={20} />
                </div>
                <div>
                  <h3 className="text-base font-black tracking-tight">{historyStudent.name} – Behaviour History</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 font-medium">Past observations, pastoral notes, and Headteacher directives</p>
                </div>
              </div>
              <button
                onClick={() => setHistoryStudent(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X size={18} />
              </button>
            </div>

            {/* Top Term Analytics Metric Cards */}
            {studentHistoryLogs.length > 0 && (() => {
              const totalSessions = studentHistoryLogs.length;
              const presentCount = studentHistoryLogs.filter(l => l.attendance === 'Present').length;
              const attRate = Math.round((presentCount / totalSessions) * 100);
              const positiveCount = studentHistoryLogs.filter(l => l.behaviour === 'Excellent' || l.behaviour === 'Cooperative').length;
              const positiveRate = Math.round((positiveCount / totalSessions) * 100);
              const incidentCount = studentHistoryLogs.filter(l => l.incident && l.incident !== 'None').length;

              return (
                <div className="p-4 bg-slate-50/80 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 grid grid-cols-3 gap-2 sm:gap-3 text-center">
                  <div className="p-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10">
                    <span className="block text-[10px] font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">Attendance Rate</span>
                    <span className="text-lg font-black text-emerald-950 dark:text-emerald-200">{attRate}%</span>
                    <span className="block text-[10px] text-emerald-900/80 dark:text-emerald-400 font-semibold">{presentCount}/{totalSessions} sessions</span>
                  </div>

                  <div className="p-2.5 rounded-xl border border-teal-500/30 bg-teal-500/10">
                    <span className="block text-[10px] font-bold text-teal-800 dark:text-teal-300 uppercase tracking-wider">Positive Conduct</span>
                    <span className="text-lg font-black text-teal-950 dark:text-teal-200">{positiveRate}%</span>
                    <span className="block text-[10px] text-teal-900/80 dark:text-teal-400 font-semibold">{positiveCount}/{totalSessions} positive</span>
                  </div>

                  <div className="p-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10">
                    <span className="block text-[10px] font-bold text-rose-800 dark:text-rose-300 uppercase tracking-wider">Incidents Flagged</span>
                    <span className="text-lg font-black text-rose-950 dark:text-rose-200">{incidentCount}</span>
                    <span className="block text-[10px] text-rose-900/80 dark:text-rose-400 font-semibold">{incidentCount === 0 ? 'Zero concerns' : 'Action tracked'}</span>
                  </div>
                </div>
              );
            })()}

            <div className="p-5 overflow-y-auto flex-1 space-y-3">
              {loadingHistory ? (
                <TimelineSkeleton count={4} />
              ) : studentHistoryLogs.length === 0 ? (
                <div className="py-12 text-center text-slate-600 dark:text-slate-400 text-xs font-bold">
                  No historical observations recorded for this learner yet.
                </div>
              ) : (
                studentHistoryLogs.map((log, idx) => (
                  <div
                    key={log.id || idx}
                    className={`p-3.5 rounded-xl border text-xs ${
                      log.incident && log.incident !== 'None'
                        ? (isDark ? 'bg-rose-950/20 border-rose-800/40' : 'bg-rose-50 border-rose-200')
                        : (isDark ? 'bg-[#0a0f1d] border-slate-800' : 'bg-slate-50 border-slate-200')
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-slate-700 dark:text-slate-300">{log.date}</span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-black ${
                          log.attendance === 'Present' ? 'bg-emerald-100 text-emerald-950 dark:bg-emerald-950/70 dark:text-emerald-300' : 'bg-rose-100 text-rose-950 dark:bg-rose-950/70 dark:text-rose-300'
                        }`}>
                          {log.attendance}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-100 text-indigo-950 dark:bg-indigo-950/70 dark:text-indigo-300">
                          {log.behaviour}
                        </span>
                        {log.praisePoints && log.praisePoints > 0 ? (
                          <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-500 border border-amber-500/30">
                            ⭐ {log.praisePoints}
                          </span>
                        ) : null}
                      </div>

                      {log.incident && log.incident !== 'None' && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-black bg-rose-100 text-rose-950 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-300 dark:border-rose-500/30">
                          ⚠️ {log.incident} ({log.severity || 'Medium'})
                        </span>
                      )}
                    </div>

                    {log.teacherComment && (
                      <p className="mt-1 text-slate-800 dark:text-slate-200 italic font-medium">"{log.teacherComment}"</p>
                    )}

                    {log.headteacherRemarks && (
                      <div className="mt-2 p-2 rounded-lg bg-emerald-950/30 border border-emerald-800/40 text-emerald-300 text-[11px]">
                        <span className="font-black">Headteacher Directive:</span> {log.headteacherRemarks}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex justify-end">
              <button
                onClick={() => setHistoryStudent(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-200 hover:bg-slate-300 text-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-white cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: PARENT CONTACT & WHATSAPP HUB ── */}
      {contactStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn">
          <div className={`w-full max-w-lg rounded-2xl border shadow-2xl p-5 sm:p-6 relative ${isDark ? 'bg-[#0f172a] border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'}`}>
            <button
              type="button"
              onClick={() => setContactStudent(null)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-500 border border-emerald-500/30 flex items-center justify-center">
                <MessageCircle size={22} />
              </div>
              <div>
                <h3 className="text-base font-black tracking-tight">Parent Engagement: {contactStudent.learnerName}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Class: {contactStudent.className} · ID: {contactStudent.learnerId}</p>
              </div>
            </div>

            <div className="space-y-4 text-xs">
              {/* Channel Selector */}
              <div>
                <label className="block font-bold mb-1.5 text-slate-800 dark:text-slate-200">Contact Method</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['WhatsApp', 'Phone Call', 'SMS', 'Parent Meeting'] as const).map(m => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setContactType(m)}
                      className={`h-9 px-1 rounded-xl text-[11px] font-black border transition-all cursor-pointer ${
                        contactType === m
                          ? 'bg-emerald-600 text-white border-emerald-500 shadow-md'
                          : isDark ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-slate-100 border-slate-300 text-slate-700'
                      }`}
                    >
                      {m === 'Parent Meeting' ? 'Meeting' : m}
                    </button>
                  ))}
                </div>
              </div>

              {/* Message Templates */}
              <div>
                <label className="block font-bold mb-1.5 text-slate-800 dark:text-slate-200">Quick Template Snippets</label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      const msg = `Good day! Just sharing that ${contactStudent.learnerName} participated actively in class today and exhibited positive conduct (${contactStudent.behaviour}). We appreciate your continued support at home!`;
                      setContactNotes(msg);
                    }}
                    className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20 cursor-pointer"
                  >
                    🌟 Commendation
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const msg = `Dear Parent, this is to inform you that ${contactStudent.learnerName} was marked ${contactStudent.attendance} today (${selectedDate}). Please let us know if there is anything we can support with.`;
                      setContactNotes(msg);
                    }}
                    className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/20 cursor-pointer"
                  >
                    ⏱️ Attendance Check
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const msg = `Dear Parent, we would like to schedule a brief pastoral check-in regarding ${contactStudent.learnerName}'s classroom engagement and learning progress this term. Kindly let us know your availability.`;
                      setContactNotes(msg);
                    }}
                    className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 border-indigo-500/30 hover:bg-indigo-500/20 cursor-pointer"
                  >
                    🤝 Meeting Request
                  </button>
                </div>
              </div>

              {/* Contact Notes / Message Text */}
              <div>
                <label className="block font-bold mb-1.5 text-slate-800 dark:text-slate-200">Message Text / Discussion Notes</label>
                <textarea
                  rows={4}
                  value={contactNotes}
                  onChange={e => setContactNotes(e.target.value)}
                  placeholder="Type message text or discussion summary with parent..."
                  className={`w-full p-3 rounded-xl border text-xs outline-none placeholder:text-slate-500 dark:placeholder:text-slate-400 ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => handleSendWhatsAppMessage(contactStudent, contactNotes)}
                  className="px-4 py-2.5 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/30 flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
                >
                  <MessageCircle size={15} />
                  <span>Launch WhatsApp</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setContactStudent(null)}
                    className="px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleRecordParentContact}
                    className="px-4 py-2.5 rounded-xl text-xs font-black bg-indigo-600 hover:bg-indigo-500 text-white shadow-md cursor-pointer transition-all active:scale-95"
                  >
                    Log in Record
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: RECOGNITION BADGE SELECTOR ── */}
      {badgeStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn">
          <div className={`w-full max-w-md rounded-2xl border shadow-2xl p-5 sm:p-6 relative ${isDark ? 'bg-[#0f172a] border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'}`}>
            <button
              type="button"
              onClick={() => setBadgeStudent(null)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-500 border border-amber-500/30 flex items-center justify-center text-xl">
                🌟
              </div>
              <div>
                <h3 className="text-base font-black tracking-tight">Award Recognition: {badgeStudent.learnerName}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Praise positive behaviour and celebrate effort!</p>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <label className="block font-bold text-slate-800 dark:text-slate-200 mb-2">Select Award Badge</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {RECOGNITION_BADGES.map(item => {
                  const isCurrent = badgeStudent.recognitionBadge === item.badge;
                  return (
                    <button
                      key={item.badge}
                      type="button"
                      onClick={() => handleAwardBadge(item.badge)}
                      className={`p-3 rounded-xl border text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                        isCurrent
                          ? 'bg-indigo-600 text-white border-indigo-500 shadow-md'
                          : isDark
                          ? 'bg-slate-800/80 hover:bg-slate-800 border-slate-700 text-slate-200'
                          : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800'
                      }`}
                    >
                      <span className="text-xl">{item.icon}</span>
                      <div className="min-w-0 flex-1">
                        <span className="block font-black text-xs">{item.label}</span>
                        <span className="block text-[10px] opacity-75">{item.desc}</span>
                      </div>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => handleAwardBadge('None')}
                  className={`p-3 rounded-xl border text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                    !badgeStudent.recognitionBadge || badgeStudent.recognitionBadge === 'None'
                      ? 'bg-slate-700 text-white border-slate-600'
                      : isDark
                      ? 'bg-slate-800/40 hover:bg-slate-800 border-slate-700/60 text-slate-400'
                      : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600'
                  }`}
                >
                  <span className="text-xl">⚪</span>
                  <div className="min-w-0 flex-1">
                    <span className="block font-bold text-xs">No Badge</span>
                    <span className="block text-[10px] opacity-75">Remove recognition badge</span>
                  </div>
                </button>
              </div>
            </div>

            <div className="mt-5 pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
              <button
                type="button"
                onClick={() => setBadgeStudent(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: LEARNER GOAL TRACKER ── */}
      {goalStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn">
          <div className={`w-full max-w-md rounded-2xl border shadow-2xl p-5 sm:p-6 relative ${isDark ? 'bg-[#0f172a] border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'}`}>
            <button
              type="button"
              onClick={() => setGoalStudent(null)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-2xl bg-blue-500/20 text-blue-500 border border-blue-500/30 flex items-center justify-center text-xl">
                🎯
              </div>
              <div>
                <h3 className="text-base font-black tracking-tight">Set Learner Goal: {goalStudent.learnerName}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Set one behaviour or attendance target to build self-mastery</p>
              </div>
            </div>

            <div className="space-y-4 text-xs">
              {/* Goal Presets */}
              <div>
                <label className="block font-bold mb-1.5 text-slate-800 dark:text-slate-200">Quick Goal Ideas</label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[
                    'Arrive on time every morning',
                    'Raise hand before speaking',
                    'Share resources kindly with peers',
                    'Complete reading tasks without distraction',
                    'Stay seated during carpet time'
                  ].map(preset => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setGoalText(preset)}
                      className="px-2 py-1 rounded-lg border text-[10px] font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-300 border-blue-500/20 hover:bg-blue-500/20 cursor-pointer"
                    >
                      + {preset}
                    </button>
                  ))}
                </div>
              </div>

              {/* Goal Description */}
              <div>
                <label className="block font-bold mb-1.5 text-slate-800 dark:text-slate-200">Goal Description</label>
                <textarea
                  rows={3}
                  value={goalText}
                  onChange={e => setGoalText(e.target.value)}
                  placeholder="e.g. Raise hand and wait to be called upon during group discussions..."
                  className={`w-full p-3 rounded-xl border text-xs outline-none placeholder:text-slate-500 dark:placeholder:text-slate-400 ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                />
              </div>

              {/* Goal Status */}
              <div>
                <label className="block font-bold mb-1.5 text-slate-800 dark:text-slate-200">Current Progress Status</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['In Progress', 'Achieved', 'Needs Attention'] as const).map(st => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setGoalStatusVal(st)}
                      className={`h-9 px-1 rounded-xl text-[11px] font-black border transition-all cursor-pointer ${
                        goalStatusVal === st
                          ? st === 'Achieved'
                            ? 'bg-emerald-600 text-white border-emerald-500 shadow-md'
                            : st === 'Needs Attention'
                            ? 'bg-amber-600 text-white border-amber-500 shadow-md'
                            : 'bg-indigo-600 text-white border-indigo-500 shadow-md'
                          : isDark ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-slate-100 border-slate-300 text-slate-700'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setGoalStudent(null)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveGoal}
                  className="px-5 py-2.5 rounded-xl text-xs font-black bg-blue-600 hover:bg-blue-500 text-white shadow-md cursor-pointer transition-all active:scale-95"
                >
                  Save Goal
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: SESSION & CLASS SETTINGS (Centered Two-Column) ── */}
      {showSessionSettingsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn">
          <div className={`w-full max-w-xl rounded-2xl border shadow-2xl p-6 relative ${isDark ? 'bg-[#0f172a] border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'}`}>
            <button
              onClick={() => setShowSessionSettingsModal(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-3 mb-5">
              <div className="p-3 rounded-2xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                <SlidersHorizontal size={22} />
              </div>
              <div>
                <h3 className="text-base font-black tracking-tight text-slate-900 dark:text-white">Session Settings</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 font-medium">Manage class, date, term, and teacher metadata</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              {/* Class Selection */}
              <div>
                <label className="block font-bold mb-1.5 text-slate-800 dark:text-slate-200">Class / Grade</label>
                <select
                  value={selectedClassId}
                  onChange={e => setSelectedClassId(e.target.value)}
                  className={`w-full h-10 text-xs font-bold px-3 rounded-xl border outline-none ${isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-800'}`}
                >
                  {classes.length > 0 ? (
                    classes.map(c => (
                      <option key={c.id} value={c.id}>{c.name || 'Unnamed Class'}</option>
                    ))
                  ) : (
                    <option value="">Playgroup / Default Class</option>
                  )}
                </select>
              </div>

              {/* Observation Date */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block font-bold text-slate-800 dark:text-slate-200">Observation Date</label>
                  <button
                    type="button"
                    onClick={() => setSelectedDate(new Date().toISOString().split('T')[0])}
                    className="text-[10px] font-bold text-indigo-700 dark:text-indigo-400 hover:underline"
                  >
                    Reset to Today
                  </button>
                </div>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={e => setSelectedDate(e.target.value)}
                  className={`w-full h-10 text-xs font-bold px-3 rounded-xl border outline-none ${isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-800'}`}
                />
              </div>

              {/* Academic Term */}
              <div>
                <label className="block font-bold mb-1.5 text-slate-800 dark:text-slate-200">Academic Term</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Term 1', 'Term 2', 'Term 3'] as const).map(t => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTerm(t)}
                      className={`h-10 px-1 rounded-xl text-xs font-black text-center border transition-all ${
                        term === t
                          ? 'bg-indigo-600 text-white border-indigo-500 shadow-md'
                          : (isDark ? 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800' : 'bg-slate-100 border-slate-300 text-slate-800 hover:bg-slate-200 font-bold')
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {/* Academic Year */}
              <div>
                <label className="block font-bold mb-1.5 text-slate-800 dark:text-slate-200">Academic Year</label>
                <input
                  type="text"
                  value={academicYear}
                  onChange={e => setAcademicYear(e.target.value)}
                  placeholder="e.g. 2025/2026"
                  className={`w-full h-10 text-xs font-bold px-3 rounded-xl border outline-none placeholder:text-slate-600 dark:placeholder:text-slate-400 ${isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'}`}
                />
              </div>

              {/* Teacher Name (span 2) */}
              <div className="sm:col-span-2">
                <label className="block font-bold mb-1.5 text-slate-800 dark:text-slate-200">Class Teacher Name</label>
                <input
                  type="text"
                  value={teacherName}
                  onChange={e => setTeacherName(e.target.value)}
                  placeholder="e.g. Mrs. Grace Mensah"
                  className={`w-full h-10 text-xs font-bold px-3 rounded-xl border outline-none placeholder:text-slate-600 dark:placeholder:text-slate-400 ${isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'}`}
                />
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSessionSettingsModal(false)}
                className="w-full py-2.5 rounded-xl text-xs font-black bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30 transition-all"
              >
                Apply & Close
              </button>
            </div>
          </div>
        </div>
      )}
      </div>

      {/* ── FLOATING MULTI-SELECT ACTION DOCK (Power-User Batch Operations) ── */}
      {selectedRowKeys.size > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-[95vw] px-4 py-3 rounded-2xl bg-[#0f172a] text-white border border-slate-700 shadow-2xl flex items-center gap-3 backdrop-blur-xl animate-fadeIn no-print">
          <div className="flex items-center gap-2 border-r border-slate-700 pr-3">
            <span className="w-6 h-6 rounded-lg bg-indigo-600 flex items-center justify-center font-bold text-xs">
              {selectedRowKeys.size}
            </span>
            <span className="text-xs font-bold text-slate-200 whitespace-nowrap">Selected</span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => handleBatchActionForSelected('attendance', 'Present', 'Attendance')}
              className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-white border border-emerald-500/40 transition-colors cursor-pointer"
            >
              Mark Present
            </button>
            <button
              type="button"
              onClick={() => handleBatchActionForSelected('attendance', 'Absent', 'Attendance')}
              className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-rose-500/20 hover:bg-rose-500 text-rose-300 hover:text-white border border-rose-500/40 transition-colors cursor-pointer"
            >
              Mark Absent
            </button>
            <button
              type="button"
              onClick={() => handleBatchActionForSelected('behaviour', 'Cooperative', 'Behaviour')}
              className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-indigo-500/20 hover:bg-indigo-500 text-indigo-300 hover:text-white border border-indigo-500/40 transition-colors cursor-pointer"
            >
              Set Cooperative
            </button>
            <button
              type="button"
              onClick={() => handleBatchActionForSelected('behaviour', 'Excellent', 'Behaviour')}
              className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-teal-500/20 hover:bg-teal-500 text-teal-300 hover:text-white border border-teal-500/40 transition-colors cursor-pointer"
            >
              Set Excellent
            </button>
            <button
              type="button"
              onClick={() => handleBatchActionForSelected('academicProgress', 'Meeting Expectations', 'Academic Progress')}
              className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-blue-500/20 hover:bg-blue-500 text-blue-300 hover:text-white border border-blue-500/40 transition-colors cursor-pointer"
            >
              Meets Expectations
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSelectedRowKeys(new Set())}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer ml-1"
            title="Deselect all (Esc)"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* ── KEYBOARD SHORTCUTS GUIDE MODAL ── */}
      {showShortcutsGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className={`w-full max-w-lg rounded-2xl border p-5 sm:p-6 shadow-2xl relative ${isDark ? 'bg-[#0f172a] border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'}`}>
            <button
              type="button"
              onClick={() => setShowShortcutsGuide(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center">
                <Keyboard size={20} />
              </div>
              <div>
                <h3 className="text-base font-bold">Speed Entry Shortcuts</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Focus on a cell dropdown and press a key to instantly record roll-call data
                </p>
              </div>
            </div>

            <div className="space-y-3.5 text-xs">
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
                <h4 className="font-bold text-slate-800 dark:text-slate-200 mb-2">Attendance Column</h4>
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex items-center justify-between"><span className="text-slate-600 dark:text-slate-400">Present</span><kbd className="px-2 py-0.5 rounded font-mono font-bold bg-white dark:bg-slate-800 border shadow-xs text-emerald-600 dark:text-emerald-400">P</kbd></div>
                  <div className="flex items-center justify-between"><span className="text-slate-600 dark:text-slate-400">Absent</span><kbd className="px-2 py-0.5 rounded font-mono font-bold bg-white dark:bg-slate-800 border shadow-xs text-rose-600 dark:text-rose-400">A</kbd></div>
                  <div className="flex items-center justify-between"><span className="text-slate-600 dark:text-slate-400">Late</span><kbd className="px-2 py-0.5 rounded font-mono font-bold bg-white dark:bg-slate-800 border shadow-xs text-amber-600 dark:text-amber-400">L</kbd></div>
                  <div className="flex items-center justify-between"><span className="text-slate-600 dark:text-slate-400">Excused</span><kbd className="px-2 py-0.5 rounded font-mono font-bold bg-white dark:bg-slate-800 border shadow-xs">X or E</kbd></div>
                </div>
              </div>

              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
                <h4 className="font-bold text-slate-800 dark:text-slate-200 mb-2">Behaviour & Academic</h4>
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex items-center justify-between"><span className="text-slate-600 dark:text-slate-400">Cooperative</span><kbd className="px-2 py-0.5 rounded font-mono font-bold bg-white dark:bg-slate-800 border shadow-xs text-emerald-600 dark:text-emerald-400">C</kbd></div>
                  <div className="flex items-center justify-between"><span className="text-slate-600 dark:text-slate-400">Excellent</span><kbd className="px-2 py-0.5 rounded font-mono font-bold bg-white dark:bg-slate-800 border shadow-xs text-teal-600 dark:text-teal-400">E</kbd></div>
                  <div className="flex items-center justify-between"><span className="text-slate-600 dark:text-slate-400">Meets Expectations</span><kbd className="px-2 py-0.5 rounded font-mono font-bold bg-white dark:bg-slate-800 border shadow-xs text-indigo-600 dark:text-indigo-400">M</kbd></div>
                  <div className="flex items-center justify-between"><span className="text-slate-600 dark:text-slate-400">Needs Support</span><kbd className="px-2 py-0.5 rounded font-mono font-bold bg-white dark:bg-slate-800 border shadow-xs text-rose-600 dark:text-rose-400">N or S</kbd></div>
                </div>
              </div>

              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
                <h4 className="font-bold text-slate-800 dark:text-slate-200 mb-2">Global Navigation</h4>
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex items-center justify-between"><span className="text-slate-600 dark:text-slate-400">Toggle Shortcuts</span><kbd className="px-2 py-0.5 rounded font-mono font-bold bg-white dark:bg-slate-800 border shadow-xs">K</kbd></div>
                  <div className="flex items-center justify-between"><span className="text-slate-600 dark:text-slate-400">Clear Selection / Close</span><kbd className="px-2 py-0.5 rounded font-mono font-bold bg-white dark:bg-slate-800 border shadow-xs">Esc</kbd></div>
                </div>
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowShortcutsGuide(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer shadow-xs"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── STICKY BOTTOM ACTION BAR FOR MOBILE PHONES ── */}
      <div className="fixed bottom-0 left-0 right-0 z-40 sm:hidden px-3.5 py-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-[#0a0f1d]/95 backdrop-blur-lg border-t border-slate-800 shadow-2xl flex items-center justify-between gap-2 no-print animate-fadeIn">
        <div className="flex items-center gap-2">
          <div className="flex flex-col">
            <span className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400">Attendance</span>
            <span className="text-xs font-black text-emerald-400">{stats.present}/{stats.total} Present</span>
          </div>
          {stats.incidents > 0 && (
            <button
              type="button"
              onClick={() => setIncidentOnlyFilter(!incidentOnlyFilter)}
              className={`px-2 py-0.5 rounded-full text-[10px] font-black border transition-all active:scale-95 ${
                incidentOnlyFilter
                  ? 'bg-rose-500 text-white border-rose-500 shadow-sm'
                  : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
              }`}
            >
              {stats.incidents} Flagged
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleAddNewRow}
            className={`p-2 rounded-xl text-xs font-bold border transition-all active:scale-95 ${isDark ? 'bg-slate-800 text-slate-200 border-slate-700' : 'bg-slate-100 text-slate-700'}`}
            title="Add new learner"
          >
            <Plus size={16} />
          </button>

          <button
            type="button"
            onClick={handleSaveObservations}
            disabled={isSaving || entries.length === 0}
            className="px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 active:scale-95 text-white shadow-lg shadow-emerald-600/30 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isSaving ? <RefreshCw size={13} className="animate-spin" /> : <Save size={13} />}
            <span>{isSaving ? 'Saving...' : 'Save'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
