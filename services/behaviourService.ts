import {
  collection,
  doc,
  getDocs,
  getDoc,
  query,
  where,
  orderBy,
  writeBatch,
  updateDoc,
  addDoc,
  onSnapshot,
  limit
} from 'firebase/firestore';
import { db } from './firebase';
import { LearnerObservationEntry, ObservationStatus } from '../types';
import { createNotification } from './notificationService';

const COLLECTION_NAME = 'behaviour_observations';

/**
 * Save or update a batch of observation entries (e.g. daily session from spreadsheet grid).
 * Automatically notifies the school's Headteacher if any incident is reported.
 */
export async function saveObservationBatch(
  entries: LearnerObservationEntry[],
  currentTeacher: { uid: string; displayName?: string | null; email?: string | null },
  schoolInfo?: { id?: string; name?: string; headteacherName?: string }
): Promise<{ success: boolean; savedCount: number; notifiedHeadteacher: boolean }> {
  if (!entries || entries.length === 0) {
    return { success: true, savedCount: 0, notifiedHeadteacher: false };
  }

  const batch = writeBatch(db);
  const incidentsToEscalate: LearnerObservationEntry[] = [];
  const now = new Date().toISOString();

  for (const entry of entries) {
    const isIncident = (
      (entry.incident && entry.incident !== 'None') ||
      entry.intervention === 'Referred to Headteacher' ||
      entry.severity === 'High / Urgent' ||
      entry.severity === 'Medium' ||
      entry.headteacherNotified === true
    );

    const docRef = entry.id 
      ? doc(db, COLLECTION_NAME, entry.id)
      : doc(collection(db, COLLECTION_NAME));

    const payload: LearnerObservationEntry = {
      ...entry,
      id: docRef.id,
      teacherId: entry.teacherId || currentTeacher.uid,
      teacherName: entry.teacherName || currentTeacher.displayName || currentTeacher.email || 'Teacher',
      teacherEmail: entry.teacherEmail || currentTeacher.email || '',
      schoolId: entry.schoolId || schoolInfo?.id || '',
      schoolName: entry.schoolName || schoolInfo?.name || '',
      updatedAt: now,
      createdAt: entry.createdAt || now,
      lastSavedBy: currentTeacher.displayName || currentTeacher.email || 'Teacher',
      lastSavedAt: now,
      headteacherNotified: isIncident ? true : (entry.headteacherNotified || false)
    };

    batch.set(docRef, payload, { merge: true });

    if (isIncident) {
      incidentsToEscalate.push(payload);
    }
  }

  await batch.commit();

  let notifiedHeadteacher = false;
  if (incidentsToEscalate.length > 0 && (schoolInfo?.id || entries[0].schoolId)) {
    const targetSchoolId = schoolInfo?.id || entries[0].schoolId;
    if (targetSchoolId) {
      try {
        await notifyHeadteachersOfIncidents(targetSchoolId, incidentsToEscalate, currentTeacher);
        notifiedHeadteacher = true;
      } catch (err) {
        console.warn('Could not dispatch headteacher notifications:', err);
      }
    }
  }

  return {
    success: true,
    savedCount: entries.length,
    notifiedHeadteacher
  };
}

/**
 * Find school headteachers/admins and dispatch in-app notifications.
 */
export async function notifyHeadteachersOfIncidents(
  schoolId: string,
  incidents: LearnerObservationEntry[],
  reportingTeacher: { displayName?: string | null; email?: string | null }
) {
  // 1. Check the school document for admin credentials
  const schoolDocRef = doc(db, 'schools', schoolId);
  const schoolSnap = await getDoc(schoolDocRef);
  const headteacherUids = new Set<string>();

  if (schoolSnap.exists()) {
    const data = schoolSnap.data();
    if (data.adminUid) headteacherUids.add(data.adminUid);
    if (data.headteacherUid) headteacherUids.add(data.headteacherUid);
    if (data.adminEmail) {
      try {
        const qEmail = query(collection(db, 'users'), where('email', '==', data.adminEmail));
        const emailSnap = await getDocs(qEmail);
        emailSnap.docs.forEach(d => headteacherUids.add(d.id));
      } catch (e) {
        console.warn('Error querying admin by email:', e);
      }
    }
  }

  // 2. Query users with school_id and leadership role
  try {
    const qTeachers = query(collection(db, 'users'), where('school_id', '==', schoolId));
    const snap = await getDocs(qTeachers);
    snap.docs.forEach(docSnap => {
      const u = docSnap.data();
      const role = (u.school_role || u.role || '').toLowerCase();
      if (
        role.includes('head') ||
        role.includes('principal') ||
        role.includes('admin') ||
        role.includes('director') ||
        role.includes('proprietor')
      ) {
        headteacherUids.add(docSnap.id);
      }
    });
  } catch (e) {
    console.warn('Error querying school administrators:', e);
  }

  const teacherName = reportingTeacher.displayName || reportingTeacher.email || 'A teacher';

  for (const htUid of headteacherUids) {
    for (const inc of incidents) {
      const isUrgent = inc.severity === 'High / Urgent' || inc.intervention === 'Referred to Headteacher';
      const incidentParam = inc.id ? `&incidentId=${encodeURIComponent(inc.id)}` : '';
      await createNotification(htUid, {
        title: `${isUrgent ? '🚨 URGENT: ' : '⚠️ '}Behaviour Incident: ${inc.learnerName}`,
        message: `${teacherName} reported a behaviour incident for ${inc.learnerName} in ${inc.className || 'Class'} (${inc.incident}). Intervention: ${inc.intervention || 'None'}. Review required.`,
        actionType: 'BEHAVIOUR_INCIDENT',
        link: `/?portal=admin&tab=behaviour${incidentParam}`
      });
    }
  }
}

