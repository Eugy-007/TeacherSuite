import React, { useState, useMemo, useEffect } from 'react';
import { 
  Sparkles, 
  FileText, 
  Check, 
  ShieldCheck, 
  Download, 
  Printer, 
  ArrowRight, 
  BookOpen, 
  Layers, 
  Settings, 
  GraduationCap, 
  School, 
  Clock, 
  HelpCircle, 
  Undo2,
  Edit3,
  Trash2,
  Plus,
  RefreshCw,
  Shuffle,
  Send,
  Copy,
  ExternalLink,
  Award,
  AlertCircle,
  Archive,
  FolderOpen,
  Calendar,
  X,
  Search,
  ChevronDown,
  ChevronUp,
  Sliders,
  Filter,
  Tag,
  CheckSquare,
  Square,
  Lightbulb,
  CheckCircle2,
  ArrowUp,
  ArrowDown,
  Image as ImageIcon,
  SlidersHorizontal,
  Eye,
  EyeOff,
  Palette,
  FileSpreadsheet,
  CheckCheck,
  Monitor,
  Calculator,
  FlaskConical,
  Globe,
  Languages,
  Wrench,
  HeartHandshake,
  Zap,
  BarChart3,
  MousePointer,
  Cpu
} from 'lucide-react';
import { BouncingDots } from './ui/bouncing-dots';
import { ExamPaper, ExamObjectiveQuestion, ExamTheoryQuestion, AppMode } from '../types';
import { ExamDiagramRenderer } from './ExamDiagramRenderer';
import { 
  generateExamPaperWithGemini, 
  generateSingleObjectiveQuestion, 
  generateSingleTheoryQuestion,
  suggestHighYieldExamTopics,
  refineObjectiveQuestionWithAi,
  refineTheoryQuestionWithAi,
  ExamMagicAction
} from '../services/geminiService';
import { 
  saveExamToStorage, 
  loadUserSavedExams, 
  deleteSavedExamFromStorage, 
  loadActiveDraftExam,
  saveActiveDraftExam
} from '../services/examStorageService';
import { exportExamToDocx } from '../utils/exportExam';
import { NACCA_SCHEMES, PREDEFINED_SCHEME_OPTIONS, resolveSchemeKey } from '../services/naccaSchemes';
import { useToast } from './GlobalToastContext';
import { doc, setDoc, collection, getDocs, query } from 'firebase/firestore';
import { db } from '../services/firebase';
import { ThemeColors, isDarkTheme } from '../themes';
import { 
  EDUCATION_STAGES, 
  GHANAIAN_LANGUAGES, 
  getStageForGrade, 
  getSubjectsForGrade, 
  getRecentClassSubjects, 
  saveRecentClassSubject,
  EducationStage,
  RecentClassSubject 
} from '../data/subjectPresets';
import { normalizeGESClassName } from '../services/curriculumMatcher';

interface WorkspaceSchemeWeek {
  week: number;
  strand: string;
  subStrand: string;
  contentStandard: string;
  indicators: string;
  resources: string;
  assessment: string;
}

interface SavedWorkspaceScheme {
  id: string;
  title: string;
  gradeLevel: string;
  subject: string;
  term: string;
  termWeeks: number;
  schemeData: WorkspaceSchemeWeek[];
  createdAt: string;
}

interface ExamBuilderWizardProps {
  onBack?: () => void;
  onBackToDashboard?: () => void;
  user?: any;
  userSchoolName?: string;
  setActiveTab?: (mode: AppMode) => void;
  theme?: ThemeColors;
}

const GRADE_LEVELS = [
  'KG 1', 'KG 2',
  'Primary 1', 'Primary 2', 'Primary 3', 'Primary 4', 'Primary 5', 'Primary 6',
  'JHS 1', 'JHS 2', 'JHS 3',
  'SHS 1', 'SHS 2', 'SHS 3'
];

const SUBJECTS = [
  'Mathematics',
  'English Language',
  'Integrated Science',
  'Social Studies',
  'Computing / ICT',
  'Religious and Moral Education (RME)',
  'Creative Arts and Design',
  'Career Technology',
  'French',
  'Ghanaian Language (Twi/Ga/Fante/Ewe)',
  'Physical and Health Education'
];

const TERMS = ['Term 1', 'Term 2', 'Term 3'];

const SECTION_B_RULE_PRESETS = [
  'Answer Question 1 (Compulsory) and any other 3 questions.',
  'Answer all questions in Section B.',
  'Answer any 3 questions out of 5.',
  'Answer Question 1 and any other 2 questions.'
];

export const normalizeGradeForExam = (g: string): string => {
  return normalizeGESClassName(g || 'Basic 4');
};

export const getDefaultScratchTopics = (s: string): string => {
  const lower = (s || '').toLowerCase();
  if (lower.includes('comput') || lower.includes('ict') || lower.includes('cmputing')) {
    return 'Parts of a Computer Mouse, Input & Output Devices, System Unit & Storage Media, Introduction to Word Processing, Cyber Safety & Lab Rules';
  }
  if (lower.includes('math') || lower.includes('numeracy')) {
    return 'Fractions and Decimals, Algebraic Expressions, Plane Geometry, Linear Equations, Data Representation';
  }
  if (lower.includes('english') || lower.includes('literacy')) {
    return 'Nouns and Pronouns, Subject-Verb Agreement, Reading Comprehension, Composition Writing, Figures of Speech';
  }
  if (lower.includes('social') || lower.includes('owop')) {
    return 'The Physical Environment of Ghana, Governance and Citizenship, Our Cultural Heritage, Sustainable Resource Management';
  }
  if (lower.includes('religious') || lower.includes('rme') || lower.includes('moral')) {
    return 'God and Creation, Religious Festivals in Ghana, Moral Values and Integrity, Exemplary Religious Leaders';
  }
  if (lower.includes('creative') || lower.includes('art')) {
    return 'Elements and Principles of Design, Observational Drawing and Shading, Traditional Ghanaian Crafts, Performing Arts';
  }
  if (lower.includes('career') || lower.includes('technol')) {
    return 'Health and Safety in the Workshop, Measuring and Marking Out Tools, Basic Food Production, Materials for Production';
  }
  if (lower.includes('french')) {
    return 'Salutations et Présentations, L’École et la Classe, La Famille, Les Nombres et les Achats';
  }
  if (lower.includes('ghana') || lower.includes('twi') || lower.includes('fante') || lower.includes('ga') || lower.includes('ewe')) {
    return 'Traditional Greetings and Etiquette, Cultural Festivals, Oral Literature and Folktales, Grammar and Sentence Structure';
  }
  if (lower.includes('physical') || lower.includes('health') || lower.includes('pe')) {
    return 'Physical Fitness and Movement Skills, Healthy Living and Personal Hygiene, Games and Athletics';
  }
  return 'Living and Non-living Things, Photosynthesis, Physical & Chemical Changes, Ecosystems';
};

export const normalizeSubjectForExam = (s: string): string => {
  if (!s) return 'Computing / ICT';
  const lower = s.toLowerCase();
  // Check computing first to avoid 'Computer Science' being caught by 'science'
  if (lower.includes('computing') || lower.includes('ict') || lower.includes('cmputing') || lower.includes('comput')) return 'Computing / ICT';
  if (lower.includes('science')) return 'Integrated Science';
  if (lower.includes('math')) return 'Mathematics';
  if (lower.includes('english')) return 'English Language';
  if (lower.includes('social')) return 'Social Studies';
  if (lower.includes('religious') || lower.includes('rme')) return 'Religious and Moral Education (RME)';
  if (lower.includes('creative')) return 'Creative Arts and Design';
  if (lower.includes('career')) return 'Career Technology';
  if (lower.includes('french')) return 'French';
  if (lower.includes('twi') || lower.includes('ga') || lower.includes('fante') || lower.includes('ghanaian')) return 'Ghanaian Language (Twi/Ga/Fante/Ewe)';
  if (lower.includes('physical') || lower.includes('health') || lower.includes('pe')) return 'Physical and Health Education';
  return s;
};

export interface ExamPresetConfig {
  id: string;
  name: string;
  badge: string;
  badgeColor: string;
  icon: any;
  description: string;
  objectiveCount: number;
  theoryCount: number;
  timeLimit: string;
  sectionAMarks: number;
  sectionBMarks: number;
  sectionBRule: string;
  difficulty: 'Foundation' | 'Standard' | 'Challenging';
  defaultInstruction: string;
}

export const EXAM_PRESETS: ExamPresetConfig[] = [
  {
    id: 'bece_mock',
    name: 'BECE / WASSCE Standard Mock',
    badge: 'National Standard',
    badgeColor: 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-500/30',
    icon: Award,
    description: '40 Objective MCQs + 4 Comprehensive Theory Questions (Compulsory Part 1 + Optional Part 2). 100 total marks, 2 hours.',
    objectiveCount: 40,
    theoryCount: 4,
    timeLimit: '2 hours',
    sectionAMarks: 40,
    sectionBMarks: 60,
    sectionBRule: 'Answer Question 1 (Compulsory Practical) and any other THREE questions.',
    difficulty: 'Standard',
    defaultInstruction: 'Answer all questions in Section A on the objective answer sheet. Answer Question 1 and any other three questions in Section B in the booklet provided.'
  },
  {
    id: 'terminal',
    name: 'End-of-Term Standard Examination',
    badge: 'Terminal Assessment',
    badgeColor: 'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-500/30',
    icon: GraduationCap,
    description: '30 Objective MCQs + 3 Structured Essay/Theory Questions. Balanced across all termly strands. 80 marks, 1h 45m.',
    objectiveCount: 30,
    theoryCount: 3,
    timeLimit: '1 hour 45 minutes',
    sectionAMarks: 30,
    sectionBMarks: 50,
    sectionBRule: 'Answer all questions in this section.',
    difficulty: 'Standard',
    defaultInstruction: 'Answer all questions in Section A and Section B. Credit will be given for clarity of expression and orderly presentation of material.'
  },
  {
    id: 'midterm',
    name: 'Mid-Term Progress Test',
    badge: 'Progress Check',
    badgeColor: 'bg-cyan-100 text-cyan-900 border-cyan-300 dark:bg-cyan-950/40 dark:text-cyan-300 dark:border-cyan-500/30',
    icon: Clock,
    description: '20 Objective MCQs + 2 Structured Short Questions. Focused on Weeks 1-6 foundation topics. 50 marks, 1 hour.',
    objectiveCount: 20,
    theoryCount: 2,
    timeLimit: '1 hour',
    sectionAMarks: 20,
    sectionBMarks: 30,
    sectionBRule: 'Answer all questions in this section.',
    difficulty: 'Standard',
    defaultInstruction: 'Answer all questions in both sections. Show all working clearly.'
  },
  {
    id: 'class_test',
    name: 'Weekly Class Test / Pop Quiz',
    badge: 'Quick Assessment',
    badgeColor: 'bg-purple-100 text-purple-900 border-purple-300 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-500/30',
    icon: Zap,
    description: '10 Objective MCQs + 1 Short Theory Question. Fast formative diagnostic. 20 marks, 30 mins.',
    objectiveCount: 10,
    theoryCount: 1,
    timeLimit: '30 minutes',
    sectionAMarks: 10,
    sectionBMarks: 10,
    sectionBRule: 'Answer all questions in the spaces provided.',
    difficulty: 'Standard',
    defaultInstruction: 'Answer all questions on this paper.'
  }
];

export const MATH_SYMBOLS = [
  { label: '½', insert: '½' },
  { label: '¼', insert: '¼' },
  { label: '¾', insert: '¾' },
  { label: 'x²', insert: '²' },
  { label: 'x³', insert: '³' },
  { label: 'xⁿ', insert: 'ⁿ' },
  { label: 'x₁', insert: '₁' },
  { label: 'x₂', insert: '₂' },
  { label: '√', insert: '√' },
  { label: 'π', insert: 'π' },
  { label: 'θ', insert: 'θ' },
  { label: '°C', insert: '°C' },
  { label: 'Ω', insert: 'Ω' },
  { label: 'Δ', insert: 'Δ' },
  { label: 'μ', insert: 'μ' },
  { label: '±', insert: '±' },
  { label: '≤', insert: '≤' },
  { label: '≥', insert: '≥' },
  { label: '≠', insert: '≠' },
  { label: '≈', insert: '≈' },
  { label: '→', insert: ' → ' },
  { label: '⇌', insert: ' ⇌ ' },
  { label: 'H₂O', insert: 'H₂O' },
  { label: 'CO₂', insert: 'CO₂' },
  { label: 'SO₄²⁻', insert: 'SO₄²⁻' },
  { label: 'GH₵', insert: 'GH₵' }
];

