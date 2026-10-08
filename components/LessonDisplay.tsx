import React, { useRef, useState, useMemo, useEffect, useCallback } from 'react';
import { useDialog } from './GlobalDialogContext';
import { useToast } from './GlobalToastContext';
import { LessonPlan, RubricItem, LessonPlanFormat } from '../types';
import { 
  BookOpen, Clock, Printer, Link as LinkIcon, RotateCcw,
  Sparkles, ZoomIn, ZoomOut, Palette, ChevronDown, FileText, Download,
  File, Share2, Edit3, Check, X, Type, GripVertical, Undo2, Redo2, Wand2, Copy, CheckSquare, Square,
  ArrowRight, Calendar, Layers, Image as ImageIcon, SlidersHorizontal, Bookmark, ChevronRight, GraduationCap, FlaskConical, Plus, CheckCircle2,
  MoreVertical, Loader2
} from 'lucide-react';
import { BouncingDots } from './ui/bouncing-dots';
import { ThemeColors, isDarkTheme, themes } from '../themes';
import FileSaver from 'file-saver';
import { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, AlignmentType, BorderStyle } from 'docx';
import { improveLessonSection, loadHtml2Pdf, enrichLessonPlanToComprehensive, ensureExemplars } from '../services/geminiService';
import LZString from 'lz-string';
import { saveSharedPlan, db } from '../services/firebase';
import { User } from 'firebase/auth';
import { doc, setDoc, getDoc, deleteDoc, deleteField, collection, query, where, getDocs } from 'firebase/firestore';
import { createNotification } from '../services/notificationService';
import { ChalkboardNotesModal } from './ChalkboardNotesModal';
import { NACCA_SUBJECT_GROUPS } from '../data/naccaCurriculum';
import { 
  normalizeGESClassName, 
  detectProbableSubject, 
  matchCurriculumAlignment, 
  OFFICIAL_GES_CLASSES 
} from '../services/curriculumMatcher';

interface LessonDisplayProps {
  plan: LessonPlan | null;
  isLoading: boolean;
  loadingStatus?: string;
  error?: string | null;
  onDismissError?: () => void;
  onSaveTemplate?: () => void;
  onPlanUpdate?: (plan: LessonPlan) => void;
  theme: ThemeColors;
  onThemeChange?: (theme: ThemeColors) => void;
  onNotify?: (message: string) => void;
  user?: User | null;
  schoolData?: { name?: string; logoUrl?: string; schoolMotto?: string };
  // Revision mode: pre-populated with headteacher feedback
  revisionFeedback?: string;
  revisionPlanId?: string;
  revisionVettedBy?: string;

  // On-page Lesson Builder Studio Props
  topic?: string;
  setTopic?: (topic: string) => void;
  grade?: string;
  setGrade?: (grade: string) => void;
  subject?: string;
  setSubject?: (subject: string) => void;
  duration?: string;
  setDuration?: (duration: string) => void;
  standard?: string;
  setStandard?: (standard: string) => void;
  diffProfile?: string;
  setDiffProfile?: (profile: string) => void;
  assessmentFocus?: string;
  setAssessmentFocus?: (focus: string) => void;
  onSubmit?: (data: any) => void;
  onNavigateTab?: (mode: string) => void;
  onOpenChalkboardNotes?: (topic?: string, grade?: string, subject?: string) => void;
  savedHistory?: any[];
  onOpenHistoryEntry?: (entry: any) => void;
  onNewPlan?: (keepContext?: boolean) => void;
}

interface HistoryState {
  plan: LessonPlan;
  labels: Record<string, string>;
}

const DESIGNS = [
  {
    id: 'nacca',
    name: 'GES NaCCA Standard',
    description: 'Official Ghana Education Service tabular format.',
    classes: {
      outerContainer: 'bg-white shadow-xl rounded-sm overflow-hidden p-8',
      header: 'mb-4',
      headerTitle: 'text-2xl font-black text-center mb-6 uppercase text-slate-900 tracking-tight',
      sectionRow: 'w-full',
      labelCell: 'hidden',
      contentCell: 'w-full',
      label: 'hidden',
      body: 'text-sm text-[#0f172a]',
      list: 'list-disc pl-5 space-y-1'
    }
  },
];

const DEFAULT_LABELS: Record<string, string> = {
  standards: 'Curriculum Standards',
  learningObjectives: 'Objectives',
  keyVocabulary: 'Vocabulary',
  resources: 'Equipment',
  introduction: 'The Hook',
  mainActivity: 'Main Task',
  differentiation: 'Scaffolding',
  assessment: 'Progress Check',
  plenary: 'Exit Ticket',
  rubric: 'Rubric',
  crossCurriculaLinks: 'Integrations'
};

const DEFAULT_ORDER = Object.keys(DEFAULT_LABELS);

export interface ExportSectionOption {
  id: string;
  label: string;
  desc: string;
}

export const NACCA_EXPORT_SECTIONS: ExportSectionOption[] = [
  {
    id: 'metadata',
    label: 'School & Class Information',
    desc: 'School, Date, Subject, Class/Form, Class Size, Term, Week, Duration, Strand, Sub-Strand, Topic',
  },
  {
    id: 'standards',
    label: 'Curriculum Standards & Competencies',
    desc: 'Content Standard, Indicators, Performance Indicators, Core Competencies, Exemplars, References',
  },
  {
    id: 'resources',
    label: 'Teaching Resources & Key Vocabulary',
    desc: 'TLMs, Key Vocabulary, Cross-Cutting Issues, Assessment',
  },
  {
    id: 'phases',
    label: '3-Phase Lesson Activities',
    desc: 'Phase 1: Starter, Phase 2: Main Activity, Phase 3: Plenary with Teacher & Learner Activities and Resources',
  },
  {
    id: 'reflection',
    label: 'Teacher Reflection & Evaluation',
    desc: 'What went well, Challenges faced, Extra support needs',
  },
];

const getPhaseBreakdown = (duration: string) => {
  switch (duration) {
    case '30 mins':
      return {
        total: '30 mins',
        starter: { mins: 5, pct: '17%', label: 'Phase 1: Starter' },
        main: { mins: 20, pct: '66%', label: 'Phase 2: Main Activity' },
        plenary: { mins: 5, pct: '17%', label: 'Phase 3: Plenary' },
      };
    case '45 mins':
      return {
        total: '45 mins',
        starter: { mins: 8, pct: '18%', label: 'Phase 1: Starter' },
        main: { mins: 30, pct: '66%', label: 'Phase 2: Main Activity' },
        plenary: { mins: 7, pct: '16%', label: 'Phase 3: Plenary' },
      };
    case '90 mins':
      return {
        total: '90 mins',
        starter: { mins: 15, pct: '17%', label: 'Phase 1: Starter' },
        main: { mins: 60, pct: '66%', label: 'Phase 2: Main Activity' },
        plenary: { mins: 15, pct: '17%', label: 'Phase 3: Plenary' },
      };
    case '60 mins':
    default:
      return {
        total: '60 mins',
        starter: { mins: 10, pct: '17%', label: 'Phase 1: Starter' },
        main: { mins: 38, pct: '63%', label: 'Phase 2: Main Activity' },
        plenary: { mins: 12, pct: '20%', label: 'Phase 3: Plenary' },
      };
  }
};

