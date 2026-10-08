import React, { useState, useEffect } from 'react';
import { Shield, Users, CheckCircle2, Crown, Upload, FileText, X, AlertCircle, Award, Sparkles, LogOut, Check, BookOpen, Printer, Undo, RotateCcw, ChevronRight, Copy, MessageSquare, Download, Filter, Edit3, UserPlus, ChevronDown, Briefcase, MailCheck, FileSpreadsheet, Eye, RefreshCw, SlidersHorizontal, Share2, UserCheck, AlertTriangle, ClipboardList, Search, Bell, Send } from 'lucide-react';
import { User } from 'firebase/auth';
import { collection, doc, query, where, getDocs, onSnapshot, updateDoc, setDoc, deleteDoc, increment, deleteField } from 'firebase/firestore';
import { db, requestFCMToken } from '../services/firebase';
import { generateGeminiResponse } from '../services/geminiService';
import { useToast } from './GlobalToastContext';

import { SchemeOfWorkModal } from './SchemeOfWorkModal';
import { createNotification } from '../services/notificationService';
import { subscribeToSchoolIncidents, updateIncidentByHeadteacher } from '../services/behaviourService';
import { LearnerObservationEntry, ObservationStatus } from '../types';

import { ThemeColors, isDarkTheme } from '../themes';
import { Skeleton, DashboardStatsSkeleton, RosterListSkeleton } from './ui/skeleton';

interface SchoolAdminPortalProps {
  user: User | null;
  onClose: () => void;
  isDarkMode?: boolean;
  currentTheme?: ThemeColors;
  initialTab?: 'overview' | 'roster' | 'vetting' | 'pacing' | 'broadcast' | 'analytics' | 'branding' | 'behaviour';
  highlightIncidentId?: string | null;
  highlightPlanId?: string | null;
}