/**
 * Fetch observations matching filters.
 */
export async function fetchObservations(filters: {
  schoolId?: string;
  teacherId?: string;
  classId?: string;
  date?: string;
  studentId?: string;
  onlyIncidents?: boolean;
}): Promise<LearnerObservationEntry[]> {
  try {
    let qRef = collection(db, COLLECTION_NAME);
    let constraints: any[] = [];

    // Prioritize teacherId when provided so teachers only ever see their own records.
    if (filters.teacherId) {
      constraints.push(where('teacherId', '==', filters.teacherId));
    } else if (filters.schoolId) {
      constraints.push(where('schoolId', '==', filters.schoolId));
    }

    if (filters.classId) {
      constraints.push(where('classId', '==', filters.classId));
    }

    if (filters.date) {
      constraints.push(where('date', '==', filters.date));
    }

    if (filters.studentId) {
      constraints.push(where('studentId', '==', filters.studentId));
    }

    const q = query(qRef, ...constraints);
    const snap = await getDocs(q);

    let list = snap.docs.map(d => ({ id: d.id, ...d.data() })) as LearnerObservationEntry[];

    // Exclude phantom mock/sample student rows accidentally committed from older code
    list = list.filter(e => {
      if (e.studentId === 'sample-1' || e.studentId === 'sample-2') return false;
      if (e.learnerId === 'HDS-001' && (e.learnerName === 'Kwame Mensah' || !e.teacherId)) return false;
      if (e.learnerId === 'HDS-002' && (e.learnerName === 'Ama Serwaa' || !e.teacherId)) return false;
      return true;
    });

    if (filters.onlyIncidents) {
      list = list.filter(e => e.incident && e.incident !== 'None');
    }

    // Sort in memory by date descending, then learnerName
    list.sort((a, b) => {
      const cmpDate = (b.date || '').localeCompare(a.date || '');
      if (cmpDate !== 0) return cmpDate;
      return (a.learnerName || '').localeCompare(b.learnerName || '');
    });

    return list;
  } catch (error) {
    console.error('Error fetching observations:', error);
    return [];
  }
}

/**
 * Real-time listener for school incidents (used in Headteacher Portal).
 */
export function subscribeToSchoolIncidents(
  schoolId: string,
  callback: (incidents: LearnerObservationEntry[]) => void
) {
  const q = query(
    collection(db, COLLECTION_NAME),
    where('schoolId', '==', schoolId),
    limit(150)
  );

  return onSnapshot(q, (snapshot) => {
    const list = snapshot.docs
      .map(d => ({ id: d.id, ...d.data() }) as LearnerObservationEntry)
      .filter(entry => (entry.incident && entry.incident !== 'None') || entry.headteacherNotified);

    list.sort((a, b) => {
      const d1 = b.updatedAt || b.createdAt || b.date;
      const d2 = a.updatedAt || a.createdAt || a.date;
      return (d2 || '').localeCompare(d1 || '');
    });

    callback(list);
  }, (err) => {
    console.warn('Error subscribing to school incidents:', err);
  });
}

/**
 * Headteacher updates an incident with remarks and changes status.
 */
export async function updateIncidentByHeadteacher(
  incidentId: string,
  updates: {
    status: ObservationStatus;
    headteacherRemarks?: string;
    headteacherDirective?: string;
    resolvedBy: string;
    teacherId?: string;
    studentId?: string;
    learnerName?: string;
  }
) {
  const docRef = doc(db, COLLECTION_NAME, incidentId);
  const now = new Date().toISOString();

  await updateDoc(docRef, {
    status: updates.status,
    headteacherRemarks: updates.headteacherRemarks || '',
    headteacherDirective: updates.headteacherDirective || '',
    resolvedBy: updates.resolvedBy,
    resolvedAt: now,
    updatedAt: now
  });

  // Notify teacher that headteacher reviewed the incident
  if (updates.teacherId) {
    try {
      const studentParam = updates.studentId ? `&studentId=${encodeURIComponent(updates.studentId)}` : '';
      const incidentParam = incidentId ? `&incidentId=${encodeURIComponent(incidentId)}` : '';
      await createNotification(updates.teacherId, {
        title: `Headteacher Directive: ${updates.learnerName || 'Learner Observation'}`,
        message: `${updates.resolvedBy} updated the status to "${updates.status}". Remarks: "${updates.headteacherRemarks || 'Reviewed'}"`,
        actionType: 'BEHAVIOUR_FEEDBACK',
        link: `/?tab=behaviour_tracker${studentParam}${incidentParam}`
      });
    } catch (e) {
      console.warn('Failed to notify teacher of incident review:', e);
    }
  }
}

