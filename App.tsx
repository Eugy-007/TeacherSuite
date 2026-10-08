import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Sidebar } from './components/Sidebar';
const lazyRetry = function<T extends React.ComponentType<any>>(componentImport: () => Promise<{ default: T }>) {
  return React.lazy(async () => {
    const pageHasAlreadyBeenForceRefreshed = JSON.parse(
      window.sessionStorage.getItem('page-has-been-force-refreshed') || 'false'
    );

    try {
      const component = await componentImport();
      window.sessionStorage.setItem('page-has-been-force-refreshed', 'false');
      return component;
    } catch (error: any) {
      if (!pageHasAlreadyBeenForceRefreshed) {
        window.sessionStorage.setItem('page-has-been-force-refreshed', 'true');
        window.location.reload();
      }
      throw error;
    }
  });
};

const LessonDisplay = lazyRetry(() => import('./components/LessonDisplay').then(module => ({ default: module.LessonDisplay })));
const WeeklyDisplay = lazyRetry(() => import('./components/WeeklyDisplay').then(module => ({ default: module.WeeklyDisplay })));
const ResourcesDisplay = lazyRetry(() => import('./components/ResourcesDisplay').then(module => ({ default: module.ResourcesDisplay })));
const ScannedPlanDisplay = lazyRetry(() => import('./components/ScannedPlanDisplay').then(module => ({ default: module.ScannedPlanDisplay })));
import { LoginScreen } from './components/LoginScreen';
import { PaywallScreen } from './components/PaywallScreen';
import { AppLoadingScreen } from './components/AppLoadingScreen';
import { Settings } from './components/Settings';
const HistoryDisplay = lazyRetry(() => import('./components/HistoryDisplay').then(module => ({ default: module.HistoryDisplay })));
import { TimetableSetup } from './components/TimetableSetup';
const QuizResultsDisplay = lazyRetry(() => import('./components/QuizResultsDisplay').then(module => ({ default: module.QuizResultsDisplay })));
import { ActiveAssignments } from './components/ActiveAssignments';
import { 
  generateLessonPlanWithGemini, 
  generateWeeklyPlanWithGemini, 
  generateQuizWithGemini, 
  generateSlidesWithGemini,
  generateLessonPlanFromImage
} from './services/geminiService'; 

import { LessonRequest, LessonPlan, GradeLevel, Duration, AppMode, WeeklyPlan, QuizQuestion, Slide, QuizDifficulty, PredefinedTemplate, ScannedWeeklyPlan, HistoryEntry, TimetableEntry, LessonSlot, AppNotification, ActiveQuiz } from './types';
const Dashboard = lazyRetry(() => import('./components/Dashboard').then(module => ({ default: module.Dashboard })));
const TermlyPlanner = lazyRetry(() => import('./components/TermlyPlanner').then(module => ({ default: module.TermlyPlanner })));
const ExamBuilderWizard = lazyRetry(() => import('./components/ExamBuilderWizard').then(module => ({ default: module.ExamBuilderWizard })));
const ClassAnalytics = lazyRetry(() => import('./components/ClassAnalytics').then(module => ({ default: module.ClassAnalytics })));
const PublicLibrary = lazyRetry(() => import('./components/PublicLibrary').then(module => ({ default: module.PublicLibrary })));
import { InternalAdminPortal } from './components/InternalAdminPortal';
import { SchoolAdminPortal } from './components/SchoolAdminPortal';
import { ClassMessaging } from './components/ClassMessaging';
import { ChalkboardNotesModal } from './components/ChalkboardNotesModal';
import { ModuleLibrary } from './components/ModuleLibrary';
import { SchemeOfWorkModal } from './components/SchemeOfWorkModal';
import { NotificationToast } from './components/NotificationToast';
import { NotificationCenter } from './components/NotificationCenter';
import { MaintenanceScreen } from './components/MaintenanceScreen';
import { themes, ThemeColors, isDarkTheme } from './themes';
import { Menu, X, AlertCircle, Search, Info, CheckCircle2, AlertTriangle, Bell, Palette, Shield, PanelLeftClose, PanelLeftOpen, Pin, PinOff, LayoutDashboard, FileText, Calendar, GraduationCap, Sparkles } from 'lucide-react';
import { AppIconMark } from './components/AppIcon';
import { BouncingDots } from './components/ui/bouncing-dots';
import { SuspensePageSkeleton } from './components/ui/skeleton';
import { ErrorBoundary } from './components/ErrorBoundary';
import { useAppControl } from './hooks/useAppControl';
import { FeatureGate } from './components/ui/FeatureGate';

import { auth, db, getSharedPlan, handleFirestoreError, OperationType, remoteConfig, messaging, requestFCMToken } from './services/firebase';
import { onMessage } from "firebase/messaging";
import { onAuthStateChanged, User, getRedirectResult, signOut } from 'firebase/auth';
import { initPresence, updatePresenceContext, disconnectPresence } from './services/presenceService';
import { subscribeToNotifications, markAsRead, markAllAsRead, deleteNotification, createNotification } from './services/notificationService';
import { fetchAndActivate, getString, getBoolean, getNumber } from 'firebase/remote-config';
import { doc, setDoc, getDoc, collection, getDocs, deleteDoc, query, where, onSnapshot } from 'firebase/firestore';
import LZString from 'lz-string';

const isSubjectMatch = (subA: string, subB: string) => {
  const a = subA.toLowerCase();
  const b = subB.toLowerCase();
  if (a.includes(b) || b.includes(a)) return true;
  if (a.includes('math') && b.includes('math')) return true;
  if (a.includes('sci') && b.includes('sci')) return true;
  if (a.includes('eng') && b.includes('eng')) return true;
  return false;
};

const getBaseGrade = (grade: string) => {
  const match = grade.match(/^(JHS\s*\d|KG\s*\d|Primary\s*\d|P\s*\d|Grade\s*\d|G\s*\d)/i);
  return match ? match[1].toLowerCase().replace(/\s+/g, '') : grade.toLowerCase().replace(/\s+/g, '');
};

const parseFirestoreError = (err: any): string => {
  try {
    const parsed = typeof err.message === 'string' ? JSON.parse(err.message) : err;
    if (parsed.error && parsed.error.includes("Missing or insufficient permissions")) {
      return "Permission denied. You may not have access to save or view these settings.";
    }
    return parsed.error || "An unexpected database error occurred.";
  } catch {
    return err?.message || "An unexpected error occurred.";
  }
};

const ErrorBanner: React.FC<{ error: string, onDismiss: () => void }> = ({ error, onDismiss }) => (
  <div className="fixed top-4 left-1/2 -translate-x-1/2 bg-red-500 text-white px-6 py-3 rounded-full shadow-2xl z-50 flex items-center gap-4 animate-scale-in">
    <span className="text-sm font-semibold">{error}</span>
    <button onClick={onDismiss} className="p-1 hover:bg-red-600 rounded-full transition-colors"><X size={16} /></button>
  </div>
);

const TAB_LABELS: Record<AppMode, { title: string; subtitle: string }> = {
  [AppMode.DASHBOARD]: { title: 'Weekly Overview', subtitle: 'Plan your week, view scheduled lessons, and prepare teaching resources.' },
  [AppMode.PLANNER]: { title: 'Create a Lesson', subtitle: 'Build a complete NaCCA lesson plan and lesson notes.' },
  [AppMode.EXAM_BUILDER]: { title: 'Build an Assessment', subtitle: 'Create Section A & B examination papers aligned to NaCCA.' },
  [AppMode.WEEKLY]: { title: 'Plan Your Week', subtitle: 'Map your week with aligned lesson outcomes.' },
  [AppMode.RESOURCES]: { title: 'Quizzes & Slides', subtitle: 'Create quizzes and presentation slides from your topic.' },
  [AppMode.SCANNED_PLAN]: { title: 'Scan Handwritten Notes', subtitle: 'Turn handwritten plans into editable lessons.' },
  [AppMode.HISTORY]: { title: 'Recent Resources', subtitle: 'Reopen or reuse your previously created lesson plans.' },
  [AppMode.SETTINGS]: { title: 'Settings', subtitle: 'Manage profile and classroom preferences.' },
  [AppMode.TIMETABLE]: {
    title: "Your Timetable",
    subtitle: "Manage your weekly class schedule"
  },
  [AppMode.TERMLY]: {
    title: "Scheme of Learning",
    subtitle: "12-week termly GES curriculum pacing tables"
  },
  [AppMode.QUIZ_RESULT]: {
    title: "Quiz Result",
    subtitle: "View detailed results of a completed quiz"
  },
  [AppMode.CLASS_ANALYTICS]: {
    title: "Class Analytics",
    subtitle: "View student performance insights"
  },
  [AppMode.PUBLIC_LIBRARY]: {
    title: "Public Library",
    subtitle: "Discover community plans"
  },
  [AppMode.ACTIVE_ASSIGNMENTS]: {
    title: 'Active Homework',
    subtitle: 'Manage your active student-paced assignments.'
  },
  [AppMode.CLASS_MESSAGING]: {
    title: 'Class Messaging',
    subtitle: 'Send direct messages and content to students.'
  },
  [AppMode.MODULE_LIBRARY]: {
    title: "Interactive Modules",
    subtitle: "Manage and assign your generated modules"
  },
  [AppMode.STUDENT_MANAGEMENT]: {
    title: "Student Management",
    subtitle: "Create classes, manage students, and assign assignments."
  },
  [AppMode.BEHAVIOUR_TRACKER]: {
    title: "Learner Behaviour & Observation Tracker",
    subtitle: "Daily classroom observations, pastoral logs, and incident escalation."
  }
};

import { StudentPortal } from './components/StudentPortal';
import { StudentManagement } from './components/StudentManagement';
import { LearnerBehaviourTracker } from './components/LearnerBehaviourTracker';