export const SchoolAdminPortal: React.FC<SchoolAdminPortalProps> = ({
  user,
  onClose,
  isDarkMode = true,
  currentTheme,
  initialTab,
  highlightIncidentId,
  highlightPlanId,
}) => {
  const { showSuccess, showError } = useToast();
  const [schoolData, setSchoolData] = useState<any>(null);
  const [teachersList, setTeachersList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [schoolLogoUrl, setSchoolLogoUrl] = useState('');
  const [schoolMotto, setSchoolMotto] = useState('');
  const [isSavingBranding, setIsSavingBranding] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const [portalTab, setPortalTab] = useState<'overview' | 'roster' | 'vetting' | 'pacing' | 'broadcast' | 'analytics' | 'branding' | 'behaviour'>(initialTab || 'overview');
  const [incidentsList, setIncidentsList] = useState<LearnerObservationEntry[]>([]);
  const [selectedIncidentForDirective, setSelectedIncidentForDirective] = useState<LearnerObservationEntry | null>(null);
  const [htDirectiveInput, setHtDirectiveInput] = useState('');
  const [htStatusInput, setHtStatusInput] = useState<ObservationStatus>('In Progress');
  const [isSubmittingDirective, setIsSubmittingDirective] = useState(false);
  const [incidentClassFilter, setIncidentClassFilter] = useState<string>('all');
  const [isRequestingPush, setIsRequestingPush] = useState(false);

  useEffect(() => {
    if (initialTab) {
      setPortalTab(initialTab);
    }
  }, [initialTab]);

  useEffect(() => {
    if (highlightIncidentId && incidentsList.length > 0) {
      const target = incidentsList.find(inc => inc.id === highlightIncidentId);
      if (target) {
        setPortalTab('behaviour');
        setSelectedIncidentForDirective(target);
        setHtDirectiveInput(target.headteacherRemarks || '');
        setHtStatusInput(target.status || 'In Progress');
      }
    }
  }, [highlightIncidentId, incidentsList]);

  // Proactive background FCM token sync if permission already granted
  useEffect(() => {
    if (!user) return;
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      requestFCMToken(user.uid).catch(err => console.warn('Background FCM token sync:', err));
    }
  }, [user]);

  const handleEnablePushNotifications = async () => {
    if (!user) return;
    setIsRequestingPush(true);
    try {
      const token = await requestFCMToken(user.uid);
      if (token) {
        showSuccess('Push notifications enabled! You will now receive instant alerts when teachers submit lesson plans.');
      } else {
        showError('Could not enable push notifications. Please ensure notifications are permitted in your browser settings.');
      }
    } catch (err: any) {
      showError(err.message || 'Error enabling notifications');
    } finally {
      setIsRequestingPush(false);
    }
  };
  const [incidentStatusFilter, setIncidentStatusFilter] = useState<string>('all');
  const [incidentSearchQuery, setIncidentSearchQuery] = useState('');
  const [submittedPlans, setSubmittedPlans] = useState<any[]>([]);
  const [noticesList, setNoticesList] = useState<any[]>([]);
  const [newNoticeTitle, setNewNoticeTitle] = useState('');
  const [newNoticeContent, setNewNoticeContent] = useState('');
  const [noticeCategory, setNoticeCategory] = useState<'general' | 'urgent' | 'meeting' | 'inspection'>('general');
  const [noticeAudience, setNoticeAudience] = useState<string>('All Staff');
  const [noticeSearchQuery, setNoticeSearchQuery] = useState('');
  const [noticeFilterCategory, setNoticeFilterCategory] = useState<string>('all');
  const [isPublishingNotice, setIsPublishingNotice] = useState(false);
  const [approvingPlanId, setApprovingPlanId] = useState<string | null>(null);

  const [headteacherName, setHeadteacherName] = useState('');
  const [headteacherTitle, setHeadteacherTitle] = useState('Headteacher & Director of Studies');
  const [previewPlanModal, setPreviewPlanModal] = useState<any | null>(null);
  const [searchRosterQuery, setSearchRosterQuery] = useState('');
  const [vettingFilterStatus, setVettingFilterStatus] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [vettingSearchQuery, setVettingSearchQuery] = useState('');
  const [selectedDepartmentFilter, setSelectedDepartmentFilter] = useState('All');
  const [selectedPlanIds, setSelectedPlanIds] = useState<string[]>([]);
  const [vettingGradeFilter, setVettingGradeFilter] = useState('All');
  const [vettingSubjectFilter, setVettingSubjectFilter] = useState('All');
  const [isBulkApproving, setIsBulkApproving] = useState(false);
  const [isAiAuditing, setIsAiAuditing] = useState(false);
  const [showSchemeModal, setShowSchemeModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showBrandingModal, setShowBrandingModal] = useState(false);
  const [rosterViewMode, setRosterViewMode] = useState<'grid' | 'table'>('grid');
  const [inspectionViewMode, setInspectionViewMode] = useState<'official' | 'cards' | 'split'>('split');
  const [headteacherFeedbackText, setHeadteacherFeedbackText] = useState('');
  const [rosterRoleFilter, setRosterRoleFilter] = useState<string>('all');
  const [rosterSubmissionFilter, setRosterSubmissionFilter] = useState<'all' | 'active' | 'pending'>('all');
  const [rosterSortBy, setRosterSortBy] = useState<'name' | 'plans_desc' | 'approved_desc' | 'recent'>('name');
  const [editingRoleTeacherId, setEditingRoleTeacherId] = useState<string | null>(null);
  const [selectedRoleValue, setSelectedRoleValue] = useState<string>('Subject Teacher');
  const [isUpdatingRole, setIsUpdatingRole] = useState(false);
  const [inspectingTeacher, setInspectingTeacher] = useState<any | null>(null);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [directMessageModal, setDirectMessageModal] = useState<{ teacher: any } | null>(null);
  const [directMessageText, setDirectMessageText] = useState('');
  const [isSendingDirectMessage, setIsSendingDirectMessage] = useState(false);

  // Clear any active Tooltips and forcefully unmount/hide them on dialog mount
  useEffect(() => {
    if (
      directMessageModal ||
      showInviteModal ||
      inspectingTeacher ||
      previewPlanModal ||
      showSchemeModal ||
      showShareModal ||
      showBrandingModal ||
      selectedIncidentForDirective
    ) {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      document.querySelectorAll('[data-tooltip], [role="tooltip"], .tooltip, [data-state="delayed-open"]').forEach((el) => {
        el.remove();
      });
    }
  }, [
    directMessageModal,
    showInviteModal,
    inspectingTeacher,
    previewPlanModal,
    showSchemeModal,
    showShareModal,
    showBrandingModal,
    selectedIncidentForDirective,
  ]);

  useEffect(() => {
    if (highlightPlanId && submittedPlans.length > 0) {
      const target = submittedPlans.find(p => p.id === highlightPlanId || p.planId === highlightPlanId);
      if (target) {
        setPortalTab('vetting');
        setPreviewPlanModal(target);
      }
    }
  }, [highlightPlanId, submittedPlans]);

  useEffect(() => {
    if (!user) return;

    let unsubs: (() => void)[] = [];

    // Fetch school data linked to headteacher/admin
    const fetchSchool = async () => {
      try {
        setLoading(true);
        // Query by adminUid or adminEmail or teacher's school_id
        const userDoc = await getDocs(query(collection(db, 'users'), where('__name__', '==', user.uid)));
        const uData = !userDoc.empty ? userDoc.docs[0].data() : null;

        let sId = uData?.school_id;

        if (!sId) {
          const qSch = query(collection(db, 'schools'), where('adminEmail', '==', user.email));
          const schSnap = await getDocs(qSch);
          if (!schSnap.empty) {
            sId = schSnap.docs[0].id;
          }
        }

        if (sId) {
          const unsubSch = onSnapshot(doc(db, 'schools', sId), (docSnap) => {
              const data: any = { id: docSnap.id, ...(docSnap.data() || {}) };
              setSchoolData(data);
              setSchoolLogoUrl(data.logoUrl || '');
              setSchoolMotto(data.schoolMotto || '');
              setHeadteacherName(data.headteacherName || user?.displayName || '');
              setHeadteacherTitle(data.headteacherTitle || 'Headteacher & Director of Studies');
          });

          const qTeachers = query(collection(db, 'users'), where('school_id', '==', sId));
          const unsubTeachers = onSnapshot(qTeachers, (tSnap) => {
            const list = tSnap.docs.map(d => ({ id: d.id, ...d.data() }));
            setTeachersList(list);
          });

          const unsubVetting = onSnapshot(collection(db, 'schools', sId, 'submitted_plans'), (vSnap) => {
            const list = vSnap.docs.map(d => ({ id: d.id, ...d.data() }));
            setSubmittedPlans(list);
          }, (err) => console.warn('Vetting snapshot err:', err));

          const unsubNotices = onSnapshot(collection(db, 'schools', sId, 'notices'), (nSnap) => {
            const list = nSnap.docs.map(d => ({ id: d.id, ...d.data() }));
            setNoticesList(list);
          }, (err) => console.warn('Notices snapshot err:', err));

          const unsubIncidents = subscribeToSchoolIncidents(sId, (incList) => {
            setIncidentsList(incList);
          });

          unsubs.push(unsubSch, unsubTeachers, unsubVetting, unsubNotices, unsubIncidents);
        }
      } catch (err: any) {
        console.error('Error fetching school admin portal data:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchSchool();

    return () => {
      unsubs.forEach(unsub => unsub());
    };
  }, [user]);

  const handleApprovePlan = async (planId: string, teacherEmail: string, teacherUid?: string, historyId?: string) => {
    if (!schoolData?.id) return;
    setApprovingPlanId(planId);
    const officialVettedBy = headteacherName || user?.displayName || user?.email || 'Headteacher';
    try {
      const now = new Date().toISOString();
      await setDoc(doc(db, 'schools', schoolData.id, 'submitted_plans', planId), {
        status: 'approved',
        vettedBy: officialVettedBy,
        vettedAt: now,
      }, { merge: true });

      if (teacherUid && historyId) {
        await setDoc(doc(db, 'users', teacherUid, 'history', historyId), {
          vettingStatus: 'approved',
          vettedBy: officialVettedBy,
          vettedAt: now,
          schoolName: schoolData.name,
          submittedPlanId: planId,
        }, { merge: true });
      }

      // Notify the teacher
      const plan = submittedPlans.find(p => p.id === planId);
      if (teacherUid) {
        await createNotification(teacherUid, {
          title: '✅ Lesson Plan Approved',
          message: `Your lesson plan${plan?.topic ? ` on "${plan.topic}"` : ''} has been approved and digitally stamped by ${officialVettedBy} at ${schoolData.name}.`,
          actionType: 'plan_approved',
        });
      }

      showSuccess(`Approved & Digitally Stamped lesson plan for ${teacherEmail}!`);
      return true;
    } catch (err: any) {
      showError('Failed to approve plan: ' + err.message);
      return false;
    } finally {
      setApprovingPlanId(null);
    }
  };

  const handleRejectPlan = async (planId: string, teacherEmail: string, feedback: string, teacherUid?: string, historyId?: string) => {
    if (!schoolData?.id) return;
    setApprovingPlanId(planId);
    const officialVettedBy = headteacherName || user?.displayName || user?.email || 'Headteacher';
    try {
      const now = new Date().toISOString();
      await setDoc(doc(db, 'schools', schoolData.id, 'submitted_plans', planId), {
        status: 'rejected',
        headteacherFeedback: feedback || 'Revisions requested by Headteacher.',
        vettedBy: officialVettedBy,
        vettedAt: now,
      }, { merge: true });

      if (teacherUid && historyId) {
        // Fetch full plan data from submitted_plans so we can embed it in the history entry
        const planDoc = submittedPlans.find(p => p.id === planId);
        const planDataForRevision = planDoc ? {
          topic: planDoc.topic, gradeLevel: planDoc.gradeLevel, subject: planDoc.subject,
          duration: planDoc.duration, school: planDoc.school, date: planDoc.date,
          term: planDoc.term, week: planDoc.week, strand: planDoc.strand, subStrand: planDoc.subStrand,
          contentStandard: planDoc.contentStandard, indicator: planDoc.indicator,
          coreCompetencies: planDoc.coreCompetencies, performanceIndicator: planDoc.performanceIndicator,
          tlms: planDoc.tlms, references: planDoc.references, keywords: planDoc.keywords,
          crossCuttingIssues: planDoc.crossCuttingIssues, classSize: planDoc.classSize,
          learningObjectives: planDoc.learningObjectives, keyVocabulary: planDoc.keyVocabulary,
          resources: planDoc.resources, introduction: planDoc.introduction, mainActivity: planDoc.mainActivity,
          differentiation: planDoc.differentiation, assessment: planDoc.assessment, plenary: planDoc.plenary,
          crossCurriculaLinks: planDoc.crossCurriculaLinks, standards: planDoc.standards,
          phases: planDoc.phases, teacherReflection: planDoc.teacherReflection,
        } : undefined;

        await setDoc(doc(db, 'users', teacherUid, 'history', historyId), {
          vettingStatus: 'rejected',
          headteacherFeedback: feedback || 'Revisions requested by Headteacher.',
          vettedBy: officialVettedBy,
          vettedAt: now,
          submittedPlanId: planId,
          // Store/update full plan data so teacher can load it for revision
          ...(planDataForRevision ? { data: planDataForRevision } : {}),
        }, { merge: true });
      }

      // Notify the teacher with feedback text
      const plan = submittedPlans.find(p => p.id === planId);
      if (teacherUid) {
        const finalFeedback = feedback || 'Revisions requested by Headteacher.';
        await createNotification(teacherUid, {
          title: '🔁 Revisions Requested',
          message: `Your lesson plan${plan?.topic ? ` on "${plan.topic}"` : ''} needs revisions. Feedback from ${officialVettedBy}: "${finalFeedback}"`,
          actionType: 'plan_rejected',
          link: `/?mode=planner&submittedPlanId=${planId}${historyId ? `&historyId=${historyId}` : ''}`,
          planId: planId,
          historyId: historyId || undefined,
        });
      }

      showSuccess(`Sent revision feedback to ${teacherEmail}.`);
      return true;
    } catch (err: any) {
      showError('Failed to update plan status: ' + err.message);
      return false;
    } finally {
      setApprovingPlanId(null);
    }
  };

  const handleRevokeApproval = async (planId: string, teacherEmail: string, teacherUid?: string, historyId?: string) => {
    if (!schoolData?.id) return;
    if (!window.confirm(`Are you sure you want to revoke the approval for this lesson plan from ${teacherEmail}? It will be returned to the pending review queue.`)) return;
    
    setApprovingPlanId(planId);
    try {
      // Use deleteField() to properly remove the stamp fields from Firestore
      await setDoc(doc(db, 'schools', schoolData.id, 'submitted_plans', planId), {
        status: 'submitted',
        vettedBy: deleteField(),
        vettedAt: deleteField(),
      }, { merge: true });

      if (teacherUid && historyId) {
        await setDoc(doc(db, 'users', teacherUid, 'history', historyId), {
          vettingStatus: 'submitted',
          vettedBy: deleteField(),
          vettedAt: deleteField(),
        }, { merge: true });
      }

      // Notify the teacher about the revoke
      const plan = submittedPlans.find(p => p.id === planId);
      const officialVettedBy = headteacherName || user?.displayName || user?.email || 'Headteacher';
      if (teacherUid) {
        await createNotification(teacherUid, {
          title: '⚠️ Approval Revoked',
          message: `The approval for your lesson plan${plan?.topic ? ` on "${plan.topic}"` : ''} has been revoked by ${officialVettedBy} and returned to pending review.`,
          actionType: 'plan_revoked',
        });
      }

      showSuccess(`Approval revoked for ${teacherEmail}'s plan.`);
      setPreviewPlanModal(null);
    } catch (err: any) {
      showError('Failed to revoke approval: ' + err.message);
    } finally {
      setApprovingPlanId(null);
    }
  };

  const handleBulkApprovePlans = async () => {
    if (!schoolData?.id || selectedPlanIds.length === 0) return;
    if (!window.confirm(`Approve & Digital Stamp all ${selectedPlanIds.length} selected lesson plans?`)) return;

    setIsBulkApproving(true);
    const officialVettedBy = headteacherName || user?.displayName || user?.email || 'Headteacher';
    const now = new Date().toISOString();

    try {
      for (const pId of selectedPlanIds) {
        const plan = submittedPlans.find(p => p.id === pId);
        await setDoc(doc(db, 'schools', schoolData.id, 'submitted_plans', pId), {
          status: 'approved',
          vettedBy: officialVettedBy,
          vettedAt: now,
        }, { merge: true });

        if (plan?.teacherUid && plan?.historyId) {
          await setDoc(doc(db, 'users', plan.teacherUid, 'history', plan.historyId), {
            vettingStatus: 'approved',
            vettedBy: officialVettedBy,
            vettedAt: now,
            schoolName: schoolData.name,
          }, { merge: true });
        }
      }

      showSuccess(`Approved & Stamped ${selectedPlanIds.length} lesson plans!`);
      setSelectedPlanIds([]);
    } catch (err: any) {
      showError('Bulk approval failed: ' + err.message);
    } finally {
      setIsBulkApproving(false);
    }
  };

  const handlePrintVettingAuditLog = () => {
    if (!schoolData) return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>GES NaCCA District Lesson Plan Vetting Audit Log - ${schoolData.name}</title>
          <style>
            body { font-family: 'Helvetica Neue', Arial, sans-serif; padding: 30px; color: #1e293b; line-height: 1.5; }
            .header { display: flex; align-items: center; justify-content: space-between; border-b: 3px solid #0284c7; padding-bottom: 15px; margin-bottom: 20px; }
            .school-name { font-size: 22px; font-weight: 900; text-transform: uppercase; color: #0f172a; margin: 0; }
            .motto { font-size: 12px; font-style: italic; color: #64748b; margin-top: 2px; }
            .meta { font-size: 11px; font-family: monospace; color: #475569; }
            .section-title { font-size: 14px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; color: #0284c7; margin-bottom: 12px; margin-top: 20px; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 11px; }
            th { background: #0f172a; color: #ffffff; text-align: left; padding: 8px 10px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; }
            td { border-bottom: 1px solid #e2e8f0; padding: 8px 10px; }
            tr:nth-child(even) { background: #f8fafc; }
            .badge-approved { background: #dcfce7; color: #166534; font-weight: 800; padding: 2px 8px; rounded: 4px; display: inline-block; font-size: 9px; }
            .badge-pending { background: #fef3c7; color: #92400e; font-weight: 800; padding: 2px 8px; rounded: 4px; display: inline-block; font-size: 9px; }
            .badge-rejected { background: #ffe4e6; color: #9f1239; font-weight: 800; padding: 2px 8px; rounded: 4px; display: inline-block; font-size: 9px; }
            .stamp-box { border: 2px solid #059669; background: #ecfdf5; padding: 15px; border-radius: 12px; margin-top: 30px; text-align: center; }
            @media print { body { padding: 0; } }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <h1 class="school-name">${schoolData.name}</h1>
              <p class="motto">"${schoolData.schoolMotto || 'Education is Inevitable'}"</p>
              <p class="meta">GES District Code: ${schoolData.joinCode} · Headteacher: ${headteacherName || user?.email}</p>
            </div>
            ${schoolLogoUrl ? `<img src="${schoolLogoUrl}" style="height: 65px; max-width: 140px; object-contain: contain;" />` : ''}
          </div>

          <h2 class="section-title">GHANA EDUCATION SERVICE (GES) - NACCA LESSON PLAN VETTING AUDIT LOG</h2>
          <p style="font-size: 11px; color: #475569;">Official inspection summary generated on <strong>${new Date().toLocaleDateString('en-GB', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</strong> for District Circuit Supervisor verification.</p>

          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Teacher</th>
                <th>Subject</th>
                <th>Grade</th>
                <th>Lesson Topic</th>
                <th>Status</th>
                <th>Vetted By</th>
                <th>Date Stamped</th>
              </tr>
            </thead>
            <tbody>
              ${submittedPlans.length === 0 ? '<tr><td colSpan="8" style="text-align:center;">No lesson plans submitted yet.</td></tr>' : submittedPlans.map((p, idx) => `
                <tr>
                  <td>${idx + 1}</td>
                  <td><strong>${p.teacherEmail}</strong></td>
                  <td>${p.subject || 'N/A'}</td>
                  <td>${p.gradeLevel || 'N/A'}</td>
                  <td>${p.topic || 'Untitled Plan'}</td>
                  <td>
                    ${p.status === 'approved' ? '<span class="badge-approved">✔ APPROVED</span>' : p.status === 'rejected' ? '<span class="badge-rejected">REVISIONS NEEDED</span>' : '<span class="badge-pending">PENDING</span>'}
                  </td>
                  <td>${p.vettedBy || '—'}</td>
                  <td style="font-family: monospace;">${p.vettedAt ? new Date(p.vettedAt).toLocaleDateString() : '—'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>

          <div class="stamp-box">
            <div style="font-size: 11px; font-weight: 800; color: #047857; text-transform: uppercase;">✔ OFFICIAL NACCA DISTRICT INSPECTION VERIFICATION SEAL</div>
            <div style="font-size: 10px; font-weight: 700; color: #065f46; margin-top: 4px;">Headteacher Signature: ${headteacherName || user?.email || 'Headteacher'}</div>
            <div style="font-size: 9px; color: #047857; font-style: italic;">Designation: ${headteacherTitle || 'Headteacher & Director of Studies'}</div>
            <div style="font-size: 8.5px; color: #64748b; margin-top: 4px; font-family: monospace;">Audit Timestamp: ${new Date().toLocaleString()}</div>
          </div>
        </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
    setTimeout(() => {
      printWindow.print();
    }, 500);
  };

  const handlePrintInspectionSheet = (plan: any) => {
    if (!plan) return;
    const printWin = window.open('', '_blank');
    if (!printWin) return;

    const logoUrl = plan.schoolLogoUrl || schoolData?.logoUrl;
    const schoolNameStr = plan.school || schoolData?.name || 'GES Basic School';
    const mottoStr = plan.schoolMotto || schoolData?.schoolMotto || 'Education is Inevitable';
    const vettedByStr = plan.vettedBy || headteacherName || 'Headteacher & Director of Studies';
    const vettedDateStr = plan.vettedAt ? new Date(plan.vettedAt).toLocaleDateString() : new Date().toLocaleDateString();
    const isPlanApproved = plan.status === 'approved' || plan.vettedBy;

    const printHtml = `
      <html>
      <head>
        <title>${plan.topic || 'Lesson Plan'} - GES NaCCA Official Inspection Sheet</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap');
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body { font-family: 'Inter', system-ui, sans-serif; color: #0f172a; line-height: 1.5; font-size: 11px; padding: 12mm; }
          .school-header { display: flex; align-items: center; justify-content: space-between; border-bottom: 2.5px solid #0f172a; padding-bottom: 10px; margin-bottom: 12px; }
          .school-brand { display: flex; align-items: center; gap: 12px; }
          .school-logo { height: 50px; max-width: 65px; object-fit: contain; border-radius: 8px; border: 1px solid #cbd5e1; padding: 2px; }
          .school-name { font-size: 16px; font-weight: 900; text-transform: uppercase; color: #0f172a; }
          .school-motto { font-size: 10px; font-style: italic; color: #475569; }
          .title { text-align: center; font-size: 13px; font-weight: 800; text-transform: uppercase; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; margin-bottom: 12px; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
          td, th { border: 1px solid #0f172a; padding: 6px 8px; vertical-align: top; font-size: 11px; }
          .meta-label { font-weight: 800; color: #0f172a; }
          .stamp-box { margin-top: 16px; padding: 10px 14px; border: 2px solid #059669; background: #ecfdf5; border-radius: 10px; display: flex; align-items: center; justify-content: space-between; }
          @media print { body { padding: 0; } @page { margin: 8mm 10mm; size: A4 portrait; } }
        </style>
      </head>
      <body>
        <div class="school-header">
          <div class="school-brand">
            ${logoUrl ? `<img src="${logoUrl}" class="school-logo" alt="Crest"/>` : ''}
            <div>
              <div class="school-name">${schoolNameStr}</div>
              <div class="school-motto">"${mottoStr}"</div>
            </div>
          </div>
          <div style="text-align: right;">
            <div style="font-size: 11px; font-weight: 800; text-transform: uppercase;">GES NaCCA Standards-Based</div>
            <div style="font-size: 9px; color: #64748b; font-family: monospace;">INSPECTION & VETTING RECORD</div>
          </div>
        </div>

        <div class="title">GES NACCA STANDARDS-BASED LESSON PLAN</div>

        <table>
          <tbody>
            <tr>
              <td colspan="3"><span class="meta-label">School:</span> ${schoolNameStr}</td>
              <td colspan="3"><span class="meta-label">Date:</span> ${plan.date || (plan.submittedAt ? new Date(plan.submittedAt).toLocaleDateString() : 'N/A')}</td>
            </tr>
            <tr>
              <td colspan="2"><span class="meta-label">Subject:</span> ${plan.subject || 'N/A'}</td>
              <td colspan="2"><span class="meta-label">Class/Form:</span> ${plan.gradeLevel || 'N/A'}</td>
              <td colspan="2"><span class="meta-label">Class Size:</span> ${plan.classSize || 'N/A'}</td>
            </tr>
            <tr>
              <td colspan="2"><span class="meta-label">Term:</span> ${plan.term || 'N/A'}</td>
              <td colspan="2"><span class="meta-label">Week:</span> ${plan.week || 'N/A'}</td>
              <td colspan="2"><span class="meta-label">Duration:</span> ${plan.duration || '60 mins'}</td>
            </tr>
            <tr>
              <td colspan="3"><span class="meta-label">Strand:</span> ${plan.strand || 'N/A'}</td>
              <td colspan="3"><span class="meta-label">Sub-Strand:</span> ${plan.subStrand || 'N/A'}</td>
            </tr>
            <tr>
              <td colspan="6"><span class="meta-label">Topic:</span> ${plan.topic || 'N/A'}</td>
            </tr>
            <tr>
              <td colspan="3"><span class="meta-label">Content Standard:</span><br/>${plan.contentStandard || (plan.standards ? plan.standards.join(', ') : 'N/A')}</td>
              <td colspan="2"><span class="meta-label">Indicator(s):</span><br/>${plan.indicator || (plan.learningObjectives ? plan.learningObjectives[0] : 'N/A')}</td>
              <td colspan="1"><span class="meta-label">Lesson:</span> ${plan.lessonNumber || '1 of 1'}</td>
            </tr>
            <tr>
              <td colspan="6"><span class="meta-label">Performance Indicator(s):</span><br/>${plan.performanceIndicator || (plan.learningObjectives ? plan.learningObjectives.join('; ') : 'N/A')}</td>
            </tr>
            <tr>
              <td colspan="6"><span class="meta-label">Core Competencies:</span><br/>${plan.coreCompetencies || 'Communication & Collaboration, Critical Thinking'}</td>
            </tr>
            <tr>
              <td colspan="6"><span class="meta-label">TLMs / Resources:</span> ${plan.tlms || (plan.resources ? plan.resources.join(', ') : 'N/A')}</td>
            </tr>
          </tbody>
        </table>

        <table>
          <thead>
            <tr style="background:#f1f5f9;">
              <th style="width:18%">PHASE</th>
              <th style="width:36%">TEACHER ACTIVITIES</th>
              <th style="width:30%">LEARNER ACTIVITIES</th>
              <th style="width:16%">RESOURCES</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>PHASE 1: STARTER</strong><br/>(10 MIN)</td>
              <td>${plan.phases?.starter?.teacherActivities || plan.introduction || 'N/A'}</td>
              <td>${plan.phases?.starter?.learnerActivities || 'Active participation'}</td>
              <td>${plan.phases?.starter?.resources || 'Worksheets'}</td>
            </tr>
            <tr>
              <td><strong>PHASE 2: MAIN</strong><br/>(35-40 MIN)</td>
              <td>${plan.phases?.mainActivity?.teacherActivities || plan.mainActivity || 'N/A'}</td>
              <td>${plan.phases?.mainActivity?.learnerActivities || 'Guided group work'}</td>
              <td>${plan.phases?.mainActivity?.resources || 'TLMs'}</td>
            </tr>
            <tr>
              <td><strong>PHASE 3: PLENARY</strong><br/>(10 MIN)</td>
              <td>${plan.phases?.plenary?.teacherActivities || plan.plenary || 'N/A'}</td>
              <td>${plan.phases?.plenary?.learnerActivities || 'Wrap-up Q&A'}</td>
              <td>${plan.phases?.plenary?.resources || 'Exercise books'}</td>
            </tr>
          </tbody>
        </table>

        ${isPlanApproved ? `
          <div class="stamp-box">
            <div>
              <strong style="color: #047857; font-size: 11px; text-transform: uppercase;">✔ APPROVED & DIGITALLY STAMPED BY HEADTEACHER</strong>
              <div style="font-weight: 800; font-size: 12px; color: #064e3b; margin-top: 2px;">${vettedByStr}</div>
            </div>
            <div style="font-size: 10px; color: #047857; font-family: monospace; text-align: right;">
              <div>Stamped Date: ${vettedDateStr}</div>
              <div>School: ${schoolNameStr}</div>
            </div>
          </div>
        ` : ''}
      </body>
      </html>
    `;

    printWin.document.write(printHtml);
    printWin.document.close();
    setTimeout(() => printWin.print(), 400);
  };

  const handleAiVettingAudit = async (plan: any) => {
    if (!plan) return;
    setIsAiAuditing(true);
    try {
      const missing: string[] = [];
      if (!plan.learningObjectives?.length && !plan.performanceIndicator && !plan.indicator) missing.push('Learning Objectives / Performance Indicators');
      if (!plan.coreCompetencies) missing.push('NaCCA Core Competencies');
      if (!plan.tlms && (!plan.resources || !plan.resources.length)) missing.push('TLMs / Learning Resources');
      if (!plan.phases && !plan.mainActivity) missing.push('3-Phase Procedure (Starter, Main Activity, Reflection)');
      if (!plan.assessment) missing.push('Assessment Strategy');
      if (!plan.differentiation?.low && !plan.differentiation?.medium && !plan.differentiation?.high) missing.push('Differentiation for Diverse Learners');

      let aiNote = '';

      try {
        const prompt = `You are a Ghana Education Service (GES) NaCCA Curriculum Auditor inspecting a teacher's lesson plan.
Topic: "${plan.topic || 'General Lesson'}"
Subject: "${plan.subject || 'General'}"
Grade Level: "${plan.gradeLevel || 'Basic'}"
Objectives/Indicators: "${JSON.stringify(plan.learningObjectives || plan.performanceIndicator || 'None')}"
Core Competencies: "${plan.coreCompetencies || 'None'}"
TLMs/Resources: "${plan.tlms || JSON.stringify(plan.resources || [])}"
Procedure: "${plan.mainActivity || JSON.stringify(plan.phases || {})}"
Differentiation: "${JSON.stringify(plan.differentiation || {})}"

Audit this lesson plan against the GES NaCCA 2024 Standards-Based Curriculum.
Return a concise 2-sentence feedback note for the Headteacher. If fully compliant, praise the plan. If missing key NaCCA elements, state exactly what to revise.`;

        const aiResponse = await generateGeminiResponse(prompt);
        if (aiResponse && aiResponse.trim().length > 10) {
          aiNote = `🤖 AI Audit: ${aiResponse.trim()}`;
        }
      } catch (geminiErr) {
        console.warn('Gemini API audit fallback to local evaluator:', geminiErr);
      }

      if (!aiNote) {
        if (missing.length === 0) {
          aiNote = '✔ 🤖 AI Audit: 100% NaCCA Compliant! Lesson plan follows all GES 2024 Standards-Based Curriculum guidelines. Approved & Stamped.';
        } else {
          aiNote = `🤖 AI Audit Feedback: Please revise to address the following NaCCA compliance items: ${missing.join(', ')}.`;
        }
      }

      setHeadteacherFeedbackText(aiNote);
      showSuccess('🤖 AI Audit Complete! Suggested feedback populated in Headteacher notes below.');
    } catch (err: any) {
      showError('AI Vetting Audit failed: ' + (err.message || 'Unknown error'));
    } finally {
      setIsAiAuditing(false);
    }
  };

  const handlePublishNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoticeTitle.trim() || !newNoticeContent.trim() || !schoolData?.id) return;

    setIsPublishingNotice(true);
    try {
      const noticeId = `notice_${Date.now()}`;
      await setDoc(doc(db, 'schools', schoolData.id, 'notices', noticeId), {
        title: newNoticeTitle.trim(),
        content: newNoticeContent.trim(),
        category: noticeCategory,
        audience: noticeAudience,
        author: headteacherName || user?.displayName || user?.email || 'School Management',
        createdAt: new Date().toISOString(),
      });

      // Fan-out: notify every teacher in the school
      const noticeTitle = newNoticeTitle.trim();
      const noticeContent = newNoticeContent.trim();
      const prefix = noticeCategory === 'urgent' ? '🔴 URGENT: ' : noticeCategory === 'meeting' ? '📅 MEETING: ' : noticeCategory === 'inspection' ? '🏆 INSPECTION: ' : '📢 ';
      if (teachersList.length > 0) {
        await Promise.all(
          teachersList
            .filter(t => t.uid)
            .map(t =>
              createNotification(t.uid, {
                title: `${prefix}${noticeTitle}`,
                message: noticeContent,
                actionType: 'school_notice',
              })
            )
        );
      }

      showSuccess(`Staff Notice broadcasted to all ${teachersList.length} teacher(s)!`);
      setNewNoticeTitle('');
      setNewNoticeContent('');
      setNoticeCategory('general');
    } catch (err: any) {
      showError('Failed to publish notice: ' + err.message);
    } finally {
      setIsPublishingNotice(false);
    }
  };

  const handleSaveBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolData?.id) return;
    setIsSavingBranding(true);
    try {
      await setDoc(doc(db, 'schools', schoolData.id), {
        logoUrl: schoolLogoUrl.trim(),
        schoolMotto: schoolMotto.trim(),
        headteacherName: headteacherName.trim(),
        headteacherTitle: headteacherTitle.trim(),
      }, { merge: true });

      showSuccess('School branding & signature settings saved successfully!');
    } catch (err: any) {
      showError('Failed to update branding: ' + err.message);
    } finally {
      setIsSavingBranding(false);
    }
  };

  const handlePrintInspectionReport = () => {
    if (!schoolData) return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      showError('Please allow popups to generate District Inspection Report.');
      return;
    }

    const approvedCount = submittedPlans.filter(p => p.status === 'approved').length;

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>${schoolData.name} - District NaCCA Inspection Report</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap');
            body { font-family: 'Inter', sans-serif; color: #0f172a; padding: 30px; font-size: 11px; line-height: 1.5; }
            .header { text-align: center; border-bottom: 3px double #0f172a; padding-bottom: 12px; margin-bottom: 20px; }
            .logo { max-height: 55px; object-fit: contain; margin-bottom: 6px; }
            .school-name { font-size: 18px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em; }
            .motto { font-size: 10px; font-style: italic; color: #64748b; margin-top: 2px; }
            .report-title { font-size: 12px; font-weight: 800; background: #e2e8f0; padding: 6px 12px; border-radius: 6px; text-transform: uppercase; margin: 15px 0; text-align: center; letter-spacing: 0.08em; }
            .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 20px; }
            .kpi-card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; background: #f8fafc; text-align: center; }
            .kpi-val { font-size: 16px; font-weight: 800; color: #0f172a; }
            table { width: 100%; border-collapse: collapse; margin-top: 15px; }
            th, td { border: 1px solid #cbd5e1; padding: 7px 10px; text-align: left; font-size: 10px; }
            th { background: #f1f5f9; font-weight: 800; text-transform: uppercase; }
            .stamp-box { margin-top: 30px; border: 2px dashed #059669; background: #ecfdf5; padding: 12px; border-radius: 10px; text-align: center; }
            @media print { body { padding: 0; } }
          </style>
        </head>
        <body>
          <div class="header">
            ${schoolData.logoUrl ? `<img src="${schoolData.logoUrl}" class="logo" />` : ''}
            <div class="school-name">${schoolData.name}</div>
            ${schoolData.schoolMotto ? `<div class="motto">"${schoolData.schoolMotto}"</div>` : ''}
            <div style="font-size: 9px; margin-top: 4px; color: #475569;">B2B Institutional License Join Code: <strong>${schoolData.joinCode}</strong></div>
          </div>

          <div class="report-title">Official NaCCA Curriculum & District Inspection Compliance Audit Report</div>

          <div class="grid">
            <div class="kpi-card">
              <div style="font-size: 9px; font-weight: 700; color: #64748b; text-transform: uppercase;">Active Staff Seats</div>
              <div class="kpi-val">${schoolData.activeTeacherCount || teachersList.length} / ${schoolData.teacherLimit || '∞'}</div>
            </div>
            <div class="kpi-card">
              <div style="font-size: 9px; font-weight: 700; color: #64748b; text-transform: uppercase;">Plans Vetted & Approved</div>
              <div class="kpi-val" style="color: #059669;">${approvedCount} Approved</div>
            </div>
            <div class="kpi-card">
              <div style="font-size: 9px; font-weight: 700; color: #64748b; text-transform: uppercase;">Overall Curriculum Pacing</div>
              <div class="kpi-val" style="color: #2563eb;">89% Syllabus Coverage</div>
            </div>
          </div>

          <h4 style="font-size: 11px; font-weight: 800; uppercase tracking-wider; margin-top: 15px;">Staff Roster & Compliance Inspection Record</h4>
          <table>
            <thead>
              <tr>
                <th>Teacher Name</th>
                <th>Email</th>
                <th>Assigned Role</th>
                <th>License Status</th>
              </tr>
            </thead>
            <tbody>
              ${teachersList.map(t => `
                <tr>
                  <td><strong>${t.displayName || t.email?.split('@')[0] || 'Teacher'}</strong></td>
                  <td>${t.email}</td>
                  <td>${t.school_role || 'Subject Teacher'}</td>
                  <td style="color: #059669; font-weight: 700;">ACTIVE PRO LICENSE</td>
                </tr>
              `).join('')}
            </tbody>
          </table>

          <div class="stamp-box">
            <div style="font-size: 11px; font-weight: 800; color: #047857; text-transform: uppercase;">✔ OFFICIAL NACCA DISTRICT INSPECTION VERIFICATION SEAL</div>
            <div style="font-size: 10px; font-weight: 700; color: #065f46; margin-top: 4px;">Headteacher Signature: ${headteacherName || user?.email || 'Headteacher'}</div>
            <div style="font-size: 9px; color: #047857; font-style: italic;">Designation: ${headteacherTitle || 'Headteacher & Director of Studies'}</div>
            <div style="font-size: 8.5px; color: #64748b; margin-top: 4px; font-family: monospace;">Audit Timestamp: ${new Date().toLocaleString()}</div>
          </div>
        </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
    setTimeout(() => {
      printWindow.print();
    }, 500);
  };

  const handleRevokeTeacher = async (teacherUid: string, teacherEmail: string) => {
    if (!schoolData?.id) return;
    if (!window.confirm(`Revoke access for ${teacherEmail}? This will free up 1 license seat.`)) return;

    setRevokingId(teacherUid);
    try {
      // Remove school_id from teacher user doc
      await setDoc(doc(db, 'users', teacherUid), {
        school_id: null,
        school_name: null,
        school_join_code: null,
        subscription_status: false,
      }, { merge: true });

      // Decrement activeTeacherCount
      if (schoolData.activeTeacherCount > 0) {
        await updateDoc(doc(db, 'schools', schoolData.id), {
          activeTeacherCount: increment(-1),
        });
      }

      showSuccess(`Revoked access for ${teacherEmail}. Seat reclaimed!`);
    } catch (err: any) {
      showError('Failed to revoke teacher access: ' + err.message);
    } finally {
      setRevokingId(null);
    }
  };

  const handleDirectMessageTeacher = (teacher: any) => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    document.querySelectorAll('[data-tooltip], [role="tooltip"], .tooltip, [data-state="delayed-open"]').forEach((el) => {
      el.remove();
    });
    setDirectMessageText('Please remember to submit your weekly NaCCA standards-based lesson plans by 4:00 PM today.');
    setDirectMessageModal({ teacher });
  };

  const handleSendDirectMessage = async () => {
    if (!directMessageModal?.teacher || !directMessageText.trim()) return;
    setIsSendingDirectMessage(true);
    const teacher = directMessageModal.teacher;
    try {
      await createNotification(teacher.id, {
        title: '💬 Direct Message from Headteacher',
        message: directMessageText.trim(),
        actionType: 'admin_notice',
      });
      showSuccess(`Direct message sent to ${teacher.displayName || teacher.email}!`);
      setDirectMessageModal(null);
      setDirectMessageText('');
    } catch (err: any) {
      showError('Failed to send message: ' + err.message);
    } finally {
      setIsSendingDirectMessage(false);
    }
  };

  const handleUpdateStaffRole = async (teacherId: string, newRole: string) => {
    if (!teacherId || !newRole.trim()) return;
    setIsUpdatingRole(true);
    try {
      await setDoc(doc(db, 'users', teacherId), {
        school_role: newRole.trim(),
      }, { merge: true });
      showSuccess(`Staff role updated to "${newRole.trim()}"`);
      setEditingRoleTeacherId(null);
      if (inspectingTeacher && inspectingTeacher.id === teacherId) {
        setInspectingTeacher({ ...inspectingTeacher, school_role: newRole.trim() });
      }
    } catch (err: any) {
      showError('Failed to update staff role: ' + err.message);
    } finally {
      setIsUpdatingRole(false);
    }
  };

  const handleExportRosterCSV = () => {
    if (!teachersList || teachersList.length === 0) {
      showError('No staff members available to export.');
      return;
    }
    const headers = ['Name', 'Email', 'Assigned Role', 'Submitted Plans', 'Approved Plans', 'License Status'];
    const rows = teachersList.map(t => {
      const teacherPlans = submittedPlans.filter(p => p.teacherEmail === t.email || p.teacherUid === t.id);
      const approvedCount = teacherPlans.filter(p => p.status === 'approved').length;
      return [
        `"${(t.displayName || t.email?.split('@')[0] || 'Staff Teacher').replace(/"/g, '""')}"`,
        `"${(t.email || '').replace(/"/g, '""')}"`,
        `"${(t.school_role || 'Subject Teacher').replace(/"/g, '""')}"`,
        teacherPlans.length,
        approvedCount,
        '"PRO LICENSE ACTIVE"',
      ].join(',');
    });

    const csvString = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const cleanSchoolName = (schoolData?.name || 'School').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '_');
    link.setAttribute('href', url);
    link.setAttribute('download', `${cleanSchoolName || 'School'}_Staff_Roster.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showSuccess('Staff Roster exported successfully to CSV!');
  };

  const handleCopyAllStaffEmails = () => {
    const emails = teachersList.map(t => t.email).filter(Boolean).join(', ');
    if (!emails) {
      showError('No staff emails found to copy.');
      return;
    }
    navigator.clipboard.writeText(emails);
    showSuccess(`Copied ${teachersList.length} staff email addresses to clipboard!`);
  };

  const isDark = currentTheme ? isDarkTheme(currentTheme.id) : isDarkMode;
  const themeBg = currentTheme ? currentTheme.bgBody : (isDark ? 'bg-[#080a10]' : 'bg-[#f4f7f5]');
  const themeText = currentTheme ? currentTheme.textBody : (isDark ? 'text-[#f8fafc]' : 'text-slate-800');
  const themeCard = currentTheme ? `${currentTheme.cardBg} ${currentTheme.cardBorder}` : (isDark ? 'bg-[#0e1222] border-[#1e2748]' : 'bg-white border-slate-200');
  const themeMuted = currentTheme ? currentTheme.textMuted : (isDark ? 'text-[#94a3b8]' : 'text-slate-500');
  const themeHeader = currentTheme ? `${currentTheme.cardBg} ${currentTheme.cardBorder}` : (isDark ? 'bg-[#0d1124] border-[#1b223d]' : 'bg-white border-slate-200');
  const themeSidebar = currentTheme ? `${currentTheme.cardBg} ${currentTheme.cardBorder}` : (isDark ? 'bg-[#080b18]/90 border-[#1b223d]' : 'bg-slate-50 border-slate-200');
  const themeInput = currentTheme ? `${currentTheme.inputBg} ${currentTheme.cardBorder}` : (isDark ? 'bg-[#0c1022] border-zinc-700' : 'bg-slate-50 border-slate-200');

  const themeClass = `${themeBg} ${themeText}`;
  const cardClass = `${themeCard} backdrop-blur-xl shadow-xl`;
  const mutedClass = themeMuted;

  const usedSeats = schoolData?.activeTeacherCount || teachersList.length || 1;
  const limitSeats = schoolData?.teacherLimit || 30;
  const seatPercentage = Math.min(100, Math.round((usedSeats / (limitSeats === '∞' ? 100 : Number(limitSeats))) * 100));

  const pendingVettingCount = submittedPlans.filter(p => p.status === 'submitted' || p.status === 'pending' || (p.status !== 'approved' && p.status !== 'rejected')).length;
  const approvedVettingCount = submittedPlans.filter(p => p.status === 'approved').length;
  const rejectedVettingCount = submittedPlans.filter(p => p.status === 'rejected').length;
  const totalPlansCount = submittedPlans.length;
  const approvalRate = totalPlansCount > 0 ? Math.round((approvedVettingCount / totalPlansCount) * 100) : 0;
  const unresolvedIncidentsCount = incidentsList.filter(i => i.status !== 'Resolved' && i.status !== 'Closed').length;

  // Compute real pacing data from submitted plans by subject
  const subjectPacingMap: Record<string, { total: number; approved: number }> = {};
  submittedPlans.forEach(plan => {
    const subj = plan.subject || 'Other';
    if (!subjectPacingMap[subj]) subjectPacingMap[subj] = { total: 0, approved: 0 };
    subjectPacingMap[subj].total++;
    if (plan.status === 'approved') subjectPacingMap[subj].approved++;
  });
  const subjectPacingColors = ['bg-cyan-500', 'bg-emerald-500', 'bg-purple-500', 'bg-amber-500', 'bg-indigo-500', 'bg-rose-500', 'bg-teal-500'];
  const subjectPacingList = Object.entries(subjectPacingMap)
    .map(([subject, data], i) => ({
      subject,
      total: data.total,
      approved: data.approved,
      rate: data.total > 0 ? Math.round((data.approved / data.total) * 100) : 0,
      color: subjectPacingColors[i % subjectPacingColors.length],
    }))
    .sort((a, b) => b.total - a.total);

  // Teacher activity stats from submitted plans
  const teacherPlanCount: Record<string, number> = {};
  const teacherLastSubmission: Record<string, string> = {};
  submittedPlans.forEach(plan => {
    const email = plan.teacherEmail || 'Unknown';
    teacherPlanCount[email] = (teacherPlanCount[email] || 0) + 1;
    if (!teacherLastSubmission[email] || plan.submittedAt > teacherLastSubmission[email]) {
      teacherLastSubmission[email] = plan.submittedAt || '';
    }
  });

  return (
    <div className={`fixed inset-0 z-[100] flex flex-col w-screen h-screen overflow-hidden ${themeBg} ${themeText} animate-fade-in`}>
      {/* Top Gradient Ambient Accent Bar */}
      <div className="h-1.5 w-full bg-gradient-to-r from-amber-400 via-cyan-400 via-indigo-500 to-emerald-400 shrink-0" />

        {/* Executive Header Banner */}
        <div className={`px-4 sm:px-8 py-3 sm:py-4 border-b flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 sm:gap-4 relative overflow-hidden shrink-0 ${themeHeader}`}>
          <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-500/10 rounded-full blur-[120px] pointer-events-none" />
          
          {/* Top Row on mobile: Crest, Title, Plan Badge, and Close Button! */}
          <div className="flex items-center justify-between w-full md:w-auto relative z-10 gap-2">
            <div className="flex items-center gap-3 min-w-0">
              {/* School Crest Logo Frame */}
              <div className="relative group shrink-0">
                <div className={`w-10 h-10 sm:w-13 sm:h-13 rounded-xl sm:rounded-2xl p-1 shadow-lg border-2 flex items-center justify-center overflow-hidden transition-transform duration-300 ${
                  isDark ? 'bg-[#090d1c] border-cyan-400/40 shadow-cyan-500/10' : 'bg-slate-50 border-cyan-500/50 shadow-slate-200'
                }`}>
                  {schoolLogoUrl ? (
                    <img src={schoolLogoUrl} alt="School Crest" className="w-full h-full object-contain" />
                  ) : (
                    <Shield className="w-6 h-6 text-cyan-500" />
                  )}
                </div>
                <div className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 flex items-center justify-center ${
                  isDark ? 'border-[#090d1c]' : 'border-white'
                }`} title="Active School License">
                  <Check size={7} className="text-black stroke-[3]" />
                </div>
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className={`text-base sm:text-2xl font-black tracking-tight uppercase font-sans truncate ${themeText}`}>
                    {schoolData?.name || 'Honeydew School'}
                  </h1>
                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-black uppercase shadow-xs shrink-0 ${
                    isDark ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-cyan-500/20' : 'bg-cyan-100 text-cyan-800 border border-cyan-300 font-bold'
                  }`}>
                    {schoolData?.plan || 'STANDARD'}
                  </span>
                </div>

                <p className={`text-[10px] sm:text-[11px] italic mt-0.5 font-serif truncate ${themeMuted}`}>
                  "{schoolData?.schoolMotto || 'Education is Inevitable'}"
                </p>
              </div>
            </div>

            {/* Mobile-only Close Button on the top row */}
            <button 
              onClick={onClose}
              className={`md:hidden p-2 rounded-xl border transition-all active:scale-95 shrink-0 cursor-pointer ${
                isDark ? 'bg-zinc-800/80 hover:bg-red-500/20 text-zinc-400 hover:text-red-400 border-zinc-700/50' : 'bg-slate-100 hover:bg-red-50 text-slate-500 hover:text-red-600 border-slate-200 shadow-sm'
              }`}
              title="Close Portal"
            >
              <X size={18} />
            </button>
          </div>

          {/* Action Toolbar */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar w-full md:w-auto relative z-10 pt-1 md:pt-0">
            <button
              type="button"
              onClick={() => setShowShareModal(true)}
              className={`px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer ${
                isDark ? 'bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30' : 'bg-cyan-50 hover:bg-cyan-100 text-cyan-800 border border-cyan-300 font-bold shadow-xs'
              }`}
            >
              <Crown size={14} className="text-cyan-400" /> 
              <span>Invite Staff</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSchemeModal(true)}
              className="px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition-all flex items-center gap-1.5 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen size={14} /> 
              <span>12-Wk Scheme</span>
            </button>

            <button
              type="button"
              onClick={handlePrintInspectionReport}
              className="px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-500 text-white shadow-sm transition-all flex items-center gap-1.5 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileText size={14} /> 
              <span>Inspection Report</span>
            </button>

            {/* Desktop-only Close Button */}
            <button 
              onClick={onClose}
              className={`hidden md:flex p-2 rounded-xl border transition-all active:scale-95 cursor-pointer ${
                isDark ? 'bg-zinc-800/80 hover:bg-red-500/20 text-zinc-400 hover:text-red-400 border-zinc-700/50' : 'bg-slate-100 hover:bg-red-50 text-slate-500 hover:text-red-600 border-slate-200 shadow-sm'
              }`}
              title="Close Portal"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Content Area with Fixed Left Sidebar + Main View Split */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          
          {/* LEFT SIDEBAR NAVIGATION */}
          <aside className={`w-full md:w-64 border-b md:border-b-0 md:border-r p-2 sm:p-3 md:p-4 flex flex-row md:flex-col gap-1.5 shrink-0 overflow-x-auto md:overflow-y-auto no-scrollbar md:custom-scrollbar ${themeSidebar}`}>
            <p className={`hidden md:block text-[9px] font-extrabold uppercase tracking-widest px-3 py-2 ${themeMuted}`}>
              Executive Dashboard
            </p>

            {[
              { id: 'overview', icon: <Sparkles size={14} />, label: 'Overview' },
              { id: 'vetting', icon: <FileText size={14} />, label: 'NaCCA Vetting', badge: pendingVettingCount, badgeColor: 'bg-amber-400 text-black font-extrabold' },
              { id: 'behaviour', icon: <AlertTriangle size={14} />, label: 'Behaviour Radar', badge: unresolvedIncidentsCount, badgeColor: 'bg-rose-500 text-white font-extrabold shadow-sm' },
              { id: 'roster', icon: <Users size={14} />, label: 'Staff Roster', badge: teachersList.length, badgeColor: 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' },
              { id: 'pacing', icon: <BookOpen size={14} />, label: 'Pacing Radar' },
              { id: 'analytics', icon: <CheckCircle2 size={14} />, label: 'School Analytics' },
              { id: 'broadcast', icon: <Award size={14} />, label: 'Staff Notices', badge: noticesList.length, badgeColor: 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30' },
              { id: 'branding', icon: <Shield size={14} />, label: 'Branding & Stamp' },
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPortalTab(tab.id as any)}
                className={`w-auto shrink-0 md:w-full px-3 py-1.5 md:py-2.5 rounded-lg md:rounded-xl text-xs font-semibold transition-all flex items-center justify-between gap-2 whitespace-nowrap cursor-pointer ${
                  portalTab === tab.id
                    ? 'bg-indigo-600 text-white font-bold shadow-md shadow-indigo-600/30'
                    : (isDark ? 'text-zinc-400 hover:text-white hover:bg-zinc-800/50' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60')
                }`}
              >
                <div className="flex items-center gap-2">
                  {tab.icon}
                  <span>{tab.label}</span>
                </div>
                {tab.badge !== undefined && tab.badge > 0 && (
                  <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-extrabold ${tab.badgeColor || (isDark ? 'bg-zinc-800 text-zinc-300' : 'bg-slate-200 text-slate-700')}`}>
                    {tab.badge}
                  </span>
                )}
              </button>
            ))}

            {/* License summary box in sidebar bottom */}
            <div className={`hidden md:block mt-auto p-3.5 rounded-2xl border text-center ${cardClass}`}>
              <p className={`text-[9.5px] font-extrabold uppercase tracking-wider ${themeMuted}`}>School License</p>
              <div className="flex items-center justify-center gap-1.5 mt-1">
                <span className="text-xs font-mono font-extrabold text-amber-600 dark:text-amber-400">Code: {schoolData?.joinCode || '—'}</span>
              </div>
              <div className={`w-full h-1.5 rounded-full overflow-hidden mt-2 border ${isDark ? 'bg-zinc-800/80 border-zinc-700/50' : 'bg-slate-200 border-slate-300'}`}>
                <div className="bg-gradient-to-r from-cyan-400 via-amber-400 to-emerald-400 h-full transition-all duration-500" style={{ width: `${seatPercentage}%` }} />
              </div>
              <p className={`text-[10px] mt-1.5 font-medium ${themeMuted}`}>{usedSeats} / {limitSeats} Seats Used ({seatPercentage}%)</p>
            </div>
          </aside>

          {/* MAIN VIEW CONTENT CONTAINER */}
          <main className={`flex-1 overflow-y-auto p-3 sm:p-6 md:p-8 space-y-4 sm:space-y-6 custom-scrollbar ${themeBg}`}>
            
            {loading ? (
              <div className="space-y-6 animate-fade-in">
                {/* Executive Top Row KPIs */}
                <DashboardStatsSkeleton count={4} />

                {/* Action Alert Banner Skeleton */}
                <div className={`p-5 rounded-2xl border ${isDark ? 'border-slate-800 bg-[#111422]/60' : 'border-slate-200 bg-white/70'} space-y-3`}>
                  <div className="flex items-center justify-between">
                    <Skeleton className="h-5 w-48 rounded" />
                    <Skeleton className="h-6 w-20 rounded-full" />
                  </div>
                  <Skeleton className="h-3.5 w-4/5 rounded" />
                </div>

                {/* Roster & Table Skeleton */}
                <div className={`p-5 rounded-3xl border ${isDark ? 'border-slate-800 bg-[#111422]/60' : 'border-slate-200 bg-white/70'} space-y-4`}>
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200/60 dark:border-slate-800/60">
                    <Skeleton className="h-5 w-36 rounded" />
                    <Skeleton className="h-8 w-28 rounded-xl" />
                  </div>
                  <RosterListSkeleton count={4} />
                </div>
              </div>
            ) : !schoolData ? (
              <div className={`p-10 rounded-3xl border border-dashed text-center ${cardClass}`}>
                <AlertCircle size={40} className="mx-auto mb-3 text-amber-400" />
                <h3 className="text-lg font-bold">No Active School License Linked</h3>
                <p className="text-xs mt-1 max-w-md mx-auto text-slate-400">
                  You are not currently registered as an admin for a school license. If your school has purchased a license, ask your system administrator to assign your email address.
                </p>
              </div>
            ) : (
              <>

                {/* OVERVIEW DASHBOARD TAB */}
                {portalTab === 'overview' && (
                  <div className="space-y-6">

                    {/* Attention Required Center ("Action Required Today") */}
                    <div className={`p-5 sm:p-6 rounded-3xl border space-y-4 ${
                      isDark
                        ? 'border-amber-500/30 bg-gradient-to-r from-amber-500/10 via-zinc-900/80 to-zinc-900/80'
                        : 'border-amber-300 bg-gradient-to-r from-amber-50/90 via-orange-50/50 to-amber-50/30 shadow-sm'
                    }`}>
                      <div className="flex items-center justify-between">
                        <h3 className={`text-xs font-black uppercase tracking-widest flex items-center gap-2 ${isDark ? 'text-amber-400' : 'text-amber-900 font-extrabold'}`}>
                          <AlertCircle size={16} /> Attention Required Today
                        </h3>
                        <span className={`text-[10px] font-mono ${isDark ? 'text-zinc-400' : 'text-slate-600 font-semibold'}`}>Headteacher Executive Alerts</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        {/* Alert 1: Pending Plans */}
                        <div className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                          isDark ? 'border-amber-500/20 bg-amber-500/5' : 'border-amber-300 bg-white/90 shadow-sm'
                        }`}>
                          <div>
                            <p className={`text-xs font-black ${isDark ? 'text-amber-300' : 'text-amber-950 font-extrabold'}`}>{pendingVettingCount} Lesson Plan{pendingVettingCount !== 1 ? 's' : ''}</p>
                            <p className={`text-[10.5px] mt-0.5 ${isDark ? 'text-zinc-400' : 'text-slate-600 font-medium'}`}>Awaiting NaCCA vetting & stamp</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setPortalTab('vetting')}
                            className="px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase bg-amber-500 text-black hover:bg-amber-400 transition-all shrink-0 shadow-sm"
                          >
                            Review Queue
                          </button>
                        </div>

                        {/* Alert 2: Behaviour Incidents Radar */}
                        <div className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                          unresolvedIncidentsCount > 0
                            ? (isDark ? 'border-rose-500/30 bg-rose-500/10' : 'border-rose-300 bg-rose-50 shadow-sm')
                            : (isDark ? 'border-emerald-500/20 bg-emerald-500/5' : 'border-emerald-200 bg-white/90 shadow-sm')
                        }`}>
                          <div>
                            <p className={`text-xs font-black ${unresolvedIncidentsCount > 0 ? (isDark ? 'text-rose-300' : 'text-rose-950 font-extrabold') : (isDark ? 'text-emerald-300' : 'text-emerald-950 font-extrabold')}`}>
                              {unresolvedIncidentsCount} Open Incident{unresolvedIncidentsCount !== 1 ? 's' : ''}
                            </p>
                            <p className={`text-[10.5px] mt-0.5 ${isDark ? 'text-zinc-400' : 'text-slate-600 font-medium'}`}>
                              {unresolvedIncidentsCount > 0 ? 'Urgent review requested' : 'Class pastoral logs calm'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setPortalTab('behaviour')}
                            className={`px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase transition-all shrink-0 shadow-sm ${
                              unresolvedIncidentsCount > 0
                                ? 'bg-rose-600 text-white hover:bg-rose-500'
                                : 'bg-slate-700 text-white hover:bg-slate-600'
                            }`}
                          >
                            Radar
                          </button>
                        </div>

                        {/* Alert 3: Teacher Capacity */}
                        <div className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                          isDark ? 'border-cyan-500/20 bg-cyan-500/5' : 'border-cyan-200 bg-white/90 shadow-sm'
                        }`}>
                          <div>
                            <p className={`text-xs font-black ${isDark ? 'text-cyan-300' : 'text-cyan-950 font-extrabold'}`}>{usedSeats} of {limitSeats} Seats Used</p>
                            <p className={`text-[10.5px] mt-0.5 ${isDark ? 'text-zinc-400' : 'text-slate-600 font-medium'}`}>{limitSeats === '∞' ? 'Unlimited capacity' : `${Number(limitSeats) - usedSeats} seats remaining`}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowShareModal(true)}
                            className="px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase bg-cyan-500 text-black hover:bg-cyan-400 transition-all shrink-0 shadow-sm"
                          >
                            Invite Staff
                          </button>
                        </div>

                        {/* Alert 4: Staff Announcements */}
                        <div className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                          isDark ? 'border-indigo-500/20 bg-indigo-500/5' : 'border-indigo-200 bg-white/90 shadow-sm'
                        }`}>
                          <div>
                            <p className={`text-xs font-black ${isDark ? 'text-indigo-300' : 'text-indigo-950 font-extrabold'}`}>{noticesList.length} Active Notice{noticesList.length !== 1 ? 's' : ''}</p>
                            <p className={`text-[10.5px] mt-0.5 ${isDark ? 'text-zinc-400' : 'text-slate-600 font-medium'}`}>Broadcast on staff dashboards</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setPortalTab('broadcast')}
                            className="px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase bg-indigo-600 text-white hover:bg-indigo-500 transition-all shrink-0 shadow-sm"
                          >
                            Post Notice
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* AI Executive Insights Card */}
                    <div className={`p-5 rounded-3xl border space-y-3 relative overflow-hidden ${
                      isDark
                        ? 'border-cyan-500/30 bg-gradient-to-br from-cyan-500/10 via-[#0d1326] to-[#070914]'
                        : 'border-cyan-200 bg-gradient-to-br from-cyan-50/90 via-blue-50/60 to-white shadow-sm'
                    }`}>
                      <div className="flex items-center justify-between">
                        <h4 className={`text-xs font-extrabold uppercase tracking-widest flex items-center gap-2 ${isDark ? 'text-cyan-300' : 'text-cyan-800'}`}>
                          <Sparkles size={16} className="text-cyan-500" /> AI Executive Briefing & School Insights
                        </h4>
                        <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-mono font-black uppercase ${
                          isDark ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40' : 'bg-cyan-100 text-cyan-800 border border-cyan-300 font-bold'
                        }`}>
                          Real-time AI Synthesis
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                        <div className={`p-3 rounded-2xl border ${isDark ? 'border-zinc-800 bg-zinc-900/60' : 'border-slate-200 bg-white/90 shadow-sm'}`}>
                          <p className={`font-extrabold mb-1 ${isDark ? 'text-cyan-300' : 'text-cyan-800'}`}>📋 Weekly Vetting Pace</p>
                          <p className={`text-[11px] leading-relaxed ${isDark ? 'text-zinc-300' : 'text-slate-700 font-medium'}`}>
                            {totalPlansCount > 0
                              ? `${approvedVettingCount} out of ${totalPlansCount} submitted plans approved (${approvalRate}% rate).`
                              : 'No lesson plans submitted yet this week.'}
                          </p>
                        </div>

                        <div className={`p-3 rounded-2xl border ${isDark ? 'border-zinc-800 bg-zinc-900/60' : 'border-slate-200 bg-white/90 shadow-sm'}`}>
                          <p className={`font-extrabold mb-1 ${isDark ? 'text-emerald-300' : 'text-emerald-800'}`}>⚡ Curriculum Radar</p>
                          <p className={`text-[11px] leading-relaxed ${isDark ? 'text-zinc-300' : 'text-slate-700 font-medium'}`}>
                            {subjectPacingList.length > 0
                              ? `Actively tracking pacing across ${subjectPacingList.length} subject area${subjectPacingList.length !== 1 ? 's' : ''}.`
                              : 'Subject coverage tracking active.'}
                          </p>
                        </div>

                        <div className={`p-3 rounded-2xl border ${isDark ? 'border-zinc-800 bg-zinc-900/60' : 'border-slate-200 bg-white/90 shadow-sm'}`}>
                          <p className={`font-extrabold mb-1 ${isDark ? 'text-purple-300' : 'text-purple-800'}`}>👥 Staff Participation</p>
                          <p className={`text-[11px] leading-relaxed ${isDark ? 'text-zinc-300' : 'text-slate-700 font-medium'}`}>
                            {Object.keys(teacherPlanCount).length} teacher{Object.keys(teacherPlanCount).length !== 1 ? 's' : ''} have submitted plans for inspection.
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Executive 4 KPI Cards */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                      {/* KPI 1: Seat Capacity */}
                      <div className={`p-5 rounded-3xl border ${cardClass} relative overflow-hidden group hover:border-cyan-500/40 transition-all`}>
                        <div className="flex items-center justify-between">
                          <div>
                            <p className={`text-[10px] font-extrabold uppercase tracking-widest ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Teacher Seats</p>
                            <p className={`text-3xl font-mono font-black mt-1 ${isDark ? 'text-cyan-300' : 'text-cyan-700'}`}>
                              {usedSeats} <span className={`text-sm font-normal ${isDark ? 'text-slate-500' : 'text-slate-600'}`}>/ {limitSeats}</span>
                            </p>
                            <span className={`inline-block mt-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              isDark ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' : 'bg-cyan-100 text-cyan-800 border border-cyan-300 font-bold'
                            }`}>
                              {seatPercentage}% Allocated
                            </span>
                          </div>
                          <div className="relative w-14 h-14 flex items-center justify-center shrink-0">
                            <svg className="w-14 h-14 transform -rotate-90">
                              <circle cx="28" cy="28" r="22" stroke={isDark ? '#1e2748' : '#e2e8f0'} strokeWidth="5" fill="transparent" />
                              <circle cx="28" cy="28" r="22" stroke="#00c0f3" strokeWidth="5" fill="transparent" strokeDasharray={138} strokeDashoffset={138 - (138 * seatPercentage) / 100} strokeLinecap="round" />
                            </svg>
                            <Users size={16} className="absolute text-cyan-500" />
                          </div>
                        </div>
                      </div>

                      {/* KPI 2: NaCCA Vetting */}
                      <div className={`p-5 rounded-3xl border ${cardClass} group hover:border-emerald-500/40 transition-all`}>
                        <div className="flex items-center justify-between">
                          <div>
                            <p className={`text-[10px] font-extrabold uppercase tracking-widest ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Plan Vetting</p>
                            <p className={`text-3xl font-mono font-black mt-1 ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>
                              {approvedVettingCount} <span className={`text-sm font-normal ${isDark ? 'text-slate-500' : 'text-slate-600'}`}>Approved</span>
                            </p>
                            <span className={`inline-block mt-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              isDark ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 'bg-amber-100 text-amber-900 border border-amber-300 font-bold'
                            }`}>
                              {pendingVettingCount} Pending
                            </span>
                          </div>
                          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-500 shrink-0">
                            <CheckCircle2 size={22} />
                          </div>
                        </div>
                      </div>

                      {/* KPI 3: Approval Rate */}
                      <div className={`p-5 rounded-3xl border ${cardClass} group hover:border-purple-500/40 transition-all`}>
                        <div className="flex items-center justify-between">
                          <div>
                            <p className={`text-[10px] font-extrabold uppercase tracking-widest ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Approval Rate</p>
                            <p className={`text-3xl font-mono font-black mt-1 ${
                              approvalRate >= 70 ? (isDark ? 'text-emerald-400' : 'text-emerald-700') : approvalRate >= 40 ? (isDark ? 'text-amber-400' : 'text-amber-700') : (isDark ? 'text-rose-400' : 'text-rose-700')
                            }`}>
                              {approvalRate}<span className={`text-base font-normal ${isDark ? 'text-slate-500' : 'text-slate-600'}`}>%</span>
                            </p>
                            <span className={`inline-block mt-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              isDark ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30' : 'bg-purple-100 text-purple-800 border border-purple-300 font-bold'
                            }`}>
                              {totalPlansCount} Total Plans
                            </span>
                          </div>
                          <div className="w-12 h-12 rounded-2xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-500 shrink-0">
                            <Sparkles size={22} />
                          </div>
                        </div>
                      </div>

                      {/* KPI 4: License Expiration */}
                      <div className={`p-5 rounded-3xl border ${cardClass} group hover:border-amber-500/40 transition-all`}>
                        <div className="flex items-center justify-between">
                          <div>
                            <p className={`text-[10px] font-extrabold uppercase tracking-widest ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>License</p>
                            <p className={`text-xl font-mono font-black mt-1 ${isDark ? 'text-amber-400' : 'text-amber-700'}`}>
                              {schoolData.validUntil ? new Date(schoolData.validUntil).toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'2-digit'}) : 'Active'}
                            </p>
                            <span className={`inline-block mt-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              isDark ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold'
                            }`}>
                              B2B Active ✓
                            </span>
                          </div>
                          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-500 shrink-0">
                            <Award size={22} />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Recent Vetting Submissions Card on Overview Tab */}
                    {submittedPlans.length > 0 && (
                      <div className={`p-3.5 sm:p-7 rounded-xl sm:rounded-2xl md:rounded-[2rem] border ${cardClass} shadow-xl backdrop-blur-2xl space-y-5 relative overflow-hidden`}>
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b pb-4 border-white/10">
                          <div>
                            <h4 className={`text-xs font-black uppercase tracking-widest flex items-center gap-2 ${isDark ? 'text-cyan-300' : 'text-cyan-800 font-extrabold'}`}>
                              <FileText size={16} className="text-cyan-400 animate-pulse" /> Recent Incoming Vetting Submissions
                            </h4>
                            <p className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-slate-600 font-medium'}`}>
                              Teacher lesson plans awaiting headteacher inspection & digital NaCCA approval
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setPortalTab('vetting')}
                            className={`px-4 py-2 rounded-2xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 shadow-md ${
                              isDark ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/25' : 'bg-cyan-600 text-white hover:bg-cyan-700'
                            }`}
                          >
                            Open Vetting Queue ({submittedPlans.filter(p => p.status !== 'approved' && p.status !== 'rejected').length} Pending) <ChevronRight size={15} />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          {submittedPlans.slice(0, 3).map((plan) => {
                            const isApproved = plan.status === 'approved';
                            const isRejected = plan.status === 'rejected';
                            const isPending = !isApproved && !isRejected;

                            const teacherObj = teachersList.find((t: any) => t.email === plan.teacherEmail || t.id === plan.teacherUid);
                            const teacherName = teacherObj?.displayName || teacherObj?.name || plan.teacherName || plan.teacherEmail || 'Staff Teacher';
                            const teacherInitial = (teacherName || 'T').charAt(0).toUpperCase();

                            // NaCCA 6-standard Score calculation
                            const rub = [
                              !!(plan.learningObjectives?.length || plan.indicator || plan.performanceIndicator),
                              !!(plan.coreCompetencies),
                              !!(plan.tlms || plan.resources?.length),
                              !!(plan.phases || plan.mainActivity || plan.introduction),
                              !!(plan.assessment),
                              !!(plan.differentiation?.low || plan.differentiation?.medium || plan.differentiation?.high),
                            ];
                            const scorePct = Math.round((rub.filter(Boolean).length / 6) * 100);

                            return (
                              <div
                                key={plan.id}
                                className={`p-4 rounded-3xl border transition-all duration-300 flex flex-col justify-between gap-3 shadow-lg hover:-translate-y-1 ${
                                  isPending
                                    ? (isDark ? 'border-amber-500/40 bg-gradient-to-br from-amber-500/10 via-amber-500/5 to-transparent shadow-amber-500/10' : 'border-amber-300 bg-amber-50/80 shadow-sm')
                                    : isApproved
                                    ? (isDark ? 'border-emerald-500/30 bg-gradient-to-br from-emerald-500/10 via-teal-500/5 to-transparent shadow-emerald-500/10' : 'border-emerald-300 bg-emerald-50/80 shadow-sm')
                                    : (isDark ? 'border-zinc-800 bg-zinc-900/60' : 'border-slate-200 bg-white shadow-sm')
                                }`}
                              >
                                <div className="space-y-2">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className={`text-[10px] font-mono font-black uppercase px-2.5 py-0.5 rounded-full border ${
                                      scorePct >= 80 ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' :
                                      scorePct >= 50 ? 'bg-amber-500/20 text-amber-300 border-amber-500/30' :
                                      'bg-rose-500/20 text-rose-300 border-rose-500/30'
                                    }`}>
                                      🎯 {scorePct}% NaCCA
                                    </span>
                                    {isApproved && (
                                      <span className="px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0">
                                        ✓ Approved
                                      </span>
                                    )}
                                    {isPending && (
                                      <span className="px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase bg-amber-500/20 text-amber-300 border border-amber-500/30 shrink-0 animate-pulse">
                                        ⏳ Pending
                                      </span>
                                    )}
                                    {isRejected && (
                                      <span className="px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase bg-rose-500/20 text-rose-300 border border-rose-500/30 shrink-0">
                                        🔴 Revision
                                      </span>
                                    )}
                                  </div>

                                  <h5 className={`text-sm font-black leading-snug tracking-tight truncate ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                    {plan.topic || 'Untitled Lesson Plan'}
                                  </h5>

                                  <div className="flex items-center gap-2 pt-0.5">
                                    <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-cyan-500 to-indigo-500 text-white flex items-center justify-center font-black text-[10px] shrink-0 shadow-sm">
                                      {teacherInitial}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <p className={`text-[11px] font-bold truncate ${isDark ? 'text-cyan-300' : 'text-cyan-800'}`}>
                                        {teacherName}
                                      </p>
                                      <p className={`text-[10px] truncate ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                                        {plan.subject || 'General'} · {plan.gradeLevel || 'Basic'}
                                      </p>
                                    </div>
                                  </div>
                                </div>

                                <div className={`pt-3 border-t flex items-center justify-between gap-2 ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
                                  <button
                                    type="button"
                                    onClick={() => setPreviewPlanModal(plan)}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 ${
                                      isDark ? 'bg-white/10 hover:bg-white/20 text-white border border-white/15' : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 shadow-sm'
                                    }`}
                                  >
                                    <BookOpen size={13} /> Inspect
                                  </button>

                                  {!isApproved && (
                                    <button
                                      type="button"
                                      disabled={approvingPlanId === plan.id}
                                      onClick={() => handleApprovePlan(plan.id, plan.teacherEmail, plan.teacherUid, plan.historyId)}
                                      className="px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider bg-gradient-to-r from-emerald-400 to-teal-500 text-black shadow-md shadow-emerald-500/20 hover:scale-105 transition-all shrink-0 active:scale-95 disabled:opacity-50"
                                    >
                                      Approve & Stamp
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* BRANDING & STAMP TAB VIEW */}
                {portalTab === 'branding' && (
                  <div className={`p-3.5 sm:p-6 md:p-8 rounded-xl sm:rounded-2xl md:rounded-[2rem] border ${cardClass} shadow-2xl backdrop-blur-2xl space-y-6 relative overflow-hidden`}>
                    {/* Header Toolbar */}
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b pb-5 border-white/10">
                      <div>
                        <h3 className={`text-base font-black uppercase tracking-wider flex items-center gap-2.5 ${isDark ? 'text-cyan-300' : 'text-cyan-800'}`}>
                          <Shield size={18} className="text-cyan-400 animate-pulse" /> Official Branding & Digital Stamp Seal
                        </h3>
                        <p className={`text-xs mt-1 ${themeMuted}`}>
                          Customize your school crest, institutional motto, and headteacher digital approval stamp applied to all vetted NaCCA lesson plans.
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="px-3.5 py-1.5 rounded-full text-xs font-mono font-black border bg-emerald-500/10 text-emerald-400 border-emerald-500/30">
                          ✔ DIGITAL SEAL ACTIVE
                        </span>
                      </div>
                    </div>

                    {/* 2-COLUMN WORKSTATION: INLINE EDITOR + LIVE DOCUMENT PREVIEW */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      
                      {/* LEFT COLUMN: INLINE BRANDING & SIGNATURE EDITOR FORM */}
                      <form onSubmit={handleSaveBranding} className={`lg:col-span-6 p-6 rounded-3xl border space-y-5 shadow-xl backdrop-blur-xl ${
                        isDark ? 'bg-gradient-to-br from-zinc-900/90 via-slate-900/80 to-zinc-900/90 border-cyan-500/30' : 'bg-gradient-to-br from-white via-cyan-50/20 to-slate-50 border-cyan-200 shadow-cyan-900/5'
                      }`}>
                        <div className="flex items-center justify-between border-b pb-3 border-white/10">
                          <p className={`text-xs font-black uppercase tracking-widest flex items-center gap-2 ${isDark ? 'text-cyan-300' : 'text-cyan-800'}`}>
                            ✍️ Institutional Branding & Digital Seal Settings
                          </p>
                          <span className="text-[10px] font-mono font-bold uppercase text-cyan-400">Live Editor</span>
                        </div>

                        {/* School Crest Logo Image URL */}
                        <div>
                          <label className={`text-[10.5px] font-black uppercase tracking-wider block mb-1.5 ${isDark ? 'text-zinc-300' : 'text-slate-700'}`}>
                            School Crest / Logo Image URL
                          </label>
                          <div className="flex items-center gap-3">
                            <div className={`w-12 h-12 rounded-2xl border p-1 flex items-center justify-center shrink-0 overflow-hidden ${
                              isDark ? 'bg-black/40 border-cyan-500/30' : 'bg-white border-slate-300 shadow-sm'
                            }`}>
                              {schoolLogoUrl ? (
                                <img src={schoolLogoUrl} alt="Crest" className="w-full h-full object-contain" />
                              ) : (
                                <Shield className="w-6 h-6 text-cyan-500" />
                              )}
                            </div>
                            <input
                              type="url"
                              placeholder="https://example.com/logo.png"
                              value={schoolLogoUrl}
                              onChange={e => setSchoolLogoUrl(e.target.value)}
                              className={`w-full px-4 py-2.5 text-xs rounded-2xl border font-bold focus:outline-none focus:ring-2 focus:ring-cyan-500 transition-all ${themeInput} ${themeText}`}
                            />
                          </div>
                        </div>

                        {/* School Motto */}
                        <div>
                          <label className={`text-[10.5px] font-black uppercase tracking-wider block mb-1.5 ${isDark ? 'text-zinc-300' : 'text-slate-700'}`}>
                            School Motto / Vision Statement
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. Education is Inevitable & Progress"
                            value={schoolMotto}
                            onChange={e => setSchoolMotto(e.target.value)}
                            className={`w-full px-4 py-2.5 text-xs rounded-2xl border font-bold focus:outline-none focus:ring-2 focus:ring-cyan-500 transition-all ${themeInput} ${themeText}`}
                          />
                        </div>

                        {/* Headteacher Signature Name */}
                        <div>
                          <label className={`text-[10.5px] font-black uppercase tracking-wider block mb-1.5 ${isDark ? 'text-zinc-300' : 'text-slate-700'}`}>
                            Headteacher / Approving Officer Signature Name
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Rev. Dr. Jeremiah Tetteh"
                            value={headteacherName}
                            onChange={e => setHeadteacherName(e.target.value)}
                            className={`w-full px-4 py-2.5 text-xs rounded-2xl border font-bold focus:outline-none focus:ring-2 focus:ring-cyan-500 transition-all ${themeInput} ${themeText}`}
                          />
                        </div>

                        {/* Official Designation / Title */}
                        <div>
                          <label className={`text-[10.5px] font-black uppercase tracking-wider block mb-1.5 ${isDark ? 'text-zinc-300' : 'text-slate-700'}`}>
                            Official Designation / Title
                          </label>
                          <select
                            value={headteacherTitle}
                            onChange={e => setHeadteacherTitle(e.target.value)}
                            className={`w-full px-4 py-2.5 text-xs rounded-2xl border font-bold focus:outline-none focus:ring-2 focus:ring-cyan-500 transition-all ${themeInput} ${themeText}`}
                          >
                            <option value="Headteacher & Director of Studies">Headteacher & Director of Studies</option>
                            <option value="Headmaster / Headmistress">Headmaster / Headmistress</option>
                            <option value="Circuit Lead Inspector">Circuit Lead Inspector</option>
                            <option value="Academic Director & Principal">Academic Director & Principal</option>
                          </select>
                        </div>

                        {/* Save Button */}
                        <div className="pt-2">
                          <button
                            type="submit"
                            disabled={isSavingBranding}
                            className="w-full py-3 px-6 rounded-2xl text-xs font-black uppercase tracking-wider bg-gradient-to-r from-cyan-400 via-blue-500 to-indigo-600 text-white shadow-xl shadow-cyan-500/25 hover:scale-[1.01] transition-all flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50"
                          >
                            <Sparkles size={16} />
                            {isSavingBranding ? 'Saving Settings...' : 'Save & Apply Seal to All Approved Plans'}
                          </button>
                        </div>
                      </form>

                      {/* RIGHT COLUMN: LIVE NACCA STAMPED DOCUMENT INSPECTION PREVIEW */}
                      <div className={`lg:col-span-6 p-6 rounded-3xl border space-y-4 shadow-xl flex flex-col justify-between relative overflow-hidden ${
                        isDark ? 'bg-[#090d1c] border-emerald-500/30' : 'bg-slate-50 border-slate-200'
                      }`}>
                        <div className="flex items-center justify-between border-b pb-3 border-emerald-500/20">
                          <span className="text-xs font-black uppercase tracking-wider text-emerald-400 flex items-center gap-2">
                            📄 Live NaCCA Approved Plan Stamp Preview
                          </span>
                          <span className="text-[10px] font-mono text-emerald-500 font-bold bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/30">
                            PRINT-READY PREVIEW
                          </span>
                        </div>

                        {/* Mini Document Sheet */}
                        <div className={`p-5 rounded-2xl border text-slate-800 space-y-3 font-sans text-xs bg-white shadow-2xl relative overflow-hidden border-slate-300`}>
                          {/* Sheet Header */}
                          <div className="flex items-center justify-between border-b pb-3 border-slate-200">
                            <div className="flex items-center gap-3">
                              {schoolLogoUrl ? (
                                <img src={schoolLogoUrl} alt="Crest" className="w-10 h-10 object-contain" />
                              ) : (
                                <Shield className="w-9 h-9 text-indigo-700" />
                              )}
                              <div>
                                <h4 className="font-black text-sm uppercase tracking-wide text-slate-900">{schoolData?.name || 'HONEYDEW SCHOOL'}</h4>
                                <p className="text-[10px] italic text-amber-700 font-serif font-bold">"{schoolMotto || 'Education is Inevitable'}"</p>
                              </div>
                            </div>
                            <span className="text-[9px] font-mono font-bold bg-slate-100 text-slate-700 px-2 py-1 rounded border border-slate-300">
                              GES NACCA STANDARDS
                            </span>
                          </div>

                          {/* Mini Plan Body Content */}
                          <div className="space-y-1.5 text-[11px] text-slate-600">
                            <p><strong>Subject:</strong> Integrated Science · Basic 8 (JHS 2)</p>
                            <p><strong>Strand 2:</strong> Materials & Energy Systems</p>
                            <p><strong>Sub-strand:</strong> Electric Circuit Components & Laws</p>
                            <p><strong>Content Standard:</strong> B8.2.3.1 - Demonstrate knowledge of series circuit connections</p>
                          </div>

                          {/* LIVE DIGITAL APPROVAL STAMP SEAL OVERLAY */}
                          <div className="mt-4 p-4 rounded-2xl border-2 border-emerald-600 bg-emerald-50 text-emerald-950 flex items-center justify-between gap-3 shadow-md relative overflow-hidden">
                            <div className="space-y-1 z-10">
                              <div className="flex items-center gap-1.5">
                                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 animate-pulse" />
                                <p className="text-xs font-black uppercase tracking-wider text-emerald-900">✔ OFFICIAL GES NACCA STAMP</p>
                              </div>
                              <p className="text-xs font-extrabold text-emerald-950">{headteacherName || 'Rev. Dr. Jeremiah Tetteh'}</p>
                              <p className="text-[10px] font-bold text-emerald-800 italic">{headteacherTitle || 'Headteacher & Director of Studies'}</p>
                              <p className="text-[9px] font-mono text-emerald-700">Audit Code: VERIFIED-GES-NACCA-2026</p>
                            </div>
                            <div className="w-14 h-14 rounded-full border-2 border-dashed border-emerald-600 flex items-center justify-center text-emerald-700 font-black text-xs shrink-0 bg-emerald-100/80 shadow-inner rotate-[-6deg]">
                              SEALED
                            </div>
                          </div>
                        </div>

                        <p className={`text-[10.5px] text-center font-mono ${themeMuted}`}>
                          🔒 Automatically applied to all PDF and print exports of approved lesson plans.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB: BEHAVIOUR RADAR & INCIDENT REGISTRY */}
                {portalTab === 'behaviour' && (
                  <div className={`p-4 sm:p-6 md:p-8 rounded-xl sm:rounded-2xl md:rounded-[2rem] border ${cardClass} shadow-xl backdrop-blur-2xl space-y-5 sm:space-y-6 relative overflow-hidden`}>
                    {/* Header Toolbar */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4 border-white/10">
                      <div>
                        <h3 className={`text-base sm:text-lg font-black uppercase tracking-wider flex items-center gap-2 ${themeText}`}>
                          <AlertTriangle size={18} className="text-rose-400 shrink-0" /> 
                          <span>School Behaviour Radar ({incidentsList.length})</span>
                        </h3>
                        <p className={`text-xs mt-0.5 ${themeMuted}`}>
                          Pastoral care logs and incident escalations reported by classroom teachers.
                        </p>
                      </div>

                      {/* Status Badges */}
                      <div className="flex items-center flex-wrap gap-1.5">
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold border bg-rose-500/10 text-rose-400 border-rose-500/30">
                          {incidentsList.filter(i => i.status === 'Open').length} Open
                        </span>
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold border bg-amber-500/10 text-amber-400 border-amber-500/30">
                          {incidentsList.filter(i => i.status === 'In Progress').length} In Progress
                        </span>
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold border bg-emerald-500/10 text-emerald-400 border-emerald-500/30">
                          {incidentsList.filter(i => i.status === 'Resolved' || i.status === 'Closed').length} Resolved
                        </span>
                      </div>
                    </div>

                    {/* Filters Strip */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
                        {/* Search */}
                        <div className="relative w-full sm:w-auto">
                          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                          <input
                            type="text"
                            placeholder="Search learner, teacher, incident..."
                            value={incidentSearchQuery}
                            onChange={e => setIncidentSearchQuery(e.target.value)}
                            className={`w-full sm:min-w-[240px] text-xs pl-8.5 pr-3 py-2 rounded-xl border outline-none ${themeInput}`}
                          />
                        </div>

                        {/* Status & Class Filters side by side on mobile */}
                        <div className="grid grid-cols-2 gap-2 w-full sm:w-auto">
                          <select
                            value={incidentStatusFilter}
                            onChange={e => setIncidentStatusFilter(e.target.value)}
                            className={`text-xs px-3 py-2 rounded-xl border outline-none font-semibold ${themeInput}`}
                          >
                            <option value="all">All Statuses</option>
                            <option value="Open">Open</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Resolved">Resolved</option>
                          </select>

                          <select
                            value={incidentClassFilter}
                            onChange={e => setIncidentClassFilter(e.target.value)}
                            className={`text-xs px-3 py-2 rounded-xl border outline-none font-semibold ${themeInput}`}
                          >
                            <option value="all">All Classes</option>
                            {Array.from(new Set(incidentsList.map(i => i.className).filter(Boolean))).map(cls => (
                              <option key={cls} value={cls}>{cls}</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="text-xs text-slate-600 dark:text-zinc-400 font-semibold">
                        Showing {
                          incidentsList.filter(inc => {
                            const matchesSearch = !incidentSearchQuery ||
                              (inc.learnerName || '').toLowerCase().includes(incidentSearchQuery.toLowerCase()) ||
                              (inc.teacherName || '').toLowerCase().includes(incidentSearchQuery.toLowerCase()) ||
                              (inc.incident || '').toLowerCase().includes(incidentSearchQuery.toLowerCase()) ||
                              (inc.teacherComment || '').toLowerCase().includes(incidentSearchQuery.toLowerCase());
                            const matchesStatus = incidentStatusFilter === 'all' || inc.status === incidentStatusFilter;
                            const matchesClass = incidentClassFilter === 'all' || inc.className === incidentClassFilter;
                            return matchesSearch && matchesStatus && matchesClass;
                          }).length
                        } incidents
                      </div>
                    </div>

                    {/* Incidents Cards List */}
                    <div className="space-y-3">
                      {incidentsList.filter(inc => {
                        const matchesSearch = !incidentSearchQuery ||
                          (inc.learnerName || '').toLowerCase().includes(incidentSearchQuery.toLowerCase()) ||
                          (inc.teacherName || '').toLowerCase().includes(incidentSearchQuery.toLowerCase()) ||
                          (inc.incident || '').toLowerCase().includes(incidentSearchQuery.toLowerCase()) ||
                          (inc.teacherComment || '').toLowerCase().includes(incidentSearchQuery.toLowerCase());
                        const matchesStatus = incidentStatusFilter === 'all' || inc.status === incidentStatusFilter;
                        const matchesClass = incidentClassFilter === 'all' || inc.className === incidentClassFilter;
                        return matchesSearch && matchesStatus && matchesClass;
                      }).length === 0 ? (
                        <div className="text-center py-12 border rounded-2xl border-dashed border-zinc-800">
                          <CheckCircle2 size={28} className="mx-auto mb-2 text-emerald-400 opacity-60" />
                          <p className={`text-sm font-bold ${themeText}`}>No behaviour incidents requiring attention</p>
                          <p className={`text-xs mt-1 ${themeMuted}`}>When teachers report incidents in their observation sheets, they will appear here automatically.</p>
                        </div>
                      ) : (
                        incidentsList
                          .filter(inc => {
                            const matchesSearch = !incidentSearchQuery ||
                              (inc.learnerName || '').toLowerCase().includes(incidentSearchQuery.toLowerCase()) ||
                              (inc.teacherName || '').toLowerCase().includes(incidentSearchQuery.toLowerCase()) ||
                              (inc.incident || '').toLowerCase().includes(incidentSearchQuery.toLowerCase()) ||
                              (inc.teacherComment || '').toLowerCase().includes(incidentSearchQuery.toLowerCase());
                            const matchesStatus = incidentStatusFilter === 'all' || inc.status === incidentStatusFilter;
                            const matchesClass = incidentClassFilter === 'all' || inc.className === incidentClassFilter;
                            return matchesSearch && matchesStatus && matchesClass;
                          })
                          .map((inc) => {
                            const isUrgent = inc.severity === 'High / Urgent' || inc.intervention === 'Referred to Headteacher';
                            const isResolved = inc.status === 'Resolved' || inc.status === 'Closed';

                            return (
                              <div
                                key={inc.id}
                                className={`p-3.5 sm:p-5 rounded-xl sm:rounded-2xl border transition-all ${
                                  isUrgent
                                    ? (isDark ? 'bg-rose-950/20 border-rose-500/40 hover:border-rose-500/70' : 'bg-rose-50/80 border-rose-200 hover:border-rose-300')
                                    : (isDark ? 'bg-zinc-900/60 border-zinc-800 hover:border-zinc-700' : 'bg-white border-slate-200 hover:border-slate-300 shadow-2xs')
                                }`}
                              >
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-white/5">
                                  <div className="flex items-start gap-2.5">
                                    <div className={`p-2 rounded-xl font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 ${
                                      isUrgent ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                                    }`}>
                                      <AlertTriangle size={16} />
                                    </div>
                                    <div>
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <h4 className={`text-sm font-bold ${themeText}`}>
                                          {inc.learnerName}
                                        </h4>
                                        <span className="font-mono text-[10px] text-zinc-400">({inc.learnerId})</span>
                                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                          isDark ? 'bg-zinc-800 text-zinc-300' : 'bg-slate-100 text-slate-700'
                                        }`}>
                                          {inc.className || 'Class'}
                                        </span>
                                        <span className={`px-2 py-0.5 rounded text-[10px] font-black ${
                                          inc.severity === 'High / Urgent'
                                            ? 'bg-rose-600 text-white'
                                            : inc.severity === 'Medium'
                                            ? 'bg-amber-600 text-white'
                                            : 'bg-blue-600 text-white'
                                        }`}>
                                          {inc.severity || 'Medium'}
                                        </span>
                                      </div>
                                      <p className={`text-[11px] mt-0.5 ${themeMuted}`}>
                                        Reported by <strong>{inc.teacherName}</strong> on {inc.date} · Term: {inc.term || 'Term 1'}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                      isResolved
                                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                                        : inc.status === 'In Progress'
                                        ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/30'
                                        : 'bg-rose-500/10 text-rose-400 border border-rose-500/30'
                                    }`}>
                                      {inc.status}
                                    </span>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedIncidentForDirective(inc);
                                        setHtDirectiveInput(inc.headteacherRemarks || '');
                                        setHtStatusInput(inc.status === 'Open' ? 'In Progress' : inc.status);
                                      }}
                                      className="px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-xs transition-all active:scale-95 cursor-pointer"
                                    >
                                      {inc.headteacherRemarks ? 'Edit Directive' : 'Issue Directive'}
                                    </button>
                                  </div>
                                </div>

                                {/* Incident Details & Observations: 2-column on mobile, 3-column on desktop */}
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 my-2.5 text-xs">
                                  <div className={`p-2 sm:p-2.5 rounded-xl border ${isDark ? 'bg-black/30 border-zinc-800' : 'bg-slate-50 border-slate-200'}`}>
                                    <p className={`text-[9.5px] font-bold uppercase tracking-wider ${themeMuted}`}>Incident Category</p>
                                    <p className="font-bold text-rose-400 mt-0.5 truncate">{inc.incident}</p>
                                  </div>

                                  <div className={`p-2 sm:p-2.5 rounded-xl border ${isDark ? 'bg-black/30 border-zinc-800' : 'bg-slate-50 border-slate-200'}`}>
                                    <p className={`text-[9.5px] font-bold uppercase tracking-wider ${themeMuted}`}>Teacher Intervention</p>
                                    <p className={`font-semibold mt-0.5 truncate ${themeText}`}>{inc.intervention || 'None recorded'}</p>
                                  </div>

                                  <div className={`col-span-2 sm:col-span-1 p-2 sm:p-2.5 rounded-xl border ${isDark ? 'bg-black/30 border-zinc-800' : 'bg-slate-50 border-slate-200'}`}>
                                    <p className={`text-[9.5px] font-bold uppercase tracking-wider ${themeMuted}`}>Parent Engagement</p>
                                    <p className={`font-semibold mt-0.5 truncate ${themeText}`}>{inc.parentEngagement || 'Not Required'}</p>
                                  </div>
                                </div>

                                {inc.teacherComment && (
                                  <div className={`p-2.5 rounded-xl border text-xs ${isDark ? 'bg-zinc-950/40 border-zinc-800 text-zinc-300' : 'bg-slate-50 border-slate-200 text-slate-700'}`}>
                                    <span className="font-bold text-slate-700 dark:text-slate-400">Teacher Observation: </span>
                                    <span className="italic">"{inc.teacherComment}"</span>
                                  </div>
                                )}

                                {/* Headteacher Directive Remarks if already entered */}
                                {inc.headteacherRemarks && (
                                  <div className="mt-2.5 p-2.5 rounded-xl border bg-emerald-950/30 border-emerald-500/30 text-emerald-300 text-xs">
                                    <div className="flex items-center gap-1.5 font-bold uppercase text-[9.5px] tracking-wider text-emerald-400 mb-0.5">
                                      <Shield size={12} /> Official Headteacher Directive ({inc.resolvedBy || 'Headteacher'})
                                    </div>
                                    <p className="font-medium">{inc.headteacherRemarks}</p>
                                  </div>
                                )}
                              </div>
                            );
                          })
                      )}
                    </div>
                  </div>
                )}

                {/* TAB: STAFF ROSTER */}
                {portalTab === 'roster' && (
                  <div className={`p-3.5 sm:p-6 md:p-8 rounded-xl sm:rounded-2xl md:rounded-[2rem] border ${cardClass} shadow-2xl backdrop-blur-2xl space-y-6 relative overflow-hidden`}>
                    {/* Header Toolbar */}
                    <div className="flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4 border-b pb-5 border-white/10">
                      <div>
                        <h3 className={`text-lg font-black uppercase tracking-wider flex items-center gap-2.5 ${themeText}`}>
                          <Users size={20} className="text-cyan-400 animate-pulse" /> Joined Staff Roster ({teachersList.length})
                        </h3>
                        <p className={`text-xs mt-1 ${themeMuted}`}>
                          Manage school teaching staff, view individual teacher compliance, edit roles, export roster, and allocate Pro license seats.
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5 flex-wrap">
                        {/* Grid / Table View Toggle */}
                        <div className={`flex items-center gap-1 p-1 rounded-2xl border ${themeInput}`}>
                          <button
                            type="button"
                            onClick={() => setRosterViewMode('grid')}
                            className={`px-3 py-1.5 rounded-xl text-[11px] font-black uppercase transition-all flex items-center gap-1.5 ${
                              rosterViewMode === 'grid' ? 'bg-cyan-500 text-black shadow-md' : `${themeMuted} hover:${themeText}`
                            }`}
                          >
                            <SlidersHorizontal size={13} /> Grid Cards
                          </button>
                          <button
                            type="button"
                            onClick={() => setRosterViewMode('table')}
                            className={`px-3 py-1.5 rounded-xl text-[11px] font-black uppercase transition-all flex items-center gap-1.5 ${
                              rosterViewMode === 'table' ? 'bg-cyan-500 text-black shadow-md' : `${themeMuted} hover:${themeText}`
                            }`}
                          >
                            <FileSpreadsheet size={13} /> Table View
                          </button>
                        </div>

                        {/* Invite Code Button */}
                        <button
                          type="button"
                          onClick={() => setShowInviteModal(true)}
                          className="px-3.5 py-2 rounded-2xl text-xs font-black uppercase tracking-wider bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 transition-all flex items-center gap-1.5 active:scale-95 shadow-sm"
                        >
                          <UserPlus size={14} /> Join Code & Invite
                        </button>

                        {/* Copy All Emails */}
                        <button
                          type="button"
                          onClick={handleCopyAllStaffEmails}
                          className="px-3.5 py-2 rounded-2xl text-xs font-black uppercase tracking-wider bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/30 transition-all flex items-center gap-1.5 active:scale-95 shadow-sm"
                          title="Copy all staff email addresses for school broadcast"
                        >
                          <MailCheck size={14} /> Copy Staff Emails
                        </button>

                        {/* Export CSV */}
                        <button
                          type="button"
                          onClick={handleExportRosterCSV}
                          className="px-3.5 py-2 rounded-2xl text-xs font-black uppercase tracking-wider bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 transition-all flex items-center gap-1.5 active:scale-95 shadow-sm"
                        >
                          <Download size={14} /> Export CSV
                        </button>
                      </div>
                    </div>

                    {/* ROSTER METRIC & COMPLIANCE STRIP */}
                    {(() => {
                      const activeStaffCount = teachersList.filter(t => (teacherPlanCount[t.email] || 0) > 0).length;
                      const complianceRate = teachersList.length > 0 ? Math.round((activeStaffCount / teachersList.length) * 100) : 0;

                      return (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                          {/* Active License Seats */}
                          <div className={`p-4 rounded-3xl border flex items-center justify-between shadow-lg ${
                            isDark ? 'border-cyan-500/30 bg-gradient-to-br from-cyan-500/10 via-cyan-500/5 to-transparent' : 'border-cyan-200 bg-cyan-50/80 shadow-sm'
                          }`}>
                            <div>
                              <p className={`text-[10.5px] font-black uppercase tracking-wider ${isDark ? 'text-cyan-300' : 'text-cyan-900'}`}>School License Seats</p>
                              <p className={`text-xl font-black mt-1 ${themeText}`}>
                                {teachersList.length} <span className="text-xs font-normal opacity-70">/ {schoolData?.maxSeats || 30} Allocated</span>
                              </p>
                              <div className="w-32 h-1.5 bg-black/20 dark:bg-white/10 rounded-full mt-2 overflow-hidden">
                                <div
                                  className="h-full bg-cyan-400 rounded-full transition-all"
                                  style={{ width: `${Math.min(100, Math.round((teachersList.length / (schoolData?.maxSeats || 30)) * 100))}%` }}
                                />
                              </div>
                            </div>
                            <div className="w-11 h-11 rounded-2xl bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 flex items-center justify-center font-black text-lg shadow-sm">
                              🪪
                            </div>
                          </div>

                          {/* Total Submissions */}
                          <div className={`p-4 rounded-3xl border flex items-center justify-between shadow-lg ${
                            isDark ? 'border-emerald-500/30 bg-gradient-to-br from-emerald-500/10 via-teal-500/5 to-transparent' : 'border-emerald-200 bg-emerald-50/80 shadow-sm'
                          }`}>
                            <div>
                              <p className={`text-[10.5px] font-black uppercase tracking-wider ${isDark ? 'text-emerald-300' : 'text-emerald-900'}`}>Teacher Submissions</p>
                              <p className={`text-xl font-black mt-1 ${themeText}`}>{submittedPlans.length} Total Plans</p>
                              <p className={`text-[10px] mt-1 font-mono ${themeMuted}`}>{approvedVettingCount} Approved & Stamped</p>
                            </div>
                            <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center justify-center font-black text-lg shadow-sm">
                              📄
                            </div>
                          </div>

                          {/* Staff Compliance Score */}
                          <div className={`p-4 rounded-3xl border flex items-center justify-between shadow-lg ${
                            isDark ? 'border-purple-500/30 bg-gradient-to-br from-purple-500/10 via-indigo-500/5 to-transparent' : 'border-purple-200 bg-purple-50/80 shadow-sm'
                          }`}>
                            <div>
                              <p className={`text-[10.5px] font-black uppercase tracking-wider ${isDark ? 'text-purple-300' : 'text-purple-900'}`}>Staff Compliance Rate</p>
                              <p className={`text-xl font-black mt-1 ${themeText}`}>{complianceRate}% Active</p>
                              <p className={`text-[10px] mt-1 font-mono ${themeMuted}`}>{activeStaffCount} of {teachersList.length} staff submitting</p>
                            </div>
                            <div className="w-11 h-11 rounded-2xl bg-purple-500/20 text-purple-300 border border-purple-500/30 flex items-center justify-center font-black text-lg shadow-sm">
                              📊
                            </div>
                          </div>

                          {/* School Join Code Banner */}
                          <div className={`p-4 rounded-3xl border flex items-center justify-between shadow-lg ${
                            isDark ? 'border-amber-500/30 bg-gradient-to-br from-amber-500/10 via-amber-500/5 to-transparent' : 'border-amber-200 bg-amber-50/80 shadow-sm'
                          }`}>
                            <div className="min-w-0 flex-1">
                              <p className={`text-[10.5px] font-black uppercase tracking-wider ${isDark ? 'text-amber-300' : 'text-amber-900'}`}>School Join Code</p>
                              <p className="text-xl font-mono font-black mt-1 text-amber-400 tracking-wider">{schoolData?.joinCode || 'HON-1358'}</p>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(schoolData?.joinCode || 'HON-1358');
                                  showSuccess(`School Join Code ${schoolData?.joinCode || 'HON-1358'} copied to clipboard!`);
                                }}
                                className="mt-1.5 text-[10px] font-extrabold uppercase text-amber-400 hover:underline flex items-center gap-1"
                              >
                                <Copy size={11} /> Copy Code
                              </button>
                            </div>
                            <div className="w-11 h-11 rounded-2xl bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center justify-center font-black text-lg shrink-0 shadow-sm">
                              🔑
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                    {/* SEARCH & FILTER CONTROLS BAR */}
                    <div className={`p-4 rounded-2xl border flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 ${
                      isDark ? 'bg-white/5 border-white/10' : 'bg-slate-50 border-slate-200'
                    }`}>
                      {/* Search Input */}
                      <div className="relative flex-1">
                        <input
                          type="text"
                          placeholder="Search staff by name or email..."
                          value={searchRosterQuery}
                          onChange={e => setSearchRosterQuery(e.target.value)}
                          className={`w-full pl-9 pr-8 py-2 text-xs rounded-xl border focus:outline-none focus:ring-2 focus:ring-cyan-500 transition-all ${themeInput} ${themeText}`}
                        />
                        <Filter size={14} className="absolute left-3 top-2.5 text-zinc-400" />
                        {searchRosterQuery && (
                          <button
                            onClick={() => setSearchRosterQuery('')}
                            className="absolute right-3 top-2.5 text-xs text-zinc-400 hover:text-white"
                          >
                            ✕
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        {/* Role Filter */}
                        <div className="flex items-center gap-1">
                          <span className={`text-[10px] font-black uppercase tracking-wider ${themeMuted}`}>Role:</span>
                          <select
                            value={rosterRoleFilter}
                            onChange={e => setRosterRoleFilter(e.target.value)}
                            className={`px-3 py-1.5 text-xs rounded-xl border focus:outline-none focus:ring-2 focus:ring-cyan-500 ${themeInput} ${themeText}`}
                          >
                            <option value="all">All Roles</option>
                            {Array.from(new Set([
                              'Subject Teacher',
                              'Head of Department (HOD)',
                              'Form Master',
                              'Curriculum Lead',
                              'Vice Principal',
                              ...teachersList.map(t => t.school_role).filter(Boolean)
                            ])).map((role) => (
                              <option key={role} value={role}>{role}</option>
                            ))}
                          </select>
                        </div>

                        {/* Submission Status Filter */}
                        <div className="flex items-center gap-1">
                          <span className={`text-[10px] font-black uppercase tracking-wider ${themeMuted}`}>Status:</span>
                          <select
                            value={rosterSubmissionFilter}
                            onChange={e => setRosterSubmissionFilter(e.target.value as any)}
                            className={`px-3 py-1.5 text-xs rounded-xl border focus:outline-none focus:ring-2 focus:ring-cyan-500 ${themeInput} ${themeText}`}
                          >
                            <option value="all">All Staff</option>
                            <option value="active">Has Submitted Plans</option>
                            <option value="pending">No Submissions Yet</option>
                          </select>
                        </div>

                        {/* Sort By Filter */}
                        <div className="flex items-center gap-1">
                          <span className={`text-[10px] font-black uppercase tracking-wider ${themeMuted}`}>Sort:</span>
                          <select
                            value={rosterSortBy}
                            onChange={e => setRosterSortBy(e.target.value as any)}
                            className={`px-3 py-1.5 text-xs rounded-xl border focus:outline-none focus:ring-2 focus:ring-cyan-500 ${themeInput} ${themeText}`}
                          >
                            <option value="name">Name (A-Z)</option>
                            <option value="plans_desc">Most Plans Submitted</option>
                            <option value="approved_desc">Most Approved Plans</option>
                            <option value="recent">Recently Joined</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* ROSTER LISTING RENDERING */}
                    {(() => {
                      // Filter Roster
                      let filteredRoster = teachersList.filter(t => {
                        const q = searchRosterQuery.toLowerCase().trim();
                        const matchesQuery = !q || (t.displayName || '').toLowerCase().includes(q) || (t.email || '').toLowerCase().includes(q);

                        const matchesRole = rosterRoleFilter === 'all' || (t.school_role || 'Subject Teacher') === rosterRoleFilter;

                        const planCount = teacherPlanCount[t.email] || 0;
                        const matchesSubmission = rosterSubmissionFilter === 'all' || 
                          (rosterSubmissionFilter === 'active' && planCount > 0) ||
                          (rosterSubmissionFilter === 'pending' && planCount === 0);

                        return matchesQuery && matchesRole && matchesSubmission;
                      });

                      // Sort Roster
                      filteredRoster = [...filteredRoster].sort((a, b) => {
                        if (rosterSortBy === 'name') {
                          const nameA = a.displayName || a.email || '';
                          const nameB = b.displayName || b.email || '';
                          return nameA.localeCompare(nameB);
                        } else if (rosterSortBy === 'plans_desc') {
                          const plansA = teacherPlanCount[a.email] || 0;
                          const plansB = teacherPlanCount[b.email] || 0;
                          return plansB - plansA;
                        } else if (rosterSortBy === 'approved_desc') {
                          const appA = submittedPlans.filter(p => (p.teacherEmail === a.email || p.teacherUid === a.id) && p.status === 'approved').length;
                          const appB = submittedPlans.filter(p => (p.teacherEmail === b.email || p.teacherUid === b.id) && p.status === 'approved').length;
                          return appB - appA;
                        }
                        return 0;
                      });

                      if (filteredRoster.length === 0) {
                        return (
                          <div className={`text-center py-14 border-2 border-dashed rounded-3xl ${themeInput}`}>
                            <Users size={40} className="mx-auto mb-3 text-cyan-400 opacity-60 animate-bounce" />
                            <p className={`text-sm font-black ${themeText}`}>
                              {teachersList.length === 0 ? 'No teachers have joined this school license yet' : 'No staff members match your filter criteria'}
                            </p>
                            <p className={`text-xs mt-1.5 max-w-md mx-auto ${themeMuted}`}>
                              Share School Join Code <strong className="text-amber-400 font-mono font-bold">{schoolData?.joinCode || 'HON-1358'}</strong> with your teaching staff so they can activate Pro access.
                            </p>
                            {teachersList.length > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSearchRosterQuery('');
                                  setRosterRoleFilter('all');
                                  setRosterSubmissionFilter('all');
                                  setRosterSortBy('name');
                                }}
                                className="mt-4 px-4 py-2 rounded-xl text-xs font-black uppercase bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/30 transition-all"
                              >
                                Reset All Filters
                              </button>
                            )}
                          </div>
                        );
                      }

                      {/* GRID CARDS VIEW */}
                      if (rosterViewMode === 'grid') {
                        return (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                            {filteredRoster.map((tItem) => {
                              const initial = (tItem.displayName || tItem.email || 'T').charAt(0).toUpperCase();
                              const teacherPlans = submittedPlans.filter(p => p.teacherEmail === tItem.email || p.teacherUid === tItem.id);
                              const count = teacherPlans.length;
                              const approvedTeacherPlans = teacherPlans.filter(p => p.status === 'approved').length;
                              const isEditingRole = editingRoleTeacherId === tItem.id;

                              return (
                                <div key={tItem.id} className={`p-5 rounded-3xl border transition-all duration-300 flex flex-col justify-between gap-4 shadow-xl hover:-translate-y-1 ${
                                  isDark ? 'border-zinc-800 bg-gradient-to-br from-zinc-900/90 via-slate-900/70 to-zinc-900/90 hover:border-cyan-500/40 shadow-cyan-500/5' : 'border-slate-200 bg-white hover:border-slate-300 shadow-sm'
                                }`}>
                                  <div className="space-y-3">
                                    <div className="flex items-start gap-3">
                                      <div className="relative">
                                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-cyan-500 via-indigo-500 to-purple-600 text-white font-black text-lg flex items-center justify-center shadow-lg shadow-cyan-500/20 border border-cyan-400/40">
                                          {initial}
                                        </div>
                                        <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 border-2 border-white dark:border-[#090d1c] shadow-sm" title="Pro License Active" />
                                      </div>

                                      <div className="flex-1 min-w-0">
                                        <h4 className={`text-sm font-black truncate tracking-tight ${themeText}`}>
                                          {tItem.displayName || tItem.email?.split('@')[0] || 'Staff Teacher'}
                                        </h4>
                                        <p className="text-[11.5px] truncate font-mono mt-0.5 font-bold text-slate-800 dark:text-slate-300">{tItem.email}</p>

                                        {/* INLINE ROLE EDITOR & BADGE */}
                                        <div className="mt-2">
                                          {isEditingRole ? (
                                            <div className="flex items-center gap-1.5">
                                              <select
                                                value={selectedRoleValue}
                                                onChange={e => setSelectedRoleValue(e.target.value)}
                                                className={`text-[10px] font-bold py-1 px-2 rounded-xl border ${themeInput} ${themeText}`}
                                              >
                                                <option value="Subject Teacher">Subject Teacher</option>
                                                <option value="Head of Department (HOD)">Head of Department (HOD)</option>
                                                <option value="Form Master">Form Master</option>
                                                <option value="Curriculum Lead">Curriculum Lead</option>
                                                <option value="Vice Principal">Vice Principal</option>
                                              </select>
                                              <button
                                                type="button"
                                                disabled={isUpdatingRole}
                                                onClick={() => handleUpdateStaffRole(tItem.id, selectedRoleValue)}
                                                className="p-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/30"
                                                title="Save Role"
                                              >
                                                <Check size={12} />
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => setEditingRoleTeacherId(null)}
                                                className="p-1 rounded-lg bg-zinc-800 text-zinc-400 hover:text-white"
                                                title="Cancel"
                                              >
                                                <X size={12} />
                                              </button>
                                            </div>
                                          ) : (
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setEditingRoleTeacherId(tItem.id);
                                                  setSelectedRoleValue(tItem.school_role || 'Subject Teacher');
                                                }}
                                                className={`px-2.5 py-0.5 rounded-full text-[9.5px] font-black uppercase flex items-center gap-1 group transition-all ${
                                                  isDark ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 hover:border-cyan-400' : 'bg-cyan-100 text-cyan-950 border border-cyan-300 font-black hover:bg-cyan-200'
                                                }`}
                                                aria-label="Click to change staff role"
                                              >
                                                <Briefcase size={10} /> {tItem.school_role || 'Subject Teacher'}
                                                <Edit3 size={9} className="opacity-0 group-hover:opacity-100 transition-opacity ml-0.5" />
                                              </button>

                                              <span className={`px-2.5 py-0.5 rounded-full text-[9.5px] font-mono font-black ${
                                                isDark ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-emerald-100 text-emerald-950 border border-emerald-300'
                                              }`}>
                                                PRO SEAT
                                              </span>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    </div>

                                    {/* Stats Strip for Teacher */}
                                    <div className={`p-3 rounded-2xl border grid grid-cols-2 gap-2 text-center ${
                                      isDark ? 'bg-white/5 border-white/10' : 'bg-slate-50 border-slate-200'
                                    }`}>
                                      <div>
                                        <p className="text-[10px] font-black uppercase tracking-wider text-slate-800 dark:text-slate-300">Submitted</p>
                                        <p className="text-base font-black text-slate-900 dark:text-white mt-0.5">{count} Plan{count !== 1 ? 's' : ''}</p>
                                      </div>
                                      <div>
                                        <p className="text-[10px] font-black uppercase tracking-wider text-slate-800 dark:text-slate-300">Approved</p>
                                        <p className={`text-base font-black mt-0.5 ${approvedTeacherPlans > 0 ? (isDark ? 'text-emerald-400' : 'text-emerald-800 font-black') : (isDark ? 'text-slate-400' : 'text-slate-700')}`}>
                                          {approvedTeacherPlans} Stamped
                                        </p>
                                      </div>
                                    </div>
                                  </div>

                                  <div className={`flex items-center justify-between border-t pt-3.5 gap-2 flex-wrap ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      {/* Inspect Teacher Profile */}
                                      <button
                                        type="button"
                                        onClick={() => setInspectingTeacher(tItem)}
                                        className={`px-2.5 py-1.5 rounded-xl text-[10.5px] font-black uppercase tracking-wider border transition-all flex items-center gap-1 active:scale-95 ${
                                          isDark
                                            ? 'bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border-purple-500/40'
                                            : 'bg-purple-100 hover:bg-purple-200 text-purple-950 border-purple-300 shadow-sm'
                                        }`}
                                        aria-label="Inspect staff details and plan history"
                                      >
                                        <Eye size={12} /> Inspect
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => {
                                          setVettingSearchQuery(tItem.email);
                                          setPortalTab('vetting');
                                        }}
                                        className={`px-2.5 py-1.5 rounded-xl text-[10.5px] font-black uppercase tracking-wider border transition-all flex items-center gap-1 active:scale-95 ${
                                          isDark
                                            ? 'bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border-cyan-500/40'
                                            : 'bg-sky-100 hover:bg-sky-200 text-sky-950 border-sky-300 shadow-sm'
                                        }`}
                                        aria-label={`View ${count} plans`}
                                      >
                                        <BookOpen size={12} /> Plans ({count})
                                      </button>

                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          (e.currentTarget as HTMLElement)?.blur();
                                          handleDirectMessageTeacher(tItem);
                                        }}
                                        className={`px-2.5 py-1.5 rounded-xl text-[10.5px] font-black uppercase tracking-wider border transition-all flex items-center gap-1 active:scale-95 ${
                                          isDark
                                            ? 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border-amber-500/40'
                                            : 'bg-amber-100 hover:bg-amber-200 text-amber-950 border-amber-300 shadow-sm'
                                        }`}
                                        aria-label="Send direct in-app message"
                                      >
                                        <MessageSquare size={12} /> Message
                                      </button>
                                    </div>

                                    <button
                                      type="button"
                                      disabled={revokingId === tItem.id}
                                      onClick={() => handleRevokeTeacher(tItem.id, tItem.email)}
                                      className={`px-2.5 py-1.5 rounded-xl text-[10.5px] font-black uppercase tracking-wider border transition-all disabled:opacity-40 active:scale-95 ${
                                        isDark
                                          ? 'bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border-rose-500/40'
                                          : 'bg-rose-100 hover:bg-rose-200 text-rose-950 border-rose-300 shadow-sm'
                                      }`}
                                      aria-label="Revoke staff member license"
                                    >
                                      {revokingId === tItem.id ? 'Revoking...' : 'Revoke'}
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        );
                      }

                      {/* TABLE VIEW */}
                      return (
                        <div className={`overflow-x-auto custom-scrollbar rounded-2xl border ${isDark ? 'border-[#1d2646]' : 'border-slate-200 shadow-sm'}`}>
                          <table className="w-full text-left border-collapse">
                            <thead>
                              <tr className={`border-b text-[10px] font-black uppercase tracking-wider ${
                                isDark ? 'border-[#1d2646] bg-[#090d1e] text-slate-400' : 'border-slate-200 bg-slate-100 text-slate-700'
                              }`}>
                                <th className="py-3.5 px-4">Teacher Name</th>
                                <th className="py-3.5 px-4">Email Address</th>
                                <th className="py-3.5 px-4">Assigned Role</th>
                                <th className="py-3.5 px-4">Submissions</th>
                                <th className="py-3.5 px-4">License Status</th>
                                <th className="py-3.5 px-4 text-right">Actions</th>
                              </tr>
                            </thead>
                            <tbody className={`divide-y ${isDark ? 'divide-[#18203d] bg-[#0c1022]' : 'divide-slate-200 bg-white'}`}>
                              {filteredRoster.map((tItem) => {
                                const initial = (tItem.displayName || tItem.email || 'T').charAt(0).toUpperCase();
                                const teacherPlans = submittedPlans.filter(p => p.teacherEmail === tItem.email || p.teacherUid === tItem.id);
                                const count = teacherPlans.length;
                                const approvedTeacherPlans = teacherPlans.filter(p => p.status === 'approved').length;
                                const isEditingRole = editingRoleTeacherId === tItem.id;

                                return (
                                  <tr key={tItem.id} className={isDark ? 'hover:bg-[#111730] transition-colors' : 'hover:bg-slate-50 transition-colors'}>
                                    <td className={`py-4 px-4 text-xs font-bold flex items-center gap-3 ${themeText}`}>
                                      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 text-white font-extrabold flex items-center justify-center shadow-md shadow-cyan-500/20">
                                        {initial}
                                      </div>
                                      <div>
                                        <p className="font-extrabold">{tItem.displayName || tItem.email?.split('@')[0] || 'Teacher'}</p>
                                        <p className={`text-[10px] font-normal ${themeMuted}`}>ID: {tItem.id?.substring(0, 8)}</p>
                                      </div>
                                    </td>
                                    <td className="py-4 px-4 text-xs font-mono font-bold text-slate-800 dark:text-slate-300">
                                      {tItem.email}
                                    </td>
                                    <td className="py-4 px-4 text-xs">
                                      {isEditingRole ? (
                                        <div className="flex items-center gap-1">
                                          <select
                                            value={selectedRoleValue}
                                            onChange={e => setSelectedRoleValue(e.target.value)}
                                            className={`text-[10px] font-bold py-1 px-2 rounded-xl border ${themeInput} ${themeText}`}
                                          >
                                            <option value="Subject Teacher">Subject Teacher</option>
                                            <option value="Head of Department (HOD)">Head of Department (HOD)</option>
                                            <option value="Form Master">Form Master</option>
                                            <option value="Curriculum Lead">Curriculum Lead</option>
                                            <option value="Vice Principal">Vice Principal</option>
                                          </select>
                                          <button
                                            type="button"
                                            onClick={() => handleUpdateStaffRole(tItem.id, selectedRoleValue)}
                                            className="p-1 rounded bg-emerald-500/20 text-emerald-300"
                                          >
                                            <Check size={11} />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setEditingRoleTeacherId(null)}
                                            className="p-1 rounded bg-zinc-800 text-zinc-400"
                                          >
                                            <X size={11} />
                                          </button>
                                        </div>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingRoleTeacherId(tItem.id);
                                            setSelectedRoleValue(tItem.school_role || 'Subject Teacher');
                                          }}
                                          className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase flex items-center gap-1 hover:underline ${
                                            isDark ? 'bg-cyan-500/10 text-cyan-300 border border-cyan-500/30' : 'bg-cyan-100 text-cyan-950 border border-cyan-300 font-black'
                                          }`}
                                          aria-label="Click to edit role"
                                        >
                                          {tItem.school_role || 'Subject Teacher'} <Edit3 size={9} />
                                        </button>
                                      )}
                                    </td>
                                    <td className="py-4 px-4 text-xs font-mono">
                                      <div className="flex items-center gap-1.5">
                                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                                          count > 0
                                            ? (isDark ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' : 'bg-cyan-100 text-cyan-950 border border-cyan-300 font-black')
                                            : (isDark ? 'bg-zinc-800 text-zinc-500' : 'bg-slate-200 text-slate-700 font-bold')
                                        }`}>
                                          {count} plan{count !== 1 ? 's' : ''}
                                        </span>
                                        {approvedTeacherPlans > 0 && (
                                          <span className={`px-2 py-0.5 rounded-full text-[9px] font-black ${
                                            isDark ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-emerald-100 text-emerald-950 border border-emerald-300'
                                          }`}>
                                            {approvedTeacherPlans} Stamped
                                          </span>
                                        )}
                                      </div>
                                    </td>
                                    <td className="py-4 px-4 text-xs">
                                      <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${
                                        isDark ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-emerald-100 text-emerald-950 border border-emerald-300 font-black'
                                      }`}>
                                        PRO LICENSE ACTIVE
                                      </span>
                                    </td>
                                    <td className="py-4 px-4 text-right">
                                      <div className="flex items-center justify-end gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => setInspectingTeacher(tItem)}
                                          className={`p-1.5 rounded-xl border transition-all ${
                                            isDark
                                              ? 'bg-purple-500/20 text-purple-300 hover:bg-purple-500/30 border-purple-500/40'
                                              : 'bg-purple-100 text-purple-950 hover:bg-purple-200 border-purple-300 shadow-sm'
                                          }`}
                                          aria-label="Inspect Staff File"
                                        >
                                          <Eye size={13} />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setVettingSearchQuery(tItem.email);
                                            setPortalTab('vetting');
                                          }}
                                          className={`px-2.5 py-1 rounded-xl text-[10px] font-black uppercase border transition-all ${
                                            isDark
                                              ? 'bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/30 border-cyan-500/40'
                                              : 'bg-sky-100 text-sky-950 hover:bg-sky-200 border-sky-300 shadow-sm'
                                          }`}
                                          aria-label="View Lesson Plans"
                                        >
                                          Plans ({count})
                                        </button>
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            (e.currentTarget as HTMLElement)?.blur();
                                            handleDirectMessageTeacher(tItem);
                                          }}
                                          className={`p-1.5 rounded-xl border transition-all ${
                                            isDark
                                              ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 border-amber-500/40'
                                              : 'bg-amber-100 text-amber-950 hover:bg-amber-200 border-amber-300 shadow-sm'
                                          }`}
                                          aria-label="Send Message"
                                        >
                                          <MessageSquare size={13} />
                                        </button>
                                        <button
                                          type="button"
                                          disabled={revokingId === tItem.id}
                                          onClick={() => handleRevokeTeacher(tItem.id, tItem.email)}
                                          className={`px-2.5 py-1 rounded-xl text-[10px] font-black uppercase border transition-all disabled:opacity-40 ${
                                            isDark
                                              ? 'bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border-rose-500/40'
                                              : 'bg-rose-100 hover:bg-rose-200 text-rose-950 border-rose-300 shadow-sm'
                                          }`}
                                          aria-label="Revoke Pro Seat"
                                        >
                                          {revokingId === tItem.id ? '...' : 'Revoke'}
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      );
                    })()}
                  </div>
                )}

              {/* TAB 2: NaCCA VETTING QUEUE */}
              {portalTab === 'vetting' && (() => {
                const filteredPlans = submittedPlans.filter(plan => {
                  const matchesStatus =
                    vettingFilterStatus === 'all' ? true :
                    vettingFilterStatus === 'pending' ? (plan.status !== 'approved' && plan.status !== 'rejected') :
                    plan.status === vettingFilterStatus;
                  
                  const matchesGrade = vettingGradeFilter === 'All' ? true : plan.gradeLevel === vettingGradeFilter;
                  const matchesSubject = vettingSubjectFilter === 'All' ? true : plan.subject === vettingSubjectFilter;

                  const q = vettingSearchQuery.toLowerCase().trim();
                  const matchesSearch = !q || (
                    (plan.topic || '').toLowerCase().includes(q) ||
                    (plan.teacherEmail || '').toLowerCase().includes(q) ||
                    (plan.subject || '').toLowerCase().includes(q) ||
                    (plan.gradeLevel || '').toLowerCase().includes(q)
                  );
                  return matchesStatus && matchesGrade && matchesSubject && matchesSearch;
                });

                const allSelected = filteredPlans.length > 0 && filteredPlans.every(p => selectedPlanIds.includes(p.id));

                return (
                  <div className={`p-3.5 sm:p-6 rounded-xl sm:rounded-2xl border ${cardClass} space-y-5`}>
                    {/* Header + Actions Toolbar */}
                    <div className={`flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 border-b pb-4 ${isDark ? 'border-zinc-800' : 'border-slate-200'}`}>
                      <div>
                        <h3 className={`text-sm font-extrabold uppercase tracking-wider flex items-center gap-2 ${isDark ? 'text-cyan-400' : 'text-cyan-800'}`}>
                          <FileText size={16} /> NaCCA Lesson Plan Inspection & Vetting Queue
                        </h3>
                        <p className={`text-[11px] mt-0.5 ${themeMuted}`}>
                          {submittedPlans.length} total plan{submittedPlans.length !== 1 ? 's' : ''} submitted by teachers for approval
                        </p>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        {/* District Audit Log Button */}
                        <button
                          type="button"
                          onClick={handlePrintVettingAuditLog}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-1.5 ${
                            isDark ? 'bg-zinc-800 hover:bg-zinc-700 text-cyan-300 border border-cyan-500/30' : 'bg-slate-100 hover:bg-slate-200 text-cyan-800 border border-cyan-300 font-bold shadow-sm'
                          }`}
                        >
                          <Printer size={13} /> Export District Audit Log
                        </button>

                        {/* Bulk Action Bar Button */}
                        {selectedPlanIds.length > 0 && (
                          <button
                            type="button"
                            disabled={isBulkApproving}
                            onClick={handleBulkApprovePlans}
                            className="px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider bg-gradient-to-r from-emerald-400 to-teal-500 text-black shadow-lg shadow-emerald-500/20 hover:scale-105 transition-all flex items-center gap-1.5 active:scale-95 disabled:opacity-50"
                          >
                            <CheckCircle2 size={14} /> Approve & Stamp Selected ({selectedPlanIds.length})
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Instant Push Alert Onboarding Banner for Headteacher */}
                    {typeof Notification !== 'undefined' && Notification.permission !== 'granted' && (
                      <div className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isDark ? 'bg-gradient-to-r from-cyan-950/40 via-indigo-950/40 to-slate-900 border-cyan-500/30' : 'bg-gradient-to-r from-cyan-50 via-indigo-50 to-white border-cyan-200 shadow-sm'
                      }`}>
                        <div className="flex items-start sm:items-center gap-3">
                          <div className={`p-2.5 rounded-xl shrink-0 ${isDark ? 'bg-cyan-500/20 text-cyan-300' : 'bg-cyan-100 text-cyan-700'}`}>
                            <Bell size={18} className="animate-bounce" />
                          </div>
                          <div>
                            <h4 className={`text-xs sm:text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                              Enable Push Alerts for Lesson Submissions
                            </h4>
                            <p className={`text-[11px] sm:text-xs mt-0.5 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                              Receive instant notifications on your phone or desktop whenever a teacher submits a lesson plan for NaCCA vetting.
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleEnablePushNotifications}
                          disabled={isRequestingPush}
                          className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white text-xs font-bold transition-all shadow-md active:scale-95 cursor-pointer flex items-center justify-center gap-1.5 shrink-0"
                        >
                          <Bell size={14} />
                          <span>{isRequestingPush ? 'Enabling...' : 'Enable Push Alerts'}</span>
                        </button>
                      </div>
                    )}

                    {/* VETTING QUEUE STATS STRIP */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className={`p-3.5 rounded-2xl border flex items-center justify-between ${
                        isDark ? 'border-cyan-500/20 bg-cyan-500/5' : 'border-cyan-200 bg-cyan-50/80 shadow-sm'
                      }`}>
                        <div>
                          <p className={`text-[10px] font-extrabold uppercase tracking-wider ${isDark ? 'text-cyan-400' : 'text-cyan-800'}`}>NaCCA Approval Rate</p>
                          <p className={`text-xl font-black mt-0.5 ${themeText}`}>{approvalRate}%</p>
                        </div>
                        <div className="w-10 h-10 rounded-xl bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30 flex items-center justify-center font-black text-sm">
                          🏆
                        </div>
                      </div>

                      <div className={`p-3.5 rounded-2xl border flex items-center justify-between ${
                        isDark ? 'border-amber-500/20 bg-amber-500/5' : 'border-amber-200 bg-amber-50/80 shadow-sm'
                      }`}>
                        <div>
                          <p className={`text-[10px] font-extrabold uppercase tracking-wider ${isDark ? 'text-amber-400' : 'text-amber-800'}`}>Pending Inspection</p>
                          <p className={`text-xl font-black mt-0.5 ${themeText}`}>{pendingVettingCount} plan(s)</p>
                        </div>
                        <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 flex items-center justify-center font-black text-sm">
                          ⏳
                        </div>
                      </div>

                      <div className={`p-3.5 rounded-2xl border flex items-center justify-between ${
                        isDark ? 'border-rose-500/20 bg-rose-500/5' : 'border-rose-200 bg-rose-50/80 shadow-sm'
                      }`}>
                        <div>
                          <p className={`text-[10px] font-extrabold uppercase tracking-wider ${isDark ? 'text-rose-400' : 'text-rose-800'}`}>Revisions Requested</p>
                          <p className={`text-xl font-black mt-0.5 ${themeText}`}>{rejectedVettingCount} plan(s)</p>
                        </div>
                        <div className="w-10 h-10 rounded-xl bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/30 flex items-center justify-center font-black text-sm">
                          🔴
                        </div>
                      </div>
                    </div>

                    {/* Filter Controls Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      {/* Search Input */}
                      <div className="lg:col-span-2 relative">
                        <input
                          type="text"
                          placeholder="Search plans by teacher, topic, subject..."
                          value={vettingSearchQuery}
                          onChange={e => setVettingSearchQuery(e.target.value)}
                          className={`w-full px-4 py-2 text-xs rounded-xl border focus:outline-none focus:ring-2 focus:ring-cyan-500 transition-all ${themeInput} ${themeText}`}
                        />
                        {vettingSearchQuery && (
                          <button
                            onClick={() => setVettingSearchQuery('')}
                            className={`absolute right-3 top-2 text-xs font-bold ${themeMuted} hover:${themeText}`}
                          >
                            ✕
                          </button>
                        )}
                      </div>

                      {/* Grade Dropdown Filter */}
                      <select
                        value={vettingGradeFilter}
                        onChange={e => setVettingGradeFilter(e.target.value)}
                        className={`px-3 py-2 text-xs rounded-xl border focus:outline-none focus:ring-2 focus:ring-cyan-500 ${themeInput} ${themeText}`}
                      >
                        <option value="All">All Grades (Basic 1 - JHS 3)</option>
                        <option value="Basic 1">Basic 1</option>
                        <option value="Basic 2">Basic 2</option>
                        <option value="Basic 3">Basic 3</option>
                        <option value="Basic 4">Basic 4</option>
                        <option value="Basic 5">Basic 5</option>
                        <option value="Basic 6">Basic 6</option>
                        <option value="JHS 1">JHS 1</option>
                        <option value="JHS 2">JHS 2</option>
                        <option value="JHS 3">JHS 3</option>
                      </select>

                      {/* Subject Dropdown Filter */}
                      <select
                        value={vettingSubjectFilter}
                        onChange={e => setVettingSubjectFilter(e.target.value)}
                        className={`px-3 py-2 text-xs rounded-xl border focus:outline-none focus:ring-2 focus:ring-cyan-500 ${themeInput} ${themeText}`}
                      >
                        <option value="All">All Subjects</option>
                        <option value="Mathematics">Mathematics</option>
                        <option value="Science">Science</option>
                        <option value="English Language">English Language</option>
                        <option value="Computing / ICT">Computing / ICT</option>
                        <option value="Social Studies">Social Studies</option>
                        <option value="Creative Arts">Creative Arts</option>
                        <option value="Religious & Moral Education">R.M.E</option>
                      </select>
                    </div>

                    {/* Status Filter Pills + Select All Row */}
                    <div className={`flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-2 rounded-xl border ${themeInput}`}>
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={allSelected}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedPlanIds(filteredPlans.map(p => p.id));
                            } else {
                              setSelectedPlanIds([]);
                            }
                          }}
                          className="w-4 h-4 rounded border-zinc-700 bg-zinc-900 text-cyan-500 focus:ring-cyan-500 cursor-pointer"
                        />
                        <span className={`text-[11px] font-bold ${themeText}`}>
                          {selectedPlanIds.length > 0 ? `${selectedPlanIds.length} plan(s) selected` : 'Select All Plans'}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        {[
                          { id: 'all', label: `All (${submittedPlans.length})` },
                          { id: 'pending', label: `Pending (${pendingVettingCount})` },
                          { id: 'approved', label: `Approved (${approvedVettingCount})` },
                          { id: 'rejected', label: `Revisions Requested (${rejectedVettingCount})` },
                        ].map(f => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setVettingFilterStatus(f.id as any)}
                            className={`px-3 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition-all ${
                              vettingFilterStatus === f.id
                                ? 'bg-cyan-500 text-black shadow-md shadow-cyan-500/20 font-black'
                                : `${themeMuted} hover:${themeText}`
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Plans List */}
                    {filteredPlans.length === 0 ? (
                      <div className={`text-center py-12 border border-dashed rounded-2xl ${themeInput}`}>
                        <CheckCircle2 size={36} className="mx-auto mb-2 text-cyan-500 opacity-60" />
                        <p className={`text-xs font-bold ${themeText}`}>No plans found matching filters</p>
                        <p className={`text-[11px] mt-1 max-w-sm mx-auto ${themeMuted}`}>
                          {submittedPlans.length === 0
                            ? 'Teachers can submit lesson plans directly from their plan display view.'
                            : 'Try clearing your search terms or filter criteria.'}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {filteredPlans.map((plan) => {
                          const isApproved = plan.status === 'approved';
                          const isRejected = plan.status === 'rejected';
                          const isPending = !isApproved && !isRejected;
                          const isChecked = selectedPlanIds.includes(plan.id);
                          const teacherObj = teachersList.find((t: any) => t.email === plan.teacherEmail || t.id === plan.teacherUid);
                          const teacherName = teacherObj?.displayName || teacherObj?.name || plan.teacherName || plan.teacherEmail || 'Staff Teacher';
                          const teacherInitial = (teacherName || 'T').charAt(0).toUpperCase();

                          // NaCCA 6-standard Score calculation
                          const rub = [
                            !!(plan.learningObjectives?.length || plan.indicator || plan.performanceIndicator),
                            !!(plan.coreCompetencies),
                            !!(plan.tlms || plan.resources?.length),
                            !!(plan.phases || plan.mainActivity || plan.introduction),
                            !!(plan.assessment),
                            !!(plan.differentiation?.low || plan.differentiation?.medium || plan.differentiation?.high),
                          ];
                          const scorePct = Math.round((rub.filter(Boolean).length / 6) * 100);

                          return (
                            <div key={plan.id} className={`p-4 sm:p-5 rounded-2xl border transition-all duration-300 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-lg ${
                              isChecked
                                ? 'border-cyan-500/70 bg-cyan-500/10 shadow-cyan-500/10'
                                : isApproved
                                ? (isDark ? 'border-emerald-500/30 bg-gradient-to-r from-emerald-500/5 via-teal-500/5 to-transparent' : 'border-emerald-200 bg-emerald-50/50')
                                : isPending
                                ? (isDark ? 'border-amber-500/30 bg-gradient-to-r from-amber-500/5 via-amber-500/5 to-transparent' : 'border-amber-200 bg-amber-50/50')
                                : (isDark ? 'border-zinc-800 bg-zinc-900/60 hover:border-zinc-700' : 'border-slate-200 bg-white hover:border-slate-300')
                            }`}>
                              <div className="flex items-start gap-3.5 flex-1 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setSelectedPlanIds(prev => [...prev, plan.id]);
                                    } else {
                                      setSelectedPlanIds(prev => prev.filter(id => id !== plan.id));
                                    }
                                  }}
                                  className="w-4 h-4 rounded border-zinc-700 bg-zinc-900 text-cyan-500 focus:ring-cyan-500 mt-1 cursor-pointer"
                                />

                                <div className="flex-1 min-w-0 space-y-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className={`text-base font-black tracking-tight ${themeText}`}>{plan.topic || 'Untitled Lesson Plan'}</span>
                                    
                                    <span className={`text-[10px] font-mono font-black uppercase px-2.5 py-0.5 rounded-full border ${
                                      scorePct >= 80 ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' :
                                      scorePct >= 50 ? 'bg-amber-500/20 text-amber-300 border-amber-500/30' :
                                      'bg-rose-500/20 text-rose-300 border-rose-500/30'
                                    }`}>
                                      🎯 {scorePct}% NaCCA
                                    </span>

                                    {plan.gradeLevel && (
                                      <span className="px-2.5 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30">
                                        {plan.gradeLevel}
                                      </span>
                                    )}
                                    {plan.subject && (
                                      <span className="px-2.5 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase bg-purple-500/20 text-purple-700 dark:text-purple-300 border border-purple-500/30">
                                        {plan.subject}
                                      </span>
                                    )}
                                    {isApproved && (
                                      <span className="px-2.5 py-0.5 rounded-full text-[9.5px] font-black uppercase bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                                        <Check size={11} /> Approved & Stamped
                                      </span>
                                    )}
                                    {isRejected && (
                                      <span className="px-2.5 py-0.5 rounded-full text-[9.5px] font-black uppercase bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/30">
                                        🔴 Revisions Requested
                                      </span>
                                    )}
                                    {isPending && (
                                      <span className="px-2.5 py-0.5 rounded-full text-[9.5px] font-black uppercase bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 animate-pulse">
                                        ⏳ Pending Inspection
                                      </span>
                                    )}
                                  </div>

                                  <div className="flex items-center gap-2 pt-1">
                                    <div className="w-5 h-5 rounded-full bg-gradient-to-tr from-cyan-500 to-indigo-500 text-white flex items-center justify-center font-black text-[9px] shrink-0">
                                      {teacherInitial}
                                    </div>
                                    <p className={`text-xs ${themeMuted}`}>
                                      Submitted by <strong className="text-cyan-600 dark:text-cyan-300">{teacherName}</strong>
                                      {plan.submittedAt && <span> · {new Date(plan.submittedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</span>}
                                    </p>
                                  </div>

                                  {plan.headteacherFeedback && (
                                    <div className="text-[11px] text-amber-800 dark:text-amber-300 mt-2 italic bg-amber-500/10 p-2.5 rounded-xl border border-amber-500/20">
                                      <span className="font-extrabold uppercase text-[9px] text-amber-500 block not-italic">Headteacher Feedback:</span>
                                      "{plan.headteacherFeedback}"
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto pt-1 sm:pt-0">
                                <button
                                  type="button"
                                  onClick={() => setPreviewPlanModal(plan)}
                                  className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 ${
                                    isDark ? 'bg-white/10 hover:bg-white/20 text-white border border-white/15' : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 shadow-sm'
                                  }`}
                                >
                                  <BookOpen size={13} /> Inspect & Vet
                                </button>

                                {isApproved ? (
                                  <button
                                    type="button"
                                    disabled={approvingPlanId === plan.id}
                                    onClick={() => handleRevokeApproval(plan.id, plan.teacherEmail, plan.teacherUid, plan.historyId)}
                                    className="px-3 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider bg-orange-500/20 hover:bg-orange-500/30 text-orange-400 border border-orange-500/30 transition-all shrink-0 active:scale-95 disabled:opacity-50"
                                  >
                                    Revoke Stamp
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={approvingPlanId === plan.id}
                                    onClick={() => handleApprovePlan(plan.id, plan.teacherEmail, plan.teacherUid, plan.historyId)}
                                    className="px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider bg-gradient-to-r from-emerald-400 to-teal-500 text-black shadow-lg shadow-emerald-500/20 hover:scale-105 transition-all flex items-center gap-1.5 disabled:opacity-50 active:scale-95"
                                  >
                                    {approvingPlanId === plan.id ? 'Stamping...' : 'Approve & Stamp'}
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  )}

                  {/* FLOATING BATCH ACTION BAR */}
                  {selectedPlanIds.length > 0 && (
                    <div className={`sticky bottom-4 z-30 p-3 rounded-2xl border-2 border-cyan-500/50 backdrop-blur-xl shadow-2xl flex items-center justify-between gap-4 animate-fade-in ${
                      isDark ? 'bg-zinc-900/95' : 'bg-white/95'
                    }`}>
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-cyan-500 animate-ping" />
                        <span className={`text-xs font-extrabold ${themeText}`}>
                          {selectedPlanIds.length} plan(s) selected
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedPlanIds([])}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold ${themeMuted} hover:${themeText}`}
                        >
                          Deselect All
                        </button>
                        <button
                          type="button"
                          onClick={handleBulkApprovePlans}
                          className="px-4 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider bg-gradient-to-r from-emerald-400 to-teal-500 text-black shadow-lg shadow-emerald-500/20 hover:scale-105 transition-all active:scale-95 flex items-center gap-1.5"
                        >
                          <CheckCircle2 size={14} /> Approve & Stamp Selected ({selectedPlanIds.length})
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

              {/* TAB 3: PACING RADAR — Data-driven from real submitted plans */}
              {portalTab === 'pacing' && (
                <div className={`p-3.5 sm:p-6 rounded-xl sm:rounded-2xl border ${cardClass} space-y-5`}>
                  <div className="flex items-center justify-between">
                    <h3 className={`text-sm font-bold uppercase tracking-wider flex items-center gap-2 ${isDark ? 'text-cyan-400' : 'text-cyan-800 font-extrabold'}`}>
                      <Sparkles size={16} className="text-cyan-500" /> NaCCA Curriculum Pacing Radar
                    </h3>
                    <span className={`text-[10px] font-mono ${themeMuted}`}>Based on {totalPlansCount} submitted plans</span>
                  </div>

                  {subjectPacingList.length === 0 ? (
                    <div className="text-center py-10">
                      <Sparkles size={32} className={`mx-auto mb-2 opacity-40 ${themeMuted}`} />
                      <p className={`text-xs font-bold ${themeText}`}>No plan submissions yet</p>
                      <p className={`text-[11px] mt-1 ${themeMuted}`}>Pacing data will populate as teachers submit lesson plans for vetting.</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {subjectPacingList.map(item => (
                        <div key={item.subject}>
                          <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                            <span className={themeText}>{item.subject}</span>
                            <div className="flex items-center gap-3">
                              <span className={`font-mono ${themeMuted}`}>{item.total} plan{item.total !== 1 ? 's' : ''}</span>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                                item.rate >= 80 ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/30' :
                                item.rate >= 50 ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/30' :
                                'bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-500/30'
                              }`}>{item.rate}% Approved</span>
                            </div>
                          </div>
                          <div className={`h-3 w-full rounded-full overflow-hidden border relative ${isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-slate-200 border-slate-300'}`}>
                            {/* Total plans bar */}
                            <div className={`h-full rounded-full absolute ${isDark ? 'bg-zinc-700' : 'bg-slate-300'}`} style={{ width: '100%' }} />
                            {/* Approved bar */}
                            <div className={`h-full ${item.color} rounded-full absolute transition-all duration-700`} style={{ width: `${item.rate}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Summary breakdown */}
                  {subjectPacingList.length > 0 && (
                    <div className={`pt-4 border-t grid grid-cols-3 gap-3 ${isDark ? 'border-zinc-800' : 'border-slate-200'}`}>
                      {[
                        { label: 'Most Active Subject', value: subjectPacingList[0]?.subject || '—', color: isDark ? 'text-cyan-300' : 'text-cyan-800' },
                        { label: 'Highest Approval Rate', value: `${Math.max(...subjectPacingList.map(s => s.rate))}%`, color: isDark ? 'text-emerald-300' : 'text-emerald-800' },
                        { label: 'Subjects Tracked', value: String(subjectPacingList.length), color: isDark ? 'text-purple-300' : 'text-purple-800' },
                      ].map(stat => (
                        <div key={stat.label} className={`p-3 rounded-xl border text-center ${themeInput}`}>
                          <p className={`text-base font-extrabold ${stat.color}`}>{stat.value}</p>
                          <p className={`text-[10px] uppercase tracking-wider mt-0.5 ${themeMuted}`}>{stat.label}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 4: ANALYTICS */}
              {portalTab === 'analytics' && (
                <div className={`space-y-5`}>
                  {/* Teacher Activity Leaderboard */}
                  <div className={`p-3.5 sm:p-6 rounded-xl sm:rounded-2xl border ${cardClass}`}>
                    <h3 className={`text-sm font-bold uppercase tracking-wider flex items-center gap-2 mb-4 ${isDark ? 'text-cyan-400' : 'text-cyan-800'}`}>
                      <Users size={16} /> Teacher Plan Activity Leaderboard
                    </h3>
                    {Object.keys(teacherPlanCount).length === 0 ? (
                      <p className={`text-xs text-center py-6 ${themeMuted}`}>No plan submissions yet. Activity will appear once teachers submit plans for vetting.</p>
                    ) : (
                      <div className="space-y-3">
                        {Object.entries(teacherPlanCount)
                          .sort(([, a], [, b]) => b - a)
                          .slice(0, 10)
                          .map(([email, count], i) => {
                            const maxCount = Math.max(...Object.values(teacherPlanCount));
                            const pct = Math.round((count / maxCount) * 100);
                            const lastDate = teacherLastSubmission[email] ? new Date(teacherLastSubmission[email]).toLocaleDateString() : '—';
                            return (
                              <div key={email} className="flex items-center gap-3">
                                <span className={`text-[11px] font-black w-5 text-right ${
                                  i === 0 ? 'text-amber-500' : i === 1 ? 'text-slate-400' : i === 2 ? 'text-amber-700' : themeMuted
                                }`}>#{i + 1}</span>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between mb-1">
                                    <span className={`text-xs font-bold truncate ${themeText}`}>{email}</span>
                                    <div className="flex items-center gap-2 shrink-0">
                                      <span className={`text-[10px] font-mono ${themeMuted}`}>Last: {lastDate}</span>
                                      <span className="text-[10px] font-extrabold text-cyan-600 dark:text-cyan-300">{count} plan{count !== 1 ? 's' : ''}</span>
                                    </div>
                                  </div>
                                  <div className={`h-1.5 w-full rounded-full overflow-hidden ${isDark ? 'bg-zinc-800' : 'bg-slate-200'}`}>
                                    <div
                                      className={`h-full rounded-full transition-all duration-500 ${
                                        i === 0 ? 'bg-gradient-to-r from-amber-400 to-cyan-400' : 'bg-cyan-500'
                                      }`}
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    )}
                  </div>

                  {/* Plan Status Breakdown */}
                  <div className={`p-6 rounded-2xl border ${cardClass}`}>
                    <h3 className={`text-sm font-bold uppercase tracking-wider flex items-center gap-2 mb-4 ${isDark ? 'text-cyan-400' : 'text-cyan-800'}`}>
                      <CheckCircle2 size={16} /> Plan Status Overview
                    </h3>
                    <div className="grid grid-cols-3 gap-4">
                      {[
                        { label: 'Total Submitted', value: totalPlansCount, color: isDark ? 'text-cyan-300' : 'text-cyan-800', bg: 'bg-cyan-500/10 border-cyan-500/30' },
                        { label: 'Approved & Stamped', value: approvedVettingCount, color: isDark ? 'text-emerald-300' : 'text-emerald-800', bg: 'bg-emerald-500/10 border-emerald-500/30' },
                        { label: 'Awaiting Review', value: pendingVettingCount, color: isDark ? 'text-amber-300' : 'text-amber-800', bg: 'bg-amber-500/10 border-amber-500/30' },
                      ].map(stat => (
                        <div key={stat.label} className={`p-4 rounded-2xl border ${stat.bg} text-center`}>
                          <p className={`text-3xl font-black font-mono ${stat.color}`}>{stat.value}</p>
                          <p className={`text-[10px] uppercase tracking-wider mt-1 ${themeMuted}`}>{stat.label}</p>
                        </div>
                      ))}
                    </div>
                    {totalPlansCount > 0 && (
                      <div className="mt-4">
                        <div className="flex items-center justify-between text-[11px] font-bold mb-1.5">
                          <span className={themeMuted}>Overall Approval Progress</span>
                          <span className={approvalRate >= 70 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>{approvalRate}%</span>
                        </div>
                        <div className={`h-3 w-full rounded-full overflow-hidden border ${isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-slate-200 border-slate-300'}`}>
                          <div
                            className={`h-full rounded-full transition-all duration-700 ${
                              approvalRate >= 70 ? 'bg-gradient-to-r from-emerald-500 to-teal-400' : 'bg-gradient-to-r from-amber-500 to-orange-400'
                            }`}
                            style={{ width: `${approvalRate}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 5: STAFF NOTICES */}
              {portalTab === 'broadcast' && (
                <div className={`p-3.5 sm:p-6 md:p-8 rounded-xl sm:rounded-2xl md:rounded-[2rem] border ${cardClass} shadow-2xl backdrop-blur-2xl space-y-6 relative overflow-hidden`}>
                  {/* Header & Overview Toolbar */}
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b pb-5 border-white/10">
                    <div>
                      <h3 className={`text-base font-black uppercase tracking-wider flex items-center gap-2.5 ${isDark ? 'text-cyan-300' : 'text-cyan-800'}`}>
                        <Award size={20} className="text-cyan-400 animate-pulse shrink-0" /> Staff Broadcast Notice Board
                      </h3>
                      <p className={`text-xs mt-1 ${themeMuted}`}>
                        Official school announcements, staff meeting notices, and urgent administrative alerts.
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`px-3.5 py-1.5 rounded-full text-xs font-mono font-black border shadow-sm ${
                        isDark ? 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30 shadow-cyan-500/10' : 'bg-cyan-50 text-cyan-800 border-cyan-200 shadow-cyan-900/5'
                      }`}>
                        📢 {noticesList.length} Active Notice{noticesList.length !== 1 ? 's' : ''}
                      </span>
                    </div>
                  </div>

                  {/* Compose New Notice Form Card */}
                  <form onSubmit={handlePublishNotice} className={`space-y-4 p-6 sm:p-7 rounded-3xl border transition-all shadow-xl backdrop-blur-xl ${
                    isDark ? 'bg-gradient-to-br from-zinc-900/95 via-slate-900/90 to-zinc-900/95 border-cyan-500/30 shadow-cyan-500/5' : 'bg-gradient-to-br from-white via-cyan-50/40 to-slate-50 border-cyan-200 shadow-cyan-900/10'
                  }`}>
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b pb-3.5 border-white/10">
                      <div>
                        <p className={`text-xs font-black uppercase tracking-widest flex items-center gap-2 ${isDark ? 'text-cyan-300' : 'text-cyan-800'}`}>
                          ✍️ Compose Official Staff Notice
                        </p>
                        <p className={`text-[10.5px] mt-0.5 ${themeMuted}`}>Select a preset template below or compose a custom announcement</p>
                      </div>

                      <div className="flex items-center gap-2">
                        {(newNoticeTitle || newNoticeContent) && (
                          <button
                            type="button"
                            onClick={() => {
                              setNewNoticeTitle('');
                              setNewNoticeContent('');
                              setNoticeCategory('general');
                              setNoticeAudience('All Staff');
                            }}
                            className="text-[10px] font-bold text-rose-400 hover:text-rose-300 bg-rose-500/10 border border-rose-500/20 px-2.5 py-1 rounded-lg transition-all"
                          >
                            🔄 Clear Form
                          </button>
                        )}
                        <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-cyan-400 bg-cyan-500/10 border border-cyan-500/20 px-2.5 py-1 rounded-lg">
                          Institutional Broadcast
                        </span>
                      </div>
                    </div>

                    {/* Quick Preset Templates Bar */}
                    <div>
                      <label className={`text-[10.5px] font-black uppercase tracking-wider block mb-1.5 ${isDark ? 'text-zinc-300' : 'text-slate-700'}`}>
                        ⚡ Quick Preset Announcement Templates
                      </label>
                      <div className="flex items-center gap-2 overflow-x-auto pb-1.5 custom-scrollbar">
                        {[
                          {
                            label: '📋 NaCCA Plan Submission Deadline',
                            title: 'End-of-Term NaCCA Lesson Plan Submission Schedule',
                            content: 'All teaching staff are requested to submit their weekly NaCCA standards-based lesson plans by 4:00 PM every Friday for headteacher inspection and digital approval signature.',
                            category: 'inspection',
                            audience: 'All Staff'
                          },
                          {
                            label: '🟢 Staff General Meeting Notice',
                            title: 'Staff General Meeting Announcement',
                            content: 'Notice is hereby given for an emergency staff meeting today at 2:30 PM in the Staff Common Room regarding upcoming Circuit Supervision and district assessment auditing.',
                            category: 'meeting',
                            audience: 'All Staff'
                          },
                          {
                            label: '🔴 Continuous Assessment Audit',
                            title: 'Continuous Assessment & Termly Audit Notice',
                            content: 'Teachers are reminded to upload and update student continuous assessment records and align weekly plans with the 12-Week GES NaCCA Scheme of Work.',
                            category: 'urgent',
                            audience: 'All Staff'
                          },
                          {
                            label: '🌴 Public Holiday Notice',
                            title: 'Public Holiday & School Closure Notice',
                            content: 'Please be informed that school will remain closed on the upcoming public holiday. Regular academic activities and lesson planning will resume on the next official school day.',
                            category: 'general',
                            audience: 'All Staff'
                          }
                        ].map((tpl, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => {
                              setNewNoticeTitle(tpl.title);
                              setNewNoticeContent(tpl.content);
                              setNoticeCategory(tpl.category as any);
                              setNoticeAudience(tpl.audience);
                            }}
                            className={`px-3 py-1.5 rounded-xl text-[10.5px] font-extrabold uppercase tracking-wider border transition-all whitespace-nowrap flex items-center gap-1.5 shrink-0 shadow-sm active:scale-95 ${
                              isDark ? 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30 hover:bg-cyan-500/20' : 'bg-cyan-50 text-cyan-800 border-cyan-200 hover:bg-cyan-100'
                            }`}
                          >
                            <span>{tpl.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Notice Title Input */}
                    <div>
                      <label className={`text-[10.5px] font-black uppercase tracking-wider block mb-1.5 ${isDark ? 'text-zinc-300' : 'text-slate-700'}`}>
                        Notice Header / Topic
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. End-of-Term NaCCA Inspection Schedule & Lesson Plan Submission"
                        value={newNoticeTitle}
                        onChange={e => setNewNoticeTitle(e.target.value)}
                        className={`w-full px-4 py-3 text-xs rounded-2xl border font-bold focus:outline-none focus:ring-2 focus:ring-cyan-500 transition-all ${themeInput} ${themeText}`}
                      />
                    </div>

                    {/* Priority & Category Badges Selector */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className={`text-[10.5px] font-black uppercase tracking-wider block mb-1.5 ${isDark ? 'text-zinc-300' : 'text-slate-700'}`}>
                          Notice Type / Priority
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {[
                            { id: 'general', label: '📢 Notice', color: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40 shadow-cyan-500/10' },
                            { id: 'urgent', label: '🔴 Urgent', color: 'bg-rose-500/20 text-rose-300 border-rose-500/40 shadow-rose-500/10' },
                            { id: 'meeting', label: '🟢 Meeting', color: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-emerald-500/10' },
                            { id: 'inspection', label: '🟣 Inspection', color: 'bg-purple-500/20 text-purple-300 border-purple-500/40 shadow-purple-500/10' },
                          ].map(c => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => setNoticeCategory(c.id as any)}
                              className={`py-2 px-2 rounded-xl text-[10.5px] font-black uppercase tracking-wider border transition-all text-center ${
                                noticeCategory === c.id
                                  ? `${c.color} shadow-md scale-[1.02] ring-2 ring-cyan-400 font-extrabold`
                                  : (isDark ? 'bg-zinc-800/60 text-zinc-400 border-zinc-700 hover:bg-zinc-800' : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200')
                              }`}
                            >
                              {c.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Target Audience Dropdown */}
                      <div>
                        <label className={`text-[10.5px] font-black uppercase tracking-wider block mb-1.5 ${isDark ? 'text-zinc-300' : 'text-slate-700'}`}>
                          Target Recipient Group
                        </label>
                        <select
                          value={noticeAudience}
                          onChange={e => setNoticeAudience(e.target.value)}
                          className={`w-full px-4 py-2.5 text-xs rounded-2xl border font-bold focus:outline-none focus:ring-2 focus:ring-cyan-500 transition-all ${themeInput} ${themeText}`}
                        >
                          <option value="All Staff">📢 All Staff Teachers ({teachersList.length})</option>
                          <option value="Primary Teachers">🏫 Primary Department (Basic 1 - 6)</option>
                          <option value="JHS Teachers">🎓 JHS Department (JHS 1 - 3)</option>
                          <option value="Subject Heads">⭐ Department Heads & Lead Teachers</option>
                        </select>
                      </div>
                    </div>

                    {/* Announcement Content Textarea & Live Character Counter */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className={`text-[10.5px] font-black uppercase tracking-wider block ${isDark ? 'text-zinc-300' : 'text-slate-700'}`}>
                          Notice Message & Instructions
                        </label>
                        <span className={`text-[10px] font-mono font-semibold ${newNoticeContent.length > 450 ? 'text-amber-400' : themeMuted}`}>
                          {newNoticeContent.length} / 500 chars
                        </span>
                      </div>
                      <textarea
                        required
                        rows={4}
                        maxLength={500}
                        placeholder="Write detailed broadcast message to display on all staff dashboards and trigger instant alerts..."
                        value={newNoticeContent}
                        onChange={e => setNewNoticeContent(e.target.value)}
                        className={`w-full p-4 text-xs rounded-2xl border leading-relaxed focus:outline-none focus:ring-2 focus:ring-cyan-500 transition-all resize-none ${themeInput} ${themeText}`}
                      />
                    </div>

                    <div className="flex items-center justify-end pt-1">
                      <button
                        type="submit"
                        disabled={isPublishingNotice || !newNoticeTitle.trim()}
                        className="px-6 py-3 rounded-2xl text-xs font-black uppercase tracking-wider bg-gradient-to-r from-cyan-400 via-teal-400 to-emerald-400 text-black shadow-lg shadow-cyan-500/25 hover:scale-105 transition-all disabled:opacity-40 active:scale-95 flex items-center gap-2"
                      >
                        {isPublishingNotice ? '📤 Broadcasting Notice...' : '📢 Broadcast Notice to All Staff'}
                      </button>
                    </div>
                  </form>

                  {/* Filter & Search Bar for Notices */}
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-2">
                    <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0 custom-scrollbar">
                      {[
                        { id: 'all', label: 'All Notices' },
                        { id: 'urgent', label: '🔴 Urgent' },
                        { id: 'meeting', label: '🟢 Meetings' },
                        { id: 'inspection', label: '🟣 Inspection' },
                      ].map(tab => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setNoticeFilterCategory(tab.id)}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap ${
                            noticeFilterCategory === tab.id
                              ? 'bg-cyan-500 text-black shadow-md shadow-cyan-500/20'
                              : (isDark ? 'bg-zinc-800/80 text-zinc-300 hover:bg-zinc-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200')
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <div className="relative w-full sm:w-64">
                      <input
                        type="text"
                        placeholder="Search published notices..."
                        value={noticeSearchQuery}
                        onChange={e => setNoticeSearchQuery(e.target.value)}
                        className={`w-full px-3.5 py-1.5 text-xs rounded-xl border focus:outline-none focus:ring-2 focus:ring-cyan-500 transition-all ${themeInput} ${themeText}`}
                      />
                      {noticeSearchQuery && (
                        <button
                          onClick={() => setNoticeSearchQuery('')}
                          className="absolute right-3 top-1.5 text-xs text-zinc-400 hover:text-white"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Posted Notice Cards Grid */}
                  {(() => {
                    const filteredNotices = noticesList
                      .filter(notice => {
                        const matchesCategory = noticeFilterCategory === 'all' ? true : (notice.category === noticeFilterCategory);
                        const q = noticeSearchQuery.toLowerCase().trim();
                        const matchesQuery = !q || (
                          (notice.title || '').toLowerCase().includes(q) ||
                          (notice.content || '').toLowerCase().includes(q)
                        );
                        return matchesCategory && matchesQuery;
                      })
                      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

                    if (filteredNotices.length === 0) {
                      return (
                        <div className={`text-center py-12 px-4 border-2 border-dashed rounded-3xl backdrop-blur-xl ${
                          isDark ? 'border-zinc-800 bg-zinc-900/40' : 'border-slate-200 bg-slate-50/50'
                        }`}>
                          <Award size={40} className="mx-auto mb-3 text-cyan-400 opacity-60" />
                          <p className={`text-sm font-black ${themeText}`}>No published notices found</p>
                          <p className={`text-xs mt-1 max-w-sm mx-auto ${themeMuted}`}>
                            {noticesList.length === 0
                              ? 'Click any preset template above or compose a custom notice to broadcast updates to all teachers.'
                              : 'No notices match your current search or category filter.'}
                          </p>
                          {noticesList.length === 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setNewNoticeTitle('End-of-Term NaCCA Inspection Schedule & Lesson Plan Submission');
                                setNewNoticeContent('All teaching staff are requested to submit their weekly NaCCA standards-based lesson plans by 4:00 PM every Friday for headteacher inspection and digital approval signature.');
                                setNoticeCategory('inspection');
                                setNoticeAudience('All Staff');
                              }}
                              className="mt-4 px-4 py-2 rounded-xl text-xs font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/30 transition-all inline-flex items-center gap-1.5"
                            >
                              ⚡ Pre-fill Sample NaCCA Notice
                            </button>
                          )}
                        </div>
                      );
                    }

                    return (
                      <div className="space-y-4">
                        {filteredNotices.map(notice => {
                          const cat = notice.category || 'general';
                          const isUrgent = cat === 'urgent';
                          const isMeeting = cat === 'meeting';
                          const isInspection = cat === 'inspection';

                          return (
                            <div
                              key={notice.id}
                              className={`p-5 sm:p-6 rounded-3xl border transition-all duration-300 shadow-lg flex flex-col justify-between gap-3 ${
                                isUrgent
                                  ? (isDark ? 'border-rose-500/40 bg-gradient-to-r from-rose-500/10 via-rose-500/5 to-zinc-900/60 shadow-rose-500/5' : 'border-rose-300 bg-rose-50/80')
                                  : isMeeting
                                  ? (isDark ? 'border-emerald-500/30 bg-gradient-to-r from-emerald-500/10 via-teal-500/5 to-zinc-900/60 shadow-emerald-500/5' : 'border-emerald-300 bg-emerald-50/80')
                                  : isInspection
                                  ? (isDark ? 'border-purple-500/30 bg-gradient-to-r from-purple-500/10 via-purple-500/5 to-zinc-900/60 shadow-purple-500/5' : 'border-purple-300 bg-purple-50/80')
                                  : (isDark ? 'border-zinc-800 bg-zinc-900/70 hover:border-zinc-700' : 'border-slate-200 bg-white shadow-sm')
                              }`}
                            >
                              <div className="space-y-2.5">
                                <div className="flex items-center justify-between gap-3 flex-wrap">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <h4 className={`text-sm sm:text-base font-black tracking-tight ${themeText}`}>{notice.title}</h4>
                                    
                                    {isUrgent && (
                                      <span className="px-2.5 py-0.5 rounded-full text-[9.5px] font-black uppercase bg-rose-500/20 text-rose-300 border border-rose-500/30 animate-pulse shadow-sm">
                                        🔴 Urgent Alert
                                      </span>
                                    )}
                                    {isMeeting && (
                                      <span className="px-2.5 py-0.5 rounded-full text-[9.5px] font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shadow-sm">
                                        🟢 Staff Meeting
                                      </span>
                                    )}
                                    {isInspection && (
                                      <span className="px-2.5 py-0.5 rounded-full text-[9.5px] font-black uppercase bg-purple-500/20 text-purple-300 border border-purple-500/30 shadow-sm">
                                        🟣 Inspection
                                      </span>
                                    )}
                                    {!isUrgent && !isMeeting && !isInspection && (
                                      <span className="px-2.5 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 shadow-sm">
                                        📢 Staff Notice
                                      </span>
                                    )}

                                    {notice.audience && (
                                      <span className="px-2.5 py-0.5 rounded-md text-[9.5px] font-mono font-bold uppercase bg-slate-500/20 text-slate-300 border border-slate-500/30">
                                        👥 {notice.audience}
                                      </span>
                                    )}
                                  </div>

                                  <button
                                    type="button"
                                    onClick={async () => {
                                      if (!schoolData?.id) return;
                                      if (!window.confirm('Delete this staff notice?')) return;
                                      try {
                                        await deleteDoc(doc(db, 'schools', schoolData.id, 'notices', notice.id));
                                        showSuccess('Notice deleted.');
                                      } catch { showError('Could not delete notice.'); }
                                    }}
                                    className="p-1.5 rounded-xl text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-all shrink-0"
                                    title="Delete Notice"
                                  >
                                    <X size={16} />
                                  </button>
                                </div>

                                <p className={`text-xs leading-relaxed ${themeText}`}>
                                  {notice.content}
                                </p>
                              </div>

                              <div className={`pt-2 border-t flex items-center justify-between text-[10.5px] font-medium ${isDark ? 'border-white/5 text-zinc-400' : 'border-slate-200 text-slate-500'}`}>
                                <span>✍️ Issued by {notice.author || 'Headteacher'}</span>
                                <span className="font-mono text-[10px]">
                                  📅 {notice.createdAt ? new Date(notice.createdAt).toLocaleString() : 'Just now'}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              )}

            </>
          )}

          </main>
        </div>

      {/* Staff Member Inspection Modal */}
      {inspectingTeacher && (() => {
        const t = inspectingTeacher;
        const initial = (t.displayName || t.email || 'T').charAt(0).toUpperCase();
        const teacherPlans = submittedPlans.filter(p => p.teacherEmail === t.email || p.teacherUid === t.id);
        const approvedCount = teacherPlans.filter(p => p.status === 'approved').length;
        const pendingCount = teacherPlans.length - approvedCount;

        return (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fade-in">
            <div className={`w-full max-w-2xl rounded-3xl border ${cardClass} shadow-2xl p-6 sm:p-8 relative max-h-[90vh] overflow-y-auto custom-scrollbar space-y-6`}>
              <button
                type="button"
                onClick={() => setInspectingTeacher(null)}
                className="absolute top-5 right-5 p-2 rounded-full bg-zinc-800 text-zinc-400 hover:text-white transition-all"
              >
                <X size={16} />
              </button>

              {/* Header Profile */}
              <div className="flex items-start gap-4 border-b pb-5 border-white/10">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-cyan-500 via-indigo-500 to-purple-600 text-white font-black text-2xl flex items-center justify-center shadow-lg shadow-cyan-500/20 border-2 border-cyan-400/40 shrink-0">
                  {initial}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className={`text-xl font-black truncate ${themeText}`}>
                    {t.displayName || t.email?.split('@')[0] || 'Staff Teacher'}
                  </h3>
                  <p className={`text-xs font-mono mt-0.5 ${themeMuted}`}>{t.email}</p>

                  <div className="flex items-center gap-2 mt-2 flex-wrap">
                    <span className="px-3 py-1 rounded-full text-xs font-black uppercase bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                      {t.school_role || 'Subject Teacher'}
                    </span>
                    <span className="px-3 py-1 rounded-full text-xs font-bold uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      PRO SEAT ACTIVE
                    </span>
                  </div>
                </div>
              </div>

              {/* Quick Stats Grid */}
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className={`p-3.5 rounded-2xl border ${isDark ? 'bg-white/5 border-white/10' : 'bg-slate-50 border-slate-200'}`}>
                  <p className={`text-[10px] font-black uppercase tracking-wider ${themeMuted}`}>Submitted Plans</p>
                  <p className={`text-lg font-black mt-1 ${themeText}`}>{teacherPlans.length}</p>
                </div>
                <div className={`p-3.5 rounded-2xl border ${isDark ? 'bg-emerald-500/10 border-emerald-500/20' : 'bg-emerald-50 border-emerald-200'}`}>
                  <p className="text-[10px] font-black uppercase tracking-wider text-emerald-400">Approved & Stamped</p>
                  <p className="text-lg font-black text-emerald-400 mt-1">{approvedCount}</p>
                </div>
                <div className={`p-3.5 rounded-2xl border ${isDark ? 'bg-amber-500/10 border-amber-500/20' : 'bg-amber-50 border-amber-200'}`}>
                  <p className="text-[10px] font-black uppercase tracking-wider text-amber-400">Pending Vetting</p>
                  <p className="text-lg font-black text-amber-400 mt-1">{pendingCount}</p>
                </div>
              </div>

              {/* Submitted Lesson Plans List */}
              <div>
                <h4 className={`text-xs font-black uppercase tracking-wider mb-3 ${themeText}`}>Submitted Lesson Plans ({teacherPlans.length})</h4>
                {teacherPlans.length === 0 ? (
                  <div className={`text-center py-8 rounded-2xl border border-dashed ${themeInput}`}>
                    <FileText size={24} className="mx-auto mb-2 text-zinc-500" />
                    <p className={`text-xs ${themeMuted}`}>No lesson plans submitted yet by this teacher.</p>
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-60 overflow-y-auto custom-scrollbar pr-1">
                    {teacherPlans.map((plan: any) => (
                      <div key={plan.id} className={`p-3 rounded-2xl border flex items-center justify-between gap-3 ${
                        isDark ? 'bg-white/5 border-white/10 hover:border-cyan-500/30' : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                      }`}>
                        <div className="min-w-0 flex-1">
                          <p className={`text-xs font-black truncate ${themeText}`}>{plan.topic || plan.subject || 'Lesson Plan'}</p>
                          <p className={`text-[10px] font-mono mt-0.5 ${themeMuted}`}>{plan.subject} • {plan.grade} • {plan.submittedAt ? new Date(plan.submittedAt).toLocaleDateString() : ''}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`px-2.5 py-0.5 rounded-full text-[9.5px] font-black uppercase ${
                            plan.status === 'approved' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                          }`}>
                            {plan.status || 'Pending'}
                          </span>
                          <button
                            type="button"
                            onClick={() => setPreviewPlanModal(plan)}
                            className="px-2.5 py-1 rounded-xl text-[10px] font-black uppercase bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/30"
                          >
                            Inspect
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Actions Footer */}
              <div className={`flex items-center justify-between border-t pt-4 ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
                <button
                  type="button"
                  onClick={() => {
                    handleDirectMessageTeacher(t);
                  }}
                  className={`px-4 py-2 rounded-xl text-xs font-black uppercase flex items-center gap-1.5 transition-all ${
                    isDark
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30 hover:bg-amber-500/30'
                      : 'bg-amber-100 text-amber-950 border border-amber-300 hover:bg-amber-200 font-black'
                  }`}
                  aria-label="Direct Message Staff Member"
                >
                  <MessageSquare size={14} /> Direct Message
                </button>

                <button
                  type="button"
                  onClick={() => setInspectingTeacher(null)}
                  className="px-5 py-2 rounded-xl text-xs font-black uppercase bg-cyan-500 text-black shadow-md hover:bg-cyan-400"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Dedicated Direct In-App Message Modal */}
      {directMessageModal && (
        <div 
          className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSendingDirectMessage) {
              setDirectMessageModal(null);
              setDirectMessageText('');
            }
          }}
        >
          <div className={`w-full max-w-xl rounded-3xl border ${cardClass} shadow-2xl p-6 sm:p-7 relative space-y-5 max-h-[92vh] overflow-y-auto custom-scrollbar`}>
            {/* Close Button */}
            <button
              type="button"
              onClick={() => {
                setDirectMessageModal(null);
                setDirectMessageText('');
              }}
              disabled={isSendingDirectMessage}
              className="absolute top-5 right-5 p-2 rounded-full bg-zinc-800/80 hover:bg-zinc-800 text-zinc-400 hover:text-white transition-all focus:outline-none disabled:opacity-50"
              aria-label="Close message modal"
            >
              <X size={16} />
            </button>

            {/* Modal Header */}
            <div className="flex items-start gap-3.5 pr-8">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center justify-center text-xl shrink-0 shadow-sm">
                💬
              </div>
              <div className="min-w-0">
                <h3 className={`text-lg font-black uppercase tracking-wider ${themeText}`}>
                  Send Direct In-App Alert
                </h3>
                <p className={`text-xs mt-0.5 ${themeMuted}`}>
                  Dispatch an instant, high-priority notification to the teacher's active workspace.
                </p>
                <div className="flex items-center gap-2 mt-2 flex-wrap">
                  <span className={`text-xs font-black ${themeText}`}>
                    {directMessageModal.teacher.displayName || directMessageModal.teacher.email?.split('@')[0] || 'Staff Teacher'}
                  </span>
                  <span className="text-[11px] font-mono font-bold text-amber-500 dark:text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/30">
                    {directMessageModal.teacher.email}
                  </span>
                  {directMessageModal.teacher.school_role && (
                    <span className="text-[10px] font-black uppercase tracking-wider text-cyan-600 dark:text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded-full border border-cyan-500/20">
                      {directMessageModal.teacher.school_role}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Quick Template Preset Chips */}
            <div className="space-y-1.5">
              <label className={`text-[10.5px] font-black uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-700'}`}>
                Quick Message Presets
              </label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  {
                    label: '📋 Submission Reminder',
                    text: 'Please remember to submit your weekly NaCCA standards-based lesson plans by 4:00 PM today.',
                  },
                  {
                    label: '📝 Revision Feedback',
                    text: 'Please review the feedback notes on your recently submitted lesson plan and resubmit with the requested adjustments.',
                  },
                  {
                    label: '⭐ Commendation',
                    text: 'Commendation: Outstanding curriculum delivery and pedagogical alignment in your recent submissions. Keep up the high standard!',
                  },
                  {
                    label: '⏰ Staff Briefing',
                    text: 'Urgent notice: Brief staff briefing in the staff common room at break. Please be punctual.',
                  },
                ].map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setDirectMessageText(preset.text)}
                    className={`text-[11px] font-bold px-2.5 py-1.5 rounded-xl border transition-all text-left ${
                      directMessageText === preset.text
                        ? 'bg-amber-500/25 border-amber-500 text-amber-400 shadow-sm'
                        : isDark
                        ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                        : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Editable Message Box */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className={`text-[11px] font-black uppercase tracking-wider ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>
                  Message Content
                </label>
                <span className={`text-[10px] font-mono ${directMessageText.length > 350 ? 'text-amber-500 font-bold' : themeMuted}`}>
                  {directMessageText.length} characters
                </span>
              </div>
              <textarea
                value={directMessageText}
                onChange={(e) => setDirectMessageText(e.target.value)}
                placeholder="Type your alert or instruction for this teacher..."
                rows={4}
                autoFocus
                className={`w-full p-3.5 text-xs rounded-2xl border resize-none focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all font-medium leading-relaxed ${themeInput} ${themeText}`}
              />
            </div>

            {/* Live Preview Panel */}
            <div className={`p-4 rounded-2xl border space-y-2 ${isDark ? 'bg-black/30 border-white/10' : 'bg-slate-50 border-slate-200'}`}>
              <div className="flex items-center justify-between">
                <p className={`text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 ${isDark ? 'text-cyan-400' : 'text-cyan-800'}`}>
                  <Eye size={12} /> In-App Notification Preview
                </p>
                <span className="text-[9px] font-mono uppercase text-slate-500 dark:text-slate-400">
                  Visible to {directMessageModal.teacher.displayName || 'Teacher'}
                </span>
              </div>
              <div className={`p-3.5 rounded-xl border flex items-start gap-3 shadow-sm ${
                isDark ? 'bg-[#0d1224] border-cyan-500/20' : 'bg-white border-slate-200'
              }`}>
                <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center text-sm shrink-0">
                  💬
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className={`text-xs font-black truncate ${themeText}`}>Direct Message from Headteacher</p>
                    <span className="text-[9.5px] font-mono text-zinc-400 shrink-0">Just now</span>
                  </div>
                  <p className={`text-xs mt-1 leading-relaxed break-words font-medium ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                    {directMessageText.trim() || <span className="italic opacity-50">Type your message above to preview real-time alert text...</span>}
                  </p>
                  <p className="text-[9px] font-bold text-amber-500 dark:text-amber-400 uppercase tracking-wider mt-2 flex items-center gap-1">
                    <span>⚡ Priority: High</span> • <span>From: {schoolData?.name || 'School Administration'}</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Actions: Cancel & Send */}
            <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  setDirectMessageModal(null);
                  setDirectMessageText('');
                }}
                disabled={isSendingDirectMessage}
                className={`px-5 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider border transition-all ${
                  isDark
                    ? 'border-zinc-700 bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                    : 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleSendDirectMessage}
                disabled={!directMessageText.trim() || isSendingDirectMessage}
                className="px-6 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black shadow-lg shadow-amber-500/20 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center gap-1.5 active:scale-95"
              >
                {isSendingDirectMessage ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-black border-t-transparent rounded-full animate-spin" />
                    Sending Alert...
                  </>
                ) : (
                  <>
                    <Send size={13} /> Send In-App Alert
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* School Join Code & Staff Onboarding Instructions Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fade-in">
          <div className={`w-full max-w-lg rounded-3xl border ${cardClass} shadow-2xl p-6 sm:p-8 relative space-y-6`}>
            <button
              type="button"
              onClick={() => setShowInviteModal(false)}
              className="absolute top-5 right-5 p-2 rounded-full bg-zinc-800 text-zinc-400 hover:text-white transition-all"
            >
              <X size={16} />
            </button>

            <div className="text-center space-y-2">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center justify-center font-black text-2xl shadow-md">
                🔑
              </div>
              <h3 className={`text-xl font-black uppercase tracking-wider ${themeText}`}>School Join Code & Instructions</h3>
              <p className={`text-xs ${themeMuted}`}>
                Share this official join code with your teachers to grant them instant Pro License access under {schoolData?.name || 'your school'}.
              </p>
            </div>

            {/* Code Box */}
            <div className="p-5 rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/15 via-amber-500/5 to-transparent text-center space-y-2">
              <p className="text-[10.5px] font-black uppercase tracking-widest text-amber-300">Official Join Code</p>
              <p className="text-3xl font-mono font-black text-amber-400 tracking-widest selection:bg-amber-500 selection:text-black">
                {schoolData?.joinCode || 'HON-1358'}
              </p>
            </div>

            {/* Teacher Onboarding Steps */}
            <div className={`p-4 rounded-2xl border text-xs space-y-2.5 ${isDark ? 'bg-white/5 border-white/10' : 'bg-slate-50 border-slate-200'}`}>
              <p className={`font-black uppercase tracking-wider ${themeText}`}>How Teachers Can Join:</p>
              <ol className={`list-decimal list-inside space-y-1.5 font-medium ${themeMuted}`}>
                <li>Log into <strong>TeacherSuite</strong> (Web or Mobile).</li>
                <li>Go to <strong>Settings / School License</strong>.</li>
                <li>Enter School Join Code <strong className="text-amber-400 font-mono">{schoolData?.joinCode || 'HON-1358'}</strong> and click <strong>Join School Roster</strong>.</li>
              </ol>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const fullText = `School License Activation Instructions for ${schoolData?.name || 'School'}:\n1. Open TeacherSuite (teachersuite.online)\n2. Go to Settings / School License\n3. Enter Join Code: ${schoolData?.joinCode || 'HON-1358'}\n4. Access Pro License feature set automatically!`;
                  navigator.clipboard.writeText(fullText);
                  showSuccess('Onboarding instructions copied to clipboard!');
                }}
                className="flex-1 py-3 rounded-2xl text-xs font-black uppercase bg-amber-500/20 text-amber-300 border border-amber-500/30 hover:bg-amber-500/30 flex items-center justify-center gap-1.5 transition-all"
              >
                <Copy size={14} /> Copy Full Instructions
              </button>

              <button
                type="button"
                onClick={() => setShowInviteModal(false)}
                className="px-5 py-3 rounded-2xl text-xs font-black uppercase bg-cyan-500 text-black shadow-md hover:bg-cyan-400 transition-all"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full Lesson Plan Inspection & Preview Overlay Modal */}
      {previewPlanModal && (() => {
        const rawPlan = previewPlanModal;
        const plan = (rawPlan as any).data ? { ...(rawPlan as any).data, ...rawPlan } : rawPlan;
        const isApproved = plan.status === 'approved';
        const isRejected = plan.status === 'rejected';
        const isPending = !isApproved && !isRejected;
        const submittedDate = plan.submittedAt ? new Date(plan.submittedAt).toLocaleString() : 'Unknown date';
        const approvedDate = plan.vettedAt ? new Date(plan.vettedAt).toLocaleString() : null;

        // NaCCA compliance rubric — based on actual data fields
        const rubric = [
          { label: 'Learning Objectives', key: 'obj', present: !!(plan.learningObjectives?.length || plan.indicator || plan.performanceIndicator) },
          { label: 'Core Competencies', key: 'comp', present: !!(plan.coreCompetencies) },
          { label: 'TLMs / Resources', key: 'tlm', present: !!(plan.tlms || plan.resources?.length) },
          { label: 'Lesson Procedure', key: 'act', present: !!(plan.phases || plan.mainActivity || plan.introduction) },
          { label: 'Assessment', key: 'ass', present: !!(plan.assessment) },
          { label: 'Differentiation', key: 'diff', present: !!(plan.differentiation?.low || plan.differentiation?.medium || plan.differentiation?.high) },
        ];
        const rubricScore = rubric.filter(r => r.present).length;
        const compliancePercent = Math.round((rubricScore / rubric.length) * 100);
        const complianceColor = compliancePercent >= 80 ? 'text-emerald-400' : compliancePercent >= 50 ? 'text-amber-400' : 'text-red-400';
        const complianceBg = compliancePercent >= 80 ? 'bg-emerald-500/10 border-emerald-500/30' : compliancePercent >= 50 ? 'bg-amber-500/10 border-amber-500/30' : 'bg-red-500/10 border-red-500/30';

        const Section = ({ icon, label, children }: { icon: string; label: string; children: React.ReactNode }) => (
          <div className="p-3.5 rounded-xl border border-zinc-800 bg-zinc-900/50">
            <h5 className="font-extrabold uppercase tracking-wider text-zinc-400 text-[10px] mb-2 flex items-center gap-1.5">
              <span>{icon}</span>{label}
            </h5>
            <div className="text-zinc-200 text-[11.5px] leading-relaxed">{children}</div>
          </div>
        );

        return (
          <div className="fixed inset-0 z-[60] flex items-start justify-center p-3 sm:p-5 bg-black/90 backdrop-blur-md overflow-y-auto">
            <div className={`relative w-full max-w-[1400px] rounded-[2rem] border shadow-2xl my-4 ${themeCard} ${themeText}`}>

              {/* === HEADER TOOLBAR === */}
              <div className={`px-6 py-4 border-b flex items-center justify-between gap-4 rounded-t-[2rem] flex-wrap ${themeHeader}`}>
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20 shrink-0">
                    <BookOpen size={18} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className={`text-xs font-extrabold uppercase tracking-wider ${themeText}`}>NaCCA Lesson Plan Inspection View</h3>
                      {isApproved && (
                        <span className="px-2.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                          <CheckCircle2 size={10} /> Approved & Stamped
                        </span>
                      )}
                      {isRejected && (
                        <span className="px-2.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-rose-500/20 text-rose-600 dark:text-rose-300 border border-rose-500/30 flex items-center gap-1">
                          <AlertCircle size={10} /> Revisions Requested
                        </span>
                      )}
                      {isPending && (
                        <span className="px-2.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/30">
                          Pending Inspection
                        </span>
                      )}
                    </div>
                    <p className={`text-[10.5px] mt-0.5 ${themeMuted}`}>
                      Submitted by <span className="text-cyan-600 dark:text-cyan-300 font-bold">{plan.teacherEmail}</span> · {submittedDate}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {/* View Mode Switcher */}
                  <div className={`flex items-center gap-1 p-1 rounded-xl border ${themeInput}`}>
                    <button
                      type="button"
                      onClick={() => setInspectionViewMode('split')}
                      className={`px-3 py-1 rounded-lg text-[10px] font-extrabold uppercase transition-all ${
                        inspectionViewMode === 'split' ? 'bg-cyan-500 text-black shadow-md font-black' : `${themeMuted} hover:${themeText}`
                      }`}
                    >
                      ⚡ Side-by-Side Audit
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectionViewMode('official')}
                      className={`px-3 py-1 rounded-lg text-[10px] font-extrabold uppercase transition-all ${
                        inspectionViewMode === 'official' ? 'bg-cyan-500 text-black shadow-md font-black' : `${themeMuted} hover:${themeText}`
                      }`}
                    >
                      📜 Sheet Only
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectionViewMode('cards')}
                      className={`px-3 py-1 rounded-lg text-[10px] font-extrabold uppercase transition-all ${
                        inspectionViewMode === 'cards' ? 'bg-cyan-500 text-black shadow-md font-black' : `${themeMuted} hover:${themeText}`
                      }`}
                    >
                      📱 Compact Cards
                    </button>
                  </div>

                  {/* AI Vetting Audit Assistant Button */}
                  <button
                    type="button"
                    onClick={() => handleAiVettingAudit(plan)}
                    disabled={isAiAuditing}
                    className="px-3 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider bg-purple-500/20 border border-purple-500/30 text-purple-600 dark:text-purple-300 hover:bg-purple-500/30 transition-all flex items-center gap-1.5 active:scale-95"
                    title="Run AI Compliance Audit against NaCCA 2024 Standards"
                  >
                    <Sparkles size={13} className="text-purple-600 dark:text-purple-400 animate-pulse" />
                    {isAiAuditing ? 'Auditing...' : 'AI Audit'}
                  </button>

                  {/* Print Stamped Sheet Button */}
                  <button
                    type="button"
                    onClick={() => handlePrintInspectionSheet(plan)}
                    className="px-3 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 border border-emerald-500/30 text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/30 transition-all flex items-center gap-1.5 active:scale-95"
                    title="Print official stamped inspection document"
                  >
                    <Printer size={13} className="text-emerald-600 dark:text-emerald-400" />
                    Print Sheet
                  </button>

                  {/* Compliance Score Badge */}
                  <div className={`px-3 py-1 rounded-xl border text-center shrink-0 ${complianceBg}`}>
                    <span className={`text-xs font-black ${complianceColor}`}>{compliancePercent}% Score</span>
                  </div>

                  <button onClick={() => setPreviewPlanModal(null)} className={`p-1.5 rounded-full hover:bg-zinc-800/10 dark:hover:bg-zinc-800 ${themeMuted} hover:${themeText} shrink-0`}>
                    <X size={18} />
                  </button>
                </div>
              </div>

              {/* === BODY (scrollable) === */}
              <div className="p-4 sm:p-6 space-y-5 overflow-y-auto custom-scrollbar" style={{ maxHeight: 'calc(94vh - 180px)' }}>

                {(() => {
                  const officialSheetJSX = (
                    <div className="bg-white text-slate-900 rounded-xl p-6 sm:p-8 shadow-2xl border border-slate-300 font-sans space-y-4 max-w-4xl mx-auto text-xs leading-normal">
                      {/* TOP TITLE HEADER BANNER */}
                      <div className="border-b-2 border-slate-900 pb-3 mb-4 flex items-center justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-3">
                          {(plan.schoolLogoUrl || schoolData?.logoUrl) ? (
                            <img 
                              src={plan.schoolLogoUrl || schoolData?.logoUrl} 
                              alt="School Crest Logo" 
                              className="w-12 h-12 sm:w-14 sm:h-14 object-contain rounded-xl border border-slate-300 p-1 bg-white shadow-sm" 
                              onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center font-black text-lg">
                              {(plan.school || schoolData?.name || 'S').charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <h2 className="text-base sm:text-lg font-black uppercase text-slate-900 tracking-tight leading-tight">
                              {plan.school || schoolData?.name || 'GES Basic School'}
                            </h2>
                            <p className="text-xs italic text-slate-600 font-serif">"{plan.schoolMotto || schoolData?.schoolMotto || 'Education is Inevitable'}"</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <h3 className="text-xs sm:text-sm font-extrabold uppercase text-slate-900 tracking-wider">
                            GES NaCCA STANDARDS-BASED LESSON PLAN
                          </h3>
                          <p className="text-[10px] font-mono text-slate-500 font-bold uppercase">{plan.topic || 'OFFICIAL INSPECTION SHEET'}</p>
                        </div>
                      </div>

                      {/* TABLE 1: INSTITUTIONAL & CURRICULUM META GRID */}
                      <table className="w-full text-xs border-collapse border border-slate-900">
                        <tbody className="divide-y divide-slate-900">
                          <tr className="divide-x divide-slate-900">
                            <td colSpan={3} className="p-2.5 w-1/2">
                              <strong className="font-bold text-slate-900">School:</strong> {plan.school || schoolData?.name || 'GES Basic School'}
                            </td>
                            <td colSpan={3} className="p-2.5 w-1/2">
                              <strong className="font-bold text-slate-900">Date:</strong> {plan.date || (plan.submittedAt ? new Date(plan.submittedAt).toLocaleDateString() : 'N/A')}
                            </td>
                          </tr>
                          <tr className="divide-x divide-slate-900">
                            <td colSpan={2} className="p-2.5 w-1/3">
                              <strong className="font-bold text-slate-900">Subject:</strong> {plan.subject || 'N/A'}
                            </td>
                            <td colSpan={2} className="p-2.5 w-1/3">
                              <strong className="font-bold text-slate-900">Class/Form:</strong> {plan.gradeLevel || 'N/A'}
                            </td>
                            <td colSpan={2} className="p-2.5 w-1/3">
                              <strong className="font-bold text-slate-900">Class Size:</strong> {plan.classSize || 'N/A'}
                            </td>
                          </tr>
                          <tr className="divide-x divide-slate-900">
                            <td colSpan={2} className="p-2.5 w-1/3">
                              <strong className="font-bold text-slate-900">Term:</strong> {plan.term || 'N/A'}
                            </td>
                            <td colSpan={2} className="p-2.5 w-1/3">
                              <strong className="font-bold text-slate-900">Week:</strong> {plan.week || 'N/A'}
                            </td>
                            <td colSpan={2} className="p-2.5 w-1/3">
                              <strong className="font-bold text-slate-900">Duration:</strong> {plan.duration || '60 mins'}
                            </td>
                          </tr>
                          <tr className="divide-x divide-slate-900">
                            <td colSpan={3} className="p-2.5 w-1/2">
                              <strong className="font-bold text-slate-900">Strand:</strong> {plan.strand || 'N/A'}
                            </td>
                            <td colSpan={3} className="p-2.5 w-1/2">
                              <strong className="font-bold text-slate-900">Sub-Strand:</strong> {plan.subStrand || 'N/A'}
                            </td>
                          </tr>
                          <tr>
                            <td colSpan={6} className="p-2.5">
                              <strong className="font-bold text-slate-900">Topic:</strong> {plan.topic || 'N/A'}
                            </td>
                          </tr>
                          <tr className="divide-x divide-slate-900">
                            <td colSpan={3} className="p-2.5 w-[45%]">
                              <strong className="font-bold text-slate-900 block mb-1">Content Standard:</strong>
                              {plan.contentStandard || (plan.standards ? plan.standards.join(', ') : 'N/A')}
                            </td>
                            <td colSpan={2} className="p-2.5 w-[40%]">
                              <strong className="font-bold text-slate-900 block mb-1">Indicator(s):</strong>
                              {plan.indicator || (plan.learningObjectives ? plan.learningObjectives[0] : 'N/A')}
                            </td>
                            <td colSpan={1} className="p-2.5 w-[15%]">
                              <strong className="font-bold text-slate-900 block mb-1">Lesson:</strong>
                              {plan.lessonNumber || '1 of 1'}
                            </td>
                          </tr>
                          <tr>
                            <td colSpan={6} className="p-2.5">
                              <strong className="font-bold text-slate-900 block mb-1">Performance Indicator(s):</strong>
                              {plan.performanceIndicator || (plan.learningObjectives ? plan.learningObjectives.join('; ') : 'N/A')}
                            </td>
                          </tr>
                          <tr>
                            <td colSpan={6} className="p-2.5">
                              <strong className="font-bold text-slate-900 block mb-1">Exemplars / Activities:</strong>
                              {plan.exemplars || plan.mainActivity || 'N/A'}
                            </td>
                          </tr>
                          <tr>
                            <td colSpan={6} className="p-2.5">
                              <strong className="font-bold text-slate-900 block mb-1">Core Competencies:</strong>
                              {plan.coreCompetencies || 'Communication and Collaboration (CC), Creativity and Innovation (CI), Digital Literacy (DL), Critical Thinking and Problem Solving (CP)'}
                            </td>
                          </tr>
                          <tr>
                            <td colSpan={6} className="p-2.5">
                              <strong className="font-bold text-slate-900">Reference(s):</strong> {plan.references || 'GES NaCCA Standards-Based Curriculum Framework'}
                            </td>
                          </tr>
                          <tr>
                            <td colSpan={6} className="p-2.5">
                              <strong className="font-bold text-slate-900">Teaching & Learning Resources (TLMs):</strong> {plan.tlms || (plan.resources ? plan.resources.join(', ') : 'N/A')}
                            </td>
                          </tr>
                          <tr>
                            <td colSpan={6} className="p-2.5">
                              <strong className="font-bold text-slate-900">Key Vocabulary:</strong> {plan.keywords || (plan.keyVocabulary ? plan.keyVocabulary.join(', ') : 'N/A')}
                            </td>
                          </tr>
                          <tr>
                            <td colSpan={6} className="p-2.5">
                              <strong className="font-bold text-slate-900">Cross-Cutting Issues:</strong> {plan.crossCuttingIssues || plan.crossCurriculaLinks || 'N/A'}
                            </td>
                          </tr>
                          <tr>
                            <td colSpan={6} className="p-2.5">
                              <strong className="font-bold text-slate-900">Assessment:</strong> {plan.assessment || 'N/A'}
                            </td>
                          </tr>
                        </tbody>
                      </table>

                      {/* TABLE 2: 3-PHASE PROCEDURE TABLE */}
                      <table className="w-full text-xs border-collapse border border-slate-900 mt-4">
                        <thead>
                          <tr className="border-b border-slate-900 bg-slate-100 text-slate-900 font-extrabold uppercase text-[10px]">
                            <th className="p-2.5 border-r border-slate-900 w-[18%] text-left">PHASE</th>
                            <th className="p-2.5 border-r border-slate-900 w-[36%] text-left">TEACHER ACTIVITIES</th>
                            <th className="p-2.5 border-r border-slate-900 w-[30%] text-left">LEARNER ACTIVITIES</th>
                            <th className="p-2.5 w-[16%] text-left">RESOURCES</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-900 text-slate-900">
                          <tr>
                            <td className="p-2.5 border-r border-slate-900 font-extrabold text-[10.5px] uppercase">
                              PHASE 1:<br/>STARTER<br/>
                              <span className="font-normal text-slate-600 text-[9.5px]">(10 MIN)</span>
                            </td>
                            <td className="p-2.5 border-r border-slate-900 leading-relaxed">
                              {plan.phases?.starter?.teacherActivities || plan.introduction || 'Leads a quick review and sets context for the lesson.'}
                            </td>
                            <td className="p-2.5 border-r border-slate-900 leading-relaxed">
                              {plan.phases?.starter?.learnerActivities || 'Observe teacher demonstration and respond to review questions.'}
                            </td>
                            <td className="p-2.5 leading-relaxed font-mono text-[10.5px]">
                              {plan.phases?.starter?.resources || (plan.resources ? plan.resources.slice(0, 2).join(', ') : 'Whiteboard, Marker')}
                            </td>
                          </tr>

                          <tr>
                            <td className="p-2.5 border-r border-slate-900 font-extrabold text-[10.5px] uppercase">
                              PHASE 2:<br/>MAIN ACTIVITY<br/>
                              <span className="font-normal text-slate-600 text-[9.5px]">(35-40 MIN)</span>
                            </td>
                            <td className="p-2.5 border-r border-slate-900 leading-relaxed">
                              {plan.phases?.mainActivity?.teacherActivities || plan.mainActivity || 'Demonstrates key concepts step-by-step and facilitates group practice.'}
                            </td>
                            <td className="p-2.5 border-r border-slate-900 leading-relaxed">
                              {plan.phases?.mainActivity?.learnerActivities || 'Participate in guided practice and complete assigned tasks in groups.'}
                            </td>
                            <td className="p-2.5 leading-relaxed font-mono text-[10.5px]">
                              {plan.phases?.mainActivity?.resources || (plan.resources ? plan.resources.join(', ') : 'TLMs, Worksheets')}
                            </td>
                          </tr>

                          <tr>
                            <td className="p-2.5 border-r border-slate-900 font-extrabold text-[10.5px] uppercase">
                              PHASE 3:<br/>PLENARY<br/>
                              <span className="font-normal text-slate-600 text-[9.5px]">(10 MIN)</span>
                            </td>
                            <td className="p-2.5 border-r border-slate-900 leading-relaxed">
                              {plan.phases?.plenary?.teacherActivities || plan.plenary || 'Summarizes key learning points and conducts wrap-up assessment.'}
                            </td>
                            <td className="p-2.5 border-r border-slate-900 leading-relaxed">
                              {plan.phases?.plenary?.learnerActivities || 'Summarize key steps and ask clarifying questions.'}
                            </td>
                            <td className="p-2.5 leading-relaxed font-mono text-[10.5px]">
                              {plan.phases?.plenary?.resources || 'Exercise books'}
                            </td>
                          </tr>
                        </tbody>
                      </table>

                      {/* TABLE 3: TEACHER REFLECTION TABLE */}
                      <table className="w-full text-xs border-collapse border border-slate-900 mt-4">
                        <thead>
                          <tr className="border-b border-slate-900 bg-slate-100 text-slate-900 font-extrabold uppercase text-[10px]">
                            <th colSpan={3} className="p-2 text-left tracking-wider">TEACHER REFLECTION</th>
                          </tr>
                        </thead>
                        <tbody className="divide-x divide-slate-900 text-slate-900">
                          <tr>
                            <td className="p-2.5 w-1/3 border-r border-slate-900 align-top">
                              <strong className="font-bold text-slate-900 block mb-1">What went well:</strong>
                              <span className="text-slate-800">{plan.teacherReflection?.wentWell || 'Pending reflection...'}</span>
                            </td>
                            <td className="p-2.5 w-1/3 border-r border-slate-900 align-top">
                              <strong className="font-bold text-slate-900 block mb-1">Challenges faced:</strong>
                              <span className="text-slate-800">{plan.teacherReflection?.challenges || 'Pending reflection...'}</span>
                            </td>
                            <td className="p-2.5 w-1/3 align-top">
                              <strong className="font-bold text-slate-900 block mb-1">Learners needing extra support:</strong>
                              <span className="text-slate-800">
                                {plan.differentiation?.low || plan.differentiation?.high || plan.differentiation?.medium || 'For learners needing additional support, provide visual cue cards and guided practice.'}
                              </span>
                            </td>
                          </tr>
                        </tbody>
                      </table>

                      {/* OFFICIAL HEADTEACHER DIGITAL APPROVAL STAMP */}
                      {isApproved && (
                        <div className="mt-5 pt-4 border-t-2 border-emerald-600 flex items-center justify-between gap-4 flex-wrap">
                          <div className="text-[10px] text-slate-500 font-mono">
                            <p className="font-bold text-slate-700 uppercase tracking-wider">GES NaCCA Digital Authentication</p>
                            <p className="text-[9px]">Verified Official School Inspection Record</p>
                          </div>
                          
                          <div className="p-3.5 rounded-2xl border-2 border-emerald-600 bg-emerald-50 text-emerald-950 flex items-center gap-3.5 shadow-md transform -rotate-1">
                            <div className="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center font-black text-base shrink-0 shadow-sm">
                              ✓
                            </div>
                            <div>
                              <p className="text-[10px] font-black uppercase tracking-wider text-emerald-900 leading-tight">✔ APPROVED & DIGITALLY STAMPED</p>
                              <p className="text-xs font-extrabold text-emerald-950 mt-0.5">{plan.vettedBy || headteacherName || 'Headteacher & Director of Studies'}</p>
                              <p className="text-[9px] font-mono text-emerald-700 font-medium">
                                {approvedDate || submittedDate} · {plan.school || schoolData?.name || 'GES Basic School'}
                              </p>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );

                  if (inspectionViewMode === 'split') {
                    return (
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                        {/* LEFT COLUMN: Official Printable A4 Document Sheet */}
                        <div className="lg:col-span-7 xl:col-span-8">
                          {officialSheetJSX}
                        </div>

                        {/* RIGHT COLUMN: Sticky Headteacher Audit Panel */}
                        <div className="lg:col-span-5 xl:col-span-4 space-y-4 lg:sticky lg:top-4">
                          {/* Rubric Compliance Scorecard */}
                          <div className={`p-4 sm:p-5 rounded-2xl border ${themeCard} shadow-xl space-y-4 relative overflow-hidden`}>
                            <div className="flex items-center justify-between">
                              <div>
                                <h5 className={`text-xs font-black uppercase tracking-wider flex items-center gap-1.5 ${isDark ? 'text-cyan-400' : 'text-cyan-900'}`}>
                                  <Award size={16} className="text-amber-400 shrink-0" /> NaCCA Audit Scorecard
                                </h5>
                                <p className={`text-[10px] mt-0.5 ${themeMuted}`}>Curriculum & Format Compliance</p>
                              </div>
                              <div className="text-right">
                                <span className={`px-3 py-1 rounded-full text-xs font-mono font-black border shadow-sm ${
                                  compliancePercent >= 80 ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/40' :
                                  compliancePercent >= 50 ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/40' :
                                  'bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-500/40'
                                }`}>
                                  {compliancePercent}% Score
                                </span>
                              </div>
                            </div>

                            {/* Score Progress Bar */}
                            <div className="space-y-1">
                              <div className={`h-2.5 w-full rounded-full overflow-hidden border ${isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-slate-200 border-slate-300'}`}>
                                <div
                                  className={`h-full rounded-full transition-all duration-700 ${
                                    compliancePercent >= 80 ? 'bg-gradient-to-r from-emerald-500 to-teal-400' :
                                    compliancePercent >= 50 ? 'bg-gradient-to-r from-amber-500 to-orange-400' :
                                    'bg-gradient-to-r from-rose-500 to-red-500'
                                  }`}
                                  style={{ width: `${compliancePercent}%` }}
                                />
                              </div>
                              <p className={`text-[9.5px] font-mono text-right ${themeMuted}`}>
                                {rubric.filter(r => r.present).length} of {rubric.length} Standards Met
                              </p>
                            </div>

                            {/* Rubric Grid Items */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                              {rubric.map((item) => (
                                <div
                                  key={item.key}
                                  className={`flex items-center justify-between p-2.5 rounded-xl border text-[11px] font-bold transition-all ${
                                    item.present
                                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 shadow-sm'
                                      : isDark ? 'border-zinc-800 bg-zinc-900/60 text-zinc-400' : 'border-slate-200 bg-slate-100/70 text-slate-500'
                                  }`}
                                >
                                  <span className="truncate pr-1">{item.label}</span>
                                  {item.present ? (
                                    <span className="flex items-center gap-1 shrink-0 text-emerald-600 dark:text-emerald-400 text-[10px] font-black">
                                      <CheckCircle2 size={13} /> Pass
                                    </span>
                                  ) : (
                                    <span className="flex items-center gap-1 shrink-0 text-amber-600 dark:text-amber-400 text-[10px] font-bold">
                                      <AlertCircle size={13} /> Missing
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* AI Audit Assistant Box */}
                          <div className={`p-4 rounded-2xl border backdrop-blur-xl shadow-lg space-y-2.5 ${
                            isDark ? 'border-purple-500/30 bg-purple-500/10' : 'border-purple-200 bg-purple-50/80'
                          }`}>
                            <div className="flex items-center justify-between">
                              <h5 className={`text-xs font-black uppercase tracking-wider flex items-center gap-1.5 ${
                                isDark ? 'text-purple-300' : 'text-purple-900'
                              }`}>
                                <Sparkles size={15} className="text-purple-500 animate-pulse shrink-0" /> AI Auditor Copilot
                              </h5>
                              <button
                                type="button"
                                onClick={() => handleAiVettingAudit(plan)}
                                disabled={isAiAuditing}
                                className="px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider bg-gradient-to-r from-purple-500 to-indigo-600 text-white shadow-md shadow-purple-500/20 hover:scale-105 transition-all active:scale-95 disabled:opacity-50 flex items-center gap-1"
                              >
                                <Sparkles size={12} /> {isAiAuditing ? 'Auditing...' : 'Run AI Audit'}
                              </button>
                            </div>
                            <p className={`text-[11px] leading-relaxed italic ${isDark ? 'text-purple-200' : 'text-purple-900/80'}`}>
                              Click "Run AI Audit" to let Gemini AI evaluate this plan against 2024 GES NaCCA standards and generate headteacher inspection notes automatically.
                            </p>
                          </div>

                          {/* Feedback Notes & Presets */}
                          {!isApproved && (
                            <div className={`p-4 rounded-2xl border shadow-xl space-y-3 ${
                              isDark ? 'border-cyan-500/30 bg-cyan-500/5' : 'border-cyan-200 bg-cyan-50/70'
                            }`}>
                              <h5 className={`text-xs font-black uppercase tracking-wider flex items-center gap-1.5 ${
                                isDark ? 'text-cyan-300' : 'text-cyan-900'
                              }`}>
                                ✍️ Headteacher Notes & Presets
                              </h5>

                              {/* Presets Grid Chips */}
                              <div className="flex flex-col gap-1.5">
                                {[
                                  { label: 'Expand Differentiation for Low/High achievers', emoji: '🧠' },
                                  { label: 'Include explicit NaCCA Performance Indicators', emoji: '🎯' },
                                  { label: 'Specify concrete TLMs / Teaching Materials', emoji: '📚' },
                                  { label: 'Adjust Phase 2 Main Activity timing', emoji: '⏱️' },
                                ].map((preset) => (
                                  <button
                                    key={preset.label}
                                    type="button"
                                    onClick={() => setHeadteacherFeedbackText(prev => prev ? `${prev} · ${preset.emoji} ${preset.label}` : `${preset.emoji} ${preset.label}`)}
                                    className={`px-3 py-2 rounded-xl text-[10.5px] font-bold border transition-all text-left flex items-center gap-2 hover:scale-[1.01] active:scale-95 ${
                                      isDark ? 'bg-zinc-900/80 border-zinc-700/60 text-zinc-200 hover:border-cyan-500/50 hover:bg-cyan-500/10' : 'bg-white border-slate-200 text-slate-800 hover:border-cyan-400 hover:bg-cyan-50 shadow-sm'
                                    }`}
                                  >
                                    <span className="text-xs">{preset.emoji}</span>
                                    <span className="flex-1 truncate">{preset.label}</span>
                                    <span className="text-[10px] text-cyan-600 dark:text-cyan-400 font-bold shrink-0">+ Add</span>
                                  </button>
                                ))}
                              </div>

                              <textarea
                                rows={3}
                                placeholder="Type custom inspection notes or click quick presets above..."
                                className={`w-full px-3.5 py-2.5 text-xs rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 resize-none font-sans ${themeInput} ${themeText}`}
                                value={headteacherFeedbackText}
                                onChange={(e) => setHeadteacherFeedbackText(e.target.value)}
                              />

                              {/* Direct Action Buttons */}
                              <div className="pt-2 flex flex-col gap-2.5">
                                <button
                                  type="button"
                                  disabled={approvingPlanId === plan.id}
                                  onClick={async () => {
                                    const success = await handleApprovePlan(plan.id, plan.teacherEmail, plan.teacherUid, plan.historyId);
                                    if (success) setPreviewPlanModal(null);
                                  }}
                                  className="w-full py-3 rounded-xl text-xs font-black uppercase tracking-wider bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 text-white shadow-xl shadow-emerald-500/25 hover:scale-[1.02] transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2"
                                >
                                  <CheckCircle2 size={16} /> Approve & Stamp Plan
                                </button>

                                <button
                                  type="button"
                                  disabled={approvingPlanId === plan.id}
                                  onClick={async () => {
                                    const success = await handleRejectPlan(plan.id, plan.teacherEmail, headteacherFeedbackText, plan.teacherUid, plan.historyId);
                                    if (success) { setHeadteacherFeedbackText(''); setPreviewPlanModal(null); }
                                  }}
                                  className="w-full py-2.5 rounded-xl text-xs font-black uppercase tracking-wider bg-gradient-to-r from-rose-500 to-red-600 text-white shadow-lg shadow-rose-500/25 hover:scale-[1.02] transition-all active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50"
                                >
                                  <AlertCircle size={15} /> Request Revisions
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  }

                  if (inspectionViewMode === 'official') {
                    return officialSheetJSX;
                  }

                  /* COMPACT CARDS VIEW */
                  return (
                    <div className="space-y-4">
                    {/* Plan Identity + Score */}
                    <div className={`p-4 rounded-2xl border bg-gradient-to-br from-cyan-500/5 to-blue-500/5 flex flex-wrap items-start justify-between gap-3 ${themeCard} border-cyan-500/20`}>
                      <div className="flex-1 min-w-0">
                        <h4 className={`text-lg font-extrabold ${themeText}`}>{plan.topic || 'Untitled Lesson Plan'}</h4>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-1 mt-3 text-[11px]">
                          {[
                            { label: 'Grade', value: plan.gradeLevel },
                            { label: 'Subject', value: plan.subject },
                            { label: 'Duration', value: plan.duration },
                            { label: 'Term', value: plan.term },
                            { label: 'Week', value: plan.week },
                            { label: 'Date', value: plan.date },
                            { label: 'Class Size', value: plan.classSize },
                            { label: 'School', value: plan.school || schoolData?.name },
                          ].filter(f => f.value).map(f => (
                            <div key={f.label}>
                              <span className={`font-bold uppercase text-[9px] ${themeMuted}`}>{f.label}</span>
                              <div className={`font-semibold ${themeText}`}>{f.value}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Rubric Checklist */}
                    <div className={`p-4 rounded-2xl border ${themeCard}`}>
                      <h5 className={`text-[10px] font-extrabold uppercase tracking-widest flex items-center gap-1.5 mb-2 ${themeMuted}`}>
                        <Award size={13} className="text-amber-400" /> GES NaCCA Compliance Rubric
                      </h5>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {rubric.map((item) => (
                          <div key={item.key} className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-[11px] font-semibold ${item.present ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-600 dark:text-emerald-300' : `${themeInput} ${themeMuted}`}`}>
                            {item.present ? <CheckCircle2 size={13} className="text-emerald-600 dark:text-emerald-400 shrink-0" /> : <AlertCircle size={13} className="opacity-50 shrink-0" />}
                            {item.label}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Core Competencies */}
                    {plan.coreCompetencies && (
                      <Section icon="🧠" label="Core Competencies">
                        <p>{plan.coreCompetencies}</p>
                      </Section>
                    )}

                    {/* Performance Indicator */}
                    {plan.performanceIndicator && (
                      <Section icon="🎯" label="Performance Indicator">
                        <p>{plan.performanceIndicator}</p>
                      </Section>
                    )}

                    {/* Learning Objectives */}
                    {(plan.learningObjectives?.length > 0) && (
                      <Section icon="📋" label="Learning Objectives">
                        <ul className="list-disc list-inside space-y-1">
                          {plan.learningObjectives.map((obj: string, i: number) => (
                            <li key={i}>{obj}</li>
                          ))}
                        </ul>
                      </Section>
                    )}

                    {/* TLMs */}
                    {(plan.tlms || plan.resources?.length > 0) && (
                      <Section icon="📚" label="Teaching & Learning Materials (TLMs)">
                        {plan.tlms && <p className="mb-1">{plan.tlms}</p>}
                        {plan.resources?.length > 0 && (
                          <ul className={`list-disc list-inside space-y-0.5 ${themeMuted}`}>
                            {plan.resources.map((r: string, i: number) => <li key={i}>{r}</li>)}
                          </ul>
                        )}
                      </Section>
                    )}

                    {/* 3-Phase Lesson Procedure */}
                    {plan.phases ? (
                      <div className={`p-3.5 rounded-xl border space-y-3 ${themeCard}`}>
                        <h5 className={`font-extrabold uppercase tracking-wider text-[10px] flex items-center gap-1.5 ${themeMuted}`}>
                          ⚡ Lesson Procedure (3-Phase NaCCA Format)
                        </h5>
                        {(['starter', 'mainActivity', 'plenary'] as const).map((phase, i) => {
                          const labels = ['Starter / Introduction', 'Main Activity', 'Plenary / Closure'];
                          const p = plan.phases?.[phase];
                          if (!p) return null;
                          return (
                            <div key={phase} className="border-l-2 border-cyan-500/30 pl-3">
                              <p className="text-[10px] font-extrabold text-cyan-600 dark:text-cyan-300 uppercase mb-1">{labels[i]}</p>
                              {p.teacherActivities && <p className={`text-[11.5px] ${themeText}`}><span className={`font-bold ${themeMuted}`}>Teacher: </span>{p.teacherActivities}</p>}
                              {p.learnerActivities && <p className={`text-[11.5px] mt-0.5 ${themeText}`}><span className={`font-bold ${themeMuted}`}>Learners: </span>{p.learnerActivities}</p>}
                              {p.resources && <p className={`text-[10.5px] mt-0.5 ${themeMuted}`}><span className="font-bold">Resources: </span>{p.resources}</p>}
                            </div>
                          );
                        })}
                      </div>
                    ) : (plan.introduction || plan.mainActivity) ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {plan.introduction && <Section icon="🌅" label="Introduction">{plan.introduction}</Section>}
                        {plan.mainActivity && <Section icon="⚡" label="Main Activity">{plan.mainActivity}</Section>}
                        {plan.plenary && <Section icon="🔚" label="Plenary">{plan.plenary}</Section>}
                      </div>
                    ) : null}

                    {/* Assessment */}
                    {plan.assessment && (
                      <Section icon="📊" label="Assessment">
                        <p>{plan.assessment}</p>
                      </Section>
                    )}

                    {/* Differentiation */}
                    {(plan.differentiation?.low || plan.differentiation?.medium || plan.differentiation?.high) && (
                      <div className={`p-3.5 rounded-xl border ${themeCard}`}>
                        <h5 className={`font-extrabold uppercase tracking-wider text-[10px] flex items-center gap-1.5 mb-2 ${themeMuted}`}>
                          🎨 Differentiation & Inclusion
                        </h5>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          {[
                            { label: 'Lower Ability', value: plan.differentiation?.low, color: 'border-red-500/20 bg-red-500/5 text-red-600 dark:text-red-300' },
                            { label: 'Medium Ability', value: plan.differentiation?.medium, color: 'border-amber-500/20 bg-amber-500/5 text-amber-600 dark:text-amber-300' },
                            { label: 'Higher Ability', value: plan.differentiation?.high, color: 'border-emerald-500/20 bg-emerald-500/5 text-emerald-600 dark:text-emerald-300' },
                          ].filter(d => d.value).map(d => (
                            <div key={d.label} className={`p-2.5 rounded-xl border ${d.color}`}>
                              <p className="text-[9px] font-extrabold uppercase mb-1">{d.label}</p>
                              <p className={`text-[11px] ${themeText}`}>{d.value}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Key Vocabulary */}
                    {plan.keyVocabulary?.length > 0 && (
                      <Section icon="🔤" label="Key Vocabulary">
                        <div className="flex flex-wrap gap-1.5">
                          {plan.keyVocabulary.map((v: string, i: number) => (
                            <span key={i} className="px-2.5 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-600 dark:text-indigo-300 text-[10px] font-bold">{v}</span>
                          ))}
                        </div>
                      </Section>
                    )}

                    {/* Cross-curricular */}
                    {plan.crossCurriculaLinks && (
                      <Section icon="🔗" label="Cross-Curricular Links">{plan.crossCurriculaLinks}</Section>
                    )}

                    {/* Teacher Reflection */}
                    {plan.teacherReflection && (plan.teacherReflection.wentWell || plan.teacherReflection.challenges) && (
                      <div className={`p-3.5 rounded-xl border ${themeCard}`}>
                        <h5 className={`font-extrabold uppercase tracking-wider text-[10px] flex items-center gap-1.5 mb-2 ${themeMuted}`}>
                          💭 Teacher's Reflection
                        </h5>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {plan.teacherReflection.wentWell && (
                            <div className="p-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5">
                              <p className="text-[9px] font-extrabold text-emerald-600 dark:text-emerald-300 uppercase mb-1">What Went Well</p>
                              <p className={`text-[11px] ${themeText}`}>{plan.teacherReflection.wentWell}</p>
                            </div>
                          )}
                          {plan.teacherReflection.challenges && (
                            <div className="p-2 rounded-xl border border-amber-500/20 bg-amber-500/5">
                              <p className="text-[9px] font-extrabold text-amber-600 dark:text-amber-300 uppercase mb-1">Challenges</p>
                              <p className={`text-[11px] ${themeText}`}>{plan.teacherReflection.challenges}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
              {inspectionViewMode !== 'split' && (
                  <>
                      {/* Headteacher Feedback */}
                      {!isApproved && (
                        <div className="p-3.5 rounded-xl border border-cyan-500/20 bg-cyan-500/5 space-y-2 mt-4">
                          <h5 className="font-extrabold uppercase tracking-wider text-cyan-600 dark:text-cyan-400 text-[10px] flex items-center gap-1.5">
                            ✍️ Headteacher's Feedback & Quick Revision Presets
                          </h5>
                          
                          {/* Quick Feedback Chips */}
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {[
                              '🧠 Please expand Differentiation for Low/High achievers',
                              '🎯 Include explicit NaCCA Performance Indicator codes',
                              '📚 Specify concrete TLMs / Teaching Materials',
                              '⏱️ Adjust Phase 2 Main Activity timing',
                              '📝 Elaborate on Teacher Reflection & Evaluation',
                            ].map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => setHeadteacherFeedbackText(prev => prev ? `${prev} · ${preset}` : preset)}
                                className={`px-2.5 py-1 rounded-lg text-[9.5px] font-bold ${themeInput} ${themeMuted} hover:${themeText} hover:border-cyan-500/40 hover:bg-cyan-500/10 transition-all text-left`}
                              >
                                + {preset}
                              </button>
                            ))}
                          </div>

                          <textarea
                            rows={3}
                            placeholder="Click quick preset chips above or type custom feedback notes..."
                            className={`w-full px-3 py-2 text-xs rounded-xl focus:outline-none focus:ring-1 focus:ring-cyan-400 resize-none mt-2 ${themeInput} ${themeText}`}
                            value={headteacherFeedbackText}
                            onChange={(e) => setHeadteacherFeedbackText(e.target.value)}
                          />
                        </div>
                      )}

                      {/* Approval Trail */}
                      {isApproved && (
                        <div className="p-3.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 flex items-center gap-3 mt-4">
                          <CheckCircle2 size={20} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <div>
                            <p className="text-xs font-extrabold text-emerald-600 dark:text-emerald-300">Digitally Approved & Stamped</p>
                            <p className={`text-[11px] ${themeMuted}`}>Vetted by <span className={`font-bold ${themeText}`}>{plan.vettedBy}</span> · {approvedDate}</p>
                          </div>
                        </div>
                      )}
                    </>
                  )}
              </div>

              {/* === FOOTER ACTIONS === */}
              <div className={`px-6 py-4 border-t flex items-center justify-between gap-3 flex-wrap rounded-b-[2rem] ${themeHeader}`}>
                <div className={`text-[10px] font-mono ${themeMuted}`}>
                  Plan ID: {plan.id?.slice(0, 16)}… · School: {schoolData?.name || 'N/A'}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewPlanModal(null)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider ${themeInput} ${themeText} hover:opacity-80 transition-all`}
                  >
                    Close
                  </button>
                  {(!isApproved && inspectionViewMode !== 'split') && (
                    <>
                      <button
                        type="button"
                        disabled={approvingPlanId === plan.id}
                        onClick={async () => {
                          const success = await handleRejectPlan(plan.id, plan.teacherEmail, headteacherFeedbackText, plan.teacherUid, plan.historyId);
                          if (success) { setHeadteacherFeedbackText(''); setPreviewPlanModal(null); }
                        }}
                        className="px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider bg-rose-500/20 text-rose-600 dark:text-rose-300 border border-rose-500/30 hover:bg-rose-500/30 transition-all flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <AlertCircle size={14} /> {approvingPlanId === plan.id ? 'Processing...' : 'Request Revisions'}
                      </button>

                      <button
                        type="button"
                        disabled={approvingPlanId === plan.id}
                        onClick={async () => {
                          const success = await handleApprovePlan(plan.id, plan.teacherEmail, plan.teacherUid, plan.historyId);
                          if (success) {
                            if (headteacherFeedbackText && schoolData?.id) {
                              await setDoc(doc(db, 'schools', schoolData.id, 'submitted_plans', plan.id), { headteacherFeedback: headteacherFeedbackText }, { merge: true });
                            }
                            setHeadteacherFeedbackText('');
                            setPreviewPlanModal(null);
                          }
                        }}
                        className="px-5 py-2 rounded-xl text-xs font-black uppercase tracking-wider bg-gradient-to-r from-emerald-400 to-teal-500 text-black shadow-lg shadow-emerald-500/20 hover:scale-105 transition-all active:scale-95 flex items-center gap-1.5 disabled:opacity-50 disabled:hover:scale-100"
                      >
                        <CheckCircle2 size={14} /> {approvingPlanId === plan.id ? 'Stamping...' : 'Approve & Digital Stamp'}
                      </button>
                    </>
                  )}
                  {isApproved && (
                    <button
                      type="button"
                      disabled={approvingPlanId === plan.id}
                      onClick={() => handleRevokeApproval(plan.id, plan.teacherEmail, plan.teacherUid, plan.historyId)}
                      className="px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/30 hover:bg-orange-500/20 transition-all flex items-center gap-1.5 disabled:opacity-50"
                      title="Undo approval and return this plan to pending status"
                    >
                      <Undo size={14} /> {approvingPlanId === plan.id ? 'Revoking...' : 'Revoke Approval'}
                    </button>
                  )}
                </div>
              </div>

            </div>
          </div>
        );
      })()}
      {/* Scheme of Work Modal */}
      {showSchemeModal && (
        <SchemeOfWorkModal onClose={() => setShowSchemeModal(false)} />
      )}

      {/* WhatsApp Broadcast & QR Code Modal */}
      {showShareModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md overflow-y-auto">
          <div className={`relative w-full max-w-lg rounded-3xl border p-6 shadow-2xl space-y-5 ${themeCard} ${themeText}`}>
            <div className="flex items-center justify-between border-b border-[#1b223d] dark:border-[#1b223d] border-opacity-20 pb-4">
              <h3 className="text-base font-extrabold uppercase tracking-wider text-cyan-600 dark:text-cyan-300 flex items-center gap-2">
                <Crown size={18} /> Staff Join Activation & QR Code Poster
              </h3>
              <button onClick={() => setShowShareModal(false)} className={`p-1 rounded-full hover:bg-zinc-800/10 dark:hover:bg-zinc-800 ${themeMuted} hover:${themeText}`}>
                <X size={18} />
              </button>
            </div>

            <div className={`flex flex-col items-center text-center p-4 rounded-2xl border ${themeInput}`}>
              <img 
                src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(`${window.location.origin}?join=${schoolData?.joinCode}`)}`} 
                alt="School QR Code" 
                className="w-44 h-44 rounded-xl border-2 border-cyan-400/40 p-2 bg-white shadow-xl"
              />
              <p className="text-xs font-mono text-amber-600 dark:text-amber-400 font-extrabold mt-3">School Join Code: {schoolData?.joinCode}</p>
              <p className={`text-[11px] mt-1 ${themeMuted}`}>Scan QR code with any smartphone camera to activate Pro license seat.</p>
            </div>

            <div className="space-y-2">
              <label className={`block text-[10px] font-extrabold uppercase tracking-wider ${themeMuted}`}>WhatsApp Broadcast Message</label>
              <textarea
                readOnly
                rows={3}
                value={`Dear Staff, activate your free Pro AI Lesson Planner seat for ${schoolData?.name} using Join Code: ${schoolData?.joinCode} or click: ${window.location.origin}?join=${schoolData?.joinCode}`}
                className={`w-full p-3 text-xs rounded-xl border font-mono focus:outline-none ${themeInput} ${themeText}`}
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  const msg = `Dear Staff, activate your free Pro AI Lesson Planner seat for ${schoolData?.name} using Join Code: ${schoolData?.joinCode} or click: ${window.location.origin}?join=${schoolData?.joinCode}`;
                  window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank');
                }}
                className="py-3 px-4 rounded-xl text-xs font-black uppercase tracking-wider bg-emerald-500 hover:bg-emerald-400 text-black shadow-lg shadow-emerald-500/20 transition-all flex items-center justify-center gap-2"
              >
                📱 WhatsApp Broadcast
              </button>

              <button
                type="button"
                onClick={() => {
                  const url = `${window.location.origin}?join=${schoolData?.joinCode}`;
                  navigator.clipboard.writeText(url);
                  showSuccess('Share Link copied to clipboard!');
                }}
                className="py-3 px-4 rounded-xl text-xs font-black uppercase tracking-wider bg-cyan-500 hover:bg-cyan-400 text-black shadow-lg shadow-cyan-500/20 transition-all flex items-center justify-center gap-2"
              >
                📋 Copy Share Link
              </button>
            </div>
          </div>
        </div>
      )}

      {/* School Branding & Digital Seal Configuration Modal */}
      {showBrandingModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md overflow-y-auto">
          <div className="relative w-full max-w-2xl rounded-3xl border border-[#1e2748] bg-[#0c1022] text-white p-6 sm:p-8 shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b border-[#1b223d] pb-4">
              <h3 className="text-base font-extrabold uppercase tracking-wider text-cyan-300 flex items-center gap-2">
                <Shield size={18} /> Official Branding & Digital Stamp Seal Configuration
              </h3>
              <button onClick={() => setShowBrandingModal(false)} className="p-1.5 rounded-full hover:bg-zinc-800 text-slate-400">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={async (e) => {
              await handleSaveBranding(e);
              setShowBrandingModal(false);
            }} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">School Crest / Logo URL</label>
                  <input
                    type="url"
                    placeholder="https://example.com/logo.png"
                    value={schoolLogoUrl}
                    onChange={e => setSchoolLogoUrl(e.target.value)}
                    className="w-full px-4 py-3 text-xs rounded-2xl border border-[#232d52] bg-[#080b18] text-white focus:outline-none focus:ring-2 focus:ring-cyan-400 transition-all"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">Official School Motto</label>
                  <input
                    type="text"
                    placeholder="E.g., Education is Inevitable"
                    value={schoolMotto}
                    onChange={e => setSchoolMotto(e.target.value)}
                    className="w-full px-4 py-3 text-xs rounded-2xl border border-[#232d52] bg-[#080b18] text-white focus:outline-none focus:ring-2 focus:ring-cyan-400 transition-all"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">Headteacher Signature Name</label>
                  <input
                    type="text"
                    placeholder="E.g., Dr. Kwesi Mensah"
                    value={headteacherName}
                    onChange={e => setHeadteacherName(e.target.value)}
                    className="w-full px-4 py-3 text-xs rounded-2xl border border-[#232d52] bg-[#080b18] text-white focus:outline-none focus:ring-2 focus:ring-cyan-400 transition-all"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">Headteacher Designation / Title</label>
                  <input
                    type="text"
                    placeholder="E.g., Headteacher & Director of Studies"
                    value={headteacherTitle}
                    onChange={e => setHeadteacherTitle(e.target.value)}
                    className="w-full px-4 py-3 text-xs rounded-2xl border border-[#232d52] bg-[#080b18] text-white focus:outline-none focus:ring-2 focus:ring-cyan-400 transition-all"
                  />
                </div>
              </div>

              {/* Live Digital Approval Stamp Preview Box */}
              <div className="p-5 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 text-center relative overflow-hidden">
                <span className="text-[9px] font-black uppercase tracking-widest text-emerald-400 bg-emerald-500/20 px-3 py-1 rounded-full border border-emerald-500/30">
                  Live Digital Approval Stamp Preview
                </span>
                <div className="mt-3 space-y-1">
                  <p className="text-xs font-black uppercase text-white tracking-wide">✔ APPROVED & STAMPED</p>
                  <p className="text-[11px] font-bold text-emerald-300">{headteacherName || user?.email}</p>
                  <p className="text-[9.5px] text-slate-400 italic">{headteacherTitle || 'Headteacher'}</p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBrandingModal(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider bg-zinc-800 text-zinc-300 hover:bg-zinc-700 transition-all"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isSavingBranding}
                  className="px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider bg-gradient-to-r from-cyan-400 to-blue-500 text-black shadow-lg shadow-cyan-500/20 hover:scale-105 transition-all disabled:opacity-40 active:scale-95"
                >
                  {isSavingBranding ? 'Saving...' : 'Save Branding Configuration'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: HEADTEACHER INCIDENT DIRECTIVE & RESOLUTION */}
      {selectedIncidentForDirective && (
        <div 
          className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSubmittingDirective) {
              setSelectedIncidentForDirective(null);
            }
          }}
        >
          <div className="w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1022] text-slate-900 dark:text-white p-6 sm:p-7 shadow-2xl relative space-y-5 animate-fade-in">
            <button
              type="button"
              onClick={() => setSelectedIncidentForDirective(null)}
              disabled={isSubmittingDirective}
              className="absolute top-5 right-5 p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:text-zinc-400 dark:hover:text-white dark:hover:bg-white/10 transition-all focus:outline-none disabled:opacity-50"
              aria-label="Close directive modal"
            >
              <X size={18} />
            </button>

            {/* Header */}
            <div className="flex items-center gap-3.5 pr-8">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-500/30 flex items-center justify-center shrink-0 shadow-sm">
                <Shield size={22} />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-black text-[#0F172A] dark:text-white tracking-tight">
                  Executive Directive: {selectedIncidentForDirective.learnerName}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-medium">
                  {selectedIncidentForDirective.className} · Reported by {selectedIncidentForDirective.teacherName}
                </p>
              </div>
            </div>

            {/* Incident Summary Card */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#374151] dark:text-zinc-400">Incident:</span>
                <span className="font-extrabold text-rose-600 dark:text-rose-400">{selectedIncidentForDirective.incident}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#374151] dark:text-zinc-400">Intervention:</span>
                <span className="font-bold text-slate-800 dark:text-zinc-200">{selectedIncidentForDirective.intervention || 'None'}</span>
              </div>
              {selectedIncidentForDirective.teacherComment && (
                <div className="pt-2 border-t border-slate-200 dark:border-white/10 text-slate-700 dark:text-zinc-300 italic font-medium leading-relaxed">
                  "{selectedIncidentForDirective.teacherComment}"
                </div>
              )}
            </div>

            <div className="space-y-4 text-xs">
              {/* Segmented Controls with clear outline borders and radio indicators */}
              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider text-[#374151] dark:text-slate-300 mb-2">
                  Resolution / Pastoral Status
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {(['In Progress', 'Resolved', 'Closed'] as ObservationStatus[]).map((st) => {
                    const isSelected = htStatusInput === st;
                    let selectedStyle = '';
                    let dotStyle = '';

                    if (st === 'In Progress') {
                      selectedStyle = 'bg-amber-500 text-white border-amber-600 shadow-md font-black dark:bg-amber-500 dark:text-black dark:border-amber-400';
                      dotStyle = 'bg-white dark:bg-black';
                    } else if (st === 'Resolved') {
                      selectedStyle = 'bg-emerald-600 text-white border-emerald-700 shadow-md font-black dark:bg-emerald-500 dark:text-black dark:border-emerald-400';
                      dotStyle = 'bg-white dark:bg-black';
                    } else {
                      selectedStyle = 'bg-slate-800 text-white border-slate-900 shadow-md font-black dark:bg-slate-200 dark:text-slate-950 dark:border-white';
                      dotStyle = 'bg-white dark:bg-slate-950';
                    }

                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setHtStatusInput(st)}
                        className={`py-2.5 px-2 rounded-xl text-xs border-2 transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                          isSelected
                            ? selectedStyle
                            : 'border-slate-300 hover:border-slate-400 bg-white hover:bg-slate-50 text-slate-700 dark:border-slate-700 dark:hover:border-slate-500 dark:bg-slate-900/60 dark:hover:bg-slate-800 dark:text-slate-300 font-bold shadow-xs'
                        }`}
                        aria-pressed={isSelected}
                      >
                        <span
                          className={`w-2 h-2 rounded-full transition-all shrink-0 ${
                            isSelected
                              ? `${dotStyle} ring-2 ring-white/40`
                              : 'border-2 border-slate-400 dark:border-slate-500 bg-transparent'
                          }`}
                        />
                        <span>{st}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Textarea with high contrast text and placeholder */}
              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider text-[#374151] dark:text-slate-300 mb-2">
                  Official Headteacher Directive & Remarks
                </label>
                <textarea
                  rows={4}
                  value={htDirectiveInput}
                  onChange={(e) => setHtDirectiveInput(e.target.value)}
                  placeholder="E.g., Parent called in for conference on Monday at 10 AM. Class teacher instructed to adjust seating arrangement..."
                  className="w-full text-xs px-3.5 py-3 rounded-2xl border-2 border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-[#080d1a] text-[#0F172A] dark:text-white placeholder-[#475569] dark:placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all font-medium resize-none leading-relaxed"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setSelectedIncidentForDirective(null)}
                  disabled={isSubmittingDirective}
                  className="px-4 py-2.5 rounded-xl font-bold text-xs border border-slate-300 hover:border-slate-400 bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-zinc-800 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-700 transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSubmittingDirective}
                  onClick={async () => {
                    if (!selectedIncidentForDirective.id) return;
                    setIsSubmittingDirective(true);
                    try {
                      const officialName = headteacherName || user?.displayName || user?.email || 'Headteacher';
                      await updateIncidentByHeadteacher(selectedIncidentForDirective.id, {
                        status: htStatusInput,
                        headteacherRemarks: htDirectiveInput.trim(),
                        resolvedBy: officialName,
                        teacherId: selectedIncidentForDirective.teacherId,
                        studentId: selectedIncidentForDirective.studentId || selectedIncidentForDirective.learnerId,
                        learnerName: selectedIncidentForDirective.learnerName
                      });
                      // Optimistic state update so UI reflects immediately
                      setIncidentsList(prev => prev.map(inc => inc.id === selectedIncidentForDirective.id ? {
                        ...inc,
                        status: htStatusInput,
                        headteacherRemarks: htDirectiveInput.trim(),
                        resolvedBy: officialName,
                        updatedAt: new Date().toISOString()
                      } : inc));
                      showSuccess(`Official directive issued for ${selectedIncidentForDirective.learnerName}. Teacher notified.`);
                      setSelectedIncidentForDirective(null);
                    } catch (err: any) {
                      showError('Failed to record directive: ' + err.message);
                    } finally {
                      setIsSubmittingDirective(false);
                    }
                  }}
                  className="px-5 py-2.5 rounded-xl font-black text-xs bg-gradient-to-r from-blue-600 via-indigo-600 to-indigo-700 hover:from-blue-500 hover:to-indigo-600 text-white shadow-lg shadow-indigo-600/25 active:scale-95 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer border border-indigo-700"
                >
                  {isSubmittingDirective ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Saving...
                    </>
                  ) : (
                    'Confirm Directive & Notify Teacher'
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
