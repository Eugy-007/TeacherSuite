import React, { useState, useEffect, useRef } from 'react';
import { db, storage } from '../services/firebase';
import { doc, getDoc, updateDoc, onSnapshot, setDoc, arrayUnion, increment, collection, query, addDoc, getDocs, where, collectionGroup, deleteDoc, FieldPath, getCountFromServer, deleteField, arrayRemove, limit } from 'firebase/firestore';
import { ModuleViewer } from './ModuleViewer';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { ActiveQuiz, StudentProgress, StudentProfileDoc, Badge, StudentMessage, StudentNotification, QuizHistoryEntry } from '../types';

import { CheckCircle2, AlertCircle, Loader2, XCircle, Flame, Music, ChevronDown, ChevronUp, Lightbulb, Trophy, Target, Zap, Sparkles, Home, BookOpen, TrendingUp, MessageSquare, Bell, PlaySquare, Clock, Send, Edit2, X, Layers, BookCopy, LogOut, Image as ImageIcon, ShoppingCart, Paintbrush, Rocket, Eye, EyeOff, GraduationCap, Trash2, PlayCircle, Download, Smartphone, RotateCcw, Volume2, VolumeX, ArrowRight, Award, Printer, Lock, User as UserIcon, Mail, KeyRound, Users, Sun, Moon } from 'lucide-react';
import confetti from 'canvas-confetti';
import { generateGeminiResponse } from '../services/geminiService';
import { NotificationToast } from './NotificationToast';
import { FlashcardViewer } from './FlashcardViewer';
import { FlashcardDeck, FlashcardSet } from '../types';
import { themes } from '../themes';
import { UserSubscriptionTable } from './UserSubscriptionTable';
import { useDialog } from './GlobalDialogContext';
import { useToast } from './GlobalToastContext';
import { motion, AnimatePresence } from 'motion/react';
import { useAppControl } from '../hooks/useAppControl';

import { auth } from '../services/firebase';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, onAuthStateChanged, signOut, User } from 'firebase/auth';

const AVATARS = ['Nova', 'Orion', 'Luna', 'Cosmo', 'Stella', 'Astro', 'Leo', 'Lyra', 'Draco', 'Vega', 'Sirius', 'Rigel'];

const TITLES = [
  { id: 'novice', name: 'Novice Explorer', cost: 100 },
  { id: 'scholar', name: 'Curious Scholar', cost: 500 },
  { id: 'speed', name: 'Speed Demon', cost: 1000 },
  { id: 'focused', name: 'Focused Learner', cost: 1500 },
  { id: 'wizard', name: 'Math Wizard', cost: 2500 },
  { id: 'hero', name: 'Homework Hero', cost: 3500 },
  { id: 'master', name: 'Quiz Master', cost: 5000 },
  { id: 'legend', name: 'Living Legend', cost: 10000 },
];

let sharedAudioCtx: AudioContext | null = null;

const getAudioContext = () => {
  try {
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtxClass) {
        sharedAudioCtx = new AudioCtxClass();
      }
    }
    if (sharedAudioCtx && sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch (e) {
    return null;
  }
};

const playSound = (type: 'correct' | 'incorrect') => {
  if (typeof window !== 'undefined' && localStorage.getItem('student_portal_muted') === 'true') {
    return;
  }
  try {
    const audioCtx = getAudioContext();
    if (!audioCtx) return;

    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    if (type === 'correct') {
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(523.25, audioCtx.currentTime); // C5
      oscillator.frequency.setValueAtTime(659.25, audioCtx.currentTime + 0.1); // E5
      oscillator.frequency.setValueAtTime(783.99, audioCtx.currentTime + 0.2); // G5
      gainNode.gain.setValueAtTime(0.2, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
      oscillator.start();
      oscillator.stop(audioCtx.currentTime + 0.4);
    } else {
      oscillator.type = 'triangle';
      oscillator.frequency.setValueAtTime(160, audioCtx.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(110, audioCtx.currentTime + 0.25);
      gainNode.gain.setValueAtTime(0.15, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.25);
      oscillator.start();
      oscillator.stop(audioCtx.currentTime + 0.25);
    }
  } catch (e) {
    console.error("Audio playback failed", e);
  }
};

const triggerHaptic = (pattern: number | number[] = 50) => {
  if (typeof window !== 'undefined' && localStorage.getItem('student_portal_muted') === 'true') {
    return;
  }
  try {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(pattern);
    }
  } catch (e) {
    // Ignore if not supported or permission denied
  }
};

const sanitizeText = (str: string): string => {
  if (!str) return '';
  let res = str.trim();
  // Strip code block fence tags like ```text or ```
  res = res.replace(/^```[a-zA-Z]*\n?/, '').replace(/\n?```$/, '').trim();
  // Strip leading or trailing single/double backticks
  res = res.replace(/^`+|`+$/g, '').trim();
  return res;
};

const formatStudentDisplayName = (fullName: string, short = false): string => {
  if (!fullName) return 'Student';
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 0) return 'Student';
  if (short) {
    const first = parts[0];
    return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
  }
  const formatted = parts.slice(0, 2).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
  return formatted;
};

const getQuestionText = (q: any): string => {
  if (!q) return 'No question text provided';
  let raw = '';
  if (typeof q.question === 'string' && q.question.trim()) raw = q.question;
  else if (typeof q.title === 'string' && q.title.trim()) raw = q.title;
  else if (typeof q.prompt === 'string' && q.prompt.trim()) raw = q.prompt;
  else if (typeof q.text === 'string' && q.text.trim()) raw = q.text;
  else if (typeof q.statement === 'string' && q.statement.trim()) raw = q.statement;
  else if (typeof q.body === 'string' && q.body.trim()) raw = q.body;
  else if (Array.isArray(q.content)) raw = q.content.join(' ');
  else if (typeof q.content === 'string' && q.content.trim()) raw = q.content;

  const cleaned = sanitizeText(raw);
  return cleaned || 'No question text provided';
};

const FUN_MESSAGES = [
  "Did you know? Octopuses have three hearts!",
  "Get ready to show what you know...",
  "Take a deep breath. You've got this!",
  "Fun fact: Honey never spoils.",
  "Teacher is preparing the next challenge...",
  "Did you know? Bananas are berries, but strawberries aren't!",
  "Loading awesome things...",
  "You're doing great!"
];

import { Component, ErrorInfo, ReactNode } from 'react';

