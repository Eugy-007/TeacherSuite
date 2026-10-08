import React, { useState, useEffect, useRef } from 'react';
import { QuizQuestion, Slide, LessonPlan, AppMode, InteractiveModule } from '../types';
import { ThemeColors, isDarkTheme } from '../themes';
import { Monitor, FileText, Printer, ChevronRight, ChevronLeft, CheckCircle, Code, Palette, Layout, ImageIcon, Maximize, Minimize, Settings2, Type, PaintBucket, Image as ImageIconLucide, RotateCcw, Upload, BookOpen, Sparkles, Edit, Trash2, Plus, Save, X, Layers, PenLine, AlertCircle, PlayCircle, Wand2, Eye, Clipboard, Info, Check, Undo2, Download, ChevronDown, CheckCircle2, Clock } from 'lucide-react';
import FileSaver from 'file-saver';
import PptxGenJS from 'pptxgenjs';
import { generateImage, generateInteractiveModule, parseInteractiveModuleFromText } from '../services/geminiService';
import { BouncingDots } from './ui/bouncing-dots';
import { LiveQuizDashboard } from './LiveQuizDashboard';
import { ModuleViewer } from './ModuleViewer';
import { ModuleEditor } from './ModuleEditor';
import { QuizPreviewModal } from './QuizPreviewModal';
import { QuizEditor } from './QuizEditor';
import { useToast } from './GlobalToastContext';
import { parseBulkQuestions } from '../utils/quizUtils';

import { db, auth, storage, saveInteractiveModule, getInteractiveModule } from '../services/firebase';
import { doc, setDoc, updateDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL, deleteObject } from 'firebase/storage';
import { motion, AnimatePresence } from 'framer-motion';
import { getNaCCAGradeCode } from '../data/naccaCurriculum';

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
  'SHS 1 / Form 1',
  'SHS 2 / Form 2',
  'SHS 3 / Form 3'
];

interface ResourcesDisplayProps {
  topic: string;
  setTopic?: (topic: string) => void;
  grade?: string;
  setGrade?: (grade: string) => void;
  subject?: string;
  setSubject?: (subject: string) => void;
  quizDifficulty?: any;
  setQuizDifficulty?: (diff: any) => void;
  quiz: QuizQuestion[] | null;
  slides: Slide[] | null;
  lessonPlan: LessonPlan | null;
  isLoading: boolean;
  loadingStatus?: string;
  theme: ThemeColors;
  onSlidesUpdate?: (slides: Slide[]) => void;
  onQuizUpdate?: (quiz: QuizQuestion[]) => void | Promise<void>;
  onPlanUpdate?: (plan: LessonPlan) => void;
  setActiveTab?: (mode: AppMode) => void;
  quizQuestionCount?: number;
  setQuizQuestionCount?: (count: number) => void;
  onGenerateQuiz?: () => void;
  onGenerateSlides?: () => void;
  onNewPlan?: () => void;
  savedHistory?: any[];
  onOpenHistoryEntry?: (entry: any) => void;
  hasTopicForResources?: boolean;
  onSaveQuizResult?: (result: any) => void;
}

type SlideThemeId = 'minimalist' | 'modern' | 'professional';

interface SlideTheme {
  id: SlideThemeId;
  name: string;
  bgClass: string;
  containerClass: string; 
  titleClass: string;
  textClass: string;
  bulletColor: string; 
  bulletClass: string;
  controlsClass: string;
  controlBtnClass: string;
  decoration?: React.ReactNode;
}

const SLIDE_THEMES: Record<SlideThemeId, SlideTheme> = {
  minimalist: {
    id: 'minimalist',
    name: 'Minimalist',
    bgClass: 'bg-white border border-[#e1e7f0] shadow-xl',
    containerClass: 'p-8 md:p-16', 
    titleClass: 'text-2xl md:text-5xl font-bold text-[#0f172a] tracking-tight mb-4 md:mb-8 font-serif',
    textClass: 'text-[#0f172a] text-sm md:text-xl font-light leading-relaxed',
    bulletColor: '#334155',
    bulletClass: 'bg-slate-700',
    controlsClass: 'bg-[#f6f8fc] border-t border-[#e1e7f0] text-[#64748b]',
    controlBtnClass: 'hover:bg-slate-200 text-[#334155]',
    decoration: (
       <div className="absolute top-0 left-0 w-full h-2 bg-[#080a10]"></div>
    )
  },
  modern: {
    id: 'modern',
    name: 'Modern',
    bgClass: 'bg-slate-950 border-4 border-slate-900 shadow-2xl relative overflow-hidden',
    containerClass: 'p-6 md:p-14 relative z-10', 
    titleClass: 'text-3xl md:text-6xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-600 mb-6 md:mb-10 tracking-tighter drop-shadow-sm',
    textClass: 'text-[#cbd5e1] text-sm md:text-xl font-medium leading-relaxed',
    bulletColor: '#22d3ee',
    bulletClass: 'bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.5)]',
    controlsClass: 'bg-slate-950/80 backdrop-blur-md border-t border-[#1e243d] text-[#94a3b8]',
    controlBtnClass: 'hover:bg-white/10 text-white',
    decoration: (
      <>
        <div className="absolute top-[-10%] right-[-5%] w-[50%] h-[50%] bg-blue-600/20 rounded-full blur-[120px]"></div>
        <div className="absolute bottom-[-10%] left-[-5%] w-[40%] h-[40%] bg-purple-600/10 rounded-full blur-[100px]"></div>
        <div className="absolute top-0 left-0 w-full h-full opacity-20" style={{ backgroundImage: 'linear-gradient(rgba(255, 255, 255, 0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 255, 255, 0.03) 1px, transparent 1px)', backgroundSize: '40px 40px' }}></div>
      </>
    )
  },
  professional: {
    id: 'professional',
    name: 'Professional',
    bgClass: 'bg-indigo-950 border-4 border-indigo-900 shadow-2xl',
    containerClass: 'p-8 md:p-16', 
    titleClass: 'text-2xl md:text-5xl font-bold text-white mb-6 md:mb-8 pb-4 md:pb-6 border-b-2 border-amber-500/50',
    textClass: 'text-indigo-100 text-sm md:text-xl leading-loose',
    bulletColor: '#f59e0b',
    bulletClass: 'bg-amber-500',
    controlsClass: 'bg-indigo-950 border-t border-indigo-900 text-[#00c0f3]',
    controlBtnClass: 'hover:bg-white/10 text-white',
    decoration: (
      <div className="absolute inset-0 pointer-events-none opacity-5" style={{ backgroundImage: 'radial-gradient(circle, #ffffff 1px, transparent 1px)', backgroundSize: '24px 24px' }}></div>
    )
  }
};

interface CustomConfig {
    titleColor: string;
    textColor: string;
    bgColor: string;
    bgImage: string;
    titleSize: number; // percentage
    textSize: number; // percentage
    titleFont: string;
    bodyFont: string;
}

const AVAILABLE_FONTS = [
  { name: 'Arial', value: 'Arial' },
  { name: 'Verdana', value: 'Verdana' },
  { name: 'Helvetica', value: 'Helvetica' },
  { name: 'Times New Roman', value: 'Times New Roman' },
  { name: 'Georgia', value: 'Georgia' },
  { name: 'Courier New', value: 'Courier New' },
  { name: 'Trebuchet MS', value: 'Trebuchet MS' },
  { name: 'Impact', value: 'Impact' },
  { name: 'Comic Sans MS', value: 'Comic Sans MS' }
];


