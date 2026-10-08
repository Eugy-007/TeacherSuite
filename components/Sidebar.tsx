import React, { useMemo, useState, useEffect } from 'react';
import { GradeLevel, Duration, LessonRequest, AppMode, SavedTemplate, PredefinedTemplate, QuizDifficulty, LessonPlanFormat } from '../types';
import { User } from 'firebase/auth';
import { 
  BookOpen, Clock, GraduationCap, LayoutTemplate, Sparkles, Check, Lock,
  Save, FolderOpen, Calendar, Layers, Settings, ChevronDown, ChevronUp, FileText, X, Search, Library,
  Target, Users, Zap, Hash, Image as ImageIcon, Camera, Info, Lightbulb, LayoutDashboard, Shield, ExternalLink, CheckCircle, Plus, MessageSquare, UserCog, Download, ClipboardList,
  PanelLeftClose, PanelLeftOpen, Pin, PinOff, ChevronLeft, ChevronRight, Wrench
} from 'lucide-react';
import { BouncingDots } from './ui/bouncing-dots';
import { ThemeColors, isDarkTheme } from '../themes';
import { TemplateLibraryModal } from './TemplateLibraryModal';
import { HandwritingScanModal } from './HandwritingScanModal';
import { AppIconMark } from './AppIcon';
import { useAppControl } from '../hooks/useAppControl';
import { AppControlConfig } from '../types/adminControl';
import { useToast } from './GlobalToastContext';
import { 
  EDUCATION_STAGES, 
  getSubjectsForGrade, 
  getRecentClassSubjects, 
  saveRecentClassSubject,
  RecentClassSubject 
} from '../data/subjectPresets';

interface UserProfile {
  schoolName?: string;
  assignedClass?: string;
  mascotSeed?: number;
  isAdmin?: boolean;
}

interface SidebarProps {
  activeTab: AppMode;
  setActiveTab: (mode: AppMode) => void;
  topic: string;
  setTopic: (value: string) => void;
  grade: string;
  setGrade: (value: string) => void;
  subject: string;
  setSubject: (value: string) => void;
  duration: string;
  setDuration: (value: string) => void;
  standard: string;
  setStandard: (val: string) => void;
  diffProfile: string;
  setDiffProfile: (val: string) => void;
  assessmentFocus: string;
  setAssessmentFocus: (val: string) => void;
  selectedDays: string[];
  setSelectedDays: (days: string[]) => void;
  quizDifficulty: QuizDifficulty;
  setQuizDifficulty: (val: QuizDifficulty) => void;
  quizQuestionCount?: number;
  setQuizQuestionCount?: (val: number) => void;
  onSubmit: (data: LessonRequest) => void;
  onGenerateWeekly: () => void;
  onGenerateQuiz: () => void;
  onCreateCustomQuiz?: () => void;
  onGenerateSlides: () => void;
  onGenerateFromImage: (base64Data: string, mimeType: string) => void;
  onGoToTermlyPlanner: () => void;
  onSaveDraft: () => void;
  onLoadDraft: () => void;
  templates?: SavedTemplate[];
  onSaveTemplate?: (name: string) => void;
  onDeleteTemplate?: (id: string) => void;
  onLoadTemplate?: (template: PredefinedTemplate) => void;
  onResetApp?: () => void;
  onLogout?: () => void;
  isLoading: boolean;
  loadingStatus?: string;
  notification?: string | null;
  currentTheme: ThemeColors;
  onThemeChange: (theme: ThemeColors) => void;
  isSharedMode?: boolean;
  onCloseMobile?: () => void;
  subscriptionActive?: boolean;
  onRequestPaywall?: () => void;
  user?: User | null;
  userProfile?: UserProfile | null;
  forceDefaultMascot?: boolean;
  onInstallApp?: () => void;
  isAppStandalone?: boolean;
  onOpenSchoolAdminPortal?: () => void;
  isHeadteacherUser?: boolean;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  isPinned?: boolean;
  onTogglePin?: () => void;
}

const ALL_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const NAV_SECTIONS = [
  {
    category: 'Planning & Curriculum',
    items: [
      { mode: AppMode.DASHBOARD, label: 'Weekly Overview', hint: 'Your timetable & lessons', icon: LayoutDashboard },
      { mode: AppMode.PLANNER, label: 'Create a Lesson', hint: 'NaCCA lesson plan & notes', icon: FileText },
      { mode: AppMode.EXAM_BUILDER, label: 'Build an Assessment', hint: 'Section A & B exam papers', icon: GraduationCap },
      { mode: AppMode.WEEKLY, label: 'Plan Your Week', hint: 'Plan the full teaching week', icon: Calendar },
      { mode: AppMode.TERMLY, label: 'Scheme of Learning', hint: '12-week GES pacing', icon: BookOpen },
      { mode: AppMode.SCANNED_PLAN, label: 'Scan Handwritten Notes', hint: 'Convert notes into lesson plans', icon: ImageIcon }
    ]
  },
  {
    category: 'Teaching Resources',
    items: [
      { mode: AppMode.RESOURCES, label: 'Quizzes & Slides', hint: 'Build quizzes and slide outlines', icon: Layers },
      { mode: AppMode.MODULE_LIBRARY, label: 'Modules', hint: 'View and share saved modules', icon: Layers },
      { mode: AppMode.ACTIVE_ASSIGNMENTS, label: 'Active Homework', hint: 'Manage running assignments', icon: FileText },
      { mode: AppMode.PUBLIC_LIBRARY, label: 'Public Library', hint: 'Discover community plans', icon: Library },
      { mode: AppMode.HISTORY, label: 'Recent Resources', hint: 'Re-open previous lesson plans', icon: FolderOpen }
    ]
  },
  {
    category: 'School Administration',
    items: [
      { mode: 'HEADTEACHER_PORTAL' as any, label: 'Headteacher Portal', hint: 'NaCCA Vetting & Pacing Radar', icon: Shield, isAction: true },
      { mode: AppMode.BEHAVIOUR_TRACKER, label: 'Behaviour Tracker', hint: 'Learner observation & incidents', icon: ClipboardList },
      { mode: AppMode.CLASS_ANALYTICS, label: 'Class Analytics', hint: 'View student performance', icon: Target },
      { mode: AppMode.CLASS_MESSAGING, label: 'Class Messaging', hint: 'Send messages to students', icon: MessageSquare },
      { mode: AppMode.STUDENT_MANAGEMENT, label: 'Student Management', hint: 'Manage classes and student accounts', icon: UserCog }
    ]
  },
  {
    category: 'Settings',
    items: [
      { mode: AppMode.SETTINGS, label: 'Settings', hint: 'Profile and app preferences', icon: Settings }
    ]
  }
];

const MODE_TO_FEATURE: Record<string, keyof AppControlConfig['features']> = {
  [AppMode.PLANNER]: 'lesson_planner',
  [AppMode.EXAM_BUILDER]: 'exam_builder',
  [AppMode.WEEKLY]: 'weekly_planner',
  [AppMode.TERMLY]: 'termly_scheme',
  [AppMode.SCANNED_PLAN]: 'handwriting_ocr',
  [AppMode.RESOURCES]: 'quiz_generator',
  [AppMode.MODULE_LIBRARY]: 'interactive_modules',
  [AppMode.ACTIVE_ASSIGNMENTS]: 'active_assignments',
  [AppMode.PUBLIC_LIBRARY]: 'public_library',
  ['HEADTEACHER_PORTAL']: 'headteacher_vetting',
  [AppMode.BEHAVIOUR_TRACKER]: 'student_portal_access',
  [AppMode.CLASS_ANALYTICS]: 'class_analytics',
  [AppMode.CLASS_MESSAGING]: 'student_messaging',
  [AppMode.STUDENT_MANAGEMENT]: 'student_portal_access'
};

