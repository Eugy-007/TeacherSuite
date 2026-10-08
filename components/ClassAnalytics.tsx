import React, { useState, useMemo, useEffect } from 'react';
import { useDialog } from './GlobalDialogContext';
import { useToast } from './GlobalToastContext';
import { HistoryEntry } from '../types';
import { ThemeColors, themes, isDarkTheme } from '../themes';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ScatterChart, Scatter, ZAxis, Cell } from 'recharts';
import { Brain, TrendingUp, AlertTriangle, Sparkles, Loader2, Download, Trophy, Users, Star, Award, Target, BookOpen, MessageSquare, X, Search, ChevronUp, ChevronDown, Ticket, CheckCircle2 } from 'lucide-react';
import { generateGeminiResponse } from '../services/geminiService';
import { db, auth } from '../services/firebase';
import { doc, getDoc, updateDoc, onSnapshot, query, collection, where, documentId, addDoc, limit } from 'firebase/firestore';
import { ClassDef } from '../types';

const AvatarDisplay = ({ avatar, className = "w-12 h-12 text-2xl" }: { avatar?: string, className?: string }) => {
  if (avatar && avatar.startsWith('http')) {
    return <img src={avatar} alt="Avatar" className={`${className} rounded-full object-cover shadow-sm bg-white p-0.5`} />;
  }
  const fallback = avatar || 'Student';
  return (
    <img src={`https://api.navii.dev/avatar/${fallback}?size=64&tileBg=auto`} alt="Avatar" className={`${className} rounded-full object-cover shadow-sm bg-white p-0.5`} />
  );
};

interface ClassAnalyticsProps {
  history: HistoryEntry[];
  theme: ThemeColors;
}