/**
 * Generate CSV data matching the Honey Dew School observation sheet.
 */
export function exportObservationsToCSV(
  entries: LearnerObservationEntry[],
  metadata: {
    schoolName: string;
    className: string;
    teacherName: string;
    term: string;
    academicYear: string;
  }
): string {
  const headerLines = [
    `"${metadata.schoolName.toUpperCase()} - LEARNER OBSERVATION SHEET"`,
    `"Teacher: ${metadata.teacherName}","Term: ${metadata.term}","Academic Year: ${metadata.academicYear}","Class: ${metadata.className}"`,
    '',
    [
      'Date',
      'Learner ID',
      'Learner Name',
      'Gender',
      'Attendance',
      'Participation',
      'Behaviour',
      'Academic Progress',
      'Incident',
      'Intervention',
      'Parent Engagement',
      'Teacher Comment',
      'Follow-up?',
      'Status'
    ].map(h => `"${h}"`).join(',')
  ];

  const rowLines = entries.map(e => [
    `"${e.date || ''}"`,
    `"${e.learnerId || ''}"`,
    `"${(e.learnerName || '').replace(/"/g, '""')}"`,
    `"${e.gender || ''}"`,
    `"${e.attendance || ''}"`,
    `"${e.participation || ''}"`,
    `"${e.behaviour || ''}"`,
    `"${e.academicProgress || ''}"`,
    `"${e.incident || 'None'}"`,
    `"${e.intervention || 'None'}"`,
    `"${e.parentEngagement || 'Not Required'}"`,
    `"${(e.teacherComment || '').replace(/"/g, '""')}"`,
    `"${e.followUp || 'No'}"`,
    `"${e.status || 'Open'}"`
  ].join(','));

  return [...headerLines, ...rowLines].join('\n');
}

/**
 * Generate a Term Conduct & Attendance Summary CSV formatted for school report cards.
 * Aggregates attendance statistics, positive praise points, awards, and generates an official NaCCA conduct remark.
 */
export function exportTermSummaryReportCardCSV(
  entries: LearnerObservationEntry[],
  metadata: {
    schoolName: string;
    className: string;
    teacherName: string;
    term: string;
    academicYear: string;
  }
): string {
  const headerLines = [
    `"${metadata.schoolName.toUpperCase()} - TERM REPORT CARD CONDUCT & ATTENDANCE SUMMARY"`,
    `"Teacher: ${metadata.teacherName}","Term: ${metadata.term}","Academic Year: ${metadata.academicYear}","Class: ${metadata.className}"`,
    `"Generated: ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}"`,
    '',
    [
      'Learner ID',
      'Learner Name',
      'Gender',
      'Attendance Status',
      'Conduct Level',
      'Praise Points',
      'Recognition Award',
      'Active Goals',
      'Incidents Logged',
      'Interventions',
      'Official Conduct Remark for Report Card',
      'Teacher Pastoral Comment'
    ].map(h => `"${h}"`).join(',')
  ];

  const rowLines = entries.map(e => {
    // Determine automated conduct remark
    let remark = 'Exemplary conduct and active participation in class activities.';
    if (e.incident && e.incident !== 'None') {
      remark = `Participating well, but requires ongoing guidance regarding ${e.incident.toLowerCase()}.`;
    } else if (e.behaviour === 'Excellent') {
      remark = 'Consistently well-behaved, polite, and sets a positive standard for peers.';
    } else if (e.behaviour === 'Cooperative') {
      remark = 'Shows good cooperation with classmates and responds well to instructions.';
    } else if (e.behaviour === 'Restless' || e.behaviour === 'Inattentive') {
      remark = 'Capable learner; encourages more focus and steady concentration during lessons.';
    } else if (e.behaviour === 'Disruptive' || e.behaviour === 'Aggressive') {
      remark = 'Needs close supervision and targeted pastoral support to maintain harmony.';
    }

    const badgeStr = e.recognitionBadge || (e.praisePoints && e.praisePoints >= 3 ? 'Star of the Week' : 'None');
    const goalsStr = e.learnerGoal ? `${e.learnerGoal} (${e.goalStatus || 'In Progress'})` : 'Standard Curriculum Milestones';

    return [
      `"${e.learnerId || ''}"`,
      `"${(e.learnerName || '').replace(/"/g, '""')}"`,
      `"${e.gender || ''}"`,
      `"${e.attendance || 'Present'}"`,
      `"${e.behaviour || 'Cooperative'}"`,
      `"${e.praisePoints || 0}"`,
      `"${badgeStr}"`,
      `"${goalsStr.replace(/"/g, '""')}"`,
      `"${e.incident && e.incident !== 'None' ? e.incident : '0'}"`,
      `"${e.intervention && e.intervention !== 'None' ? e.intervention : 'None'}"`,
      `"${remark.replace(/"/g, '""')}"`,
      `"${(e.teacherComment || '').replace(/"/g, '""')}"`
    ].join(',');
  });

  return [...headerLines, ...rowLines].join('\n');
}