export const Sidebar: React.FC<SidebarProps> = ({ 
  activeTab, setActiveTab,
  topic, setTopic, 
  grade, setGrade, 
  subject, setSubject, 
  duration, setDuration,
  standard, setStandard,
  diffProfile, setDiffProfile,
  assessmentFocus, setAssessmentFocus,
  selectedDays, setSelectedDays,
  quizDifficulty, setQuizDifficulty,
  quizQuestionCount = 5, setQuizQuestionCount,
  onSubmit, onGenerateWeekly, onGenerateQuiz, onCreateCustomQuiz, onGenerateSlides, onGenerateFromImage, onGoToTermlyPlanner,
  onSaveDraft, onLoadDraft, 
  templates = [], onSaveTemplate, onDeleteTemplate, onLoadTemplate,
  onResetApp, onLogout,
  isLoading, loadingStatus, notification, currentTheme, onThemeChange,
  isSharedMode = false,
  onCloseMobile,
  subscriptionActive = true,
  onRequestPaywall,
  user,
  userProfile,
  forceDefaultMascot,
  onInstallApp,
  isAppStandalone,
  onOpenSchoolAdminPortal,
  isHeadteacherUser = false,
  isCollapsed = false,
  onToggleCollapse,
  isPinned = true,
  onTogglePin,
}) => {
  const [showSettings, setShowSettings] = useState(false);
  const [showLibrary, setShowLibrary] = useState(false);
  const [showScanModal, setShowScanModal] = useState(false);
  const [mobileTab, setMobileTab] = useState<'nav' | 'setup'>('nav');
  const [navSearchQuery, setNavSearchQuery] = useState('');
  const [collapsedSections, setCollapsedSections] = useState<string[]>([]);
  const [recentClassPairs, setRecentClassPairs] = useState<RecentClassSubject[]>(() => getRecentClassSubjects());
  const [planFormat, setPlanFormat] = useState<LessonPlanFormat>('comprehensive');
  const [quizBuildMode, setQuizBuildMode] = useState<'ai' | 'manual'>('ai');
  const navSearchInputRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (activeTab === AppMode.PLANNER) {
      setMobileTab('nav');
    }
  }, [activeTab]);

  const handleSelectRecent = (pair: RecentClassSubject) => {
    setGrade(pair.grade);
    setSubject(pair.subject);
    const updated = saveRecentClassSubject(pair.grade, pair.subject);
    setRecentClassPairs(updated);
  };

  const handleGradeSelect = (newGrade: string) => {
    setGrade(newGrade);
    const recSubjs = getSubjectsForGrade(newGrade);
    if (!subject || !recSubjs.some(s => s.toLowerCase() === subject.toLowerCase())) {
      const defaultSubj = recSubjs[0] || 'Mathematics';
      setSubject(defaultSubj);
      const updated = saveRecentClassSubject(newGrade, defaultSubj);
      setRecentClassPairs(updated);
    } else {
      const updated = saveRecentClassSubject(newGrade, subject);
      setRecentClassPairs(updated);
    }
  };

  const handleSubjectChange = (newSubject: string) => {
    setSubject(newSubject);
    if (newSubject.trim()) {
      const updated = saveRecentClassSubject(grade, newSubject);
      setRecentClassPairs(updated);
    }
  };

  const { checkFeature } = useAppControl();
  const { showError } = useToast();

  const handleSelectTemplate = (template: PredefinedTemplate) => {
    if (onLoadTemplate) onLoadTemplate(template);
    setShowLibrary(false);
  };

  const handleNavigate = (mode: any) => {
    const featureKey = MODE_TO_FEATURE[mode];
    if (featureKey) {
      const accessCheck = checkFeature(featureKey, {
        isAdmin: userProfile?.isAdmin,
        isPro: subscriptionActive,
        isSchoolUser: Boolean(userProfile?.schoolName),
        isHeadteacher: isHeadteacherUser
      });

      if (!accessCheck.allowed) {
        if (accessCheck.feature?.accessLevel === 'pro_only') {
          onRequestPaywall?.();
          return;
        }
        showError(accessCheck.reason || 'This feature is temporarily restricted by administrative policy.');
        return;
      }
    }

    if (mode === 'HEADTEACHER_PORTAL') {
      if (!subscriptionActive) {
        onRequestPaywall?.();
        return;
      }
      if (onOpenSchoolAdminPortal) {
        onOpenSchoolAdminPortal();
      }
      onCloseMobile?.();
      return;
    }

    const isFreeMode = mode === AppMode.DASHBOARD || mode === AppMode.HISTORY || mode === AppMode.SETTINGS;
    if (!subscriptionActive && !isFreeMode) {
      onRequestPaywall?.();
      return;
    }

    setActiveTab(mode);
    if (mode === AppMode.PLANNER) {
      setMobileTab('nav');
      onCloseMobile?.();
    } else if (mode === AppMode.WEEKLY || mode === AppMode.RESOURCES) {
      setMobileTab('setup');
    } else {
      onCloseMobile?.();
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setMobileTab('nav');
        navSearchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const toggleSectionCollapse = (category: string) => {
    setCollapsedSections(prev =>
      prev.includes(category) ? prev.filter(c => c !== category) : [...prev, category]
    );
  };
  const hasTopicForResources = topic.trim().length > 0;
  
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subscriptionActive) {
      onRequestPaywall?.();
      return;
    }
    if (activeTab === AppMode.PLANNER) {
      onSubmit({ topic, gradeLevel: grade, subject, duration, standard, differentiationProfile: diffProfile, assessmentFocus, planFormat });
      onCloseMobile?.();
    } else if (activeTab === AppMode.WEEKLY) {
      onGenerateWeekly();
      onCloseMobile?.();
    }
  };

  const handleOpenScanModal = () => {
    if (!subscriptionActive) {
      onRequestPaywall?.();
      return;
    }
    setShowScanModal(true);
  };

  const handleOpenTemplateLibrary = () => {
    if (!subscriptionActive) {
      onRequestPaywall?.();
      return;
    }
    setShowLibrary(true);
  };
  
  const isDark = currentTheme ? isDarkTheme(currentTheme.id) : true;
  const hasTopic = topic.trim().length > 0;
  const hasSubject = subject.trim().length > 0;
  const canGenerate = activeTab === AppMode.WEEKLY
    ? hasTopic && hasSubject && selectedDays.length > 0
    : hasTopic && hasSubject;

  const missingInfoHint = activeTab === AppMode.WEEKLY
    ? "Add topic, subject, and at least one day to generate."
    : "Add topic and subject to generate.";
  const isHandwritingScanLoading = isLoading && ['handwriting', 'image', 'scan', 'extract']
    .some((term) => loadingStatus?.toLowerCase().includes(term));

  const sidebarClass = `${currentTheme.cardBg} ${currentTheme.cardBorder} ${currentTheme.textBody} shadow-2xl z-30 flex flex-col h-full border-r`;
  
  const inputClass = `${currentTheme.inputBg} ${currentTheme.cardBorder} ${currentTheme.textBody} focus:ring-2 focus:ring-indigo-500 transition-all outline-none shadow-sm`;
  
  const labelClass = `${currentTheme.textMuted} font-semibold text-xs mb-2 flex items-center gap-1.5`;

  const ALL_NAV_ITEMS = useMemo(() => NAV_SECTIONS.flatMap(s => s.items), []);
  const activeItem = useMemo(
    () => ALL_NAV_ITEMS.find((item) => item.mode === activeTab) || ALL_NAV_ITEMS[0],
    [activeTab, ALL_NAV_ITEMS]
  );

  const navItemClass = (mode: AppMode) => {
    const isActive = activeTab === mode;
    const isLocked = !subscriptionActive && mode !== AppMode.DASHBOARD && mode !== AppMode.HISTORY && mode !== AppMode.SETTINGS;
    const activeStyle = `${currentTheme.inputBg} ${currentTheme.cardBorder} ${currentTheme.primaryText} font-black shadow-sm border`;
    const inactiveStyle = `bg-transparent border-transparent ${currentTheme.textMuted} hover:${currentTheme.textBody} hover:${currentTheme.inputBg}`;
    const lockedStyle = `bg-transparent border-transparent ${currentTheme.textMuted} cursor-pointer opacity-50`;
    
    if (isLocked) {
      return `w-full rounded-xl border px-3 py-2 text-left transition-all ${lockedStyle}`;
    }
    return `w-full rounded-xl border px-3 py-2 text-left transition-all ${isActive ? activeStyle : inactiveStyle}`;
  };

  const toggleDay = (day: string) => {
    if (selectedDays.includes(day)) {
      if (selectedDays.length > 1) {
        setSelectedDays(selectedDays.filter(d => d !== day));
      }
    } else {
      setSelectedDays([...selectedDays, day]);
    }
  };

  useEffect(() => {
    // If active tab changes externally (or internally), ensure setup tab is shown if applicable
    if (activeTab === AppMode.PLANNER || activeTab === AppMode.WEEKLY || activeTab === AppMode.RESOURCES) {
      // Don't auto-switch if they just opened the drawer, only on activeTab change.
      // But actually, the prompt wants it to flip on selection. The handleNavigate does this.
    }
  }, [activeTab]);

  // 1. Collapsed Mini Rail Mode on PC / Desktop
  if (isCollapsed) {
    return (
      <aside className={`w-16 md:w-20 flex flex-col h-full overflow-hidden transition-all duration-300 flex-shrink-0 select-none ${sidebarClass}`}>
        {/* Collapsed Header */}
        <div className={`p-3.5 border-b flex flex-col items-center gap-3 shrink-0 ${isDark ? 'border-[#1e243d]' : 'border-[#e1e7f0]'}`}>
          <div className="p-1 rounded-xl bg-[#456ef4]/10" title="TeacherSuite Curriculum Workspace">
            <AppIconMark size={26} />
          </div>
          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className={`p-2 rounded-xl border transition-all active:scale-95 ${currentTheme.cardBorder} hover:bg-slate-500/10 cursor-pointer`}
              title="Expand Sidebar (Cmd+B)"
              aria-label="Expand Sidebar"
            >
              <PanelLeftOpen size={16} />
            </button>
          )}
        </div>

        {/* Collapsed Rail Navigation */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar p-2 flex flex-col items-center">
          {NAV_SECTIONS.map((section, sIdx) => {
            const visibleItems = section.items.filter(item => {
              if ((item.mode as any) === 'HEADTEACHER_PORTAL' && !isHeadteacherUser) return false;
              return true;
            });
            if (visibleItems.length === 0) return null;

            return (
              <React.Fragment key={section.category}>
                {sIdx > 0 && (
                  <div className="w-8 h-[1px] bg-slate-200 dark:bg-slate-800 my-2 shrink-0" role="separator" />
                )}
                <div className="space-y-1.5 flex flex-col items-center w-full">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.mode;
                    const isLocked = !subscriptionActive && item.mode !== AppMode.DASHBOARD && item.mode !== AppMode.HISTORY && item.mode !== AppMode.SETTINGS;

                    return (
                      <div key={item.mode} className="relative group">
                        <button
                          type="button"
                          onClick={() => {
                            if (isLocked) {
                              onRequestPaywall?.();
                              return;
                            }
                            if ((item as any).isAction && (item.mode as any) === 'HEADTEACHER_PORTAL') {
                              onOpenSchoolAdminPortal?.();
                              return;
                            }
                            handleNavigate(item.mode as AppMode);
                          }}
                          className={`w-10 h-10 md:w-11 md:h-11 rounded-xl flex items-center justify-center transition-all cursor-pointer relative ${
                            isActive 
                              ? `${currentTheme.primaryBg} text-white shadow-md font-black` 
                              : isLocked
                              ? 'text-slate-400 opacity-50 hover:bg-slate-500/10'
                              : `text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-500/10`
                          }`}
                          aria-label={item.label}
                          title={`${item.label} (${section.category})`}
                        >
                          <Icon size={18} />
                          {isActive && (
                            <span className="absolute -right-1 top-1/2 -translate-y-1/2 w-1 h-3 bg-indigo-400 rounded-l-full" />
                          )}
                        </button>

                        {/* Floating Tooltip with Category & Hint */}
                        <div className={`absolute left-full top-1/2 -translate-y-1/2 ml-3 px-3 py-2 text-xs rounded-xl shadow-2xl z-50 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 border flex flex-col gap-1 min-w-[160px] max-w-[240px] whitespace-normal ${
                          isDark 
                            ? 'bg-slate-950/95 backdrop-blur-md text-white border-slate-800' 
                            : 'bg-white/95 backdrop-blur-md text-slate-900 border-slate-200 shadow-slate-200'
                        }`}>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[9px] font-black uppercase tracking-wider text-indigo-500">
                              {section.category}
                            </span>
                            {isLocked && <Lock size={10} className="text-amber-500 shrink-0" />}
                          </div>
                          <span className={`font-bold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>{item.label}</span>
                          <span className={`text-[11px] font-normal leading-tight ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{item.hint}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </React.Fragment>
            );
          })}
        </div>

        {/* Collapsed Footer */}
        <div className={`p-3 border-t shrink-0 flex flex-col items-center gap-2 overflow-hidden ${isDark ? 'border-[#1e243d]' : 'border-[#e1e7f0]'}`}>
          {onTogglePin && (
            <button
              type="button"
              onClick={onTogglePin}
              className={`p-2 rounded-xl border transition-all active:scale-95 cursor-pointer ${
                isPinned 
                  ? 'text-indigo-400 border-indigo-500/30 bg-indigo-500/10' 
                  : 'text-slate-400 border-slate-500/20 hover:bg-slate-500/10'
              }`}
              title={isPinned ? "Unpin sidebar (Floating mode)" : "Pin sidebar to page"}
            >
              {isPinned ? <Pin size={14} /> : <PinOff size={14} />}
            </button>
          )}

          {user && (
            <button
              type="button"
              onClick={() => handleNavigate(AppMode.SETTINGS)}
              className="w-10 h-10 rounded-full overflow-hidden border-2 border-[#00c0f3] p-0.5 hover:scale-105 transition-transform cursor-pointer"
              title={`${user.displayName || 'Teacher'} - Profile & Settings`}
            >
              {user.photoURL && !forceDefaultMascot ? (
                <img src={user.photoURL} alt="Profile" className="w-full h-full object-cover rounded-full" referrerPolicy="no-referrer" />
              ) : (
                <img src={`https://api.navii.dev/avatar/${user.uid}-${userProfile?.mascotSeed || 0}?size=64&tileBg=auto`} alt="Mascot" className="w-full h-full object-cover rounded-full" />
              )}
            </button>
          )}
        </div>
      </aside>
    );
  }

  // 2. Full-Width Expanded Sidebar
  return (
    <aside className={`w-[85vw] md:w-80 flex flex-col h-full transition-all duration-300 flex-shrink-0 ${sidebarClass}`}>
      
      {/* Brand Header */}
      <div className={`p-4 sm:p-5 border-b flex justify-between items-center ${isDark ? 'border-[#1e243d]' : 'border-[#e1e7f0]'}`}>
        <div className="flex items-center gap-3">
            <div className={`p-1.5 rounded-xl ${isDark ? 'bg-[#456ef4]/10' : 'bg-[#456ef4]/10'}`}>
                <AppIconMark size={28} />
            </div>
            <div>
                <h1 className="text-base font-black tracking-tight leading-none">TeacherSuite</h1>
                <p className="text-[10px] font-semibold text-[#94a3b8] tracking-wide mt-1">Curriculum Workspace</p>
            </div>
        </div>
        <div className="flex items-center gap-1">
          {onTogglePin && (
            <button 
              type="button"
              className={`p-2 rounded-lg transition-all hidden lg:flex items-center justify-center cursor-pointer ${
                isPinned ? 'text-indigo-500 bg-indigo-500/10' : 'text-slate-400 hover:bg-slate-500/10'
              }`}
              onClick={onTogglePin}
              title={isPinned ? "Unpin sidebar (Floating drawer mode)" : "Pin sidebar to workspace"}
            >
              {isPinned ? <Pin size={16} /> : <PinOff size={16} />}
            </button>
          )}
          {onToggleCollapse && (
            <button 
              type="button"
              className="p-2 rounded-lg hover:bg-[#e1e7f0] dark:hover:bg-[#111422] text-[#94a3b8] hidden lg:flex items-center justify-center cursor-pointer"
              onClick={onToggleCollapse}
              title="Collapse to compact icon rail (Cmd+B)"
            >
              <PanelLeftClose size={18} />
            </button>
          )}
          <button 
              type="button"
              className="p-2 rounded-lg hover:bg-[#e1e7f0] dark:hover:bg-[#111422] text-[#94a3b8] lg:hidden cursor-pointer"
              onClick={onCloseMobile}
              title="Close drawer"
          >
              <X size={20} />
          </button>
        </div>
      </div>

      <div className={`flex flex-col flex-1 overflow-hidden`}>
        
        {/* Segmented Control - Hidden when on New Lesson Plan so sidebar is strictly global navigation */}
        {activeTab !== AppMode.PLANNER && (activeTab === AppMode.WEEKLY || activeTab === AppMode.RESOURCES) && (
          <div className="p-3 border-b border-[#e1e7f0] dark:border-[#1e243d] flex gap-2 shrink-0">
             <button 
               onClick={() => setMobileTab('nav')} 
               className={`flex-1 py-2 rounded-lg text-xs font-medium transition-colors ${mobileTab === 'nav' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
             >
               Navigation
             </button>
             <button 
               onClick={() => setMobileTab('setup')} 
               className={`flex-1 py-2 rounded-lg text-xs font-medium transition-colors ${mobileTab === 'setup' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
             >
               {activeTab === AppMode.RESOURCES ? 'Resources' : 'Lesson Setup'}
             </button>
          </div>
        )}

        {/* Navigation Block */}
        <div className={`${(activeTab === AppMode.PLANNER || mobileTab === 'nav') ? 'block' : 'hidden'} p-4 border-b ${isDark ? 'border-[#1e243d]' : 'border-[#e1e7f0]'} bg-transparent space-y-3 overflow-y-auto custom-scrollbar flex-1`}>
            {/* Menu Quick Search Bar */}
            <div className="relative mb-3">
              <input 
                ref={navSearchInputRef}
                type="text" 
                placeholder="Search menu (⌘K)..." 
                value={navSearchQuery}
                onChange={(e) => setNavSearchQuery(e.target.value)}
                className={`w-full pl-9 pr-14 py-2 rounded-xl text-xs font-semibold border outline-none transition-colors ${isDark ? 'bg-[#111422] border-[#2a3154] text-white placeholder-slate-500 focus:border-indigo-500' : 'bg-slate-50 border-slate-200 text-slate-800 placeholder-slate-400 focus:border-indigo-400'}`}
              />
              <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
              <div className="absolute right-2 top-2 flex items-center gap-1">
                {navSearchQuery ? (
                  <button 
                    onClick={() => setNavSearchQuery('')}
                    className="p-0.5 text-slate-400 hover:text-slate-200"
                  >
                    <X size={12} />
                  </button>
                ) : (
                  <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono font-bold text-slate-400 bg-slate-500/10 rounded border border-slate-500/20">
                    ⌘K
                  </kbd>
                )}
              </div>
            </div>

            <nav className="space-y-3" role="navigation" aria-label="Main navigation">
              {NAV_SECTIONS.map((section) => {
                const isCollapsed = collapsedSections.includes(section.category) && !navSearchQuery;
                const filteredItems = section.items.filter(item => {
                  if ((item.mode as any) === 'HEADTEACHER_PORTAL' && !isHeadteacherUser) return false;
                  return item.label.toLowerCase().includes(navSearchQuery.toLowerCase()) ||
                         item.hint.toLowerCase().includes(navSearchQuery.toLowerCase());
                });

                if (filteredItems.length === 0) return null;

                return (
                  <div key={section.category} className="space-y-1">
                    {/* Collapsible Section Header */}
                    <button
                      onClick={() => toggleSectionCollapse(section.category)}
                      className="w-full px-2 py-1.5 flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors group"
                    >
                      <span>{section.category}</span>
                      <span className="opacity-40 group-hover:opacity-100 transition-opacity">
                        {isCollapsed ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
                      </span>
                    </button>

                    {!isCollapsed && (
                      <div className="space-y-1 animate-fade-in">
                        {filteredItems.map(item => {
                          const isActive = activeTab === item.mode;
                          const featureKey = MODE_TO_FEATURE[item.mode];
                          const accessCheck = featureKey ? checkFeature(featureKey, {
                            isAdmin: userProfile?.isAdmin,
                            isPro: subscriptionActive,
                            isSchoolUser: Boolean(userProfile?.schoolName),
                            isHeadteacher: isHeadteacherUser
                          }) : { allowed: true, reason: undefined, feature: undefined };

                          return (
                            <button
                              key={item.mode}
                              onClick={() => handleNavigate(item.mode)}
                              className={navItemClass(item.mode)}
                              aria-label={`Open ${item.label}`}
                              aria-current={isActive ? 'page' : undefined}
                            >
                              <div className="flex items-center justify-between gap-2.5">
                                <div className="flex items-center gap-2.5">
                                  <item.icon size={16} className={isActive ? (isDark ? 'text-[#00c0f3]' : currentTheme.primaryText) : 'text-[#94a3b8]'} />
                                  <span className="text-xs font-bold leading-none">{item.label}</span>
                                </div>
                                {!accessCheck.allowed ? (
                                  <div className="flex items-center justify-center shrink-0 text-amber-500/80" title={accessCheck.reason}>
                                    <Lock size={13} />
                                  </div>
                                ) : (!subscriptionActive && item.mode !== AppMode.DASHBOARD && item.mode !== AppMode.ACTIVE_ASSIGNMENTS && item.mode !== AppMode.HISTORY && item.mode !== AppMode.SETTINGS && (
                                   <div className="flex items-center justify-center shrink-0">
                                     <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="opacity-50"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
                                   </div>
                                ))}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>
            
            {userProfile?.isAdmin && (
              <a
                href="/internal/admin"
                className={`w-full mt-2 rounded-xl border px-3 py-2 text-left flex items-center justify-between gap-2.5 transition-all ${isDark ? 'bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20' : 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100'}`}
              >
                <div className="flex items-center gap-2.5">
                  <Shield size={16} className={isDark ? 'text-amber-400' : 'text-amber-600'} />
                  <span className="text-xs font-bold leading-none">Admin Portal</span>
                </div>
                <ExternalLink size={14} className="opacity-50" />
              </a>
            )}

            {notification && (
              <div className={`rounded-lg px-3 py-2 text-xs font-medium flex items-start gap-2 ${isDark ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/30' : 'bg-emerald-50 text-emerald-800 border border-emerald-200'}`}>
                <Check size={14} className="mt-0.5 flex-shrink-0" />
                <span>{notification}</span>
              </div>
            )}

            {isLoading && loadingStatus && (
              <div className={`rounded-lg px-3 py-2 text-xs font-medium flex items-start gap-2 ${isDark ? 'bg-[#456ef4]/10 text-indigo-200 border border-[#456ef4]/30' : 'bg-blue-50 text-blue-800 border border-blue-200'}`}>
                <BouncingDots className="w-1.5 h-1.5 mt-1 flex-shrink-0 bg-current" />
                <span>{loadingStatus}</span>
              </div>
            )}
        </div>

        {/* Dynamic Form Area */}
        <div className={`${(activeTab !== AppMode.PLANNER && mobileTab === 'setup') ? 'block' : 'hidden'} flex-1 overflow-y-auto custom-scrollbar p-5 space-y-6`}>
            {subscriptionActive && (
              <>
            {/* Current Context (Scrollable Card) */}
            {(activeTab === AppMode.PLANNER || activeTab === AppMode.WEEKLY || activeTab === AppMode.RESOURCES) && (
              <div className={`rounded-xl border px-3.5 py-3 ${isDark ? 'border-[#2a3154] bg-[#111422]/60' : 'border-[#e1e7f0] bg-[#f6f8fc]'}`}>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Current Context</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className={`text-xs px-2 py-0.5 rounded-md font-medium ${isDark ? 'bg-slate-700 text-[#e2e8f0]' : 'bg-white border border-[#e1e7f0] text-[#334155]'}`}>{grade}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-md font-medium ${isDark ? 'bg-slate-700 text-[#e2e8f0]' : 'bg-white border border-[#e1e7f0] text-[#334155]'}`}>{duration}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-md font-medium ${isDark ? 'bg-slate-700 text-[#e2e8f0]' : 'bg-white border border-[#e1e7f0] text-[#334155]'}`}>{subject || 'Subject'}</span>
                </div>
                <p className={`mt-2 text-xs truncate ${isDark ? 'text-[#94a3b8]' : 'text-[#64748b]'}`}>{topic || 'Set a topic to begin.'}</p>
              </div>
            )}
            {(activeTab === AppMode.PLANNER || activeTab === AppMode.WEEKLY) && (
                <div className="space-y-6 animate-fade-in">
                    
                    {/* Primary Info Group */}
                    <div className={`space-y-4 px-4 py-4 rounded-xl border ${isDark ? 'border-[#2a3154] bg-[#111422]/50' : 'border-[#e1e7f0] bg-[#f6f8fc]/50'}`}>
                        {/* Recent Classes Strip */}
                        {recentClassPairs.length > 0 && (
                          <div className="space-y-1 pb-1 border-b border-slate-200 dark:border-slate-800">
                            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                              Recent Classes
                            </span>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {recentClassPairs.slice(0, 3).map((pair, idx) => {
                                const isMatch = grade === pair.grade && subject === pair.subject;
                                return (
                                  <button
                                    key={idx}
                                    type="button"
                                    onClick={() => handleSelectRecent(pair)}
                                    className={`px-2 py-0.5 rounded text-[11px] font-medium border transition-colors cursor-pointer truncate max-w-full ${
                                      isMatch
                                        ? 'bg-indigo-600 text-white border-indigo-600'
                                        : isDark
                                        ? 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                                    }`}
                                  >
                                    <strong>{pair.grade}</strong> · {pair.subject}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        <div className="relative">
                            <label htmlFor="sidebar-topic" className={labelClass}><Search size={14}/> Topic / Unit Theme</label>
                            <input
                                id="sidebar-topic"
                                type="text"
                                value={topic}
                                onChange={(e) => setTopic(e.target.value)}
                                className={`${inputClass} w-full rounded-lg px-3 py-2 text-xs`}
                                placeholder="e.g. Living & Non-Living Things"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label htmlFor="sidebar-grade" className={labelClass}><GraduationCap size={14}/> Grade</label>
                                <div className="relative">
                                    <select
                                        id="sidebar-grade"
                                        value={grade}
                                        onChange={(e) => handleGradeSelect(e.target.value)}
                                        className={`${inputClass} w-full rounded-lg pl-3 pr-8 py-2 text-xs appearance-none cursor-pointer`}
                                    >
                                        {EDUCATION_STAGES.map(stage => (
                                          <optgroup key={stage.id} label={stage.label}>
                                            {stage.grades.map(g => (
                                              <option key={g} value={g}>{g}</option>
                                            ))}
                                          </optgroup>
                                        ))}
                                    </select>
                                    <ChevronDown className="absolute right-2.5 top-2.5 w-4 h-4 text-[#94a3b8] pointer-events-none" />
                                </div>
                            </div>
                            
                            <div>
                                <label htmlFor="sidebar-subject" className={labelClass}><BookOpen size={14}/> Subject</label>
                                <input
                                    id="sidebar-subject"
                                    type="text"
                                    list="sidebar-subjects-list"
                                    value={subject}
                                    onChange={(e) => handleSubjectChange(e.target.value)}
                                    className={`${inputClass} w-full rounded-lg px-3 py-2 text-xs`}
                                    placeholder="Select or enter subject"
                                />
                                <datalist id="sidebar-subjects-list">
                                  {getSubjectsForGrade(grade).map(s => (
                                    <option key={s} value={s} />
                                  ))}
                                </datalist>
                            </div>
                        </div>

                        {/* Quick Subject Suggestions for chosen Grade */}
                        <div className="space-y-1">
                          <span className="text-[10px] text-slate-400">Curriculum Suggestions ({grade}):</span>
                          <div className="flex items-center gap-1 flex-wrap">
                            {getSubjectsForGrade(grade).slice(0, 5).map(s => {
                              const isSelected = subject.toLowerCase() === s.toLowerCase();
                              return (
                                <button
                                  key={s}
                                  type="button"
                                  onClick={() => handleSubjectChange(s)}
                                  className={`px-2 py-0.5 rounded text-[10.5px] font-medium border transition-colors cursor-pointer ${
                                    isSelected
                                      ? 'bg-indigo-600 border-indigo-600 text-white font-semibold'
                                      : isDark
                                      ? 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-white'
                                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                                  }`}
                                >
                                  {s}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                    </div>
                    
                    {/* Detailed Configs Group */}
                    {activeTab === AppMode.PLANNER && (
                        <div className="space-y-4 pt-4 border-t border-[#e1e7f0] dark:border-[#1e243d]">
                            <div className={`p-4 rounded-xl border ${isDark ? 'border-[#2a3154] bg-[#111422]/50' : 'border-[#e1e7f0] bg-[#f6f8fc]/50'}`}>
                                <label className={labelClass}><FileText size={14}/> Lesson Plan Blueprint</label>
                                <div className="grid grid-cols-1 gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setPlanFormat('comprehensive')}
                                    className={`p-2.5 rounded-lg text-xs font-semibold text-left transition-all border flex items-center justify-between cursor-pointer ${
                                      planFormat === 'comprehensive'
                                        ? (isDark ? 'bg-indigo-600/30 border-indigo-500 text-indigo-300 shadow-sm' : 'bg-indigo-50 border-indigo-300 text-indigo-900 shadow-sm')
                                        : (isDark ? 'bg-[#111422] border-[#2a3154] text-[#cbd5e1] hover:bg-slate-800' : 'bg-white border-[#e1e7f0] text-[#334155] hover:bg-[#f6f8fc]')
                                    }`}
                                  >
                                    <div>
                                      <p className="font-bold flex items-center gap-1.5">
                                        <Sparkles size={12} className="text-indigo-400" />
                                        Comprehensive Blueprint (2-Page)
                                      </p>
                                      <p className={`text-[10px] mt-0.5 ${planFormat === 'comprehensive' ? (isDark ? 'text-indigo-300/80' : 'text-indigo-700/80') : 'text-slate-500'}`}>
                                        Timed sub-activities, 5 Q&A bank, 3-tier diff & reflection
                                      </p>
                                    </div>
                                    {planFormat === 'comprehensive' && <Check size={14} className="text-indigo-500 shrink-0" />}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setPlanFormat('standard')}
                                    className={`p-2.5 rounded-lg text-xs font-semibold text-left transition-all border flex items-center justify-between cursor-pointer ${
                                      planFormat === 'standard'
                                        ? (isDark ? 'bg-indigo-600/30 border-indigo-500 text-indigo-300 shadow-sm' : 'bg-indigo-50 border-indigo-300 text-indigo-900 shadow-sm')
                                        : (isDark ? 'bg-[#111422] border-[#2a3154] text-[#cbd5e1] hover:bg-slate-800' : 'bg-white border-[#e1e7f0] text-[#334155] hover:bg-[#f6f8fc]')
                                    }`}
                                  >
                                    <div>
                                      <p className="font-bold flex items-center gap-1.5">
                                        <FileText size={12} />
                                        Standard NaCCA (1-Page)
                                      </p>
                                      <p className={`text-[10px] mt-0.5 ${planFormat === 'standard' ? (isDark ? 'text-indigo-300/80' : 'text-indigo-700/80') : 'text-slate-500'}`}>
                                        Fast inspection format
                                      </p>
                                    </div>
                                    {planFormat === 'standard' && <Check size={14} className="text-indigo-500 shrink-0" />}
                                  </button>
                                </div>
                            </div>

                            <div className={`p-4 rounded-xl border ${isDark ? 'border-[#2a3154] bg-[#111422]/50' : 'border-[#e1e7f0] bg-[#f6f8fc]/50'}`}>
                                <label className={labelClass}><Clock size={14}/> Duration</label>
                                <div className="grid grid-cols-2 gap-2">
                                    {Object.values(Duration).map((d) => (
                                    <button
                                        key={d}
                                        type="button"
                                        onClick={() => setDuration(d)}
                                        className={`py-2 rounded-lg text-xs font-semibold transition-all border ${
                                        duration === d 
                                            ? (isDark ? 'bg-[#3a5ed8] border-[#456ef4] text-white shadow-md' : `${currentTheme.primaryBg} text-white border-transparent shadow-sm`) 
                                            : (isDark ? 'bg-[#111422] border-[#2a3154] text-[#cbd5e1] hover:bg-slate-700' : 'bg-white border-[#e1e7f0] text-[#334155] hover:bg-[#f6f8fc]')
                                        }`}
                                    >
                                        {d}
                                    </button>
                                    ))}
                                </div>
                            </div>

                            <button 
                                type="button"
                                onClick={() => setShowSettings(!showSettings)}
                                className={`w-full flex items-center justify-between py-2.5 px-3 rounded-lg border text-xs font-medium transition-all ${isDark ? 'border-[#2a3154] text-[#cbd5e1] hover:bg-[#111422]/50' : 'border-[#e1e7f0] text-[#334155] bg-white hover:bg-[#f6f8fc] shadow-sm'}`}
                            >
                                <span className="flex items-center gap-2"><Settings size={14} /> Custom Options</span>
                                {showSettings ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                            </button>

                            {showSettings && (
                                <div className="space-y-4 p-4 rounded-lg bg-[#f6f8fc] dark:bg-[#111422]/50 border border-[#e1e7f0] dark:border-[#2a3154] animate-scale-in">
                                    <div>
                                        <label className={labelClass}><Hash size={12}/> Standard Alignment</label>
                                        <input
                                            type="text"
                                            value={standard}
                                            onChange={(e) => setStandard(e.target.value)}
                                            className={`${inputClass} w-full rounded-md px-3 py-2 text-sm`}
                                            placeholder="e.g. CCSS.ELA.RL.4.1"
                                        />
                                    </div>
                                    <div>
                                        <label className={labelClass}><Target size={12}/> Assessment Goal</label>
                                        <input
                                            type="text"
                                            value={assessmentFocus}
                                            onChange={(e) => setAssessmentFocus(e.target.value)}
                                            className={`${inputClass} w-full rounded-md px-3 py-2 text-sm`}
                                            placeholder="Analytical writing"
                                        />
                                    </div>
                                    <div>
                                        <label className={labelClass}><Users size={12}/> Class Needs</label>
                                        <textarea
                                            value={diffProfile}
                                            onChange={(e) => setDiffProfile(e.target.value)}
                                            rows={2}
                                            className={`${inputClass} w-full rounded-md px-3 py-2 text-sm resize-none`}
                                            placeholder="ESL/IEP considerations..."
                                        />
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === AppMode.WEEKLY && (
                        <div className="space-y-4 pt-4 border-t border-[#e1e7f0] dark:border-[#1e243d]">
                             <div>
                                <label className={labelClass}><Calendar size={14}/> Schedule Days</label>
                                <div className="grid grid-cols-4 gap-2">
                                    {ALL_DAYS.map((day) => {
                                        const isSelected = selectedDays.includes(day);
                                        return (
                                            <button
                                                key={day}
                                                type="button"
                                                onClick={() => toggleDay(day)}
                                                className={`py-2 rounded-md text-[11px] font-semibold tracking-wide transition-all border ${
                                                    isSelected 
                                                        ? (isDark ? 'bg-[#3a5ed8] border-[#456ef4] text-white shadow-sm' : `${currentTheme.primaryBg} text-white border-transparent shadow-sm`) 
                                                        : (isDark ? 'bg-[#111422] border-[#2a3154] text-[#94a3b8] hover:bg-slate-700' : 'bg-white border-[#e1e7f0] text-[#334155] hover:bg-[#f6f8fc] hover:border-[#cbd5e1]')
                                                }`}
                                                title={day}
                                            >
                                                {day.substring(0, 3)}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Action Button */}
                    <div className="pt-3">
                        {!canGenerate && (
                          <p className={`mb-2 text-xs ${isDark ? 'text-[#94a3b8]' : 'text-[#64748b]'}`}>
                            {missingInfoHint}
                          </p>
                        )}
                        <button
                            onClick={handleSubmit}
                            disabled={isLoading || !canGenerate}
                            className={`w-full flex justify-center items-center gap-2 rounded-lg py-3 text-sm font-semibold text-white shadow-xs transition-all hover:opacity-95 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:opacity-50 ${
                                isDark 
                                ? 'bg-[#456ef4] hover:bg-[#00c0f3]'
                                : currentTheme.primaryBg
                            }`}
                        >
                            {isLoading ? (
                                <><BouncingDots className="w-1.5 h-1.5 bg-current" /> Generating...</>
                            ) : (
                                <>{activeTab === AppMode.PLANNER ? 'Build Lesson Plan' : 'Generate Weekly Plan'}</>
                            )}
                        </button>
                    </div>
                </div>
            )}
            </>
            )}

            {activeTab === AppMode.SCANNED_PLAN && (
                <div className="space-y-6 animate-fade-in">
                    {isHandwritingScanLoading && (
                        <div className={`p-4 rounded-lg border flex items-start gap-3 ${isDark ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-emerald-50 border-emerald-200'}`}>
                            <BouncingDots className={`w-1.5 h-1.5 mt-1 flex-shrink-0 ${isDark ? 'bg-emerald-300' : 'bg-emerald-600'}`} />
                            <div>
                                <p className={`text-[10px] font-bold uppercase tracking-wider ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                                    Scan In Progress
                                </p>
                                <p className={`mt-1 text-xs font-medium leading-relaxed ${isDark ? 'text-emerald-200/90' : 'text-emerald-700'}`}>
                                    {loadingStatus || 'Analyzing handwriting and generating lesson sheets...'}
                                </p>
                            </div>
                        </div>
                    )}

                    <div className={`p-5 rounded-lg border ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                        <h3 className={`text-sm font-semibold mb-1.5 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                            Handwriting Scanner
                        </h3>
                        <p className={`text-xs leading-relaxed text-slate-500 dark:text-slate-400`}>
                            Convert your handwritten notes into structured, NaCCA-aligned lesson plans.
                        </p>
                    </div>

                    <div className="space-y-4">
                        <button 
                            onClick={handleOpenScanModal}
                            disabled={isLoading}
                            className={`w-full flex flex-col items-center justify-center gap-3 p-6 rounded-lg border border-dashed transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${isDark ? 'bg-slate-900/50 border-slate-800 hover:border-slate-700 hover:bg-slate-900' : 'bg-white border-slate-300 hover:border-slate-400 hover:bg-slate-50'}`}
                        >
                            <div className="p-3 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-md">
                                {isHandwritingScanLoading ? <BouncingDots className="w-2 h-2 bg-slate-400" /> : <Camera size={24} />}
                            </div>
                            <div className="text-center">
                                <div className={`font-semibold text-sm ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                  {isHandwritingScanLoading ? 'Scanning in progress...' : 'Scan New Document'}
                                </div>
                                <div className="text-xs text-[#64748b] font-semibold tracking-wide mt-1">
                                  {isHandwritingScanLoading ? 'Please wait for current scan' : 'Camera or file upload'}
                                </div>
                            </div>
                        </button>

                        <div className={`p-5 rounded-2xl ${isDark ? 'bg-[#111422]/50 border border-[#2a3154]' : 'bg-[#f6f8fc] border border-[#e1e7f0]'}`}>
                            <h4 className={`text-[10px] font-bold uppercase tracking-wider mb-3 flex items-center gap-2 ${isDark ? 'text-[#94a3b8]' : 'text-[#64748b]'}`}>
                                <Info size={12} /> How it works
                            </h4>
                            <ul className="space-y-3">
                                {[
                                    'Extracts text from your photo',
                                    'Handwriting is analyzed for context',
                                    'Content is aligned with NaCCA standards',
                                    'A full editable lesson plan is created'
                                ].map((step, i) => (
                                    <li key={i} className="flex items-start gap-2 text-sm font-medium text-[#64748b] dark:text-[#94a3b8]">
                                        <div className="w-1 h-1 rounded-full bg-emerald-500 mt-1.5 flex-shrink-0" />
                                        {step}
                                    </li>
                                ))}
                            </ul>
                        </div>

                        <div className={`p-5 rounded-2xl ${isDark ? 'bg-[#456ef4]/5 border border-[#456ef4]/20' : 'bg-indigo-50/50 border border-indigo-100'}`}>
                            <h4 className={`text-[10px] font-bold uppercase tracking-wider mb-3 flex items-center gap-2 ${isDark ? 'text-[#00c0f3]' : 'text-[#456ef4]'}`}>
                                <Lightbulb size={12} /> Best Results
                            </h4>

                            <p className="text-sm text-[#64748b] dark:text-[#94a3b8] leading-relaxed italic">
                                Use bright lighting and ensure the text is legible. Works best with standard lesson plan structures.
                            </p>
                        </div>
                    </div>

                    <div className="pt-2">
                        <button
                            onClick={handleOpenScanModal}
                            disabled={isLoading}
                            className={`w-full flex justify-center items-center gap-3 rounded-2xl py-4 text-sm font-black text-white shadow-xl transition-all hover:scale-[1.02] active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 bg-emerald-600 hover:bg-emerald-500 shadow-emerald-600/20`}
                        >
                            {isHandwritingScanLoading ? <BouncingDots className="w-1.5 h-1.5 bg-current" /> : <Camera size={18} />}
                            {isHandwritingScanLoading ? 'Scanning...' : 'Scan New Plan'}
                        </button>
                    </div>
                </div>
            )}

            {activeTab === AppMode.RESOURCES && (
                <div className="space-y-6 animate-fade-in">
                    <div className={`p-6 rounded-2xl border ${isDark ? 'bg-white/5 border-[#2a3154]' : 'bg-[#f6f8fc] border-[#e1e7f0]'}`}>
                        <h3 className="text-sm font-bold mb-2 flex items-center gap-2">
                            <Zap size={16} className="text-amber-500" /> Lesson Resources
                        </h3>
                        <p className="text-[11px] text-[#64748b] leading-relaxed">
                            Generate interactive teaching tools based on: <br/>
                            <span className="font-bold text-[#0f172a] dark:text-[#cbd5e1] italic">"{topic}"</span>
                        </p>
                    </div>

                    <div className="grid grid-cols-1 gap-4">
                        {/* Unified Quiz Card */}
                        <div className={`p-4 rounded-2xl border transition-all ${isDark ? 'bg-[#111422] border-[#2a3154]' : 'bg-white border-[#e1e7f0] shadow-xs'}`}>
                            <div className="flex items-center justify-between mb-3">
                                <div className="flex items-center gap-2.5">
                                    <div className={`p-2 rounded-xl ${isDark ? 'bg-indigo-500/20 text-indigo-400' : 'bg-indigo-50 text-indigo-600'}`}>
                                        <CheckCircle size={16} />
                                    </div>
                                    <div>
                                        <div className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                                            Quiz {!subscriptionActive && <Lock size={12} className="text-amber-400" />}
                                        </div>
                                        <p className="text-xs text-slate-500 dark:text-slate-300 font-medium">Interactive assessment</p>
                                    </div>
                                </div>
                            </div>

                            {/* Mode Segmented Control */}
                            <div className={`p-1 rounded-xl border flex gap-1 mb-3.5 ${isDark ? 'bg-[#080a10] border-[#1e243d]' : 'bg-slate-100 border-slate-200'}`}>
                                <button
                                    type="button"
                                    onClick={() => setQuizBuildMode('ai')}
                                    className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                                        quizBuildMode === 'ai'
                                            ? 'bg-indigo-600 text-white shadow-xs'
                                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                                    }`}
                                >
                                    <Sparkles size={12} /> AI Generate
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setQuizBuildMode('manual')}
                                    className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                                        quizBuildMode === 'manual'
                                            ? 'bg-indigo-600 text-white shadow-xs'
                                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                                    }`}
                                >
                                    <Plus size={12} /> Build Manually
                                </button>
                            </div>

                            {quizBuildMode === 'ai' ? (
                                <div className="space-y-3.5">
                                    {/* Embedded Question Count Selector */}
                                    <div>
                                        <label className="text-xs font-semibold mb-1.5 block text-slate-700 dark:text-slate-200">
                                            Number of Questions
                                        </label>
                                        <div className="grid grid-cols-4 gap-1.5">
                                            {[5, 10, 15, 20].map(num => (
                                                <button
                                                    key={num}
                                                    type="button"
                                                    onClick={() => setQuizQuestionCount && setQuizQuestionCount(num)}
                                                    className={`py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                                        quizQuestionCount === num
                                                            ? 'bg-indigo-600 text-white shadow-xs'
                                                            : isDark
                                                            ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                                                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                                    }`}
                                                >
                                                    {num}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (!subscriptionActive) {
                                                onRequestPaywall?.();
                                                return;
                                            }
                                            onGenerateQuiz();
                                            onCloseMobile?.();
                                        }}
                                        disabled={!hasTopicForResources || isLoading}
                                        className="w-full py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-xs disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                                    >
                                        <Sparkles size={14} /> Generate {quizQuestionCount} Questions
                                    </button>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    <p className="text-xs text-slate-500 dark:text-slate-300 leading-relaxed font-medium">
                                        Manually create and customize questions, options, and grading rubrics.
                                    </p>
                                    {onCreateCustomQuiz && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (!subscriptionActive) {
                                                    onRequestPaywall?.();
                                                    return;
                                                }
                                                onCreateCustomQuiz();
                                                onCloseMobile?.();
                                            }}
                                            disabled={isLoading}
                                            className="w-full py-2.5 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-900 dark:text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-xs disabled:opacity-50 transition-all"
                                        >
                                            <Plus size={14} /> Open Quiz Builder
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>

                        <button
                            onClick={() => {
                                if (!subscriptionActive) {
                                  onRequestPaywall?.();
                                  return;
                                }
                                onGenerateSlides();
                                onCloseMobile?.();
                            }}
                            disabled={!hasTopicForResources || isLoading}
                            className={`w-full flex items-center gap-5 p-5 rounded-2xl border transition-all ${hasTopicForResources ? 'hover:translate-x-1' : ''} disabled:opacity-50 disabled:cursor-not-allowed ${!subscriptionActive ? 'opacity-75 cursor-pointer' : ''} ${isDark ? 'bg-[#111422] border-[#2a3154] hover:bg-fuchsia-500/10 hover:border-fuchsia-500/30' : 'bg-white border-[#e1e7f0] hover:border-fuchsia-500/30 shadow-sm'}`}
                            aria-label="Generate slide outline from topic"
                        >
                            <div className="p-3 bg-fuchsia-500/20 text-fuchsia-400 rounded-xl relative">
                              <LayoutTemplate size={20}/>
                              {!subscriptionActive && <Lock size={10} className="absolute -top-1 -right-1 text-amber-400 fill-amber-400" />}
                            </div>
                                <div className="text-left flex-1 min-w-0">
                                    <div className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                                      Visual Deck {!subscriptionActive && <Lock size={12} className="text-amber-400" />}
                                    </div>
                                    <div className="text-xs text-slate-500 dark:text-slate-300 font-medium">Presentation outline</div>
                                </div>
                        </button>

                        <div className="relative">
                            <button 
                                onClick={handleOpenScanModal}
                                disabled={isLoading}
                                className={`w-full flex items-center gap-5 p-5 rounded-2xl border transition-all hover:translate-x-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-x-0 ${isDark ? 'bg-[#111422] border-[#2a3154] hover:bg-emerald-500/10 hover:border-emerald-500/30' : 'bg-white border-[#e1e7f0] hover:border-emerald-500/30 shadow-sm'}`}
                                aria-label="Open handwriting scan modal"
                            >
                                <div className="p-3 bg-emerald-500/20 text-emerald-400 rounded-xl">
                                  {isHandwritingScanLoading ? <BouncingDots className="w-1.5 h-1.5 bg-current" /> : <ImageIcon size={20}/>}
                                </div>
                                <div className="text-left">
                                    <div className="font-bold text-sm">Scan Handwriting</div>
                                    <div className="text-xs text-[#64748b]">Image to NaCCA plan</div>
                                </div>
                            </button>
                        </div>
                    </div>
                    {!hasTopicForResources && (
                      <p className={`text-xs ${isDark ? 'text-[#94a3b8]' : 'text-[#64748b]'}`}>
                        Add a topic first to generate quiz and slides.
                      </p>
                    )}
                </div>
            )}
        </div>
      </div>

      {/* Global Floating Footer Actions */}
      <div className={`sticky bottom-0 z-20 shrink-0 px-6 py-5 border-t ${isDark ? 'border-[#1e243d] bg-[#080a10]' : 'border-[#e1e7f0] bg-[#f6f8fc]'}`}>
          <div className="grid grid-cols-2 gap-3 mb-3 mt-1">
                <button onClick={() => { if (!subscriptionActive) { onRequestPaywall?.(); return; } onSaveDraft(); }} disabled={isLoading} className={`w-full flex justify-center items-center gap-2 py-2.5 rounded-lg border text-xs font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed ${!subscriptionActive ? 'opacity-75' : ''} ${isDark ? 'bg-[#111422] border-[#2a3154] hover:bg-slate-700 text-[#cbd5e1]' : 'bg-white border-[#e1e7f0] hover:bg-[#e1e7f0] text-[#334155] shadow-[0_1px_2px_rgba(0,0,0,0.05)]'}`}>
                    <Save size={14}/> Save Draft {!subscriptionActive && <Lock size={10} className="text-amber-400" />}
                </button>
                <button onClick={() => { if (!subscriptionActive) { onRequestPaywall?.(); return; } onLoadDraft(); }} disabled={isLoading} className={`w-full flex justify-center items-center gap-2 py-2.5 rounded-lg border text-xs font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed ${!subscriptionActive ? 'opacity-75' : ''} ${isDark ? 'bg-[#111422] border-[#2a3154] hover:bg-slate-700 text-[#cbd5e1]' : 'bg-white border-[#e1e7f0] hover:bg-[#e1e7f0] text-[#334155] shadow-[0_1px_2px_rgba(0,0,0,0.05)]'}`}>
                    <FolderOpen size={14}/> Open Draft {!subscriptionActive && <Lock size={10} className="text-amber-400" />}
                </button>
            </div>
            
            <button onClick={handleOpenTemplateLibrary} disabled={isLoading} className={`w-full flex justify-center items-center gap-2 py-2.5 rounded-lg border text-xs font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed ${isDark ? 'bg-[#456ef4]/10 border-[#456ef4]/20 hover:bg-[#456ef4]/20 text-[#00c0f3]' : 'bg-[#456ef4]/10 border-teal-100 hover:bg-teal-100 text-teal-700 shadow-[0_1px_2px_rgba(0,0,0,0.05)]'}`}>
                <Library size={14}/> Template Library
            </button>

            {!isAppStandalone && onInstallApp && (
              <button 
                onClick={onInstallApp} 
                className={`mt-2 w-full flex justify-center items-center gap-2 py-2.5 rounded-lg border text-xs font-semibold transition-all ${isDark ? 'bg-[#00c0f3]/10 border-[#00c0f3]/30 hover:bg-[#00c0f3]/20 text-[#00c0f3]' : 'bg-emerald-50 border-emerald-200 hover:bg-emerald-100 text-emerald-700 shadow-[0_1px_2px_rgba(0,0,0,0.05)]'}`}
              >
                <Download size={14} className="animate-bounce" /> Install App to Device
              </button>
            )}

            {/* Profile Widget */}
            {user && (
              <div 
                className={`mt-4 pt-4 border-t flex items-center gap-3 cursor-pointer group transition-all rounded-xl p-2 -mx-2 ${isDark ? 'border-[#1e243d] hover:bg-[#111422]/80' : 'border-[#e1e7f0] hover:bg-[#e1e7f0]'}`}
                onClick={() => handleNavigate(AppMode.SETTINGS)}
              >
                <div className="relative flex-shrink-0">
                  <div className={`w-11 h-11 rounded-full overflow-hidden bg-[#e1e7f0] dark:bg-[#111422] border-[2px] border-[#00c0f3] flex items-center justify-center transition-transform group-hover:scale-105 shadow-sm`}>
                    {user.photoURL && !forceDefaultMascot ? (
                      <img src={user.photoURL} alt="Profile" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <img src={`https://api.navii.dev/avatar/${user.uid}-${userProfile?.mascotSeed || 0}?size=128&tileBg=auto`} alt="Mascot" className="w-full h-full object-cover" />
                    )}
                  </div>
                  {/* Online Status Indicator */}
                  <div className={`absolute bottom-0 right-0 w-3.5 h-3.5 bg-[#00c0f3] border-2 rounded-full ${isDark ? 'border-[#080a10] group-hover:border-[#111422]' : 'border-white group-hover:border-[#e1e7f0]'}`}></div>
                </div>
                
                <div className="flex-1 min-w-0 transition-opacity">
                  <p className="text-sm font-bold truncate text-[#0f172a] dark:text-[#f8fafc]">
                    {user.displayName || 'Teacher'}
                  </p>
                  <p className="text-[10px] text-[#64748b] dark:text-[#94a3b8] truncate font-medium">
                    {user.email || 'No email provided'}
                  </p>
                </div>
                
                <div className={`flex-shrink-0 transition-colors ${isDark ? 'text-[#64748b] group-hover:text-[#cbd5e1]' : 'text-[#94a3b8] group-hover:text-[#334155]'}`}>
                  <Settings size={14} />
                </div>
              </div>
            )}

            {/* reCAPTCHA Disclaimer */}
            <div className="mt-4 pt-4 text-xs text-slate-500 dark:text-slate-400 text-center border-t border-[#e1e7f0] dark:border-[#1e243d]">
              Protected by reCAPTCHA. Google <a href="https://policies.google.com/privacy" className="hover:underline font-medium" target="_blank" rel="noopener noreferrer">Privacy</a> & <a href="https://policies.google.com/terms" className="hover:underline font-medium" target="_blank" rel="noopener noreferrer">Terms</a> apply.
            </div>
        </div>


      <TemplateLibraryModal 
        isOpen={showLibrary} 
        onClose={() => setShowLibrary(false)} 
        onSelect={handleSelectTemplate} 
        isDark={isDark}
      />

      <HandwritingScanModal
        isOpen={showScanModal}
        onClose={() => setShowScanModal(false)}
        onScan={(base64Data, mimeType) => {
          onGenerateFromImage(base64Data, mimeType);
          onCloseMobile?.();
        }}
        isDark={isDark}
      />
    </aside>
  );
};