export const ClassAnalytics: React.FC<ClassAnalyticsProps> = ({ history = [], theme }) => {
  const activeTheme = theme || themes.dark_space || themes.calm || Object.values(themes)[0];
  const { confirm } = useDialog();
  const { showSuccess, showError } = useToast();
  const [actionPlan, setActionPlan] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [leaderboardMetric, setLeaderboardMetric] = useState<'points' | 'average'>('points');
  const [feedbackModal, setFeedbackModal] = useState<{ profileId: string; name: string; average?: number; points?: number; quizzesTaken?: number } | null>(null);
  const [miniLessonModal, setMiniLessonModal] = useState<{ question: string; content: string } | null>(null);
  const [isGeneratingMiniLesson, setIsGeneratingMiniLesson] = useState<string | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<string | 'ALL'>('ALL');
  const [feedbackText, setFeedbackText] = useState('');
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);
  const [isGeneratingFeedback, setIsGeneratingFeedback] = useState(false);
  const [feedbackTone, setFeedbackTone] = useState<'Encouraging' | 'Constructive' | 'Next Steps'>('Encouraging');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' }>({ key: 'name', direction: 'asc' });
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>('ALL');
  const [selectedTierFilter, setSelectedTierFilter] = useState<'ALL' | 'EXCELLING' | 'ON_TRACK' | 'NEEDS_SUPPORT' | 'PENDING'>('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const [studentDetailModal, setStudentDetailModal] = useState<any | null>(null);
  const [liveProfiles, setLiveProfiles] = useState<Record<string, { points: number; avatar: string }>>({});
  const [firestoreProfiles, setFirestoreProfiles] = useState<any[]>([]);
  const [activeQuizzesData, setActiveQuizzesData] = useState<HistoryEntry[]>([]);
  const [teacherClasses, setTeacherClasses] = useState<ClassDef[]>([]);

  const [showVoucherVerifyModal, setShowVoucherVerifyModal] = useState(false);
  const [verifyCodeInput, setVerifyCodeInput] = useState('');
  const [verifiedVoucherResult, setVerifiedVoucherResult] = useState<{ student: any; voucher: any } | null>(null);
  const [isRedeemingVoucher, setIsRedeemingVoucher] = useState(false);

  const handleSearchVoucher = () => {
    const cleanCode = verifyCodeInput.trim().toUpperCase();
    if (!cleanCode) return;

    let foundMatch: { student: any; voucher: any } | null = null;
    for (const p of firestoreProfiles) {
      if (p.claimedGifts && Array.isArray(p.claimedGifts)) {
        const match = p.claimedGifts.find((g: any) => g.code && g.code.toUpperCase() === cleanCode);
        if (match) {
          foundMatch = { student: p, voucher: match };
          break;
        }
      }
    }

    if (foundMatch) {
      setVerifiedVoucherResult(foundMatch);
    } else {
      showError("No matching gift voucher found for code: " + cleanCode);
      setVerifiedVoucherResult(null);
    }
  };

  const handleRedeemVoucherInClass = async () => {
    if (!verifiedVoucherResult) return;
    const { student, voucher } = verifiedVoucherResult;
    setIsRedeemingVoucher(true);

    try {
      const updatedGifts = (student.claimedGifts || []).map((g: any) => {
        if (g.code === voucher.code) {
          return { ...g, redeemedAt: new Date().toISOString(), redeemedBy: auth.currentUser?.uid || 'Teacher' };
        }
        return g;
      });

      await updateDoc(doc(db, 'student_profiles', student.id), {
        claimedGifts: updatedGifts
      });

      showSuccess(`Voucher "${voucher.title}" successfully redeemed for ${student.name}!`);
      setVerifiedVoucherResult({
        student,
        voucher: { ...voucher, redeemedAt: new Date().toISOString() }
      });
    } catch (err) {
      console.error(err);
      showError("Failed to redeem voucher.");
    }
    setIsRedeemingVoucher(false);
  };

  const generateAIFeedback = async () => {
    if (!feedbackModal) return;
    setIsGeneratingFeedback(true);
    try {
      const prompt = `Write a short, direct feedback message (2-3 sentences max) to a student named ${feedbackModal.name}. 
      Their current average is ${feedbackModal.average || 0}%, total points are ${feedbackModal.points || 0}, and they have taken ${feedbackModal.quizzesTaken || 0} quizzes. 
      The tone of the feedback should be "${feedbackTone}".
      Do not include any placeholders like [Teacher Name], just the message. Make it conversational and natural.`;
      
      const response = await generateGeminiResponse(prompt);
      setFeedbackText(response);
    } catch (err) {
      console.error(err);
      setFeedbackText("Failed to generate feedback. Please try again.");
    }
    setIsGeneratingFeedback(false);
  };

  const handleSubmitFeedback = async () => {
    if (!feedbackModal?.profileId || !feedbackText.trim()) return;
    setIsSubmittingFeedback(true);
    try {
      const messagesRef = collection(db, 'student_profiles', feedbackModal.profileId, 'messages');
      await addDoc(messagesRef, {
        text: feedbackText.trim(),
        senderId: auth.currentUser?.uid,
        senderName: 'Teacher',
        sentAt: Date.now(),
        read: false
      });
      showSuccess("Feedback sent to student successfully.");
      setFeedbackModal(null);
      setFeedbackText('');
    } catch (err) {
      console.error(err);
      showError("Failed to send feedback.");
    }
    setIsSubmittingFeedback(false);
  };

const safeISOString = (val: any): string => {
  if (!val) return new Date().toISOString();
  if (typeof val === 'number') {
    const d = new Date(val);
    return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
  }
  if (typeof val === 'string') {
    const d = new Date(val);
    return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
  }
  if (val && typeof val.toDate === 'function') {
    try {
      return val.toDate().toISOString();
    } catch (e) {
      return new Date().toISOString();
    }
  }
  if (val && typeof val.seconds === 'number') {
    return new Date(val.seconds * 1000).toISOString();
  }
  return new Date().toISOString();
};

  useEffect(() => {
    const teacherId = auth.currentUser?.uid;
    const q = teacherId
      ? query(collection(db, 'active_quizzes'), where('teacherId', '==', teacherId))
      : collection(db, 'active_quizzes');

    const unsubQuizzes = onSnapshot(q, (snapshot) => {
      const activeEntries: HistoryEntry[] = snapshot.docs.map(d => {
        const quiz: any = d.data();
        const studentMap: Record<string, any> = { ...(quiz.students || {}) };
        return {
          id: `active_${d.id}`,
          type: 'quiz_result',
          date: safeISOString(quiz.createdAt),
          topic: quiz.topic || quiz.title || 'Active Quiz',
          grade: quiz.gradeLevel || quiz.grade || 'General',
          data: {
            quizPin: d.id,
            quizId: d.id,
            questions: quiz.questions || [],
            students: studentMap,
            isLiveActive: true
          }
        };
      });
      setActiveQuizzesData(activeEntries);
    }, (err) => {
      console.warn("Active quizzes listener warning:", err);
    });

    return () => unsubQuizzes();
  }, []);

  const quizResults = useMemo(() => {
    try {
      const historical = (history || [])
        .filter(h => h && h.type === 'quiz_result' && h.data)
        .sort((a, b) => {
          const tA = new Date(safeISOString(a.date)).getTime();
          const tB = new Date(safeISOString(b.date)).getTime();
          return tA - tB;
        });

      // Deduplicate historical entries by quiz PIN/ID
      const seenIds = new Set<string>();
      const dedupedHistorical: HistoryEntry[] = [];
      historical.forEach(h => {
        const qId = h.data?.quizId || h.data?.quizPin || h.data?.pin || h.id;
        if (qId && seenIds.has(String(qId))) return;
        if (qId) seenIds.add(String(qId));
        dedupedHistorical.push(h);
      });

      // Exclude active quizzes that are already present in historical
      const nonDuplicateActive = activeQuizzesData.filter(active => {
        const pin = String(active.data?.quizPin || active.data?.quizId || active.id.replace('active_', ''));
        return !seenIds.has(pin);
      });

      return [...dedupedHistorical, ...nonDuplicateActive];
    } catch (err) {
      console.error("Error computing quizResults:", err);
      return activeQuizzesData;
    }
  }, [history, activeQuizzesData]);

  useEffect(() => {
    const userUid = auth.currentUser?.uid;
    if (!userUid) return;

    const q1 = query(collection(db, 'student_profiles'), where('teacherIds', 'array-contains', userUid));
    const unsub = onSnapshot(q1, snap => {
      const list: any[] = [];
      snap.docs.forEach(d => {
        list.push({ id: d.id, ...d.data() });
      });
      setFirestoreProfiles(list);
    }, err => {
      const q2 = query(collection(db, 'student_profiles'), where('teacherId', '==', userUid));
      onSnapshot(q2, snap => {
        const list: any[] = [];
        snap.docs.forEach(d => {
          list.push({ id: d.id, ...d.data() });
        });
        setFirestoreProfiles(list);
      });
    });
    return () => unsub();
  }, []);

  // Load this teacher's real classes from Firestore
  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const q = query(collection(db, 'classes'), where('teacherId', '==', uid));
    const unsub = onSnapshot(q, snap => {
      setTeacherClasses(snap.docs.map(d => ({ id: d.id, ...d.data() } as ClassDef)));
    }, err => console.warn('Teacher classes listener:', err));
    return () => unsub();
  }, []);

  const { 
    totalQuizzes, 
    avgScore, 
    timeSeriesData, 
    weakTopics,
    topByPoints,
    topByAverage,
    needsSupport,
    onTrack,
    excelling,
    allStudents
  } = useMemo(() => {
    try {
      let totalScore = 0;
      let totalQuestions = 0;
      
      const weakTopicsMap: Record<string, number> = {}; 
      
      const studentsMap: Record<string, { 
        profileId?: string;
        name: string; 
        avatar: string; 
        points: number; 
        totalCorrect: number; 
        totalMax: number; 
        quizzesTaken: number;
        modulesCompleted: number;
        grade: string;
      }> = {};

      const activeProfileIds = new Set((firestoreProfiles || []).map(fp => fp.id));
      const activeProfileNames = new Set((firestoreProfiles || []).map(fp => (fp.realName || fp.name || '').toLowerCase()));

      (firestoreProfiles || []).forEach(fp => {
        if (!fp) return;
        const key = fp.id || fp.realName || fp.name;
        if (!key) return;

        const modCount = Array.isArray(fp.completedModules) ? fp.completedModules.length : (Number(fp.modulesCompleted) || 0);

        studentsMap[key] = {
          profileId: fp.id || undefined,
          name: fp.realName || fp.name || 'Student',
          avatar: fp.avatar || 'Nova',
          points: Number(fp.totalPoints) || 0,
          totalCorrect: 0,
          totalMax: 0,
          quizzesTaken: 0, // MUST start at 0 so quiz processing accurately counts completed quizzes
          modulesCompleted: modCount,
          grade: fp.grade || fp.assignedClass || 'General'
        };
      });

      const timeSeriesData: any[] = [];

      (quizResults || []).forEach((entry, index) => {
        if (!entry || !entry.data) return;
        const qz = entry.data; 
        const questionsArr = Array.isArray(qz.questions) ? qz.questions : [];
        const qCount = questionsArr.length || 1;
        const studentObj = qz.students || {};
        const studentValues = Object.values(studentObj);
        
        let qzScore = 0;
        let qzMax = qCount * (studentValues.length || 1);
        
        studentValues.forEach((s: any) => {
          if (!s) return;
          const score = Number(s.score) || 0;

          const rawName = (s.realName || s.name || '').trim();
          const sName = rawName.toLowerCase();
          const sId = s.profileId;

          // Skip invalid/unnamed/placeholder guest submissions without a valid student profile or name
          if (!sId && (!rawName || sName === 'student' || sName === 'guest' || sName === 'anonymous' || sName === 'unnamed')) {
            return;
          }

          // If teacher has registered active profiles, exclude any student profiles not in the active registered set
          if (activeProfileIds.size > 0) {
            const isRegistered = (sId && activeProfileIds.has(sId)) || (sName && activeProfileNames.has(sName));
            if (!isRegistered) return; // Skip unregistered / deleted students!
          }
          
          qzScore += score;
          const studentKey = sId || rawName;
          if (!studentKey) return;
          const studentGrade = entry.grade || qz.grade || 'General';
          
          if (!studentsMap[studentKey]) {
            studentsMap[studentKey] = {
              profileId: s.profileId,
              name: rawName,
              avatar: s.avatar || 'Nova',
              points: 0,          // will be set from Firestore profile; don't accumulate from quiz submissions
              totalCorrect: score,
              totalMax: qCount,
              quizzesTaken: 1,
              modulesCompleted: 0,
              grade: studentGrade
            };
          } else {
            // Only accumulate quiz accuracy data — NOT points (those come from Firestore profile)
            studentsMap[studentKey].totalCorrect += score;
            studentsMap[studentKey].totalMax += qCount;
            studentsMap[studentKey].quizzesTaken += 1;
          }
          
          if (s.answers && Array.isArray(questionsArr)) {
            questionsArr.forEach((q: any, idx: number) => {
               if (q && q.question && s.answers[idx] !== q.correctAnswer) {
                  weakTopicsMap[q.question] = (weakTopicsMap[q.question] || 0) + 1;
               }
            });
          }
        });

        totalScore += qzScore;
        totalQuestions += qzMax;

        let dateStr = 'Recent';
        try {
          if (entry.date) {
            const d = new Date(safeISOString(entry.date));
            if (!isNaN(d.getTime())) {
              dateStr = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
            }
          }
        } catch (e) {}

        const rawTopic = (entry.topic || qz.topic || 'Quiz').toString();
        const topicStr = rawTopic.length > 15 ? rawTopic.substring(0, 15) + '...' : rawTopic;

        const dataPoint: any = {
          name: `Q${index + 1}`,
          date: dateStr,
          topic: topicStr,
          score: qzMax > 0 ? Math.round((qzScore / qzMax) * 100) : 0
        };

        studentValues.forEach((s: any) => {
          if (!s) return;
          const rawName = (s.realName || s.name || '').trim();
          const sName = rawName.toLowerCase();
          const sId = s.profileId;
          if (!sId && (!rawName || sName === 'student' || sName === 'guest' || sName === 'anonymous' || sName === 'unnamed')) return;
          if (activeProfileIds.size > 0) {
            const isRegistered = (sId && activeProfileIds.has(sId)) || (sName && activeProfileNames.has(sName));
            if (!isRegistered) return;
          }
          const studentKey = sId || rawName;
          if (!studentKey) return;
          const score = Number(s.score) || 0;
          dataPoint[studentKey] = qCount > 0 ? Math.round((score / qCount) * 100) : 0;
        });
        
        timeSeriesData.push(dataPoint);
      });

      const avgScore = totalQuestions > 0 ? Math.round((totalScore / totalQuestions) * 100) : 0;

      const sortedWeak = Object.entries(weakTopicsMap)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([q, misses]) => ({ question: q, misses }));

      const allStudents = Object.values(studentsMap).map(s => {
        const fp = s.profileId ? firestoreProfiles.find((p: any) => p.id === s.profileId) : null;
        const modCount = fp ? (Array.isArray(fp.completedModules) ? fp.completedModules.length : (Number(fp.modulesCompleted) || s.modulesCompleted || 0)) : (s.modulesCompleted || 0);
        return {
          ...s,
          points: fp ? (Number(fp.totalPoints) || s.points) : s.points,
          modulesCompleted: modCount,
          // -1 means "no quiz data" — student has never taken a quiz
          average: s.totalMax > 0 ? Math.round((s.totalCorrect / s.totalMax) * 100) : -1
        };
      });

      const topByPoints = [...allStudents].sort((a, b) => b.points - a.points).slice(0, 3);
      const topByAverage = [...allStudents.filter(s => s.quizzesTaken > 0)].sort((a, b) => b.average - a.average || b.points - a.points).slice(0, 3);
      
      const needsSupport = [...allStudents.filter(s => s.average < 60)].sort((a, b) => a.average - b.average);
      const onTrack = [...allStudents.filter(s => s.average >= 60 && s.average < 85)].sort((a, b) => b.average - a.average);
      const excelling = [...allStudents.filter(s => s.average >= 85)].sort((a, b) => b.average - a.average);

      return { 
        totalQuizzes: (quizResults || []).length, 
        avgScore, 
        timeSeriesData, 
        weakTopics: sortedWeak,
        topByPoints,
        topByAverage,
        needsSupport,
        onTrack,
        excelling,
        allStudents
      };
    } catch (err) {
      console.error("Error computing ClassAnalytics data:", err);
      return { 
        totalQuizzes: 0, 
        avgScore: 0, 
        timeSeriesData: [], 
        weakTopics: [],
        topByPoints: [],
        topByAverage: [],
        needsSupport: [],
        onTrack: [],
        excelling: [],
        allStudents: []
      };
    }
  }, [quizResults, firestoreProfiles, liveProfiles]);

  const generateActionPlan = async () => {
    setIsGenerating(true);
    try {
      const needsSupportNames = needsSupport.map((s: any) => `${s.name} (${s.average}%)`).join(', ');
      const weakTopicsList = weakTopics.map((w: any) => w.question).join(', ');
       
      const prompt = `You are an expert instructional coach analyzing class data.
Students needing support: ${needsSupportNames || 'None currently'}.
Most missed concepts: ${weakTopicsList || 'None currently'}.

Provide a concise, 3-step action plan to help the teacher address these gaps this week. Use clear markdown formatting.`;

      const result = await generateGeminiResponse(prompt);
      setActionPlan(result);
    } catch (err) {
       console.error("Error generating action plan:", err);
       setActionPlan("Failed to generate action plan. Please try again.");
    } finally {
       setIsGenerating(false);
    }
  };

  const handleGenerateMiniLesson = async (question: string) => {
    setIsGeneratingMiniLesson(question);
    try {
       const prompt = `You are an expert teacher. Several students missed the following question on a recent quiz: "${question}". Create a 5-minute engaging mini-lesson or reteaching activity to help students grasp this concept. Keep it concise, interactive, and format it in Markdown.`;
       const result = await generateGeminiResponse(prompt);
       setMiniLessonModal({ question, content: result });
    } catch (e) {
       console.error(e);
       showError("Failed to generate mini-lesson");
    } finally {
       setIsGeneratingMiniLesson(null);
    }
  };

  const handleExportPDF = () => {
    if (!actionPlan) return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    
    printWindow.document.write(`
      <html>
        <head>
          <title>AI Class Remedial Plan</title>
          <style>
            body { font-family: system-ui, -apple-system, sans-serif; line-height: 1.6; padding: 40px; color: #111827; max-width: 800px; margin: 0 auto; }
            h1 { color: #4f46e5; border-bottom: 2px solid #e5e7eb; padding-bottom: 10px; margin-bottom: 20px; }
            strong { color: #1f2937; }
            @media print {
              body { padding: 0; }
              .no-print { display: none; }
            }
          </style>
        </head>
        <body>
          <h1>AI Class Remedial Plan</h1>
          <p><strong>Date:</strong> ${new Date().toLocaleDateString()}</p>
          <div style="margin-top: 30px;">
            ${actionPlan.replace(/\n/g, '<br />').replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')}
          </div>
          <button class="no-print" onclick="window.print()" style="margin-top: 40px; padding: 10px 20px; background: #4f46e5; color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: bold;">Print / Save as PDF</button>
          <script>
            window.onload = () => setTimeout(() => window.print(), 500);
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const sortedAndFilteredStudents = useMemo(() => {
    let result = [...allStudents];

    // Filter by selected class (using real class studentIds)
    if (selectedClassFilter !== 'ALL') {
      const selectedClass = teacherClasses.find(c => c.id === selectedClassFilter);
      if (selectedClass) {
        const classStudentIds = new Set(selectedClass.studentIds || []);
        result = result.filter(s => s.profileId && classStudentIds.has(s.profileId));
      }
    }

    if (selectedTierFilter === 'EXCELLING') {
      result = result.filter(s => s.average >= 85);
    } else if (selectedTierFilter === 'ON_TRACK') {
      result = result.filter(s => s.average >= 60 && s.average < 85);
    } else if (selectedTierFilter === 'NEEDS_SUPPORT') {
      result = result.filter(s => s.average >= 0 && s.average < 60);
    } else if (selectedTierFilter === 'PENDING') {
      result = result.filter(s => s.average < 0);
    }
    if (searchQuery) {
      result = result.filter(s => s.name.toLowerCase().includes(searchQuery.toLowerCase()));
    }
    result.sort((a: any, b: any) => {
      let aVal = a[sortConfig.key] ?? 0;
      let bVal = b[sortConfig.key] ?? 0;
      if (typeof aVal === 'string') {
         return sortConfig.direction === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      }
      return sortConfig.direction === 'asc' ? aVal - bVal : bVal - aVal;
    });
    return result;
  }, [allStudents, selectedClassFilter, selectedTierFilter, searchQuery, sortConfig, teacherClasses]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedClassFilter, selectedTierFilter, sortConfig]);

  const totalPages = Math.ceil(sortedAndFilteredStudents.length / itemsPerPage) || 1;
  const paginatedStudents = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return sortedAndFilteredStudents.slice(start, start + itemsPerPage);
  }, [sortedAndFilteredStudents, currentPage, itemsPerPage]);

  // Performance groupings scoped to currently selected class + tier filter
  const classStudents = useMemo(() => {
    // Base: all students filtered by selected class (ignore tier/search for grouping counts)
    let base = [...allStudents];
    if (selectedClassFilter !== 'ALL') {
      const selectedClass = teacherClasses.find(c => c.id === selectedClassFilter);
      if (selectedClass) {
        const classStudentIds = new Set(selectedClass.studentIds || []);
        base = base.filter(s => s.profileId && classStudentIds.has(s.profileId));
      }
    }
    return base;
  }, [allStudents, selectedClassFilter, teacherClasses]);

  const displayExcelling = useMemo(() =>
    [...classStudents.filter(s => (s as any).average >= 85)].sort((a: any, b: any) => b.average - a.average),
    [classStudents]);
  const displayOnTrack = useMemo(() =>
    [...classStudents.filter(s => (s as any).average >= 60 && (s as any).average < 85)].sort((a: any, b: any) => b.average - a.average),
    [classStudents]);
  // average === -1 means no quiz data; exclude those students from Needs Support too
  const displayNeedsSupport = useMemo(() =>
    [...classStudents.filter(s => (s as any).average >= 0 && (s as any).average < 60)].sort((a: any, b: any) => a.average - b.average),
    [classStudents]);

  const displayNoQuizData = useMemo(() =>
    [...classStudents.filter(s => (s as any).average < 0)].sort((a: any, b: any) => (a.name || '').localeCompare(b.name || '')),
    [classStudents]);

  // Class-scoped podium
  const displayTopByPoints = useMemo(() =>
    [...classStudents].sort((a: any, b: any) => b.points - a.points).slice(0, 3),
    [classStudents]);
  const displayTopByAverage = useMemo(() =>
    [...classStudents.filter((s: any) => s.quizzesTaken > 0)].sort((a: any, b: any) => b.average - a.average || b.points - a.points).slice(0, 3),
    [classStudents]);

  // Class-scoped quiz results + stats (filter quizResults to only include quizzes that have at least one class student)
  const classStudentProfileIds = useMemo(() => new Set(classStudents.map((s: any) => s.profileId).filter(Boolean)), [classStudents]);
  const classStudentNames = useMemo(() => new Set(classStudents.map((s: any) => (s.name || '').toLowerCase())), [classStudents]);

  const displayQuizResults = useMemo(() => {
    if (selectedClassFilter === 'ALL') return quizResults;
    return quizResults.filter(entry => {
      const studentObj = entry?.data?.students || {};
      return Object.values(studentObj).some((s: any) => {
        if (!s) return false;
        const sId = s.profileId;
        const sName = (s.name || s.realName || '').toLowerCase();
        return (sId && classStudentProfileIds.has(sId)) || (!sId && sName && classStudentNames.has(sName));
      });
    });
  }, [quizResults, selectedClassFilter, classStudentProfileIds, classStudentNames]);

  const { displayAvgScore, displayWeakTopics, displayTimeSeriesData } = useMemo(() => {
    try {
      let tScore = 0; let tMax = 0;
      const wMap: Record<string, { misses: number; attempts: number }> = {};
      const tsd: any[] = [];
      displayQuizResults.forEach((entry, idx) => {
        if (!entry?.data) return;
        const qz = entry.data;
        const questionsArr = Array.isArray(qz.questions) ? qz.questions : [];
        const qCount = questionsArr.length || 1;
        const studentValues = Object.values(qz.students || {});
        let qzScore = 0; let qzMax = 0;
        studentValues.forEach((s: any) => {
          if (!s) return;
          const rawName = (s.realName || s.name || '').trim();
          const sName = rawName.toLowerCase();
          const sId = s.profileId;
          if (!sId && (!rawName || sName === 'student' || sName === 'guest' || sName === 'anonymous' || sName === 'unnamed')) return;

          const inClass = selectedClassFilter === 'ALL' || (sId && classStudentProfileIds.has(sId)) || (sName && classStudentNames.has(sName));
          if (!inClass) return;
          qzScore += Number(s.score) || 0;
          qzMax += qCount;
          if (s.answers && Array.isArray(questionsArr)) {
            questionsArr.forEach((q: any, i: number) => {
              if (q?.question) {
                if (!wMap[q.question]) {
                  wMap[q.question] = { misses: 0, attempts: 0 };
                }
                wMap[q.question].attempts += 1;
                if (s.answers[i] !== q.correctAnswer) {
                  wMap[q.question].misses += 1;
                }
              }
            });
          }
        });
        tScore += qzScore; tMax += qzMax;
        let dateStr = 'Recent';
        try { const d = new Date(safeISOString(entry.date)); if (!isNaN(d.getTime())) dateStr = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); } catch {}
        const rawTopic = (entry.topic || qz.topic || 'Quiz').toString();
        const topicStr = rawTopic.length > 15 ? rawTopic.substring(0, 15) + '...' : rawTopic;
        const dp: any = { name: `Q${idx + 1}`, date: dateStr, topic: topicStr, score: qzMax > 0 ? Math.round((qzScore / qzMax) * 100) : 0 };
        studentValues.forEach((s: any) => {
          if (!s) return;
          const rawName = (s.realName || s.name || '').trim();
          const sName = rawName.toLowerCase();
          const sId = s.profileId;
          if (!sId && (!rawName || sName === 'student' || sName === 'guest' || sName === 'anonymous' || sName === 'unnamed')) return;

          const inClass = selectedClassFilter === 'ALL' || (sId && classStudentProfileIds.has(sId)) || (sName && classStudentNames.has(sName));
          if (!inClass) return;
          const key = sId || rawName;
          dp[key] = qCount > 0 ? Math.round((Number(s.score) || 0) / qCount * 100) : 0;
        });
        tsd.push(dp);
      });
      const displayWeakTopics = Object.entries(wMap)
        .filter(([_, data]) => data.misses > 0)
        .sort((a, b) => b[1].misses - a[1].misses)
        .slice(0, 5)
        .map(([q, data]) => ({
          question: q,
          misses: data.misses,
          attempts: data.attempts,
          missRate: data.attempts > 0 ? Math.round((data.misses / data.attempts) * 100) : 0
        }));
      const displayAvgScore = tMax > 0 ? Math.round((tScore / tMax) * 100) : 0;
      return { displayAvgScore, displayWeakTopics, displayTimeSeriesData: tsd };
    } catch { return { displayAvgScore: avgScore, displayWeakTopics: weakTopics, displayTimeSeriesData: timeSeriesData }; }
  }, [displayQuizResults, selectedClassFilter, classStudentProfileIds, classStudentNames, avgScore, weakTopics, timeSeriesData]);

  const isDark = activeTheme ? isDarkTheme(activeTheme.id) : true;

  if (allStudents.length === 0 && quizResults.length === 0) {
    return (
      <div className={`flex-1 overflow-y-auto ${activeTheme.bgBody} p-6 md:p-12 flex items-center justify-center`}>
        <div className={`w-full max-w-2xl p-10 md:p-14 text-center rounded-3xl border shadow-xl ${activeTheme.cardBg} ${activeTheme.cardBorder} animate-fade-in`}>
          <div className={`w-20 h-20 mx-auto mb-6 rounded-2xl flex items-center justify-center border ${activeTheme.inputBg} ${activeTheme.cardBorder}`}>
            <Brain size={40} className={activeTheme.primaryText} />
          </div>
          <h2 className={`text-2xl font-black ${activeTheme.textBody} mb-2 tracking-tight`}>No Class Leaderboard Data Yet</h2>
          <p className={`max-w-md mx-auto text-sm leading-relaxed ${activeTheme.textMuted}`}>
            Register student accounts or host live quizzes with your classes to start populating student rankings and real-time leaderboards.
          </p>
        </div>
      </div>
    );
  }

  const handleSort = (key: string) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  return (
    <div className={`flex-1 overflow-y-auto p-4 md:p-8 ${activeTheme.bgBody}`}>
      <div className="max-w-7xl mx-auto space-y-8">
        
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div className="flex items-center gap-4">
            <div className="p-4 bg-indigo-500 rounded-2xl text-white shadow-xl shadow-indigo-500/20">
              <TrendingUp size={28} />
            </div>
            <div>
              <h1 className={`text-3xl md:text-4xl font-black tracking-tight ${activeTheme.textBody}`}>Class Analytics</h1>
              <p className={`font-medium mt-1 ${activeTheme.textMuted}`}>Long-term performance tracking & insights</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
             {/* Class Selector Dropdown */}
             <div className={`px-4 py-2.5 rounded-2xl border ${activeTheme.cardBg} ${activeTheme.cardBorder} flex items-center gap-2 shadow-sm`}>
                <Award size={18} className="text-amber-500 shrink-0" />
                <span className={`text-xs font-bold ${activeTheme.textMuted} hidden sm:inline`}>Class:</span>
                 <select 
                   value={selectedClassFilter} 
                   onChange={(e) => setSelectedClassFilter(e.target.value)}
                   className={`text-xs font-black rounded-lg p-1.5 ${activeTheme.inputBg} ${activeTheme.cardBorder} ${activeTheme.textBody} border focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer`}
                 >
                   <option value="ALL">All My Classes</option>
                   {[...teacherClasses].sort((a, b) => a.name.localeCompare(b.name)).map(c => (
                     <option key={c.id} value={c.id}>
                       {c.name}{c.gradeLevel ? ` · ${c.gradeLevel}` : ''}{c.subject ? ` · ${c.subject}` : ''}
                     </option>
                   ))}
                 </select>
             </div>

             <div className={`px-5 py-3 rounded-2xl border ${activeTheme.cardBg} ${activeTheme.cardBorder} flex items-center gap-4`}>
                <div className="flex flex-col">
                  <span className={`text-xs font-bold uppercase tracking-wider ${activeTheme.textMuted}`}>Total Quizzes</span>
                  <span className={`text-2xl font-black ${activeTheme.textBody}`}>{displayQuizResults.length}</span>
                </div>
                <div className="w-px h-8 bg-slate-200 dark:bg-slate-700"></div>
                <div className="flex flex-col">
                   <span className={`text-xs font-bold uppercase tracking-wider ${activeTheme.textMuted}`}>Class Avg</span>
                   <span className={`text-2xl font-black ${displayAvgScore >= 70 ? 'text-emerald-500' : 'text-amber-500'}`}>{displayAvgScore}%</span>
                 </div>
                 <div className="w-px h-8 bg-slate-200 dark:bg-slate-700"></div>
                 <div className="flex flex-col">
                   <span className={`text-xs font-bold uppercase tracking-wider ${activeTheme.textMuted}`}>Modules Done</span>
                   <span className="text-2xl font-black text-indigo-500">{classStudents.reduce((sum: number, s: any) => sum + (s.modulesCompleted || 0), 0)}</span>
                 </div>
              </div>
          </div>
        </header>

        {/* Top Section: Podium & Trend */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Hall of Fame Podium */}
          <div className={`lg:col-span-1 p-6 rounded-3xl border ${theme.cardBg} ${theme.cardBorder} flex flex-col items-center justify-center relative overflow-hidden`}>
             <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/10 rounded-bl-full blur-2xl"></div>
             <div className="flex justify-between items-center w-full mb-8 z-10">
               <h3 className={`font-bold ${theme.textMuted} uppercase tracking-wider text-xs flex items-center gap-2`}>
                 <Trophy size={16} className="text-amber-500" /> All-Time Hall of Fame
               </h3>
               <div className="flex bg-slate-200 dark:bg-slate-800 rounded-lg p-1 shadow-inner">
                 <button 
                   onClick={() => setLeaderboardMetric('points')}
                   className={`text-[10px] uppercase tracking-wider font-bold px-3 py-1.5 rounded-md transition-all ${leaderboardMetric === 'points' ? 'bg-white dark:bg-slate-700 shadow-sm text-amber-500' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
                 >
                   Points
                 </button>
                 <button 
                   onClick={() => setLeaderboardMetric('average')}
                   className={`text-[10px] uppercase tracking-wider font-bold px-3 py-1.5 rounded-md transition-all ${leaderboardMetric === 'average' ? 'bg-white dark:bg-slate-700 shadow-sm text-emerald-500' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
                 >
                   Average
                 </button>
               </div>
             </div>

             {(() => {
               const topStudents = leaderboardMetric === 'points' ? displayTopByPoints : displayTopByAverage;
               return topStudents.length > 0 ? (
                  <div className="flex items-end justify-center gap-4 w-full h-[280px] mt-auto pb-4">
                   {/* Silver */}
                   <div className="flex flex-col items-center w-1/3 z-10">
                     {topStudents[1] && (
                       <>
                         <div className="mb-2"><AvatarDisplay avatar={topStudents[1].avatar} className="w-12 h-12 text-2xl" /></div>
                         <p className={`font-bold text-sm ${theme.textBody} truncate w-full text-center`}>{topStudents[1].name}</p>
                         <p className="text-xs text-slate-400 font-black mb-2">{leaderboardMetric === 'points' ? `${topStudents[1].points} pts` : `${topStudents[1].average}%`}</p>
                         <div className="w-full bg-gradient-to-t from-slate-400 to-slate-300 h-24 rounded-t-xl flex items-center justify-center shadow-lg border-x border-t border-slate-200">
                            <span className="text-2xl font-black text-white/50">2</span>
                         </div>
                       </>
                     )}
                   </div>
                   {/* Gold */}
                   <div className="flex flex-col items-center w-1/3 z-20">
                     {topStudents[0] && (
                       <>
                         <div className="mb-2 relative">
                           <Trophy size={20} className="text-amber-400 absolute -top-5 left-1/2 -translate-x-1/2 drop-shadow-md" fill="currentColor" />
                           <AvatarDisplay avatar={topStudents[0].avatar} className="w-16 h-16 text-3xl ring-4 ring-amber-400 ring-offset-2 dark:ring-offset-[#111422]" />
                         </div>
                         <p className={`font-black text-base ${theme.textBody} truncate w-full text-center text-amber-500`}>{topStudents[0].name}</p>
                         <p className="text-xs text-amber-500 font-black mb-2">{leaderboardMetric === 'points' ? `${topStudents[0].points} pts` : `${topStudents[0].average}%`}</p>
                         <div className="w-full bg-gradient-to-t from-amber-400 to-amber-300 h-32 rounded-t-xl flex items-center justify-center shadow-xl border-x border-t border-amber-200">
                            <span className="text-4xl font-black text-white/50">1</span>
                         </div>
                       </>
                     )}
                   </div>
                   {/* Bronze */}
                   <div className="flex flex-col items-center w-1/3 z-10">
                     {topStudents[2] && (
                       <>
                         <div className="mb-2"><AvatarDisplay avatar={topStudents[2].avatar} className="w-12 h-12 text-2xl" /></div>
                         <p className={`font-bold text-sm ${theme.textBody} truncate w-full text-center`}>{topStudents[2].name}</p>
                         <p className="text-xs text-orange-400 font-black mb-2">{leaderboardMetric === 'points' ? `${topStudents[2].points} pts` : `${topStudents[2].average}%`}</p>
                         <div className="w-full bg-gradient-to-t from-orange-400 to-orange-300 h-20 rounded-t-xl flex items-center justify-center shadow-lg border-x border-t border-orange-200">
                            <span className="text-2xl font-black text-white/50">3</span>
                         </div>
                       </>
                     )}
                   </div>
                 </div>
               ) : (
                <div className="m-auto text-center opacity-50">
                   <Users size={32} className="mx-auto mb-2" />
                   <p className="text-sm font-medium">No students yet</p>
                </div>
               );
             })()}
          </div>

          {/* Performance Trend */}
          <div className={`lg:col-span-2 p-6 rounded-3xl border ${theme.cardBg} ${theme.cardBorder} flex flex-col`}>
            <div className="flex justify-between items-center mb-6">
              <h3 className={`font-bold ${theme.textMuted} uppercase tracking-wider text-xs flex items-center gap-2`}>
                 <TrendingUp size={16} className="text-emerald-500" /> Performance Over Time
              </h3>
              <select 
                value={selectedStudent} 
                onChange={(e) => setSelectedStudent(e.target.value)}
                className={`text-sm rounded-lg p-2 ${theme.inputBg} ${theme.cardBorder} ${theme.textBody} border focus:outline-none focus:border-emerald-500 font-medium`}
              >
                <option value="ALL">Whole Class Average</option>
                {[...classStudents].sort((a: any, b: any) => (a.name || '').localeCompare(b.name || '')).map((s: any) => (
                  <option key={s.profileId || s.name} value={s.profileId || s.name}>{s.name}</option>
                ))}
              </select>
            </div>
            <div className="flex-1 min-h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={displayTimeSeriesData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#2a3154' : '#e1e7f0'} vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#64748b', fontWeight: 600 }} axisLine={false} tickLine={false} dy={10} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#64748b', fontWeight: 600 }} axisLine={false} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: isDark ? '#1e243d' : 'white', borderColor: isDark ? '#2a3154' : '#e1e7f0', borderRadius: '12px', fontWeight: 'bold', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                    itemStyle={{ color: '#6366f1' }}
                    labelStyle={{ color: isDark ? '#94a3b8' : '#64748b', marginBottom: '4px' }}
                    formatter={(value: any, name: any) => {
                       if (name === 'score') return [`${value}%`, 'Class Average'];
                       const st = classStudents.find((s: any) => (s.profileId || s.name) === name);
                       return [`${value}%`, st ? (st as any).name : 'Score'];
                    }}
                    labelFormatter={(label: any, payload: readonly any[]) => payload[0]?.payload.topic || label}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="score" 
                    stroke={selectedStudent === 'ALL' ? "#6366f1" : "#94a3b8"} 
                    strokeWidth={selectedStudent === 'ALL' ? 4 : 2} 
                    strokeDasharray={selectedStudent !== 'ALL' ? "5 5" : undefined}
                    dot={selectedStudent === 'ALL' ? { r: 5, strokeWidth: 2, fill: isDark ? '#111422' : 'white' } : false} 
                    activeDot={selectedStudent === 'ALL' ? { r: 7, strokeWidth: 0, fill: '#6366f1' } : false}
                  />
                  {selectedStudent !== 'ALL' && (
                    <Line 
                      type="monotone" 
                      dataKey={selectedStudent} 
                      stroke="#10b981" 
                      strokeWidth={4} 
                      dot={{ r: 5, strokeWidth: 2, fill: isDark ? '#111422' : 'white' }} 
                      activeDot={{ r: 7, strokeWidth: 0, fill: '#10b981' }}
                      connectNulls
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

        </div>

        {/* Middle Section: Student Insights */}
        <div className={`p-6 rounded-3xl border ${theme.cardBg} ${theme.cardBorder}`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h3 className={`font-bold ${theme.textMuted} uppercase tracking-wider text-xs flex items-center gap-2`}>
                 <Target size={16} className="text-blue-500" /> Student Performance Groupings
              </h3>
              <p className={`text-xs ${theme.textMuted} mt-1`}>Real-time mastery breakdown across all class members</p>
            </div>
            {classStudents.length > 0 && (
              <div className="flex items-center gap-2 text-xs font-bold">
                <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-500">{Math.round((displayExcelling.length / classStudents.length) * 100)}% Excelling</span>
                <span className="px-2.5 py-1 rounded-lg bg-blue-500/10 text-blue-500">{Math.round((displayOnTrack.length / classStudents.length) * 100)}% On Track</span>
                <span className="px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-500">{Math.round((displayNeedsSupport.length / classStudents.length) * 100)}% Needs Support</span>
                {displayNoQuizData.length > 0 && (
                  <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-500">{Math.round((displayNoQuizData.length / classStudents.length) * 100)}% Pending</span>
                )}
              </div>
            )}
          </div>

          {/* Visual Distribution Bar */}
          {classStudents.length > 0 && (
            <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden flex mb-6 shadow-inner">
              <div style={{ width: `${(displayExcelling.length / classStudents.length) * 100}%` }} className="bg-emerald-500 h-full transition-all duration-500" title={`Excelling: ${displayExcelling.length}`}></div>
              <div style={{ width: `${(displayOnTrack.length / classStudents.length) * 100}%` }} className="bg-blue-500 h-full transition-all duration-500" title={`On Track: ${displayOnTrack.length}`}></div>
              <div style={{ width: `${(displayNeedsSupport.length / classStudents.length) * 100}%` }} className="bg-rose-500 h-full transition-all duration-500" title={`Needs Support: ${displayNeedsSupport.length}`}></div>
              <div style={{ width: `${(displayNoQuizData.length / classStudents.length) * 100}%` }} className="bg-amber-400 h-full transition-all duration-500" title={`Pending: ${displayNoQuizData.length}`}></div>
            </div>
          )}
          
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
             {/* Excelling */}
             <div className={`p-5 rounded-2xl border ${theme.inputBg} ${theme.cardBorder} flex flex-col justify-between`}>
                <div>
                  <div className="flex items-center gap-2 mb-4">
                     <div className="w-3 h-3 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]"></div>
                     <h4 className={`font-bold text-sm ${theme.textBody}`}>Excelling (85%+)</h4>
                     <span className="ml-auto text-xs font-black px-2 py-0.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-full">{displayExcelling.length}</span>
                  </div>
                  <div className="space-y-2">
                    {displayExcelling.length > 0 ? displayExcelling.map((s: any) => (
                      <div 
                        key={s.profileId || s.name} 
                        onClick={() => setStudentDetailModal(s)}
                        className={`p-2 rounded-xl border ${theme.cardBg} ${theme.cardBorder} flex items-center justify-between group hover:border-emerald-500/50 cursor-pointer transition-all shadow-sm`}
                      >
                         <div className="flex items-center gap-2 min-w-0">
                           <AvatarDisplay avatar={s.avatar} className="w-7 h-7 text-xs shrink-0" />
                           <div className="truncate">
                             <p className={`text-xs font-bold ${theme.textBody} truncate`}>{s.name}</p>
                             <p className={`text-[10px] ${theme.textMuted}`}>{s.quizzesTaken} quiz{s.quizzesTaken === 1 ? '' : 'zes'} • {s.modulesCompleted || 0} mod</p>
                           </div>
                         </div>
                         <div className="flex items-center gap-1 shrink-0">
                           {s.profileId && (
                             <button 
                               onClick={(e) => { e.stopPropagation(); setFeedbackModal({ profileId: s.profileId!, name: s.name, average: s.average, points: s.points, quizzesTaken: s.quizzesTaken }); }} 
                               className="opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-emerald-500/20 text-emerald-500 rounded-lg" 
                               title="Send AI Feedback"
                             >
                               <MessageSquare size={13} />
                             </button>
                           )}
                           <span className="text-xs font-black text-emerald-500 bg-emerald-500/10 px-1.5 py-0.5 rounded-md">{s.average}%</span>
                         </div>
                      </div>
                    )) : <p className={`text-xs py-4 text-center ${theme.textMuted}`}>No students in this tier.</p>}
                  </div>
                </div>
             </div>

             {/* On Track */}
             <div className={`p-5 rounded-2xl border ${theme.inputBg} ${theme.cardBorder} flex flex-col justify-between`}>
                <div>
                  <div className="flex items-center gap-2 mb-4">
                     <div className="w-3 h-3 rounded-full bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.5)]"></div>
                     <h4 className={`font-bold text-sm ${theme.textBody}`}>On Track (60-84%)</h4>
                     <span className="ml-auto text-xs font-black px-2 py-0.5 bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-full">{displayOnTrack.length}</span>
                  </div>
                  <div className="space-y-2">
                    {displayOnTrack.length > 0 ? displayOnTrack.map((s: any) => (
                      <div 
                        key={s.profileId || s.name} 
                        onClick={() => setStudentDetailModal(s)}
                        className={`p-2 rounded-xl border ${theme.cardBg} ${theme.cardBorder} flex items-center justify-between group hover:border-blue-500/50 cursor-pointer transition-all shadow-sm`}
                      >
                         <div className="flex items-center gap-2 min-w-0">
                           <AvatarDisplay avatar={s.avatar} className="w-7 h-7 text-xs shrink-0" />
                           <div className="truncate">
                             <p className={`text-xs font-bold ${theme.textBody} truncate`}>{s.name}</p>
                             <p className={`text-[10px] ${theme.textMuted}`}>{s.quizzesTaken} quiz{s.quizzesTaken === 1 ? '' : 'zes'} • {s.modulesCompleted || 0} mod</p>
                           </div>
                         </div>
                         <div className="flex items-center gap-1 shrink-0">
                           {s.profileId && (
                             <button 
                               onClick={(e) => { e.stopPropagation(); setFeedbackModal({ profileId: s.profileId!, name: s.name, average: s.average, points: s.points, quizzesTaken: s.quizzesTaken }); }} 
                               className="opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-blue-500/20 text-blue-500 rounded-lg" 
                               title="Send AI Feedback"
                             >
                               <MessageSquare size={13} />
                             </button>
                           )}
                           <span className="text-xs font-black text-blue-500 bg-blue-500/10 px-1.5 py-0.5 rounded-md">{s.average}%</span>
                         </div>
                      </div>
                    )) : <p className={`text-xs py-4 text-center ${theme.textMuted}`}>No students in this tier.</p>}
                  </div>
                </div>
             </div>

             {/* Needs Support */}
             <div className={`p-5 rounded-2xl border ${theme.inputBg} ${theme.cardBorder} flex flex-col justify-between`}>
                <div>
                  <div className="flex items-center gap-2 mb-4">
                     <div className="w-3 h-3 rounded-full bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.5)]"></div>
                     <h4 className={`font-bold text-sm ${theme.textBody}`}>Needs Support (&lt;60%)</h4>
                     <span className="ml-auto text-xs font-black px-2 py-0.5 bg-rose-500/10 text-rose-600 dark:text-rose-400 rounded-full">{displayNeedsSupport.length}</span>
                  </div>
                  <div className="space-y-2">
                    {displayNeedsSupport.length > 0 ? displayNeedsSupport.map((s: any) => (
                      <div 
                        key={s.profileId || s.name} 
                        onClick={() => setStudentDetailModal(s)}
                        className={`p-2 rounded-xl border ${theme.cardBg} ${theme.cardBorder} flex items-center justify-between group hover:border-rose-500/50 cursor-pointer transition-all shadow-sm`}
                      >
                         <div className="flex items-center gap-2 min-w-0">
                           <AvatarDisplay avatar={s.avatar} className="w-7 h-7 text-xs shrink-0" />
                           <div className="truncate">
                             <p className={`text-xs font-bold ${theme.textBody} truncate`}>{s.name}</p>
                             <p className={`text-[10px] ${theme.textMuted}`}>{s.quizzesTaken} quiz{s.quizzesTaken === 1 ? '' : 'zes'} • {s.modulesCompleted || 0} mod</p>
                           </div>
                         </div>
                         <div className="flex items-center gap-1 shrink-0">
                           {s.profileId && (
                             <button 
                               onClick={(e) => { e.stopPropagation(); setFeedbackModal({ profileId: s.profileId!, name: s.name, average: s.average, points: s.points, quizzesTaken: s.quizzesTaken }); }} 
                               className="opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-rose-500/20 text-rose-500 rounded-lg" 
                               title="Send AI Feedback"
                             >
                               <MessageSquare size={13} />
                             </button>
                           )}
                           <span className="text-xs font-black text-rose-500 bg-rose-500/10 px-1.5 py-0.5 rounded-md">{s.average}%</span>
                         </div>
                      </div>
                    )) : <p className={`text-xs py-4 text-center ${theme.textMuted}`}>No students in this tier.</p>}
                  </div>
                </div>
             </div>

             {/* Pending / No Quiz Data */}
             <div className={`p-5 rounded-2xl border ${theme.inputBg} ${theme.cardBorder} flex flex-col justify-between`}>
                <div>
                  <div className="flex items-center gap-2 mb-4">
                     <div className="w-3 h-3 rounded-full bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.5)]"></div>
                     <h4 className={`font-bold text-sm ${theme.textBody}`}>Pending / No Quizzes</h4>
                     <span className="ml-auto text-xs font-black px-2 py-0.5 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-full">{displayNoQuizData.length}</span>
                  </div>
                  <div className="space-y-2">
                    {displayNoQuizData.length > 0 ? displayNoQuizData.map((s: any) => (
                      <div 
                        key={s.profileId || s.name} 
                        onClick={() => setStudentDetailModal(s)}
                        className={`p-2 rounded-xl border ${theme.cardBg} ${theme.cardBorder} flex items-center justify-between group hover:border-amber-400/50 cursor-pointer transition-all shadow-sm`}
                      >
                         <div className="flex items-center gap-2 min-w-0">
                           <AvatarDisplay avatar={s.avatar} className="w-7 h-7 text-xs shrink-0" />
                           <div className="truncate">
                             <p className={`text-xs font-bold ${theme.textBody} truncate`}>{s.name}</p>
                             <p className={`text-[10px] ${theme.textMuted}`}>Enrolled • {s.modulesCompleted || 0} mod</p>
                           </div>
                         </div>
                         <div className="flex items-center gap-1 shrink-0">
                           <span className="text-[10px] font-bold text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-md">Not graded</span>
                         </div>
                      </div>
                    )) : <p className={`text-xs py-4 text-center ${theme.textMuted}`}>All students have quiz data!</p>}
                  </div>
                </div>
             </div>
          </div>
        </div>

        {/* Bottom Section: Weaknesses & AI */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className={`p-6 rounded-3xl border ${isDark ? 'bg-[#111422] border-[#2a3154]' : 'bg-white border-[#e1e7f0] shadow-sm'} flex flex-col justify-between`}>
            <div>
              <div className="flex items-center justify-between mb-6">
                <h3 className="font-bold text-rose-500 uppercase tracking-wider text-xs flex items-center gap-2">
                  <AlertTriangle size={16} /> Most Missed Concepts
                </h3>
                {displayWeakTopics.length > 0 && (
                  <span className="text-xs font-bold px-2.5 py-1 bg-rose-500/10 text-rose-500 rounded-lg">
                    {displayWeakTopics.length} Key Gaps
                  </span>
                )}
              </div>

              {displayWeakTopics.length > 0 ? (
                <div className="space-y-3">
                  {displayWeakTopics.map((w: any, idx: number) => {
                    const isHighRisk = (w.missRate || 0) >= 50;
                    return (
                      <div 
                        key={idx} 
                        className={`p-4 rounded-2xl border transition-all ${
                          isDark 
                            ? 'bg-[#080a10] border-[#2a3154] hover:border-rose-500/40' 
                            : 'bg-slate-50 border-slate-200 hover:border-rose-300'
                        } flex gap-4 items-start shadow-sm`}
                      >
                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-black text-xs shrink-0 shadow-md ${
                          isHighRisk ? 'bg-rose-500 text-white' : 'bg-amber-500 text-white'
                        }`}>
                          #{idx + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={`font-bold text-sm ${theme.textBody} mb-1.5 leading-snug break-words`}>
                            {w.question}
                          </p>
                          <div className="flex flex-wrap items-center justify-between gap-2 mt-2">
                            <div className="flex items-center gap-2">
                              <span className={`text-[10px] font-black px-2 py-0.5 rounded-md ${
                                isHighRisk ? 'bg-rose-500/15 text-rose-500 border border-rose-500/20' : 'bg-amber-500/15 text-amber-500 border border-amber-500/20'
                              }`}>
                                {w.missRate}% Miss Rate
                              </span>
                              <span className={`text-xs font-bold ${theme.textMuted} flex items-center gap-1`}>
                                <Users size={12}/> {w.misses} of {w.attempts || w.misses} student{w.attempts === 1 ? '' : 's'} missed this
                              </span>
                            </div>
                            <button 
                              onClick={() => handleGenerateMiniLesson(w.question)}
                              disabled={isGeneratingMiniLesson === w.question}
                              className="text-xs bg-indigo-500 hover:bg-indigo-600 text-white border border-indigo-400 px-3 py-1 rounded-xl transition-all flex items-center gap-1.5 font-bold shadow-sm disabled:opacity-50"
                            >
                              {isGeneratingMiniLesson === w.question ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                              Generate Mini-Lesson
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-48 text-center opacity-70">
                   <div className="p-4 rounded-full bg-emerald-500/10 mb-3">
                     <Star size={36} className="text-emerald-500" />
                   </div>
                   <p className={`font-bold text-base ${theme.textBody}`}>No Missed Concepts!</p>
                   <p className={`text-xs ${theme.textMuted} max-w-xs mt-1`}>Your students scored high across all questions in completed quizzes.</p>
                </div>
              )}
            </div>
          </div>

          <div className={`p-6 rounded-3xl border ${isDark ? 'bg-[#111422] border-[#2a3154]' : 'bg-white border-[#e1e7f0] shadow-sm'} flex flex-col relative overflow-hidden`}>
             <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/5 rounded-bl-full blur-3xl pointer-events-none"></div>
             
             <h3 className={`font-bold text-indigo-500 uppercase tracking-wider text-xs mb-6 flex items-center gap-2 z-10`}>
              <Sparkles size={16} /> AI Remedial Action Plan
            </h3>
            
            {actionPlan ? (
              <div className="flex-1 flex flex-col z-10">
                <div className={`flex-1 p-6 rounded-2xl ${isDark ? 'bg-[#080a10] border border-[#2a3154]' : 'bg-slate-50 border border-[#e1e7f0]'} overflow-y-auto prose prose-sm prose-indigo dark:prose-invert max-w-none mb-6 shadow-inner`}>
                  <div dangerouslySetInnerHTML={{ __html: actionPlan.replace(/\n/g, '<br />').replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') }} />
                </div>
                <button 
                  onClick={handleExportPDF}
                  className="bg-indigo-500 hover:bg-indigo-600 text-white font-bold py-3 px-6 rounded-xl transition-all shadow-lg shadow-indigo-500/20 flex items-center justify-center gap-2 w-full"
                >
                  <Download size={18} /> Export Plan as PDF
                </button>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center z-10">
                <div className="relative mb-6">
                  <div className="absolute inset-0 bg-indigo-500/20 blur-xl rounded-full"></div>
                  <Brain size={64} className="text-indigo-400 relative drop-shadow-xl" />
                </div>
                <h4 className={`text-lg font-black mb-2 ${theme.textBody}`}>Generate Targeted Interventions</h4>
                <p className={`mb-8 text-sm ${theme.textMuted} max-w-sm`}>
                  AI will analyze your student groupings and missed concepts to create a customized reteaching plan.
                </p>
                {isGenerating ? (
                  <div className="w-full flex flex-col items-center gap-4">
                     <div className="w-full py-4 px-8 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center gap-3 animate-pulse shadow-[0_0_15px_rgba(99,102,241,0.2)]">
                       <Loader2 size={24} className="animate-spin text-indigo-400" />
                       <span className="font-bold text-lg text-indigo-400">Analyzing Student Data...</span>
                     </div>
                     <p className={`text-xs ${theme.textMuted} animate-pulse delay-150`}>Synthesizing personalized strategies...</p>
                  </div>
                ) : (
                  <button 
                    onClick={generateActionPlan}
                    disabled={weakTopics.length === 0}
                    className="bg-indigo-500 hover:bg-indigo-600 text-white font-bold py-4 px-8 rounded-2xl transition-all shadow-xl shadow-indigo-500/30 disabled:opacity-50 disabled:shadow-none flex items-center gap-3 w-full justify-center text-lg"
                  >
                    <Sparkles size={24} />
                    Generate Action Plan
                  </button>
                )}
                </div>
              )}
            </div>
          </div>

        {/* Engagement Scatter & Gradebook Table */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className={`lg:col-span-1 p-6 rounded-3xl border ${isDark ? 'bg-[#111422] border-[#2a3154]' : 'bg-white border-[#e1e7f0] shadow-sm'}`}>
            <h3 className={`font-bold text-emerald-500 uppercase tracking-wider text-xs mb-6 flex items-center gap-2`}>
              <Users size={16} /> Engagement vs. Score
            </h3>
            <div className="h-[250px] w-full mt-4">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 10, right: 10, bottom: 20, left: -20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#2a3154' : '#e1e7f0'} />
                  <XAxis type="number" dataKey="quizzesTaken" name="Quizzes Taken" tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#64748b' }} axisLine={false} tickLine={false} domain={[0, 'dataMax + 1']}>
                  </XAxis>
                  <YAxis type="number" dataKey="average" name="Average Score" unit="%" domain={[0, 100]} tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#64748b' }} axisLine={false} tickLine={false} />
                  <ZAxis type="category" dataKey="name" name="Student" />
                  <Tooltip 
                    cursor={{ strokeDasharray: '3 3' }} 
                    contentStyle={{ backgroundColor: isDark ? '#1e243d' : 'white', borderColor: isDark ? '#2a3154' : '#e1e7f0', borderRadius: '12px', fontWeight: 'bold' }}
                    formatter={(value: any, name: any) => name === 'Student' ? value : name === 'Average Score' ? `${value}%` : value}
                  />
                  <Scatter 
                    data={allStudents} 
                    onClick={(data: any) => setSelectedStudent(prev => prev === data.name ? 'ALL' : data.name)}
                    className="cursor-pointer"
                  >
                    {allStudents.map((entry: any, index: number) => {
                      const color = entry.average >= 85 ? '#10b981' : entry.average < 60 ? '#f43f5e' : '#3b82f6';
                      const isSelected = selectedStudent === 'ALL' || selectedStudent === entry.name;
                      return (
                        <Cell 
                          key={`cell-${index}`} 
                          fill={color} 
                          fillOpacity={isSelected ? 1 : 0.2} 
                          stroke={isSelected ? color : 'none'} 
                          strokeWidth={2} 
                          style={{ transition: 'all 0.3s ease' }}
                        />
                      );
                    })}
                  </Scatter>
                </ScatterChart>
              </ResponsiveContainer>
            </div>
            <p className={`text-[10px] text-center mt-2 ${theme.textMuted}`}>Top right = Highly engaged & scoring well.</p>
          </div>

          <div className={`lg:col-span-2 p-6 rounded-3xl border ${isDark ? 'bg-[#111422] border-[#2a3154]' : 'bg-white border-[#e1e7f0] shadow-sm'} flex flex-col overflow-hidden`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
              <h3 className={`font-bold ${theme.textBody} uppercase tracking-wider text-xs flex items-center gap-2`}>
                <BookOpen size={16} /> Class Roster & Gradebook
              </h3>
              <div className="flex items-center gap-4">
                <div className="relative">
                  <Search size={14} className={`absolute left-3 top-1/2 -translate-y-1/2 ${theme.textMuted}`} />
                  <input 
                    type="text" 
                    placeholder="Search students..." 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className={`pl-9 pr-4 py-2 rounded-lg text-xs font-medium border focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all ${isDark ? 'bg-[#1e243d] border-[#2a3154] text-white' : 'bg-slate-50 border-[#e1e7f0] text-slate-900'}`}
                  />
                </div>
                <button 
                  onClick={() => setShowVoucherVerifyModal(true)}
                  className={`text-xs font-bold px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition-colors flex items-center gap-2 shadow-sm`}
                >
                  <Ticket size={14} /> Verify Student Voucher
                </button>
                <button 
                  onClick={() => {
                     const headers = ['Student Name', 'Quizzes Taken', 'Modules Completed', 'Total Points', 'Average Score', 'Performance Tier'];
                     const rows = allStudents.map((s: any) => {
                       const tier = s.average < 0 ? 'No Quizzes' : s.average >= 85 ? 'Excelling' : s.average < 60 ? 'Needs Support' : 'On Track';
                       return [s.name, s.quizzesTaken, s.modulesCompleted || 0, s.points, s.average < 0 ? 'N/A' : `${s.average}%`, tier];
                     });
                     const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows.map((r: any) => r.join(','))].join('\n');
                     const encodedUri = encodeURI(csvContent);
                     const link = document.createElement('a');
                     link.setAttribute('href', encodedUri);
                     link.setAttribute('download', `Class_Grades_${new Date().toISOString().split('T')[0]}.csv`);
                     document.body.appendChild(link);
                     link.click();
                     document.body.removeChild(link);
                  }}
                  className={`text-xs font-bold px-4 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-white transition-colors flex items-center gap-2 shadow-sm`}
                >
                  <Download size={14} /> Export CSV
                </button>
              </div>
            </div>

            {/* Performance Tier Quick Filter Pills */}
            <div className="flex items-center gap-2 mb-4 flex-wrap">
              {[
                { id: 'ALL', label: `All Students (${classStudents.length})` },
                { id: 'EXCELLING', label: `Excelling (${displayExcelling.length})` },
                { id: 'ON_TRACK', label: `On Track (${displayOnTrack.length})` },
                { id: 'NEEDS_SUPPORT', label: `Needs Support (${displayNeedsSupport.length})` },
                { id: 'PENDING', label: `Pending / No Quizzes (${displayNoQuizData.length})` }
              ].map(pill => (
                <button
                  key={pill.id}
                  onClick={() => setSelectedTierFilter(pill.id as any)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                    selectedTierFilter === pill.id
                      ? 'bg-indigo-500 text-white border-indigo-400 shadow-md'
                      : `${theme.inputBg} ${theme.cardBorder} ${theme.textMuted} hover:${theme.textBody}`
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
            <div className="flex-1 overflow-x-auto overflow-y-auto max-h-[340px] border rounded-2xl border-slate-200 dark:border-slate-800 shadow-inner">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className={`text-[10px] uppercase tracking-wider font-bold sticky top-0 ${isDark ? 'bg-[#111422] text-slate-400' : 'bg-slate-50 text-slate-500'} shadow-sm z-10 border-b border-slate-200 dark:border-slate-800`}>
                  <tr>
                    <th className="p-4 py-3 font-semibold text-center w-12">Rank</th>
                    <th className="p-4 py-3 font-semibold cursor-pointer hover:text-indigo-500 transition-colors" onClick={() => handleSort('name')}>
                      <div className="flex items-center gap-1">Student {sortConfig.key === 'name' && (sortConfig.direction === 'asc' ? <ChevronUp size={12}/> : <ChevronDown size={12}/>)}</div>
                    </th>
                    <th className="p-4 py-3 font-semibold">Class / Grade</th>
                    <th className="p-4 py-3 font-semibold text-center cursor-pointer hover:text-indigo-500 transition-colors" onClick={() => handleSort('quizzesTaken')}>
                      <div className="flex items-center justify-center gap-1">Quizzes {sortConfig.key === 'quizzesTaken' && (sortConfig.direction === 'asc' ? <ChevronUp size={12}/> : <ChevronDown size={12}/>)}</div>
                    </th>
                    <th className="p-4 py-3 font-semibold text-center cursor-pointer hover:text-indigo-500 transition-colors" onClick={() => handleSort('modulesCompleted')}>
                      <div className="flex items-center justify-center gap-1">Modules {sortConfig.key === 'modulesCompleted' && (sortConfig.direction === 'asc' ? <ChevronUp size={12}/> : <ChevronDown size={12}/>)}</div>
                    </th>
                    <th className="p-4 py-3 font-semibold text-right cursor-pointer hover:text-indigo-500 transition-colors" onClick={() => handleSort('points')}>
                      <div className="flex items-center justify-end gap-1">Points {sortConfig.key === 'points' && (sortConfig.direction === 'asc' ? <ChevronUp size={12}/> : <ChevronDown size={12}/>)}</div>
                    </th>
                    <th className="p-4 py-3 font-semibold text-right cursor-pointer hover:text-indigo-500 transition-colors" onClick={() => handleSort('average')}>
                      <div className="flex items-center justify-end gap-1">Average {sortConfig.key === 'average' && (sortConfig.direction === 'asc' ? <ChevronUp size={12}/> : <ChevronDown size={12}/>)}</div>
                    </th>
                    <th className="p-4 py-3 font-semibold text-center">Mastery Status</th>
                    <th className="p-4 py-3 font-semibold text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {paginatedStudents.length > 0 ? paginatedStudents.map((s, idx) => {
                    const absIdx = ((currentPage - 1) * itemsPerPage) + idx;
                    return (
                      <tr 
                        key={s.profileId || s.name} 
                        onClick={() => setStudentDetailModal(s)}
                        className={`transition-colors cursor-pointer ${selectedStudent === s.name ? (isDark ? 'bg-indigo-500/20' : 'bg-indigo-50') : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'}`}
                      >
                        <td className="p-4 text-center">
                          {absIdx === 0 ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-amber-500/20 text-amber-500 font-black text-xs border border-amber-500/30">🏆 #1</span>
                          ) : absIdx === 1 ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-slate-400/20 text-slate-400 font-black text-xs border border-slate-400/30">🥈 #2</span>
                          ) : absIdx === 2 ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-amber-700/20 text-amber-600 font-black text-xs border border-amber-700/30">🥉 #3</span>
                          ) : (
                            <span className="font-extrabold text-xs opacity-60">#{absIdx + 1}</span>
                          )}
                        </td>
                        <td className="p-4 flex items-center gap-3">
                           <AvatarDisplay avatar={s.avatar} className="w-8 h-8 text-sm" />
                           <span className={`font-bold ${theme.textBody}`}>{s.name}</span>
                        </td>
                        <td className="p-4">
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-indigo-500/15 text-indigo-400 border border-indigo-500/20">
                            {s.grade || 'General'}
                          </span>
                        </td>
                        <td className={`p-4 font-bold text-center ${theme.textMuted}`}>{s.quizzesTaken}</td>
                        <td className={`p-4 font-bold text-center ${theme.textMuted}`}>
                          <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-indigo-500/10 text-indigo-500 border border-indigo-500/20">
                            {s.modulesCompleted || 0}
                          </span>
                        </td>
                        <td className={`p-4 font-black text-right ${theme.textBody}`}>{s.points} pts</td>
                        <td className="p-4 text-right">
                           <span className={`font-black px-2 py-1 rounded-md text-xs ${
                              s.average < 0
                                ? 'bg-slate-500/10 text-slate-400'
                                : s.average >= 85
                                ? 'bg-emerald-500/10 text-emerald-500'
                                : s.average < 60
                                ? 'bg-rose-500/10 text-rose-500'
                                : 'bg-blue-500/10 text-blue-500'
                            }`}>{s.average < 0 ? 'No data' : `${s.average}%`}</span>
                        </td>
                        <td className="p-4 text-center">
                          <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider ${
                            s.average < 0 
                              ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20'
                              : s.average >= 85
                              ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                              : s.average < 60
                              ? 'bg-rose-500/10 text-rose-500 border border-rose-500/20'
                              : 'bg-blue-500/10 text-blue-500 border border-blue-500/20'
                          }`}>
                            {s.average < 0 ? 'Pending' : s.average >= 85 ? 'Excelling' : s.average < 60 ? 'Needs Support' : 'On Track'}
                          </span>
                        </td>
                        <td className="p-4 text-center">
                           <div className="flex items-center justify-center gap-1">
                             {s.profileId && (
                                <button 
                                  onClick={(e) => { e.stopPropagation(); setFeedbackModal({ profileId: s.profileId!, name: s.name, average: s.average, points: s.points, quizzesTaken: s.quizzesTaken }); }} 
                                  className="p-1.5 rounded-lg text-indigo-500 hover:bg-indigo-500/10 transition-colors inline-flex items-center gap-1 text-xs font-bold" 
                                  title="Send Feedback Note"
                                >
                                  <MessageSquare size={14} />
                                </button>
                             )}
                             <button 
                               onClick={(e) => { e.stopPropagation(); setStudentDetailModal(s); }}
                               className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-500/10 transition-colors inline-flex items-center"
                               title="View Student Detail"
                             >
                               <Target size={14} />
                             </button>
                           </div>
                        </td>
                      </tr>
                    );
                  }) : (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-slate-400 font-medium">
                        No students match the selected filter or search query.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Bar */}
            {sortedAndFilteredStudents.length > 0 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs font-medium shrink-0">
                <span className={theme.textMuted}>
                  Showing <span className={`font-bold ${theme.textBody}`}>{((currentPage - 1) * itemsPerPage) + 1}</span> to <span className={`font-bold ${theme.textBody}`}>{Math.min(currentPage * itemsPerPage, sortedAndFilteredStudents.length)}</span> of <span className={`font-bold ${theme.textBody}`}>{sortedAndFilteredStudents.length}</span> students
                </span>
                
                {totalPages > 1 && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                      disabled={currentPage === 1}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                        theme.inputBg
                      } ${theme.cardBorder} ${theme.textBody} hover:bg-slate-500/10`}
                    >
                      Previous
                    </button>
                    
                    <span className="px-3 py-1 rounded-xl text-xs font-black bg-indigo-500/10 text-indigo-500">
                      Page {currentPage} of {totalPages}
                    </span>
                    
                    <button
                      onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                      disabled={currentPage === totalPages}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                        theme.inputBg
                      } ${theme.cardBorder} ${theme.textBody} hover:bg-slate-500/10`}
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Feedback Modal */}
      {feedbackModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className={`${isDark ? 'bg-[#111422] border-[#2a3154]' : 'bg-white border-[#e1e7f0]'} w-full max-w-md rounded-3xl border shadow-2xl p-6`}>
            <div className="flex items-center justify-between mb-6">
              <h3 className={`text-xl font-black ${theme.textBody} flex items-center gap-2`}>
                <MessageSquare className="text-amber-500" />
                Feedback for {feedbackModal.name}
              </h3>
              <button onClick={() => setFeedbackModal(null)} className={`p-2 rounded-full hover:bg-slate-500/10 ${theme.textMuted} transition-colors`}>
                <X size={20} />
              </button>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className={`block text-xs font-bold uppercase tracking-wider mb-2 ${theme.textMuted}`}>Tone</label>
                <div className="flex gap-2 mb-4">
                  {['Encouraging', 'Constructive', 'Next Steps'].map(tone => (
                    <button
                      key={tone}
                      onClick={() => setFeedbackTone(tone as any)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${feedbackTone === tone ? 'bg-amber-500 text-white shadow-md' : isDark ? 'bg-[#1e243d] text-slate-400 hover:bg-[#2a3154]' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
                    >
                      {tone}
                    </button>
                  ))}
                </div>
                <div className="flex justify-between items-center mb-2">
                   <label className={`block text-xs font-bold uppercase tracking-wider ${theme.textMuted}`}>Message</label>
                   <button 
                     onClick={generateAIFeedback}
                     disabled={isGeneratingFeedback}
                     className="text-xs font-bold flex items-center gap-1 text-indigo-500 hover:text-indigo-600 bg-indigo-50 dark:bg-indigo-500/10 px-2 py-1 rounded-md transition-colors disabled:opacity-50"
                   >
                     {isGeneratingFeedback ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                     Draft with AI
                   </button>
                </div>
                <div className="relative">
                  {isGeneratingFeedback && (
                    <div className="absolute inset-0 bg-white/50 dark:bg-[#080a10]/50 backdrop-blur-[2px] rounded-xl flex items-center justify-center z-10 border border-indigo-500/30">
                       <div className="absolute inset-0 -translate-x-full animate-[shimmer_2s_infinite] bg-gradient-to-r from-transparent via-indigo-500/10 to-transparent rounded-xl"></div>
                       <div className="flex flex-col items-center gap-2 relative">
                         <Loader2 size={24} className="animate-spin text-indigo-500" />
                         <span className="text-xs font-bold text-indigo-500 animate-pulse">Drafting feedback...</span>
                       </div>
                    </div>
                  )}
                  <textarea 
                    value={feedbackText}
                    onChange={e => setFeedbackText(e.target.value)}
                    className={`w-full p-4 rounded-xl border ${isDark ? 'bg-[#080a10] border-[#2a3154] text-white focus:bg-[#15192b]' : 'bg-slate-50 border-[#e1e7f0] text-slate-900 focus:bg-white'} focus:border-amber-500 focus:outline-none transition-colors shadow-inner resize-none h-32`}
                    placeholder="e.g. Great job on the quiz! Keep reviewing the algebra section."
                  />
                </div>
              </div>
              <button 
                onClick={handleSubmitFeedback}
                disabled={!feedbackText.trim() || isSubmittingFeedback}
                className="w-full bg-amber-500 hover:bg-amber-600 text-white font-bold py-4 rounded-xl transition-all shadow-lg shadow-amber-500/20 disabled:opacity-50 flex items-center justify-center"
              >
                {isSubmittingFeedback ? <Loader2 size={20} className="animate-spin" /> : "Send Feedback"}
              </button>
            </div>
          </div>
        </div>
      )}

      {miniLessonModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className={`${isDark ? 'bg-[#111422] border-[#2a3154]' : 'bg-white border-[#e1e7f0]'} border rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[80vh]`}>
            <div className={`p-4 border-b ${isDark ? 'border-[#2a3154] bg-[#080a10]' : 'border-slate-100 bg-slate-50'} flex justify-between items-center`}>
              <div>
                <h3 className={`font-black flex items-center gap-2 ${theme.textBody}`}>
                  <Sparkles size={18} className="text-emerald-500" /> AI Mini-Lesson
                </h3>
                <p className={`text-[10px] ${theme.textMuted} truncate max-w-[300px] mt-0.5`}>Concept: {miniLessonModal.question}</p>
              </div>
              <button onClick={() => setMiniLessonModal(null)} className={`p-1.5 rounded-full hover:bg-slate-500/10 ${theme.textMuted} transition-colors`}>
                <X size={20} />
              </button>
            </div>
            <div className={`p-6 overflow-y-auto ${theme.textBody} text-sm prose ${isDark ? 'prose-invert prose-emerald' : 'prose-emerald'} max-w-none`}>
               {/* Extremely basic markdown parsing for bold and lists. In a real app, use react-markdown */}
               {miniLessonModal.content.split('\n').map((line, i) => {
                  if (line.startsWith('##')) return <h3 key={i} className="text-lg font-bold mt-4 mb-2">{line.replace(/##/g, '')}</h3>;
                  if (line.startsWith('#')) return <h2 key={i} className="text-xl font-black mt-4 mb-2">{line.replace(/#/g, '')}</h2>;
                  if (line.startsWith('-') || line.startsWith('*')) return <li key={i} className="ml-4 list-disc mb-1">{line.substring(1).replace(/\*\*(.*?)\*\*/g, '$1')}</li>;
                  return <p key={i} className="mb-2 leading-relaxed">{line.replace(/\*\*(.*?)\*\*/g, '$1')}</p>;
               })}
            </div>
            <div className={`p-4 border-t ${isDark ? 'border-[#2a3154] bg-[#080a10]' : 'border-slate-100 bg-slate-50'} flex justify-end`}>
              <button
                onClick={(e) => {
                  navigator.clipboard.writeText(miniLessonModal.content);
                  const target = e.currentTarget;
                  target.innerText = "✓ Copied to Clipboard!";
                  setTimeout(() => { target.innerText = "Copy Mini-Lesson"; }, 2000);
                }}
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-2"
              >
                <Sparkles size={14} /> Copy Mini-Lesson
              </button>
            </div>
          </div>
        </div>
      )}
      {studentDetailModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-50 flex items-center justify-center p-4" onClick={() => setStudentDetailModal(null)}>
          <div className={`relative w-full max-w-lg p-6 sm:p-8 rounded-[2.5rem] shadow-2xl border ${theme.cardBg} ${theme.cardBorder}`} onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-4">
                <AvatarDisplay avatar={studentDetailModal.avatar} className="w-16 h-16 text-2xl" />
                <div>
                  <h3 className={`text-xl font-black ${theme.textBody}`}>{studentDetailModal.name}</h3>
                  <span className="px-2.5 py-0.5 rounded-md text-xs font-black uppercase tracking-wider bg-indigo-500/15 text-indigo-400 border border-indigo-500/20">
                    {studentDetailModal.grade || 'General'}
                  </span>
                </div>
              </div>
              <button onClick={() => setStudentDetailModal(null)} className={`p-2 rounded-full ${theme.inputBg} ${theme.textMuted} hover:${theme.textBody}`}>
                <X size={20} />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
              <div className={`p-3.5 rounded-2xl border text-center ${theme.inputBg} ${theme.cardBorder}`}>
                <p className={`text-[10px] font-extrabold uppercase ${theme.textMuted}`}>Points</p>
                <p className="text-xl font-black text-amber-500 mt-1">{studentDetailModal.points}</p>
              </div>
              <div className={`p-3.5 rounded-2xl border text-center ${theme.inputBg} ${theme.cardBorder}`}>
                <p className={`text-[10px] font-extrabold uppercase ${theme.textMuted}`}>Average</p>
                <p className={`text-xl font-black mt-1 ${studentDetailModal.average >= 70 ? 'text-emerald-500' : 'text-rose-500'}`}>{studentDetailModal.average < 0 ? 'N/A' : `${studentDetailModal.average}%`}</p>
              </div>
              <div className={`p-3.5 rounded-2xl border text-center ${theme.inputBg} ${theme.cardBorder}`}>
                <p className={`text-[10px] font-extrabold uppercase ${theme.textMuted}`}>Quizzes</p>
                <p className={`text-xl font-black mt-1 ${theme.textBody}`}>{studentDetailModal.quizzesTaken}</p>
              </div>
              <div className={`p-3.5 rounded-2xl border text-center ${theme.inputBg} ${theme.cardBorder}`}>
                <p className={`text-[10px] font-extrabold uppercase ${theme.textMuted}`}>Modules</p>
                <p className="text-xl font-black text-indigo-500 mt-1">{studentDetailModal.modulesCompleted || 0}</p>
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <button onClick={() => setStudentDetailModal(null)} className={`px-5 py-2.5 rounded-xl font-bold text-xs border ${theme.inputBg} ${theme.cardBorder} ${theme.textBody}`}>
                Close
              </button>
              {studentDetailModal.profileId && (
                <button 
                  onClick={() => {
                    const target = studentDetailModal;
                    setStudentDetailModal(null);
                    setFeedbackModal({ profileId: target.profileId, name: target.name, average: target.average, points: target.points, quizzesTaken: target.quizzesTaken });
                  }} 
                  className="px-5 py-2.5 rounded-xl font-black text-xs bg-indigo-500 hover:bg-indigo-600 text-white shadow-lg shadow-indigo-500/20 flex items-center gap-2"
                >
                  <MessageSquare size={14} /> Send AI Feedback
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TEACHER VOUCHER VERIFICATION MODAL */}
      {showVoucherVerifyModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[100] flex items-center justify-center p-4 animate-fade-in">
          <div className={`p-6 sm:p-8 rounded-[2rem] border ${isDark ? 'bg-[#111422] border-[#2a3154]' : 'bg-white border-[#e1e7f0] shadow-2xl'} max-w-lg w-full relative overflow-hidden`}>
            <div className="flex items-center justify-between border-b border-indigo-500/20 pb-4 mb-4">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-emerald-500/20 text-emerald-400 rounded-2xl border border-emerald-500/30">
                  <Ticket size={24} />
                </div>
                <div>
                  <h3 className={`text-xl font-black ${theme.textBody}`}>Student Gift Pass Verification</h3>
                  <p className={`text-xs ${theme.textMuted}`}>Enter or paste the claim code to verify and redeem in class</p>
                </div>
              </div>
              <button 
                onClick={() => { setShowVoucherVerifyModal(false); setVerifiedVoucherResult(null); setVerifyCodeInput(''); }} 
                className={`p-2 rounded-full ${theme.inputBg} ${theme.textMuted} hover:${theme.textBody}`}
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className={`text-xs font-black uppercase tracking-wider block mb-2 ${theme.textBody}`}>Voucher Claim Code</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="e.g. GIFT-89412"
                    value={verifyCodeInput}
                    onChange={(e) => setVerifyCodeInput(e.target.value)}
                    className={`flex-1 px-4 py-3 rounded-xl text-sm font-mono font-bold border focus:outline-none focus:ring-2 focus:ring-emerald-500/50 uppercase tracking-widest ${isDark ? 'bg-[#1a1e36] border-[#2a3154] text-yellow-300' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
                  />
                  <button
                    onClick={handleSearchVoucher}
                    className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition-all shrink-0"
                  >
                    Verify Code
                  </button>
                </div>
              </div>

              {verifiedVoucherResult && (
                <div className={`p-5 rounded-2xl border ${isDark ? 'bg-[#161a30] border-emerald-500/40' : 'bg-emerald-50/50 border-emerald-200'} space-y-4 animate-fade-in`}>
                  <div className="flex items-center gap-3">
                    <AvatarDisplay avatar={verifiedVoucherResult.student.avatar} className="w-12 h-12 text-xl" />
                    <div>
                      <h4 className={`text-base font-black ${theme.textBody}`}>{verifiedVoucherResult.student.name}</h4>
                      <p className="text-xs text-emerald-400 font-bold">Class: {verifiedVoucherResult.student.grade || 'General'}</p>
                    </div>
                  </div>

                  <div className="border-t border-slate-700/40 pt-3">
                    <div className="flex items-center gap-3">
                      <span className="text-3xl">{verifiedVoucherResult.voucher.icon || '🎟️'}</span>
                      <div>
                        <h5 className={`text-sm font-extrabold ${theme.textBody}`}>{verifiedVoucherResult.voucher.title}</h5>
                        <p className={`text-xs ${theme.textMuted}`}>{verifiedVoucherResult.voucher.desc}</p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs font-bold pt-2 border-t border-slate-700/40">
                    <span className={theme.textMuted}>Status:</span>
                    {verifiedVoucherResult.voucher.redeemedAt ? (
                      <span className="text-emerald-400 font-extrabold flex items-center gap-1 bg-emerald-500/20 px-2.5 py-1 rounded-full border border-emerald-500/30">
                        <CheckCircle2 size={14} /> REDEEMED IN CLASS
                      </span>
                    ) : (
                      <span className="text-amber-400 font-extrabold bg-amber-500/20 px-2.5 py-1 rounded-full border border-amber-500/30">
                        ⚡ ACTIVE & UNREDEEMED
                      </span>
                    )}
                  </div>

                  {!verifiedVoucherResult.voucher.redeemedAt && (
                    <button
                      onClick={handleRedeemVoucherInClass}
                      disabled={isRedeemingVoucher}
                      className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs shadow-lg transition-all flex items-center justify-center gap-2"
                    >
                      {isRedeemingVoucher ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                      <span>Mark Voucher as Redeemed in Class</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
