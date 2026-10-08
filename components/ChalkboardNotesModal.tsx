import React, { useState, useEffect, useRef } from 'react';
import { ChalkboardNotes, ChalkboardTable, ChalkboardExitTicket, LessonPlan } from '../types';
import { generateChalkboardNotesWithGemini, refineChalkboardNotesWithAi, ChalkboardMagicAction } from '../services/geminiService';
import { exportChalkboardNotesToDocx, exportChalkboardStudentHandoutToDocx } from '../utils/exportExam';
import { useToast } from './GlobalToastContext';
import { 
  X, Sparkles, Download, Copy, Printer, Check, 
  BookOpen, Edit3, Layers, Lightbulb, CheckSquare, Eye, Monitor,
  Save, Trash2, FolderOpen, Plus, Play, Pause, RotateCcw, Maximize2,
  Clock, HelpCircle, FileText, ChevronDown, ChevronRight, CheckCircle2,
  Sliders, PenTool, Hash, LayoutGrid, Columns, Table as TableIcon,
  Flame, RefreshCw, Share2, HelpCircle as HelpIcon, ArrowRight, ArrowLeft,
  Target, GraduationCap, Calendar, BookMarked, MoreVertical, FileDown
} from 'lucide-react';
import { ThemeColors, isDarkTheme } from '../themes';
import { User } from 'firebase/auth';
import { db } from '../services/firebase';
import { collection, doc, setDoc, getDocs, deleteDoc, query } from 'firebase/firestore';

interface ChalkboardNotesModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTopic?: string;
  initialGrade?: string;
  initialSubject?: string;
  initialSubTopic?: string;
  lessonPlanContext?: LessonPlan | null;
  theme?: ThemeColors;
  isDark?: boolean;
  user?: User | null;
}

const GRADE_OPTIONS = [
  'KG 1', 'KG 2',
  'Basic 1', 'Basic 2', 'Basic 3', 'Basic 4', 'Basic 5', 'Basic 6',
  'Basic 7 (JHS 1)', 'Basic 8 (JHS 2)', 'Basic 9 (JHS 3)',
  'SHS 1', 'SHS 2', 'SHS 3'
];

const SUBJECT_OPTIONS = [
  'Mathematics',
  'Integrated Science',
  'English Language',
  'Social Studies',
  'Computing / ICT',
  'Religious and Moral Education (RME)',
  'Creative Arts and Design',
  'Career Technology',
  'French',
  'Ghanaian Language (Twi/Ga/Fante/Ewe)',
  'Physical and Health Education'
];

const FOCUS_PRESETS: { id: 'standard' | 'calculations' | 'language' | 'social_rme' | 'practical_lab'; label: string; icon: string }[] = [
  { id: 'standard', label: 'Balanced Summary', icon: '🌟' },
  { id: 'calculations', label: 'Calculations & Steps', icon: '🔢' },
  { id: 'language', label: 'Grammar & Rules', icon: '📖' },
  { id: 'social_rme', label: 'Facts & Causes', icon: '🌍' },
  { id: 'practical_lab', label: 'Lab Practical', icon: '🔬' }
];

const CHALK_MATH_SYMBOLS = [
  '½', '¼', '¾', 'x²', 'x³', 'xⁿ', 'x₁', 'x₂', '√', 'π', 'θ', '°C', 'Ω', 'Δ', 'μ', '±', '≤', '≥', '≠', '≈', '→', '⇌', 'H₂O', 'CO₂', 'SO₄²⁻', 'GH₵', '✓', '★'
];

