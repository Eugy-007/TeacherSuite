import React, { useState, useEffect } from 'react';
import { db } from '../services/firebase';
import { doc, getDoc, setDoc, onSnapshot, updateDoc, deleteDoc, deleteField, collection, addDoc, FieldPath, writeBatch, getDocs } from 'firebase/firestore';
import { ActiveQuiz, StudentProgress, StudentProfileDoc } from '../types';
import { Trophy, Users, CheckCircle2, Copy, Play, Square, X, Flame, AlertCircle, ArrowLeft, ChevronRight, MessageCircle, Share2, Activity, Zap, Target, RotateCcw, TrendingUp, Sparkles, MessageSquare, RefreshCw, Maximize2, Minimize2, CalendarPlus, AlertTriangle } from 'lucide-react';
import confetti from 'canvas-confetti';
import { motion, AnimatePresence } from 'motion/react';
import { ThemeColors } from '../themes';
import { useDialog } from './GlobalDialogContext';
import { useToast } from './GlobalToastContext';
import { ExtendAssignmentModal } from './ExtendAssignmentModal';

const AvatarDisplay = ({ avatar, className = "w-12 h-12" }: { avatar?: string, className?: string }) => {
  if (!avatar) return <div className="text-3xl">👤</div>;
  if (/\p{Extended_Pictographic}/u.test(avatar)) {
    return <div className="text-3xl">{avatar}</div>;
  }
  return <img src={`https://api.navii.dev/avatar/${avatar}?size=128&tileBg=auto`} alt="Avatar" className={`${className} rounded-full object-cover shadow-md border-2 border-white/10 bg-white/5`} />;
};

let audioCtx: AudioContext | null = null;

