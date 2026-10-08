import React, { useState, useEffect } from 'react';
import { HistoryEntry, AppMode } from '../types';
import { ThemeColors, isDarkTheme } from '../themes';
import { Clock, Trash2, ChevronRight, FileText, Calendar, ImageIcon, CheckCircle, CheckCircle2, AlertCircle, Loader, BookOpen, ChevronDown, ChevronUp, RefreshCw, RotateCcw } from 'lucide-react';
import { Skeleton } from './ui/skeleton';
import { collection, onSnapshot, query, where, doc, deleteDoc, setDoc, getDoc, deleteField } from 'firebase/firestore';
import { db } from '../services/firebase';
import { createNotification } from '../services/notificationService';

interface HistoryDisplayProps {
  theme: ThemeColors;
  history: HistoryEntry[];
  setHistory: (history: HistoryEntry[]) => void;
  onLoadHistoryEntry: (entry: HistoryEntry) => void;
  onDeleteHistoryEntry?: (id: string) => void;
  onClearHistory?: () => void;
  userId?: string;
  schoolId?: string;
  onOpenRevision?: (entry: HistoryEntry) => void;
}

export const HistoryDisplay: React.FC<HistoryDisplayProps> = ({
  theme, history, setHistory, onLoadHistoryEntry, onDeleteHistoryEntry, onClearHistory, userId, schoolId, onOpenRevision
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const isDark = theme ? isDarkTheme(theme.id) : true;
  const [viewTab, setViewTab] = useState<'all' | 'submitted' | 'approved' | 'rejected'>('all');
  const [submittedPlans, setSubmittedPlans] = useState<HistoryEntry[]>([]);
  const [trackerCollapsed, setTrackerCollapsed] = useState(false);
  const [trackerFilterStatus, setTrackerFilterStatus] = useState<'all' | 'rejected' | 'pending' | 'approved'>('all');
  const [trackerSearch, setTrackerSearch] = useState('');
  const [loadingPlans, setLoadingPlans] = useState(true);

  const handleWithdrawPlan = async (plan: any) => {
    if (!userId) return;
    const planId = plan.submittedPlanId || plan.id;
    const historyId = plan.id;

    const recallReason = window.prompt(
      'Optional: Enter a brief reason for recalling this plan (e.g. "Submitting updated JHS 2 Science plan with corrected TLMs"):',
      ''
    );
    if (recallReason === null) return; // User cancelled prompt

    try {
      if (schoolId && planId) {
        await deleteDoc(doc(db, 'schools', schoolId, 'submitted_plans', planId));

        try {
          const sSnap = await getDoc(doc(db, 'schools', schoolId));
          if (sSnap.exists() && sSnap.data()?.adminUid) {
            const adminUid = sSnap.data().adminUid;
            if (adminUid !== userId) {
              const noteText = recallReason.trim() ? ` (Note: "${recallReason.trim()}")` : '';
              await createNotification(adminUid, {
                title: 'ℹ️ Plan Recalled by Teacher',
                message: `Teacher recalled pending submission for "${plan.topic || 'Lesson Plan'}"${noteText}.`,
                actionType: 'plan_recalled',
              });
            }
          }
        } catch {}
      }

      await setDoc(doc(db, 'users', userId, 'history', historyId), {
        vettingStatus: deleteField(),
        submittedPlanId: deleteField(),
        headteacherFeedback: deleteField(),
      }, { merge: true });
    } catch (err: any) {
      alert('Could not withdraw plan: ' + err.message);
    }
  };

  // Live listener for submitted plans combining user history and school submitted_plans
  useEffect(() => {
    if (!userId) return;

    let unsubSchool: (() => void) | null = null;
    let unsubUser: (() => void) | null = null;

    const schoolPlansMap = new Map<string, HistoryEntry>();
    const userPlansMap = new Map<string, HistoryEntry>();

    const mergeAndSetPlans = () => {
      const mergedMap = new Map<string, HistoryEntry>();
      // User history entries
      userPlansMap.forEach((v, k) => mergedMap.set(k, v));
      // School submitted plans (which contain full data)
      schoolPlansMap.forEach((v, k) => {
        const existing = userPlansMap.get(v.submittedPlanId || v.id) || userPlansMap.get(k);
        mergedMap.set(v.id, {
          ...v,
          ...(existing ? {
            vettingStatus: v.vettingStatus || existing.vettingStatus,
            vettedBy: v.vettedBy || existing.vettedBy,
            vettedAt: v.vettedAt || existing.vettedAt,
            headteacherFeedback: v.headteacherFeedback || existing.headteacherFeedback,
          } : {})
        });
      });

      const list = Array.from(mergedMap.values());
      list.sort((a, b) => {
        const order: Record<string, number> = { rejected: 0, pending: 1, submitted: 2, approved: 3 };
        return (order[a.vettingStatus || 'submitted'] ?? 2) - (order[b.vettingStatus || 'submitted'] ?? 2);
      });
      setSubmittedPlans(list);
      setLoadingPlans(false);
    };

    const fallbackTimer = setTimeout(() => {
      setLoadingPlans(false);
    }, 1000);

    // 1. Listen to user's history collection
    const historyRef = collection(db, 'users', userId, 'history');
    const qUser = query(historyRef, where('vettingStatus', 'in', ['submitted', 'pending', 'approved', 'rejected']));
    unsubUser = onSnapshot(qUser, (snap) => {
      userPlansMap.clear();
      snap.docs.forEach(d => {
        userPlansMap.set(d.id, { ...d.data(), id: d.id } as HistoryEntry);
      });
      mergeAndSetPlans();
    }, err => console.warn('User history snapshot error:', err));

    // 2. Listen to school's submitted_plans collection if schoolId is provided
    if (schoolId) {
      const schoolSubmittedRef = collection(db, 'schools', schoolId, 'submitted_plans');
      const qSchool = query(schoolSubmittedRef, where('teacherUid', '==', userId));
      unsubSchool = onSnapshot(qSchool, (snap) => {
        schoolPlansMap.clear();
        snap.docs.forEach(d => {
          const docData = d.data();
          const entry: HistoryEntry = {
            id: d.id,
            type: 'lesson',
            topic: docData.topic || 'Untitled Lesson Plan',
            grade: docData.gradeLevel || '',
            date: docData.submittedAt || docData.date || docData.createdAt || new Date().toISOString(),
            vettingStatus: docData.status === 'submitted' ? 'pending' : docData.status,
            vettedBy: docData.vettedBy,
            vettedAt: docData.vettedAt,
            headteacherFeedback: docData.headteacherFeedback,
            submittedPlanId: d.id,
            data: docData,
          };
          schoolPlansMap.set(d.id, entry);
        });
        mergeAndSetPlans();
      }, err => console.warn('School submitted_plans snapshot error:', err));
    }

    return () => {
      clearTimeout(fallbackTimer);
      if (unsubUser) unsubUser();
      if (unsubSchool) unsubSchool();
    };
  }, [userId, schoolId]);

  const deleteEntry = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirmDeleteId === id) {
      if (onDeleteHistoryEntry) onDeleteHistoryEntry(id);
      else setHistory(history.filter(h => h.id !== id));
      setConfirmDeleteId(null);
    } else {
      setConfirmDeleteId(id);
    }
  };

  const clearAllHistory = () => {
    if (onClearHistory) onClearHistory();
    else setHistory([]);
    setConfirmDeleteId(null);
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'lesson': return <FileText className={isDark ? "text-[#00c0f3]" : "text-blue-500"} />;
      case 'weekly': return <Calendar className={isDark ? "text-purple-400" : "text-purple-500"} />;
      case 'scanned': return <ImageIcon className={isDark ? "text-emerald-400" : "text-emerald-500"} />;
      case 'quiz': return <CheckCircle className={isDark ? "text-amber-400" : "text-amber-500"} />;
      case 'quiz_result': return <CheckCircle className={isDark ? "text-amber-400" : "text-amber-500"} />;
      default: return <FileText />;
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'lesson': return "Lesson Plan";
      case 'weekly': return "Weekly Plan";
      case 'scanned': return "Scanned Plan";
      case 'quiz': return "Quiz";
      case 'quiz_result': return "Completed Quiz Result";
      default: return "Plan";
    }
  };

  const getStatusConfig = (status?: string) => {
    switch (status) {
      case 'approved':
        return {
          label: '✅ Approved & Stamped',
          pillClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30',
          cardBorderClass: isDark ? 'border-emerald-500/20' : 'border-emerald-200',
        };
      case 'rejected':
        return {
          label: '🔴 Revisions Requested',
          pillClass: 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/30',
          cardBorderClass: isDark ? 'border-rose-500/30' : 'border-rose-300',
        };
      default:
        return {
          label: '🟡 Pending Review',
          pillClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30',
          cardBorderClass: isDark ? 'border-amber-500/20' : 'border-amber-200',
        };
    }
  };

  // Exclude submitted plans from regular history to avoid duplication
  const submittedPlanIds = new Set(submittedPlans.map(p => p.id));
  const regularHistory = history.filter(h => !submittedPlanIds.has(h.id));

  const cardBg = isDark ? 'bg-[#0d1117]' : 'bg-white';
  const rejectedCount = submittedPlans.filter(p => p.vettingStatus === 'rejected').length;
  const approvedCount = submittedPlans.filter(p => p.vettingStatus === 'approved').length;
  const pendingCount = submittedPlans.filter(p => p.vettingStatus !== 'approved' && p.vettingStatus !== 'rejected').length;

  const filteredSubmittedPlans = submittedPlans.filter(p => {
    const matchesStatus =
      trackerFilterStatus === 'all' ? true :
      trackerFilterStatus === 'pending' ? (p.vettingStatus !== 'approved' && p.vettingStatus !== 'rejected') :
      p.vettingStatus === trackerFilterStatus;

    const q = trackerSearch.toLowerCase().trim();
    const matchesSearch = !q || (
      (p.topic || '').toLowerCase().includes(q) ||
      (p.grade || '').toLowerCase().includes(q)
    );
    return matchesStatus && matchesSearch;
  });

  if (loadingPlans && history.length === 0 && submittedPlans.length === 0) {
    return (
      <div className={`h-full flex flex-col items-center overflow-y-auto custom-scrollbar ${theme.bgBody} p-6 animate-fade-in`}>
        <div className="w-full max-w-4xl pt-8 pb-16 space-y-8">
          <div className="flex items-center gap-2 pb-2 border-b border-white/10">
            <Skeleton className="h-10 w-32 rounded-2xl" />
            <Skeleton className="h-10 w-44 rounded-2xl" />
            <Skeleton className="h-10 w-28 rounded-2xl" />
          </div>
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className={`p-6 rounded-3xl border ${isDark ? 'border-slate-800 bg-[#0d1117]/80' : 'border-slate-200 bg-white'} space-y-4`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Skeleton className="h-6 w-24 rounded-full" />
                    <Skeleton className="h-4 w-28 rounded" />
                  </div>
                  <Skeleton className="h-8 w-24 rounded-xl" />
                </div>
                <div className="space-y-2">
                  <Skeleton className="h-5 w-3/5 rounded-lg" />
                  <Skeleton className="h-3.5 w-4/5 rounded" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (history.length === 0 && submittedPlans.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center animate-fade-in">
        <div className={`p-6 rounded-full mb-6 ${theme.cardBg}`}>
          <Clock size={48} className={theme.textMuted} />
        </div>
        <h2 className={`text-2xl font-black tracking-tight mb-2 ${theme.textBody}`}>No history yet</h2>
        <p className={`max-w-md text-sm leading-relaxed ${theme.textMuted}`}>
          When you generate lesson plans, weekly plans, or scan handwriting, they will appear here for easy access.
        </p>
      </div>
    );
  }

  return (
    <div className={`h-full flex flex-col items-center overflow-y-auto custom-scrollbar ${theme.bgBody} p-6 animate-fade-in`}>
      <div className="w-full max-w-4xl pt-8 pb-16 space-y-8">

        {/* ===== TOP VIEW FILTER TABS ===== */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-white/10 custom-scrollbar">
          <button
            onClick={() => { setViewTab('all'); setTrackerFilterStatus('all'); setTrackerCollapsed(false); }}
            className={`px-4 py-2.5 rounded-2xl text-xs font-black transition-all flex items-center gap-2 shrink-0 ${
              viewTab === 'all'
                ? 'bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-lg shadow-indigo-500/25'
                : isDark ? 'bg-[#0d1117] text-slate-400 border border-slate-800 hover:text-white' : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Clock size={15} /> All History ({history.length})
          </button>
          <button
            onClick={() => { setViewTab('submitted'); setTrackerFilterStatus('all'); setTrackerCollapsed(false); }}
            className={`px-4 py-2.5 rounded-2xl text-xs font-black transition-all flex items-center gap-2 shrink-0 ${
              viewTab === 'submitted'
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/25'
                : isDark ? 'bg-[#0d1117] text-cyan-400 border border-cyan-500/30 hover:bg-cyan-500/10' : 'bg-white text-cyan-700 border border-cyan-200 hover:bg-cyan-50'
            }`}
          >
            <BookOpen size={15} /> Submitted for Vetting ({submittedPlans.length})
          </button>
          {approvedCount > 0 && (
            <button
              onClick={() => { setViewTab('approved'); setTrackerFilterStatus('approved'); setTrackerCollapsed(false); }}
              className={`px-4 py-2.5 rounded-2xl text-xs font-black transition-all flex items-center gap-2 shrink-0 ${
                viewTab === 'approved'
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/25'
                  : isDark ? 'bg-[#0d1117] text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/10' : 'bg-white text-emerald-700 border border-emerald-200 hover:bg-emerald-50'
              }`}
            >
              <CheckCircle2 size={15} /> Approved ({approvedCount})
            </button>
          )}
          {rejectedCount > 0 && (
            <button
              onClick={() => { setViewTab('rejected'); setTrackerFilterStatus('rejected'); setTrackerCollapsed(false); }}
              className={`px-4 py-2.5 rounded-2xl text-xs font-black transition-all flex items-center gap-2 shrink-0 ${
                viewTab === 'rejected'
                  ? 'bg-gradient-to-r from-rose-500 to-red-600 text-white shadow-lg shadow-rose-500/25'
                  : isDark ? 'bg-[#0d1117] text-rose-400 border border-rose-500/30 hover:bg-rose-500/10' : 'bg-white text-rose-700 border border-rose-200 hover:bg-rose-50'
              }`}
            >
              <AlertCircle size={15} /> Revisions ({rejectedCount})
            </button>
          )}
        </div>

        {/* ===== SUBMITTED PLANS TRACKER ===== */}
        {submittedPlans.length > 0 && (viewTab === 'all' || viewTab === 'submitted' || viewTab === 'approved' || viewTab === 'rejected') && (
          <div>
            {/* Header toggle */}
            <button
              onClick={() => setTrackerCollapsed(prev => !prev)}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl border mb-3 transition-all ${isDark ? 'bg-[#0d1117] border-[#1e2736] text-slate-300 hover:border-slate-600' : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'}`}
            >
              <div className="flex items-center gap-2 flex-wrap">
                <BookOpen size={15} className={isDark ? 'text-cyan-400' : 'text-cyan-600'} />
                <span className="text-xs font-extrabold uppercase tracking-wider">My Submitted Plans</span>
                {rejectedCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-rose-500/20 text-rose-400 border border-rose-500/30">
                    {rejectedCount} need revision
                  </span>
                )}
                {approvedCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                    {approvedCount} approved
                  </span>
                )}
              </div>
              {trackerCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
            </button>

            {!trackerCollapsed && (
              <div className="space-y-3">
                {/* Search + Filter Pills Toolbar */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pb-1">
                  <input
                    type="text"
                    placeholder="Search submitted plans..."
                    value={trackerSearch}
                    onChange={(e) => setTrackerSearch(e.target.value)}
                    className={`px-3 py-1.5 text-xs rounded-xl border focus:outline-none focus:ring-1 focus:ring-cyan-500 flex-1 ${isDark ? 'bg-[#0d1117] border-slate-800 text-white placeholder:text-slate-500' : 'bg-white border-slate-200 text-slate-900 placeholder:text-slate-400'}`}
                  />
                  <div className="flex items-center gap-1 overflow-x-auto shrink-0">
                    {[
                      { id: 'all', label: `All (${submittedPlans.length})` },
                      { id: 'rejected', label: `Revisions (${rejectedCount})` },
                      { id: 'pending', label: `Pending (${pendingCount})` },
                      { id: 'approved', label: `Approved (${approvedCount})` },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setTrackerFilterStatus(f.id as any)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase transition-all ${
                          trackerFilterStatus === f.id
                            ? 'bg-cyan-500 text-black font-black shadow-sm'
                            : isDark ? 'bg-[#0d1117] text-slate-400 border border-slate-800 hover:text-white' : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredSubmittedPlans.length === 0 ? (
                  <div className="p-8 text-center rounded-3xl border border-dashed border-slate-700/50 bg-white/5 backdrop-blur-md space-y-2">
                    <p className="text-sm font-bold text-slate-300">No submitted plans found matching filters.</p>
                    <p className="text-xs text-slate-500">Try adjusting your search query or selecting a different status tab above.</p>
                  </div>
                ) : (
                  filteredSubmittedPlans.map((plan) => {
                    const config = getStatusConfig(plan.vettingStatus);
                    const isRejected = plan.vettingStatus === 'rejected';
                    const isApproved = plan.vettingStatus === 'approved';

                    const displayTopic = plan.topic && plan.topic !== 'Untitled Plan' 
                      ? plan.topic 
                      : (plan.data?.topic || plan.topic || 'Untitled Lesson Plan');
                    const displayGrade = plan.grade || plan.data?.gradeLevel || (plan as any).gradeLevel || '';
                    const displaySubject = plan.data?.subject || (plan as any).subject || '';
                    const rawDate = plan.date || (plan as any).submittedAt || (plan as any).createdAt;
                    const submittedDateStr = rawDate && !isNaN(new Date(rawDate).getTime())
                      ? new Date(rawDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
                      : '';
                    const approvedDateStr = plan.vettedAt && !isNaN(new Date(plan.vettedAt).getTime())
                      ? new Date(plan.vettedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
                      : '';

                    // NaCCA 6-standard Score calculation
                    const pData = plan.data || plan;
                    const rub = [
                      !!(pData.learningObjectives?.length || pData.indicator || pData.performanceIndicator),
                      !!(pData.coreCompetencies),
                      !!(pData.tlms || pData.resources?.length),
                      !!(pData.phases || pData.mainActivity || pData.introduction),
                      !!(pData.assessment),
                      !!(pData.differentiation?.low || pData.differentiation?.medium || pData.differentiation?.high),
                    ];
                    const scorePct = Math.round((rub.filter(Boolean).length / 6) * 100);

                    return (
                      <div
                        key={plan.id}
                        onClick={() => isRejected && onOpenRevision ? onOpenRevision(plan) : onLoadHistoryEntry(plan)}
                        className={`rounded-3xl border p-5 cursor-pointer transition-all duration-300 hover:scale-[1.01] shadow-xl backdrop-blur-xl relative overflow-hidden ${
                          isRejected
                            ? 'border-rose-500/40 bg-gradient-to-br from-rose-500/10 via-amber-500/5 to-transparent hover:border-rose-500/70 shadow-rose-500/10'
                            : isApproved
                            ? 'border-emerald-500/30 bg-gradient-to-br from-emerald-500/10 via-teal-500/5 to-transparent hover:border-emerald-500/60 shadow-emerald-500/10'
                            : isDark ? 'border-cyan-500/30 bg-[#0d1117]/90 hover:border-cyan-500/50' : 'bg-white border-slate-200 hover:border-cyan-300'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-4 flex-wrap">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-2">
                              <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${config.pillClass}`}>
                                {config.label}
                              </span>
                              <span className={`text-[10px] font-mono font-black uppercase px-2.5 py-0.5 rounded-full border ${
                                scorePct >= 80 ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' :
                                scorePct >= 50 ? 'bg-amber-500/20 text-amber-300 border-amber-500/30' :
                                'bg-rose-500/20 text-rose-300 border-rose-500/30'
                              }`}>
                                🎯 {scorePct}% NaCCA
                              </span>
                              {displayGrade && (
                                <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                                  {displayGrade}
                                </span>
                              )}
                              {displaySubject && (
                                <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-purple-500/10 text-purple-400 border border-purple-500/20">
                                  {displaySubject}
                                </span>
                              )}
                            </div>

                            <h3 className={`font-black text-base leading-snug tracking-tight ${theme.textBody}`}>
                              {displayTopic}
                            </h3>

                            <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5 flex-wrap">
                              <span>Submitted on {submittedDateStr}</span>
                              {isApproved && approvedDateStr && (
                                <span className="text-emerald-400 font-medium"> · Vetted by <strong>{plan.vettedBy}</strong> on {approvedDateStr}</span>
                              )}
                            </p>

                            {/* Headteacher feedback — shown for rejected */}
                            {isRejected && plan.headteacherFeedback && (
                              <div className="mt-3 p-3.5 rounded-2xl text-xs leading-relaxed border bg-amber-500/10 border-amber-500/30 text-amber-200 shadow-sm">
                                <span className="font-extrabold text-amber-400 uppercase text-[10px] tracking-wider block mb-1">📝 Headteacher's Feedback Notes</span>
                                {plan.headteacherFeedback}
                              </div>
                            )}

                            {/* Official Approved Seal Badge */}
                            {isApproved && (
                              <div className="mt-3 inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-extrabold">
                                <span>✓ Official GES NaCCA Seal</span>
                                <span className="text-[9px] text-emerald-400/80 font-mono">Verified Inspection Doc</span>
                              </div>
                            )}
                          </div>

                          {/* Action button */}
                          <div className="shrink-0 self-start pt-1 flex items-center gap-2">
                            {!isApproved && !isRejected && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleWithdrawPlan(plan);
                                }}
                                className="px-3 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 transition-all flex items-center gap-1.5 active:scale-95"
                                title="Recall/withdraw plan from Headteacher vetting queue"
                              >
                                <RotateCcw size={13} /> Withdraw
                              </button>
                            )}

                            {isRejected && onOpenRevision ? (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenRevision(plan);
                                }}
                                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider bg-gradient-to-r from-amber-400 via-orange-500 to-amber-500 text-black hover:scale-105 transition-all active:scale-95 shadow-lg shadow-amber-500/25"
                              >
                                <RefreshCw size={14} className="animate-spin-slow" /> Open & Revise Plan
                              </button>
                            ) : (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onLoadHistoryEntry(plan);
                                }}
                                className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-black uppercase border transition-all ${
                                  isApproved 
                                    ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white border-emerald-400/30 shadow-lg shadow-emerald-500/20 hover:scale-105' 
                                    : isDark ? 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                                }`}
                              >
                                <BookOpen size={14} /> {isApproved ? 'View & Print Official Plan' : 'View Plan'}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        )}

        {/* ===== REGULAR HISTORY ===== */}
        {viewTab === 'all' && regularHistory.length > 0 && (
          <div>
            <header className="mb-4 flex items-center justify-between">
              <div>
                <h1 className={`text-2xl font-black tracking-tight ${theme.textBody}`}>My History</h1>
                <p className={`text-xs ${theme.textMuted}`}>All your previously created lesson plans, weekly plans, and quiz resources.</p>
              </div>
              <button 
                onClick={clearAllHistory}
                className="text-xs font-bold text-rose-500 hover:text-rose-400 transition-colors flex items-center gap-1 bg-rose-500/10 px-3 py-1.5 rounded-xl border border-rose-500/20"
              >
                <Trash2 size={13} /> Clear All History
              </button>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {regularHistory.map((item) => (
                <div 
                  key={item.id}
                  onClick={() => onLoadHistoryEntry(item)}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-3 hover:scale-[1.01] ${cardBg} ${isDark ? 'border-slate-800 hover:border-slate-700' : 'border-slate-200 hover:border-slate-300'}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-slate-500/10">
                          {getIcon(item.type)}
                        </div>
                        <span className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">
                          {getTypeLabel(item.type)}
                        </span>
                      </div>
                      <button
                        onClick={(e) => deleteEntry(item.id, e)}
                        className={`p-1.5 rounded-lg transition-colors ${confirmDeleteId === item.id ? 'bg-rose-500 text-white' : 'text-slate-500 hover:text-rose-500 hover:bg-rose-500/10'}`}
                        title={confirmDeleteId === item.id ? "Click to confirm deletion" : "Delete entry"}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>

                    <h3 className={`font-black text-sm leading-snug line-clamp-2 ${theme.textBody}`}>
                      {item.topic || 'Untitled Entry'}
                    </h3>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-500/10 text-[11px] text-slate-400">
                    <span>{item.grade ? `Grade: ${item.grade}` : 'Resource'}</span>
                    <span>{item.date ? new Date(item.date).toLocaleDateString() : ''}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