export const ResourcesDisplay: React.FC<ResourcesDisplayProps> = ({ 
  topic,
  setTopic,
  grade = 'Basic 4 (Class 4)',
  setGrade,
  subject = 'Science',
  setSubject,
  quizDifficulty = 'Mixed',
  setQuizDifficulty,
  quiz, 
  slides, 
  lessonPlan,
  isLoading, 
  loadingStatus,
  theme,
  onSlidesUpdate,
  onQuizUpdate,
  onPlanUpdate,
  setActiveTab,
  quizQuestionCount = 5,
  setQuizQuestionCount,
  onGenerateQuiz,
  onGenerateSlides,
  onNewPlan,
  savedHistory = [],
  onOpenHistoryEntry,
  hasTopicForResources,
  onSaveQuizResult
}) => {
  const { showSuccess, showError } = useToast();
  const [currentSlide, setCurrentSlide] = useState(0);
  const [slideTheme, setSlideTheme] = useState<SlideThemeId>('modern');
  const [isImageGenerating, setIsImageGenerating] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);

  const [activeGeneratorMode, setActiveGeneratorMode] = useState<'quiz' | 'slides' | 'module'>('quiz');
  const [interactiveModule, setInteractiveModule] = useState<InteractiveModule | null>(null);
  const [isEditingModule, setIsEditingModule] = useState(false);
  const [isSavingModule, setIsSavingModule] = useState(false);
  const [isGeneratingModule, setIsGeneratingModule] = useState(false);

  // Curriculum Standards & Export Menu state
  const [isAddingStandard, setIsAddingStandard] = useState(false);
  const [newStandardText, setNewStandardText] = useState('');
  const [showExportMenu, setShowExportMenu] = useState(false);

  const standardsList = React.useMemo(() => {
    if (!lessonPlan) return [];
    if (Array.isArray(lessonPlan.standards) && lessonPlan.standards.length > 0) {
      const filtered = lessonPlan.standards.filter(s => s && s.trim().length > 0);
      if (filtered.length > 0) return filtered;
    }
    const derived: string[] = [];
    const cs = (lessonPlan as any).contentStandard;
    if (cs && typeof cs === 'string' && cs.trim().length > 0) {
      derived.push(cs.trim());
    }
    const ind = (lessonPlan as any).indicator;
    if (ind && typeof ind === 'string' && ind.trim().length > 0 && !derived.includes(ind.trim())) {
      derived.push(ind.trim());
    }
    const perfInd = (lessonPlan as any).performanceIndicator;
    if (perfInd && typeof perfInd === 'string' && perfInd.trim().length > 0 && derived.length === 0) {
      derived.push(perfInd.trim());
    }
    return derived;
  }, [lessonPlan]);

  const handleMatchFromCurriculum = () => {
    const targetGrade = grade || lessonPlan?.gradeLevel || 'Basic 4';
    const targetTopic = lessonPlan?.topic || topic || 'Curriculum Standard';
    const gradeCode = getNaCCAGradeCode(targetGrade);
    const matched = `${gradeCode}.1.1: Demonstrate understanding of key principles and environmental stewardship of ${targetTopic}.`;
    const indicator = `${gradeCode}.1.1.1: Identify, investigate and explain human activities impacting ${targetTopic}.`;
    const newStandards = [matched, indicator];
    if (lessonPlan && onPlanUpdate) {
      onPlanUpdate({
        ...lessonPlan,
        standards: newStandards,
        contentStandard: matched,
        indicator: indicator
      });
      showSuccess('Matched official NaCCA curriculum standards!');
    }
  };

  const handleSaveCustomStandard = () => {
    if (!newStandardText.trim() || !lessonPlan) return;
    const updatedStandards = [...standardsList, newStandardText.trim()];
    if (onPlanUpdate) {
      onPlanUpdate({
        ...lessonPlan,
        standards: updatedStandards,
        contentStandard: updatedStandards[0]
      });
    }
    setNewStandardText('');
    setIsAddingStandard(false);
    showSuccess('Added curriculum standard.');
  };

  useEffect(() => {
    if (quiz && !slides) setActiveResourceTab('quiz');
    else if (slides) setActiveResourceTab('slides');
    else if (interactiveModule) setActiveResourceTab('module');
  }, [quiz, slides, interactiveModule]);

  // Global shortcuts: Cmd+N / Ctrl+N to return to studio, Cmd+Enter to generate
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Return to studio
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

      // Execute generation in studio
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        if (!quiz && !slides && !lessonPlan && !interactiveModule && topic.trim()) {
          e.preventDefault();
          if (activeGeneratorMode === 'quiz' && onGenerateQuiz) {
            onGenerateQuiz();
          } else if (activeGeneratorMode === 'slides' && onGenerateSlides) {
            onGenerateSlides();
          }
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onNewPlan, quiz, slides, lessonPlan, interactiveModule, topic, activeGeneratorMode, onGenerateQuiz, onGenerateSlides]);
  const [liveQuizPin, setLiveQuizPin] = useState<string | null>(() => {
    return localStorage.getItem('teachersuite_active_quiz_pin');
  });
  const [showQuizPreview, setShowQuizPreview] = useState(false);

  useEffect(() => {
    if (liveQuizPin) {
      localStorage.setItem('teachersuite_active_quiz_pin', liveQuizPin);
    } else {
      localStorage.removeItem('teachersuite_active_quiz_pin');
    }
  }, [liveQuizPin]);


  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [bulkImportText, setBulkImportText] = useState('');
  const [bulkImportError, setBulkImportError] = useState<string | null>(null);
  const [externalEditingIndex, setExternalEditingIndex] = useState<number | null>(null);

  const handleBulkImport = () => {
    try {
      setBulkImportError(null);
      const newQuestions = parseBulkQuestions(bulkImportText);
      if (newQuestions.length === 0) {
        setBulkImportError("No valid questions found.");
        return;
      }
      
      const updatedQuiz = quiz ? [...quiz, ...newQuestions] : newQuestions;
      if (onQuizUpdate) {
        onQuizUpdate(updatedQuiz);
      }
      setShowBulkImport(false);
      setBulkImportText('');
    } catch (e: any) {
      setBulkImportError(e.message || "Failed to parse questions. Please check the format.");
    }
  };

  
  // Due date for homework assignments (defaults to 3 days)
  const [homeworkDueDays, setHomeworkDueDays] = useState<number | ''>(3);
  const [quizSubject, setQuizSubject] = useState<string>(lessonPlan?.subject || '');

  // Classes for assignment targeting
  const [classes, setClasses] = useState<any[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>('none');
  const [maxClassSize, setMaxClassSize] = useState<number | ''>(50);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((user) => {
      if (!user) {
        setClasses([]);
        return;
      }
      const q = query(collection(db, 'classes'), where('teacherId', '==', user.uid));
      getDocs(q).then(snap => {
        const fetchedClasses = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        setClasses(fetchedClasses);
      });
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const loadModule = async () => {
      if (topic && topic.trim().length > 0) {
        try {
          const savedModule = await getInteractiveModule(topic, lessonPlan?.gradeLevel);
          if (savedModule) {
            setInteractiveModule(savedModule);
          } else {
            setInteractiveModule(null);
          }
        } catch (e) {
          console.error("Failed to fetch saved module", e);
          setInteractiveModule(null);
        }
      } else {
        setInteractiveModule(null);
      }
    };
    loadModule();
  }, [topic]);
  const [activeResourceTab, setActiveResourceTab] = useState<'slides' | 'quiz' | 'module'>(
    slides ? 'slides' : quiz ? 'quiz' : 'module'
  );

  // Auto-switch tabs when content arrives
  useEffect(() => { 
    if (quiz) setActiveResourceTab('quiz'); 
    else if (slides) setActiveResourceTab('slides');
    else if (interactiveModule || hasTopicForResources) setActiveResourceTab('module');
  }, [quiz, slides, interactiveModule, hasTopicForResources]);

  const handlePublishToStudents = async (mode: 'teacher-paced' | 'student-paced' = 'student-paced') => {
    if (!quiz) return;
    setIsPublishing(true);
    try {
      // Generate a random 4 digit PIN
      let pin = '';
      const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
      for (let i = 0; i < 4; i++) {
        pin += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      
      const teacherId = auth.currentUser?.uid || 'anonymous';
      let expectedStudentCount = 0;
      let targetClassId = null;
      const selectedClass = selectedClassId && selectedClassId !== 'none' ? classes.find(c => c.id === selectedClassId) : null;

      if (mode === 'student-paced' && selectedClass) {
        if (selectedClass.studentIds) {
          expectedStudentCount = selectedClass.studentIds.length;
          targetClassId = selectedClass.id;
        }
      }

      const resolvedTopic = (lessonPlan?.topic && lessonPlan.topic.trim())
        ? (lessonPlan.gradeLevel ? `${lessonPlan.topic} - ${lessonPlan.gradeLevel}` : lessonPlan.topic)
        : (quizSubject ? `${quizSubject} Assessment` : 'Interactive Quiz');

      await setDoc(doc(db, 'active_quizzes', pin), {
        id: pin,
        teacherId,
        topic: resolvedTopic,
        subject: quizSubject || lessonPlan?.subject || '',
        gradeLevel: lessonPlan?.gradeLevel || (selectedClass ? selectedClass.grade : '') || '',
        questions: JSON.parse(JSON.stringify(quiz)),
        status: mode === 'student-paced' ? 'active' : 'waiting',
        mode,
        currentQuestionIndex: mode === 'teacher-paced' ? 0 : null,
        questionStartedAt: mode === 'teacher-paced' ? null : null,
        students: {},
        maxStudents: maxClassSize || 50,
        targetClassId,
        expectedStudentCount,
        createdAt: Date.now(),
        ...(mode === 'student-paced' && homeworkDueDays ? { dueDate: Date.now() + Number(homeworkDueDays) * 24 * 60 * 60 * 1000 } : {})
      });
      
      if (mode === 'student-paced') {
        if (setActiveTab) {
          setActiveTab(AppMode.ACTIVE_ASSIGNMENTS);
        }
      } else {
        setLiveQuizPin(pin);
      }
    } catch (e) {
      console.error(e);
      showError("Failed to publish quiz.");
    } finally {
      setIsPublishing(false);
    }
  };


  // Customization State
  const [showCustomizer, setShowCustomizer] = useState(false);
  const [customConfig, setCustomConfig] = useState<CustomConfig>({
    titleColor: '',
    textColor: '',
    bgColor: '',
    bgImage: '',
    titleSize: 100,
    textSize: 100,
    titleFont: 'Arial',
    bodyFont: 'Arial',
  });

  const slideContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isDark = theme ? isDarkTheme(theme.id) : true;

  // Handle Fullscreen changes
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  const toggleFullScreen = () => {
    if (!slideContainerRef.current) return;

    if (!document.fullscreenElement) {
      slideContainerRef.current.requestFullscreen().catch(err => {
        console.error(`Error attempting to enable fullscreen: ${err.message} (${err.name})`);
      });
    } else {
      document.exitFullscreen();
    }
  };

  const handleResetCustomization = () => {
      setCustomConfig({
        titleColor: '',
        textColor: '',
        bgColor: '',
        bgImage: '',
        titleSize: 100,
        textSize: 100,
        titleFont: 'Arial',
        bodyFont: 'Arial',
      });
      if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
          const reader = new FileReader();
          reader.onloadend = () => {
              setCustomConfig(prev => ({ ...prev, bgImage: reader.result as string }));
          }
          reader.readAsDataURL(file);
      }
  };

  // Automatically generate image for current slide if missing
  useEffect(() => {
    const fetchImage = async () => {
      if (!slides || !slides[currentSlide] || slides[currentSlide].imageUrl || isImageGenerating || !slides[currentSlide].imageDescription) {
        return;
      }

      setIsImageGenerating(true);
      const prompt = slides[currentSlide].imageDescription;
      
      try {
        const base64Image = await generateImage(prompt);
        if (base64Image && onSlidesUpdate) {
            const updatedSlides = [...slides];
            updatedSlides[currentSlide] = {
                ...updatedSlides[currentSlide],
                imageUrl: base64Image
            };
            onSlidesUpdate(updatedSlides);
        }
      } catch (e) {
        console.error("Failed to auto-generate image", e);
      } finally {
        setIsImageGenerating(false);
      }
    };

    if (slides && slides.length > 0) {
        fetchImage();
    }
  }, [currentSlide, slides]); // Check when slide changes or slides array updates

  const handlePrint = () => {
    if (!quiz && !slides && !lessonPlan) return;
    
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

    let contentHtml = '';
    
    // Add Lesson Plan Summary if available
    if (lessonPlan) {
      contentHtml += `
        <div class="header">
          <h1>Lesson Plan Summary</h1>
          <div class="meta">${lessonPlan.gradeLevel} &bull; ${lessonPlan.subject} &bull; ${lessonPlan.topic}</div>
        </div>
        <div class="section">
          <h3>Learning Objectives</h3>
          <ul>${lessonPlan.learningObjectives.map(o => `<li>${o}</li>`).join('')}</ul>
        </div>
        <div class="section">
          <h3>Key Vocabulary</h3>
          <p>${lessonPlan.keyVocabulary.join(', ')}</p>
        </div>
        <div class="section">
          <h3>Introduction (Phase 1)</h3>
          <p>${lessonPlan.introduction}</p>
        </div>
        <div class="section">
          <h3>Main Activity (Phase 2 & 3)</h3>
          <p>${lessonPlan.mainActivity}</p>
        </div>
        <div class="section">
          <h3>Assessment</h3>
          <p>${lessonPlan.assessment}</p>
        </div>
        <div style="page-break-after: always;"></div>
      `;
    }

    // Add Quiz if available
    if (quiz) {
      contentHtml += `
        <div class="header">
          <h1>Quiz Assessment</h1>
          <p>Topic: ${lessonPlan?.topic || 'General'}</p>
        </div>
        ${quiz.map((q, i) => `
          <div class="question">
            <div class="q-text">${i + 1}. ${q.question}</div>
            <div class="options">
              ${q.options.map((opt, j) => `
                <div class="option">
                  <strong>${String.fromCharCode(65 + j)}.</strong> ${opt}
                </div>
              `).join('')}
            </div>
          </div>
        `).join('')}
        <div class="key">
          <h2>Answer Key</h2>
          <ul>
            ${quiz.map((q, i) => `<li><strong>Question ${i + 1}:</strong> ${q.correctAnswer}</li>`).join('')}
          </ul>
        </div>
        ${slides ? '<div style="page-break-after: always;"></div>' : ''}
      `;
    }

    // Add Slides if available
    if (slides) {
      contentHtml += `
        <div class="header">
          <h1>Slide Deck: ${lessonPlan?.topic || 'General'}</h1>
        </div>
        ${slides.map((s, i) => `
          <div class="slide">
            <div class="slide-num">Slide ${i + 1}</div>
            <h2>${s.title}</h2>
            <ul>
              ${s.content.map(item => `<li>${item}</li>`).join('')}
            </ul>
            ${s.imageUrl ? `<img src="${s.imageUrl}" style="max-width: 100%; height: auto; margin-top: 20px; border-radius: 8px;" />` : ''}
          </div>
        `).join('')}
      `;
    }

    const htmlContent = `
      <html>
        <head>
          <title>Lesson Resources</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;700;800&display=swap');
            body { font-family: 'Inter', system-ui, sans-serif; padding: 40px; color: #1e293b; line-height: 1.6; }
            .header { border-bottom: 4px solid #0f172a; padding-bottom: 20px; margin-bottom: 30px; }
            h1 { margin: 0; font-size: 28px; font-weight: 800; }
            .meta { font-size: 14px; color: #64748b; font-weight: 700; text-transform: uppercase; margin-top: 8px; letter-spacing: 0.1em; }
            .section, .question, .slide { margin-bottom: 30px; page-break-inside: avoid; border-bottom: 1px solid #e2e8f0; padding-bottom: 20px; }
            h3 { font-size: 12px; font-weight: 900; text-transform: uppercase; color: #6366f1; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; margin-bottom: 12px; letter-spacing: 0.15em; }
            .q-text, h2 { font-size: 18px; font-weight: 700; margin-bottom: 15px; }
            .options { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
            .option { padding: 8px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 14px; }
            .key { margin-top: 50px; border-top: 2px dashed #cbd5e1; padding-top: 30px; }
            .slide-num { font-size: 10px; font-weight: 900; text-transform: uppercase; color: #6366f1; margin-bottom: 5px; }
            .bold { font-weight: 700; }
            @media print {
              body { padding: 0; }
              @page { margin: 1cm; }
            }
          </style>
        </head>
        <body>
          ${contentHtml}
        </body>
      </html>
    `;

    doc.open();
    doc.write(htmlContent);
    doc.close();

    setTimeout(() => {
        if (iframe.contentWindow) {
            iframe.contentWindow.focus();
            iframe.contentWindow.print();
        }
        setTimeout(() => {
            if (document.body.contains(iframe)) {
                document.body.removeChild(iframe);
            }
        }, 3000);
    }, 500);
  };

  const mockExport = (type: string) => {
    showSuccess(`Success! ${type} has been generated and downloaded.`);
  };

  const handleExportPPT = () => {
    if ((!slides || slides.length === 0) && (!quiz || quiz.length === 0)) {
        showError("No content available to export.");
        return;
    }

    try {
        const pptx = new PptxGenJS();
        let hasContent = false;

        // Custom Styles
        const bgStyle = customConfig.bgImage 
            ? { data: customConfig.bgImage } 
            : customConfig.bgColor 
                ? { color: customConfig.bgColor.replace('#', '') }
                : undefined;

        // Process Slides Deck
        if (slides && slides.length > 0) {
            hasContent = true;
            
            // Iterate through provided slides
            slides.forEach((slide) => {
                const s = pptx.addSlide();
                
                // Apply Custom Background
                if (bgStyle) s.background = bgStyle;

                const titleSize = 32 * (customConfig.titleSize / 100);
                const textSize = 18 * (customConfig.textSize / 100);
                const titleColor = customConfig.titleColor ? customConfig.titleColor.replace('#', '') : '363636';
                const textColor = customConfig.textColor ? customConfig.textColor.replace('#', '') : '666666';
                const titleFont = customConfig.titleFont || 'Arial';
                const bodyFont = customConfig.bodyFont || 'Arial';

                // If we have an image, use split layout
                if (slide.imageUrl) {
                     // Title
                    s.addText(slide.title, { 
                        x: 0.5, y: 0.5, w: '90%', h: 0.8,
                        fontSize: titleSize, 
                        bold: true, 
                        color: titleColor,
                        fontFace: titleFont
                    });

                    // Text (Left)
                    const bulletContent = slide.content.map(point => ({ 
                        text: point, 
                        options: { breakLine: true } 
                    }));

                    s.addText(bulletContent, { 
                        x: 0.5, y: 1.5, w: '45%', h: '65%',
                        fontSize: textSize, 
                        color: textColor, 
                        bullet: true, 
                        lineSpacing: 24,
                        valign: 'top',
                        fontFace: bodyFont
                    });

                    // Image (Right)
                    s.addImage({
                        data: slide.imageUrl,
                        x: 5.2, y: 1.5, w: 4.5, h: 3.5
                    });

                } else {
                    // Standard Layout
                    // Title
                    s.addText(slide.title, { 
                        x: 0.5, y: 0.5, w: '90%', h: 1,
                        fontSize: titleSize, 
                        bold: true, 
                        color: titleColor,
                        fontFace: titleFont
                    });

                    // Content (Bullets)
                    const bulletContent = slide.content.map(point => ({ 
                        text: point, 
                        options: { breakLine: true } 
                    }));

                    s.addText(bulletContent, { 
                        x: 0.5, y: 1.8, w: '90%', h: '65%',
                        fontSize: textSize * 1.1, // Slightly larger for full text slides
                        color: textColor, 
                        bullet: true, 
                        lineSpacing: 28,
                        valign: 'top',
                        fontFace: bodyFont
                    });
                }
            });
        }

        // Process Quiz Data
        if (quiz && quiz.length > 0) {
            hasContent = true;
            
            // Separator Slide if we have both
            if (slides && slides.length > 0) {
                const sep = pptx.addSlide();
                sep.background = { color: '4F46E5' }; // Indigo-600
                sep.addText("Class Quiz", { 
                    x: 0, y: 0, w: '100%', h: '100%', 
                    align: 'center', valign: 'middle', 
                    fontSize: 44, color: 'FFFFFF', bold: true,
                    fontFace: customConfig.titleFont || 'Arial'
                });
            } else {
                 // Title Slide for Quiz Only
                 const title = pptx.addSlide();
                 title.addText("Quiz Assessment", { 
                    x: 0, y: 0, w: '100%', h: '100%', 
                    align: 'center', valign: 'middle', 
                    fontSize: 44, color: '363636', bold: true,
                    fontFace: customConfig.titleFont || 'Arial'
                 });
            }

            // Quiz Slides
            quiz.forEach((q, i) => {
                const s = pptx.addSlide();
                const bodyFont = customConfig.bodyFont || 'Arial';
                
                // Question Number
                s.addText(`Question ${i + 1}`, { 
                    x: 0.5, y: 0.3, w: '90%',
                    fontSize: 14, color: '888888', fontFace: bodyFont
                });

                // Question Text
                s.addText(q.question, { 
                    x: 0.5, y: 0.7, w: '90%', h: 1.5,
                    fontSize: 24, bold: true, color: '363636', fontFace: bodyFont, valign: 'top'
                });

                // Options
                q.options.forEach((opt, idx) => {
                    s.addText(`${String.fromCharCode(65 + idx)}. ${opt}`, {
                        x: 0.8, y: 2.5 + (idx * 0.8), w: '85%',
                        fontSize: 18, color: '555555', fontFace: bodyFont
                    });
                });

                // Speaker Note with Answer
                s.addNotes(`Correct Answer: ${q.correctAnswer}`);
            });
        }

        if (hasContent) {
            pptx.writeFile({ fileName: 'Lesson_Resources.pptx' });
        }
    } catch (e) {
        console.error("PPT Generation error:", e);
        showError("Failed to generate PowerPoint. Please try again.");
    }
  };

  const handleExportQuizTxt = () => {
    if (!quiz) return;
    let content = "QUIZ ASSESSMENT\n=================\n\n";
    
    quiz.forEach((q, i) => {
        content += `${i + 1}. ${q.question}\n`;
        q.options.forEach((opt, j) => {
            content += `   ${String.fromCharCode(65 + j)}) ${opt}\n`;
        });
        content += `\n`;
    });

    content += "\nANSWER KEY\n==========\n";
    quiz.forEach((q, i) => {
        content += `${i + 1}. ${q.correctAnswer}\n`;
    });

    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    FileSaver.saveAs(blob, "quiz_assessment.txt");
  };

  const handleExportQuizHtml = () => {
    if (!quiz) return;
    
    const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Quiz Assessment</title>
    <style>
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 800px; margin: 40px auto; line-height: 1.6; color: #333; padding: 20px; }
        h1 { border-bottom: 3px solid #6366f1; padding-bottom: 10px; color: #1e293b; }
        .question-card { margin-bottom: 25px; background: #f8fafc; padding: 20px; border-radius: 12px; border: 1px solid #e2e8f0; }
        .q-text { font-weight: 700; font-size: 1.1em; margin-bottom: 15px; color: #0f172a; }
        .options { margin-left: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
        .option { background: white; padding: 10px 15px; border-radius: 8px; border: 1px solid #cbd5e1; font-size: 0.95em; }
        .key { margin-top: 50px; border-top: 2px dashed #cbd5e1; padding-top: 30px; }
        .key h2 { color: #64748b; }
        @media print { 
            body { max-width: 100%; } 
            .key { page-break-before: always; } 
            .question-card { break-inside: avoid; }
        }
    </style>
</head>
<body>
    <h1>Quiz Assessment</h1>
    
    ${quiz.map((q, i) => `
    <div class="question-card">
        <div class="q-text">${i + 1}. ${q.question}</div>
        <div class="options">
            ${q.options.map((opt, j) => `
                <div class="option">
                    <strong>${String.fromCharCode(65 + j)}.</strong> ${opt}
                </div>
            `).join('')}
        </div>
    </div>
    `).join('')}

    <div class="key">
        <h2>Answer Key</h2>
        <ul>
        ${quiz.map((q, i) => `<li><strong>Question ${i + 1}:</strong> ${q.correctAnswer}</li>`).join('')}
        </ul>
    </div>
</body>
</html>
    `;
    
    const blob = new Blob([htmlContent], { type: "text/html;charset=utf-8" });
    FileSaver.saveAs(blob, "quiz_assessment.html");
  };

  const handlePrintWorksheet = () => {
    if (!quiz) return;

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
        showError("Please allow popups to print the worksheet.");
        return;
    }

    const htmlContent = `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <title>Quiz Worksheet</title>
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 800px; margin: 0 auto; padding: 40px; color: #333; }
          .header { display: flex; justify-content: space-between; margin-bottom: 40px; border-bottom: 2px solid #333; padding-bottom: 20px; }
          .header-fields { text-align: right; }
          .field { margin-bottom: 10px; }
          .label { font-weight: bold; margin-right: 10px; }
          .line { display: inline-block; width: 200px; border-bottom: 1px solid #333; }
          h1 { margin: 0; font-size: 24px; text-transform: uppercase; }
          p { margin: 5px 0 0 0; color: #666; }
          .question { margin-bottom: 30px; page-break-inside: avoid; }
          .q-text { font-weight: bold; font-size: 1.1em; margin-bottom: 10px; }
          .options { margin-left: 20px; }
          .option { margin-bottom: 8px; display: flex; align-items: center; }
          .circle { width: 18px; height: 18px; border: 1px solid #333; border-radius: 50%; margin-right: 12px; display: inline-block; }
          @media print {
            body { padding: 0; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <h1>Quiz Worksheet</h1>
            <p>Assessment Task</p>
          </div>
          <div class="header-fields">
            <div class="field"><span class="label">Name:</span><span class="line"></span></div>
            <div class="field"><span class="label">Date:</span><span class="line"></span></div>
            <div class="field"><span class="label">Score:</span><span class="line"></span></div>
          </div>
        </div>

        <div class="questions">
          ${quiz.map((q, i) => `
            <div class="question">
              <div class="q-text">${i + 1}. ${q.question}</div>
              <div class="options">
                ${q.options.map((opt) => `
                  <div class="option">
                    <span class="circle"></span> ${opt}
                  </div>
                `).join('')}
              </div>
            </div>
          `).join('')}
        </div>
        
        <script>
          window.onload = function() { window.print(); window.close(); }
        </script>
      </body>
      </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
  };

  if (isLoading) {
    return (
      <div className={`flex-1 overflow-y-auto ${theme.bgBody} h-full w-full custom-scrollbar flex flex-col justify-center items-center p-4 sm:p-6`}>
        <div className="w-full max-w-2xl animate-fade-in space-y-4 my-auto">
          <div className="space-y-1 text-center">
            <h2 className={`text-xl font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
              Generating Teaching Resources
            </h2>
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {loadingStatus || 'Composing interactive questions and visual slide structures...'}
            </p>
          </div>

          <div className={`rounded-xl border p-5 space-y-4 ${
            isDark ? 'bg-[#0f1422] border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-indigo-500 animate-ping" />
                <span className={`text-xs font-semibold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                  NaCCA Pedagogical Engine
                </span>
              </div>
              <span className="text-[11px] font-mono text-slate-400">Generators Active</span>
            </div>

            <div className="space-y-2.5">
              {['Aligning Questions to NaCCA Strands', 'Structuring Slide Layouts', 'Synthesizing Formative Checks'].map((step, i) => (
                <div key={step} className={`p-3 rounded-lg border flex items-center justify-between ${
                  isDark ? 'bg-slate-950/60 border-slate-800/80' : 'bg-slate-50/70 border-slate-200/80'
                }`}>
                  <span className="text-xs font-semibold text-indigo-500">{step}</span>
                  <div className={`h-2 rounded w-20 animate-pulse ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} style={{ animationDelay: `${i * 200}ms` }} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!quiz && !slides && !lessonPlan && !interactiveModule) {
    const recentDrafts = savedHistory ? savedHistory.filter(h => h.type === 'quiz' || h.type === 'slides').slice(0, 3) : [];

    return (
      <div className={`flex-1 overflow-y-auto ${theme.bgBody} h-full w-full custom-scrollbar p-4 sm:p-6 lg:p-8 xl:p-10 flex flex-col justify-start`}>
        <div className="w-full max-w-6xl mx-auto my-auto animate-fade-in space-y-6">
          
          {/* Header */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className={`text-[11px] font-semibold tracking-wide uppercase px-2.5 py-0.5 rounded-full ${
                isDark ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'
              }`}>
                Lesson Resources
              </span>
              <span className="text-xs text-slate-400">Classroom Materials</span>
            </div>
            <h1 className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
              Quizzes & Presentation Slides
            </h1>
            <p className={`text-xs sm:text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              Generate interactive student assessments, visual classroom slides, and self-paced digital modules from your topic.
            </p>
          </div>

          {/* 2-Column Responsive Layout: Studio Generator Form & Interactive Output Preview */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            
            {/* Left Column: Studio Form & Recents (7 cols) */}
            <div className="lg:col-span-7 space-y-5">
              
              {/* Studio Form Card */}
              <div className={`rounded-2xl border p-5 sm:p-6 shadow-sm space-y-4 ${
                isDark ? 'bg-[#0f1422] border-slate-800' : 'bg-white border-slate-200'
              }`}>
                
                {/* Topic Input */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className={`text-xs font-bold ${isDark ? 'text-slate-200' : 'text-[#374151]'}`}>
                      Lesson Topic
                    </label>
                    <span className="text-[11px] text-slate-400">Required</span>
                  </div>
                  <input
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic && setTopic(e.target.value)}
                    placeholder="e.g., Photosynthesis, Fraction Word Problems, 1992 Constitution"
                    className={`w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all ${
                      isDark ? 'bg-slate-950 border-slate-800 text-white placeholder-slate-500' : 'bg-slate-50/80 border-slate-200 text-slate-900 placeholder-slate-400'
                    }`}
                  />
                  <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-slate-400 pt-0.5">
                    <span className="text-slate-500 font-medium">Suggestions:</span>
                    {['Living & Non-Living Things', 'Fractions & Decimals', '1992 Constitution', 'Magnetism', 'Cell Biology'].map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTopic && setTopic(t)}
                        className="hover:text-indigo-400 underline underline-offset-2 decoration-slate-400 dark:decoration-slate-600 transition-colors cursor-pointer"
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Class Level & Subject Selectors */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className={`text-xs font-bold ${isDark ? 'text-slate-200' : 'text-[#374151]'}`}>
                      Class Level
                    </label>
                    <select
                      value={grade}
                      onChange={(e) => setGrade && setGrade(e.target.value)}
                      className={`w-full px-3 py-2 text-xs rounded-xl border focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer ${
                        isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50/80 border-slate-200 text-slate-900'
                      }`}
                    >
                      {GRADE_LEVELS.map((g) => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className={`text-xs font-bold ${isDark ? 'text-slate-200' : 'text-[#374151]'}`}>
                      Subject
                    </label>
                    <select
                      value={subject}
                      onChange={(e) => setSubject && setSubject(e.target.value)}
                      className={`w-full px-3 py-2 text-xs rounded-xl border focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer ${
                        isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50/80 border-slate-200 text-slate-900'
                      }`}
                    >
                      {SUBJECTS.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* 3 Visual Format Cards (Re-styled Output Selector) */}
                <div className="pt-2 space-y-2.5">
                  <span className={`text-[11px] font-bold uppercase tracking-wider block ${isDark ? 'text-slate-400' : 'text-[#475569]'}`}>
                    Select Output Format
                  </span>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {/* 1. Interactive Quiz Card */}
                    <button
                      type="button"
                      onClick={() => setActiveGeneratorMode('quiz')}
                      className={`p-3 rounded-xl border text-left transition-all duration-200 cursor-pointer flex flex-col justify-between relative ${
                        activeGeneratorMode === 'quiz'
                          ? isDark
                            ? 'bg-indigo-950/40 border-indigo-500/80 shadow-md ring-1 ring-indigo-500/40'
                            : 'bg-indigo-50/80 border-indigo-600 shadow-sm ring-1 ring-indigo-500/30'
                          : isDark
                            ? 'bg-slate-950/40 border-slate-800 hover:border-slate-700 hover:bg-slate-900/50'
                            : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50 shadow-2xs'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className={`p-2 rounded-lg transition-colors ${
                          activeGeneratorMode === 'quiz'
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : isDark ? 'bg-slate-800 text-indigo-400' : 'bg-indigo-50 text-indigo-600 border border-indigo-100'
                        }`}>
                          <FileText className="w-4 h-4" />
                        </div>
                        {activeGeneratorMode === 'quiz' ? (
                          <span className="w-4 h-4 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          </span>
                        ) : (
                          <span className={`w-3.5 h-3.5 rounded-full border shrink-0 ${isDark ? 'border-slate-700' : 'border-slate-300'}`} />
                        )}
                      </div>
                      <div>
                        <h3 className={`text-xs font-bold ${
                          activeGeneratorMode === 'quiz'
                            ? isDark ? 'text-white' : 'text-indigo-950'
                            : isDark ? 'text-slate-200' : 'text-[#1e293b]'
                        }`}>
                          Interactive Quiz
                        </h3>
                        <p className={`text-[10.5px] mt-0.5 line-clamp-1 ${
                          activeGeneratorMode === 'quiz'
                            ? isDark ? 'text-indigo-300' : 'text-indigo-700 font-medium'
                            : isDark ? 'text-slate-400' : 'text-slate-500'
                        }`}>
                          NaCCA assessment items
                        </p>
                      </div>
                    </button>

                    {/* 2. Classroom Slides Card */}
                    <button
                      type="button"
                      onClick={() => setActiveGeneratorMode('slides')}
                      className={`p-3 rounded-xl border text-left transition-all duration-200 cursor-pointer flex flex-col justify-between relative ${
                        activeGeneratorMode === 'slides'
                          ? isDark
                            ? 'bg-indigo-950/40 border-indigo-500/80 shadow-md ring-1 ring-indigo-500/40'
                            : 'bg-indigo-50/80 border-indigo-600 shadow-sm ring-1 ring-indigo-500/30'
                          : isDark
                            ? 'bg-slate-950/40 border-slate-800 hover:border-slate-700 hover:bg-slate-900/50'
                            : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50 shadow-2xs'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className={`p-2 rounded-lg transition-colors ${
                          activeGeneratorMode === 'slides'
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : isDark ? 'bg-slate-800 text-amber-400' : 'bg-amber-50 text-amber-600 border border-amber-100'
                        }`}>
                          <Monitor className="w-4 h-4" />
                        </div>
                        {activeGeneratorMode === 'slides' ? (
                          <span className="w-4 h-4 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          </span>
                        ) : (
                          <span className={`w-3.5 h-3.5 rounded-full border shrink-0 ${isDark ? 'border-slate-700' : 'border-slate-300'}`} />
                        )}
                      </div>
                      <div>
                        <h3 className={`text-xs font-bold ${
                          activeGeneratorMode === 'slides'
                            ? isDark ? 'text-white' : 'text-indigo-950'
                            : isDark ? 'text-slate-200' : 'text-[#1e293b]'
                        }`}>
                          Classroom Slides
                        </h3>
                        <p className={`text-[10.5px] mt-0.5 line-clamp-1 ${
                          activeGeneratorMode === 'slides'
                            ? isDark ? 'text-indigo-300' : 'text-indigo-700 font-medium'
                            : isDark ? 'text-slate-400' : 'text-slate-500'
                        }`}>
                          6-slide visual lesson deck
                        </p>
                      </div>
                    </button>

                    {/* 3. Student Module Card */}
                    <button
                      type="button"
                      onClick={() => setActiveGeneratorMode('module')}
                      className={`p-3 rounded-xl border text-left transition-all duration-200 cursor-pointer flex flex-col justify-between relative ${
                        activeGeneratorMode === 'module'
                          ? isDark
                            ? 'bg-indigo-950/40 border-indigo-500/80 shadow-md ring-1 ring-indigo-500/40'
                            : 'bg-indigo-50/80 border-indigo-600 shadow-sm ring-1 ring-indigo-500/30'
                          : isDark
                            ? 'bg-slate-950/40 border-slate-800 hover:border-slate-700 hover:bg-slate-900/50'
                            : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50 shadow-2xs'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className={`p-2 rounded-lg transition-colors ${
                          activeGeneratorMode === 'module'
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : isDark ? 'bg-slate-800 text-emerald-400' : 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                        }`}>
                          <Layers className="w-4 h-4" />
                        </div>
                        {activeGeneratorMode === 'module' ? (
                          <span className="w-4 h-4 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          </span>
                        ) : (
                          <span className={`w-3.5 h-3.5 rounded-full border shrink-0 ${isDark ? 'border-slate-700' : 'border-slate-300'}`} />
                        )}
                      </div>
                      <div>
                        <h3 className={`text-xs font-bold ${
                          activeGeneratorMode === 'module'
                            ? isDark ? 'text-white' : 'text-indigo-950'
                            : isDark ? 'text-slate-200' : 'text-[#1e293b]'
                        }`}>
                          Student Module
                        </h3>
                        <p className={`text-[10.5px] mt-0.5 line-clamp-1 ${
                          activeGeneratorMode === 'module'
                            ? isDark ? 'text-indigo-300' : 'text-indigo-700 font-medium'
                            : isDark ? 'text-slate-400' : 'text-slate-500'
                        }`}>
                          Digital self-study unit
                        </p>
                      </div>
                    </button>
                  </div>

                  {/* Dynamic Tailored Options with High Contrast Text */}
                  <div className={`p-4 rounded-xl border space-y-3.5 ${
                    isDark ? 'bg-slate-950/60 border-slate-800/80' : 'bg-slate-50/90 border-slate-200'
                  }`}>
                    {activeGeneratorMode === 'quiz' && (
                      <div className="space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <span className={`text-xs font-bold ${isDark ? 'text-slate-200' : 'text-[#374151]'}`}>
                            Questions Count
                          </span>
                          <div className="flex gap-1.5 flex-wrap">
                            {[5, 10, 15, 20].map((cnt) => (
                              <button
                                key={cnt}
                                type="button"
                                onClick={() => setQuizQuestionCount && setQuizQuestionCount(cnt)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                                  quizQuestionCount === cnt 
                                    ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs' 
                                    : isDark
                                      ? 'border-slate-700 text-slate-300 hover:text-white bg-slate-900/80 hover:bg-slate-800'
                                      : 'border-slate-300 text-[#374151] hover:text-slate-900 bg-white hover:bg-slate-100 shadow-xs'
                                }`}
                              >
                                {cnt} Qs
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2.5 border-t ${
                          isDark ? 'border-slate-800/80' : 'border-slate-200'
                        }`}>
                          <span className={`text-xs font-bold ${isDark ? 'text-slate-200' : 'text-[#374151]'}`}>
                            Difficulty Profile
                          </span>
                          <div className="flex gap-1.5 flex-wrap">
                            {['Easy', 'Medium', 'Hard', 'Mixed'].map((diff) => (
                              <button
                                key={diff}
                                type="button"
                                onClick={() => setQuizDifficulty && setQuizDifficulty(diff)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                                  quizDifficulty === diff 
                                    ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs' 
                                    : isDark
                                      ? 'border-slate-700 text-slate-300 hover:text-white bg-slate-900/80 hover:bg-slate-800'
                                      : 'border-slate-300 text-[#374151] hover:text-slate-900 bg-white hover:bg-slate-100 shadow-xs'
                                }`}
                              >
                                {diff}
                              </button>
                            ))}
                          </div>
                        </div>

                        <p className={`text-[11px] pt-1 leading-relaxed ${isDark ? 'text-slate-400' : 'text-[#475569]'}`}>
                          Generates official NaCCA Section A multiple-choice questions with live classroom hosting & student answer keys.
                        </p>
                      </div>
                    )}

                    {activeGeneratorMode === 'slides' && (
                      <div className="space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <span className={`text-xs font-bold ${isDark ? 'text-slate-200' : 'text-[#374151]'}`}>
                            Presentation Theme
                          </span>
                          <div className="flex gap-1.5 flex-wrap">
                            {[
                              { id: 'modern', label: 'Modern Dark' },
                              { id: 'minimalist', label: 'Minimal Light' },
                              { id: 'professional', label: 'Classic Navy' }
                            ].map((t) => (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => setSlideTheme(t.id as SlideThemeId)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                                  slideTheme === t.id 
                                    ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs' 
                                    : isDark
                                      ? 'border-slate-700 text-slate-300 hover:text-white bg-slate-900/80 hover:bg-slate-800'
                                      : 'border-slate-300 text-[#374151] hover:text-slate-900 bg-white hover:bg-slate-100 shadow-xs'
                                }`}
                              >
                                {t.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <p className={`text-[11px] pt-1 leading-relaxed ${isDark ? 'text-slate-400' : 'text-[#475569]'}`}>
                          Generates a structured 6-slide lesson sequence complete with title, key outcomes, main concepts, check-ins, and PPT export.
                        </p>
                      </div>
                    )}

                    {activeGeneratorMode === 'module' && (
                      <div className="space-y-2">
                        <div className={`flex items-center gap-2 text-xs font-bold ${isDark ? 'text-slate-200' : 'text-[#374151]'}`}>
                          <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                          <span>Includes Concept Slides, Flashcards & Practice Checkpoints</span>
                        </div>
                        <p className={`text-[11px] leading-relaxed ${isDark ? 'text-slate-400' : 'text-[#475569]'}`}>
                          Creates a self-paced digital lesson students can read, review, and answer asynchronously from the student portal.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Primary Action Button */}
                  <button
                    type="button"
                    disabled={!topic.trim() || isGeneratingModule}
                    onClick={async () => {
                      if (activeGeneratorMode === 'quiz' && onGenerateQuiz) {
                        onGenerateQuiz();
                      } else if (activeGeneratorMode === 'slides' && onGenerateSlides) {
                        onGenerateSlides();
                      } else if (activeGeneratorMode === 'module') {
                        setIsGeneratingModule(true);
                        try {
                          const pages = await generateInteractiveModule(topic, grade || 'Basic 4 (Class 4)');
                          const mod: InteractiveModule = {
                            id: '',
                            teacherId: '',
                            topic: topic,
                            subject: subject,
                            gradeLevel: grade,
                            createdAt: Date.now(),
                            pages
                          };
                          setInteractiveModule(mod);
                          setActiveResourceTab('module');
                        } catch (e: any) {
                          console.error(e);
                          showError(e?.message || "Failed to generate interactive module.");
                        } finally {
                          setIsGeneratingModule(false);
                        }
                      }
                    }}
                    className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 disabled:opacity-40 text-white text-xs sm:text-sm font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md hover:shadow-lg mt-2"
                  >
                    {isGeneratingModule ? (
                      <BouncingDots />
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>
                          {activeGeneratorMode === 'quiz' && 'Generate Interactive Quiz (⌘↵)'}
                          {activeGeneratorMode === 'slides' && 'Generate Classroom Slides (⌘↵)'}
                          {activeGeneratorMode === 'module' && 'Generate Student Module (⌘↵)'}
                        </span>
                      </>
                    )}
                  </button>
                </div>

              </div>

              {/* Minimal Recent Drafts Strip */}
              {recentDrafts.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-0.5">
                    <span className="font-medium">Recent quizzes & resources</span>
                  </div>
                  <div className="space-y-1.5">
                    {recentDrafts.map((d: any) => (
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
                          {d.type === 'quiz' ? <FileText className="w-3.5 h-3.5 text-indigo-400 shrink-0" /> : <Monitor className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                          <span className={`font-medium truncate ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                            {d.topic || 'Resource'}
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

            {/* Right Column: Interactive "What to Expect" & Live Preview Card (5 cols) */}
            <div className="lg:col-span-5 space-y-4">
              <div className={`rounded-2xl border p-5 sm:p-6 shadow-sm transition-all sticky top-4 ${
                isDark ? 'bg-[#0f1422] border-slate-800' : 'bg-white border-slate-200'
              }`}>
                {/* Header */}
                <div className="flex items-center justify-between pb-3.5 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center shrink-0">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                        What to Expect
                      </h3>
                      <p className="text-[10.5px] text-slate-400">
                        Live Sample Preview & Capabilities
                      </p>
                    </div>
                  </div>

                  <span className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full border ${
                    activeGeneratorMode === 'quiz'
                      ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20'
                      : activeGeneratorMode === 'slides'
                        ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                        : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                  }`}>
                    {activeGeneratorMode === 'quiz' && 'Interactive Quiz'}
                    {activeGeneratorMode === 'slides' && 'Slide Deck'}
                    {activeGeneratorMode === 'module' && 'Digital Module'}
                  </span>
                </div>

                {/* Dynamic Sample Preview Body */}
                <div className="py-4">
                  {activeGeneratorMode === 'quiz' && (
                    <div className="space-y-3.5">
                      {/* Mock Quiz Card */}
                      <div className={`p-4 rounded-xl border transition-all ${
                        isDark ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200/90'
                      }`}>
                        <div className="flex items-center justify-between text-[11px] mb-2.5">
                          <span className="font-bold text-indigo-500 uppercase tracking-wider flex items-center gap-1">
                            <FileText className="w-3 h-3" /> Sample Question 1 of {quizQuestionCount}
                          </span>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            isDark ? 'bg-slate-800 text-slate-300' : 'bg-white border border-slate-200 text-slate-700'
                          }`}>
                            {quizDifficulty} Difficulty
                          </span>
                        </div>

                        <p className={`text-xs font-bold mb-3 leading-snug ${isDark ? 'text-white' : 'text-slate-900'}`}>
                          {topic.trim() ? (
                            `Which of the following is a key characteristic or concept of ${topic.trim()}?`
                          ) : (
                            'Which of the following is an essential characteristic of living organisms?'
                          )}
                        </p>

                        <div className="space-y-1.5 text-xs">
                          {[
                            { label: 'A', text: topic.trim() ? `Primary trait observed in ${topic.trim().split(' ')[0]}` : 'Ability to respire, grow, and reproduce', correct: true },
                            { label: 'B', text: topic.trim() ? 'Secondary non-essential factor' : 'Permanent inanimate state without change', correct: false },
                            { label: 'C', text: topic.trim() ? 'Commonly confused misconception' : 'Absence of cellular or metabolic activity', correct: false },
                            { label: 'D', text: topic.trim() ? 'Irrelevant property' : 'Inability to respond to external stimuli', correct: false }
                          ].map((opt) => (
                            <div
                              key={opt.label}
                              className={`p-2 rounded-lg border flex items-center justify-between text-[11px] transition-all ${
                                opt.correct
                                  ? isDark
                                    ? 'bg-emerald-950/40 border-emerald-600/60 text-emerald-300 font-semibold'
                                    : 'bg-emerald-50 border-emerald-300 text-emerald-900 font-semibold'
                                  : isDark
                                    ? 'bg-slate-900/40 border-slate-800/80 text-slate-400'
                                    : 'bg-white border-slate-200 text-slate-600'
                              }`}
                            >
                              <span className="flex items-center gap-2 truncate">
                                <span className={`w-4 h-4 rounded text-[10px] font-bold flex items-center justify-center shrink-0 ${
                                  opt.correct
                                    ? 'bg-emerald-600 text-white'
                                    : isDark ? 'bg-slate-800 text-slate-400' : 'bg-slate-100 text-slate-600'
                                }`}>
                                  {opt.label}
                                </span>
                                <span className="truncate">{opt.text}</span>
                              </span>
                              {opt.correct && (
                                <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5 shrink-0 ml-1">
                                  <Check className="w-3 h-3 stroke-[3]" /> Key
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Features list */}
                      <div className="space-y-1.5 pt-1">
                        <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 block">
                          Included Capabilities
                        </span>
                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          {[
                            'NaCCA Section A Aligned',
                            'Instant Student Join PIN',
                            'Live Classroom Hosting',
                            'Self-Paced Homework Mode',
                            'Automated Auto-Grading',
                            'Word & PDF Printable Sheets'
                          ].map((feat) => (
                            <div key={feat} className={`flex items-center gap-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                              <CheckCircle className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                              <span className="truncate">{feat}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {activeGeneratorMode === 'slides' && (
                    <div className="space-y-3.5">
                      {/* Mock Slides Deck Preview Card */}
                      <div className={`p-4 rounded-xl border relative overflow-hidden transition-all ${
                        slideTheme === 'modern'
                          ? 'bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 border-indigo-900/50 text-white shadow-md'
                          : slideTheme === 'professional'
                            ? 'bg-gradient-to-br from-blue-950 via-slate-900 to-blue-900 border-blue-800 text-white shadow-md'
                            : 'bg-white border-slate-200 text-slate-900 shadow-sm'
                      }`}>
                        <div className="flex items-center justify-between text-[10px] mb-3 opacity-75">
                          <span className="font-mono uppercase tracking-wider font-bold">SLIDE 1 OF 6</span>
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase border border-current">
                            {slideTheme === 'modern' ? 'Modern Dark' : slideTheme === 'professional' ? 'Classic Navy' : 'Minimal Light'}
                          </span>
                        </div>

                        <h4 className="text-sm font-extrabold mb-1 tracking-tight truncate">
                          {topic.trim() || 'Living & Non-Living Things'}
                        </h4>
                        <p className="text-[10.5px] opacity-75 mb-3">
                          {grade || 'Kindergarten 1 (KG 1)'} · {subject || 'Science'}
                        </p>

                        <div className="space-y-1.5 text-[11px]">
                          {[
                            'Key Concept 1: Definitions & core characteristics',
                            'Key Concept 2: Real-world classroom examples',
                            'Formative Check: Think-pair-share prompt'
                          ].map((pt) => (
                            <div key={pt} className="flex items-center gap-1.5 opacity-90 truncate">
                              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 shrink-0" />
                              <span className="truncate">{pt}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Features list */}
                      <div className="space-y-1.5 pt-1">
                        <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 block">
                          Included Capabilities
                        </span>
                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          {[
                            '6-Slide Lesson Sequence',
                            'Curriculum Learning Goals',
                            'Visual Layout Themes',
                            'Presenter Speaker Notes',
                            'Interactive Checkpoints',
                            'Editable PowerPoint (.pptx)'
                          ].map((feat) => (
                            <div key={feat} className={`flex items-center gap-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                              <CheckCircle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                              <span className="truncate">{feat}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {activeGeneratorMode === 'module' && (
                    <div className="space-y-3.5">
                      {/* Mock Digital Module Card */}
                      <div className={`p-4 rounded-xl border transition-all ${
                        isDark ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200/90'
                      }`}>
                        <div className="flex items-center justify-between text-[11px] mb-2.5">
                          <span className="font-bold text-emerald-500 uppercase tracking-wider flex items-center gap-1">
                            <Layers className="w-3 h-3" /> Digital Learning Unit
                          </span>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            isDark ? 'bg-slate-800 text-slate-300' : 'bg-white border border-slate-200 text-slate-700'
                          }`}>
                            Self-Paced
                          </span>
                        </div>

                        <div className="p-3 rounded-lg border bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 mb-2.5">
                          <div className="flex items-center gap-2 mb-1.5">
                            <BookOpen className="w-3.5 h-3.5 text-indigo-500" />
                            <span className={`text-xs font-bold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
                              {topic.trim() || 'Interactive Concepts & Flashcards'}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 leading-relaxed">
                            Students flip flashcards, read bite-sized explanations, and test retention before submitting.
                          </p>
                        </div>

                        <div className="flex items-center justify-between text-[10.5px] font-semibold text-slate-400">
                          <span>📖 Interactive Reader</span>
                          <span>🃏 Study Cards</span>
                          <span>✍️ Checkpoints</span>
                        </div>
                      </div>

                      {/* Features list */}
                      <div className="space-y-1.5 pt-1">
                        <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 block">
                          Included Capabilities
                        </span>
                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          {[
                            'Bite-Sized Reading Cards',
                            'Digital Flip Flashcards',
                            'Formative Quick Quizzes',
                            'Student Portal Accessible',
                            'Asynchronous Homework',
                            'Offline Friendly Format'
                          ].map((feat) => (
                            <div key={feat} className={`flex items-center gap-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                              <CheckCircle className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                              <span className="truncate">{feat}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Bottom Quick Metrics Bar */}
                <div className={`mt-2 pt-3 border-t grid grid-cols-3 gap-2 text-center text-[10px] font-semibold ${
                  isDark ? 'border-slate-800/80 text-slate-400' : 'border-slate-200 text-slate-500'
                }`}>
                  <div>
                    <span className="block font-bold text-indigo-600 dark:text-indigo-400">~4-8 sec</span>
                    <span>Gen Speed</span>
                  </div>
                  <div>
                    <span className="block font-bold text-indigo-600 dark:text-indigo-400">NaCCA</span>
                    <span>Curriculum</span>
                  </div>
                  <div>
                    <span className="block font-bold text-indigo-600 dark:text-indigo-400">Web & PPT</span>
                    <span>Multi-format</span>
                  </div>
                </div>
              </div>
            </div>

          </div>

        </div>
      </div>
    );
  }

  return (
    <div className={`flex-1 overflow-y-auto p-4 md:p-8 transition-colors duration-300 custom-scrollbar ${theme.bgBody}`}>
      <div className="max-w-5xl mx-auto space-y-6">
        
        {/* Top Breadcrumb Navigation Bar */}
        <div className={`px-4 py-3 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
          isDark ? 'bg-[#0f1422] border-slate-800 text-slate-300' : 'bg-white border-slate-200 text-slate-700 shadow-xs'
        }`}>
          {/* Left Breadcrumbs */}
          <div className="flex items-center gap-2 flex-wrap text-xs">
            <button
              type="button"
              onClick={onNewPlan}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 font-bold border border-indigo-500/20 transition-colors cursor-pointer"
              title="Return to Studio Canvas (⌘N)"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>← Studio Canvas (⌘N)</span>
            </button>
            <span className="text-slate-400">/</span>
            <span className="font-semibold text-slate-700 dark:text-slate-300">{grade}</span>
            <span className="text-slate-400">/</span>
            <span className="font-semibold text-slate-700 dark:text-slate-300">{subject}</span>
            <span className="text-slate-400">/</span>
            <span className="font-bold text-slate-900 dark:text-white truncate max-w-xs sm:max-w-md lg:max-w-xl" title={topic || 'Resources & Slides'}>
              {topic || 'Resources & Slides'}
            </span>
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
              <span>+ New Resource</span>
            </button>
          </div>
        </div>

        {/* Top Status Notification Banner */}
        <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          isDark 
            ? 'bg-emerald-950/25 border-emerald-500/30 text-emerald-200' 
            : 'bg-emerald-50 border-emerald-200 text-emerald-900'
        }`}>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-500 dark:text-emerald-400 flex items-center justify-center flex-shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-bold text-slate-900 dark:text-white">Lesson summary ready</span>
                <span className="text-xs px-2 py-0.5 rounded-full font-semibold bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                  Transcribed & NaCCA Aligned
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Handwritten notes parsed into structured lesson summary. Generate complementary quizzes, visual slides, or interactive modules below.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-center flex-shrink-0">
            <a 
              href="#scanned-plan-summary"
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-all shadow-xs flex items-center gap-1"
            >
              <span>View Summary</span>
              <ChevronDown size={14} />
            </a>
          </div>
        </div>
        
        {/* Scanning Animation */}
        {isLoading && loadingStatus?.toLowerCase().includes('handwriting') && (
          <div className="animate-fade-in mb-10">
            <div className={`p-12 rounded-[3rem] border-4 border-dashed flex flex-col items-center justify-center text-center gap-6 ${isDark ? 'bg-emerald-500/5 border-emerald-500/20' : 'bg-emerald-50 border-emerald-200'}`}>
              <div className="relative">
                <div className="absolute -inset-4 bg-emerald-500/20 rounded-full animate-ping"></div>
                <div className="relative w-24 h-24 bg-emerald-500 rounded-3xl flex items-center justify-center shadow-2xl shadow-emerald-500/40">
                  <ImageIcon size={40} className="text-white animate-pulse" />
                </div>
                <div className="absolute top-0 left-0 w-full h-1 bg-white/50 animate-scan-line"></div>
              </div>
              <div>
                <h3 className={`text-2xl font-black ${theme.textBody} mb-2`}>Reading Handwritten Plan...</h3>
                <p className="text-sm font-bold text-slate-400 tracking-wide animate-pulse">Transcribing notes & aligning with NaCCA curriculum</p>
              </div>
              <div className={`w-64 h-2 rounded-full overflow-hidden ${theme.inputBg}`}>
                <div className="h-full bg-emerald-500 animate-progress-indefinite"></div>
              </div>
            </div>
          </div>
        )}

        {/* Scanned Lesson Plan Section */}
        {lessonPlan && (
          <div id="scanned-plan-summary" className="animate-fade-in mb-8">
            <div className={`p-6 md:p-8 rounded-3xl border-2 ${theme.cardBg} ${theme.cardBorder}`}>
              {/* Header with Title, Chips, and Unified Actions */}
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 pb-6 border-b border-slate-200/60 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div className={`p-3 rounded-2xl ${isDark ? 'bg-indigo-500/20 text-indigo-400' : 'bg-emerald-50 text-emerald-600'}`}>
                    <Sparkles size={24} />
                  </div>
                  <div>
                    <h3 className={`text-xl font-black ${theme.textBody}`}>Scanned Lesson Plan</h3>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">NaCCA GES Curriculum Aligned</p>
                  </div>
                </div>

                {/* Unified Action Group & Metadata Chips */}
                <div className="flex flex-wrap items-center gap-2.5">
                   {/* Grade & Subject Chips - readable, normal tracking */}
                   <span className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${
                     isDark 
                       ? 'bg-slate-800/90 border-slate-700 text-slate-200' 
                       : 'bg-slate-100 border-slate-300 text-slate-800'
                   }`}>
                      {lessonPlan.gradeLevel}
                   </span>
                   <span className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${
                     isDark 
                       ? 'bg-slate-800/90 border-slate-700 text-slate-200' 
                       : 'bg-slate-100 border-slate-300 text-slate-800'
                   }`}>
                      {lessonPlan.subject}
                   </span>

                   {/* Unified Actions: Single Print Button + Export Menu */}
                   <div className="relative inline-flex items-center rounded-xl shadow-xs">
                     <button 
                       onClick={handlePrint}
                       className={`flex items-center gap-2 px-3.5 py-1.5 rounded-l-xl text-xs font-bold border transition-all active:scale-95 ${
                         isDark 
                           ? 'bg-slate-800 border-slate-700 text-white hover:bg-slate-700' 
                           : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                       }`}
                       title="Print Scanned Lesson Plan"
                     >
                       <Printer size={14} className="text-indigo-400" />
                       <span>Print</span>
                     </button>
                     <div className="relative">
                       <button
                         type="button"
                         onClick={() => setShowExportMenu(!showExportMenu)}
                         className={`flex items-center gap-1.5 px-3 py-1.5 rounded-r-xl text-xs font-bold border-y border-r border-l-0 transition-all active:scale-95 ${
                           isDark 
                             ? 'bg-slate-800 border-slate-700 text-white hover:bg-slate-700' 
                             : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                         }`}
                         title="Export options"
                       >
                         <Download size={14} className="text-emerald-400" />
                         <span>Export</span>
                         <ChevronDown size={12} className={`transition-transform ${showExportMenu ? 'rotate-180' : ''}`} />
                       </button>

                       {/* Dropdown Menu */}
                       {showExportMenu && (
                         <div 
                           className={`absolute right-0 top-full mt-1.5 w-52 rounded-xl border shadow-xl z-30 py-1.5 text-xs font-medium animate-fade-in ${
                             isDark ? 'bg-[#0f1422] border-slate-700 text-slate-200' : 'bg-white border-slate-200 text-slate-800'
                           }`}
                         >
                           <button
                             type="button"
                             onClick={() => { setShowExportMenu(false); handleExportPPT(); }}
                             className={`w-full px-3 py-2 text-left flex items-center gap-2 transition-colors ${
                               isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
                             }`}
                           >
                             <Monitor size={14} className="text-orange-500" />
                             <span>Export Slide Deck (.PPT)</span>
                           </button>
                           {quiz && (
                             <>
                               <button
                                 type="button"
                                 onClick={() => { setShowExportMenu(false); handleExportQuizTxt(); }}
                                 className={`w-full px-3 py-2 text-left flex items-center gap-2 transition-colors ${
                                   isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
                                 }`}
                               >
                                 <FileText size={14} className="text-blue-400" />
                                 <span>Export Quiz (.TXT)</span>
                               </button>
                               <button
                                 type="button"
                                 onClick={() => { setShowExportMenu(false); handleExportQuizHtml(); }}
                                 className={`w-full px-3 py-2 text-left flex items-center gap-2 transition-colors ${
                                   isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
                                 }`}
                               >
                                 <Code size={14} className="text-emerald-400" />
                                 <span>Export Quiz (.HTML)</span>
                               </button>
                               <button
                                 type="button"
                                 onClick={() => { setShowExportMenu(false); handlePrintWorksheet(); }}
                                 className={`w-full px-3 py-2 text-left flex items-center gap-2 transition-colors ${
                                   isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
                                 }`}
                               >
                                 <Printer size={14} className="text-purple-400" />
                                 <span>Print Student Worksheet</span>
                               </button>
                             </>
                           )}
                         </div>
                       )}
                     </div>
                   </div>
                </div>
              </div>

              {/* Balanced 2x2 Grid (Standards + Objectives in Row 1; Vocabulary + Introduction in Row 2) */}
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  
                  {/* Row 1, Col 1: Curriculum Standards */}
                  <div className={`p-5 rounded-2xl flex flex-col justify-between ${isDark ? 'bg-[#080a10]/50' : 'bg-[#f6f8fc]'}`}>
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3 flex items-center gap-2">
                         <Layout size={14} className="text-indigo-400" /> Curriculum Standards
                      </h4>

                      {/* Loading skeleton */}
                      {isLoading && loadingStatus?.toLowerCase().includes('handwriting') ? (
                        <div className="space-y-2.5 animate-pulse py-2">
                          <div className="h-4 bg-slate-700/40 rounded w-3/4"></div>
                          <div className="h-4 bg-slate-700/40 rounded w-full"></div>
                          <div className="h-4 bg-slate-700/40 rounded w-5/6"></div>
                        </div>
                      ) : standardsList.length === 0 ? (
                        /* Empty state: No standards detected with recovery actions */
                        <div className="py-4 px-3 rounded-xl border border-dashed border-amber-500/30 bg-amber-500/5 text-center">
                          <AlertCircle className="w-6 h-6 text-amber-500 mx-auto mb-2" />
                          <p className="text-xs font-bold text-amber-600 dark:text-amber-400 mb-1">No standards detected</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-3 max-w-xs mx-auto leading-relaxed">
                            The scan did not detect explicit curriculum indicators in the handwriting. Match automatically or enter one manually.
                          </p>
                          <div className="flex flex-wrap items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={handleMatchFromCurriculum}
                              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                            >
                              <Sparkles size={13} /> Match from curriculum
                            </button>
                            <button
                              type="button"
                              onClick={() => setIsAddingStandard(true)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors flex items-center gap-1.5 cursor-pointer ${
                                isDark ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700' : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <Plus size={13} /> Add standard
                            </button>
                          </div>
                        </div>
                      ) : (
                        /* Populated standards list */
                        <ul className="space-y-2.5">
                          {standardsList.map((std, i) => (
                            <li key={i} className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-start gap-2.5 leading-relaxed">
                              <div className="w-2 h-2 rounded-full bg-indigo-500 mt-1.5 flex-shrink-0" />
                              <span>{std}</span>
                            </li>
                          ))}
                        </ul>
                      )}

                      {/* Inline Add Standard Form */}
                      {isAddingStandard && (
                        <div className="mt-3 p-3 rounded-xl border bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 space-y-2">
                          <input
                            type="text"
                            value={newStandardText}
                            onChange={(e) => setNewStandardText(e.target.value)}
                            placeholder="e.g. B4.1.1.1: Identify human activities impacting environment..."
                            className="w-full px-2.5 py-1.5 text-xs rounded-lg border bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                            autoFocus
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => { setIsAddingStandard(false); setNewStandardText(''); }}
                              className="px-2.5 py-1 text-xs text-slate-500 hover:text-slate-400 font-medium"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={handleSaveCustomStandard}
                              disabled={!newStandardText.trim()}
                              className="px-3 py-1 text-xs font-bold bg-indigo-600 text-white rounded-md hover:bg-indigo-500 disabled:opacity-50"
                            >
                              Save Standard
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {standardsList.length > 0 && !isAddingStandard && (
                      <div className="mt-4 pt-3 border-t border-slate-200/60 dark:border-slate-800 flex items-center justify-between text-xs">
                        <span className="text-slate-500 dark:text-slate-400 font-medium">NaCCA Curriculum verified</span>
                        <button
                          type="button"
                          onClick={() => setIsAddingStandard(true)}
                          className="text-indigo-500 hover:text-indigo-400 font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Plus size={12} /> Add standard
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Row 1, Col 2: Topic & Objectives */}
                  <div className={`p-5 rounded-2xl flex flex-col justify-between ${isDark ? 'bg-[#080a10]/50' : 'bg-[#f6f8fc]'}`}>
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3 flex items-center gap-2">
                         <BookOpen size={14} className="text-emerald-400" /> Topic & Objectives
                      </h4>
                      <p className={`text-base sm:text-lg font-bold mb-3 ${theme.textBody}`}>{lessonPlan.topic}</p>
                      <ul className="space-y-2">
                        {lessonPlan.learningObjectives.map((obj, i) => (
                          <li key={i} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 font-medium leading-relaxed">
                            <CheckCircle size={15} className="mt-0.5 flex-shrink-0 text-emerald-500" />
                            <span>{obj}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Row 2, Col 1: Key Vocabulary (Side-by-side with Introduction) */}
                  <div className={`p-5 rounded-2xl flex flex-col justify-between ${isDark ? 'bg-[#080a10]/50' : 'bg-[#f6f8fc]'}`}>
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-2">
                         <FileText size={14} className="text-cyan-400" /> Key Vocabulary
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-3">
                        Core concepts highlighted for classroom reinforcement & assessment.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {lessonPlan.keyVocabulary.map((word, i) => (
                          <span 
                            key={i} 
                            title={`Key vocabulary: ${word}`}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition-colors cursor-default ${
                              isDark 
                                ? 'bg-slate-800/80 border-slate-700 text-cyan-300 hover:border-cyan-500/60' 
                                : 'bg-indigo-50 border-indigo-200 text-indigo-900 hover:border-indigo-400'
                            }`}
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                            {word}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Row 2, Col 2: Introduction (Phase 1 of 3) */}
                  <div className={`p-5 rounded-2xl border border-dashed flex flex-col justify-between ${isDark ? 'border-[#2a3154] bg-[#080a10]/30' : 'border-[#e1e7f0] bg-white'}`}>
                    <div>
                      <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Introduction • Phase 1 of 3 (Starter)
                        </h4>
                        <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${isDark ? 'bg-indigo-500/10 text-indigo-400' : 'bg-indigo-50 text-indigo-700'}`}>
                          Starter Activity
                        </span>
                      </div>
                      <p className={`text-xs sm:text-sm leading-relaxed ${theme.textBody}`}>
                        {lessonPlan.introduction}
                      </p>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 italic mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-800">
                      Phase 2 (Developmental & Group Work) and Phase 3 (Assessment & Reflection) are available in the full lesson plan.
                    </p>
                  </div>
                </div>

                {/* View Full Plan CTA */}
                <div className="flex justify-center pt-2">
                  <button 
                    onClick={() => {
                      if (setActiveTab) setActiveTab(AppMode.PLANNER);
                    }}
                    className={`flex items-center gap-2 px-6 py-3 rounded-xl font-black text-xs uppercase tracking-widest transition-all hover:scale-105 active:scale-95 cursor-pointer ${
                      isDark 
                        ? 'bg-[#3a5ed8] text-white shadow-lg shadow-[#456ef4]/20' 
                        : 'bg-emerald-600 text-white shadow-lg shadow-emerald-500/20'
                    }`}
                  >
                    View Full Plan in Planner (Phases 1-3) <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Interactive Teaching Tools Section */}
        {(!quiz && !slides && !interactiveModule) ? (
          <div className={`p-6 rounded-3xl border mb-8 ${isDark ? 'bg-[#080a10]/60 border-slate-800' : 'bg-white border-slate-200 shadow-xs'}`}>
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Layers className="w-4 h-4 text-indigo-500" /> Interactive Teaching Tools
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Generate digital resources linked to &quot;{lessonPlan?.topic || topic}&quot;
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Module card */}
              <div className={`p-4 rounded-2xl border flex flex-col justify-between ${isDark ? 'bg-slate-900/40 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                <div>
                  <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center mb-2.5">
                    <Layers size={16} />
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-1">Interactive Module</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                    Digital self-paced student unit with interactive slides & embedded checks.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    setActiveResourceTab('module');
                    setIsGeneratingModule(true);
                    try {
                      const pages = await generateInteractiveModule(lessonPlan?.topic || topic, lessonPlan?.gradeLevel || '5th Grade');
                      const mod: InteractiveModule = {
                        id: '',
                        teacherId: '',
                        topic: lessonPlan?.topic || topic,
                        subject: lessonPlan?.subject,
                        gradeLevel: lessonPlan?.gradeLevel,
                        createdAt: Date.now(),
                        pages
                      };
                      setInteractiveModule(mod);
                      setIsEditingModule(true);
                    } catch (e: any) {
                      showError(e?.message || "Failed to generate interactive module.");
                    } finally {
                      setIsGeneratingModule(false);
                    }
                  }}
                  disabled={isGeneratingModule}
                  className="w-full py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {isGeneratingModule ? <Clock className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>{isGeneratingModule ? 'Building...' : 'Build Interactive Module'}</span>
                </button>
              </div>

              {/* Visual Deck card */}
              <div className={`p-4 rounded-2xl border flex flex-col justify-between ${isDark ? 'bg-slate-900/40 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                <div>
                  <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center mb-2.5">
                    <Monitor size={16} />
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-1">Visual Slide Deck</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                    Full presentation slides with teaching notes & visual diagrams.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onGenerateSlides}
                  className="w-full py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Generate Slide Deck</span>
                </button>
              </div>

              {/* Quiz card */}
              <div className={`p-4 rounded-2xl border flex flex-col justify-between ${isDark ? 'bg-slate-900/40 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                <div>
                  <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center mb-2.5">
                    <FileText size={16} />
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-1">Assessment Quiz</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                    {quizQuestionCount}-question assessment aligned with lesson objectives.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onGenerateQuiz}
                  className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Generate Assessment Quiz</span>
                </button>
              </div>
            </div>
          </div>
        ) : (quiz || slides || interactiveModule) && !liveQuizPin ? (
          <div className={`flex items-center gap-1 p-1 rounded-2xl border mt-2 mb-6 ${theme.inputBg} ${theme.cardBorder}`}>
            {slides && (
              <button
                onClick={() => setActiveResourceTab('slides')}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${activeResourceTab === 'slides' ? (isDark ? 'bg-[#1e243d] text-white shadow' : 'bg-white text-[#0f172a] shadow') : (isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900')}`}
              >
                <Layout size={15} /> Slides {slides ? `(${slides.length})` : ''}
              </button>
            )}
            {quiz && (
              <button
                onClick={() => setActiveResourceTab('quiz')}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${activeResourceTab === 'quiz' ? (isDark ? 'bg-[#1e243d] text-white shadow' : 'bg-white text-[#0f172a] shadow') : (isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900')}`}
              >
                <FileText size={15} /> Quiz {quiz ? `(${quiz.length}Q)` : ''}
              </button>
            )}
            {interactiveModule && (
              <button
                onClick={() => setActiveResourceTab('module')}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${activeResourceTab === 'module' ? (isDark ? 'bg-indigo-600 text-white shadow' : 'bg-indigo-500 text-white shadow') : (isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900')}`}
              >
                <Layers size={15} /> Interactive Module {`(${interactiveModule.pages?.length || 0})`}
              </button>
            )}
          </div>
        ) : null}

        {/* Interactive Module Tab Content */}
        {activeResourceTab === 'module' && !liveQuizPin && (
          <div className="animate-fade-in mb-8">
            {isEditingModule ? (
              <ModuleEditor 
                initialModule={interactiveModule}
                topic={lessonPlan?.topic || topic}
                theme={theme}
                isDark={isDark}
                onSave={async (mod) => {
                  setIsSavingModule(true);
                  try {
                    if (!mod.id) {
                      const newId = await saveInteractiveModule(mod);
                      setInteractiveModule({ ...mod, id: newId });
                    } else {
                      await updateDoc(doc(db, 'interactive_modules', mod.id), {
                        topic: mod.topic,
                        pages: mod.pages,
                        subject: mod.subject || null,
                        gradeLevel: mod.gradeLevel || null
                      });
                      setInteractiveModule(mod);
                    }
                    setIsEditingModule(false);
                  } catch (e) {
                    console.error("Failed to save module:", e);
                    showError("Failed to save module to cloud.");
                  } finally {
                    setIsSavingModule(false);
                  }
                }}
                onCancel={() => setIsEditingModule(false)}
              />
            ) : !interactiveModule ? (
              <div className={`p-8 rounded-3xl border text-center ${isDark ? 'bg-[#080a10] border-[#1e243d]' : 'bg-[#f6f8fc] border-[#e1e7f0]'}`}>
                <div className="text-5xl mb-4">✨</div>
                <h3 className={`text-xl font-black mb-2 ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>Generate Interactive Module</h3>
                <p className={`text-sm mb-6 max-w-sm mx-auto ${isDark ? 'text-[#94a3b8]' : 'text-[#64748b]'}`}>
                  Build a comprehensive interactive module for <strong>{lessonPlan?.topic || 'this topic'}</strong>. Generates presentation slides, flashcards, and practice questions together.
                </p>
                <div className="flex gap-4 justify-center">
                  <button
                    onClick={async () => {
                      setIsGeneratingModule(true);
                      try {
                        const pages = await generateInteractiveModule(lessonPlan?.topic || topic, lessonPlan?.gradeLevel || '5th Grade');
                        const mod: InteractiveModule = {
                          id: '',
                          teacherId: '',
                          topic: lessonPlan?.topic || topic,
                          subject: lessonPlan?.subject,
                          gradeLevel: lessonPlan?.gradeLevel,
                          createdAt: Date.now(),
                          pages
                        };
                        setInteractiveModule(mod);
                        setIsEditingModule(true);
                      } catch (e: any) {
                        console.error(e);
                        showError(e?.message || "Failed to generate interactive module.");
                      } finally {
                        setIsGeneratingModule(false);
                      }
                    }}
                    disabled={isGeneratingModule}
                    className="flex items-center gap-2 px-8 py-3.5 rounded-2xl bg-indigo-500 hover:bg-indigo-600 text-white font-bold text-sm shadow-lg shadow-indigo-500/20 transition-all disabled:opacity-50"
                  >
                    {isGeneratingModule ? <BouncingDots /> : <><Wand2 size={16} /> Build Module</>}
                  </button>
                </div>


              </div>
            ) : (
              <div>
                <div className="flex justify-end mb-4">
                  <button
                    onClick={() => setIsEditingModule(true)}
                    className={`flex items-center gap-2 text-xs font-bold px-3 py-2 rounded-xl border transition-colors ${isDark ? 'border-[#2a3154] text-[#94a3b8] hover:bg-[#1e243d]' : 'border-[#e1e7f0] text-[#64748b] hover:bg-[#f6f8fc]'}`}
                  >
                    <PenLine size={13} /> Edit Module
                  </button>
                </div>
                <div className="h-[600px] border rounded-3xl overflow-hidden relative">
                  <ModuleViewer 
                    module={interactiveModule} 
                    theme={theme} 
                    isDark={isDark} 
                    onComplete={() => setActiveResourceTab('slides')}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {showQuizPreview && quiz && (
          <QuizPreviewModal 
            quiz={quiz} 
            onClose={() => setShowQuizPreview(false)} 
            onEditQuestion={(idx) => {
              setShowQuizPreview(false);
              setExternalEditingIndex(idx);
              setTimeout(() => {
                const element = document.getElementById(`quiz-question-${idx}`);
                if (element) {
                  element.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
              }, 100);
            }}
          />
        )}

        {/* Quiz Section */}
        {liveQuizPin ? (
            <div className="animate-fade-in mt-8">
                <LiveQuizDashboard pin={liveQuizPin} theme={theme} isDark={isDark} onClose={() => setLiveQuizPin(null)} onSaveQuizResult={onSaveQuizResult} />
            </div>
        ) : activeResourceTab === 'quiz' && quiz ? (
            <div className="animate-fade-in">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
                    <h3 className={`text-xl font-bold flex items-center gap-2 ${theme.textBody}`}>
                        <FileText className={`w-5 h-5 ${theme.iconColor}`} aria-hidden="true" /> Assessment Preview
                    </h3>
                    <div className="flex flex-col sm:flex-row items-start sm:items-end gap-2">
                        {/* Subject Input */}
                        <div className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-sm ${theme.cardBg} ${theme.cardBorder} ${theme.textMuted}`}>
                          <span className="text-xs font-semibold whitespace-nowrap">Subject:</span>
                          <input
                            type="text"
                            list="common-subjects"
                            placeholder="e.g. Science"
                            value={quizSubject}
                            onChange={(e) => setQuizSubject(e.target.value)}
                            className={`bg-transparent font-bold focus:outline-none text-xs w-24 ${isDark ? 'text-white placeholder-slate-600' : 'text-[#0f172a] placeholder-slate-400'}`}
                          />
                          <datalist id="common-subjects">
                            <option value="Math" />
                            <option value="Science" />
                            <option value="English" />
                            <option value="History" />
                            <option value="Geography" />
                            <option value="Computing" />
                            <option value="Art" />
                            <option value="Music" />
                            <option value="P.E." />
                          </datalist>
                        </div>
                        <button
                            onClick={() => setShowQuizPreview(true)}
                            disabled={isPublishing || quiz.length === 0}
                            className="bg-slate-700 hover:bg-slate-600 shadow-lg shadow-slate-900/20 text-white px-4 py-2.5 rounded-xl font-bold transition-all disabled:opacity-50 text-sm flex items-center gap-2"
                            title="Preview quiz exactly as students will see it"
                        >
                            <PlayCircle size={16} /> Preview
                        </button>
                        <div className="mt-6 flex flex-col gap-4 border-t pt-4 border-slate-700">
                          <div className="flex gap-4 items-center">
                            <div className="flex flex-col gap-1 w-full max-w-[200px]">
                              <label className="text-xs font-bold text-slate-400">Due Date (Days)</label>
                              <input 
                                type="number" 
                                min="1" 
                                max="30"
                                value={homeworkDueDays} 
                                onChange={(e) => setHomeworkDueDays(e.target.value === '' ? '' : parseInt(e.target.value) || 1)}
                                className="px-3 py-2 bg-slate-700 text-white rounded outline-none border border-slate-600 focus:border-indigo-500"
                              />
                            </div>
                            <div className="flex flex-col gap-1 w-full max-w-[200px]">
                              <label className="text-xs font-bold text-slate-400" title="Maximum number of students who can join">Max Students</label>
                              <input 
                                type="number" 
                                min="1" 
                                max="2000"
                                value={maxClassSize} 
                                onChange={(e) => setMaxClassSize(e.target.value === '' ? '' : parseInt(e.target.value) || 1)}
                                className="px-3 py-2 bg-slate-700 text-white rounded outline-none border border-slate-600 focus:border-indigo-500"
                              />
                            </div>
                            {classes.length > 0 && (
                              <div className="flex flex-col gap-1 w-full max-w-[200px]">
                                <label className="text-xs font-bold text-slate-400">Target Class</label>
                                <select 
                                  value={selectedClassId}
                                  onChange={(e) => setSelectedClassId(e.target.value)}
                                  className="px-3 py-2 bg-slate-700 text-white rounded outline-none border border-slate-600 focus:border-indigo-500"
                                >
                                  <option value="none">Open Registration (No Class)</option>
                                  {classes.map(cls => (
                                    <option key={cls.id} value={cls.id}>{cls.name} ({cls.studentIds?.length || 0} students)</option>
                                  ))}
                                </select>
                              </div>
                            )}
                          </div>
                          
                          <div className="flex flex-col sm:flex-row gap-3 mt-2">
                            <button 
                              onClick={() => handlePublishToStudents('student-paced')}
                              disabled={isPublishing || quiz.length === 0}
                              className="px-6 py-3 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white rounded-lg font-bold flex items-center justify-center gap-2 hover:from-emerald-400 hover:to-emerald-500 transition-all w-full"
                              title="Students answer at their own speed as homework"
                            >
                              {isPublishing ? 'Publishing...' : 'Assign as Homework'}
                            </button>
                            <button
                                onClick={() => handlePublishToStudents('teacher-paced')}
                                disabled={isPublishing || quiz.length === 0}
                                className="px-6 py-3 bg-slate-700 hover:bg-slate-600 text-white rounded-lg font-bold transition-all disabled:opacity-50 text-sm flex items-center justify-center w-full sm:w-auto whitespace-nowrap"
                                title="You control when the class advances to the next question"
                            >
                                {isPublishing ? 'Publishing...' : 'Live Quiz (Teacher Paced)'}
                            </button>
                          </div>
                        </div>
                    </div>
                </div>
                    <QuizEditor 
                        quiz={quiz} 
                        onQuizUpdate={onQuizUpdate!} 
                        theme={theme} 
                        isDark={isDark} 
                        onBulkImportClick={() => setShowBulkImport(true)} 
                        externalEditingIndex={externalEditingIndex}
                    />
            </div>
        ) : null}

        {/* Slide Deck Section */}
        {slides && (
            <div className={`animate-fade-in pt-6 border-t ${isDark ? 'border-[#1e243d]' : 'border-[#e1e7f0]'}`}>
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6 gap-4">
                    <h3 className={`text-xl font-bold flex items-center gap-2 ${theme.textBody}`}>
                        <Monitor className="w-5 h-5 text-fuchsia-500" aria-hidden="true" /> Slide Deck Preview
                    </h3>
                    
                    <div className="flex gap-2">
                         {/* Theme Selector */}
                         <div className={`flex items-center gap-2 p-1 rounded-lg ${theme.cardBg} border ${theme.cardBorder}`}>
                            <Palette className="w-4 h-4 ml-2 mr-1 text-[#64748b]" />
                            {Object.values(SLIDE_THEMES).map(t => (
                                <button
                                    key={t.id}
                                    onClick={() => setSlideTheme(t.id)}
                                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                                        slideTheme === t.id 
                                        ? 'bg-white dark:bg-slate-700 shadow text-[#0f172a] dark:text-[#f8fafc]' 
                                        : 'text-[#64748b] hover:text-[#0f172a] dark:hover:text-[#cbd5e1]'
                                    }`}
                                >
                                    {t.name}
                                </button>
                            ))}
                        </div>
                        
                        {/* Customize Toggle */}
                        <button 
                            onClick={() => setShowCustomizer(!showCustomizer)}
                            className={`p-2 rounded-lg transition-all ${showCustomizer ? 'bg-fuchsia-500 text-white shadow-lg' : 'bg-[#e1e7f0] dark:bg-[#111422] text-[#64748b] hover:bg-slate-200 dark:hover:bg-slate-700'}`}
                            title="Customize Slides"
                        >
                            <Settings2 className="w-4 h-4" />
                        </button>
                    </div>
                </div>

                {/* Customization Panel */}
                {showCustomizer && (
                    <div className={`mb-6 p-5 rounded-xl border animate-fade-in ${theme.cardBg} ${theme.cardBorder}`}>
                        <div className="flex justify-between items-center mb-4 pb-2 border-b border-[#e1e7f0] dark:border-[#2a3154]">
                             <h4 className="text-sm font-bold flex items-center gap-2 text-[#0f172a] dark:text-[#cbd5e1]">
                                 <PaintBucket className="w-4 h-4" /> Custom Appearance
                             </h4>
                             <button onClick={handleResetCustomization} className="text-xs text-red-500 hover:text-red-600 flex items-center gap-1 font-semibold">
                                 <RotateCcw className="w-3 h-3" /> Reset
                             </button>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            {/* Colors */}
                            <div className="space-y-3">
                                <label className="text-xs font-bold uppercase text-[#64748b]">Colors</label>
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between bg-white dark:bg-[#080a10] p-2 rounded border border-[#e1e7f0] dark:border-[#2a3154]">
                                        <span className="text-xs font-medium text-[#334155] dark:text-[#94a3b8]">Background</span>
                                        <input type="color" value={customConfig.bgColor} onChange={e => setCustomConfig({...customConfig, bgColor: e.target.value})} className="w-6 h-6 cursor-pointer bg-transparent border-none p-0" />
                                    </div>
                                    <div className="flex items-center justify-between bg-white dark:bg-[#080a10] p-2 rounded border border-[#e1e7f0] dark:border-[#2a3154]">
                                        <span className="text-xs font-medium text-[#334155] dark:text-[#94a3b8]">Title Text</span>
                                        <input type="color" value={customConfig.titleColor} onChange={e => setCustomConfig({...customConfig, titleColor: e.target.value})} className="w-6 h-6 cursor-pointer bg-transparent border-none p-0" />
                                    </div>
                                    <div className="flex items-center justify-between bg-white dark:bg-[#080a10] p-2 rounded border border-[#e1e7f0] dark:border-[#2a3154]">
                                        <span className="text-xs font-medium text-[#334155] dark:text-[#94a3b8]">Body Text</span>
                                        <input type="color" value={customConfig.textColor} onChange={e => setCustomConfig({...customConfig, textColor: e.target.value})} className="w-6 h-6 cursor-pointer bg-transparent border-none p-0" />
                                    </div>
                                </div>
                            </div>
                            
                            {/* Typography */}
                            <div className="space-y-3">
                                <label className="text-xs font-bold uppercase text-[#64748b]">Typography</label>
                                
                                {/* Font Families */}
                                <div className="space-y-2 mb-4">
                                     <div className="flex flex-col gap-1">
                                        <span className="text-xs font-medium text-[#334155] dark:text-[#94a3b8]">Title Font</span>
                                        <select 
                                            value={customConfig.titleFont} 
                                            onChange={(e) => setCustomConfig({...customConfig, titleFont: e.target.value})}
                                            className="w-full p-1.5 rounded border border-[#e1e7f0] dark:border-[#2a3154] bg-white dark:bg-[#080a10] text-xs text-[#0f172a] dark:text-[#e2e8f0]"
                                        >
                                            {AVAILABLE_FONTS.map(f => <option key={f.value} value={f.value}>{f.name}</option>)}
                                        </select>
                                     </div>
                                     <div className="flex flex-col gap-1">
                                        <span className="text-xs font-medium text-[#334155] dark:text-[#94a3b8]">Body Font</span>
                                        <select 
                                            value={customConfig.bodyFont} 
                                            onChange={(e) => setCustomConfig({...customConfig, bodyFont: e.target.value})}
                                            className="w-full p-1.5 rounded border border-[#e1e7f0] dark:border-[#2a3154] bg-white dark:bg-[#080a10] text-xs text-[#0f172a] dark:text-[#e2e8f0]"
                                        >
                                            {AVAILABLE_FONTS.map(f => <option key={f.value} value={f.value}>{f.name}</option>)}
                                        </select>
                                     </div>
                                </div>

                                {/* Font Scaling */}
                                <div className="space-y-4 pt-1 border-t border-[#e1e7f0] dark:border-[#2a3154]/50">
                                    <div className="space-y-1">
                                        <div className="flex justify-between text-xs">
                                            <span className="text-[#334155] dark:text-[#94a3b8]">Title Size</span>
                                            <span className="font-mono">{customConfig.titleSize}%</span>
                                        </div>
                                        <input 
                                            type="range" min="50" max="200" step="10" 
                                            value={customConfig.titleSize} 
                                            onChange={e => setCustomConfig({...customConfig, titleSize: Number(e.target.value)})}
                                            className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-fuchsia-500"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <div className="flex justify-between text-xs">
                                            <span className="text-[#334155] dark:text-[#94a3b8]">Body Size</span>
                                            <span className="font-mono">{customConfig.textSize}%</span>
                                        </div>
                                        <input 
                                            type="range" min="50" max="200" step="10" 
                                            value={customConfig.textSize} 
                                            onChange={e => setCustomConfig({...customConfig, textSize: Number(e.target.value)})}
                                            className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-fuchsia-500"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Background Image */}
                            <div className="space-y-3">
                                <label className="text-xs font-bold uppercase text-[#64748b]">Background Image</label>
                                <div className="flex flex-col gap-2">
                                     <label className="flex flex-col items-center justify-center w-full h-24 border-2 border-dashed rounded-lg cursor-pointer hover:bg-[#e1e7f0] dark:hover:bg-[#111422] transition-colors border-[#cbd5e1] dark:border-slate-600">
                                        <div className="flex flex-col items-center justify-center pt-5 pb-6">
                                            <Upload className="w-6 h-6 mb-1 text-[#94a3b8]" />
                                            <p className="text-xs text-[#64748b]"><span className="font-semibold">Click to upload</span> background</p>
                                        </div>
                                        <input ref={fileInputRef} type="file" className="hidden" accept="image/*" onChange={handleImageUpload} />
                                    </label>
                                    {customConfig.bgImage && (
                                        <div className="flex items-center justify-between p-2 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded text-xs text-green-700 dark:text-green-300">
                                            <span className="flex items-center gap-1"><CheckCircle className="w-3 h-3"/> Image Loaded</span>
                                            <button onClick={() => { setCustomConfig({...customConfig, bgImage: ''}); if(fileInputRef.current) fileInputRef.current.value=''; }} className="hover:underline">Remove</button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                )}
                
                <div 
                  ref={slideContainerRef}
                  className={`relative ${isFullscreen ? 'h-screen w-screen' : 'aspect-video rounded-xl'} overflow-hidden flex flex-col transition-all duration-500 ${SLIDE_THEMES[slideTheme].bgClass}`}
                  role="region"
                  aria-label="Slide deck preview"
                  style={{ 
                      backgroundColor: customConfig.bgColor || undefined,
                      backgroundImage: customConfig.bgImage ? `url(${customConfig.bgImage})` : undefined,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center'
                  }}
                >
                    {/* Background Decoration (Hidden if custom BG image present) */}
                    {!customConfig.bgImage && SLIDE_THEMES[slideTheme].decoration}

                    {/* Slide Content */}
                    <div 
                      key={currentSlide} 
                      className={`relative z-10 flex-1 flex animate-fade-in ${SLIDE_THEMES[slideTheme].containerClass} ${slides[currentSlide].imageUrl ? 'flex-col md:flex-row text-center md:text-left gap-6 md:gap-10 items-center' : 'flex-col items-center justify-center text-center'}`}
                      aria-live="polite"
                    >
                        {/* Text Content Area */}
                        <div className={`flex flex-col justify-center ${slides[currentSlide].imageUrl ? 'w-full md:w-1/2' : 'w-full max-w-4xl mx-auto'}`}>
                             <h1 
                              className={`animate-zoom-in ${SLIDE_THEMES[slideTheme].titleClass}`}
                              style={{ 
                                  animationFillMode: 'forwards', 
                                  animationDelay: '100ms',
                                  color: customConfig.titleColor || undefined,
                                  fontSize: customConfig.titleSize !== 100 ? `${customConfig.titleSize}%` : undefined,
                                  fontFamily: customConfig.titleFont
                              }}
                            >
                                {slides[currentSlide].title}
                            </h1>
                            <ul className={`space-y-4 md:space-y-6 ${slides[currentSlide].imageUrl ? '' : 'mx-auto text-left inline-block'}`}>
                                {slides[currentSlide].content.map((point, i) => (
                                    <li 
                                      key={i} 
                                      className={`flex items-start gap-3 md:gap-4 animate-fade-in opacity-0 ${SLIDE_THEMES[slideTheme].textClass}`}
                                      style={{ 
                                        animationDelay: `${300 + (i * 200)}ms`,
                                        animationFillMode: 'forwards',
                                        color: customConfig.textColor || undefined,
                                        fontSize: customConfig.textSize !== 100 ? `${customConfig.textSize}%` : undefined,
                                        fontFamily: customConfig.bodyFont
                                      }}
                                    >
                                        <span 
                                            className={`mt-2.5 w-2.5 h-2.5 rounded-full flex-shrink-0 ${SLIDE_THEMES[slideTheme].bulletClass}`} 
                                            style={{ backgroundColor: (customConfig.textColor && !SLIDE_THEMES[slideTheme].bulletClass.includes('bg-')) ? customConfig.textColor : SLIDE_THEMES[slideTheme].bulletColor }}
                                            aria-hidden="true" 
                                        />
                                        {point}
                                    </li>
                                ))}
                            </ul>
                        </div>

                        {/* Image Content Area */}
                        {slides[currentSlide].imageUrl && (
                            <div className="w-full md:w-1/2 flex items-center justify-center animate-slide-in-right opacity-0" style={{ animationDelay: '300ms', animationFillMode: 'forwards' }}>
                                <div className={`relative rounded-lg overflow-hidden shadow-2xl ${slideTheme === 'minimalist' ? 'ring-1 ring-slate-200' : 'ring-4 ring-white/10'}`}>
                                    <img 
                                        src={slides[currentSlide].imageUrl} 
                                        alt={slides[currentSlide].imageDescription || "Slide illustration"} 
                                        className="object-cover w-full h-auto max-h-[300px] md:max-h-[450px]"
                                    />
                                </div>
                            </div>
                        )}
                        
                        {/* Loading State or Fallback for Image */}
                        {!slides[currentSlide].imageUrl && slides[currentSlide].imageDescription && (
                            <div className={`${slides[currentSlide].imageUrl ? 'hidden' : 'absolute bottom-4 right-4 md:bottom-8 md:right-8'} opacity-60`}>
                                {isImageGenerating ? (
                                    <div className="flex items-center gap-3 text-sm font-semibold text-[#3a5ed8]">
                                        <BouncingDots className="w-1.5 h-1.5 bg-current" /> Generating visual...
                                    </div>
                                ) : (
                                    <div className={`flex items-center gap-2 text-xs font-medium uppercase tracking-wider ${isDark ? 'text-white/50' : 'text-[#94a3b8]'}`}>
                                        <ImageIcon className="w-4 h-4" /> Visual Pending
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Slide Controls */}
                    <div className={`h-16 flex items-center justify-between px-4 md:px-8 z-20 relative ${SLIDE_THEMES[slideTheme].controlsClass}`}>
                         <span className="text-sm font-bold font-mono tracking-widest" aria-live="polite">SLIDE {currentSlide + 1} / {slides.length}</span>
                         
                         <div className="flex gap-2 items-center">
                             <div className="flex gap-2" role="group" aria-label="Slide navigation">
                                <button 
                                    onClick={() => setCurrentSlide(Math.max(0, currentSlide - 1))}
                                    disabled={currentSlide === 0}
                                    className={`p-2 rounded-full disabled:opacity-30 transition-all active:scale-95 ${SLIDE_THEMES[slideTheme].controlBtnClass}`}
                                    aria-label="Previous slide"
                                >
                                    <ChevronLeft className="w-6 h-6" aria-hidden="true" />
                                </button>
                                <button 
                                    onClick={() => setCurrentSlide(Math.min(slides.length - 1, currentSlide + 1))}
                                    disabled={currentSlide === slides.length - 1}
                                    className={`p-2 rounded-full disabled:opacity-30 transition-all active:scale-95 ${SLIDE_THEMES[slideTheme].controlBtnClass}`}
                                    aria-label="Next slide"
                                >
                                    <ChevronRight className="w-6 h-6" aria-hidden="true" />
                                </button>
                             </div>
                             
                             <div className="h-6 w-px bg-current opacity-20 mx-2"></div>
                             
                             <button 
                                onClick={toggleFullScreen}
                                className={`p-2 rounded-full transition-all active:scale-95 ${SLIDE_THEMES[slideTheme].controlBtnClass}`}
                                aria-label={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
                                title={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
                             >
                                 {isFullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
                             </button>
                         </div>
                    </div>
                </div>
            </div>
        )}

        {/* Bulk Import Modal */}
        {showBulkImport && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                <div className={`w-full max-w-3xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] ${isDark ? 'bg-[#080a10] border border-[#1e243d]' : 'bg-white border border-[#e1e7f0]'}`}>
                    <div className={`p-6 flex items-center justify-between border-b ${isDark ? 'border-[#1e243d]' : 'border-[#e1e7f0]'}`}>
                        <div>
                            <h3 className={`text-xl font-bold flex items-center gap-2 ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
                                <Layers className="w-5 h-5 text-blue-500" /> Bulk Import Questions
                            </h3>
                            <p className={`text-sm mt-1 ${isDark ? 'text-[#94a3b8]' : 'text-[#64748b]'}`}>
                                Paste your questions in plain text below. Follow the expected format.
                            </p>
                        </div>
                        <button 
                            onClick={() => {
                                setShowBulkImport(false);
                                setBulkImportError(null);
                            }}
                            className={`p-2 rounded-lg transition-colors ${isDark ? 'hover:bg-[#111422] text-[#94a3b8]' : 'hover:bg-[#f6f8fc] text-[#64748b]'}`}
                        >
                            <X size={20} />
                        </button>
                    </div>

                    <div className="p-6 flex-1 overflow-y-auto">
                        <div className={`mb-4 p-4 rounded-xl text-sm font-mono border ${isDark ? 'bg-[#0f121f] border-[#1e243d] text-[#cbd5e1]' : 'bg-[#f6f8fc] border-[#e1e7f0] text-[#475569]'}`}>
                            <p className="font-bold mb-2">Expected Format:</p>
                            What is the capital of France?<br/>
                            A) London<br/>
                            B) Paris<br/>
                            C) Berlin<br/>
                            D) Madrid<br/>
                            Answer: B<br/>
                            Explanation: Optional explanation here.<br/>
                            <br/>
                            (Leave a blank line between questions)
                        </div>

                        {bulkImportError && (
                            <div className="mb-4 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 flex items-center gap-2 text-sm font-bold">
                                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                                {bulkImportError}
                            </div>
                        )}

                        <textarea
                            value={bulkImportText}
                            onChange={(e) => setBulkImportText(e.target.value)}
                            placeholder="Paste your questions here..."
                            className={`w-full h-64 p-4 rounded-xl border focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm resize-none ${theme.inputBg} ${theme.cardBorder} ${theme.textBody}`}
                        />
                        
                        <div className={`mt-2 text-sm font-medium ${isDark ? 'text-[#94a3b8]' : 'text-[#64748b]'}`}>
                            Estimated questions: {bulkImportText.trim().replace(/\r\n/g, '\n').split(/\n\n+/).filter(b => b.trim()).length}
                        </div>
                    </div>

                    <div className={`p-6 border-t flex justify-end gap-3 ${isDark ? 'border-[#1e243d] bg-[#0f121f]' : 'border-[#e1e7f0] bg-[#f8fafc]'}`}>
                        <button
                            onClick={() => {
                                setShowBulkImport(false);
                                setBulkImportError(null);
                            }}
                            className={`px-5 py-2.5 rounded-xl font-bold transition-colors ${isDark ? 'text-[#cbd5e1] hover:bg-[#1e243d]' : 'text-[#475569] hover:bg-[#e2e8f0]'}`}
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleBulkImport}
                            disabled={!bulkImportText.trim()}
                            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                        >
                            <Layers size={18} /> Import Questions
                        </button>
                    </div>
                </div>
            </div>
        )}

      </div>
    </div>
  );
};