const App: React.FC = () => {
  if (window.location.pathname === '/join' || window.location.pathname === '/student') {
    return <StudentPortal />;
  }

  const { config: appControl, isMaintenanceActive } = useAppControl();

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [subscriptionActive, setSubscriptionActive] = useState(false);
  const [subscriptionExpired, setSubscriptionExpired] = useState(false);
  const [subscriptionExpiryDate, setSubscriptionExpiryDate] = useState<Date | null>(null);
  const [userProfile, setUserProfile] = useState<{
    schoolName?: string;
    school_id?: string;
    assignedClass?: string;
    mascotSeed?: number;
    isAdmin?: boolean;
    isHeadteacher?: boolean;
    fcmToken?: string;
    fcmTokenUpdatedAt?: any;
    defaultGrade?: string;
    defaultSubject?: string;
    curriculumStandard?: string;
    defaultDuration?: string;
    defaultTerm?: string;
    academicYear?: string;
    classSize?: string;
    defaultDays?: string[];
    availableTLMs?: string[];
    aiTone?: string;
    pedagogyFramework?: string;
    cognitiveRigor?: string;
    autoDifferentiate?: boolean;
    enableTeacherScriptDialogue?: boolean;
    enableMisconceptionsAlert?: boolean;
    enableCompetenciesTagging?: boolean;
    selectedCompetencies?: string[];
  }>({});
  const [schoolFullData, setSchoolFullData] = useState<{ name?: string; logoUrl?: string; schoolMotto?: string; headteacherName?: string; headteacherTitle?: string } | undefined>(undefined);
  const [showPaywallModal, setShowPaywallModal] = useState(false);

  // Admin / Remote Config controls
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [globalAnnouncement, setGlobalAnnouncement] = useState("");
  const [globalAnnouncementType, setGlobalAnnouncementType] = useState<'info' | 'alert' | 'success'>('info');
  const [globalAnnouncementTarget, setGlobalAnnouncementTarget] = useState<'all' | 'free' | 'pro'>('all');
  const [announcementDismissed, setAnnouncementDismissed] = useState(false);
  const [customSystemPrompt, setCustomSystemPrompt] = useState("");
  const [customModel, setCustomModel] = useState("");
  const [forceDefaultMascot, setForceDefaultMascot] = useState(false);

  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<any>(null);
  const [isAppStandalone, setIsAppStandalone] = useState(false);

  useEffect(() => {
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone;
    setIsAppStandalone(!!isStandalone);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  }, []);

  const handleTeacherInstallApp = async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      if (choice?.outcome === 'accepted') {
        setNotification("TeacherSuite installation started!");
      }
      setDeferredInstallPrompt(null);
    } else {
      const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
      if (isIOS) {
        setNotification("To install on iOS: Tap Share -> Add to Home Screen.");
      } else {
        setNotification("To install: Click the 'Install App' icon in your address bar (top right).");
      }
    }
  };

  const [activeTab, setActiveTab] = useState<AppMode>(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const pin = urlParams.get('pin');
      if (pin) {
        try {
          localStorage.setItem('teachersuite_active_quiz_pin', pin.toUpperCase());
        } catch (e) {}
      }
      const tab = urlParams.get('tab') as AppMode;
      if (tab && Object.values(AppMode).includes(tab)) {
        return tab;
      }
    }
    try {
      if (localStorage.getItem('teachersuite_active_quiz_pin')) {
        return AppMode.RESOURCES;
      }
    } catch (e) {
      // ignore
    }
    return AppMode.DASHBOARD;
  });
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [desktopSidebarPinned, setDesktopSidebarPinned] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('teacherSuite_sidebar_pinned');
      return saved !== null ? saved === 'true' : true;
    } catch {
      return true;
    }
  });
  const [desktopSidebarCollapsed, setDesktopSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('teacherSuite_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const handleStorageChange = () => {
      try {
        const savedPinned = localStorage.getItem('teacherSuite_sidebar_pinned');
        if (savedPinned !== null) setDesktopSidebarPinned(savedPinned === 'true');
        const savedCollapsed = localStorage.getItem('teacherSuite_sidebar_collapsed');
        if (savedCollapsed !== null) setDesktopSidebarCollapsed(savedCollapsed === 'true');
      } catch (e) {
        // ignore
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  const [currentTheme, setCurrentTheme] = useState<ThemeColors>(() => {
    try {
      const savedThemeId = localStorage.getItem('teacherSuite_theme');
      return (savedThemeId && themes[savedThemeId]) ? themes[savedThemeId] : themes.dark;
    } catch (e) {
      return themes.dark;
    }
  }); 

  useEffect(() => {
    try {
      localStorage.setItem('teacherSuite_theme', currentTheme.id);
      const isDark = isDarkTheme(currentTheme.id);
      if (isDark) {
        document.documentElement.classList.add('dark');
        document.body.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
        document.body.classList.remove('dark');
      }
      const widget = document.querySelector('gen-search-widget');
      if (widget) {
        widget.setAttribute('theme', isDark ? 'dark' : 'light');
      }
    } catch (e) {
      console.error("Failed to save theme to localStorage", e);
    }
  }, [currentTheme]);

  const [topic, setTopic] = useState("Living and Non-Living Things");
  const [grade, setGrade] = useState<string>(GradeLevel.G4);
  const [subject, setSubject] = useState("Science");
  const [duration, setDuration] = useState<string>(Duration.MIN_60);
  const [standard, setStandard] = useState("NaCCA GES Curriculum");
  const [diffProfile, setDiffProfile] = useState("");
  const [assessmentFocus, setAssessmentFocus] = useState("");
  const [quizDifficulty, setQuizDifficulty] = useState<QuizDifficulty>("Mixed");
  const [quizQuestionCount, setQuizQuestionCount] = useState<number>(5);
  const [selectedDays, setSelectedDays] = useState<string[]>(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']);

  const [lessonPlan, setLessonPlan] = useState<LessonPlan | null>(null);
  const [weeklyPlan, setWeeklyPlan] = useState<WeeklyPlan | null>(null);
  const [scannedPlan, setScannedPlan] = useState<ScannedWeeklyPlan | null>(null);
  const [quizResultView, setQuizResultView] = useState<any>(null);
  const [quiz, setQuiz] = useState<QuizQuestion[] | null>(null);
  const [slides, setSlides] = useState<Slide[] | null>(null);
  
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
  const [lessons, setLessons] = useState<LessonSlot[]>([]);
  const [currentSlotId, setCurrentSlotId] = useState<string | null>(null);
  const [showTimetableSetup, setShowTimetableSetup] = useState(false);
  const [timetableInitialPreset, setTimetableInitialPreset] = useState<'primary' | 'jhs' | null>(null);
  const [currentHistoryEntryId, setCurrentHistoryEntryId] = useState<string | null>(null);
  const [liveAssignments, setLiveAssignments] = useState<ActiveQuiz[]>([]);
  const [showSchoolAdminPortal, setShowSchoolAdminPortal] = useState(false);
  const [adminPortalInitialTab, setAdminPortalInitialTab] = useState<'overview' | 'roster' | 'vetting' | 'pacing' | 'broadcast' | 'analytics' | 'branding' | 'behaviour'>('overview');
  const [adminPortalIncidentId, setAdminPortalIncidentId] = useState<string | null>(null);
  const [adminPortalHighlightPlanId, setAdminPortalHighlightPlanId] = useState<string | null>(null);
  const [behaviourHighlightStudentId, setBehaviourHighlightStudentId] = useState<string | null>(null);
  const [behaviourHighlightIncidentId, setBehaviourHighlightIncidentId] = useState<string | null>(null);
  const [isHeadteacherUser, setIsHeadteacherUser] = useState(false);
  const [revisionContext, setRevisionContext] = useState<{ feedback: string; planId: string; vettedBy?: string } | null>(null);
  
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [notification, setNotification] = useState<string | null>(null);

  const [isNotificationCenterOpen, setIsNotificationCenterOpen] = useState(false);
  const [activePushToast, setActivePushToast] = useState<{ title: string; message: string; actionType?: string; link?: string } | null>(null);
  const [isThemeMenuOpen, setIsThemeMenuOpen] = useState(false);
  const [isCurriculumSearchOpen, setIsCurriculumSearchOpen] = useState(false);
  const [showChalkboardModal, setShowChalkboardModal] = useState(false);
  const [chalkboardContext, setChalkboardContext] = useState<{ topic?: string; grade?: string; subject?: string } | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const prevNotifCountRef = useRef<number>(-1);
  const handleOpenRevisionFromNotificationRef = useRef<(notif: any) => Promise<void>>(() => Promise.resolve());
  const themeMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickAway = (e: MouseEvent | TouchEvent) => {
      if (isThemeMenuOpen && themeMenuRef.current && !themeMenuRef.current.contains(e.target as Node)) {
        setIsThemeMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickAway);
    document.addEventListener('touchstart', handleClickAway);
    return () => {
      document.removeEventListener('mousedown', handleClickAway);
      document.removeEventListener('touchstart', handleClickAway);
    };
  }, [isThemeMenuOpen]);

  // Deep-link router for push notifications and in-app alerts
  const handleDeepLink = useCallback((urlOrPath: string) => {
    if (!urlOrPath) return;
    try {
      let queryString = '';
      if (urlOrPath.includes('?')) {
        queryString = urlOrPath.split('?')[1];
      } else if (urlOrPath.startsWith('?') || urlOrPath.includes('=')) {
        queryString = urlOrPath.replace(/^\?/, '');
      }
      const params = new URLSearchParams(queryString);
      const portal = params.get('portal');
      const tab = params.get('tab');
      const incidentId = params.get('incidentId');
      const studentId = params.get('studentId');
      const planId = params.get('planId') || params.get('submittedPlanId') || params.get('revisionPlanId');
      const historyId = params.get('historyId');
      const mode = params.get('mode');

      if (portal === 'admin' || urlOrPath.includes('HEADTEACHER_PORTAL') || tab === 'behaviour' || tab === 'vetting') {
        const targetTab = tab === 'vetting' ? 'vetting' : (tab as any) || (portal === 'admin' ? 'overview' : 'behaviour');
        setAdminPortalInitialTab(targetTab);
        setAdminPortalIncidentId(incidentId || null);
        setAdminPortalHighlightPlanId(planId || null);
        setShowSchoolAdminPortal(true);
        return;
      }

      // Teacher revision requested deep-link
      if ((mode === 'planner' || tab === 'planner') && (planId || historyId || urlOrPath.includes('submittedPlanId') || urlOrPath.includes('revisionPlanId'))) {
        handleOpenRevisionFromNotificationRef.current({
          link: urlOrPath,
          planId: planId || undefined,
          historyId: historyId || undefined,
        });
        return;
      }

      if (tab === 'behaviour_tracker' || urlOrPath.includes('BEHAVIOUR_TRACKER')) {
        setBehaviourHighlightStudentId(studentId || null);
        setBehaviourHighlightIncidentId(incidentId || null);
        setActiveTab(AppMode.BEHAVIOUR_TRACKER);
        return;
      }

      // Check if tab matches an AppMode
      if (tab && Object.values(AppMode).includes(tab as any)) {
        setActiveTab(tab as any);
      }
    } catch (err) {
      console.warn('Error handling deep link:', err);
    }
  }, []);

  // Listen for service worker deep-link navigation messages
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    const handleSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'DEEP_LINK_NAVIGATE' && event.data?.url) {
        handleDeepLink(event.data.url);
      }
    };
    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handleSwMessage);
    };
  }, [handleDeepLink]);

  // Handle URL query parameters on initial page load
  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.search) {
      handleDeepLink(window.location.search);
    }
  }, [handleDeepLink]);

  useEffect(() => {
    if (user) {
      const unsubscribe = subscribeToNotifications(user.uid, (newNotifs) => {
        // If unread notifications count increased after initial load
        if (prevNotifCountRef.current !== -1 && newNotifs.length > prevNotifCountRef.current) {
          const newest = newNotifs[0]; // Newest incoming notification
          if (newest && !newest.read) {
            // Trigger in-app glassmorphic toast banner
            setActivePushToast({
              title: newest.title || '📄 GES NaCCA Lesson Plan Alert',
              message: newest.message,
              actionType: newest.actionType,
              link: newest.link,
            });

            // 1. Dispatch Web Push System Notification (Desktop & Mobile tray alert)
            if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
              try {
                const sysNotif = new Notification(newest.title || '📄 GES NaCCA Lesson Plan Alert', {
                  body: newest.message,
                  icon: '/icon-192.png',
                  badge: '/icon-192.png',
                  tag: newest.id,
                });
                sysNotif.onclick = () => {
                  window.focus();
                  if (newest.link) {
                    handleDeepLink(newest.link);
                  } else if (newest.actionType === 'plan_submitted') {
                    setShowSchoolAdminPortal(true);
                  }
                };
              } catch (err) {
                console.warn('Web push notification dispatch error:', err);
              }
            }

            // 2. Play audio notification chime (Network audio with Web Audio API fallback for 100% offline support)
            const playChime = () => {
              try {
                const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
                audio.volume = 0.5;
                audio.play().catch(() => {
                  // Fallback to synthetic Web Audio chime
                  const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
                  const osc = ctx.createOscillator();
                  const gain = ctx.createGain();
                  osc.type = 'sine';
                  osc.frequency.setValueAtTime(587.33, ctx.currentTime);
                  osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15);
                  gain.gain.setValueAtTime(0.3, ctx.currentTime);
                  gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
                  osc.connect(gain);
                  gain.connect(ctx.destination);
                  osc.start();
                  osc.stop(ctx.currentTime + 0.3);
                });
              } catch (_) {}
            };
            playChime();
          }
        }

        prevNotifCountRef.current = newNotifs.length;
        setNotifications(newNotifs);
      });

      return () => {
        prevNotifCountRef.current = -1;
        unsubscribe();
      };
    } else {
      setNotifications([]);
      prevNotifCountRef.current = -1;
    }
  }, [user]);

  // Global Cmd+K / Ctrl+K shortcut to trigger Vertex AI Curriculum Search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const searchBtn = document.getElementById('globalSearchTrigger');
        if (searchBtn) {
          searchBtn.click();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (user) {
      const q = query(collection(db, 'active_quizzes'), where('teacherId', '==', user.uid));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const quizzes = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ActiveQuiz));
        setLiveAssignments(quizzes);
      });
      return () => unsubscribe();
    } else {
      setLiveAssignments([]);
    }
  }, [user]);


  const showNotification = (message: string) => {
    setNotification(message);
  };

  useEffect(() => {
    if (!notification) return;
    const timer = window.setTimeout(() => setNotification(null), 3600);
    return () => window.clearTimeout(timer);
  }, [notification]);

  useEffect(() => {
    if (messaging) {
      const unsubscribe = onMessage(messaging, (payload) => {
        console.log('Message received in foreground.', payload);
        if (payload.notification) {
           showNotification(`${payload.notification.title}: ${payload.notification.body}`);
        } else if (payload.data?.actionType) {
           showNotification(`Custom action triggered: ${payload.data.actionType}`);
        }
        
        // Also add it to our persistent store if it's a new push notification and user is logged in
        // Avoid saving if the backend already saved it (e.g. from a broadcast)
        if (user && payload.notification && payload.data?.preventClientSave !== "true") {
          createNotification(user.uid, {
            title: payload.notification.title || 'New Notification',
            message: payload.notification.body || '',
            link: payload.data?.link,
            actionType: payload.data?.actionType
          });
        }
      });
      return () => unsubscribe();
    }
  }, [user]);


  // Check for shared link on mount
  // Load shared plan data on mount (but do NOT auto-authenticate — user must sign in)
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const shareId = urlParams.get('share');
    const compressedData = urlParams.get('p');
    
    if (compressedData) {
      try {
        setIsLoading(true);
        setLoadingStatus("Decompressing shared lesson...");
        const decompressed = LZString.decompressFromEncodedURIComponent(compressedData);
        if (decompressed) {
          const plan = JSON.parse(decompressed) as LessonPlan;
          setLessonPlan(plan);
          setTopic(plan.topic);
          setGrade(plan.gradeLevel);
          setSubject(plan.subject);
          setDuration(plan.duration);
          // User must still sign in to view the app
        } else {
          setError("Failed to decompress shared data.");
        }
      } catch (err) {
        console.error("Decompression error:", err);
        setError("Invalid shared data link.");
      } finally {
        setIsLoading(false);
      }
    } else if (shareId) {
      setIsLoading(true);
      setLoadingStatus("Retrieving shared lesson...");
      getSharedPlan(shareId).then(plan => {
        if (plan) {
          setLessonPlan(plan);
          setTopic(plan.topic);
          setGrade(plan.gradeLevel);
          setSubject(plan.subject);
          setDuration(plan.duration);
          // User must still sign in to view the app
        } else {
          setError("Shared lesson plan not found or has been removed.");
        }
      }).catch(err => {
        console.error(err);
        setError("Failed to load shared lesson.");
      }).finally(() => {
        setIsLoading(false);
      });
    }

    // Load local history on mount
    try {
      const saved = localStorage.getItem('teacherSuite_history');
      if (saved) {
        const parsed = JSON.parse(saved) as HistoryEntry[];
        setHistory(parsed.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
      }
    } catch (e) {
      console.error("Failed to load history", e);
    }

    if (remoteConfig) {
      const rc = remoteConfig;
      fetchAndActivate(rc).then(() => {
        setMaintenanceMode(getBoolean(rc, 'maintenance_mode'));
        const rawAnn = getString(rc, 'global_announcement');
        // Support both legacy plain text and new JSON format: {"message":"...","type":"info|alert|success", "target":"all|free|pro"}
        try {
          const parsed = JSON.parse(rawAnn);
          if (parsed && parsed.message !== undefined) {
            setGlobalAnnouncement(parsed.message);
            setGlobalAnnouncementType(parsed.type || 'info');
            setGlobalAnnouncementTarget(parsed.target || 'all');
          } else {
            setGlobalAnnouncement(rawAnn);
            setGlobalAnnouncementTarget('all');
          }
        } catch {
          setGlobalAnnouncement(rawAnn);
          setGlobalAnnouncementTarget('all');
        }
        setAnnouncementDismissed(false);
        const isAbTestActive = getBoolean(rc, 'prompt_ab_test_active');
        const promptA = getString(rc, 'ai_system_prompt');
        const promptB = getString(rc, 'ai_system_prompt_variant_b');
        
        if (isAbTestActive && promptB) {
          const useVariantB = Math.random() > 0.5;
          setCustomSystemPrompt(useVariantB ? promptB : promptA);
        } else {
          setCustomSystemPrompt(promptA);
        }
        
        setCustomModel(getString(rc, 'ai_model'));
        setForceDefaultMascot(getBoolean(rc, 'force_default_mascot'));
      }).catch(console.error);
    }
  }, []);
  
  // Update presence context when tab changes
  useEffect(() => {
    if (isAuthenticated) {
      updatePresenceContext(activeTab);
    }
  }, [activeTab, isAuthenticated]);

  // Authentication is driven solely by Firebase auth state — no localStorage bypass
  useEffect(() => {
    if (auth) {
        getRedirectResult(auth).catch((err) => console.error("Redirect Error:", err));
        const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
            if (firebaseUser) {
                if (firebaseUser.email?.endsWith('@student.local')) {
                    window.location.href = '/student';
                    return;
                }
                initPresence(firebaseUser);
                if (db) {
                    try {
                        const userDocRef = doc(db, "users", firebaseUser.uid);
                        const userSnap = await getDoc(userDocRef);
                        if (userSnap.exists()) {
                            const data = userSnap.data();
                            if (data.themeId && themes[data.themeId]) {
                                setCurrentTheme(themes[data.themeId]);
                            } else {
                                setCurrentTheme(themes.dark);
                            }
                             const adminDocRef = doc(db, "admins", firebaseUser.uid);
                             const adminSnap = await getDoc(adminDocRef);
                             const isAdminUser = adminSnap.exists() && adminSnap.data()?.isDev === true;

                             // Explicit role check on user doc
                             const hasHeadteacherRole = (
                               data.isHeadteacher === true ||
                               data.role === 'headteacher' ||
                               (data.role === 'admin' && data.school_role !== 'teacher')
                             );

                             let headteacherVerified = Boolean(isAdminUser || hasHeadteacherRole);

                             // Fetch full school document for PDF branding & admin email verification
                             const schoolId = data.school_id;
                             if (schoolId && db) {
                               try {
                                 const schoolSnap = await getDoc(doc(db, 'schools', schoolId));
                                 if (schoolSnap.exists()) {
                                   const sd = schoolSnap.data();
                                   const userEmailLower = firebaseUser.email?.toLowerCase().trim();
                                   const adminEmailLower = sd.adminEmail?.toLowerCase().trim();
                                   
                                   const isOfficialSchoolAdmin = (adminEmailLower && userEmailLower && adminEmailLower === userEmailLower) || 
                                                                 (sd.adminUid && sd.adminUid === firebaseUser.uid);

                                   if (isOfficialSchoolAdmin) {
                                     headteacherVerified = true;
                                   } else {
                                     // User belongs to a school as a teacher. Unless they are system dev or explicit headteacher role, restrict access!
                                     if (!isAdminUser && !hasHeadteacherRole) {
                                       headteacherVerified = false;
                                     }
                                   }

                                   setSchoolFullData({
                                     name: sd.name || sd.schoolName || '',
                                     logoUrl: sd.logoUrl || '',
                                     schoolMotto: sd.schoolMotto || '',
                                     headteacherName: sd.headteacherName || '',
                                     headteacherTitle: sd.headteacherTitle || 'Headteacher & Director of Studies'
                                   });
                                 }
                               } catch (schoolErr) {
                                 console.warn('[DEBUG] Could not fetch school doc:', schoolErr);
                               }
                             } else if (!schoolId && firebaseUser.email) {
                               // Headteacher: check if user is adminEmail of any school
                               try {
                                 const userEmailLower = firebaseUser.email.toLowerCase().trim();
                                 const qSch = query(collection(db!, 'schools'), where('adminEmail', '==', userEmailLower));
                                 const schSnap = await getDocs(qSch);
                                 if (!schSnap.empty) {
                                   headteacherVerified = true;
                                   const sd = schSnap.docs[0].data();
                                   setSchoolFullData({
                                     name: sd.name || sd.schoolName || '',
                                     logoUrl: sd.logoUrl || '',
                                     schoolMotto: sd.schoolMotto || '',
                                     headteacherName: sd.headteacherName || '',
                                     headteacherTitle: sd.headteacherTitle || 'Headteacher & Director of Studies'
                                   });
                                 } else {
                                   if (!isAdminUser && !hasHeadteacherRole) {
                                     headteacherVerified = false;
                                   }
                                 }
                               } catch (schoolErr) {
                                 console.warn('[DEBUG] Could not fetch school by adminEmail:', schoolErr);
                               }
                             }

                             setUserProfile({
                                 schoolName: data.schoolName || '',
                                 school_id: data.school_id || '',
                                 assignedClass: data.assignedClass || '',
                                 mascotSeed: data.mascotSeed || 0,
                                 isAdmin: isAdminUser,
                                 isHeadteacher: headteacherVerified,
                                 fcmToken: data.fcmToken,
                                 defaultGrade: data.defaultGrade,
                                 defaultSubject: data.defaultSubject,
                                 curriculumStandard: data.curriculumStandard,
                                 defaultDuration: data.defaultDuration,
                                 defaultTerm: data.defaultTerm,
                                 academicYear: data.academicYear,
                                 classSize: data.classSize,
                                 defaultDays: data.defaultDays,
                                 availableTLMs: data.availableTLMs,
                                 aiTone: data.aiTone,
                                 pedagogyFramework: data.pedagogyFramework,
                                 cognitiveRigor: data.cognitiveRigor,
                                 autoDifferentiate: data.autoDifferentiate,
                                 enableTeacherScriptDialogue: data.enableTeacherScriptDialogue,
                                 enableMisconceptionsAlert: data.enableMisconceptionsAlert,
                                 enableCompetenciesTagging: data.enableCompetenciesTagging,
                                 selectedCompetencies: data.selectedCompetencies
                             });
                             console.log("[SECURITY RBAC] Email:", firebaseUser.email, "isHeadteacherUser:", headteacherVerified);

                             setIsHeadteacherUser(headteacherVerified);
                            
                            // Check Ban Status
                            if (data.isBanned) {
                              auth.signOut();
                              setError("Your account has been suspended. Please contact support.");
                              return;
                            }

                            // Check subscription status
                            if (data.expiry_date) {
                                const expiry = new Date(data.expiry_date);
                                setSubscriptionExpiryDate(expiry);
                                if (expiry > new Date()) {
                                    setSubscriptionActive(true);
                                    setSubscriptionExpired(false);
                                } else {
                                    setSubscriptionActive(false);
                                    setSubscriptionExpired(true);
                                }
                            } else {
                                // No subscription record — new user
                                setSubscriptionActive(false);
                                setSubscriptionExpired(false);
                            }

                            // Fetch cloud history
                            try {
                                const historyRef = collection(db, "users", firebaseUser.uid, "history");
                                const historySnap = await getDocs(historyRef);
                                const cloudHistory: HistoryEntry[] = [];
                                historySnap.forEach(doc => {
                                    cloudHistory.push(doc.data() as HistoryEntry);
                                });
                                
                                const saved = localStorage.getItem('teacherSuite_history');
                                const localHistory = saved ? JSON.parse(saved) as HistoryEntry[] : [];
                                const hasSynced = localStorage.getItem('teacherSuite_history_synced') === 'true';

                                if (cloudHistory.length > 0) {
                                    // Cloud is source of truth. Do not merge local items up, which resurrects deleted items.
                                    const sorted = cloudHistory.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
                                    setHistory(sorted);
                                    localStorage.setItem('teacherSuite_history', JSON.stringify(sorted));
                                    localStorage.setItem('teacherSuite_history_synced', 'true');
                                } else if (localHistory.length > 0 && !hasSynced) {
                                    // First login with local history: sync local anonymous history to cloud
                                    localHistory.forEach(localItem => {
                                        setDoc(doc(db, "users", firebaseUser.uid, "history", localItem.id), localItem).catch(console.error);
                                    });
                                    const sorted = localHistory.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
                                    setHistory(sorted);
                                    localStorage.setItem('teacherSuite_history_synced', 'true');
                                } else {
                                    // Cloud is empty, and either we have no local history or we already synced it before (meaning they deleted everything)
                                    setHistory([]);
                                    localStorage.setItem('teacherSuite_history', JSON.stringify([]));
                                    localStorage.setItem('teacherSuite_history_synced', 'true');
                                }
                            } catch (historyErr) {
                                console.error("Error fetching cloud history:", historyErr);
                            }

                            // Fetch cloud timetable
                            try {
                                const timetableRef = collection(db, "users", firebaseUser.uid, "timetable");
                                const timetableSnap = await getDocs(timetableRef);
                                const cloudTimetable: TimetableEntry[] = [];
                                timetableSnap.forEach(doc => {
                                    cloudTimetable.push(doc.data() as TimetableEntry);
                                });
                                setTimetable(cloudTimetable);
                            } catch (timetableErr) {
                                console.error("Error fetching cloud timetable:", timetableErr);
                            }

                            // Fetch cloud lessons (placeholder slots)
                            try {
                                const lessonsRef = collection(db, "users", firebaseUser.uid, "lessons");
                                const lessonsSnap = await getDocs(lessonsRef);
                                const cloudLessons: LessonSlot[] = [];
                                lessonsSnap.forEach(doc => {
                                    cloudLessons.push(doc.data() as LessonSlot);
                                });
                                setLessons(cloudLessons);
                            } catch (lessonsErr) {
                                console.error("Error fetching cloud lessons:", lessonsErr);
                            }

                        } else {
                            setCurrentTheme(themes.dark);
                            // No user doc yet — new user, no subscription
                            setSubscriptionActive(false);
                            setSubscriptionExpired(false);
                        }
                    } catch (e: any) {
                        console.error("Error fetching settings:", e);
                        // On error, default to no subscription
                        setSubscriptionActive(false);
                        setSubscriptionExpired(false);
                        try {
                            handleFirestoreError(e, OperationType.GET, `users/${firebaseUser.uid}`);
                        } catch (err: any) {
                            setError(parseFirestoreError(err));
                        }
                    }
                }
                // Set user AFTER the DB fetch completes to prevent race conditions with theme saving
                setUser(firebaseUser);
                setIsAuthenticated(true);
            } else {
                setUser(null);
                setUserProfile({});
                setIsHeadteacherUser(false);
                setIsAuthenticated(false);
                setSubscriptionActive(false);
                setSubscriptionExpired(false);
            }
            setAuthChecked(true);
        });
        return () => unsubscribe();
    } else {
        // No Firebase auth available — stay locked on login screen
        setAuthChecked(true);
    }
  }, []);
  
  useEffect(() => {
    localStorage.setItem('teacherSuite_theme', currentTheme.id);
    const isDark = isDarkTheme(currentTheme.id);
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    document.body.className = `${currentTheme.bgBody} ${currentTheme.textBody} transition-colors duration-300`;

    if (user && db) {
        const saveThemeToCloud = async () => {
            try {
                await setDoc(doc(db, "users", user.uid), {
                    email: user.email,
                    themeId: currentTheme.id,
                    lastActive: new Date().toISOString()
                }, { merge: true });
            } catch (e: any) {
                console.error("Failed to save theme:", e);
                try {
                    handleFirestoreError(e, OperationType.WRITE, `users/${user.uid}`);
                } catch (err: any) {
                    setError(parseFirestoreError(err));
                }
            }
        };
        saveThemeToCloud();
    }
  }, [currentTheme, user]);

  // Fallback for Paystack Mobile Money redirect flow
  useEffect(() => {
    if (user && db) {
      const urlParams = new URLSearchParams(window.location.search);
      const reference = urlParams.get('reference') || urlParams.get('trxref');
      
      if (reference) {
        const handleRedirectSuccess = async () => {
          try {
            const now = new Date();
            const expiryDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000); // +30 days
            
            await setDoc(doc(db, 'users', user.uid), {
              subscription_status: true,
              last_payment_date: now.toISOString(),
              expiry_date: expiryDate.toISOString(),
              paystack_reference: reference,
              lastActive: now.toISOString(),
            }, { merge: true });
            
            setSubscriptionActive(true);
            setSubscriptionExpired(false);
            setSubscriptionExpiryDate(expiryDate);
            
            // Clean up URL
            urlParams.delete('reference');
            urlParams.delete('trxref');
            const newUrl = window.location.pathname + (urlParams.toString() ? '?' + urlParams.toString() : '');
            window.history.replaceState({}, document.title, newUrl);
            
            showNotification("Payment verified successfully!");
          } catch (e) {
            console.error("Failed to verify redirect payment:", e);
          }
        };
        handleRedirectSuccess();
      }
    }
  }, [user]);

  const handleSaveDraft = () => {
    const draft = {
      topic,
      grade,
      subject,
      duration,
      standard,
      diffProfile,
      assessmentFocus,
      quizDifficulty,
      selectedDays,
      lessonPlan,
      weeklyPlan,
      scannedPlan,
      quiz,
      slides,
      activeTab
    };
    try {
      localStorage.setItem('teacherSuite_draft', JSON.stringify(draft));
      showNotification("Draft saved on this device.");
    } catch (e) {
      console.error("Failed to save draft:", e);
      setError("Failed to save draft. Local storage might be full.");
    }
  };

  const handleLoadDraft = () => {
    try {
      const saved = localStorage.getItem('teacherSuite_draft');
      if (saved) {
        const draft = JSON.parse(saved);
        setTopic(draft.topic || "");
        setGrade(draft.grade || GradeLevel.G4);
        setSubject(draft.subject || "");
        setDuration(draft.duration || Duration.MIN_60);
        setStandard(draft.standard || "");
        setDiffProfile(draft.diffProfile || "");
        setAssessmentFocus(draft.assessmentFocus || "");
        setQuizDifficulty(draft.quizDifficulty || "Mixed");
        setSelectedDays(draft.selectedDays || []);
        setLessonPlan(draft.lessonPlan || null);
        setWeeklyPlan(draft.weeklyPlan || null);
        setScannedPlan(draft.scannedPlan || null);
        setQuiz(draft.quiz || null);
        setSlides(draft.slides || null);
        if (draft.activeTab) setActiveTab(draft.activeTab);
        showNotification("Draft loaded.");
      } else {
        showNotification("No saved draft found.");
      }
    } catch (e) {
      console.error("Failed to load draft:", e);
      setError("Failed to load draft.");
    }
  };

  const handleLogin = () => {
    // Firebase onAuthStateChanged will pick up the session and set isAuthenticated.
    // No manual override — auth state is driven entirely by Firebase.
  };

  const handleLogout = async () => {
    disconnectPresence();
    if (auth) { await auth.signOut(); }
    setIsAuthenticated(false);
    setUser(null);
    setUserProfile({});
    setLessonPlan(null);
    setSubscriptionActive(false);
    setSubscriptionExpired(false);
    setHistory([]);
    localStorage.removeItem('teacherSuite_history');
    localStorage.removeItem('teacherSuite_history_synced');
    // Clear URL params if any
    window.history.replaceState({}, document.title, window.location.pathname);
  };

  const handleSubscriptionActivated = () => {
    setSubscriptionActive(true);
    setSubscriptionExpired(false);
  };

  const handleLoadTemplate = (template: PredefinedTemplate) => {
    setSubject(template.data.subject);
    setGrade(template.data.grade);
    setDuration(template.data.duration);
    setStandard(template.data.standard);
    setDiffProfile(template.data.diffProfile);
    setAssessmentFocus(template.data.assessmentFocus);
    setActiveTab(AppMode.PLANNER);

    showNotification(`Loaded template: ${template.name}`);
  };

  const addToHistory = (type: 'lesson' | 'weekly' | 'scanned' | 'quiz' | 'quiz_result', itemTopic: string, planGrade: string, data: any) => {
    try {
      const saved = localStorage.getItem('teacherSuite_history');
      const history = saved ? JSON.parse(saved) : [];
      let id;
      try {
        id = crypto.randomUUID();
      } catch {
        id = Math.random().toString(36).substring(2, 15);
      }
      const newEntry: HistoryEntry = {
        id,
        type,
        date: new Date().toISOString(),
        topic: itemTopic,
        grade: planGrade,
        data
      };
      
      const updatedHistory = [newEntry, ...history];
      setHistory(updatedHistory);
      localStorage.setItem('teacherSuite_history', JSON.stringify(updatedHistory));
      
      // Sync to Firestore if authenticated
      if (user && db) {
        setDoc(doc(db, "users", user.uid, "history", id), newEntry).catch(err => {
            console.error("Failed to sync history to cloud", err);
        });
      }
      return newEntry;
    } catch (e) {
      console.error("Failed to add to history", e);
      return null;
    }
  };

  const handleSaveQuizResult = (result: any) => {
    addToHistory('quiz_result', result.topic || 'Quiz', grade, result);
    showNotification("Quiz results saved to history");
  };


  const updateHistoryEntry = async (id: string, updatedData: any) => {
    if (!id) return;
    let entryType: 'lesson' | 'weekly' | 'scanned' | 'quiz' | 'quiz_result' = 'lesson';

    // 1. Update in-memory state
    setHistory(prev => {
      const idx = prev.findIndex(h => h.id === id);
      if (idx !== -1) {
        const entry = prev[idx];
        entryType = entry.type;
        const updated = [...prev];
        updated[idx] = {
          ...entry,
          data: updatedData
        };
        localStorage.setItem('teacherSuite_history', JSON.stringify(updated));
        return updated;
      }
      return prev;
    });

    // 2. Update Firestore if logged in
    if (user && db) {
      try {
        await setDoc(doc(db, "users", user.uid, "history", id), { data: updatedData }, { merge: true });
        console.log("[DEBUG] Updated history entry in Firestore:", id);
      } catch (err) {
        console.error("Failed to update history in Firestore:", err);
      }
    }

    // 3. Update any lesson slot referencing this historyEntryId
    setLessons(prev => {
      const updated = prev.map(slot => {
        if (slot.historyEntryId === id) {
          let updatedTopic = slot.topic;
          if (entryType === 'lesson') {
            updatedTopic = updatedData.topic || slot.topic;
          } else if (entryType === 'weekly') {
            updatedTopic = updatedData.weekTopic || slot.topic;
          } else if (entryType === 'scanned') {
            updatedTopic = updatedData.week || slot.topic;
          }
          const updatedSlot = {
            ...slot,
            topic: updatedTopic
          };
          if (user && db) {
            setDoc(doc(db, "users", user.uid, "lessons", slot.id), updatedSlot, { merge: true }).catch(console.error);
          }
          return updatedSlot;
        }
        return slot;
      });
      return updated;
    });
  };

  const syncWeeklyPlanToLessons = async (plan: WeeklyPlan, historyEntryId: string) => {
    if (!user || !db) return;
    
    // Determine the target week dates
    const today = new Date();
    const dayOfWeek = today.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const daysToMonday = isWeekend ? (dayOfWeek === 0 ? 1 : 2) : (1 - dayOfWeek);
    const targetMonday = new Date(today);
    targetMonday.setDate(today.getDate() + daysToMonday);
    targetMonday.setHours(0, 0, 0, 0);
    const targetFriday = new Date(targetMonday);
    targetFriday.setDate(targetMonday.getDate() + 4);
    targetFriday.setHours(23, 59, 59, 999);

    const targetWeekLessonsList = lessons.filter(l => {
      const d = new Date(l.date);
      return d >= targetMonday && d <= targetFriday;
    });

    let updatedLessons = [...lessons];
    let slotsUpdated = false;

    for (const weekLesson of plan.lessons) {
      const matchingSlots = targetWeekLessonsList.filter(slot => 
        slot.dayOfWeek === weekLesson.day &&
        isSubjectMatch(slot.subject, plan.subject) &&
        getBaseGrade(slot.gradeLevel) === getBaseGrade(plan.gradeLevel)
      );

      for (const slot of matchingSlots) {
        const idx = updatedLessons.findIndex(l => l.id === slot.id);
        if (idx !== -1) {
          updatedLessons[idx] = {
            ...updatedLessons[idx],
            status: 'complete',
            topic: weekLesson.topic,
            historyEntryId: historyEntryId
          };
          slotsUpdated = true;
          
          try {
            await setDoc(doc(db, "users", user.uid, "lessons", slot.id), updatedLessons[idx], { merge: true });
          } catch (e) {
            console.error("Failed to sync weekly slot to DB:", e);
          }
        }
      }
    }

    if (slotsUpdated) {
      setLessons(updatedLessons);
    }
  };

  const syncScannedPlanToLessons = async (plan: ScannedWeeklyPlan, historyEntryId: string) => {
    if (!user || !db) return;

    // Determine the target week dates
    const today = new Date();
    const dayOfWeek = today.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const daysToMonday = isWeekend ? (dayOfWeek === 0 ? 1 : 2) : (1 - dayOfWeek);
    const targetMonday = new Date(today);
    targetMonday.setDate(today.getDate() + daysToMonday);
    targetMonday.setHours(0, 0, 0, 0);
    const targetFriday = new Date(targetMonday);
    targetFriday.setDate(targetMonday.getDate() + 4);
    targetFriday.setHours(23, 59, 59, 999);

    const targetWeekLessonsList = lessons.filter(l => {
      const d = new Date(l.date);
      return d >= targetMonday && d <= targetFriday;
    });

    let updatedLessons = [...lessons];
    let slotsUpdated = false;

    const uniquePairs: { subject: string; baseGrade: string }[] = [];
    plan.plans.forEach(p => {
      const bg = getBaseGrade(p.gradeLevel);
      if (!uniquePairs.some(pair => isSubjectMatch(pair.subject, p.subject) && pair.baseGrade === bg)) {
        uniquePairs.push({ subject: p.subject, baseGrade: bg });
      }
    });

    for (const pair of uniquePairs) {
      const matchingSlots = targetWeekLessonsList.filter(slot =>
        isSubjectMatch(slot.subject, pair.subject) &&
        getBaseGrade(slot.gradeLevel) === pair.baseGrade
      );

      const DAYS_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
      matchingSlots.sort((a, b) => {
        const dayDiff = DAYS_ORDER.indexOf(a.dayOfWeek) - DAYS_ORDER.indexOf(b.dayOfWeek);
        if (dayDiff !== 0) return dayDiff;
        return a.startTime.localeCompare(b.startTime);
      });

      const matchingPlans = plan.plans.filter(p =>
        isSubjectMatch(p.subject, pair.subject) &&
        getBaseGrade(p.gradeLevel) === pair.baseGrade
      );

      const limit = Math.min(matchingSlots.length, matchingPlans.length);
      for (let i = 0; i < limit; i++) {
        const slot = matchingSlots[i];
        const subPlan = matchingPlans[i];
        
        const idx = updatedLessons.findIndex(l => l.id === slot.id);
        if (idx !== -1) {
          updatedLessons[idx] = {
            ...updatedLessons[idx],
            status: 'complete',
            topic: subPlan.topic,
            historyEntryId: historyEntryId
          };
          slotsUpdated = true;

          try {
            await setDoc(doc(db, "users", user.uid, "lessons", slot.id), updatedLessons[idx], { merge: true });
          } catch (e) {
            console.error("Failed to sync scanned slot to DB:", e);
          }
        }
      }
    }

    if (slotsUpdated) {
      setLessons(updatedLessons);
    }
  };

  const handleLessonPlanUpdate = (plan: LessonPlan) => {
    setLessonPlan(plan);
    if (currentHistoryEntryId) {
      updateHistoryEntry(currentHistoryEntryId, plan);
    }
  };

  const handleNewLessonPlan = (keepContext = false) => {
    setLessonPlan(null);
    setCurrentHistoryEntryId(null);
    if (!keepContext) {
      setTopic('');
      setStandard('');
    }
  };

  const handleWeeklyPlanUpdate = (plan: WeeklyPlan) => {
    setWeeklyPlan(plan);
    if (currentHistoryEntryId) {
      updateHistoryEntry(currentHistoryEntryId, plan);
      syncWeeklyPlanToLessons(plan, currentHistoryEntryId);
    }
  };

  const handleScannedPlanUpdate = (plan: ScannedWeeklyPlan) => {
    setScannedPlan(plan);
    if (currentHistoryEntryId) {
      updateHistoryEntry(currentHistoryEntryId, plan);
      syncScannedPlanToLessons(plan, currentHistoryEntryId);
    }
  };

  const handleEditLesson = (historyEntryId: string) => {
    const entry = history.find(h => h.id === historyEntryId);
    if (entry) {
      setCurrentHistoryEntryId(historyEntryId);
      handleLoadHistoryEntry(entry);
    } else {
      setError("Lesson plan not found in history.");
    }
  };

  const handleSaveTimetable = async (newTimetable: TimetableEntry[]) => {
    setTimetable(newTimetable);
    setShowTimetableSetup(false);
    
    // Determine deleted timetable entries
    const newTimetableIds = new Set(newTimetable.map(t => t.id));
    const deletedEntryIds = timetable.filter(t => !newTimetableIds.has(t.id)).map(t => t.id);

    // Filter out lessons from deleted entries and update remaining ones
    let updatedLessons = lessons.filter(l => !deletedEntryIds.includes(l.timetableEntryId));
    
    updatedLessons = updatedLessons.map(l => {
      const t = newTimetable.find(entry => entry.id === l.timetableEntryId);
      if (t && (l.status === 'empty' || l.status === 'draft')) {
         return {
            ...l,
            subject: t.subject,
            gradeLevel: t.gradeLevel,
            startTime: t.startTime,
            endTime: t.endTime,
            dayOfWeek: t.dayOfWeek
         };
      }
      return l;
    });

    // Generate new slots for the current week if new timetable entries were added
    const today = new Date();
    const dayOfWeek = today.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const daysToMonday = isWeekend ? (dayOfWeek === 0 ? 1 : 2) : (1 - dayOfWeek);
    const targetMonday = new Date(today);
    targetMonday.setDate(today.getDate() + daysToMonday);
    targetMonday.setHours(0, 0, 0, 0);

    const newSlots: LessonSlot[] = [];
    const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
    
    for (let i = 0; i < 5; i++) {
        const slotDate = new Date(targetMonday);
        slotDate.setDate(targetMonday.getDate() + i);
        const dayString = DAYS[i];
        const dayEntries = newTimetable.filter(t => t.dayOfWeek === dayString);
        
        for (const entry of dayEntries) {
            const slotDateString = slotDate.toISOString().split('T')[0];
            const exists = updatedLessons.some(l => l.timetableEntryId === entry.id && l.date.startsWith(slotDateString));
            if (!exists) {
                const newId = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2, 15);
                newSlots.push({
                    id: newId,
                    date: slotDate.toISOString(),
                    status: 'empty',
                    timetableEntryId: entry.id,
                    dayOfWeek: entry.dayOfWeek,
                    startTime: entry.startTime,
                    endTime: entry.endTime,
                    subject: entry.subject,
                    gradeLevel: entry.gradeLevel
                });
            }
        }
    }

    updatedLessons = [...updatedLessons, ...newSlots];
    setLessons(updatedLessons);

    if (user && db) {
      try {
        newTimetable.forEach(entry => {
          setDoc(doc(db, "users", user.uid, "timetable", entry.id), entry).catch(console.error);
        });
        
        // Delete orphaned timetable entries from DB
        deletedEntryIds.forEach(id => {
            deleteDoc(doc(db, "users", user.uid, "timetable", id)).catch(console.error);
        });
        
        // Delete orphaned lessons from DB
        const deletedLessons = lessons.filter(l => deletedEntryIds.includes(l.timetableEntryId));
        deletedLessons.forEach(l => {
            deleteDoc(doc(db, "users", user.uid, "lessons", l.id)).catch(console.error);
        });
        
        // Save updated and new lessons to DB
        updatedLessons.forEach(l => {
            setDoc(doc(db, "users", user.uid, "lessons", l.id), l, { merge: true }).catch(console.error);
        });
      } catch (e) {
        console.error("Failed to save timetable", e);
      }
    }
  };

  const handleDuplicateLesson = async (lesson: HistoryEntry, targetEntry: TimetableEntry) => {
    try {
      // Create a new HistoryEntry from the existing one, overriding the grade and timetable ID
      const newId = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2, 15);
      
      const duplicatedData = {
        ...lesson.data,
        gradeLevel: targetEntry.gradeLevel,
        subject: targetEntry.subject
      };

      const newEntry: HistoryEntry = {
        id: newId,
        type: lesson.type,
        date: new Date().toISOString(),
        topic: lesson.topic,
        grade: targetEntry.gradeLevel,
        data: duplicatedData,
        timetableEntryId: targetEntry.id
      };

      const updatedHistory = [newEntry, ...history];
      setHistory(updatedHistory);
      localStorage.setItem('teacherSuite_history', JSON.stringify(updatedHistory));
      
      // Sync to Firestore if authenticated
      if (user && db) {
        setDoc(doc(db, "users", user.uid, "history", newId), newEntry).catch(err => {
            console.error("Failed to sync duplicated history to cloud", err);
        });
        
        // Also update the LessonSlot to 'complete' and link the history ID
        const targetSlot = lessons.find(l => l.timetableEntryId === targetEntry.id && l.status === 'empty');
        if (targetSlot) {
            const updatedSlot = { ...targetSlot, status: 'complete' as const, historyEntryId: newId };
            setLessons(prev => prev.map(l => l.id === targetSlot.id ? updatedSlot : l));
            setDoc(doc(db, "users", user.uid, "lessons", targetSlot.id), updatedSlot).catch(console.error);
        }
      }
      showNotification(`Duplicated lesson to ${targetEntry.gradeLevel}`);
    } catch (e) {
      console.error("Failed to duplicate lesson", e);
      setError("Failed to duplicate lesson.");
    }
  };

  const handleGenerateWeeklyLessons = async () => {
    if (!subscriptionActive) {
      setShowPaywallModal(true);
      return;
    }
    if (!user || !db || timetable.length === 0) return;
    
    // Determine the target week dates
    const today = new Date();
    const dayOfWeek = today.getDay(); // 0 is Sunday
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    
    // If weekend, target next Monday. If weekday, target this Monday.
    const daysToMonday = isWeekend ? (dayOfWeek === 0 ? 1 : 2) : (1 - dayOfWeek);
    
    const targetMonday = new Date(today);
    targetMonday.setDate(today.getDate() + daysToMonday);
    targetMonday.setHours(0, 0, 0, 0);

    const newSlots: LessonSlot[] = [];
    
    const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
    
    for (let i = 0; i < 5; i++) {
        const slotDate = new Date(targetMonday);
        slotDate.setDate(targetMonday.getDate() + i);
        const dayString = DAYS[i];
        
        // Find timetable entries for this day
        const dayEntries = timetable.filter(t => t.dayOfWeek === dayString);
        
        for (const entry of dayEntries) {
            // Check if slot already exists for this exact date and timetableEntryId
            const slotDateString = slotDate.toISOString().split('T')[0];
            const exists = lessons.some(l => l.timetableEntryId === entry.id && l.date.startsWith(slotDateString));
            
            if (!exists) {
                const newId = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2, 15);
                const slot: LessonSlot = {
                    id: newId,
                    date: slotDate.toISOString(),
                    status: 'empty',
                    timetableEntryId: entry.id,
                    dayOfWeek: entry.dayOfWeek,
                    startTime: entry.startTime,
                    endTime: entry.endTime,
                    subject: entry.subject,
                    gradeLevel: entry.gradeLevel
                };
                newSlots.push(slot);
            }
        }
    }
    
    if (newSlots.length > 0) {
        try {
            // Save to Firestore
            for (const slot of newSlots) {
                await setDoc(doc(db, "users", user.uid, "lessons", slot.id), slot);
            }
            setLessons(prev => [...prev, ...newSlots]);
            showNotification(`Generated ${newSlots.length} lesson slots for the week.`);
        } catch (e) {
            console.error("Failed to generate weekly lessons", e);
            setError("Failed to sync weekly lessons to cloud.");
        }
    } else {
        showNotification("All slots for the week are already generated.");
    }
  };

  const handleGenerate = async (request: LessonRequest) => {
    if (!subscriptionActive) {
      setShowPaywallModal(true);
      return;
    }
    setIsLoading(true);
    setLessonPlan(null); 
    setError(null);
    setLoadingStatus("Composing your lesson architecture...");
    setIsSidebarOpen(false); 
    
    try {
      const pedagogyInstructions = [
        customSystemPrompt,
        userProfile?.aiTone ? `PEDAGOGICAL PERSONA & TONE: ${userProfile.aiTone}.` : '',
        userProfile?.pedagogyFramework ? `INSTRUCTIONAL FRAMEWORK: ${userProfile.pedagogyFramework} (Target Rigor: ${userProfile.cognitiveRigor || 'Balanced'}).` : '',
        userProfile?.selectedCompetencies && userProfile.selectedCompetencies.length > 0 ? `CORE COMPETENCIES TO WEAVE: ${userProfile.selectedCompetencies.join(', ')}.` : '',
        userProfile?.availableTLMs && userProfile.availableTLMs.length > 0 ? `AVAILABLE CLASSROOM TLMs: ${userProfile.availableTLMs.join(', ')}.` : '',
        userProfile?.classSize ? `CLASS SIZE: Approximately ${userProfile.classSize} learners.` : '',
        userProfile?.enableTeacherScriptDialogue ? 'INCLUDE SCRIPTED TEACHER GUIDING QUESTIONS during the instructional phases.' : '',
        userProfile?.enableMisconceptionsAlert ? 'HIGHLIGHT COMMON STUDENT MISCONCEPTIONS and actionable correction tips.' : ''
      ].filter(Boolean).join(' ');

      const plan = await generateLessonPlanWithGemini({
        ...request,
        customPrompt: pedagogyInstructions || undefined,
        customModel: customModel,
        differentiationProfile: request.differentiationProfile || (userProfile?.autoDifferentiate ? 'Provide differentiated learning adaptations for Tier 1 (Struggling), Tier 2 (Core), and Tier 3 (Advanced / Gifted) learners.' : undefined)
      });

      // Auto-inject school branding for members of a school
      const activeSchoolName = schoolFullData?.name || userProfile?.schoolName;
      if (activeSchoolName) {
        plan.school = activeSchoolName;
        if (schoolFullData?.logoUrl) plan.schoolLogoUrl = schoolFullData.logoUrl;
        if (schoolFullData?.schoolMotto) plan.schoolMotto = schoolFullData.schoolMotto;
      }

      setLessonPlan(plan);
      const newEntry = addToHistory('lesson', plan.topic, plan.gradeLevel, plan);
      
      if (currentSlotId && newEntry) {
          setLessons(prev => {
              const updated = [...prev];
              const idx = updated.findIndex(l => l.id === currentSlotId);
              if (idx !== -1) {
                  updated[idx] = { ...updated[idx], status: 'complete', historyEntryId: newEntry.id, topic: plan.topic };
                  if (user && db) {
                      setDoc(doc(db, "users", user.uid, "lessons", updated[idx].id), updated[idx], { merge: true }).catch(console.error);
                  }
              }
              return updated;
          });
          setCurrentSlotId(null);
      }
      
      if (newEntry) {
          setCurrentHistoryEntryId(newEntry.id);
      }
      
      showNotification("Lesson plan generated.");
    } catch (err: any) {
      setError(err.message || "Failed to generate plan.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateWeekly = async () => {
    if (!subscriptionActive) {
      setShowPaywallModal(true);
      return;
    }
    setIsLoading(true);
    setWeeklyPlan(null);
    setError(null);
    setLoadingStatus("Mapping your weekly pacing sequence...");
    setIsSidebarOpen(false);
    try {
      const weeklyPedagogy = [
        customSystemPrompt,
        userProfile?.aiTone ? `PEDAGOGICAL PERSONA & TONE: ${userProfile.aiTone}.` : '',
        userProfile?.pedagogyFramework ? `INSTRUCTIONAL FRAMEWORK: ${userProfile.pedagogyFramework}.` : '',
        userProfile?.selectedCompetencies && userProfile.selectedCompetencies.length > 0 ? `CORE COMPETENCIES: ${userProfile.selectedCompetencies.join(', ')}.` : '',
        userProfile?.availableTLMs && userProfile.availableTLMs.length > 0 ? `AVAILABLE TLMs: ${userProfile.availableTLMs.join(', ')}.` : ''
      ].filter(Boolean).join(' ');

      const plan = await generateWeeklyPlanWithGemini(topic, grade, selectedDays, subject, weeklyPedagogy || undefined, customModel);
      setWeeklyPlan(plan);
      const newEntry = addToHistory('weekly', plan.weekTopic || topic, plan.gradeLevel, plan);
      if (newEntry) {
        setCurrentHistoryEntryId(newEntry.id);
        await syncWeeklyPlanToLessons(plan, newEntry.id);
      }
      showNotification("Weekly plan generated.");
    } catch (err: any) {
      setError("Weekly plan failed.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateQuiz = async () => {
    if (!subscriptionActive) {
      setShowPaywallModal(true);
      return;
    }
    setIsLoading(true);
    setIsSidebarOpen(false);
    try {
      const q = await generateQuizWithGemini(topic, grade, quizDifficulty, customSystemPrompt, customModel, quizQuestionCount);
      setQuiz(q);
      const newEntry = addToHistory('quiz', topic || 'Interactive Quiz', grade, q);
      if (newEntry) setCurrentHistoryEntryId(newEntry.id);
      setActiveTab(AppMode.RESOURCES);
      showNotification("Quiz generated.");
    } catch (err: any) {
      setError("Quiz generation failed.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateSlides = async () => {
    if (!subscriptionActive) {
      setShowPaywallModal(true);
      return;
    }
    setIsLoading(true);
    setIsSidebarOpen(false);
    try {
      const s = await generateSlidesWithGemini(topic, grade, customSystemPrompt, customModel);
      setSlides(s);
      setActiveTab(AppMode.RESOURCES);
      showNotification("Slide outline generated.");
    } catch (err: any) {
      setError("Slide generation failed.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateFromImage = async (base64Data: string, mimeType: string) => {
    if (!subscriptionActive) {
      setShowPaywallModal(true);
      return;
    }
    setIsLoading(true);
    setScannedPlan(null);
    setError(null);
    setLoadingStatus("Enhancing image and extracting lesson details...");
    setActiveTab(AppMode.SCANNED_PLAN);
    setIsSidebarOpen(false);
    
    try {
      const plan = await generateLessonPlanFromImage(base64Data, mimeType, customSystemPrompt, customModel);
      setScannedPlan(plan);
      setGrade(plan.gradeLevel);
      const newEntry = addToHistory('scanned', plan.week || 'Scanned Plan', plan.gradeLevel, plan);
      if (newEntry) {
        setCurrentHistoryEntryId(newEntry.id);
        await syncScannedPlanToLessons(plan, newEntry.id);
      }
      setActiveTab(AppMode.SCANNED_PLAN);
      showNotification("Handwriting scan complete.");
    } catch (err: any) {
      setError(err.message || "Failed to process image.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoadHistoryEntry = async (entry: HistoryEntry) => {
    setCurrentHistoryEntryId(entry.id);
    let rawPlan = (entry.data || entry) as any;

    // If rawPlan lacks major content sections (e.g. older history doc created before full sync),
    // fetch the full document from schools/{sId}/submitted_plans
    const isMissingContent = !rawPlan.learningObjectives?.length && !rawPlan.phases && !rawPlan.introduction && !rawPlan.mainActivity;
    if (isMissingContent && db) {
      try {
        const sId = userProfile?.school_id;
        const planId = entry.submittedPlanId || entry.id;
        if (sId && planId) {
          const pSnap = await getDoc(doc(db, 'schools', sId, 'submitted_plans', planId));
          if (pSnap.exists()) {
            rawPlan = { ...pSnap.data(), ...rawPlan };
          }
        }
      } catch (err) {
        console.warn('Could not fetch full submitted plan details from Firestore:', err);
      }
    }

    const isLesson = entry.type === 'lesson' || (!entry.type && (rawPlan.topic || rawPlan.learningObjectives || rawPlan.phases || rawPlan.gradeLevel || rawPlan.standards));

    if (isLesson) {
      const plan: LessonPlan = {
        topic: rawPlan.topic || entry.topic || 'Untitled Lesson Plan',
        gradeLevel: rawPlan.gradeLevel || entry.grade || GradeLevel.G4,
        subject: rawPlan.subject || 'Science',
        duration: rawPlan.duration || Duration.MIN_60,
        school: rawPlan.school || '',
        date: rawPlan.date || entry.date || '',
        term: rawPlan.term || '',
        week: rawPlan.week || '',
        strand: rawPlan.strand || '',
        subStrand: rawPlan.subStrand || '',
        contentStandard: rawPlan.contentStandard || '',
        indicator: rawPlan.indicator || '',
        coreCompetencies: rawPlan.coreCompetencies || '',
        performanceIndicator: rawPlan.performanceIndicator || '',
        tlms: rawPlan.tlms || '',
        references: rawPlan.references || '',
        keywords: rawPlan.keywords || [],
        crossCuttingIssues: rawPlan.crossCuttingIssues || '',
        classSize: rawPlan.classSize || '',
        learningObjectives: rawPlan.learningObjectives || [],
        keyVocabulary: rawPlan.keyVocabulary || [],
        resources: rawPlan.resources || [],
        introduction: rawPlan.introduction || '',
        mainActivity: rawPlan.mainActivity || '',
        differentiation: rawPlan.differentiation || { low: '', medium: '', high: '' },
        assessment: rawPlan.assessment || '',
        plenary: rawPlan.plenary || '',
        crossCurriculaLinks: rawPlan.crossCurriculaLinks || '',
        standards: rawPlan.standards || [],
        rubric: rawPlan.rubric || [],
        phases: rawPlan.phases || null,
        teacherReflection: rawPlan.teacherReflection || null,
      };
      (plan as any).historyId = entry.id;

      if (entry.vettingStatus || rawPlan.vettingStatus || rawPlan.status) {
        const statusVal = rawPlan.status || entry.vettingStatus || rawPlan.vettingStatus;
        (plan as any).vettingStatus = statusVal === 'submitted' ? 'pending' : statusVal;
        if ((plan as any).vettingStatus === 'approved') {
          (plan as any).vettedBy = rawPlan.vettedBy || entry.vettedBy || null;
          (plan as any).vettedAt = rawPlan.vettedAt || entry.vettedAt || null;
        } else {
          (plan as any).vettedBy = null;
          (plan as any).vettedAt = null;
        }
        (plan as any).headteacherFeedback = entry.headteacherFeedback || rawPlan.headteacherFeedback || null;
      }

      setLessonPlan(plan);
      setTopic(plan.topic || '');
      setGrade((plan.gradeLevel as any) || GradeLevel.G4);
      setSubject(plan.subject || '');
      setDuration((plan.duration as any) || Duration.MIN_60);
      setRevisionContext(null);
      setActiveTab(AppMode.PLANNER);
      showNotification(`Loaded "${plan.topic || 'Lesson Plan'}" in Planner.`);
    } else if (entry.type === 'weekly') {
      const plan = rawPlan as WeeklyPlan;
      setWeeklyPlan(plan);
      setTopic(plan.weekTopic || '');
      setGrade(plan.gradeLevel || GradeLevel.G4);
      setSubject(plan.subject || '');
      setActiveTab(AppMode.WEEKLY);
      showNotification("Loaded weekly plan from history.");
    } else if (entry.type === 'scanned') {
      const plan = rawPlan as ScannedWeeklyPlan;
      setScannedPlan(plan);
      setGrade(plan.gradeLevel || GradeLevel.G4);
      setActiveTab(AppMode.SCANNED_PLAN);
      showNotification("Loaded scanned plan from history.");
    } else if (entry.type === 'quiz') {
      const q = rawPlan as QuizQuestion[];
      setQuiz(q);
      setTopic(entry.topic || '');
      setGrade(entry.grade || GradeLevel.G4);
      setActiveTab(AppMode.RESOURCES);
      showNotification("Loaded quiz from history.");
    } else if (entry.type === 'quiz_result') {
      setQuizResultView(rawPlan);
      setActiveTab(AppMode.QUIZ_RESULT);
      showNotification("Loaded quiz results from history.");
    }
  };

  // Load a rejected plan into the planner for revision, pre-loading feedback context
  const handleOpenRevision = async (entry: HistoryEntry) => {
    let rawPlan = (entry.data || entry) as any;

    const isMissingContent = !rawPlan.learningObjectives?.length && !rawPlan.phases && !rawPlan.introduction && !rawPlan.mainActivity;
    if (isMissingContent && db) {
      try {
        let sId = userProfile?.school_id;
        if (!sId && user) {
          const uSnap = await getDoc(doc(db, 'users', user.uid));
          if (uSnap.exists()) sId = uSnap.data()?.school_id;
        }
        const planId = entry.submittedPlanId || entry.id;
        if (sId && planId) {
          const pSnap = await getDoc(doc(db, 'schools', sId, 'submitted_plans', planId));
          if (pSnap.exists()) {
            rawPlan = { ...pSnap.data(), ...rawPlan };
          }
        }
      } catch (err) {
        console.warn('Could not fetch full submitted plan details from Firestore for revision:', err);
      }
    }

    const plan: LessonPlan = {
      topic: rawPlan.topic || entry.topic || 'Untitled Lesson Plan',
      gradeLevel: rawPlan.gradeLevel || entry.grade || GradeLevel.G4,
      subject: rawPlan.subject || 'Science',
      duration: rawPlan.duration || Duration.MIN_60,
      school: rawPlan.school || '',
      date: rawPlan.date || entry.date || '',
      term: rawPlan.term || '',
      week: rawPlan.week || '',
      strand: rawPlan.strand || '',
      subStrand: rawPlan.subStrand || '',
      contentStandard: rawPlan.contentStandard || '',
      indicator: rawPlan.indicator || '',
      coreCompetencies: rawPlan.coreCompetencies || '',
      performanceIndicator: rawPlan.performanceIndicator || '',
      tlms: rawPlan.tlms || '',
      references: rawPlan.references || '',
      keywords: rawPlan.keywords || [],
      crossCuttingIssues: rawPlan.crossCuttingIssues || '',
      classSize: rawPlan.classSize || '',
      learningObjectives: rawPlan.learningObjectives || [],
      keyVocabulary: rawPlan.keyVocabulary || [],
      resources: rawPlan.resources || [],
      introduction: rawPlan.introduction || '',
      mainActivity: rawPlan.mainActivity || '',
      differentiation: rawPlan.differentiation || { low: '', medium: '', high: '' },
      assessment: rawPlan.assessment || '',
      plenary: rawPlan.plenary || '',
      crossCurriculaLinks: rawPlan.crossCurriculaLinks || '',
      standards: rawPlan.standards || [],
      rubric: rawPlan.rubric || [],
      phases: rawPlan.phases || null,
      teacherReflection: rawPlan.teacherReflection || null,
    };
    (plan as any).historyId = entry.id;

    if (entry.vettingStatus || rawPlan.vettingStatus || rawPlan.status) {
      const statusVal = rawPlan.status || entry.vettingStatus || rawPlan.vettingStatus;
      (plan as any).vettingStatus = statusVal === 'submitted' ? 'pending' : statusVal;
      if ((plan as any).vettingStatus === 'approved') {
        (plan as any).vettedBy = rawPlan.vettedBy || entry.vettedBy || null;
        (plan as any).vettedAt = rawPlan.vettedAt || entry.vettedAt || null;
      } else {
        (plan as any).vettedBy = null;
        (plan as any).vettedAt = null;
      }
      (plan as any).headteacherFeedback = entry.headteacherFeedback || rawPlan.headteacherFeedback || null;
    }

    setIsNotificationCenterOpen(false);
    setShowSchoolAdminPortal(false);
    setLessonPlan(plan);
    setTopic(plan.topic || '');
    setGrade((plan.gradeLevel as any) || GradeLevel.G4);
    setSubject(plan.subject || '');
    setDuration((plan.duration as any) || Duration.MIN_60);
    setCurrentHistoryEntryId(entry.id);
    setRevisionContext({
      feedback: entry.headteacherFeedback || rawPlan.headteacherFeedback || '',
      planId: entry.submittedPlanId || rawPlan.submittedPlanId || entry.id,
      vettedBy: entry.vettedBy || rawPlan.vettedBy,
    });
    setActiveTab(AppMode.PLANNER);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    showNotification(`Opened "${plan.topic || 'Lesson Plan'}" for revision.`);
  };

  // Open revision directly from a notification object or link
  const handleOpenRevisionFromNotification = useCallback(async (notif: AppNotification | { title?: string; message?: string; actionType?: string; link?: string; planId?: string; historyId?: string }) => {
    setIsNotificationCenterOpen(false);
    setShowSchoolAdminPortal(false);

    // 1. Extract params from link if available
    let linkPlanId: string | null = null;
    let linkHistoryId: string | null = null;
    let linkTopic: string | null = null;
    if (notif.link) {
      try {
        const q = notif.link.includes('?') ? notif.link.split('?')[1] : notif.link.replace(/^\?/, '');
        const params = new URLSearchParams(q);
        linkPlanId = params.get('planId') || params.get('submittedPlanId') || params.get('revisionPlanId');
        linkHistoryId = params.get('historyId');
        linkTopic = params.get('topic');
      } catch {}
    }

    const targetPlanId = notif.planId || linkPlanId;
    const targetHistoryId = notif.historyId || linkHistoryId;

    // 2. Extract topic, feedback, and vettedBy from notification message
    const msg = notif.message || '';
    const topicMatch = msg.match(/on ["“](.*?)["”]/i) || msg.match(/on "(.*?)"/i) || msg.match(/plan "(.*?)"/i) || msg.match(/on ([^\.\n,]+) needs/i);
    const extractedTopic = (topicMatch ? topicMatch[1].trim() : linkTopic) || '';

    const feedbackMatch = msg.match(/Feedback from .*?: ["“](.*?)["”]/i) || msg.match(/Feedback.*?:\s*["“](.*?)["”]/i) || msg.match(/:\s*["“](.*?)["”]/i);
    const extractedFeedback = feedbackMatch ? feedbackMatch[1].trim() : 'Revisions requested by Headteacher.';

    const vettedByMatch = msg.match(/Feedback from (.*?):/i);
    const extractedVettedBy = vettedByMatch ? vettedByMatch[1].trim() : 'Headteacher';

    // 3. Search in loaded history state
    let matchedEntry: HistoryEntry | null = null;

    if (targetHistoryId) {
      matchedEntry = history.find(h => h.id === targetHistoryId) || null;
    }
    if (!matchedEntry && targetPlanId) {
      matchedEntry = history.find(h => h.submittedPlanId === targetPlanId || h.id === targetPlanId) || null;
    }
    if (!matchedEntry && extractedTopic) {
      const cleanExtracted = extractedTopic.toLowerCase().trim();
      matchedEntry = history.find(h => 
        h.vettingStatus === 'rejected' && 
        h.topic && 
        (h.topic.toLowerCase().trim() === cleanExtracted ||
         h.topic.toLowerCase().includes(cleanExtracted) ||
         cleanExtracted.includes(h.topic.toLowerCase()))
      ) || null;

      if (!matchedEntry) {
        matchedEntry = history.find(h => 
          h.topic && 
          (h.topic.toLowerCase().trim() === cleanExtracted ||
           h.topic.toLowerCase().includes(cleanExtracted) ||
           cleanExtracted.includes(h.topic.toLowerCase()))
        ) || null;
      }
    }

    // 4. Query Firestore users/{uid}/history if not found in state
    if (!matchedEntry && user && db) {
      try {
        const histRef = collection(db, 'users', user.uid, 'history');
        const snap = await getDocs(histRef);
        if (!snap.empty) {
          const list: HistoryEntry[] = [];
          snap.forEach(d => list.push({ id: d.id, ...d.data() } as HistoryEntry));
          if (targetHistoryId) {
            matchedEntry = list.find(d => d.id === targetHistoryId) || null;
          }
          if (!matchedEntry && targetPlanId) {
            matchedEntry = list.find(d => d.submittedPlanId === targetPlanId || d.id === targetPlanId) || null;
          }
          if (!matchedEntry && extractedTopic) {
            const cleanExtracted = extractedTopic.toLowerCase().trim();
            matchedEntry = list.find(d => 
              d.vettingStatus === 'rejected' && 
              d.topic && 
              (d.topic.toLowerCase().trim() === cleanExtracted ||
               d.topic.toLowerCase().includes(cleanExtracted) ||
               cleanExtracted.includes(d.topic.toLowerCase()))
            ) || null;

            if (!matchedEntry) {
              matchedEntry = list.find(d => 
                d.topic && 
                (d.topic.toLowerCase().trim() === cleanExtracted ||
                 d.topic.toLowerCase().includes(cleanExtracted) ||
                 cleanExtracted.includes(d.topic.toLowerCase()))
              ) || null;
            }
          }
          if (!matchedEntry) {
            matchedEntry = list.find(d => d.vettingStatus === 'rejected') || null;
          }
        }
      } catch (err) {
        console.warn('Could not query user history for revision:', err);
      }
    }

    // 5. Query Firestore schools/{schoolId}/submitted_plans if not found
    let schoolId = userProfile?.school_id;
    if (!schoolId && user && db) {
      try {
        const uSnap = await getDoc(doc(db, 'users', user.uid));
        if (uSnap.exists()) schoolId = uSnap.data()?.school_id;
      } catch {}
    }

    if (!matchedEntry && schoolId && db) {
      try {
        if (targetPlanId) {
          const pSnap = await getDoc(doc(db, 'schools', schoolId, 'submitted_plans', targetPlanId));
          if (pSnap.exists()) {
            const pData = pSnap.data() as any;
            matchedEntry = {
              id: pData.historyId || targetPlanId,
              type: 'lesson',
              topic: pData.topic || extractedTopic || 'Lesson Plan',
              grade: pData.gradeLevel || GradeLevel.G4,
              date: pData.submittedAt || new Date().toISOString(),
              vettingStatus: 'rejected',
              headteacherFeedback: pData.headteacherFeedback || extractedFeedback,
              vettedBy: pData.vettedBy || extractedVettedBy,
              vettedAt: pData.vettedAt || new Date().toISOString(),
              submittedPlanId: targetPlanId,
              data: pData,
            };
          }
        }

        if (!matchedEntry && user) {
          const sRef = collection(db, 'schools', schoolId, 'submitted_plans');
          const qPlans = query(sRef, where('teacherUid', '==', user.uid));
          const sSnap = await getDocs(qPlans);
          if (!sSnap.empty) {
            const sDocs: any[] = sSnap.docs.map(d => ({ id: d.id, ...d.data() }));
            let foundDoc = sDocs.find(d => d.status === 'rejected' && extractedTopic && d.topic?.toLowerCase().includes(extractedTopic.toLowerCase()));
            if (!foundDoc) foundDoc = sDocs.find(d => d.status === 'rejected');
            if (!foundDoc && extractedTopic) foundDoc = sDocs.find(d => d.topic?.toLowerCase().includes(extractedTopic.toLowerCase()));

            if (foundDoc) {
              matchedEntry = {
                id: foundDoc.historyId || foundDoc.id,
                type: 'lesson',
                topic: foundDoc.topic || extractedTopic || 'Lesson Plan',
                grade: foundDoc.gradeLevel || GradeLevel.G4,
                date: foundDoc.submittedAt || new Date().toISOString(),
                vettingStatus: 'rejected',
                headteacherFeedback: foundDoc.headteacherFeedback || extractedFeedback,
                vettedBy: foundDoc.vettedBy || extractedVettedBy,
                vettedAt: foundDoc.vettedAt || new Date().toISOString(),
                submittedPlanId: foundDoc.id,
                data: foundDoc,
              };
            }
          }
        }
      } catch (err) {
        console.warn('Could not query school submitted_plans for revision:', err);
      }
    }

    // 6. Open matched entry
    if (matchedEntry) {
      if (!matchedEntry.headteacherFeedback && extractedFeedback) {
        matchedEntry.headteacherFeedback = extractedFeedback;
      }
      if (!matchedEntry.vettedBy && extractedVettedBy) {
        matchedEntry.vettedBy = extractedVettedBy;
      }
      await handleOpenRevision(matchedEntry);
      return;
    }

    // 7. Fallback entry
    const fallbackEntry: HistoryEntry = {
      id: targetHistoryId || targetPlanId || 'revision_' + Date.now(),
      type: 'lesson',
      topic: extractedTopic || 'Lesson Plan',
      grade: GradeLevel.G4,
      date: new Date().toISOString(),
      vettingStatus: 'rejected',
      headteacherFeedback: extractedFeedback,
      vettedBy: extractedVettedBy,
      submittedPlanId: targetPlanId || undefined,
      data: {
        topic: extractedTopic || 'Lesson Plan',
        headteacherFeedback: extractedFeedback,
        vettedBy: extractedVettedBy,
      }
    };
    await handleOpenRevision(fallbackEntry);
  }, [history, user, userProfile?.school_id, db]);

  useEffect(() => {
    handleOpenRevisionFromNotificationRef.current = handleOpenRevisionFromNotification;
  }, [handleOpenRevisionFromNotification]);

  // Close sidebar on Escape key, Cmd+B / Ctrl+B to toggle sidebar, and lock body scroll on mobile
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isSidebarOpen) {
        setIsSidebarOpen(false);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        const target = e.target as HTMLElement;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
          return;
        }
        e.preventDefault();
        if (window.innerWidth >= 1024 && desktopSidebarPinned) {
          setDesktopSidebarCollapsed(prev => {
            const next = !prev;
            localStorage.setItem('teacherSuite_sidebar_collapsed', String(next));
            return next;
          });
        } else {
          setIsSidebarOpen(prev => !prev);
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    
    // Prevent scrolling when mobile drawer is open
    if (isSidebarOpen && (!desktopSidebarPinned || window.innerWidth < 1024)) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isSidebarOpen, desktopSidebarPinned]);

  // Wait for Firebase auth check to complete before showing anything
  if (!authChecked) {
    return <AppLoadingScreen isDark={isDarkTheme(currentTheme.id)} />;
  }

  // Admin Portal Route Bypass
  if (window.location.pathname === '/internal/admin') {
    return <InternalAdminPortal user={user} onLogout={handleLogout} />;
  }

  const isUserAdmin = Boolean(userProfile?.isAdmin || user?.email === 'admin@teachersuite.app' || user?.email === 'eugesilver3@gmail.com');
  if ((maintenanceMode || isMaintenanceActive) && !isUserAdmin) {
    return <MaintenanceScreen onBypass={() => setMaintenanceMode(false)} isAdmin={isUserAdmin} />;
  }

  // Auth gate: must be authenticated to access any part of the app
  if (!isAuthenticated) {
    return (
      <>
        {notification && (
          <NotificationToast message={notification} onClose={() => setNotification(null)} />
        )}
        <LoginScreen onLogin={handleLogin} />
      </>
    );
  }

  // Calculate days remaining for soft warning
  let daysRemaining = 0;
  if (subscriptionExpiryDate) {
    const now = new Date();
    daysRemaining = Math.ceil((subscriptionExpiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  }

  // Removed forced read-only redirect to allow users to click the tabs and see the in-line paywall instead.

  return (
    <div className={`flex h-screen w-full ${currentTheme.bgBody} overflow-hidden relative`}>
      {/* Paywall Overlay Modal */}
      {showPaywallModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
          <div className="relative w-full max-w-lg max-h-[95vh] overflow-y-auto custom-scrollbar rounded-2xl shadow-2xl">
            <PaywallScreen
              user={user}
              onSubscriptionActivated={() => {
                handleSubscriptionActivated();
                setShowPaywallModal(false);
              }}
              onLogout={handleLogout}
              isExpired={subscriptionExpired}
              onClose={() => setShowPaywallModal(false)}
            />
          </div>
        </div>
      )}

      {/* Timetable Setup Modal */}
      {showTimetableSetup && (
        <TimetableSetup 
          timetable={timetable} 
          onSave={handleSaveTimetable} 
          onClose={() => {
            setShowTimetableSetup(false);
            setTimetableInitialPreset(null);
          }} 
          initialPreset={timetableInitialPreset}
        />
      )}

      {/* School Admin & Headteacher Portal Modal */}
      {showSchoolAdminPortal && (
        <SchoolAdminPortal 
          user={user} 
          onClose={() => {
            setShowSchoolAdminPortal(false);
            setAdminPortalIncidentId(null);
            setAdminPortalHighlightPlanId(null);
          }} 
          isDarkMode={isDarkTheme(currentTheme.id)} 
          currentTheme={currentTheme}
          initialTab={adminPortalInitialTab}
          highlightIncidentId={adminPortalIncidentId}
          highlightPlanId={adminPortalHighlightPlanId}
        />
      )}


      {/* Warning Banners */}
      {(() => {
        const hasTopBanner = (!subscriptionActive || (subscriptionActive && daysRemaining > 0 && daysRemaining <= 5) || (globalAnnouncement && !announcementDismissed && (globalAnnouncementTarget === 'all' || (globalAnnouncementTarget === 'pro' && subscriptionActive) || (globalAnnouncementTarget === 'free' && !subscriptionActive))));
        return null;
      })()}
      {subscriptionActive && daysRemaining > 0 && daysRemaining <= 5 && (
        <div className="absolute top-0 inset-x-0 z-[60] bg-amber-500 text-white text-xs md:text-sm font-semibold px-4 py-2 pt-safe flex items-center justify-center gap-2 shadow-md">
          <AlertCircle size={16} />
          <span>Your premium access expires in {daysRemaining} {daysRemaining === 1 ? 'day' : 'days'}.</span>
          <button onClick={() => setShowPaywallModal(true)} className="underline hover:text-amber-100 ml-1">Renew now</button>
          <span>to keep generating plans.</span>
        </div>
      )}

      {!subscriptionActive && subscriptionExpired && (
        <div className="absolute top-0 inset-x-0 z-[60] bg-red-500 text-white text-xs md:text-sm font-semibold px-4 py-2 pt-safe flex items-center justify-center gap-2 shadow-md">
          <AlertCircle size={16} />
          <span>Subscription Expired. You are in View-Only mode.</span>
          <button onClick={() => setShowPaywallModal(true)} className="underline hover:text-red-200 ml-1">Renew now</button>
          <span>to create new plans.</span>
        </div>
      )}

      {!subscriptionActive && !subscriptionExpired && (
        <div className="absolute top-0 inset-x-0 z-[60] bg-[#456ef4] text-white text-xs md:text-sm font-semibold px-4 py-2 pt-safe flex items-center justify-center gap-2 shadow-md">
          <AlertCircle size={16} />
          <span>You are in View-Only mode.</span>
          <button onClick={() => setShowPaywallModal(true)} className="underline font-bold hover:text-indigo-200 ml-1">Subscribe now</button>
          <span>to unlock all lesson planning tools.</span>
        </div>
      )}

      {globalAnnouncement && !announcementDismissed && (globalAnnouncementTarget === 'all' || (globalAnnouncementTarget === 'pro' && subscriptionActive) || (globalAnnouncementTarget === 'free' && !subscriptionActive)) && (
        <div
          role="alert"
          className={`absolute top-0 inset-x-0 z-[50] flex items-center gap-3 px-4 py-2.5 pt-safe shadow-lg animate-banner-slide-in
            ${
              globalAnnouncementType === 'alert'
                ? 'bg-amber-500/95 text-amber-950 border-b-2 border-amber-600'
                : globalAnnouncementType === 'success'
                ? 'bg-emerald-500/95 text-emerald-950 border-b-2 border-emerald-600'
                : 'bg-[#3a5ed8]/95 text-white border-b-2 border-indigo-700'
            }`
          }
        >
          <div className={`absolute left-0 top-0 h-full w-1 rounded-r ${
            globalAnnouncementType === 'alert' ? 'bg-amber-700' :
            globalAnnouncementType === 'success' ? 'bg-emerald-700' :
            'bg-[#00c0f3]'
          }`} />
          <div className="shrink-0 pl-2">
            {globalAnnouncementType === 'alert' ? (
              <AlertTriangle size={16} className="opacity-90" />
            ) : globalAnnouncementType === 'success' ? (
              <CheckCircle2 size={16} className="opacity-90" />
            ) : (
              <Info size={16} className="opacity-90" />
            )}
          </div>
          <span className={`hidden sm:inline-flex shrink-0 items-center px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-widest ${
            globalAnnouncementType === 'alert' ? 'bg-amber-700/30 text-amber-900' :
            globalAnnouncementType === 'success' ? 'bg-emerald-700/30 text-emerald-900' :
            'bg-white/20 text-white'
          }`}>
            {globalAnnouncement}
          </span>
          <p className="flex-1 text-xs md:text-sm font-semibold leading-snug text-center">
            {globalAnnouncement}
          </p>
          <button
            onClick={() => setAnnouncementDismissed(true)}
            aria-label="Dismiss announcement"
            className={`shrink-0 rounded-full p-1 transition-colors hover:bg-black/10 focus:outline-none focus:ring-2 ${
              globalAnnouncementType === 'alert' ? 'focus:ring-amber-700' :
              globalAnnouncementType === 'success' ? 'focus:ring-emerald-700' :
              'focus:ring-white/50'
            }`}
          >
            <X size={14} />
          </button>
        </div>
      )}

      <div className={`flex h-full w-full ${
        (!subscriptionActive || (subscriptionActive && daysRemaining > 0 && daysRemaining <= 5) || (globalAnnouncement && !announcementDismissed && (globalAnnouncementTarget === 'all' || (globalAnnouncementTarget === 'pro' && subscriptionActive) || (globalAnnouncementTarget === 'free' && !subscriptionActive))))
          ? 'pt-8 md:pt-10'
          : ''
      }`}>
        {error && <ErrorBanner error={error} onDismiss={() => setError(null)} />}
        {notification && (
          <NotificationToast message={notification} onClose={() => setNotification(null)} />
        )}
        {activePushToast && (
          <NotificationToast 
            title={activePushToast.title}
            message={activePushToast.message} 
            actionLabel={
              activePushToast.actionType === 'plan_submitted' ? 'Inspect & Vet Plan' :
              (activePushToast.actionType === 'plan_rejected' || activePushToast.title.includes('Revision')) ? 'Open & Revise Plan' :
              activePushToast.actionType === 'BEHAVIOUR_INCIDENT' ? 'Review & Direct' :
              activePushToast.actionType === 'BEHAVIOUR_FEEDBACK' ? 'View Directive' :
              activePushToast.link ? 'View Details' : undefined
            }
            onAction={() => {
              if (activePushToast.actionType === 'plan_rejected' || activePushToast.title.includes('Revision')) {
                handleOpenRevisionFromNotification(activePushToast);
              } else if (activePushToast.link) {
                handleDeepLink(activePushToast.link);
              } else if (activePushToast.actionType === 'plan_submitted') {
                setAdminPortalInitialTab('vetting');
                setShowSchoolAdminPortal(true);
              }
              setActivePushToast(null);
            }}
            onClose={() => setActivePushToast(null)} 
          />
        )}

      {/* Mobile / Unpinned Backdrop */}
      {isSidebarOpen && (
        <div 
          className={`fixed inset-0 bg-[#080a10]/60 backdrop-blur-sm z-40 animate-fade-in ${desktopSidebarPinned ? 'lg:hidden' : ''}`}
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Desktop In-Flow Pinned Sidebar */}
      {desktopSidebarPinned && (
        <div className="hidden lg:flex relative shrink-0 z-30 h-full overflow-hidden transition-all duration-300 ease-in-out">
          <Sidebar 
            activeTab={activeTab} setActiveTab={setActiveTab}
            topic={topic} setTopic={setTopic}
            grade={grade} setGrade={setGrade}
            subject={subject} setSubject={setSubject}
            duration={duration} setDuration={setDuration}
            standard={standard} setStandard={setStandard}
            diffProfile={diffProfile} setDiffProfile={setDiffProfile}
            assessmentFocus={assessmentFocus} setAssessmentFocus={setAssessmentFocus}
            selectedDays={selectedDays} setSelectedDays={setSelectedDays}
            quizDifficulty={quizDifficulty} setQuizDifficulty={setQuizDifficulty}
            quizQuestionCount={quizQuestionCount} setQuizQuestionCount={setQuizQuestionCount}
            onSubmit={handleGenerate}
            onGenerateWeekly={handleGenerateWeekly}
            onGenerateQuiz={handleGenerateQuiz}
            onCreateCustomQuiz={() => { setQuiz([]); setActiveTab(AppMode.RESOURCES); }}
            onGenerateSlides={handleGenerateSlides}
            onGenerateFromImage={handleGenerateFromImage}
            onGoToTermlyPlanner={() => setActiveTab(AppMode.TERMLY)}
            onSaveDraft={handleSaveDraft}
            onLoadDraft={handleLoadDraft}
            onLoadTemplate={handleLoadTemplate}
            onLogout={handleLogout}
            isLoading={isLoading} 
            loadingStatus={loadingStatus}
            notification={notification}
            currentTheme={currentTheme}
            onThemeChange={setCurrentTheme}
            onCloseMobile={() => setIsSidebarOpen(false)}
            subscriptionActive={subscriptionActive}
            onRequestPaywall={() => setShowPaywallModal(true)}
            user={user}
            userProfile={userProfile}
            forceDefaultMascot={forceDefaultMascot}
            onInstallApp={handleTeacherInstallApp}
            isAppStandalone={isAppStandalone}
            onOpenSchoolAdminPortal={() => setShowSchoolAdminPortal(true)}
            isHeadteacherUser={isHeadteacherUser}
            isCollapsed={desktopSidebarCollapsed}
            onToggleCollapse={() => {
              const next = !desktopSidebarCollapsed;
              setDesktopSidebarCollapsed(next);
              localStorage.setItem('teacherSuite_sidebar_collapsed', String(next));
            }}
            isPinned={desktopSidebarPinned}
            onTogglePin={() => {
              const next = !desktopSidebarPinned;
              setDesktopSidebarPinned(next);
              localStorage.setItem('teacherSuite_sidebar_pinned', String(next));
            }}
          />
        </div>
      )}

      {/* Floating / Mobile Drawer (used on mobile or when unpinned on desktop) */}
      <div className={`
        ${desktopSidebarPinned ? 'lg:hidden' : ''}
        fixed left-0 z-50 transition-all duration-300 ease-in-out
        ${(!subscriptionActive || (subscriptionActive && daysRemaining > 0 && daysRemaining <= 5) || (globalAnnouncement && !announcementDismissed && (globalAnnouncementTarget === 'all' || (globalAnnouncementTarget === 'pro' && subscriptionActive) || (globalAnnouncementTarget === 'free' && !subscriptionActive)))) ? 'top-8 md:top-10 h-[calc(100dvh-2rem)] md:h-[calc(100dvh-2.5rem)]' : 'top-0 h-[100dvh]'}
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <Sidebar 
          activeTab={activeTab} setActiveTab={(tab) => {
            setActiveTab(tab);
            setIsSidebarOpen(false);
          }}
          topic={topic} setTopic={setTopic}
          grade={grade} setGrade={setGrade}
          subject={subject} setSubject={setSubject}
          duration={duration} setDuration={setDuration}
          standard={standard} setStandard={setStandard}
          diffProfile={diffProfile} setDiffProfile={setDiffProfile}
          assessmentFocus={assessmentFocus} setAssessmentFocus={setAssessmentFocus}
          selectedDays={selectedDays} setSelectedDays={setSelectedDays}
          quizDifficulty={quizDifficulty} setQuizDifficulty={setQuizDifficulty}
          quizQuestionCount={quizQuestionCount} setQuizQuestionCount={setQuizQuestionCount}
          onSubmit={handleGenerate}
          onGenerateWeekly={handleGenerateWeekly}
          onGenerateQuiz={handleGenerateQuiz}
          onCreateCustomQuiz={() => { setQuiz([]); setActiveTab(AppMode.RESOURCES); }}
          onGenerateSlides={handleGenerateSlides}
          onGenerateFromImage={handleGenerateFromImage}
          onGoToTermlyPlanner={() => setActiveTab(AppMode.TERMLY)}
          onSaveDraft={handleSaveDraft}
          onLoadDraft={handleLoadDraft}
          onLoadTemplate={handleLoadTemplate}
          onLogout={handleLogout}
          isLoading={isLoading} 
          loadingStatus={loadingStatus}
          notification={notification}
          currentTheme={currentTheme}
          onThemeChange={setCurrentTheme}
          onCloseMobile={() => setIsSidebarOpen(false)}
          subscriptionActive={subscriptionActive}
          onRequestPaywall={() => setShowPaywallModal(true)}
          user={user}
          userProfile={userProfile}
          forceDefaultMascot={forceDefaultMascot}
          onInstallApp={handleTeacherInstallApp}
          isAppStandalone={isAppStandalone}
          onOpenSchoolAdminPortal={() => setShowSchoolAdminPortal(true)}
          isHeadteacherUser={isHeadteacherUser}
          isCollapsed={false}
          isPinned={desktopSidebarPinned}
          onTogglePin={() => {
            const next = !desktopSidebarPinned;
            setDesktopSidebarPinned(next);
            localStorage.setItem('teacherSuite_sidebar_pinned', String(next));
          }}
        />
      </div>
      
      <main className={`flex-1 h-full overflow-hidden flex flex-col relative ${currentTheme.bgBody}`}>
        
        {/* Single Unified Sleek Top Navigation Bar */}
        <header className={`px-4 lg:px-6 py-3 border-b shrink-0 z-[100] transition-colors backdrop-blur-md ${currentTheme.cardBg} ${currentTheme.cardBorder}`}>
          <div className="flex items-center justify-between gap-4">
            
            {/* Left: Sidebar Toggle, Brand & Active Page Title */}
            <div className="flex items-center gap-3 shrink-0">
              <button 
                onClick={() => {
                  if (window.innerWidth >= 1024 && desktopSidebarPinned) {
                    const next = !desktopSidebarCollapsed;
                    setDesktopSidebarCollapsed(next);
                    localStorage.setItem('teacherSuite_sidebar_collapsed', String(next));
                  } else {
                    setIsSidebarOpen(!isSidebarOpen);
                  }
                }}
                className={`p-2.5 rounded-xl border transition-all active:scale-95 cursor-pointer ${currentTheme.cardBorder} hover:bg-slate-500/10`}
                aria-label={
                  desktopSidebarPinned 
                    ? (desktopSidebarCollapsed ? "Expand Navigation Sidebar" : "Collapse Navigation Sidebar")
                    : "Toggle Navigation Sidebar"
                }
                title={
                  desktopSidebarPinned 
                    ? (desktopSidebarCollapsed ? "Expand Sidebar (Cmd+B)" : "Collapse Sidebar (Cmd+B)")
                    : "Toggle Navigation Sidebar"
                }
              >
                {desktopSidebarPinned ? (
                  desktopSidebarCollapsed ? (
                    <PanelLeftOpen size={18} className="text-indigo-400" />
                  ) : (
                    <PanelLeftClose size={18} />
                  )
                ) : (
                  <Menu size={18} />
                )}
              </button>
            </div>

            {/* Right: Actions Toolbar (Headteacher Portal Direct Trigger, Search, Quick Theme Switcher, Notifications, User Profile) */}
            <div className="flex items-center gap-2 shrink-0">

              {/* Direct Access to Headteacher & School Admin Portal — ONLY FOR VERIFIED HEADTEACHERS */}
              {isHeadteacherUser && (
                <button 
                  onClick={() => setShowSchoolAdminPortal(true)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border cursor-pointer ${
                    isDarkTheme(currentTheme.id)
                      ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
                  }`}
                  title="Open Headteacher Portal"
                >
                  <Shield size={14} className="text-indigo-500 shrink-0" />
                  <span className="hidden sm:inline">Headteacher Portal</span>
                </button>
              )}
              
              {/* Search Curriculum Button - Triggers Google Cloud Vertex AI Search Engine Widget */}
              <button 
                id="globalSearchTrigger"
                onClick={(e) => {
                  const widget = document.querySelector('gen-search-widget');
                  if (widget) {
                    // @ts-ignore
                    if (typeof widget.open === 'function') {
                      // @ts-ignore
                      widget.open();
                    }
                  }
                }}
                className={`flex items-center gap-2 px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors border cursor-pointer select-none ${currentTheme.badgeBg} ${currentTheme.badgeBorder}`}
                title="Search Curriculum (Cmd+K or Ctrl+K)"
              >
                <Search size={14} className="pointer-events-none" />
                <span className="hidden md:inline pointer-events-none">Search Curriculum</span>
                <kbd className="hidden lg:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono font-medium rounded bg-black/10 dark:bg-white/10 opacity-70 pointer-events-none">
                  ⌘K
                </kbd>
              </button>

              {/* Quick Theme Switcher Dropdown */}
              <div className="relative shrink-0" ref={themeMenuRef}>
                <button 
                  onClick={() => setIsThemeMenuOpen(!isThemeMenuOpen)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-extrabold shadow-sm transition-all active:scale-95 cursor-pointer ${currentTheme.badgeBg} ${currentTheme.badgeBorder}`}
                  title="Quick Theme Switcher"
                >
                  <span className={`w-2.5 h-2.5 rounded-full ${currentTheme.primaryBg} shadow-sm`} />
                  <span className="hidden md:inline">{currentTheme.name}</span>
                </button>

                {isThemeMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setIsThemeMenuOpen(false)} />
                    <div className={`absolute right-0 top-full mt-2 w-72 p-2.5 rounded-2xl border shadow-2xl z-[120] animate-in fade-in zoom-in-95 bg-white dark:bg-[#0f172a] ${currentTheme.cardBorder}`}>
                      <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                        <span>Switch Theme Palette</span>
                        <span className="font-mono text-[9px] lowercase bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-slate-500">10 themes</span>
                      </div>
                      <div className="py-1.5 max-h-[340px] overflow-y-auto custom-scrollbar space-y-1 pr-1">
                        {Object.values(themes).map(t => {
                          const isActive = currentTheme.id === t.id;
                          const isDark = isDarkTheme(t.id);
                          return (
                            <button
                              key={t.id}
                              onClick={() => {
                                setCurrentTheme(t);
                                setIsThemeMenuOpen(false);
                              }}
                              className={`w-full px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between transition-colors cursor-pointer ${
                                isActive 
                                  ? 'bg-indigo-500 text-white shadow-sm'
                                  : (isDarkTheme(currentTheme.id) ? 'text-slate-300 hover:bg-white/10' : 'text-slate-700 hover:bg-slate-100')
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <span className={`w-2.5 h-2.5 rounded-full ${t.primaryBg}`} />
                                <span>{t.name}</span>
                              </div>
                              <span className={`text-[9px] uppercase px-1.5 py-0.5 rounded font-bold ${isDark ? 'bg-indigo-500/20 text-indigo-300' : 'bg-slate-200 text-slate-700'}`}>
                                {isDark ? 'Dark' : 'Light'}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      <div className="pt-1.5 px-2 text-[10px] text-center text-slate-400 border-t border-slate-200/60 dark:border-slate-800/60">
                        Scroll to access dark & vibrant themes
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Notification Bell */}
              {user && (
                <button 
                  onClick={() => setIsNotificationCenterOpen(true)}
                  className={`relative p-2.5 rounded-xl border transition-all active:scale-95 ${currentTheme.cardBorder} hover:bg-slate-500/10`}
                  title="Notifications"
                >
                  <Bell size={18} />
                  {notifications.filter(n => !n.read).length > 0 && (
                    <span className="absolute top-1.5 right-1.5 flex h-2.5 w-2.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500 border-2 border-white dark:border-[#080a10]"></span>
                    </span>
                  )}
                </button>
              )}

              {/* Profile Shortcut */}
              <button
                onClick={() => setActiveTab(AppMode.SETTINGS)}
                className="w-9 h-9 rounded-xl border overflow-hidden shrink-0 transition-transform active:scale-95 shadow-sm ml-1"
                title="Settings & Profile"
              >
                {user?.photoURL && !forceDefaultMascot ? (
                  <img src={user.photoURL} alt="User avatar" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <img src={`https://api.navii.dev/avatar/${user?.uid || 'teacher'}-${userProfile.mascotSeed || 0}?size=64&tileBg=auto`} alt="Mascot Avatar" className="w-full h-full object-cover" />
                )}
              </button>
            </div>

          </div>
        </header>

        {isLoading && (
          <div className="h-1 w-full overflow-hidden bg-slate-200 dark:bg-[#111422] shrink-0">
            <div className="h-full w-1/3 bg-[#456ef4] animate-progress-indefinite"></div>
          </div>
        )}

        <div key={activeTab} className="flex-1 overflow-hidden relative flex flex-col pt-safe md:pt-0">
          <React.Suspense fallback={<SuspensePageSkeleton />}>
            <ErrorBoundary key={activeTab}>
          {activeTab === AppMode.DASHBOARD && (
            <Dashboard 
              history={history}
              timetable={timetable}
              lessons={lessons}
              subscriptionActive={subscriptionActive}
              onRequestPaywall={() => setShowPaywallModal(true)}
              onGenerateWeekly={() => {
                if (!subscriptionActive) {
                  setShowPaywallModal(true);
                  return;
                }
                setActiveTab(AppMode.WEEKLY);
              }}
              onFixLesson={(topicTitle, gradeLevel, subjectName, timetableEntryId, lessonSlotId) => {
                if (!subscriptionActive) {
                  setShowPaywallModal(true);
                  return;
                }
                setTopic(topicTitle || "Untitled topic");
                setGrade(gradeLevel);
                if (subjectName) setSubject(subjectName);
                if (lessonSlotId) setCurrentSlotId(lessonSlotId);
                setActiveTab(AppMode.PLANNER);
              }}
              onSetupTimetable={(preset) => {
                setTimetableInitialPreset(preset || null);
                setShowTimetableSetup(true);
              }}
              onDuplicateLesson={(lesson, targetEntry) => {
                 handleDuplicateLesson(lesson, targetEntry);
              }}
              onGenerateWeeklyLessons={handleGenerateWeeklyLessons}
              onEditLesson={handleEditLesson}
              onOpenHistoryEntry={handleLoadHistoryEntry}
              onOpenRevision={handleOpenRevision}
              onOpenAdminPortal={() => setShowSchoolAdminPortal(true)}
              onNavigateTab={(tab) => setActiveTab(tab as AppMode)}
              onOpenChalkboardNotes={(t, g, s) => {
                setChalkboardContext({ topic: t || topic, grade: g || grade, subject: s || subject });
                setShowChalkboardModal(true);
              }}
              activeAssignments={liveAssignments}
              theme={currentTheme}
              user={user}
            />
          )}
          {activeTab === AppMode.EXAM_BUILDER && (
            <FeatureGate 
              feature="exam_builder" 
              isPro={subscriptionActive} 
              isSchoolUser={Boolean(userProfile?.schoolName)} 
              isAdmin={isUserAdmin}
              isDark={isDarkTheme(currentTheme.id)}
              onRequestUpgrade={() => setShowPaywallModal(true)}
            >
              <ExamBuilderWizard
                onBackToDashboard={() => setActiveTab(AppMode.DASHBOARD)}
                userSchoolName={schoolFullData?.name || userProfile?.schoolName || 'BASIC EDUCATION SCHOOL'}
                user={user}
                setActiveTab={setActiveTab}
                theme={currentTheme}
              />
            </FeatureGate>
          )}
          {activeTab === AppMode.TERMLY && (
            <FeatureGate 
              feature="termly_scheme" 
              isPro={subscriptionActive} 
              isSchoolUser={Boolean(userProfile?.schoolName)} 
              isAdmin={isUserAdmin}
              isDark={isDarkTheme(currentTheme.id)}
              onRequestUpgrade={() => setShowPaywallModal(true)}
            >
              {!subscriptionActive ? (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-slate-950/5">
                  <div className="w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800">
                    <PaywallScreen 
                      user={user}
                      onSubscriptionActivated={() => {
                        handleSubscriptionActivated();
                        window.location.reload(); 
                      }}
                      onLogout={handleLogout}
                      isExpired={subscriptionExpired}
                    />
                  </div>
                </div>
              ) : (
                <SchemeOfWorkModal 
                  user={user}
                  theme={currentTheme}
                  isFullPage={true} 
                  schoolData={schoolFullData || (userProfile?.schoolName ? { name: userProfile.schoolName } : undefined)}
                  onOpenExamBuilder={() => setActiveTab(AppMode.EXAM_BUILDER)}
                  onSelectWeekForLesson={(wTopic, wGrade, wSubject, wStandard) => {
                    setTopic(wTopic);
                    setGrade(wGrade as any);
                    setSubject(wSubject);
                    setStandard(wStandard);
                    setActiveTab(AppMode.PLANNER);
                  }}
                />
              )}
            </FeatureGate>
          )}
          {activeTab === AppMode.PLANNER && (
            <FeatureGate 
              feature="lesson_planner" 
              isPro={subscriptionActive} 
              isSchoolUser={Boolean(userProfile?.schoolName)} 
              isAdmin={isUserAdmin}
              isDark={isDarkTheme(currentTheme.id)}
              onRequestUpgrade={() => setShowPaywallModal(true)}
            >
              {!subscriptionActive ? (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-slate-950/5">
                  <div className="w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800">
                    <PaywallScreen 
                      user={user}
                      onSubscriptionActivated={() => {
                        handleSubscriptionActivated();
                        window.location.reload(); 
                      }}
                      onLogout={handleLogout}
                      isExpired={subscriptionExpired}
                    />
                  </div>
                </div>
              ) : (
                <LessonDisplay 
                  plan={lessonPlan} 
                  isLoading={isLoading} 
                  loadingStatus={loadingStatus}
                  error={error}
                  onDismissError={() => setError(null)}
                  theme={currentTheme}
                  onThemeChange={setCurrentTheme}
                  onPlanUpdate={handleLessonPlanUpdate}
                  onNotify={showNotification}
                  user={user}
                  schoolData={schoolFullData || (userProfile?.schoolName ? { name: userProfile.schoolName } : undefined)}
                  revisionFeedback={revisionContext?.feedback}
                  revisionPlanId={revisionContext?.planId}
                  revisionVettedBy={revisionContext?.vettedBy}
                  topic={topic}
                  setTopic={setTopic}
                  grade={grade}
                  setGrade={setGrade}
                  subject={subject}
                  setSubject={setSubject}
                  duration={duration}
                  setDuration={setDuration}
                  standard={standard}
                  setStandard={setStandard}
                  diffProfile={diffProfile}
                  setDiffProfile={setDiffProfile}
                  assessmentFocus={assessmentFocus}
                  setAssessmentFocus={setAssessmentFocus}
                  onSubmit={handleGenerate}
                  onNavigateTab={(mode) => setActiveTab(mode as AppMode)}
                  onOpenChalkboardNotes={() => setShowChalkboardModal(true)}
                  savedHistory={history}
                  onOpenHistoryEntry={handleLoadHistoryEntry}
                  onNewPlan={handleNewLessonPlan}
                />
              )}
            </FeatureGate>
          )}

          {activeTab === AppMode.WEEKLY && (
            <FeatureGate 
              feature="weekly_planner" 
              isPro={subscriptionActive} 
              isSchoolUser={Boolean(userProfile?.schoolName)} 
              isAdmin={isUserAdmin}
              isDark={isDarkTheme(currentTheme.id)}
              onRequestUpgrade={() => setShowPaywallModal(true)}
            >
              {!subscriptionActive ? (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-slate-950/5">
                  <div className="w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800">
                    <PaywallScreen 
                      user={user}
                      onSubscriptionActivated={() => {
                        handleSubscriptionActivated();
                        window.location.reload(); 
                      }}
                      onLogout={handleLogout}
                      isExpired={subscriptionExpired}
                    />
                  </div>
                </div>
              ) : (
                <WeeklyDisplay 
                  plan={weeklyPlan} 
                  isLoading={isLoading} 
                  loadingStatus={loadingStatus}
                  theme={currentTheme}
                  onPlanUpdate={setWeeklyPlan}
                  topic={topic}
                  setTopic={setTopic}
                  grade={grade}
                  setGrade={setGrade}
                  subject={subject}
                  setSubject={setSubject}
                  selectedDays={selectedDays}
                  setSelectedDays={setSelectedDays}
                  onGenerate={handleGenerateWeekly}
                  onNewPlan={() => setWeeklyPlan(null)}
                  savedHistory={history}
                  onOpenHistoryEntry={handleLoadHistoryEntry}
                />
              )}
            </FeatureGate>
          )}

          {activeTab === AppMode.RESOURCES && (
            <FeatureGate 
              feature="quiz_generator" 
              isPro={subscriptionActive} 
              isSchoolUser={Boolean(userProfile?.schoolName)} 
              isAdmin={isUserAdmin}
              isDark={isDarkTheme(currentTheme.id)}
              onRequestUpgrade={() => setShowPaywallModal(true)}
            >
              {!subscriptionActive ? (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-slate-950/5">
                  <div className="w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800">
                    <PaywallScreen 
                      user={user}
                      onSubscriptionActivated={() => {
                        handleSubscriptionActivated();
                        window.location.reload(); 
                      }}
                      onLogout={handleLogout}
                      isExpired={subscriptionExpired}
                    />
                  </div>
                </div>
              ) : (
                <ResourcesDisplay 
                  topic={topic}
                  setTopic={setTopic}
                  grade={grade}
                  setGrade={setGrade}
                  subject={subject}
                  setSubject={setSubject}
                  quizDifficulty={quizDifficulty}
                  setQuizDifficulty={setQuizDifficulty}
                  quiz={quiz} 
                  slides={slides} 
                  lessonPlan={lessonPlan}
                  isLoading={isLoading} 
                  loadingStatus={loadingStatus}
                  theme={currentTheme}
                  onSlidesUpdate={setSlides}
                  onQuizUpdate={setQuiz}
                  onPlanUpdate={setLessonPlan}
                  setActiveTab={setActiveTab}
                  quizQuestionCount={quizQuestionCount}
                  setQuizQuestionCount={setQuizQuestionCount}
                  onGenerateQuiz={handleGenerateQuiz}
                  onGenerateSlides={handleGenerateSlides}
                  onNewPlan={() => {
                    setQuiz(null);
                    setSlides(null);
                  }}
                  savedHistory={history}
                  onOpenHistoryEntry={handleLoadHistoryEntry}
                  hasTopicForResources={topic.trim().length > 0}
                  onSaveQuizResult={handleSaveQuizResult}
                />
              )}
            </FeatureGate>
          )}

          {activeTab === AppMode.QUIZ_RESULT && quizResultView && (
            <QuizResultsDisplay 
              quizResult={quizResultView}
              theme={currentTheme}
              isDark={isDarkTheme(currentTheme.id)}
              onClose={() => setActiveTab(AppMode.HISTORY)}
              onReuseQuiz={(result) => {
                setQuiz(result.questions);
                setTopic(result.topic);
                setQuizResultView(null);
                setActiveTab(AppMode.RESOURCES);
                showNotification("Assignment loaded into Resources tab for reuse.");
              }}
            />
          )}

          {activeTab === AppMode.SCANNED_PLAN && (
            <FeatureGate 
              feature="handwriting_ocr" 
              isPro={subscriptionActive} 
              isSchoolUser={Boolean(userProfile?.schoolName)} 
              isAdmin={isUserAdmin}
              isDark={isDarkTheme(currentTheme.id)}
              onRequestUpgrade={() => setShowPaywallModal(true)}
            >
              {!subscriptionActive ? (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-slate-950/5">
                  <div className="w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800">
                    <PaywallScreen 
                      user={user}
                      onSubscriptionActivated={() => {
                        handleSubscriptionActivated();
                        window.location.reload(); 
                      }}
                      onLogout={handleLogout}
                      isExpired={subscriptionExpired}
                    />
                  </div>
                </div>
              ) : (
                <ScannedPlanDisplay 
                  plan={scannedPlan} 
                  isLoading={isLoading} 
                  loadingStatus={loadingStatus}
                  theme={currentTheme}
                  onPlanUpdate={handleScannedPlanUpdate}
                  onScanImage={handleGenerateFromImage}
                  onNewPlan={() => setScannedPlan(null)}
                  savedHistory={history}
                  onOpenHistoryEntry={handleLoadHistoryEntry}
                />
              )}
            </FeatureGate>
          )}

          {activeTab === AppMode.CLASS_MESSAGING && (
            <FeatureGate 
              feature="student_messaging" 
              isPro={subscriptionActive} 
              isSchoolUser={Boolean(userProfile?.schoolName)} 
              isAdmin={isUserAdmin}
              isDark={isDarkTheme(currentTheme.id)}
              onRequestUpgrade={() => setShowPaywallModal(true)}
            >
              {!subscriptionActive ? (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-slate-950/5">
                  <div className="w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800">
                    <PaywallScreen 
                      user={user}
                      onSubscriptionActivated={() => {
                        handleSubscriptionActivated();
                        window.location.reload(); 
                      }}
                      onLogout={handleLogout}
                      isExpired={subscriptionExpired}
                    />
                  </div>
                </div>
              ) : (
                <ClassMessaging theme={currentTheme} history={history} />
              )}
            </FeatureGate>
          )}

          {activeTab === AppMode.STUDENT_MANAGEMENT && (
            <FeatureGate 
              feature="student_portal_access" 
              isPro={subscriptionActive} 
              isSchoolUser={Boolean(userProfile?.schoolName)} 
              isAdmin={isUserAdmin}
              isDark={isDarkTheme(currentTheme.id)}
              onRequestUpgrade={() => setShowPaywallModal(true)}
            >
              {!subscriptionActive ? (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-slate-950/5">
                  <div className="w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800">
                    <PaywallScreen 
                      user={user}
                      onSubscriptionActivated={() => {
                        handleSubscriptionActivated();
                        window.location.reload(); 
                      }}
                      onLogout={handleLogout}
                      isExpired={subscriptionExpired}
                    />
                  </div>
                </div>
              ) : (
                <StudentManagement 
                  currentTheme={currentTheme} 
                  history={history} 
                  schoolName={schoolFullData?.name || userProfile?.schoolName}
                />
              )}
            </FeatureGate>
          )}

          {activeTab === AppMode.BEHAVIOUR_TRACKER && (
            <FeatureGate 
              feature="student_portal_access" 
              isPro={subscriptionActive} 
              isSchoolUser={Boolean(userProfile?.schoolName)} 
              isAdmin={isUserAdmin}
              isDark={isDarkTheme(currentTheme.id)}
              onRequestUpgrade={() => setShowPaywallModal(true)}
            >
              {!subscriptionActive ? (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-slate-950/5">
                  <div className="w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800">
                    <PaywallScreen 
                      user={user}
                      onSubscriptionActivated={() => {
                        handleSubscriptionActivated();
                        window.location.reload(); 
                      }}
                      onLogout={handleLogout}
                      isExpired={subscriptionExpired}
                    />
                  </div>
                </div>
              ) : (
                <LearnerBehaviourTracker 
                  currentTheme={currentTheme} 
                  history={history} 
                  onNavigateToHeadteacherPortal={() => setShowSchoolAdminPortal(true)}
                  highlightStudentId={behaviourHighlightStudentId}
                  highlightIncidentId={behaviourHighlightIncidentId}
                />
              )}
            </FeatureGate>
          )}

          {activeTab === AppMode.ACTIVE_ASSIGNMENTS && (
            <FeatureGate 
              feature="active_assignments" 
              isPro={subscriptionActive} 
              isSchoolUser={Boolean(userProfile?.schoolName)} 
              isAdmin={isUserAdmin}
              isDark={isDarkTheme(currentTheme.id)}
              onRequestUpgrade={() => setShowPaywallModal(true)}
            >
              {!subscriptionActive ? (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-slate-950/5">
                  <div className="w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800">
                    <PaywallScreen 
                      user={user}
                      onSubscriptionActivated={() => {
                        handleSubscriptionActivated();
                        window.location.reload(); 
                      }}
                      onLogout={handleLogout}
                      isExpired={subscriptionExpired}
                    />
                  </div>
                </div>
              ) : (
                <ActiveAssignments 
                    theme={currentTheme}
                    onSaveQuizResult={(result) => {
                        addToHistory('quiz_result', result.topic, 'Mixed', result);
                        setActiveTab(AppMode.HISTORY);
                    }}
                />
              )}
            </FeatureGate>
          )}

          {activeTab === AppMode.HISTORY && (
            <HistoryDisplay 
              theme={currentTheme} 
              history={history} 
              setHistory={(newHistory) => {
                setHistory(newHistory);
                localStorage.setItem('teacherSuite_history', JSON.stringify(newHistory));
              }}
              onLoadHistoryEntry={handleLoadHistoryEntry} 
              userId={user?.uid}
              schoolId={userProfile?.school_id}
              onOpenRevision={handleOpenRevision}
              onDeleteHistoryEntry={async (id) => {
                if (window.confirm("Are you sure you want to delete this saved entry?")) {
                  const updatedHistory = history.filter(item => item.id !== id);
                  setHistory(updatedHistory);
                  localStorage.setItem('teacherSuite_history', JSON.stringify(updatedHistory));
                  if (user) {
                    try {
                      await deleteDoc(doc(db, 'users', user.uid, 'history', id));
                      if (userProfile?.school_id) {
                        await deleteDoc(doc(db, 'schools', userProfile.school_id, 'submitted_plans', id));
                      }
                    } catch (e) {
                      console.error("Failed to delete history entry from Firestore:", e);
                    }
                  }
                }
              }}
            />
          )}

          {activeTab === AppMode.SETTINGS && (
            <Settings 
              user={user} 
              currentTheme={currentTheme} 
              setCurrentTheme={setCurrentTheme}
              onLogout={handleLogout}
              subscriptionExpiryDate={subscriptionExpiryDate}
              userProfile={userProfile}
              setUserProfile={setUserProfile}
              forceDefaultMascot={forceDefaultMascot}
              onOpenSchoolAdminPortal={isHeadteacherUser ? () => setShowSchoolAdminPortal(true) : undefined}
            />
          )}
          {activeTab === AppMode.CLASS_ANALYTICS && (
            <FeatureGate 
              feature="class_analytics" 
              isPro={subscriptionActive} 
              isSchoolUser={Boolean(userProfile?.schoolName)} 
              isAdmin={isUserAdmin}
              isDark={isDarkTheme(currentTheme.id)}
              onRequestUpgrade={() => setShowPaywallModal(true)}
            >
              {!subscriptionActive ? (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-slate-950/5">
                  <div className="w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800">
                    <PaywallScreen 
                      user={user}
                      onSubscriptionActivated={() => {
                        handleSubscriptionActivated();
                        window.location.reload(); 
                      }}
                      onLogout={handleLogout}
                      isExpired={subscriptionExpired}
                    />
                  </div>
                </div>
              ) : (
                <ClassAnalytics 
                  history={history} 
                  theme={currentTheme} 
                />
              )}
            </FeatureGate>
          )}

          {activeTab === AppMode.PUBLIC_LIBRARY && (
            <FeatureGate 
              feature="public_library" 
              isPro={subscriptionActive} 
              isSchoolUser={Boolean(userProfile?.schoolName)} 
              isAdmin={isUserAdmin}
              isDark={isDarkTheme(currentTheme.id)}
              onRequestUpgrade={() => setShowPaywallModal(true)}
            >
              {!subscriptionActive ? (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-slate-950/5">
                  <div className="w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800">
                    <PaywallScreen 
                      user={user}
                      onSubscriptionActivated={() => {
                        handleSubscriptionActivated();
                        window.location.reload(); 
                      }}
                      onLogout={handleLogout}
                      isExpired={subscriptionExpired}
                    />
                  </div>
                </div>
              ) : (
                <PublicLibrary 
                  theme={currentTheme} 
                  onClonePlan={(plan) => {
                     setLessonPlan(plan);
                     setTopic(plan.topic || '');
                     setGrade(plan.gradeLevel || GradeLevel.G4);
                     setSubject(plan.subject || '');
                     setDuration(plan.duration || Duration.MIN_60);
                     setActiveTab(AppMode.PLANNER);
                     showNotification("Plan cloned from library.");
                  }}
                />
              )}
            </FeatureGate>
          )}

          {activeTab === AppMode.MODULE_LIBRARY && (
            <FeatureGate 
              feature="interactive_modules" 
              isPro={subscriptionActive} 
              isSchoolUser={Boolean(userProfile?.schoolName)} 
              isAdmin={isUserAdmin}
              isDark={isDarkTheme(currentTheme.id)}
              onRequestUpgrade={() => setShowPaywallModal(true)}
            >
              {!subscriptionActive ? (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-slate-950/5">
                  <div className="w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800">
                    <PaywallScreen 
                      user={user}
                      onSubscriptionActivated={() => {
                        handleSubscriptionActivated();
                        window.location.reload(); 
                      }}
                      onLogout={handleLogout}
                      isExpired={subscriptionExpired}
                    />
                  </div>
                </div>
              ) : (
                <ModuleLibrary theme={currentTheme} />
              )}
            </FeatureGate>
          )}
            </ErrorBoundary>
          </React.Suspense>
        </div>

        {/* Sleek Mobile Bottom Navigation Bar (Hidden on Desktop) */}
        <nav 
          aria-label="Mobile Bottom Navigation"
          className={`lg:hidden shrink-0 border-t z-30 transition-colors backdrop-blur-lg ${
            isDarkTheme(currentTheme.id) 
              ? 'bg-[#0f1422]/95 border-slate-800' 
              : 'bg-white/95 border-slate-200 shadow-lg'
          }`}
          style={{ paddingBottom: 'max(0.4rem, env(safe-area-inset-bottom))' }}
        >
          <div className="grid grid-cols-5 items-center py-1.5 px-1">
            <button
              type="button"
              onClick={() => setActiveTab(AppMode.DASHBOARD)}
              className={`flex flex-col items-center justify-center gap-1 py-1.5 px-1 rounded-xl transition-all active:scale-95 cursor-pointer ${
                activeTab === AppMode.DASHBOARD
                  ? 'text-indigo-500 font-bold'
                  : isDarkTheme(currentTheme.id) ? 'text-slate-400 hover:text-slate-200' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <LayoutDashboard size={18} className={activeTab === AppMode.DASHBOARD ? 'stroke-[2.5]' : ''} />
              <span className="text-[10px] tracking-tight">Dashboard</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab(AppMode.PLANNER)}
              className={`flex flex-col items-center justify-center gap-1 py-1.5 px-1 rounded-xl transition-all active:scale-95 cursor-pointer ${
                activeTab === AppMode.PLANNER
                  ? 'text-indigo-500 font-bold'
                  : isDarkTheme(currentTheme.id) ? 'text-slate-400 hover:text-slate-200' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <FileText size={18} className={activeTab === AppMode.PLANNER ? 'stroke-[2.5]' : ''} />
              <span className="text-[10px] tracking-tight">Planner</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab(AppMode.WEEKLY)}
              className={`flex flex-col items-center justify-center gap-1 py-1.5 px-1 rounded-xl transition-all active:scale-95 cursor-pointer ${
                activeTab === AppMode.WEEKLY
                  ? 'text-indigo-500 font-bold'
                  : isDarkTheme(currentTheme.id) ? 'text-slate-400 hover:text-slate-200' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Calendar size={18} className={activeTab === AppMode.WEEKLY ? 'stroke-[2.5]' : ''} />
              <span className="text-[10px] tracking-tight">Weekly</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab(AppMode.EXAM_BUILDER)}
              className={`flex flex-col items-center justify-center gap-1 py-1.5 px-1 rounded-xl transition-all active:scale-95 cursor-pointer ${
                activeTab === AppMode.EXAM_BUILDER
                  ? 'text-indigo-500 font-bold'
                  : isDarkTheme(currentTheme.id) ? 'text-slate-400 hover:text-slate-200' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <GraduationCap size={18} className={activeTab === AppMode.EXAM_BUILDER ? 'stroke-[2.5]' : ''} />
              <span className="text-[10px] tracking-tight">Exams</span>
            </button>

            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              className={`flex flex-col items-center justify-center gap-1 py-1.5 px-1 rounded-xl transition-all active:scale-95 cursor-pointer ${
                isSidebarOpen
                  ? 'text-indigo-500 font-bold'
                  : isDarkTheme(currentTheme.id) ? 'text-slate-400 hover:text-slate-200' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Menu size={18} />
              <span className="text-[10px] tracking-tight">More</span>
            </button>
          </div>
        </nav>
      </main>
      <NotificationCenter
        isOpen={isNotificationCenterOpen}
        onClose={() => setIsNotificationCenterOpen(false)}
        notifications={notifications}
        onMarkAsRead={(id) => user && markAsRead(user.uid, id)}
        onMarkAllAsRead={() => user && markAllAsRead(user.uid)}
        onDelete={(id) => user && deleteNotification(user.uid, id)}
        isDark={isDarkTheme(currentTheme.id)}
        theme={currentTheme}
        onNavigate={handleDeepLink}
        onOpenRevision={handleOpenRevisionFromNotification}
        onOpenAdminPortal={() => {
          setAdminPortalInitialTab('vetting');
          setShowSchoolAdminPortal(true);
        }}
        isPushEnabled={!!userProfile.fcmToken}
        onEnablePush={async () => {
          if (user) {
            const token = await requestFCMToken(user.uid);
            if (token) {
              setUserProfile(prev => ({ ...prev, fcmToken: token }));
              showNotification("Push Notifications Enabled!");
            } else {
              alert("Failed to enable push notifications. You may need to grant permission in your browser settings.");
            }
          }
        }}
      />
      
      <ChalkboardNotesModal
        isOpen={showChalkboardModal}
        onClose={() => setShowChalkboardModal(false)}
        initialTopic={chalkboardContext?.topic || topic}
        initialGrade={chalkboardContext?.grade || grade}
        initialSubject={chalkboardContext?.subject || subject}
        lessonPlanContext={lessonPlan}
        theme={currentTheme}
        isDark={isDarkTheme(currentTheme.id)}
        user={user}
      />
      
      </div>
    </div>
  );
};

export default App;