const playPopSound = () => {
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(400, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(800, audioCtx.currentTime + 0.1);
    
    gain.gain.setValueAtTime(0, audioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(0.1, audioCtx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.1);
    
    osc.start(audioCtx.currentTime);
    osc.stop(audioCtx.currentTime + 0.1);
  } catch(e) {}
};

interface LiveQuizDashboardProps {
  isDark?: boolean;
  pin: string;
  theme: ThemeColors;
  onClose: () => void;
  onSaveQuizResult?: (result: ActiveQuiz) => void;
}

export const LiveQuizDashboard: React.FC<LiveQuizDashboardProps> = ({ pin, theme, isDark, onClose, onSaveQuizResult }) => {
  const { confirm } = useDialog();
  const [quizState, setQuizState] = useState<ActiveQuiz | null>(null);
  const [copied, setCopied] = useState(false);
  const [showStandings, setShowStandings] = useState(false);
  const [isProjectorMode, setIsProjectorMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [retakeTarget, setRetakeTarget] = useState<{ studentKey: string; student: StudentProgress } | null>(null);
  const [retakeNoteInput, setRetakeNoteInput] = useState<string>('');
  const [showBulkRetakeModal, setShowBulkRetakeModal] = useState<boolean>(false);
  const [bulkCutoffPercent, setBulkCutoffPercent] = useState<number>(50);
  const [bulkRetakeNoteInput, setBulkRetakeNoteInput] = useState<string>('Review the lesson material and try your best on this retake!');
  const [isProcessingRetakes, setIsProcessingRetakes] = useState<boolean>(false);
  const [showExtendModal, setShowExtendModal] = useState<boolean>(false);
  const { showSuccess, showError } = useToast();

  const [reactions, setReactions] = useState<{id: string, emoji: string, left: number, rotation: number}[]>([]);
  const previousStudentReactions = React.useRef<Record<string, number>>({});
  const subcollectionStudents = React.useRef<Record<string, StudentProgress>>({});
  const lastJoinSound = React.useRef(0);
  const initialLoadComplete = React.useRef(false);
  const latestJoinerTimer = React.useRef<any>(null);
  const [latestJoiner, setLatestJoiner] = useState<{name: string, id: number} | null>(null);
  const removedStudentKeysRef = React.useRef<Set<string>>(new Set());

  // Format any raw email addresses gracefully into clean display names for public classroom view
  const sanitizeStudentDisplayName = (identifier?: string): string => {
    if (!identifier) return 'Guest Learner';
    if (!identifier.includes('@')) return identifier;

    const rawUser = identifier.split('@')[0];
    const parts = rawUser.split(/[._-]/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0].charAt(0).toUpperCase()}. ${parts.slice(1).map(p => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()).join(' ')}`;
    }
    
    // E.g. "bmagyingo" -> "B. Magyingo"
    if (rawUser.length >= 4 && /^[a-z]+$/i.test(rawUser)) {
      const initial = rawUser.charAt(0).toUpperCase();
      const surname = rawUser.slice(1);
      return `${initial}. ${surname.charAt(0).toUpperCase() + surname.slice(1).toLowerCase()}`;
    }

    return rawUser.charAt(0).toUpperCase() + rawUser.slice(1);
  };

  const getStudentDisplay = (student: any): string => {
    if (!student) return 'Student';
    if (student.realName && !student.realName.includes('@') && student.name && !student.name.includes('@') && student.realName !== student.name) {
      return `${student.realName} (${student.name})`;
    }
    if (student.realName && !student.realName.includes('@')) {
      return student.realName;
    }
    if (student.name && !student.name.includes('@')) {
      return student.name;
    }
    if (student.displayName && !student.displayName.includes('@')) {
      return student.displayName;
    }
    return sanitizeStudentDisplayName(student.realName || student.name || student.displayName || student.studentKey);
  };

  const studentsList = React.useMemo(() => {
    if (!quizState?.students) return [];
    return Object.entries(quizState.students)
      .map(([key, val]: [string, any]) => {
        if (!val) return null;
        const displayName = val.realName || val.name || val.displayName || val.studentName || key;
        return {
          ...val,
          studentKey: key,
          name: val.name || displayName,
          displayName: displayName
        };
      })
      .filter((s): s is any => Boolean(s) && Boolean(s.displayName || s.name || s.studentKey) && !removedStudentKeysRef.current.has(s.studentKey));
  }, [quizState?.students]);

  // Strict leaderboard sorting descending by score, tie-broken by totalPoints and completion timestamp
  const sortedStudents = React.useMemo(() => {
    return [...studentsList].sort((a, b) => {
      const scoreA = typeof a.score === 'number' ? a.score : 0;
      const scoreB = typeof b.score === 'number' ? b.score : 0;
      if (scoreB !== scoreA) {
        return scoreB - scoreA;
      }
      const pointsA = typeof a.totalPoints === 'number' ? a.totalPoints : 0;
      const pointsB = typeof b.totalPoints === 'number' ? b.totalPoints : 0;
      if (pointsB !== pointsA) {
        return pointsB - pointsA;
      }
      return (a.completedAt || 0) - (b.completedAt || 0);
    });
  }, [studentsList]);

  useEffect(() => {
    const unsubQuiz = onSnapshot(doc(db, 'active_quizzes', pin), (docSnap) => {
      if (docSnap.exists()) {
        setQuizState(prev => {
          const data = docSnap.data() as ActiveQuiz;
          return { ...data, students: { ...(data.students || {}), ...subcollectionStudents.current } };
        });
        setError(null);
      } else {
        setError('Quiz session not found or has been deleted.');
        setQuizState(null);
      }
      setLoading(false);
    }, (err) => {
      setError(err.message);
      setLoading(false);
    });

    const unsubStudents = onSnapshot(collection(db, 'active_quizzes', pin, 'students'), (snap) => {
      let hasChanges = false;
      snap.docChanges().forEach(change => {
        hasChanges = true;
        if (change.type === 'removed') {
          delete subcollectionStudents.current[change.doc.id];
          removedStudentKeysRef.current.add(change.doc.id);
        } else {
          const newStudentData = change.doc.data() as any;
          if (change.type === 'added' && initialLoadComplete.current) {
            const joinerName = getStudentDisplay(newStudentData);
            setLatestJoiner({ name: joinerName, id: Date.now() });
            const now = Date.now();
            if (now - lastJoinSound.current > 1000) {
              playPopSound();
              lastJoinSound.current = now;
            }
          }
          subcollectionStudents.current[change.doc.id] = newStudentData;
        }
      });
      
      setQuizState(prev => {
        if (!prev) return prev;
        const newStudents = { ...(prev.students || {}), ...subcollectionStudents.current };
        for (const key of removedStudentKeysRef.current) {
          delete newStudents[key];
        }
        return { ...prev, students: newStudents };
      });
      initialLoadComplete.current = true;
    });

    return () => {
      unsubQuiz();
      unsubStudents();
    };
  }, [pin]);

  useEffect(() => {
    if (!quizState?.students) return;
    const newReactions: {id: string, emoji: string, left: number, rotation: number}[] = [];
    Object.entries(quizState.students).forEach(([name, data]) => {
      if (data.reactionTs && data.reaction && data.reactionTs !== previousStudentReactions.current[name]) {
        previousStudentReactions.current[name] = data.reactionTs;
        newReactions.push({
          id: `${name}-${data.reactionTs}`,
          emoji: data.reaction,
          left: 5 + Math.random() * 90, // random position across screen
          rotation: Math.random() * 40 - 20
        });
      }
    });

    if (newReactions.length > 0) {
      setReactions(prev => [...prev, ...newReactions]);
      setTimeout(() => {
        setReactions(prev => prev.filter(r => !newReactions.find(nr => nr.id === r.id)));
      }, 2500);
    }
  }, [quizState?.students]);

  useEffect(() => {
    if (quizState?.status === 'completed') {
      confetti({ particleCount: 200, spread: 100, origin: { y: 0.5 } });
    }
  }, [quizState?.status]);

  useEffect(() => {
    if (latestJoiner) {
      const timer = setTimeout(() => {
        setLatestJoiner(null);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [latestJoiner]);

  const handleStart = async () => {
    const updates: any = { status: 'active' };
    if (quizState?.mode === 'teacher-paced') {
      updates.questionStartedAt = Date.now();
      updates.currentQuestionIndex = 0;
    }
    await updateDoc(doc(db, 'active_quizzes', pin), updates);
  };

  const handleNextQuestion = async () => {
    if (!quizState || quizState.currentQuestionIndex === undefined) return;
    
    // Toggle intermediate leaderboard before actually moving to next question
    if (!showStandings && quizState.currentQuestionIndex < quizState.questions.length - 1) {
      setShowStandings(true);
      return;
    }
    
    if (quizState.currentQuestionIndex < quizState.questions.length - 1) {
      setShowStandings(false);
      await updateDoc(doc(db, 'active_quizzes', pin), {
        currentQuestionIndex: quizState.currentQuestionIndex + 1,
        questionStartedAt: Date.now()
      });
    } else {
      await handleEnd();
    }
  };

  const handlePrevQuestion = async () => {
    if (!quizState || quizState.currentQuestionIndex === undefined) return;
    
    if (quizState.currentQuestionIndex > 0) {
      setShowStandings(false);
      await updateDoc(doc(db, 'active_quizzes', pin), {
        currentQuestionIndex: quizState.currentQuestionIndex - 1,
        questionStartedAt: Date.now()
      });
    }
  };

  const handleEnd = async () => {
    if (!quizState) return;
    
    // Create final state snapshot
    const finalState = { ...quizState, status: 'completed' as const };
    
    // Call callback to immediately add to UI history and save to user's history collection in Firestore
    if (onSaveQuizResult) {
      onSaveQuizResult(finalState);
    }

    await updateDoc(doc(db, 'active_quizzes', pin), { status: 'completed' });
  };

  const deleteQuizAndSubcollection = async (quizPin: string) => {
    try {
      const studentsRef = collection(db, 'active_quizzes', quizPin, 'students');
      const studentsSnap = await getDocs(studentsRef);
      if (!studentsSnap.empty) {
        const batch = writeBatch(db);
        studentsSnap.forEach(d => {
          batch.delete(d.ref);
        });
        await batch.commit();
      }
    } catch (e) {
      console.error("Failed to clean up students subcollection", e);
    }
    await deleteDoc(doc(db, 'active_quizzes', quizPin));
  };

  const handleClose = async () => {
    try {
      if (quizState?.status === 'completed') {
        try { await deleteQuizAndSubcollection(pin); } catch(e){}
        onClose();
        return;
      }

      if (quizState?.mode === 'student-paced') {
        onClose();
        return;
      }

      const isConfirmed = await confirm("Are you sure you want to end this live session? All connected students will be disconnected.");
      if (isConfirmed) {
        try { await deleteQuizAndSubcollection(pin); } catch(e){}
        onClose();
      }
    } catch (err) {
      console.error('Error during handleClose:', err);
      onClose();
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isProjectorMode) {
          setIsProjectorMode(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, isProjectorMode]);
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

  const copyLink = () => {
    navigator.clipboard.writeText(`${window.location.origin}/join?pin=${pin}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = async () => {
    const topic = quizState?.topic;
    const text = topic ? `Join my live class quiz on "${topic}"! PIN: ${pin}` : `Join my live class quiz! PIN: ${pin}`;
    const url = `${window.location.origin}/join?pin=${pin}`;
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Live Class Quiz',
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

  const handleRemoveStudent = async (studentKey: string, studentName?: string) => {
    if (!quizState) return;
    const displayName = studentName || 'this student';
    const isConfirmed = await confirm(`Are you sure you want to remove ${displayName}? They will be kicked out of the quiz immediately.`);
    if (!isConfirmed) return;
    
    try {
      await deleteDoc(doc(db, 'active_quizzes', pin, 'students', studentKey));
    } catch (e) {
      console.error("Failed to remove student from subcollection", e);
    }
    
    try {
      // For backward compatibility, also clean up the main doc
      if (quizState.students?.[studentKey]) {
        await updateDoc(doc(db, 'active_quizzes', pin), new FieldPath('students', studentKey), deleteField());
      }
    } catch (e) {
      console.error("Failed to clean up legacy student", e);
    }
  };

  const executeGrantRetake = async (studentKey: string, student: StudentProgress, note?: string) => {
    if (!quizState) return;
    const pointsToForfeit = student.totalPoints || student.score || 0;
    const previousScore = student.score || 0;

    try {
      const targetProfileId = student.profileId || studentKey;
      if (targetProfileId) {
        const profileRef = doc(db, 'student_profiles', targetProfileId);
        const profileSnap = await getDoc(profileRef);
        if (profileSnap.exists()) {
          const profileData = profileSnap.data() as StudentProfileDoc;
          const currentTotal = profileData.totalPoints || 0;
          const currentBalance = profileData.pointBalance || 0;
          const currentCompleted = profileData.quizzesCompleted || 0;
          
          const history = profileData.history || [];
          const matchedHistoryIndex = history.findIndex(h => h.quizId?.toUpperCase() === pin.toUpperCase());
          let actualForfeit = pointsToForfeit;
          if (matchedHistoryIndex !== -1) {
            actualForfeit = history[matchedHistoryIndex].points ?? pointsToForfeit;
            history.splice(matchedHistoryIndex, 1);
          }

          const newTotal = Math.max(0, currentTotal - actualForfeit);
          const newBalance = Math.max(0, currentBalance - actualForfeit);
          const newQuizzesCompleted = Math.max(0, currentCompleted - 1);

          await updateDoc(profileRef, {
            totalPoints: newTotal,
            pointBalance: newBalance,
            quizzesCompleted: newQuizzesCompleted,
            history: history
          });

          // Send in-app notification to student profile
          const notifRef = doc(collection(db, 'student_profiles', targetProfileId, 'notifications'));
          const notifMsg = note && note.trim() 
            ? `Your teacher granted you a retake on "${quizState?.topic || 'Quiz'}". Note: "${note.trim()}"`
            : `Your teacher granted you a retake on "${quizState?.topic || 'Quiz'}". Enter PIN ${pin} to try again!`;
          setDoc(notifRef, {
            title: "🎯 Retake Granted!",
            message: notifMsg,
            body: notifMsg,
            type: 'assignment',
            pin: pin,
            createdAt: Date.now(),
            read: false
          }).catch((e: any) => console.error("Failed to notify student profile:", e));
        }
      }

      const resetData: any = {
        completed: false,
        score: 0,
        totalPoints: 0,
        answers: {},
        retakeGranted: true,
        retakeCount: (student.retakeCount || 0) + 1,
        previousScore: previousScore,
        previousTotalPoints: pointsToForfeit,
      };
      if (note && note.trim()) {
        resetData.retakeNote = note.trim();
      } else {
        resetData.retakeNote = deleteField();
      }

      const studentSubDocRef = doc(db, 'active_quizzes', pin, 'students', studentKey);
      await setDoc(studentSubDocRef, resetData, { merge: true });

      if (student.profileId && student.profileId !== studentKey) {
        const profileSubDocRef = doc(db, 'active_quizzes', pin, 'students', student.profileId);
        await setDoc(profileSubDocRef, resetData, { merge: true });
      }

      if (quizState.status === 'completed') {
        await updateDoc(doc(db, 'active_quizzes', pin), { status: 'active' });
      }

      // Clean up legacy entries on the parent doc to prevent score duplicates
      const parentUpdates: any = {
        [`students.${studentKey}.completed`]: false,
        [`students.${studentKey}.score`]: 0,
        [`students.${studentKey}.totalPoints`]: 0,
        [`students.${studentKey}.answers`]: {},
        [`students.${studentKey}.retakeGranted`]: true,
        [`students.${studentKey}.retakeCount`]: (student.retakeCount || 0) + 1,
        [`students.${studentKey}.previousScore`]: previousScore,
        [`students.${studentKey}.previousTotalPoints`]: pointsToForfeit,
      };
      if (note && note.trim()) {
        parentUpdates[`students.${studentKey}.retakeNote`] = note.trim();
      }
      if (student.name && student.name !== studentKey && quizState.students?.[student.name]) {
        parentUpdates[`students.${student.name}`] = deleteField();
      }
      if (student.realName && student.realName !== studentKey && quizState.students?.[student.realName]) {
        parentUpdates[`students.${student.realName}`] = deleteField();
      }
      await updateDoc(doc(db, 'active_quizzes', pin), parentUpdates).catch(e => console.error("Parent doc retake update error:", e));
    } catch (e) {
      console.error("Failed to grant retake:", e);
    }
  };

  const handleOpenSingleRetakeModal = (studentKey: string, student: StudentProgress) => {
    setRetakeTarget({ studentKey, student });
    setRetakeNoteInput('');
  };

  const handleConfirmSingleRetake = async () => {
    if (!retakeTarget) return;
    setIsProcessingRetakes(true);
    await executeGrantRetake(retakeTarget.studentKey, retakeTarget.student, retakeNoteInput);
    setIsProcessingRetakes(false);
    setRetakeTarget(null);
    setRetakeNoteInput('');
  };

  const handleBulkGrantRetakes = async () => {
    if (!quizState) return;
    const eligible = studentsList.filter(s => {
      if (!s.completed) return false;
      const pct = quizState.questions.length > 0 ? ((s.score || 0) / quizState.questions.length) * 100 : 0;
      return pct <= bulkCutoffPercent;
    });

    if (eligible.length === 0) return;
    setIsProcessingRetakes(true);

    for (const s of eligible) {
      await executeGrantRetake(s.studentKey, s, bulkRetakeNoteInput);
    }

    setIsProcessingRetakes(false);
    setShowBulkRetakeModal(false);
  };

  if (loading) {
    return (
      <div className={`p-8 rounded-2xl flex flex-col items-center justify-center text-center ${isDark ? 'bg-[#111422]' : 'bg-white'} border ${isDark ? 'border-[#2a3154]' : 'border-[#e1e7f0]'}`}>
        <p className={`text-lg ${theme.textMuted} animate-pulse`}>Loading live session data...</p>
      </div>
    );
  }

  if (error || !quizState) {
    const isQuotaError = error?.includes('Quota limit exceeded') || error?.includes('quota metric') || error?.includes('resource-exhausted');
    return (
      <div className={`p-8 rounded-2xl flex flex-col items-center justify-center text-center ${isDark ? 'bg-[#111422]' : 'bg-white'} border ${isDark ? 'border-[#2a3154]' : 'border-[#e1e7f0]'} max-w-lg mx-auto my-8 shadow-2xl`}>
        <div className="p-4 rounded-full bg-red-500/10 mb-4">
          <AlertCircle className="w-10 h-10 text-red-500" />
        </div>
        {isQuotaError ? (
          <>
            <h3 className={`text-xl font-bold mb-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
              Daily Database Quota Reached
            </h3>
            <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'} leading-relaxed mb-6`}>
              Your Firebase project has reached its daily free database read limit (50,000 reads/day). 
              The quota resets automatically at midnight PST, or your administrator can lift the daily cap in Google Cloud Console.
            </p>
          </>
        ) : (
          <p className={`text-lg text-red-500 font-bold mb-6`}>{error || 'Quiz session not found.'}</p>
        )}
        <button 
          onClick={onClose}
          className={`px-6 py-2.5 rounded-xl text-white font-bold transition-all shadow-lg hover:opacity-90 ${theme.primaryBg}`}
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  const isWaiting = quizState.status === 'waiting';
  const isCompleted = quizState.status === 'completed';
  const totalQ = quizState.questions.length;

  const getHardestQuestion = () => {
    if (studentsList.length === 0) return null;
    let hardestIdx = 0;
    let mostMisses = 0;
    
    quizState.questions.forEach((q, idx) => {
      let misses = 0;
      studentsList.forEach(s => {
        if (s.answers && s.answers[idx] !== q.correctAnswer) misses++;
      });
      if (misses > mostMisses) {
        mostMisses = misses;
        hardestIdx = idx;
      }
    });

    if (mostMisses === 0) return null; // everyone got 100%
    return { question: quizState.questions[hardestIdx], misses: mostMisses, idx: hardestIdx };
  };

  const handleTogglePause = async () => {
    if (!quizState) return;
    try {
      await updateDoc(doc(db, 'active_quizzes', pin), {
        isPaused: !quizState.isPaused
      });
    } catch (e) {
      console.error(e);
    }
  };

  const hardestQ = isCompleted ? getHardestQuestion() : null;

  return (
    <div className={
      isProjectorMode
        ? `fixed inset-0 z-[9999] overflow-y-auto ${isDark ? 'bg-slate-950 text-white' : 'bg-slate-100 text-slate-900'} p-4 sm:p-8 md:p-10 w-screen h-screen transition-all flex flex-col justify-start`
        : `p-6 md:p-8 rounded-[2.5rem] ${theme.cardBg} ${theme.cardBorder} border shadow-2xl relative overflow-hidden backdrop-blur-2xl`
    }>
      <div className={isProjectorMode ? "w-full max-w-7xl mx-auto space-y-6" : ""}>
      
      {/* Floating Reactions */}
      {reactions.map(r => (
        <div key={r.id} className="absolute pointer-events-none z-[100] animate-float-up opacity-0" style={{ left: `${r.left}%`, bottom: '-20px' }}>
          <div className="text-5xl md:text-6xl drop-shadow-lg" style={{ transform: `rotate(${r.rotation}deg)` }}>
            {r.emoji}
          </div>
        </div>
      ))}

      {/* Top Header Bar */}
      <div className="flex items-center justify-between mb-6 sm:mb-8">
        <button 
          onClick={handleClose}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black transition-all border active:scale-95 shadow-sm ${
            isDark 
              ? 'bg-white/10 hover:bg-white/20 text-white border-white/15' 
              : 'bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 border-slate-300'
          }`}
        >
          <ArrowLeft size={16} /> 
          {isCompleted ? 'Close Dashboard' : (quizState?.mode === 'student-paced' ? 'Stop Monitoring' : 'End Live Session')}
        </button>

        <div className="flex items-center gap-2 sm:gap-3">
          {quizState.mode === 'student-paced' && (
            <button 
              onClick={() => setShowExtendModal(true)}
              className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all border shadow-sm flex items-center gap-1.5 active:scale-95 ${
                quizState.dueDate && quizState.dueDate < Date.now()
                  ? 'bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:from-amber-400 hover:to-orange-500 text-white border-amber-400/50 shadow-amber-500/25 ring-2 ring-amber-400/40 animate-pulse'
                  : isDark
                  ? 'bg-white/10 text-slate-200 border-white/15 hover:bg-white/20'
                  : 'bg-white text-slate-700 hover:text-slate-900 border-slate-300 hover:bg-slate-50'
              }`}
              title={quizState.dueDate && quizState.dueDate < Date.now() ? "Assignment is expired. Click to extend deadline and reopen" : "Extend or adjust deadline"}
            >
              <CalendarPlus size={14} />
              <span>{quizState.dueDate && quizState.dueDate < Date.now() ? 'Reopen / Extend' : 'Extend'}</span>
            </button>
          )}

          {quizState.status === 'active' && (
            <button 
              onClick={handleTogglePause}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all border shadow-sm ${
                quizState.isPaused 
                  ? 'bg-amber-500 hover:bg-amber-600 text-white border-amber-400 shadow-md animate-pulse' 
                  : isDark
                  ? 'bg-white/10 text-slate-200 border-white/15 hover:bg-white/20'
                  : 'bg-white text-slate-700 hover:text-slate-900 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {quizState.isPaused ? '▶ Resume' : '⏸ Pause'}
            </button>
          )}

          <div className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-widest border shadow-sm flex items-center gap-2 ${
            isWaiting 
              ? isDark ? 'bg-amber-500/20 text-amber-300 border-amber-500/30' : 'bg-amber-100 text-amber-900 border-amber-300'
              : isCompleted 
              ? isDark ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' : 'bg-emerald-100 text-emerald-900 border-emerald-300' 
              : isDark ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30' : 'bg-indigo-100 text-indigo-900 border-indigo-200'
          }`}>
            <span className="relative flex h-2 w-2">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${isWaiting ? 'bg-amber-400' : isCompleted ? 'bg-emerald-400' : 'bg-indigo-500'}`}></span>
              <span className={`relative inline-flex rounded-full h-2 w-2 ${isWaiting ? 'bg-amber-500' : isCompleted ? 'bg-emerald-500' : 'bg-indigo-600'}`}></span>
            </span>
            {isWaiting ? 'Waiting Room' : isCompleted ? 'Session Ended' : 'Live Now'}
          </div>

          {/* Fullscreen / Projector Mode Toggle Button */}
          <button
            onClick={() => setIsProjectorMode(!isProjectorMode)}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all border shadow-sm active:scale-95 ${
              isProjectorMode
                ? 'bg-indigo-600 text-white border-indigo-500 shadow-indigo-500/25 ring-2 ring-indigo-400/50'
                : isDark
                ? 'bg-white/10 text-slate-200 border-white/15 hover:bg-white/20'
                : 'bg-white text-slate-700 hover:text-slate-900 border-slate-300 hover:bg-slate-50'
            }`}
            title={isProjectorMode ? "Exit Projector Mode (Esc)" : "Enter Fullscreen / Projector Mode"}
          >
            {isProjectorMode ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            <span className="hidden sm:inline">{isProjectorMode ? 'Exit Projector' : 'Projector Mode'}</span>
          </button>

          <button
            onClick={() => onClose()}
            className={`p-2 rounded-xl transition-all border active:scale-95 ml-1 ${
              isDark
                ? 'bg-white/10 hover:bg-rose-500/20 hover:text-rose-300 text-white border-white/15'
                : 'bg-white hover:bg-rose-50 hover:text-rose-700 text-slate-600 border-slate-300'
            }`}
            title="Exit View (Esc)"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Hero Join Stage & Student Counter Cards */}
      <div className="grid lg:grid-cols-3 gap-6 mb-8">
        {/* Hero Join Stage */}
        <div className={`lg:col-span-2 p-6 sm:p-8 rounded-[2.5rem] border shadow-[0_0_50px_rgba(99,102,241,0.25)] flex flex-col items-center justify-center relative overflow-hidden backdrop-blur-xl transition-all duration-300 ${
          isDark 
            ? 'bg-gradient-to-br from-[#1d224d]/95 via-[#232a63]/90 to-[#131738]/95 border-indigo-400/30 text-white' 
            : 'bg-gradient-to-br from-indigo-50/90 via-purple-50/80 to-slate-50 border-indigo-200 text-slate-900 shadow-xl'
        }`}>
          <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/10 rounded-full blur-[90px] pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-cyan-500/10 rounded-full blur-[80px] pointer-events-none" />

          <p className={`font-extrabold uppercase tracking-widest mb-3 rounded-full border backdrop-blur-md transition-all ${
            isProjectorMode ? 'text-sm sm:text-base px-6 py-2' : 'text-xs sm:text-sm px-4 py-1.5'
          } ${
            isDark ? 'bg-white/10 text-indigo-200 border-white/10' : 'bg-indigo-100 text-indigo-900 border-indigo-200'
          }`}>
            Join at <span className={isDark ? "text-white font-black" : "text-indigo-950 font-black"}>{window.location.host}/join</span>
          </p>
          
          {/* Overdue Alert Banner for Student-Paced Assignments */}
          {quizState.mode === 'student-paced' && quizState.dueDate && quizState.dueDate < Date.now() && (
            <div className="flex items-center justify-between gap-3 px-4 py-2.5 mb-4 rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-200 text-xs font-bold max-w-md w-full backdrop-blur-md shadow-lg">
              <div className="flex items-center gap-2">
                <AlertTriangle size={16} className="text-rose-400 shrink-0" />
                <span>Assignment is expired. Students cannot submit.</span>
              </div>
              <button
                onClick={() => setShowExtendModal(true)}
                className="px-3 py-1 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white font-black text-xs shrink-0 active:scale-95 transition-all shadow-sm"
              >
                Extend Now
              </button>
            </div>
          )}

          <div className="flex flex-col items-center mb-5 text-center relative z-10">
            {quizState.subject && (
              <span className={`mb-2 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider backdrop-blur-sm border flex items-center gap-1.5 shadow-sm ${
                isDark ? 'bg-white/20 text-white border-white/10' : 'bg-indigo-100 text-indigo-800 border-indigo-200'
              }`}>
                <span>{getSubjectIcon(quizState.subject)}</span>
                {quizState.subject}
              </span>
            )}
            {quizState.topic && (
              <h2 className={`text-2xl sm:text-3xl font-black max-w-lg drop-shadow-md leading-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {quizState.topic}
              </h2>
            )}
          </div>
          
          {/* Floating PIN Tiles */}
          <div className="flex items-center gap-2 sm:gap-3 mb-6 relative z-10">
            {pin.split('').map((char, index) => (
              <div 
                key={index}
                className={`${
                  isProjectorMode
                    ? 'w-20 h-24 sm:w-28 sm:h-32 md:w-36 md:h-40 text-6xl sm:text-7xl md:text-8xl'
                    : 'w-14 h-16 sm:w-18 sm:h-20 md:w-20 md:h-22 text-4xl sm:text-5xl md:text-6xl'
                } rounded-2xl border backdrop-blur-xl flex items-center justify-center font-mono font-black shadow-2xl drop-shadow-lg transition-transform hover:scale-105 ${
                  isDark 
                    ? 'bg-gradient-to-b from-white/20 to-white/5 border-white/20 text-white' 
                    : 'bg-indigo-600 text-white border-indigo-500 shadow-indigo-500/20'
                }`}
              >
                {char}
              </div>
            ))}
          </div>

          <div className="flex items-center gap-3 relative z-10">
            <button 
              onClick={handleShare}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold transition-all text-xs border shadow-sm backdrop-blur-md active:scale-95 ${
                isDark
                  ? 'bg-indigo-500/30 hover:bg-indigo-500/50 text-white border-indigo-400/30 shadow-lg'
                  : 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-600 shadow-indigo-600/20'
              }`}
            >
              <Share2 size={16} />
              Share
            </button>
            <button 
              onClick={copyLink}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold transition-all text-xs border shadow-sm backdrop-blur-md active:scale-95 ${
                isDark 
                  ? 'bg-white/10 hover:bg-white/20 text-white border-white/15' 
                  : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border-indigo-200'
              }`}
            >
              {copied ? <CheckCircle2 size={16} className={isDark ? "text-emerald-400" : "text-emerald-600"} /> : <Copy size={16} />}
              <span>{copied ? 'Link Copied!' : 'Copy Join Link'}</span>
            </button>
          </div>
        </div>

        {/* Right Side: Students Joined & Control Deck */}
        <div className={`p-6 sm:p-7 rounded-[2.5rem] flex flex-col justify-between border shadow-xl backdrop-blur-xl ${theme.cardBg} ${theme.cardBorder}`}>
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className={`font-extrabold text-sm uppercase tracking-wider ${theme.textMuted}`}>Students Joined</h3>
              <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center">
                <Users size={20} />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className={`text-5xl sm:text-6xl font-black ${theme.textBody}`}>{studentsList.length}</span>
              <span className={`text-2xl font-bold ${theme.textMuted}`}>/ {quizState.maxStudents}</span>
            </div>
          </div>
          
          {isWaiting && (
            <button 
              onClick={handleStart}
              disabled={studentsList.length === 0}
              className={`mt-6 w-full py-3.5 rounded-2xl font-black flex items-center justify-center gap-2 transition-all shadow-lg text-white text-xs uppercase tracking-wider active:scale-95
                ${studentsList.length > 0 ? 'bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 shadow-emerald-500/30' : 'bg-white/10 text-slate-500 border border-white/10 opacity-50 cursor-not-allowed'}
              `}
            >
              <Play size={18} fill="currentColor" /> Start Quiz
            </button>
          )}

          {quizState.status === 'active' && quizState.mode === 'teacher-paced' && quizState.currentQuestionIndex !== undefined && (
            <div className="flex flex-col gap-2 mt-6">
              <button 
                onClick={handleNextQuestion}
                className={`w-full py-3.5 rounded-2xl font-black flex items-center justify-center gap-2 transition-all shadow-lg text-white text-xs uppercase tracking-wider active:scale-95 ${showStandings ? 'bg-gradient-to-r from-amber-500 to-orange-600 shadow-amber-500/30' : 'bg-gradient-to-r from-indigo-500 to-purple-600 shadow-indigo-500/30'}`}
              >
                {quizState.currentQuestionIndex < totalQ - 1 ? (
                  showStandings ? <><Play size={18} fill="currentColor" /> Next Question</> : <><Trophy size={18} /> Show Standings</>
                ) : (
                  <><Trophy size={18} /> Finish & Show Podium</>
                )}
              </button>
              {quizState.currentQuestionIndex > 0 && !showStandings && (
                <button 
                  onClick={handlePrevQuestion}
                  className="w-full py-3 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all bg-white/10 hover:bg-white/20 text-white text-xs border border-white/10 active:scale-95"
                >
                  <Square size={16} /> Previous Question
                </button>
              )}
            </div>
          )}

          {quizState.status === 'active' && (
            <button 
              onClick={handleEnd}
              className={`mt-4 w-full py-3.5 rounded-2xl font-black flex items-center justify-center gap-2 transition-all shadow-lg text-white text-xs uppercase tracking-wider active:scale-95 ${
                quizState.mode === 'student-paced' 
                  ? 'bg-gradient-to-r from-indigo-500 via-purple-600 to-indigo-600 hover:from-indigo-400 hover:to-purple-500 shadow-indigo-500/30'
                  : 'bg-gradient-to-r from-rose-500 to-red-600 shadow-rose-500/30'
              }`}
            >
              {quizState.mode === 'student-paced' ? (
                 <><Trophy size={18} fill="currentColor" /> End Quiz & Show Podium</>
              ) : (
                 <><Square size={18} fill="currentColor" /> End Quiz Early</>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Leaderboard Section */}
      <div className={`rounded-[2.5rem] border overflow-hidden backdrop-blur-xl shadow-xl ${theme.cardBg} ${theme.cardBorder}`}>
        <div className={`px-6 py-4 border-b flex flex-wrap items-center justify-between gap-3 ${theme.inputBg} ${theme.cardBorder}`}>
          <div className="flex items-center gap-3">
             <h3 className={`font-black text-lg tracking-tight ${theme.textBody}`}>Live Leaderboard</h3>
             <button
               onClick={() => setShowBulkRetakeModal(true)}
               className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all border shadow-xs active:scale-95 ${
                 isDark
                   ? 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border-amber-500/30'
                   : 'bg-amber-100 hover:bg-amber-200 text-amber-900 border-amber-300'
               }`}
               title="Grant retakes to all low-performing students below a target score"
             >
               <RotateCcw size={13} /> Bulk Retake
             </button>
             <AnimatePresence>
               {latestJoiner && (
                 <motion.div
                   key={latestJoiner.id}
                   initial={{ opacity: 0, x: -10 }}
                   animate={{ opacity: 1, x: 0 }}
                   exit={{ opacity: 0, scale: 0.9 }}
                   className={`border text-xs font-extrabold px-3 py-1 rounded-full flex items-center gap-2 shadow-xs ${
                     isDark ? 'bg-emerald-500/20 border-emerald-500/30 text-emerald-300' : 'bg-emerald-100 border-emerald-300 text-emerald-900'
                   }`}
                 >
                   <span className="relative flex h-2 w-2 min-w-[8px]">
                     <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                     <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                   </span>
                   <span className="truncate max-w-[140px]">{latestJoiner.name}</span> joined
                 </motion.div>
               )}
             </AnimatePresence>
          </div>

          {quizState.mode === 'teacher-paced' && quizState.status === 'active' && quizState.currentQuestionIndex !== undefined && (
            <div className="flex items-center gap-3">
              <motion.div 
                key={quizState.currentQuestionIndex}
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-black shadow-xs ${
                  isDark ? 'bg-indigo-500/20 border-indigo-500/30 text-indigo-300' : 'bg-indigo-100 border-indigo-200 text-indigo-900'
                }`}
              >
                <Target size={15} className={isDark ? "text-indigo-400" : "text-indigo-600"} />
                <span>
                  Q{quizState.currentQuestionIndex + 1} <span className="opacity-60 font-medium">of {totalQ}</span>
                </span>
              </motion.div>
              <div className="hidden sm:block w-24 h-2 bg-slate-200 dark:bg-white/10 rounded-full overflow-hidden shadow-inner">
                <motion.div 
                  className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: `${((quizState.currentQuestionIndex + 1) / totalQ) * 100}%` }}
                  transition={{ type: 'spring', damping: 20 }}
                />
              </div>
            </div>
          )}
        </div>
        
        {studentsList.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <Users size={48} className="mx-auto mb-4 opacity-30 text-indigo-400" />
            <p className={`font-bold text-base ${isDark ? 'text-white' : 'text-slate-800'}`}>Waiting for students to join...</p>
            <p className="text-xs text-slate-500 mt-1">Students can enter the PIN above at {window.location.host}/join</p>
          </div>
        ) : (showStandings && !isCompleted) ? (
          <div className="p-8 pb-12 animate-fade-in">
             <div className="flex flex-col items-center justify-center">
               <Trophy size={48} className="text-amber-400 mb-4 animate-bounce-short" />
               <h3 className={`text-2xl font-black mb-12 ${isDark ? 'text-white' : 'text-slate-900'}`}>Current Standings</h3>
               
               <div className="flex items-end justify-center gap-4 md:gap-8 h-64 w-full max-w-2xl">
                   {(() => {
                    const top3 = sortedStudents.slice(0, 3);
                    const [first, second, third] = top3;

                    return (
                      <>
                        {/* Silver */}
                        {second && (
                          <motion.div initial={{ y: 200, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', damping: 20, stiffness: 100, delay: 0.3 }} className="flex flex-col items-center w-1/3">
                            <div className="mb-2"><AvatarDisplay avatar={second.avatar} className="w-16 h-16" /></div>
                            <p className={`font-extrabold text-base truncate w-full text-center ${theme.textBody}`}>{getStudentDisplay(second)}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 font-bold mb-2">{second.score || 0}/{totalQ} marks</p>
                            <div className="w-full bg-gradient-to-t from-slate-600 to-slate-400 h-32 rounded-t-2xl flex items-center justify-center shadow-lg border-x border-t border-slate-300/30">
                               <span className="text-4xl font-black text-white/60">2</span>
                            </div>
                          </motion.div>
                        )}
                        {/* Gold */}
                        {first && (
                          <motion.div initial={{ y: 250, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', damping: 20, stiffness: 100, delay: 0.1 }} className="flex flex-col items-center w-1/3 z-10">
                            <div className="relative mb-2">
                               <div className="absolute -top-8 -left-5 text-yellow-400 animate-bounce"><Trophy size={28} /></div>
                               <AvatarDisplay avatar={first.avatar} className="w-20 h-20" />
                               <p className={`font-black text-lg truncate w-full text-center mt-2 ${theme.textBody}`}>{getStudentDisplay(first)}</p>
                            </div>
                            <p className="text-xs text-amber-500 dark:text-amber-400 font-black mb-2">{first.score || 0}/{totalQ} marks</p>
                            <div className="w-full bg-gradient-to-t from-amber-500 to-yellow-400 h-48 rounded-t-2xl flex items-center justify-center shadow-2xl shadow-yellow-500/20 border-x border-t border-yellow-300/50">
                               <span className="text-6xl font-black text-white/70">1</span>
                            </div>
                          </motion.div>
                        )}
                        {/* Bronze */}
                        {third && (
                          <motion.div initial={{ y: 150, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', damping: 20, stiffness: 100, delay: 0.5 }} className="flex flex-col items-center w-1/3">
                            <div className="mb-2"><AvatarDisplay avatar={third.avatar} className="w-16 h-16" /></div>
                            <p className={`font-extrabold text-base truncate w-full text-center ${theme.textBody}`}>{getStudentDisplay(third)}</p>
                            <p className="text-xs text-amber-600 dark:text-amber-400 font-bold mb-2">{third.score || 0}/{totalQ} marks</p>
                            <div className="w-full bg-gradient-to-t from-amber-700 to-amber-500 h-24 rounded-t-2xl flex items-center justify-center shadow-lg border-x border-t border-amber-400/30">
                               <span className="text-4xl font-black text-white/60">3</span>
                            </div>
                          </motion.div>
                        )}
                      </>
                    )
                  })()}
               </div>
             </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2 p-4 sm:p-5">
            <AnimatePresence>
              {sortedStudents.map((student, idx) => {
                const answersCount = Object.keys(student.answers || {}).length;
                const scorePercent = student.completed && totalQ > 0 ? Math.round(((student.score || 0) / totalQ) * 100) : null;
                
                return (
                  <motion.div 
                    layout 
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ type: 'spring', stiffness: 350, damping: 25, mass: 0.8 }}
                    key={student.studentKey} 
                    className={`flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 sm:p-5 rounded-2xl border transition-all shadow-md gap-4 ${theme.inputBg} ${theme.cardBorder} hover:border-indigo-500/40`}
                  >
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <AvatarDisplay avatar={student.avatar} className="w-11 h-11 shrink-0" />
                      
                      <motion.div 
                        layout="position"
                        className={`w-9 h-9 rounded-2xl flex items-center justify-center font-black text-xs shadow-xs shrink-0 border ${
                          idx === 0 
                            ? isDark ? 'bg-amber-500/20 text-amber-300 border-amber-500/30' : 'bg-amber-100 text-amber-900 border-amber-300' 
                            : idx === 1 
                            ? isDark ? 'bg-slate-400/20 text-slate-200 border-slate-400/30' : 'bg-slate-200 text-slate-800 border-slate-300' 
                            : idx === 2 
                            ? isDark ? 'bg-amber-700/20 text-amber-400 border-amber-700/30' : 'bg-amber-200 text-amber-900 border-amber-300' 
                            : isDark ? 'bg-white/5 text-slate-300 border-white/10' : 'bg-slate-100 text-slate-700 border-slate-300'
                        }`}
                      >
                        {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                      </motion.div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className={`font-extrabold text-base truncate ${theme.textBody}`}>
                            {getStudentDisplay(student)}
                          </p>
                          
                          {student.streak && student.streak >= 3 ? (
                            <motion.span 
                              initial={{ scale: 0 }}
                              animate={{ scale: 1 }}
                              className={`flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider border shadow-xs ${
                                isDark 
                                  ? 'text-amber-300 bg-amber-500/20 border-amber-500/30' 
                                  : 'text-amber-900 bg-amber-100 border-amber-300'
                              }`}
                            >
                              <Flame size={12} className="animate-pulse text-amber-500" /> {student.streak} Streak
                            </motion.span>
                          ) : null}

                          {(isWaiting || !student.completed) && (
                            <button 
                              onClick={() => handleRemoveStudent(student.studentKey, student.name)}
                              className="text-slate-400 hover:text-rose-500 transition-colors p-1 rounded-full hover:bg-rose-500/10"
                              title="Remove Student"
                            >
                              <X size={14} />
                            </button>
                          )}
                        </div>

                        {!student.completed ? (
                          <div className="flex flex-wrap items-center gap-3 mt-1.5">
                            <div className="w-36 h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden flex shadow-inner">
                              {(() => {
                                 const correctCount = Object.keys(student.answers || {}).filter(qIdx => student.answers[Number(qIdx)] === quizState.questions[Number(qIdx)].correctAnswer).length;
                                 const incorrectCount = answersCount - correctCount;
                                 const correctPercent = totalQ > 0 ? (correctCount / totalQ) * 100 : 0;
                                 const incorrectPercent = totalQ > 0 ? (incorrectCount / totalQ) * 100 : 0;
                                 
                                 return (
                                   <>
                                     <div className="h-full bg-emerald-500 transition-all duration-500 ease-out" style={{ width: `${correctPercent}%` }} title={`${correctCount} Correct`} />
                                     <div className="h-full bg-rose-500 transition-all duration-500 ease-out" style={{ width: `${incorrectPercent}%` }} title={`${incorrectCount} Incorrect`} />
                                   </>
                                 );
                              })()}
                            </div>
                            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">{answersCount}/{totalQ} Answers</span>
                            
                            {student.retakeGranted && (
                              <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1 border shadow-xs ${
                                isDark ? 'text-amber-300 bg-amber-500/20 border-amber-500/30' : 'text-amber-900 bg-amber-100 border-amber-300'
                              }`}>
                                <RotateCcw size={10} /> Retake Pending {student.previousScore !== undefined && totalQ > 0 ? `(Prev: ${Math.round((student.previousScore / totalQ) * 100)}%)` : ''}
                              </span>
                            )}
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2 mt-1.5">
                            <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1 border shadow-xs ${
                              isDark
                                ? 'text-emerald-300 bg-emerald-500/20 border-emerald-500/30'
                                : 'text-emerald-800 bg-emerald-100 border-emerald-300'
                            }`}>
                              <CheckCircle2 size={12} className={isDark ? "text-emerald-400" : "text-emerald-600"} /> Finished
                            </span>
                            <button
                              onClick={() => handleOpenSingleRetakeModal(student.studentKey, student)}
                              className={`text-xs font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1 transition-all border shadow-xs active:scale-95 ${
                                isDark
                                  ? 'text-indigo-200 bg-indigo-500/20 hover:bg-indigo-500/30 border-indigo-500/30'
                                  : 'text-indigo-800 bg-indigo-100 hover:bg-indigo-200 border-indigo-300'
                              }`}
                              title="Allow student to retake this quiz (forfeits previous attempt points)"
                            >
                              <RotateCcw size={12} /> Allow Retake
                            </button>
                            {student.previousScore !== undefined && (() => {
                              const prevPct = totalQ > 0 ? Math.round((student.previousScore / totalQ) * 100) : 0;
                              const currentPct = scorePercent || 0;
                              const growth = currentPct - prevPct;
                              return (
                                <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1 border shadow-xs ${
                                  growth >= 0 
                                    ? isDark ? 'text-emerald-300 bg-emerald-500/20 border-emerald-500/30' : 'text-emerald-900 bg-emerald-100 border-emerald-300' 
                                    : isDark ? 'text-amber-300 bg-amber-500/20 border-amber-500/30' : 'text-amber-900 bg-amber-100 border-amber-300'
                                }`} title={`Previous attempt: ${prevPct}%`}>
                                  <TrendingUp size={11} /> {prevPct}% ➔ {currentPct}% ({growth >= 0 ? `+${growth}% Growth` : `${growth}%`})
                                </span>
                              );
                            })()}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className={`text-right flex flex-row sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 ${theme.cardBorder}`}>
                      <motion.div
                        key={student.score || 0}
                        initial={{ scale: 1.3, color: '#10b981' }}
                        animate={{ scale: 1 }}
                        transition={{ type: 'spring', stiffness: 500, damping: 15 }}
                        className={`font-black text-xl sm:text-2xl tracking-tight leading-none ${theme.textBody}`}
                      >
                        {student.score || 0}/{totalQ} <span className={`text-xs font-bold sm:hidden ${theme.textMuted}`}>Marks</span>
                      </motion.div>
                      <p className={`text-[9px] font-extrabold uppercase tracking-widest mt-1 hidden sm:block ${theme.textMuted}`}>Marks</p>
                      {student.completed && scorePercent !== null && (
                        <p className={`text-xs font-black mt-1 px-2.5 py-0.5 rounded-lg border shadow-xs ${
                          scorePercent >= 70 
                            ? isDark ? 'text-emerald-300 bg-emerald-500/20 border-emerald-500/30' : 'text-emerald-800 bg-emerald-100 border-emerald-300'
                            : scorePercent < 50 
                            ? isDark ? 'text-rose-300 bg-rose-500/20 border-rose-500/30' : 'text-rose-800 bg-rose-100 border-rose-300'
                            : isDark ? 'text-amber-300 bg-amber-500/20 border-amber-500/30' : 'text-amber-900 bg-amber-100 border-amber-300'
                        }`}>
                          {scorePercent}% Score
                        </p>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>

      {isCompleted && (
        <div className="mt-8">
           {/* Podium */}
           {studentsList.length >= 1 && (
             <div className={`p-8 rounded-[2.5rem] border flex flex-col items-center justify-center mb-6 shadow-2xl backdrop-blur-xl ${theme.cardBg} ${theme.cardBorder}`}>
               <Trophy size={48} className="text-amber-400 mb-4 animate-bounce-short" />
               <h3 className={`text-2xl font-black mb-12 ${theme.textBody}`}>Final Podium</h3>
               
               <div className="flex items-end justify-center gap-4 md:gap-8 pt-10 w-full max-w-2xl">
                   {(() => {
                    const top3 = sortedStudents.slice(0, 3);
                    const [first, second, third] = top3;

                    return (
                      <>
                        {/* Silver */}
                        {second ? (
                          <motion.div initial={{ y: 200, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', damping: 20, stiffness: 100, delay: 0.3 }} className="flex flex-col items-center w-1/3">
                            <div className="mb-2"><AvatarDisplay avatar={second.avatar} className="w-16 h-16" /></div>
                            <p className={`font-extrabold text-base truncate w-full text-center ${theme.textBody}`}>{getStudentDisplay(second)}</p>
                            <p className={`text-xs font-bold mb-2 ${theme.textMuted}`}>{second.score || 0}/{totalQ} marks</p>
                            <div className="w-full bg-gradient-to-t from-slate-600 to-slate-400 h-32 rounded-t-2xl flex items-center justify-center shadow-lg border-x border-t border-slate-300/30">
                               <span className="text-4xl font-black text-white/60">2</span>
                            </div>
                          </motion.div>
                        ) : (
                          <div className="w-1/3" />
                        )}
                        {/* Gold */}
                        {first && (
                          <motion.div initial={{ y: 250, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', damping: 20, stiffness: 100, delay: 0.1 }} className="flex flex-col items-center w-1/3 z-10">
                            <div className="relative mb-2">
                               <AvatarDisplay avatar={first.avatar} className="w-20 h-20" />
                               <p className={`font-black text-lg truncate w-full text-center mt-2 ${theme.textBody}`}>{getStudentDisplay(first)}</p>
                            </div>
                            <p className="text-xs text-amber-500 dark:text-amber-400 font-black mb-2">{first.score || 0}/{totalQ} marks</p>
                            <div className="w-full bg-gradient-to-t from-amber-500 to-yellow-400 h-48 rounded-t-2xl flex items-center justify-center shadow-2xl shadow-yellow-500/20 border-x border-t border-yellow-300/50">
                               <span className="text-6xl font-black text-white/70">1</span>
                            </div>
                          </motion.div>
                        )}
                        {/* Bronze */}
                        {third ? (
                          <motion.div initial={{ y: 150, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', damping: 20, stiffness: 100, delay: 0.5 }} className="flex flex-col items-center w-1/3">
                            <div className="mb-2"><AvatarDisplay avatar={third.avatar} className="w-16 h-16" /></div>
                            <p className={`font-extrabold text-base truncate w-full text-center ${theme.textBody}`}>{getStudentDisplay(third)}</p>
                            <p className={`text-xs font-bold mb-2 ${theme.textMuted}`}>{third.score || 0}/{totalQ} marks</p>
                            <div className="w-full bg-gradient-to-t from-amber-700 to-amber-500 h-24 rounded-t-2xl flex items-center justify-center shadow-lg border-x border-t border-amber-400/30">
                               <span className="text-4xl font-black text-white/60">3</span>
                            </div>
                          </motion.div>
                        ) : (
                          <div className="w-1/3" />
                        )}
                      </>
                    )
                  })()}
               </div>
             </div>
           )}

           {hardestQ && (
            <div className="p-6 rounded-[2rem] border border-rose-500/30 bg-rose-500/10 animate-fade-in shadow-xl backdrop-blur-xl">
              <div className="flex items-center gap-3 mb-2 text-rose-400">
                <AlertCircle size={20} />
                <h4 className="font-extrabold uppercase tracking-wider text-xs">Hardest Question Missed Most</h4>
              </div>
              <p className="text-lg font-black text-white mb-1">Q{hardestQ.idx + 1}: {hardestQ.question.question}</p>
              {hardestQ.question.imageUrl && (
                <div className="my-3">
                  <img src={hardestQ.question.imageUrl} alt="Hardest Question figure" className="max-h-32 rounded-xl object-contain border border-white/10 shadow-sm" />
                </div>
              )}
              <p className="text-xs font-bold text-rose-300">Missed by {hardestQ.misses} out of {studentsList.length} students.</p>
            </div>
           )}
        </div>
      )}

      {/* ─── Single Retake Modal ─── */}
      {retakeTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in" onClick={() => setRetakeTarget(null)}>
          <div className={`relative w-full max-w-md p-6 sm:p-7 rounded-[2.5rem] shadow-2xl border ${theme.cardBg} ${theme.cardBorder}`} onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-indigo-500/20 text-indigo-400 rounded-2xl border border-indigo-500/30">
                  <RotateCcw size={20} />
                </div>
                <div>
                  <h3 className={`font-black text-lg leading-tight ${theme.textBody}`}>Grant Quiz Retake</h3>
                  <p className={`text-xs ${theme.textMuted}`}>Forfeit previous attempt & reset progress</p>
                </div>
              </div>
              <button onClick={() => setRetakeTarget(null)} className={`p-2 rounded-full transition-colors ${theme.inputBg} ${theme.textMuted} hover:${theme.textBody}`}>
                <X size={18} />
              </button>
            </div>

            <div className="bg-amber-100 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-500/30 p-3.5 rounded-2xl mb-4 text-xs text-amber-900 dark:text-amber-300 flex items-start gap-2.5">
              <AlertCircle size={16} className="shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <div>
                <p className="font-bold">{getStudentDisplay(retakeTarget.student)} will forfeit {retakeTarget.student.totalPoints || retakeTarget.student.score || 0} points earned on their previous attempt.</p>
                <p className="opacity-80 mt-0.5">Their leaderboard score will reset to 0 until they re-submit.</p>
              </div>
            </div>

            <div className="mb-6">
              <label className="block text-xs font-extrabold uppercase tracking-wider mb-2 text-indigo-500 dark:text-indigo-300 flex items-center gap-1.5">
                <MessageSquare size={14} /> Teacher Encouragement Note (Optional)
              </label>
              <textarea
                value={retakeNoteInput}
                onChange={e => setRetakeNoteInput(e.target.value)}
                placeholder="e.g. Please review Chapter 3 diagram on page 42 before attempting again!"
                className={`w-full p-3.5 rounded-2xl text-xs font-bold border focus:outline-none transition-all resize-none h-24 ${theme.inputBg} ${theme.cardBorder} ${theme.textBody} placeholder:${theme.textMuted}`}
              />
            </div>

            <div className="flex items-center gap-3">
              <button onClick={() => setRetakeTarget(null)} className={`flex-1 py-3 rounded-2xl font-bold text-xs border transition-all ${theme.inputBg} ${theme.cardBorder} ${theme.textBody}`}>
                Cancel
              </button>
              <button
                disabled={isProcessingRetakes}
                onClick={handleConfirmSingleRetake}
                className="flex-1 py-3 rounded-2xl font-black text-xs bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 text-white transition-all shadow-lg shadow-indigo-500/30 flex items-center justify-center gap-2 active:scale-95"
              >
                {isProcessingRetakes ? <Sparkles size={14} className="animate-spin" /> : <RotateCcw size={14} />}
                Confirm Retake
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Bulk Retake Modal ─── */}
      {showBulkRetakeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in" onClick={() => setShowBulkRetakeModal(false)}>
          <div className={`relative w-full max-w-lg p-6 sm:p-8 rounded-[2.5rem] shadow-2xl border ${theme.cardBg} ${theme.cardBorder}`} onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-amber-500/20 text-amber-500 rounded-2xl border border-amber-500/30">
                  <RotateCcw size={20} />
                </div>
                <div>
                  <h3 className={`font-black text-lg leading-tight ${theme.textBody}`}>Bulk Retake for Low Performers</h3>
                  <p className={`text-xs ${theme.textMuted}`}>Grant retakes to students scoring below a cutoff</p>
                </div>
              </div>
              <button onClick={() => setShowBulkRetakeModal(false)} className={`p-2 rounded-full transition-colors ${theme.inputBg} ${theme.textMuted} hover:${theme.textBody}`}>
                <X size={18} />
              </button>
            </div>

            <div className="mb-4">
              <label className="block text-xs font-extrabold uppercase tracking-wider mb-2 text-amber-500 dark:text-amber-300">
                Score Threshold Cutoff
              </label>
              <div className="flex gap-2">
                {[50, 60, 70, 80].map((pct) => (
                  <button
                    key={pct}
                    onClick={() => setBulkCutoffPercent(pct)}
                    className={`flex-1 py-2.5 rounded-xl text-xs font-black border transition-all ${bulkCutoffPercent === pct ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white border-amber-400 shadow-md' : `${theme.inputBg} ${theme.cardBorder} ${theme.textMuted} hover:${theme.textBody}`}`}
                  >
                    &le; {pct}%
                  </button>
                ))}
              </div>
            </div>

            <div className="mb-4">
              <p className={`text-xs font-extrabold uppercase tracking-wider mb-2 ${theme.textMuted}`}>
                Students Affected ({studentsList.filter(s => s.completed && totalQ > 0 && ((s.score || 0) / totalQ) * 100 <= bulkCutoffPercent).length})
              </p>
              <div className={`max-h-36 overflow-y-auto p-3 rounded-2xl border space-y-2 custom-scrollbar ${theme.inputBg} ${theme.cardBorder}`}>
                {studentsList.filter(s => s.completed && totalQ > 0 && ((s.score || 0) / totalQ) * 100 <= bulkCutoffPercent).length === 0 ? (
                  <p className={`text-xs text-center py-4 italic ${theme.textMuted}`}>No completed students scored &le; {bulkCutoffPercent}%</p>
                ) : (
                  studentsList.filter(s => s.completed && totalQ > 0 && ((s.score || 0) / totalQ) * 100 <= bulkCutoffPercent).map((s, idx) => {
                    const pct = Math.round(((s.score || 0) / totalQ) * 100);
                    return (
                      <div key={idx} className={`flex items-center justify-between text-xs py-1.5 px-3 rounded-xl font-bold border ${theme.cardBg} ${theme.cardBorder}`}>
                        <span className={theme.textBody}>{getStudentDisplay(s)}</span>
                        <span className="font-mono text-amber-500 font-extrabold">{s.score || 0}/{totalQ} ({pct}%)</span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="mb-6">
              <label className="block text-xs font-extrabold uppercase tracking-wider mb-2 text-indigo-500 dark:text-indigo-300 flex items-center gap-1.5">
                <MessageSquare size={14} /> Global Encouragement Note
              </label>
              <textarea
                value={bulkRetakeNoteInput}
                onChange={e => setBulkRetakeNoteInput(e.target.value)}
                placeholder="Encouragement message for all selected students..."
                className={`w-full p-3.5 rounded-2xl text-xs font-bold border focus:outline-none transition-all resize-none h-20 ${theme.inputBg} ${theme.cardBorder} ${theme.textBody} placeholder:${theme.textMuted}`}
              />
            </div>

            <div className="flex items-center gap-3">
              <button onClick={() => setShowBulkRetakeModal(false)} className={`flex-1 py-3 rounded-2xl font-bold text-xs border transition-all ${theme.inputBg} ${theme.cardBorder} ${theme.textBody}`}>
                Cancel
              </button>
              <button
                disabled={isProcessingRetakes || studentsList.filter(s => s.completed && totalQ > 0 && ((s.score || 0) / totalQ) * 100 <= bulkCutoffPercent).length === 0}
                onClick={handleBulkGrantRetakes}
                className="flex-1 py-3 rounded-2xl font-black text-xs bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white transition-all shadow-lg shadow-amber-500/30 flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed active:scale-95"
              >
                {isProcessingRetakes ? <Sparkles size={14} className="animate-spin" /> : <RotateCcw size={14} />}
                Grant Bulk Retakes
              </button>
            </div>
          </div>
        </div>
      )}

      {showExtendModal && quizState && (
        <ExtendAssignmentModal
          isOpen={showExtendModal}
          assignment={quizState}
          theme={theme}
          isDark={isDark}
          onClose={() => setShowExtendModal(false)}
          onExtend={async (targetQuiz, newDueDate) => {
            try {
              await updateDoc(doc(db, 'active_quizzes', pin), {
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
              showSuccess(`Assignment extended until ${formattedDate} at ${formattedTime}!`);
            } catch (err: any) {
              console.error('Failed to extend assignment from dashboard:', err);
              showError('Failed to extend deadline. Please try again.');
              throw err;
            }
          }}
        />
      )}
      </div>
    </div>
  );
};