export const LessonDisplay: React.FC<LessonDisplayProps> = ({ 
  plan, isLoading, loadingStatus, error, onDismissError, theme, onThemeChange, onPlanUpdate, onNotify, user, schoolData,
  revisionFeedback, revisionPlanId, revisionVettedBy,
  topic = '', setTopic,
  grade = '4th Grade', setGrade,
  subject = 'Science', setSubject,
  duration = '60 mins', setDuration,
  standard = '', setStandard,
  diffProfile = 'Standard Mixed Ability', setDiffProfile,
  assessmentFocus = '', setAssessmentFocus,
  onSubmit,
  onNavigateTab,
  onOpenChalkboardNotes,
  savedHistory = [],
  onOpenHistoryEntry,
  onNewPlan
}) => {
  const [showAdvancedSetup, setShowAdvancedSetup] = useState(false);
  const [showMobileOverflowMenu, setShowMobileOverflowMenu] = useState(false);
  const { confirm } = useDialog();
  const { showSuccess, showError } = useToast();
  const notify = useCallback((msg: string) => {
    if (onNotify) onNotify(msg);
  }, [onNotify]);
  const contentRef = useRef<HTMLDivElement>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [designId, setDesignId] = useState<string>('nacca');
  const [showDesignMenu, setShowDesignMenu] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(window.innerWidth < 768 ? 100 : 80);
  const [baseFontSize, setBaseFontSize] = useState(16);
  const [selectedSetupFormat, setSelectedSetupFormat] = useState<LessonPlanFormat>('standard');
  const [currentFormat, setCurrentFormat] = useState<LessonPlanFormat>(() => plan?.planFormat || (plan?.assessmentQuestions && plan.assessmentQuestions.length > 0 ? 'comprehensive' : 'standard'));
  const [isEnriching, setIsEnriching] = useState(false);

  useEffect(() => {
    if (plan) {
      setCurrentFormat(plan.planFormat || (plan.assessmentQuestions && plan.assessmentQuestions.length > 0 ? 'comprehensive' : 'standard'));
      if (!(plan as any).exemplars || String((plan as any).exemplars).trim() === '' || (plan as any).exemplars === 'Not specified') {
        ensureExemplars(plan);
      }
    }
  }, [plan]);

  const handleEnrichToComprehensive = async () => {
    if (!plan) return;
    setIsEnriching(true);
    try {
      const enriched = await enrichLessonPlanToComprehensive(plan);
      setCurrentFormat('comprehensive');
      if (onPlanUpdate) onPlanUpdate(enriched);
      notify('Upgraded to 2-Page Inspection-Grade Blueprint!');
    } catch (err: any) {
      showError('Failed to enrich plan: ' + (err?.message || 'Unknown error'));
    } finally {
      setIsEnriching(false);
    }
  };

  const [editingSection, setEditingSection] = useState<string | null>(null);
  const [editValue, setEditValue] = useState<any>(null);
  const [refiningSection, setRefiningSection] = useState<string | null>(null);
  const [refineInstruction, setRefineInstruction] = useState('');
  const [isRefining, setIsRefining] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [isSubmittingVetting, setIsSubmittingVetting] = useState(false);

  const handleSubmitForVetting = async () => {
    if (!plan || !user) {
      showError('Please sign in to submit plans for Headteacher vetting.');
      return;
    }
    setIsSubmittingVetting(true);
    try {
      const userSnap = await getDoc(doc(db, 'users', user.uid));
      const uData = userSnap.exists() ? userSnap.data() : null;
      const sId = uData?.school_id;

      if (!sId) {
        showError('You must join a school license first to submit plans for Headteacher vetting.');
        return;
      }

      const planId = revisionPlanId || `plan_${Date.now()}`;
      const historyId = (plan as any).historyId || planId;

      // 1. Save / update in school submitted_plans
      await setDoc(doc(db, 'schools', sId, 'submitted_plans', planId), {
        // Identity
        topic: plan.topic || 'Untitled Lesson Plan',
        gradeLevel: plan.gradeLevel || '',
        subject: plan.subject || '',
        duration: plan.duration || '',
        teacherEmail: user.email || '',
        teacherName: user.displayName || uData?.displayName || uData?.name || uData?.fullName || '',
        teacherUid: user.uid,
        historyId: historyId,
        status: 'submitted',
        submittedAt: new Date().toISOString(),
        ...(revisionPlanId ? {} : { createdAt: new Date().toISOString() }),

        // NaCCA Header Fields
        school: plan.school || '',
        date: plan.date || '',
        term: plan.term || '',
        week: plan.week || '',
        strand: plan.strand || '',
        subStrand: plan.subStrand || '',
        contentStandard: plan.contentStandard || '',
        indicator: plan.indicator || '',
        coreCompetencies: plan.coreCompetencies || '',
        performanceIndicator: plan.performanceIndicator || '',
        tlms: plan.tlms || '',
        references: plan.references || '',
        keywords: plan.keywords || [],
        crossCuttingIssues: plan.crossCuttingIssues || '',
        classSize: plan.classSize || '',

        // Plan Body
        learningObjectives: plan.learningObjectives || [],
        keyVocabulary: plan.keyVocabulary || [],
        resources: plan.resources || [],
        introduction: plan.introduction || '',
        mainActivity: plan.mainActivity || '',
        differentiation: plan.differentiation || { low: '', medium: '', high: '' },
        assessment: plan.assessment || '',
        plenary: plan.plenary || '',
        crossCurriculaLinks: plan.crossCurriculaLinks || '',
        standards: plan.standards || [],

        // NaCCA 3-Phase Activities
        phases: plan.phases || null,

        // Teacher Reflection
        teacherReflection: plan.teacherReflection || null,

        // Clear any previous vetting state on resubmit
        ...(revisionPlanId ? { vettedBy: null, vettedAt: null, headteacherFeedback: null } : {}),
      }, { merge: !!revisionPlanId });

      // 2. Also sync to user's history collection doc so submission tracker reflects title & status
      await setDoc(doc(db, 'users', user.uid, 'history', historyId), {
        id: historyId,
        type: 'lesson',
        topic: plan.topic || 'Untitled Lesson Plan',
        grade: plan.gradeLevel || '',
        date: new Date().toISOString(),
        vettingStatus: 'submitted',
        submittedPlanId: planId,
        data: plan,
        ...(revisionPlanId ? { headteacherFeedback: null, vettedBy: null, vettedAt: null } : {}),
      }, { merge: true });

      // 3. Notify Headteacher(s) of the school
      try {
        const headteacherUids = new Set<string>();

        // Check adminUid and adminEmail from school document
        const schoolSnap = await getDoc(doc(db, 'schools', sId));
        if (schoolSnap.exists()) {
          const sd = schoolSnap.data();
          if (sd.adminUid) headteacherUids.add(sd.adminUid);

          if (sd.adminEmail) {
            const qAE = query(collection(db, 'users'), where('email', '==', sd.adminEmail.toLowerCase().trim()));
            const aeSnap = await getDocs(qAE);
            aeSnap.forEach(d => headteacherUids.add(d.id));
          }
        }

        // Query users in this school marked as headteachers or admins
        const qHT1 = query(collection(db, 'users'), where('school_id', '==', sId));
        const qHT2 = query(collection(db, 'users'), where('schoolId', '==', sId));
        const [htSnap1, htSnap2] = await Promise.all([getDocs(qHT1), getDocs(qHT2)]);

        const checkAndAddHeadteacher = (docSnap: any) => {
          const ud = docSnap.data();
          if (ud.isHeadteacher || ud.role === 'headteacher' || ud.role === 'admin') {
            headteacherUids.add(docSnap.id);
          }
        };

        htSnap1.forEach(checkAndAddHeadteacher);
        htSnap2.forEach(checkAndAddHeadteacher);

        const teacherDisplayName = user.displayName || uData?.displayName || uData?.name || user.email || 'A teacher';
        const planTopic = plan.topic || 'Untitled Lesson Plan';
        const isResubmit = !!revisionPlanId;
        const notifTitle = isResubmit ? '🔁 Revised Lesson Plan Submitted' : '📄 New Lesson Plan Submitted';
        const notifMessage = isResubmit
          ? `${teacherDisplayName} resubmitted their revised lesson plan on "${planTopic}" (${plan.gradeLevel || 'Lesson'}) for NaCCA vetting.`
          : `${teacherDisplayName} submitted a new lesson plan on "${planTopic}" (${plan.gradeLevel || 'Lesson'}) for NaCCA vetting & approval.`;

        // Send in-app notification to each headteacher UID found
        for (const htUid of headteacherUids) {
          if (htUid !== user.uid) {
            await createNotification(htUid, {
              title: notifTitle,
              message: notifMessage,
              actionType: 'plan_submitted',
              link: `/?portal=admin&tab=vetting&planId=${planId}`,
            });
          }
        }
      } catch (notifErr) {
        console.warn('Could not send notification to headteacher:', notifErr);
      }

      const msg = revisionPlanId
        ? 'Revised plan resubmitted to your Headteacher for NaCCA vetting & approval!'
        : 'Submitted lesson plan to your Headteacher for NaCCA vetting & approval!';
      showSuccess(msg);
    } catch (err: any) {
      console.error('Error submitting plan for vetting:', err);
      showError('Failed to submit plan for vetting: ' + err.message);
    } finally {
      setIsSubmittingVetting(false);
    }
  };

  const handleWithdrawSubmission = async () => {
    if (!plan || !user) return;
    const planId = (plan as any).submittedPlanId || revisionPlanId || (plan as any).id;
    const historyId = (plan as any).historyId || planId;

    const recallReason = window.prompt(
      'Optional: Enter a brief reason for recalling this plan (e.g. "Submitting updated JHS 2 Science plan with corrected TLMs"):',
      ''
    );
    if (recallReason === null) return; // User cancelled prompt

    setIsSubmittingVetting(true);
    try {
      const userSnap = await getDoc(doc(db, 'users', user.uid));
      const uData = userSnap.exists() ? userSnap.data() : null;
      const sId = uData?.school_id;

      if (sId && planId) {
        // Delete from school submitted_plans collection
        await deleteDoc(doc(db, 'schools', sId, 'submitted_plans', planId));

        // Send courtesy notification to Headteacher
        try {
          const sSnap = await getDoc(doc(db, 'schools', sId));
          if (sSnap.exists() && sSnap.data()?.adminUid) {
            const adminUid = sSnap.data().adminUid;
            if (adminUid !== user.uid) {
              const noteText = recallReason.trim() ? ` (Note: "${recallReason.trim()}")` : '';
              await createNotification(adminUid, {
                title: 'ℹ️ Plan Recalled by Teacher',
                message: `Teacher ${user.displayName || user.email} recalled pending submission for "${plan.topic || 'Lesson Plan'}"${noteText}.`,
                actionType: 'plan_recalled',
              });
            }
          }
        } catch (e) {
          console.warn('Could not notify headteacher of recall:', e);
        }
      }

      // Update user history doc to clear vettingStatus
      if (historyId) {
        await setDoc(doc(db, 'users', user.uid, 'history', historyId), {
          vettingStatus: deleteField(),
          submittedPlanId: deleteField(),
          headteacherFeedback: deleteField(),
        }, { merge: true });
      }

      if (onPlanUpdate) {
        onPlanUpdate({ ...plan, vettingStatus: undefined, submittedPlanId: undefined } as any);
      }

      showSuccess('Lesson plan recalled from Headteacher vetting queue.');
    } catch (err: any) {
      showError('Could not withdraw plan: ' + err.message);
    } finally {
      setIsSubmittingVetting(false);
    }
  };
  const [isEditingNacca, setIsEditingNacca] = useState(false);
  const [naccaDraft, setNaccaDraft] = useState<LessonPlan | null>(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showChalkboardModal, setShowChalkboardModal] = useState(false);
  const [exportFormat, setExportFormat] = useState<'pdf' | 'docx' | 'txt'>('pdf');
  const [exportSelection, setExportSelection] = useState<Set<string>>(() => new Set(NACCA_EXPORT_SECTIONS.map(s => s.id)));
  const [shareLink, setShareLink] = useState<string | null>(null);
  
  const [customLabels, setCustomLabels] = useState<Record<string, string>>(DEFAULT_LABELS);
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  const [history, setHistory] = useState<HistoryState[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);

  const [editingHeaderKey, setEditingHeaderKey] = useState<string | null>(null);
  const [headerEditValue, setHeaderEditValue] = useState<string>('');
  
  const currentDesign = useMemo(() => DESIGNS.find(d => d.id === designId) || DESIGNS[0], [designId]);
  const activeOrder = useMemo(() => plan?.sectionOrder || DEFAULT_ORDER, [plan?.sectionOrder]);
  const isDark = theme ? isDarkTheme(theme.id) : true;

  // Click-away handler for dropdown menus
  const designMenuRef = useRef<HTMLDivElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const mobileOverflowRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handleClickAway = (e: MouseEvent | TouchEvent) => {
      if (showDesignMenu && designMenuRef.current && !designMenuRef.current.contains(e.target as Node)) {
        setShowDesignMenu(false);
      }
      if (showExportMenu && exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setShowExportMenu(false);
      }
      if (showMobileOverflowMenu && mobileOverflowRef.current && !mobileOverflowRef.current.contains(e.target as Node)) {
        setShowMobileOverflowMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickAway);
    document.addEventListener('touchstart', handleClickAway);
    return () => {
      document.removeEventListener('mousedown', handleClickAway);
      document.removeEventListener('touchstart', handleClickAway);
    };
  }, [showDesignMenu, showExportMenu, showMobileOverflowMenu]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        if (onNewPlan) onNewPlan(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onNewPlan]);

  useEffect(() => {
    if (plan && (history.length === 0 || history[historyIndex]?.plan.topic !== plan.topic)) {
      const initialState = { plan: { ...plan }, labels: { ...customLabels } };
      setHistory([initialState]);
      setHistoryIndex(0);
    }
  }, [plan?.topic]);

  const addToHistory = (updatedPlan: LessonPlan, updatedLabels: Record<string, string>) => {
    const newState = { plan: JSON.parse(JSON.stringify(updatedPlan)), labels: { ...updatedLabels } };
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(newState);
    
    const limitedHistory = newHistory.slice(-30);
    setHistory(limitedHistory);
    setHistoryIndex(limitedHistory.length - 1);
  };

  const handleUndo = () => {
    if (historyIndex > 0) {
      const prevState = history[historyIndex - 1];
      setHistoryIndex(historyIndex - 1);
      setCustomLabels(prevState.labels);
      if (onPlanUpdate) onPlanUpdate(prevState.plan);
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      const nextState = history[historyIndex + 1];
      setHistoryIndex(historyIndex + 1);
      setCustomLabels(nextState.labels);
      if (onPlanUpdate) onPlanUpdate(nextState.plan);
    }
  };

  const handleStartEdit = (sectionId: string, content: any) => {
    setEditingSection(sectionId);
    setEditValue(content);
  };

  const handleSaveEdit = () => {
    if (!plan || !onPlanUpdate || !editingSection) return;
    const updatedPlan = { ...plan, [editingSection]: editValue };
    addToHistory(updatedPlan, customLabels);
    onPlanUpdate(updatedPlan);
    setEditingSection(null);
    setEditValue(null);
  };

  const handleStartRefine = (sectionId: string) => {
    setRefiningSection(sectionId);
    setRefineInstruction('');
  };

  const handleConfirmRefine = async () => {
    if (!plan || !refiningSection || !refineInstruction || !onPlanUpdate) return;
    
    setIsRefining(true);
    try {
      const currentContent = plan[refiningSection as keyof LessonPlan];
      const improved = await improveLessonSection(
        refiningSection,
        currentContent,
        refineInstruction,
        plan.gradeLevel
      );
      
      const updatedPlan = { ...plan, [refiningSection]: improved };
      addToHistory(updatedPlan, customLabels);
      onPlanUpdate(updatedPlan);
      setRefiningSection(null);
    } catch (e) {
      console.error("Refinement failed:", e);
      notify("AI Refinement failed. Please try a simpler instruction.");
    } finally {
      setIsRefining(false);
    }
  };

  const handleShare = async () => {
    if (!plan) return;
    setIsSharing(true);
    let finalUrl = "";

    try {
      try {
        const shareId = await saveSharedPlan(plan);
        finalUrl = `${window.location.origin}${window.location.pathname}?share=${shareId}`;
      } catch (fbError) {
        console.warn("Firebase share failed, falling back to compression:", fbError);
        const compressed = LZString.compressToEncodedURIComponent(JSON.stringify(plan));
        finalUrl = `${window.location.origin}${window.location.pathname}?p=${compressed}`;
      }
      
      setShareLink(finalUrl);
      
      try {
        await navigator.clipboard.writeText(finalUrl);
      } catch (clipError) {
        const textArea = document.createElement("textarea");
        textArea.value = finalUrl;
        textArea.style.position = "fixed";
        textArea.style.left = "-9999px";
        textArea.style.top = "0";
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        try {
          document.execCommand('copy');
        } catch (err) {
          console.error('Fallback copy failed', err);
        }
        document.body.removeChild(textArea);
      }
      
      setTimeout(() => setShareLink(null), 5000);
    } catch (e) {
      console.error("Share failed:", e);
      showError("Failed to create share link. Please try again.");
    } finally {
      setIsSharing(false);
    }
  };

  const handleLabelEdit = (id: string, newLabel: string) => {
    const updatedLabels = { ...customLabels, [id]: newLabel };
    setCustomLabels(updatedLabels);
  };

  const handleLabelBlur = () => {
    if (plan && history.length > 0) {
      const lastState = history[historyIndex];
      const labelsChanged = Object.keys(customLabels).length !== Object.keys(lastState.labels).length || 
                            Object.keys(customLabels).some(key => customLabels[key] !== lastState.labels[key]);
      
      if (labelsChanged) {
        addToHistory(plan, customLabels);
      }
    }
  };

  const onDragStart = (idx: number) => {
    setDraggedIdx(idx);
  };

  const onDragEnter = (idx: number) => {
    setDragOverIdx(idx);
  };

  const onDragEnd = () => {
    if (draggedIdx !== null && dragOverIdx !== null && draggedIdx !== dragOverIdx && plan && onPlanUpdate) {
      const newOrder = [...activeOrder];
      const movedItem = newOrder.splice(draggedIdx, 1)[0];
      newOrder.splice(dragOverIdx, 0, movedItem);
      const updatedPlan = { ...plan, sectionOrder: newOrder };
      addToHistory(updatedPlan, customLabels);
      onPlanUpdate(updatedPlan);
    }
    setDraggedIdx(null);
    setDragOverIdx(null);
  };

  const formatDateValue = (raw: any): string => {
    if (!raw) return '';
    try {
      const d = new Date(raw);
      if (!isNaN(d.getTime())) {
        const day = String(d.getDate()).padStart(2, '0');
        const month = d.toLocaleString('en-US', { month: 'long' });
        const year = d.getFullYear();
        return `${day} ${month} ${year}`;
      }
    } catch (e) {
      // fallback
    }
    return String(raw);
  };

  const getPlanExemplars = useCallback((p: LessonPlan | null | undefined): string => {
    if (!p) return '';
    const existing = (p as any).exemplars;
    if (existing && typeof existing === 'string' && existing.trim().length > 0 && existing.trim().toLowerCase() !== 'not specified') {
      return existing;
    }
    const cloned = JSON.parse(JSON.stringify(p));
    const ensured = ensureExemplars(cloned);
    return (ensured as any).exemplars || '';
  }, []);

   const buildNaccaPrintHtml = (p: LessonPlan): string => {
    const isComprehensive = currentFormat === 'comprehensive' || p.planFormat === 'comprehensive';
    const val = (key: string, fallback: string = '') => {
      const v = key.split('.').reduce((o: any, i) => o?.[i], p as any);
      if (key === 'date' && v) {
        return formatDateValue(v);
      }
      return v != null && v !== '' ? String(v) : (fallback || '<span style="color:#64748b;font-style:italic">Not specified</span>');
    };
    const logoUrl = p.schoolLogoUrl || schoolData?.logoUrl;
    const schoolNameStr = p.school || schoolData?.name || 'GES Basic School';
    const mottoStr = p.schoolMotto || schoolData?.schoolMotto;

    if (isComprehensive) {
      const questions = p.assessmentQuestions || [];
      const questionsHtml = questions.length > 0
        ? questions.map((qItem, qIdx) => {
            const optionsHtml = (qItem.options && qItem.options.length > 0)
              ? `<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 2px 10px; margin-top: 4px; padding-left: 12px; font-size: 9.5px; color: #334155;">
                  ${qItem.options.map((opt: string) => `<div>${opt}</div>`).join('')}
                </div>`
              : '';
            return `
              <tr>
                <td style="padding: 5px 8px; vertical-align: top; font-size: 9.8px; width: 80%;">
                  <div style="font-weight: 600; color: #0f172a;">
                    <strong style="margin-right: 4px;">${qItem.number || qIdx + 1}.</strong>${qItem.question}
                  </div>
                  ${optionsHtml}
                </td>
                <td style="padding: 5px 8px; vertical-align: top; font-size: 9.8px; font-weight: 700; color: #0f172a; background: #fdf3ec; width: 20%;">
                  ${qItem.answer || '<span style="color:#64748b;font-style:italic">Pending</span>'}
                </td>
              </tr>
            `;
          }).join('')
        : `
          <tr>
            <td colspan="2" style="text-align: center; font-style: italic; color: #64748b; padding: 8px; background: #fdf3ec;">
              ${val('assessment', 'Complete standard formative exercises in learner workbooks.')}
            </td>
          </tr>
        `;

      return `
        <html>
        <head>
          <title>${p.topic} - GES NaCCA Standards-Based Lesson Plan (Inspection Blueprint)</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');
            * { box-sizing: border-box; margin: 0; padding: 0; }
            body { font-family: 'Inter', system-ui, -apple-system, sans-serif; color: #1e293b; line-height: 1.4; font-size: 10px; background: #fff; }
            .page { width: 210mm; min-height: 297mm; margin: 0 auto; padding: 8mm 10mm; background: #fff; page-break-after: always; break-after: page; }
            .page:last-child { page-break-after: auto; break-after: auto; }
            .page-break { page-break-before: always; break-before: page; height: 0; margin: 0; padding: 0; }
            .school-header { display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid #0f172a; padding-bottom: 6px; margin-bottom: 8px; }
            .school-brand { display: flex; align-items: center; gap: 10px; }
            .school-logo { height: 40px; max-width: 58px; object-fit: contain; border-radius: 6px; border: 1px solid #cbd5e1; padding: 2px; }
            .school-name { font-size: 14px; font-weight: 900; text-transform: uppercase; color: #0f172a; }
            .school-motto { font-size: 9px; font-style: italic; color: #64748b; }
            .title { text-align: center; font-size: 11.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.04em; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; margin-bottom: 8px; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 7px; table-layout: fixed; }
            td, th { border: 1px solid #1e243d; padding: 4.5px 7px; vertical-align: top; font-size: 9.8px; line-height: 1.38; }
            .meta-cell { background: #fdf3ec; }
            .meta-label { font-weight: 700; display: inline; margin-right: 3px; color: #0f172a; }
            .phase-header th { background: #e8e8e8; text-align: left; font-weight: 700; font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.02em; }
            .phase-label { font-weight: 700; text-transform: uppercase; font-size: 9px; background: #fdf3ec; }
            .content { white-space: pre-wrap; line-height: 1.4; }
            .refl-header th { background: #e8e8e8; text-align: left; font-weight: 700; font-size: 9.5px; text-transform: uppercase; }
            .footer { margin-top: 8px; font-size: 8px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 5px; }
            @media print {
              body { padding: 0; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
              .page { width: 100% !important; min-height: auto !important; padding: 0 !important; margin: 0 !important; }
              .page-break { page-break-before: always !important; break-before: page !important; height: 0 !important; display: block !important; margin: 0 !important; padding: 0 !important; }
              @page { margin: 8mm 10mm; size: A4 portrait; }
            }
          </style>
        </head>
        <body>
          <!-- PAGE 1: LESSON DEVELOPMENT & CURRICULUM ALIGNMENT -->
          <div class="page">
            <div class="school-header">
              <div class="school-brand">
                ${logoUrl ? `<img src="${logoUrl}" class="school-logo" alt="Crest"/>` : ''}
                <div>
                  <div class="school-name">${schoolNameStr}</div>
                  ${mottoStr ? `<div class="school-motto">"${mottoStr}"</div>` : ''}
                </div>
              </div>
              <div style="text-align: right;">
                <div style="font-size: 9.5px; font-weight: 800; color: #475569; text-transform: uppercase;">GES NaCCA Standards-Based</div>
                <div style="font-size: 8.5px; color: #64748b;">PART I: LESSON BLUEPRINT</div>
              </div>
            </div>

            <div class="title">STANDARDS-BASED LESSON PLAN</div>

            <!-- 1. Upper Metadata Table (5-Column Grid) -->
            <table>
              <colgroup>
                <col style="width:20%"/>
                <col style="width:20%"/>
                <col style="width:20%"/>
                <col style="width:20%"/>
                <col style="width:20%"/>
              </colgroup>
              <tbody>
                <tr>
                  <td class="meta-cell"><span class="meta-label">School:</span> ${val('school', schoolNameStr)}</td>
                  <td class="meta-cell"><span class="meta-label">Date:</span> ${val('date')}</td>
                  <td class="meta-cell"><span class="meta-label">Subject:</span> ${val('subject')}</td>
                  <td class="meta-cell"><span class="meta-label">Class/Form:</span> ${val('gradeLevel')}</td>
                  <td class="meta-cell"><span class="meta-label">Class Size:</span> ${val('classSize')}</td>
                </tr>
                <tr>
                  <td class="meta-cell"><span class="meta-label">Term:</span> ${val('term')}</td>
                  <td class="meta-cell"><span class="meta-label">Week:</span> ${val('week')}</td>
                  <td class="meta-cell"><span class="meta-label">Duration:</span> ${val('duration')}</td>
                  <td class="meta-cell"><span class="meta-label">Strand:</span> ${val('strand')}</td>
                  <td class="meta-cell"><span class="meta-label">Sub-Strand:</span> ${val('subStrand')}</td>
                </tr>
                <tr>
                  <td colspan="2" class="meta-cell"><span class="meta-label">Topic:</span> ${val('topic')}</td>
                  <td class="meta-cell"><span class="meta-label">Lesson:</span> ${val('lessonNumber', '1 of 1')}</td>
                  <td colspan="2" class="meta-cell"><span class="meta-label">Content Standard:</span><br/>${val('contentStandard', p.standards?.join(', ') || '')}</td>
                </tr>
                <tr>
                  <td colspan="2" class="meta-cell"><span class="meta-label">Indicator:</span><br/>${val('indicator', p.learningObjectives?.[0] || '')}</td>
                  <td colspan="3" class="meta-cell"><span class="meta-label">Performance Indicator(s):</span><br/>${val('performanceIndicator', p.learningObjectives?.join('; ') || '')}</td>
                </tr>
              </tbody>
            </table>

            <!-- 2. Curriculum Alignment Grid (2-Column Grid) -->
            <table>
              <colgroup>
                <col style="width:50%"/>
                <col style="width:50%"/>
              </colgroup>
              <tbody>
                <tr>
                  <td class="meta-cell"><strong style="display: block; margin-bottom: 2px; color: #0f172a;">Exemplars / Activities:</strong>${val('exemplars', getPlanExemplars(p))}</td>
                  <td class="meta-cell"><strong style="display: block; margin-bottom: 2px; color: #0f172a;">Core Competencies:</strong>${val('coreCompetencies')}</td>
                </tr>
                <tr>
                  <td class="meta-cell"><strong style="display: block; margin-bottom: 2px; color: #0f172a;">Teaching & Learning Resources (TLMs):</strong>${val('tlms', p.resources?.join(', ') || '')}</td>
                  <td class="meta-cell"><strong style="display: block; margin-bottom: 2px; color: #0f172a;">Key Vocabulary:</strong>${val('keywords', p.keyVocabulary?.join(', ') || '')}</td>
                </tr>
                <tr>
                  <td class="meta-cell"><strong style="display: block; margin-bottom: 2px; color: #0f172a;">Cross-Cutting Issues:</strong>${val('crossCuttingIssues', p.crossCurriculaLinks || '')}</td>
                  <td class="meta-cell"><strong style="display: block; margin-bottom: 2px; color: #0f172a;">Assessment:</strong>${val('assessment')}</td>
                </tr>
                <tr>
                  <td colspan="2" class="meta-cell"><strong style="display: block; margin-bottom: 2px; color: #0f172a;">Reference(s):</strong>${val('references')}</td>
                </tr>
              </tbody>
            </table>

            <!-- 3. Phased Lesson Development Table -->
            <table>
              <colgroup>
                <col style="width:15%"/>
                <col style="width:35%"/>
                <col style="width:35%"/>
                <col style="width:15%"/>
              </colgroup>
              <thead class="phase-header">
                <tr>
                  <th>Phase</th>
                  <th>Teacher Activities</th>
                  <th>Learner Activities</th>
                  <th>Resources</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td class="phase-label">PHASE 1:<br/>STARTER<br/><span style="font-weight:normal;color:#64748b">(10 min)</span></td>
                  <td class="content">${val('phases.starter.teacherActivities', p.introduction || '')}</td>
                  <td class="content">${val('phases.starter.learnerActivities', '')}</td>
                  <td>${val('phases.starter.resources', p.resources?.join(', ') || '')}</td>
                </tr>
                <tr>
                  <td class="phase-label">PHASE 2:<br/>MAIN ACTIVITY<br/><span style="font-weight:normal;color:#64748b">(35-40 min)</span></td>
                  <td class="content">${val('phases.mainActivity.teacherActivities', p.mainActivity || '')}</td>
                  <td class="content">${val('phases.mainActivity.learnerActivities', '')}</td>
                  <td>${val('phases.mainActivity.resources', p.resources?.join(', ') || '')}</td>
                </tr>
                <tr>
                  <td class="phase-label">PHASE 3:<br/>PLENARY<br/><span style="font-weight:normal;color:#64748b">(10 min)</span></td>
                  <td class="content">${val('phases.plenary.teacherActivities', p.plenary || '')}</td>
                  <td class="content">${val('phases.plenary.learnerActivities', '')}</td>
                  <td>${val('phases.plenary.resources', '')}</td>
                </tr>
              </tbody>
            </table>

            <!-- Page 1 Footer -->
            <div class="footer" style="display: flex; align-items: center; justify-content: space-between;">
              <span>Generated by TeacherSuite Curriculum Engine &bull; ${new Date().toLocaleDateString()}</span>
              <span style="font-family: monospace; font-size: 8px;">Page 1 of 2</span>
            </div>
          </div>

          <div class="page-break"></div>

          <!-- PAGE 2: ASSESSMENT, DIFFERENTIATION AND REFLECTION -->
          <div class="page">
            <div class="school-header">
              <div class="school-brand">
                ${logoUrl ? `<img src="${logoUrl}" class="school-logo" alt="Crest"/>` : ''}
                <div>
                  <div class="school-name">${schoolNameStr}</div>
                  ${mottoStr ? `<div class="school-motto">"${mottoStr}"</div>` : ''}
                </div>
              </div>
              <div style="text-align: right;">
                <div style="font-size: 9.5px; font-weight: 800; color: #475569; text-transform: uppercase;">NaCCA Inspection Blueprint</div>
                <div style="font-size: 8.5px; color: #64748b;">PART II: ASSESSMENT & REFLECTION</div>
              </div>
            </div>

            <div class="title">ASSESSMENT, DIFFERENTIATION AND REFLECTION</div>

            <!-- Formative Assessment Bank & Answer Key -->
            <table>
              <colgroup>
                <col style="width:80%"/>
                <col style="width:20%"/>
              </colgroup>
              <thead class="phase-header">
                <tr>
                  <th>Assessment Questions / Bank</th>
                  <th>Answer Key</th>
                </tr>
              </thead>
              <tbody>
                ${questionsHtml}
              </tbody>
            </table>

            <!-- 3-Tier Differentiation Matrix -->
            <table>
              <colgroup>
                <col style="width:33.333%"/>
                <col style="width:33.333%"/>
                <col style="width:33.333%"/>
              </colgroup>
              <thead class="phase-header">
                <tr>
                  <th>Learners Needing Support</th>
                  <th>Average Learners</th>
                  <th>Fast / Advanced Learners</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td class="meta-cell content">${val('differentiationMatrix.support', p.differentiation?.low || '')}</td>
                  <td class="meta-cell content">${val('differentiationMatrix.average', p.differentiation?.medium || '')}</td>
                  <td class="meta-cell content">${val('differentiationMatrix.advanced', p.differentiation?.high || '')}</td>
                </tr>
              </tbody>
            </table>

            <!-- RCA & Homework Box -->
            <table>
              <tbody>
                <tr>
                  <td class="meta-cell content">
                    <strong style="display: block; margin-bottom: 2px; color: #0f172a;">RCA / Real-Life Connection:</strong>
                    ${val('realLifeConnection', 'Relate the lesson concepts to local Ghanaian community contexts, markets, natural environments and daily problem-solving.')}
                  </td>
                </tr>
                <tr>
                  <td class="meta-cell content">
                    <strong style="display: block; margin-bottom: 2px; color: #0f172a;">Homework / Follow-up Tasks:</strong>
                    ${val('homework', 'Complete exercise questions in notebook and record real-life examples from home or community.')}
                  </td>
                </tr>
              </tbody>
            </table>

            <!-- 4-Column Teacher Reflection Table -->
            <table>
              <colgroup>
                <col style="width:25%"/>
                <col style="width:25%"/>
                <col style="width:25%"/>
                <col style="width:25%"/>
              </colgroup>
              <thead class="refl-header">
                <tr>
                  <th colspan="4">Teacher Reflection</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td class="meta-cell content" style="height: 52px; vertical-align: top;"><strong style="display: block; margin-bottom: 2px; color: #0f172a; font-size: 9px;">What went well:</strong></td>
                  <td class="meta-cell content" style="height: 52px; vertical-align: top;"><strong style="display: block; margin-bottom: 2px; color: #0f172a; font-size: 9px;">Challenges faced:</strong></td>
                  <td class="meta-cell content" style="height: 52px; vertical-align: top;"><strong style="display: block; margin-bottom: 2px; color: #0f172a; font-size: 9px;">Learners needing extra support:</strong></td>
                  <td class="meta-cell content" style="height: 52px; vertical-align: top;"><strong style="display: block; margin-bottom: 2px; color: #0f172a; font-size: 9px;">What I will do differently next lesson:</strong></td>
                </tr>
              </tbody>
            </table>

            <!-- Footer Note -->
            <div style="text-align: right; margin-top: 4px; margin-bottom: 4px;">
              <span style="font-size: 8.5px; font-family: monospace; color: #64748b; font-style: italic;">Prepared in GES/NaCCA Standards-Based Lesson Plan format.</span>
            </div>

            <!-- Approval Stamp (if approved / vetted) -->
            ${((p as any).vettingStatus === 'approved' || (p as any).vettedBy) ? `
              <div style="margin-top: 8px; padding-top: 6px; border-top: 2px dashed #059669; display: flex; align-items: center; justify-content: space-between;">
                <div style="font-size: 8px; color: #64748b; font-family: monospace;">
                  <strong style="color: #047857; text-transform: uppercase;">GES NaCCA Digital Authentication</strong><br/>
                  Verified Official School Document
                </div>
                <div style="border: 2px solid #059669; background: #ecfdf5; padding: 4px 10px; border-radius: 6px; font-size: 9px; color: #065f46; text-align: right;">
                  <strong style="text-transform: uppercase; font-size: 9px; display: block; color: #047857;">✔ APPROVED & DIGITALLY STAMPED</strong>
                  <div style="font-weight: 800; font-size: 10px; margin-top: 1px; color: #064e3b;">${(p as any).vettedBy || 'Headteacher & Director of Studies'}</div>
                  <div style="font-size: 7.5px; margin-top: 1px; color: #047857; font-family: monospace;">${(p as any).vettedAt ? new Date((p as any).vettedAt).toLocaleDateString() : new Date().toLocaleDateString()} · ${schoolNameStr}</div>
                </div>
              </div>
            ` : ''}

            <!-- NaCCA Security Barcode Footer -->
            <div style="margin-top: 6px; padding-top: 4px; border-top: 1px solid #cbd5e1; display: flex; align-items: center; justify-content: space-between; font-size: 7.5px; font-family: monospace; color: #64748b;">
              <div style="display: flex; align-items: center; gap: 8px;">
                <div style="width: 44px; height: 11px; background: #1e293b; border-radius: 2px; display: flex; align-items: center; justify-content: space-around; padding: 0 2px;">
                  <span style="width: 1px; height: 100%; background: #fff; display: inline-block;"></span>
                  <span style="width: 2px; height: 100%; background: #fff; display: inline-block;"></span>
                  <span style="width: 1px; height: 100%; background: #fff; display: inline-block;"></span>
                  <span style="width: 3px; height: 100%; background: #fff; display: inline-block;"></span>
                  <span style="width: 1px; height: 100%; background: #fff; display: inline-block;"></span>
                </div>
                <span>SEC-ID: GES-${(p as any).id ? String((p as any).id).substring(0, 8).toUpperCase() : 'DOC'}-STD</span>
              </div>
              <div>${schoolNameStr} &bull; Generated ${new Date().toLocaleDateString()} &bull; Page 2 of 2</div>
            </div>
          </div>
        </body>
        </html>
      `;
    }

    // Standard 1-page template
    return `
      <html>
      <head>
        <title>${p.topic} - GES NaCCA Lesson Plan</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap');
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body { font-family: 'Inter', system-ui, sans-serif; color: #1e293b; line-height: 1.5; font-size: 10.5px; }
          .page { width: 210mm; min-height: 297mm; margin: 0 auto; padding: 10mm 12mm; }
          .school-header { display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid #0f172a; padding-bottom: 8px; margin-bottom: 10px; }
          .school-brand { display: flex; align-items: center; gap: 10px; }
          .school-logo { height: 44px; max-width: 60px; object-fit: contain; border-radius: 6px; border: 1px solid #cbd5e1; padding: 2px; }
          .school-name { font-size: 15px; font-weight: 900; text-transform: uppercase; color: #0f172a; }
          .school-motto { font-size: 9.5px; font-style: italic; color: #64748b; }
          .title { text-align: center; font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; margin-bottom: 10px; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 10px; table-layout: fixed; }
          td, th { border: 1px solid #334155; padding: 6px 10px; vertical-align: top; font-size: 10.5px; line-height: 1.5; }
          .meta-cell { background: #fdf3ec; }
          .meta-label { font-weight: 700; display: inline; margin-right: 3px; }
          .phase-header th { background: #e2e8f0; text-align: left; font-weight: 700; font-size: 10px; text-transform: uppercase; letter-spacing: 0.03em; }
          .phase-label { font-weight: 700; text-transform: uppercase; font-size: 9.5px; background: #fdf3ec; }
          .content { white-space: pre-wrap; line-height: 1.55; }
          .refl-header th { background: #e2e8f0; text-align: left; font-weight: 700; font-size: 10px; text-transform: uppercase; }
          .refl-label { font-weight: 700; font-size: 9.5px; display: block; margin-bottom: 3px; }
          .footer { margin-top: 14px; text-align: center; font-size: 8px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 6px; }
          @media print {
            body { padding: 0; }
            .page { width: auto; min-height: auto; padding: 0; margin: 0; }
            @page { margin: 8mm 10mm; size: A4 portrait; }
          }
        </style>
      </head>
      <body>
        <div class="page">
          <div class="school-header">
            <div class="school-brand">
              ${logoUrl ? `<img src="${logoUrl}" class="school-logo" alt="Crest"/>` : ''}
              <div>
                <div class="school-name">${schoolNameStr}</div>
                ${mottoStr ? `<div class="school-motto">"${mottoStr}"</div>` : ''}
              </div>
            </div>
            <div style="text-align: right;">
              <div style="font-size: 10px; font-weight: 800; color: #475569; text-transform: uppercase;">GES NaCCA Standards-Based</div>
            </div>
          </div>

          <div class="title">STANDARDS-BASED LESSON PLAN</div>

          <!-- Header Info Table -->
          <table>
            <colgroup>
              <col style="width:16.666%"/>
              <col style="width:16.666%"/>
              <col style="width:16.666%"/>
              <col style="width:16.666%"/>
              <col style="width:16.666%"/>
              <col style="width:16.666%"/>
            </colgroup>
            <tbody>
              <tr>
                <td colspan="3" class="meta-cell"><span class="meta-label">School:</span> ${val('school', '')}</td>
                <td colspan="3" class="meta-cell"><span class="meta-label">Date:</span> ${val('date')}</td>
              </tr>
              <tr>
                <td colspan="2" class="meta-cell"><span class="meta-label">Subject:</span> ${val('subject')}</td>
                <td colspan="2" class="meta-cell"><span class="meta-label">Class/Form:</span> ${val('gradeLevel')}</td>
                <td colspan="2" class="meta-cell"><span class="meta-label">Class Size:</span> ${val('classSize')}</td>
              </tr>
              <tr>
                <td colspan="2" class="meta-cell"><span class="meta-label">Term:</span> ${val('term')}</td>
                <td colspan="2" class="meta-cell"><span class="meta-label">Week:</span> ${val('week')}</td>
                <td colspan="2" class="meta-cell"><span class="meta-label">Duration:</span> ${val('duration')}</td>
              </tr>
              <tr>
                <td colspan="3" class="meta-cell"><span class="meta-label">Strand:</span> ${val('strand')}</td>
                <td colspan="3" class="meta-cell"><span class="meta-label">Sub-Strand:</span> ${val('subStrand')}</td>
              </tr>
              <tr>
                <td colspan="6" class="meta-cell"><span class="meta-label">Topic:</span> ${val('topic')}</td>
              </tr>
              <tr>
                <td colspan="3" class="meta-cell"><span class="meta-label">Content Standard:</span><br/>${val('contentStandard', p.standards?.join(', ') || '')}</td>
                <td colspan="2" class="meta-cell"><span class="meta-label">Indicator(s):</span><br/>${val('indicator', p.learningObjectives?.[0] || '')}</td>
                <td colspan="1" class="meta-cell"><span class="meta-label">Lesson:</span> ${val('lessonNumber', '1 of 1')}</td>
              </tr>
              <tr>
                <td colspan="6" class="meta-cell"><span class="meta-label">Performance Indicator(s):</span><br/>${val('performanceIndicator', p.learningObjectives?.join('; ') || '')}</td>
              </tr>
              <tr>
                <td colspan="6" class="meta-cell"><span class="meta-label">Exemplars / Activities:</span><br/>${val('exemplars', getPlanExemplars(p))}</td>
              </tr>
              <tr>
                <td colspan="6" class="meta-cell"><span class="meta-label">Core Competencies:</span><br/>${val('coreCompetencies')}</td>
              </tr>
              <tr>
                <td colspan="6" class="meta-cell"><span class="meta-label">Reference(s):</span> ${val('references')}</td>
              </tr>
              <tr>
                <td colspan="6" class="meta-cell"><span class="meta-label">Teaching & Learning Resources (TLMs):</span> ${val('tlms', p.resources?.join(', ') || '')}</td>
              </tr>
              <tr>
                <td colspan="6" class="meta-cell"><span class="meta-label">Key Vocabulary:</span> ${val('keywords', p.keyVocabulary?.join(', ') || '')}</td>
              </tr>
              <tr>
                <td colspan="6" class="meta-cell"><span class="meta-label">Cross-Cutting Issues:</span> ${val('crossCuttingIssues', p.crossCurriculaLinks || '')}</td>
              </tr>
              <tr>
                <td colspan="6" class="meta-cell"><span class="meta-label">Assessment:</span> ${val('assessment')}</td>
              </tr>
            </tbody>
          </table>

          <!-- Phases Table — 4 columns -->
          <table>
            <thead class="phase-header">
              <tr>
                <th style="width:14%">Phase</th>
                <th style="width:35%">Teacher Activities</th>
                <th style="width:35%">Learner Activities</th>
                <th style="width:16%">Resources</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td class="phase-label">PHASE 1:<br/>STARTER<br/><span style="font-weight:normal;color:#64748b">(10 min)</span></td>
                <td class="content">${val('phases.starter.teacherActivities', p.introduction || '')}</td>
                <td class="content">${val('phases.starter.learnerActivities', '')}</td>
                <td>${val('phases.starter.resources', p.resources?.join(', ') || '')}</td>
              </tr>
              <tr>
                <td class="phase-label">PHASE 2:<br/>MAIN ACTIVITY<br/><span style="font-weight:normal;color:#64748b">(35-40 min)</span></td>
                <td class="content">${val('phases.mainActivity.teacherActivities', p.mainActivity || '')}</td>
                <td class="content">${val('phases.mainActivity.learnerActivities', '')}</td>
                <td>${val('phases.mainActivity.resources', p.resources?.join(', ') || '')}</td>
              </tr>
              <tr>
                <td class="phase-label">PHASE 3:<br/>PLENARY<br/><span style="font-weight:normal;color:#64748b">(10 min)</span></td>
                <td class="content">${val('phases.plenary.teacherActivities', p.plenary || '')}</td>
                <td class="content">${val('phases.plenary.learnerActivities', '')}</td>
                <td>${val('phases.plenary.resources', '')}</td>
              </tr>
            </tbody>
          </table>

          <!-- Teacher Reflection -->
          <table>
            <thead class="refl-header">
              <tr><th colspan="3">Teacher Reflection</th></tr>
            </thead>
            <tbody>
              <tr>
                <td class="meta-cell" style="width:33%; height: 50px; vertical-align: top;"><span class="refl-label">What went well:</span></td>
                <td class="meta-cell" style="width:33%; height: 50px; vertical-align: top;"><span class="refl-label">Challenges faced:</span></td>
                <td class="meta-cell" style="width:34%; height: 50px; vertical-align: top;"><span class="refl-label">Learners needing extra support:</span></td>
              </tr>
            </tbody>
          </table>

          <div class="footer">
            Generated by TeacherSuite Curriculum Engine &bull; ${new Date().toLocaleDateString()}
          </div>

          ${((p as any).vettingStatus === 'approved' || (p as any).vettedBy) ? `
            <div style="margin-top: 15px; padding-top: 10px; border-top: 2px dashed #059669; display: flex; align-items: center; justify-content: space-between;">
              <div style="font-size: 8.5px; color: #64748b; font-family: monospace;">
                <strong style="color: #047857;">GES NaCCA DIGITAL AUTHENTICATION</strong><br/>
                Verified Official School Document
              </div>
              <div style="border: 2px solid #059669; background: #ecfdf5; padding: 6px 14px; border-radius: 8px; font-size: 10px; color: #065f46; text-align: right;">
                <strong style="text-transform: uppercase; font-size: 10px; display: block; color: #047857;">✔ APPROVED & DIGITALLY STAMPED</strong>
                <div style="font-weight: 800; font-size: 11px; margin-top: 2px; color: #064e3b;">${(p as any).vettedBy || 'Headteacher & Director of Studies'}</div>
                <div style="font-size: 8.5px; margin-top: 1px; color: #047857; font-family: monospace;">${(p as any).vettedAt ? new Date((p as any).vettedAt).toLocaleDateString() : new Date().toLocaleDateString()} · ${p.school || schoolData?.name || 'GES Basic School'}</div>
              </div>
            </div>
          ` : ''}
        </div>
      </body>
      </html>
    `;
  };

   const handlePrint = () => {
    if (!plan) return;
    const activePlan: LessonPlan = (isEditingNacca && naccaDraft) ? naccaDraft : plan;
    
    const iframe = document.createElement('iframe');
    iframe.style.position = 'absolute';
    iframe.style.width = '0px';
    iframe.style.height = '0px';
    iframe.style.border = 'none';
    iframe.style.visibility = 'hidden';
    iframe.style.left = '-1000px';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) return;

    let htmlContent: string;

    // Use NaCCA tabular format when that design is active
    if (designId === 'nacca') {
      htmlContent = buildNaccaPrintHtml(activePlan);
    } else {
      // Generic section-based print for other designs
      const sectionsHtml = activeOrder
        .map(id => {
          const content = plan[id as keyof LessonPlan];
          if (!content) return '';
          const label = customLabels[id] || id;
          
          let contentHtml = '';
          if (id === 'rubric' && Array.isArray(content)) {
              contentHtml = `
                <table class="rubric-table">
                  <thead>
                    <tr><th>Criteria</th><th>Excellent</th><th>Good</th><th>Fair</th><th>Pts</th></tr>
                  </thead>
                  <tbody>
                    ${content.map((item: any) => `
                      <tr>
                        <td class="bold">${item.criteria}</td>
                        <td>${item.excellent}</td>
                        <td>${item.good}</td>
                        <td>${item.fair}</td>
                        <td class="center">${item.points}</td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              `;
          } else if (id === 'differentiation' && typeof content === 'object') {
              contentHtml = Object.entries(content).map(([k, v]) => `<div><span class="bold">${k.toUpperCase()}:</span> ${v}</div>`).join('');
          } else if (Array.isArray(content)) {
              contentHtml = `<ul>${content.map(i => `<li>${i}</li>`).join('')}</ul>`;
          } else {
              contentHtml = `<div class="pre-wrap">${String(content)}</div>`;
          }
          
          return `<div class="section"><h3>${label}</h3>${contentHtml}</div>`;
      }).join('');

      htmlContent = `
        <html>
          <head>
            <title>${plan.topic}</title>
            <style>
              @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;700;800&display=swap');
              body { font-family: 'Inter', system-ui, sans-serif; padding: 40px; color: #1e293b; line-height: 1.6; font-size: ${baseFontSize}px; }
              .header { border-bottom: 4px solid #0f172a; padding-bottom: 20px; margin-bottom: 30px; }
              h1 { margin: 0; font-size: 32px; font-weight: 800; letter-spacing: -0.02em; }
              .meta { font-size: 14px; color: #64748b; font-weight: 700; text-transform: uppercase; margin-top: 8px; letter-spacing: 0.1em; }
              .section { margin-bottom: 25px; page-break-inside: avoid; }
              h3 { font-size: 12px; font-weight: 900; text-transform: uppercase; color: #4f46e5; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; margin-bottom: 12px; letter-spacing: 0.15em; }
              .bold { font-weight: 700; }
              .center { text-align: center; }
              .pre-wrap { white-space: pre-wrap; }
              ul { padding-left: 20px; margin: 0; }
              li { margin-bottom: 8px; }
              .rubric-table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 0.85em; }
              .rubric-table th, .rubric-table td { border: 1px solid #e2e8f0; padding: 10px; text-align: left; }
              .rubric-table th { background: #f8fafc; font-weight: 800; text-transform: uppercase; font-size: 10px; letter-spacing: 0.05em; }
              @media print {
                body { padding: 0; }
                @page { margin: 1cm; size: portrait; }
              }
            </style>
          </head>
          <body>
            <div class="header">
              <h1>${plan.topic}</h1>
              <div class="meta">${plan.gradeLevel} &bull; ${plan.subject} &bull; ${plan.duration}</div>
            </div>
            ${sectionsHtml}
            <div style="margin-top: 40px; border-top: 1px solid #eee; padding-top: 10px; font-size: 10px; color: #999; text-align: center;">
              Generated by TeacherSuite Curriculum Engine &bull; ${new Date().toLocaleDateString()}
            </div>
          </body>
        </html>
      `;
    }

    doc.open();
    doc.write(htmlContent);
    doc.close();

    // Give the browser time to render the frame before triggering the print
    setTimeout(() => {
        if (iframe.contentWindow) {
            iframe.contentWindow.focus();
            iframe.contentWindow.print();
        }
        // Cleanup
        setTimeout(() => {
            if (document.body.contains(iframe)) {
                document.body.removeChild(iframe);
            }
        }, 3000);
    }, 500);
  };

  const handleExportClick = (format: 'pdf' | 'docx' | 'txt') => {
    if (!plan) return;
    if (format === 'pdf') {
      executePDFExport();
      return;
    }
    setExportFormat(format);
    if (designId === 'nacca') {
      setExportSelection(new Set(NACCA_EXPORT_SECTIONS.map(s => s.id)));
    } else {
      setExportSelection(new Set(activeOrder));
    }
    setShowExportModal(true);
  };

  const executeExport = () => {
    if (!plan) return;
    setShowExportModal(false);
    
    if (exportFormat === 'pdf') {
      executePDFExport();
    } else if (exportFormat === 'docx') {
      executeDOCXExport();
    } else if (exportFormat === 'txt') {
      executeTXTExport();
    }
  };

  const saveFile = (blob: Blob, name: string) => {
    try {
      if (typeof (FileSaver as any)?.saveAs === 'function') {
        (FileSaver as any).saveAs(blob, name);
      } else if (typeof (FileSaver as any) === 'function') {
        (FileSaver as any)(blob, name);
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        }, 200);
      }
    } catch (err) {
      console.warn('FileSaver fallback to object URL download:', err);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 200);
    }
  };

  const executePDFExport = async () => {
    if (!contentRef.current) return;
    setIsExporting(true);
    const prevZoom = zoomLevel;
    setZoomLevel(100);

    try {
      const html2pdfLib = await loadHtml2Pdf();
      // Wait for zoom to apply
      await new Promise(r => setTimeout(r, 600));
      if (!plan) return;
      const opt = { 
        margin: [0.3, 0.3, 0.3, 0.3], 
        filename: `Lesson_${plan.topic.replace(/\s+/g, '_')}.pdf`, 
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 3, useCORS: true, logging: false }, 
        jsPDF: { unit: 'in', format: 'a4', orientation: designId === 'nacca' ? 'portrait' : 'landscape' },
        pagebreak: { mode: ['css', 'legacy'] }
      };
      await html2pdfLib().set(opt).from(contentRef.current).save();
      notify('PDF downloaded successfully!');
    } catch (e) {
      console.error('PDF export failed:', e);
      notify('PDF export encountered an issue. Opening browser print dialog as fallback...');
      handlePrint();
    } finally {
      setIsExporting(false);
      setZoomLevel(prevZoom);
    }
  };

  const toggleExportSection = (id: string) => {
    const newSet = new Set(exportSelection);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setExportSelection(newSet);
  };

  const executeTXTExport = () => {
    if (!plan) return;
    const activePlan: LessonPlan = (isEditingNacca && naccaDraft) ? naccaDraft : plan;

    if (designId !== 'nacca') {
      const textContent = activeOrder
        .filter(id => exportSelection.has(id))
        .map(id => {
          const content = activePlan[id as keyof LessonPlan];
          if (!content) return '';
          const label = customLabels[id] || id;
          let text = `--- ${label.toUpperCase()} ---\n`;
          
          if (typeof content === 'object' && content !== null) {
            if (Array.isArray(content)) {
              if (id === 'rubric') {
                text += (content as any[]).map(i => `${i.criteria}: ${i.points}pts`).join('\n');
              } else {
                text += (content as string[]).map(i => `• ${i}`).join('\n');
              }
            } else {
              text += Object.entries(content).map(([k, v]) => `${k.toUpperCase()}: ${v}`).join('\n');
            }
          } else {
            text += String(content);
          }
          return text + '\n\n';
        }).join('');
      
      const blob = new Blob([`${activePlan.topic}\n${activePlan.gradeLevel} - ${activePlan.subject}\n\n${textContent}`], { type: "text/plain;charset=utf-8" });
      saveFile(blob, `Lesson_${(activePlan.topic || 'Plan').replace(/\s+/g, '_')}.txt`);
      notify('Text file downloaded successfully!');
      return;
    }

    const schoolName = activePlan.school || (schoolData as any)?.name || 'GES Basic School';
    const schoolMotto = activePlan.schoolMotto || (schoolData as any)?.schoolMotto || '';
    const dateStr = activePlan.date ? formatDateValue(activePlan.date) : '';
    
    let txt = `========================================================================\n`;
    txt += `              GES NaCCA STANDARDS-BASED LESSON PLAN\n`;
    if (schoolName) txt += `              ${schoolName.toUpperCase()}\n`;
    if (schoolMotto) txt += `              "${schoolMotto}"\n`;
    txt += `========================================================================\n\n`;

    if (exportSelection.has('metadata')) {
      txt += `[SCHOOL & CLASS INFORMATION]\n`;
      txt += `• School: ${schoolName}\n`;
      txt += `• Date: ${dateStr || 'Not specified'}\n`;
      txt += `• Subject: ${activePlan.subject || 'Not specified'}\n`;
      txt += `• Class/Form: ${activePlan.gradeLevel || 'Not specified'}\n`;
      txt += `• Class Size: ${(activePlan as any).classSize || 'Not specified'}\n`;
      txt += `• Term: ${(activePlan as any).term || 'Not specified'}\n`;
      txt += `• Week: ${(activePlan as any).week || 'Not specified'}\n`;
      txt += `• Duration: ${activePlan.duration || 'Not specified'}\n`;
      txt += `• Strand: ${(activePlan as any).strand || 'Not specified'}\n`;
      txt += `• Sub-Strand: ${(activePlan as any).subStrand || 'Not specified'}\n`;
      txt += `• Topic: ${activePlan.topic || 'Not specified'}\n\n`;
    }

    if (exportSelection.has('standards')) {
      const contentStd = (activePlan as any).contentStandard || (Array.isArray(activePlan.standards) ? activePlan.standards.join(', ') : activePlan.standards) || 'Not specified';
      const ind = (activePlan as any).indicator || (Array.isArray(activePlan.learningObjectives) ? activePlan.learningObjectives[0] : activePlan.learningObjectives) || 'Not specified';
      const lessonNum = (activePlan as any).lessonNumber || '1 of 1';
      const perfInd = (activePlan as any).performanceIndicator || (Array.isArray(activePlan.learningObjectives) ? activePlan.learningObjectives.join('; ') : '') || 'Not specified';
      const exemplars = (activePlan as any).exemplars || getPlanExemplars(activePlan) || 'Not specified';
      const coreComp = (activePlan as any).coreCompetencies || 'Not specified';
      const refs = (activePlan as any).references || 'Not specified';

      txt += `[CURRICULUM STANDARDS & COMPETENCIES]\n`;
      txt += `• Content Standard: ${contentStd}\n`;
      txt += `• Indicator(s): ${ind}\n`;
      txt += `• Lesson: ${lessonNum}\n`;
      txt += `• Performance Indicator(s): ${perfInd}\n`;
      txt += `• Exemplars / Activities: ${exemplars}\n`;
      txt += `• Core Competencies: ${coreComp}\n`;
      txt += `• Reference(s): ${refs}\n\n`;
    }

    if (exportSelection.has('resources')) {
      const tlms = (activePlan as any).tlms || (Array.isArray(activePlan.resources) ? activePlan.resources.join(', ') : activePlan.resources) || 'Not specified';
      const vocab = (activePlan as any).keywords || (Array.isArray(activePlan.keyVocabulary) ? activePlan.keyVocabulary.join(', ') : activePlan.keyVocabulary) || 'Not specified';
      const crossCutting = (activePlan as any).crossCuttingIssues || activePlan.crossCurriculaLinks || 'Not specified';
      const assess = (activePlan as any).assessment || 'Not specified';

      txt += `[TEACHING RESOURCES & KEY VOCABULARY]\n`;
      txt += `• Teaching & Learning Resources (TLMs): ${tlms}\n`;
      txt += `• Key Vocabulary: ${vocab}\n`;
      txt += `• Cross-Cutting Issues: ${crossCutting}\n`;
      txt += `• Assessment: ${assess}\n\n`;
    }

    if (exportSelection.has('phases')) {
      const p1Teacher = (activePlan as any).phases?.starter?.teacherActivities || activePlan.introduction || 'Not specified';
      const p1Learner = (activePlan as any).phases?.starter?.learnerActivities || 'Not specified';
      const p1Res = (activePlan as any).phases?.starter?.resources || (Array.isArray(activePlan.resources) ? activePlan.resources.join(', ') : activePlan.resources) || 'Not specified';

      const p2Teacher = (activePlan as any).phases?.mainActivity?.teacherActivities || activePlan.mainActivity || 'Not specified';
      const p2Learner = (activePlan as any).phases?.mainActivity?.learnerActivities || 'Not specified';
      const p2Res = (activePlan as any).phases?.mainActivity?.resources || (Array.isArray(activePlan.resources) ? activePlan.resources.join(', ') : activePlan.resources) || 'Not specified';

      const p3Teacher = (activePlan as any).phases?.plenary?.teacherActivities || activePlan.plenary || 'Not specified';
      const p3Learner = (activePlan as any).phases?.plenary?.learnerActivities || 'Not specified';
      const p3Res = (activePlan as any).phases?.plenary?.resources || 'Not specified';

      txt += `[3-PHASE LESSON ACTIVITIES]\n\n`;
      txt += `--- PHASE 1: STARTER (10 min) ---\n`;
      txt += `• Teacher Activities:\n${p1Teacher}\n`;
      txt += `• Learner Activities:\n${p1Learner}\n`;
      txt += `• Resources: ${p1Res}\n\n`;

      txt += `--- PHASE 2: MAIN ACTIVITY (35-40 min) ---\n`;
      txt += `• Teacher Activities:\n${p2Teacher}\n`;
      txt += `• Learner Activities:\n${p2Learner}\n`;
      txt += `• Resources: ${p2Res}\n\n`;

      txt += `--- PHASE 3: PLENARY (10 min) ---\n`;
      txt += `• Teacher Activities:\n${p3Teacher}\n`;
      txt += `• Learner Activities:\n${p3Learner}\n`;
      txt += `• Resources: ${p3Res}\n\n`;
    }

    if (exportSelection.has('reflection')) {
      const wentWell = (activePlan as any).teacherReflection?.wentWell || 'Not specified';
      const challenges = (activePlan as any).teacherReflection?.challenges || 'Not specified';
      const extraSupport = (activePlan as any).teacherReflection?.extraSupport || 'Not specified';

      txt += `[TEACHER REFLECTION & EVALUATION]\n`;
      txt += `• What went well: ${wentWell}\n`;
      txt += `• Challenges faced: ${challenges}\n`;
      txt += `• Learners needing extra support: ${extraSupport}\n\n`;
    }

    if ((activePlan as any).vettingStatus === 'approved') {
      txt += `========================================================================\n`;
      txt += `✔ GES NaCCA DIGITAL AUTHENTICATION & STAMP\n`;
      txt += `• Status: APPROVED & DIGITALLY STAMPED\n`;
      txt += `• Vetted By: ${(activePlan as any).vettedBy || 'Headteacher & Director of Studies'}\n`;
      txt += `• Vetted At: ${(activePlan as any).vettedAt ? new Date((activePlan as any).vettedAt).toLocaleDateString() : new Date().toLocaleDateString()}\n`;
      txt += `========================================================================\n\n`;
    }

    txt += `Generated via TeacherSuite · Official GES NaCCA Standards-Based Format\n`;

    const blob = new Blob([txt], { type: "text/plain;charset=utf-8" });
    saveFile(blob, `Lesson_${(activePlan.topic || 'Plan').replace(/\s+/g, '_')}_NaCCA.txt`);
    notify('Text file downloaded successfully!');
  };

  const executeDOCXExport = async () => {
    if (!plan) return;
    setIsExporting(true);
    try {
      const activePlan: LessonPlan = (isEditingNacca && naccaDraft) ? naccaDraft : plan;

      if (designId !== 'nacca') {
        const sections = activeOrder
          .filter(id => exportSelection.has(id))
          .map(id => {
            const content = activePlan[id as keyof LessonPlan];
            if (!content) return null;
            const paragraphs = [new Paragraph({ children: [new TextRun({ text: customLabels[id] || id, bold: true, size: 24 })], spacing: { before: 400, after: 200 } })];
            
            if (id === 'differentiation' && typeof content === 'object') {
              Object.entries(content).forEach(([k,v]) => {
                paragraphs.push(new Paragraph({ children: [new TextRun({ text: `${k.toUpperCase()}: `, bold: true }), new TextRun({ text: String(v) })], spacing: { after: 100 } }));
              });
            } else if (Array.isArray(content)) {
              content.forEach(item => paragraphs.push(new Paragraph({ text: `• ${item}`, spacing: { after: 100 } })));
            } else {
              paragraphs.push(new Paragraph({ text: String(content), spacing: { after: 100 } }));
            }
            return { paragraphs };
          }).filter(Boolean);

        const docChildren: any[] = [
          new Paragraph({ text: activePlan.topic, heading: HeadingLevel.TITLE }),
          new Paragraph({ text: `${activePlan.gradeLevel} • ${activePlan.subject} • ${activePlan.duration}`, spacing: { after: 400 } }),
        ];
        sections.forEach(s => s && docChildren.push(...s.paragraphs));

        const doc = new Document({ sections: [{ properties: { page: { size: { orientation: 'landscape' } } }, children: docChildren }] });
        const blob = await Packer.toBlob(doc);
        saveFile(blob, `Lesson_${activePlan.topic.replace(/\s+/g, '_')}.docx`);
        notify('Word document downloaded successfully!');
        return;
      }

      // --- Authentic GES NaCCA Word Document Export (Identical to Onscreen Layout) ---
      const borderDef = { style: BorderStyle.SINGLE, size: 1, color: '1E243D' };
      const borders = { top: borderDef, bottom: borderDef, left: borderDef, right: borderDef };
      const noneBorder = { style: BorderStyle.NONE, size: 0, color: 'auto' };
      const borderNone = { top: noneBorder, bottom: noneBorder, left: noneBorder, right: noneBorder };
      const cellShading = { fill: 'FDF3EC' };
      const headerShading = { fill: 'E8E8E8' };
      const whiteShading = { fill: 'FFFFFF' };
      const cellMargins = { top: 80, bottom: 80, left: 120, right: 120 };

      const makeCell = (
        label: string | null,
        value: string | undefined | null,
        options?: {
          colSpan?: number;
          widthPct?: number;
          isHeader?: boolean;
          isBlockLabel?: boolean;
          allowEmpty?: boolean;
          shading?: { fill: string };
          align?: (typeof AlignmentType)[keyof typeof AlignmentType];
        }
      ) => {
        const children: Paragraph[] = [];
        const paraAlignment = options?.align || AlignmentType.LEFT;

        if (options?.isHeader) {
          children.push(new Paragraph({
            alignment: paraAlignment,
            children: [new TextRun({ text: label || '', bold: true, size: 19, color: '0F172A' })],
            spacing: { before: 30, after: 30 },
          }));
        } else if (options?.isBlockLabel) {
          if (label) {
            children.push(new Paragraph({
              alignment: paraAlignment,
              children: [new TextRun({ text: label, bold: true, size: 18, color: '0F172A' })],
              spacing: { before: 20, after: 20 },
            }));
          }
          const valText = value != null && String(value).trim() !== '' ? String(value).trim() : '';
          if (!valText) {
            if (options?.allowEmpty) {
              children.push(new Paragraph({
                alignment: paraAlignment,
                children: [new TextRun({ text: '' })],
                spacing: { before: 0, after: 600 },
              }));
            } else {
              children.push(new Paragraph({
                alignment: paraAlignment,
                children: [new TextRun({ text: 'Not specified', italics: true, size: 18, color: '64748B' })],
                spacing: { before: 0, after: 20 },
              }));
            }
          } else {
            valText.split('\n').forEach((line, idx) => {
              children.push(new Paragraph({
                alignment: paraAlignment,
                children: [new TextRun({ text: line, size: 18, color: '1E293B' })],
                spacing: { before: idx === 0 ? 0 : 20, after: 20 },
              }));
            });
          }
        } else {
          // Inline label (e.g. "School: GES Basic School")
          const valText = value != null && String(value).trim() !== '' ? String(value).trim() : '';
          children.push(new Paragraph({
            alignment: paraAlignment,
            children: [
              new TextRun({ text: label ? `${label} ` : '', bold: true, size: 18, color: '0F172A' }),
              new TextRun({ 
                text: valText || 'Not specified', 
                size: 18, 
                color: valText ? '1E293B' : '64748B', 
                italics: !valText 
              }),
            ],
            spacing: { before: 20, after: 20 },
          }));
        }

        return new TableCell({
          borders,
          columnSpan: options?.colSpan,
          width: options?.widthPct ? { size: options.widthPct, type: WidthType.PERCENTAGE } : undefined,
          shading: options?.shading || cellShading,
          margins: cellMargins,
          children,
        });
      };

      const docChildren: any[] = [];

      // 1. Institutional Header Banner
      const schoolName = activePlan.school || (schoolData as any)?.name || 'GES Basic School';
      const schoolMotto = activePlan.schoolMotto || (schoolData as any)?.schoolMotto;

      const headerTable = new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        columnWidths: [7850, 2616],
        rows: [
          new TableRow({
            children: [
              new TableCell({
                borders: borderNone,
                width: { size: 75, type: WidthType.PERCENTAGE },
                children: [
                  new Paragraph({
                    children: [new TextRun({ text: schoolName.toUpperCase(), bold: true, size: 26, color: '0F172A' })],
                    spacing: { after: 30 }
                  }),
                  ...(schoolMotto ? [
                    new Paragraph({
                      children: [new TextRun({ text: `"${schoolMotto}"`, italics: true, size: 18, color: '475569' })],
                    })
                  ] : [])
                ]
              }),
              new TableCell({
                borders: borderNone,
                width: { size: 25, type: WidthType.PERCENTAGE },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    children: [
                      new TextRun({
                        text: ' OFFICIAL GES NaCCA SHEET ',
                        bold: true,
                        size: 15,
                        color: '334155',
                      })
                    ]
                  })
                ]
              })
            ]
          })
        ]
      });

      const isComprehensiveFormat = currentFormat === 'comprehensive' || activePlan.planFormat === 'comprehensive';

      if (isComprehensiveFormat) {
        const compDocChildren: any[] = [];
        const dateStr = activePlan.date ? formatDateValue(activePlan.date) : '';

        // 1. Institutional Header Banner
        compDocChildren.push(
          headerTable,
          new Paragraph({
            children: [new TextRun({ text: '_________________________________________________________________________________' })],
            spacing: { before: 20, after: 120 }
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: 'STANDARDS-BASED LESSON PLAN', bold: true, size: 22, color: '1E293B' })],
            spacing: { before: 40, after: 200 }
          })
        );

        // 2. Page 1: 5-Column Upper Metadata Grid
        const compMetaRows: TableRow[] = [
          new TableRow({
            children: [
              makeCell('School:', schoolName, { widthPct: 20 }),
              makeCell('Date:', dateStr, { widthPct: 20 }),
              makeCell('Subject:', activePlan.subject, { widthPct: 20 }),
              makeCell('Class/Form:', activePlan.gradeLevel, { widthPct: 20 }),
              makeCell('Class Size:', (activePlan as any).classSize, { widthPct: 20 }),
            ]
          }),
          new TableRow({
            children: [
              makeCell('Term:', (activePlan as any).term, { widthPct: 20 }),
              makeCell('Week:', (activePlan as any).week, { widthPct: 20 }),
              makeCell('Duration:', activePlan.duration, { widthPct: 20 }),
              makeCell('Strand:', (activePlan as any).strand, { widthPct: 20 }),
              makeCell('Sub-Strand:', (activePlan as any).subStrand, { widthPct: 20 }),
            ]
          }),
          new TableRow({
            children: [
              makeCell('Topic:', activePlan.topic, { colSpan: 2, widthPct: 40, isBlockLabel: true }),
              makeCell('Lesson:', (activePlan as any).lessonNumber || '1 of 1', { colSpan: 1, widthPct: 20, isBlockLabel: true }),
              makeCell('Content Standard:', (activePlan as any).contentStandard || (Array.isArray(activePlan.standards) ? activePlan.standards.join(', ') : activePlan.standards), { colSpan: 2, widthPct: 40, isBlockLabel: true }),
            ]
          }),
          new TableRow({
            children: [
              makeCell('Indicator:', (activePlan as any).indicator || (Array.isArray(activePlan.learningObjectives) ? activePlan.learningObjectives[0] : activePlan.learningObjectives), { colSpan: 2, widthPct: 40, isBlockLabel: true }),
              makeCell('Performance Indicator(s):', (activePlan as any).performanceIndicator || (Array.isArray(activePlan.learningObjectives) ? activePlan.learningObjectives.join('; ') : ''), { colSpan: 3, widthPct: 60, isBlockLabel: true }),
            ]
          })
        ];

        compDocChildren.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            columnWidths: [2093, 2093, 2093, 2093, 2094],
            rows: compMetaRows,
          }),
          new Paragraph({ text: '', spacing: { before: 80, after: 80 } })
        );

        // 3. Page 1: 2-Column Curriculum Alignment Grid
        const compAlignRows: TableRow[] = [
          new TableRow({
            children: [
              makeCell('Exemplars / Activities:', (activePlan as any).exemplars || getPlanExemplars(activePlan), { widthPct: 50, isBlockLabel: true }),
              makeCell('Core Competencies:', (activePlan as any).coreCompetencies, { widthPct: 50, isBlockLabel: true }),
            ]
          }),
          new TableRow({
            children: [
              makeCell('Teaching & Learning Resources (TLMs):', (activePlan as any).tlms || (Array.isArray(activePlan.resources) ? activePlan.resources.join(', ') : activePlan.resources), { widthPct: 50, isBlockLabel: true }),
              makeCell('Key Vocabulary:', (activePlan as any).keywords || (Array.isArray(activePlan.keyVocabulary) ? activePlan.keyVocabulary.join(', ') : activePlan.keyVocabulary), { widthPct: 50, isBlockLabel: true }),
            ]
          }),
          new TableRow({
            children: [
              makeCell('Cross-Cutting Issues:', (activePlan as any).crossCuttingIssues || activePlan.crossCurriculaLinks, { widthPct: 50, isBlockLabel: true }),
              makeCell('Assessment:', (activePlan as any).assessment, { widthPct: 50, isBlockLabel: true }),
            ]
          }),
          new TableRow({
            children: [
              makeCell('Reference(s):', (activePlan as any).references, { colSpan: 2, widthPct: 100, isBlockLabel: true }),
            ]
          })
        ];

        compDocChildren.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            columnWidths: [5233, 5233],
            rows: compAlignRows,
          }),
          new Paragraph({ text: '', spacing: { before: 80, after: 80 } })
        );

        // 4. Page 1: Phased Lesson Development Table (with 4 sub-activities for Phase 2)
        const p1Teacher = (activePlan as any).phases?.starter?.teacherActivities || activePlan.introduction;
        const p1Learner = (activePlan as any).phases?.starter?.learnerActivities;
        const p1Res = (activePlan as any).phases?.starter?.resources || (Array.isArray(activePlan.resources) ? activePlan.resources.join(', ') : activePlan.resources);

        const p3Teacher = (activePlan as any).phases?.plenary?.teacherActivities || activePlan.plenary;
        const p3Learner = (activePlan as any).phases?.plenary?.learnerActivities;
        const p3Res = (activePlan as any).phases?.plenary?.resources;

        const compPhaseRows: TableRow[] = [
          new TableRow({
            children: [
              makeCell('Phase', null, { widthPct: 15, isHeader: true, shading: headerShading }),
              makeCell('Teacher Activities', null, { widthPct: 35, isHeader: true, shading: headerShading }),
              makeCell('Learner Activities', null, { widthPct: 35, isHeader: true, shading: headerShading }),
              makeCell('Resources', null, { widthPct: 15, isHeader: true, shading: headerShading }),
            ]
          }),
          new TableRow({
            children: [
              makeCell('PHASE 1:\nSTARTER\n(10 min)', null, { widthPct: 15, isBlockLabel: true }),
              makeCell(null, p1Teacher, { widthPct: 35, shading: whiteShading, isBlockLabel: true }),
              makeCell(null, p1Learner, { widthPct: 35, shading: whiteShading, isBlockLabel: true }),
              makeCell(null, p1Res, { widthPct: 15, shading: whiteShading, isBlockLabel: true }),
            ]
          })
        ];

        if (activePlan.mainActivitiesList && activePlan.mainActivitiesList.length > 0) {
          activePlan.mainActivitiesList.forEach((act, actIdx) => {
            compPhaseRows.push(
              new TableRow({
                children: [
                  makeCell(actIdx === 0 ? 'PHASE 2:\nMAIN ACTIVITY 1\n(10 min)' : `ACTIVITY ${actIdx + 1}\n(${act.duration || (actIdx === 3 ? '5 min' : '10 min')})`, null, { widthPct: 15, isBlockLabel: true }),
                  makeCell(null, act.teacherActivities, { widthPct: 35, shading: whiteShading, isBlockLabel: true }),
                  makeCell(null, act.learnerActivities, { widthPct: 35, shading: whiteShading, isBlockLabel: true }),
                  makeCell(null, act.resources || p1Res, { widthPct: 15, shading: whiteShading, isBlockLabel: true }),
                ]
              })
            );
          });
        } else {
          const p2Teacher = (activePlan as any).phases?.mainActivity?.teacherActivities || activePlan.mainActivity;
          const p2Learner = (activePlan as any).phases?.mainActivity?.learnerActivities;
          const p2Res = (activePlan as any).phases?.mainActivity?.resources || (Array.isArray(activePlan.resources) ? activePlan.resources.join(', ') : activePlan.resources);
          compPhaseRows.push(
            new TableRow({
              children: [
                makeCell('PHASE 2:\nMAIN ACTIVITY\n(35-40 min)', null, { widthPct: 15, isBlockLabel: true }),
                makeCell(null, p2Teacher, { widthPct: 35, shading: whiteShading, isBlockLabel: true }),
                makeCell(null, p2Learner, { widthPct: 35, shading: whiteShading, isBlockLabel: true }),
                makeCell(null, p2Res, { widthPct: 15, shading: whiteShading, isBlockLabel: true }),
              ]
            })
          );
        }

        compPhaseRows.push(
          new TableRow({
            children: [
              makeCell('PHASE 3:\nPLENARY\n(10 min)', null, { widthPct: 15, isBlockLabel: true }),
              makeCell(null, p3Teacher, { widthPct: 35, shading: whiteShading, isBlockLabel: true }),
              makeCell(null, p3Learner, { widthPct: 35, shading: whiteShading, isBlockLabel: true }),
              makeCell(null, p3Res, { widthPct: 15, shading: whiteShading, isBlockLabel: true }),
            ]
          })
        );

        compDocChildren.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            columnWidths: [1570, 3663, 3663, 1570],
            rows: compPhaseRows,
          })
        );

        // 5. PAGE BREAK TO PAGE 2
        compDocChildren.push(
          new Paragraph({
            children: [],
            pageBreakBefore: true,
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: 'ASSESSMENT, DIFFERENTIATION AND REFLECTION', bold: true, size: 22, color: '1E293B' })],
            spacing: { before: 80, after: 180 }
          })
        );

        // 6. Page 2: Formative Assessment Bank & Answer Key Table
        const assessRows: TableRow[] = [
          new TableRow({
            children: [
              makeCell('Assessment', null, { widthPct: 82, isHeader: true, shading: headerShading }),
              makeCell('Answer', null, { widthPct: 18, isHeader: true, shading: headerShading }),
            ]
          })
        ];

        if (activePlan.assessmentQuestions && activePlan.assessmentQuestions.length > 0) {
          activePlan.assessmentQuestions.forEach((qItem, qIdx) => {
            const qContent = [
              `${qItem.number || qIdx + 1}. ${qItem.question}`,
              ...(qItem.options && qItem.options.length > 0 ? [qItem.options.join('    ')] : [])
            ].join('\n');

            assessRows.push(
              new TableRow({
                children: [
                  makeCell(null, qContent, { widthPct: 82, isBlockLabel: true, shading: whiteShading }),
                  makeCell(null, qItem.answer, { widthPct: 18, isBlockLabel: true, shading: cellShading }),
                ]
              })
            );
          });
        } else {
          assessRows.push(
            new TableRow({
              children: [
                makeCell(null, 'Formative evaluation questions as outlined in lesson activities.', { widthPct: 82, isBlockLabel: true, shading: whiteShading }),
                makeCell(null, 'Evaluated by rubric', { widthPct: 18, isBlockLabel: true, shading: cellShading }),
              ]
            })
          );
        }

        compDocChildren.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            columnWidths: [8580, 1886],
            rows: assessRows,
          }),
          new Paragraph({ text: '', spacing: { before: 80, after: 80 } })
        );

        // 7. Page 2: 3-Tier Differentiation Matrix Table
        const diffMatrix = activePlan.differentiationMatrix || {
          support: activePlan.differentiation?.low || 'Tier 1 Support: Provide visual cards and guided peer prompts.',
          average: activePlan.differentiation?.medium || 'Tier 2 Core: Complete exercises with standard prompts.',
          advanced: activePlan.differentiation?.high || 'Tier 3 Extension: Investigate complex problem application.'
        };

        const diffRows: TableRow[] = [
          new TableRow({
            children: [
              makeCell('Learners Needing Support', null, { widthPct: 33, isHeader: true, shading: headerShading }),
              makeCell('Average Learners', null, { widthPct: 33, isHeader: true, shading: headerShading }),
              makeCell('Fast / Advanced Learners', null, { widthPct: 34, isHeader: true, shading: headerShading }),
            ]
          }),
          new TableRow({
            children: [
              makeCell(null, diffMatrix.support, { widthPct: 33, isBlockLabel: true }),
              makeCell(null, diffMatrix.average, { widthPct: 33, isBlockLabel: true }),
              makeCell(null, diffMatrix.advanced, { widthPct: 34, isBlockLabel: true }),
            ]
          })
        ];

        compDocChildren.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            columnWidths: [3488, 3488, 3490],
            rows: diffRows,
          }),
          new Paragraph({ text: '', spacing: { before: 80, after: 80 } })
        );

        // 8. Page 2: RCA & Homework Box Table
        const rcaHomeworkRows: TableRow[] = [
          new TableRow({
            children: [
              makeCell('RCA / Real-Life Connection:', activePlan.realLifeConnection || 'Relate lesson concepts to Ghanaian community situations and daily problem solving.', { widthPct: 100, isBlockLabel: true }),
            ]
          }),
          new TableRow({
            children: [
              makeCell('Homework / Follow-up Tasks:', activePlan.homework || 'Complete exercise questions in notebook and record real-life examples from home.', { widthPct: 100, isBlockLabel: true }),
            ]
          })
        ];

        compDocChildren.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            columnWidths: [10466],
            rows: rcaHomeworkRows,
          }),
          new Paragraph({ text: '', spacing: { before: 80, after: 80 } })
        );

        // 9. Page 2: 4-Column Teacher Reflection Table (empty for post-lesson completion)
        const compReflectionRows: TableRow[] = [
          new TableRow({
            children: [
              makeCell('Teacher Reflection', null, { colSpan: 4, widthPct: 100, isHeader: true, shading: headerShading }),
            ]
          }),
          new TableRow({
            children: [
              makeCell('What went well:', '', { widthPct: 25, isBlockLabel: true, allowEmpty: true }),
              makeCell('Challenges faced:', '', { widthPct: 25, isBlockLabel: true, allowEmpty: true }),
              makeCell('Learners needing extra support:', '', { widthPct: 25, isBlockLabel: true, allowEmpty: true }),
              makeCell('What I will do differently next lesson:', '', { widthPct: 25, isBlockLabel: true, allowEmpty: true }),
            ]
          })
        ];

        compDocChildren.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            columnWidths: [2616, 2616, 2616, 2618],
            rows: compReflectionRows,
          }),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [new TextRun({ text: 'Prepared in GES/NaCCA Standards-Based Lesson Plan format.', size: 16, italics: true, color: '64748B' })],
            spacing: { before: 120, after: 60 }
          })
        );

        const doc = new Document({
          sections: [{
            properties: {
              page: {
                size: { orientation: 'portrait' },
                margin: { top: 720, bottom: 720, left: 720, right: 720 }
              }
            },
            children: compDocChildren
          }]
        });

        const blob = await Packer.toBlob(doc);
        saveFile(blob, `Lesson_${(activePlan.topic || 'Plan').replace(/\s+/g, '_')}_NaCCA_Blueprint.docx`);
        notify('Word document downloaded successfully!');
        return;
      }

      docChildren.push(
        headerTable,
        new Paragraph({
          children: [new TextRun({ text: '_________________________________________________________________________________' })],
          spacing: { before: 20, after: 120 }
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ text: 'GES NaCCA STANDARDS-BASED LESSON PLAN', bold: true, size: 22, color: '1E293B' })],
          spacing: { before: 40, after: 200 }
        })
      );

      // 2. Table 1: Metadata, Standards, Resources (Unified 6-column Grid matching onscreen layout)
      const metaRows: TableRow[] = [];
      const dateStr = activePlan.date ? formatDateValue(activePlan.date) : '';

      if (exportSelection.has('metadata')) {
        metaRows.push(
          new TableRow({
            children: [
              makeCell('School:', schoolName, { colSpan: 3, widthPct: 50 }),
              makeCell('Date:', dateStr, { colSpan: 3, widthPct: 50 }),
            ]
          }),
          new TableRow({
            children: [
              makeCell('Subject:', activePlan.subject, { colSpan: 2, widthPct: 33 }),
              makeCell('Class/Form:', activePlan.gradeLevel, { colSpan: 2, widthPct: 33 }),
              makeCell('Class Size:', (activePlan as any).classSize, { colSpan: 2, widthPct: 34 }),
            ]
          }),
          new TableRow({
            children: [
              makeCell('Term:', (activePlan as any).term, { colSpan: 2, widthPct: 33 }),
              makeCell('Week:', (activePlan as any).week, { colSpan: 2, widthPct: 33 }),
              makeCell('Duration:', activePlan.duration, { colSpan: 2, widthPct: 34 }),
            ]
          }),
          new TableRow({
            children: [
              makeCell('Strand:', (activePlan as any).strand, { colSpan: 3, widthPct: 50 }),
              makeCell('Sub-Strand:', (activePlan as any).subStrand, { colSpan: 3, widthPct: 50 }),
            ]
          }),
          new TableRow({
            children: [
              makeCell('Topic:', activePlan.topic, { colSpan: 6, widthPct: 100, isBlockLabel: true }),
            ]
          })
        );
      }

      if (exportSelection.has('standards')) {
        const contentStd = (activePlan as any).contentStandard || (Array.isArray(activePlan.standards) ? activePlan.standards.join(', ') : activePlan.standards);
        const ind = (activePlan as any).indicator || (Array.isArray(activePlan.learningObjectives) ? activePlan.learningObjectives[0] : activePlan.learningObjectives);
        const lessonNum = (activePlan as any).lessonNumber || '1 of 1';
        const perfInd = (activePlan as any).performanceIndicator || (Array.isArray(activePlan.learningObjectives) ? activePlan.learningObjectives.join('; ') : '');
        const exemplars = (activePlan as any).exemplars || getPlanExemplars(activePlan);
        const coreComp = (activePlan as any).coreCompetencies;
        const refs = (activePlan as any).references;

        metaRows.push(
          new TableRow({
            children: [
              makeCell('Content Standard:', contentStd, { colSpan: 3, widthPct: 50, isBlockLabel: true }),
              makeCell('Indicator(s):', ind, { colSpan: 2, widthPct: 33, isBlockLabel: true }),
              makeCell('Lesson:', lessonNum, { colSpan: 1, widthPct: 17, isBlockLabel: true }),
            ]
          }),
          new TableRow({
            children: [
              makeCell('Performance Indicator(s):', perfInd, { colSpan: 6, widthPct: 100, isBlockLabel: true }),
            ]
          }),
          new TableRow({
            children: [
              makeCell('Exemplars / Activities:', exemplars, { colSpan: 6, widthPct: 100, isBlockLabel: true }),
            ]
          }),
          new TableRow({
            children: [
              makeCell('Core Competencies:', coreComp, { colSpan: 6, widthPct: 100, isBlockLabel: true }),
            ]
          }),
          new TableRow({
            children: [
              makeCell('Reference(s):', refs, { colSpan: 6, widthPct: 100, isBlockLabel: true }),
            ]
          })
        );
      }

      if (exportSelection.has('resources')) {
        const tlms = (activePlan as any).tlms || (Array.isArray(activePlan.resources) ? activePlan.resources.join(', ') : activePlan.resources);
        const vocab = (activePlan as any).keywords || (Array.isArray(activePlan.keyVocabulary) ? activePlan.keyVocabulary.join(', ') : activePlan.keyVocabulary);
        const crossCutting = (activePlan as any).crossCuttingIssues || activePlan.crossCurriculaLinks;
        const assess = (activePlan as any).assessment;

        metaRows.push(
          new TableRow({
            children: [
              makeCell('Teaching & Learning Resources (TLMs):', tlms, { colSpan: 6, widthPct: 100, isBlockLabel: true }),
            ]
          }),
          new TableRow({
            children: [
              makeCell('Key Vocabulary:', vocab, { colSpan: 6, widthPct: 100, isBlockLabel: true }),
            ]
          }),
          new TableRow({
            children: [
              makeCell('Cross-Cutting Issues:', crossCutting, { colSpan: 6, widthPct: 100, isBlockLabel: true }),
            ]
          }),
          new TableRow({
            children: [
              makeCell('Assessment:', assess, { colSpan: 6, widthPct: 100, isBlockLabel: true }),
            ]
          })
        );
      }

      if (metaRows.length > 0) {
        docChildren.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            columnWidths: [1744, 1744, 1744, 1744, 1744, 1746],
            rows: metaRows,
          }),
          new Paragraph({ text: '', spacing: { before: 100, after: 100 } })
        );
      }

      // 3. Table 2: 3-Phase Activities (4-Column Table matching onscreen layout)
      if (exportSelection.has('phases')) {
        const p1Teacher = (activePlan as any).phases?.starter?.teacherActivities || activePlan.introduction;
        const p1Learner = (activePlan as any).phases?.starter?.learnerActivities;
        const p1Res = (activePlan as any).phases?.starter?.resources || (Array.isArray(activePlan.resources) ? activePlan.resources.join(', ') : activePlan.resources);

        const p2Teacher = (activePlan as any).phases?.mainActivity?.teacherActivities || activePlan.mainActivity;
        const p2Learner = (activePlan as any).phases?.mainActivity?.learnerActivities;
        const p2Res = (activePlan as any).phases?.mainActivity?.resources || (Array.isArray(activePlan.resources) ? activePlan.resources.join(', ') : activePlan.resources);

        const p3Teacher = (activePlan as any).phases?.plenary?.teacherActivities || activePlan.plenary;
        const p3Learner = (activePlan as any).phases?.plenary?.learnerActivities;
        const p3Res = (activePlan as any).phases?.plenary?.resources;

        const phaseRows: TableRow[] = [
          new TableRow({
            children: [
              makeCell('Phase', null, { widthPct: 15, isHeader: true, shading: headerShading }),
              makeCell('Teacher Activities', null, { widthPct: 35, isHeader: true, shading: headerShading }),
              makeCell('Learner Activities', null, { widthPct: 35, isHeader: true, shading: headerShading }),
              makeCell('Resources', null, { widthPct: 15, isHeader: true, shading: headerShading }),
            ]
          }),
          new TableRow({
            children: [
              makeCell('PHASE 1:\nSTARTER\n(10 min)', null, { widthPct: 15, isBlockLabel: true }),
              makeCell(null, p1Teacher, { widthPct: 35, shading: whiteShading, isBlockLabel: true }),
              makeCell(null, p1Learner, { widthPct: 35, shading: whiteShading, isBlockLabel: true }),
              makeCell(null, p1Res, { widthPct: 15, shading: whiteShading, isBlockLabel: true }),
            ]
          }),
          new TableRow({
            children: [
              makeCell('PHASE 2:\nMAIN ACTIVITY\n(35-40 min)', null, { widthPct: 15, isBlockLabel: true }),
              makeCell(null, p2Teacher, { widthPct: 35, shading: whiteShading, isBlockLabel: true }),
              makeCell(null, p2Learner, { widthPct: 35, shading: whiteShading, isBlockLabel: true }),
              makeCell(null, p2Res, { widthPct: 15, shading: whiteShading, isBlockLabel: true }),
            ]
          }),
          new TableRow({
            children: [
              makeCell('PHASE 3:\nPLENARY\n(10 min)', null, { widthPct: 15, isBlockLabel: true }),
              makeCell(null, p3Teacher, { widthPct: 35, shading: whiteShading, isBlockLabel: true }),
              makeCell(null, p3Learner, { widthPct: 35, shading: whiteShading, isBlockLabel: true }),
              makeCell(null, p3Res, { widthPct: 15, shading: whiteShading, isBlockLabel: true }),
            ]
          }),
        ];

        docChildren.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            columnWidths: [1570, 3663, 3663, 1570],
            rows: phaseRows,
          }),
          new Paragraph({ text: '', spacing: { before: 100, after: 100 } })
        );
      }

      // 4. Table 3: Teacher Reflection (3-Column Table matching onscreen layout - empty for post-lesson completion)
      if (exportSelection.has('reflection')) {
        const reflectionRows: TableRow[] = [
          new TableRow({
            children: [
              makeCell('Teacher Reflection', null, { colSpan: 3, widthPct: 100, isHeader: true, shading: headerShading }),
            ]
          }),
          new TableRow({
            children: [
              makeCell('What went well:', '', { widthPct: 33, isBlockLabel: true, allowEmpty: true }),
              makeCell('Challenges faced:', '', { widthPct: 33, isBlockLabel: true, allowEmpty: true }),
              makeCell('Learners needing extra support:', '', { widthPct: 34, isBlockLabel: true, allowEmpty: true }),
            ]
          })
        ];

        docChildren.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            columnWidths: [3488, 3488, 3490],
            rows: reflectionRows,
          }),
          new Paragraph({ text: '', spacing: { before: 100, after: 100 } })
        );
      }

      // 5. Official Headteacher Approval Stamp
      if ((activePlan as any).vettingStatus === 'approved') {
        const stampTable = new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                new TableCell({
                  borders: {
                    top: { style: BorderStyle.SINGLE, size: 2, color: '059669' },
                    bottom: { style: BorderStyle.SINGLE, size: 2, color: '059669' },
                    left: { style: BorderStyle.SINGLE, size: 2, color: '059669' },
                    right: { style: BorderStyle.SINGLE, size: 2, color: '059669' },
                  },
                  shading: { fill: 'ECFDF5' },
                  margins: { top: 100, bottom: 100, left: 140, right: 140 },
                  children: [
                    new Paragraph({
                      children: [
                        new TextRun({ text: '✔ APPROVED & DIGITALLY STAMPED — GES NaCCA AUTHENTICATION', bold: true, size: 20, color: '065F46' }),
                      ],
                      spacing: { after: 40 }
                    }),
                    new Paragraph({
                      children: [
                        new TextRun({ text: 'Vetted By: ', bold: true, size: 18, color: '065F46' }),
                        new TextRun({ text: String((activePlan as any).vettedBy || 'Headteacher & Director of Studies'), size: 18, color: '047857' }),
                        new TextRun({ text: '  •  Date: ', bold: true, size: 18, color: '065F46' }),
                        new TextRun({ 
                          text: (activePlan as any).vettedAt ? new Date((activePlan as any).vettedAt).toLocaleDateString() : new Date().toLocaleDateString(), 
                          size: 18, 
                          color: '047857' 
                        }),
                        new TextRun({ text: `  •  ${schoolName}`, size: 18, color: '047857' }),
                      ]
                    })
                  ]
                })
              ]
            })
          ]
        });
        docChildren.push(stampTable, new Paragraph({ text: '', spacing: { before: 80, after: 80 } }));
      }

      // 6. Security Authentication Footer
      docChildren.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          columnWidths: [5233, 5233],
          rows: [
            new TableRow({
              children: [
                new TableCell({
                  borders: borderNone,
                  children: [
                    new Paragraph({
                      children: [
                        new TextRun({ text: 'GES-NACCA-AUTH-2024', bold: true, size: 16, color: '475569' }),
                      ]
                    })
                  ]
                }),
                new TableCell({
                  borders: borderNone,
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.RIGHT,
                      children: [
                        new TextRun({ text: 'Generated via TeacherSuite · Official Standards-Based Format', italics: true, size: 16, color: '64748B' }),
                      ]
                    })
                  ]
                })
              ]
            })
          ]
        })
      );

      const doc = new Document({
        styles: {
          default: {
            document: {
              run: { font: 'Calibri', size: 19 }
            }
          }
        },
        sections: [
          {
            properties: { 
              page: { 
                size: { orientation: 'portrait' },
                margin: { top: 720, bottom: 720, left: 720, right: 720 }
              } 
            },
            children: docChildren,
          }
        ]
      });

      const blob = await Packer.toBlob(doc);
      saveFile(blob, `Lesson_${(activePlan.topic || 'Plan').replace(/\s+/g, '_')}_NaCCA.docx`);
      notify('Word document downloaded successfully!');
    } catch (e) {
      console.error(e);
      notify('Word document export failed. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  const LinkifiedText = ({ text }: { text: string }) => {
    if (typeof text !== 'string') return text;
    const parts = text.split(/(\[.*?\]\(#.*?\))/g);
    return (
      <>
        {parts.map((part, i) => {
          const match = part.match(/\[(.*?)\]\(#(.*?)\)/);
          if (match) {
            return (
              <a
                key={i}
                href={`#${match[2]}`}
                className="text-[#3a5ed8] hover:underline font-bold"
                onClick={(e) => {
                  e.preventDefault();
                  const el = document.getElementById(match[2]);
                  if (el) {
                    el.scrollIntoView({ behavior: 'smooth' });
                    el.classList.add('ring-4', 'ring-[#456ef4]/30', 'ring-offset-2');
                    setTimeout(() => el.classList.remove('ring-4', 'ring-[#456ef4]/30', 'ring-offset-2'), 2000);
                  }
                }}
              >
                {match[1]}
              </a>
            );
          }
          return part;
        })}
      </>
    );
  };

  const renderContent = (id: string, content: any) => {
    if (editingSection === id) {
        if (Array.isArray(content)) {
            return (
                <div className="space-y-3">
                    <textarea 
                        className="w-full p-4 border-2 border-indigo-200 rounded-xl text-sm focus:ring-4 focus:ring-indigo-100 outline-none min-h-[150px] font-sans"
                        value={Array.isArray(editValue) ? editValue.join('\n') : ''}
                        onChange={(e) => setEditValue(e.target.value.split('\n'))}
                        placeholder="One item per line..."
                    />
                    <p className="text-[10px] text-[#94a3b8] font-bold uppercase tracking-wider">Separate items with a new line</p>
                </div>
            );
        }
        if (typeof content === 'object') {
            return (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {['low', 'medium', 'high'].map(lvl => (
                        <div key={lvl}>
                            <label className="text-[9px] font-black uppercase text-[#94a3b8] mb-1 block">{lvl}</label>
                            <textarea 
                                className="w-full p-3 border-2 border-indigo-200 rounded-xl text-xs focus:ring-4 focus:ring-indigo-100 outline-none h-32"
                                value={editValue[lvl] || ''}
                                onChange={(e) => setEditValue({...editValue, [lvl]: e.target.value})}
                            />
                        </div>
                    ))}
                </div>
            );
        }
        return (
            <textarea 
                className="w-full p-4 border-2 border-indigo-200 rounded-xl text-sm focus:ring-4 focus:ring-indigo-100 outline-none min-h-[120px]"
                value={String(editValue)}
                onChange={(e) => setEditValue(e.target.value)}
            />
        );
    }

    if (!content) return null;

    if (id === 'rubric' && Array.isArray(content)) {
      return (
        <div className="space-y-4 pt-1">
          {(content as RubricItem[]).map((item, i) => (
            <div key={i} className="p-4 rounded-xl bg-[#f6f8fc]/50 border border-[#e1e7f0] shadow-sm relative overflow-hidden group">
              <div className="absolute top-0 left-0 w-1 h-full bg-[#456ef4]"></div>
              <div className="flex justify-between items-start mb-3">
                <span className="text-[9px] font-black uppercase tracking-[0.2em] text-[#3a5ed8]">Criteria: {item.criteria}</span>
                <span className="text-[9px] font-black bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">{item.points} PTS</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="text-xs"><strong className="block text-[8px] uppercase tracking-wider text-emerald-600 mb-1">Excellent</strong> <p className="text-[#334155] leading-snug">{item.excellent}</p></div>
                <div className="text-xs"><strong className="block text-[8px] uppercase tracking-wider text-amber-600 mb-1">Good</strong> <p className="text-[#334155] leading-snug">{item.good}</p></div>
                <div className="text-xs"><strong className="block text-[8px] uppercase tracking-wider text-red-600 mb-1">Fair</strong> <p className="text-[#334155] leading-snug">{item.fair}</p></div>
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (Array.isArray(content)) {
      return (
        <ul className={currentDesign.classes.list}>
          {(content as string[]).map((item, i) => (
            <li key={i} id={`${id}-${i}`} className="pl-1 group/li relative">
              <LinkifiedText text={item} />
              <button 
                onClick={() => {
                  navigator.clipboard.writeText(`#${id}-${i}`);
                  notify(`Anchor copied!`);
                }}
                className="absolute -left-6 top-1/2 -translate-y-1/2 opacity-0 group-hover/li:opacity-100 p-1 text-[#cbd5e1] hover:text-[#456ef4] transition-opacity"
                title="Copy anchor ID"
              >
                <LinkIcon size={10} />
              </button>
            </li>
          ))}
        </ul>
      );
    }

    if (typeof content === 'object') {
      return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
          {['low', 'medium', 'high'].map(lvl => {
            const val = (content as any)[lvl];
            if (!val) return null;
            return (
              <div key={lvl} id={`${id}-${lvl}`} className="p-4 rounded-xl bg-[#f6f8fc]/50 border border-[#e1e7f0] shadow-sm relative overflow-hidden group transition-all hover:bg-[#f6f8fc]">
                <div className={`absolute top-0 left-0 w-1.5 h-full ${lvl === 'high' ? 'bg-[#456ef4]' : lvl === 'low' ? 'bg-emerald-500' : 'bg-amber-400'}`}></div>
                <div className="flex justify-between items-start mb-2">
                  <span className={`text-[9px] font-black uppercase tracking-[0.2em] ${lvl === 'high' ? 'text-[#3a5ed8]' : lvl === 'low' ? 'text-emerald-600' : 'text-amber-600'}`}>{lvl}</span>
                  <button 
                    onClick={() => {
                      navigator.clipboard.writeText(`#${id}-${lvl}`);
                      notify(`Anchor copied!`);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 text-[#cbd5e1] hover:text-[#456ef4] transition-opacity"
                  >
                    <LinkIcon size={10} />
                  </button>
                </div>
                <p className="text-[#0f172a] leading-relaxed text-xs font-medium">
                  <LinkifiedText text={val} />
                </p>
              </div>
            );
          })}
        </div>
      );
    }

    return <div className="whitespace-pre-wrap leading-relaxed text-[#0f172a] text-sm"><LinkifiedText text={String(content)} /></div>;
  };

  if (isLoading && !plan) {
    return (
      <div className={`flex-1 overflow-y-auto bg-desk h-full w-full`}>
        <div className="max-w-6xl mx-auto px-6 md:px-12 py-10 md:py-14 animate-fade-in">
          <div className={`rounded-3xl border p-6 md:p-8 ${isDark ? 'bg-[#080a10] border-[#2a3154]' : 'bg-white border-[#e1e7f0] shadow-sm'}`}>
            <div className="flex items-center gap-4">
              <div className={`w-14 h-14 rounded-2xl flex items-center justify-center ${isDark ? 'bg-[#456ef4]/20' : 'bg-indigo-50'}`}>
                <Sparkles className={`${isDark ? 'text-[#00c0f3]' : 'text-[#3a5ed8]'} animate-pulse`} size={24} />
              </div>
              <div>
                <p className={`text-xs uppercase tracking-[0.18em] font-semibold ${isDark ? 'text-[#94a3b8]' : 'text-[#64748b]'}`}>
                  Lesson Planner
                </p>
                <h3 className={`text-xl md:text-2xl font-black tracking-tight ${theme.textBody}`}>
                  {loadingStatus || 'Composing your lesson architecture'}
                </h3>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-3">
              {[
                'Defining standards and objectives',
                'Sequencing instruction flow',
                'Balancing differentiation and assessment'
              ].map((step) => (
                <div
                  key={step}
                  className={`rounded-xl border px-4 py-3 text-sm font-medium animate-pulse ${isDark ? 'bg-[#111422] border-[#2a3154] text-[#cbd5e1]' : 'bg-[#f6f8fc] border-[#e1e7f0] text-[#334155]'}`}
                >
                  {step}
                </div>
              ))}
            </div>

            <div className={`mt-8 rounded-2xl border p-5 ${isDark ? 'border-[#2a3154] bg-[#080a10]' : 'border-[#e1e7f0] bg-white'}`}>
              <div className="space-y-4">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="space-y-2">
                    <div className={`h-3 rounded animate-pulse ${isDark ? 'bg-slate-700' : 'bg-slate-200'}`} style={{ width: i % 2 === 0 ? '34%' : '28%' }} />
                    <div className={`h-3 rounded animate-pulse ${isDark ? 'bg-slate-700' : 'bg-slate-200'}`} style={{ width: '92%' }} />
                    <div className={`h-3 rounded animate-pulse ${isDark ? 'bg-slate-700' : 'bg-slate-200'}`} style={{ width: '85%' }} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!plan) {
    const isMac = typeof window !== 'undefined' && /Mac|iPod|iPhone|iPad/.test(navigator.platform);

    const [classSizeVal, setClassSizeVal] = useState('40');
    const [termVal, setTermVal] = useState('Term 1');
    const [weekVal, setWeekVal] = useState('Week 5');
    const [showContextEditor, setShowContextEditor] = useState(false);
    const [showCustomDuration, setShowCustomDuration] = useState(false);
    const [showCustomStandardInput, setShowCustomStandardInput] = useState(false);

    // Load saved preferences on mount
    useEffect(() => {
      try {
        const savedSubj = localStorage.getItem('ts_last_subject');
        const savedGrd = localStorage.getItem('ts_last_grade');
        if (savedSubj && setSubject && (!subject || subject === 'Science')) {
          setSubject(savedSubj);
        }
        if (savedGrd && setGrade && (!grade || grade === '4th Grade')) {
          setGrade(normalizeGESClassName(savedGrd));
        }
      } catch (e) {}
    }, []);

    // Subject mismatch detection
    const probableSubject = useMemo(() => detectProbableSubject(topic), [topic]);
    const showSubjectMismatch = Boolean(
      probableSubject &&
      !subject.toLowerCase().includes(probableSubject.toLowerCase()) &&
      !(probableSubject === 'Science' && subject.toLowerCase().includes('sci')) &&
      !(probableSubject === 'Mathematics' && subject.toLowerCase().includes('math')) &&
      !(probableSubject === 'Computing' && (subject.toLowerCase().includes('comp') || subject.toLowerCase().includes('ict'))) &&
      !(probableSubject === 'English Language' && subject.toLowerCase().includes('eng')) &&
      !(probableSubject === 'Social Studies' && (subject.toLowerCase().includes('soc') || subject.toLowerCase().includes('hist'))) &&
      !(probableSubject === 'Religious and Moral Education (RME)' && subject.toLowerCase().includes('rme')) &&
      !(probableSubject === 'Creative Arts and Design' && (subject.toLowerCase().includes('art') || subject.toLowerCase().includes('creat')))
    );

    // Curriculum Alignment match
    const matchedCurriculum = useMemo(() => {
      return matchCurriculumAlignment(topic, subject, grade);
    }, [topic, subject, grade]);

    // Active standard
    const activeStandard = standard && standard !== 'NaCCA GES Curriculum' ? standard : matchedCurriculum.indicator;

    const handleBuildLesson = () => {
      if (!topic.trim()) {
        showError('Please enter a lesson topic to generate a plan.');
        return;
      }
      try {
        localStorage.setItem('ts_last_subject', subject);
        localStorage.setItem('ts_last_grade', normalizeGESClassName(grade));
      } catch (e) {}

      if (onSubmit) {
        onSubmit({
          topic,
          grade: normalizeGESClassName(grade),
          subject,
          duration,
          standard: activeStandard,
          diffProfile,
          assessmentFocus,
          isNaccaStandard: true,
          planFormat: selectedSetupFormat
        });
      }
    };

    const handleSelectSubject = (s: string) => {
      if (setSubject) setSubject(s);
      try { localStorage.setItem('ts_last_subject', s); } catch (e) {}
    };

    const handleSelectGrade = (g: string) => {
      const norm = normalizeGESClassName(g);
      if (setGrade) setGrade(norm);
      try { localStorage.setItem('ts_last_grade', norm); } catch (e) {}
    };

    // Filter recent plans for the list
    const recentPlansList = useMemo(() => {
      if (!savedHistory || savedHistory.length === 0) return [];
      return savedHistory.filter(h => h.type === 'lesson' || !h.type).slice(0, 5);
    }, [savedHistory]);

    const handleReuseRecent = (item: any) => {
      if (setTopic && item.topic) setTopic(item.topic);
      if (setSubject && item.subject) handleSelectSubject(item.subject);
      if (setGrade && item.grade) handleSelectGrade(item.grade);
      showSuccess(`Loaded "${item.topic}" into lesson form.`);
    };

    const handleDuplicateForAnotherClass = (item: any) => {
      if (setTopic && item.topic) setTopic(item.topic);
      if (setSubject && item.subject) handleSelectSubject(item.subject);
      const currentNorm = normalizeGESClassName(item.grade);
      const currentIdx = OFFICIAL_GES_CLASSES.indexOf(currentNorm);
      const nextClass = currentIdx >= 0 && currentIdx < OFFICIAL_GES_CLASSES.length - 1
        ? OFFICIAL_GES_CLASSES[currentIdx + 1]
        : 'Basic 5';
      handleSelectGrade(nextClass);
      showSuccess(`Duplicating "${item.topic}" for ${nextClass}.`);
    };

    return (
      <div 
        className={`flex-1 overflow-y-auto ${theme.bgBody} h-full w-full custom-scrollbar p-4 sm:p-6 lg:p-8 pt-4 sm:pt-6`}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            e.preventDefault();
            handleBuildLesson();
          }
        }}
      >
        <div className="max-w-7xl mx-auto space-y-5 animate-fade-in">
          
          {/* Header */}
          <div className="space-y-1 text-left">
            <h1 className={`text-2xl sm:text-3xl font-bold tracking-tight ${theme.textBody}`}>
              New Lesson Plan
            </h1>
            <p className={`text-xs sm:text-sm font-medium ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
              Enter a topic to generate an inspection-ready Ghana curriculum lesson plan.
            </p>
          </div>

          {/* Main 2-Column Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            
            {/* LEFT COLUMN: Lesson Plan Creation Form (~58% / 7 cols) */}
            <div className={`lg:col-span-7 rounded-lg border p-5 sm:p-6 space-y-5 ${
              isDark ? 'bg-slate-900 border-slate-700' : 'bg-white border-[#D0D5DD]'
            }`}>
              
              {/* 1. Lesson Topic */}
              <div className="space-y-1.5">
                <label className={`text-xs font-semibold block ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                  Lesson Topic
                </label>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic && setTopic(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleBuildLesson();
                  }}
                  placeholder="e.g., Living and Non-Living Things"
                  className={`w-full px-3.5 py-2.5 rounded-lg text-sm border outline-none transition-all ${
                    isDark 
                      ? 'bg-slate-950 border-slate-600 text-slate-100 placeholder:text-slate-500' 
                      : 'bg-white border-[#D0D5DD] text-slate-900 placeholder:text-slate-400'
                  } focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20`}
                  autoFocus
                />
              </div>

              {/* Subject Mismatch Smart Cue */}
              {showSubjectMismatch && (
                <div className="p-3 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800 flex items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200 animate-in fade-in">
                  <div className="flex items-center gap-2 min-w-0">
                    <Sparkles size={15} className="text-amber-600 shrink-0" />
                    <span className="truncate">This topic looks like <strong>{probableSubject}</strong>.</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectSubject(probableSubject!)}
                    className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-md font-semibold text-xs shrink-0 cursor-pointer transition-colors shadow-2xs"
                  >
                    Change to {probableSubject}
                  </button>
                </div>
              )}

              {/* 2. Subject & Class Level (2 Columns) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className={`text-xs font-semibold block ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                      Subject
                    </label>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Pre-filled</span>
                  </div>
                  <select
                    value={subject}
                    onChange={(e) => handleSelectSubject(e.target.value)}
                    className={`w-full px-3 py-2 rounded-lg text-xs font-medium border outline-none cursor-pointer ${
                      isDark 
                        ? 'bg-slate-950 border-slate-600 text-slate-100' 
                        : 'bg-white border-[#D0D5DD] text-slate-900'
                    } focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20`}
                  >
                    {subject && !NACCA_SUBJECT_GROUPS.some(g => g.subjects.includes(subject)) && (
                      <option value={subject}>{subject}</option>
                    )}
                    {NACCA_SUBJECT_GROUPS.map(grp => (
                      <optgroup key={grp.group} label={`── ${grp.group} ──`}>
                        {grp.subjects.map(s => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className={`text-xs font-semibold block ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                      Class Level
                    </label>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Official GES</span>
                  </div>
                  <select
                    value={normalizeGESClassName(grade)}
                    onChange={(e) => handleSelectGrade(e.target.value)}
                    className={`w-full px-3 py-2 rounded-lg text-xs font-medium border outline-none cursor-pointer ${
                      isDark 
                        ? 'bg-slate-950 border-slate-600 text-slate-100' 
                        : 'bg-white border-[#D0D5DD] text-slate-900'
                    } focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20`}
                  >
                    {OFFICIAL_GES_CLASSES.map(cls => (
                      <option key={cls} value={cls}>{cls}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* 3. Duration Segmented Control */}
              <div className="space-y-1.5">
                <label className={`text-xs font-semibold block ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                  Duration
                </label>
                <div className="grid grid-cols-5 gap-1.5">
                  {['30 mins', '40 mins', '60 mins', '90 mins'].map(d => {
                    const isSelected = duration === d;
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          setShowCustomDuration(false);
                          if (setDuration) setDuration(d);
                        }}
                        className={`py-2 px-1.5 text-xs font-semibold rounded-lg border transition-all text-center cursor-pointer ${
                          isSelected
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                            : isDark
                              ? 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                              : 'border-[#D0D5DD] bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {d}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setShowCustomDuration(!showCustomDuration)}
                    className={`py-2 px-1.5 text-xs font-semibold rounded-lg border transition-all text-center cursor-pointer ${
                      showCustomDuration || !['30 mins', '40 mins', '60 mins', '90 mins'].includes(duration)
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                        : isDark
                          ? 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                          : 'border-[#D0D5DD] bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Custom
                  </button>
                </div>
                {showCustomDuration && (
                  <div className="pt-1.5 flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="e.g. 50 mins, 70 mins"
                      value={duration}
                      onChange={(e) => setDuration && setDuration(e.target.value)}
                      className={`w-full px-3 py-1.5 rounded-lg border text-xs outline-none ${
                        isDark 
                          ? 'bg-slate-950 border-slate-600 text-white' 
                          : 'bg-white border-[#D0D5DD] text-slate-900'
                      } focus:border-indigo-600`}
                    />
                  </div>
                )}
              </div>

              {/* 4. Teaching Approach */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className={`text-xs font-semibold block ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                    Teaching approach
                  </label>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Differentiation
                  </span>
                </div>
                <select
                  value={diffProfile}
                  onChange={(e) => setDiffProfile && setDiffProfile(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg text-xs font-medium border outline-none cursor-pointer ${
                    isDark 
                      ? 'bg-slate-950 border-slate-600 text-slate-100' 
                      : 'bg-white border-[#D0D5DD] text-slate-900'
                  } focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20`}
                >
                  <option value="Standard Mixed Ability">Mixed ability (Standard) — Balanced whole-class pacing</option>
                  <option value="Remedial & Visual Scaffolding">Scaffolded support — Step-by-step guidance & visual aids</option>
                  <option value="Gifted & Extension Tasks">Extension & Challenge — In-depth inquiry for advanced learners</option>
                  <option value="Practical Activity & Fieldwork">Hands-on & Practical — Real-world experiments & fieldwork</option>
                </select>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                  Tailors learner activities, core competencies, and differentiated evaluation tasks.
                </p>
              </div>

              {/* 5. Class Context Line */}
              <div className={`p-3 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                isDark ? 'bg-slate-950/60 border-slate-700' : 'bg-slate-50/80 border-[#D0D5DD]'
              }`}>
                <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300 font-medium min-w-0">
                  <GraduationCap size={15} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <span className="truncate">
                    <strong>{normalizeGESClassName(grade)}</strong> · {classSizeVal} learners · {termVal}, {weekVal}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowContextEditor(!showContextEditor)}
                  className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline shrink-0 text-left sm:text-right cursor-pointer"
                >
                  {showContextEditor ? 'Done' : 'Change details'}
                </button>
              </div>

              {/* Expandable Context Editor */}
              {showContextEditor && (
                <div className={`p-3.5 rounded-lg border grid grid-cols-1 sm:grid-cols-3 gap-3 animate-in fade-in ${
                  isDark ? 'bg-slate-950 border-slate-700' : 'bg-slate-50 border-[#D0D5DD]'
                }`}>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block">Class Size</label>
                    <input
                      type="number"
                      value={classSizeVal}
                      onChange={(e) => setClassSizeVal(e.target.value)}
                      className={`w-full px-2.5 py-1.5 rounded-md border text-xs outline-none ${
                        isDark ? 'bg-slate-900 border-slate-600 text-white' : 'bg-white border-[#D0D5DD] text-slate-900'
                      }`}
                      placeholder="40"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block">Term</label>
                    <select
                      value={termVal}
                      onChange={(e) => setTermVal(e.target.value)}
                      className={`w-full px-2.5 py-1.5 rounded-md border text-xs outline-none ${
                        isDark ? 'bg-slate-900 border-slate-600 text-white' : 'bg-white border-[#D0D5DD] text-slate-900'
                      }`}
                    >
                      <option value="Term 1">Term 1</option>
                      <option value="Term 2">Term 2</option>
                      <option value="Term 3">Term 3</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block">Week</label>
                    <select
                      value={weekVal}
                      onChange={(e) => setWeekVal(e.target.value)}
                      className={`w-full px-2.5 py-1.5 rounded-md border text-xs outline-none ${
                        isDark ? 'bg-slate-900 border-slate-600 text-white' : 'bg-white border-[#D0D5DD] text-slate-900'
                      }`}
                    >
                      {[1,2,3,4,5,6,7,8,9,10,11,12].map(w => (
                        <option key={w} value={`Week ${w}`}>Week {w}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* 6. Action Row: Button aligned to form */}
              <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-150 dark:border-slate-800">
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  Press <kbd className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-[11px] font-mono">{isMac ? '⌘ + Enter' : 'Ctrl + Enter'}</kbd> to generate
                </span>

                <button
                  type="button"
                  disabled={isLoading || !topic.trim()}
                  onClick={handleBuildLesson}
                  className="h-10 px-5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold rounded-lg transition-all flex items-center justify-center gap-2 cursor-pointer shadow-none active:scale-98"
                >
                  {isLoading ? (
                    <>
                      <Loader2 size={15} className="animate-spin text-white" />
                      <span>Generating plan...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={15} />
                      <span>Generate Lesson Plan</span>
                    </>
                  )}
                </button>
              </div>

            </div>

            {/* RIGHT COLUMN: Curriculum Alignment Inspector + Recent Lessons (~42% / 5 cols) */}
            <div className="lg:col-span-5 flex flex-col gap-5">
              
              {/* CARD 1: Curriculum Alignment */}
              <div className={`rounded-lg border p-5 space-y-4 ${
                isDark ? 'bg-slate-900 border-slate-700' : 'bg-white border-[#D0D5DD]'
              }`}>
                <div className="flex items-center justify-between pb-3 border-b border-slate-150 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <BookOpen size={16} className="text-indigo-600 dark:text-indigo-400" />
                    <h3 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      Curriculum alignment
                    </h3>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                    NaCCA Aligned
                  </span>
                </div>

                <div className="space-y-3 text-xs">
                  {/* Matched Strand */}
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">Strand</span>
                    <p className={`font-semibold mt-0.5 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                      {matchedCurriculum.strand}
                    </p>
                  </div>

                  {/* Matched Sub-strand */}
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">Sub-Strand</span>
                    <p className={`font-semibold mt-0.5 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                      {matchedCurriculum.subStrand}
                    </p>
                  </div>

                  {/* Matched Content Standard */}
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">Content Standard</span>
                    <p className={`font-semibold mt-0.5 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                      {matchedCurriculum.contentStandard}
                    </p>
                  </div>

                  {/* Indicator & Custom Override */}
                  <div className="pt-2 border-t border-slate-150 dark:border-slate-800">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Indicator Code</span>
                      <button
                        type="button"
                        onClick={() => setShowCustomStandardInput(!showCustomStandardInput)}
                        className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                      >
                        {showCustomStandardInput ? 'Use auto-matched' : 'Change standard'}
                      </button>
                    </div>

                    {showCustomStandardInput ? (
                      <div className="space-y-1.5 pt-1">
                        <input
                          type="text"
                          value={standard}
                          onChange={(e) => setStandard && setStandard(e.target.value)}
                          placeholder="e.g. B4.1.1.1.1: Group materials into living and non-living"
                          className={`w-full px-3 py-1.5 rounded-lg border text-xs outline-none ${
                            isDark ? 'bg-slate-950 border-slate-600 text-white' : 'bg-white border-[#D0D5DD] text-slate-900'
                          } focus:border-indigo-600`}
                        />
                        <p className="text-[10px] text-slate-400">
                          Custom indicator override. Type your target standard code or leave empty to use auto-match.
                        </p>
                      </div>
                    ) : (
                      <p className="font-mono text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50/60 dark:bg-indigo-950/40 p-2 rounded border border-indigo-100 dark:border-indigo-900 leading-snug">
                        {standard && standard !== 'NaCCA GES Curriculum' ? standard : matchedCurriculum.indicator}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* CARD 2: Recent Lesson Plans */}
              <div className={`rounded-lg border p-5 space-y-4 ${
                isDark ? 'bg-slate-900 border-slate-700' : 'bg-white border-[#D0D5DD]'
              }`}>
                <div className="flex items-center justify-between pb-3 border-b border-slate-150 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <Clock size={16} className="text-slate-400" />
                    <h3 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      Recent lessons
                    </h3>
                  </div>
                  <span className="text-xs text-slate-400 font-medium">
                    {recentPlansList.length} saved
                  </span>
                </div>

                {recentPlansList.length === 0 ? (
                  <p className="text-xs text-slate-400 italic py-2">
                    No previous lessons saved yet. Plans you generate will appear here for fast reuse.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {recentPlansList.map((item) => {
                      const dateStr = item.createdAt 
                        ? new Date(item.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
                        : item.date || 'Recent';
                      
                      return (
                        <div
                          key={item.id}
                          className={`p-3 rounded-lg border transition-all space-y-2 ${
                            isDark 
                              ? 'bg-slate-950/60 border-slate-800 hover:border-slate-700' 
                              : 'bg-slate-50/70 border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          {/* Title wrapping to 2 lines */}
                          <h4 className={`text-xs sm:text-[13px] font-bold line-clamp-2 leading-snug ${
                            isDark ? 'text-slate-100' : 'text-slate-900'
                          }`}>
                            {item.topic || 'Untitled Lesson'}
                          </h4>

                          {/* Meta: Subject, Class, Date */}
                          <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-slate-500 dark:text-slate-400">
                            <span className={`px-2 py-0.5 rounded font-medium border ${
                              isDark ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-white border-slate-200 text-slate-700'
                            }`}>
                              {item.subject || 'Science'}
                            </span>
                            <span>·</span>
                            <span className="font-semibold text-slate-700 dark:text-slate-300">
                              {normalizeGESClassName(item.grade)}
                            </span>
                            <span>·</span>
                            <span>{dateStr}</span>
                          </div>

                          {/* Actions: Reuse, Open, Duplicate */}
                          <div className="pt-2 border-t border-slate-150 dark:border-slate-800/80 flex items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleReuseRecent(item)}
                                className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                                title="Load this topic into the form"
                              >
                                Reuse
                              </button>
                              <span className="text-slate-300 dark:text-slate-700">|</span>
                              <button
                                type="button"
                                onClick={() => onOpenHistoryEntry && onOpenHistoryEntry(item)}
                                className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium cursor-pointer"
                                title="Open this lesson plan"
                              >
                                Open
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleDuplicateForAnotherClass(item)}
                              className="text-[11px] font-semibold text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 flex items-center gap-1 cursor-pointer transition-colors"
                              title="Copy this lesson for another class level"
                            >
                              <Copy size={11} />
                              <span>Duplicate</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

            </div>

          </div>

        </div>
      </div>
    );
  }
  
  const handleStartHeaderEdit = (key: string, value: string) => {
    setEditingHeaderKey(key);
    setHeaderEditValue(value);
  };

  const handleSaveHeaderEdit = () => {
    if (!plan || !editingHeaderKey || !onPlanUpdate) return;
    const updatedPlan = { ...plan, [editingHeaderKey]: headerEditValue };
    addToHistory(updatedPlan, customLabels);
    onPlanUpdate(updatedPlan);
    setEditingHeaderKey(null);
  };

  const updateNaccaDraft = (path: string, value: string) => {
    if (!naccaDraft) return;
    const parts = path.split('.');
    const newDraft = { ...naccaDraft };
    let curr: any = newDraft;
    for (let i = 0; i < parts.length - 1; i++) {
        if (!curr[parts[i]]) curr[parts[i]] = {};
        curr = curr[parts[i]];
    }
    
    if (path === 'keywords' || path === 'learningObjectives' || path === 'standards') {
      curr[parts[parts.length - 1]] = value.split(',').map(s => s.trim());
    } else {
      curr[parts[parts.length - 1]] = value;
    }
    
    setNaccaDraft(newDraft);
  };

  const renderNaccaField = (label: React.ReactNode, fieldKey: string, fallback: string | undefined, isTextarea = false) => {
    const val = (isEditingNacca && naccaDraft) 
        ? fieldKey.split('.').reduce((o, i) => o?.[i], naccaDraft as any) 
        : fieldKey.split('.').reduce((o, i) => o?.[i], plan as any);
        
    let displayValue = val;
    if (Array.isArray(val)) displayValue = val.join(', ');
    if (fieldKey === 'exemplars' && (!displayValue || displayValue === 'Not specified' || String(displayValue).trim() === '')) {
      displayValue = fallback || getPlanExemplars(plan);
    } else if (displayValue == null || displayValue === '') {
      displayValue = fallback || '';
    }
    
    if (fieldKey === 'date' && displayValue) {
      displayValue = formatDateValue(displayValue);
    }
    
    const isReflectionField = fieldKey.startsWith('teacherReflection.');

    if (isEditingNacca) {
      if (isTextarea) {
        return (
          <div className="flex flex-col h-full w-full min-w-0">
            {label && (
              <span className="block font-bold text-slate-900 text-xs mb-0.5">
                {label}
              </span>
            )}
            <textarea 
              ref={el => {
                if (el) {
                  el.style.height = 'auto';
                  el.style.height = `${Math.max(el.scrollHeight, 28)}px`;
                }
              }}
              rows={1}
              value={displayValue} 
              placeholder={isReflectionField ? "Leave blank for post-lesson reflection..." : "Not specified"}
              onChange={e => {
                e.target.style.height = 'auto';
                e.target.style.height = `${Math.max(e.target.scrollHeight, 28)}px`;
                updateNaccaDraft(fieldKey, e.target.value);
              }}
              className="w-full min-w-0 bg-transparent border border-transparent hover:border-slate-300 focus:border-indigo-400 focus:bg-white focus:ring-1 focus:ring-indigo-300 rounded px-1.5 py-1 text-xs leading-normal text-slate-800 outline-none resize-none transition-all placeholder:text-slate-500 placeholder:italic placeholder:opacity-100 whitespace-pre-wrap break-words"
            />
          </div>
        );
      }
      return (
        <div className="flex items-center gap-1.5 w-full min-w-0">
          {label && (
            <span className="shrink-0 inline-flex items-center font-bold text-slate-900 text-xs">
              {label}
            </span>
          )}
          <input 
            type="text" 
            value={displayValue}
            placeholder={isReflectionField ? "Leave blank for post-lesson reflection..." : "Not specified"}
            onChange={e => updateNaccaDraft(fieldKey, e.target.value)}
            className="flex-1 min-w-0 w-full bg-transparent border border-transparent hover:border-slate-300 focus:border-indigo-400 focus:bg-white focus:ring-1 focus:ring-indigo-300 rounded px-1 py-0.5 text-xs text-slate-800 outline-none transition-all placeholder:text-slate-500 placeholder:italic placeholder:opacity-100"
          />
        </div>
      );
    }

    if (isReflectionField) {
      return (
        <div className={isTextarea ? "flex flex-col w-full min-h-[44px]" : "flex items-start flex-wrap w-full min-h-[30px]"}>
          {label && (
            <span className="shrink-0">
              {label}
            </span>
          )}
          {displayValue ? (
            <span className={isTextarea ? "whitespace-pre-wrap break-words block font-normal leading-normal text-slate-800 text-xs mt-0.5" : "ml-1 font-normal leading-normal text-slate-800 text-xs whitespace-pre-wrap break-words"}>
              {displayValue}
            </span>
          ) : (
            <span className="block min-h-[30px]" />
          )}
        </div>
      );
    }

    const isEmpty = displayValue == null || String(displayValue).trim() === '';

    return (
      <div className={isTextarea ? "flex flex-col w-full" : "flex items-start flex-wrap w-full"}>
        {label && (
          <span className="shrink-0">
            {label}
          </span>
        )}
        {isEmpty ? (
          fieldKey === 'exemplars' ? (
            <div className="mt-1 w-full p-2.5 rounded-xl border border-dashed border-indigo-300 dark:border-indigo-700/60 bg-indigo-50/40 dark:bg-indigo-950/20 flex items-center justify-between gap-2 flex-wrap text-xs">
              <span className="text-slate-500 dark:text-slate-400 italic font-medium">Not specified</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setNaccaDraft(JSON.parse(JSON.stringify(plan)));
                    setIsEditingNacca(true);
                  }}
                  className="px-2 py-1 text-[11px] font-bold rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 shadow-xs cursor-pointer flex items-center gap-1"
                  title="Add activities manually"
                >
                  <Plus size={11} /> Add Manually
                </button>
                <button
                  type="button"
                  onClick={handleEnrichToComprehensive}
                  disabled={isEnriching}
                  className="px-2 py-1 text-[11px] font-bold rounded-lg bg-purple-600 text-white hover:bg-purple-500 shadow-xs cursor-pointer flex items-center gap-1 disabled:opacity-50"
                  title="Auto-generate activities with AI"
                >
                  <Sparkles size={11} /> Auto-Generate
                </button>
              </div>
            </div>
          ) : (
            <span className="text-slate-500 italic font-normal text-xs ml-1">Not specified</span>
          )
        ) : (
          (() => {
            const rawStr = String(displayValue);
            const cleaned = rawStr.replace(/=\.;/g, '=.').replace(/\.;/g, ';');
            if (cleaned.includes(';') && (fieldKey === 'performanceIndicator' || fieldKey === 'coreCompetencies' || fieldKey === 'learningObjectives')) {
              const items = cleaned.split(';').map(s => s.trim().replace(/^\s*[-•]\s*/, '').replace(/[.;]+$/, '')).filter(Boolean);
              if (items.length > 1) {
                return (
                  <ul className="list-disc list-inside space-y-1 mt-1 text-slate-800 text-xs leading-relaxed">
                    {items.map((item, idx) => (
                      <li key={idx} className="break-words">{item}.</li>
                    ))}
                  </ul>
                );
              }
            }
            return (
              <span className={isTextarea ? "whitespace-pre-wrap break-words block font-normal leading-normal text-slate-800 text-xs mt-0.5" : "ml-1 font-normal leading-normal text-slate-800 text-xs whitespace-pre-wrap break-words"}>
                {cleaned}
              </span>
            );
          })()
        )}
      </div>
    );
  };

  return (
    <div className={`flex-1 flex flex-col h-full bg-desk overflow-hidden relative w-full`}>

      {/* Revision Feedback Banner — shown when teacher is revising a rejected plan */}
      {revisionFeedback && (
        <div className={`w-full border-b backdrop-blur-xl px-4 py-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 z-30 transition-all ${
          isDark 
            ? 'bg-gradient-to-r from-amber-500/20 via-orange-500/15 to-amber-500/10 border-amber-500/40 text-amber-200' 
            : 'bg-amber-50 border-amber-300 text-amber-950 shadow-sm'
        }`}>
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <div className="shrink-0 w-8 h-8 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/40 flex items-center justify-center font-bold text-sm shadow-sm mt-0.5">
              🔁
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`text-xs font-black uppercase tracking-wider ${isDark ? 'text-amber-300' : 'text-amber-900'}`}>
                  Revision Requested{revisionVettedBy ? ` by ${revisionVettedBy}` : ''}
                </span>
                <span className="px-2 py-0.5 rounded-md text-[9.5px] font-extrabold uppercase bg-amber-500/20 text-amber-800 dark:text-amber-200 border border-amber-500/30">
                  Headteacher Notes
                </span>
              </div>
              <p className={`text-xs mt-1 leading-relaxed font-semibold italic ${isDark ? 'text-amber-200/90' : 'text-amber-900'}`}>
                "{revisionFeedback}"
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            <button
              type="button"
              onClick={handleSubmitForVetting}
              disabled={isSubmittingVetting}
              className="px-3.5 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider bg-gradient-to-r from-amber-400 to-orange-500 text-black shadow-md shadow-amber-500/25 hover:scale-105 transition-all shrink-0 active:scale-95 disabled:opacity-50"
            >
              {isSubmittingVetting ? 'Resubmitting...' : '↑ Resubmit Edited Plan'}
            </button>
          </div>
        </div>
      )}

      {/* --- Top Breadcrumb Navigation Bar --- */}
      <div className={`w-full px-3 sm:px-4 py-2 border-b flex items-center justify-between gap-2 text-xs font-medium z-30 ${
        isDark ? 'bg-[#0b0e17] border-slate-800 text-slate-400' : 'bg-slate-50/95 border-slate-200 text-slate-600'
      }`}>
        <div className="flex items-center gap-1.5 min-w-0 flex-1 truncate mr-2">
          <button
            type="button"
            onClick={() => onNewPlan && onNewPlan(false)}
            className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer shrink-0"
          >
            <BookOpen size={13} />
            <span className="truncate">Lesson Planner</span>
          </button>
          <span className="text-slate-400 dark:text-slate-600 shrink-0">/</span>
          <span className="font-semibold text-slate-700 dark:text-slate-300 shrink-0">{plan.gradeLevel}</span>
          <span className="text-slate-400 dark:text-slate-600 shrink-0 hidden xs:inline">/</span>
          <span className="text-slate-700 dark:text-slate-300 shrink-0 hidden xs:inline truncate max-w-[90px] sm:max-w-none">{plan.subject}</span>
          <span className="text-slate-400 dark:text-slate-600 shrink-0 hidden sm:inline">/</span>
          <span className="truncate text-slate-500 dark:text-slate-400 font-normal hidden sm:inline">{plan.topic}</span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNewPlan && onNewPlan(false)}
            className="text-xs font-bold px-2.5 py-1 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/60 transition-colors cursor-pointer flex items-center gap-1 shrink-0"
            title="Return to Studio Canvas"
          >
            <span>← Studio Canvas<span className="hidden sm:inline font-mono text-[10px] ml-1 opacity-75">(⌘N)</span></span>
          </button>
        </div>
      </div>

      {/* --- Consolidated Single Clean Toolbar --- */}
      <div className={`backdrop-blur-xl border-b z-40 shadow-sm flex items-center justify-between w-full px-4 py-2 gap-4 ${isDark ? 'bg-[#080a10]/95 border-[#2a3154]' : 'bg-white/95 border-[#e1e7f0]'}`}>
        
        {/* Left: + New Plan, New for Same Class, Edit Lesson / Save Lesson, and AI Enrich */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNewPlan && onNewPlan(false)}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border shadow-sm transition-all cursor-pointer active:scale-95 shrink-0 ${
              isDark 
                ? 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white' 
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
            title="Create a new lesson plan"
          >
            <Plus size={14} className="text-slate-500" />
            <span className="hidden sm:inline">New Plan</span>
            <span className="sm:hidden">New</span>
          </button>

          <button
            type="button"
            onClick={() => onNewPlan && onNewPlan(true)}
            className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border transition-all cursor-pointer shrink-0 ${
              isDark 
                ? 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white' 
                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
            title="Create another lesson keeping the same Class & Subject"
          >
            <Copy size={13} className="text-slate-400" />
            <span>New for Same Class</span>
          </button>

          {designId === 'nacca' && (
            <button 
              onClick={() => {
                if (isEditingNacca) {
                  if (naccaDraft && onPlanUpdate) {
                    onPlanUpdate(naccaDraft);
                  }
                  setIsEditingNacca(false);
                } else {
                  setNaccaDraft(JSON.parse(JSON.stringify(plan)));
                  setIsEditingNacca(true);
                }
              }} 
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl shadow-sm border transition-all active:scale-95 shrink-0 cursor-pointer ${
                isEditingNacca 
                  ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50' 
                  : isDark 
                    ? 'bg-[#111422] text-[#cbd5e1] border-[#2a3154] hover:bg-slate-700' 
                    : 'bg-white text-[#0f172a] border-[#e1e7f0] hover:bg-[#f6f8fc]'
              }`}
              title={isEditingNacca ? "Save changes to lesson plan" : "Edit lesson plan contents inline"}
            >
              {isEditingNacca ? (
                <>
                  <Check className="w-3.5 h-3.5 text-slate-600" />
                  <span className="hidden sm:inline">Save Lesson</span>
                  <span className="sm:hidden">Save</span>
                </>
              ) : (
                <>
                  <Edit3 className="w-3.5 h-3.5 text-slate-500" />
                  <span className="hidden sm:inline">Edit Lesson</span>
                  <span className="sm:hidden">Edit</span>
                </>
              )}
            </button>
          )}

          {designId === 'nacca' && currentFormat === 'comprehensive' && (!plan.assessmentQuestions || plan.assessmentQuestions.length === 0) && (
            <button
              type="button"
              onClick={handleEnrichToComprehensive}
              disabled={isEnriching}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl shadow-sm border bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100 transition-all cursor-pointer active:scale-95 shrink-0"
              title="Generate the 5 assessment questions with answer keys, 3-tier differentiation matrix, and RCA scenario"
            >
              {isEnriching ? <BouncingDots className="w-1.5 h-1.5 bg-purple-600" /> : <Sparkles size={13} className="text-purple-600" />}
              <span className="hidden sm:inline">{isEnriching ? 'Generating Blueprint...' : '✨ AI Enrich to 2-Page'}</span>
              <span className="sm:hidden">{isEnriching ? '...' : 'Enrich'}</span>
            </button>
          )}
        </div>

        {/* Center: Single centered group for view/canvas tools: [1-Page | 2-Page] and [-] 80% [+] */}
        <div className="hidden sm:flex items-center justify-center gap-2.5 shrink-0">
          {designId === 'nacca' && (
            <div className={`flex items-center rounded-xl p-1 border shadow-inner ${isDark ? 'bg-[#111422] border-[#2a3154]' : 'bg-[#e1e7f0] border-[#e1e7f0]/50'}`}>
              <button
                type="button"
                onClick={() => setCurrentFormat('standard')}
                className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  currentFormat === 'standard'
                    ? (isDark ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white text-indigo-700 shadow-sm')
                    : (isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900')
                }`}
                title="1-Page Compact NaCCA Lesson Plan"
              >
                <span>1-Page</span>
              </button>
              <button
                type="button"
                onClick={() => setCurrentFormat('comprehensive')}
                className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                  currentFormat === 'comprehensive'
                    ? (isDark ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white text-indigo-700 shadow-sm')
                    : (isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900')
                }`}
                title="2-Page Comprehensive Blueprint with 5-Question Assessment Bank, 3-Tier Differentiation, RCA & Reflection"
              >
                <Sparkles size={11} className={currentFormat === 'comprehensive' ? 'text-amber-300' : 'text-amber-500'} />
                <span>2-Page</span>
              </button>
            </div>
          )}

          <div className={`flex items-center rounded-xl p-1 border shadow-inner ${isDark ? 'bg-[#111422] border-[#2a3154]' : 'bg-[#e1e7f0] border-[#e1e7f0]/50'}`}>
            <button onClick={() => setZoomLevel(prev => Math.max(20, prev - 10))} className={`p-1.5 rounded-lg transition-all active:scale-90 cursor-pointer ${isDark ? 'hover:bg-slate-700 text-[#94a3b8]' : 'hover:bg-white text-[#64748b]'}`} aria-label="Zoom out" title="Zoom out"><ZoomOut size={14}/></button>
            <button 
              onClick={() => setZoomLevel(prev => prev === 100 ? (window.innerWidth < 768 ? 100 : 80) : 100)} 
              className={`text-[10px] font-black w-9 text-center font-mono tracking-tighter hover:underline cursor-pointer ${isDark ? 'text-[#cbd5e1]' : 'text-[#334155]'}`} 
              title="Click to reset zoom to 100% (Fit)"
            >
              {zoomLevel}%
            </button>
            <button onClick={() => setZoomLevel(prev => Math.min(150, prev + 10))} className={`p-1.5 rounded-lg transition-all active:scale-90 cursor-pointer ${isDark ? 'hover:bg-slate-700 text-[#94a3b8]' : 'hover:bg-white text-[#64748b]'}`} aria-label="Zoom in" title="Zoom in"><ZoomIn size={14}/></button>
          </div>

          <div className={`hidden md:flex items-center gap-1 rounded-xl p-1 border shadow-inner ${isDark ? 'bg-[#111422] border-[#2a3154]' : 'bg-[#e1e7f0] border-[#e1e7f0]/50'}`}>
            <Type size={13} className={`ml-1.5 ${isDark ? 'text-[#64748b]' : 'text-[#94a3b8]'}`} />
            <button onClick={() => setBaseFontSize(prev => Math.max(10, prev - 1))} className={`p-1.5 rounded-lg transition-all active:scale-90 cursor-pointer ${isDark ? 'hover:bg-slate-700 text-[#94a3b8]' : 'hover:bg-white text-[#64748b]'}`} aria-label="Decrease font size" title="Smaller font">-</button>
            <span className={`text-[10px] font-black w-7 text-center font-mono ${isDark ? 'text-[#cbd5e1]' : 'text-[#334155]'}`}>{baseFontSize}px</span>
            <button onClick={() => setBaseFontSize(prev => Math.min(32, prev + 1))} className={`p-1.5 rounded-lg transition-all active:scale-90 cursor-pointer ${isDark ? 'hover:bg-slate-700 text-[#94a3b8]' : 'hover:bg-white text-[#64748b]'}`} aria-label="Increase font size" title="Larger font">+</button>
          </div>

          <div className={`hidden lg:flex items-center gap-1 rounded-xl p-1 border shadow-inner ${isDark ? 'bg-[#111422] border-[#2a3154]' : 'bg-[#e1e7f0] border-[#e1e7f0]/50'}`}>
            <button onClick={handleUndo} disabled={historyIndex <= 0} className={`p-1.5 rounded-lg transition-all active:scale-90 disabled:opacity-20 disabled:hover:bg-transparent cursor-pointer ${isDark ? 'hover:bg-slate-700 text-[#94a3b8]' : 'hover:bg-white text-[#64748b]'}`} aria-label="Undo" title="Undo"><Undo2 size={14}/></button>
            <button onClick={handleRedo} disabled={historyIndex >= history.length - 1} className={`p-1.5 rounded-lg transition-all active:scale-90 disabled:opacity-20 disabled:hover:bg-transparent cursor-pointer ${isDark ? 'hover:bg-slate-700 text-[#94a3b8]' : 'hover:bg-white text-[#64748b]'}`} aria-label="Redo" title="Redo"><Redo2 size={14}/></button>
          </div>
        </div>

        {/* Right: Equal spacing gap-2 between all buttons ("Chalkboard Notes", "Share", "Export ▾", "Submit for Vetting") */}
        <div className="hidden sm:flex items-center gap-2 shrink-0">
          <button 
            onClick={() => setShowChalkboardModal(true)} 
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl shadow-sm border transition-all active:scale-95 shrink-0 cursor-pointer ${
              isDark 
                ? 'bg-[#111422] text-[#cbd5e1] border-[#2a3154] hover:bg-slate-700' 
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`} 
            title="Generate chalkboard summary notes for student exercise books"
          >
            <BookOpen className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            <span>Chalkboard Notes</span>
          </button>

          <button 
            onClick={handleShare} 
            disabled={isSharing} 
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl shadow-sm border transition-all active:scale-95 shrink-0 cursor-pointer ${shareLink ? 'bg-green-50 text-green-700 border-green-200' : (isDark ? 'bg-[#111422] text-[#cbd5e1] border-[#2a3154] hover:bg-slate-700' : 'bg-white text-[#0f172a] border-[#e1e7f0] hover:bg-[#f6f8fc]')}`}
            title="Share lesson plan link"
          >
            {isSharing ? <BouncingDots className="w-1.5 h-1.5 bg-current" /> : <LinkIcon className="w-3.5 h-3.5" />}
            <span>{shareLink ? 'Copied!' : 'Share'}</span>
          </button>
          {shareLink && <div className="absolute top-full right-24 mt-2 bg-[#080a10] text-white text-[10px] py-1 px-3 rounded whitespace-nowrap animate-fade-in z-50 flex items-center gap-2"><Copy size={12} /> URL copied</div>}

          {/* Export ▾ Dropdown */}
          <div className="relative shrink-0" ref={exportMenuRef}>
            <button
              type="button"
              disabled={isExporting}
              onClick={() => setShowExportMenu(!showExportMenu)}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl shadow-sm border transition-all active:scale-95 shrink-0 cursor-pointer ${
                showExportMenu
                  ? 'bg-indigo-50 text-indigo-700 border-indigo-300 ring-2 ring-indigo-200'
                  : isDark 
                    ? 'bg-[#111422] text-[#cbd5e1] border-[#2a3154] hover:bg-slate-700' 
                    : 'bg-white text-[#0f172a] border-[#e1e7f0] hover:bg-[#f6f8fc]'
              } ${isExporting ? 'opacity-70 cursor-wait' : ''}`}
              title="Export lesson plan to PDF, Word, or print"
            >
              {isExporting ? <BouncingDots className="w-1.5 h-1.5 bg-indigo-600" /> : <Download size={14} className="text-indigo-600" />}
              <span>{isExporting ? 'Exporting…' : 'Export'}</span>
              <ChevronDown size={13} className={`transition-transform duration-200 ${showExportMenu ? 'rotate-180' : ''}`} />
            </button>

            {showExportMenu && (
              <div className={`absolute right-0 top-full mt-2 w-52 rounded-2xl shadow-2xl border p-1.5 z-50 animate-scale-in origin-top-right ${
                isDark ? 'bg-[#0f1322] border-[#2a3154]' : 'bg-white border-[#e1e7f0]'
              }`}>
                <button
                  type="button"
                  onClick={() => {
                    setShowExportMenu(false);
                    handleExportClick('pdf');
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-xl transition-colors cursor-pointer ${
                    isDark ? 'text-slate-200 hover:bg-slate-800' : 'text-slate-700 hover:bg-rose-50 hover:text-rose-700'
                  }`}
                >
                  <FileText size={15} className="text-rose-500" />
                  <span>PDF Document (.pdf)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowExportMenu(false);
                    handleExportClick('docx');
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-xl transition-colors cursor-pointer ${
                    isDark ? 'text-slate-200 hover:bg-slate-800' : 'text-slate-700 hover:bg-blue-50 hover:text-blue-700'
                  }`}
                >
                  <File size={15} className="text-blue-500" />
                  <span>Word Document (.docx)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowExportMenu(false);
                    handlePrint();
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-xl transition-colors cursor-pointer ${
                    isDark ? 'text-slate-200 hover:bg-slate-800' : 'text-slate-700 hover:bg-indigo-50 hover:text-indigo-700'
                  }`}
                >
                  <Printer size={15} className="text-indigo-500" />
                  <span>Print Document</span>
                </button>

                <div className={`h-[1px] my-1 ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`} />

                <button
                  type="button"
                  onClick={() => {
                    setShowExportMenu(false);
                    handleExportClick('txt');
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-xl transition-colors cursor-pointer ${
                    isDark ? 'text-slate-200 hover:bg-slate-800' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <FileText size={15} className="text-slate-400" />
                  <span>Plain Text (.txt)</span>
                </button>
              </div>
            )}
          </div>

          {/* Primary CTA: Submit for Vetting / Vetting Status */}
          {(plan && (plan as any).vettingStatus === 'approved') ? (
            <div className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold uppercase rounded-xl shadow-sm border border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 shrink-0">
              <Check className="w-3.5 h-3.5 text-emerald-500 stroke-[3]" /> 
              <span>Vetted & Stamped</span>
            </div>
          ) : (plan && ((plan as any).vettingStatus === 'pending' || (plan as any).vettingStatus === 'submitted')) ? (
            <div className="flex items-center gap-2 shrink-0">
              <div className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold uppercase rounded-xl shadow-sm border border-amber-500/40 bg-amber-500/15 text-amber-600 dark:text-amber-300 shrink-0">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" /> 
                <span>Vetting Pending</span>
              </div>
              <button
                type="button"
                onClick={handleWithdrawSubmission}
                disabled={isSubmittingVetting}
                className="px-2.5 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 border border-rose-500/30 transition-all flex items-center gap-1 active:scale-95 disabled:opacity-50 shrink-0"
                title="Recall/withdraw plan from Headteacher review queue"
              >
                <RotateCcw className="w-3 h-3 text-rose-500" /> Recall
              </button>
            </div>
          ) : (
            <button 
              onClick={handleSubmitForVetting} 
              disabled={isSubmittingVetting} 
              className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-xl shadow-sm border transition-all shrink-0 active:scale-95 disabled:opacity-40 cursor-pointer ${
                revisionPlanId
                  ? 'bg-amber-600 hover:bg-amber-500 text-white border-amber-600'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-600'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5" /> 
              <span>{isSubmittingVetting ? 'Submitting…' : revisionPlanId ? '↑ Resubmit for Approval' : 'Submit for Vetting'}</span>
            </button>
          )}
        </div>

        {/* Mobile Overflow Menu Button (screens < 640px) */}
        <div className="sm:hidden relative shrink-0" ref={mobileOverflowRef}>
          <button
            type="button"
            onClick={() => setShowMobileOverflowMenu(!showMobileOverflowMenu)}
            className={`p-2 rounded-xl border transition-all cursor-pointer active:scale-95 ${
              showMobileOverflowMenu
                ? 'bg-indigo-50 border-indigo-300 text-indigo-600 dark:bg-indigo-950 dark:border-indigo-800 dark:text-indigo-400'
                : isDark 
                  ? 'bg-[#111422] border-[#2a3154] text-[#cbd5e1] hover:bg-slate-800' 
                  : 'bg-white border-[#e1e7f0] text-[#0f172a] hover:bg-[#f6f8fc]'
            }`}
            aria-label="More options"
            title="More options"
          >
            <MoreVertical size={16} />
          </button>

          {showMobileOverflowMenu && (
            <div className={`absolute right-0 top-full mt-2 w-72 max-w-[calc(100vw-24px)] rounded-2xl shadow-2xl border p-2.5 z-50 animate-scale-in origin-top-right ${
              isDark ? 'bg-[#0f1322] border-[#2a3154]' : 'bg-white border-[#e1e7f0]'
            }`}>
              {/* Primary CTA / Vetting on Mobile */}
              <div className="pb-2.5 mb-2.5 border-b border-slate-100 dark:border-slate-800">
                {(plan && (plan as any).vettingStatus === 'approved') ? (
                  <div className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-extrabold uppercase rounded-xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 w-full">
                    <Check className="w-3.5 h-3.5 text-emerald-500 stroke-[3]" /> 
                    <span>Vetted & Stamped</span>
                  </div>
                ) : (plan && ((plan as any).vettingStatus === 'pending' || (plan as any).vettingStatus === 'submitted')) ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-extrabold uppercase rounded-xl border border-amber-500/40 bg-amber-500/15 text-amber-600 dark:text-amber-300 w-full">
                      <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" /> 
                      <span>Vetting Pending</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowMobileOverflowMenu(false);
                        handleWithdrawSubmission();
                      }}
                      disabled={isSubmittingVetting}
                      className="w-full py-1.5 text-xs font-black uppercase tracking-wider bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30 rounded-xl flex items-center justify-center gap-1 active:scale-95"
                    >
                      <RotateCcw className="w-3 h-3 text-rose-500" /> Recall Submission
                    </button>
                  </div>
                ) : (
                  <button 
                    onClick={() => {
                      setShowMobileOverflowMenu(false);
                      handleSubmitForVetting();
                    }} 
                    disabled={isSubmittingVetting} 
                    className={`w-full py-2.5 px-3 text-xs font-bold rounded-xl shadow-sm border transition-all flex items-center justify-center gap-1.5 active:scale-95 disabled:opacity-40 ${
                      revisionPlanId
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-emerald-600 text-white border-emerald-600'
                    }`}
                  >
                    <CheckSquare className="w-3.5 h-3.5" /> 
                    <span>{isSubmittingVetting ? 'Submitting…' : revisionPlanId ? '↑ Resubmit for Approval' : 'Submit for Vetting'}</span>
                  </button>
                )}
              </div>

              {/* Format Selector inside overflow for mobile */}
              {designId === 'nacca' && (
                <div className="px-2 py-1 mb-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1.5">Lesson Plan Format</span>
                  <div className={`flex items-center rounded-xl p-0.5 border shadow-inner ${isDark ? 'bg-[#111422] border-[#2a3154]' : 'bg-[#e1e7f0] border-[#e1e7f0]/50'}`}>
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentFormat('standard');
                        setShowMobileOverflowMenu(false);
                      }}
                      className={`flex-1 py-1 text-xs font-bold rounded-lg transition-all text-center ${
                        currentFormat === 'standard'
                          ? (isDark ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white text-indigo-700 shadow-sm')
                          : (isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900')
                      }`}
                    >
                      1-Page
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentFormat('comprehensive');
                        setShowMobileOverflowMenu(false);
                      }}
                      className={`flex-1 py-1 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1 ${
                        currentFormat === 'comprehensive'
                          ? (isDark ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white text-indigo-700 shadow-sm')
                          : (isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900')
                      }`}
                    >
                      <Sparkles size={11} className={currentFormat === 'comprehensive' ? 'text-amber-300' : 'text-amber-500'} />
                      <span>2-Page</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Zoom & Font Steppers inside overflow */}
              <div className="px-2 py-1 mb-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1.5">Canvas & Zoom</span>
                <div className="flex items-center justify-between gap-2">
                  <div className={`flex items-center rounded-xl p-0.5 border shadow-inner flex-1 justify-between ${isDark ? 'bg-[#111422] border-[#2a3154]' : 'bg-[#e1e7f0] border-[#e1e7f0]/50'}`}>
                    <button onClick={() => setZoomLevel(prev => Math.max(20, prev - 10))} className={`p-1.5 rounded-lg transition-all active:scale-90 ${isDark ? 'hover:bg-slate-700 text-[#94a3b8]' : 'hover:bg-white text-[#64748b]'}`} aria-label="Zoom out"><ZoomOut size={13}/></button>
                    <span className={`text-[10px] font-black font-mono tracking-tighter ${isDark ? 'text-[#cbd5e1]' : 'text-[#334155]'}`}>{zoomLevel}%</span>
                    <button onClick={() => setZoomLevel(prev => Math.min(150, prev + 10))} className={`p-1.5 rounded-lg transition-all active:scale-90 ${isDark ? 'hover:bg-slate-700 text-[#94a3b8]' : 'hover:bg-white text-[#64748b]'}`} aria-label="Zoom in"><ZoomIn size={13}/></button>
                  </div>
                  <div className={`flex items-center rounded-xl p-0.5 border shadow-inner flex-1 justify-between ${isDark ? 'bg-[#111422] border-[#2a3154]' : 'bg-[#e1e7f0] border-[#e1e7f0]/50'}`}>
                    <button onClick={() => setBaseFontSize(prev => Math.max(10, prev - 1))} className={`p-1.5 rounded-lg transition-all active:scale-90 ${isDark ? 'hover:bg-slate-700 text-[#94a3b8]' : 'hover:bg-white text-[#64748b]'}`} aria-label="Decrease font size">-</button>
                    <span className={`text-[10px] font-black font-mono ${isDark ? 'text-[#cbd5e1]' : 'text-[#334155]'}`}>{baseFontSize}px</span>
                    <button onClick={() => setBaseFontSize(prev => Math.min(32, prev + 1))} className={`p-1.5 rounded-lg transition-all active:scale-90 ${isDark ? 'hover:bg-slate-700 text-[#94a3b8]' : 'hover:bg-white text-[#64748b]'}`} aria-label="Increase font size">+</button>
                  </div>
                </div>
              </div>

              {/* Export Options */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-0.5">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block px-2 mb-1">Export & Print</span>
                <button
                  onClick={() => {
                    setShowMobileOverflowMenu(false);
                    handleExportClick('pdf');
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-semibold rounded-xl transition-colors ${
                    isDark ? 'text-slate-200 hover:bg-slate-800' : 'text-slate-700 hover:bg-rose-50 hover:text-rose-700'
                  }`}
                >
                  <FileText size={15} className="text-rose-500" />
                  <span>Export PDF (.pdf)</span>
                </button>
                <button
                  onClick={() => {
                    setShowMobileOverflowMenu(false);
                    handleExportClick('docx');
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-semibold rounded-xl transition-colors ${
                    isDark ? 'text-slate-200 hover:bg-slate-800' : 'text-slate-700 hover:bg-blue-50 hover:text-blue-700'
                  }`}
                >
                  <File size={15} className="text-blue-500" />
                  <span>Export Word (.docx)</span>
                </button>
                <button
                  onClick={() => {
                    setShowMobileOverflowMenu(false);
                    handlePrint();
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-semibold rounded-xl transition-colors ${
                    isDark ? 'text-slate-200 hover:bg-slate-800' : 'text-slate-700 hover:bg-indigo-50 hover:text-indigo-700'
                  }`}
                >
                  <Printer size={15} className="text-indigo-500" />
                  <span>Print Document</span>
                </button>
                <button
                  onClick={() => {
                    setShowMobileOverflowMenu(false);
                    handleExportClick('txt');
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-semibold rounded-xl transition-colors ${
                    isDark ? 'text-slate-200 hover:bg-slate-800' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <FileText size={15} className="text-slate-400" />
                  <span>Plain Text (.txt)</span>
                </button>
              </div>

              {/* Secondary Actions */}
              <div className="pt-2 mt-1 border-t border-slate-100 dark:border-slate-800 space-y-0.5">
                <button
                  onClick={() => {
                    setShowMobileOverflowMenu(false);
                    handleShare();
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-semibold rounded-xl transition-colors ${
                    isDark ? 'text-slate-200 hover:bg-slate-800' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <LinkIcon size={15} className="text-cyan-500" />
                  <span>Share Lesson Link</span>
                </button>

                <button
                  onClick={() => {
                    setShowMobileOverflowMenu(false);
                    setShowChalkboardModal(true);
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-semibold rounded-xl transition-colors ${
                    isDark ? 'text-slate-200 hover:bg-slate-800' : 'text-slate-700 hover:bg-emerald-50 hover:text-emerald-700'
                  }`}
                >
                  <BookOpen size={15} className="text-emerald-500" />
                  <span>Chalkboard Notes</span>
                </button>

                <button
                  onClick={() => {
                    setShowMobileOverflowMenu(false);
                    if (onNewPlan) onNewPlan(true);
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-semibold rounded-xl transition-colors ${
                    isDark ? 'text-slate-200 hover:bg-slate-800' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Copy size={15} className="text-indigo-500" />
                  <span>New Plan (Same Class)</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-auto p-2 sm:p-4 md:p-8 custom-scrollbar flex flex-col items-center w-full relative">
        {/* Mobile Horizontal Scroll Canvas Wrapper */}
        <div className="w-full overflow-x-auto min-w-full pb-4 flex flex-col items-start sm:items-center">
          <div className="w-fit min-w-full flex flex-col items-center transition-transform duration-200 ease-out" style={{ transform: `scale(${zoomLevel / 100})`, transformOrigin: 'top center' }}>
            <div ref={contentRef} className={`${currentDesign.classes.outerContainer} w-full min-w-[640px] md:min-w-0 relative ${designId === 'nacca' ? 'max-w-[210mm]' : 'max-w-[1400px] min-h-[900px]'}`} style={{ fontSize: `${baseFontSize}px`, ...(designId === 'nacca' ? { boxShadow: '0 1px 3px rgba(0,0,0,0.08), 0 8px 30px rgba(0,0,0,0.05)' } : {}) }}>
            {designId !== 'nacca' && (
              <div className={currentDesign.classes.header}>
                <div className="flex flex-wrap items-center gap-3 mb-6 relative group">
                  {editingHeaderKey === 'gradeLevel' ? (
                    <div className="flex items-center gap-1"><input autoFocus value={headerEditValue} onChange={e=>setHeaderEditValue(e.target.value)} onBlur={handleSaveHeaderEdit} onKeyDown={e=>e.key === 'Enter' && handleSaveHeaderEdit()} className="px-3 py-1.5 rounded-lg bg-slate-200 text-[#0f172a] text-[8px] md:text-[9px] font-black uppercase tracking-widest outline-none border border-[#cbd5e1] w-32" /></div>
                  ) : (
                    <span onClick={() => handleStartHeaderEdit('gradeLevel', plan.gradeLevel)} className="px-3 py-1.5 rounded-lg bg-[#080a10] text-white text-[8px] md:text-[9px] font-black uppercase tracking-widest cursor-text hover:opacity-80 transition-opacity" title="Click to edit">{plan.gradeLevel}</span>
                  )}
                  
                  {editingHeaderKey === 'subject' ? (
                    <div className="flex items-center gap-1"><input autoFocus value={headerEditValue} onChange={e=>setHeaderEditValue(e.target.value)} onBlur={handleSaveHeaderEdit} onKeyDown={e=>e.key === 'Enter' && handleSaveHeaderEdit()} className="px-3 py-1.5 rounded-lg bg-indigo-100 text-indigo-900 text-[8px] md:text-[9px] font-black uppercase tracking-widest outline-none border border-[#00c0f3] w-40" /></div>
                  ) : (
                     <span onClick={() => handleStartHeaderEdit('subject', plan.subject)} className="px-3 py-1.5 rounded-lg bg-[#3a5ed8] text-white text-[8px] md:text-[9px] font-black uppercase tracking-widest cursor-text hover:opacity-80 transition-opacity" title="Click to edit">{plan.subject}</span>
                  )}
                  
                  {editingHeaderKey === 'duration' ? (
                     <div className="flex items-center gap-1"><Clock size={14} className="text-[#94a3b8]"/><input autoFocus value={headerEditValue} onChange={e=>setHeaderEditValue(e.target.value)} onBlur={handleSaveHeaderEdit} onKeyDown={e=>e.key === 'Enter' && handleSaveHeaderEdit()} className="px-2 py-1 rounded bg-[#e1e7f0] text-[#0f172a] text-[8px] md:text-[9px] font-black uppercase tracking-widest outline-none border border-[#cbd5e1] w-24" /></div>
                  ) : (
                    <span onClick={() => handleStartHeaderEdit('duration', plan.duration)} className="flex items-center gap-2 text-[8px] md:text-[9px] font-black text-[#94a3b8] uppercase tracking-widest cursor-text hover:text-[#334155] transition-colors" title="Click to edit"><Clock size={14}/> {plan.duration}</span>
                  )}
                </div>
                
                {editingHeaderKey === 'topic' ? (
                  <input autoFocus value={headerEditValue} onChange={e=>setHeaderEditValue(e.target.value)} onBlur={handleSaveHeaderEdit} onKeyDown={e=>e.key === 'Enter' && handleSaveHeaderEdit()} className={`${currentDesign.classes.headerTitle} w-full bg-[#f6f8fc] border border-[#e1e7f0] outline-none rounded-lg p-2`} />
                ) : (
                  <h1 onClick={() => handleStartHeaderEdit('topic', plan.topic)} className={`${currentDesign.classes.headerTitle} cursor-text hover:opacity-80 transition-opacity`} title="Click to edit">{plan.topic}</h1>
                )}
              </div>
            )}

             {designId === 'nacca' ? (
              currentFormat === 'comprehensive' ? (
                <div className="flex flex-col gap-4 w-full text-sm text-[#0f172a] nacca-layout">
                  {/* PAGE 1: Upper Information, Curriculum Alignment, Phased Lesson Development */}
                  <div className="flex flex-col gap-3 w-full">
                    {/* Institutional School Branding Banner */}
                    {(plan.schoolLogoUrl || schoolData?.logoUrl || plan.school || schoolData?.name) && (
                      <div className="flex items-center justify-between border-b-2 border-slate-900 pb-3 mb-1">
                        <div className="flex items-center gap-3">
                          {(plan.schoolLogoUrl || schoolData?.logoUrl) ? (
                            <img 
                              src={plan.schoolLogoUrl || schoolData?.logoUrl} 
                              alt="School Crest Logo" 
                              className="w-12 h-12 sm:w-14 sm:h-14 object-contain rounded-xl border border-slate-300 p-1 bg-white shadow-sm" 
                              onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center font-black text-lg shadow-sm">
                              {(plan.school || schoolData?.name || 'S').charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <h2 className="text-base sm:text-lg font-black uppercase text-slate-900 tracking-tight leading-tight">
                              {plan.school || schoolData?.name || 'GES Basic School'}
                            </h2>
                            {(plan.schoolMotto || schoolData?.schoolMotto) && (
                              <p className="text-xs italic text-slate-600 font-serif">"{plan.schoolMotto || schoolData?.schoolMotto}"</p>
                            )}
                          </div>
                        </div>
                        <div className="text-right hidden sm:block">
                          <span className="text-xs font-semibold tracking-wider text-slate-700 uppercase">
                            OFFICIAL GES NACCA BLUEPRINT
                          </span>
                        </div>
                      </div>
                    )}

                    <h1 className="text-base md:text-lg font-bold text-center uppercase tracking-wide border-b border-slate-300 pb-2 mb-2">
                      STANDARDS-BASED LESSON PLAN
                    </h1>

                    {/* 1. Header Information Grid (12-Column Layout) */}
                    <table className="table-fixed w-full border-collapse border border-[#1e243d] mb-2">
                      <colgroup>
                        <col className="w-[8.333%]" />
                        <col className="w-[8.333%]" />
                        <col className="w-[8.333%]" />
                        <col className="w-[8.333%]" />
                        <col className="w-[8.333%]" />
                        <col className="w-[8.333%]" />
                        <col className="w-[8.333%]" />
                        <col className="w-[8.333%]" />
                        <col className="w-[8.333%]" />
                        <col className="w-[8.333%]" />
                        <col className="w-[8.333%]" />
                        <col className="w-[8.333%]" />
                      </colgroup>
                      <tbody>
                        {/* Row 1: School (col-span-5), Class/Form (col-span-3), Date (col-span-4) */}
                        <tr className="nacca-row">
                          <td colSpan={5} className="border border-[#1e243d] px-3 py-2 align-top text-xs leading-normal font-medium bg-[#fdf3ec]">
                            {renderNaccaField(<b className="font-bold text-slate-900 mr-1.5">School:</b>, 'school', '')}
                          </td>
                          <td colSpan={3} className="border border-[#1e243d] px-3 py-2 align-top text-xs leading-normal font-medium bg-[#fdf3ec]">
                            {renderNaccaField(<b className="font-bold text-slate-900 mr-1.5">Class/Form:</b>, 'gradeLevel', '')}
                          </td>
                          <td colSpan={4} className="border border-[#1e243d] px-3 py-2 align-top text-xs leading-normal font-medium bg-[#fdf3ec]">
                            {renderNaccaField(<b className="font-bold text-slate-900 mr-1.5">Date:</b>, 'date', '')}
                          </td>
                        </tr>

                        {/* Row 2: Subject (col-span-5), Term (col-span-3), Week (col-span-4) */}
                        <tr className="nacca-row">
                          <td colSpan={5} className="border border-[#1e243d] px-3 py-2 align-top text-xs leading-normal font-medium bg-[#fdf3ec]">
                            {renderNaccaField(<b className="font-bold text-slate-900 mr-1.5">Subject:</b>, 'subject', '')}
                          </td>
                          <td colSpan={3} className="border border-[#1e243d] px-3 py-2 align-top text-xs leading-normal font-medium bg-[#fdf3ec]">
                            {renderNaccaField(<b className="font-bold text-slate-900 mr-1.5">Term:</b>, 'term', '')}
                          </td>
                          <td colSpan={4} className="border border-[#1e243d] px-3 py-2 align-top text-xs leading-normal font-medium bg-[#fdf3ec]">
                            {renderNaccaField(<b className="font-bold text-slate-900 mr-1.5">Week:</b>, 'week', '')}
                          </td>
                        </tr>

                        {/* Row 3: Strand (col-span-5), Class Size (col-span-3), Duration (col-span-4) */}
                        <tr className="nacca-row">
                          <td colSpan={5} className="border border-[#1e243d] px-3 py-2 align-top text-xs leading-normal font-medium bg-[#fdf3ec]">
                            {renderNaccaField(<b className="font-bold text-slate-900 mr-1.5">Strand:</b>, 'strand', '')}
                          </td>
                          <td colSpan={3} className="border border-[#1e243d] px-3 py-2 align-top text-xs leading-normal font-medium bg-[#fdf3ec]">
                            {renderNaccaField(<b className="font-bold text-slate-900 mr-1.5">Class Size:</b>, 'classSize', '')}
                          </td>
                          <td colSpan={4} className="border border-[#1e243d] px-3 py-2 align-top text-xs leading-normal font-medium bg-[#fdf3ec]">
                            {renderNaccaField(<b className="font-bold text-slate-900 mr-1.5">Duration:</b>, 'duration', '')}
                          </td>
                        </tr>

                        {/* Row 4: Sub-Strand (col-span-8), Lesson (col-span-4) */}
                        <tr className="nacca-row">
                          <td colSpan={8} className="border border-[#1e243d] px-3 py-2 align-top text-xs leading-normal font-medium bg-[#fdf3ec]">
                            {renderNaccaField(<b className="font-bold text-slate-900 mr-1.5">Sub-Strand:</b>, 'subStrand', '')}
                          </td>
                          <td colSpan={4} className="border border-[#1e243d] px-3 py-2 align-top text-xs leading-normal font-medium bg-[#fdf3ec]">
                            {renderNaccaField(<b className="font-bold text-slate-900 mr-1.5">Lesson:</b>, 'lessonNumber', '1 of 1')}
                          </td>
                        </tr>

                        {/* Row 5: Topic (col-span-6), Content Standard (col-span-6) */}
                        <tr className="nacca-row">
                          <td colSpan={6} className="border border-[#1e243d] px-3 py-2 align-top text-xs leading-normal font-medium bg-[#fdf3ec]">
                            {renderNaccaField(<b className="font-bold text-slate-900 mb-0.5 block">Topic:</b>, 'topic', '', true)}
                          </td>
                          <td colSpan={6} className="border border-[#1e243d] px-3 py-2 align-top text-xs leading-normal font-medium bg-[#fdf3ec]">
                            {renderNaccaField(<b className="font-bold text-slate-900 mb-0.5 block">Content Standard:</b>, 'contentStandard', plan.standards?.join(', '), true)}
                          </td>
                        </tr>

                        {/* Row 6: Indicator (col-span-5), Performance Indicator(s) (col-span-7) */}
                        <tr className="nacca-row">
                          <td colSpan={5} className="border border-[#1e243d] px-3 py-2 align-top text-xs leading-normal font-medium bg-[#fdf3ec]">
                            {renderNaccaField(<b className="font-bold text-slate-900 mb-0.5 block">Indicator:</b>, 'indicator', plan.learningObjectives?.[0], true)}
                          </td>
                          <td colSpan={7} className="border border-[#1e243d] px-3 py-2 align-top text-xs leading-normal font-medium bg-[#fdf3ec]">
                            {renderNaccaField(<b className="font-bold text-slate-900 mb-0.5 block">Performance Indicator(s):</b>, 'performanceIndicator', plan.learningObjectives?.join('; '), true)}
                          </td>
                        </tr>
                      </tbody>
                    </table>

                    {/* 2. 2-Column Curriculum Alignment Grid */}
                    <table className="table-fixed w-full border-collapse border border-[#1e243d] mb-2">
                      <colgroup>
                        <col className="w-1/2" />
                        <col className="w-1/2" />
                      </colgroup>
                      <tbody>
                        <tr>
                          <td className="w-1/2 border border-[#1e243d] px-3 py-2 align-top bg-[#fdf3ec] leading-normal text-slate-800 text-xs">
                            {renderNaccaField(<b className="mb-1 block font-bold text-slate-900">Exemplars / Activities:</b>, 'exemplars', getPlanExemplars(plan), true)}
                          </td>
                          <td className="w-1/2 border border-[#1e243d] px-3 py-2 align-top bg-[#fdf3ec] leading-normal text-slate-800 text-xs">
                            {renderNaccaField(<b className="mb-1 block font-bold text-slate-900">Core Competencies:</b>, 'coreCompetencies', '', true)}
                          </td>
                        </tr>
                        <tr>
                          <td className="w-1/2 border border-[#1e243d] px-3 py-2 align-top bg-[#fdf3ec] leading-normal text-slate-800 text-xs">
                            {renderNaccaField(<b className="mb-1 block font-bold text-slate-900">Teaching & Learning Resources (TLMs):</b>, 'tlms', plan.resources?.join(', '), true)}
                          </td>
                          <td className="w-1/2 border border-[#1e243d] px-3 py-2 align-top bg-[#fdf3ec] leading-normal text-slate-800 text-xs">
                            {renderNaccaField(<b className="mb-1 block font-bold text-slate-900">Key Vocabulary:</b>, 'keywords', plan.keyVocabulary?.join(', '), true)}
                          </td>
                        </tr>
                        <tr>
                          <td className="w-1/2 border border-[#1e243d] px-3 py-2 align-top bg-[#fdf3ec] leading-normal text-slate-800 text-xs">
                            {renderNaccaField(<b className="mb-1 block font-bold text-slate-900">Cross-Cutting Issues:</b>, 'crossCuttingIssues', plan.crossCurriculaLinks, true)}
                          </td>
                          <td className="w-1/2 border border-[#1e243d] px-3 py-2 align-top bg-[#fdf3ec] leading-normal text-slate-800 text-xs">
                            {renderNaccaField(<b className="mb-1 block font-bold text-slate-900">Assessment:</b>, 'assessment', '', true)}
                          </td>
                        </tr>
                        <tr>
                          <td colSpan={2} className="w-full border border-[#1e243d] px-3 py-2 align-top bg-[#fdf3ec] leading-normal text-slate-800 text-xs">
                            {renderNaccaField(<b className="mb-1 block font-bold text-slate-900">Reference(s):</b>, 'references', '', true)}
                          </td>
                        </tr>
                      </tbody>
                    </table>

                    {/* 3. Phased Lesson Development Table (with sub-activities) */}
                    <table className="w-full border-collapse border border-[#1e243d] mb-2 table-fixed">
                      <colgroup>
                        <col className="w-[15%]" />
                        <col className="w-[35%]" />
                        <col className="w-[35%]" />
                        <col className="w-[15%]" />
                      </colgroup>
                      <thead className="bg-[#e8e8e8]">
                        <tr>
                          <th className="border border-[#1e243d] py-2 px-3 text-left text-xs font-bold uppercase" style={{width:'15%'}}>Phase</th>
                          <th className="border border-[#1e243d] py-2 px-3 text-left text-xs font-bold uppercase" style={{width:'35%'}}>Teacher Activities</th>
                          <th className="border border-[#1e243d] py-2 px-3 text-left text-xs font-bold uppercase" style={{width:'35%'}}>Learner Activities</th>
                          <th className="border border-[#1e243d] py-2 px-3 text-left text-xs font-bold uppercase" style={{width:'15%'}}>Resources</th>
                        </tr>
                      </thead>
                      <tbody>
                        {/* Phase 1: Starter */}
                        <tr>
                          <td className="border border-[#1e243d] py-2 px-3 font-bold uppercase align-top text-xs bg-[#fdf3ec] leading-relaxed">
                            PHASE 1:<br/>STARTER<br/><span className="font-normal text-[#64748b]">(10 min)</span>
                          </td>
                          <td className="border border-[#1e243d] py-2 px-3 align-top whitespace-pre-wrap leading-relaxed text-slate-800 text-xs">
                            {renderNaccaField(null, 'phases.starter.teacherActivities', plan.introduction, true)}
                          </td>
                          <td className="border border-[#1e243d] py-2 px-3 align-top whitespace-pre-wrap leading-relaxed text-slate-800 text-xs">
                            {renderNaccaField(null, 'phases.starter.learnerActivities', '', true)}
                          </td>
                          <td className="border border-[#1e243d] py-2 px-3 align-top leading-relaxed text-slate-800 text-xs">
                            {renderNaccaField(null, 'phases.starter.resources', plan.resources?.join(', '), true)}
                          </td>
                        </tr>

                        {/* Phase 2: Main Activities */}
                        {plan.mainActivitiesList && plan.mainActivitiesList.length > 0 ? (
                          plan.mainActivitiesList.map((act, actIdx) => (
                            <tr key={actIdx}>
                              <td className="border border-[#1e243d] py-2 px-3 font-bold uppercase align-top text-xs bg-[#fdf3ec] leading-relaxed">
                                {actIdx === 0 ? 'PHASE 2:\nMAIN ACTIVITY 1' : `ACTIVITY ${actIdx + 1}`}<br/>
                                <span className="font-normal text-[#64748b]">({act.duration || (actIdx === 3 ? '5 min' : '10 min')})</span>
                              </td>
                              <td className="border border-[#1e243d] py-2 px-3 align-top whitespace-pre-wrap leading-relaxed text-slate-800 text-xs">
                                {renderNaccaField(null, `mainActivitiesList.${actIdx}.teacherActivities`, act.teacherActivities, true)}
                              </td>
                              <td className="border border-[#1e243d] py-2 px-3 align-top whitespace-pre-wrap leading-relaxed text-slate-800 text-xs">
                                {renderNaccaField(null, `mainActivitiesList.${actIdx}.learnerActivities`, act.learnerActivities, true)}
                              </td>
                              <td className="border border-[#1e243d] py-2 px-3 align-top leading-relaxed text-slate-800 text-xs">
                                {renderNaccaField(null, `mainActivitiesList.${actIdx}.resources`, act.resources || plan.resources?.join(', '), true)}
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td className="border border-[#1e243d] py-2 px-3 font-bold uppercase align-top text-xs bg-[#fdf3ec] leading-relaxed">
                              PHASE 2:<br/>MAIN ACTIVITY<br/><span className="font-normal text-[#64748b]">(35-40 min)</span>
                            </td>
                            <td className="border border-[#1e243d] py-2 px-3 align-top whitespace-pre-wrap leading-relaxed text-slate-800 text-xs">
                              {renderNaccaField(null, 'phases.mainActivity.teacherActivities', plan.mainActivity, true)}
                            </td>
                            <td className="border border-[#1e243d] py-2 px-3 align-top whitespace-pre-wrap leading-relaxed text-slate-800 text-xs">
                              {renderNaccaField(null, 'phases.mainActivity.learnerActivities', '', true)}
                            </td>
                            <td className="border border-[#1e243d] py-2 px-3 align-top leading-relaxed text-slate-800 text-xs">
                              {renderNaccaField(null, 'phases.mainActivity.resources', plan.resources?.join(', '), true)}
                            </td>
                          </tr>
                        )}

                        {/* Phase 3: Plenary */}
                        <tr>
                          <td className="border border-[#1e243d] py-2 px-3 font-bold uppercase align-top text-xs bg-[#fdf3ec] leading-relaxed">
                            PHASE 3:<br/>PLENARY<br/><span className="font-normal text-[#64748b]">(10 min)</span>
                          </td>
                          <td className="border border-[#1e243d] py-2 px-3 align-top whitespace-pre-wrap leading-relaxed text-slate-800 text-xs">
                            {renderNaccaField(null, 'phases.plenary.teacherActivities', plan.plenary, true)}
                          </td>
                          <td className="border border-[#1e243d] py-2 px-3 align-top whitespace-pre-wrap leading-relaxed text-slate-800 text-xs">
                            {renderNaccaField(null, 'phases.plenary.learnerActivities', '', true)}
                          </td>
                          <td className="border border-[#1e243d] py-2 px-3 align-top leading-relaxed text-slate-800 text-xs">
                            {renderNaccaField(null, 'phases.plenary.resources', '', true)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* VISUAL & PRINT PAGE BREAK */}
                  <div className="my-6 py-2.5 px-3 rounded-xl border border-dashed border-indigo-300 dark:border-indigo-800 bg-indigo-50/60 dark:bg-indigo-950/30 flex items-center justify-between print:hidden">
                    <div className="flex items-center gap-2">
                      <FileText size={14} className="text-indigo-600 dark:text-indigo-400" />
                      <span className="text-xs font-bold text-indigo-900 dark:text-indigo-200 uppercase tracking-wider">
                        PAGE 2 — ASSESSMENT, DIFFERENTIATION & REFLECTION
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-indigo-600/70 dark:text-indigo-400/70 font-semibold">
                      NaCCA Inspection Blueprint
                    </span>
                  </div>
                  <div className="html2pdf__page-break block print:block" style={{ pageBreakBefore: 'always', breakBefore: 'page', height: 0, margin: 0, padding: 0 }} />

                  {/* PAGE 2: Assessment Bank, 3-Tier Differentiation, RCA, Homework, Reflection */}
                  <div className="flex flex-col gap-3 w-full">
                    <h2 className="text-sm md:text-base font-bold text-center uppercase tracking-wide border-b border-slate-300 pb-2 mb-2">
                      ASSESSMENT, DIFFERENTIATION AND REFLECTION
                    </h2>

                    {/* Formative Assessment Bank & Answer Key */}
                    <table className="w-full border-collapse border border-[#1e243d] mb-2 table-fixed">
                      <colgroup>
                        <col className="w-[82%]" />
                        <col className="w-[18%]" />
                      </colgroup>
                      <thead className="bg-[#e8e8e8]">
                        <tr>
                          <th className="border border-[#1e243d] py-2 px-3 text-left text-xs font-bold uppercase">Assessment</th>
                          <th className="border border-[#1e243d] py-2 px-3 text-left text-xs font-bold uppercase">Answer</th>
                        </tr>
                      </thead>
                      <tbody>
                        {plan.assessmentQuestions && plan.assessmentQuestions.length > 0 ? (
                          plan.assessmentQuestions.map((qItem, qIdx) => (
                            <tr key={qIdx}>
                              <td className="border border-[#1e243d] py-2 px-3 align-top text-xs leading-relaxed text-slate-800">
                                <div className="font-semibold text-slate-900">
                                  {renderNaccaField(
                                    <span className="font-bold mr-1">{qItem.number || qIdx + 1}.</span>,
                                    `assessmentQuestions.${qIdx}.question`,
                                    qItem.question,
                                    true
                                  )}
                                </div>
                                {qItem.options && qItem.options.length > 0 && (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0.5 mt-1.5 pl-4 text-slate-700">
                                    {qItem.options.map((opt, oIdx) => (
                                      <div key={oIdx} className="text-xs font-medium">
                                        {opt}
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </td>
                              <td className="border border-[#1e243d] py-2 px-3 align-top text-xs font-bold text-slate-900 bg-[#fdf3ec]">
                                {renderNaccaField(null, `assessmentQuestions.${qIdx}.answer`, qItem.answer, false)}
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={2} className="border border-[#1e243d] py-3 px-3 text-center text-xs text-slate-500 italic bg-[#fdf3ec]">
                              No individual question bank generated yet.{' '}
                              <button
                                type="button"
                                onClick={handleEnrichToComprehensive}
                                disabled={isEnriching}
                                className="text-indigo-600 font-bold underline ml-1 cursor-pointer"
                              >
                                {isEnriching ? 'Generating questions...' : 'Click to generate 5 inspection assessment questions with answers.'}
                              </button>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>

                    {/* 3-Tier Differentiation Matrix */}
                    <table className="w-full border-collapse border border-[#1e243d] mb-2 table-fixed">
                      <colgroup>
                        <col className="w-1/3" />
                        <col className="w-1/3" />
                        <col className="w-1/3" />
                      </colgroup>
                      <thead className="bg-[#e8e8e8]">
                        <tr>
                          <th className="border border-[#1e243d] py-2 px-2.5 text-left text-[11px] font-bold uppercase">Learners Needing Support</th>
                          <th className="border border-[#1e243d] py-2 px-2.5 text-left text-[11px] font-bold uppercase">Average Learners</th>
                          <th className="border border-[#1e243d] py-2 px-2.5 text-left text-[11px] font-bold uppercase">Fast / Advanced Learners</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td className="border border-[#1e243d] py-2 px-2.5 align-top bg-[#fdf3ec] leading-relaxed text-slate-800 text-xs">
                            {renderNaccaField(null, 'differentiationMatrix.support', plan.differentiation?.low, true)}
                          </td>
                          <td className="border border-[#1e243d] py-2 px-2.5 align-top bg-[#fdf3ec] leading-relaxed text-slate-800 text-xs">
                            {renderNaccaField(null, 'differentiationMatrix.average', plan.differentiation?.medium, true)}
                          </td>
                          <td className="border border-[#1e243d] py-2 px-2.5 align-top bg-[#fdf3ec] leading-relaxed text-slate-800 text-xs">
                            {renderNaccaField(null, 'differentiationMatrix.advanced', plan.differentiation?.high, true)}
                          </td>
                        </tr>
                      </tbody>
                    </table>

                    {/* RCA & Homework Box */}
                    <table className="w-full border-collapse border border-[#1e243d] mb-2 table-fixed">
                      <tbody>
                        <tr>
                          <td className="border border-[#1e243d] py-2 px-3 align-top bg-[#fdf3ec] leading-relaxed text-slate-800 text-xs">
                            {renderNaccaField(
                              <b className="mb-1 block font-bold text-slate-900">RCA / Real-Life Connection:</b>,
                              'realLifeConnection',
                              'Relate the lesson concepts to local Ghanaian community contexts, markets, natural environments and daily problem-solving.',
                              true
                            )}
                          </td>
                        </tr>
                        <tr>
                          <td className="border border-[#1e243d] py-2 px-3 align-top bg-[#fdf3ec] leading-relaxed text-slate-800 text-xs">
                            {renderNaccaField(
                              <b className="mb-1 block font-bold text-slate-900">Homework / Follow-up Tasks:</b>,
                              'homework',
                              'Complete exercise questions in notebook and record real-life examples from home or community.',
                              true
                            )}
                          </td>
                        </tr>
                      </tbody>
                    </table>

                    {/* 4-Column Teacher Reflection Table */}
                    <table className="w-full border-collapse border border-[#1e243d] mb-2 table-fixed">
                      <colgroup>
                        <col className="w-1/4" />
                        <col className="w-1/4" />
                        <col className="w-1/4" />
                        <col className="w-1/4" />
                      </colgroup>
                      <thead className="bg-[#e8e8e8]">
                        <tr>
                          <th colSpan={4} className="border border-[#1e243d] py-2 px-3 text-left text-xs font-bold uppercase">Teacher Reflection</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td className="w-1/4 border border-[#1e243d] px-3 py-2 align-top bg-[#fdf3ec] leading-normal text-slate-800 text-xs overflow-hidden">
                            {renderNaccaField(<b className="mb-1 block text-xs font-bold text-slate-900">What went well:</b>, 'teacherReflection.wentWell', '', true)}
                          </td>
                          <td className="w-1/4 border border-[#1e243d] px-3 py-2 align-top bg-[#fdf3ec] leading-normal text-slate-800 text-xs overflow-hidden">
                            {renderNaccaField(<b className="mb-1 block text-xs font-bold text-slate-900">Challenges faced:</b>, 'teacherReflection.challenges', '', true)}
                          </td>
                          <td className="w-1/4 border border-[#1e243d] px-3 py-2 align-top bg-[#fdf3ec] leading-normal text-slate-800 text-xs overflow-hidden">
                            {renderNaccaField(<b className="mb-1 block text-xs font-bold text-slate-900">Learners needing extra support:</b>, 'teacherReflection.extraSupport', '', true)}
                          </td>
                          <td className="w-1/4 border border-[#1e243d] px-3 py-2 align-top bg-[#fdf3ec] leading-normal text-slate-800 text-xs overflow-hidden">
                            {renderNaccaField(<b className="mb-1 block text-xs font-bold text-slate-900">What I will do differently next lesson:</b>, 'teacherReflection.nextLessonDifferently', '', true)}
                          </td>
                        </tr>
                      </tbody>
                    </table>

                    {/* Footer note */}
                    <div className="pt-1 text-right">
                      <span className="text-[10px] font-mono text-slate-500 italic">
                        Prepared in GES/NaCCA Standards-Based Lesson Plan format.
                      </span>
                    </div>

                    {/* OFFICIAL HEADTEACHER DIGITAL APPROVAL STAMP */}
                    {((plan as any).vettingStatus === 'approved' && (plan as any).vettedBy) && (
                      <div className="mt-4 pt-3 border-t-2 border-emerald-600 flex items-center justify-between gap-4 flex-wrap">
                        <div className="text-[10px] text-slate-500 font-mono">
                          <p className="font-bold text-slate-700 uppercase tracking-wider">GES NaCCA Digital Authentication</p>
                          <p className="text-[9px]">Verified Official School Document</p>
                        </div>
                        
                        <div className="p-3 rounded-2xl border-2 border-emerald-600 bg-emerald-50/90 text-emerald-950 flex items-center gap-3 shadow-md transform -rotate-1 relative overflow-hidden">
                          <div className="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center font-black text-base shrink-0 shadow-sm">
                            ✓
                          </div>
                          <div>
                            <p className="text-[10px] font-black uppercase tracking-wider text-emerald-900 leading-tight">✔ APPROVED & DIGITALLY STAMPED</p>
                            <p className="text-xs font-extrabold text-emerald-950 mt-0.5">{(plan as any).vettedBy || 'Headteacher & Director of Studies'}</p>
                            <p className="text-[9px] font-mono text-emerald-700 font-medium">
                              {(plan as any).vettedAt ? new Date((plan as any).vettedAt).toLocaleDateString(undefined, { dateStyle: 'medium' }) : new Date().toLocaleDateString()} · {plan.school || schoolData?.name || 'GES Basic School'}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Official NaCCA Security Authentication Footer */}
                    <div className="mt-4 pt-3 border-t border-slate-300 flex items-center justify-between gap-2 text-[9px] font-mono text-slate-500">
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-3.5 bg-slate-800 rounded flex items-center justify-around px-1 overflow-hidden opacity-80">
                          <span className="w-0.5 h-full bg-white"></span>
                          <span className="w-1 h-full bg-white"></span>
                          <span className="w-0.5 h-full bg-white"></span>
                          <span className="w-1.5 h-full bg-white"></span>
                          <span className="w-0.5 h-full bg-white"></span>
                          <span className="w-1 h-full bg-white"></span>
                        </div>
                        <span className="font-bold text-slate-700">GES-NACCA-AUTH-2024</span>
                      </div>
                      <div className="text-right">
                        <span>Generated via TeacherSuite · Official Standards-Based Format</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-4 w-full text-sm text-[#0f172a] nacca-layout">
                {/* Institutional School Branding Banner */}
                {(plan.schoolLogoUrl || schoolData?.logoUrl || plan.school || schoolData?.name) && (
                  <div className="flex items-center justify-between border-b-2 border-slate-900 pb-3 mb-1">
                    <div className="flex items-center gap-3">
                      {(plan.schoolLogoUrl || schoolData?.logoUrl) ? (
                        <img 
                          src={plan.schoolLogoUrl || schoolData?.logoUrl} 
                          alt="School Crest Logo" 
                          className="w-12 h-12 sm:w-14 sm:h-14 object-contain rounded-xl border border-slate-300 p-1 bg-white shadow-sm" 
                          onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center font-black text-lg shadow-sm">
                          {(plan.school || schoolData?.name || 'S').charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <h2 className="text-base sm:text-lg font-black uppercase text-slate-900 tracking-tight leading-tight">
                          {plan.school || schoolData?.name || 'GES Basic School'}
                        </h2>
                        {(plan.schoolMotto || schoolData?.schoolMotto) && (
                          <p className="text-xs italic text-slate-600 font-serif">"{plan.schoolMotto || schoolData?.schoolMotto}"</p>
                        )}
                      </div>
                    </div>
                    <div className="text-right hidden sm:block">
                      <span className="text-xs font-semibold tracking-wider text-slate-700 uppercase">
                        OFFICIAL GES NACCA SHEET
                      </span>
                    </div>
                  </div>
                )}

                <h1 className="text-base md:text-lg font-bold text-center uppercase tracking-wide border-b border-slate-300 pb-2 mb-2">
                  GES NaCCA STANDARDS-BASED LESSON PLAN
                </h1>

                 {/* Header Info — 12-column proportional layout */}
                 <table className="table-fixed w-full border-collapse border border-[#1e243d] mb-2 nacca-meta-table">
                  <colgroup>
                    <col className="w-[8.333%]" />
                    <col className="w-[8.333%]" />
                    <col className="w-[8.333%]" />
                    <col className="w-[8.333%]" />
                    <col className="w-[8.333%]" />
                    <col className="w-[8.333%]" />
                    <col className="w-[8.333%]" />
                    <col className="w-[8.333%]" />
                    <col className="w-[8.333%]" />
                    <col className="w-[8.333%]" />
                    <col className="w-[8.333%]" />
                    <col className="w-[8.333%]" />
                  </colgroup>
                  <tbody>
                    {/* Row 1: School (col-span-5), Class/Form (col-span-3), Date (col-span-4) */}
                    <tr className="nacca-row">
                      <td colSpan={5} className="border border-[#1e243d] px-3 py-2 align-top text-xs leading-normal font-medium bg-[#fdf3ec] nacca-cell">
                        {renderNaccaField(<b className="font-bold text-slate-900 mr-1.5">School:</b>, 'school', '')}
                      </td>
                      <td colSpan={3} className="border border-[#1e243d] px-3 py-2 align-top text-xs leading-normal font-medium bg-[#fdf3ec] nacca-cell">
                        {renderNaccaField(<b className="font-bold text-slate-900 mr-1.5">Class/Form:</b>, 'gradeLevel', '')}
                      </td>
                      <td colSpan={4} className="border border-[#1e243d] px-3 py-2 align-top text-xs leading-normal font-medium bg-[#fdf3ec] nacca-cell">
                        {renderNaccaField(<b className="font-bold text-slate-900 mr-1.5">Date:</b>, 'date', '')}
                      </td>
                    </tr>

                    {/* Row 2: Subject (col-span-5), Term (col-span-3), Week (col-span-4) */}
                    <tr className="nacca-row">
                      <td colSpan={5} className="border border-[#1e243d] px-3 py-2 align-top text-xs leading-normal font-medium bg-[#fdf3ec] nacca-cell">
                        {renderNaccaField(<b className="font-bold text-slate-900 mr-1.5">Subject:</b>, 'subject', '')}
                      </td>
                      <td colSpan={3} className="border border-[#1e243d] px-3 py-2 align-top text-xs leading-normal font-medium bg-[#fdf3ec] nacca-cell">
                        {renderNaccaField(<b className="font-bold text-slate-900 mr-1.5">Term:</b>, 'term', '')}
                      </td>
                      <td colSpan={4} className="border border-[#1e243d] px-3 py-2 align-top text-xs leading-normal font-medium bg-[#fdf3ec] nacca-cell">
                        {renderNaccaField(<b className="font-bold text-slate-900 mr-1.5">Week:</b>, 'week', '')}
                      </td>
                    </tr>

                    {/* Row 3: Strand (col-span-5), Class Size (col-span-3), Duration (col-span-4) */}
                    <tr className="nacca-row">
                      <td colSpan={5} className="border border-[#1e243d] px-3 py-2 align-top text-xs leading-normal font-medium bg-[#fdf3ec] nacca-cell">
                        {renderNaccaField(<b className="font-bold text-slate-900 mr-1.5">Strand:</b>, 'strand', '')}
                      </td>
                      <td colSpan={3} className="border border-[#1e243d] px-3 py-2 align-top text-xs leading-normal font-medium bg-[#fdf3ec] nacca-cell">
                        {renderNaccaField(<b className="font-bold text-slate-900 mr-1.5">Class Size:</b>, 'classSize', '')}
                      </td>
                      <td colSpan={4} className="border border-[#1e243d] px-3 py-2 align-top text-xs leading-normal font-medium bg-[#fdf3ec] nacca-cell">
                        {renderNaccaField(<b className="font-bold text-slate-900 mr-1.5">Duration:</b>, 'duration', '')}
                      </td>
                    </tr>

                    {/* Row 4: Sub-Strand (col-span-8), Lesson (col-span-4) */}
                    <tr className="nacca-row">
                      <td colSpan={8} className="border border-[#1e243d] px-3 py-2 align-top text-xs leading-normal font-medium bg-[#fdf3ec] nacca-cell">
                        {renderNaccaField(<b className="font-bold text-slate-900 mr-1.5">Sub-Strand:</b>, 'subStrand', '')}
                      </td>
                      <td colSpan={4} className="border border-[#1e243d] px-3 py-2 align-top text-xs leading-normal font-medium bg-[#fdf3ec] nacca-cell">
                        {renderNaccaField(<b className="font-bold text-slate-900 mr-1.5">Lesson:</b>, 'lessonNumber', '1 of 1')}
                      </td>
                    </tr>

                    {/* Row 5: Topic (col-span-12) */}
                    <tr>
                      <td colSpan={12} className="border border-[#1e243d] px-3 py-2 align-top leading-normal text-slate-800 text-xs font-medium bg-[#fdf3ec]">
                        {renderNaccaField(<b className="font-bold text-slate-900 mr-1.5">Topic:</b>, 'topic', '', true)}
                      </td>
                    </tr>

                    {/* Row 6: Content Standard (col-span-6), Indicator(s) (col-span-6) */}
                    <tr className="nacca-row">
                      <td colSpan={6} className="border border-[#1e243d] px-3 py-2 align-top bg-[#fdf3ec] nacca-cell leading-normal text-slate-800 text-xs">
                        {renderNaccaField(<b className="mb-1 block font-bold text-slate-900">Content Standard:</b>, 'contentStandard', plan.standards?.join(', '), true)}
                      </td>
                      <td colSpan={6} className="border border-[#1e243d] px-3 py-2 align-top bg-[#fdf3ec] nacca-cell leading-normal text-slate-800 text-xs">
                        {renderNaccaField(<b className="mb-1 block font-bold text-slate-900">Indicator(s):</b>, 'indicator', plan.learningObjectives?.[0], true)}
                      </td>
                    </tr>
                    <tr>
                      <td colSpan={12} className="border border-[#1e243d] py-2 px-3 align-top bg-[#fdf3ec] leading-relaxed text-slate-800 text-xs">
                        {renderNaccaField(<b className="mb-1 block font-bold text-slate-900">Performance Indicator(s):</b>, 'performanceIndicator', plan.learningObjectives?.join('; '), true)}
                      </td>
                    </tr>
                    <tr>
                      <td colSpan={12} className="border border-[#1e243d] py-2 px-3 align-top bg-[#fdf3ec] leading-relaxed text-slate-800 text-xs">
                        {renderNaccaField(<b className="mb-1 block font-bold text-slate-900">Exemplars / Activities:</b>, 'exemplars', getPlanExemplars(plan), true)}
                      </td>
                    </tr>
                    <tr>
                      <td colSpan={12} className="border border-[#1e243d] py-2 px-3 align-top bg-[#fdf3ec] leading-relaxed text-slate-800 text-xs">
                         {renderNaccaField(<b className="mb-1 block font-bold text-slate-900">Core Competencies:</b>, 'coreCompetencies', '', true)}
                      </td>
                    </tr>
                    <tr>
                      <td colSpan={12} className="border border-[#1e243d] py-2 px-3 align-top bg-[#fdf3ec] leading-relaxed text-slate-800 text-xs">
                        {renderNaccaField(<b className={isEditingNacca ? "mb-1 block font-bold text-slate-900" : "mr-2 font-bold text-slate-900"}>Reference(s):</b>, 'references', '', true)}
                      </td>
                    </tr>
                    <tr>
                      <td colSpan={12} className="border border-[#1e243d] py-2 px-3 align-top bg-[#fdf3ec] leading-relaxed text-slate-800 text-xs">
                        {renderNaccaField(<b className={isEditingNacca ? "mb-1 block font-bold text-slate-900" : "mr-2 font-bold text-slate-900"}>Teaching & Learning Resources (TLMs):</b>, 'tlms', plan.resources?.join(', '), true)}
                      </td>
                    </tr>
                    <tr>
                      <td colSpan={6} className="border border-[#1e243d] py-2 px-3 align-top bg-[#fdf3ec] leading-relaxed text-slate-800 text-xs">
                        {renderNaccaField(<b className={isEditingNacca ? "mb-1 block font-bold text-slate-900" : "mr-2 font-bold text-slate-900"}>Key Vocabulary:</b>, 'keywords', plan.keyVocabulary?.join(', '), true)}
                      </td>
                    </tr>
                    <tr>
                      <td colSpan={6} className="border border-[#1e243d] py-2 px-3 align-top bg-[#fdf3ec] leading-relaxed text-slate-800 text-xs">
                        {renderNaccaField(<b className={isEditingNacca ? "mb-1 block font-bold text-slate-900" : "mr-2 font-bold text-slate-900"}>Cross-Cutting Issues:</b>, 'crossCuttingIssues', plan.crossCurriculaLinks, true)}
                      </td>
                    </tr>
                    <tr>
                      <td colSpan={6} className="border border-[#1e243d] py-2 px-3 align-top bg-[#fdf3ec] leading-relaxed text-slate-800 text-xs">
                        {renderNaccaField(<b className={isEditingNacca ? "mb-1 block font-bold text-slate-900" : "mr-2 font-bold text-slate-900"}>Assessment:</b>, 'assessment', '', true)}
                      </td>
                    </tr>
                  </tbody>
                </table>

                {/* Phases — Desktop: 4-column table, Mobile: stacked cards */}
                {/* Desktop table */}
                <table className="w-full border-collapse border border-[#1e243d] mb-2 hidden md:table table-fixed">
                  <colgroup>
                    <col className="w-[15%]" />
                    <col className="w-[35%]" />
                    <col className="w-[35%]" />
                    <col className="w-[15%]" />
                  </colgroup>
                  <thead className="bg-[#e8e8e8]">
                    <tr>
                      <th className="border border-[#1e243d] py-2 px-3 text-left text-xs font-bold uppercase" style={{width:'15%'}}>Phase</th>
                      <th className="border border-[#1e243d] py-2 px-3 text-left text-xs font-bold uppercase" style={{width:'35%'}}>Teacher Activities</th>
                      <th className="border border-[#1e243d] py-2 px-3 text-left text-xs font-bold uppercase" style={{width:'35%'}}>Learner Activities</th>
                      <th className="border border-[#1e243d] py-2 px-3 text-left text-xs font-bold uppercase" style={{width:'15%'}}>Resources</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border border-[#1e243d] py-2 px-3 font-bold uppercase align-top text-xs bg-[#fdf3ec] leading-relaxed">
                        PHASE 1:<br/>STARTER<br/><span className="font-normal text-[#64748b]">(10 min)</span>
                      </td>
                      <td className="border border-[#1e243d] py-2 px-3 align-top whitespace-pre-wrap leading-relaxed text-slate-800 text-xs">
                        {renderNaccaField(null, 'phases.starter.teacherActivities', plan.introduction, true)}
                      </td>
                      <td className="border border-[#1e243d] py-2 px-3 align-top whitespace-pre-wrap leading-relaxed text-slate-800 text-xs">
                        {renderNaccaField(null, 'phases.starter.learnerActivities', '', true)}
                      </td>
                      <td className="border border-[#1e243d] py-2 px-3 align-top leading-relaxed text-slate-800 text-xs">
                        {renderNaccaField(null, 'phases.starter.resources', plan.resources?.join(', '), true)}
                      </td>
                    </tr>
                    <tr>
                      <td className="border border-[#1e243d] py-2 px-3 font-bold uppercase align-top text-xs bg-[#fdf3ec] leading-relaxed">
                        PHASE 2:<br/>MAIN ACTIVITY<br/><span className="font-normal text-[#64748b]">(35-40 min)</span>
                      </td>
                      <td className="border border-[#1e243d] py-2 px-3 align-top whitespace-pre-wrap leading-relaxed text-slate-800 text-xs">
                        {renderNaccaField(null, 'phases.mainActivity.teacherActivities', plan.mainActivity, true)}
                      </td>
                      <td className="border border-[#1e243d] py-2 px-3 align-top whitespace-pre-wrap leading-relaxed text-slate-800 text-xs">
                        {renderNaccaField(null, 'phases.mainActivity.learnerActivities', '', true)}
                      </td>
                      <td className="border border-[#1e243d] py-2 px-3 align-top leading-relaxed text-slate-800 text-xs">
                        {renderNaccaField(null, 'phases.mainActivity.resources', plan.resources?.join(', '), true)}
                      </td>
                    </tr>
                    <tr>
                      <td className="border border-[#1e243d] py-2 px-3 font-bold uppercase align-top text-xs bg-[#fdf3ec] leading-relaxed">
                        PHASE 3:<br/>PLENARY<br/><span className="font-normal text-[#64748b]">(10 min)</span>
                      </td>
                      <td className="border border-[#1e243d] py-2 px-3 align-top whitespace-pre-wrap leading-relaxed text-slate-800 text-xs">
                        {renderNaccaField(null, 'phases.plenary.teacherActivities', plan.plenary, true)}
                      </td>
                      <td className="border border-[#1e243d] py-2 px-3 align-top whitespace-pre-wrap leading-relaxed text-slate-800 text-xs">
                        {renderNaccaField(null, 'phases.plenary.learnerActivities', '', true)}
                      </td>
                      <td className="border border-[#1e243d] py-2 px-3 align-top leading-relaxed text-slate-800 text-xs">
                        {renderNaccaField(null, 'phases.plenary.resources', '', true)}
                      </td>
                    </tr>
                  </tbody>
                </table>

                {/* Mobile stacked phases */}
                <div className="md:hidden flex flex-col gap-3 mb-2">
                  {[
                    { label: 'PHASE 1: STARTER', time: '(10 min)', teacherKey: 'phases.starter.teacherActivities', learnerKey: 'phases.starter.learnerActivities', resourceKey: 'phases.starter.resources', teacherFallback: plan.introduction, resourceFallback: plan.resources?.join(', ') },
                    { label: 'PHASE 2: MAIN ACTIVITY', time: '(35-40 min)', teacherKey: 'phases.mainActivity.teacherActivities', learnerKey: 'phases.mainActivity.learnerActivities', resourceKey: 'phases.mainActivity.resources', teacherFallback: plan.mainActivity, resourceFallback: plan.resources?.join(', ') },
                    { label: 'PHASE 3: PLENARY', time: '(10 min)', teacherKey: 'phases.plenary.teacherActivities', learnerKey: 'phases.plenary.learnerActivities', resourceKey: 'phases.plenary.resources', teacherFallback: plan.plenary, resourceFallback: '' },
                  ].map((phase, idx) => (
                    <div key={idx} className="border border-[#1e243d] rounded-lg overflow-hidden">
                      <div className="bg-[#fdf3ec] p-2 font-bold uppercase text-xs border-b border-[#1e243d]">
                        {phase.label} <span className="font-normal text-[#64748b]">{phase.time}</span>
                      </div>
                      <div className="p-3 border-b border-[#cbd5e1]">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b] mb-1">Teacher Activities</div>
                        <div className="whitespace-pre-wrap leading-relaxed text-slate-800 text-xs">
                          {renderNaccaField(null, phase.teacherKey, phase.teacherFallback, true)}
                        </div>
                      </div>
                      <div className="p-3 border-b border-[#cbd5e1]">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b] mb-1">Learner Activities</div>
                        <div className="whitespace-pre-wrap leading-relaxed text-slate-800 text-xs">
                          {renderNaccaField(null, phase.learnerKey, '', true)}
                        </div>
                      </div>
                      <div className="p-3">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b] mb-1">Resources</div>
                        <div className="text-xs leading-relaxed text-slate-800">
                          {renderNaccaField(null, phase.resourceKey, phase.resourceFallback, true)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Teacher Reflection — stacks on mobile */}
                <table className="w-full border-collapse border border-[#1e243d] mb-2 hidden md:table table-fixed">
                  <colgroup>
                    <col className="w-1/3" />
                    <col className="w-1/3" />
                    <col className="w-1/3" />
                  </colgroup>
                  <thead className="bg-[#e8e8e8]">
                    <tr>
                      <th colSpan={3} className="border border-[#1e243d] py-2 px-3 text-left text-xs font-bold uppercase">Teacher Reflection</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border border-[#1e243d] py-2 px-3 align-top bg-[#fdf3ec] leading-relaxed text-slate-800 text-xs">
                        {renderNaccaField(<b className="mb-1 block text-xs font-bold text-slate-900">What went well:</b>, 'teacherReflection.wentWell', '', true)}
                      </td>
                      <td className="border border-[#1e243d] py-2 px-3 align-top bg-[#fdf3ec] leading-relaxed text-slate-800 text-xs">
                        {renderNaccaField(<b className="mb-1 block text-xs font-bold text-slate-900">Challenges faced:</b>, 'teacherReflection.challenges', '', true)}
                      </td>
                      <td className="border border-[#1e243d] py-2 px-3 align-top bg-[#fdf3ec] leading-relaxed text-slate-800 text-xs">
                        {renderNaccaField(<b className="mb-1 block text-xs font-bold text-slate-900">Learners needing extra support:</b>, 'teacherReflection.extraSupport', '', true)}
                      </td>
                    </tr>
                  </tbody>
                </table>
                {/* Mobile reflection */}
                <div className="md:hidden border border-[#1e243d] rounded-lg overflow-hidden mb-2">
                  <div className="bg-[#e8e8e8] p-2 text-xs font-bold uppercase border-b border-[#1e243d]">Teacher Reflection</div>
                  <div className="p-3 bg-[#fdf3ec] border-b border-[#cbd5e1] leading-relaxed text-slate-800 text-xs">
                    {renderNaccaField(<b className="mb-1 block text-xs font-bold text-slate-900">What went well:</b>, 'teacherReflection.wentWell', '', true)}
                  </div>
                  <div className="p-3 bg-[#fdf3ec] leading-relaxed text-slate-800 text-xs">
                    {renderNaccaField(<b className="mb-1 block text-xs font-bold text-slate-900">Learners needing extra support:</b>, 'teacherReflection.extraSupport', '', true)}
                  </div>
                </div>

                {/* OFFICIAL HEADTEACHER DIGITAL APPROVAL STAMP */}
                {((plan as any).vettingStatus === 'approved' && (plan as any).vettedBy) && (
                  <div className="mt-4 pt-3 border-t-2 border-emerald-600 flex items-center justify-between gap-4 flex-wrap">
                    <div className="text-[10px] text-slate-500 font-mono">
                      <p className="font-bold text-slate-700 uppercase tracking-wider">GES NaCCA Digital Authentication</p>
                      <p className="text-[9px]">Verified Official School Document</p>
                    </div>
                    
                    <div className="p-3 rounded-2xl border-2 border-emerald-600 bg-emerald-50/90 text-emerald-950 flex items-center gap-3 shadow-md transform -rotate-1 relative overflow-hidden">
                      <div className="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center font-black text-base shrink-0 shadow-sm">
                        ✓
                      </div>
                      <div>
                        <p className="text-[10px] font-black uppercase tracking-wider text-emerald-900 leading-tight">✔ APPROVED & DIGITALLY STAMPED</p>
                        <p className="text-xs font-extrabold text-emerald-950 mt-0.5">{(plan as any).vettedBy || 'Headteacher & Director of Studies'}</p>
                        <p className="text-[9px] font-mono text-emerald-700 font-medium">
                          {(plan as any).vettedAt ? new Date((plan as any).vettedAt).toLocaleDateString(undefined, { dateStyle: 'medium' }) : new Date().toLocaleDateString()} · {plan.school || schoolData?.name || 'GES Basic School'}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
                {/* Official NaCCA Security Authentication Footer */}
                <div className="mt-6 pt-3 border-t border-slate-300 flex items-center justify-between gap-2 text-[9px] font-mono text-slate-500">
                  <div className="flex items-center gap-2">
                    <div className="w-16 h-3.5 bg-slate-800 rounded flex items-center justify-around px-1 overflow-hidden opacity-80">
                      <span className="w-0.5 h-full bg-white"></span>
                      <span className="w-1 h-full bg-white"></span>
                      <span className="w-0.5 h-full bg-white"></span>
                      <span className="w-1.5 h-full bg-white"></span>
                      <span className="w-0.5 h-full bg-white"></span>
                      <span className="w-1 h-full bg-white"></span>
                    </div>
                    <span className="font-bold text-slate-700">GES-NACCA-AUTH-2024</span>
                  </div>
                  <div className="text-right">
                    <span>Generated via TeacherSuite · Official Standards-Based Format</span>
                  </div>
                </div>
              </div>
            )
          ) : (
             <div className="flex flex-col">
                {activeOrder.map((sectionId, idx) => {
                  const content = plan[sectionId as keyof LessonPlan];
                  if (!content && sectionId !== editingSection) return null;
                  const isDragging = draggedIdx === idx;
                  const isOver = dragOverIdx === idx;
                  const shouldIgnore = isExporting && !exportSelection.has(sectionId);

                  return (
                    <div 
                      key={sectionId} 
                      id={sectionId}
                      className={`${currentDesign.classes.sectionRow} scroll-mt-24 transition-all duration-500 ${isDragging ? 'opacity-30 bg-[#e1e7f0]' : ''} ${isOver ? 'bg-indigo-50 border-t-2 border-t-[#456ef4]' : ''}`} 
                      onDragEnter={() => onDragEnter(idx)} 
                      onDragOver={(e) => e.preventDefault()} 
                      onDragEnd={onDragEnd}
                      data-html2canvas-ignore={shouldIgnore ? "true" : undefined}
                    >
                      <div className={currentDesign.classes.labelCell}>
                        <div className="absolute left-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 cursor-grab active:cursor-grabbing p-1 hover:bg-slate-200 rounded transition-opacity" draggable onDragStart={() => onDragStart(idx)} data-html2canvas-ignore="true" aria-label="Drag to reorder"><GripVertical size={16} className="text-[#94a3b8]" /></div>
                        <div className="relative group/label ml-2">
                          <input className={`${currentDesign.classes.label} bg-transparent border-none w-full hover:bg-[#e1e7f0]/50 rounded p-1 transition-colors outline-none cursor-pointer`} value={customLabels[sectionId] || sectionId} onChange={(e) => handleLabelEdit(sectionId, e.target.value)} onBlur={handleLabelBlur} aria-label={`Edit label for ${sectionId}`} />
                          <button 
                            onClick={() => {
                              navigator.clipboard.writeText(`#${sectionId}`);
                              notify(`Anchor copied!`);
                            }}
                            className="absolute -right-6 top-1/2 -translate-y-1/2 opacity-0 group-hover/label:opacity-100 p-1 text-[#cbd5e1] hover:text-[#456ef4] transition-opacity"
                            title="Copy section anchor"
                          >
                            <LinkIcon size={12} />
                          </button>
                        </div>
                      </div>
                      <div className={currentDesign.classes.contentCell}>
                        <div className="absolute top-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity" data-html2canvas-ignore="true">
                            {editingSection === sectionId ? (
                                <><button onClick={handleSaveEdit} className="p-2 bg-green-500 text-white rounded-lg shadow-md hover:bg-green-600 active:scale-95 transition-all"><Check size={16}/></button><button onClick={() => setEditingSection(null)} className="p-2 bg-[#f6f8fc]0 text-white rounded-lg shadow-md hover:bg-slate-600 active:scale-95 transition-all"><X size={16}/></button></>
                            ) : refiningSection === sectionId ? (
                                <div className="flex gap-2 animate-scale-in"><input type="text" placeholder="AI instruction..." className="px-3 py-2 text-xs border rounded-lg w-48 shadow-lg bg-white" value={refineInstruction} onChange={(e) => setRefineInstruction(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleConfirmRefine()}/><button onClick={handleConfirmRefine} disabled={isRefining} className="p-2 bg-[#3a5ed8] text-white rounded-lg shadow-md hover:bg-indigo-700 active:scale-95 transition-all disabled:opacity-50" aria-label="Apply AI refinement">{isRefining ? <BouncingDots className="w-1.5 h-1.5 bg-current" /> : <Wand2 size={16}/>}</button><button onClick={() => setRefiningSection(null)} className="p-2 bg-white border border-[#e1e7f0] text-[#94a3b8] rounded-lg shadow-sm transition-all" aria-label="Cancel refinement"><X size={16}/></button></div>
                            ) : (
                                <><button onClick={() => handleStartRefine(sectionId)} className="p-2 bg-indigo-50 border border-indigo-100 text-[#456ef4] rounded-lg shadow-sm hover:bg-indigo-100 active:scale-95 transition-all" aria-label="AI refine section"><Sparkles size={16}/></button><button onClick={() => handleStartEdit(sectionId, content)} className="p-2 bg-white border border-[#e1e7f0] text-[#94a3b8] rounded-lg shadow-sm hover:text-[#3a5ed8] active:scale-95 transition-all" aria-label="Edit section"><Edit3 size={16}/></button></>
                            )}
                        </div>
                        <div className={currentDesign.classes.body}>{renderContent(sectionId, content)}</div>
                      </div>
                    </div>
                  );
                })}
            </div>
            )}
            <div className="p-8 md:p-14 border-t border-slate-50 bg-[#f6f8fc]/20 flex flex-col md:flex-row justify-between items-center gap-8 w-full mt-auto">
              <div className="flex items-center gap-4 text-left"><div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center border border-[#e1e7f0] shadow-md"><Sparkles size={20} className="text-[#456ef4]" /></div><div className="text-[9px] md:text-[10px] text-[#0f172a] font-black uppercase tracking-widest">Curriculum Engine Pro</div></div>
              <div className="text-[8px] md:text-[9px] text-[#94a3b8] font-black uppercase tracking-widest bg-white px-5 py-2.5 rounded-full border border-[#e1e7f0] shadow-sm">{new Date().toLocaleDateString()}</div>
            </div>
          </div>

          {/* End of Lesson Plan Next-Step Navigation Strip */}
          <div className={`mt-8 mb-12 p-6 rounded-2xl border w-full max-w-[210mm] shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4 ${
            isDark ? 'bg-[#0f1422] border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <h3 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>Lesson Plan Ready & Saved</h3>
              </div>
              <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                Export your lesson or start planning your next topic.
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
              <button
                type="button"
                onClick={() => onNewPlan && onNewPlan(false)}
                className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
              >
                <Plus size={14} />
                <span>+ Plan Next Lesson</span>
              </button>
              <button
                type="button"
                onClick={() => onNewPlan && onNewPlan(true)}
                className={`flex-1 sm:flex-none px-3.5 py-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer flex items-center justify-center gap-1 ${
                  isDark ? 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800' : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
                title="Plan another lesson for the same class & subject"
              >
                <Copy size={12} />
                <span>Same Class</span>
              </button>
            </div>
          </div>

        </div>
        </div>
      </div>
      {showExportModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#080a10]/50 backdrop-blur-sm p-4 animate-fade-in">
          <div className={`rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-scale-in ${isDark ? 'bg-[#080a10]' : 'bg-white'}`} role="dialog" aria-modal="true" aria-label="Export options">
            <div className={`p-6 border-b flex justify-between items-center ${isDark ? 'border-[#2a3154] bg-[#111422]/50' : 'border-[#e1e7f0] bg-[#f6f8fc]/50'}`}>
              <div>
                <h3 className={`text-lg font-black ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>Export Options ({exportFormat.toUpperCase()})</h3>
                <p className={`text-xs mt-0.5 ${isDark ? 'text-[#94a3b8]' : 'text-[#64748b]'}`}>
                  {designId === 'nacca' ? 'Official GES NaCCA Curriculum Format' : 'Lesson Plan Sections'}
                </p>
              </div>
              <button onClick={() => setShowExportModal(false)} className={`p-2 rounded-full transition-colors ${isDark ? 'hover:bg-slate-700 text-[#94a3b8] hover:text-[#e2e8f0]' : 'hover:bg-[#e1e7f0] text-[#94a3b8] hover:text-[#334155]'}`} aria-label="Close export dialog">
                <X size={20} />
              </button>
            </div>
            
            <div className={`p-6 max-h-[60vh] overflow-y-auto custom-scrollbar ${isDark ? 'bg-[#080a10]' : ''}`}>
              <div className="flex items-center justify-between mb-4">
                <p className={`text-sm font-medium ${isDark ? 'text-[#94a3b8]' : 'text-[#64748b]'}`}>Select sections to include in the export:</p>
                <button 
                  type="button"
                  onClick={() => {
                    const currentOptions = designId === 'nacca' ? NACCA_EXPORT_SECTIONS.map(s => s.id) : activeOrder;
                    if (exportSelection.size === currentOptions.length) {
                      setExportSelection(new Set());
                    } else {
                      setExportSelection(new Set(currentOptions));
                    }
                  }}
                  className="text-xs font-bold text-[#3a5ed8] hover:underline"
                >
                  {exportSelection.size === (designId === 'nacca' ? NACCA_EXPORT_SECTIONS.length : activeOrder.length) ? 'Deselect All' : 'Select All'}
                </button>
              </div>

              <div className="space-y-2.5">
                {designId === 'nacca' ? (
                  NACCA_EXPORT_SECTIONS.map(section => {
                    const isSelected = exportSelection.has(section.id);
                    return (
                      <div 
                        key={section.id} 
                        onClick={() => toggleExportSection(section.id)} 
                        className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all active:scale-[0.99] ${
                          isSelected 
                            ? (isDark ? 'border-indigo-500/50 bg-indigo-950/20' : 'border-indigo-200 bg-indigo-50/50') 
                            : (isDark ? 'border-[#2a3154] hover:bg-[#111422]' : 'border-[#e1e7f0] hover:bg-[#f6f8fc]')
                        }`}
                      >
                        <div className={`w-5 h-5 mt-0.5 rounded-md flex items-center justify-center transition-colors shrink-0 ${isSelected ? 'bg-[#3a5ed8] text-white shadow-sm' : (isDark ? 'bg-slate-700 text-[#64748b]' : 'bg-[#e1e7f0] text-[#cbd5e1]')}`}>
                          {isSelected && <Check size={14} strokeWidth={3} />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className={`text-sm font-bold block ${isDark ? 'text-[#e2e8f0]' : 'text-[#0f172a]'}`}>
                            {section.label}
                          </span>
                          <span className={`text-xs block mt-0.5 line-clamp-2 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                            {section.desc}
                          </span>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  activeOrder.map(id => (
                    <div key={id} onClick={() => toggleExportSection(id)} className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all active:scale-[0.99] ${isDark ? 'border-[#2a3154] hover:bg-[#111422]' : 'border-[#e1e7f0] hover:bg-[#f6f8fc]'}`}>
                      <div className={`w-5 h-5 rounded-md flex items-center justify-center transition-colors ${exportSelection.has(id) ? 'bg-[#3a5ed8] text-white' : (isDark ? 'bg-slate-700 text-[#64748b]' : 'bg-[#e1e7f0] text-[#cbd5e1]')}`}>
                        {exportSelection.has(id) && <Check size={14} strokeWidth={3} />}
                      </div>
                      <span className={`text-sm font-semibold ${isDark ? 'text-[#e2e8f0]' : 'text-[#0f172a]'}`}>{customLabels[id] || id}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className={`p-6 border-t flex gap-3 ${isDark ? 'border-[#2a3154] bg-[#111422]/50' : 'border-[#e1e7f0] bg-[#f6f8fc]/50'}`}>
              <button onClick={() => setShowExportModal(false)} className={`flex-1 py-3 rounded-xl font-bold transition-colors text-sm ${isDark ? 'text-[#cbd5e1] hover:bg-slate-700' : 'text-[#334155] hover:bg-slate-200'}`}>Cancel</button>
              <button 
                onClick={executeExport} 
                disabled={exportSelection.size === 0}
                className="flex-1 py-3 rounded-xl font-bold bg-[#3a5ed8] text-white hover:bg-indigo-700 shadow-lg shadow-indigo-200 transition-all active:scale-95 text-sm flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <FileText size={16} /> Export {exportFormat.toUpperCase()}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Chalkboard Notes Modal */}
      <ChalkboardNotesModal
        isOpen={showChalkboardModal}
        onClose={() => setShowChalkboardModal(false)}
        lessonPlanContext={plan}
        initialTopic={plan?.topic}
        initialGrade={plan?.gradeLevel}
        initialSubject={plan?.subject}
        theme={theme}
        isDark={isDarkTheme(theme?.id)}
        user={user}
      />
    </div>
  );
};