class StudentPortalErrorBoundary extends Component<{children: ReactNode}, {hasError: boolean, error: Error | null}> {
  constructor(props: {children: ReactNode}) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("StudentPortal caught error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-black text-red-500 p-8 flex flex-col items-center justify-center font-mono">
          <h1 className="text-3xl font-bold mb-4">Client Error Encountered</h1>
          <p className="mb-4">Please screenshot this and send to support:</p>
          <pre className="bg-red-900/30 p-4 rounded overflow-auto max-w-full text-xs">
            {this.state.error?.toString()}
            <br />
            {this.state.error?.stack}
          </pre>
          <button onClick={() => window.location.reload()} className="mt-8 bg-red-600 text-white px-4 py-2 rounded">
            Reload Page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const SYSTEM_ACHIEVEMENTS: { id: string; name: string; icon: string; description: string; rarity: 'COMMON' | 'UNCOMMON' | 'RARE' | 'EPIC' | 'MYTHIC' | 'LEGENDARY'; category: string }[] = [
  { id: 'first_step', name: 'First Step', icon: '🚀', description: 'Completed your first quiz', rarity: 'COMMON', category: 'Quiz' },
  { id: 'perfect_score', name: 'Perfect Score', icon: '🎯', description: 'Scored 100% on a quiz', rarity: 'UNCOMMON', category: 'Quiz' },
  { id: 'consistent_learner', name: 'Consistent Learner', icon: '🔥', description: 'Completed 3 quizzes', rarity: 'UNCOMMON', category: 'Quiz' },
  { id: 'quiz_master', name: 'Quiz Master', icon: '⚡', description: 'Completed 10 quizzes', rarity: 'RARE', category: 'Quiz' },
  { id: 'streak_starter', name: 'Streak Starter', icon: '🔥', description: 'Maintained a 3-day active study streak', rarity: 'RARE', category: 'Streak' },
  { id: 'streak_legend', name: 'Streak Legend', icon: '👑', description: 'Maintained a 7-day active study streak', rarity: 'EPIC', category: 'Streak' },
  { id: 'bookworm', name: 'Bookworm', icon: '📚', description: 'Completed 3 interactive learning modules', rarity: 'RARE', category: 'Modules' },
  { id: 'scholar_mind', name: 'Scholar Mind', icon: '🧠', description: 'Completed 10 interactive learning modules', rarity: 'EPIC', category: 'Modules' },
  { id: 'point_collector', name: 'Point Collector', icon: '⭐', description: 'Accumulated 5,000 Total XP', rarity: 'RARE', category: 'Points' },
  { id: 'diamond_scholar', name: 'Diamond Scholar', icon: '💎', description: 'Accumulated 25,000 Total XP', rarity: 'EPIC', category: 'Points' },
  { id: 'universal_polymath', name: 'Universal Polymath', icon: '🌌', description: 'Accumulated 100,000 Total XP', rarity: 'LEGENDARY', category: 'Points' },
  { id: 'reward_collector', name: 'Reward Pioneer', icon: '🎁', description: 'Claimed your first real classroom gift pass', rarity: 'UNCOMMON', category: 'Rewards' },
  { id: 'pass_master', name: 'Pass Master', icon: '🎟️', description: 'Claimed 3 real classroom gift passes', rarity: 'RARE', category: 'Rewards' },
  { id: 'fashionista', name: 'Style Icon', icon: '🎨', description: 'Unlocked 5 custom avatars or themes', rarity: 'UNCOMMON', category: 'Customization' },
  { id: 'flawless_streak', name: 'Flawless Trio', icon: '🏅', description: 'Scored 100% on 3 consecutive quizzes', rarity: 'MYTHIC', category: 'Quiz' },
  { id: 'classroom_champion', name: 'Hall of Fame Legend', icon: '👑', description: 'Unlocked 10 achievement badges', rarity: 'LEGENDARY', category: 'General' },
];

const renderBadgeIcon = (iconStr: string, className: string = "w-8 h-8") => {
  switch (iconStr) {
    case '🎯': return <Target className={`${className} text-rose-500`} />;
    case '🔥': return <Flame className={`${className} text-orange-500`} />;
    case '🚀': return <Rocket className={`${className} text-purple-500`} />;
    case '⚡': return <Zap className={`${className} text-yellow-400`} />;
    case '🌟': case '👑': return <Trophy className={`${className} text-amber-400`} />;
    case '📚': case '🧠': case '📖': return <BookOpen className={`${className} text-indigo-400`} />;
    case '💎': case '🌌': case '⭐': return <Sparkles className={`${className} text-cyan-400`} />;
    case '🎁': case '🎟️': case '🏅': return <Award className={`${className} text-emerald-400`} />;
    case '🎨': return <Paintbrush className={`${className} text-pink-400`} />;
    default: 
      if (iconStr && iconStr.length <= 4) {
        return <span className={`${className} text-2xl flex items-center justify-center`}>{iconStr}</span>;
      }
      return <Trophy className={`${className} text-amber-500`} />;
  }
};

export const StudentPortalContent: React.FC = () => {
  const { confirm } = useDialog();
  const { showError, showSuccess } = useToast();
  const { config: appControl, isMaintenanceActive, isFeatureAllowed } = useAppControl();
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [focusedField, setFocusedField] = useState<'email' | 'password' | null>(null);
  const isLoginMode = authTab === 'login';
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [rememberMe, setRememberMe] = useState(true);
  const [isDark, setIsDark] = useState(() => {
    try {
      const stored = localStorage.getItem('sp_theme');
      if (stored) return stored === 'dark';
    } catch {}
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true;
  });
  const [pin, setPin] = useState('');
  const [avatar, setAvatar] = useState(AVATARS[0]);
  const [error, setError] = useState<string | null>(null);
  const [isJoining, setIsJoining] = useState(false);
  
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<any>(null);
  const [showIOSInstallGuide, setShowIOSInstallGuide] = useState(false);
  const [showDesktopInstallGuide, setShowDesktopInstallGuide] = useState(false);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [isAppStandalone, setIsAppStandalone] = useState(false);

  const [quizState, setQuizState] = useState<ActiveQuiz | null>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [isAnswerCorrect, setIsAnswerCorrect] = useState<boolean | null>(null);
  const [pointsEarned, setPointsEarned] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [showPointsAnim, setShowPointsAnim] = useState(false);
  const [waitingMessage, setWaitingMessage] = useState(FUN_MESSAGES[0]);
  const [questionStartTime, setQuestionStartTime] = useState<number>(Date.now());
  const [timeRemaining, setTimeRemaining] = useState(20000);
  const [showReview, setShowReview] = useState(false);
  const [expandedImage, setExpandedImage] = useState<string | null>(null);
  const [aiExplanations, setAiExplanations] = useState<string[]>([]);
  const [isLoadingExplanations, setIsLoadingExplanations] = useState(false);
  const [dueDateCountdown, setDueDateCountdown] = useState<string | null>(null);
  const [dueDateOverdue, setDueDateOverdue] = useState(false);
  const [profileStats, setProfileStats] = useState<StudentProfileDoc | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [unlockedBadges, setUnlockedBadges] = useState<Badge[]>([]);
  const [leaderboard, setLeaderboard] = useState<StudentProfileDoc[]>([]);
  
  const [activeTab, setActiveTab] = useState<'home' | 'assignments' | 'progress' | 'messages' | 'notifications' | 'modules' | 'leaderboard' | 'shop'>('home');
  const [homeworkQuizzes, setHomeworkQuizzes] = useState<{pin: string, quiz: ActiveQuiz}[]>([]);
  const [assignedModules, setAssignedModules] = useState<import('../types').InteractiveModule[]>([]);
  const [messages, setMessages] = useState<StudentMessage[]>([]);
  const [notifications, setNotifications] = useState<StudentNotification[]>([]);
  const [notifFilter, setNotifFilter] = useState<'all' | 'unread'>('all');
  const [isOffline, setIsOffline] = useState(typeof window !== 'undefined' ? !navigator.onLine : false);
  const [activeShopTab, setActiveShopTab] = useState<'mascots' | 'themes' | 'titles' | 'gifts'>('mascots');
  const [unlockedItem, setUnlockedItem] = useState<{ type: 'avatar' | 'theme' | 'title', id: string, name: string } | null>(null);
  const [claimedVoucher, setClaimedVoucher] = useState<{ id: string; title: string; code: string; cost: number; claimedAt: string; icon: string; desc: string } | null>(null);
  const [showVaultModal, setShowVaultModal] = useState(false);
  const [giftCategory, setGiftCategory] = useState<'all' | 'privileges' | 'honors' | 'merch'>('all');
  const [mascotFilter, setMascotFilter] = useState<'all' | 'COMMON' | 'RARE' | 'EPIC' | 'MYTHIC' | 'LEGENDARY'>('all');
  const [achievementCategory, setAchievementCategory] = useState<'all' | 'Quiz' | 'Streak' | 'Modules' | 'Points' | 'Rewards'>('all');
  const [selectedAchievement, setSelectedAchievement] = useState<typeof SYSTEM_ACHIEVEMENTS[0] | null>(null);
  const [showForgotModal, setShowForgotModal] = useState(false);
  
  const [isMuted, setIsMuted] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('student_portal_muted') === 'true';
    }
    return false;
  });

  const toggleMute = () => {
    setIsMuted(prev => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        localStorage.setItem('student_portal_muted', String(next));
      }
      return next;
    });
  };

  // Sync dark mode to <html> class and localStorage
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try { localStorage.setItem('sp_theme', isDark ? 'dark' : 'light'); } catch {}
  }, [isDark]);

  const studentKey = React.useMemo(() => {
    const fallbackName = profileStats?.name || name;
    if (!quizState?.students) return authUser?.uid || fallbackName;
    if (authUser?.uid) {
      if (quizState.students[authUser.uid]) return authUser.uid;
      const entries = Object.entries(quizState.students).filter(([k, v]: [string, any]) => v.profileId === authUser.uid);
      if (entries.length > 0) {
        const retakeEntry = entries.find(([k, v]: [string, any]) => v.retakeGranted && !v.completed);
        return retakeEntry ? retakeEntry[0] : entries[0][0];
      }
    }
    if (quizState.students[fallbackName]) return fallbackName;
    return authUser?.uid || fallbackName;
  }, [quizState?.students, authUser?.uid, profileStats?.name, name]);

  const getThemeClasses = (themeId?: string) => {
    if (!isDark) {
      switch (themeId) {
        case 'cyberpunk': return 'bg-[#faf5ff] text-slate-900';
        case 'ocean': return 'bg-[#f0f9ff] text-slate-900';
        case 'sunset': return 'bg-[#fff7ed] text-slate-900';
        case 'forest': return 'bg-[#f0fdf4] text-slate-900';
        default: return 'bg-[#f4fbf7] text-slate-900';
      }
    }
    switch (themeId) {
      case 'cyberpunk': return 'bg-[#0a0014] text-white';
      case 'ocean': return 'bg-[#00101a] text-white';
      case 'sunset': return 'bg-[#1a0808] text-white';
      case 'forest': return 'bg-[#00140a] text-white';
      default: return 'bg-[#080a10] text-white';
    }
  };
  
  const getThemeBackgroundDecorators = (themeId?: string) => {
    if (!isDark) {
      switch (themeId) {
        case 'cyberpunk': return (
          <>
            <div className="absolute top-[-20%] left-[-10%] w-[50vw] h-[50vw] rounded-full bg-fuchsia-300/20 blur-[80px]" />
            <div className="absolute bottom-[-20%] right-[-10%] w-[60vw] h-[60vw] rounded-full bg-cyan-300/20 blur-[80px]" />
          </>
        );
        case 'ocean': return (
          <>
            <div className="absolute top-[-20%] left-[-10%] w-[50vw] h-[50vw] rounded-full bg-cyan-300/25 blur-[80px]" />
            <div className="absolute bottom-[-20%] right-[-10%] w-[60vw] h-[60vw] rounded-full bg-blue-300/20 blur-[80px]" />
          </>
        );
        case 'sunset': return (
          <>
            <div className="absolute top-[-20%] left-[-10%] w-[50vw] h-[50vw] rounded-full bg-rose-300/25 blur-[80px]" />
            <div className="absolute bottom-[-20%] right-[-10%] w-[60vw] h-[60vw] rounded-full bg-amber-300/20 blur-[80px]" />
          </>
        );
        case 'forest': return (
          <>
            <div className="absolute top-[-20%] left-[-10%] w-[50vw] h-[50vw] rounded-full bg-emerald-300/25 blur-[80px]" />
            <div className="absolute bottom-[-20%] right-[-10%] w-[60vw] h-[60vw] rounded-full bg-teal-300/20 blur-[80px]" />
          </>
        );
        default: return (
          <>
            <div className="absolute top-[-20%] left-[-10%] w-[50vw] h-[50vw] rounded-full bg-emerald-300/20 blur-[80px]" />
            <div className="absolute bottom-[-20%] right-[-10%] w-[60vw] h-[60vw] rounded-full bg-teal-300/20 blur-[80px]" />
          </>
        );
      }
    }
    switch (themeId) {
      case 'cyberpunk': return (
        <>
          <div className="absolute top-[-20%] left-[-10%] w-[50vw] h-[50vw] rounded-full bg-fuchsia-900/20 blur-[80px]" />
          <div className="absolute bottom-[-20%] right-[-10%] w-[60vw] h-[60vw] rounded-full bg-cyan-900/10 blur-[80px]" />
        </>
      );
      case 'ocean': return (
        <>
          <div className="absolute top-[-20%] left-[-10%] w-[50vw] h-[50vw] rounded-full bg-cyan-900/20 blur-[80px]" />
          <div className="absolute bottom-[-20%] right-[-10%] w-[60vw] h-[60vw] rounded-full bg-blue-900/10 blur-[80px]" />
        </>
      );
      case 'sunset': return (
        <>
          <div className="absolute top-[-20%] left-[-10%] w-[50vw] h-[50vw] rounded-full bg-rose-900/20 blur-[80px]" />
          <div className="absolute bottom-[-20%] right-[-10%] w-[60vw] h-[60vw] rounded-full bg-amber-900/10 blur-[80px]" />
        </>
      );
      case 'forest': return (
        <>
          <div className="absolute top-[-20%] left-[-10%] w-[50vw] h-[50vw] rounded-full bg-emerald-900/20 blur-[80px]" />
          <div className="absolute bottom-[-20%] right-[-10%] w-[60vw] h-[60vw] rounded-full bg-teal-900/10 blur-[80px]" />
        </>
      );
      default: return (
        <>
          <div className="absolute top-[-20%] left-[-10%] w-[50vw] h-[50vw] rounded-full bg-indigo-900/20 blur-[80px]" />
          <div className="absolute bottom-[-20%] right-[-10%] w-[60vw] h-[60vw] rounded-full bg-emerald-900/10 blur-[80px]" />
        </>
      );
    }
  };

  const [replyBody, setReplyBody] = useState('');
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editBody, setEditBody] = useState('');
  const [replyImageFile, setReplyImageFile] = useState<File | null>(null);
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [isUploadingReply, setIsUploadingReply] = useState(false);
  const [selectedTeacherId, setSelectedTeacherId] = useState<string | null>(null);

  const [viewingFlashcards, setViewingFlashcards] = useState<FlashcardDeck | FlashcardSet | null>(null);
  const [viewingModule, setViewingModule] = useState<import('../types').InteractiveModule | null>(null);
  const [selectedHistoryResult, setSelectedHistoryResult] = useState<QuizHistoryEntry | null>(null);
  const [isLoadingHistoryResult, setIsLoadingHistoryResult] = useState<string | null>(null);
  const [historyFilter, setHistoryFilter] = useState<'all' | 'perfect' | 'review'>('all');
  const [taskFilter, setTaskFilter] = useState<'all' | 'pending' | 'completed'>('all');

  const [teacherNames, setTeacherNames] = useState<Record<string, string>>({});
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activeTab === 'messages' && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, activeTab, selectedTeacherId]);

  const getSubjectIcon = (subject: string) => {
    const s = subject?.toLowerCase() || '';
    if (s.includes('science')) return '🧪';
    if (s.includes('math')) return '🔢';
    if (s.includes('art')) return '🎨';
    if (s.includes('english') || s.includes('literacy') || s.includes('writing')) return '📖';
    if (s.includes('history')) return '🏛️';
    if (s.includes('geo')) return '🌍';
    if (s.includes('music')) return '🎵';
    if (s.includes('pe') || s.includes('phys')) return '⚽';
    if (s.includes('tech') || s.includes('computer')) return '💻';
    return '📚';
  };

  useEffect(() => {
    const fetchTeacherNames = async () => {
      const uids = Array.from(new Set(messages.map(m => m.teacherId).filter(Boolean))) as string[];
      if (uids.length === 0) return;
      const names: Record<string, string> = {};
      await Promise.all(uids.map(async (uid) => {
        try {
          const userDoc = await getDoc(doc(db, 'users', uid));
          if (userDoc.exists()) {
            names[uid] = userDoc.data().displayName || '';
          }
        } catch (e) { console.error(e); }
      }));
      setTeacherNames(names);
    };
    if (messages.length > 0) {
      fetchTeacherNames();
    }
  }, [messages]);

  const messageThreads = React.useMemo(() => {
    const map = new Map<string, { teacherName: string, messages: StudentMessage[], lastMessageAt: number, unreadCount: number }>();
    messages.forEach(m => {
      const tId = m.teacherId || 'legacy';
      if (!map.has(tId)) {
        map.set(tId, { teacherName: 'Your Teacher', messages: [], lastMessageAt: 0, unreadCount: 0 });
      }
      const thread = map.get(tId)!;
      thread.messages.push(m);
      
      if (m.senderRole === 'teacher' && m.senderName) {
        thread.teacherName = teacherNames[tId] || m.senderName || thread.teacherName;
      }
      if (m.sentAt > thread.lastMessageAt) {
        thread.lastMessageAt = m.sentAt;
      }
      if (!m.read && m.senderRole === 'teacher') {
        thread.unreadCount++;
      }
    });
    return Array.from(map.entries()).map(([id, data]) => ({ id, ...data })).sort((a, b) => b.lastMessageAt - a.lastMessageAt);
  }, [messages, teacherNames]);

  const handleSendReply = async () => {
    if (!authUser || (!replyBody.trim() && !replyImageFile) || !selectedTeacherId) return;
    setIsSendingReply(true);
    try {
      let uploadedImageUrl: string | null = null;
      if (replyImageFile) {
        setIsUploadingReply(true);
        const storageRef = ref(storage, `messaging_images/${authUser.uid}/${Date.now()}_${replyImageFile.name}`);
        await uploadBytes(storageRef, replyImageFile);
        uploadedImageUrl = await getDownloadURL(storageRef);
        setIsUploadingReply(false);
      }

      const messagesRef = collection(db, 'student_profiles', authUser.uid, 'messages');
      await addDoc(messagesRef, {
        teacherId: selectedTeacherId === 'legacy' ? null : selectedTeacherId,
        senderName: profileStats?.name || authUser.email?.split('@')[0] || 'Student',
        senderRole: 'student',
        body: replyBody.trim(),
        imageUrl: uploadedImageUrl,
        sentAt: Date.now(),
        read: false
      });
      setReplyBody('');
      setReplyImageFile(null);
      const input = document.getElementById('student-reply-input');
      if (input) input.style.height = '60px';
    } catch (e) {
      console.error("Failed to send reply", e);
    } finally {
      setIsSendingReply(false);
    }
  };

  const handleDeleteMessage = async (msgId: string) => {
    if (!authUser) return;
    const isConfirmed = await confirm("Are you sure you want to delete this message?");
    if (!isConfirmed) return;
    try {
      await deleteDoc(doc(db, 'student_profiles', authUser.uid, 'messages', msgId));
    } catch (e) {
      console.error("Failed to delete message", e);
    }
  };

  const handleSaveEdit = async () => {
    if (!authUser || !editingMessageId) return;
    if (!editBody.trim()) {
      await handleDeleteMessage(editingMessageId);
      setEditingMessageId(null);
      setEditBody('');
      return;
    }
    
    try {
      await updateDoc(doc(db, 'student_profiles', authUser.uid, 'messages', editingMessageId), {
        body: editBody.trim(),
        editedAt: Date.now()
      });
      setEditingMessageId(null);
      setEditBody('');
    } catch (e) {
      console.error("Failed to update message", e);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSaveEdit();
    } else if (e.key === 'Escape') {
      setEditingMessageId(null);
      setEditBody('');
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      window.location.replace('/student');
    } catch (e) {
      console.error("Logout failed", e);
    }
  };

  const handleLeaveQuiz = async () => {
    const isConfirmed = await confirm(
      "Are you sure you want to leave this quiz? Your current progress in this session will not be saved.",
      "Leave Quiz?",
      { confirmText: "Leave Quiz", cancelText: "Stay" }
    );
    if (!isConfirmed) return;
    triggerHaptic();
    setHasJoined(false);
    setPin('');
    setQuizState(null);
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user && user.email?.endsWith('@student.local')) {
        setAuthUser(user);
      } else {
        setAuthUser(null);
        setProfileStats(null);
      }
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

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

  const handleInstallApp = () => {
    setShowInstallModal(true);
  };

  const triggerActualInstall = async () => {
    setShowInstallModal(false);
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      if (choice?.outcome === 'accepted') {
        showSuccess("App installation started!");
      }
      setDeferredInstallPrompt(null);
    } else {
      const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
      if (isIOS) {
        setShowIOSInstallGuide(true);
      } else {
        setShowDesktopInstallGuide(true);
      }
    }
  };


  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!username.trim() || password.length < 6) {
      setError("Username required, password must be >= 6 chars.");
      return;
    }
    const dummyEmail = `${username.toLowerCase().replace(/[^a-z0-9._-]/g, '')}@student.local`;
    
    setIsJoining(true);
    try {
      if (isLoginMode) {
        await signInWithEmailAndPassword(auth, dummyEmail, password);
      } else {
        const cred = await createUserWithEmailAndPassword(auth, dummyEmail, password);
        await setDoc(doc(db, 'student_profiles', cred.user.uid), {
           name: username,
           username: username.trim().toLowerCase(),
           avatar: avatar,
           totalPoints: 0,
           pointBalance: 0,
           quizzesCompleted: 0,
           createdAt: Date.now(),
           id: cred.user.uid
        });
      }
    } catch (e: any) {
       console.error("Auth error", e);
       if (e.code === 'auth/email-already-in-use') {
         setError("This username is already taken. If this is you, please switch to 'Sign In'.");
       } else if (e.code === 'auth/invalid-credential' || e.code === 'auth/user-not-found' || e.code === 'auth/wrong-password') {
         setError("Incorrect username or password. Please try again.");
       } else {
         setError(e.message || "Authentication failed");
       }
    }
    setIsJoining(false);
  };



  const checkAndAwardBadges = async (profileId: string, currentStats: StudentProfileDoc | null, finalScore?: number, totalQuestions?: number) => {
    if (!currentStats) return;
    const newBadges: Badge[] = [];
    const currentBadgeIds = currentStats.badges?.map(b => b.id) || [];
    
    const quizzesDone = (currentStats.quizzesCompleted || 0) + (finalScore !== undefined ? 1 : 0);
    const totalPoints = currentStats.totalPoints || 0;
    const streak = currentStats.currentStreak || 0;
    const modulesDone = currentStats.completedModules?.length || 0;
    const claimedCount = (currentStats as any).claimedGifts?.length || 0;
    const unlockedCount = (currentStats.unlockedAvatars?.length || 0) + (currentStats.unlockedThemes?.length || 0);

    const awardIf = (id: string, name: string, icon: string, description: string, cond: boolean) => {
      if (cond && !currentBadgeIds.includes(id)) {
        newBadges.push({ id, name, icon, description, earnedAt: Date.now() });
      }
    };

    // Evaluate all system achievements
    awardIf('first_step', 'First Step', '🚀', 'Completed your first quiz', quizzesDone >= 1);
    awardIf('perfect_score', 'Perfect Score', '🎯', 'Scored 100% on a quiz', finalScore !== undefined && totalQuestions !== undefined && finalScore === totalQuestions && totalQuestions > 0);
    awardIf('consistent_learner', 'Consistent Learner', '🔥', 'Completed 3 quizzes', quizzesDone >= 3);
    awardIf('quiz_master', 'Quiz Master', '⚡', 'Completed 10 quizzes', quizzesDone >= 10);
    awardIf('streak_starter', 'Streak Starter', '🔥', 'Maintained a 3-day active study streak', streak >= 3);
    awardIf('streak_legend', 'Streak Legend', '👑', 'Maintained a 7-day active study streak', streak >= 7);
    awardIf('bookworm', 'Bookworm', '📚', 'Completed 3 interactive learning modules', modulesDone >= 3);
    awardIf('scholar_mind', 'Scholar Mind', '🧠', 'Completed 10 interactive learning modules', modulesDone >= 10);
    awardIf('point_collector', 'Point Collector', '⭐', 'Accumulated 5,000 Total XP', totalPoints >= 5000);
    awardIf('diamond_scholar', 'Diamond Scholar', '💎', 'Accumulated 25,000 Total XP', totalPoints >= 25000);
    awardIf('universal_polymath', 'Universal Polymath', '🌌', 'Accumulated 100,000 Total XP', totalPoints >= 100000);
    awardIf('reward_collector', 'Reward Pioneer', '🎁', 'Claimed your first real classroom gift pass', claimedCount >= 1);
    awardIf('pass_master', 'Pass Master', '🎟️', 'Claimed 3 real classroom gift passes', claimedCount >= 3);
    awardIf('fashionista', 'Style Icon', '🎨', 'Unlocked 5 custom avatars or themes', unlockedCount >= 5);
    awardIf('classroom_champion', 'Hall of Fame Legend', '👑', 'Unlocked 10 achievement badges', (currentBadgeIds.length + newBadges.length) >= 10);

    if (newBadges.length > 0) {
      setUnlockedBadges(prev => [...prev, ...newBadges]);
      await setDoc(doc(db, 'student_profiles', profileId), {
        badges: arrayUnion(...newBadges)
      }, { merge: true }).catch(console.error);
    }
  };

  useEffect(() => {
    if (authUser?.uid) {
      const unsub = onSnapshot(doc(db, 'student_profiles', authUser.uid), { includeMetadataChanges: true }, (snap) => {
        if (snap.exists()) {
           let data = snap.data() as StudentProfileDoc;
           
           // Streak calculation
           const todayStr = new Date().toISOString().split('T')[0];
           const updates: any = {};
           
           if (data.lastLoginDate !== todayStr) {
             updates.lastLoginDate = todayStr;
             if (data.lastLoginDate) {
               const yesterday = new Date();
               yesterday.setDate(yesterday.getDate() - 1);
               const yesterdayStr = yesterday.toISOString().split('T')[0];
               updates.currentStreak = data.lastLoginDate === yesterdayStr ? (data.currentStreak || 0) + 1 : 1;
             } else {
               updates.currentStreak = 1;
             }
           }

           if (data.lastQuestDate !== todayStr) {
             updates.lastQuestDate = todayStr;
             // Generate 3 random quests
             const possibleQuests = [
               { id: 'q1', title: 'Complete 1 Homework Assignment', target: 1, points: 50 },
               { id: 'q2', title: 'Review 5 Flashcards', target: 5, points: 30 },
               { id: 'q3', title: 'Earn 100 Points', target: 100, points: 40 },
               { id: 'q4', title: 'Maintain a 2-Day Streak', target: 2, points: 20 },
             ];
             // Shuffle and pick 3
             const shuffled = possibleQuests.sort(() => 0.5 - Math.random()).slice(0, 3);
             updates.quests = shuffled.map(q => ({ ...q, progress: 0, isCompleted: false }));
           }

           if (Object.keys(updates).length > 0) {
             setDoc(doc(db, 'student_profiles', authUser.uid), updates, { merge: true }).catch(console.error);
             data = { ...data, ...updates };
           }

           if (data.pointBalance === undefined && data.totalPoints !== undefined) {
             data.pointBalance = data.totalPoints;
             setDoc(doc(db, 'student_profiles', authUser.uid), { pointBalance: data.totalPoints }, { merge: true }).catch(console.error);
           }

           setProfileStats(data);
           checkAndAwardBadges(authUser.uid, data);
           if (data.avatar) setAvatar(data.avatar);
           if (data.name) setName(data.name);
        } else {
           if (snap.metadata.fromCache) {
             // Ignore cache misses; wait for the server to confirm if it really doesn't exist
             return;
           }
           const fallbackName = authUser.email?.split('@')[0] || 'Student';
           setDoc(doc(db, 'student_profiles', authUser.uid), {
             name: fallbackName,
             avatar: '🎓',
             totalPoints: 0,
             pointBalance: 0,
             quizzesCompleted: 0,
             createdAt: Date.now(),
             id: authUser.uid
           }).catch(console.error);
        }
        setIsLoadingProfile(false);
      }, (err) => {
        console.error("Failed to load profile stats:", err);
        setIsLoadingProfile(false);
      });
      return () => unsub();
      } else {
        setIsLoadingProfile(false);
      }
    }, [authUser?.uid]);

    useEffect(() => {
      if (activeTab === 'leaderboard' && profileStats?.classIds?.length) {
        // Fetch leaderboard for students in the same classes
        const fetchLeaderboard = async () => {
          try {
            // For simplicity, we fetch all students in the same classes.
            // If classIds is large, we might need multiple queries, but 'in' supports up to 10.
            const q = query(
              collection(db, 'student_profiles'),
              where('classIds', 'array-contains-any', profileStats.classIds)
            );
            const snap = await getDocs(q);
            const students = snap.docs.map(d => d.data() as StudentProfileDoc);
            // Sort by total points descending
            students.sort((a, b) => (b.totalPoints || 0) - (a.totalPoints || 0));
            setLeaderboard(students);
          } catch (err) {
            console.error("Failed to fetch leaderboard:", err);
          }
        };
        fetchLeaderboard();
      }
    }, [activeTab, profileStats?.classIds]);

    useEffect(() => {
    if (authUser?.uid) {
      const msgsRef = query(collection(db, 'student_profiles', authUser.uid, 'messages'), limit(100));
      const unsubMsgs = onSnapshot(msgsRef, (snap) => {
        setMessages(snap.docs.map(d => ({ id: d.id, ...d.data() } as StudentMessage)).sort((a, b) => a.sentAt - b.sentAt));
      });
      
      const notifsRef = query(collection(db, 'student_profiles', authUser.uid, 'notifications'), limit(50));
      const unsubNotifs = onSnapshot(notifsRef, (snap) => {
        setNotifications(snap.docs.map(d => ({ id: d.id, ...d.data() } as StudentNotification)).sort((a, b) => b.createdAt - a.createdAt));
      });
      
      return () => {
        unsubMsgs();
        unsubNotifs();
      };
    }
  }, [authUser?.uid]);

  useEffect(() => {
    if (activeTab === 'messages' && authUser?.uid && selectedTeacherId) {
      const unreadInThread = messages.filter(
        m => !m.read && m.senderRole === 'teacher' && 
             (m.teacherId === selectedTeacherId || (selectedTeacherId === 'legacy' && !m.teacherId))
      );
      if (unreadInThread.length > 0) {
        unreadInThread.forEach(m => {
          updateDoc(doc(db, 'student_profiles', authUser.uid, 'messages', m.id), { read: true }).catch(console.error);
          if (m.broadcastId && m.teacherId) {
            updateDoc(doc(db, 'users', m.teacherId, 'broadcasts', m.broadcastId), { readCount: increment(1) }).catch(console.error);
          }
        });
      }
    }
  }, [activeTab, messages, authUser?.uid, selectedTeacherId]);

  const handleMarkAllAsRead = async () => {
    if (!authUser?.uid) return;
    const unread = notifications.filter(n => !n.read);
    for (const n of unread) {
      await updateDoc(doc(db, 'student_profiles', authUser.uid, 'notifications', n.id), { read: true }).catch(console.error);
    }
  };

  const markNotificationRead = async (notificationId: string) => {
    if (!authUser?.uid) return;
    try {
      await updateDoc(doc(db, 'student_profiles', authUser.uid, 'notifications', notificationId), {
        read: true
      });
    } catch (err) {
      console.error("Failed to mark notification read:", err);
    }
  };

  const handlePurchaseAvatar = async (avatarId: string, cost: number) => {
    if (!authUser?.uid || !profileStats) return;
    const balance = profileStats.pointBalance !== undefined ? profileStats.pointBalance : (profileStats.totalPoints || 0);
    if (balance < cost) {
      showError("Not enough points!");
      return;
    }
    if (profileStats.unlockedAvatars?.includes(avatarId)) {
      showError("You already own this avatar!");
      return;
    }
    try {
      await updateDoc(doc(db, 'student_profiles', authUser.uid), {
        pointBalance: increment(-cost),
        unlockedAvatars: arrayUnion(avatarId)
      });
      setUnlockedItem({ type: 'avatar', id: avatarId, name: avatarId });
      playSound('correct');
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#6366f1', '#a855f7', '#ec4899', '#f59e0b'],
        zIndex: 1000
      });
    } catch (err) {
      console.error("Failed to purchase avatar:", err);
    }
  };

  const handlePurchaseTheme = async (themeId: string, cost: number) => {
    if (!authUser?.uid || !profileStats) return;
    const balance = profileStats.pointBalance !== undefined ? profileStats.pointBalance : (profileStats.totalPoints || 0);
    if (balance < cost) {
      showError("Not enough points!");
      return;
    }
    if (profileStats.unlockedThemes?.includes(themeId)) {
      showError("You already own this theme!");
      return;
    }
    try {
      await updateDoc(doc(db, 'student_profiles', authUser.uid), {
        pointBalance: increment(-cost),
        unlockedThemes: arrayUnion(themeId)
      });
      setUnlockedItem({ type: 'theme', id: themeId, name: themeId.charAt(0).toUpperCase() + themeId.slice(1) });
      playSound('correct');
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#6366f1', '#a855f7', '#ec4899', '#f59e0b'],
        zIndex: 1000
      });
    } catch (err) {
      console.error("Failed to purchase theme:", err);
    }
  };

  const handlePurchaseTitle = async (titleId: string, cost: number) => {
    if (!authUser?.uid || !profileStats) return;
    const balance = profileStats.pointBalance !== undefined ? profileStats.pointBalance : (profileStats.totalPoints || 0);
    if (balance < cost) {
      showError("Not enough points!");
      return;
    }
    if (profileStats.unlockedTitles?.includes(titleId)) {
      showError("You already own this title!");
      return;
    }
    try {
      await updateDoc(doc(db, 'student_profiles', authUser.uid), {
        pointBalance: increment(-cost),
        unlockedTitles: arrayUnion(titleId)
      });
      const titleObj = TITLES.find(t => t.id === titleId);
      setUnlockedItem({ type: 'title', id: titleId, name: titleObj?.name || 'New Title' });
      playSound('correct');
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#6366f1', '#a855f7', '#ec4899', '#f59e0b'],
        zIndex: 1000
      });
    } catch (err) {
      console.error("Failed to purchase title:", err);
    }
  };

  const handleClaimGift = async (gift: { id: string; title: string; cost: number; icon: string; desc: string; minLevel: number; minStreak: number; minPerfectScores: number; minModulesRead: number }) => {
    if (!authUser?.uid || !profileStats) return;
    const balance = profileStats.pointBalance !== undefined ? profileStats.pointBalance : (profileStats.totalPoints || 0);
    const studentLevel = Math.floor((profileStats.totalPoints || 0) / 500) + 1;
    const historyList = profileStats.history || [];
    const perfectScoresCount = historyList.filter(h => Math.round((h.score / h.totalQuestions) * 100) === 100).length;
    const currentStreak = profileStats.currentStreak || 0;
    const modulesReadCount = profileStats.completedModules?.length || 0;

    if (balance < gift.cost) {
      showError(`You need ${gift.cost.toLocaleString()} points to claim this reward ticket.`);
      return;
    }
    if (studentLevel < gift.minLevel) {
      showError(`Requires Level ${gift.minLevel}+ (Your current level: Level ${studentLevel}).`);
      return;
    }
    if (currentStreak < gift.minStreak) {
      showError(`Requires a ${gift.minStreak}-day active study streak (Your current streak: ${currentStreak}d).`);
      return;
    }
    if (perfectScoresCount < gift.minPerfectScores) {
      showError(`Requires at least ${gift.minPerfectScores} perfect 100% quiz scores (Your perfect scores: ${perfectScoresCount}).`);
      return;
    }
    if (modulesReadCount < gift.minModulesRead) {
      showError(`Requires reading and completing at least ${gift.minModulesRead} interactive learning modules (Your completed modules: ${modulesReadCount}).`);
      return;
    }

    const code = `GIFT-${Math.floor(10000 + Math.random() * 90000)}`;
    const newVoucher = {
      id: gift.id,
      title: gift.title,
      code,
      cost: gift.cost,
      claimedAt: new Date().toISOString(),
      icon: gift.icon,
      desc: gift.desc
    };

    const newBalance = Math.max(0, balance - gift.cost);
    const existingGifts = (profileStats as any).claimedGifts || [];
    const updatedGifts = [...existingGifts, newVoucher];

    try {
      await updateDoc(doc(db, 'student_profiles', authUser.uid), {
        pointBalance: newBalance,
        claimedGifts: updatedGifts
      });
      setProfileStats({
        ...profileStats,
        pointBalance: newBalance,
        claimedGifts: updatedGifts
      } as any);
      setClaimedVoucher(newVoucher);
      playSound('correct');
      confetti({
        particleCount: 150,
        spread: 80,
        origin: { y: 0.6 },
        colors: ['#10b981', '#6366f1', '#f59e0b', '#ec4899']
      });
    } catch (err) {
      console.error("Failed to claim gift:", err);
    }
  };

  const handlePrintVoucher = (voucher: { title: string; code: string; claimedAt: string; icon: string; desc: string }) => {
    const printWin = window.open('', '_blank');
    if (!printWin) return;
    printWin.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Gift Reward Ticket - ${voucher.title}</title>
          <style>
            body { font-family: system-ui, -apple-system, sans-serif; padding: 40px; color: #0f172a; text-align: center; background: #f1f5f9; }
            .ticket { border: 3px dashed #6366f1; padding: 40px; border-radius: 28px; max-width: 520px; margin: 0 auto; background: white; box-shadow: 0 20px 40px rgba(0,0,0,0.1); }
            .icon { font-size: 64px; margin-bottom: 12px; }
            h1 { font-size: 26px; font-weight: 900; color: #3730a3; margin: 0 0 8px 0; }
            .desc { font-size: 14px; color: #475569; margin-bottom: 20px; font-weight: 600; }
            .code-box { background: #e0e7ff; border: 2px border #818cf8; border-radius: 16px; padding: 16px; margin: 20px 0; }
            .code-title { font-size: 11px; font-weight: 800; text-transform: uppercase; color: #4338ca; letter-spacing: 0.1em; }
            .code { font-size: 32px; font-weight: 900; font-family: monospace; letter-spacing: 0.15em; color: #1e1b4b; margin-top: 4px; }
            .student { font-size: 16px; font-weight: 800; color: #1e293b; margin-top: 16px; }
            .footer { font-size: 12px; color: #64748b; margin-top: 24px; border-top: 1px solid #e2e8f0; padding-top: 16px; }
          </style>
        </head>
        <body>
          <div class="ticket">
            <div class="icon">${voucher.icon}</div>
            <h1>${voucher.title}</h1>
            <div class="desc">${voucher.desc}</div>
            <div class="student">Issued To: ${profileStats?.name || 'Student'}</div>
            <div class="code-box">
              <div class="code-title">OFFICIAL CLAIM CODE</div>
              <div class="code">${voucher.code}</div>
            </div>
            <p>Show this ticket to your teacher or parent to redeem your real reward!</p>
            <div class="footer">Claimed on ${new Date(voucher.claimedAt).toLocaleDateString()} at ${new Date(voucher.claimedAt).toLocaleTimeString()}</div>
          </div>
          <script>window.print();</script>
        </body>
      </html>
    `);
    printWin.document.close();
  };

  const handleEquipAvatar = async (avatarId: string) => {
    if (!authUser?.uid || (!profileStats?.unlockedAvatars?.includes(avatarId) && avatarId !== 'Nova')) return;
    await updateDoc(doc(db, 'student_profiles', authUser.uid), { avatar: avatarId });
    playSound('correct');
    confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 }, colors: ['#6366f1'] });
  };

  const handleEquipTheme = async (themeId: string) => {
    if (!authUser?.uid || (!profileStats?.unlockedThemes?.includes(themeId) && themeId !== 'default')) return;
    await updateDoc(doc(db, 'student_profiles', authUser.uid), { activeTheme: themeId });
    playSound('correct');
    confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 }, colors: ['#0ea5e9'] });
  };

  const handleEquipTitle = async (titleId: string) => {
    if (!authUser?.uid || !profileStats?.unlockedTitles?.includes(titleId)) return;
    await updateDoc(doc(db, 'student_profiles', authUser.uid), { activeTitle: titleId });
    playSound('correct');
    confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 }, colors: ['#fbbf24'] });
  };

  const handleQuestProgress = async (questId: string, amount: number = 1) => {
    if (!authUser?.uid || !profileStats?.quests) return;
    
    const updatedQuests = profileStats.quests.map(q => ({...q}));
    const questIndex = updatedQuests.findIndex(q => q.id === questId);
    if (questIndex === -1 || updatedQuests[questIndex].isCompleted) return;

    updatedQuests[questIndex].progress += amount;
    if (updatedQuests[questIndex].progress >= updatedQuests[questIndex].target) {
      updatedQuests[questIndex].progress = updatedQuests[questIndex].target;
      updatedQuests[questIndex].isCompleted = true;
      
      // Award points and animate
      const points = updatedQuests[questIndex].points;
      await updateDoc(doc(db, 'student_profiles', authUser.uid), {
        quests: updatedQuests,
        totalPoints: increment(points),
        pointBalance: increment(points)
      });
      
      confetti({
        particleCount: 80,
        spread: 60,
        origin: { y: 0.8 },
        colors: ['#f59e0b', '#fbbf24', '#fcd34d']
      });
      // Force local update so it shows immediately
      setProfileStats({...profileStats, quests: updatedQuests, totalPoints: (profileStats.totalPoints || 0) + points, pointBalance: (profileStats.pointBalance !== undefined ? profileStats.pointBalance : (profileStats.totalPoints || 0)) + points});
    } else {
      await updateDoc(doc(db, 'student_profiles', authUser.uid), {
        quests: updatedQuests
      });
      setProfileStats({...profileStats, quests: updatedQuests});
    }
  };

  useEffect(() => {
    const fetchHomework = async () => {
      if (profileStats?.homework && profileStats!.homework.length > 0) {
        const fetched = await Promise.all(profileStats!.homework.map(async (hPin) => {
          const snap = await getDoc(doc(db, 'active_quizzes', hPin));
          if (snap.exists()) {
             const quizData = snap.data() as ActiveQuiz;
             const actualKey = authUser?.uid || profileStats?.name || name;
             if (actualKey) {
               try {
                 const studentSnap = await getDoc(doc(db, 'active_quizzes', hPin, 'students', actualKey));
                 if (studentSnap.exists()) {
                   quizData.students = { ...(quizData.students || {}), [actualKey]: studentSnap.data() as any };
                 }
               } catch (e) {}
             }
             return { pin: hPin, quiz: quizData };
          }
          return null;
        }));
        setHomeworkQuizzes(fetched.filter(f => f !== null) as {pin: string, quiz: ActiveQuiz}[]);
      }
    };
    fetchHomework();
  }, [profileStats?.homework, authUser?.uid, profileStats?.name, name]);

  useEffect(() => {
    const fetchModules = async () => {
      if (!authUser?.uid) return;
      try {
        // Fetch classes this student is part of directly from the classes collection
        // This is more reliable than profileStats.classIds for older students
        const classesQuery = query(
          collection(db, 'classes'),
          where('studentIds', 'array-contains', authUser.uid)
        );
        const classesSnap = await getDocs(classesQuery);
        const enrolledClassIds = classesSnap.docs.map(d => d.id);
        
        // Merge with any classIds from profileStats to be safe
        const allClassIds = Array.from(new Set([...(profileStats?.classIds || []), ...enrolledClassIds]));

        if (allClassIds.length > 0) {
          // We can use the 'array-contains-any' operator up to 10 elements.
          const classIds = allClassIds.slice(0, 10); 
          const q = query(
            collection(db, 'interactive_modules'),
            where('classIds', 'array-contains-any', classIds)
          );
          
          const snap = await getDocs(q);
          const mods = snap.docs.map(d => ({ id: d.id, ...d.data() } as import('../types').InteractiveModule));
          setAssignedModules(mods);
        } else {
          setAssignedModules([]);
        }
      } catch (e) {
        console.error("Failed to fetch assigned modules", e);
      }
    };
    fetchModules();
  }, [profileStats?.classIds, authUser?.uid]);

  useEffect(() => {
    if (quizState?.status === 'active' && selectedOption === null) {
      const interval = setInterval(() => {
        const remaining = Math.max(0, 20000 - (Date.now() - questionStartTime));
        setTimeRemaining(remaining);
      }, 50);
      return () => clearInterval(interval);
    }
  }, [quizState?.status, selectedOption, questionStartTime]);

  const [hasJoined, setHasJoined] = useState(false);
  const [hasResumed, setHasResumed] = useState(false);
  const [showResumedToast, setShowResumedToast] = useState(false);
  const [showRetakeToast, setShowRetakeToast] = useState(false);

  useEffect(() => {
    if (!hasJoined || !pin) return;

    const unsubQuiz = onSnapshot(doc(db, 'active_quizzes', pin), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data() as ActiveQuiz;
        setQuizState(prev => {
          if (!prev) return data;
          // Preserve local students map which is updated by the other listener
          return { ...data, students: prev.students || {} };
        });
      } else {
        setError("Quiz ended by teacher.");
        setQuizState(null);
        setHasJoined(false);
        setHasResumed(false);
      }
    });
    
    return () => unsubQuiz();
  }, [hasJoined, pin]);

  useEffect(() => {
    if (!hasJoined || !pin || !studentKey) return;
    const unsubStudent = onSnapshot(doc(db, 'active_quizzes', pin, 'students', studentKey), (docSnap) => {
      if (docSnap.exists()) {
        setQuizState(prev => {
          if (!prev) return prev;
          return { ...prev, students: { ...(prev.students || {}), [studentKey]: docSnap.data() as any } };
        });
      } else {
        setError("You have been removed from the session.");
        setQuizState(null);
        setHasJoined(false);
        setHasResumed(false);
      }
    });
    return () => unsubStudent();
  }, [hasJoined, pin, studentKey]);

  useEffect(() => {
    let interval: any;
    const isWaitingForTeacher = quizState?.status === 'waiting' || (quizState?.mode === 'teacher-paced' && selectedOption !== null && !quizState?.students?.[studentKey]?.completed);
    if (isWaitingForTeacher) {
      interval = setInterval(() => {
        setWaitingMessage(FUN_MESSAGES[Math.floor(Math.random() * FUN_MESSAGES.length)]);
      }, 5000);
    }
    return () => clearInterval(interval);
  }, [quizState?.status, quizState?.mode, selectedOption, quizState?.students?.[studentKey]?.completed, studentKey]);

  useEffect(() => {
    const studentData = quizState?.students?.[studentKey];
    if (studentData?.completed || (quizState?.status === 'completed' && !studentData?.retakeGranted)) {
       const totalQ = quizState?.questions.length || 1;
       const s = studentData?.score || 0;
       const percentage = Math.round((s / totalQ) * 100);
       
       if (percentage === 100) {
         playSound('correct');
         confetti({ particleCount: 200, spread: 100, origin: { y: 0.5 }, colors: ['#fbbf24', '#f59e0b', '#d97706'] });
         setTimeout(() => confetti({ particleCount: 100, spread: 120, origin: { y: 0.6 } }), 400);
       } else if (percentage >= 70) {
         playSound('correct');
         confetti({ particleCount: 150, spread: 80, origin: { y: 0.6 }, colors: ['#10b981', '#34d399', '#059669'] });
       } else if (percentage >= 50) {
         confetti({ particleCount: 80, spread: 60, origin: { y: 0.6 }, colors: ['#456ef4', '#00c0f3', '#10b981', '#f59e0b'] });
       }
    }
  }, [quizState?.students?.[studentKey]?.completed, quizState?.status]);

  useEffect(() => {
    if (quizState?.mode === 'teacher-paced' && quizState.currentQuestionIndex !== undefined) {
      if (quizState.currentQuestionIndex !== currentQuestionIndex) {
        setCurrentQuestionIndex(quizState.currentQuestionIndex);
        setSelectedOption(null);
        setIsAnswerCorrect(null);
        setPointsEarned(null);
        setShowPointsAnim(false);
        setQuestionStartTime(Date.now());
      }
    }
  }, [quizState?.currentQuestionIndex, quizState?.mode, currentQuestionIndex]);

  useEffect(() => {
    if (hasJoined && quizState?.mode === 'student-paced' && !hasResumed && studentKey) {
      const studentData = quizState.students?.[studentKey];
      if (studentData && studentData.answers) {
        const answeredIndices = Object.keys(studentData.answers).map(Number);
        if (answeredIndices.length > 0) {
          const maxAnswered = Math.max(...answeredIndices);
          const nextQuestion = maxAnswered + 1;
          if (nextQuestion < quizState.questions.length && !studentData.completed) {
            setCurrentQuestionIndex(nextQuestion);
            setQuestionStartTime(Date.now());
            setSelectedOption(null);
            setIsAnswerCorrect(null);
            setShowResumedToast(true);
          }
        }
      }
      // Mark as resumed even if no answers, so we don't keep trying
      setHasResumed(true);
      setQuestionStartTime(Date.now());
    }
  }, [hasJoined, quizState, hasResumed, studentKey]);

  useEffect(() => {
    if (!hasJoined) {
      setHasResumed(false);
    }
  }, [hasJoined]);

  useEffect(() => {
    if (!quizState?.dueDate) return;
    const update = () => {
      const diff = quizState.dueDate! - Date.now();
      if (diff <= 0) {
        setDueDateCountdown('Assignment closed');
        setDueDateOverdue(true);
        return;
      }
      setDueDateOverdue(false);
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      if (days > 0) setDueDateCountdown(`Closes in ${days}d ${hours}h`);
      else if (hours > 0) setDueDateCountdown(`Closes in ${hours}h ${mins}m`);
      else setDueDateCountdown(`Closes in ${mins}m`);
    };
    update();
    const iv = setInterval(update, 30000);
    return () => clearInterval(iv);
  }, [quizState?.dueDate]);

  const handleRemoveHomework = async (targetPin: string) => {
    if (!authUser?.uid) return;
    
    const isConfirmed = await confirm(
      "Are you sure you want to remove this assignment from your list? You will need the PIN to join it again.",
      "Remove Assignment?",
      { confirmText: "Remove", cancelText: "Cancel" }
    );
    
    if (!isConfirmed) return;

    try {
      const studentRef = doc(db, 'student_profiles', authUser.uid);
      await updateDoc(studentRef, {
        homework: arrayRemove(targetPin)
      });
      // Also update local state
      if (profileStats && profileStats.homework) {
        setProfileStats({
          ...profileStats,
          homework: profileStats.homework.filter(p => p !== targetPin)
        });
      }
      setHomeworkQuizzes(prev => prev.filter(h => h.pin !== targetPin));
      showSuccess("Assignment removed from your list.");
    } catch (error) {
      console.error("Error removing assignment:", error);
      showError("Failed to remove assignment.");
    }
  };

  const handleJoin = async (e?: React.FormEvent, overridePin?: string) => {
    if (e && e.preventDefault) e.preventDefault();
    setError(null);
    
    const targetPin = (overridePin || pin).trim();
    const fallbackName = profileStats?.name || name;
    
    if (targetPin.length !== 4) {
      setError("PIN must be 4 digits.");
      return;
    }
    if (!fallbackName.trim()) {
      setError("Please enter your name.");
      return;
    }

    setIsJoining(true);
    try {
      const quizRef = doc(db, 'active_quizzes', targetPin.toUpperCase());
      
      let snap = null;
      let retries = 3;
      while (retries > 0) {
        try {
          snap = await getDoc(quizRef);
          break;
        } catch (fetchErr: any) {
          if (fetchErr.message?.includes('offline') && retries > 1) {
            retries--;
            await new Promise(r => setTimeout(r, 1000));
            continue;
          }
          throw fetchErr;
        }
      }

      if (!snap || !snap.exists()) {
        setError("Quiz not found. Check the PIN.");
        setIsJoining(false);
        return;
      }

      const data = snap.data() as ActiveQuiz;
      let actualKey = authUser?.uid || fallbackName;
      const studentDocRef = doc(db, 'active_quizzes', targetPin.toUpperCase(), 'students', actualKey);
      const studentSnap = await getDoc(studentDocRef);
      const studentData = studentSnap.exists() ? studentSnap.data() : data.students?.[actualKey];

      // If the quiz is Student-Paced, it is a Homework Assignment. 
      if (data.mode === 'student-paced') {
         if (data.dueDate && data.dueDate < Date.now() && !studentData?.retakeGranted) {
            setError("This assignment is overdue and no longer accepts responses.");
            setIsJoining(false);
            return;
         }
         
         if (!profileStats?.id) {
           setError("Please save your profile by joining a live quiz first, or create an account.");
           setIsJoining(false);
           return;
         }
         
         // If it's not in their homework list yet, claim it
         if (!profileStats.homework?.includes(targetPin.toUpperCase())) {
           setDoc(doc(db, 'student_profiles', profileStats.id), {
             homework: arrayUnion(targetPin.toUpperCase())
           }, { merge: true }).catch(e => console.error(e));
           
           setPin('');
           setHasJoined(false);
           triggerHaptic([50, 100, 50]); // Success vibration pattern
           setActiveTab('assignments'); // Auto-switch to assignments tab instead of alert
           setIsJoining(false);
           return;
         }
         
         // If it is in their list, they are trying to start it!
         triggerHaptic(50);
      }

      // Backwards compatibility check
      const legacyStudentExists = data.students && data.students[actualKey];
      const hasJoinedAlready = studentSnap.exists() || legacyStudentExists;

      // Fast approximation of student count using legacy students + assume we don't block auth users if we can't reliably count subcollection
      const legacyCount = Object.keys(data.students || {}).length;
      
      // Get the accurate subcollection count
      const coll = collection(db, 'active_quizzes', targetPin.toUpperCase(), 'students');
      const countSnap = await getCountFromServer(coll);
      const subcollectionCount = countSnap.data().count;
      
      if ((legacyCount + subcollectionCount) >= data.maxStudents && !hasJoinedAlready) {
        setError(`This quiz might be full. Please check with your teacher.`);
        setIsJoining(false);
        return;
      }

      if (data.status === 'completed') {
        setError("This quiz has already ended.");
        setIsJoining(false);
        return;
      }
      
      if (!authUser) {
        setError("Please sign in first.");
        setIsJoining(false);
        return;
      }
      const actualAvatar = profileStats?.avatar || avatar;

      if (!hasJoinedAlready) {
        const newProgress: any = {
          name: fallbackName,
          avatar: actualAvatar,
          joinedAt: Date.now(),
          answers: {},
          points: {},
          streak: {},
          completed: false,
          profileId: authUser.uid
        };
        if (profileStats?.realName) {
          newProgress.realName = profileStats.realName;
        }
        
        setDoc(studentDocRef, newProgress).catch(e => console.error(e));
      } else {
        // Update the student's latest name just in case it changed
        const updates: any = {
          name: fallbackName,
          avatar: actualAvatar
        };
        if (profileStats?.realName) {
          updates.realName = profileStats.realName;
        }
        
        if (studentSnap.exists()) {
          updateDoc(studentDocRef, updates).catch(e => console.error(e));
        } else if (legacyStudentExists) {
           // It's a legacy student, migrate them to subcollection
           setDoc(studentDocRef, { ...data.students[actualKey], ...updates }).catch(e => console.error(e));
           // Delete them from the main doc to prevent merge conflicts
           updateDoc(doc(db, 'active_quizzes', targetPin.toUpperCase()), { [`students.${actualKey}`]: deleteField() }).catch(e => console.error(e));
        }
      }

      if (studentSnap.exists() && studentSnap.data()?.retakeGranted) {
        setShowRetakeToast(true);
        setTimeout(() => setShowRetakeToast(false), 4500);
      }

      setPin(targetPin.toUpperCase());
      setHasJoined(true);
      setCurrentQuestionIndex(0);
      setSelectedOption(null);
      setIsAnswerCorrect(null);
      setPointsEarned(null);
      setShowPointsAnim(false);
      setHasResumed(false);
      setQuestionStartTime(Date.now());
      
    } catch (err: any) {
      if (err.message?.includes('offline')) {
        setError("Network error: Please check your internet connection and try again.");
      } else {
        setError("Failed to join: " + err.message);
      }
    } finally {
      setIsJoining(false);
    }
  };

  const handleReviewAnswers = async (h: QuizHistoryEntry) => {
    if (h.questions && h.studentAnswers) {
      setSelectedHistoryResult(h);
      return;
    }

    if (!h.quizId) {
      setError("Detailed results are not available for this older quiz.");
      return;
    }

    setIsLoadingHistoryResult(h.quizId);
    try {
      const quizRef = doc(db, 'active_quizzes', h.quizId);
      const quizSnap = await getDoc(quizRef);
      if (quizSnap.exists()) {
        const data = quizSnap.data() as ActiveQuiz;
        const sData = data.students?.[studentKey];
        if (sData && sData.answers) {
          setSelectedHistoryResult({
            ...h,
            questions: data.questions,
            studentAnswers: sData.answers
          });
          return;
        }
      }
      
      const historyGroupQuery = query(
        collectionGroup(db, 'history'),
        where('type', '==', 'quiz_result'),
        where('data.id', '==', h.quizId),
        limit(1)
      );
      
      const historySnap = await getDocs(historyGroupQuery);
      let foundData = false;
      
      if (!historySnap.empty) {
        const docData = historySnap.docs[0].data();
        const activeQuizData = docData.data as ActiveQuiz;
        const sData = activeQuizData.students?.[studentKey];
        
        if (sData && sData.answers && activeQuizData.questions) {
          setSelectedHistoryResult({
            ...h,
            questions: activeQuizData.questions,
            studentAnswers: sData.answers
          });
          foundData = true;
        }
      }
      
      if (!foundData) {
        setError("Detailed results are no longer available for this older quiz.");
      }
    } catch (e) {
      console.error(e);
      setError("Failed to fetch past quiz details. Please try again.");
    } finally {
      setIsLoadingHistoryResult(null);
    }
  };

  const handleSelectAnswer = async (answer: string) => {
    if (!quizState || quizState.status !== 'active') return;
    if (selectedOption !== null) return;
    
    const actualName = studentKey;

    const isCorrect = answer === quizState.questions[currentQuestionIndex].correctAnswer;
    setSelectedOption(answer);
    setIsAnswerCorrect(isCorrect);
    
    playSound(isCorrect ? 'correct' : 'incorrect');
    triggerHaptic(isCorrect ? 50 : [80, 50, 80]);

    let earnedPoints = 0;
    if (isCorrect) {
        const timeDiff = Math.max(0, Date.now() - questionStartTime);
        const maxPoints = appControl?.student_economy?.points_per_correct_answer ?? 50;
        const minPoints = Math.max(5, Math.round(maxPoints * 0.2));
        const maxTime = 20000; 
        const decay = Math.min(1, timeDiff / maxTime);
        let baseEarned = Math.round(maxPoints - (maxPoints - minPoints) * decay);
        
        const currentStreak = (quizState.students?.[actualName]?.streak || 0);
        if (appControl?.student_economy?.streak_multiplier_active && currentStreak > 0) {
          const streakMultiplier = Math.min(2.0, 1 + (currentStreak * 0.1));
          baseEarned = Math.round(baseEarned * streakMultiplier);
        }
        earnedPoints = baseEarned;
    }

    try {
      const studentDocRef = doc(db, 'active_quizzes', pin, 'students', actualName);
      const studentData = quizState.students?.[actualName] || {};
      const newTotalPoints = (studentData.totalPoints || 0) + earnedPoints;
      const newStreak = isCorrect ? (studentData.streak || 0) + 1 : 0;
      
      setPointsEarned(earnedPoints);
      if (earnedPoints > 0) {
        setShowPointsAnim(true);
        // Quest 3: Earn points
        handleQuestProgress('q3', earnedPoints);
      }
      
      let currentScore = 0;
      if (studentData.answers) {
         Object.keys(studentData.answers).forEach(qIdx => {
             if (studentData.answers[Number(qIdx)] === quizState.questions[Number(qIdx)]?.correctAnswer) {
                 currentScore++;
             }
         });
      }
      const newScore = isCorrect ? currentScore + 1 : currentScore;

      const updates: any = {
        [`answers.${currentQuestionIndex}`]: answer,
        totalPoints: newTotalPoints,
        streak: newStreak,
        score: newScore
      };
      
      if (earnedPoints > 0) {
        updates[`points.${currentQuestionIndex}`] = earnedPoints;
      }
      
      updateDoc(studentDocRef, updates).catch(e => console.error(e));

      // Quest 1: Complete Homework (if last question and student-paced)
      if (quizState.mode === 'student-paced' && currentQuestionIndex === quizState.questions.length - 1) {
          handleQuestProgress('q1', 1);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const nextQuestionTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isAdvancingRef = useRef(false);

  const clearNextQuestionTimer = () => {
    if (nextQuestionTimerRef.current) {
      clearTimeout(nextQuestionTimerRef.current);
      nextQuestionTimerRef.current = null;
    }
  };

  const handleNextQuestion = async () => {
    clearNextQuestionTimer();
    if (!quizState || selectedOption === null || isAdvancingRef.current) return;
    isAdvancingRef.current = true;

    try {
      const actualName = studentKey;
      const studentDocRef = doc(db, 'active_quizzes', pin, 'students', actualName);
      const studentData = quizState.students?.[actualName] || {};
      const newTotalPoints = (studentData.totalPoints || 0);

      if (currentQuestionIndex < quizState.questions.length - 1) {
        setCurrentQuestionIndex(prev => prev + 1);
        setSelectedOption(null);
        setIsAnswerCorrect(null);
        setPointsEarned(null);
        setShowPointsAnim(false);
        setQuestionStartTime(Date.now());
      } else {
        let score = 0;
        const finalAnswers = { ...(studentData.answers || {}), [currentQuestionIndex]: selectedOption };
        quizState.questions.forEach((q, idx) => {
           if (finalAnswers[idx] === q.correctAnswer) score++;
        });
        
        updateDoc(studentDocRef, {
          completed: true,
          score: score,
          retakeGranted: false
        }).catch(e => console.error(e));

        if (authUser?.uid) {
          const actualAvatar = profileStats?.avatar || avatar;
          checkAndAwardBadges(authUser?.uid!, profileStats, score, quizState.questions.length);
          setDoc(doc(db, 'student_profiles', authUser?.uid!), {
             id: authUser.uid, name: profileStats?.name || name, avatar: actualAvatar,
             totalPoints: increment(newTotalPoints),
             pointBalance: increment(newTotalPoints),
             quizzesCompleted: increment(1),
             history: arrayUnion({ quizId: pin, topic: quizState.topic || 'Quiz', score, totalQuestions: quizState.questions.length, points: newTotalPoints, completedAt: Date.now(), questions: quizState.questions, studentAnswers: finalAnswers })
          }, { merge: true }).catch(console.error);
        }
      }
    } finally {
      setTimeout(() => {
        isAdvancingRef.current = false;
      }, 250);
    }
  };

  useEffect(() => {
    if (quizState?.mode !== 'student-paced' || selectedOption === null) {
      clearNextQuestionTimer();
      return;
    }

    // Snappy auto-advance after 800ms so touch/mobile students advance seamlessly and fast
    nextQuestionTimerRef.current = setTimeout(() => {
      handleNextQuestion();
    }, 800);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === 'ArrowRight') {
        clearNextQuestionTimer();
        handleNextQuestion();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      clearNextQuestionTimer();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [quizState?.mode, selectedOption, currentQuestionIndex, quizState?.questions?.length]);

  const sendReaction = async (emoji: string) => {
    const actualName = studentKey;
    if (!quizState || !actualName || !pin) return;
    try {
      const studentDocRef = doc(db, 'active_quizzes', pin, 'students', actualName);
      updateDoc(studentDocRef, {
        reaction: emoji,
        reactionTs: Date.now()
      }).catch(e => console.error(e));
    } catch (e) {
      console.error('Failed to send reaction:', e);
    }
  };

  const getStudentProgressEntry = (quizStudents: any) => {
    if (!quizStudents) return null;
    if (authUser?.uid) {
      if (quizStudents[authUser.uid]) return quizStudents[authUser.uid];
      const entries = Object.values(quizStudents).filter((s: any) => s.profileId === authUser.uid);
      if (entries.length > 0) {
        const retakeEntry = entries.find((s: any) => s.retakeGranted && !s.completed);
        return retakeEntry || entries[entries.length - 1];
      }
    }
    if (profileStats?.name && quizStudents[profileStats.name]) return quizStudents[profileStats.name];
    if (name && quizStudents[name]) return quizStudents[name];
    return null;
  };

  if (isMaintenanceActive || !isFeatureAllowed('student_portal_access')) {
    return (
      <div className={`fixed inset-0 w-full h-full flex flex-col items-center justify-center p-6 text-center transition-colors duration-300 ${
        isDark ? 'bg-[#030812] text-white' : 'bg-[#f4fbf7] text-slate-900'
      }`}>
        <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mb-4 animate-pulse">
          <Lock size={32} />
        </div>
        <h1 className="text-2xl font-black mb-2">Student Portal Under Maintenance</h1>
        <p className="text-slate-400 text-sm max-w-md">
          {appControl.system_ops.maintenance_message || 'The Student Portal is temporarily undergoing scheduled maintenance. Please check back shortly.'}
        </p>
      </div>
    );
  }

  if (!hasJoined || !quizState) {
    return (
      <div className={`fixed inset-0 w-full h-full overflow-y-auto ${getThemeClasses(profileStats?.activeTheme)} flex flex-col font-sans relative overflow-hidden pb-[calc(6rem+env(safe-area-inset-bottom))]`}>
        {isOffline && (
          <div className="absolute top-0 left-0 w-full bg-red-600 text-white text-center py-2 z-[9999] font-bold tracking-wider shadow-lg animate-fade-in flex items-center justify-center gap-2">
            <AlertCircle size={18} /> You are offline. Reconnecting...
          </div>
        )}
        
        <div className="fixed top-0 left-0 w-full h-full overflow-hidden z-0 pointer-events-none">
           {getThemeBackgroundDecorators(profileStats?.activeTheme)}
        </div>

        {viewingModule && (
          <div className={`fixed inset-0 z-[100] flex items-center justify-center ${isDark ? 'bg-black/90' : 'bg-slate-900/60 backdrop-blur-sm'} sm:p-4 animate-fade-in`}>
            <div className={`w-full max-w-5xl h-full sm:max-h-[92vh] sm:rounded-[2rem] shadow-[0_0_50px_rgba(0,0,0,0.5)] border-0 sm:border ${isDark ? 'border-white/10 bg-[#080a10]' : 'border-slate-200 bg-white'} overflow-hidden flex flex-col`}>
              <div className="p-0 flex-1 overflow-hidden relative">
                <ModuleViewer 
                  module={viewingModule} 
                  isDark={isDark} 
                  onClose={() => setViewingModule(null)}
                  theme={isDark ? ({ id: 'dark', name: 'Dark Mode', textBody: 'text-white', bgBody: 'bg-[#080a10]', textMuted: 'text-slate-400' } as any) : themes.calm}
                  onComplete={async (score, totalQs, timeSpent, answers) => {
                    if (!authUser || !profileStats) return;
                    setViewingModule(null);
                    triggerHaptic();
                    
                    const isAlreadyCompleted = profileStats.completedModules?.includes(viewingModule.id);
                    if (!isAlreadyCompleted) {
                      confetti({
                        particleCount: 150,
                        spread: 70,
                        origin: { y: 0.6 },
                        colors: ['#6366f1', '#8b5cf6', '#d946ef']
                      });
                      
                      const updatedCompleted = [...(profileStats.completedModules || []), viewingModule.id];
                      const newTotal = (profileStats.totalPoints || 0) + 250;
                      const newBalance = (profileStats.pointBalance !== undefined ? profileStats.pointBalance : (profileStats.totalPoints || 0)) + 250;
                      
                      const newBadges: import('../types').Badge[] = [];
                      const currentBadgeIds = profileStats.badges?.map(b => b.id) || [];
                      const accuracy = totalQs > 0 ? score / totalQs : 1;
                      
                      if (accuracy >= 0.8 && !currentBadgeIds.includes('module_master')) {
                        newBadges.push({ id: 'module_master', name: 'Module Master', icon: '🧠', description: 'Got 80% or higher on a module', earnedAt: Date.now() });
                      }
                      
                      if (updatedCompleted.length === 1 && !currentBadgeIds.includes('first_module')) {
                        newBadges.push({ id: 'first_module', name: 'Knowledge Seeker', icon: '📖', description: 'Completed your first interactive module', earnedAt: Date.now() });
                      }

                      let badgesUpdate = profileStats.badges || [];
                      if (newBadges.length > 0) {
                        badgesUpdate = [...badgesUpdate, ...newBadges];
                        setUnlockedBadges(newBadges);
                      }
                      
                      const totalTimeSpent = Object.values(timeSpent).reduce((a, b) => a + b, 0);

                      try {
                        await addDoc(collection(db, 'module_results'), {
                          moduleId: viewingModule.id,
                          studentId: authUser.uid,
                          studentName: profileStats.name || 'Anonymous Student',
                          score,
                          totalQuestions: totalQs,
                          completedAt: Date.now(),
                          answers: answers || {},
                          timeSpent: totalTimeSpent
                        });
                      } catch (err) {
                        console.error('Failed to save module result:', err);
                      }

                      await updateDoc(doc(db, 'student_profiles', authUser.uid), {
                        completedModules: updatedCompleted,
                        totalPoints: newTotal,
                        pointBalance: newBalance,
                        ...(newBadges.length > 0 && { badges: arrayUnion(...newBadges) })
                      });
                      
                      setProfileStats({
                        ...profileStats,
                        completedModules: updatedCompleted,
                        totalPoints: newTotal,
                        pointBalance: newBalance,
                        badges: badgesUpdate
                      });
                    }
                  }}
                />
              </div>
            </div>
          </div>
        )}

        <div className="flex-1 w-full max-w-4xl mx-auto relative z-10 flex flex-col p-4 md:p-8 pt-0 md:pt-0">
           {authUser && profileStats && (
             <div className={`sticky top-0 z-[90] ${isDark ? 'bg-[#080a10]/80' : 'bg-[#f4fbf7]/80'} backdrop-blur-xl pt-[calc(1rem+env(safe-area-inset-top))] md:pt-[calc(2rem+env(safe-area-inset-top))] pb-4 mb-2 md:mb-4 -mx-4 px-4 md:-mx-8 md:px-8 border-b border-transparent transition-colors`}>
               <div className={`flex items-center justify-between ${isDark ? 'bg-white/5 border-white/10 shadow-lg' : 'bg-white/95 border-slate-200 shadow-md shadow-slate-200/50'} backdrop-blur-md p-3 md:p-4 rounded-2xl border transition-colors`}>
                 <div className="flex items-center gap-3">
                   <img src="/student-favicon/favicon-96x96.png?v=3" className="w-8 h-8 rounded shrink-0 drop-shadow-[0_0_15px_rgba(52,211,153,0.5)]" alt="Student Portal Logo" />
                   <span className={`text-lg md:text-xl font-black ${isDark ? 'text-white' : 'text-slate-900'} tracking-tight hidden sm:block`}>Student Dashboard</span>
                 </div>
               <div className="flex items-center gap-2 md:gap-3">
                 <div className="text-right hidden md:block">
                   <p className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>{profileStats.name}</p>
                   <p className={`text-xs ${isDark ? 'text-indigo-300' : 'text-indigo-600 font-semibold'}`}>{profileStats.totalPoints} pts</p>
                 </div>
                 <div className="relative group shrink-0">
                   <img src={`https://api.navii.dev/avatar/${profileStats.avatar}?size=64&tileBg=auto`} alt="Avatar" className={`w-10 h-10 rounded-xl ${isDark ? 'bg-white/10 border-white/20' : 'bg-slate-100 border-slate-300 shadow-sm'} border shadow-md object-cover transition-opacity group-hover:opacity-50`} />
                   <button 
                     onClick={() => {
                        setActiveTab('shop');
                        setActiveShopTab('mascots');
                     }}
                     className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                   >
                     <Edit2 size={16} className={`${isDark ? 'text-white' : 'text-slate-900'} drop-shadow-md`} />
                   </button>
                 </div>
                 
                 {/* Theme Toggle Button */}
                 <button
                   onClick={() => setIsDark(d => !d)}
                   className={`p-2 md:px-3 md:py-1.5 border text-xs font-bold rounded-lg transition-all flex items-center justify-center shrink-0 ${isDark ? 'bg-white/10 text-amber-300 border-white/10 hover:bg-white/20 hover:text-white' : 'bg-slate-100 text-indigo-600 border-slate-200 hover:bg-slate-200 hover:text-indigo-800 shadow-sm'}`}
                   title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
                   aria-label="Toggle Theme"
                 >
                   {isDark ? <Sun size={15} className="text-amber-400" /> : <Moon size={15} className="text-indigo-600" />}
                 </button>

                  {!isAppStandalone && (
                    <button 
                      onClick={handleInstallApp}
                      className="ml-0.5 md:ml-1 p-2 md:px-3 md:py-1.5 bg-[#13b882]/20 hover:bg-[#13b882]/30 text-[#10b981] dark:text-[#89fff1] border border-[#10b981]/30 dark:border-[#89fff1]/30 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 shrink-0 shadow-sm"
                      title="Install App to Device"
                    >
                      <Download size={14} className="animate-bounce" />
                      <span className="hidden md:inline">Install App</span>
                    </button>
                  )}
                  <button 
                    onClick={toggleMute}
                    className={`ml-0.5 md:ml-1 p-2 md:px-3 md:py-1.5 border text-xs font-bold rounded-lg transition-all flex items-center justify-center shrink-0 ${isMuted ? 'bg-amber-500/20 text-amber-500 dark:text-amber-300 border-amber-500/30' : (isDark ? 'bg-white/10 text-white border-white/10 hover:bg-white/20' : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200 shadow-sm')}`}
                    title={isMuted ? "Unmute sound & haptics" : "Mute sound & haptics"}
                    aria-label={isMuted ? "Unmute sound" : "Mute sound"}
                  >
                    {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                  </button>
                 <button 
                   onClick={handleLogout}
                   className={`ml-0.5 md:ml-1 p-2 md:px-3 md:py-1.5 ${isDark ? 'bg-white/10 text-white border-white/10 hover:bg-red-500/20 hover:text-red-300 hover:border-red-500/30' : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-red-50 hover:text-red-600 hover:border-red-200 shadow-sm'} text-xs font-bold rounded-lg transition-all border flex items-center justify-center shrink-0`}
                   aria-label="Sign Out"
                 >
                   <span className="hidden md:block">Sign Out</span>
                   <LogOut size={16} className="md:hidden" />
                 </button>
               </div>
              </div>
             </div>
           )}

           {error && (
              <NotificationToast
                message={error ?? ''}
                onClose={() => setError(null)}
                duration={5000}
              />
           )}
           {showResumedToast && (
             <NotificationToast
               title="Welcome Back!"
               message={`Resuming from question ${currentQuestionIndex + 1}`}
               icon={<Zap size={20} className="animate-pulse" />}
               onClose={() => setShowResumedToast(false)}
             />
           )}

           {showRetakeToast && (
             <NotificationToast
               title="🎯 Retake Mode Active!"
               message="Your teacher granted you a fresh attempt. Aim for a new high score!"
               icon={<RotateCcw size={20} className="animate-spin text-amber-400" />}
               onClose={() => setShowRetakeToast(false)}
             />
           )}

            {!authUser || !profileStats ? (
             <div className={`flex-1 flex flex-col justify-center items-center relative w-full min-h-[100dvh] overflow-y-auto sm:overflow-hidden transition-colors duration-300 ${
               isDark ? 'bg-[#030812] text-white' : 'bg-[#f4fbf7] text-slate-900'
             }`}>
                
                {/* ── Clean Subtle Background Glows ── */}
                {!authLoading && (
                  <>
                    <div className={`absolute top-1/4 -left-20 w-80 h-80 rounded-full blur-[100px] pointer-events-none ${
                      isDark ? 'bg-emerald-600/10' : 'bg-emerald-400/20'
                    }`} />
                    <div className={`absolute bottom-1/4 -right-20 w-80 h-80 rounded-full blur-[100px] pointer-events-none ${
                      isDark ? 'bg-teal-600/10' : 'bg-teal-400/20'
                    }`} />
                  </>
                )}

               {authLoading || (authUser && !profileStats) ? (
                  <Loader2 size={40} className="text-emerald-500 animate-spin relative z-10" />
                ) : !authUser ? (
                  <>
                    {/* Theme Toggle Button */}
                    <button
                      type="button"
                      onClick={() => setIsDark(d => !d)}
                      className="fixed top-5 right-5 z-50 flex h-9 w-9 items-center justify-center rounded-xl border transition-colors shadow-sm bg-white/90 text-slate-700 border-slate-200 hover:bg-white hover:border-slate-300 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10"
                      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                    >
                      {isDark ? <Sun size={15} /> : <Moon size={15} />}
                    </button>

                    <div className="w-full max-w-4xl mx-auto relative z-10 animate-fade-in my-auto p-4 sm:p-6 lg:p-10">
                      
                      {/* Card Container */}
                      <div className="w-full overflow-hidden rounded-3xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 shadow-[0_20px_60px_rgba(0,0,0,0.06)] dark:shadow-2xl grid grid-cols-1 lg:grid-cols-12">
                        
                        {/* ── LEFT PANEL: Clean Brand Hero ─────────────────────────── */}
                        <div className="lg:col-span-5 relative flex flex-col justify-between p-6 sm:p-8 bg-gradient-to-b from-emerald-50 via-teal-50/40 to-emerald-50/20 dark:from-[#0a2e22] dark:to-[#081a14] border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800">

                          {/* Logo */}
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                              <img
                                src="/student-favicon/favicon-96x96.png"
                                alt="StudentPortal Logo"
                                className="h-8 w-8 rounded-xl object-cover shadow-sm"
                              />
                              <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">StudentPortal</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => { triggerHaptic(); window.location.reload(); }}
                              className="w-7 h-7 rounded-lg bg-slate-200/60 hover:bg-slate-200 text-slate-600 hover:text-slate-900 dark:bg-white/5 dark:hover:bg-white/10 dark:text-slate-400 dark:hover:text-white border border-slate-300/60 dark:border-white/10 transition-colors flex items-center justify-center"
                              title="Refresh"
                            >
                              <RotateCcw size={13} />
                            </button>
                          </div>

                          {/* Headline & Description */}
                          <div className="my-6 sm:my-8 space-y-2.5">
                            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white leading-snug">
                              Empowering Learners,<br />
                              <span className="text-emerald-600 dark:text-emerald-400">Inspiring Growth.</span>
                            </h2>
                            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                              Interactive quizzes, AI study tools, and reward streaks built for students.
                            </p>
                          </div>

                          {/* Avatar Image */}
                          <div className="w-full flex justify-center mt-auto">
                            <img
                              src="https://cdn.store.link/products/sweetmist67876/t9uljn-kidss.png?versionId=f2q7AQGwB1ViAfOtSBdnoMljpbhft9ZJ"
                              alt="StudentPortal Characters"
                              className="w-full max-h-[220px] sm:max-h-[250px] object-contain object-bottom"
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).src = '/kids_students_avatar.png';
                              }}
                            />
                          </div>

                        </div>

                        {/* ── RIGHT PANEL: Clean Auth Form ─────────────────────────── */}
                        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center bg-white dark:bg-[#0f172a]">
                          
                          <div className="w-full max-w-sm mx-auto space-y-6">
                            
                            {/* Header */}
                            <div>
                              <h3 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                                {authTab === 'login' ? 'Sign in to Student Portal' : 'Create Student Account'}
                              </h3>
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                {authTab === 'login' 
                                  ? 'Welcome back! Enter your student details to continue.' 
                                  : 'Pick your avatar and get started in seconds.'}
                              </p>
                            </div>

                            {/* Error Banner */}
                            {error && (
                              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2 dark:bg-rose-500/10 dark:border-rose-500/30 dark:text-rose-300">
                                <AlertCircle size={15} className="shrink-0 text-rose-500 dark:text-rose-400" />
                                <span>{error}</span>
                              </div>
                            )}

                            {/* Form */}
                            <form onSubmit={handleAuth} className="space-y-4">
                                
                                {authTab === 'register' && (
                                  <div className="space-y-2">
                                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Choose your avatar</label>
                                    <div className="grid grid-cols-4 gap-2">
                                      {AVATARS.slice(0, 8).map(av => (
                                        <button
                                          type="button"
                                          key={av}
                                          onClick={() => { triggerHaptic(); setAvatar(av); }}
                                          className={`aspect-square rounded-xl p-1 transition-all relative flex flex-col items-center justify-center ${
                                            avatar === av 
                                              ? 'bg-emerald-50 border-2 border-emerald-600 shadow-sm dark:bg-emerald-500/20 dark:border-emerald-500' 
                                              : 'bg-slate-50 border border-slate-200 hover:border-slate-300 dark:bg-slate-900 dark:border-slate-700 dark:hover:border-slate-600'
                                          }`}
                                        >
                                          <img src={`https://api.navii.dev/avatar/${av}?size=64&tileBg=auto`} alt={av} className="w-full h-full rounded-lg object-cover" />
                                          {avatar === av && (
                                            <div className="absolute top-1 right-1 w-3.5 h-3.5 rounded-full bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950 flex items-center justify-center">
                                              <CheckCircle2 size={10} />
                                            </div>
                                          )}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {/* Username / Email */}
                                <div className="space-y-1.5">
                                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                                    Username or Email
                                  </label>
                                  <input
                                    type="text"
                                    required
                                    placeholder="Enter your username or email"
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 outline-none transition-colors focus:bg-white focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-emerald-500 dark:focus:ring-emerald-500"
                                  />
                                </div>
                                
                                {/* Password */}
                                <div className="space-y-1.5">
                                  <div className="flex items-center justify-between">
                                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                                      Password
                                    </label>
                                    {authTab === 'login' && (
                                      <button 
                                        type="button"
                                        onClick={() => { triggerHaptic(); setShowForgotModal(true); }}
                                        className="text-xs font-medium text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300"
                                      >
                                        Forgot?
                                      </button>
                                    )}
                                  </div>
                                  <div className="relative">
                                    <input
                                      type={showPassword ? "text" : "password"}
                                      required
                                      placeholder="••••••••"
                                      value={password}
                                      onChange={(e) => setPassword(e.target.value)}
                                      className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 outline-none transition-colors focus:bg-white focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-emerald-500 dark:focus:ring-emerald-500"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => setShowPassword(!showPassword)}
                                      className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                      tabIndex={-1}
                                    >
                                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                                    </button>
                                  </div>
                                </div>

                                {/* Primary Button */}
                                <button
                                  type="submit"
                                  disabled={isJoining || !username.trim() || password.length < 6}
                                  className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed mt-2 shadow-sm"
                                >
                                  {isJoining ? (
                                    <span className="flex items-center justify-center gap-2">
                                      <Loader2 className="animate-spin" size={15}/> 
                                      {authTab === 'login' ? 'Signing in...' : 'Registering...'}
                                    </span>
                                  ) : (
                                    <span>{authTab === 'login' ? 'Sign in' : 'Create account'}</span>
                                  )}
                                </button>
                            </form>

                            {/* Footer Switch */}
                            <p className="text-center text-xs text-slate-500 dark:text-slate-400">
                              {authTab === 'login' ? "Don't have a student account? " : "Already have an account? "}
                              <button
                                type="button"
                                onClick={() => { triggerHaptic(); setAuthTab(authTab === 'login' ? 'register' : 'login'); }}
                                className="font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                              >
                                {authTab === 'login' ? 'Sign up' : 'Sign in'}
                              </button>
                            </p>

                          </div>
                        </div>

                      </div>
                    </div>
                  </>
                ) : null}

                {showInstallModal && (
                  <div className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
                    <div className="bg-[#0f111a] border border-white/10 rounded-3xl p-6 md:p-8 max-w-md w-full text-center space-y-5 shadow-2xl relative">
                      <button onClick={() => setShowInstallModal(false)} className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors">
                        <X size={20} />
                      </button>
                      
                      <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#13b882]/30 to-[#89fff1]/30 border border-[#89fff1]/30 flex items-center justify-center mx-auto text-[#89fff1] shadow-[0_0_30px_rgba(137,255,241,0.2)]">
                        <Download size={32} className="animate-bounce" />
                      </div>

                      <div className="space-y-1">
                        <h3 className="text-xl md:text-2xl font-black text-white">Install Student Portal</h3>
                        <p className="text-slate-400 text-xs md:text-sm font-medium">Get the fast, standalone app on your home screen</p>
                      </div>

                      <div className="grid grid-cols-1 gap-3 text-left bg-white/5 p-4 rounded-2xl border border-white/5">
                        <div className="flex items-start gap-3">
                          <div className="p-2 rounded-xl bg-[#13b882]/20 text-[#89fff1] shrink-0 mt-0.5">
                            <Rocket size={16} />
                          </div>
                          <div>
                            <h4 className="text-xs font-bold text-white">1-Tap Launcher</h4>
                            <p className="text-[11px] text-slate-400">Launch instantly from your phone or desktop without typing URLs.</p>
                          </div>
                        </div>

                        <div className="flex items-start gap-3">
                          <div className="p-2 rounded-xl bg-purple-500/20 text-purple-300 shrink-0 mt-0.5">
                            <Bell size={16} />
                          </div>
                          <div>
                            <h4 className="text-xs font-bold text-white">Instant Notifications</h4>
                            <p className="text-[11px] text-slate-400">Stay updated on new homework, announcements, and live quiz pins.</p>
                          </div>
                        </div>

                        <div className="flex items-start gap-3">
                          <div className="p-2 rounded-xl bg-amber-500/20 text-amber-300 shrink-0 mt-0.5">
                            <Zap size={16} />
                          </div>
                          <div>
                            <h4 className="text-xs font-bold text-white">Faster & Offline Ready</h4>
                            <p className="text-[11px] text-slate-400">Caches resources locally so lessons load smoothly even on slow networks.</p>
                          </div>
                        </div>
                      </div>

                      <div className="flex gap-3 pt-2">
                        <button
                          onClick={() => setShowInstallModal(false)}
                          className="flex-1 py-3 bg-white/10 hover:bg-white/15 text-slate-300 font-bold rounded-xl text-xs md:text-sm transition-colors border border-white/10"
                        >
                          Maybe Later
                        </button>
                        <button
                          onClick={triggerActualInstall}
                          className="flex-1 py-3 bg-gradient-to-r from-[#13b882] to-[#89fff1] text-black font-bold rounded-xl text-xs md:text-sm shadow-[0_0_20px_rgba(137,255,241,0.4)] hover:shadow-[0_0_30px_rgba(137,255,241,0.6)] transition-all flex items-center justify-center gap-2"
                        >
                          <span>Install Now</span>
                          <Sparkles size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {showDesktopInstallGuide && (
                  <div className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
                    <div className="bg-[#0f111a] border border-white/10 rounded-2xl p-6 max-w-sm w-full text-center space-y-4 shadow-2xl relative">
                      <button onClick={() => setShowDesktopInstallGuide(false)} className="absolute top-3 right-3 text-slate-400 hover:text-white">
                        <X size={18} />
                      </button>
                      <div className="w-12 h-12 rounded-xl bg-[#13b882]/20 border border-[#89fff1]/30 flex items-center justify-center mx-auto text-[#89fff1]">
                        <Download size={24} />
                      </div>
                      <h3 className="text-lg font-bold text-white">Install on Desktop</h3>
                      <ol className="text-slate-300 text-xs text-left space-y-3 bg-white/5 p-4 rounded-xl border border-white/5">
                        <li className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-[#13b882] text-black font-bold flex items-center justify-center shrink-0 text-[10px]">1</span>
                          Look at your browser's address bar (top right).
                        </li>
                        <li className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-[#13b882] text-black font-bold flex items-center justify-center shrink-0 text-[10px]">2</span>
                          Click the <strong className="text-white">Install App</strong> icon (🖥️ / ➕).
                        </li>
                        <li className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-[#13b882] text-black font-bold flex items-center justify-center shrink-0 text-[10px]">3</span>
                          Or open browser menu <strong className="text-white">(⋮) → Install Student Portal</strong>.
                        </li>
                      </ol>
                      <button
                        onClick={() => setShowDesktopInstallGuide(false)}
                        className="w-full py-2.5 bg-[#13b882] text-black font-bold rounded-xl text-xs hover:bg-[#13b882]/90 transition-colors"
                      >
                        Got it!
                      </button>
                    </div>
                  </div>
                )}

                {showIOSInstallGuide && (
                  <div className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
                    <div className="bg-[#0f111a] border border-white/10 rounded-2xl p-6 max-w-sm w-full text-center space-y-4 shadow-2xl relative">
                      <button onClick={() => setShowIOSInstallGuide(false)} className="absolute top-3 right-3 text-slate-400 hover:text-white">
                        <X size={18} />
                      </button>
                      <div className="w-12 h-12 rounded-xl bg-[#13b882]/20 border border-[#89fff1]/30 flex items-center justify-center mx-auto text-[#89fff1]">
                        <Smartphone size={24} />
                      </div>
                      <h3 className="text-lg font-bold text-white">Install on iPhone / iPad</h3>
                      <ol className="text-slate-300 text-xs text-left space-y-3 bg-white/5 p-4 rounded-xl border border-white/5">
                        <li className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-[#13b882] text-black font-bold flex items-center justify-center shrink-0 text-[10px]">1</span>
                          Tap the <strong className="text-white">Share</strong> icon in Safari.
                        </li>
                        <li className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-[#13b882] text-black font-bold flex items-center justify-center shrink-0 text-[10px]">2</span>
                          Scroll down & tap <strong className="text-white">Add to Home Screen</strong>.
                        </li>
                        <li className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-[#13b882] text-black font-bold flex items-center justify-center shrink-0 text-[10px]">3</span>
                          Tap <strong className="text-white">Add</strong> to launch it as an app!
                        </li>
                      </ol>
                      <button
                        onClick={() => setShowIOSInstallGuide(false)}
                        className="w-full py-2.5 bg-[#13b882] text-black font-bold rounded-xl text-xs hover:bg-[#13b882]/90 transition-colors"
                      >
                        Got it!
                      </button>
                    </div>
                  </div>
                )}
             </div>
           ) : (
             <div className="flex-1 overflow-y-auto custom-scrollbar p-6">
                {/* Urgent Assignments Alert */}
                {(() => {
                  const now = Date.now();
                  const urgentAssignments = homeworkQuizzes.filter(h => {
                    const isDueSoon = h.quiz.dueDate && (h.quiz.dueDate - now) < 24 * 60 * 60 * 1000 && (h.quiz.dueDate - now) > 0;
                    const isCompleted = getStudentProgressEntry(h.quiz.students)?.completed;
                    return isDueSoon && !isCompleted;
                  });

                  if (urgentAssignments.length === 0) return null;

                  return (
                    <div className="mb-6 bg-red-500/10 border border-red-500/20 rounded-2xl p-4 flex items-center justify-between shadow-[0_0_20px_rgba(239,68,68,0.15)] animate-pulse-slow">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-red-500/20 text-red-400 rounded-lg">
                          <AlertCircle size={20} />
                        </div>
                        <div>
                          <h3 className="text-red-400 font-bold">Action Required</h3>
                          <p className="text-sm text-red-300/80">You have {urgentAssignments.length} assignment{urgentAssignments.length > 1 ? 's' : ''} due in less than 24 hours!</p>
                        </div>
                      </div>
                      <button 
                        onClick={() => setActiveTab('assignments')}
                        className="px-4 py-2 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded-xl font-bold text-sm transition-colors border border-red-500/30"
                      >
                        View
                      </button>
                    </div>
                  );
                })()}

                {/* Retake Opportunity Banner */}
                {(() => {
                  const retakeQuiz = homeworkQuizzes.find(h => {
                    const sData = getStudentProgressEntry(h.quiz.students);
                    return sData?.retakeGranted && !sData?.completed;
                  });
                  if (!retakeQuiz) return null;
                  const sData = getStudentProgressEntry(retakeQuiz.quiz.students);
                  return (
                    <motion.div
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 p-4 rounded-2xl text-white shadow-xl mb-6 border border-indigo-400/30 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 relative overflow-hidden"
                    >
                      <div className="flex items-center gap-3.5 relative z-10">
                        <div className="p-3 bg-white/20 rounded-xl backdrop-blur-md shrink-0">
                          <RotateCcw size={24} className="text-yellow-300" />
                        </div>
                        <div>
                          <span className="text-[10px] uppercase font-bold tracking-widest bg-yellow-400/20 text-yellow-300 px-2.5 py-0.5 rounded-full border border-yellow-400/30">
                            🎉 Retake Opportunity Granted!
                          </span>
                          <h4 className="font-black text-lg leading-tight mt-1">{retakeQuiz.quiz.topic || 'Quiz Retake'}</h4>
                          {sData?.retakeNote && (
                            <p className="text-xs text-indigo-100 italic mt-1 font-medium bg-black/20 px-2.5 py-1 rounded-lg border border-white/10">
                              💡 Teacher Note: "{sData.retakeNote}"
                            </p>
                          )}
                        </div>
                      </div>
                      <button
                        onClick={() => { triggerHaptic(); setPin(retakeQuiz.pin); handleJoin(undefined, retakeQuiz.pin); }}
                        className="w-full md:w-auto px-5 py-2.5 bg-yellow-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl hover:bg-yellow-300 transition-all shadow-lg shrink-0 flex items-center justify-center gap-2"
                      >
                        <RotateCcw size={14} /> Start Retake Now
                      </button>
                    </motion.div>
                  );
                })()}

               <AnimatePresence mode="wait">
               {activeTab === 'home' && (() => {
                  const rankThresholds = [
                    { max: 500, name: 'Novice', color: 'text-slate-400', bg: 'bg-slate-400', glow: 'shadow-[0_0_15px_rgba(148,163,184,0.5)]' },
                    { max: 1000, name: 'Explorer', color: 'text-emerald-400', bg: 'bg-emerald-400', glow: 'shadow-[0_0_15px_rgba(52,211,153,0.5)]' },
                    { max: 2500, name: 'Scholar', color: 'text-indigo-400', bg: 'bg-indigo-400', glow: 'shadow-[0_0_15px_rgba(99,102,241,0.5)]' },
                    { max: 5000, name: 'Master', color: 'text-amber-400', bg: 'bg-amber-400', glow: 'shadow-[0_0_15px_rgba(251,191,36,0.5)]' },
                    { max: Infinity, name: 'Legend', color: 'text-rose-400', bg: 'bg-rose-400', glow: 'shadow-[0_0_15px_rgba(244,63,94,0.5)]' },
                  ];
                  let currentRank = rankThresholds[0];
                  for (let i = 0; i < rankThresholds.length; i++) {
                    if (profileStats!.totalPoints < rankThresholds[i].max) {
                      currentRank = rankThresholds[i === 0 ? 0 : i - 1] || rankThresholds[0];
                      break;
                    }
                  }
                  
                  const pendingAssignments = homeworkQuizzes.filter(h => !getStudentProgressEntry(h.quiz.students)?.completed);

                  return (
                    <motion.div 
                      key="home" 
                      initial={{opacity: 0, scale: 0.95, y: 10}} 
                      animate={{opacity: 1, scale: 1, y: 0}} 
                      exit={{opacity: 0, scale: 0.95, y: -10}} 
                      transition={{duration: 0.2}} 
                      className="grid grid-cols-1 lg:grid-cols-12 gap-6 pb-24"
                    >
                      <div className="lg:col-span-8 space-y-6">
                        {/* Welcome Banner */}
                        <div className={`bg-gradient-to-br ${isDark ? 'from-[#1e1b4b]/95 via-[#272368]/90 to-[#0f172a]/95 border-indigo-500/30' : 'from-indigo-600 via-indigo-700 to-purple-800 border-indigo-400/30 shadow-indigo-500/20'} border rounded-[2.5rem] p-6 md:p-8 relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl backdrop-blur-xl transition-all`}>
                          <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/15 blur-[80px] rounded-full pointer-events-none" />
                          <div className="relative z-10 text-center md:text-left">
                            <div className="inline-flex items-center gap-2 bg-white/20 border border-white/30 px-3 py-1 rounded-full text-white text-xs font-bold uppercase tracking-widest mb-3 backdrop-blur-md">
                              <Sparkles size={13} className="text-amber-300 animate-pulse" /> Welcome Back
                            </div>
                            <h1 className="text-2xl md:text-4xl font-black text-white tracking-tight mb-2 leading-tight">
                              Ready to level up, <span className="bg-gradient-to-r from-amber-300 via-yellow-200 to-[#89fff1] bg-clip-text text-transparent">{formatStudentDisplayName(profileStats!.name)}</span>?
                            </h1>
                            <p className="text-indigo-100 font-medium text-sm md:text-base">You're doing great! Keep crushing those challenges today.</p>
                          </div>
                          <div className="relative z-10 hidden md:flex w-24 h-24 bg-white/10 rounded-full border border-white/20 items-center justify-center text-white shadow-xl shrink-0">
                            <Zap size={40} className="text-amber-300 animate-pulse" />
                          </div>
                        </div>

                        {/* Daily Quests Section */}
                        {profileStats?.quests && profileStats.quests.length > 0 && (
                          <div className={`${isDark ? 'bg-[#14182b]/80 border-white/10 shadow-xl' : 'bg-white/95 border-slate-200 shadow-md shadow-slate-200/50'} backdrop-blur-xl rounded-[2.5rem] p-6 border transition-colors`}>
                            <div className="flex items-center justify-between mb-5">
                              <h3 className={`text-lg md:text-xl font-black ${isDark ? 'text-white' : 'text-slate-900'} flex items-center gap-2`}>
                                <Target size={22} className="text-amber-500"/> Daily Quests
                              </h3>
                              <span className={`text-xs font-bold ${isDark ? 'text-slate-400 bg-white/5 border-white/10' : 'text-slate-600 bg-slate-100 border-slate-200'} px-3 py-1 rounded-full border`}>
                                {profileStats.quests.filter(q => q.isCompleted).length} / {profileStats.quests.length} Completed
                              </span>
                            </div>
                            <div className="space-y-3">
                              {profileStats.quests.map(quest => {
                                const progressPct = Math.min(100, Math.round((quest.progress / quest.target) * 100));
                                return (
                                  <div key={quest.id} className={`${isDark ? 'bg-gradient-to-r from-[#191d38] to-[#121528] border-[#273056]' : 'bg-slate-50 border-slate-200/90'} border rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm relative overflow-hidden transition-all`}>
                                    <div className="flex-1">
                                      <div className="flex items-center gap-2 mb-1">
                                        <h4 className={`font-extrabold text-base ${quest.isCompleted ? (isDark ? 'text-slate-500 line-through' : 'text-slate-400 line-through') : (isDark ? 'text-white' : 'text-slate-900')}`}>{quest.title}</h4>
                                        <span className={`text-xs font-bold ${isDark ? 'text-amber-300 bg-amber-500/20 border-amber-500/30' : 'text-amber-800 bg-amber-50 border-amber-200'} px-2 py-0.5 rounded-full border flex items-center gap-1`}>
                                          <Zap size={11} className="text-amber-500"/> +{quest.points} pts
                                        </span>
                                      </div>
                                      <div className={`w-full h-2 ${isDark ? 'bg-slate-800 border-white/5' : 'bg-slate-200 border-slate-300/60'} rounded-full overflow-hidden mt-2 border`}>
                                        <div className={`h-full transition-all duration-500 ${quest.isCompleted ? 'bg-emerald-500' : 'bg-gradient-to-r from-indigo-500 to-purple-500'}`} style={{ width: `${progressPct}%` }} />
                                      </div>
                                    </div>
                                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                                      <span className={`text-xs font-black ${isDark ? 'text-slate-300 bg-black/40 border-white/10' : 'text-slate-700 bg-white border-slate-200 shadow-sm'} px-3 py-1 rounded-xl border`}>{quest.progress} / {quest.target}</span>
                                      {quest.isCompleted ? (
                                        <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-500 flex items-center justify-center border border-emerald-500/30 shadow-[0_0_12px_rgba(16,185,129,0.3)]">
                                          <CheckCircle2 size={18} />
                                        </div>
                                      ) : (
                                        <div className={`w-8 h-8 rounded-xl ${isDark ? 'bg-white/5 border-white/10' : 'bg-slate-200/70 border-slate-300'}`} />
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* Homework Progress Section */}
                        <div className={`${isDark ? 'bg-[#14182b]/80 border-white/10 shadow-xl' : 'bg-white/95 border-slate-200 shadow-md shadow-slate-200/50'} backdrop-blur-xl rounded-[2.5rem] p-6 border transition-colors`}>
                          <div className="flex justify-between items-center mb-5">
                            <h3 className={`text-lg md:text-xl font-black ${isDark ? 'text-white' : 'text-slate-900'} flex items-center gap-2`}>
                              <Clock size={22} className="text-indigo-500"/> Homework Progress
                            </h3>
                            {pendingAssignments.length > 0 && (
                              <span className={`text-xs font-bold ${isDark ? 'text-indigo-300 bg-indigo-500/20 border-indigo-500/30' : 'text-indigo-700 bg-indigo-50 border-indigo-200'} px-3 py-1 rounded-full border`}>
                                {pendingAssignments.length} Pending
                              </span>
                            )}
                          </div>
                          {pendingAssignments.length > 0 ? (
                            <div className="space-y-3">
                              {pendingAssignments.map((h, i) => {
                                const borderColors = ['border-l-indigo-500', 'border-l-emerald-500', 'border-l-amber-500', 'border-l-rose-500'];
                                const textColors = ['text-indigo-500 dark:text-indigo-400', 'text-emerald-500 dark:text-emerald-400', 'text-amber-500 dark:text-amber-400', 'text-rose-500 dark:text-rose-400'];
                                const bgColors = ['bg-indigo-500/15', 'bg-emerald-500/15', 'bg-amber-500/15', 'bg-rose-500/15'];
                                const colorIdx = i % 4;
                                
                                return (
                                  <div key={i} className={`flex flex-col md:flex-row items-start md:items-center justify-between p-4 rounded-2xl ${isDark ? 'bg-[#181d38] border-white/10 hover:border-indigo-500/40' : 'bg-slate-50 border-slate-200 hover:border-indigo-300'} border-l-4 border ${borderColors[colorIdx]} transition-all gap-4 shadow-sm`}>
                                    <div className="flex items-center gap-3.5">
                                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${isDark ? 'border-white/10' : 'border-slate-200'} border ${bgColors[colorIdx]} ${textColors[colorIdx]}`}>
                                        <BookOpen size={22} />
                                      </div>
                                      <div>
                                        <h4 className={`${isDark ? 'text-white' : 'text-slate-900'} font-black text-base md:text-lg leading-snug`}>{h.quiz.topic || 'Assignment'}</h4>
                                        <p className={`${isDark ? 'text-slate-400' : 'text-slate-600'} text-xs font-medium mt-0.5`}>PIN: <strong className={`${isDark ? 'text-indigo-300' : 'text-indigo-600'} font-mono`}>{h.pin}</strong> • {h.quiz.questions.length} questions</p>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-3 w-full md:w-auto shrink-0">
                                      {h.quiz.dueDate && h.quiz.dueDate < Date.now() ? (
                                        <button disabled className={`w-full md:w-auto ${isDark ? 'bg-slate-800 text-slate-500 border-slate-700' : 'bg-slate-200 text-slate-500 border-slate-300'} px-5 py-2.5 rounded-xl text-xs font-bold border cursor-not-allowed`}>Assignment Closed</button>
                                      ) : (
                                        <button onClick={() => { setPin(h.pin); handleJoin(undefined, h.pin); }} className="w-full md:w-auto bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl text-xs font-bold transition-all border border-indigo-400/30 shadow-md shadow-indigo-500/20 active:scale-95">Start Now</button>
                                      )}
                                      <button onClick={() => handleRemoveHomework(h.pin)} className={`p-2.5 ${isDark ? 'text-slate-400 border-white/10' : 'text-slate-500 border-slate-200'} hover:text-rose-500 hover:bg-rose-500/10 rounded-xl transition-colors border hover:border-rose-500/30`} title="Remove Assignment">
                                        <Trash2 size={18} />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <div className={`text-center py-8 ${isDark ? 'bg-white/5 border-white/5' : 'bg-slate-50 border-slate-200'} rounded-2xl border`}>
                               <p className={`${isDark ? 'text-slate-400' : 'text-slate-600'} font-medium text-sm`}>🎉 All caught up! No pending assignments.</p>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Right Sidebar Column */}
                      <div className="lg:col-span-4 space-y-6">
                        {/* Rank & Achievements Box */}
                        <div className={`${isDark ? 'bg-gradient-to-b from-[#14182b]/95 to-[#0d101d]/95 border-white/10 shadow-2xl' : 'bg-white/95 border-slate-200 shadow-md shadow-slate-200/50'} backdrop-blur-xl rounded-[2.5rem] p-6 border text-center relative overflow-hidden flex flex-col items-center justify-center transition-colors`}>
                          <h3 className={`text-xs font-black ${isDark ? 'text-slate-400' : 'text-slate-500'} uppercase tracking-widest mb-4`}>Rank & Achievements</h3>
                          
                          {/* Glowing Avatar Frame */}
                          <div className="relative mb-4 mt-2">
                            <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-28 h-6 bg-indigo-500/40 blur-xl rounded-full animate-pulse" />
                            <div className={`w-28 h-28 mx-auto relative z-10 rounded-full border-2 ${isDark ? 'border-indigo-400/50 bg-gradient-to-b from-indigo-500/20 to-purple-500/20' : 'border-indigo-200 bg-gradient-to-b from-indigo-50 to-purple-50'} p-2 shadow-lg`}>
                              <img src={`https://api.navii.dev/avatar/${profileStats?.avatar || AVATARS[0]}.png?color=6366f1`} className="w-full h-full object-contain drop-shadow-[0_8px_16px_rgba(99,102,241,0.4)]" alt="Mascot Avatar" />
                            </div>
                          </div>
                          
                          <div className={`px-4 py-1.5 rounded-full ${currentRank.bg.replace('bg-', 'bg-').replace('400', '500/20')} border ${isDark ? 'border-white/20' : 'border-slate-300'} flex items-center justify-center gap-2 ${currentRank.glow} mb-3`}>
                            <Trophy size={18} className={currentRank.color} />
                            <span className={`text-base font-black ${currentRank.color} tracking-wide`}>{currentRank.name}</span>
                          </div>

                          <div className={`flex justify-center items-center gap-4 mt-4 w-full ${isDark ? 'bg-white/5 border-white/5' : 'bg-slate-50 border-slate-200'} p-4 rounded-2xl border`}>
                            <div className="text-center w-1/2">
                              <p className={`text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>{profileStats!.totalPoints}</p>
                              <p className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-500'} font-bold uppercase tracking-wider mt-0.5`}>Total Points</p>
                            </div>
                            <div className={`w-px h-8 ${isDark ? 'bg-white/10' : 'bg-slate-200'}`} />
                            <div className="text-center w-1/2">
                              <p className={`text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>{profileStats!.quizzesCompleted}</p>
                              <p className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-500'} font-bold uppercase tracking-wider mt-0.5`}>Quizzes</p>
                            </div>
                          </div>
                          
                          {/* Badges Display */}
                          {profileStats?.badges && profileStats.badges.length > 0 && (
                            <div className={`mt-5 pt-5 border-t ${isDark ? 'border-white/10' : 'border-slate-200'} w-full`}>
                              <h4 className={`text-[10px] font-extrabold ${isDark ? 'text-slate-400' : 'text-slate-500'} uppercase tracking-widest mb-3`}>Earned Badges ({profileStats.badges.length})</h4>
                              <div className="flex flex-wrap justify-center gap-2">
                                {profileStats.badges.map((badge, idx) => (
                                  <div key={idx} className={`${isDark ? 'bg-white/10 border-white/15' : 'bg-slate-100 border-slate-200 hover:bg-slate-200'} border hover:border-indigo-400/50 rounded-xl p-2 flex items-center gap-2 group relative cursor-help transition-all hover:scale-105 shadow-sm`}>
                                    <div className="flex items-center justify-center">
                                      {renderBadgeIcon(badge.icon, "w-6 h-6")}
                                    </div>
                                    <div className={`absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-max max-w-[200px] ${isDark ? 'bg-[#111424] border-white/20 text-white' : 'bg-slate-900 border-slate-700 text-white'} border text-xs p-3 rounded-xl shadow-2xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-30`}>
                                      <p className="font-bold text-amber-300">{badge.name}</p>
                                      <p className="text-slate-300 mt-0.5 text-[11px]">{badge.description}</p>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Quick Join PIN Actions */}
                        <div className={`${isDark ? 'bg-[#14182b]/80 border-white/10 shadow-xl' : 'bg-white/95 border-slate-200 shadow-md shadow-slate-200/50'} backdrop-blur-xl rounded-[2.5rem] p-6 border transition-colors`}>
                          <h3 className={`text-xs font-black ${isDark ? 'text-slate-400' : 'text-slate-500'} uppercase tracking-widest mb-3`}>Join Live Quiz</h3>
                          <div className="space-y-3">
                            <div className={`${isDark ? 'bg-[#181d38] border-indigo-500/30' : 'bg-slate-50 border-slate-300'} border focus-within:border-indigo-500 focus-within:shadow-md rounded-2xl p-2.5 flex items-center gap-2 transition-all`}>
                              <input 
                                type="text" 
                                value={pin} 
                                onChange={e => setPin(e.target.value.toUpperCase())} 
                                placeholder="ENTER 4-DIGIT PIN" 
                                className={`w-full bg-transparent border-0 px-3 py-2 font-black ${isDark ? 'text-white placeholder:text-slate-500' : 'text-slate-900 placeholder:text-slate-400'} focus:outline-none uppercase text-base text-center tracking-widest placeholder:font-bold`} 
                                maxLength={4} 
                                onKeyDown={e => { if (e.key === 'Enter') handleJoin(); }}
                              />
                              <button 
                                onClick={handleJoin} 
                                disabled={isJoining || pin.length !== 4} 
                                className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-black px-5 py-2.5 rounded-xl transition-all shadow-md disabled:opacity-40 text-xs uppercase tracking-wider whitespace-nowrap active:scale-95 flex items-center justify-center gap-1.5 shrink-0"
                              >
                                {isJoining ? <Loader2 size={16} className="animate-spin" /> : <><Rocket size={14} /> Join</>}
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  );
                })()}
               
               {activeTab === 'assignments' && (() => {
                  const filteredQuizzes = homeworkQuizzes.filter(h => {
                    const isCompleted = getStudentProgressEntry(h.quiz.students)?.completed;
                    if (taskFilter === 'pending') return !isCompleted;
                    if (taskFilter === 'completed') return isCompleted;
                    return true;
                  });

                  const pendingCount = homeworkQuizzes.filter(h => !getStudentProgressEntry(h.quiz.students)?.completed).length;
                  const completedCount = homeworkQuizzes.filter(h => getStudentProgressEntry(h.quiz.students)?.completed).length;

                  return (
                    <motion.div 
                      key="assignments"
                      initial={{opacity: 0, scale: 0.95, y: 10}} 
                      animate={{opacity: 1, scale: 1, y: 0}} 
                      exit={{opacity: 0, scale: 0.95, y: -10}} 
                      transition={{duration: 0.2}} 
                      className="space-y-8 pb-40 animate-fade-in"
                    >
                      {/* Header */}
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                          <div className={`p-3 ${isDark ? 'bg-gradient-to-tr from-indigo-500/30 to-purple-400/30 text-indigo-300 border-indigo-400/30' : 'bg-indigo-100 text-indigo-700 border-indigo-200'} rounded-2xl shadow-md border backdrop-blur-md`}>
                            <Target size={26} />
                          </div>
                          <div>
                            <h2 className={`text-2xl md:text-3xl font-black ${isDark ? 'text-white' : 'text-slate-900'} tracking-tight`}>Homework & Tasks</h2>
                            <p className={`${isDark ? 'text-slate-400' : 'text-slate-600'} font-medium text-xs md:text-sm`}>Manage assigned homework, quizzes, and learning modules</p>
                          </div>
                        </div>

                        {/* Quick PIN Input Bar */}
                        <div className={`${isDark ? 'bg-[#14182b]/90 border-indigo-500/30' : 'bg-white border-slate-300 shadow-sm'} border focus-within:border-indigo-500 rounded-2xl p-2 flex items-center gap-2 transition-all shrink-0`}>
                          <input 
                            type="text" 
                            value={pin} 
                            onChange={e => setPin(e.target.value.toUpperCase())} 
                            placeholder="CLAIM PIN ASSIGNMENT" 
                            className={`bg-transparent border-0 px-3 py-1.5 font-black ${isDark ? 'text-white placeholder:text-slate-500' : 'text-slate-900 placeholder:text-slate-400'} focus:outline-none uppercase text-xs md:text-sm tracking-widest placeholder:font-bold w-44 sm:w-52`} 
                            maxLength={4} 
                            onKeyDown={e => { if (e.key === 'Enter') handleJoin(); }}
                          />
                          <button 
                            onClick={handleJoin} 
                            disabled={isJoining || pin.length !== 4} 
                            className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-black px-4 py-2 rounded-xl transition-all shadow-md disabled:opacity-40 text-xs uppercase tracking-wider whitespace-nowrap active:scale-95 flex items-center justify-center gap-1.5 shrink-0"
                          >
                            {isJoining ? <Loader2 size={14} className="animate-spin" /> : <><Rocket size={13} /> Claim</>}
                          </button>
                        </div>
                      </div>

                      {/* Task Filter Pills */}
                      <div className={`flex ${isDark ? 'bg-[#14182b]/80 border-white/10' : 'bg-white border-slate-200 shadow-sm'} p-1.5 rounded-2xl border text-xs font-bold w-max max-w-full backdrop-blur-xl`}>
                        <button 
                          onClick={() => setTaskFilter('all')} 
                          className={`px-4 py-2 rounded-xl transition-all ${taskFilter === 'all' ? 'bg-indigo-600 text-white shadow-md' : (isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900')}`}
                        >
                          All Tasks ({homeworkQuizzes.length})
                        </button>
                        <button 
                          onClick={() => setTaskFilter('pending')} 
                          className={`px-4 py-2 rounded-xl transition-all ${taskFilter === 'pending' ? 'bg-amber-500 text-white shadow-md' : (isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900')}`}
                        >
                          🎯 Pending ({pendingCount})
                        </button>
                        <button 
                          onClick={() => setTaskFilter('completed')} 
                          className={`px-4 py-2 rounded-xl transition-all ${taskFilter === 'completed' ? 'bg-emerald-600 text-white shadow-md' : (isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900')}`}
                        >
                          🎉 Completed ({completedCount})
                        </button>
                      </div>

                      {/* Quizzes List */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {filteredQuizzes.length === 0 ? (
                          <div className={`col-span-full text-center py-16 ${isDark ? 'bg-[#14182b]/80 border-white/10' : 'bg-white border-slate-200'} border rounded-[2.5rem] relative overflow-hidden backdrop-blur-xl shadow-xl`}>
                            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-indigo-500/10 blur-[80px] rounded-full pointer-events-none" />
                            <div className="relative z-10">
                              <div className="w-20 h-20 mx-auto bg-indigo-500/20 rounded-full flex items-center justify-center mb-6 animate-bounce-short border border-indigo-500/30">
                                <CheckCircle2 size={40} className="text-indigo-500" />
                              </div>
                              <h3 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-slate-900'} mb-2`}>You're All Caught Up!</h3>
                              <p className={`${isDark ? 'text-slate-400' : 'text-slate-600'} font-medium max-w-sm mx-auto`}>No matching homework assignments right now. Enter a PIN above to claim new tasks!</p>
                            </div>
                          </div>
                        ) : (
                          filteredQuizzes.map((h, i) => {
                            const studentData = getStudentProgressEntry(h.quiz.students);
                            const isCompleted = studentData?.completed;
                            const dueDateFormatted = h.quiz.dueDate 
                              ? new Date(h.quiz.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) 
                              : null;

                            return (
                              <div key={i} className={`${isDark ? 'bg-gradient-to-br from-[#181b38]/95 via-[#21264c]/90 to-[#121528]/95 border-white/10' : 'bg-white border-slate-200 shadow-md shadow-slate-200/40'} border rounded-[2.5rem] p-6 flex flex-col justify-between group hover:border-indigo-500/50 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 backdrop-blur-xl relative overflow-hidden`}>
                                <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-full blur-2xl group-hover:bg-indigo-500/15 transition-all" />
                                <div className="relative z-10">
                                  <div className="flex items-center justify-between mb-4">
                                    <span className={`text-xs font-mono font-bold ${isDark ? 'text-indigo-300 bg-indigo-500/20 border-indigo-500/30' : 'text-indigo-700 bg-indigo-50 border-indigo-200'} px-3 py-1 rounded-full border`}>
                                      PIN: {h.pin}
                                    </span>
                                    {isCompleted ? (
                                       <div className="flex items-center gap-2">
                                         {studentData?.score !== undefined && (
                                           <span className={`text-xs ${isDark ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30' : 'bg-indigo-50 text-indigo-700 border-indigo-200'} px-3 py-1 rounded-full font-black flex items-center gap-1 shadow-sm border`}>
                                             🏆 {Math.round((studentData.score / (h.quiz.questions?.length || 1)) * 100)}%
                                           </span>
                                         )}
                                         <span className="text-xs bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30 px-3 py-1 rounded-full font-bold flex items-center gap-1.5 shadow-sm">
                                            <CheckCircle2 size={13} className="text-emerald-500" /> Completed
                                          </span>
                                       </div>
                                    ) : studentData?.retakeGranted ? (
                                      <span className="text-xs bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 px-3 py-1 rounded-full font-bold flex items-center gap-1.5 shadow-sm">
                                        <RotateCcw size={13} className="text-amber-500 animate-spin" /> Retake Granted
                                      </span>
                                    ) : (
                                      <span className="text-xs bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 px-3 py-1 rounded-full font-bold flex items-center gap-1.5 shadow-sm">
                                        <Clock size={13} className="text-amber-500" /> Pending
                                      </span>
                                    )}
                                  </div>

                                  <h3 className={`text-xl font-black ${isDark ? 'text-white' : 'text-slate-900'} leading-snug mb-3 group-hover:text-indigo-600 dark:group-hover:text-indigo-300 transition-colors`}>
                                    {h.quiz.topic || 'Interactive Quiz'}
                                  </h3>

                                  <div className={`flex items-center gap-3 text-xs ${isDark ? 'text-slate-300' : 'text-slate-600'} mb-5`}>
                                    <span className={`flex items-center gap-1.5 ${isDark ? 'bg-white/5 border-white/10' : 'bg-slate-100 border-slate-200'} px-3 py-1 rounded-xl border font-medium`}>
                                      <BookOpen size={14} className="text-indigo-500" />
                                      {h.quiz.questions.length} Questions
                                    </span>
                                    {dueDateFormatted && (
                                      <span className={`flex items-center gap-1.5 ${isDark ? 'bg-white/5 border-white/10 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-800'} px-3 py-1 rounded-xl border font-medium`}>
                                        <Clock size={14} />
                                        Due {dueDateFormatted}
                                      </span>
                                    )}
                                  </div>

                                  {studentData?.retakeNote && !isCompleted && (
                                    <div className={`${isDark ? 'bg-indigo-500/15 border-indigo-500/30 text-indigo-200' : 'bg-indigo-50 border-indigo-200 text-indigo-900'} border p-3.5 rounded-2xl mb-5 text-xs flex items-start gap-2.5 shadow-inner`}>
                                      <Lightbulb size={18} className="text-amber-500 shrink-0 mt-0.5" />
                                      <div>
                                        <span className="font-extrabold text-amber-600 dark:text-amber-400 block mb-0.5 uppercase text-[10px] tracking-wider">Teacher Note</span>
                                        <p className="italic">"{studentData.retakeNote}"</p>
                                      </div>
                                    </div>
                                  )}
                                </div>

                               {!isCompleted && (
                                 <div className={`flex items-center gap-2.5 relative z-10 pt-2 border-t ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
                                   {h.quiz.dueDate && h.quiz.dueDate < Date.now() ? (
                                     <button disabled className={`flex-1 ${isDark ? 'bg-slate-800/50 text-slate-500 border-slate-700/50' : 'bg-slate-200 text-slate-500 border-slate-300'} py-3 rounded-xl font-bold cursor-not-allowed text-xs border`}>Assignment Closed</button>
                                   ) : (
                                     <button onClick={() => { triggerHaptic(); setPin(h.pin); handleJoin(undefined, h.pin); }} className="flex-1 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white py-3 rounded-xl font-black transition-all shadow-md flex items-center justify-center gap-2 text-xs uppercase tracking-wider active:scale-95">
                                       {studentData?.retakeGranted ? <><RotateCcw size={15} /> Retake Assignment</> : <><PlayCircle size={15} /> Start Assignment</>}
                                     </button>
                                   )}
                                   <button onClick={() => handleRemoveHomework(h.pin)} className={`p-3 ${isDark ? 'bg-white/5 text-slate-400 border-white/10' : 'bg-slate-100 text-slate-500 border-slate-200'} hover:text-rose-500 border hover:border-rose-500/30 hover:bg-rose-500/10 rounded-xl transition-colors`} title="Remove Assignment">
                                     <Trash2 size={18} />
                                   </button>
                                 </div>
                               )}
                              </div>
                            );
                          })
                        )}
                      </div>

                   <div className="flex items-center justify-between mt-12 mb-6">
                     <h2 className={`text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>Interactive Modules</h2>
                   </div>

                   <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                     {assignedModules.length === 0 ? (
                       <div className={`col-span-full text-center py-16 ${isDark ? 'bg-[#181d38]/80 border-indigo-500/20' : 'bg-white border-slate-200'} border rounded-[2rem] relative overflow-hidden backdrop-blur-xl shadow-xl`}>
                         <div className="relative z-10">
                           <div className="w-20 h-20 mx-auto bg-indigo-500/20 rounded-full flex items-center justify-center mb-6 border border-indigo-500/30 shadow-lg">
                             <Layers size={40} className="text-indigo-500" />
                           </div>
                           <h3 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-slate-900'} mb-2`}>No Modules Assigned Yet</h3>
                           <p className={`${isDark ? 'text-slate-400' : 'text-slate-600'} font-medium max-w-sm mx-auto`}>Your teacher hasn't assigned any interactive modules to your class yet.</p>
                         </div>
                       </div>
                     ) : (
                        assignedModules.map((mod) => {
                          const isCompleted = profileStats?.completedModules?.includes(mod.id);
                          return (
                            <div 
                              key={mod.id}
                              onClick={() => { triggerHaptic(); setViewingModule(mod); }}
                              className={`${isDark ? 'bg-gradient-to-br from-[#181b38]/90 via-[#21264c]/80 to-[#121528]/90 border-white/10' : 'bg-white border-slate-200 shadow-md shadow-slate-200/40'} border rounded-[2rem] p-6 hover:border-indigo-500/50 hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300 cursor-pointer group flex flex-col justify-between relative overflow-hidden`}
                            >
                              <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-full blur-2xl group-hover:bg-indigo-500/15 transition-all" />
                              <div>
                                <div className="flex items-center justify-between mb-4 relative z-10">
                                  <span className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-indigo-300 bg-indigo-500/20 border-indigo-500/30' : 'text-indigo-700 bg-indigo-50 border-indigo-200'} px-3 py-1 rounded-full border flex items-center gap-1.5 backdrop-blur-sm`}>
                                    <span>{getSubjectIcon(mod.subject || '')}</span>
                                    {mod.subject || 'General'}
                                  </span>
                                  {isCompleted ? (
                                    <span className="text-xs bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30 px-3 py-1 rounded-full font-bold flex items-center gap-1.5 shadow-sm">
                                      <CheckCircle2 size={13} className="text-emerald-500" /> Completed
                                    </span>
                                  ) : (
                                    <span className="text-xs bg-gradient-to-r from-amber-500/20 to-indigo-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 px-3 py-1 rounded-full font-bold flex items-center gap-1.5 shadow-sm">
                                      <Sparkles size={13} className="text-amber-500 animate-pulse" /> New Module
                                    </span>
                                  )}
                                </div>
                                <h3 className={`text-xl font-black ${isDark ? 'text-white' : 'text-slate-900'} mb-2 group-hover:text-indigo-600 dark:group-hover:text-indigo-300 transition-colors line-clamp-2 leading-snug tracking-tight relative z-10`}>
                                  {mod.topic}
                                </h3>
                                <div className={`flex items-center gap-3 text-xs ${isDark ? 'text-slate-300' : 'text-slate-600'} mb-6 relative z-10`}>
                                  <span className={`flex items-center gap-1.5 ${isDark ? 'bg-white/5 border-white/10' : 'bg-slate-100 border-slate-200'} px-2.5 py-1 rounded-lg border font-medium`}>
                                    <Layers size={14} className="text-indigo-500" />
                                    {mod.pages?.length || 0} Interactive Pages
                                  </span>
                                </div>
                              </div>
                              <div className={`w-full py-3.5 rounded-xl font-bold transition-all duration-300 shadow-md flex items-center justify-center gap-2 text-sm relative z-10 ${
                                isCompleted 
                                  ? (isDark ? 'bg-white/10 group-hover:bg-white/20 text-white border border-white/15' : 'bg-slate-100 group-hover:bg-slate-200 text-slate-800 border border-slate-200') 
                                  : 'bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-600 group-hover:from-indigo-500 group-hover:to-purple-500 text-white shadow-indigo-500/20'
                              }`}>
                                {isCompleted ? (
                                  <>
                                    <RotateCcw size={16} /> Review Module
                                  </>
                                ) : (
                                  <>
                                    <PlayCircle size={16} /> Start Learning <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })
                     )}
                   </div>
                 </motion.div>
                );
              })()}

               {activeTab === 'shop' && (
                  <motion.div 
                    key="shop"
                    initial={{opacity: 0, scale: 0.95, y: 10}} 
                    animate={{opacity: 1, scale: 1, y: 0}} 
                    exit={{opacity: 0, scale: 0.95, y: -10}} 
                    transition={{duration: 0.2}} 
                    className="space-y-6 pb-40"
                  >
                    {/* Parent & Student Explanatory Banner */}
                    <div className={`${isDark ? 'bg-gradient-to-r from-indigo-500/15 via-purple-500/15 to-pink-500/15 border-indigo-500/30 text-slate-200' : 'bg-gradient-to-r from-indigo-50 via-purple-50 to-pink-50 border-indigo-200 text-slate-800'} border rounded-2xl p-4 mb-6 flex items-start gap-3 text-xs md:text-sm shadow-sm transition-all`}>
                      <div className={`p-2 ${isDark ? 'bg-indigo-500/20 text-indigo-300' : 'bg-indigo-100 text-indigo-700'} rounded-xl shrink-0 mt-0.5`}>
                        <Sparkles size={18} />
                      </div>
                      <div>
                        <h4 className={`font-extrabold ${isDark ? 'text-white' : 'text-slate-900'} text-sm md:text-base flex items-center gap-2`}>
                          <span>Why Earn Points & Customize Profiles?</span>
                          <span className={`text-[10px] uppercase font-black tracking-widest ${isDark ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30' : 'bg-emerald-100 text-emerald-800 border-emerald-300'} px-2 py-0.5 rounded-full border`}>Parent Note</span>
                        </h4>
                        <p className={`mt-1 leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                          Completing online quizzes, flashcards, and modules earns XP. Customizing your avatar, themes, and claiming gift passes is a fun reward system! 
                          <strong className={`${isDark ? 'text-amber-300' : 'text-amber-700 font-black'}`}> Leaderboard positions are based on All-Time Total Points</strong>, so claiming rewards or customizing your profile <strong>NEVER lowers your rank</strong> on the Class Leaderboard!
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                      <div className="flex items-center gap-3">
                        <div className={`p-3 ${isDark ? 'bg-pink-500/20 text-pink-400 border-pink-500/30' : 'bg-pink-100 text-pink-700 border-pink-200'} rounded-xl shadow-sm border`}>
                          <ShoppingCart size={24} />
                        </div>
                        <div>
                          <h2 className={`text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>Reward & Gift Shop</h2>
                          <p className={`${isDark ? 'text-slate-400' : 'text-slate-600'} font-medium`}>Use your points for custom items & real classroom gifts!</p>
                        </div>
                      </div>

                      <div className={`flex ${isDark ? 'bg-[#1a1e36] border-[#2a3154]' : 'bg-white border-slate-200 shadow-sm'} rounded-xl p-1 border flex-wrap sm:flex-nowrap`}>
                        <button 
                          onClick={() => { triggerHaptic(); setActiveShopTab('mascots'); }}
                          className={`flex-1 px-4 py-2 rounded-lg font-bold text-sm transition-all ${activeShopTab === 'mascots' ? 'bg-pink-600 text-white shadow-md' : (isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900')}`}
                        >
                          Mascots
                        </button>
                        <button 
                          onClick={() => { triggerHaptic(); setActiveShopTab('themes'); }}
                          className={`flex-1 px-4 py-2 rounded-lg font-bold text-sm transition-all ${activeShopTab === 'themes' ? 'bg-purple-600 text-white shadow-md' : (isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900')}`}
                        >
                          Themes
                        </button>
                        <button 
                          onClick={() => { triggerHaptic(); setActiveShopTab('titles'); }}
                          className={`flex-1 px-4 py-2 rounded-lg font-bold text-sm transition-all ${activeShopTab === 'titles' ? 'bg-amber-600 text-white shadow-md' : (isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900')}`}
                        >
                          Titles
                        </button>
                        <button 
                          onClick={() => { triggerHaptic(); setActiveShopTab('gifts'); }}
                          className={`flex-1 px-4 py-2 rounded-lg font-bold text-sm transition-all ${activeShopTab === 'gifts' ? 'bg-emerald-600 text-white shadow-md' : (isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900')}`}
                        >
                          🎁 Gift Passes
                        </button>
                      </div>
                    </div>

                    {activeShopTab === 'mascots' && (
                      <div className="space-y-6 animate-fade-in">
                        {/* Rarity Filter Tabs */}
                        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
                          {[
                            { id: 'all', label: 'All Mascots' },
                            { id: 'COMMON', label: 'COMMON' },
                            { id: 'UNCOMMON', label: 'UNCOMMON' },
                            { id: 'RARE', label: 'RARE' },
                            { id: 'EPIC', label: 'EPIC' },
                            { id: 'MYTHIC', label: 'MYTHIC' },
                            { id: 'LEGENDARY', label: 'LEGENDARY 👑' },
                          ].map(tab => (
                            <button
                              key={tab.id}
                              onClick={() => { triggerHaptic(); setMascotFilter(tab.id as any); }}
                              className={`px-3.5 py-1.5 rounded-full text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap border ${
                                mascotFilter === tab.id
                                  ? 'bg-pink-600 text-white border-pink-500 shadow-md'
                                  : (isDark ? 'bg-[#1a1e36] text-slate-400 border-[#2a3154] hover:text-white' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 shadow-sm')
                              }`}
                            >
                              {tab.label}
                            </button>
                          ))}
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                          {[
                            { id: 'Nova', name: 'Nova Explorer', cost: 100, rarity: 'COMMON', color: isDark ? 'border-slate-600' : 'border-slate-300' },
                            { id: 'Orion', name: 'Orion Guardian', cost: 150, rarity: 'COMMON', color: isDark ? 'border-slate-600' : 'border-slate-300' },
                            { id: 'Luna', name: 'Luna Scholar', cost: 250, rarity: 'COMMON', color: isDark ? 'border-slate-600' : 'border-slate-300' },
                            { id: 'Cosmo', name: 'Cosmo Runner', cost: 500, rarity: 'COMMON', color: isDark ? 'border-slate-600' : 'border-slate-300' },
                            { id: 'Aura', name: 'Aura Spark', cost: 750, rarity: 'UNCOMMON', color: 'border-blue-500/50' },
                            { id: 'Stella', name: 'Stella Supernova', cost: 1000, rarity: 'UNCOMMON', color: 'border-blue-500/50' },
                            { id: 'Astro', name: 'Astro Cadet', cost: 1500, rarity: 'UNCOMMON', color: 'border-blue-500/50' },
                            { id: 'Leo', name: 'Leo Solar', cost: 2000, rarity: 'UNCOMMON', color: 'border-blue-500/50' },
                            { id: 'Lyra', name: 'Lyra Bard', cost: 3000, rarity: 'RARE', color: 'border-cyan-500/60' },
                            { id: 'Draco', name: 'Draco Dragon', cost: 4000, rarity: 'RARE', color: 'border-cyan-500/60' },
                            { id: 'Vega', name: 'Vega Hero', cost: 5000, rarity: 'RARE', color: 'border-cyan-500/60' },
                            { id: 'Sirius', name: 'Sirius Alpha', cost: 7500, rarity: 'RARE', color: 'border-cyan-500/60' },
                            { id: 'Rigel', name: 'Rigel Titan', cost: 10000, rarity: 'EPIC', color: 'border-emerald-500/60' },
                            { id: 'Phoenix', name: 'Phoenix Flame', cost: 12500, rarity: 'EPIC', color: 'border-emerald-500/60' },
                            { id: 'Titan', name: 'Cosmic Titan', cost: 15000, rarity: 'EPIC', color: 'border-emerald-500/60' },
                            { id: 'Nebula', name: 'Stardust Weaver', cost: 20000, rarity: 'EPIC', color: 'border-emerald-500/60' },
                            { id: 'Kitsune', name: 'Cyber Kitsune', cost: 25000, rarity: 'MYTHIC', color: 'border-purple-500/70' },
                            { id: 'Zeus', name: 'Thunder Overlord', cost: 35000, rarity: 'MYTHIC', color: 'border-purple-500/70' },
                            { id: 'Chrono', name: 'Time Warden', cost: 50000, rarity: 'MYTHIC', color: 'border-purple-500/70' },
                            { id: 'Valkyrie', name: 'Star Valkyrie', cost: 75000, rarity: 'LEGENDARY', color: 'border-amber-400' },
                            { id: 'Quantum', name: 'Multiverse King', cost: 100000, rarity: 'LEGENDARY', color: 'border-amber-400' },
                            { id: 'GalaxyOwl', name: 'Omniscient Scholar', cost: 125000, rarity: 'LEGENDARY', color: 'border-amber-400' },
                            { id: 'CyberDragon', name: 'Hyper Wyrm', cost: 150000, rarity: 'LEGENDARY', color: 'border-amber-400' },
                            { id: 'AstralGod', name: 'Universal Ruler', cost: 200000, rarity: 'LEGENDARY', color: 'border-amber-400 shadow-[0_0_20px_rgba(245,158,11,0.3)]' },
                          ]
                            .filter(avatar => mascotFilter === 'all' || avatar.rarity === mascotFilter)
                            .map(avatar => {
                              const isUnlocked = profileStats?.unlockedAvatars?.includes(avatar.id) || avatar.id === 'Nova';
                              const isEquipped = profileStats?.avatar === avatar.id;
                              const balance = profileStats?.pointBalance !== undefined ? profileStats?.pointBalance : (profileStats?.totalPoints || 0);
                              const canAfford = balance >= avatar.cost;

                              return (
                                <div key={avatar.id} className={`${isDark ? 'bg-[#1a1e36]' : 'bg-white shadow-sm'} border ${isEquipped ? 'border-emerald-500 shadow-md ring-2 ring-emerald-500/30' : avatar.color} rounded-[2rem] p-4 flex flex-col items-center justify-between text-center shadow-md relative overflow-hidden group hover:scale-[1.03] transition-all`}>
                                  {/* Rarity Tag */}
                                  <div className={`absolute top-0 right-0 ${isDark ? 'bg-white/10 text-slate-300' : 'bg-slate-100 text-slate-600'} text-[8px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-bl-lg`}>
                                    {avatar.rarity}
                                  </div>

                                  {isEquipped && (
                                    <div className="absolute top-0 inset-x-0 bg-emerald-600 text-white text-[9px] font-bold uppercase tracking-widest py-0.5 z-10">Equipped</div>
                                  )}
                                  
                                  <div className="w-20 h-20 mb-3 mt-5 transform group-hover:scale-110 transition-transform animate-[bounce_3s_ease-in-out_infinite]">
                                    <img src={`https://api.navii.dev/avatar/${avatar.id}.png?color=6366f1`} className="w-full h-full object-contain drop-shadow-md" alt={avatar.name} />
                                  </div>
                                  
                                  <h3 className={`${isDark ? 'text-white' : 'text-slate-900'} font-extrabold text-sm mb-1 z-10 line-clamp-1`}>{avatar.name}</h3>
                                  <div className="text-pink-500 dark:text-pink-400 text-xs font-black mb-3 flex items-center justify-center gap-1 z-10 font-mono">
                                    <Zap size={13} /> {avatar.cost.toLocaleString()} pts
                                  </div>
                                  
                                  <div className="w-full z-10">
                                    {isEquipped ? (
                                      <button disabled className="w-full py-1.5 rounded-xl bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 font-bold text-xs border border-emerald-500/30">
                                        Active
                                      </button>
                                    ) : isUnlocked ? (
                                      <button 
                                        onClick={() => { triggerHaptic(); handleEquipAvatar(avatar.id); }}
                                        className="w-full py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md transition-all"
                                      >
                                        Equip
                                      </button>
                                    ) : (
                                      <button 
                                        onClick={() => { triggerHaptic(); handlePurchaseAvatar(avatar.id, avatar.cost); }}
                                        disabled={!canAfford}
                                        className={`w-full py-1.5 rounded-xl font-bold text-xs transition-all border ${canAfford ? 'bg-pink-600 hover:bg-pink-500 text-white shadow-md border-transparent' : (isDark ? 'bg-slate-800 text-slate-500 border-slate-700' : 'bg-slate-100 text-slate-400 border-slate-200')} cursor-not-allowed`}
                                      >
                                        {canAfford ? 'Purchase' : 'Not Enough'}
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                        </div>
                      </div>
                    )}

                    {activeShopTab === 'themes' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6 animate-fade-in">
                        {[
                          { id: 'default', name: 'Midnight Blue', cost: 0, gradient: 'from-[#1e1b4b] to-[#0f172a]' },
                          { id: 'cyberpunk', name: 'Cyberpunk', cost: 2000, gradient: 'from-[#2e0854] to-[#000000]', border: 'border-fuchsia-500' },
                          { id: 'ocean', name: 'Deep Ocean', cost: 2500, gradient: 'from-[#082f49] to-[#020617]', border: 'border-cyan-500' },
                          { id: 'sunset', name: 'Sunset Vibe', cost: 3000, gradient: 'from-[#450a0a] to-[#2e1065]', border: 'border-orange-500' },
                          { id: 'forest', name: 'Enchanted Forest', cost: 3500, gradient: 'from-[#064e3b] to-[#022c22]', border: 'border-emerald-500' },
                        ].map(theme => {
                          const isUnlocked = theme.cost === 0 || profileStats?.unlockedThemes?.includes(theme.id);
                          const isEquipped = (profileStats?.activeTheme || 'default') === theme.id;
                          const canAfford = (profileStats?.totalPoints || 0) >= theme.cost;

                          return (
                            <div key={theme.id} className={`bg-gradient-to-br ${theme.gradient} border ${isEquipped ? 'border-emerald-500 shadow-lg ring-2 ring-emerald-500/40' : theme.border || 'border-slate-700'} rounded-[2rem] p-6 flex flex-col items-center justify-between text-center relative overflow-hidden group hover:scale-[1.02] transition-all`}>
                              {isEquipped && (
                                <div className="absolute top-0 inset-x-0 bg-emerald-600 text-white text-[10px] font-bold uppercase tracking-widest py-1">Equipped</div>
                              )}
                              <h3 className="text-xl text-white font-bold mb-2 mt-4">{theme.name}</h3>
                              {theme.cost > 0 && (
                                <div className="text-purple-300 font-black mb-6 flex items-center justify-center gap-1">
                                  <Zap size={16} /> {theme.cost} pts
                                </div>
                              )}
                              
                              <div className="w-full mt-auto">
                                {isEquipped ? (
                                  <button disabled className="w-full py-3 rounded-xl bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30">
                                    Active Theme
                                  </button>
                                ) : isUnlocked ? (
                                  <button 
                                    onClick={() => { triggerHaptic(); handleEquipTheme(theme.id); }}
                                    className="w-full py-3 rounded-xl bg-white/20 hover:bg-white/30 text-white font-bold border border-white/20 transition-all shadow-md"
                                  >
                                    Equip Theme
                                  </button>
                                ) : (
                                  <button 
                                    onClick={() => { triggerHaptic(); handlePurchaseTheme(theme.id, theme.cost); }}
                                    disabled={!canAfford}
                                    className={`w-full py-3 rounded-xl font-bold transition-all border ${canAfford ? 'bg-purple-600 hover:bg-purple-500 text-white shadow-md border-transparent' : 'bg-black/50 text-slate-500 border-white/10 cursor-not-allowed'}`}
                                  >
                                    {canAfford ? 'Purchase' : 'Not Enough'}
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {activeShopTab === 'titles' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 animate-fade-in">
                        {TITLES.map(title => {
                          const isUnlocked = profileStats?.unlockedTitles?.includes(title.id);
                          const isEquipped = profileStats?.activeTitle === title.id;
                          const canAfford = (profileStats?.totalPoints || 0) >= title.cost;

                          return (
                            <div key={title.id} className={`${isDark ? 'bg-[#1a1e36] border-[#2a3154]' : 'bg-white border-slate-200 shadow-sm'} border rounded-[2rem] p-5 flex flex-col items-center justify-between text-center shadow-md relative overflow-hidden group hover:border-amber-500/50 hover:shadow-lg transition-all`}>
                              {isEquipped && (
                                <div className="absolute top-0 inset-x-0 bg-emerald-600 text-white text-[10px] font-bold uppercase tracking-widest py-1">Equipped</div>
                              )}
                              
                              <div className={`my-6 px-4 py-2 rounded-full ${isDark ? 'bg-slate-800/80 border-slate-700' : 'bg-slate-100 border-slate-200'} border`}>
                                <span className="bg-gradient-to-r from-amber-600 to-yellow-600 dark:from-amber-200 dark:to-yellow-500 bg-clip-text text-transparent font-black tracking-wider text-sm uppercase">
                                  {title.name}
                                </span>
                              </div>
                              
                              <div className="text-amber-600 dark:text-amber-400 text-sm font-black mb-4 flex items-center justify-center gap-1">
                                <Zap size={14} /> {title.cost} pts
                              </div>
                              
                              <div className="w-full">
                                {isEquipped ? (
                                  <button disabled className="w-full py-2 rounded-xl bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 font-bold text-sm border border-emerald-500/30">
                                    Active
                                  </button>
                                ) : isUnlocked ? (
                                  <button 
                                    onClick={() => { triggerHaptic(); handleEquipTitle(title.id); }}
                                    className="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm shadow-md transition-all"
                                  >
                                    Equip
                                  </button>
                                ) : (
                                  <button 
                                    onClick={() => { triggerHaptic(); handlePurchaseTitle(title.id, title.cost); }}
                                    disabled={!canAfford}
                                    className={`w-full py-2 rounded-xl font-bold text-sm transition-all border ${canAfford ? 'bg-amber-600 hover:bg-amber-500 text-white shadow-md border-transparent' : (isDark ? 'bg-slate-800 text-slate-500 border-slate-700' : 'bg-slate-100 text-slate-400 border-slate-200')} cursor-not-allowed`}
                                  >
                                    {canAfford ? 'Purchase' : 'Not Enough'}
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {activeShopTab === 'gifts' && (
                      <div className="space-y-6 animate-fade-in">
                        {/* Vault Top Action Header */}
                        <div className={`${isDark ? 'bg-[#14182e] border-emerald-500/30' : 'bg-white border-slate-200 shadow-md'} border rounded-2xl p-4 sm:p-5 space-y-4`}>
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div>
                              <h3 className={`text-lg font-black ${isDark ? 'text-white' : 'text-slate-900'} flex items-center gap-2`}>
                                <span>🎁 Real Classroom Reward Passes</span>
                                <span className={`text-[10px] font-black uppercase tracking-widest ${isDark ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' : 'bg-emerald-100 text-emerald-800 border-emerald-300'} px-2.5 py-0.5 rounded-full border`}>Super High Tier</span>
                              </h3>
                              <p className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-600'} font-medium mt-0.5`}>Read modules, complete quizzes & maintain streaks to earn real gift tickets!</p>
                            </div>
                            
                            <button
                              onClick={() => { triggerHaptic(); setShowVaultModal(true); }}
                              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-extrabold text-xs sm:text-sm shadow-md border border-indigo-400/30 flex items-center justify-center gap-2 transition-all shrink-0 active:scale-95"
                            >
                              <Award size={16} />
                              <span>My Claimed Tickets ({((profileStats as any)?.claimedGifts || []).length})</span>
                            </button>
                          </div>

                          {/* Student Academic Status Meters */}
                          <div className={`grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t ${isDark ? 'border-indigo-500/20' : 'border-slate-200'} text-center`}>
                            <div className={`${isDark ? 'bg-[#0e1122] border-indigo-500/20' : 'bg-slate-50 border-slate-200'} p-2.5 rounded-xl border`}>
                              <span className={`text-[9px] font-extrabold uppercase ${isDark ? 'text-slate-400' : 'text-slate-500'} block`}>Spend Balance</span>
                              <span className={`text-sm font-black ${isDark ? 'text-emerald-400' : 'text-emerald-600'} font-mono`}>{(profileStats?.pointBalance !== undefined ? profileStats?.pointBalance : (profileStats?.totalPoints || 0)).toLocaleString()} pts</span>
                            </div>
                            <div className={`${isDark ? 'bg-[#0e1122] border-indigo-500/20' : 'bg-slate-50 border-slate-200'} p-2.5 rounded-xl border`}>
                              <span className={`text-[9px] font-extrabold uppercase ${isDark ? 'text-slate-400' : 'text-slate-500'} block`}>Student Level</span>
                              <span className={`text-sm font-black ${isDark ? 'text-indigo-300' : 'text-indigo-600'} font-mono`}>Lvl {Math.floor((profileStats?.totalPoints || 0) / 500) + 1}</span>
                            </div>
                            <div className={`${isDark ? 'bg-[#0e1122] border-indigo-500/20' : 'bg-slate-50 border-slate-200'} p-2.5 rounded-xl border`}>
                              <span className={`text-[9px] font-extrabold uppercase ${isDark ? 'text-slate-400' : 'text-slate-500'} block`}>Study Streak</span>
                              <span className={`text-sm font-black ${isDark ? 'text-amber-400' : 'text-amber-600'} font-mono`}>🔥 {profileStats?.currentStreak || 0} Days</span>
                            </div>
                            <div className={`${isDark ? 'bg-[#0e1122] border-indigo-500/20' : 'bg-slate-50 border-slate-200'} p-2.5 rounded-xl border`}>
                              <span className={`text-[9px] font-extrabold uppercase ${isDark ? 'text-slate-400' : 'text-slate-500'} block`}>100% Scores</span>
                              <span className={`text-sm font-black ${isDark ? 'text-emerald-300' : 'text-emerald-700'} font-mono`}>🎯 {(profileStats?.history || []).filter((h: any) => Math.round((h.score / h.totalQuestions) * 100) === 100).length}</span>
                            </div>
                            <div className={`${isDark ? 'bg-[#0e1122] border-indigo-500/20' : 'bg-slate-50 border-slate-200'} p-2.5 rounded-xl border col-span-2 sm:col-span-1`}>
                              <span className={`text-[9px] font-extrabold uppercase ${isDark ? 'text-slate-400' : 'text-slate-500'} block`}>Modules Completed</span>
                              <span className={`text-sm font-black ${isDark ? 'text-purple-300' : 'text-purple-600'} font-mono`}>📖 {profileStats?.completedModules?.length || 0} Read</span>
                            </div>
                          </div>
                        </div>

                        {/* Gift Cards Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                          {[
                            { id: 'homework_pass', title: 'Homework Pass Ticket', cost: 50000, minLevel: 10, minStreak: 5, minPerfectScores: 5, minModulesRead: 10, rarity: 'EPIC', rarityColor: 'from-emerald-500 to-teal-700', icon: '🎟️', desc: 'Allows 1 free homework assignment pass! Requires 50,000 pts, Level 10+, 5d streak, 5x 100% scores & 10 modules read.' },
                            { id: 'seat_pick', title: 'Pick Class Seat Pass', cost: 25000, minLevel: 6, minStreak: 3, minPerfectScores: 3, minModulesRead: 5, rarity: 'RARE', rarityColor: 'from-cyan-500 to-blue-700', icon: '🌟', desc: 'Choose your favorite seat in class for a full day! Requires 25,000 pts & 5 modules read.' },
                            { id: 'stationary_pack', title: 'Pencil & Sticker Gift Pack', cost: 15000, minLevel: 4, minStreak: 2, minPerfectScores: 2, minModulesRead: 3, rarity: 'UNCOMMON', rarityColor: 'from-blue-500 to-indigo-700', icon: '✏️', desc: 'Redeem for an exclusive stationary gift pack! Requires 15,000 pts & 3 modules read.' },
                            { id: 'cert_excellence', title: 'Certificate of Excellence', cost: 75000, minLevel: 12, minStreak: 7, minPerfectScores: 10, minModulesRead: 15, rarity: 'MYTHIC', rarityColor: 'from-purple-500 to-pink-700', icon: '🏆', desc: 'Official Printable Academic Excellence Certificate! Requires 75,000 pts & 15 modules read.' },
                            { id: 'surprise_prize', title: 'Teacher Surprise Prize Ticket', cost: 40000, minLevel: 8, minStreak: 4, minPerfectScores: 4, minModulesRead: 8, rarity: 'RARE', rarityColor: 'from-amber-500 to-orange-700', icon: '🍎', desc: 'Claim a special mystery reward ticket from your teacher! Requires 40,000 pts & 8 modules read.' },
                            { id: 'vip_day_pass', title: 'Class VIP Day Pass', cost: 100000, minLevel: 15, minStreak: 10, minPerfectScores: 15, minModulesRead: 20, rarity: 'LEGENDARY', rarityColor: 'from-yellow-400 to-amber-600', icon: '👑', desc: 'Super Legendary Pass! Line leader & teacher helper for a full day. Requires 100,000 pts & 20 modules read.' },
                          ].map(gift => {
                            const balance = profileStats?.pointBalance !== undefined ? profileStats?.pointBalance : (profileStats?.totalPoints || 0);
                            const studentLevel = Math.floor((profileStats?.totalPoints || 0) / 500) + 1;
                            const historyList = profileStats?.history || [];
                            const perfectScoresCount = historyList.filter(h => Math.round((h.score / h.totalQuestions) * 100) === 100).length;
                            const currentStreak = profileStats?.currentStreak || 0;
                            const modulesReadCount = profileStats?.completedModules?.length || 0;

                            const canAfford = balance >= gift.cost;
                            const hasLevel = studentLevel >= gift.minLevel;
                            const hasStreak = currentStreak >= gift.minStreak;
                            const hasPerfect = perfectScoresCount >= gift.minPerfectScores;
                            const hasModules = modulesReadCount >= gift.minModulesRead;

                            const isUnlocked = canAfford && hasLevel && hasStreak && hasPerfect && hasModules;
                            const pointsProgressPct = Math.min(100, Math.floor((balance / gift.cost) * 100));

                            return (
                              <div key={gift.id} className={`${isDark ? 'bg-gradient-to-b from-[#182042] via-[#14182e] to-[#0e1122] border-emerald-500/30' : 'bg-white border-slate-200 shadow-md shadow-slate-200/50'} border rounded-[2rem] p-6 flex flex-col items-center justify-between text-center shadow-md relative overflow-hidden group hover:border-emerald-500 hover:shadow-lg transition-all`}>
                                {/* Rarity Ribbon */}
                                <div className={`absolute top-0 right-0 bg-gradient-to-l ${gift.rarityColor} text-white text-[9px] font-black uppercase tracking-widest px-3 py-1 rounded-bl-xl shadow-sm`}>
                                  {gift.rarity}
                                </div>

                                <div className="text-5xl mb-3 mt-2 transform group-hover:scale-110 transition-transform">
                                  {gift.icon}
                                </div>
                                <h3 className={`text-lg ${isDark ? 'text-white' : 'text-slate-900'} font-extrabold mb-1`}>{gift.title}</h3>
                                <p className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-600'} font-medium mb-4 leading-relaxed`}>{gift.desc}</p>
                                
                                {/* Prerequisites Badges */}
                                <div className="flex items-center justify-center gap-1.5 flex-wrap mb-4 w-full">
                                  <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${hasLevel ? (isDark ? 'bg-indigo-500/20 text-indigo-300 border-indigo-400/40' : 'bg-indigo-50 text-indigo-700 border-indigo-200') : (isDark ? 'bg-slate-800 text-slate-500 border-slate-700' : 'bg-slate-100 text-slate-400 border-slate-200')}`}>
                                    Lvl {gift.minLevel}+ {hasLevel ? '✓' : `(You: Lvl ${studentLevel})`}
                                  </span>
                                  <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${hasStreak ? (isDark ? 'bg-amber-500/20 text-amber-300 border-amber-400/40' : 'bg-amber-50 text-amber-700 border-amber-200') : (isDark ? 'bg-slate-800 text-slate-500 border-slate-700' : 'bg-slate-100 text-slate-400 border-slate-200')}`}>
                                    🔥 {gift.minStreak}d Streak {hasStreak ? '✓' : `(You: ${currentStreak}d)`}
                                  </span>
                                  <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${hasPerfect ? (isDark ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40' : 'bg-emerald-50 text-emerald-700 border-emerald-200') : (isDark ? 'bg-slate-800 text-slate-500 border-slate-700' : 'bg-slate-100 text-slate-400 border-slate-200')}`}>
                                    🎯 {gift.minPerfectScores}x 100% {hasPerfect ? '✓' : `(You: ${perfectScoresCount})`}
                                  </span>
                                  <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${hasModules ? (isDark ? 'bg-purple-500/20 text-purple-300 border-purple-400/40' : 'bg-purple-50 text-purple-700 border-purple-200') : (isDark ? 'bg-slate-800 text-slate-500 border-slate-700' : 'bg-slate-100 text-slate-400 border-slate-200')}`}>
                                    📖 {gift.minModulesRead} Modules Read {hasModules ? '✓' : `(You: ${modulesReadCount})`}
                                  </span>
                                </div>

                                {/* Visual Unlock Progress Bar */}
                                <div className={`w-full ${isDark ? 'bg-[#0a0d1b] border-slate-700/60' : 'bg-slate-50 border-slate-200'} border rounded-xl p-2.5 mb-4 text-left`}>
                                  <div className="flex justify-between items-center text-[10px] font-extrabold mb-1">
                                    <span className={isDark ? 'text-slate-300' : 'text-slate-600'}>Points Progress</span>
                                    <span className="text-emerald-600 dark:text-emerald-400 font-mono">{balance.toLocaleString()} / {gift.cost.toLocaleString()} pts ({pointsProgressPct}%)</span>
                                  </div>
                                  <div className={`w-full ${isDark ? 'bg-slate-800' : 'bg-slate-200'} h-2 rounded-full overflow-hidden`}>
                                    <div 
                                      className="bg-gradient-to-r from-emerald-500 to-teal-500 h-full rounded-full transition-all duration-500" 
                                      style={{ width: `${pointsProgressPct}%` }}
                                    />
                                  </div>
                                </div>

                                {isUnlocked ? (
                                  <button 
                                    onClick={() => { triggerHaptic(); handleClaimGift(gift); }}
                                    className="w-full py-3.5 rounded-xl font-black text-sm bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-md border border-transparent active:scale-95 transition-all flex items-center justify-center gap-2"
                                  >
                                    🎁 Claim Gift Voucher
                                  </button>
                                ) : !hasModules ? (
                                  <button 
                                    onClick={() => { triggerHaptic(); setActiveTab('modules'); }}
                                    className="w-full py-3.5 rounded-xl font-black text-xs bg-purple-600 hover:bg-purple-500 text-white shadow-md transition-all flex items-center justify-center gap-2 border border-purple-400/30"
                                  >
                                    <BookOpen size={14} /> Read Modules Now ({gift.minModulesRead - modulesReadCount} Left)
                                  </button>
                                ) : (
                                  <button 
                                    disabled
                                    className={`w-full py-3.5 rounded-xl font-black text-sm ${isDark ? 'bg-slate-800/80 text-slate-500 border-slate-700' : 'bg-slate-100 text-slate-400 border-slate-200'} border cursor-not-allowed flex items-center justify-center gap-2`}
                                  >
                                    🔒 {!canAfford ? 'Need More Points' : 'Requirements Locked'}
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                  </motion.div>
                )}

                {activeTab === 'modules' && (
                   <motion.div 
                     key="modules"
                     initial={{opacity: 0, scale: 0.95, y: 10}} 
                     animate={{opacity: 1, scale: 1, y: 0}} 
                     exit={{opacity: 0, scale: 0.95, y: -10}} 
                     transition={{duration: 0.2}} 
                     className="space-y-8 pb-40"
                   >
                     <div className="flex items-center gap-3 mb-6">
                       <div className={`p-3 ${isDark ? 'bg-indigo-500/20 text-indigo-400 border-indigo-500/30' : 'bg-indigo-100 text-indigo-700 border-indigo-200'} rounded-xl shadow-sm border backdrop-blur-md`}>
                         <Layers size={24} />
                       </div>
                       <div>
                         <h2 className={`text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'} tracking-tight`}>Module Library</h2>
                         <p className={`${isDark ? 'text-slate-400' : 'text-slate-600'} font-medium`}>Interactive learning modules assigned to your class</p>
                       </div>
                     </div>

                     {assignedModules.length === 0 ? (
                       <div className={`${isDark ? 'bg-[#181d38]/80 border-indigo-500/20' : 'bg-white border-slate-200'} border rounded-[2rem] p-12 text-center shadow-md backdrop-blur-xl`}>
                         <Layers size={48} className="mx-auto text-indigo-500 mb-4 opacity-50" />
                         <h3 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-slate-900'} mb-2`}>No Modules Assigned Yet</h3>
                         <p className={`${isDark ? 'text-slate-400' : 'text-slate-600'} max-w-sm mx-auto`}>Modules assigned to your class by your teachers will appear here.</p>
                       </div>
                     ) : (
                       <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                         {assignedModules.map((mod) => {
                           const isCompleted = profileStats?.completedModules?.includes(mod.id);
                           return (
                             <div 
                               key={mod.id}
                               onClick={() => { triggerHaptic(); setViewingModule(mod); }}
                               className={`${isDark ? 'bg-gradient-to-br from-[#181b38]/90 via-[#21264c]/80 to-[#121528]/90 border-white/10' : 'bg-white border-slate-200 shadow-md shadow-slate-200/40'} border rounded-[2rem] p-6 hover:border-indigo-500/50 hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300 cursor-pointer group flex flex-col justify-between relative overflow-hidden`}
                             >
                               <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-full blur-2xl group-hover:bg-indigo-500/15 transition-all" />
                               <div>
                                 <div className="flex items-center justify-between mb-4 relative z-10">
                                   <span className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-indigo-300 bg-indigo-500/20 border-indigo-500/30' : 'text-indigo-700 bg-indigo-50 border-indigo-200'} px-3 py-1 rounded-full border flex items-center gap-1.5 backdrop-blur-sm`}>
                                     <span>{getSubjectIcon(mod.subject || '')}</span>
                                     {mod.subject || 'General'}
                                   </span>
                                   {isCompleted ? (
                                     <span className="text-xs bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30 px-3 py-1 rounded-full font-bold flex items-center gap-1.5 shadow-sm">
                                       <CheckCircle2 size={13} className="text-emerald-500" /> Completed
                                     </span>
                                   ) : (
                                     <span className="text-xs bg-gradient-to-r from-amber-500/20 to-indigo-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 px-3 py-1 rounded-full font-bold flex items-center gap-1.5 shadow-sm">
                                       <Sparkles size={13} className="text-amber-500 animate-pulse" /> New Module
                                     </span>
                                   )}
                                 </div>
                                 <h3 className={`text-xl font-black ${isDark ? 'text-white' : 'text-slate-900'} mb-2 group-hover:text-indigo-600 dark:group-hover:text-indigo-300 transition-colors line-clamp-2 leading-snug tracking-tight relative z-10`}>
                                   {mod.topic}
                                 </h3>
                                 <div className={`flex items-center gap-3 text-xs ${isDark ? 'text-slate-300' : 'text-slate-600'} mb-6 relative z-10`}>
                                   <span className={`flex items-center gap-1.5 ${isDark ? 'bg-white/5 border-white/10' : 'bg-slate-100 border-slate-200'} px-2.5 py-1 rounded-lg border font-medium`}>
                                     <Layers size={14} className="text-indigo-500" />
                                     {mod.pages?.length || 0} Interactive Pages
                                   </span>
                                 </div>
                               </div>
                               <div className={`w-full py-3.5 rounded-xl font-bold transition-all duration-300 shadow-md flex items-center justify-center gap-2 text-sm relative z-10 ${
                                 isCompleted 
                                   ? (isDark ? 'bg-white/10 group-hover:bg-white/20 text-white border border-white/15' : 'bg-slate-100 group-hover:bg-slate-200 text-slate-800 border border-slate-200') 
                                   : 'bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-600 group-hover:from-indigo-500 group-hover:to-purple-500 text-white shadow-indigo-500/20'
                               }`}>
                                 {isCompleted ? (
                                   <>
                                     <RotateCcw size={16} /> Review Module
                                   </>
                                 ) : (
                                   <>
                                     <PlayCircle size={16} /> Start Learning <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
                                   </>
                                 )}
                               </div>
                             </div>
                           );
                         })}
                       </div>
                     )}
                   </motion.div>
                )}

               {activeTab === 'leaderboard' && (
                 <motion.div 
                   key="leaderboard"
                   initial={{opacity: 0, scale: 0.95, y: 10}} 
                   animate={{opacity: 1, scale: 1, y: 0}} 
                   exit={{opacity: 0, scale: 0.95, y: -10}} 
                   transition={{duration: 0.2}} 
                   className="space-y-6 pb-40"
                 >
                    <div className="flex items-center gap-3 mb-6">
                      <div className={`p-3 ${isDark ? 'bg-gradient-to-tr from-amber-500/30 to-yellow-400/30 text-amber-300 border-amber-400/30' : 'bg-amber-100 text-amber-700 border-amber-200'} rounded-2xl shadow-md border backdrop-blur-md`}>
                        <Trophy size={26} />
                      </div>
                      <div>
                        <h2 className={`text-2xl md:text-3xl font-black ${isDark ? 'text-white' : 'text-slate-900'} tracking-tight`}>Class Leaderboard</h2>
                        <p className={`${isDark ? 'text-slate-400' : 'text-slate-600'} font-medium text-xs md:text-sm`}>Top performers in your active classes</p>
                      </div>
                    </div>

                    {leaderboard.length === 0 ? (
                      <div className={`${isDark ? 'bg-[#14182b]/80 border-amber-500/20' : 'bg-white border-slate-200'} border rounded-[2.5rem] p-12 md:p-16 text-center relative overflow-hidden backdrop-blur-xl shadow-xl`}>
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-amber-500/10 blur-[80px] rounded-full pointer-events-none" />
                        <div className="relative z-10">
                          <div className="w-24 h-24 mx-auto bg-amber-500/20 rounded-full flex items-center justify-center mb-6 animate-bounce-short shadow-md border border-amber-500/30">
                            <Trophy size={48} className="text-amber-500" />
                          </div>
                          <h3 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-slate-900'} mb-2`}>The Podium is Empty!</h3>
                          <p className={`${isDark ? 'text-slate-400' : 'text-slate-600'} font-medium max-w-sm mx-auto`}>Be the first to claim your spot on the leaderboard. Complete assignments to earn points!</p>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-6">
                        {/* Top 3 Podium Showcase */}
                        {leaderboard.length >= 3 && (() => {
                          const first = leaderboard[0];
                          const second = leaderboard[1];
                          const third = leaderboard[2];
                          const isFirstMe = first.id === profileStats?.id;
                          const isSecondMe = second.id === profileStats?.id;
                          const isThirdMe = third.id === profileStats?.id;

                          return (
                            <div className="grid grid-cols-3 gap-3 md:gap-4 items-end pt-4 pb-2">
                              {/* #2 Rank Card (Left) */}
                              <div className={`${isDark ? 'bg-gradient-to-b from-slate-800/90 via-[#181d38]/90 to-[#0e1122]/95 border-slate-400/30' : 'bg-white border-slate-200 shadow-md'} border ${isSecondMe ? 'border-indigo-400 ring-2 ring-indigo-500/30' : ''} rounded-3xl p-3 md:p-5 text-center flex flex-col items-center justify-between shadow-md relative overflow-hidden order-1 group hover:-translate-y-1 transition-all`}>
                                <div className={`absolute top-2 right-2 text-xs font-black px-2 py-0.5 rounded-full ${isDark ? 'bg-slate-300/20 text-slate-200 border-slate-300/30' : 'bg-slate-100 text-slate-700 border-slate-200'} border`}>🥈 #2</div>
                                <div className="w-14 h-14 md:w-16 md:h-16 rounded-full border-2 border-slate-300 bg-slate-100 dark:bg-slate-400/10 p-1 shadow-sm mb-2 mt-3 relative">
                                  <img src={`https://api.navii.dev/avatar/${second.avatar || AVATARS[0]}.png?color=6366f1`} className="w-full h-full object-contain drop-shadow" alt={second.name} />
                                </div>
                                <h4 className={`font-extrabold text-xs md:text-base ${isDark ? 'text-white' : 'text-slate-900'} truncate max-w-full leading-snug`}>{formatStudentDisplayName(second.name, true)}</h4>
                                {isSecondMe && <span className="text-[9px] uppercase font-black tracking-widest bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 px-2 py-0.5 rounded-full border border-indigo-400/30 my-1">You</span>}
                                <span className={`text-[11px] md:text-xs font-black ${isDark ? 'text-slate-300 bg-black/40 border-white/10' : 'text-slate-700 bg-slate-50 border-slate-200'} px-2.5 py-1 rounded-xl border mt-2 flex items-center gap-1`}>
                                  <Zap size={11} className="text-amber-500"/> {second.totalPoints || 0}
                                </span>
                              </div>

                              {/* #1 Rank Card (Center Champion) */}
                              <div className={`${isDark ? 'bg-gradient-to-b from-amber-500/25 via-[#221c38]/95 to-[#120f26]/95 border-yellow-400/50' : 'bg-gradient-to-b from-amber-50 to-amber-100/60 border-amber-300 shadow-lg shadow-amber-200/50'} border ${isFirstMe ? 'border-indigo-400 ring-2 ring-indigo-500/50' : ''} rounded-3xl p-4 md:p-6 text-center flex flex-col items-center justify-between relative overflow-hidden order-2 -mt-4 group hover:-translate-y-1 transition-all`}>
                                <div className="absolute top-2 right-2 text-xs font-black px-2.5 py-0.5 rounded-full bg-yellow-400/20 text-yellow-800 dark:text-yellow-300 border border-yellow-400/40 flex items-center gap-1 shadow-sm">
                                  👑 #1
                                </div>
                                <div className="w-18 h-18 md:w-20 md:h-20 rounded-full border-2 border-yellow-400 bg-amber-400/20 p-1.5 shadow-md mb-2 mt-3 relative animate-pulse-slow">
                                  <img src={`https://api.navii.dev/avatar/${first.avatar || AVATARS[0]}.png?color=6366f1`} className="w-full h-full object-contain drop-shadow-lg" alt={first.name} />
                                </div>
                                <h4 className="font-black text-sm md:text-lg text-amber-900 dark:text-yellow-300 truncate max-w-full leading-snug">{formatStudentDisplayName(first.name, true)}</h4>
                                {isFirstMe && <span className="text-[9px] uppercase font-black tracking-widest bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-full border border-indigo-400/30 my-1">You</span>}
                                <span className="text-xs md:text-sm font-black text-amber-900 dark:text-yellow-300 bg-amber-200/50 dark:bg-yellow-400/10 px-3 py-1 rounded-xl border border-amber-400/40 dark:border-yellow-400/30 mt-2 flex items-center gap-1 shadow-sm">
                                  <Zap size={13} className="text-amber-500"/> {first.totalPoints || 0} pts
                                </span>
                              </div>

                              {/* #3 Rank Card (Right) */}
                              <div className={`${isDark ? 'bg-gradient-to-b from-amber-700/20 via-[#1a1728]/90 to-[#0e0c18]/95 border-amber-600/30' : 'bg-white border-slate-200 shadow-md'} border ${isThirdMe ? 'border-indigo-400 ring-2 ring-indigo-500/30' : ''} rounded-3xl p-3 md:p-5 text-center flex flex-col items-center justify-between shadow-md relative overflow-hidden order-3 group hover:-translate-y-1 transition-all`}>
                                <div className={`absolute top-2 right-2 text-xs font-black px-2 py-0.5 rounded-full ${isDark ? 'bg-amber-600/20 text-amber-300 border-amber-600/30' : 'bg-amber-50 text-amber-800 border-amber-200'} border`}>🥉 #3</div>
                                <div className="w-14 h-14 md:w-16 md:h-16 rounded-full border-2 border-amber-500 bg-amber-100 dark:bg-amber-600/10 p-1 shadow-sm mb-2 mt-3 relative">
                                  <img src={`https://api.navii.dev/avatar/${third.avatar || AVATARS[0]}.png?color=6366f1`} className="w-full h-full object-contain drop-shadow" alt={third.name} />
                                </div>
                                <h4 className={`font-extrabold text-xs md:text-base ${isDark ? 'text-white' : 'text-slate-900'} truncate max-w-full leading-snug`}>{formatStudentDisplayName(third.name, true)}</h4>
                                {isThirdMe && <span className="text-[9px] uppercase font-black tracking-widest bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 px-2 py-0.5 rounded-full border border-indigo-400/30 my-1">You</span>}
                                <span className={`text-[11px] md:text-xs font-black ${isDark ? 'text-amber-300 bg-black/40 border-white/10' : 'text-amber-800 bg-slate-50 border-slate-200'} px-2.5 py-1 rounded-xl border mt-2 flex items-center gap-1`}>
                                  <Zap size={11} className="text-amber-500"/> {third.totalPoints || 0}
                                </span>
                              </div>
                            </div>
                          );
                        })()}

                        {/* Leaderboard List (Deduplicated below Top 3) */}
                        <div className={`${isDark ? 'bg-[#14182b] border-white/10 divide-white/5' : 'bg-white border-slate-200 shadow-md divide-slate-100'} border rounded-[2.5rem] overflow-hidden divide-y transform-gpu`}>
                          {(leaderboard.length >= 3 ? leaderboard.slice(3) : leaderboard).map((student, offsetIdx) => {
                            const actualRank = (leaderboard.length >= 3 ? 3 : 0) + offsetIdx + 1;
                            const isMe = student.id === profileStats?.id;
                            let rankBadge = (
                              <div className={`w-9 h-9 shrink-0 rounded-xl ${isDark ? 'bg-white/5 border-white/10 text-slate-400' : 'bg-slate-100 border-slate-200 text-slate-600'} border font-black text-sm flex items-center justify-center`}>
                                #{actualRank}
                              </div>
                            );

                            if (actualRank === 1) {
                              rankBadge = (
                                <div className="w-10 h-10 shrink-0 rounded-2xl bg-yellow-400/20 border border-yellow-400/50 text-yellow-700 dark:text-yellow-300 font-black text-base flex items-center justify-center shadow-sm">
                                  🥇
                                </div>
                              );
                            } else if (actualRank === 2) {
                              rankBadge = (
                                <div className="w-10 h-10 shrink-0 rounded-2xl bg-slate-300/20 border border-slate-300/50 text-slate-700 dark:text-slate-200 font-black text-base flex items-center justify-center shadow-sm">
                                  🥈
                                </div>
                              );
                            } else if (actualRank === 3) {
                              rankBadge = (
                                <div className="w-10 h-10 shrink-0 rounded-2xl bg-amber-600/20 border border-amber-600/50 text-amber-700 dark:text-amber-300 font-black text-base flex items-center justify-center shadow-sm">
                                  🥉
                                </div>
                              );
                            }

                            return (
                              <div 
                                key={student.id} 
                                className={`flex items-center p-4 md:p-5 gap-3.5 md:gap-4 transition-colors duration-200 ${
                                  isMe ? (isDark ? 'bg-indigo-500/15 border-l-4 border-l-indigo-400' : 'bg-indigo-50/70 border-l-4 border-l-indigo-600') : (isDark ? 'hover:bg-white/5' : 'hover:bg-slate-50')
                                } group`}
                              >
                                {rankBadge}

                                <div className={`w-11 h-11 md:w-12 md:h-12 ${isDark ? 'bg-black/40 border-white/10' : 'bg-slate-100 border-slate-200'} rounded-2xl flex items-center justify-center text-lg shrink-0 border relative p-1 shadow-inner`}>
                                  {student.avatar ? (
                                    <img src={`https://api.navii.dev/avatar/${student.avatar}.png?color=6366f1`} className="w-full h-full object-contain drop-shadow-sm" alt={student.name} />
                                  ) : (
                                    <span className="font-black text-indigo-500">{(student.name || 'S').charAt(0).toUpperCase()}</span>
                                  )}
                                </div>

                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                                    <h4 className={`font-extrabold text-base md:text-lg leading-tight truncate max-w-full ${isMe ? (isDark ? 'text-indigo-300' : 'text-indigo-700') : (isDark ? 'text-white' : 'text-slate-900')}`}>
                                      {formatStudentDisplayName(student.name)}
                                    </h4>
                                    {isMe && (
                                      <span className="shrink-0 text-[10px] font-black uppercase tracking-widest bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 px-2 py-0.5 rounded-full border border-indigo-400/30">
                                        You
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-3 mt-1 text-xs flex-wrap">
                                    <span className={`font-bold ${isDark ? 'text-amber-300 bg-amber-500/10 border-amber-500/20' : 'text-amber-800 bg-amber-50 border-amber-200'} flex items-center gap-1 px-2 py-0.5 rounded-md border`}>
                                      <Zap size={12} className="text-amber-500"/> {student.totalPoints || 0} pts
                                    </span>
                                    {(student.currentStreak || 0) > 1 && (
                                      <span className={`${isDark ? 'text-slate-300 bg-white/5 border-white/10' : 'text-slate-600 bg-slate-100 border-slate-200'} font-medium flex items-center gap-1 px-2 py-0.5 rounded-md border`}>
                                        <Flame size={12} className="text-amber-500"/> {student.currentStreak}d streak
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                 </motion.div>
               )}

               {activeTab === 'progress' && (() => {
                  const historyList = profileStats?.history || [];
                  const totalQuizzes = historyList.length;
                  const perfectScores = historyList.filter(h => Math.round((h.score / h.totalQuestions) * 100) === 100).length;
                  const avgScore = totalQuizzes > 0 
                    ? Math.round(historyList.reduce((acc, curr) => acc + Math.round((curr.score / curr.totalQuestions) * 100), 0) / totalQuizzes) 
                    : 0;

                  // Rank & XP Level calculations
                  const totalXP = profileStats?.totalPoints || 0;
                  const rankThresholds = [
                    { max: 500, name: 'Novice', color: 'text-slate-400', next: 500 },
                    { max: 1000, name: 'Explorer', color: 'text-emerald-400', next: 1000 },
                    { max: 2500, name: 'Scholar', color: 'text-indigo-400', next: 2500 },
                    { max: 5000, name: 'Master', color: 'text-amber-400', next: 5000 },
                    { max: 10000, name: 'Legend', color: 'text-rose-400', next: 10000 },
                  ];
                  let currentRank = rankThresholds[0];
                  let nextRank = rankThresholds[1];
                  for (let i = 0; i < rankThresholds.length; i++) {
                    if (totalXP < rankThresholds[i].max) {
                      currentRank = rankThresholds[i === 0 ? 0 : i - 1] || rankThresholds[0];
                      nextRank = rankThresholds[i] || rankThresholds[rankThresholds.length - 1];
                      break;
                    }
                  }
                  const xpProgressPct = Math.min(100, Math.round((totalXP / (nextRank.next || 10000)) * 100));

                  // Subject Breakdown
                  const subjectStats: Record<string, { count: number, totalPct: number }> = {};
                  historyList.forEach(h => {
                    const topic = (h.topic || 'General').toLowerCase();
                    let category = 'General';
                    if (topic.includes('science') || topic.includes('bio') || topic.includes('chem') || topic.includes('fort') || topic.includes('castle')) category = 'Science & History';
                    else if (topic.includes('math') || topic.includes('num') || topic.includes('alg')) category = 'Mathematics';
                    else if (topic.includes('english') || topic.includes('word') || topic.includes('gramm')) category = 'English & Literacy';
                    
                    if (!subjectStats[category]) subjectStats[category] = { count: 0, totalPct: 0 };
                    subjectStats[category].count += 1;
                    subjectStats[category].totalPct += Math.round((h.score / h.totalQuestions) * 100);
                  });

                  // Filtered history
                  const filteredHistory = historyList.filter(h => {
                    const scorePct = Math.round((h.score / h.totalQuestions) * 100);
                    if (historyFilter === 'perfect') return scorePct === 100;
                    if (historyFilter === 'review') return scorePct < 80;
                    return true;
                  });

                  return (
                    <motion.div 
                      key="progress"
                      initial={{opacity: 0, scale: 0.95, y: 10}} 
                      animate={{opacity: 1, scale: 1, y: 0}} 
                      exit={{opacity: 0, scale: 0.95, y: -10}} 
                      transition={{duration: 0.2}} 
                      className="space-y-6 pb-40 animate-fade-in"
                    >
                      {/* Header */}
                      <div className="flex items-center gap-3 mb-6">
                        <div className={`p-3 ${isDark ? 'bg-gradient-to-tr from-emerald-500/30 to-teal-400/30 text-emerald-300 border-emerald-400/30' : 'bg-emerald-100 text-emerald-700 border-emerald-200'} rounded-2xl shadow-md border backdrop-blur-md`}>
                          <TrendingUp size={26} />
                        </div>
                        <div>
                          <h2 className={`text-2xl md:text-3xl font-black ${isDark ? 'text-white' : 'text-slate-900'} tracking-tight`}>Your Journey</h2>
                          <p className={`${isDark ? 'text-slate-400' : 'text-slate-600'} font-medium text-xs md:text-sm`}>Track your performance stats, XP rank & quiz history</p>
                        </div>
                      </div>

                      {/* Rank & XP Level Progress Hero Card */}
                      <div className={`${isDark ? 'bg-gradient-to-br from-[#1e1b4b]/90 via-[#221c44]/80 to-[#101426]/95 border-indigo-500/30' : 'bg-gradient-to-br from-indigo-600 via-indigo-700 to-purple-800 border-indigo-400/30 shadow-indigo-500/20'} border rounded-[2.5rem] p-6 md:p-7 shadow-xl backdrop-blur-xl relative overflow-hidden`}>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4 relative z-10">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-2xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center text-amber-300 shadow-md">
                              <Trophy size={24} />
                            </div>
                            <div>
                              <span className="text-[10px] font-bold text-indigo-200 uppercase tracking-widest block">Current Rank</span>
                              <h3 className="text-xl md:text-2xl font-black text-white">{currentRank.name} Tier</h3>
                            </div>
                          </div>
                          <div className="text-left sm:text-right bg-white/10 px-4 py-2 rounded-2xl border border-white/20 shrink-0">
                            <p className="text-xs text-indigo-100 font-medium">XP Mastery</p>
                            <p className="text-lg font-black text-amber-300">{totalXP.toLocaleString()} <span className="text-xs text-indigo-200 font-normal">/ {nextRank.next.toLocaleString()} XP</span></p>
                          </div>
                        </div>

                        {/* Animated XP Progress Bar */}
                        <div className="relative z-10">
                          <div className="flex justify-between items-center text-xs font-bold text-indigo-100 mb-1.5">
                            <span>{currentRank.name}</span>
                            <span className="text-indigo-200">{xpProgressPct}% to {nextRank.name}</span>
                          </div>
                          <div className="w-full h-3.5 bg-black/30 rounded-full p-0.5 border border-white/20 shadow-inner">
                            <div 
                              className="h-full bg-gradient-to-r from-indigo-300 via-purple-300 to-amber-300 rounded-full transition-all duration-700 shadow-md" 
                              style={{ width: `${xpProgressPct}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Overall Performance Summary Grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 md:gap-4">
                        <div className={`${isDark ? 'bg-gradient-to-br from-[#181b38] to-[#121528] border-white/10' : 'bg-white border-slate-200 shadow-md shadow-slate-200/40'} border rounded-3xl p-4 md:p-5 text-center shadow-md relative overflow-hidden backdrop-blur-xl group hover:border-emerald-500/40 transition-all`}>
                          <div className="text-emerald-500 dark:text-emerald-400 text-xs font-bold uppercase tracking-wider mb-1 flex items-center justify-center gap-1">
                            <Target size={14} /> Avg Score
                          </div>
                          <p className={`text-3xl md:text-4xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>{avgScore}%</p>
                          <p className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-500'} mt-1 font-medium`}>Overall Accuracy</p>
                        </div>

                        <div className={`${isDark ? 'bg-gradient-to-br from-[#181b38] to-[#121528] border-white/10' : 'bg-white border-slate-200 shadow-md shadow-slate-200/40'} border rounded-3xl p-4 md:p-5 text-center shadow-md relative overflow-hidden backdrop-blur-xl group hover:border-indigo-500/40 transition-all`}>
                          <div className="text-indigo-600 dark:text-indigo-300 text-xs font-bold uppercase tracking-wider mb-1 flex items-center justify-center gap-1">
                            <BookOpen size={14} /> Quizzes
                          </div>
                          <p className={`text-3xl md:text-4xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>{totalQuizzes}</p>
                          <p className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-500'} mt-1 font-medium`}>Completed</p>
                        </div>

                        <div className={`${isDark ? 'bg-gradient-to-br from-[#181b38] to-[#121528] border-white/10' : 'bg-white border-slate-200 shadow-md shadow-slate-200/40'} border rounded-3xl p-4 md:p-5 text-center shadow-md relative overflow-hidden backdrop-blur-xl group hover:border-amber-500/40 transition-all`}>
                          <div className="text-amber-500 dark:text-amber-400 text-xs font-bold uppercase tracking-wider mb-1 flex items-center justify-center gap-1">
                            <Award size={14} /> Perfect 100%
                          </div>
                          <p className={`text-3xl md:text-4xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>{perfectScores}</p>
                          <p className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-500'} mt-1 font-medium`}>Full Score Masteries</p>
                        </div>

                        <div className={`${isDark ? 'bg-gradient-to-br from-[#181b38] to-[#121528] border-white/10' : 'bg-white border-slate-200 shadow-md shadow-slate-200/40'} border rounded-3xl p-4 md:p-5 text-center shadow-md relative overflow-hidden backdrop-blur-xl group hover:border-rose-500/40 transition-all`}>
                          <div className="text-rose-500 dark:text-rose-400 text-xs font-bold uppercase tracking-wider mb-1 flex items-center justify-center gap-1">
                            <Flame size={14} /> Streak
                          </div>
                          <p className={`text-3xl md:text-4xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>{profileStats?.currentStreak || 0}d</p>
                          <p className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-500'} mt-1 font-medium`}>Active Days</p>
                        </div>
                      </div>
                      
                      {/* Badges & Achievements Section */}
                      <div className={`${isDark ? 'bg-[#14182b]/80 border-white/10 shadow-xl' : 'bg-white border-slate-200 shadow-md'} backdrop-blur-xl rounded-[2.5rem] p-6 sm:p-8 border space-y-6`}>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div>
                            <h3 className={`text-xl md:text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'} flex items-center gap-2`}>
                              <Award size={24} className="text-amber-500" /> Trophy Hall of Achievements
                            </h3>
                            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'} font-medium mt-0.5`}>Complete quizzes, read modules & maintain streaks to earn trophies!</p>
                          </div>
                          
                          {/* Completion meter */}
                          <div className={`flex items-center gap-3 ${isDark ? 'bg-[#0c0e1a] border-white/10' : 'bg-slate-50 border-slate-200'} px-4 py-2 rounded-2xl border self-start sm:self-auto`}>
                            <div className="text-right">
                              <div className={`text-[10px] font-black uppercase ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Hall Progress</div>
                              <div className="text-sm font-black text-amber-500 font-mono">
                                {(profileStats?.badges?.length || 0)} / {SYSTEM_ACHIEVEMENTS.length} ({Math.floor(((profileStats?.badges?.length || 0) / SYSTEM_ACHIEVEMENTS.length) * 100)}%)
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Category Filters */}
                        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                          {[
                            { id: 'all', label: 'All Trophies' },
                            { id: 'Quiz', label: 'Quizzes 🎯' },
                            { id: 'Streak', label: 'Streaks 🔥' },
                            { id: 'Modules', label: 'Modules 📚' },
                            { id: 'Points', label: 'Points ⭐' },
                            { id: 'Rewards', label: 'Rewards 🎁' },
                          ].map(tab => (
                            <button
                              key={tab.id}
                              onClick={() => { triggerHaptic(); setAchievementCategory(tab.id as any); }}
                              className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap border ${
                                achievementCategory === tab.id
                                  ? 'bg-amber-500 text-white border-amber-400 shadow-md'
                                  : (isDark ? 'bg-[#0c0e1a] text-slate-400 border-white/10 hover:text-white' : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200')
                              }`}
                            >
                              {tab.label}
                            </button>
                          ))}
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                          {SYSTEM_ACHIEVEMENTS
                            .filter(ach => achievementCategory === 'all' || ach.category === achievementCategory)
                            .map(ach => {
                              const earnedBadge = profileStats?.badges?.find(b => b.id === ach.id);
                              const isUnlocked = !!earnedBadge;

                              return (
                                <div 
                                  key={ach.id} 
                                  onClick={() => { triggerHaptic(); setSelectedAchievement(ach); }}
                                  className={`p-4 rounded-2xl border flex flex-col items-center justify-between text-center relative overflow-hidden transition-all duration-300 group cursor-pointer ${
                                    isUnlocked 
                                      ? (isDark ? 'bg-gradient-to-b from-[#1c2242] to-[#12162b] border-amber-500/40 shadow-md hover:scale-[1.03] hover:border-amber-400' : 'bg-amber-50/50 border-amber-300 shadow-sm hover:scale-[1.03] hover:border-amber-400') 
                                      : (isDark ? 'bg-black/30 border-white/5 opacity-60 hover:opacity-90 hover:scale-[1.02]' : 'bg-slate-50 border-slate-200 opacity-60 hover:opacity-90 hover:scale-[1.02]')
                                  }`}
                                >
                                {/* Rarity Tag */}
                                <span className={`absolute top-0 right-0 text-[8px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-bl-lg ${
                                  isUnlocked ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300 border-l border-b border-amber-500/30' : (isDark ? 'bg-white/5 text-slate-500' : 'bg-slate-200 text-slate-500')
                                }`}>
                                  {ach.rarity}
                                </span>

                                <div className={`w-16 h-16 my-3 rounded-2xl flex items-center justify-center border transition-all ${
                                  isUnlocked 
                                    ? 'bg-amber-500/10 border-amber-500/40 shadow-sm group-hover:scale-110' 
                                    : (isDark ? 'bg-slate-900/80 border-slate-800 text-slate-600' : 'bg-slate-100 border-slate-200 text-slate-400')
                                }`}>
                                  {isUnlocked ? renderBadgeIcon(ach.icon, "w-9 h-9") : <span className="text-2xl opacity-40">🔒</span>}
                                </div>

                                <h4 className={`text-xs font-black mb-1 line-clamp-1 ${isUnlocked ? (isDark ? 'text-white' : 'text-slate-900') : 'text-slate-400'}`}>
                                  {ach.name}
                                </h4>
                                <p className={`text-[10px] font-medium leading-tight line-clamp-2 ${isUnlocked ? (isDark ? 'text-slate-300' : 'text-slate-600') : 'text-slate-400'}`}>
                                  {ach.description}
                                </p>

                                <div className="mt-3 w-full">
                                  {isUnlocked ? (
                                    <span className="text-[9px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/15 px-2 py-0.5 rounded-full border border-emerald-500/20 inline-block w-full">
                                      Unlocked ✓
                                    </span>
                                  ) : (
                                    <span className={`text-[9px] font-bold ${isDark ? 'text-slate-500 bg-slate-800/60 border-slate-700/50' : 'text-slate-400 bg-slate-100 border-slate-200'} px-2 py-0.5 rounded-full border inline-block w-full`}>
                                      Locked
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Subject Performance Breakdown */}
                      {Object.keys(subjectStats).length > 0 && (
                        <div className={`${isDark ? 'bg-[#14182b]/80 border-white/10 shadow-xl' : 'bg-white border-slate-200 shadow-md'} backdrop-blur-xl rounded-[2.5rem] p-6 border`}>
                          <h3 className={`text-lg md:text-xl font-black ${isDark ? 'text-white' : 'text-slate-900'} flex items-center gap-2 mb-4`}>
                            <Layers size={20} className="text-teal-500" /> Subject Mastery
                          </h3>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {Object.entries(subjectStats).map(([subject, data]) => {
                              const avg = Math.round(data.totalPct / data.count);
                              return (
                                <div key={subject} className={`${isDark ? 'bg-[#181d38] border-white/10' : 'bg-slate-50 border-slate-200'} border rounded-2xl p-4 flex items-center justify-between`}>
                                  <div>
                                    <h4 className={`font-extrabold ${isDark ? 'text-white' : 'text-slate-900'} text-sm flex items-center gap-1.5`}>
                                      <span>{getSubjectIcon(subject)}</span> {subject}
                                    </h4>
                                    <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'} mt-0.5`}>{data.count} Quizzes Completed</p>
                                  </div>
                                  <div className="text-right">
                                    <span className={`text-base font-black ${avg >= 90 ? 'text-emerald-500' : avg >= 75 ? (isDark ? 'text-indigo-300' : 'text-indigo-600') : 'text-amber-500'}`}>
                                      {avg}%
                                    </span>
                                    <span className={`block text-[10px] font-bold ${isDark ? 'text-slate-400' : 'text-slate-500'} uppercase`}>Avg Accuracy</span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Past Results Section with Interactive Filters */}
                      <div className={`${isDark ? 'bg-[#14182b]/80 border-white/10 shadow-xl' : 'bg-white border-slate-200 shadow-md'} backdrop-blur-xl rounded-[2.5rem] p-6 border`}>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
                          <h3 className={`text-lg md:text-xl font-black ${isDark ? 'text-white' : 'text-slate-900'} flex items-center gap-2`}>
                            <CheckCircle2 size={20} className="text-indigo-500" /> Past Quiz Results
                          </h3>
                          
                          {/* Filter Tabs */}
                          <div className={`flex ${isDark ? 'bg-[#181d38] border-white/10' : 'bg-slate-100 border-slate-200'} p-1 rounded-xl border text-xs font-bold shrink-0`}>
                            <button 
                              onClick={() => setHistoryFilter('all')} 
                              className={`px-3 py-1.5 rounded-lg transition-all ${historyFilter === 'all' ? 'bg-indigo-600 text-white shadow-md' : (isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900')}`}
                            >
                              All ({historyList.length})
                            </button>
                            <button 
                              onClick={() => setHistoryFilter('perfect')} 
                              className={`px-3 py-1.5 rounded-lg transition-all ${historyFilter === 'perfect' ? 'bg-emerald-600 text-white shadow-md' : (isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900')}`}
                            >
                              🎯 100% ({perfectScores})
                            </button>
                            <button 
                              onClick={() => setHistoryFilter('review')} 
                              className={`px-3 py-1.5 rounded-lg transition-all ${historyFilter === 'review' ? 'bg-amber-500 text-white shadow-md' : (isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900')}`}
                            >
                              💡 Needs Review
                            </button>
                          </div>
                        </div>

                        <div className="space-y-3">
                          {filteredHistory.length ? [...filteredHistory].reverse().map((h, i) => {
                            const scorePct = Math.round((h.score / h.totalQuestions) * 100);
                            const formattedDate = h.completedAt 
                              ? new Date(h.completedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                              : 'Recent';

                            return (
                              <div key={i} className={`flex flex-col sm:flex-row sm:items-center justify-between ${isDark ? 'bg-[#181d38] border-white/10 hover:border-indigo-500/40' : 'bg-slate-50 border-slate-200 hover:border-indigo-300'} p-4 md:p-5 rounded-2xl border transition-all gap-4 shadow-sm group`}>
                                <div className="flex items-center gap-3.5">
                                  <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ${scorePct === 100 ? (isDark ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' : 'bg-emerald-100 text-emerald-700 border-emerald-300') : scorePct >= 80 ? (isDark ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30' : 'bg-indigo-100 text-indigo-700 border-indigo-200') : (isDark ? 'bg-amber-500/20 text-amber-400 border-amber-500/30' : 'bg-amber-100 text-amber-800 border-amber-200')}`}>
                                    {scorePct === 100 ? <Award size={22} /> : <CheckCircle2 size={22} />}
                                  </div>
                                  <div>
                                    <p className={`font-extrabold ${isDark ? 'text-white' : 'text-slate-900'} text-base md:text-lg leading-snug line-clamp-1`}>{h.topic || 'Interactive Quiz'}</p>
                                    <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'} font-medium mt-0.5`}>{formattedDate} • {h.totalQuestions || 0} Questions</p>
                                  </div>
                                </div>
                                <div className="flex items-center justify-between sm:justify-end gap-4 w-full sm:w-auto shrink-0">
                                  <div className="text-left sm:text-right">
                                    <p className={`font-black text-lg md:text-xl leading-none ${scorePct === 100 ? (isDark ? 'text-emerald-400' : 'text-emerald-600') : scorePct >= 80 ? (isDark ? 'text-indigo-300' : 'text-indigo-600') : 'text-amber-500'}`}>{scorePct}%</p>
                                    <p className={`text-xs font-bold ${isDark ? 'text-amber-400' : 'text-amber-600'} flex items-center sm:justify-end gap-0.5 mt-0.5`}><Zap size={11}/> +{h.points || 0} pts</p>
                                  </div>
                                  <button 
                                    onClick={() => handleReviewAnswers(h)}
                                    disabled={isLoadingHistoryResult === h.quizId}
                                    className={`px-4 py-2.5 ${isDark ? 'bg-indigo-500/20 hover:bg-indigo-500 text-indigo-300 hover:text-white border-indigo-500/30' : 'bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white border-indigo-200'} text-xs font-black rounded-xl transition-all border disabled:opacity-50 flex items-center justify-center gap-1.5 min-w-[120px] shadow-sm active:scale-95`}
                                  >
                                    {isLoadingHistoryResult === h.quizId ? <><Loader2 size={14} className="animate-spin" /> Loading</> : <><Eye size={14} /> Review</>}
                                  </button>
                                </div>
                              </div>
                            );
                          }) : (
                            <div className={`text-center py-8 ${isDark ? 'bg-white/5 border-white/5' : 'bg-slate-50 border-slate-200'} rounded-2xl border`}>
                              <p className={`${isDark ? 'text-slate-400' : 'text-slate-600'} text-sm font-medium`}>No quiz results found for this filter.</p>
                            </div>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  );
                })()}

                  {activeTab === 'messages' && (
                    <motion.div 
                      key="messages"
                      initial={{opacity: 0, scale: 0.95, y: 10}} 
                      animate={{opacity: 1, scale: 1, y: 0}} 
                      exit={{opacity: 0, scale: 0.95, y: -10}} 
                      transition={{duration: 0.2}} 
                      className="flex-1 flex flex-col min-h-0 relative z-10"
                    >
                 <div className="flex flex-col md:flex-row h-[calc(100dvh-220px)] min-h-[400px] md:h-[700px] gap-6 animate-fade-in pb-4">
                   <div className={`w-full md:w-1/3 flex flex-col ${isDark ? 'bg-white/5 border-white/10' : 'bg-white border-slate-200 shadow-md'} border rounded-[2rem] overflow-hidden ${selectedTeacherId ? 'hidden md:flex' : 'flex'}`}>
                     <div className={`p-6 border-b ${isDark ? 'border-white/10' : 'border-slate-200'} shrink-0`}>
                       <h2 className={`text-xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>Conversations</h2>
                     </div>
                     <div className="flex-1 overflow-y-auto custom-scrollbar">
                       {messageThreads.length === 0 ? (
                         <div className={`p-8 text-center flex flex-col items-center justify-center h-full ${isDark ? 'bg-gradient-to-b from-white/5 to-transparent border-white/5' : 'bg-slate-50 border-slate-200'} m-4 rounded-2xl border`}>
                           <div className={`w-16 h-16 rounded-full ${isDark ? 'bg-indigo-500/10' : 'bg-indigo-100'} flex items-center justify-center mb-4`}>
                             <MessageSquare size={28} className="text-indigo-500" />
                           </div>
                           <h3 className={`font-bold mb-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>No Messages</h3>
                           <p className={`text-sm font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Teachers haven't messaged you yet.</p>
                         </div>
                       ) : (
                         messageThreads.map(thread => (
                           <button 
                             key={thread.id}
                             onClick={() => setSelectedTeacherId(thread.id)}
                             className={`w-full text-left p-4 border-b ${isDark ? 'border-white/5 hover:bg-white/5' : 'border-slate-100 hover:bg-slate-50'} transition-colors flex items-center justify-between ${selectedTeacherId === thread.id ? (isDark ? 'bg-indigo-500/10 border-l-4 border-l-indigo-500' : 'bg-indigo-50 border-l-4 border-l-indigo-600') : 'border-l-4 border-l-transparent'}`}
                           >
                             <div className="overflow-hidden">
                               <div className="flex items-center gap-2">
                                 <span className={`font-bold truncate ${isDark ? 'text-white' : 'text-slate-900'}`}>{thread.teacherName}</span>
                                 {thread.unreadCount > 0 && (
                                   <span className="bg-rose-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full">{thread.unreadCount}</span>
                                 )}
                               </div>
                               <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'} mt-1 truncate`}>
                                 {thread.messages[thread.messages.length - 1]?.body || 'New conversation'}
                               </p>
                             </div>
                             <span className={`text-[10px] ${isDark ? 'text-slate-500' : 'text-slate-400'} shrink-0 ml-2`}>
                               {new Date(thread.lastMessageAt).toLocaleDateString()}
                             </span>
                           </button>
                         ))
                       )}
                     </div>
                   </div>

                   <div className={`w-full md:w-2/3 flex flex-col ${!selectedTeacherId ? 'hidden md:flex' : 'flex'}`}>
                     {!selectedTeacherId ? (
                       <div className={`flex-1 flex flex-col items-center justify-center text-center ${isDark ? 'bg-white/5 border-white/10' : 'bg-white border-slate-200 shadow-md'} border rounded-[2rem]`}>
                         <MessageSquare size={48} className="text-slate-400 mb-4 opacity-40" />
                         <p className={`${isDark ? 'text-slate-400' : 'text-slate-600'} font-medium`}>Select a conversation to view messages</p>
                       </div>
                     ) : (() => {
                       const currentThread = messageThreads.find(t => t.id === selectedTeacherId);
                       const threadMessages = currentThread?.messages || [];
                       return (
                         <div className="flex-1 flex flex-col bg-transparent">
                           <div className={`md:hidden flex items-center mb-4 shrink-0 ${isDark ? 'bg-white/5' : 'bg-white shadow-sm border border-slate-200'} p-3 rounded-2xl`}>
                             <button 
                               onClick={() => setSelectedTeacherId(null)}
                               className="text-indigo-600 dark:text-indigo-400 font-bold flex items-center gap-2 hover:underline"
                             >
                               <span className="text-xl">←</span> Back to Conversations
                             </button>
                           </div>
                           
                           <div className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar">
                             {threadMessages.length === 0 ? (
                               <div className={`text-center py-12 ${isDark ? 'bg-white/5 border-white/5' : 'bg-white border-slate-200 shadow-sm'} border rounded-[2rem]`}>
                                 <MessageSquare size={40} className="mx-auto text-slate-400 mb-4 opacity-50" />
                                 <p className={`${isDark ? 'text-slate-400' : 'text-slate-600'} font-medium`}>No messages yet.</p>
                               </div>
                             ) : (
                               threadMessages.map(msg => {
                                 const videoId = msg.youtubeUrl?.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([^&?\n]{11})/)?.[1];
                                 const isTeacher = msg.senderRole !== 'student';
                                 
                                 return (
                                   <div key={msg.id} className={`flex ${isTeacher ? 'justify-start' : 'justify-end'}`}>
                                     <div className={`max-w-[85%] md:max-w-[70%] rounded-[2rem] p-5 border shadow-sm ${
                                       isTeacher 
                                       ? (isDark ? 'bg-white/5 backdrop-blur-md border-white/10 text-white rounded-tl-sm' : 'bg-slate-100 border-slate-200 text-slate-900 rounded-tl-sm') 
                                       : 'bg-emerald-600 text-white border-emerald-500 rounded-tr-sm'
                                     }`}>
                                       <div className="flex items-center gap-2 mb-2">
                                         {isTeacher ? (
                                           <div className={`w-6 h-6 rounded-full ${isDark ? 'bg-indigo-500/30 text-indigo-300' : 'bg-indigo-200 text-indigo-800'} flex items-center justify-center font-bold text-xs shrink-0`}>T</div>
                                         ) : (
                                           <img src={`https://api.navii.dev/avatar/${profileStats?.avatar || 'Nova'}?size=32&tileBg=auto`} alt="You" className="w-6 h-6 rounded-full bg-white/20 shrink-0" />
                                         )}
                                         <span className="font-bold text-sm">{isTeacher ? msg.senderName : 'You'}</span>
                                         <span className={`text-xs ml-auto flex items-center ${isTeacher ? (isDark ? 'text-slate-400' : 'text-slate-500') : 'text-emerald-100'}`}>
                                           {msg.editedAt && <span className="mr-2 italic opacity-75">(edited)</span>}
                                           {new Date(msg.sentAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                                         </span>
                                       </div>
                                       {editingMessageId === msg.id ? (
                                         <div className="w-full">
                                           <textarea
                                             value={editBody}
                                             onChange={(e) => setEditBody(e.target.value)}
                                             onKeyDown={handleKeyDown}
                                             className="w-full text-black p-2 rounded mb-2 text-sm custom-scrollbar"
                                             rows={Math.max(3, Math.min(editBody.split('\n').length, 10))}
                                           />
                                           <div className="flex justify-end gap-2">
                                             <button onClick={() => setEditingMessageId(null)} className="text-xs bg-white/20 px-2 py-1 rounded hover:bg-white/30 transition-colors">Cancel</button>
                                             <button 
                                               onClick={handleSaveEdit} 
                                               disabled={!editBody.trim()}
                                               className={`text-xs px-2 py-1 rounded font-bold transition-colors ${!editBody.trim() ? 'opacity-50 bg-white/20 cursor-not-allowed' : 'bg-white/40 hover:bg-white/50'}`}
                                             >
                                               Save
                                             </button>
                                           </div>
                                         </div>
                                       ) : (
                                         <p className={`${isTeacher ? (isDark ? 'text-slate-200' : 'text-slate-800') : 'text-white'} text-sm md:text-base leading-relaxed whitespace-pre-wrap`}>{msg.body}</p>
                                       )}
                                       
                                       {msg.imageUrl && (
                                         <a href={msg.imageUrl} target="_blank" rel="noopener noreferrer" className="block mt-3 rounded-lg overflow-hidden relative group bg-black/20">
                                           <img src={msg.imageUrl} alt="Attachment" className="w-full h-auto object-contain max-h-64" />
                                         </a>
                                       )}
                                       
                                       {videoId && isTeacher && (
                                         <a href={`https://youtube.com/watch?v=${videoId}`} target="_blank" rel="noopener noreferrer" className="block relative rounded-xl overflow-hidden group border border-white/10 shadow-lg mt-3">
                                           <img src={`https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`} onError={(e) => { e.currentTarget.src = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`; }} alt="Video thumbnail" className="w-full aspect-video object-cover transition-transform duration-700 group-hover:scale-105" />
                                           <div className="absolute inset-0 bg-black/40 flex items-center justify-center group-hover:bg-black/20 transition-colors">
                                             <div className="bg-red-600 text-white w-12 h-8 rounded-xl flex items-center justify-center shadow-2xl transform group-hover:scale-110 transition-transform">
                                               <PlaySquare size={16} className="fill-current" />
                                             </div>
                                           </div>
                                         </a>
                                       )}
                                       
                                       {msg.flashcardDeck && (
                                         <button 
                                           onClick={(e) => {
                                             e.preventDefault();
                                             e.stopPropagation();
                                             setViewingFlashcards(msg.flashcardDeck!);
                                           }} 
                                           className={`mt-3 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl w-full transition-colors font-bold text-sm shadow-md ${
                                             isTeacher ? 'bg-indigo-600 hover:bg-indigo-700 text-white' : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                                           }`}
                                         >
                                           <Layers size={16} /> Study Flashcards
                                         </button>
                                       )}

                                       {!isTeacher && (
                                         <div className="flex justify-end gap-3 mt-3">
                                           <button 
                                             onClick={() => {
                                               setEditingMessageId(msg.id);
                                               setEditBody(msg.body);
                                             }}
                                             className="text-emerald-200 hover:text-white transition-colors opacity-80 hover:opacity-100"
                                             title="Edit message"
                                           >
                                             <Edit2 size={14} />
                                           </button>
                                           <button 
                                             onClick={() => handleDeleteMessage(msg.id)}
                                             className="text-rose-200 hover:text-white transition-colors opacity-80 hover:opacity-100"
                                             title="Delete message"
                                           >
                                             <Trash2 size={14} />
                                           </button>
                                         </div>
                                       )}
                                     </div>
                                   </div>
                                 );
                               })
                             )}
                             <div ref={messagesEndRef} />
                           </div>
                           
                           <div className={`shrink-0 pt-4 border-t ${isDark ? 'border-white/10' : 'border-slate-200'} mt-4 pb-12 md:pb-0`}>
                             {replyImageFile && (
                                <div className={`mb-2 p-2 ${isDark ? 'bg-white/5 border-white/10 text-slate-300' : 'bg-slate-100 border-slate-200 text-slate-700'} rounded-xl border flex items-center justify-between`}>
                                  <span className="text-sm truncate pl-2">{replyImageFile.name}</span>
                                  <button onClick={() => setReplyImageFile(null)} className="p-1 hover:bg-black/10 rounded-lg text-red-500">
                                    <X size={16} />
                                  </button>
                                </div>
                              )}
                              <div className="relative flex flex-col">
                                <textarea 
                                  id="student-reply-input"
                                  value={replyBody}
                                  onChange={e => {
                                    setReplyBody(e.target.value);
                                    e.target.style.height = '60px';
                                    e.target.style.height = `${Math.min(e.target.scrollHeight, 150)}px`;
                                  }}
                                  onKeyDown={e => {
                                    if (e.key === 'Enter' && !e.shiftKey) {
                                      e.preventDefault();
                                      handleSendReply();
                                    }
                                  }}
                                  placeholder="Type a message to your teacher... (Press Enter to send)"
                                  className={`w-full ${isDark ? 'bg-black/40 text-white border-white/10 placeholder:text-slate-500' : 'bg-white text-slate-900 border-slate-300 shadow-sm placeholder:text-slate-400'} text-base rounded-[2rem] pl-14 pr-14 py-4 min-h-[60px] max-h-[150px] focus:outline-none focus:ring-2 focus:ring-indigo-500 border resize-none custom-scrollbar transition-height duration-100 ease-out`}
                                  style={{ height: '60px', fontSize: '16px' }}
                                />
                                <label className={`absolute left-2 top-2 p-3 ${isDark ? 'text-slate-400 hover:text-white hover:bg-white/10' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'} rounded-full transition-colors cursor-pointer`}>
                                  <ImageIcon size={18} />
                                  <input 
                                    type="file" 
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => {
                                      if (e.target.files && e.target.files[0]) {
                                        const file = e.target.files[0];
                                        if (file && file.size > 5 * 1024 * 1024) {
                                          showError("Image is too large. Please select an image under 5MB.");
                                          return;
                                        }
                                        setReplyImageFile(file);
                                      }
                                    }}
                                  />
                                </label>
                                <button
                                 onClick={handleSendReply}
                                 disabled={isSendingReply || (!replyBody.trim() && !replyImageFile)}
                                 className="absolute right-2 top-2 p-3 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-400 dark:disabled:bg-slate-700 disabled:opacity-50 text-white rounded-full transition-colors flex items-center justify-center active:scale-95 shadow-md"
                               >
                                 {isSendingReply ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                               </button>
                             </div>
                             <p className={`text-center text-[10px] ${isDark ? 'text-slate-500' : 'text-slate-400'} mt-2`}>Messages are securely saved to your profile</p>
                           </div>
                         </div>
                       );
                     })()}
                   </div>
                 </div>
                 </motion.div>
               )}

                {activeTab === 'notifications' && (
                 <motion.div 
                   key="notifications"
                   initial={{opacity: 0, scale: 0.95, y: 10}} 
                   animate={{opacity: 1, scale: 1, y: 0}} 
                   exit={{opacity: 0, scale: 0.95, y: -10}} 
                   transition={{duration: 0.2}} 
                   className="space-y-6 animate-fade-in pb-10"
                 >
                   <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                     <div>
                       <h2 className={`text-2xl md:text-3xl font-black ${isDark ? 'text-white' : 'text-slate-900'} tracking-tight`}>Notifications</h2>
                       <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'} mt-1`}>Stay updated on your progress and class activity.</p>
                     </div>
                     <div className="flex flex-wrap items-center gap-2">
                       <div className={`flex ${isDark ? 'bg-black/40 border-white/10' : 'bg-white border-slate-200 shadow-sm'} p-1 rounded-xl border`}>
                         <button onClick={() => setNotifFilter('all')} className={`px-4 py-1.5 rounded-lg text-sm font-bold transition-all ${notifFilter === 'all' ? (isDark ? 'bg-white/10 text-white' : 'bg-slate-200 text-slate-900') : (isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900')}`}>All</button>
                         <button onClick={() => setNotifFilter('unread')} className={`px-4 py-1.5 rounded-lg text-sm font-bold transition-all ${notifFilter === 'unread' ? (isDark ? 'bg-white/10 text-white' : 'bg-slate-200 text-slate-900') : (isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900')}`}>Unread</button>
                       </div>
                       {notifications.some(n => !n.read) && (
                         <button 
                           onClick={handleMarkAllAsRead}
                           className={`px-4 py-2 ${isDark ? 'bg-white/5 hover:bg-white/10 border-white/10 text-white' : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800 shadow-sm'} border rounded-xl text-sm font-bold transition-all flex items-center gap-2`}
                         >
                           <CheckCircle2 size={16} /> Mark all read
                         </button>
                       )}
                     </div>
                   </div>
                   
                   <div className="space-y-4">
                     {(() => {
                       const filteredNotifs = notifications.filter(n => notifFilter === 'all' || !n.read);
                       if (filteredNotifs.length === 0) {
                         return (
                            <div className={`text-center py-16 ${isDark ? 'bg-gradient-to-b from-white/5 to-transparent border-white/5' : 'bg-white border-slate-200 shadow-md'} border rounded-[2.5rem] relative overflow-hidden`}>
                              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 bg-emerald-500/10 blur-[60px] rounded-full pointer-events-none" />
                              <div className="relative z-10">
                                <div className={`w-20 h-20 mx-auto rounded-full ${isDark ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' : 'bg-emerald-100 text-emerald-600 border-emerald-300'} flex items-center justify-center mb-6 border shadow-sm animate-bounce-short`}>
                                  <CheckCircle2 size={40} />
                                </div>
                                <h3 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-slate-900'} mb-2`}>You're all caught up!</h3>
                                <p className={`${isDark ? 'text-slate-400' : 'text-slate-600'} font-medium`}>No new notifications right now. Check back later.</p>
                              </div>
                            </div>
                         );
                       }

                       const today = new Date();
                       today.setHours(0, 0, 0, 0);
                       const yesterday = new Date(today);
                       yesterday.setDate(yesterday.getDate() - 1);

                       const groups = {
                         'Today': [] as StudentNotification[],
                         'Yesterday': [] as StudentNotification[],
                         'Older': [] as StudentNotification[]
                       };

                       filteredNotifs.forEach(notif => {
                         const notifDate = new Date(notif.createdAt);
                         if (notifDate >= today) groups['Today'].push(notif);
                         else if (notifDate >= yesterday) groups['Yesterday'].push(notif);
                         else groups['Older'].push(notif);
                       });

                       return (
                         <div className="space-y-8">
                           {Object.entries(groups).map(([groupName, groupNotifs]) => {
                             if (groupNotifs.length === 0) return null;
                             return (
                               <div key={groupName} className="space-y-3">
                                 <h3 className={`text-sm font-bold ${isDark ? 'text-slate-400' : 'text-slate-500'} uppercase tracking-wider px-2`}>{groupName}</h3>
                                 <div className="space-y-3">
                                   {groupNotifs.map((notif, index) => {
                                     let NotifIcon = Bell;
                                     let colorClass = isDark ? 'text-indigo-400 bg-indigo-500/20' : 'text-indigo-700 bg-indigo-100';
                                     
                                     const titleLower = notif.title.toLowerCase();
                                     if (titleLower.includes('retake')) {
                                       NotifIcon = RotateCcw;
                                       colorClass = isDark ? 'text-amber-400 bg-amber-500/20' : 'text-amber-700 bg-amber-100';
                                     } else if (titleLower.includes('badge') || titleLower.includes('achievement') || titleLower.includes('level')) {
                                       NotifIcon = Trophy;
                                       colorClass = isDark ? 'text-amber-400 bg-amber-500/20' : 'text-amber-700 bg-amber-100';
                                       } else if (titleLower.includes('homework') || titleLower.includes('assignment')) {
                                       NotifIcon = BookOpen;
                                       colorClass = isDark ? 'text-emerald-400 bg-emerald-500/20' : 'text-emerald-700 bg-emerald-100';
                                     } else if (titleLower.includes('point') || titleLower.includes('streak')) {
                                       NotifIcon = Zap;
                                       colorClass = isDark ? 'text-rose-400 bg-rose-500/20' : 'text-rose-700 bg-rose-100';
                                     }

                                     const msgText = (notif as any).message || notif.body || '';
                                     return (
                                       <div 
                                         key={notif.id} 
                                         onClick={() => {
                                           if (!notif.read) markNotificationRead(notif.id);
                                         }}
                                         className={`${isDark ? 'bg-white/5 border-white/10' : 'bg-white border-slate-200 shadow-sm'} backdrop-blur-md rounded-[1.5rem] p-5 border flex gap-5 hover:border-indigo-400/50 transition-all group cursor-pointer`}
                                       >
                                         <div className={`w-12 h-12 shrink-0 rounded-2xl flex items-center justify-center ${notif.read ? (isDark ? 'bg-black/40 text-slate-500' : 'bg-slate-100 text-slate-400') : colorClass}`}>
                                           <NotifIcon size={22} className={!notif.read ? 'animate-pulse' : ''} />
                                         </div>
                                         <div className="flex-1 min-w-0">
                                           <div className="flex justify-between items-start gap-4">
                                             <h4 className={`text-base font-bold truncate ${notif.read ? (isDark ? 'text-slate-400' : 'text-slate-500') : (isDark ? 'text-white' : 'text-slate-900')} group-hover:text-indigo-600 dark:group-hover:text-white transition-colors`}>{notif.title}</h4>
                                             {!notif.read && <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-1 rounded bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 shrink-0">New</span>}
                                           </div>
                                           {msgText && <p className={`text-sm ${isDark ? 'text-slate-300' : 'text-slate-600'} mt-1 line-clamp-2`}>{msgText}</p>}
                                           <p className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'} mt-1.5 font-medium truncate`}>{new Date(notif.createdAt).toLocaleDateString(undefined, { weekday: 'short', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
                                         </div>
                                       </div>
                                     );
                                   })}
                                 </div>
                               </div>
                             );
                           })}
                         </div>
                       );
                     })()}
                   </div>
                 </motion.div>
                 )}
              </AnimatePresence>
            </div>
          )}
        </div>
        {profileStats && (
          <div className="fixed bottom-4 md:bottom-8 inset-x-0 z-50 px-4 md:px-8 pointer-events-none flex justify-center">
            <div className={`pointer-events-auto ${isDark ? 'bg-[#0a0f25]/90 border-white/10 text-slate-400 shadow-[0_8px_32px_0_rgba(0,0,0,0.5)]' : 'bg-white/95 border-slate-200/90 text-slate-600 shadow-[0_8px_32px_0_rgba(0,0,0,0.15)]'} backdrop-blur-xl border rounded-[2rem] flex justify-between md:justify-center items-center p-2 md:p-3 w-full max-w-[95vw] md:max-w-xl gap-1 md:gap-2 transition-colors`}>
              {[
                { id: 'home', icon: Home, label: 'Home', visible: true },
                { id: 'assignments', icon: Target, label: 'Tasks', visible: isFeatureAllowed('active_assignments') },
                { id: 'leaderboard', icon: Trophy, label: 'Leaders', visible: isFeatureAllowed('student_leaderboard') },
                { id: 'progress', icon: TrendingUp, label: 'Stats', visible: true },
                { id: 'modules', icon: Layers, label: 'Modules', visible: isFeatureAllowed('interactive_modules') },
                { id: 'shop', icon: ShoppingCart, label: 'Shop', visible: isFeatureAllowed('student_store_economy') && appControl.student_economy?.avatar_shop_enabled !== false },
                { id: 'messages', icon: MessageSquare, label: 'Chat', visible: isFeatureAllowed('student_messaging'), badge: messages.filter(m => !m.read).length },
                { id: 'notifications', icon: Bell, label: 'Alerts', visible: true, badge: notifications.filter(n => !n.read).length },
              ].filter(tab => tab.visible).map(tab => (
                <button
                  key={tab.id}
                  onClick={() => { triggerHaptic(); setActiveTab(tab.id as any); }}
                  className={`flex flex-col items-center justify-center flex-1 max-w-[64px] h-12 md:h-14 rounded-2xl transition-all relative active:scale-90 ${
                    activeTab === tab.id 
                      ? (isDark ? 'text-[#89fff1] bg-gradient-to-tr from-[#13b882]/20 to-[#89fff1]/20 border border-[#89fff1]/30 shadow-[0_0_15px_rgba(137,255,241,0.2)]' : 'text-emerald-700 bg-emerald-50 border border-emerald-300 font-bold shadow-sm') 
                      : (isDark ? 'text-slate-400 hover:text-[#89fff1] hover:bg-[#13b882]/10' : 'text-slate-500 hover:text-emerald-700 hover:bg-emerald-50/60')
                  }`}
                >
                  <tab.icon size={20} strokeWidth={activeTab === tab.id ? 2.5 : 2} />
                  <span className={`text-[10px] mt-1 font-bold ${activeTab === tab.id ? 'block' : 'hidden md:block'}`}>{tab.label}</span>
                  {(tab as any).badge > 0 ? (
                    <span className={`absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center border-2 ${isDark ? 'border-[#1a1c23]' : 'border-white'} shadow-md`}>
                      {(tab as any).badge > 99 ? '99+' : (tab as any).badge}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* History Result Modal */}
        {selectedHistoryResult && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 sm:p-8 animate-fade-in">
            <div className={`w-full max-w-4xl h-full max-h-[90vh] ${isDark ? 'bg-[#0f172a] border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'} rounded-[2rem] shadow-2xl border overflow-hidden flex flex-col`}>
              <div className={`p-6 border-b ${isDark ? 'border-white/10 bg-white/5' : 'border-slate-200 bg-slate-50'} flex justify-between items-center shrink-0`}>
                <div>
                  <h2 className={`text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>{selectedHistoryResult.topic}</h2>
                  <p className={`${isDark ? 'text-indigo-300' : 'text-indigo-600'} font-medium`}>Score: {selectedHistoryResult.score} / {selectedHistoryResult.totalQuestions}</p>
                </div>
                <button 
                  onClick={() => setSelectedHistoryResult(null)}
                  className={`p-3 rounded-full ${isDark ? 'bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900'} transition-colors`}
                >
                  <X size={24} />
                </button>
              </div>
              <div className="p-6 flex-1 overflow-y-auto space-y-6">
                {!selectedHistoryResult.questions || !selectedHistoryResult.studentAnswers ? (
                  <div className={`flex flex-col items-center justify-center h-full ${isDark ? 'text-slate-400' : 'text-slate-500'} py-12`}>
                    <p>Detailed questions and answers are not available for this older quiz.</p>
                  </div>
                ) : (
                  selectedHistoryResult.questions.map((q, idx) => {
                    const studentAnswer = selectedHistoryResult.studentAnswers![idx];
                    const isCorrect = studentAnswer === q.correctAnswer;
                    
                    return (
                      <div key={idx} className={`p-5 rounded-2xl border ${isCorrect ? (isDark ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-emerald-50 border-emerald-200') : (isDark ? 'bg-rose-500/10 border-rose-500/30' : 'bg-rose-50 border-rose-200')}`}>
                        <div className="flex gap-3 mb-4">
                          <div className={`mt-0.5 shrink-0 ${isCorrect ? (isDark ? 'text-emerald-400' : 'text-emerald-600') : (isDark ? 'text-rose-400' : 'text-rose-600')}`}>
                            {isCorrect ? <CheckCircle2 size={24} /> : <XCircle size={24} />}
                          </div>
                          <div>
                            <h4 className={`text-lg font-bold ${isDark ? 'text-white' : 'text-slate-900'} mb-2`}>{idx + 1}. {q.question}</h4>
                            {q.imageUrl && (
                              <div className="mb-4">
                                <img src={q.imageUrl} alt="Question figure" className="max-h-48 rounded-lg object-contain border border-slate-700/50" />
                              </div>
                            )}
                            <div className="space-y-2">
                              <div className="flex gap-2 items-start">
                                <span className={`${isDark ? 'text-slate-400' : 'text-slate-500'} text-sm font-bold mt-0.5 shrink-0 w-24`}>You answered:</span>
                                <span className={`font-medium ${isCorrect ? (isDark ? 'text-emerald-400' : 'text-emerald-700') : (isDark ? 'text-rose-400' : 'text-rose-700')}`}>
                                  {studentAnswer || 'Skipped/No Answer'}
                                </span>
                              </div>
                              {!isCorrect && (
                                <div className="flex gap-2 items-start">
                                  <span className={`${isDark ? 'text-slate-400' : 'text-slate-500'} text-sm font-bold mt-0.5 shrink-0 w-24`}>Correct answer:</span>
                                  <span className={`font-medium ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>
                                    {q.correctAnswer}
                                  </span>
                                </div>
                              )}
                              {q.explanation && (
                                <div className={`mt-4 p-3 ${isDark ? 'bg-black/30 border-white/5 text-slate-300' : 'bg-white border-slate-200 text-slate-700 shadow-sm'} rounded-xl border text-sm leading-relaxed`}>
                                  <div className="flex items-center gap-2 mb-1 text-indigo-600 dark:text-indigo-300 font-bold">
                                    <Sparkles size={14} /> Explanation
                                  </div>
                                  {q.explanation}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}

        {/* Flashcard Viewer Modal */}
        {viewingFlashcards && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 sm:p-8 animate-fade-in">
            <div className={`w-full max-w-5xl h-full max-h-[90vh] ${isDark ? 'bg-[#0f172a] border-white/10' : 'bg-white border-slate-200'} rounded-[2rem] shadow-2xl border overflow-hidden flex flex-col`}>
              <div className={`p-4 border-b ${isDark ? 'border-white/10' : 'border-slate-200'} flex justify-end shrink-0`}>
                <button 
                  onClick={() => setViewingFlashcards(null)}
                  className={`p-2 rounded-full ${isDark ? 'bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900'} transition-colors`}
                >
                  <X size={24} />
                </button>
              </div>
              <div className="p-4 sm:p-8 flex-1 overflow-y-auto">
                <FlashcardViewer onCardReviewed={() => handleQuestProgress('q2', 1)}
                  set={viewingFlashcards} 
                  isDark={isDark} 
                  theme={themes.calm}
                  onClose={() => setViewingFlashcards(null)}
                  hideTeacherControls={true}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  const studentData = quizState.students?.[studentKey];

  if (quizState.status === 'waiting') {
    return (
      <div className={`fixed inset-0 w-full h-full ${isDark ? 'bg-[#080a10] text-white' : 'bg-[#f4fbf7] text-slate-900'} flex flex-col items-center overflow-y-auto px-6 py-8 pt-[calc(2rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))] font-sans text-center relative`}>
        {/* Dynamic Background Mesh */}
        <div className="fixed top-0 left-0 w-full h-full overflow-hidden z-0 pointer-events-none">
           <div className={`absolute top-[20%] left-[20%] w-[40vw] h-[40vw] rounded-full ${isDark ? 'bg-emerald-900/20' : 'bg-emerald-200/40'} blur-[100px] animate-pulse`} style={{ animationDuration: '6s' }} />
        </div>

        <div className={`max-w-md w-full relative z-10 ${isDark ? 'bg-white/[0.03] border-white/10 shadow-[0_8px_32px_0_rgba(0,0,0,0.4)]' : 'bg-white/95 border-slate-200 shadow-xl'} backdrop-blur-2xl rounded-[2.5rem] p-12 border my-auto`}>
           <div className="relative inline-block mb-10">
             <div className="absolute inset-0 bg-emerald-500 blur-2xl opacity-20 animate-pulse" />
             <div className="relative z-10 animate-pulse" style={{ animationDuration: '3s' }}>
               <img src={`https://api.navii.dev/avatar/${avatar}?size=128&tileBg=auto`} alt="Your Avatar" className={`w-24 h-24 rounded-2xl mx-auto border-2 border-emerald-500/50 shadow-md ${isDark ? 'bg-white/10' : 'bg-slate-100'}`} />
             </div>
           </div>
           {quizState?.subject && (
             <div className={`mb-4 inline-flex items-center gap-2 px-4 py-2 rounded-full ${isDark ? 'bg-white/10 text-white border-white/20' : 'bg-slate-100 text-slate-800 border-slate-200'} text-sm font-bold uppercase tracking-wider backdrop-blur-sm border`}>
                <span>{getSubjectIcon(quizState.subject)}</span>
                {quizState.subject}
             </div>
           )}
           {quizState?.topic && (
             <h3 className={`text-xl md:text-2xl font-bold ${isDark ? 'text-white' : 'text-slate-800'} mb-6 drop-shadow-sm`}>{quizState.topic}</h3>
           )}
           <h2 className={`text-4xl font-black mb-4 tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>You're in, {name}!</h2>
           <p className={`text-xl ${isDark ? 'text-slate-300' : 'text-slate-600'} font-medium animate-fade-in`} key={waitingMessage}>{waitingMessage}</p>
           
           <div className="mt-10 flex justify-center gap-3">
             <div className="w-3 h-3 rounded-full bg-emerald-500 animate-bounce" style={{ animationDelay: '0ms' }} />
             <div className="w-3 h-3 rounded-full bg-emerald-500 animate-bounce" style={{ animationDelay: '150ms' }} />
             <div className="w-3 h-3 rounded-full bg-emerald-500 animate-bounce" style={{ animationDelay: '300ms' }} />
           </div>
        </div>
      </div>
    );
  }

  const handleLoadExplanations = async (questions: any[], answers: Record<number, string>) => {
    setIsLoadingExplanations(true);
    const wrongItems = questions
      .map((q, i) => answers[i] !== q.correctAnswer ? `Q${i+1}: "${q.question}" — Student answered: "${answers[i] || 'No answer'}" — Correct: "${q.correctAnswer}"` : null)
      .filter(Boolean);
    if (wrongItems.length === 0) { setAiExplanations([]); setIsLoadingExplanations(false); return; }
    try {
      const prompt = `A student just finished a quiz and got these questions wrong:\n${wrongItems.join('\n')}\n\nFor each wrong question, provide a concise, friendly 1-2 sentence explanation of why the correct answer is right. Format as a numbered list.`;
      const result = await generateGeminiResponse(prompt);
      setAiExplanations(result.split('\n').filter((l: string) => l.trim()));
    } catch (e) {
      setAiExplanations(['Could not load explanations at this time.']);
    } finally {
      setIsLoadingExplanations(false);
    }
  };

  if (studentData?.completed || (quizState.status === 'completed' && !studentData?.retakeGranted)) {
    const totalQ = quizState.questions?.length || 1;
    let s = studentData?.score;
    if (s === undefined) {
      let calculated = 0;
      const answers = studentData?.answers || {};
      quizState.questions?.forEach((q, idx) => {
         if (answers[idx] === q.correctAnswer) calculated++;
      });
      s = calculated;
    }
    const percentage = Math.round((s / totalQ) * 100) || 0;
    const isGoodScore = percentage >= 70;
    const isPerfect = percentage === 100;
    const accentColor = isPerfect ? 'text-amber-500 dark:text-amber-400' : (isGoodScore ? 'text-emerald-600 dark:text-emerald-400' : 'text-indigo-600 dark:text-indigo-400');
    const glowColor = isPerfect ? 'bg-amber-500/20' : (isGoodScore ? 'bg-emerald-500/20' : 'bg-indigo-500/20');
    const borderColor = isPerfect ? 'border-amber-400/30' : (isGoodScore ? 'border-emerald-400/30' : 'border-indigo-400/30');
    const answers = studentData?.answers || {};
    const wrongCount = totalQ - s;

    return (
      <div className={`fixed inset-0 w-full h-full ${isDark ? 'bg-[#080a10] text-white' : 'bg-[#f4fbf7] text-slate-900'} flex flex-col items-center overflow-y-auto px-4 py-8 pt-[calc(2rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))] font-sans relative`}>
        <div className="fixed top-0 left-0 w-full h-full overflow-hidden z-0 pointer-events-none">
           <div className={`absolute top-[20%] left-[50%] -translate-x-1/2 w-[60vw] h-[60vw] rounded-full ${glowColor} blur-[120px] animate-pulse`} style={{ animationDuration: '4s' }} />
        </div>
        <div className="max-w-lg w-full flex flex-col gap-4 relative z-10 my-auto">
          {/* Score card */}
          <div className={`${isDark ? 'bg-white/[0.03] border-white/10 shadow-[0_8px_32px_0_rgba(0,0,0,0.4)]' : 'bg-white border-slate-200 shadow-xl'} backdrop-blur-2xl rounded-[2.5rem] p-8 border`}>
            <div className={`w-20 h-20 rounded-full ${glowColor} ${accentColor} flex items-center justify-center mx-auto mb-6 border ${borderColor} shadow-xl relative`}>
              <div className="absolute inset-0 rounded-full animate-ping opacity-20 border-2 border-current" />
              {isPerfect ? <img src="/student-favicon/favicon-96x96.png?v=3" className="w-10 h-10 rounded shrink-0" alt="Perfect Score" /> : <CheckCircle2 size={40} strokeWidth={2.5} />}
            </div>
            <h2 className={`text-4xl font-black mb-2 tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {isPerfect ? '🏆 Perfect Score!' : isGoodScore ? '🎉 Great Job!' : '📘 Quiz Done!'}
            </h2>
            <p className={`${isDark ? 'text-slate-300' : 'text-slate-600'} mb-8 text-lg`}>Well done, <span className={`font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>{profileStats?.name || name}</span>. Your teacher has been notified.</p>
            <div className="grid grid-cols-3 gap-3">
              <div className={`${isDark ? 'bg-black/30 border-white/5' : 'bg-slate-50 border-slate-200'} rounded-2xl p-4 border`}>
                <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'} mb-1 font-bold`}>Score</div>
                <div className={`text-3xl font-black ${accentColor}`}>{percentage}%</div>
              </div>
              <div className={`${isDark ? 'bg-black/30 border-white/5' : 'bg-slate-50 border-slate-200'} rounded-2xl p-4 border`}>
                <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'} mb-1 font-bold`}>Correct</div>
                <div className="text-3xl font-black text-emerald-600 dark:text-emerald-400">{s}/{totalQ}</div>
              </div>
              <div className={`${isDark ? 'bg-black/30 border-white/5' : 'bg-slate-50 border-slate-200'} rounded-2xl p-4 border`}>
                <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'} mb-1 font-bold`}>Points</div>
                <div className="text-3xl font-black text-amber-500 dark:text-amber-400">{studentData?.totalPoints || 0}</div>
              </div>
            </div>

            {studentData?.previousScore !== undefined && (() => {
              const prevPct = totalQ > 0 ? Math.round((studentData.previousScore / totalQ) * 100) : 0;
              const growth = percentage - prevPct;
              return (
                <div className={`mt-4 p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-xs font-bold ${growth >= 0 ? (isDark ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800') : (isDark ? 'bg-amber-500/10 border-amber-500/30 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-800')}`}>
                  <div className="flex items-center gap-2">
                    <TrendingUp size={16} />
                    <span>Retake Growth: {prevPct}% ➔ {percentage}%</span>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full font-black text-xs ${growth >= 0 ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400' : 'bg-amber-500/20 text-amber-600 dark:text-amber-400'}`}>
                    {growth >= 0 ? `+${growth}% Growth!` : `${growth}%`}
                  </span>
                </div>
              );
            })()}
          </div>

          {/* Answer review toggle — only shown if there are wrong answers */}
          {wrongCount > 0 && (
            <div className={`${isDark ? 'bg-white/[0.03] border-white/10' : 'bg-white border-slate-200 shadow-md'} backdrop-blur-2xl rounded-[2rem] border overflow-hidden`}>
              <button
                onClick={() => {
                  const next = !showReview;
                  setShowReview(next);
                  if (next && aiExplanations.length === 0) handleLoadExplanations(quizState.questions, answers);
                }}
                className="w-full flex items-center justify-between px-6 py-5 text-left"
              >
                <span className={`font-bold ${isDark ? 'text-white' : 'text-slate-900'} flex items-center gap-2`}>
                  <Lightbulb size={18} className="text-amber-500" />
                  Review {wrongCount} Missed {wrongCount === 1 ? 'Answer' : 'Answers'}
                </span>
                {showReview ? <ChevronUp size={20} className={`${isDark ? 'text-slate-400' : 'text-slate-500'}`} /> : <ChevronDown size={20} className={`${isDark ? 'text-slate-400' : 'text-slate-500'}`} />}
              </button>
              {showReview && (
                <div className={`px-6 pb-6 space-y-4 border-t ${isDark ? 'border-white/5' : 'border-slate-100'} pt-4`}>
                  {isLoadingExplanations && (
                    <div className={`flex items-center gap-2 ${isDark ? 'text-slate-400' : 'text-slate-500'} text-sm py-2`}>
                      <Loader2 size={16} className="animate-spin" /> Loading AI explanations...
                    </div>
                  )}
                  {quizState.questions?.map((q: any, idx: number) => {
                    const studentAns = answers[idx];
                    if (studentAns === q.correctAnswer) return null;
                    const relevantExplanation = aiExplanations.find((l: string) => l.includes(`Q${idx+1}:`)) 
                      || aiExplanations[Math.min(idx, aiExplanations.length - 1)];
                    return (
                      <div key={idx} className={`${isDark ? 'bg-black/30 border-red-500/20' : 'bg-red-50/50 border-red-200'} rounded-2xl p-4 border text-left`}>
                        <p className={`text-sm font-semibold ${isDark ? 'text-slate-200' : 'text-slate-800'} mb-2`}>Q{idx+1}: {q.question}</p>
                        {q.imageUrl && (
                          <div className="mb-2">
                            <img src={q.imageUrl} alt="Question figure" className="max-h-32 rounded-md object-contain border border-slate-700/50" />
                          </div>
                        )}
                        <p className="text-xs text-rose-500 mb-1">Your answer: <span className="font-bold">{studentAns || '—'}</span></p>
                        <p className="text-xs text-emerald-600 dark:text-emerald-400 mb-3">✓ Correct: <span className="font-bold">{q.correctAnswer}</span></p>
                        {relevantExplanation && !isLoadingExplanations && (
                          <p className={`text-xs ${isDark ? 'text-slate-300 bg-indigo-500/10 border-indigo-500/20' : 'text-slate-700 bg-indigo-50 border-indigo-200'} border rounded-xl p-3 leading-relaxed`}>
                            💡 {relevantExplanation.replace(/^\d+\.\s*Q\d+:\s*/, '').replace(/^\d+\.\s*/, '')}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          
          <button
            onClick={() => {
              setHasJoined(false);
              setPin('');
              setQuizState(null);
            }}
            className="w-full py-4 mt-6 rounded-2xl font-bold text-lg transition-all bg-indigo-600 hover:bg-indigo-500 text-white shadow-md"
          >
            Return to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const currentQ = quizState.questions?.[currentQuestionIndex];
  const quizProgressPercent = Math.round(((currentQuestionIndex + 1) / (quizState.questions?.length || 1)) * 100);

  const currentLevel = Math.floor((profileStats?.totalPoints || 0) / 500) + 1;
  const xpInLevel = (profileStats?.totalPoints || 0) % 500;
  const levelProgressPercent = (xpInLevel / 500) * 100;

  return (
    <div className={`fixed top-0 left-0 w-full h-[100dvh] flex flex-col font-sans ${getThemeClasses(profileStats?.activeTheme)}`}>
      {/* Dynamic Background */}
      <div className="absolute inset-0 z-0 pointer-events-none">
         {getThemeBackgroundDecorators(profileStats?.activeTheme)}
      </div>

      {/* STICKY TOP HEADER */}
      <header className="shrink-0 relative z-20 w-full max-w-4xl mx-auto px-4 md:px-8 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-1">
        <div className={`${isDark ? 'bg-white/5 border-white/10 text-white shadow-xl' : 'bg-white/90 border-slate-200 text-slate-900 shadow-md'} backdrop-blur-md rounded-2xl p-3 sm:p-4 border flex flex-col gap-2`}>
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-3 sm:gap-4 min-w-0">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl flex items-center justify-center shadow-lg border border-white/20 transform -rotate-6 shrink-0">
                {avatar ? (
                  <img src={`https://api.navii.dev/avatar/${avatar}.png?color=6366f1`} className="w-7 h-7 sm:w-9 sm:h-9 object-contain drop-shadow-md" alt={avatar} />
                ) : (
                  <span className="text-lg sm:text-xl font-black text-white">{name.charAt(0).toUpperCase()}</span>
                )}
              </div>
              <div className="min-w-0">
                <div className={`${isDark ? 'text-white' : 'text-slate-900'} font-black text-base sm:text-lg tracking-tight flex items-center gap-2 flex-wrap`}>
                  <span className="truncate max-w-[120px] sm:max-w-xs">{profileStats?.name || name}</span>
                  {(profileStats?.currentStreak ?? 0) > 1 && (
                    <span className="text-amber-500 dark:text-amber-400 flex items-center text-xs bg-amber-400/10 px-2 py-0.5 rounded-full border border-amber-400/20 shrink-0">
                      <Flame size={12} className="mr-1"/> {profileStats?.currentStreak}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  {profileStats?.activeTitle && (
                    <span className="text-[10px] font-black uppercase tracking-wider bg-gradient-to-r from-amber-500 to-yellow-600 bg-clip-text text-transparent bg-slate-100 dark:bg-slate-800/80 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700/50 truncate max-w-[90px] sm:max-w-none">
                      {TITLES.find(t => t.id === profileStats.activeTitle)?.name || profileStats.activeTitle}
                    </span>
                  )}
                  <span className="text-[10px] font-black bg-indigo-600 text-white px-1.5 py-0.5 rounded shadow border border-indigo-400">
                    Lvl {currentLevel}
                  </span>
                  <span className={`${isDark ? 'text-indigo-200' : 'text-slate-600'} text-xs font-medium hidden xs:inline`}>{profileStats?.totalPoints || 0} pts</span>
                </div>
              </div>
            </div>
            
            <div className="flex items-center gap-1.5 shrink-0 ml-2">
              <button 
                onClick={toggleMute}
                className={`p-2 sm:px-3 sm:py-2 border text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 ${isMuted ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/30' : (isDark ? 'bg-white/10 text-white border-white/10 hover:bg-white/20' : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200')}`}
                title={isMuted ? "Unmute sound & haptics" : "Mute sound & haptics"}
                aria-label={isMuted ? "Unmute sound" : "Mute sound"}
              >
                {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
              </button>
              <button 
                onClick={handleLeaveQuiz}
                className={`p-2 sm:px-3 sm:py-2 ${isDark ? 'bg-white/10 text-white border-white/10 hover:bg-red-500/20 hover:text-red-300 hover:border-red-500/30' : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-red-50 hover:text-red-600 hover:border-red-200'} text-xs font-bold rounded-xl transition-all border flex items-center justify-center gap-1.5 shrink-0 active:scale-95`}
                title="Leave this quiz"
                aria-label="Leave Quiz"
              >
                <X size={16} />
                <span className="hidden sm:inline">Leave Quiz</span>
              </button>
            </div>
          </div>

          {/* Quiz Question Progress Indicator */}
          {quizState.status === 'active' && quizState.questions?.length ? (
            <div className={`pt-2 border-t ${isDark ? 'border-white/10' : 'border-slate-200'} flex items-center gap-3`}>
              <span className={`${isDark ? 'text-indigo-200 bg-indigo-500/20 border-indigo-500/30' : 'text-indigo-700 bg-indigo-50 border-indigo-200'} font-bold text-xs shrink-0 px-2.5 py-0.5 rounded-full border`}>
                Q {currentQuestionIndex + 1} / {quizState.questions.length}
              </span>
              <div className={`flex-1 h-2 ${isDark ? 'bg-black/40 border-white/10' : 'bg-slate-200 border-slate-300'} rounded-full overflow-hidden border relative`}>
                <div 
                  className="h-full bg-gradient-to-r from-indigo-500 via-purple-500 to-amber-400 transition-all duration-500 ease-out relative"
                  style={{ width: `${quizProgressPercent}%` }}
                >
                  <div className="absolute inset-0 bg-white/20 animate-pulse" />
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </header>

      {/* SCROLLABLE MAIN ACTIVE QUIZ CONTENT AREA */}
      <main className="flex-1 w-full relative z-10 overflow-y-auto scrollbar-hide px-4 md:px-8 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <div className="w-full max-w-4xl mx-auto flex flex-col justify-center min-h-full py-2 space-y-3">
          
          {/* Question Area */}
          {quizState.status === 'active' && currentQ ? (
            <div className="w-full flex flex-col space-y-3 relative shrink-0">
              {/* Session Paused Overlay */}
              {quizState.isPaused && selectedOption === null && (
                <div className={`absolute inset-0 z-50 flex items-center justify-center p-6 ${isDark ? 'bg-[#080a10]/80' : 'bg-white/80'} backdrop-blur-xl animate-fade-in rounded-[2rem]`}>
                  <div className={`text-center ${isDark ? 'bg-white/5 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'} border p-10 rounded-[2rem] shadow-2xl`}>
                    <div className="inline-flex justify-center items-center w-20 h-20 bg-amber-500/20 rounded-full mb-6 relative">
                      <div className="absolute inset-0 bg-amber-500 opacity-20" />
                      <AlertCircle className="w-10 h-10 text-amber-500 relative z-10" />
                    </div>
                    <p className={`text-3xl font-black ${isDark ? 'text-white' : 'text-slate-900'} mb-3 drop-shadow-md tracking-tight`}>Session Paused</p>
                    <p className={`text-lg ${isDark ? 'text-slate-300' : 'text-slate-600'} font-medium`}>Eyes on the teacher!</p>
                  </div>
                </div>
              )}
              
              {/* Locked In Overlay */}
              {quizState.mode === 'teacher-paced' && selectedOption !== null && !quizState.students?.[studentKey]?.completed && (
                <div className={`absolute inset-0 z-50 flex items-center justify-center p-6 ${isDark ? 'bg-[#080a10]/90' : 'bg-white/90'} backdrop-blur-xl animate-fade-in rounded-[2rem]`}>
                  <div className="text-center max-w-sm w-full">
                    <div className="inline-flex justify-center items-center w-24 h-24 bg-emerald-500/20 rounded-full mb-8 relative border-4 border-emerald-500/30">
                       <CheckCircle2 className="w-12 h-12 text-emerald-500" />
                    </div>
                    <p className={`text-3xl font-black ${isDark ? 'text-white' : 'text-slate-900'} mb-4`}>Locked In!</p>
                    <p className={`text-xl ${isDark ? 'text-slate-300' : 'text-slate-600'} font-medium animate-fade-in`} key={waitingMessage}>{waitingMessage}</p>
                    <div className="mt-12 flex justify-center gap-3">
                      <div className="w-3 h-3 rounded-full bg-emerald-500 animate-bounce" style={{ animationDelay: '0ms' }} />
                      <div className="w-3 h-3 rounded-full bg-emerald-500 animate-bounce" style={{ animationDelay: '150ms' }} />
                      <div className="w-3 h-3 rounded-full bg-emerald-500 animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                  </div>
                </div>
              )}
              
              {/* Question Card */}
              <div className={`${isDark ? 'bg-white/10 border-white/20 text-white shadow-[0_8px_32px_0_rgba(0,0,0,0.6)]' : 'bg-white border-slate-200 text-slate-900 shadow-xl'} backdrop-blur-3xl rounded-2xl sm:rounded-[2rem] p-4 sm:p-7 md:p-8 border relative overflow-hidden group shrink-0`}>
                <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700" />
              
                {/* Floating Points Animation */}
                {showPointsAnim && pointsEarned !== null && (
                  <div className="absolute inset-0 pointer-events-none z-50 flex items-center justify-center overflow-visible">
                     <div className="text-6xl md:text-8xl font-black text-amber-500 dark:text-amber-400 animate-float-up" style={{ textShadow: '0 4px 12px rgba(251,191,36,0.5)' }}>
                       +{pointsEarned}
                     </div>
                  </div>
                )}

                {quizState?.subject && (
                   <div className={`mb-2 inline-flex items-center gap-2 px-3 py-0.5 rounded-full ${isDark ? 'bg-indigo-500/30 text-indigo-200 border-indigo-500/30' : 'bg-indigo-100 text-indigo-800 border-indigo-200'} text-xs font-bold uppercase tracking-wider backdrop-blur-sm border`}>
                      <span>{getSubjectIcon(quizState.subject)}</span>
                      {quizState.subject}
                   </div>
                )}
                <h2 className={`text-lg sm:text-2xl md:text-3xl font-black leading-snug relative z-10 ${isDark ? 'text-white' : 'text-slate-900'} tracking-tight`}>
                  {getQuestionText(currentQ)}
                </h2>
                {currentQ?.imageUrl && (
                  <div className="mt-3 flex justify-center relative z-10">
                    <div 
                      className="relative cursor-pointer group/image"
                      onClick={() => setExpandedImage(currentQ.imageUrl || null)}
                    >
                      <img src={currentQ.imageUrl} alt="Question figure" className="max-h-28 sm:max-h-64 rounded-xl object-contain shadow-lg border border-slate-300 dark:border-slate-700/50 transition-transform group-hover/image:scale-[1.02]" />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/image:opacity-100 flex items-center justify-center rounded-xl transition-opacity">
                        <div className="bg-black/60 text-white px-3 py-1.5 rounded-lg backdrop-blur-sm font-bold text-sm flex items-center gap-2">
                          <ImageIcon size={16} />
                          Tap to expand
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Options Grid */}
              <div className={`grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-4 w-full shrink-0 pt-1 ${selectedOption !== null ? 'pb-24 sm:pb-2' : 'pb-2'}`}>
              {currentQ?.options?.map((opt, i) => {
                const isSelected = selectedOption === opt;
                const letter = String.fromCharCode(65 + i);
                
                const baseColors = isDark ? [
                  { border: 'border-rose-500/50', hoverBorder: 'hover:border-rose-400', bg: 'bg-rose-500/10', hoverBg: 'hover:bg-rose-500/20', shadow: 'hover:shadow-[0_0_30px_rgba(244,63,94,0.4)]', text: 'text-rose-200', letterBg: 'bg-rose-500/20', letterText: 'text-rose-100', letterBorder: 'border-rose-500/30' },
                  { border: 'border-indigo-500/50', hoverBorder: 'hover:border-indigo-400', bg: 'bg-indigo-500/10', hoverBg: 'hover:bg-indigo-500/20', shadow: 'hover:shadow-[0_0_30px_rgba(99,102,241,0.4)]', text: 'text-indigo-200', letterBg: 'bg-indigo-500/20', letterText: 'text-indigo-100', letterBorder: 'border-indigo-500/30' },
                  { border: 'border-amber-500/50', hoverBorder: 'hover:border-amber-400', bg: 'bg-amber-500/10', hoverBg: 'hover:bg-amber-500/20', shadow: 'hover:shadow-[0_0_30px_rgba(245,158,11,0.4)]', text: 'text-amber-200', letterBg: 'bg-amber-500/20', letterText: 'text-amber-100', letterBorder: 'border-amber-500/30' },
                  { border: 'border-emerald-500/50', hoverBorder: 'hover:border-emerald-400', bg: 'bg-emerald-500/10', hoverBg: 'hover:bg-emerald-500/20', shadow: 'hover:shadow-[0_0_30px_rgba(16,185,129,0.4)]', text: 'text-emerald-200', letterBg: 'bg-emerald-500/20', letterText: 'text-emerald-100', letterBorder: 'border-emerald-500/30' }
                ] : [
                  { border: 'border-rose-200', hoverBorder: 'hover:border-rose-400', bg: 'bg-white', hoverBg: 'hover:bg-rose-50/70', shadow: 'shadow-sm hover:shadow-md', text: 'text-slate-900', letterBg: 'bg-rose-100', letterText: 'text-rose-700', letterBorder: 'border-rose-300' },
                  { border: 'border-indigo-200', hoverBorder: 'hover:border-indigo-400', bg: 'bg-white', hoverBg: 'hover:bg-indigo-50/70', shadow: 'shadow-sm hover:shadow-md', text: 'text-slate-900', letterBg: 'bg-indigo-100', letterText: 'text-indigo-700', letterBorder: 'border-indigo-300' },
                  { border: 'border-amber-200', hoverBorder: 'hover:border-amber-400', bg: 'bg-white', hoverBg: 'hover:bg-amber-50/70', shadow: 'shadow-sm hover:shadow-md', text: 'text-slate-900', letterBg: 'bg-amber-100', letterText: 'text-amber-800', letterBorder: 'border-amber-300' },
                  { border: 'border-emerald-200', hoverBorder: 'hover:border-emerald-400', bg: 'bg-white', hoverBg: 'hover:bg-emerald-50/70', shadow: 'shadow-sm hover:shadow-md', text: 'text-slate-900', letterBg: 'bg-emerald-100', letterText: 'text-emerald-700', letterBorder: 'border-emerald-300' }
                ];
                const theme = baseColors[i % baseColors.length];
                
                let btnClass = `${theme.bg} ${theme.border} ${theme.hoverBorder} ${theme.hoverBg} ${theme.shadow} ${theme.text} hover:scale-[1.02]`;
                let letterClass = `${theme.letterBg} ${theme.letterText} ${theme.letterBorder}`;
                
                if (isSelected) {
                  if (isAnswerCorrect === true) {
                    btnClass = 'bg-emerald-500 text-white border-emerald-400 scale-[1.05] shadow-[0_0_40px_rgba(16,185,129,0.5)] z-10';
                    letterClass = 'bg-emerald-600 text-white border-emerald-400';
                  } else if (isAnswerCorrect === false) {
                    btnClass = 'bg-rose-500 text-white border-rose-400 scale-[0.98] shadow-[0_0_40px_rgba(244,63,94,0.5)] z-10';
                    letterClass = 'bg-rose-600 text-white border-rose-400';
                  } else {
                    btnClass = isDark ? 'bg-white/20 border-white/50 text-white scale-[1.02] shadow-[0_0_30px_rgba(255,255,255,0.3)] z-10' : 'bg-indigo-50 border-indigo-500 text-indigo-950 scale-[1.02] shadow-md z-10';
                    letterClass = isDark ? 'bg-white/30 text-white border-white/50' : 'bg-indigo-600 text-white border-indigo-600';
                  }
                } else if (selectedOption !== null) {
                  if (opt === currentQ.correctAnswer && isAnswerCorrect === false) {
                    btnClass = isDark ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-200 opacity-80' : 'bg-emerald-50 border-emerald-400 text-emerald-800 opacity-90';
                    letterClass = isDark ? 'bg-emerald-500/30 text-emerald-200 border-emerald-500/50' : 'bg-emerald-200 text-emerald-800 border-emerald-300';
                  } else {
                    btnClass = isDark ? 'bg-white/5 border-white/10 text-white/40 opacity-50 scale-[0.98]' : 'bg-slate-50 border-slate-200 text-slate-400 opacity-50 scale-[0.98]';
                    letterClass = isDark ? 'bg-white/10 text-white/50 border-white/10' : 'bg-slate-100 text-slate-400 border-slate-200';
                  }
                }

                return (
                  <button
                    key={i}
                    onClick={() => {
                      if (selectedOption === null) {
                        handleSelectAnswer(opt);
                      } else {
                        // Already answered: tapping again or tapping any option advances immediately
                        handleNextQuestion();
                      }
                    }}
                    disabled={quizState.isPaused}
                    className={`relative p-4 sm:p-5 rounded-2xl border-2 text-left transition-all duration-300 ease-out group cursor-pointer ${btnClass}`}
                  >
                    <div className="flex items-start gap-3 sm:gap-4">
                      <div className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl border flex items-center justify-center font-black text-base sm:text-lg shadow-inner transition-colors shrink-0 ${letterClass}`}>
                        {letter}
                      </div>
                      <span className="font-bold text-base sm:text-lg md:text-xl leading-tight pt-1">{opt}</span>
                    </div>

                    <div className="relative z-10 flex-shrink-0 ml-4">
                      {isSelected && isAnswerCorrect === true && (
                        <div className="bg-emerald-500 text-white p-2 rounded-full shadow-[0_0_15px_rgba(16,185,129,0.5)] animate-bounce-short">
                          <CheckCircle2 size={28} strokeWidth={3} />
                        </div>
                      )}
                      {isSelected && isAnswerCorrect === false && (
                        <div className="bg-rose-500 text-white p-2 rounded-full shadow-[0_0_15px_rgba(244,63,94,0.5)] animate-shake">
                          <XCircle size={28} strokeWidth={3} />
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Student-Paced Question Advancement Action */}
            {quizState?.mode === 'student-paced' && selectedOption !== null && (
              <>
                {/* Floating sticky bottom bar for mobile screens so Next is ALWAYS reachable and never pushed off-screen */}
                <div className="fixed bottom-4 inset-x-4 z-50 max-w-md mx-auto sm:hidden animate-fade-in shadow-2xl">
                  <button
                    type="button"
                    onClick={() => handleNextQuestion()}
                    className="w-full py-4 px-5 bg-gradient-to-r from-emerald-500 via-indigo-600 to-purple-600 active:scale-95 text-white font-black text-base rounded-2xl shadow-2xl shadow-indigo-950/80 flex items-center justify-between border-2 border-white/30 cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-300 animate-ping" />
                      <span className="text-base font-black">
                        {currentQuestionIndex < quizState.questions.length - 1
                          ? 'Next Question'
                          : 'Finish Quiz 🎉'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs bg-white/20 px-3 py-1.5 rounded-xl font-bold backdrop-blur-sm">
                      <span>Tap to advance</span>
                      <ArrowRight className="w-4 h-4" />
                    </div>
                  </button>
                </div>

                {/* Desktop standard flow button */}
                <div className="mt-4 pb-4 hidden sm:flex flex-col items-center justify-center animate-fade-in w-full max-w-md mx-auto">
                  <button
                    type="button"
                    onClick={() => handleNextQuestion()}
                    className="w-full py-4 px-6 bg-gradient-to-r from-indigo-600 via-indigo-500 to-purple-600 hover:from-indigo-500 hover:to-purple-500 active:scale-95 text-white font-black text-lg sm:text-xl rounded-2xl shadow-xl shadow-indigo-500/30 flex items-center justify-center gap-3 transition-all duration-200 border border-white/20 cursor-pointer"
                  >
                    <span>
                      {currentQuestionIndex < quizState.questions.length - 1
                        ? 'Next Question'
                        : 'Finish Quiz & View Results 🎉'}
                    </span>
                    <ArrowRight className="w-5 h-5 sm:w-6 sm:h-6 transition-transform group-hover:translate-x-1" />
                  </button>
                  <div className="flex items-center gap-2 mt-2.5 text-xs sm:text-sm font-semibold text-slate-400">
                    <span className="w-2 h-2 rounded-full bg-indigo-500 animate-ping inline-block" />
                    <span>Advancing automatically... or tap above</span>
                  </div>
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center flex-col text-center px-4 mb-[80px]">
            <div className="relative">
              <div className="absolute inset-0 bg-indigo-500 blur-3xl opacity-20 animate-pulse" />
              <Loader2 className="w-16 h-16 text-indigo-500 animate-spin relative z-10" />
            </div>
            <h2 className={`text-4xl font-black ${isDark ? 'text-white' : 'text-slate-900'} mt-8 mb-4 tracking-tight drop-shadow-md`}>Teacher is reviewing...</h2>
            <p className={`text-xl ${isDark ? 'text-indigo-200' : 'text-indigo-600'} font-medium`}>Get ready for the next challenge!</p>
          </div>
        )}
        </div>
      </main>

        {unlockedBadges.length > 0 && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[100] flex items-center justify-center p-4 animate-fade-in">
            <div className={`${isDark ? 'bg-[#111422] border-[#2a3154]' : 'bg-white border-amber-300'} border rounded-[2rem] p-8 max-w-sm w-full text-center relative overflow-hidden shadow-2xl animate-slide-up`}>
              <div className="absolute inset-0 bg-gradient-to-b from-amber-500/20 to-transparent pointer-events-none" />
              <div className="relative z-10">
                <h2 className={`text-3xl font-black ${isDark ? 'text-white' : 'text-slate-900'} mb-2`}>Badge Unlocked!</h2>
                <p className={`${isDark ? 'text-slate-400' : 'text-slate-600'} mb-8 font-medium`}>You earned a new achievement!</p>
                <div className="flex justify-center mb-8 relative">
                  <div className="absolute inset-0 bg-amber-500 blur-3xl opacity-20 animate-pulse" />
                  <div className="w-24 h-24 bg-amber-500/10 rounded-full flex items-center justify-center border-2 border-amber-500/50 shadow-[0_0_30px_rgba(245,158,11,0.3)] animate-bounce-short relative z-10">
                    <div className="drop-shadow-lg flex items-center justify-center">
                      {renderBadgeIcon(unlockedBadges[0].icon, "w-16 h-16")}
                    </div>
                  </div>
                </div>
                <h3 className="text-2xl font-black text-amber-500 dark:text-amber-400 mb-2 tracking-tight">{unlockedBadges[0].name}</h3>
                <p className={`${isDark ? 'text-slate-300' : 'text-slate-600'} mb-8 font-medium`}>{unlockedBadges[0].description}</p>
                <button
                  onClick={() => setUnlockedBadges(prev => prev.slice(1))}
                  className="w-full bg-amber-500 hover:bg-amber-400 text-white dark:text-[#0f172a] font-black text-lg py-4 rounded-2xl transition-colors shadow-lg hover:shadow-amber-500/20"
                >
                  {unlockedBadges.length > 1 ? 'Next Badge!' : 'Awesome!'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Item Unlocked Modal */}
        {unlockedItem && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[100] flex items-center justify-center p-4 animate-fade-in">
            <div className={`${isDark ? 'bg-[#1a1c23] border-indigo-500/30' : 'bg-white border-indigo-200'} border rounded-[2rem] p-8 max-w-sm w-full text-center relative overflow-hidden shadow-2xl animate-scale-in`}>
              <div className="absolute inset-0 bg-gradient-to-b from-indigo-500/20 to-transparent pointer-events-none" />
              <div className="relative z-10">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-indigo-500/20 text-indigo-500 mb-4 animate-bounce">
                  <Sparkles size={32} />
                </div>
                <h2 className={`text-3xl font-black ${isDark ? 'text-white' : 'text-slate-900'} mb-2`}>Item Unlocked!</h2>
                <p className={`${isDark ? 'text-indigo-200' : 'text-indigo-600'} mb-8 font-medium`}>You got a new {unlockedItem.type}!</p>
                
                <div className="flex justify-center mb-8 relative">
                  <div className="absolute inset-0 bg-indigo-500 blur-3xl opacity-20 animate-pulse" />
                  <div className={`w-32 h-32 ${isDark ? 'bg-indigo-500/10' : 'bg-indigo-50'} rounded-[2rem] flex items-center justify-center border-2 border-indigo-500/50 shadow-[0_0_30px_rgba(99,102,241,0.3)] animate-float relative z-10 p-4`}>
                    {unlockedItem.type === 'avatar' && (
                      <img src={`https://api.navii.dev/avatar/${unlockedItem.id}.png?color=6366f1`} alt={unlockedItem.id} className="w-full h-full object-contain drop-shadow-xl" />
                    )}
                    {unlockedItem.type === 'theme' && (
                      <div className="w-full h-full rounded-xl bg-gradient-to-br from-indigo-500 to-purple-500" />
                    )}
                    {unlockedItem.type === 'title' && (
                      <span className="text-lg font-black uppercase tracking-wider bg-gradient-to-r from-amber-500 to-yellow-600 bg-clip-text text-transparent">{unlockedItem.name}</span>
                    )}
                  </div>
                </div>
                
                <h3 className={`text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'} mb-8 tracking-tight capitalize`}>{unlockedItem.name}</h3>
                
                <button
                  onClick={() => setUnlockedItem(null)}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-black text-lg py-4 rounded-2xl transition-all shadow-md active:scale-95"
                >
                  Awesome!
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Achievement Details & Progress Modal */}
        {selectedAchievement && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[100] flex items-center justify-center p-4 animate-fade-in" onClick={() => setSelectedAchievement(null)}>
            <div className={`${isDark ? 'bg-[#14182e] border-amber-500/40' : 'bg-white border-amber-300'} border rounded-[2.5rem] p-6 sm:p-8 max-w-sm w-full text-center relative overflow-hidden shadow-2xl animate-scale-in`} onClick={e => e.stopPropagation()}>
              <button 
                onClick={() => setSelectedAchievement(null)}
                className={`absolute top-4 right-4 p-2 ${isDark ? 'bg-white/10 hover:bg-white/20 text-slate-300' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'} rounded-full transition-colors`}
              >
                <X size={18} />
              </button>

              {/* Background Ambient Glow */}
              <div className="absolute inset-0 bg-gradient-to-b from-amber-500/15 via-transparent to-transparent pointer-events-none" />

              <div className="relative z-10 space-y-4">
                <div className="inline-flex items-center justify-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[10px] font-black uppercase tracking-widest border border-amber-500/30">
                  <Award size={13} /> {selectedAchievement.rarity} Achievement
                </div>

                {/* Big Badge Icon */}
                <div className="flex justify-center my-2 relative">
                  <div className={`w-24 h-24 ${isDark ? 'bg-gradient-to-b from-[#1c2242] to-[#0e1122]' : 'bg-amber-50'} rounded-3xl flex items-center justify-center border-2 border-amber-500/50 shadow-[0_0_30px_rgba(245,158,11,0.2)] relative z-10 animate-float`}>
                    {renderBadgeIcon(selectedAchievement.icon, "w-12 h-12")}
                  </div>
                </div>

                <div>
                  <h3 className={`text-xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>{selectedAchievement.name}</h3>
                  <p className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-600'} font-medium mt-1 leading-relaxed`}>{selectedAchievement.description}</p>
                </div>

                {/* Status Indicator */}
                {(() => {
                  const earnedBadge = profileStats?.badges?.find(b => b.id === selectedAchievement.id);
                  const isUnlocked = !!earnedBadge;
                  return (
                    <div className={`${isDark ? 'bg-[#0a0d1b] border-white/10' : 'bg-slate-50 border-slate-200'} border rounded-2xl p-3 text-left space-y-2`}>
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className={`${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Unlock Status</span>
                        <span className={isUnlocked ? "text-emerald-600 dark:text-emerald-400 font-mono" : (isDark ? "text-slate-500 font-mono" : "text-slate-400 font-mono")}>
                          {isUnlocked ? "Unlocked ✓" : "Locked 🔒"}
                        </span>
                      </div>

                      {earnedBadge && earnedBadge.earnedAt && (
                        <p className={`text-[10px] ${isDark ? 'text-slate-400 border-white/5' : 'text-slate-500 border-slate-200'} font-medium border-t pt-2`}>
                          🏆 Earned on {new Date(earnedBadge.earnedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                        </p>
                      )}
                    </div>
                  );
                })()}

                <button
                  onClick={() => setSelectedAchievement(null)}
                  className="w-full bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white font-black text-sm py-3.5 rounded-xl transition-all shadow-md active:scale-95"
                >
                  Close Showcase
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Forgot Password Guidance Modal */}
        {showForgotModal && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[100] flex items-center justify-center p-4 animate-fade-in" onClick={() => setShowForgotModal(false)}>
            <div className={`${isDark ? 'bg-[#14182e] border-emerald-500/40' : 'bg-white border-emerald-300'} border rounded-[2.5rem] p-6 sm:p-8 max-w-sm w-full text-center relative overflow-hidden shadow-2xl animate-scale-in`} onClick={e => e.stopPropagation()}>
              <button 
                onClick={() => setShowForgotModal(false)}
                className={`absolute top-4 right-4 p-2 ${isDark ? 'bg-white/10 hover:bg-white/20 text-slate-300' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'} rounded-full transition-colors`}
              >
                <X size={18} />
              </button>

              <div className={`w-16 h-16 rounded-2xl ${isDark ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' : 'bg-emerald-100 text-emerald-700 border-emerald-200'} flex items-center justify-center mx-auto mb-4 border`}>
                <Lightbulb size={32} />
              </div>

              <h3 className={`text-xl font-black ${isDark ? 'text-white' : 'text-slate-900'} mb-2`}>Forgot Your Password?</h3>
              <p className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-600'} font-medium leading-relaxed mb-6`}>
                Don't worry! Student accounts are managed directly by your teacher. Please ask your teacher to reset your password or look up your username in their <strong className="text-emerald-600 dark:text-emerald-300">Teacher Class Analytics Portal</strong>!
              </p>

              <button
                onClick={() => setShowForgotModal(false)}
                className="w-full bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-black text-sm py-3 rounded-xl transition-all shadow-md active:scale-95"
              >
                Got It, Thanks!
              </button>
            </div>
          </div>
        )}

        {/* Full Screen Image Modal */}
        <AnimatePresence>
          {expandedImage && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-2xl p-4 sm:p-8"
              onClick={() => setExpandedImage(null)}
            >
              <button 
                className="absolute top-6 right-6 p-3 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors border border-white/20"
                onClick={(e: React.MouseEvent) => { e.stopPropagation(); setExpandedImage(null); }}
              >
                <X size={24} />
              </button>
              <motion.img 
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                transition={{ type: "spring", damping: 25, stiffness: 300 }}
                src={expandedImage} 
                alt="Expanded view" 
                className="max-w-full max-h-full object-contain rounded-2xl shadow-2xl border border-white/10"
                onClick={(e: React.MouseEvent) => e.stopPropagation()}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* GIFT CLAIMED VOUCHER TICKET MODAL */}
        {claimedVoucher && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
            <div className={`${isDark ? 'bg-[#14182e] border-emerald-400/50' : 'bg-white border-emerald-300'} border-2 rounded-[2.5rem] p-6 sm:p-8 max-w-md w-full text-center relative overflow-hidden shadow-2xl`}>
              <button 
                onClick={() => setClaimedVoucher(null)}
                className={`absolute top-4 right-4 p-2 ${isDark ? 'bg-white/10 hover:bg-white/20 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'} rounded-full transition-colors`}
              >
                <X size={18} />
              </button>

              <div className="text-6xl mb-3 animate-bounce-short">
                {claimedVoucher.icon}
              </div>

              <span className={`text-[10px] font-black uppercase tracking-widest ${isDark ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30' : 'bg-emerald-100 text-emerald-800 border-emerald-300'} px-3 py-1 rounded-full border`}>
                Reward Voucher Issued!
              </span>

              <h2 className={`text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'} mt-3 mb-1`}>{claimedVoucher.title}</h2>
              <p className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-600'} font-medium mb-4`}>{claimedVoucher.desc}</p>

              <div className={`${isDark ? 'bg-[#0e1122] border-indigo-500/40' : 'bg-indigo-50/70 border-indigo-200'} border rounded-2xl p-4 my-4`}>
                <span className={`text-[10px] font-extrabold uppercase tracking-widest ${isDark ? 'text-indigo-300' : 'text-indigo-700'}`}>Voucher Claim Code</span>
                <div className={`text-3xl font-black tracking-widest ${isDark ? 'text-yellow-300' : 'text-amber-600'} font-mono mt-1 select-all`}>
                  {claimedVoucher.code}
                </div>
                <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'} mt-2 font-medium`}>Show this claim code to your teacher or parent to redeem!</p>
              </div>

              <div className="flex items-center gap-3 mt-6">
                <button
                  onClick={() => handlePrintVoucher(claimedVoucher)}
                  className="flex-1 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-sm transition-all shadow-lg flex items-center justify-center gap-2"
                >
                  <Printer size={16} />
                  <span>Print Ticket</span>
                </button>
                <button
                  onClick={() => setClaimedVoucher(null)}
                  className={`flex-1 py-3.5 rounded-2xl ${isDark ? 'bg-white/10 hover:bg-white/20 text-white border-white/15' : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200'} font-extrabold text-sm transition-all border`}
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MY CLAIMED TICKETS VAULT MODAL */}
        {showVaultModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
            <div className={`${isDark ? 'bg-[#14182e] border-indigo-500/50' : 'bg-white border-indigo-200'} border-2 rounded-[2.5rem] p-6 sm:p-8 max-w-2xl w-full relative overflow-hidden shadow-2xl max-h-[85vh] flex flex-col`}>
              <div className={`flex items-center justify-between border-b ${isDark ? 'border-indigo-500/20' : 'border-slate-200'} pb-4 mb-4`}>
                <div className="flex items-center gap-3">
                  <div className={`p-3 ${isDark ? 'bg-indigo-500/20 text-indigo-400 border-indigo-500/30' : 'bg-indigo-100 text-indigo-700 border-indigo-200'} rounded-2xl border`}>
                    <Award size={24} />
                  </div>
                  <div>
                    <h2 className={`text-xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>My Claimed Reward Tickets</h2>
                    <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'} font-medium`}>Show these voucher claim codes to your teacher or parent!</p>
                  </div>
                </div>
                <button 
                  onClick={() => setShowVaultModal(false)}
                  className={`p-2 ${isDark ? 'bg-white/10 hover:bg-white/20 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'} rounded-full transition-colors`}
                >
                  <X size={18} />
                </button>
              </div>

              <div className="overflow-y-auto flex-1 pr-1 space-y-4">
                {((profileStats as any)?.claimedGifts || []).length === 0 ? (
                  <div className={`text-center py-12 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    <div className="text-5xl mb-3">🎟️</div>
                    <h3 className={`text-lg font-bold ${isDark ? 'text-white' : 'text-slate-900'} mb-1`}>No Claimed Gift Tickets Yet</h3>
                    <p className="text-xs max-w-xs mx-auto">Earn points, maintain streaks, and score 100% on quizzes to claim your first reward pass!</p>
                  </div>
                ) : (
                  ((profileStats as any)?.claimedGifts || []).map((voucher: any, idx: number) => (
                    <div key={idx} className={`${isDark ? 'bg-[#0e1122] border-indigo-500/30' : 'bg-slate-50 border-slate-200'} border rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4`}>
                      <div className="flex items-center gap-4">
                        <div className={`text-4xl p-3 ${isDark ? 'bg-indigo-500/10 border-indigo-500/20' : 'bg-white border-slate-200 shadow-sm'} rounded-2xl border shrink-0`}>
                          {voucher.icon || '🎟️'}
                        </div>
                        <div>
                          <h4 className={`text-base font-extrabold ${isDark ? 'text-white' : 'text-slate-900'}`}>{voucher.title}</h4>
                          <div className={`text-xs ${isDark ? 'text-indigo-300' : 'text-indigo-700'} font-mono font-bold mt-0.5`}>
                            CODE: <span className={`${isDark ? 'text-yellow-300' : 'text-amber-600'} select-all tracking-wider font-extrabold`}>{voucher.code}</span>
                          </div>
                          <div className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-500'} mt-1 font-medium`}>
                            Claimed on {new Date(voucher.claimedAt).toLocaleDateString()}
                          </div>
                        </div>
                      </div>

                      <button
                        onClick={() => handlePrintVoucher(voucher)}
                        className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md flex items-center justify-center gap-2 transition-all shrink-0"
                      >
                        <Printer size={14} />
                        <span>Print Ticket</span>
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className={`pt-4 border-t ${isDark ? 'border-indigo-500/20' : 'border-slate-200'} mt-4 text-center`}>
                <button
                  onClick={() => setShowVaultModal(false)}
                  className={`px-6 py-2.5 rounded-xl ${isDark ? 'bg-white/10 hover:bg-white/20 text-white border-white/15' : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'} font-bold text-xs transition-all border`}
                >
                  Close Vault
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
};

export const StudentPortal: React.FC = () => (
  <StudentPortalErrorBoundary>
    <StudentPortalContent />
  </StudentPortalErrorBoundary>
);
