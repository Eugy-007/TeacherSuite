import { db } from './firebase';
import { 
  collection, 
  doc, 
  setDoc, 
  getDocs, 
  deleteDoc, 
  query, 
  where, 
  orderBy 
} from 'firebase/firestore';
import { ExamPaper } from '../types';

const LOCAL_STORAGE_KEY = 'nacca_saved_exams_archive';
const ACTIVE_DRAFT_KEY = 'nacca_current_active_exam';

export const saveExamToStorage = async (
  userId: string | undefined,
  exam: ExamPaper
): Promise<string> => {
  const examId = exam.id || `exam_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
  const examToSave: ExamPaper = {
    ...exam,
    id: examId,
    createdAt: exam.createdAt || Date.now(),
    createdBy: userId || 'local_teacher'
  };

  // 1. Save to LocalStorage immediately
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    const existing: ExamPaper[] = raw ? JSON.parse(raw) : [];
    const index = existing.findIndex(e => e.id === examId);
    if (index >= 0) {
      existing[index] = examToSave;
    } else {
      existing.unshift(examToSave);
    }
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(existing.slice(0, 50)));
  } catch (e) {
    console.warn('LocalStorage save failed:', e);
  }

  // 2. Save to Firestore if user logged in
  if (userId) {
    try {
      await setDoc(doc(db, 'users', userId, 'saved_exams', examId), examToSave);
    } catch (e) {
      console.warn('Firestore save failed:', e);
    }
  }

  // Also update active draft
  saveActiveDraftExam(examToSave);

  return examId;
};

export const loadUserSavedExams = async (userId?: string): Promise<ExamPaper[]> => {
  const localList: ExamPaper[] = [];

  // Load from local storage
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      localList.push(...JSON.parse(raw));
    }
  } catch (e) {
    console.warn('Error reading local exams:', e);
  }

  // If user is authenticated, query Firestore
  if (userId) {
    try {
      const q = query(
        collection(db, 'users', userId, 'saved_exams')
      );
      const snap = await getDocs(q);
      const firestoreList: ExamPaper[] = [];
      snap.forEach(docSnap => {
        firestoreList.push(docSnap.data() as ExamPaper);
      });

      // Merge unique exams by id
      const mergedMap = new Map<string, ExamPaper>();
      [...firestoreList, ...localList].forEach(ex => {
        if (ex.id && (!mergedMap.has(ex.id) || (Number(ex.createdAt) > Number(mergedMap.get(ex.id)?.createdAt)))) {
          mergedMap.set(ex.id, ex);
        }
      });

      return Array.from(mergedMap.values()).sort((a, b) => 
        Number(b.createdAt || 0) - Number(a.createdAt || 0)
      );
    } catch (e) {
      console.warn('Firestore fetch failed, returning local list:', e);
    }
  }

  return localList.sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
};

export const deleteSavedExamFromStorage = async (
  userId: string | undefined,
  examId: string
): Promise<void> => {
  // 1. Remove from local storage
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const existing: ExamPaper[] = JSON.parse(raw);
      const filtered = existing.filter(e => e.id !== examId);
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(filtered));
    }
  } catch (e) {
    console.warn('LocalStorage delete failed:', e);
  }

  // 2. Remove from Firestore
  if (userId) {
    try {
      await deleteDoc(doc(db, 'users', userId, 'saved_exams', examId));
    } catch (e) {
      console.warn('Firestore delete failed:', e);
    }
  }
};

export const saveActiveDraftExam = (exam: ExamPaper | null): void => {
  try {
    if (!exam) {
      localStorage.removeItem(ACTIVE_DRAFT_KEY);
    } else {
      localStorage.setItem(ACTIVE_DRAFT_KEY, JSON.stringify(exam));
    }
  } catch (e) {
    console.warn('Error saving active draft:', e);
  }
};

export const loadActiveDraftExam = (): ExamPaper | null => {
  try {
    const raw = localStorage.getItem(ACTIVE_DRAFT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    console.warn('Error loading active draft:', e);
    return null;
  }
};