export const ExamBuilderWizard: React.FC<ExamBuilderWizardProps> = ({ 
  onBack, 
  onBackToDashboard, 
  user, 
  userSchoolName, 
  setActiveTab,
  theme
}) => {
  const isDark = theme ? isDarkTheme(theme.id) : true;
  const { showSuccess, showError } = useToast();
  const handleExit = onBack || onBackToDashboard;

  // Step 1: Start Mode ('scheme' vs 'workspace' vs 'scratch')
  const [startMode, setStartMode] = useState<'scheme' | 'workspace' | 'scratch'>('scheme');
  const [workspaceSchemes, setWorkspaceSchemes] = useState<SavedWorkspaceScheme[]>([]);
  const [selectedWorkspaceScheme, setSelectedWorkspaceScheme] = useState<SavedWorkspaceScheme | null>(null);
  const [showWorkspaceSchemeModal, setShowWorkspaceSchemeModal] = useState(false);

  // Step 2: Meta Info (Class & Subject Settings)
  const [selectedGrade, setSelectedGrade] = useState('Basic 4');
  const [selectedSubject, setSelectedSubject] = useState('Integrated Science');
  const [selectedTerm, setSelectedTerm] = useState('Term 1');
  const [academicYear, setAcademicYear] = useState('2026/2027');
  const [activeStageTab, setActiveStageTab] = useState<EducationStage>(() => getStageForGrade('Basic 4'));
  const [recentClassPairs, setRecentClassPairs] = useState<RecentClassSubject[]>(() => getRecentClassSubjects());
  const [showGhanaianDialectPicker, setShowGhanaianDialectPicker] = useState(false);

  const handleSelectRecentPair = (pair: RecentClassSubject) => {
    setSelectedGrade(pair.grade);
    setSelectedSubject(pair.subject);
    setActiveStageTab(getStageForGrade(pair.grade));
    setScratchTopics(getDefaultScratchTopics(pair.subject));
    const updated = saveRecentClassSubject(pair.grade, pair.subject);
    setRecentClassPairs(updated);
  };

  const handleGradeChange = (newGrade: string) => {
    setSelectedGrade(newGrade);
    const stage = getStageForGrade(newGrade);
    setActiveStageTab(stage);
    const validSubjects = getSubjectsForGrade(newGrade);
    if (!validSubjects.some(s => s.toLowerCase() === selectedSubject.toLowerCase() || (s.includes('Computing') && selectedSubject.includes('Computing')))) {
      const defaultSubj = validSubjects[0] || 'Mathematics';
      setSelectedSubject(defaultSubj);
      setScratchTopics(getDefaultScratchTopics(defaultSubj));
      const updated = saveRecentClassSubject(newGrade, defaultSubj);
      setRecentClassPairs(updated);
    } else {
      const updated = saveRecentClassSubject(newGrade, selectedSubject);
      setRecentClassPairs(updated);
    }
  };

  const handleStageTabChange = (stageId: EducationStage) => {
    setActiveStageTab(stageId);
    const stageInfo = EDUCATION_STAGES.find(s => s.id === stageId);
    if (stageInfo && !stageInfo.grades.includes(selectedGrade)) {
      handleGradeChange(stageInfo.grades[0]);
    }
  };

  const handleSubjectSelect = (subj: string) => {
    setSelectedSubject(subj);
    setScratchTopics(getDefaultScratchTopics(subj));
    const updated = saveRecentClassSubject(selectedGrade, subj);
    setRecentClassPairs(updated);
  };

  // Step 3: Syllabus Scope & Advanced Topics Management
  const [selectedWeeks, setSelectedWeeks] = useState<string[]>(['Week 1', 'Week 2', 'Week 3', 'Week 4', 'Week 5', 'Week 6']);
  const [scratchTopics, setScratchTopics] = useState(getDefaultScratchTopics('Computing / ICT'));
  const [scopeViewMode, setScopeViewMode] = useState<'weeks' | 'strands'>('weeks');
  const [scopeSearchQuery, setScopeSearchQuery] = useState('');
  const [isSuggestingTopics, setIsSuggestingTopics] = useState(false);
  const [excludedSubTopics, setExcludedSubTopics] = useState<Record<string, string[]>>({});
  const [customSchoolTopics, setCustomSchoolTopics] = useState<string[]>([]);
  const [newCustomTopicInput, setNewCustomTopicInput] = useState('');
  const [expandedWeeks, setExpandedWeeks] = useState<Record<string, boolean>>({});
  const [customSchemeKeyOverride, setCustomSchemeKeyOverride] = useState<string | null>(null);
  const [showCustomTopicsAccordion, setShowCustomTopicsAccordion] = useState(false);

  // Step 4: Blueprint Config
  const [examTitle, setExamTitle] = useState('End of Term Examination');
  const [objectiveCount, setObjectiveCount] = useState(20);
  const [theoryCount, setTheoryCount] = useState(4);
  const [duration, setDuration] = useState('1 Hour 45 Minutes');
  const [totalMarks, setTotalMarks] = useState(100);
  const [sectionAMarks, setSectionAMarks] = useState(40);
  const [sectionBMarks, setSectionBMarks] = useState(60);
  const [sectionBRule, setSectionBRule] = useState('Answer Question 1 (Compulsory) and any other 3 questions.');
  const [difficulty, setDifficulty] = useState<'Foundation' | 'Standard' | 'Challenging'>('Standard');
  const [includePassage, setIncludePassage] = useState(false);
  const [includeEssayPrompts, setIncludeEssayPrompts] = useState(false);

  // Step 5: School Header & Instructions
  const [schoolName, setSchoolName] = useState(userSchoolName || 'BASIC EDUCATION COMPREHENSIVE SCHOOL');
  const [customInstructions, setCustomInstructions] = useState('Answer all questions in Section A on the question paper and Section B in your answer booklet.');
  const [teacherNotesPrompt, setTeacherNotesPrompt] = useState('');

  // Step 6: Generated State & Sets
  const [step, setStep] = useState(1);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedExam, setGeneratedExam] = useState<ExamPaper | null>(null);
  const [examSetB, setExamSetB] = useState<ExamPaper | null>(null);
  const [activeSet, setActiveSet] = useState<'Set A' | 'Set B'>('Set A');
  const [activeTab, setActiveTabReview] = useState<'paper' | 'scheme'>('paper');

  // Saved Exams Archive State
  const [savedExams, setSavedExams] = useState<ExamPaper[]>([]);
  const [showArchiveModal, setShowArchiveModal] = useState(false);
  const [archiveSearch, setArchiveSearch] = useState('');

  // Interactive Single Question AI Regeneration & Editing
  const [regeneratingQId, setRegeneratingQId] = useState<string | null>(null);
  const [editingObjectiveId, setEditingObjectiveId] = useState<string | null>(null);
  const [editingTheoryId, setEditingTheoryId] = useState<string | null>(null);

  // Student Portal Publishing
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishedPin, setPublishedPin] = useState<string | null>(null);

  // Step 6 Customization Controls
  const [paperScale, setPaperScale] = useState<'compact' | 'standard' | 'large'>('standard');
  const [columnLayout, setColumnLayout] = useState<'2-col' | '1-col'>('2-col');
  const [dottedLinesDensity, setDottedLinesDensity] = useState<'full' | 'compact' | 'none'>('full');
  const [showCurriculumBadges, setShowCurriculumBadges] = useState(false);
  const [schoolCrestPreset, setSchoolCrestPreset] = useState<'honeydew' | 'eagle' | 'book' | 'science' | 'star' | 'custom'>('honeydew');
  const [customCrestUrl, setCustomCrestUrl] = useState('');
  const [showAddDiagramModal, setShowAddDiagramModal] = useState(false);
  const [showBrandingModal, setShowBrandingModal] = useState(false);
  const [showOmrModal, setShowOmrModal] = useState(false);
  const [omrMasterKeyMode, setOmrMasterKeyMode] = useState(false);
  const [attachingDiagramQId, setAttachingDiagramQId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  // UX Enhancements: Presets, Magic Actions, Math Palette & Blueprint Health
  const [selectedPreset, setSelectedPreset] = useState<string | null>('end_of_term');
  const [refiningQId, setRefiningQId] = useState<string | null>(null);
  const [openMagicMenuQId, setOpenMagicMenuQId] = useState<string | null>(null);
  const [showBlueprintHealthDrawer, setShowBlueprintHealthDrawer] = useState(false);
  const [activeMathTarget, setActiveMathTarget] = useState<{
    type: 'objective' | 'theory' | 'theorySub';
    id: string;
    optLabel?: string;
    subIndex?: number;
  } | null>(null);

  // Load Workspace Schemes and Saved Exams on Mount
  useEffect(() => {
    const fetchExamsAndWorkspaceSchemes = async () => {
      try {
        const exams = await loadUserSavedExams(user?.uid);
        setSavedExams(exams);
      } catch (e) {
        console.warn('Error loading saved exams archive:', e);
      }

      // Load NaCCA Termly Scheme of Work Workspace schemes
      try {
        const localList: SavedWorkspaceScheme[] = JSON.parse(localStorage.getItem('nacca_saved_schemes') || '[]');
        let combined = [...localList];

        const lastActive = localStorage.getItem('nacca_last_active_scheme');
        if (lastActive) {
          try {
            const parsed = JSON.parse(lastActive);
            if (parsed.schemeData && parsed.schemeData.length > 0) {
              const alreadyExists = combined.some(s => s.id === parsed.id || (s.subject === parsed.subject && s.gradeLevel === parsed.gradeLevel && s.term === parsed.term));
              if (!alreadyExists) {
                combined.unshift({
                  id: parsed.id || 'last_active_scheme',
                  title: `${parsed.subject || 'Subject'} — ${parsed.gradeLevel || 'Class'} (${parsed.term || 'Term 1'})`,
                  gradeLevel: parsed.gradeLevel || 'Basic 7 (JHS 1)',
                  subject: parsed.subject || 'Science',
                  term: parsed.term || 'Term 1',
                  termWeeks: parsed.termWeeks || parsed.schemeData.length,
                  schemeData: parsed.schemeData,
                  createdAt: new Date().toISOString()
                });
              }
            }
          } catch (e) {}
        }

        if (user && db) {
          try {
            const q = query(collection(db, `users/${user.uid}/saved_schemes`));
            const snap = await getDocs(q);
            const remoteList: SavedWorkspaceScheme[] = [];
            snap.forEach(d => {
              remoteList.push({ id: d.id, ...d.data() } as SavedWorkspaceScheme);
            });
            const idMap = new Map();
            [...remoteList, ...combined].forEach(item => idMap.set(item.id, item));
            combined = Array.from(idMap.values());
          } catch (err) {
            console.warn('Could not fetch remote workspace schemes:', err);
          }
        }

        setWorkspaceSchemes(combined);
      } catch (err) {
        console.warn('Could not load workspace schemes:', err);
      }
    };
    fetchExamsAndWorkspaceSchemes();

    // Check for active draft
    const draft = loadActiveDraftExam();
    if (draft && !generatedExam) {
      setGeneratedExam(draft);
      setStep(6);
    }
  }, [user?.uid]);

  // Handler to select a scheme from the NaCCA Termly Scheme of Work Workspace
  const handleSelectWorkspaceScheme = (scheme: SavedWorkspaceScheme) => {
    setSelectedWorkspaceScheme(scheme);
    setStartMode('workspace');
    setSelectedGrade(normalizeGradeForExam(scheme.gradeLevel));
    setSelectedSubject(normalizeSubjectForExam(scheme.subject));
    if (scheme.term) setSelectedTerm(scheme.term);
    const weekLabels = scheme.schemeData.map(sw => `Week ${sw.week}`);
    setSelectedWeeks(weekLabels);
    setShowWorkspaceSchemeModal(false);
    setStep(3); // Advance straight to syllabus review
    showSuccess(`Loaded "${scheme.title}" from Scheme Workspace!`);
  };

  // Reset custom scheme override when user changes subject/grade/term
  useEffect(() => {
    setCustomSchemeKeyOverride(null);
  }, [selectedSubject, selectedGrade, selectedTerm]);

  // Global Keyboard Shortcuts (Cmd+Enter to Generate, Cmd+N to Return to Studio)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        const target = e.target as HTMLElement;
        if (target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT')) return;
        e.preventDefault();
        if (step < 6 && !isGenerating) {
          handleGenerateExam();
        }
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'n') {
        if (step === 6) {
          e.preventDefault();
          setGeneratedExam(null);
          setStep(1);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [step, isGenerating, selectedSubject, selectedGrade, selectedTerm, selectedWeeks, objectiveCount, theoryCount]);

  // Scheme lookup with robust normalizer & teacher manual override & Workspace Schemes integration
  const schemeKey = useMemo(() => {
    if (customSchemeKeyOverride && NACCA_SCHEMES[customSchemeKeyOverride]) {
      return customSchemeKeyOverride;
    }
    return resolveSchemeKey(selectedSubject, selectedGrade, selectedTerm);
  }, [customSchemeKeyOverride, selectedSubject, selectedGrade, selectedTerm]);

  const activeSchemeData = useMemo(() => {
    if (startMode === 'workspace' && selectedWorkspaceScheme?.schemeData) {
      return {
        title: selectedWorkspaceScheme.title,
        subject: selectedWorkspaceScheme.subject,
        gradeLevel: selectedWorkspaceScheme.gradeLevel,
        term: selectedWorkspaceScheme.term,
        weeks: selectedWorkspaceScheme.schemeData.map(sw => {
          const subTopics = sw.indicators
            ? sw.indicators.split(/[,;\n•]+/).map(s => s.trim()).filter(Boolean)
            : [sw.subStrand || 'Curriculum Concepts'];
          return {
            week_number: `Week ${sw.week}`,
            topic: sw.subStrand ? `${sw.strand}: ${sw.subStrand}` : sw.strand,
            sub_topics: subTopics.length > 0 ? subTopics : [sw.strand],
            objectives: [sw.contentStandard, sw.indicators].filter(Boolean)
          };
        })
      };
    }
    if (schemeKey && NACCA_SCHEMES[schemeKey]) {
      return NACCA_SCHEMES[schemeKey];
    }
    const defaultList = getDefaultScratchTopics(selectedSubject).split(',').map(s => s.trim()).filter(Boolean);
    return {
      title: `${selectedSubject} – ${selectedGrade} (${selectedTerm})`,
      subject: selectedSubject,
      gradeLevel: selectedGrade,
      term: selectedTerm,
      weeks: Array.from({ length: 12 }, (_, i) => {
        const weekNum = i + 1;
        const topic = defaultList[i % defaultList.length] || `Core Topic ${weekNum}`;
        return {
          week_number: `Week ${weekNum}`,
          topic: topic,
          sub_topics: [topic, `${topic} (Practical Application)`],
          objectives: [`Demonstrate mastery of ${topic}`]
        };
      })
    };
  }, [startMode, selectedWorkspaceScheme, customSchemeKeyOverride, schemeKey, selectedSubject, selectedGrade, selectedTerm]);

  // Grouped Strands View Helper
  const groupedStrands = useMemo(() => {
    if (!activeSchemeData?.weeks) return [];
    const map = new Map<string, typeof activeSchemeData.weeks>();
    activeSchemeData.weeks.forEach(w => {
      let strandName = 'Core Strands';
      if (w.topic.includes(':')) {
        strandName = w.topic.split(':')[0].trim();
      } else {
        const weekNum = parseInt(w.week_number.replace(/\D/g, '')) || 1;
        if (weekNum <= 3) strandName = 'Strand 1: Foundation Concepts';
        else if (weekNum <= 6) strandName = 'Strand 2: Core Applications';
        else if (weekNum <= 9) strandName = 'Strand 3: Advanced Topics & Inquiry';
        else strandName = 'Strand 4: Practical Systems & Revision';
      }
      if (!map.has(strandName)) {
        map.set(strandName, []);
      }
      map.get(strandName)!.push(w);
    });

    return Array.from(map.entries()).map(([strand, weeks]) => ({ strand, weeks }));
  }, [activeSchemeData]);

  // Filtered Weeks for Search
  const filteredWeeks = useMemo(() => {
    if (!activeSchemeData?.weeks) return [];
    if (!scopeSearchQuery.trim()) return activeSchemeData.weeks;
    const query = scopeSearchQuery.toLowerCase();
    return activeSchemeData.weeks.filter(w => 
      w.week_number.toLowerCase().includes(query) ||
      w.topic.toLowerCase().includes(query) ||
      (w.sub_topics && w.sub_topics.some(sub => sub.toLowerCase().includes(query))) ||
      (w.objectives && w.objectives.some(obj => obj.toLowerCase().includes(query)))
    );
  }, [activeSchemeData, scopeSearchQuery]);

  // Current display exam (Set A vs Set B)
  const currentExam = activeSet === 'Set B' && examSetB ? examSetB : generatedExam;

  // Persistence Helper
  const persistExamUpdate = async (exam: ExamPaper) => {
    try {
      await saveExamToStorage(user?.uid, exam);
      const updatedList = await loadUserSavedExams(user?.uid);
      setSavedExams(updatedList);
    } catch (e) {
      console.warn('Persistence error:', e);
    }
  };

  // 1-Click Preset Applicator
  const applyExamPreset = (presetId: string) => {
    const p = EXAM_PRESETS.find(pr => pr.id === presetId);
    if (!p) return;
    setSelectedPreset(presetId);
    setObjectiveCount(p.objectiveCount);
    setTheoryCount(p.theoryCount);
    setDuration(p.timeLimit);
    setSectionAMarks(p.sectionAMarks);
    setSectionBMarks(p.sectionBMarks);
    setSectionBRule(p.sectionBRule);
    setDifficulty(p.difficulty);
    setCustomInstructions(p.defaultInstruction);
    showSuccess(`Applied ${p.name} preset!`);
  };

  // Magic AI Single Question Refiners
  const handleMagicRefineObjective = async (q: ExamObjectiveQuestion, action: ExamMagicAction) => {
    if (!currentExam) return;
    setRefiningQId(q.id);
    setOpenMagicMenuQId(null);
    try {
      const refined = await refineObjectiveQuestionWithAi(q, selectedSubject, selectedGrade, action);
      const updatedList = currentExam.objectiveQuestions.map(item => item.id === q.id ? refined : item);
      
      if (activeSet === 'Set B' && examSetB) {
        const ex = { ...examSetB, objectiveQuestions: updatedList };
        setExamSetB(ex);
        persistExamUpdate(ex);
      } else if (generatedExam) {
        const ex = { ...generatedExam, objectiveQuestions: updatedList };
        setGeneratedExam(ex);
        persistExamUpdate(ex);
      }
      const actionLabel = action === 'localize_ghana' 
        ? 'Ghanaian context applied' 
        : action === 'increase_rigor' 
          ? 'Rigor increased (Bloom\'s Analysis)' 
          : action === 'simplify_wording' 
            ? 'Wording simplified' 
            : 'Distractors regenerated';
      showSuccess(`✨ Question ${q.questionNumber}: ${actionLabel}!`);
    } catch (err: any) {
      showError(err?.message || 'Failed to refine question');
    } finally {
      setRefiningQId(null);
    }
  };

  const handleMagicRefineTheory = async (tq: ExamTheoryQuestion, action: ExamMagicAction) => {
    if (!currentExam) return;
    setRefiningQId(tq.id);
    setOpenMagicMenuQId(null);
    try {
      const refined = await refineTheoryQuestionWithAi(tq, selectedSubject, selectedGrade, action);
      const updatedList = currentExam.theoryQuestions.map(item => item.id === tq.id ? refined : item);
      
      if (activeSet === 'Set B' && examSetB) {
        const ex = { ...examSetB, theoryQuestions: updatedList };
        setExamSetB(ex);
        persistExamUpdate(ex);
      } else if (generatedExam) {
        const ex = { ...generatedExam, theoryQuestions: updatedList };
        setGeneratedExam(ex);
        persistExamUpdate(ex);
      }
      const actionLabel = action === 'localize_ghana' 
        ? 'Ghanaian context applied' 
        : action === 'increase_rigor' 
          ? 'Rigor increased' 
          : action === 'simplify_wording' 
            ? 'Wording simplified' 
            : 'Marking guide polished';
      showSuccess(`✨ Theory Question ${tq.questionNumber}: ${actionLabel}!`);
    } catch (err: any) {
      showError(err?.message || 'Failed to refine theory question');
    } finally {
      setRefiningQId(null);
    }
  };

  // Math Symbol Inserter with intelligent active target fallback
  const insertMathSymbol = (symbol: string) => {
    if (!currentExam) return;

    let target = activeMathTarget;
    if (!target) {
      if (editingObjectiveId) {
        target = { type: 'objective', id: editingObjectiveId };
      } else if (editingTheoryId) {
        target = { type: 'theory', id: editingTheoryId };
      }
    }

    if (!target) return;
    
    if (target.type === 'objective') {
      if (target.optLabel) {
        const q = currentExam.objectiveQuestions.find(item => item.id === target?.id);
        if (!q) return;
        const updatedOpts = q.options.map(o => o.label === target?.optLabel ? { ...o, text: o.text + symbol } : o);
        const updated = currentExam.objectiveQuestions.map(item => item.id === q.id ? { ...item, options: updatedOpts } : item);
        if (activeSet === 'Set B' && examSetB) {
          const ex = { ...examSetB, objectiveQuestions: updated };
          setExamSetB(ex);
          persistExamUpdate(ex);
        } else if (generatedExam) {
          const ex = { ...generatedExam, objectiveQuestions: updated };
          setGeneratedExam(ex);
          persistExamUpdate(ex);
        }
      } else {
        const updated = currentExam.objectiveQuestions.map(item =>
          item.id === target?.id ? { ...item, question: item.question + symbol } : item
        );
        if (activeSet === 'Set B' && examSetB) {
          const ex = { ...examSetB, objectiveQuestions: updated };
          setExamSetB(ex);
          persistExamUpdate(ex);
        } else if (generatedExam) {
          const ex = { ...generatedExam, objectiveQuestions: updated };
          setGeneratedExam(ex);
          persistExamUpdate(ex);
        }
      }
    } else if (target.type === 'theory') {
      const updated = currentExam.theoryQuestions.map(item =>
        item.id === target?.id ? { ...item, title: (item.title || '') + symbol } : item
      );
      if (activeSet === 'Set B' && examSetB) {
        const ex = { ...examSetB, theoryQuestions: updated };
        setExamSetB(ex);
        persistExamUpdate(ex);
      } else if (generatedExam) {
        const ex = { ...generatedExam, theoryQuestions: updated };
        setGeneratedExam(ex);
        persistExamUpdate(ex);
      }
    } else if (target.type === 'theorySub' && target.subIndex !== undefined) {
      const tq = currentExam.theoryQuestions.find(item => item.id === target?.id);
      if (!tq) return;
      const subIdx = target.subIndex;
      const updatedSubs = tq.subQuestions.map((sq, i) => i === subIdx ? { ...sq, text: sq.text + symbol } : sq);
      const updated = currentExam.theoryQuestions.map(item => item.id === tq.id ? { ...item, subQuestions: updatedSubs } : item);
      if (activeSet === 'Set B' && examSetB) {
        const ex = { ...examSetB, theoryQuestions: updated };
        setExamSetB(ex);
        persistExamUpdate(ex);
      } else if (generatedExam) {
        const ex = { ...generatedExam, theoryQuestions: updated };
        setGeneratedExam(ex);
        persistExamUpdate(ex);
      }
    }
  };

  // Blueprint Health & Cognitive Radar Metrics
  const blueprintHealth = useMemo(() => {
    if (!currentExam) return null;
    const totalObj = currentExam.objectiveQuestions.length;
    const totalTheory = currentExam.theoryQuestions.length;
    const totalMarks = totalObj + currentExam.theoryQuestions.reduce((acc, q) => acc + (q.totalMarks || 0), 0);
    
    // Cognitive breakdown based on question phrasing
    const knowledgeKeywords = ['what is', 'name the', 'identify', 'list', 'define', 'state', 'which of the following', 'who', 'where', 'when'];
    const applicationKeywords = ['calculate', 'solve', 'determine', 'how much', 'graph', 'explain with', 'diagram', 'analyze', 'why', 'compare', 'contrast', 'evaluate', 'describe the function'];
    
    let knowledgeCount = 0;
    let applicationCount = 0;
    let understandingCount = 0;
    
    currentExam.objectiveQuestions.forEach(q => {
      const text = (q.question || '').toLowerCase();
      if (applicationKeywords.some(k => text.includes(k))) applicationCount++;
      else if (knowledgeKeywords.some(k => text.includes(k))) knowledgeCount++;
      else understandingCount++;
    });
    
    const totalCalculated = Math.max(1, totalObj);
    const knowledgePct = Math.round((knowledgeCount / totalCalculated) * 100);
    const applicationPct = Math.round((applicationCount / totalCalculated) * 100);
    const understandingPct = Math.max(0, 100 - knowledgePct - applicationPct);
    
    // Estimated time calculation
    const examDurationStr = (currentExam?.duration || duration || '').toLowerCase();
    const totalMinutes = examDurationStr.includes('2 hour') ? 120 : examDurationStr.includes('1 hour 45') ? 105 : examDurationStr.includes('1 hour 30') ? 90 : examDurationStr.includes('1 hour') ? 60 : examDurationStr.includes('45 min') ? 45 : 30;
    const minsPerMark = (totalMinutes / Math.max(1, totalMarks)).toFixed(1);
    
    // Strand distribution
    const strandCounts: Record<string, number> = {};
    currentExam.objectiveQuestions.forEach(q => {
      const s = q.strand || 'General Curriculum Scope';
      strandCounts[s] = (strandCounts[s] || 0) + 1;
    });
    currentExam.theoryQuestions.forEach(tq => {
      const s = tq.strand || 'General Curriculum Scope';
      strandCounts[s] = (strandCounts[s] || 0) + 1;
    });

    return {
      totalMarks,
      totalObj,
      totalTheory,
      totalMinutes,
      minsPerMark,
      knowledgePct,
      understandingPct,
      applicationPct,
      strandCounts
    };
  }, [currentExam, duration]);

  const toggleWeekSelection = (wNum: string) => {
    setSelectedWeeks(prev => 
      prev.includes(wNum) ? prev.filter(w => w !== wNum) : [...prev, wNum]
    );
  };

  const toggleSubTopic = (wNum: string, subTopic: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExcludedSubTopics(prev => {
      const currentExcluded = prev[wNum] || [];
      const updated = currentExcluded.includes(subTopic)
        ? currentExcluded.filter(s => s !== subTopic)
        : [...currentExcluded, subTopic];
      return { ...prev, [wNum]: updated };
    });
  };

  const toggleWeekExpanded = (wNum: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedWeeks(prev => ({ ...prev, [wNum]: !prev[wNum] }));
  };

  const selectAllWeeks = () => {
    if (activeSchemeData?.weeks) {
      setSelectedWeeks(activeSchemeData.weeks.map(w => w.week_number));
    }
  };

  const selectMidtermWeeks = () => {
    if (activeSchemeData?.weeks) {
      setSelectedWeeks(activeSchemeData.weeks.slice(0, 6).map(w => w.week_number));
    }
  };

  const deselectAllWeeks = () => {
    setSelectedWeeks([]);
  };

  const invertWeekSelection = () => {
    if (activeSchemeData?.weeks) {
      setSelectedWeeks(prev => 
        activeSchemeData.weeks
          .map(w => w.week_number)
          .filter(wNum => !prev.includes(wNum))
      );
    }
  };

  // AI High-Yield Exam Scope Recommender
  const handleAISuggestHighYieldScope = async () => {
    if (!activeSchemeData?.weeks) return;
    setIsSuggestingTopics(true);
    try {
      const suggested = await suggestHighYieldExamTopics(
        selectedSubject,
        selectedGrade,
        selectedTerm,
        activeSchemeData.weeks
      );
      if (suggested && suggested.length > 0) {
        setSelectedWeeks(suggested);
        showSuccess(`AI selected ${suggested.length} high-yield examination weeks!`);
      }
    } catch (e: any) {
      showError('Could not auto-suggest topics. Defaulting to midterm preset.');
      selectMidtermWeeks();
    } finally {
      setIsSuggestingTopics(false);
    }
  };

  // Add Custom School Topic
  const handleAddCustomSchoolTopic = () => {
    if (!newCustomTopicInput.trim()) return;
    setCustomSchoolTopics(prev => [...prev, newCustomTopicInput.trim()]);
    setNewCustomTopicInput('');
  };

  const handleRemoveCustomSchoolTopic = (idx: number) => {
    setCustomSchoolTopics(prev => prev.filter((_, i) => i !== idx));
  };

  // Generate Exam
  const handleGenerateExam = async () => {
    setIsGenerating(true);
    try {
      let selectedTopicsOrWeeks: { week_number?: string; topic: string; sub_topics?: string[] }[] = [];

      if (activeSchemeData?.weeks && selectedWeeks.length > 0) {
        selectedTopicsOrWeeks = activeSchemeData.weeks
          .filter(w => selectedWeeks.includes(w.week_number))
          .map(w => {
            const excluded = excludedSubTopics[w.week_number] || [];
            const includedSubTopics = (w.sub_topics || []).filter(sub => !excluded.includes(sub));
            return {
              week_number: w.week_number,
              topic: w.topic,
              sub_topics: includedSubTopics
            };
          });

        // Append custom school topics
        if (customSchoolTopics.length > 0) {
          customSchoolTopics.forEach((ct, i) => {
            selectedTopicsOrWeeks.push({
              week_number: `Special Topic ${i + 1}`,
              topic: ct
            });
          });
        }

        // Append custom topics from accordion if teacher added any
        if (scratchTopics.trim()) {
          const splits = scratchTopics.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean);
          splits.forEach((st, i) => {
            if (!selectedTopicsOrWeeks.some(w => w.topic.toLowerCase() === st.toLowerCase())) {
              selectedTopicsOrWeeks.push({
                week_number: `Custom Topic ${i + 1}`,
                topic: st
              });
            }
          });
        }
      } else {
        selectedTopicsOrWeeks = scratchTopics.split(',').map((t, idx) => ({
          week_number: `Topic ${idx + 1}`,
          topic: t.trim()
        }));
      }

      const exam = await generateExamPaperWithGemini({
        subject: selectedSubject,
        gradeLevel: selectedGrade,
        examTitle,
        term: selectedTerm,
        academicYear,
        schoolName,
        duration,
        totalMarks,
        sectionAMarks,
        sectionBMarks,
        sectionBRule,
        difficulty,
        selectedTopicsOrWeeks,
        objectiveCount,
        theoryCount,
        includePassage: includePassage || selectedSubject.toLowerCase().includes('english') || selectedSubject.toLowerCase().includes('french'),
        includeEssayPrompts: includeEssayPrompts || selectedSubject.toLowerCase().includes('english') || selectedSubject.toLowerCase().includes('french'),
        instructions: customInstructions,
        customPrompt: teacherNotesPrompt
      });

      setGeneratedExam(exam);
      setExamSetB(null);
      setActiveSet('Set A');
      setStep(6);
      await persistExamUpdate(exam);
      showSuccess('Examination paper generated & saved to your archive!');
    } catch (err: any) {
      showError(err.message || 'Failed to generate examination paper.');
    } finally {
      setIsGenerating(false);
    }
  };

  // Anti-Cheating Set B Generator
  const handleGenerateSetB = async () => {
    if (!generatedExam) return;

    const shuffledObjectives: ExamObjectiveQuestion[] = generatedExam.objectiveQuestions.map(q => {
      const shuffledOptions = [...q.options].sort(() => Math.random() - 0.5);
      const labels = ['A', 'B', 'C', 'D'];
      const oldCorrectText = q.options.find(o => o.label === q.correctAnswer)?.text;

      const newOptions = shuffledOptions.map((opt, i) => ({
        label: labels[i],
        text: opt.text
      }));

      const newCorrectAnswer = newOptions.find(o => o.text === oldCorrectText)?.label || 'A';

      return {
        ...q,
        options: newOptions,
        correctAnswer: newCorrectAnswer
      };
    }).sort(() => Math.random() - 0.5).map((q, idx) => ({
      ...q,
      questionNumber: idx + 1
    }));

    const setB: ExamPaper = {
      ...generatedExam,
      setName: 'Set B',
      objectiveQuestions: shuffledObjectives
    };

    setExamSetB(setB);
    setActiveSet('Set B');
    await persistExamUpdate(setB);
    showSuccess('Anti-Cheating Set B generated with shuffled questions and synchronized answer keys!');
  };

  // Regenerate Single Objective Question with AI
  const handleRegenerateSingleObjective = async (targetQ: ExamObjectiveQuestion) => {
    if (!generatedExam) return;
    setRegeneratingQId(targetQ.id);
    try {
      const topicScope = selectedWeeks.join(', ') || scratchTopics;
      const newQuestion = await generateSingleObjectiveQuestion(
        selectedSubject,
        selectedGrade,
        topicScope,
        targetQ.questionNumber,
        targetQ.question
      );

      const updateQuestions = (examObj: ExamPaper) => ({
        ...examObj,
        objectiveQuestions: examObj.objectiveQuestions.map(q => 
          q.id === targetQ.id ? { ...newQuestion, id: targetQ.id, questionNumber: targetQ.questionNumber } : q
        )
      });

      let updatedExam: ExamPaper;
      if (activeSet === 'Set A' || !examSetB) {
        updatedExam = updateQuestions(generatedExam);
        setGeneratedExam(updatedExam);
      } else {
        updatedExam = updateQuestions(examSetB);
        setExamSetB(updatedExam);
      }
      await persistExamUpdate(updatedExam);
      showSuccess(`Question ${targetQ.questionNumber} regenerated and saved!`);
    } catch (err: any) {
      showError(err.message || 'Failed to regenerate question.');
    } finally {
      setRegeneratingQId(null);
    }
  };

  // Regenerate Single Theory Question with AI
  const handleRegenerateSingleTheory = async (targetQ: ExamTheoryQuestion) => {
    if (!generatedExam) return;
    setRegeneratingQId(targetQ.id);
    try {
      const topicScope = selectedWeeks.join(', ') || scratchTopics;
      const newTheory = await generateSingleTheoryQuestion(
        selectedSubject,
        selectedGrade,
        topicScope,
        targetQ.questionNumber,
        targetQ.totalMarks || 15
      );

      const updateQuestions = (examObj: ExamPaper) => ({
        ...examObj,
        theoryQuestions: examObj.theoryQuestions.map(q => 
          q.id === targetQ.id ? { ...newTheory, id: targetQ.id, questionNumber: targetQ.questionNumber } : q
        )
      });

      let updatedExam: ExamPaper;
      if (activeSet === 'Set A' || !examSetB) {
        updatedExam = updateQuestions(generatedExam);
        setGeneratedExam(updatedExam);
      } else {
        updatedExam = updateQuestions(examSetB);
        setExamSetB(updatedExam);
      }
      await persistExamUpdate(updatedExam);
      showSuccess(`Section B Question ${targetQ.questionNumber} regenerated and saved!`);
    } catch (err: any) {
      showError(err.message || 'Failed to regenerate theory question.');
    } finally {
      setRegeneratingQId(null);
    }
  };

  // Add Empty Objective Question
  const handleAddObjectiveQuestion = () => {
    if (!currentExam) return;
    const nextNum = currentExam.objectiveQuestions.length + 1;
    const newQ: ExamObjectiveQuestion = {
      id: `obj_custom_${Date.now()}`,
      questionNumber: nextNum,
      question: 'Enter new question text here...',
      options: [
        { label: 'A', text: 'Option A' },
        { label: 'B', text: 'Option B' },
        { label: 'C', text: 'Option C' },
        { label: 'D', text: 'Option D' }
      ],
      correctAnswer: 'A',
      explanation: 'Marking guide explanation',
      strand: 'Curriculum Strand',
      indicator: 'NaCCA Indicator'
    };

    if (activeSet === 'Set B' && examSetB) {
      const updated = { ...examSetB, objectiveQuestions: [...examSetB.objectiveQuestions, newQ] };
      setExamSetB(updated);
      persistExamUpdate(updated);
    } else if (generatedExam) {
      const updated = { ...generatedExam, objectiveQuestions: [...generatedExam.objectiveQuestions, newQ] };
      setGeneratedExam(updated);
      persistExamUpdate(updated);
    }
    setEditingObjectiveId(newQ.id);
  };

  // Add Empty Theory Question
  const handleAddTheoryQuestion = () => {
    if (!currentExam) return;
    const nextNum = currentExam.theoryQuestions.length + 1;
    const newQ: ExamTheoryQuestion = {
      id: `thy_custom_${Date.now()}`,
      questionNumber: nextNum,
      title: 'Structured Theory Question',
      subQuestions: [
        { subLabel: 'a', text: 'Define the term...', marks: 4, markingGuide: 'Full definition with examples.' },
        { subLabel: 'b', text: 'State three reasons why...', marks: 6, markingGuide: '2 marks for each correct point.' }
      ],
      totalMarks: 10,
      strand: 'Curriculum Strand',
      indicator: 'NaCCA Indicator'
    };

    if (activeSet === 'Set B' && examSetB) {
      const updated = { ...examSetB, theoryQuestions: [...examSetB.theoryQuestions, newQ] };
      setExamSetB(updated);
      persistExamUpdate(updated);
    } else if (generatedExam) {
      const updated = { ...generatedExam, theoryQuestions: [...generatedExam.theoryQuestions, newQ] };
      setGeneratedExam(updated);
      persistExamUpdate(updated);
    }
    setEditingTheoryId(newQ.id);
  };

  // Delete Objective Question
  const handleDeleteObjectiveQuestion = (qId: string) => {
    if (!currentExam) return;
    const filtered = currentExam.objectiveQuestions
      .filter(q => q.id !== qId)
      .map((q, idx) => ({ ...q, questionNumber: idx + 1 }));

    if (activeSet === 'Set B' && examSetB) {
      const updated = { ...examSetB, objectiveQuestions: filtered };
      setExamSetB(updated);
      persistExamUpdate(updated);
    } else if (generatedExam) {
      const updated = { ...generatedExam, objectiveQuestions: filtered };
      setGeneratedExam(updated);
      persistExamUpdate(updated);
    }
  };

  // Delete Theory Question
  const handleDeleteTheoryQuestion = (qId: string) => {
    if (!currentExam) return;
    const filtered = currentExam.theoryQuestions
      .filter(q => q.id !== qId)
      .map((q, idx) => ({ ...q, questionNumber: idx + 1 }));

    if (activeSet === 'Set B' && examSetB) {
      const updated = { ...examSetB, theoryQuestions: filtered };
      setExamSetB(updated);
      persistExamUpdate(updated);
    } else if (generatedExam) {
      const updated = { ...generatedExam, theoryQuestions: filtered };
      setGeneratedExam(updated);
      persistExamUpdate(updated);
    }
  };

  // Move Objective Question (Up / Down)
  const moveObjectiveQuestion = (index: number, direction: 'up' | 'down') => {
    if (!currentExam) return;
    const list = [...currentExam.objectiveQuestions];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= list.length) return;
    const temp = list[index];
    list[index] = list[targetIndex];
    list[targetIndex] = temp;
    const updated = list.map((q, idx) => ({ ...q, questionNumber: idx + 1 }));
    const ex = activeSet === 'Set B' && examSetB ? { ...examSetB, objectiveQuestions: updated } : { ...generatedExam!, objectiveQuestions: updated };
    if (activeSet === 'Set B' && examSetB) {
      setExamSetB(ex);
    } else {
      setGeneratedExam(ex);
    }
    persistExamUpdate(ex);
  };

  // Move Theory Question (Up / Down)
  const moveTheoryQuestion = (index: number, direction: 'up' | 'down') => {
    if (!currentExam) return;
    const list = [...currentExam.theoryQuestions];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= list.length) return;
    const temp = list[index];
    list[index] = list[targetIndex];
    list[targetIndex] = temp;
    const updated = list.map((q, idx) => ({ ...q, questionNumber: idx + 1 }));
    const ex = activeSet === 'Set B' && examSetB ? { ...examSetB, theoryQuestions: updated } : { ...generatedExam!, theoryQuestions: updated };
    if (activeSet === 'Set B' && examSetB) {
      setExamSetB(ex);
    } else {
      setGeneratedExam(ex);
    }
    persistExamUpdate(ex);
  };

  // Add Diagram Preset Question to Section B
  const handleAddPresetDiagramQuestion = (type: 'mouse' | 'computer_hardware' | 'desktop_screen' | 'plant_cell' | 'science_apparatus' | 'electric_circuit' | 'food_web' | 'geometry' | 'bar_chart' | 'custom_image') => {
    if (!currentExam) return;
    const nextQNum = currentExam.theoryQuestions.length + 1;
    let title = 'Diagram Identification and Labeling';
    let subQuestions: any[] = [];
    let totalMarks = 4;

    if (type === 'mouse') {
      title = 'Hardware & Input Devices: Parts of a Computer Mouse';
      subQuestions = [
        { subLabel: 'a', text: 'State the function of the part labeled A (Left Button).', marks: 1, markingGuide: 'Used for selecting, clicking, and opening files or applications.' },
        { subLabel: 'b', text: 'Identify the part labeled B and describe when it is used.', marks: 2, markingGuide: 'Scroll Wheel: Used for scrolling up and down through documents or web pages.' },
        { subLabel: 'c', text: 'What action is performed when the part labeled C is clicked once?', marks: 1, markingGuide: 'Opens the context / shortcut menu.' },
        { subLabel: 'd', text: 'Mention two (2) safety rules when handling a computer mouse in the ICT laboratory.', marks: 2, markingGuide: '1. Keep on a clean flat mouse pad. 2. Do not pull the cord violently.' }
      ];
      totalMarks = 6;
    } else if (type === 'computer_hardware') {
      title = 'Basic Computer Components and Peripherals';
      subQuestions = [
        { subLabel: 'a', text: 'Label the computer components A, B, C, and D shown in the figure.', marks: 4, markingGuide: 'A = Monitor, B = System Unit, C = Keyboard, D = Mouse' },
        { subLabel: 'b', text: 'Classify components C and D into either Input or Output devices.', marks: 2, markingGuide: 'C (Keyboard) = Input device, D (Mouse) = Input device' }
      ];
      totalMarks = 6;
    } else if (type === 'plant_cell') {
      title = 'Living Cells: Structure of a Plant Cell';
      subQuestions = [
        { subLabel: 'a', text: 'Name the parts labeled A, B, C, and D in the plant cell diagram.', marks: 4, markingGuide: 'A = Cell Wall, B = Nucleus, C = Large Central Vacuole, D = Chloroplast' },
        { subLabel: 'b', text: 'State the main function of the part labeled D (Chloroplast).', marks: 2, markingGuide: 'Contains chlorophyll for capturing sunlight during photosynthesis.' }
      ];
      totalMarks = 6;
    } else if (type === 'science_apparatus') {
      title = 'Science Laboratory Apparatus & Safety';
      subQuestions = [
        { subLabel: 'a', text: 'Identify the apparatus labeled A, B, C, and D.', marks: 4, markingGuide: 'A = Thermometer, B = Beaker, C = Wire Gauze / Tripod, D = Bunsen Burner' },
        { subLabel: 'b', text: 'State one safety precaution to observe when heating liquids in the laboratory.', marks: 2, markingGuide: 'Wear protective goggles / do not point test tube at face.' }
      ];
      totalMarks = 6;
    } else if (type === 'geometry') {
      title = 'Geometry and Angles: Right-Angled Triangle';
      subQuestions = [
        { subLabel: 'a', text: 'Identify the sides labeled A, B, and C with respect to angle θ.', marks: 3, markingGuide: 'A = Opposite, B = Adjacent, C = Hypotenuse' },
        { subLabel: 'b', text: 'If side A = 3cm and side B = 4cm, calculate the length of side C (Hypotenuse).', marks: 3, markingGuide: 'Using Pythagoras theorem: C^2 = 3^2 + 4^2 = 9 + 16 = 25 -> C = 5cm' }
      ];
      totalMarks = 6;
    } else if (type === 'desktop_screen') {
      title = 'Graphical User Interface (GUI) Desktop Environment';
      subQuestions = [
        { subLabel: 'a', text: 'Label the graphical desktop elements A, B, C, and D shown in the figure.', marks: 4, markingGuide: 'A = Desktop Icons, B = Start Button, C = Taskbar, D = Notification Area / System Tray' },
        { subLabel: 'b', text: 'State the function of the part labeled B (Start Button).', marks: 2, markingGuide: 'Used to access installed applications, system settings, and power options.' }
      ];
      totalMarks = 6;
    } else if (type === 'electric_circuit') {
      title = 'Simple Electric Circuits and Electrical Components';
      subQuestions = [
        { subLabel: 'a', text: 'Name the components labeled A, B, C, and D in the circuit diagram.', marks: 4, markingGuide: 'A = Dry Cell / Battery, B = Switch / Key, C = Electric Bulb / Filament Lamp, D = Connecting Wire / Conductor' },
        { subLabel: 'b', text: 'What happens to the bulb (C) when the switch (B) is closed?', marks: 2, markingGuide: 'The electric circuit is completed and current flows, causing the bulb to light up.' }
      ];
      totalMarks = 6;
    } else if (type === 'bar_chart') {
      title = 'Data Representation & Statistics: Bar Chart Analysis';
      subQuestions = [
        { subLabel: 'a', text: 'Identify what the axes labeled A and D represent on the chart.', marks: 2, markingGuide: 'A = Vertical Axis / Y-Axis (Scores/Frequency), D = Horizontal Axis / X-Axis (Categories/Subjects)' },
        { subLabel: 'b', text: 'Which bar (B or C) represents the highest score obtained?', marks: 2, markingGuide: 'Bar B represents the peak / maximum score.' }
      ];
      totalMarks = 4;
    } else {
      title = 'Diagram Identification and Analysis';
      subQuestions = [
        { subLabel: 'a', text: 'Identify the diagram shown above and state its main purpose.', marks: 2, markingGuide: 'Accurate identification and purpose.' },
        { subLabel: 'b', text: 'State two (2) key observations or features from the illustration.', marks: 2, markingGuide: 'Two valid features listed.' }
      ];
      totalMarks = 4;
    }

    const newTheoryQ: ExamTheoryQuestion = {
      id: `diag_q_${Date.now()}`,
      questionNumber: nextQNum,
      title,
      diagramType: type,
      subQuestions,
      totalMarks
    };

    const updatedTheory = [...currentExam.theoryQuestions, newTheoryQ];
    const ex = activeSet === 'Set B' && examSetB 
      ? { ...examSetB, theoryQuestions: updatedTheory } 
      : { ...generatedExam!, theoryQuestions: updatedTheory };
    
    if (activeSet === 'Set B' && examSetB) {
      setExamSetB(ex);
    } else {
      setGeneratedExam(ex);
    }
    persistExamUpdate(ex);
    setShowAddDiagramModal(false);
    showSuccess('Diagram question added to Section B!');
  };

  // Attach / Change Diagram on an Existing Section B Question
  const handleAttachDiagramToExistingQuestion = (qId: string, diagType: any) => {
    if (!currentExam) return;
    const updated = currentExam.theoryQuestions.map(item => {
      if (item.id === qId) {
        if (diagType === 'none') {
          return { ...item, diagramType: 'none' as any, diagramUrl: undefined };
        }
        return { ...item, diagramType: diagType };
      }
      return item;
    });

    const ex = activeSet === 'Set B' && examSetB 
      ? { ...examSetB, theoryQuestions: updated } 
      : { ...generatedExam!, theoryQuestions: updated };

    if (activeSet === 'Set B' && examSetB) {
      setExamSetB(ex);
    } else {
      setGeneratedExam(ex);
    }
    persistExamUpdate(ex);
    setAttachingDiagramQId(null);
    showSuccess(diagType === 'none' ? 'Diagram removed from question.' : 'Diagram attached to question!');
  };

  // Render School Crest Helper
  const renderSchoolCrest = () => {
    if (schoolCrestPreset === 'custom' && customCrestUrl) {
      return <img src={customCrestUrl} alt="School Logo" className="w-14 h-14 sm:w-16 sm:h-16 object-contain rounded" />;
    }
    if (schoolCrestPreset === 'eagle') {
      return (
        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 border-slate-900 bg-slate-50 flex flex-col items-center justify-center text-slate-900 shadow-sm shrink-0">
          <GraduationCap className="w-6 h-6 sm:w-7 sm:h-7 text-slate-950" />
          <span className="text-[7px] font-black uppercase tracking-tighter">EXCELLENCE</span>
        </div>
      );
    }
    if (schoolCrestPreset === 'book') {
      return (
        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 border-slate-900 bg-slate-50 flex flex-col items-center justify-center text-slate-900 shadow-sm shrink-0">
          <BookOpen className="w-6 h-6 sm:w-7 sm:h-7 text-slate-950" />
          <span className="text-[7px] font-black uppercase tracking-tighter">KNOWLEDGE</span>
        </div>
      );
    }
    if (schoolCrestPreset === 'science') {
      return (
        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 border-slate-900 bg-slate-50 flex flex-col items-center justify-center text-slate-900 shadow-sm shrink-0">
          <Sparkles className="w-6 h-6 sm:w-7 sm:h-7 text-slate-950" />
          <span className="text-[7px] font-black uppercase tracking-tighter">INNOVATION</span>
        </div>
      );
    }
    if (schoolCrestPreset === 'star') {
      return (
        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 border-slate-900 bg-slate-50 flex flex-col items-center justify-center text-slate-900 shadow-sm shrink-0">
          <Award className="w-6 h-6 sm:w-7 sm:h-7 text-slate-950" />
          <span className="text-[7px] font-black uppercase tracking-tighter">INTEGRITY</span>
        </div>
      );
    }
    // Default Honeydew / Classic School Shield
    return (
      <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 border-slate-900 bg-slate-50 flex flex-col items-center justify-center text-slate-900 shadow-sm shrink-0">
        <School className="w-6 h-6 sm:w-7 sm:h-7 text-slate-950" />
        <span className="text-[7px] font-black uppercase tracking-tighter">EDUCATION</span>
      </div>
    );
  };

  // Load Saved Exam from Archive
  const handleOpenSavedExam = (exam: ExamPaper) => {
    setGeneratedExam(exam);
    setExamSetB(null);
    setActiveSet('Set A');
    setStep(6);
    setShowArchiveModal(false);
    saveActiveDraftExam(exam);
    showSuccess(`Loaded "${exam.examTitle} (${exam.subject})" from archive!`);
  };

  // Reuse exam parameters as blueprint in Wizard
  const handleReuseBlueprint = (exam: ExamPaper) => {
    setSelectedGrade(normalizeGradeForExam(exam.gradeLevel));
    setSelectedSubject(normalizeSubjectForExam(exam.subject));
    if (exam.term) setSelectedTerm(exam.term);
    if (exam.academicYear) setAcademicYear(exam.academicYear);
    setExamTitle(exam.examTitle);
    setObjectiveCount(exam.objectiveQuestions?.length || 20);
    setTheoryCount(exam.theoryQuestions?.length || 4);
    if (exam.duration) setDuration(exam.duration);
    setStep(2);
    showSuccess(`Loaded settings from "${exam.examTitle}". Ready to configure!`);
  };

  // Delete Saved Exam from Archive
  const handleDeleteSavedExam = async (examId: string) => {
    if (!window.confirm('Are you sure you want to delete this saved examination paper?')) return;
    try {
      await deleteSavedExamFromStorage(user?.uid, examId);
      setSavedExams(prev => prev.filter(e => e.id !== examId));
      if (generatedExam?.id === examId) {
        setGeneratedExam(null);
        saveActiveDraftExam(null);
      }
      showSuccess('Exam deleted from archive.');
    } catch (e) {
      showError('Failed to delete examination.');
    }
  };

  // Publish to Student Portal with 6-digit PIN
  const handlePublishToStudentPortal = async () => {
    if (!currentExam) return;
    setIsPublishing(true);
    try {
      const pin = Math.floor(100000 + Math.random() * 900000).toString();

      await setDoc(doc(db, 'active_quizzes', pin), {
        id: pin,
        teacherId: user?.uid || 'teacher_local',
        topic: `${currentExam.examTitle} - ${currentExam.subject} (${currentExam.gradeLevel}) [${currentExam.setName || 'Set A'}]`,
        subject: currentExam.subject || '',
        gradeLevel: currentExam.gradeLevel || '',
        questions: currentExam.objectiveQuestions.map(q => ({
          question: q.question,
          options: q.options.map(o => o.text),
          correctAnswer: q.options.find(o => o.label === q.correctAnswer)?.text || q.correctAnswer,
          explanation: q.explanation || '',
          indicator: q.indicator || ''
        })),
        status: 'active',
        mode: 'student-paced',
        currentQuestionIndex: null,
        students: {},
        maxStudents: 100,
        createdAt: Date.now(),
        dueDate: Date.now() + 7 * 24 * 60 * 60 * 1000
      });

      setPublishedPin(pin);
      showSuccess(`Exam published online! Student PIN: ${pin}`);
    } catch (err: any) {
      showError(err.message || 'Failed to publish exam to student portal.');
    } finally {
      setIsPublishing(false);
    }
  };

  const handleExportDocx = async (isMarkingScheme: boolean) => {
    if (!currentExam) return;
    try {
      await exportExamToDocx(currentExam, isMarkingScheme);
      showSuccess(`Exported ${isMarkingScheme ? 'Marking Scheme' : 'Student Question Paper'} to Word!`);
    } catch (err: any) {
      showError('Failed to export Word document.');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const filteredArchiveExams = useMemo(() => {
    if (!archiveSearch.trim()) return savedExams;
    const term = archiveSearch.toLowerCase();
    return savedExams.filter(e => 
      e.examTitle.toLowerCase().includes(term) ||
      e.subject.toLowerCase().includes(term) ||
      e.gradeLevel.toLowerCase().includes(term) ||
      (e.schoolName && e.schoolName.toLowerCase().includes(term))
    );
  }, [savedExams, archiveSearch]);

  return (
    <div className={`flex-1 h-full overflow-y-auto flex flex-col custom-scrollbar ${isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
      {/* Top Bar */}
      {/* Top Bar with Breadcrumbs and Quick Return */}
      <header className={`sticky top-0 z-20 backdrop-blur-md border-b px-4 sm:px-8 py-3 flex items-center justify-between no-print ${
        isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white/95 border-slate-200 shadow-sm'
      }`}>
        <div className="flex items-center gap-3">
          {step === 6 ? (
            <button
              onClick={() => {
                setGeneratedExam(null);
                setStep(1);
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                isDark 
                  ? 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800 hover:text-white' 
                  : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
              }`}
              title="Return to Blueprint Studio (Cmd+N)"
            >
              <span>← Blueprint Studio</span>
              <span className="text-[10px] text-slate-500 font-mono hidden sm:inline">⌘N</span>
            </button>
          ) : (
            <button
              onClick={() => {
                if (step > 1) setStep(step - 1);
                else if (handleExit) handleExit();
              }}
              className={`p-2 rounded-xl transition-colors cursor-pointer ${
                isDark ? 'text-slate-400 hover:text-white hover:bg-slate-800' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
              }`}
              title="Back"
            >
              <Undo2 className="w-4 h-4" />
            </button>
          )}

          <div>
            <h1 className={`text-base sm:text-lg font-bold flex items-center gap-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
              <GraduationCap className="w-5 h-5 text-indigo-500" />
              {step === 6 && currentExam ? (
                <span>{currentExam.examTitle || 'Examination Paper'}</span>
              ) : (
                <span>NaCCA Examination & Mock Paper Generator</span>
              )}
            </h1>
            <p className={`text-[11px] hidden sm:block ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {step === 6 && currentExam ? (
                <span>{currentExam.gradeLevel} · {currentExam.subject} · {currentExam.term}</span>
              ) : (
                <span>Aligned to official NaCCA learning indicators & GES table of specifications</span>
              )}
            </p>
          </div>
        </div>

        {/* Right Actions: Saved Exams Archive & Steps */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={() => setShowArchiveModal(true)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-xs cursor-pointer border ${
              isDark 
                ? 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700' 
                : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5 text-indigo-500" />
            <span>Saved Exams ({savedExams.length})</span>
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        
        {/* STEP 1: Start Mode & 1-Click Exam Presets */}
        {step === 1 && (
          <div className="space-y-6 animate-in fade-in duration-200">
            
            {/* Header: Clean hierarchy without redundant badges */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h1 className={`text-xl sm:text-2xl font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Create Examination
                </h1>
                <p className={`text-xs sm:text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'} mt-0.5`}>
                  Choose your curriculum source and select an examination blueprint format.
                </p>
              </div>
            </div>

            {/* 2-Column Responsive Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              
              {/* Left Column: Source & Blueprint Configuration Form (lg:col-span-7) */}
              <div className="lg:col-span-7 space-y-5">
                <div className={`rounded-lg border p-5 sm:p-6 space-y-6 ${
                  isDark ? 'bg-[#0f1422] border-slate-800' : 'bg-white border-slate-300'
                }`}>
                  
                  {/* 1. Curriculum Source Selector */}
                  <div className="space-y-2.5">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Curriculum Source
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      
                      {/* Option 1: Official National Scheme */}
                      <button
                        type="button"
                        onClick={() => {
                          setStartMode('scheme');
                          setSelectedWorkspaceScheme(null);
                        }}
                        className={`h-full p-3.5 rounded-lg border text-left transition-all cursor-pointer flex flex-col justify-between ${
                          startMode === 'scheme'
                            ? isDark 
                              ? 'border-indigo-500 bg-indigo-950/40 ring-1 ring-indigo-500/40' 
                              : 'border-indigo-600 bg-indigo-50/60 ring-1 ring-indigo-500/30'
                            : isDark 
                              ? 'bg-slate-950 border-slate-800 hover:border-slate-700' 
                              : 'bg-white border-slate-300 hover:border-slate-400 hover:bg-slate-50/60'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <Layers className="w-4 h-4 text-indigo-500 shrink-0" />
                            <span className="font-semibold text-slate-900 dark:text-white text-xs sm:text-sm">Official NaCCA Scheme</span>
                          </div>
                          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 leading-normal">
                            Standard 12-week national curriculum pacing
                          </p>
                        </div>
                      </button>

                      {/* Option 2: Termly Scheme Workspace */}
                      <button
                        type="button"
                        onClick={() => {
                          setStartMode('workspace');
                          if (workspaceSchemes.length > 0) {
                            setShowWorkspaceSchemeModal(true);
                          }
                        }}
                        className={`h-full p-3.5 rounded-lg border text-left transition-all cursor-pointer flex flex-col justify-between ${
                          startMode === 'workspace'
                            ? isDark 
                              ? 'border-indigo-500 bg-indigo-950/40 ring-1 ring-indigo-500/40' 
                              : 'border-indigo-600 bg-indigo-50/60 ring-1 ring-indigo-500/30'
                            : isDark 
                              ? 'bg-slate-950 border-slate-800 hover:border-slate-700' 
                              : 'bg-white border-slate-300 hover:border-slate-400 hover:bg-slate-50/60'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <FolderOpen className="w-4 h-4 text-indigo-500 shrink-0" />
                              <span className="font-semibold text-slate-900 dark:text-white text-xs sm:text-sm">Scheme Workspace</span>
                            </div>
                            {workspaceSchemes.length > 0 && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-semibold border border-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-300">
                                {workspaceSchemes.length}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 leading-normal">
                            Load your saved custom termly schemes
                          </p>
                        </div>
                      </button>

                      {/* Option 3: From Scratch */}
                      <button
                        type="button"
                        onClick={() => {
                          setStartMode('scratch');
                          setSelectedWorkspaceScheme(null);
                        }}
                        className={`h-full p-3.5 rounded-lg border text-left transition-all cursor-pointer flex flex-col justify-between ${
                          startMode === 'scratch'
                            ? isDark 
                              ? 'border-indigo-500 bg-indigo-950/40 ring-1 ring-indigo-500/40' 
                              : 'border-indigo-600 bg-indigo-50/60 ring-1 ring-indigo-500/30'
                            : isDark 
                              ? 'bg-slate-950 border-slate-800 hover:border-slate-700' 
                              : 'bg-white border-slate-300 hover:border-slate-400 hover:bg-slate-50/60'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <BookOpen className="w-4 h-4 text-indigo-500 shrink-0" />
                            <span className="font-semibold text-slate-900 dark:text-white text-xs sm:text-sm">Custom Topics</span>
                          </div>
                          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 leading-normal">
                            Enter manual topics and assessment strands
                          </p>
                        </div>
                      </button>

                    </div>
                  </div>

                  {/* 2. Examination Blueprint / Presets */}
                  <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Exam Blueprint & Structure
                      </label>
                      <span className="text-xs text-slate-500 dark:text-slate-400">Pre-configured mark weighting</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {EXAM_PRESETS.map((p) => {
                        const Icon = p.icon;
                        const isSelected = selectedPreset === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => applyExamPreset(p.id)}
                            className={`h-full flex flex-col justify-between p-3.5 rounded-lg border text-left cursor-pointer transition-all ${
                              isSelected
                                ? isDark
                                  ? 'border-indigo-500 bg-indigo-950/40 ring-1 ring-indigo-500/30'
                                  : 'border-indigo-600 bg-indigo-50/50 ring-1 ring-indigo-500/20'
                                : isDark
                                  ? 'border-slate-800 bg-slate-950/60 hover:border-slate-700 hover:bg-slate-900/40'
                                  : 'border-slate-300 bg-white hover:border-slate-400 hover:bg-slate-50/60'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3 mb-2.5">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                  isSelected
                                    ? 'bg-indigo-600 text-white'
                                    : isDark ? 'bg-slate-800 text-slate-400' : 'bg-slate-100 text-slate-600'
                                }`}>
                                  <Icon className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                  <h3 className={`font-semibold text-xs sm:text-sm leading-snug ${
                                    isDark ? 'text-white' : 'text-slate-900'
                                  }`}>
                                    {p.name}
                                  </h3>
                                </div>
                              </div>
                              
                              {/* Active Checkmark Badge / Radio Indicator */}
                              <div className="shrink-0 mt-0.5">
                                {isSelected ? (
                                  <span className="w-4 h-4 rounded-full bg-indigo-600 text-white flex items-center justify-center">
                                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                                  </span>
                                ) : (
                                  <span className="w-4 h-4 rounded-full border-2 border-slate-300 dark:border-slate-600 block transition-colors" />
                                )}
                              </div>
                            </div>

                            <div className={`pt-2 border-t flex items-center justify-between text-xs ${
                              isSelected
                                ? isDark ? 'border-indigo-900/60' : 'border-indigo-100'
                                : isDark ? 'border-slate-800' : 'border-slate-200'
                            }`}>
                              <span className="font-medium text-slate-600 dark:text-slate-400 text-[11px]">
                                {p.objectiveCount} MCQs + {p.theoryCount} Theory
                              </span>
                              <span className="font-medium text-slate-600 dark:text-slate-400 font-mono text-[11px]">
                                {p.timeLimit}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Primary Action Row - Standard 40px aligned button */}
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Step 1 of 4 • Format selection
                    </span>
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="h-10 px-5 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-none"
                    >
                      <span>Continue to Class & Subject Settings</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>

                </div>
              </div>

              {/* Right Column: Saved & Recent Examinations List (lg:col-span-5) */}
              <div className="lg:col-span-5 space-y-4">
                <div className={`rounded-lg border p-4 sm:p-5 space-y-4 ${
                  isDark ? 'bg-[#0f1422] border-slate-800' : 'bg-white border-slate-300'
                }`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Archive className="w-4 h-4 text-indigo-500" />
                      <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                        Saved & Recent Examinations
                      </h2>
                    </div>
                    {savedExams.length > 0 && (
                      <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800">
                        {savedExams.length} saved
                      </span>
                    )}
                  </div>

                  {savedExams.length === 0 ? (
                    <div className="py-6 text-center space-y-2">
                      <FileText className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
                      <p className="text-xs font-medium text-slate-700 dark:text-slate-300">No saved exams yet</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                        Generated exams will appear here with one-click print, export to Word, and class reuse.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1 custom-scrollbar">
                      {savedExams.slice(0, 6).map((exam) => {
                        const classLabel = normalizeGradeForExam(exam.gradeLevel);
                        return (
                          <div
                            key={exam.id}
                            className={`p-3 rounded-lg border transition-all space-y-2 ${
                              isDark
                                ? 'bg-slate-950/80 border-slate-800 hover:border-slate-700'
                                : 'bg-slate-50/70 border-slate-200 hover:border-slate-300 hover:bg-white'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <h4 className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                                  {exam.examTitle}
                                </h4>
                                <div className="flex items-center gap-1.5 flex-wrap mt-1">
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                                    {exam.subject}
                                  </span>
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                    {classLabel}
                                  </span>
                                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                                    {exam.term || 'Term 1'}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800/80">
                              <span>
                                {exam.objectiveQuestions?.length || 0} MCQs · {exam.theoryQuestions?.length || 0} Theory
                              </span>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleOpenSavedExam(exam)}
                                  className="h-7 px-2.5 rounded text-[11px] font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer transition-colors"
                                >
                                  Open
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleReuseBlueprint(exam)}
                                  className="h-7 px-2 rounded text-[11px] font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                                  title="Reuse Blueprint & Settings"
                                >
                                  Reuse
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await exportExamToDocx(exam, false);
                                    showSuccess('Exported Word document!');
                                  }}
                                  className="h-7 w-7 flex items-center justify-center rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                                  title="Download Word Document"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* GES Examination Specifications Tip Card */}
                  <div className={`p-3 rounded-lg border text-xs space-y-1.5 ${
                    isDark ? 'bg-slate-950/40 border-slate-800/80 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}>
                    <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-200">
                      <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" />
                      <span>NaCCA Table of Specifications</span>
                    </div>
                    <p className="text-[11px] leading-relaxed">
                      Questions are balanced across Bloom’s Taxonomy levels (Knowledge, Understanding, Application & High-Order Thinking) according to official GES assessment standards.
                    </p>
                  </div>

                </div>
              </div>

            </div>

          </div>
        )}

        {/* STEP 2: Grade, Subject, Term (Class & Subject Settings) */}
        {step === 2 && (
          <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in duration-200">
            {/* Wizard Step Indicator & Header */}
            <div className="space-y-1">
              <div className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Step 2 of 4 • Class & Subject Selection
              </div>
              <h1 className={`text-2xl sm:text-3xl font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Class & Subject Settings
              </h1>
              <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                Select the educational stage, target class level, and curriculum subject.
              </p>
            </div>

            {/* Main Configuration Card */}
            <div className={`rounded-2xl border shadow-sm p-6 sm:p-8 space-y-6 ${
              isDark ? 'bg-[#0f1422] border-slate-800' : 'bg-white border-slate-200'
            }`}>

              {/* 1. Quick-Switch Recent Class & Subject Pairings */}
              {recentClassPairs.length > 0 && (
                <div className="space-y-2">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    Recent Classes
                  </span>
                  <div className="flex items-center gap-2 flex-wrap">
                    {recentClassPairs.map((pair, idx) => {
                      const isSelected = selectedGrade === pair.grade && selectedSubject === pair.subject;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleSelectRecentPair(pair)}
                          className={`px-3 py-1.5 rounded-xl text-xs transition-all cursor-pointer flex items-center gap-1.5 ${
                            isSelected
                              ? 'bg-indigo-600 text-white font-semibold shadow-sm border border-indigo-600'
                              : isDark
                              ? 'border border-slate-800 bg-slate-900 text-slate-300 font-medium hover:border-indigo-500 hover:bg-slate-800'
                              : 'border border-slate-200 bg-white text-slate-700 font-medium hover:border-indigo-300 hover:bg-slate-50'
                          }`}
                        >
                          <span className="font-semibold">{pair.grade}</span>
                          <span className="opacity-40">·</span>
                          <span>{pair.subject}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 2. Educational Stage Tabs */}
              <div className="space-y-2">
                <label className={`block text-xs font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  Educational Stage
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {EDUCATION_STAGES.map(stage => {
                    const isActive = activeStageTab === stage.id;
                    return (
                      <button
                        key={stage.id}
                        type="button"
                        onClick={() => handleStageTabChange(stage.id)}
                        className={`px-3 py-2 rounded-xl text-xs transition-all cursor-pointer text-center truncate ${
                          isActive
                            ? 'bg-indigo-600 text-white font-semibold shadow-sm border border-indigo-600'
                            : isDark
                            ? 'border border-slate-800 bg-slate-900 text-slate-300 font-medium hover:border-indigo-500 hover:bg-slate-800'
                            : 'border border-slate-200 bg-white text-slate-700 font-medium hover:border-indigo-300 hover:bg-slate-50'
                        }`}
                        title={stage.label}
                      >
                        {stage.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Class / Grade Level Selector */}
              <div className="space-y-2">
                <label className={`block text-xs font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  Class / Grade Level
                </label>
                {/* Visual Grade Pills for the current stage */}
                <div className="flex items-center gap-2 flex-wrap">
                  {(EDUCATION_STAGES.find(s => s.id === activeStageTab)?.grades || []).map(g => {
                    const isSelected = selectedGrade === g;
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => handleGradeChange(g)}
                        className={`px-3 py-2 rounded-xl text-xs transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-indigo-600 text-white font-semibold shadow-sm border border-indigo-600'
                            : isDark
                            ? 'border border-slate-800 bg-slate-900 text-slate-300 font-medium hover:border-indigo-500 hover:bg-slate-800'
                            : 'border border-slate-200 bg-white text-slate-700 font-medium hover:border-indigo-300 hover:bg-slate-50'
                        }`}
                      >
                        {g}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. Grade-Adaptive Subject Catalog */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className={`block text-xs font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                    Curriculum Subject
                  </label>
                  <span className={`text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    Filtered for {selectedGrade}
                  </span>
                </div>

                {/* Grade-adaptive visual subject chips */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {getSubjectsForGrade(selectedGrade).map(subj => {
                    const isSelected = selectedSubject === subj || (subj.includes('Computing') && selectedSubject.includes('Computing'));
                    const isGhanaianLang = subj.includes('Ghanaian');
                    return (
                      <button
                        key={subj}
                        type="button"
                        onClick={() => {
                          handleSubjectSelect(subj);
                          if (isGhanaianLang) {
                            setShowGhanaianDialectPicker(true);
                          }
                        }}
                        className={`px-3 py-2 rounded-xl text-xs text-left transition-all cursor-pointer truncate ${
                          isSelected
                            ? 'bg-indigo-600 text-white font-semibold shadow-sm border border-indigo-600'
                            : isDark
                            ? 'border border-slate-800 bg-slate-900 text-slate-300 font-medium hover:border-indigo-500 hover:bg-slate-800'
                            : 'border border-slate-200 bg-white text-slate-700 font-medium hover:border-indigo-300 hover:bg-slate-50'
                        }`}
                        title={subj}
                      >
                        <span className="truncate block">{subj}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Ghanaian Dialect Selector if Ghanaian Language is active or toggled */}
                {(selectedSubject.includes('Ghanaian') || showGhanaianDialectPicker) && (
                  <div className={`p-4 rounded-xl border space-y-2.5 mt-2 ${
                    isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        Select Ghanaian Language Dialect:
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowGhanaianDialectPicker(false)}
                        className="text-slate-400 hover:text-slate-600 dark:hover:text-white"
                      >
                        <X size={14} />
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {GHANAIAN_LANGUAGES.map(lang => {
                        const isDialectSelected = selectedSubject.includes(lang);
                        return (
                          <button
                            key={lang}
                            type="button"
                            onClick={() => handleSubjectSelect(`Ghanaian Language (${lang})`)}
                            className={`px-3 py-1.5 rounded-xl text-xs transition-all cursor-pointer ${
                              isDialectSelected
                                ? 'bg-indigo-600 text-white font-semibold shadow-sm border border-indigo-600'
                                : isDark
                                ? 'border border-slate-700 bg-slate-800 text-slate-300 font-medium hover:border-indigo-500'
                                : 'border border-slate-200 bg-white text-slate-700 font-medium hover:border-indigo-300 hover:bg-slate-100'
                            }`}
                          >
                            {lang}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 5. Academic Term & Year */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800/80">
                <div>
                  <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Academic Term</label>
                  <select
                    value={selectedTerm}
                    onChange={(e) => setSelectedTerm(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 border transition-all ${
                      isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-800'
                    }`}
                  >
                    {TERMS.map(t => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Academic Year</label>
                  <input
                    type="text"
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 border transition-all ${
                      isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-800'
                    }`}
                  />
                </div>
              </div>

              {/* Navigation Action Buttons */}
              <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className={`border border-slate-300 text-slate-700 font-medium px-4 py-2 rounded-xl hover:bg-slate-100 text-xs transition-all cursor-pointer ${
                    isDark ? 'dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800' : ''
                  }`}
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => {
                    saveRecentClassSubject(selectedGrade, selectedSubject);
                    setStep(3);
                  }}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white text-xs font-semibold rounded-xl flex items-center gap-2 transition-all cursor-pointer shadow-sm active:scale-[0.99]"
                >
                  <span>Continue to Syllabus Scope</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

            </div>
          </div>
        )}

        {/* STEP 3: Enhanced Syllabus Scope, Strands & Topics */}
        {step === 3 && (() => {
          const ALL_12_WEEKS = ['Week 1', 'Week 2', 'Week 3', 'Week 4', 'Week 5', 'Week 6', 'Week 7', 'Week 8', 'Week 9', 'Week 10', 'Week 11', 'Week 12'];
          const activeWeeksList = activeSchemeData?.weeks || [];
          const topicCount = selectedWeeks.length > 0 
            ? selectedWeeks.length 
            : (scratchTopics.trim() ? scratchTopics.split(/[,;\n]+/).filter(Boolean).length : 0);
          const mcqsPerTopic = topicCount > 0 ? Math.round(objectiveCount / topicCount) : 0;

          return (
            <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in duration-200">
              {/* Wizard Step Indicator & Header */}
              <div className="space-y-1">
                <div className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Step 3 of 4 • Syllabus Scope & Topics
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h1 className={`text-2xl sm:text-3xl font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    Syllabus Scope & Topics
                  </h1>
                  <span className={`text-xs px-3 py-1 rounded-full font-semibold border inline-flex items-center gap-1.5 self-start sm:self-auto ${
                    isDark ? 'bg-indigo-950/50 text-indigo-300 border-indigo-800' : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                  }`}>
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>{selectedSubject} ({selectedGrade})</span>
                  </span>
                </div>
                <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  Select curriculum weeks, toggle granular sub-topics, or organize by NaCCA strands.
                </p>
              </div>

              {/* Main Configuration Card */}
              <div className={`rounded-2xl border shadow-sm p-6 sm:p-8 space-y-6 ${
                isDark ? 'bg-[#0f1422] border-slate-800' : 'bg-white border-slate-200'
              }`}>

                {/* 1. 12-Week Multi-Select Toggle Bar */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <label className={`block text-xs font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        Curriculum Weeks Covered
                      </label>
                      <span className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        Click weeks to include or exclude from this examination
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap text-xs">
                      <button
                        type="button"
                        onClick={selectMidtermWeeks}
                        className={`px-2.5 py-1 rounded-lg font-medium transition-colors border text-xs cursor-pointer ${
                          isDark ? 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-800' : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                        }`}
                      >
                        Weeks 1–6 (Mid-term)
                      </button>
                      <button
                        type="button"
                        onClick={selectAllWeeks}
                        className={`px-2.5 py-1 rounded-lg font-medium transition-colors border text-xs cursor-pointer ${
                          isDark ? 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-800' : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                        }`}
                      >
                        All 12 Weeks (Full Term)
                      </button>
                      <button
                        type="button"
                        onClick={deselectAllWeeks}
                        className={`px-2 py-1 rounded-lg text-xs cursor-pointer ${
                          isDark ? 'text-slate-400 hover:text-slate-200' : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  {/* 12-Week Interactive Pills */}
                  <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-12 gap-1.5">
                    {ALL_12_WEEKS.map(wNum => {
                      const isSelected = selectedWeeks.includes(wNum);
                      return (
                        <button
                          key={wNum}
                          type="button"
                          onClick={() => toggleWeekSelection(wNum)}
                          className={`py-2 px-1 rounded-xl text-xs font-semibold transition-all cursor-pointer text-center flex flex-col items-center justify-center gap-0.5 border ${
                            isSelected
                              ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                              : isDark
                              ? 'border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-700 hover:text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-slate-50'
                          }`}
                        >
                          <span className="text-[11px] font-bold">{wNum.replace('Week ', 'W')}</span>
                          <span className={`text-[9px] font-normal ${isSelected ? 'text-indigo-100' : 'text-slate-400'}`}>
                            {wNum}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Interactive NaCCA Strand/Sub-strand Checklist Header & View Controls */}
                <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800/80">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <label className={`text-xs font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                          NaCCA Curriculum Strands & Topics
                        </label>
                        <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                          isDark ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'
                        }`}>
                          {selectedWeeks.length} of {activeWeeksList.length} active
                        </span>
                      </div>
                      <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        Toggle topics or granular sub-topic chips to include or exclude from testing
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className={`flex items-center p-0.5 rounded-xl border text-xs shrink-0 ${
                        isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-100 border-slate-200'
                      }`}>
                        <button
                          type="button"
                          onClick={() => setScopeViewMode('weeks')}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
                            scopeViewMode === 'weeks'
                              ? 'bg-indigo-600 text-white shadow-xs'
                              : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          <span>Week View</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setScopeViewMode('strands')}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
                            scopeViewMode === 'strands'
                              ? 'bg-indigo-600 text-white shadow-xs'
                              : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <Layers className="w-3.5 h-3.5" />
                          <span>Strand View</span>
                        </button>
                      </div>

                      {/* AI Recommender button */}
                      <button
                        type="button"
                        onClick={handleAISuggestHighYieldScope}
                        disabled={isSuggestingTopics}
                        className="px-3 py-1.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-semibold rounded-xl flex items-center gap-1.5 shadow-xs transition-all cursor-pointer text-xs"
                      >
                        {isSuggestingTopics ? (
                          <>
                            <BouncingDots className="bg-slate-950" />
                            <span>Analyzing...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>AI High-Yield</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Search filter for topics */}
                  <div className="relative">
                    <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${isDark ? 'text-slate-500' : 'text-slate-400'}`} />
                    <input
                      type="text"
                      placeholder="Filter topics or sub-topics (e.g. mouse, hardware, word processing)..."
                      value={scopeSearchQuery}
                      onChange={(e) => setScopeSearchQuery(e.target.value)}
                      className={`w-full pl-8 pr-8 py-2 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 border transition-all ${
                        isDark ? 'bg-slate-900 border-slate-800 text-white placeholder-slate-500' : 'bg-white border-slate-200 text-slate-900 placeholder-slate-400'
                      }`}
                    />
                    {scopeSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setScopeSearchQuery('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white text-xs"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>

                {/* 3. The Interactive Topic Checklist Grid */}
                {scopeViewMode === 'weeks' ? (
                  /* Week-by-Week View with Toggleable Chips & Cards */
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[46vh] overflow-y-auto pr-1">
                    {filteredWeeks.length === 0 ? (
                      <div className={`col-span-2 py-8 text-center text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        No curriculum topics match "{scopeSearchQuery}".
                      </div>
                    ) : (
                      filteredWeeks.map(w => {
                        const isSelected = selectedWeeks.includes(w.week_number);
                        const excludedSubs = excludedSubTopics[w.week_number] || [];
                        const subTopics = w.sub_topics || [];

                        return (
                          <div
                            key={w.week_number}
                            onClick={() => toggleWeekSelection(w.week_number)}
                            className={`p-3.5 rounded-xl border text-left cursor-pointer transition-all flex flex-col justify-between gap-2.5 ${
                              isSelected
                                ? isDark
                                  ? 'border-indigo-500 bg-indigo-950/40 ring-1 ring-indigo-500/30'
                                  : 'border-indigo-600 bg-indigo-50/50 ring-1 ring-indigo-500/20 shadow-xs'
                                : isDark
                                ? 'border-slate-800 bg-slate-900/60 hover:border-slate-700 hover:bg-slate-900'
                                : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60 shadow-xs'
                            }`}
                          >
                            <div className="flex items-start gap-3 min-w-0">
                              {/* Checkbox badge */}
                              <div className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                                isSelected
                                  ? 'bg-indigo-600 text-white shadow-xs'
                                  : isDark ? 'border border-slate-700 bg-slate-800' : 'border border-slate-300 bg-white'
                              }`}>
                                {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className={`text-[10px] font-mono font-bold uppercase tracking-wider ${
                                    isSelected ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-400'
                                  }`}>
                                    {w.week_number}
                                  </span>
                                  <span className="opacity-30">·</span>
                                  <h4 className={`text-xs font-semibold leading-snug ${
                                    isSelected ? (isDark ? 'text-white' : 'text-slate-900') : (isDark ? 'text-slate-300' : 'text-slate-800')
                                  }`}>
                                    {w.topic}
                                  </h4>
                                </div>
                              </div>
                            </div>

                            {/* Granular Sub-Topic Chips */}
                            {subTopics.length > 0 && (
                              <div className="flex items-center gap-1.5 flex-wrap pl-8">
                                {subTopics.map(sub => {
                                  const isExcluded = excludedSubs.includes(sub);
                                  const isChipActive = isSelected && !isExcluded;

                                  return (
                                    <button
                                      key={sub}
                                      type="button"
                                      onClick={(e) => toggleSubTopic(w.week_number, sub, e)}
                                      className={`text-[10px] px-2 py-0.5 rounded-lg font-medium border transition-colors inline-flex items-center gap-1 cursor-pointer ${
                                        isChipActive
                                          ? isDark
                                            ? 'bg-indigo-950 text-indigo-300 border-indigo-700'
                                            : 'bg-indigo-100 text-indigo-800 border-indigo-200'
                                          : isDark
                                          ? 'bg-slate-800 text-slate-500 border-slate-700 line-through opacity-60'
                                          : 'bg-slate-100 text-slate-400 border-slate-200 line-through opacity-60'
                                      }`}
                                      title="Toggle to include or exclude this specific sub-topic"
                                    >
                                      {isChipActive ? <Check className="w-2.5 h-2.5 stroke-[3]" /> : <X className="w-2.5 h-2.5" />}
                                      <span>{sub}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                ) : (
                  /* Strand-by-Strand View */
                  <div className="space-y-3 max-h-[46vh] overflow-y-auto pr-1">
                    {groupedStrands.map(({ strand, weeks }) => {
                      const allStrandWeeksSelected = weeks.every(w => selectedWeeks.includes(w.week_number));
                      const someStrandWeeksSelected = weeks.some(w => selectedWeeks.includes(w.week_number));

                      return (
                        <div
                          key={strand}
                          className={`p-4 rounded-xl border space-y-3 ${
                            isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50/60 border-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between flex-wrap gap-2">
                            <div className="flex items-center gap-2">
                              <Layers className="w-4 h-4 text-indigo-500" />
                              <h4 className={`text-xs font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>{strand}</h4>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const strandWeekNums = weeks.map(w => w.week_number);
                                if (allStrandWeeksSelected) {
                                  setSelectedWeeks(prev => prev.filter(wNum => !strandWeekNums.includes(wNum)));
                                } else {
                                  setSelectedWeeks(prev => Array.from(new Set([...prev, ...strandWeekNums])));
                                }
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                                allStrandWeeksSelected
                                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                                  : someStrandWeeksSelected
                                  ? isDark ? 'bg-indigo-950 text-indigo-300 border-indigo-700' : 'bg-indigo-100 text-indigo-800 border-indigo-200'
                                  : isDark ? 'bg-slate-800 text-slate-400 border-slate-700' : 'bg-white text-slate-700 border-slate-200'
                              }`}
                            >
                              {allStrandWeeksSelected ? '✓ Entire Strand Selected' : '+ Select Entire Strand'}
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {weeks.map(w => {
                              const isSelected = selectedWeeks.includes(w.week_number);
                              return (
                                <div
                                  key={w.week_number}
                                  onClick={() => toggleWeekSelection(w.week_number)}
                                  className={`p-2.5 rounded-xl border text-xs cursor-pointer flex items-center gap-2.5 transition-all ${
                                    isSelected
                                      ? isDark ? 'bg-indigo-950/40 border-indigo-500/50 text-indigo-200' : 'bg-indigo-50 border-indigo-400 text-indigo-900 font-medium shadow-xs'
                                      : isDark ? 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700' : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 shadow-xs'
                                  }`}
                                >
                                  <div className={`w-4 h-4 rounded flex items-center justify-center text-[10px] shrink-0 ${
                                    isSelected ? 'bg-indigo-600 text-white' : isDark ? 'border border-slate-700' : 'border border-slate-300'
                                  }`}>
                                    {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                                  </div>
                                  <span className="font-bold font-mono text-[11px] opacity-70 shrink-0">{w.week_number}:</span>
                                  <span className="truncate">{w.topic}</span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* 4. Collapsible "Custom Topics / Free Text" Accordion */}
                <div className={`rounded-xl border transition-all ${
                  isDark ? 'border-slate-800 bg-slate-900/40' : 'border-slate-200 bg-slate-50/60'
                }`}>
                  <button
                    type="button"
                    onClick={() => setShowCustomTopicsAccordion(!showCustomTopicsAccordion)}
                    className="w-full p-4 flex items-center justify-between text-left cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <Edit3 className="w-4 h-4 text-indigo-500" />
                      <div>
                        <span className={`text-xs font-semibold block ${isDark ? 'text-white' : 'text-slate-900'}`}>
                          Custom Topics / Free Text (Optional)
                        </span>
                        <span className={`text-xs block ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                          Paste custom school topics, experimental labs, or manual assessment strands
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {scratchTopics.trim() && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-semibold border border-indigo-200 dark:bg-indigo-950 dark:text-indigo-300">
                          Custom text active
                        </span>
                      )}
                      {showCustomTopicsAccordion ? (
                        <ChevronUp className="w-4 h-4 text-slate-500" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-500" />
                      )}
                    </div>
                  </button>

                  {showCustomTopicsAccordion && (
                    <div className={`p-4 pt-2 border-t space-y-3 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                      <textarea
                        rows={3}
                        value={scratchTopics}
                        onChange={(e) => setScratchTopics(e.target.value)}
                        placeholder="Enter custom topics separated by commas (e.g. Field trip on Soil Erosion, Acid-Base Titration Lab)..."
                        className={`w-full p-3 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 border transition-all ${
                          isDark ? 'bg-slate-950 border-slate-700 text-white placeholder-slate-500' : 'bg-white border-slate-300 text-slate-800 placeholder-slate-400'
                        }`}
                      />
                      <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        Enter key concepts or standards separated by commas. Our AI will distribute questions evenly across both curriculum standards and custom topics.
                      </p>
                    </div>
                  )}
                </div>

                {/* 5. Dynamic Scope Feedback Banner */}
                <div className={`flex items-center justify-between p-4 border rounded-xl text-xs gap-3 flex-wrap ${
                  isDark ? 'bg-emerald-950/40 border-emerald-800/80' : 'bg-emerald-50 border border-emerald-200'
                }`}>
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="font-semibold text-emerald-800 dark:text-emerald-200">
                      {topicCount > 0 ? (
                        <>
                          Selected: {topicCount} Topics • Approx. {mcqsPerTopic} MCQs each ({objectiveCount} total) • Section B: {theoryCount} Questions
                        </>
                      ) : (
                        <>No topics selected • Choose weeks/topics above or add custom content</>
                      )}
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 px-2.5 py-1 rounded-full bg-emerald-100/80 dark:bg-emerald-900/60 border border-emerald-300 dark:border-emerald-700">
                    Ready for blueprint
                  </span>
                </div>

                {/* 6. Step Navigation Buttons */}
                <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className={`border border-slate-300 text-slate-700 font-medium px-4 py-2 rounded-xl hover:bg-slate-50 text-xs transition-all cursor-pointer ${
                      isDark ? 'dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800' : ''
                    }`}
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(4)}
                    disabled={topicCount === 0 && !scratchTopics.trim()}
                    className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white text-xs font-semibold rounded-xl flex items-center gap-2 transition-all cursor-pointer shadow-sm active:scale-[0.99] disabled:opacity-50 disabled:pointer-events-none"
                  >
                    <span>Examination Blueprint</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

              </div>
            </div>
          );
        })()}

        {/* STEP 4: Examination Blueprint Configuration */}
        {step === 4 && (
          <div className="max-w-2xl mx-auto space-y-6 animate-in fade-in duration-200">
            <div>
              <h2 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>Examination Blueprint & Structure</h2>
              <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Configure cognitive difficulty, Section A & B allocations, and choice rules.</p>
            </div>

            <div className="space-y-4">
              <div>
                <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Exam Title</label>
                <input
                  type="text"
                  value={examTitle}
                  onChange={(e) => setExamTitle(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl text-xs font-medium focus:outline-none focus:border-emerald-500 border ${
                    isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900 shadow-sm'
                  }`}
                />
              </div>

              {/* Cognitive Difficulty Level */}
              <div>
                <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Cognitive Level / Target Difficulty</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Foundation', 'Standard', 'Challenging'] as const).map(diff => (
                    <button
                      key={diff}
                      type="button"
                      onClick={() => setDifficulty(diff)}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                        difficulty === diff
                          ? 'bg-emerald-600 text-white border-emerald-500 shadow-md shadow-emerald-950/20'
                          : (isDark ? 'bg-slate-900 text-slate-400 border-slate-800 hover:bg-slate-800' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 shadow-sm')
                      }`}
                    >
                      {diff}
                    </button>
                  ))}
                </div>
              </div>

              {/* Question Count & Mark Weighting */}
              <div className="grid grid-cols-2 gap-3">
                <div className={`p-3 rounded-xl border space-y-2 ${
                  isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
                }`}>
                  <div className="flex justify-between items-center">
                    <span className={`text-xs font-bold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>Section A (MCQs)</span>
                    <span className={`text-xs font-bold ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>{sectionAMarks} Marks</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[10, 20, 40].map(cnt => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => {
                          setObjectiveCount(cnt);
                          setSectionAMarks(cnt);
                        }}
                        className={`py-1.5 rounded-lg text-xs font-bold border transition-all ${
                          objectiveCount === cnt
                            ? 'bg-emerald-600 text-white border-emerald-500'
                            : (isDark ? 'bg-slate-950 text-slate-400 border-slate-800' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100')
                        }`}
                      >
                        {cnt} Qs
                      </button>
                    ))}
                  </div>
                </div>

                <div className={`p-3 rounded-xl border space-y-2 ${
                  isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
                }`}>
                  <div className="flex justify-between items-center">
                    <span className={`text-xs font-bold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>Section B (Theory)</span>
                    <span className={`text-xs font-bold ${isDark ? 'text-teal-400' : 'text-teal-700'}`}>{sectionBMarks} Marks</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[3, 4, 5].map(cnt => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setTheoryCount(cnt)}
                        className={`py-1.5 rounded-lg text-xs font-bold border transition-all ${
                          theoryCount === cnt
                            ? 'bg-teal-600 text-white border-teal-500'
                            : (isDark ? 'bg-slate-950 text-slate-400 border-slate-800' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100')
                        }`}
                      >
                        {cnt} Qs
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Section B Choice Rules */}
              <div>
                <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Section B Answering Rule</label>
                <select
                  value={sectionBRule}
                  onChange={(e) => setSectionBRule(e.target.value)}
                  className={`w-full px-3 py-2.5 rounded-xl text-xs focus:outline-none focus:border-emerald-500 border ${
                    isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900 shadow-sm'
                  }`}
                >
                  {SECTION_B_RULE_PRESETS.map(rule => (
                    <option key={rule} value={rule}>{rule}</option>
                  ))}
                </select>
              </div>

              {/* Reading Passage & Essay Prompts */}
              <div className="space-y-2">
                <div className={`flex items-center justify-between p-3 border rounded-xl ${
                  isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
                }`}>
                  <div>
                    <span className={`text-xs font-bold block ${isDark ? 'text-slate-200' : 'text-slate-900'}`}>Include Reading Comprehension Passage</span>
                    <span className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Generates a relevant passage for Section B questions</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={includePassage}
                    onChange={(e) => setIncludePassage(e.target.checked)}
                    className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                  />
                </div>

                <div className={`flex items-center justify-between p-3 border rounded-xl ${
                  isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
                }`}>
                  <div>
                    <span className={`text-xs font-bold block ${isDark ? 'text-slate-200' : 'text-slate-900'}`}>Include Composition / Essay Prompts</span>
                    <span className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Generates 2-3 essay choices (Letter Writing, Debate, Article)</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={includeEssayPrompts}
                    onChange={(e) => setIncludeEssayPrompts(e.target.checked)}
                    className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-between pt-4">
              <button
                onClick={() => setStep(3)}
                className={`px-4 py-2 text-xs font-semibold rounded-xl border transition-colors ${
                  isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700' : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300 shadow-sm'
                }`}
              >
                Back
              </button>
              <button
                onClick={() => setStep(5)}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-lg shadow-emerald-950/20"
              >
                <span>School Header & Finalize</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 5: School Header & Instructions */}
        {step === 5 && (
          <div className="max-w-2xl mx-auto space-y-6 animate-in fade-in duration-200">
            <div>
              <h2 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>School Header & Candidate Instructions</h2>
              <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Customize the printed exam heading and instructions.</p>
            </div>

            <div className="space-y-4">
              <div>
                <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>School / Institution Name</label>
                <input
                  type="text"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  placeholder="e.g. ST. AUGUSTINE BASIC SCHOOL, ACCRA"
                  className={`w-full px-3 py-2 rounded-xl text-xs font-medium focus:outline-none focus:border-emerald-500 border ${
                    isDark ? 'bg-slate-900 border-slate-700 text-white placeholder-slate-500' : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400 shadow-sm'
                  }`}
                />
              </div>

              <div>
                <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>General Instructions to Candidates</label>
                <input
                  type="text"
                  value={customInstructions}
                  onChange={(e) => setCustomInstructions(e.target.value)}
                  placeholder="e.g. Answer all questions in Section A and Section B as directed."
                  className={`w-full px-3 py-2 rounded-xl text-xs font-medium focus:outline-none focus:border-emerald-500 border ${
                    isDark ? 'bg-slate-900 border-slate-700 text-white placeholder-slate-500' : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400 shadow-sm'
                  }`}
                />
              </div>

              <div>
                <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Special Teacher Instructions / Focus Areas</label>
                <textarea
                  rows={3}
                  value={teacherNotesPrompt}
                  onChange={(e) => setTeacherNotesPrompt(e.target.value)}
                  placeholder="e.g. Emphasize experimental analysis in Science Q1, focus 30% of Math on fractions..."
                  className={`w-full p-3 rounded-xl text-xs focus:outline-none focus:border-emerald-500 border ${
                    isDark ? 'bg-slate-900 border-slate-700 text-white placeholder-slate-500' : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400 shadow-sm'
                  }`}
                />
              </div>

              {/* Summary Card */}
              <div className={`p-4 rounded-2xl border text-xs space-y-1.5 ${
                isDark 
                  ? 'bg-gradient-to-r from-emerald-950/30 to-teal-950/30 border-emerald-500/30' 
                  : 'bg-gradient-to-r from-emerald-50 to-teal-50 border-emerald-200 shadow-sm'
              }`}>
                <div className={`flex justify-between font-bold ${isDark ? 'text-emerald-300' : 'text-emerald-800'}`}>
                  <span>{schoolName}</span>
                  <span>{selectedTerm} - {academicYear}</span>
                </div>
                <div className={isDark ? 'text-slate-300' : 'text-slate-700'}>
                  {selectedGrade} • {selectedSubject} • {objectiveCount} MCQs • {theoryCount} Theory Questions • {duration} • {difficulty} Level
                </div>
              </div>
            </div>

            <div className="flex justify-between pt-4">
              <button
                onClick={() => setStep(4)}
                className={`px-4 py-2 text-xs font-semibold rounded-xl border transition-colors ${
                  isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700' : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300 shadow-sm'
                }`}
              >
                Back
              </button>
              <button
                onClick={handleGenerateExam}
                disabled={isGenerating}
                className="px-6 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-sm font-bold rounded-xl flex items-center gap-2 shadow-xl shadow-emerald-950/20 cursor-pointer"
              >
                {isGenerating ? (
                  <>
                    <BouncingDots className="bg-white" />
                    <span>Writing comprehensive examination paper...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Generate Examination Paper</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* STEP 6: Interactive Review, Set Generator, Online Publish & Export */}
        {step === 6 && currentExam && (
          <div className="space-y-5 animate-in fade-in duration-200">
            {/* Top Command Bar */}
            <div className={`rounded-2xl border overflow-hidden no-print shadow-xs ${
              isDark ? 'bg-[#0f1422] border-slate-800' : 'bg-white border-slate-200'
            }`}>
              {/* Row 1: Primary Document State & Primary Export Hub */}
              <div className={`p-3.5 flex items-center justify-between gap-3 flex-wrap border-b ${
                isDark ? 'border-slate-800/80 bg-[#0f1422]' : 'border-slate-100 bg-slate-50/70'
              }`}>
                {/* Left: Document Mode (Student Paper vs Marking Scheme), Variant Set, & Marks */}
                <div className="flex items-center gap-2 flex-wrap">
                  {/* Student Paper vs Marking Scheme Segmented Pill */}
                  <div className={`flex items-center p-1 rounded-xl border text-xs font-semibold ${
                    isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-100 border-slate-200'
                  }`}>
                    <button
                      type="button"
                      onClick={() => setActiveTabReview('paper')}
                      className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                        activeTab === 'paper'
                          ? isDark ? 'bg-slate-800 text-white shadow-xs' : 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Student Paper</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTabReview('scheme')}
                      className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                        activeTab === 'scheme'
                          ? isDark ? 'bg-slate-800 text-rose-300 shadow-xs' : 'bg-white text-rose-700 shadow-xs'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Marking Scheme</span>
                    </button>
                  </div>

                  {/* Set A / Set B Variant Switcher */}
                  <div className={`flex items-center p-1 rounded-xl border text-xs font-semibold ${
                    isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-100 border-slate-200'
                  }`}>
                    <button
                      type="button"
                      onClick={() => setActiveSet('Set A')}
                      className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                        activeSet === 'Set A' 
                          ? isDark ? 'bg-slate-800 text-white shadow-xs font-bold' : 'bg-white text-slate-900 shadow-xs font-bold'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Set A
                    </button>
                    {examSetB ? (
                      <button
                        type="button"
                        onClick={() => setActiveSet('Set B')}
                        className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                          activeSet === 'Set B' 
                            ? isDark ? 'bg-slate-800 text-white shadow-xs font-bold' : 'bg-white text-slate-900 shadow-xs font-bold'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Set B
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleGenerateSetB}
                        className={`px-2 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 transition-all cursor-pointer text-amber-400 hover:text-amber-300`}
                        title="Generate Anti-Cheating Shuffled Variant Set B"
                      >
                        <Shuffle className="w-3 h-3" />
                        <span>+ Set B</span>
                      </button>
                    )}
                  </div>

                  {/* Live Marks Tally Badge */}
                  <div className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs text-slate-400 bg-slate-900/40 border-slate-800">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    <span>Sec A: {currentExam.objectiveQuestions.length}m</span>
                    <span>·</span>
                    <span>Sec B: {currentExam.theoryQuestions.reduce((acc, q) => acc + (q.totalMarks || 0), 0)}m</span>
                    <span>·</span>
                    <span className="text-white font-bold">
                      {currentExam.objectiveQuestions.length + currentExam.theoryQuestions.reduce((acc, q) => acc + (q.totalMarks || 0), 0)} Marks
                    </span>
                  </div>
                </div>

                {/* Right: Print & Export Actions */}
                <div className="flex items-center gap-2 flex-wrap">
                  {/* OMR Bubble Sheet */}
                  <button
                    type="button"
                    onClick={() => setShowOmrModal(true)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-all cursor-pointer ${
                      isDark 
                        ? 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700' 
                        : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                    title="Print OMR Bubble Answer Sheet for Section A"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-slate-400" />
                    <span>OMR Sheet</span>
                  </button>

                  {/* Export Word (.docx) */}
                  <button
                    type="button"
                    onClick={() => handleExportDocx(activeTab === 'scheme')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-all cursor-pointer ${
                      isDark 
                        ? 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700' 
                        : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                    title="Export Official Paper to Microsoft Word (.docx)"
                  >
                    <Download className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Word (.docx)</span>
                  </button>

                  {/* Publish Online PIN */}
                  <button
                    type="button"
                    onClick={handlePublishToStudentPortal}
                    disabled={isPublishing}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-all cursor-pointer ${
                      isDark 
                        ? 'bg-emerald-950/40 text-emerald-300 border-emerald-500/30 hover:bg-emerald-900/40' 
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                    }`}
                    title="Publish Section A online to student portal"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isPublishing ? 'Publishing...' : 'Publish PIN'}</span>
                  </button>

                  {/* Print / PDF (Primary Hero Button) */}
                  <button
                    type="button"
                    onClick={handlePrint}
                    className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                    title="Print / Save Exam Paper to PDF"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print / PDF</span>
                  </button>
                </div>
              </div>

              {/* Row 2: Secondary Formatting Ribbon */}
              <div className={`p-2.5 sm:px-3.5 flex items-center justify-between gap-3 flex-wrap text-xs ${
                isDark ? 'bg-slate-900/40' : 'bg-white'
              }`}>
                {/* Left: Quick Insertion Tools & Modals */}
                <div className="flex items-center gap-2 flex-wrap">
                  {/* School Crest & Header */}
                  <button
                    type="button"
                    onClick={() => setShowBrandingModal(true)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 border transition-all cursor-pointer ${
                      isDark 
                        ? 'bg-slate-900/80 border-slate-800 text-slate-300 hover:bg-slate-800' 
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Palette className="w-3.5 h-3.5 text-indigo-400" />
                    <span>School Header</span>
                  </button>

                  {/* Add Diagram Question */}
                  <button
                    type="button"
                    onClick={() => setShowAddDiagramModal(true)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 border transition-all cursor-pointer ${
                      isDark 
                        ? 'bg-slate-900/80 border-slate-800 text-slate-300 hover:bg-slate-800' 
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-teal-400" />
                    <span>+ Diagram</span>
                  </button>

                  {/* Blueprint Health & Cognitive Radar */}
                  <button
                    type="button"
                    onClick={() => setShowBlueprintHealthDrawer(!showBlueprintHealthDrawer)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 border transition-all cursor-pointer ${
                      showBlueprintHealthDrawer
                        ? 'bg-amber-500/15 text-amber-400 border-amber-500/30 font-semibold'
                        : isDark
                        ? 'bg-slate-900/80 border-slate-800 text-slate-300 hover:bg-slate-800'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                    title="View Cognitive Distribution and Blueprint Health Radar"
                  >
                    <BarChart3 className="w-3.5 h-3.5 text-amber-400" />
                    <span>Blueprint Health</span>
                    {blueprintHealth && (
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-300 font-mono">
                        {blueprintHealth.totalMarks}m
                      </span>
                    )}
                  </button>

                  {/* NaCCA Codes Toggle */}
                  <button
                    type="button"
                    onClick={() => setShowCurriculumBadges(!showCurriculumBadges)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 border transition-all cursor-pointer ${
                      showCurriculumBadges 
                        ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30 font-semibold' 
                        : isDark 
                        ? 'bg-slate-900/80 border-slate-800 text-slate-400 hover:bg-slate-800' 
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                    title="Toggle Curriculum Indicator Badges on questions"
                  >
                    {showCurriculumBadges ? <Eye className="w-3.5 h-3.5 text-indigo-400" /> : <EyeOff className="w-3.5 h-3.5" />}
                    <span>NaCCA Codes</span>
                  </button>

                  {/* Adjust Setup */}
                  <button
                    type="button"
                    onClick={() => setStep(4)}
                    className="px-2 py-1 rounded-lg text-xs font-medium text-slate-400 hover:text-slate-200 transition-all cursor-pointer flex items-center gap-1"
                  >
                    <Undo2 className="w-3 h-3" />
                    <span>Adjust</span>
                  </button>
                </div>

                {/* Right: Typography, Density & Spacing Controls */}
                <div className="flex items-center gap-3 flex-wrap">
                  {/* Scale / Density */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-slate-400">Scale:</span>
                    <div className={`flex items-center p-0.5 rounded-lg border text-xs ${
                      isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-100 border-slate-200'
                    }`}>
                      {(['compact', 'standard', 'large'] as const).map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setPaperScale(s)}
                          className={`px-2 py-0.5 rounded text-[11px] font-medium capitalize transition-all cursor-pointer ${
                            paperScale === s 
                              ? isDark ? 'bg-slate-800 text-white font-bold shadow-xs' : 'bg-white text-slate-900 font-bold shadow-xs'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {s === 'compact' ? 'Saver' : s}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* MCQ Columns */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-slate-400">MCQ:</span>
                    <div className={`flex items-center p-0.5 rounded-lg border text-xs ${
                      isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-100 border-slate-200'
                    }`}>
                      <button
                        type="button"
                        onClick={() => setColumnLayout('2-col')}
                        className={`px-2 py-0.5 rounded text-[11px] font-medium transition-all cursor-pointer ${
                          columnLayout === '2-col' 
                            ? isDark ? 'bg-slate-800 text-white font-bold shadow-xs' : 'bg-white text-slate-900 font-bold shadow-xs'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                        title="2-Column Eco Grid (Cuts Paper Usage by 50%)"
                      >
                        2-Col Eco
                      </button>
                      <button
                        type="button"
                        onClick={() => setColumnLayout('1-col')}
                        className={`px-2 py-0.5 rounded text-[11px] font-medium transition-all cursor-pointer ${
                          columnLayout === '1-col' 
                            ? isDark ? 'bg-slate-800 text-white font-bold shadow-xs' : 'bg-white text-slate-900 font-bold shadow-xs'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        1-Col
                      </button>
                    </div>
                  </div>

                  {/* Answer Lines (Student Paper only) */}
                  {activeTab !== 'scheme' && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-slate-400">Lines:</span>
                      <div className={`flex items-center p-0.5 rounded-lg border text-xs ${
                        isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-100 border-slate-200'
                      }`}>
                        {(['full', 'compact', 'none'] as const).map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => setDottedLinesDensity(d)}
                            className={`px-2 py-0.5 rounded text-[11px] font-medium capitalize transition-all cursor-pointer ${
                              dottedLinesDensity === d 
                                ? isDark ? 'bg-slate-800 text-white font-bold shadow-xs' : 'bg-white text-slate-900 font-bold shadow-xs'
                                : 'text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {d}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Blueprint Health & Cognitive Distribution Drawer */}
            {showBlueprintHealthDrawer && blueprintHealth && (
              <div className={`p-5 rounded-3xl border space-y-4 no-print animate-in slide-in-from-top-4 duration-200 ${
                isDark ? 'bg-slate-900/95 border-amber-500/30' : 'bg-amber-50/70 border-amber-200 shadow-sm'
              }`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/20">
                      <BarChart3 className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className={`text-sm font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                        Examination Blueprint Health & Bloom's Cognitive Distribution
                      </h4>
                      <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        Real-time pedagogical balance aligned with WAEC & NaCCA assessment frameworks
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowBlueprintHealthDrawer(false)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Cognitive Distribution Progress Bars */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className={`p-3 rounded-2xl border ${
                    isDark ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200'
                  }`}>
                    <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                      <span className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400">
                        <span>🧠 Knowledge & Recall</span>
                      </span>
                      <span className="font-mono">{blueprintHealth.knowledgePct}%</span>
                    </div>
                    <div className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${blueprintHealth.knowledgePct}%` }} />
                    </div>
                    <span className="text-[10px] text-slate-400 mt-1 block">Definitions, names, direct facts</span>
                  </div>

                  <div className={`p-3 rounded-2xl border ${
                    isDark ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200'
                  }`}>
                    <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                      <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                        <span>💡 Understanding & Concept</span>
                      </span>
                      <span className="font-mono">{blueprintHealth.understandingPct}%</span>
                    </div>
                    <div className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${blueprintHealth.understandingPct}%` }} />
                    </div>
                    <span className="text-[10px] text-slate-400 mt-1 block">Explanations, descriptions, meanings</span>
                  </div>

                  <div className={`p-3 rounded-2xl border ${
                    isDark ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200'
                  }`}>
                    <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                      <span className="flex items-center gap-1.5 text-purple-600 dark:text-purple-400">
                        <span>🔬 Application & Problem Solving</span>
                      </span>
                      <span className="font-mono">{blueprintHealth.applicationPct}%</span>
                    </div>
                    <div className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-purple-500 rounded-full transition-all" style={{ width: `${blueprintHealth.applicationPct}%` }} />
                    </div>
                    <span className="text-[10px] text-slate-400 mt-1 block">Calculations, diagrams, evaluations</span>
                  </div>
                </div>

                {/* Exam Pacing & Strand Coverage */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                  <div className="flex items-center gap-4 flex-wrap">
                    <span className="flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-cyan-500" />
                      <span className="font-bold">Total Time:</span> {blueprintHealth.totalMinutes} mins (~{blueprintHealth.minsPerMark} min/mark)
                    </span>
                    <span className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      <span className="font-bold">Total Questions:</span> {blueprintHealth.totalObj} MCQs + {blueprintHealth.totalTheory} Theory
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-bold text-slate-400">Strands Covered:</span>
                    {Object.entries(blueprintHealth.strandCounts).slice(0, 4).map(([str, cnt]) => (
                      <span key={str} className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {str.split(' ')[0]}: {cnt}Q
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Published Online PIN Alert Banner */}
            {publishedPin && (
              <div className={`p-4 rounded-2xl border flex items-center justify-between flex-wrap gap-3 no-print animate-in fade-in duration-200 ${
                isDark 
                  ? 'bg-emerald-950/70 border-emerald-500/50' 
                  : 'bg-emerald-50 border-emerald-300 shadow-sm'
              }`}>
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-lg ${
                    isDark ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-100 text-emerald-800'
                  }`}>
                    {publishedPin}
                  </div>
                  <div>
                    <h4 className={`text-xs font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>Exam Live in Student Portal!</h4>
                    <p className={`text-[11px] ${isDark ? 'text-emerald-300' : 'text-emerald-800'}`}>
                      Students can enter PIN <strong>{publishedPin}</strong> at <code>/student</code> to take Section A online with instant auto-grading.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(publishedPin);
                      showSuccess('PIN copied to clipboard!');
                    }}
                    className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    Copy PIN
                  </button>
                  {setActiveTab && (
                    <button
                      onClick={() => setActiveTab(AppMode.ACTIVE_ASSIGNMENTS)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1 cursor-pointer border ${
                        isDark 
                          ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700' 
                          : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                      }`}
                    >
                      <ExternalLink className="w-3 h-3" />
                      View Live Results
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Printable Exam Paper Container */}
            <div 
              id="exam-paper-container"
              className={`bg-white text-slate-950 font-serif max-w-4xl mx-auto shadow-2xl relative transition-all ${
                paperScale === 'compact' 
                  ? 'p-4 sm:p-8 space-y-4 text-[12px]' 
                  : paperScale === 'large'
                  ? 'p-8 sm:p-14 space-y-8 text-[15px]'
                  : 'p-6 sm:p-12 space-y-6 text-[13px]'
              }`}
              style={{
                border: '3px double #0f172a',
                outline: '1px solid #0f172a',
                outlineOffset: '4px'
              }}
            >
              {/* Quick Teacher Answer Key Strip (Marking Scheme Mode Only) */}
              {activeTab === 'scheme' && (
                <div className="no-print p-3 bg-emerald-50 border border-emerald-300 rounded-xl flex items-center justify-between flex-wrap gap-2 text-xs font-sans shadow-sm">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-emerald-950 uppercase tracking-wider flex items-center gap-1">
                      <CheckCheck className="w-4 h-4 text-emerald-600" />
                      Staffroom Quick Answer Key:
                    </span>
                    <div className="flex items-center gap-1.5 flex-wrap font-mono font-bold text-emerald-900 text-xs">
                      {currentExam.objectiveQuestions.map(q => (
                        <span key={q.id} className="px-1.5 py-0.5 bg-emerald-100/90 border border-emerald-300 rounded">
                          {q.questionNumber}:{q.correctAnswer}
                        </span>
                      ))}
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      const textKey = currentExam.objectiveQuestions
                        .map(q => `${q.questionNumber}.${q.correctAnswer}`)
                        .join(', ');
                      navigator.clipboard.writeText(textKey);
                      setCopiedKey(true);
                      setTimeout(() => setCopiedKey(false), 2500);
                      showSuccess('Answer Key copied to clipboard!');
                    }}
                    className="px-2.5 py-1 bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg font-bold flex items-center gap-1 cursor-pointer transition-all shrink-0"
                  >
                    {copiedKey ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey ? 'Copied!' : 'Copy Key'}</span>
                  </button>
                </div>
              )}

              {/* Header */}
              <div className="flex items-center justify-between gap-4 border-b-2 border-slate-950 pb-3">
                {/* Left Logo / Crest */}
                <div className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 flex items-center justify-center border border-slate-300 rounded p-1 bg-slate-50">
                  {renderSchoolCrest()}
                </div>

                {/* Centered Exam Title Block */}
                <div className="flex-1 text-center space-y-0.5">
                  <h2 className="text-base sm:text-lg font-black uppercase tracking-tight text-slate-950 underline decoration-slate-900 underline-offset-2">
                    {currentExam.schoolName || 'BASIC EDUCATION SCHOOL'}
                  </h2>
                  <h3 className="text-xs sm:text-sm font-bold text-slate-950 uppercase tracking-wide underline decoration-slate-900 underline-offset-2">
                    {currentExam.examTitle.toUpperCase()} {currentExam.setName ? `[${currentExam.setName.toUpperCase()}] ` : ''}- {currentExam.term?.toUpperCase() || 'TERM 1'} ({currentExam.academicYear || '2026/2027'})
                  </h3>
                  <div className="text-xs sm:text-sm font-bold text-slate-950 uppercase tracking-wider underline decoration-slate-900 underline-offset-2">
                    SUBJECT: {currentExam.subject.toUpperCase()}
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-slate-950 uppercase tracking-wider underline decoration-slate-900 underline-offset-2">
                    GRADE: {currentExam.gradeLevel.toUpperCase()}
                  </div>
                </div>

                {/* Right Duration Badge */}
                <div className="w-16 sm:w-20 shrink-0 text-right text-[11px] font-bold text-slate-700 hidden sm:block">
                  <span className="block">TIME:</span>
                  <span className="text-slate-950">{currentExam.duration}</span>
                </div>
              </div>

              {/* Name & Date Row */}
              {activeTab !== 'scheme' ? (
                <div className="pt-1 pb-1 text-xs sm:text-sm font-bold text-slate-950 flex justify-between items-baseline gap-4">
                  <div className="flex-1 flex items-baseline gap-2">
                    <span className="shrink-0 font-bold">Name:</span>
                    <span className="flex-1 border-b border-dotted border-slate-700 inline-block h-3.5"></span>
                  </div>
                  <div className="w-48 sm:w-64 flex items-baseline gap-2">
                    <span className="shrink-0 font-bold">Date:</span>
                    <span className="flex-1 border-b border-dotted border-slate-700 inline-block h-3.5"></span>
                  </div>
                </div>
              ) : (
                <div className="py-1.5 bg-rose-50 border border-rose-300 text-rose-900 font-bold text-xs text-center uppercase tracking-widest">
                  *** OFFICIAL CONFIDENTIAL TEACHER MARKING SCHEME & MODEL ANSWERS ***
                </div>
              )}

              {/* Heavy dividing line */}
              <div className="h-0.5 w-full bg-slate-950 -mt-2"></div>

              {/* SECTION A */}
              <div className="space-y-3">
                <div className="text-center space-y-0.5">
                  <h3 className="text-sm sm:text-base font-black italic underline uppercase tracking-wider text-slate-950">
                    SECTION A
                  </h3>
                  <p className="text-xs sm:text-sm font-bold italic underline text-slate-950">
                    Choose the correct answer. (1 mark each)
                  </p>
                </div>

                {activeTab === 'scheme' ? (
                  /* Section A Marking Table */
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-2">
                    {currentExam.objectiveQuestions.map((q, idx) => (
                      <div key={q.id} className="p-2.5 rounded bg-slate-50 border border-slate-200 flex items-start gap-2">
                        <span className="font-bold text-slate-900 w-6 shrink-0">{q.questionNumber || idx + 1}.</span>
                        <div className="flex-1">
                          <span className="px-2 py-0.5 rounded font-black bg-emerald-100 text-emerald-900 mr-2">
                            [{q.correctAnswer}]
                          </span>
                          <span className="text-slate-800">{q.options.find(o => o.label === q.correctAnswer)?.text}</span>
                          {q.indicator && (
                            <span className="ml-2 text-[10px] bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded font-mono font-bold">
                              {q.indicator}
                            </span>
                          )}
                          {q.explanation && (
                            <p className="text-[11px] text-slate-500 mt-1 italic">{q.explanation}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  /* Section A Questions Layout */
                  (() => {
                    const total = currentExam.objectiveQuestions.length;
                    const mid = Math.ceil(total / 2);
                    const col1 = currentExam.objectiveQuestions.slice(0, mid);
                    const col2 = currentExam.objectiveQuestions.slice(mid);

                    const renderQ = (q: ExamObjectiveQuestion, idx: number) => (
                      <div key={q.id} className="group relative leading-snug space-y-1">
                        {/* Inline Controls on Hover */}
                        <div className="absolute right-0 -top-1 hidden group-hover:flex items-center gap-1 bg-white shadow-md border border-slate-300 rounded-lg p-0.5 no-print z-20 font-sans text-xs">
                          {/* Reordering */}
                          <button
                            title="Move question up"
                            disabled={idx === 0}
                            onClick={() => moveObjectiveQuestion(idx, 'up')}
                            className="p-1 hover:bg-slate-100 text-slate-600 disabled:opacity-30 rounded cursor-pointer"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            title="Move question down"
                            disabled={idx === currentExam.objectiveQuestions.length - 1}
                            onClick={() => moveObjectiveQuestion(idx, 'down')}
                            className="p-1 hover:bg-slate-100 text-slate-600 disabled:opacity-30 rounded cursor-pointer"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>

                          {/* Magic AI Refinement Menu Trigger */}
                          <div className="relative">
                            <button
                              title="✨ Magic AI Question Refinement"
                              disabled={refiningQId === q.id}
                              onClick={() => setOpenMagicMenuQId(openMagicMenuQId === q.id ? null : q.id)}
                              className={`p-1 rounded cursor-pointer flex items-center gap-0.5 text-[11px] font-bold ${
                                openMagicMenuQId === q.id
                                  ? 'bg-amber-500 text-white'
                                  : 'hover:bg-amber-50 text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              <Sparkles className={`w-3 h-3 ${refiningQId === q.id ? 'animate-spin' : ''}`} />
                              <span>Magic</span>
                            </button>

                            {/* Magic AI Popup Menu */}
                            {openMagicMenuQId === q.id && (
                              <>
                                <div className="fixed inset-0 z-30 cursor-default" onClick={() => setOpenMagicMenuQId(null)} />
                                <div className="absolute right-0 top-7 w-60 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl p-1.5 z-40 space-y-1 text-left animate-in fade-in zoom-in-95 duration-150">
                                  <div className="px-2 py-1 text-[10px] font-black uppercase tracking-wider text-slate-400 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                                    <span>✨ AI Magic Refinement</span>
                                    <button onClick={() => setOpenMagicMenuQId(null)} className="text-slate-400 hover:text-slate-600">
                                      <X className="w-3 h-3" />
                                    </button>
                                  </div>
                                  <button
                                    onClick={() => handleMagicRefineObjective(q, 'localize_ghana')}
                                    className="w-full px-2 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-emerald-700 dark:hover:text-emerald-300 flex items-center gap-2 text-left cursor-pointer transition-colors"
                                  >
                                    <span className="text-base">🇬🇭</span>
                                    <div>
                                      <span className="block font-bold">Ghanaian Context</span>
                                      <span className="text-[10px] text-slate-400 font-normal">Cedi, local foods, cities & names</span>
                                    </div>
                                  </button>
                                  <button
                                    onClick={() => handleMagicRefineObjective(q, 'increase_rigor')}
                                    className="w-full px-2 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 hover:text-indigo-700 dark:hover:text-indigo-300 flex items-center gap-2 text-left cursor-pointer transition-colors"
                                  >
                                    <span className="text-base">📈</span>
                                    <div>
                                      <span className="block font-bold">Increase Rigor</span>
                                      <span className="text-[10px] text-slate-400 font-normal">Elevate Bloom's critical thinking</span>
                                    </div>
                                  </button>
                                  <button
                                    onClick={() => handleMagicRefineObjective(q, 'simplify_wording')}
                                    className="w-full px-2 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:text-blue-700 dark:hover:text-blue-300 flex items-center gap-2 text-left cursor-pointer transition-colors"
                                  >
                                    <span className="text-base">📉</span>
                                    <div>
                                      <span className="block font-bold">Simplify Wording</span>
                                      <span className="text-[10px] text-slate-400 font-normal">Accessible phrasing for remedial</span>
                                    </div>
                                  </button>
                                  <button
                                    onClick={() => handleMagicRefineObjective(q, 'regenerate_distractors')}
                                    className="w-full px-2 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-purple-50 dark:hover:bg-purple-950/40 hover:text-purple-700 dark:hover:text-purple-300 flex items-center gap-2 text-left cursor-pointer transition-colors"
                                  >
                                    <span className="text-base">🔄</span>
                                    <div>
                                      <span className="block font-bold">Regenerate Distractors</span>
                                      <span className="text-[10px] text-slate-400 font-normal">Fresh plausible distractors</span>
                                    </div>
                                  </button>
                                </div>
                              </>
                            )}
                          </div>

                          <button
                            title="Regenerate this question with AI"
                            disabled={regeneratingQId === q.id}
                            onClick={() => handleRegenerateSingleObjective(q)}
                            className="p-1 hover:bg-emerald-50 text-emerald-700 rounded cursor-pointer"
                          >
                            <RefreshCw className={`w-3 h-3 ${regeneratingQId === q.id ? 'animate-spin' : ''}`} />
                          </button>
                          <button
                            title="Edit question"
                            onClick={() => {
                              if (editingObjectiveId === q.id) {
                                setEditingObjectiveId(null);
                                setActiveMathTarget(null);
                              } else {
                                setEditingObjectiveId(q.id);
                                setActiveMathTarget({ type: 'objective', id: q.id });
                              }
                            }}
                            className="p-1 hover:bg-slate-100 text-slate-700 rounded cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                          <button
                            title="Delete question"
                            onClick={() => handleDeleteObjectiveQuestion(q.id)}
                            className="p-1 hover:bg-rose-50 text-rose-700 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>

                        {editingObjectiveId === q.id ? (
                          /* Edit Form with Math Toolbar */
                          <div className="space-y-2 bg-slate-50 dark:bg-slate-900 p-3 rounded-2xl border border-slate-300 dark:border-slate-700 no-print font-sans shadow-sm">
                            {/* Math & Chemistry Symbol Quick-Palette */}
                            <div className="flex items-center gap-1 overflow-x-auto pb-1.5 border-b border-slate-200 dark:border-slate-800 custom-scrollbar">
                              <span className="text-[10px] font-black uppercase text-amber-500 shrink-0 flex items-center gap-1">
                                <Zap className="w-3 h-3" /> Math:
                              </span>
                              {MATH_SYMBOLS.map(sym => (
                                <button
                                  key={sym.label}
                                  type="button"
                                  onClick={() => insertMathSymbol(sym.insert)}
                                  className="px-1.5 py-0.5 rounded bg-white hover:bg-amber-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 text-[11px] font-mono font-bold shrink-0 transition-colors cursor-pointer shadow-2xs"
                                  title={`Insert ${sym.label}`}
                                >
                                  {sym.label}
                                </button>
                              ))}
                            </div>

                            <input
                              type="text"
                              value={q.question}
                              onFocus={() => setActiveMathTarget({ type: 'objective', id: q.id })}
                              onChange={(e) => {
                                const newText = e.target.value;
                                const updated = currentExam.objectiveQuestions.map(item => 
                                  item.id === q.id ? { ...item, question: newText } : item
                                );
                                if (activeSet === 'Set B' && examSetB) {
                                  const ex = { ...examSetB, objectiveQuestions: updated };
                                  setExamSetB(ex);
                                  persistExamUpdate(ex);
                                } else if (generatedExam) {
                                  const ex = { ...generatedExam, objectiveQuestions: updated };
                                  setGeneratedExam(ex);
                                  persistExamUpdate(ex);
                                }
                              }}
                              className="w-full p-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-serif text-slate-950 dark:text-white"
                            />
                            <div className="grid grid-cols-2 gap-1.5">
                              {q.options.map(opt => (
                                <div key={opt.label} className="flex items-center gap-1">
                                  <span className="font-bold text-xs w-4 text-slate-700 dark:text-slate-300">{opt.label}.</span>
                                  <input
                                    type="text"
                                    value={opt.text}
                                    onFocus={() => setActiveMathTarget({ type: 'objective', id: q.id, optLabel: opt.label })}
                                    onChange={(e) => {
                                      const newOptionText = e.target.value;
                                      const updatedOptions = q.options.map(o => o.label === opt.label ? { ...o, text: newOptionText } : o);
                                      const updated = currentExam.objectiveQuestions.map(item =>
                                        item.id === q.id ? { ...item, options: updatedOptions } : item
                                      );
                                      if (activeSet === 'Set B' && examSetB) {
                                        const ex = { ...examSetB, objectiveQuestions: updated };
                                        setExamSetB(ex);
                                        persistExamUpdate(ex);
                                      } else if (generatedExam) {
                                        const ex = { ...generatedExam, objectiveQuestions: updated };
                                        setGeneratedExam(ex);
                                        persistExamUpdate(ex);
                                      }
                                    }}
                                    className="flex-1 p-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white"
                                  />
                                </div>
                              ))}
                            </div>
                            <div className="flex justify-between items-center pt-1">
                              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 flex items-center">
                                Correct Answer:
                                <select
                                  value={q.correctAnswer}
                                  onChange={(e) => {
                                    const newAns = e.target.value;
                                    const updated = currentExam.objectiveQuestions.map(item => 
                                      item.id === q.id ? { ...item, correctAnswer: newAns } : item
                                    );
                                    if (activeSet === 'Set B' && examSetB) {
                                      const ex = { ...examSetB, objectiveQuestions: updated };
                                      setExamSetB(ex);
                                      persistExamUpdate(ex);
                                    } else if (generatedExam) {
                                      const ex = { ...generatedExam, objectiveQuestions: updated };
                                      setGeneratedExam(ex);
                                      persistExamUpdate(ex);
                                    }
                                  }}
                                  className="ml-1.5 p-1 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg font-bold"
                                >
                                  {['A', 'B', 'C', 'D'].map(l => <option key={l} value={l}>{l}</option>)}
                                </select>
                              </label>
                              <button
                                onClick={() => {
                                  setEditingObjectiveId(null);
                                  setActiveMathTarget(null);
                                }}
                                className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold cursor-pointer transition-colors shadow-xs"
                              >
                                Done
                              </button>
                            </div>
                          </div>
                        ) : (
                          /* Normal Question Display */
                          <div className="space-y-1">
                            <div className="flex items-start gap-1">
                              <span className="font-bold text-slate-950 w-5 shrink-0">{q.questionNumber || idx + 1}.</span>
                              <span className="text-slate-950 font-normal flex-1">
                                {q.question}
                                {showCurriculumBadges && q.indicator && (
                                  <span className="ml-1.5 text-[9px] font-mono font-bold bg-slate-100 text-slate-600 border border-slate-300 px-1 py-0.2 rounded inline-block no-print">
                                    {q.indicator}
                                  </span>
                                )}
                              </span>
                            </div>
                            <div className="pl-6 space-y-0.5 text-slate-900">
                              {q.options.map(opt => (
                                <div key={opt.label} className="flex items-baseline gap-1.5">
                                  <span className="font-bold text-slate-950 w-4">{opt.label}.</span>
                                  <span>{opt.text}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );

                    if (columnLayout === '1-col') {
                      return (
                        <div className="space-y-4 pt-2">
                          {currentExam.objectiveQuestions.map((q, i) => renderQ(q, i))}
                        </div>
                      );
                    }

                    return (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-0 pt-2">
                        {/* Column 1 (Left) */}
                        <div className="md:pr-6 space-y-4 md:border-r md:border-slate-950">
                          {col1.map((q, i) => renderQ(q, i))}
                        </div>

                        {/* Column 2 (Right) */}
                        <div className="md:pl-6 space-y-4 pt-4 md:pt-0">
                          {col2.map((q, i) => renderQ(q, mid + i))}
                        </div>
                      </div>
                    );
                  })()
                )}

                <div className="pt-2 no-print">
                  <button
                    onClick={handleAddObjectiveQuestion}
                    className="px-3 py-1.5 border-2 border-dashed border-slate-300 hover:border-emerald-500 text-slate-600 hover:text-emerald-700 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all cursor-pointer font-sans"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    + Add Multiple Choice Question
                  </button>
                </div>
              </div>

              {/* Reading Passage if available */}
              {currentExam.readingPassage && currentExam.readingPassage.body && (
                <div className="p-4 bg-slate-50 rounded border border-slate-300 text-xs space-y-2 mt-4">
                  <h4 className="font-bold uppercase text-slate-950 text-center underline">
                    READING COMPREHENSION PASSAGE: {currentExam.readingPassage.title}
                  </h4>
                  <p className="leading-relaxed text-slate-900 whitespace-pre-line text-justify">
                    {currentExam.readingPassage.body}
                  </p>
                </div>
              )}

              {/* Composition / Essay Prompts if available */}
              {currentExam.essayPrompts && currentExam.essayPrompts.options && currentExam.essayPrompts.options.length > 0 && (
                <div className="p-4 bg-slate-50 rounded border border-slate-300 text-xs space-y-2 mt-4">
                  <h4 className="font-bold uppercase text-slate-950 underline">
                    PART 1: COMPOSITION / ESSAY [{currentExam.essayPrompts.title || 'Choose ONE topic'}]
                  </h4>
                  <ul className="list-decimal pl-5 space-y-1.5 text-slate-900">
                    {currentExam.essayPrompts.options.map((topic, i) => (
                      <li key={i} className="leading-relaxed font-medium">{topic}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* SECTION B */}
              <div className="space-y-4 pt-6 border-t-2 border-slate-950">
                <div className="text-center space-y-0.5">
                  <h3 className="text-sm sm:text-base font-black italic underline uppercase tracking-wider text-slate-950">
                    SECTION B
                  </h3>
                  <p className="text-xs sm:text-sm font-bold italic underline text-slate-950">
                    {currentExam.sectionBRule || currentExam.sectionBInstructions || 'Answer all questions in this section. (Write your answers in the spaces provided)'}
                  </p>
                </div>

                <div className="space-y-6 pt-2">
                  {currentExam.theoryQuestions.map((tq, idx) => (
                    <div key={tq.id} className="group relative space-y-3 pt-1">
                      {/* Inline Actions */}
                      <div className="absolute right-0 -top-2 hidden group-hover:flex items-center gap-1 bg-white shadow-md border border-slate-300 rounded-lg p-0.5 no-print z-20 font-sans text-xs">
                        <button
                          title="Move question up"
                          disabled={idx === 0}
                          onClick={() => moveTheoryQuestion(idx, 'up')}
                          className="p-1 hover:bg-slate-100 text-slate-600 disabled:opacity-30 rounded cursor-pointer"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          title="Move question down"
                          disabled={idx === currentExam.theoryQuestions.length - 1}
                          onClick={() => moveTheoryQuestion(idx, 'down')}
                          className="p-1 hover:bg-slate-100 text-slate-600 disabled:opacity-30 rounded cursor-pointer"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>

                        {/* Magic AI Refinement Menu Trigger for Theory */}
                        <div className="relative">
                          <button
                            title="✨ Magic AI Theory Refinement"
                            disabled={refiningQId === tq.id}
                            onClick={() => setOpenMagicMenuQId(openMagicMenuQId === tq.id ? null : tq.id)}
                            className={`p-1 rounded cursor-pointer flex items-center gap-0.5 text-[11px] font-bold ${
                              openMagicMenuQId === tq.id
                                ? 'bg-amber-500 text-white'
                                : 'hover:bg-amber-50 text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            <Sparkles className={`w-3 h-3 ${refiningQId === tq.id ? 'animate-spin' : ''}`} />
                            <span>Magic</span>
                          </button>

                          {/* Magic AI Popup Menu */}
                          {openMagicMenuQId === tq.id && (
                            <>
                              <div className="fixed inset-0 z-30 cursor-default" onClick={() => setOpenMagicMenuQId(null)} />
                              <div className="absolute right-0 top-7 w-60 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl p-1.5 z-40 space-y-1 text-left animate-in fade-in zoom-in-95 duration-150">
                                <div className="px-2 py-1 text-[10px] font-black uppercase tracking-wider text-slate-400 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                                  <span>✨ Theory Magic Refinement</span>
                                  <button onClick={() => setOpenMagicMenuQId(null)} className="text-slate-400 hover:text-slate-600">
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                                <button
                                  onClick={() => handleMagicRefineTheory(tq, 'localize_ghana')}
                                  className="w-full px-2 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-emerald-700 dark:hover:text-emerald-300 flex items-center gap-2 text-left cursor-pointer transition-colors"
                                >
                                  <span className="text-base">🇬🇭</span>
                                  <div>
                                    <span className="block font-bold">Ghanaian Context</span>
                                    <span className="text-[10px] text-slate-400 font-normal">Local industries & case studies</span>
                                  </div>
                                </button>
                                <button
                                  onClick={() => handleMagicRefineTheory(tq, 'increase_rigor')}
                                  className="w-full px-2 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 hover:text-indigo-700 dark:hover:text-indigo-300 flex items-center gap-2 text-left cursor-pointer transition-colors"
                                >
                                  <span className="text-base">📈</span>
                                  <div>
                                    <span className="block font-bold">Increase Rigor</span>
                                    <span className="text-[10px] text-slate-400 font-normal">Multi-step analytical reasoning</span>
                                  </div>
                                </button>
                                <button
                                  onClick={() => handleMagicRefineTheory(tq, 'simplify_wording')}
                                  className="w-full px-2 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:text-blue-700 dark:hover:text-blue-300 flex items-center gap-2 text-left cursor-pointer transition-colors"
                                >
                                  <span className="text-base">📉</span>
                                  <div>
                                    <span className="block font-bold">Simplify Wording</span>
                                    <span className="text-[10px] text-slate-400 font-normal">Clear, concise question prompts</span>
                                  </div>
                                </button>
                                <button
                                  onClick={() => handleMagicRefineTheory(tq, 'regenerate_distractors')}
                                  className="w-full px-2 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-purple-50 dark:hover:bg-purple-950/40 hover:text-purple-700 dark:hover:text-purple-300 flex items-center gap-2 text-left cursor-pointer transition-colors"
                                >
                                  <span className="text-base">📝</span>
                                  <div>
                                    <span className="block font-bold">Polish Marking Guide</span>
                                    <span className="text-[10px] text-slate-400 font-normal">Exhaustive point-by-point scheme</span>
                                  </div>
                                </button>
                              </div>
                            </>
                          )}
                        </div>

                        <button
                          title="Regenerate this theory question with AI"
                          disabled={regeneratingQId === tq.id}
                          onClick={() => handleRegenerateSingleTheory(tq)}
                          className="p-1 hover:bg-emerald-50 text-emerald-700 rounded cursor-pointer"
                        >
                          <RefreshCw className={`w-3 h-3 ${regeneratingQId === tq.id ? 'animate-spin' : ''}`} />
                        </button>
                        <button
                          title="Attach or change technical diagram"
                          onClick={() => setAttachingDiagramQId(attachingDiagramQId === tq.id ? null : tq.id)}
                          className={`p-1 rounded cursor-pointer ${
                            tq.diagramType && tq.diagramType !== 'none'
                              ? 'bg-teal-100 text-teal-800 hover:bg-teal-200'
                              : 'hover:bg-slate-100 text-slate-700'
                          }`}
                        >
                          <ImageIcon className="w-3 h-3" />
                        </button>
                        <button
                          title="Edit question"
                          onClick={() => {
                            if (editingTheoryId === tq.id) {
                              setEditingTheoryId(null);
                              setActiveMathTarget(null);
                            } else {
                              setEditingTheoryId(tq.id);
                              setActiveMathTarget({ type: 'theory', id: tq.id });
                            }
                          }}
                          className="p-1 hover:bg-slate-100 text-slate-700 rounded cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                        <button
                          title="Delete question"
                          onClick={() => handleDeleteTheoryQuestion(tq.id)}
                          className="p-1 hover:bg-rose-50 text-rose-700 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>

                      {/* Quick Diagram Picker Gallery Popover */}
                      {attachingDiagramQId === tq.id && (
                        <div className="p-3 bg-slate-50 border border-teal-300 rounded-xl no-print space-y-2 text-xs font-sans animate-in fade-in zoom-in-95 duration-150">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-800 flex items-center gap-1.5">
                              <ImageIcon className="w-3.5 h-3.5 text-teal-600" />
                              Choose Diagram to Attach to Question {tq.questionNumber}:
                            </span>
                            <button
                              onClick={() => setAttachingDiagramQId(null)}
                              className="text-slate-400 hover:text-slate-700 p-0.5"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {[
                              { type: 'none', label: 'None (Remove)', color: 'border-slate-300 hover:bg-slate-100' },
                              { type: 'mouse', label: 'Optical Mouse', color: 'border-sky-300 hover:bg-sky-50 text-sky-900' },
                              { type: 'computer_hardware', label: 'Desktop PC Hardware', color: 'border-indigo-300 hover:bg-indigo-50 text-indigo-900' },
                              { type: 'desktop_screen', label: 'GUI Desktop Window', color: 'border-blue-300 hover:bg-blue-50 text-blue-900' },
                              { type: 'plant_cell', label: 'Plant Cell Structure', color: 'border-emerald-300 hover:bg-emerald-50 text-emerald-900' },
                              { type: 'science_apparatus', label: 'Laboratory Apparatus', color: 'border-teal-300 hover:bg-teal-50 text-teal-900' },
                              { type: 'electric_circuit', label: 'Electric Circuit', color: 'border-amber-300 hover:bg-amber-50 text-amber-900' },
                              { type: 'geometry', label: 'Right-Angled Triangle', color: 'border-purple-300 hover:bg-purple-50 text-purple-900' },
                              { type: 'bar_chart', label: 'Bar Graph / Chart', color: 'border-rose-300 hover:bg-rose-50 text-rose-900' },
                            ].map((d) => (
                              <button
                                key={d.type}
                                type="button"
                                onClick={() => handleAttachDiagramToExistingQuestion(tq.id, d.type)}
                                className={`p-2 rounded-lg border text-center font-bold text-[11px] transition-all cursor-pointer ${d.color} ${
                                  tq.diagramType === d.type ? 'ring-2 ring-teal-500 font-black' : ''
                                }`}
                              >
                                {d.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Diagram Display if question contains one */}
                      {(tq.diagramType || tq.diagramUrl) && (
                        <ExamDiagramRenderer
                          diagramType={tq.diagramType}
                          diagramUrl={tq.diagramUrl}
                          diagramPrompt={tq.diagramPrompt}
                          isScheme={activeTab === 'scheme'}
                        />
                      )}

                      {editingTheoryId === tq.id ? (
                        /* Section B Edit Form with Math Toolbar */
                        <div className="space-y-3 bg-slate-50 dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-300 dark:border-slate-700 no-print text-xs font-sans shadow-sm">
                          {/* Math & Chemistry Symbol Quick-Palette */}
                          <div className="flex items-center gap-1 overflow-x-auto pb-1.5 border-b border-slate-200 dark:border-slate-800 custom-scrollbar">
                            <span className="text-[10px] font-black uppercase text-amber-500 shrink-0 flex items-center gap-1">
                              <Zap className="w-3 h-3" /> Math:
                            </span>
                            {MATH_SYMBOLS.map(sym => (
                              <button
                                key={sym.label}
                                type="button"
                                onClick={() => insertMathSymbol(sym.insert)}
                                className="px-1.5 py-0.5 rounded bg-white hover:bg-amber-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 text-[11px] font-mono font-bold shrink-0 transition-colors cursor-pointer shadow-2xs"
                                title={`Insert ${sym.label}`}
                              >
                                {sym.label}
                              </button>
                            ))}
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-700 dark:text-slate-300 w-16 shrink-0">Title:</span>
                            <input
                              type="text"
                              value={tq.title || ''}
                              onFocus={() => setActiveMathTarget({ type: 'theory', id: tq.id })}
                              onChange={(e) => {
                                const newTitle = e.target.value;
                                const updated = currentExam.theoryQuestions.map(item =>
                                  item.id === tq.id ? { ...item, title: newTitle } : item
                                );
                                if (activeSet === 'Set B' && examSetB) {
                                  const ex = { ...examSetB, theoryQuestions: updated };
                                  setExamSetB(ex);
                                  persistExamUpdate(ex);
                                } else if (generatedExam) {
                                  const ex = { ...generatedExam, theoryQuestions: updated };
                                  setGeneratedExam(ex);
                                  persistExamUpdate(ex);
                                }
                              }}
                              className="flex-1 p-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl font-semibold text-slate-900 dark:text-white"
                              placeholder="e.g. Storage Devices and Word Processing"
                            />
                          </div>

                          {/* Diagram Selector in Edit Mode */}
                          <div className="flex items-center gap-2 pt-1 border-t border-slate-200 dark:border-slate-800">
                            <span className="font-bold text-slate-700 dark:text-slate-300 w-16 shrink-0">Diagram:</span>
                            <select
                              value={tq.diagramType || 'none'}
                              onChange={(e) => {
                                const newDiag = e.target.value as any;
                                const updated = currentExam.theoryQuestions.map(item =>
                                  item.id === tq.id ? { ...item, diagramType: newDiag } : item
                                );
                                if (activeSet === 'Set B' && examSetB) {
                                  const ex = { ...examSetB, theoryQuestions: updated };
                                  setExamSetB(ex);
                                  persistExamUpdate(ex);
                                } else if (generatedExam) {
                                  const ex = { ...generatedExam, theoryQuestions: updated };
                                  setGeneratedExam(ex);
                                  persistExamUpdate(ex);
                                }
                              }}
                              className="p-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs"
                            >
                              <option value="none">No Diagram</option>
                              <option value="mouse">Optical Computer Mouse</option>
                              <option value="computer_hardware">Desktop PC Hardware System</option>
                              <option value="desktop_screen">GUI Desktop Environment</option>
                              <option value="plant_cell">Plant Cell Biological Structure</option>
                              <option value="science_apparatus">Laboratory Heating Apparatus</option>
                              <option value="electric_circuit">Simple Electric Circuit Loop</option>
                              <option value="geometry">Right-Angled Triangle Geometry</option>
                              <option value="bar_chart">Bar Chart / Histogram Graph</option>
                              <option value="custom_image">Custom Image URL</option>
                            </select>

                            {tq.diagramType === 'custom_image' && (
                              <input
                                type="text"
                                placeholder="Paste image URL..."
                                value={tq.diagramUrl || ''}
                                onChange={(e) => {
                                  const url = e.target.value;
                                  const updated = currentExam.theoryQuestions.map(item =>
                                    item.id === tq.id ? { ...item, diagramUrl: url } : item
                                  );
                                  if (activeSet === 'Set B' && examSetB) {
                                    const ex = { ...examSetB, theoryQuestions: updated };
                                    setExamSetB(ex);
                                    persistExamUpdate(ex);
                                  } else if (generatedExam) {
                                    const ex = { ...generatedExam, theoryQuestions: updated };
                                    setGeneratedExam(ex);
                                    persistExamUpdate(ex);
                                  }
                                }}
                                className="flex-1 p-1 bg-white border border-slate-300 rounded text-xs"
                              />
                            )}
                          </div>

                          {/* Sub Questions Editor */}
                          <div className="space-y-2 pt-1">
                            <span className="font-bold text-slate-700 dark:text-slate-300 block">Sub-Questions:</span>
                            {tq.subQuestions.map((sub, sIdx) => (
                              <div key={sIdx} className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5">
                                <div className="flex items-center gap-2">
                                  <span className="font-bold uppercase text-slate-900 dark:text-slate-100 w-6">({sub.subLabel || sIdx + 1})</span>
                                  <input
                                    type="text"
                                    value={sub.text}
                                    onFocus={() => setActiveMathTarget({ type: 'theorySub', id: tq.id, subIndex: sIdx })}
                                    onChange={(e) => {
                                      const newText = e.target.value;
                                      const updatedSubs = tq.subQuestions.map((s, i) => i === sIdx ? { ...s, text: newText } : s);
                                      const updated = currentExam.theoryQuestions.map(item =>
                                        item.id === tq.id ? { ...item, subQuestions: updatedSubs } : item
                                      );
                                      if (activeSet === 'Set B' && examSetB) {
                                        const ex = { ...examSetB, theoryQuestions: updated };
                                        setExamSetB(ex);
                                        persistExamUpdate(ex);
                                      } else if (generatedExam) {
                                        const ex = { ...generatedExam, theoryQuestions: updated };
                                        setGeneratedExam(ex);
                                        persistExamUpdate(ex);
                                      }
                                    }}
                                    className="flex-1 p-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white"
                                    placeholder="Question prompt..."
                                  />
                                  <div className="flex items-center gap-1">
                                    <input
                                      type="number"
                                      value={sub.marks}
                                      onChange={(e) => {
                                        const newMarks = Number(e.target.value) || 1;
                                        const updatedSubs = tq.subQuestions.map((s, i) => i === sIdx ? { ...s, marks: newMarks } : s);
                                        const newTotal = updatedSubs.reduce((acc, curr) => acc + (curr.marks || 0), 0);
                                        const updated = currentExam.theoryQuestions.map(item =>
                                          item.id === tq.id ? { ...item, subQuestions: updatedSubs, totalMarks: newTotal } : item
                                        );
                                        if (activeSet === 'Set B' && examSetB) {
                                          const ex = { ...examSetB, theoryQuestions: updated };
                                          setExamSetB(ex);
                                          persistExamUpdate(ex);
                                        } else if (generatedExam) {
                                          const ex = { ...generatedExam, theoryQuestions: updated };
                                          setGeneratedExam(ex);
                                          persistExamUpdate(ex);
                                        }
                                      }}
                                      className="w-12 p-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-center font-bold text-slate-900 dark:text-white"
                                    />
                                    <span className="text-[11px] text-slate-500 font-bold">m</span>
                                  </div>
                                </div>

                                <input
                                  type="text"
                                  value={sub.markingGuide || ''}
                                  onChange={(e) => {
                                    const newGuide = e.target.value;
                                    const updatedSubs = tq.subQuestions.map((s, i) => i === sIdx ? { ...s, markingGuide: newGuide } : s);
                                    const updated = currentExam.theoryQuestions.map(item =>
                                      item.id === tq.id ? { ...item, subQuestions: updatedSubs } : item
                                    );
                                    if (activeSet === 'Set B' && examSetB) {
                                      const ex = { ...examSetB, theoryQuestions: updated };
                                      setExamSetB(ex);
                                      persistExamUpdate(ex);
                                    } else if (generatedExam) {
                                      const ex = { ...generatedExam, theoryQuestions: updated };
                                      setGeneratedExam(ex);
                                      persistExamUpdate(ex);
                                    }
                                  }}
                                  className="w-full p-1.5 bg-rose-50/50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-lg text-[11px] text-rose-900 dark:text-rose-200 placeholder-rose-400"
                                  placeholder="Scoring guide / model answer..."
                                />
                              </div>
                            ))}
                          </div>

                          <div className="flex justify-between items-center pt-2">
                            <button
                              type="button"
                              onClick={() => {
                                const labels = ['a', 'b', 'c', 'd', 'e'];
                                const nextLabel = labels[tq.subQuestions.length] || `part ${tq.subQuestions.length + 1}`;
                                const updatedSubs = [...tq.subQuestions, { subLabel: nextLabel, text: 'New sub-question...', marks: 2, markingGuide: 'Full marks for correct answer.' }];
                                const newTotal = updatedSubs.reduce((acc, curr) => acc + (curr.marks || 0), 0);
                                const updated = currentExam.theoryQuestions.map(item =>
                                  item.id === tq.id ? { ...item, subQuestions: updatedSubs, totalMarks: newTotal } : item
                                );
                                if (activeSet === 'Set B' && examSetB) {
                                  const ex = { ...examSetB, theoryQuestions: updated };
                                  setExamSetB(ex);
                                  persistExamUpdate(ex);
                                } else if (generatedExam) {
                                  const ex = { ...generatedExam, theoryQuestions: updated };
                                  setGeneratedExam(ex);
                                  persistExamUpdate(ex);
                                }
                              }}
                              className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-lg text-xs font-semibold cursor-pointer"
                            >
                              + Add Sub-Part
                            </button>
                            <button
                              onClick={() => {
                                setEditingTheoryId(null);
                                setActiveMathTarget(null);
                              }}
                              className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold cursor-pointer transition-colors shadow-xs"
                            >
                              Done Editing
                            </button>
                          </div>
                        </div>
                      ) : (
                        /* Normal Section B Display */
                        <>
                          <div className="font-bold text-xs sm:text-[14px] text-slate-950 flex justify-between items-baseline">
                            <span>
                              {tq.questionNumber || idx + 1}. {tq.title ? `${tq.title} ` : ''}
                            </span>
                            <span>({tq.totalMarks} marks)</span>
                          </div>

                          {tq.passage && (
                            <p className="text-xs italic text-slate-800 bg-slate-50 p-2 rounded border border-slate-200">
                              {tq.passage}
                            </p>
                          )}

                          {/* Sub-Questions */}
                          <div className="space-y-3 pl-2 sm:pl-4 text-xs sm:text-[13px]">
                            {tq.subQuestions.map((sub, sIdx) => (
                              <div key={sIdx} className="space-y-1.5">
                                {/* Prompt */}
                                <div className="flex justify-between items-start gap-2">
                                  <div className="flex items-start gap-1.5 flex-1">
                                    <span className="font-bold text-slate-950 uppercase">{sub.subLabel}.</span>
                                    <span className="text-slate-950 font-normal">{sub.text}</span>
                                  </div>
                                  <span className="font-bold text-slate-900 shrink-0">({sub.marks} mark{sub.marks > 1 ? 's' : ''})</span>
                                </div>

                                {/* Student Dotted Answer Lines or Teacher Marking Guide */}
                                {activeTab === 'scheme' ? (
                                  <div className="ml-4 p-2 bg-rose-50 border border-rose-200 text-rose-950 text-xs rounded">
                                    <span className="font-bold">Marking Guide: </span>
                                    {sub.markingGuide}
                                  </div>
                                ) : (
                                  dottedLinesDensity !== 'none' && (
                                    <div className="ml-4 space-y-2 pt-1">
                                      {Array.from({ 
                                        length: dottedLinesDensity === 'compact' 
                                          ? Math.min(2, sub.marks || 2) 
                                          : Math.max(2, Math.min(5, sub.marks || 2)) 
                                      }).map((_, lIdx) => (
                                        <div 
                                          key={lIdx} 
                                          className="w-full border-b border-dotted border-slate-500 h-3.5"
                                        />
                                      ))}
                                    </div>
                                  )
                                )}
                              </div>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  ))}

                  <div className="pt-2 no-print flex items-center flex-wrap gap-2">
                    <button
                      onClick={handleAddTheoryQuestion}
                      className="px-3 py-1.5 border-2 border-dashed border-slate-300 hover:border-teal-500 text-slate-600 hover:text-teal-700 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all cursor-pointer font-sans"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      + Add Section B Question
                    </button>
                    <button
                      onClick={() => setShowAddDiagramModal(true)}
                      className="px-3 py-1.5 border-2 border-dashed border-teal-300 hover:border-teal-600 text-teal-700 hover:bg-teal-50 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all cursor-pointer font-sans"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      + Add Diagram Labeling Question
                    </button>
                  </div>
                </div>
              </div>

              {/* End of Paper Footer */}
              <div className="pt-8 pb-4 text-center space-y-1 border-t border-slate-300">
                <div className="font-black text-sm uppercase tracking-widest text-slate-950">
                  End of Paper
                </div>
                <div className="text-[10px] text-slate-500 font-sans">
                  Printed via LessonPlanner AI Examination System • Standard NaCCA Curriculum Alignment
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* PAPER BRANDING & CREST MODAL */}
      {showBrandingModal && currentExam && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className={`border w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] ${
            isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900 shadow-2xl'
          }`}>
            <div className={`p-4 border-b flex items-center justify-between ${
              isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="flex items-center gap-2.5">
                <Palette className="w-5 h-5 text-purple-500" />
                <h3 className="text-sm font-bold">Customize School Header & Crest</h3>
              </div>
              <button
                onClick={() => setShowBrandingModal(false)}
                className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              {/* School Name */}
              <div className="space-y-1">
                <label className="text-xs font-bold">School Name</label>
                <input
                  type="text"
                  value={currentExam.schoolName || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    const ex = activeSet === 'Set B' && examSetB ? { ...examSetB, schoolName: val } : { ...generatedExam!, schoolName: val };
                    if (activeSet === 'Set B' && examSetB) setExamSetB(ex);
                    else setGeneratedExam(ex);
                    persistExamUpdate(ex);
                  }}
                  className={`w-full p-2 rounded-xl text-xs border ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                  placeholder="e.g. HONEYDEW INTERNATIONAL SCHOOL"
                />
              </div>

              {/* Exam Title */}
              <div className="space-y-1">
                <label className="text-xs font-bold">Exam Title / Subtitle</label>
                <input
                  type="text"
                  value={currentExam.examTitle || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    const ex = activeSet === 'Set B' && examSetB ? { ...examSetB, examTitle: val } : { ...generatedExam!, examTitle: val };
                    if (activeSet === 'Set B' && examSetB) setExamSetB(ex);
                    else setGeneratedExam(ex);
                    persistExamUpdate(ex);
                  }}
                  className={`w-full p-2 rounded-xl text-xs border ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                  placeholder="e.g. END OF THIRD TERM EXAMINATION, AUGUST 2026"
                />
              </div>

              {/* School Crest Preset */}
              <div className="space-y-2">
                <label className="text-xs font-bold">School Crest Emblem</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'honeydew', label: 'Classic Shield', icon: School },
                    { id: 'eagle', label: 'Excellence', icon: GraduationCap },
                    { id: 'book', label: 'Knowledge', icon: BookOpen },
                    { id: 'science', label: 'Innovation', icon: Sparkles },
                    { id: 'star', label: 'Star Shield', icon: Award },
                    { id: 'custom', label: 'Custom Logo URL', icon: ImageIcon },
                  ].map((p) => {
                    const Icon = p.icon;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSchoolCrestPreset(p.id as any)}
                        className={`p-2.5 rounded-xl border flex flex-col items-center gap-1.5 text-center transition-all cursor-pointer ${
                          schoolCrestPreset === p.id 
                            ? 'bg-purple-500/20 border-purple-500 text-purple-400 font-bold' 
                            : 'border-slate-300 dark:border-slate-800 text-slate-500'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                        <span className="text-[10px]">{p.label}</span>
                      </button>
                    );
                  })}
                </div>

                {schoolCrestPreset === 'custom' && (
                  <div className="pt-2">
                    <input
                      type="text"
                      placeholder="Paste image URL (https://...)"
                      value={customCrestUrl}
                      onChange={(e) => setCustomCrestUrl(e.target.value)}
                      className={`w-full p-2 rounded-xl text-xs border ${
                        isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>
                )}
              </div>
            </div>

            <div className={`p-4 border-t flex justify-end ${
              isDark ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'
            }`}>
              <button
                onClick={() => setShowBrandingModal(false)}
                className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold rounded-xl cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD DIAGRAM QUESTION MODAL */}
      {showAddDiagramModal && currentExam && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className={`border w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] ${
            isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900 shadow-2xl'
          }`}>
            <div className={`p-4 border-b flex items-center justify-between ${
              isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="flex items-center gap-2.5">
                <ImageIcon className="w-5 h-5 text-teal-500" />
                <div>
                  <h3 className="text-sm font-bold">Add Diagram Labeling Question</h3>
                  <p className="text-[11px] text-slate-400">Choose a curriculum diagram template with labeled callout boxes</p>
                </div>
              </div>
              <button
                onClick={() => setShowAddDiagramModal(false)}
                className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 overflow-y-auto">
              {[
                { 
                  type: 'mouse', 
                  icon: MousePointer,
                  title: 'Optical Computer Mouse', 
                  desc: 'Left Button, Right Button, Scroll Wheel, Chassis & Cable (Computing Grade 3–9)',
                  badge: 'Computing',
                  color: 'text-sky-500 bg-sky-50 dark:bg-sky-950/60 dark:text-sky-400 border-sky-200 dark:border-sky-800'
                },
                { 
                  type: 'computer_hardware', 
                  icon: Cpu,
                  title: 'Desktop PC Hardware System', 
                  desc: 'Monitor, System Unit, Keyboard, Mouse identification and classification',
                  badge: 'Computing',
                  color: 'text-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800'
                },
                { 
                  type: 'desktop_screen', 
                  icon: Monitor,
                  title: 'GUI Desktop Environment', 
                  desc: 'Desktop Icons, Start Button, Taskbar, System Tray (Computing Grade 1–9)',
                  badge: 'Computing',
                  color: 'text-blue-500 bg-blue-50 dark:bg-blue-950/60 dark:text-blue-400 border-blue-200 dark:border-blue-800'
                },
                { 
                  type: 'plant_cell', 
                  icon: FlaskConical,
                  title: 'Plant Cell Biological Structure', 
                  desc: 'Cell Wall, Nucleus, Large Central Vacuole, Chloroplast (Science Grade 4–9)',
                  badge: 'Science',
                  color: 'text-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                },
                { 
                  type: 'science_apparatus', 
                  icon: FlaskConical,
                  title: 'Laboratory Heating Apparatus', 
                  desc: 'Thermometer, Beaker, Tripod Stand, Bunsen Burner heating setup',
                  badge: 'Practical',
                  color: 'text-teal-500 bg-teal-50 dark:bg-teal-950/60 dark:text-teal-400 border-teal-200 dark:border-teal-800'
                },
                { 
                  type: 'electric_circuit', 
                  icon: Zap,
                  title: 'Simple Electric Circuit Loop', 
                  desc: 'Dry Cell/Battery, Switch, Bulb, and Conductor loop (Science & Tech Grade 4–9)',
                  badge: 'Science',
                  color: 'text-amber-500 bg-amber-50 dark:bg-amber-950/60 dark:text-amber-400 border-amber-200 dark:border-amber-800'
                },
                { 
                  type: 'geometry', 
                  icon: Calculator,
                  title: 'Right-Angled Triangle Geometry', 
                  desc: 'Opposite, Adjacent, Hypotenuse sides and angle θ (Math Grade 7–9)',
                  badge: 'Mathematics',
                  color: 'text-purple-500 bg-purple-50 dark:bg-purple-950/60 dark:text-purple-400 border-purple-200 dark:border-purple-800'
                },
                { 
                  type: 'bar_chart', 
                  icon: BarChart3,
                  title: 'Bar Chart / Statistical Graph', 
                  desc: 'Axes, Category Bars, Peak values, and Scale interpretation (Math & Computing)',
                  badge: 'Data Handling',
                  color: 'text-rose-500 bg-rose-50 dark:bg-rose-950/60 dark:text-rose-400 border-rose-200 dark:border-rose-800'
                },
                { 
                  type: 'custom_image', 
                  icon: ImageIcon,
                  title: 'Custom Diagram / Image URL', 
                  desc: 'Attach your own diagram illustration by pasting any high-res image URL',
                  badge: 'Custom',
                  color: 'text-slate-500 bg-slate-50 dark:bg-slate-900 dark:text-slate-400 border-slate-200 dark:border-slate-800'
                },
              ].map((item) => {
                const IconComp = item.icon;
                return (
                  <div 
                    key={item.type}
                    className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 transition-all hover:border-teal-500 ${
                      isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200 shadow-sm'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${item.color}`}>
                        <IconComp className="w-4 h-4" />
                      </div>
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <h4 className="text-xs font-bold">{item.title}</h4>
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                            {item.badge}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{item.desc}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAddPresetDiagramQuestion(item.type as any)}
                      className="px-3 py-1.5 bg-teal-600 hover:bg-teal-500 text-white rounded-lg text-xs font-bold shrink-0 cursor-pointer shadow-sm transition-all"
                    >
                      + Insert
                    </button>
                  </div>
                );
              })}
            </div>

            <div className={`p-4 border-t flex justify-end ${
              isDark ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'
            }`}>
              <button
                onClick={() => setShowAddDiagramModal(false)}
                className="px-4 py-2 border rounded-xl text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* OMR BUBBLE ANSWER SHEET MODAL */}
      {showOmrModal && currentExam && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`border w-full max-w-3xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200 ${
            isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900 shadow-2xl'
          }`}>
            {/* Modal Header */}
            <div className={`p-4 border-b flex items-center justify-between no-print ${
              isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="flex items-center gap-2.5">
                <FileSpreadsheet className="w-5 h-5 text-amber-600" />
                <div>
                  <h3 className="text-sm font-bold">Official Objective Test Answer Sheet (OMR Bubble Grid)</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {omrMasterKeyMode 
                      ? 'Teacher Master Scoring Template — correct answers pre-shaded for overlay grading'
                      : 'Candidate Answer Sheet — print for students to record Section A answers'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {/* Teacher Master Overlay Toggle */}
                <button
                  type="button"
                  onClick={() => setOmrMasterKeyMode(!omrMasterKeyMode)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer border ${
                    omrMasterKeyMode 
                      ? 'bg-emerald-600 border-emerald-500 text-white shadow-sm' 
                      : isDark
                      ? 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50 shadow-sm'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{omrMasterKeyMode ? 'Master Key Mode: ON' : 'Show Teacher Key'}</span>
                </button>

                <button
                  onClick={() => window.print()}
                  className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  {omrMasterKeyMode ? 'Print Master Key' : 'Print Bubble Sheet'}
                </button>
                <button
                  onClick={() => setShowOmrModal(false)}
                  className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Printable OMR Sheet */}
            <div className="p-6 overflow-y-auto bg-slate-100 dark:bg-slate-950 flex justify-center">
              <div 
                id="omr-printable-sheet"
                className="bg-white text-slate-950 font-serif w-full max-w-2xl p-6 sm:p-8 space-y-4 shadow-lg"
                style={{
                  border: '2px solid #0f172a',
                  outline: '1px solid #0f172a',
                  outlineOffset: '3px'
                }}
              >
                {/* Header */}
                <div className="text-center space-y-1 border-b-2 border-slate-950 pb-3">
                  <h2 className="text-base font-black uppercase tracking-tight text-slate-950">
                    {currentExam.schoolName || 'BASIC EDUCATION SCHOOL'}
                  </h2>
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-900">
                    {currentExam.examTitle.toUpperCase()} - {omrMasterKeyMode ? 'OFFICIAL EXAMINER SCORING TEMPLATE' : 'OBJECTIVE TEST ANSWER SHEET (SECTION A)'}
                  </h3>
                  <div className="flex items-center justify-center gap-4 text-xs font-bold uppercase text-slate-900 pt-1 flex-wrap">
                    <span>SUBJECT: {currentExam.subject}</span>
                    <span>•</span>
                    <span>CLASS: {currentExam.gradeLevel}</span>
                    <span>•</span>
                    <span>TERM: {currentExam.term}</span>
                  </div>
                </div>

                {/* Student / Examiner Info Box */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 border border-slate-800 rounded text-xs">
                  <div className="space-y-1.5">
                    <div><strong>{omrMasterKeyMode ? 'EXAMINER NAME:' : 'CANDIDATE NAME:'}</strong> ............................................................</div>
                    <div><strong>{omrMasterKeyMode ? 'SET / KEY CODE:' : 'INDEX NUMBER:'}</strong> [ &nbsp; ][ &nbsp; ][ &nbsp; ][ &nbsp; ][ &nbsp; ][ &nbsp; ][ &nbsp; ][ &nbsp; ]</div>
                  </div>
                  <div className="space-y-1.5">
                    <div><strong>DATE:</strong> ........................................................................</div>
                    <div><strong>SIGNATURE:</strong> ................................................................</div>
                  </div>
                </div>

                {/* Instructions */}
                <div className={`text-[11px] p-2 border rounded text-center ${
                  omrMasterKeyMode 
                    ? 'bg-emerald-50 text-emerald-950 border-emerald-300 font-medium' 
                    : 'bg-slate-50 text-slate-700 border-slate-300 italic'
                }`}>
                  {omrMasterKeyMode ? (
                    <span><strong>EXAMINER MASTER KEY:</strong> Solid shaded circles indicate correct answers. Align this sheet over candidate papers or print onto transparent film for rapid grading.</span>
                  ) : (
                    <span><strong>INSTRUCTIONS TO CANDIDATES:</strong> Use HB pencil or dark ballpoint pen. Shade completely the bubble corresponding to the correct answer like this: <span className="inline-block px-1.5 py-0.2 bg-slate-950 text-white rounded-full text-[9px] font-bold mx-1">●</span>. Erase cleanly any answer you wish to change.</span>
                  )}
                </div>

                {/* 4-Column Bubble Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
                  {Array.from({ length: 4 }).map((_, colIdx) => {
                    const itemsPerCol = Math.ceil(currentExam.objectiveQuestions.length / 4);
                    const colQuestions = currentExam.objectiveQuestions.slice(colIdx * itemsPerCol, (colIdx + 1) * itemsPerCol);
                    if (colQuestions.length === 0) return null;
                    return (
                      <div key={colIdx} className="space-y-2 border-r border-slate-300 last:border-r-0 pr-2">
                        {colQuestions.map((q) => (
                          <div key={q.id} className="flex items-center justify-between gap-1 text-xs">
                            <span className="font-mono font-bold text-slate-950 w-6 text-right">{q.questionNumber}.</span>
                            <div className="flex items-center gap-1">
                              {['A', 'B', 'C', 'D'].map((opt) => {
                                const isCorrect = q.correctAnswer?.toUpperCase() === opt;
                                if (omrMasterKeyMode && isCorrect) {
                                  return (
                                    <div
                                      key={opt}
                                      className="w-5 h-5 rounded-full bg-slate-950 text-white border border-slate-950 flex items-center justify-center text-[10px] font-mono font-black ring-2 ring-emerald-500 ring-offset-1"
                                      title={`Correct answer: ${opt}`}
                                    >
                                      {opt}
                                    </div>
                                  );
                                }
                                return (
                                  <div
                                    key={opt}
                                    className="w-5 h-5 rounded-full border border-slate-900 flex items-center justify-center text-[10px] font-mono font-bold text-slate-800"
                                  >
                                    {opt}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>

                {/* Official Use Score Box */}
                <div className="pt-4 border-t-2 border-slate-950 flex items-center justify-between text-xs font-serif">
                  <div className="space-y-1">
                    <div><strong>EXAMINER SIGNATURE:</strong> ................................................</div>
                    <div><strong>DATE MARKED:</strong> ................................................................</div>
                  </div>
                  <div className="border-2 border-slate-950 p-2 text-center min-w-[120px]">
                    <div className="text-[10px] font-bold uppercase text-slate-700">SECTION A SCORE</div>
                    <div className="text-base font-black">_____ / {currentExam.objectiveQuestions.length}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SAVED EXAMS ARCHIVE MODAL */}
      {showArchiveModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`border w-full max-w-3xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-in fade-in zoom-in-95 duration-200 ${
            isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900 shadow-2xl'
          }`}>
            
            {/* Modal Header */}
            <div className={`p-4 sm:p-6 border-b flex items-center justify-between ${
              isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  isDark ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-400' : 'bg-emerald-100 border border-emerald-200 text-emerald-600'
                }`}>
                  <Archive className="w-5 h-5" />
                </div>
                <div>
                  <h3 className={`text-base font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>Saved Examinations Archive</h3>
                  <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>All your previously generated and saved examination papers</p>
                </div>
              </div>
              <button
                onClick={() => setShowArchiveModal(false)}
                className={`p-2 rounded-lg ${isDark ? 'text-slate-400 hover:text-white hover:bg-slate-800' : 'text-slate-400 hover:text-slate-700 hover:bg-slate-200'}`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Search Bar */}
            <div className={`p-4 border-b ${isDark ? 'border-slate-800 bg-slate-900/50' : 'border-slate-200 bg-white'}`}>
              <div className="relative">
                <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${isDark ? 'text-slate-500' : 'text-slate-400'}`} />
                <input
                  type="text"
                  placeholder="Search by subject, grade level, exam title, or school..."
                  value={archiveSearch}
                  onChange={(e) => setArchiveSearch(e.target.value)}
                  className={`w-full pl-9 pr-4 py-2 rounded-xl text-xs focus:outline-none focus:border-emerald-500 border ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white placeholder-slate-500' : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400'
                  }`}
                />
              </div>
            </div>

            {/* Exams List */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3">
              {filteredArchiveExams.length === 0 ? (
                <div className={`py-12 text-center space-y-2 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
                  <Archive className="w-10 h-10 mx-auto opacity-30" />
                  <p className="text-xs">No saved examination papers found.</p>
                </div>
              ) : (
                filteredArchiveExams.map((exam) => (
                  <div
                    key={exam.id}
                    className={`p-4 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      isDark 
                        ? 'bg-slate-950/70 border-slate-800 hover:border-slate-700' 
                        : 'bg-slate-50/80 border-slate-200 hover:border-slate-300 hover:bg-slate-100/60 shadow-sm'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border ${
                          isDark ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                        }`}>
                          {exam.subject}
                        </span>
                        <span className={`text-xs font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                          {exam.examTitle} {exam.setName ? `[${exam.setName}]` : ''}
                        </span>
                        <span className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>• {exam.gradeLevel}</span>
                      </div>
                      <div className={`text-[11px] flex items-center gap-3 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                        <span>{exam.term || 'Term 1'} ({exam.academicYear || '2026/2027'})</span>
                        <span>•</span>
                        <span>{exam.objectiveQuestions.length} MCQs + {exam.theoryQuestions.length} Theory Qs</span>
                        <span>•</span>
                        <span className={`flex items-center gap-1 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
                          <Calendar className="w-3 h-3" />
                          {new Date(exam.createdAt || Date.now()).toLocaleDateString()}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => handleOpenSavedExam(exam)}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        Open & Edit
                      </button>
                      <button
                        onClick={async () => {
                          await exportExamToDocx(exam, false);
                          showSuccess('Exported question paper to Word!');
                        }}
                        title="Download Word Document"
                        className={`p-1.5 rounded-lg text-xs cursor-pointer border ${
                          isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700' : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300 shadow-sm'
                        }`}
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteSavedExam(exam.id!)}
                        title="Delete from archive"
                        className={`p-1.5 rounded-lg text-xs cursor-pointer border ${
                          isDark ? 'bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 border-rose-500/20' : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                        }`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Modal Footer */}
            <div className={`p-4 border-t flex justify-end ${
              isDark ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'
            }`}>
              <button
                onClick={() => setShowArchiveModal(false)}
                className={`px-4 py-2 text-xs font-semibold rounded-xl border transition-colors ${
                  isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700' : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300 shadow-sm'
                }`}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* NaCCA Termly Scheme Workspace Modal */}
      {showWorkspaceSchemeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-in fade-in">
          <div className={`w-full max-w-3xl rounded-2xl border shadow-2xl flex flex-col max-h-[85vh] overflow-hidden ${
            isDark ? 'bg-[#0f1322] border-cyan-500/30' : 'bg-white border-cyan-300 shadow-2xl'
          }`}>
            {/* Modal Header */}
            <div className={`p-5 border-b flex items-center justify-between ${
              isDark ? 'border-slate-800/80 bg-slate-950/50' : 'border-cyan-100 bg-cyan-50/50'
            }`}>
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  isDark ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' : 'bg-cyan-100 text-cyan-700 border border-cyan-200'
                }`}>
                  <FolderOpen className="w-5 h-5" />
                </div>
                <div>
                  <h3 className={`text-base font-black flex items-center gap-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    <span>NaCCA Termly Scheme Workspace</span>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${
                      isDark ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' : 'bg-cyan-100 text-cyan-800 border-cyan-300'
                    }`}>
                      {workspaceSchemes.length} Available
                    </span>
                  </h3>
                  <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    Select one of your saved or active schemes of work to automatically populate your examination scope.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowWorkspaceSchemeModal(false)}
                className={`p-2 rounded-xl border transition-colors ${
                  isDark ? 'text-slate-400 hover:text-white border-slate-800 hover:bg-slate-800' : 'text-slate-500 hover:text-slate-900 border-slate-200 hover:bg-slate-100'
                }`}
              >
                ✕
              </button>
            </div>

            {/* Schemes List */}
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {workspaceSchemes.length === 0 ? (
                <div className="text-center py-12 space-y-3">
                  <BookOpen className="w-12 h-12 mx-auto text-cyan-400 opacity-40 animate-pulse" />
                  <p className={`text-sm font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                    No saved schemes found in your Termly Scheme Workspace.
                  </p>
                  <p className={`text-xs max-w-md mx-auto ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>
                    Open the "NaCCA Termly Scheme of Work Workspace" from your dashboard or tab bar to generate and save custom schemes.
                  </p>
                </div>
              ) : (
                workspaceSchemes.map((s) => (
                  <div
                    key={s.id}
                    className={`p-4 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:scale-[1.01] ${
                      selectedWorkspaceScheme?.id === s.id
                        ? (isDark ? 'bg-cyan-950/40 border-cyan-500/60 ring-2 ring-cyan-500/20' : 'bg-cyan-50/90 border-cyan-500 ring-2 ring-cyan-500/20 shadow-sm')
                        : (isDark ? 'bg-slate-950/70 border-slate-800 hover:border-slate-700' : 'bg-slate-50/80 border-slate-200 hover:border-slate-300 hover:bg-slate-100/60')
                    }`}
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border ${
                          isDark ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30' : 'bg-cyan-100 text-cyan-800 border-cyan-300'
                        }`}>
                          {s.subject}
                        </span>
                        <h4 className={`text-xs sm:text-sm font-bold truncate ${isDark ? 'text-white' : 'text-slate-900'}`}>
                          {s.title || `${s.subject} — ${s.gradeLevel}`}
                        </h4>
                        <span className={`text-xs font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                          • {s.gradeLevel}
                        </span>
                      </div>
                      <div className={`text-[11px] flex items-center gap-3 flex-wrap ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                        <span>{s.term || 'Term 1'}</span>
                        <span>•</span>
                        <span>{s.schemeData?.length || s.termWeeks || 12} Weeks Structured</span>
                        <span>•</span>
                        <span className={`flex items-center gap-1 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
                          <Calendar className="w-3 h-3" />
                          {s.createdAt ? new Date(s.createdAt).toLocaleDateString() : 'Active'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleSelectWorkspaceScheme(s)}
                        className="px-4 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-md shadow-cyan-500/20 cursor-pointer active:scale-95 transition-all"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Use This Scheme</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Modal Footer */}
            <div className={`p-4 border-t flex justify-end ${
              isDark ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'
            }`}>
              <button
                type="button"
                onClick={() => setShowWorkspaceSchemeModal(false)}
                className={`px-4 py-2 text-xs font-semibold rounded-xl border transition-colors ${
                  isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700' : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300 shadow-sm'
                }`}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