export const ChalkboardNotesModal: React.FC<ChalkboardNotesModalProps> = ({
  isOpen,
  onClose,
  initialTopic = '',
  initialGrade = 'Basic 7 (JHS 1)',
  initialSubject = 'Integrated Science',
  initialSubTopic = '',
  lessonPlanContext = null,
  theme,
  isDark: isDarkProp,
  user
}) => {
  const isDark = isDarkProp !== undefined ? isDarkProp : (theme ? isDarkTheme(theme.id) : true);
  const { showSuccess, showError } = useToast();

  // Basic Form State
  const [topic, setTopic] = useState(initialTopic || lessonPlanContext?.topic || '');
  const [grade, setGrade] = useState(initialGrade || lessonPlanContext?.gradeLevel || 'Basic 7 (JHS 1)');
  const [subject, setSubject] = useState(initialSubject || lessonPlanContext?.subject || 'Integrated Science');
  const [subTopic, setSubTopic] = useState(initialSubTopic || lessonPlanContext?.subStrand || '');
  const [pedagogicalFocus, setPedagogicalFocus] = useState<'standard' | 'calculations' | 'language' | 'social_rme' | 'practical_lab'>('standard');
  const [customFocusPrompt, setCustomFocusPrompt] = useState('');

  // Generated Notes & Mode State
  const [notes, setNotes] = useState<ChalkboardNotes | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isMagicRefining, setIsMagicRefining] = useState(false);
  const [showMagicMenu, setShowMagicMenu] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isSetupExpanded, setIsSetupExpanded] = useState(false);

  // Active Math Target during editing
  const [activeMathTarget, setActiveMathTarget] = useState<{
    section: 'learningGoal' | 'definition' | 'concept' | 'workedExample' | 'summary' | 'exercise' | 'diagram' | 'homework' | 'table';
    index?: number;
    subIndex?: number;
  } | null>(null);

  // Board Layout Mode: 'three_panel' | 'two_panel' | 'document'
  const [boardLayout, setBoardLayout] = useState<'three_panel' | 'two_panel' | 'document'>('three_panel');

  // Board Theme: green_blackboard, slate_blackboard, whiteboard, notebook
  const [viewTheme, setViewTheme] = useState<'green_blackboard' | 'slate_blackboard' | 'whiteboard' | 'notebook'>('green_blackboard');

  // Saved Archive Repository
  const [savedNotes, setSavedNotes] = useState<ChalkboardNotes[]>([]);
  const [showArchiveModal, setShowArchiveModal] = useState(false);
  const [archiveSearch, setArchiveSearch] = useState('');

  // Classroom Projector Mode State
  const [showProjectorMode, setShowProjectorMode] = useState(false);
  const [projectorFontSize, setProjectorFontSize] = useState<'normal' | 'large' | 'xl'>('large');
  const [projectorRevealStep, setProjectorRevealStep] = useState<number>(0);
  const [isStepRevealActive, setIsStepRevealActive] = useState<boolean>(false);
  const [copyTimerSeconds, setCopyTimerSeconds] = useState(300);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const timerRef = useRef<any>(null);

  // Load Saved Notes on Open
  useEffect(() => {
    if (isOpen) {
      const activeTopic = initialTopic || lessonPlanContext?.topic || '';
      const activeGrade = initialGrade || lessonPlanContext?.gradeLevel || 'Basic 7 (JHS 1)';
      const activeSubject = initialSubject || lessonPlanContext?.subject || 'Integrated Science';
      setTopic(activeTopic);
      setGrade(activeGrade);
      setSubject(activeSubject);

      loadSavedNotesArchive();
    }
  }, [isOpen, initialTopic, lessonPlanContext]);

  // Load Saved Notes Archive
  const loadSavedNotesArchive = async () => {
    try {
      const localData: ChalkboardNotes[] = JSON.parse(localStorage.getItem('nacca_saved_chalkboard_notes') || '[]');
      let combined = [...localData];

      if (user && db) {
        try {
          const q = query(collection(db, `users/${user.uid}/saved_chalkboard_notes`));
          const snap = await getDocs(q);
          const remoteList: ChalkboardNotes[] = [];
          snap.forEach(d => {
            remoteList.push({ id: d.id, ...d.data() } as ChalkboardNotes);
          });
          const idMap = new Map();
          [...remoteList, ...combined].forEach(item => idMap.set(item.id || item.topic, item));
          combined = Array.from(idMap.values());
        } catch (e) {
          console.warn('Could not fetch remote chalkboard notes:', e);
        }
      }

      setSavedNotes(combined);
    } catch (e) {
      console.warn('Error reading saved chalkboard notes:', e);
    }
  };

  // Timer Effect for Projector Mode
  useEffect(() => {
    if (isTimerRunning) {
      timerRef.current = setInterval(() => {
        setCopyTimerSeconds(prev => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            setIsTimerRunning(false);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isTimerRunning]);

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // Generate Notes
  const handleGenerate = async (genTopic = topic, genGrade = grade, genSubj = subject) => {
    if (!genTopic.trim()) {
      showError('Please provide a topic to generate chalkboard notes.');
      return;
    }
    setIsLoading(true);
    try {
      const generated = await generateChalkboardNotesWithGemini(
        genTopic,
        genGrade,
        genSubj,
        subTopic,
        lessonPlanContext || undefined,
        pedagogicalFocus,
        customFocusPrompt
      );
      setNotes(generated);
      setIsEditing(false);
      setIsSetupExpanded(false);
      showSuccess('Chalkboard notes generated successfully!');
    } catch (err: any) {
      console.error(err);
      showError(err.message || 'Failed to generate chalkboard notes.');
    } finally {
      setIsLoading(false);
    }
  };

  // Magic AI Transformation
  const handleMagicRefine = async (action: ChalkboardMagicAction) => {
    if (!notes) return;
    setIsMagicRefining(true);
    setShowMagicMenu(false);
    try {
      const refined = await refineChalkboardNotesWithAi(notes, action);
      setNotes(refined);
      const actionLabel = 
        action === 'localize_ghana' ? 'Ghanaian context infused' :
        action === 'enrich_visual_table' ? 'Summary table added' :
        action === 'add_exit_ticket' ? '3-minute exit ticket added' :
        action === 'simplify_remedial' ? 'Remedial & differentiated notes generated' :
        'Higher-order rigor applied';
      showSuccess(`✨ ${actionLabel}!`);
    } catch (err: any) {
      console.error(err);
      showError(err.message || 'Failed to refine chalkboard notes.');
    } finally {
      setIsMagicRefining(false);
    }
  };

  // Math Symbol Inserter
  const insertChalkSymbol = (symbol: string) => {
    if (!notes) return;

    if (!activeMathTarget) {
      setNotes({
        ...notes,
        learningGoal: (notes.learningGoal || '') + symbol
      });
      return;
    }

    const { section, index = 0, subIndex = 0 } = activeMathTarget;

    if (section === 'learningGoal') {
      setNotes({ ...notes, learningGoal: (notes.learningGoal || '') + symbol });
    } else if (section === 'definition') {
      const updated = notes.keyDefinitions.map((d, i) => i === index ? { ...d, definition: d.definition + symbol } : d);
      setNotes({ ...notes, keyDefinitions: updated });
    } else if (section === 'concept') {
      const updated = notes.coreConcepts.map((c, i) => i === index ? c + symbol : c);
      setNotes({ ...notes, coreConcepts: updated });
    } else if (section === 'workedExample' && notes.workedExamples) {
      const updated = notes.workedExamples.map((we, i) => {
        if (i !== index) return we;
        const newSteps = we.stepByStepSolution.map((s, si) => si === subIndex ? s + symbol : s);
        return { ...we, stepByStepSolution: newSteps };
      });
      setNotes({ ...notes, workedExamples: updated });
    } else if (section === 'summary') {
      const updated = notes.chalkboardSummary.map((s, i) => i === index ? s + symbol : s);
      setNotes({ ...notes, chalkboardSummary: updated });
    } else if (section === 'exercise') {
      const updated = notes.exerciseQuestions.map((q, i) => i === index ? { ...q, question: q.question + symbol } : q);
      setNotes({ ...notes, exerciseQuestions: updated });
    } else if (section === 'diagram') {
      setNotes({ ...notes, diagramPrompt: (notes.diagramPrompt || '') + symbol });
    } else if (section === 'homework') {
      setNotes({ ...notes, homeworkPrompt: (notes.homeworkPrompt || '') + symbol });
    }
  };

  // Save Notes to Repository
  const handleSaveNotes = async () => {
    if (!notes) return;
    setIsSaving(true);
    try {
      const noteToSave: ChalkboardNotes = {
        ...notes,
        id: notes.id || `cb_${Date.now()}`,
        topic: notes.topic || topic,
        gradeLevel: notes.gradeLevel || grade,
        subject: notes.subject || subject,
        subTopic: notes.subTopic || subTopic,
        createdAt: notes.createdAt || new Date().toISOString()
      };

      const existing: ChalkboardNotes[] = JSON.parse(localStorage.getItem('nacca_saved_chalkboard_notes') || '[]');
      const filtered = existing.filter(n => n.id !== noteToSave.id);
      const updated = [noteToSave, ...filtered];
      localStorage.setItem('nacca_saved_chalkboard_notes', JSON.stringify(updated));

      if (user && db) {
        await setDoc(doc(db, `users/${user.uid}/saved_chalkboard_notes`, noteToSave.id!), noteToSave, { merge: true });
      }

      setNotes(noteToSave);
      setSavedNotes(updated);
      showSuccess('Saved chalkboard notes to repository.');
    } catch (err: any) {
      console.error(err);
      showError('Failed to save notes.');
    } finally {
      setIsSaving(false);
    }
  };

  // Delete Saved Note
  const handleDeleteSavedNote = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const existing: ChalkboardNotes[] = JSON.parse(localStorage.getItem('nacca_saved_chalkboard_notes') || '[]');
      const updated = existing.filter(n => n.id !== id);
      localStorage.setItem('nacca_saved_chalkboard_notes', JSON.stringify(updated));
      if (user && db) {
        await deleteDoc(doc(db, `users/${user.uid}/saved_chalkboard_notes`, id));
      }
      setSavedNotes(updated);
      showSuccess('Deleted chalkboard note from repository.');
    } catch (err: any) {
      console.error(err);
      showError('Failed to delete note.');
    }
  };

  // Copy Formatted Text
  const handleCopyText = () => {
    if (!notes) return;
    let text = `🇬🇭 CHALKBOARD NOTES SUMMARY\n`;
    text += `Subject: ${notes.subject} | Class: ${notes.gradeLevel}\n`;
    text += `Topic: ${notes.topic.toUpperCase()} ${notes.subTopic ? `(${notes.subTopic})` : ''}\n`;
    text += `Learning Goal: ${notes.learningGoal}\n\n`;

    text += `1. KEY DEFINITIONS:\n`;
    notes.keyDefinitions.forEach(d => {
      text += `• ${d.term}: ${d.definition}\n`;
    });

    text += `\n2. CORE CONCEPTS & RULES:\n`;
    notes.coreConcepts.forEach(c => {
      text += `• ${c}\n`;
    });

    if (notes.workedExamples && notes.workedExamples.length > 0) {
      text += `\n3. WORKED EXAMPLES:\n`;
      notes.workedExamples.forEach((we, i) => {
        text += `Example ${i + 1}: ${we.question}\n`;
        we.stepByStepSolution.forEach((step, sIdx) => {
          text += `  Step ${sIdx + 1}: ${step}\n`;
        });
      });
    }

    if (notes.chalkTable) {
      text += `\nSUMMARY TABLE: ${notes.chalkTable.title}\n`;
      text += `| ${notes.chalkTable.headers.join(' | ')} |\n`;
      notes.chalkTable.rows.forEach(r => {
        text += `| ${r.join(' | ')} |\n`;
      });
    }

    text += `\n4. KEY TAKEAWAYS:\n`;
    notes.chalkboardSummary.forEach(s => {
      text += `✓ ${s}\n`;
    });

    text += `\n5. CLASS EXERCISE (FOR NOTEBOOKS):\n`;
    notes.exerciseQuestions.forEach((q, i) => {
      text += `${i + 1}. ${q.question} ${q.marks ? `[${q.marks} marks]` : ''}\n`;
    });

    if (notes.exitTicketQuestions && notes.exitTicketQuestions.length > 0) {
      text += `\n6. 3-MINUTE EXIT TICKET:\n`;
      notes.exitTicketQuestions.forEach((et, i) => {
        text += `Q${i + 1}: ${et.question}\n`;
      });
    }

    if (notes.homeworkPrompt) {
      text += `\nHOMEWORK: ${notes.homeworkPrompt}\n`;
    }

    navigator.clipboard.writeText(text);
    setCopied(true);
    showSuccess('Copied chalkboard notes to clipboard!');
    setTimeout(() => setCopied(false), 2500);
  };

  // Export to Word
  const handleExportDocx = async () => {
    if (!notes) return;
    try {
      await exportChalkboardNotesToDocx(notes);
      showSuccess('Exported Chalkboard Notes as Word document (.docx)');
      setShowExportMenu(false);
    } catch (err: any) {
      console.error(err);
      showError('Failed to export Word document.');
    }
  };

  // Export Student Handout
  const handleExportStudentHandout = async () => {
    if (!notes) return;
    try {
      await exportChalkboardStudentHandoutToDocx(notes);
      showSuccess('Exported Student Notebook Handout (.docx)');
      setShowExportMenu(false);
    } catch (err: any) {
      console.error(err);
      showError('Failed to export student handout.');
    }
  };

  // Print
  const handlePrint = () => {
    setShowExportMenu(false);
    window.print();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-md animate-in fade-in overflow-y-auto">
      <div className={`w-full max-w-7xl rounded-3xl border shadow-2xl flex flex-col max-h-[95vh] overflow-hidden ${
        isDark ? 'bg-[#0b0f19] border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
      }`}>

        {/* Top Header Bar */}
        <div className={`px-6 py-4 border-b flex items-center justify-between gap-4 ${
          isDark ? 'border-slate-800 bg-[#0f1422]' : 'border-slate-100 bg-slate-50/70'
        }`}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold tracking-tight">
                  Teacher Chalkboard Notes
                </h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  NaCCA Standard
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Classroom board summary, worked examples & student exercises
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowArchiveModal(true)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-all cursor-pointer ${
                isDark 
                  ? 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700' 
                  : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200 shadow-xs'
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5 text-slate-400" />
              <span>Saved Archive</span>
              <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-slate-700/50 text-slate-300">
                {savedNotes.length}
              </span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className={`p-2 rounded-xl transition-colors cursor-pointer ${
                isDark ? 'hover:bg-slate-800 text-slate-400 hover:text-white' : 'hover:bg-slate-100 text-slate-400 hover:text-slate-700'
              }`}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">

          {/* Smart Collapsible Configuration Strip */}
          {notes && !isSetupExpanded ? (
            <div className={`px-4 py-3 rounded-2xl border flex items-center justify-between flex-wrap gap-3 shadow-sm transition-all ${
              isDark ? 'bg-[#0f1422] border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'
            }`}>
              <div className="flex items-center gap-2.5 flex-wrap min-w-0">
                <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                  {subject} · {grade}
                </span>
                <span className="font-extrabold text-xs sm:text-sm tracking-tight truncate max-w-[280px] sm:max-w-md text-white">
                  "{topic}"
                </span>
                <span className="hidden md:inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
                  <span>•</span>
                  <span>{FOCUS_PRESETS.find(p => p.id === pedagogicalFocus)?.label || 'Balanced Summary'}</span>
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsSetupExpanded(true)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-all cursor-pointer ${
                    isDark 
                      ? 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700' 
                      : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200 shadow-xs'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5 text-slate-400" />
                  <span>Change Topic</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleGenerate()}
                  disabled={isLoading}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                  <span>Regenerate</span>
                </button>
              </div>
            </div>
          ) : (
            <div className={`p-5 rounded-2xl border transition-all ${
              isDark ? 'bg-[#0f1422] border-slate-800/80' : 'bg-slate-50 border-slate-200/80'
            }`}>
              {notes && (
                <div className="flex items-center justify-between pb-3 mb-3.5 border-b border-slate-800/60">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-indigo-400"></span>
                    <span className="text-xs font-bold text-slate-300">Edit Lesson Parameters & Pedagogical Focus</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsSetupExpanded(false)}
                    className="text-xs font-semibold text-slate-400 hover:text-white px-2 py-1 rounded-lg hover:bg-slate-800 transition-colors"
                  >
                    Hide / Keep Current
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mb-4">
                {/* Topic Input */}
                <div className="lg:col-span-2">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Lesson Topic
                  </label>
                  <input
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="e.g. Photosynthesis, Fractions, Akan Chieftaincy, Electric Circuits..."
                    className={`w-full px-3.5 py-2 text-xs font-semibold rounded-xl border focus:outline-none focus:ring-2 focus:ring-indigo-500/40 transition-all ${
                      isDark ? 'bg-slate-900 border-slate-700/80 text-white placeholder-slate-500' : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </div>

                {/* Subject Select */}
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Subject
                  </label>
                  <select
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className={`w-full px-3 py-2 text-xs font-semibold rounded-xl border focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                      isDark ? 'bg-slate-900 border-slate-700/80 text-white' : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  >
                    {SUBJECT_OPTIONS.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                {/* Grade Select */}
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Grade / Class
                  </label>
                  <select
                    value={grade}
                    onChange={(e) => setGrade(e.target.value)}
                    className={`w-full px-3 py-2 text-xs font-semibold rounded-xl border focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                      isDark ? 'bg-slate-900 border-slate-700/80 text-white' : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  >
                    {GRADE_OPTIONS.map(g => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Pedagogical Focus Strip & Action Button */}
              <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 pt-3.5 border-t border-slate-700/30">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-bold text-slate-400 mr-1.5">
                    Pedagogical Focus:
                  </span>
                  {FOCUS_PRESETS.map(p => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPedagogicalFocus(p.id)}
                      className={`px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                        pedagogicalFocus === p.id
                          ? 'bg-indigo-600 text-white shadow-xs font-semibold'
                          : isDark
                          ? 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white border border-slate-800'
                          : 'bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200'
                      }`}
                    >
                      <span>{p.label}</span>
                    </button>
                  ))}
                </div>

                {/* Generate Button */}
                <button
                  type="button"
                  onClick={() => handleGenerate()}
                  disabled={isLoading || !topic.trim()}
                  className="w-full lg:w-auto px-5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Structuring Chalkboard Notes...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{notes ? 'Update & Regenerate Notes' : 'Generate Chalkboard Notes'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Loading Skeleton */}
          {isLoading && !notes && (
            <div className={`p-12 rounded-3xl border border-dashed flex flex-col items-center justify-center text-center space-y-3 ${
              isDark ? 'bg-slate-900/30 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 animate-pulse">
                <Layers className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-200">Structuring Classroom Chalkboard Notes</h3>
                <p className="text-xs text-slate-400 mt-1 max-w-sm">
                  Formulating core definitions, chalk summary bullet points, worked examples, and notebook exercises...
                </p>
              </div>
            </div>
          )}

          {/* Empty State */}
          {!isLoading && !notes && (
            <div className={`p-12 rounded-3xl border border-dashed flex flex-col items-center justify-center text-center space-y-3 ${
              isDark ? 'bg-slate-900/20 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="w-12 h-12 rounded-2xl bg-slate-800 flex items-center justify-center text-slate-400">
                <BookOpen className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-200">Ready to create chalkboard notes</h3>
                <p className="text-xs text-slate-400 mt-1 max-w-md">
                  Enter your lesson topic above and click generate to build a complete classroom chalkboard summary.
                </p>
              </div>
            </div>
          )}

          {/* Generated Chalkboard Notes Canvas */}
          {notes && (
            <div className="space-y-4 animate-in fade-in duration-300">

              {/* UNIFIED WORKSPACE CONTROL STRIP */}
              <div className={`p-2.5 rounded-2xl border flex items-center justify-between flex-wrap gap-2.5 ${
                isDark ? 'bg-[#0f1422] border-slate-800' : 'bg-white border-slate-200 shadow-xs'
              }`}>
                
                {/* Left: Layout & Theme Segmented Controls */}
                <div className="flex items-center gap-2 flex-wrap">
                  {/* Layout Segmented Control */}
                  <div className={`flex items-center p-1 rounded-xl border text-xs font-semibold ${
                    isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-slate-100 border-slate-200'
                  }`}>
                    <button
                      type="button"
                      onClick={() => setBoardLayout('three_panel')}
                      className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                        boardLayout === 'three_panel' 
                          ? isDark ? 'bg-slate-800 text-white shadow-xs' : 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                      title="3-Panel Classroom Chalkboard Simulation"
                    >
                      <Columns className="w-3.5 h-3.5" />
                      <span>3-Panel Board</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setBoardLayout('two_panel')}
                      className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                        boardLayout === 'two_panel' 
                          ? isDark ? 'bg-slate-800 text-white shadow-xs' : 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                      title="2-Panel Split Board"
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                      <span>2-Panel</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setBoardLayout('document')}
                      className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                        boardLayout === 'document' 
                          ? isDark ? 'bg-slate-800 text-white shadow-xs' : 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                      title="Continuous Flow"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Flow</span>
                    </button>
                  </div>

                  {/* Surface Skin Segmented Control */}
                  <div className={`flex items-center p-0.5 rounded-xl border text-xs font-semibold ${
                    isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-slate-100 border-slate-200'
                  }`}>
                    <button
                      type="button"
                      onClick={() => setViewTheme('green_blackboard')}
                      className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                        viewTheme === 'green_blackboard' 
                          ? 'bg-emerald-950/90 text-emerald-300 border border-emerald-700/60 shadow-xs' 
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                      title="Green Blackboard (Standard Ghana Classroom Chalkboard)"
                    >
                      <span>🟩</span>
                      <span className="hidden md:inline">Chalk</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setViewTheme('slate_blackboard')}
                      className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                        viewTheme === 'slate_blackboard' 
                          ? 'bg-slate-800 text-cyan-300 border border-slate-600 shadow-xs' 
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                      title="Slate Blackboard"
                    >
                      <span>⬛</span>
                      <span className="hidden md:inline">Slate</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setViewTheme('whiteboard')}
                      className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                        viewTheme === 'whiteboard' 
                          ? 'bg-white text-slate-900 border border-slate-300 shadow-xs' 
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                      title="Dry-Erase Marker Whiteboard"
                    >
                      <span>⬜</span>
                      <span className="hidden md:inline">White</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setViewTheme('notebook')}
                      className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                        viewTheme === 'notebook' 
                          ? 'bg-amber-100 text-amber-950 border border-amber-300 shadow-xs' 
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                      title="Student Exercise Notebook"
                    >
                      <span>📝</span>
                      <span className="hidden md:inline">Paper</span>
                    </button>
                  </div>
                </div>

                {/* Right: AI Magic, Projector, Edit, Unified Export Hub */}
                <div className="flex items-center gap-2 flex-wrap">
                  
                  {/* ✨ Magic AI Dropdown */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowMagicMenu(!showMagicMenu)}
                      disabled={isMagicRefining}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-xl border flex items-center gap-1.5 cursor-pointer transition-all ${
                        isDark 
                          ? 'bg-indigo-950/40 text-indigo-300 border-indigo-500/30 hover:bg-indigo-900/40' 
                          : 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100'
                      }`}
                    >
                      <Sparkles className={`w-3.5 h-3.5 ${isMagicRefining ? 'animate-spin' : 'text-indigo-400'}`} />
                      <span>{isMagicRefining ? 'Refining...' : 'Refine Notes'}</span>
                      <ChevronDown className="w-3 h-3 opacity-60" />
                    </button>

                    {showMagicMenu && (
                      <>
                        <div className="fixed inset-0 z-30" onClick={() => setShowMagicMenu(false)} />
                        <div className="absolute right-0 top-9 w-60 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-1.5 z-40 space-y-1 text-left animate-in fade-in zoom-in-95 duration-150">
                          <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100 dark:border-slate-800">
                            Note Adjustments
                          </div>
                          <button
                            onClick={() => handleMagicRefine('localize_ghana')}
                            className="w-full px-2.5 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                          >
                            <span className="text-sm">🇬🇭</span>
                            <div>
                              <div className="font-semibold">Ghanaian Context</div>
                              <div className="text-[10px] text-slate-400">Local currency (GH₵), food, cities</div>
                            </div>
                          </button>
                          <button
                            onClick={() => handleMagicRefine('enrich_visual_table')}
                            className="w-full px-2.5 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                          >
                            <span className="text-sm">📊</span>
                            <div>
                              <div className="font-semibold">Add Summary Table</div>
                              <div className="text-[10px] text-slate-400">Structured comparison matrix</div>
                            </div>
                          </button>
                          <button
                            onClick={() => handleMagicRefine('add_exit_ticket')}
                            className="w-full px-2.5 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                          >
                            <span className="text-sm">🎯</span>
                            <div>
                              <div className="font-semibold">3-Min Exit Ticket</div>
                              <div className="text-[10px] text-slate-400">Rapid lesson wrap-up check</div>
                            </div>
                          </button>
                          <button
                            onClick={() => handleMagicRefine('simplify_remedial')}
                            className="w-full px-2.5 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                          >
                            <span className="text-sm">📉</span>
                            <div>
                              <div className="font-semibold">Remedial & Differentiated</div>
                              <div className="text-[10px] text-slate-400">Simplified language for inclusion</div>
                            </div>
                          </button>
                          <button
                            onClick={() => handleMagicRefine('deepen_rigor')}
                            className="w-full px-2.5 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                          >
                            <span className="text-sm">📈</span>
                            <div>
                              <div className="font-semibold">Increase Rigor</div>
                              <div className="text-[10px] text-slate-400">Higher-order analytical problems</div>
                            </div>
                          </button>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Inline Edit Toggle */}
                  <button
                    type="button"
                    onClick={() => setIsEditing(!isEditing)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-xl border flex items-center gap-1.5 transition-all cursor-pointer ${
                      isEditing
                        ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                        : isDark
                        ? 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
                        : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{isEditing ? 'Done' : 'Edit'}</span>
                  </button>

                  {/* Save to Repository */}
                  <button
                    type="button"
                    onClick={handleSaveNotes}
                    disabled={isSaving}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-xl border flex items-center gap-1.5 transition-all cursor-pointer ${
                      isDark 
                        ? 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700' 
                        : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                    title="Save to personal archive"
                  >
                    <Save className="w-3.5 h-3.5 text-slate-400" />
                    <span>{isSaving ? 'Saving...' : 'Save'}</span>
                  </button>

                  {/* Unified Export Menu */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowExportMenu(!showExportMenu)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-xl border flex items-center gap-1.5 cursor-pointer transition-all ${
                        isDark 
                          ? 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700' 
                          : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200 shadow-xs'
                      }`}
                    >
                      <FileDown className="w-3.5 h-3.5 text-slate-400" />
                      <span>Export</span>
                      <ChevronDown className="w-3 h-3 opacity-60" />
                    </button>

                    {showExportMenu && (
                      <>
                        <div className="fixed inset-0 z-30" onClick={() => setShowExportMenu(false)} />
                        <div className="absolute right-0 top-9 w-52 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-1.5 z-40 space-y-1 text-left animate-in fade-in zoom-in-95 duration-150">
                          <button
                            onClick={handleExportDocx}
                            className="w-full px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5 text-indigo-400" />
                            <span>Word Document (.docx)</span>
                          </button>
                          <button
                            onClick={handleExportStudentHandout}
                            className="w-full px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5 text-blue-400" />
                            <span>Student Blank Handout</span>
                          </button>
                          <button
                            onClick={handleCopyText}
                            className="w-full px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5 text-slate-400" />
                            <span>{copied ? 'Copied!' : 'Copy Text (WhatsApp)'}</span>
                          </button>
                          <div className="h-px bg-slate-100 dark:bg-slate-800 my-1" />
                          <button
                            onClick={handlePrint}
                            className="w-full px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5 text-slate-400" />
                            <span>Print / PDF</span>
                          </button>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Projector Fullscreen Hero Mode */}
                  <button
                    type="button"
                    onClick={() => setShowProjectorMode(true)}
                    className="px-3.5 py-1.5 text-xs font-bold rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white flex items-center gap-1.5 cursor-pointer shadow-md shadow-emerald-950/40 active:scale-95 transition-all"
                    title="Launch classroom presentation with step-by-step reveal and timer"
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>Projector Mode</span>
                  </button>
                </div>
              </div>

              {/* MATH & SCIENCE QUICK CHALK FORMULA BAR */}
              {isEditing && (
                <div className={`p-2.5 rounded-2xl border flex items-center gap-2 overflow-x-auto custom-scrollbar ${
                  isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-slate-100 border-slate-200'
                }`}>
                  <span className="text-[10px] font-bold uppercase text-amber-400 tracking-wider shrink-0 flex items-center gap-1">
                    <PenTool className="w-3 h-3" /> Quick Math & Science Symbols:
                  </span>
                  <div className="flex items-center gap-1 flex-nowrap">
                    {CHALK_MATH_SYMBOLS.map(sym => (
                      <button
                        key={sym}
                        type="button"
                        onClick={() => insertChalkSymbol(sym)}
                        className="px-2.5 py-1 rounded-lg bg-black/20 hover:bg-indigo-500/20 text-indigo-300 font-semibold text-xs border border-white/10 hover:border-indigo-400/40 transition-all cursor-pointer shrink-0"
                      >
                        {sym}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* THE ELEGANT CHALKBOARD CANVAS */}
              <div 
                id="chalkboard-printable-area"
                className={`rounded-3xl p-6 sm:p-8 transition-all duration-300 relative border ${
                  viewTheme === 'green_blackboard'
                    ? 'bg-[#0d1e16] text-slate-100 border-[#233d2c] shadow-2xl ring-4 sm:ring-8 ring-[#16271c]/80 font-sans'
                    : viewTheme === 'slate_blackboard'
                    ? 'bg-[#0c121d] text-slate-100 border-slate-800 shadow-2xl ring-4 sm:ring-8 ring-slate-900/80 font-sans'
                    : viewTheme === 'whiteboard'
                    ? 'bg-white text-slate-900 border-slate-300 shadow-xl ring-4 sm:ring-8 ring-slate-100 font-sans'
                    : 'bg-[#faf8f0] text-slate-900 border-amber-200/90 shadow-xl ring-4 sm:ring-8 ring-amber-100/60 font-sans relative overflow-hidden'
                }`}
              >
                {/* Notebook Red Margin Line */}
                {viewTheme === 'notebook' && (
                  <div className="absolute top-0 bottom-0 left-12 w-[1.5px] bg-rose-400/60 pointer-events-none" />
                )}

                {/* Chalkboard Top Header Strip */}
                <div className={`border-b pb-4 mb-6 relative z-10 ${
                  viewTheme === 'green_blackboard' ? 'border-emerald-800/30' :
                  viewTheme === 'slate_blackboard' ? 'border-slate-800' :
                  viewTheme === 'whiteboard' ? 'border-slate-200' : 'border-amber-200'
                }`}>
                  <div className="flex justify-between items-center flex-wrap gap-2 text-xs font-semibold text-slate-400 mb-2">
                    <span className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-500" />
                      {new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </span>
                    <span className="flex items-center gap-1.5 font-bold text-slate-300">
                      <BookMarked className="w-3.5 h-3.5 text-indigo-400" />
                      {notes.subject.toUpperCase()} · {notes.gradeLevel}
                    </span>
                  </div>

                  <h1 className={`text-2xl sm:text-3xl font-extrabold text-center tracking-tight mt-1 ${
                    viewTheme === 'green_blackboard' ? 'text-emerald-300' :
                    viewTheme === 'slate_blackboard' ? 'text-cyan-300' :
                    viewTheme === 'whiteboard' ? 'text-slate-900' : 'text-slate-900'
                  }`}>
                    {notes.topic.toUpperCase()}
                  </h1>

                  {notes.subTopic && (
                    <p className="text-center text-xs sm:text-sm text-slate-400 font-medium mt-0.5">
                      Sub-Topic: {notes.subTopic}
                    </p>
                  )}

                  {/* Standard & Indicator Badges */}
                  {(notes.contentStandard || notes.indicator) && (
                    <div className="flex justify-center gap-2 mt-2">
                      {notes.contentStandard && (
                        <span className="text-[10px] px-2 py-0.5 rounded font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          Std: {notes.contentStandard}
                        </span>
                      )}
                      {notes.indicator && (
                        <span className="text-[10px] px-2 py-0.5 rounded font-medium bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                          Ind: {notes.indicator}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Learning Goal Banner */}
                  <div className={`mt-4 p-3.5 rounded-2xl text-xs sm:text-sm flex items-start gap-3 ${
                    viewTheme === 'green_blackboard' ? 'bg-emerald-950/40 border border-emerald-800/40 text-emerald-100' :
                    viewTheme === 'slate_blackboard' ? 'bg-slate-900/60 border border-slate-800 text-slate-200' :
                    viewTheme === 'whiteboard' ? 'bg-slate-50 border border-slate-200 text-slate-800' : 'bg-amber-100/50 border border-amber-200 text-amber-950'
                  }`}>
                    <Target className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <span className="font-bold text-amber-300 mr-1.5">Learning Goal:</span>
                      {isEditing ? (
                        <input
                          type="text"
                          value={notes.learningGoal}
                          onFocus={() => setActiveMathTarget({ section: 'learningGoal' })}
                          onChange={(e) => setNotes({ ...notes, learningGoal: e.target.value })}
                          className="w-full mt-1 p-1.5 bg-black/40 rounded border border-white/20 text-xs text-white"
                        />
                      ) : (
                        <span className="font-medium">{notes.learningGoal}</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* 3-PANEL / 2-PANEL / FLOW BOARD CONTENT */}
                <div className={`relative z-10 ${
                  boardLayout === 'three_panel' ? 'grid grid-cols-1 lg:grid-cols-3 gap-6' :
                  boardLayout === 'two_panel' ? 'grid grid-cols-1 lg:grid-cols-2 gap-6' :
                  'space-y-6'
                }`}>

                  {/* ================= PANEL 1: WING 1 (Definitions & Glossary) ================= */}
                  <div className={`space-y-6 ${boardLayout === 'three_panel' ? 'lg:border-r lg:pr-6 border-slate-800/40' : ''}`}>
                    {/* Key Definitions */}
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-md bg-amber-500/10 text-amber-400 text-[11px] font-black flex items-center justify-center border border-amber-500/20">
                            01
                          </span>
                          <h2 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                            Key Definitions & Rules
                          </h2>
                        </div>
                        {isEditing && (
                          <button
                            type="button"
                            onClick={() => {
                              const updated = [...notes.keyDefinitions, { term: 'New Term', definition: 'Explanation of new term...' }];
                              setNotes({ ...notes, keyDefinitions: updated });
                            }}
                            className="text-[10px] px-2 py-0.5 rounded font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 cursor-pointer"
                          >
                            + Term
                          </button>
                        )}
                      </div>

                      <div className="space-y-3">
                        {notes.keyDefinitions.map((def, i) => (
                          <div key={i} className="text-xs leading-relaxed flex items-start gap-2">
                            <span className="text-amber-400 font-bold">•</span>
                            {isEditing ? (
                              <div className="flex-1 flex flex-col gap-1">
                                <input
                                  type="text"
                                  value={def.term}
                                  onFocus={() => setActiveMathTarget({ section: 'definition', index: i })}
                                  onChange={(e) => {
                                    const updated = notes.keyDefinitions.map((d, idx) => idx === i ? { ...d, term: e.target.value } : d);
                                    setNotes({ ...notes, keyDefinitions: updated });
                                  }}
                                  className="w-full p-1 bg-black/40 rounded border border-white/20 text-xs font-bold text-amber-300"
                                />
                                <textarea
                                  rows={2}
                                  value={def.definition}
                                  onFocus={() => setActiveMathTarget({ section: 'definition', index: i })}
                                  onChange={(e) => {
                                    const updated = notes.keyDefinitions.map((d, idx) => idx === i ? { ...d, definition: e.target.value } : d);
                                    setNotes({ ...notes, keyDefinitions: updated });
                                  }}
                                  className="w-full p-1 bg-black/40 rounded border border-white/20 text-xs text-white"
                                />
                              </div>
                            ) : (
                              <div>
                                <span className="font-bold text-amber-200 mr-1.5">{def.term}:</span>
                                <span className="text-slate-300">{def.definition}</span>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Key Takeaways */}
                    <div className="p-3.5 rounded-2xl bg-black/20 border border-white/5 space-y-2">
                      <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Core Takeaways</span>
                      </h3>
                      <div className="space-y-1.5 text-xs text-slate-300">
                        {notes.chalkboardSummary.map((sum, i) => (
                          <div key={i} className="flex items-start gap-2">
                            <span className="text-emerald-400 font-bold shrink-0">✓</span>
                            <span>{sum}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* ================= PANEL 2: CENTER MAIN (Concepts & Worked Demonstration) ================= */}
                  <div className={`space-y-6 ${boardLayout === 'three_panel' ? 'lg:border-r lg:pr-6 border-slate-800/40' : ''}`}>
                    {/* Core Concepts */}
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-md bg-cyan-500/10 text-cyan-400 text-[11px] font-black flex items-center justify-center border border-cyan-500/20">
                            02
                          </span>
                          <h2 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                            Core Concepts & Rules
                          </h2>
                        </div>
                        {isEditing && (
                          <button
                            type="button"
                            onClick={() => {
                              const updated = [...notes.coreConcepts, 'New concept point...'];
                              setNotes({ ...notes, coreConcepts: updated });
                            }}
                            className="text-[10px] px-2 py-0.5 rounded font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 cursor-pointer"
                          >
                            + Concept
                          </button>
                        )}
                      </div>

                      <ul className="space-y-2.5 text-xs leading-relaxed">
                        {notes.coreConcepts.map((concept, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="text-cyan-400 font-bold shrink-0">•</span>
                            {isEditing ? (
                              <input
                                type="text"
                                value={concept}
                                onFocus={() => setActiveMathTarget({ section: 'concept', index: i })}
                                onChange={(e) => {
                                  const updated = notes.coreConcepts.map((c, idx) => idx === i ? e.target.value : c);
                                  setNotes({ ...notes, coreConcepts: updated });
                                }}
                                className="flex-1 p-1 bg-black/40 rounded border border-white/20 text-xs text-white"
                              />
                            ) : (
                              <span className="text-slate-200">{concept}</span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Worked Examples */}
                    {notes.workedExamples && notes.workedExamples.length > 0 && (
                      <div className="space-y-3">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                          Worked Demonstration
                        </h3>
                        {notes.workedExamples.map((ex, i) => (
                          <div 
                            key={i} 
                            className="p-3.5 rounded-2xl bg-black/25 border border-emerald-500/20 space-y-2"
                          >
                            <p className="font-bold text-xs text-emerald-200">
                              Example {i + 1}: {ex.question}
                            </p>
                            <div className="space-y-1.5 pl-3 border-l-2 border-emerald-500/40 text-xs">
                              {ex.stepByStepSolution.map((step, sIdx) => (
                                <div key={sIdx} className="flex items-start gap-1.5">
                                  <span className="font-bold text-emerald-400 shrink-0">Step {sIdx + 1}:</span>
                                  <span className="text-slate-300">{step}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Chalk Table */}
                    {notes.chalkTable && notes.chalkTable.headers && (
                      <div className="p-3.5 rounded-2xl border border-white/10 bg-black/20 space-y-2">
                        <h3 className="text-xs font-bold uppercase text-slate-300 tracking-wider flex items-center gap-1.5">
                          <TableIcon className="w-3.5 h-3.5 text-indigo-400" />
                          <span>{notes.chalkTable.title || 'Summary Table'}</span>
                        </h3>
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs text-left border-collapse">
                            <thead>
                              <tr className="border-b border-white/10 text-slate-400">
                                {notes.chalkTable.headers.map((h, hi) => (
                                  <th key={hi} className="p-1.5 font-bold">{h}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {notes.chalkTable.rows.map((row, ri) => (
                                <tr key={ri} className="border-b border-white/5 text-slate-300">
                                  {row.map((cell, ci) => (
                                    <td key={ci} className="p-1.5">{cell}</td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* ================= PANEL 3: RIGHT WING (Exercises & Wrap-Up) ================= */}
                  <div className="space-y-6">
                    {/* Class Notebook Exercises */}
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-md bg-amber-500/10 text-amber-400 text-[11px] font-black flex items-center justify-center border border-amber-500/20">
                            03
                          </span>
                          <h2 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                            Class Notebook Exercises
                          </h2>
                        </div>
                        {isEditing && (
                          <button
                            type="button"
                            onClick={() => {
                              const updated = [...notes.exerciseQuestions, { question: 'New exercise...', marks: 2 }];
                              setNotes({ ...notes, exerciseQuestions: updated });
                            }}
                            className="text-[10px] px-2 py-0.5 rounded font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 cursor-pointer"
                          >
                            + Question
                          </button>
                        )}
                      </div>

                      <div className="space-y-2.5">
                        {notes.exerciseQuestions.map((q, i) => (
                          <div key={i} className="text-xs p-3 rounded-xl bg-black/20 border border-white/5 flex items-start justify-between gap-3">
                            <div className="flex items-start gap-2">
                              <span className="font-bold text-amber-400">{i + 1}.</span>
                              <p className="text-slate-200 font-medium">{q.question}</p>
                            </div>
                            {q.marks && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20 whitespace-nowrap">
                                {q.marks} Marks
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Exit Ticket */}
                    {notes.exitTicketQuestions && notes.exitTicketQuestions.length > 0 && (
                      <div className="p-3.5 rounded-2xl bg-indigo-950/30 border border-indigo-500/30 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold uppercase text-indigo-300 flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5" />
                            <span>3-Min Exit Ticket</span>
                          </span>
                          <span className="text-[10px] text-slate-400">Oral / Notebook</span>
                        </div>
                        <div className="space-y-2">
                          {notes.exitTicketQuestions.map((et, i) => (
                            <div key={i} className="text-xs">
                              <p className="font-semibold text-slate-200">Q{i + 1}: {et.question}</p>
                              {et.expectedAnswer && (
                                <p className="text-[11px] text-indigo-300/80 italic mt-0.5">Expected: {et.expectedAnswer}</p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Homework */}
                    {notes.homeworkPrompt && (
                      <div className="p-3.5 rounded-2xl bg-black/25 border border-white/10 text-xs space-y-1">
                        <span className="font-bold text-slate-400 block uppercase text-[10px] tracking-wider">
                          Homework Assignment:
                        </span>
                        <p className="text-slate-200">{notes.homeworkPrompt}</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* CLASSROOM PROJECTOR FULLSCREEN OVERLAY */}
      {showProjectorMode && notes && (
        <div className="fixed inset-0 z-[100] bg-[#090e17] text-slate-100 p-6 sm:p-10 flex flex-col overflow-y-auto font-sans">
          {/* Projector Top Bar */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-8 flex-wrap gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                <Monitor className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs uppercase tracking-wider text-emerald-400 font-bold block">
                  Projector View
                </span>
                <h2 className="text-lg font-bold text-white">{notes.topic} ({notes.gradeLevel})</h2>
              </div>
            </div>

            {/* Controls */}
            <div className="flex items-center gap-3 flex-wrap">
              {/* Step Reveal */}
              <div className="flex items-center gap-1.5 bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-800 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setIsStepRevealActive(!isStepRevealActive);
                    if (!isStepRevealActive) setProjectorRevealStep(1);
                  }}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-colors ${
                    isStepRevealActive ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {isStepRevealActive ? `Step ${projectorRevealStep}/4` : 'Reveal: All'}
                </button>

                {isStepRevealActive && (
                  <>
                    <button
                      type="button"
                      onClick={() => setProjectorRevealStep(prev => Math.max(1, prev - 1))}
                      className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-white"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setProjectorRevealStep(prev => Math.min(4, prev + 1))}
                      className="p-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-bold"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>

              {/* Timer */}
              <div className="flex items-center gap-2 bg-slate-900 px-3.5 py-1.5 rounded-xl border border-slate-800">
                <Clock className="w-4 h-4 text-amber-400" />
                <span className="text-sm font-bold text-amber-300 font-mono w-12 text-center">
                  {formatTimer(copyTimerSeconds)}
                </span>
                <button
                  type="button"
                  onClick={() => setIsTimerRunning(!isTimerRunning)}
                  className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-white text-xs cursor-pointer"
                >
                  {isTimerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsTimerRunning(false);
                    setCopyTimerSeconds(300);
                  }}
                  className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-400 text-xs cursor-pointer"
                  title="Reset timer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Font Size */}
              <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800 text-xs font-bold">
                <button
                  onClick={() => setProjectorFontSize('normal')}
                  className={`px-2.5 py-1 rounded-lg ${projectorFontSize === 'normal' ? 'bg-slate-800 text-white' : 'text-slate-400'}`}
                >
                  A
                </button>
                <button
                  onClick={() => setProjectorFontSize('large')}
                  className={`px-2.5 py-1 rounded-lg ${projectorFontSize === 'large' ? 'bg-slate-800 text-white' : 'text-slate-400'}`}
                >
                  A+
                </button>
                <button
                  onClick={() => setProjectorFontSize('xl')}
                  className={`px-2.5 py-1 rounded-lg ${projectorFontSize === 'xl' ? 'bg-slate-800 text-white' : 'text-slate-400'}`}
                >
                  A++
                </button>
              </div>

              {/* Exit */}
              <button
                onClick={() => setShowProjectorMode(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>Exit</span>
              </button>
            </div>
          </div>

          {/* Projector Board View */}
          <div className={`max-w-5xl mx-auto w-full space-y-8 pb-16 ${
            projectorFontSize === 'normal' ? 'text-base' :
            projectorFontSize === 'large' ? 'text-lg' : 'text-xl'
          }`}>
            <div className="border-b border-slate-800 pb-6 text-center space-y-2">
              <div className="flex justify-between items-center text-xs font-semibold text-slate-400 uppercase">
                <span>SUBJECT: {notes.subject}</span>
                <span>CLASS: {notes.gradeLevel}</span>
              </div>
              <h1 className="text-4xl sm:text-5xl font-extrabold text-white tracking-tight">
                {notes.topic.toUpperCase()}
              </h1>
              {notes.subTopic && <p className="text-base text-slate-400">Sub-Topic: {notes.subTopic}</p>}
              <div className="mt-4 p-4 rounded-2xl bg-slate-900 border border-slate-800 text-slate-200 text-left flex items-start gap-3">
                <Target className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <p><strong className="text-amber-300">Learning Goal:</strong> {notes.learningGoal}</p>
              </div>
            </div>

            {/* Definitions (Step 1) */}
            {(!isStepRevealActive || projectorRevealStep >= 1) && (
              <div className="space-y-4">
                <h2 className="text-xl font-bold text-amber-300 uppercase tracking-wide">
                  1. Key Definitions & Rules
                </h2>
                <div className="space-y-3 pl-4">
                  {notes.keyDefinitions.map((d, i) => (
                    <p key={i} className="leading-relaxed">
                      <strong className="text-amber-200 mr-2">• {d.term}:</strong>
                      <span className="text-slate-300">{d.definition}</span>
                    </p>
                  ))}
                </div>
              </div>
            )}

            {/* Core Concepts (Step 2) */}
            {(!isStepRevealActive || projectorRevealStep >= 2) && (
              <div className="space-y-4">
                <h2 className="text-xl font-bold text-cyan-300 uppercase tracking-wide">
                  2. Core Concepts & Rules
                </h2>
                <ul className="space-y-3 pl-4">
                  {notes.coreConcepts.map((c, i) => (
                    <li key={i} className="leading-relaxed text-slate-200">
                      <span className="text-cyan-400 mr-2 font-bold">•</span>
                      <span>{c}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Worked Examples (Step 3) */}
            {(!isStepRevealActive || projectorRevealStep >= 3) && notes.workedExamples && notes.workedExamples.length > 0 && (
              <div className="space-y-4">
                <h2 className="text-xl font-bold text-emerald-300 uppercase tracking-wide">
                  3. Worked Examples
                </h2>
                <div className="space-y-4">
                  {notes.workedExamples.map((ex, i) => (
                    <div key={i} className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
                      <p className="font-bold text-emerald-200">Example {i + 1}: {ex.question}</p>
                      <div className="space-y-1.5 pl-4 border-l-2 border-emerald-500/40">
                        {ex.stepByStepSolution.map((s, si) => (
                          <p key={si} className="text-slate-300">
                            <strong className="text-emerald-400 mr-2">Step {si + 1}:</strong>
                            <span>{s}</span>
                          </p>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Exercises (Step 4) */}
            {(!isStepRevealActive || projectorRevealStep >= 4) && (
              <div className="space-y-6">
                <div className="space-y-4">
                  <h2 className="text-xl font-bold text-yellow-300 uppercase tracking-wide">
                    4. Class Notebook Exercises
                  </h2>
                  <div className="space-y-3 pl-4">
                    {notes.exerciseQuestions.map((q, i) => (
                      <div key={i} className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex justify-between items-baseline gap-4">
                        <p className="font-semibold text-white">{i + 1}. {q.question}</p>
                        {q.marks && (
                          <span className="text-xs px-2.5 py-1 rounded-lg bg-yellow-500/10 text-yellow-300 border border-yellow-500/20 font-bold whitespace-nowrap">
                            {q.marks} Marks
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {notes.homeworkPrompt && (
                  <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 text-slate-200">
                    <strong className="text-amber-300 mr-2">HOMEWORK:</strong>
                    <span>{notes.homeworkPrompt}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SAVED NOTES ARCHIVE MODAL */}
      {showArchiveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in">
          <div className={`w-full max-w-2xl rounded-3xl border shadow-2xl flex flex-col max-h-[80vh] overflow-hidden ${
            isDark ? 'bg-[#0f1422] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className="p-5 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <FolderOpen className="w-5 h-5 text-indigo-400" />
                <h3 className="text-base font-bold">Chalkboard Notes Archive</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowArchiveModal(false)}
                className="p-1.5 rounded-xl hover:bg-slate-800 text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 border-b border-slate-800">
              <input
                type="text"
                value={archiveSearch}
                onChange={(e) => setArchiveSearch(e.target.value)}
                placeholder="Search saved notes by topic or subject..."
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-900 border border-slate-700 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {savedNotes.length === 0 ? (
                <div className="text-center py-10 text-slate-400 text-xs">
                  No saved notes in your archive.
                </div>
              ) : (
                savedNotes
                  .filter(n => 
                    !archiveSearch || 
                    n.topic.toLowerCase().includes(archiveSearch.toLowerCase()) || 
                    n.subject.toLowerCase().includes(archiveSearch.toLowerCase())
                  )
                  .map(note => (
                    <div
                      key={note.id || note.topic}
                      onClick={() => {
                        setNotes(note);
                        setTopic(note.topic);
                        setGrade(note.gradeLevel);
                        setSubject(note.subject);
                        setShowArchiveModal(false);
                        showSuccess(`Loaded "${note.topic}"`);
                      }}
                      className="p-3 rounded-2xl border border-slate-800 bg-slate-900/50 hover:bg-slate-800 transition-all flex items-center justify-between cursor-pointer"
                    >
                      <div>
                        <h4 className="text-sm font-bold text-white">{note.topic}</h4>
                        <p className="text-xs text-slate-400 mt-0.5">{note.subject} · {note.gradeLevel}</p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteSavedNote(note.id!, e)}
                        className="p-1.5 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-400"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
