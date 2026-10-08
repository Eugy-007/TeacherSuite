import React, { useState, useRef, useMemo, useCallback, DragEvent } from 'react';
import { UploadCloud, FileText, CheckCircle2, AlertCircle, ArrowRight, BookOpen, Clock, Zap, GripVertical, Trash2, Sparkles, LayoutGrid, ChevronDown, ChevronUp } from 'lucide-react';
import { auth, db } from "../services/firebase";
import { parseTermlyOutline } from "../services/geminiService";
import { TermlyOutline, WeekOutline, TimetableEntry, LessonSlot } from '../types';
import { NACCA_SCHEMES, PREDEFINED_SCHEME_OPTIONS } from '../services/naccaSchemes';
import { doc, writeBatch, collection, getDocs } from 'firebase/firestore';
import { BouncingDots } from './ui/bouncing-dots';

// ─── Helpers ──────────────────────────────────────────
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

// ─── Types ────────────────────────────────────────────
import { BlackoutDate } from '../types';
interface MappedTopic {
  parentWeekNumber: string;
  topic: string;
  subTopic: string;
  objective: string;
}

interface MappedSlot {
  slotKey: string;
  weekNumber: number;
  dayName: string;
  dateString: string;
  dateObj: Date;
  entry: TimetableEntry;
  assignedTopic: MappedTopic | null;
  isBlackout?: boolean;
  blackoutReason?: string;
  isExamPrep?: boolean;
  isOverflow?: boolean;
}

interface TermlyPlannerProps {
  timetable: TimetableEntry[];
  lessons: LessonSlot[];
  onLessonsGenerated: (newSlots: LessonSlot[]) => void;
  onNavigateToDashboard: () => void;
}

// ─── Loading Messages ─────────────────────────────────
const LOADING_MESSAGES = [
  "Reading and organizing your curriculum...",
  "Extracting weekly topics and objectives...",
  "Mapping sub-topics to your schedule...",
  "Organizing termly pacing schedule...",
  "Almost there — polishing the results..."
];

// ─── Component ────────────────────────────────────────
export const TermlyPlanner: React.FC<TermlyPlannerProps> = ({
  timetable,
  lessons,
  onLessonsGenerated,
  onNavigateToDashboard
}) => {
  // Upload & Parse state
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [loadingMessage, setLoadingMessage] = useState(LOADING_MESSAGES[0]);
  const [error, setError] = useState<string | null>(null);
  const [outline, setOutline] = useState<TermlyOutline | null>(null);

  // Settings state
  const [skipMidterm, setSkipMidterm] = useState(false);
  const [reserveRevision, setReserveRevision] = useState(false);
  const [blackoutDates, setBlackoutDates] = useState<BlackoutDate[]>([]);

  // Fetch blackout dates
  React.useEffect(() => {
    const fetchBlackoutDates = async () => {
      try {
        const snapshot = await getDocs(collection(db, "school_calendar"));
        const dates: BlackoutDate[] = [];
        snapshot.forEach(doc => dates.push({ id: doc.id, ...doc.data() } as BlackoutDate));
        // If empty, supply a mock holiday for demonstration
        if (dates.length === 0) {
           dates.push({ date: new Date().toISOString().split('T')[0], reason: "Mock Public Holiday" });
        }
        setBlackoutDates(dates);
      } catch (err) {
        console.error("Failed to fetch blackout dates:", err);
      }
    };
    fetchBlackoutDates();
  }, []);

  // Mapping state
  const [mappedSlots, setMappedSlots] = useState<MappedSlot[]>([]);
  const [draggedWeek, setDraggedWeek] = useState<WeekOutline | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<string | null>(null);

  const [applyToAll, setApplyToAll] = useState(false);
  const [expandedWeeks, setExpandedWeeks] = useState<Record<number, boolean>>({ 1: true });
  
  const toggleWeek = (w: number) => {
    setExpandedWeeks(prev => ({ ...prev, [w]: !prev[w] }));
  };

  const toggleAllWeeks = (expand: boolean) => {
    const nextExpanded: Record<number, boolean> = {};
    for (let w = 1; w <= 12; w++) {
      nextExpanded[w] = expand;
    }
    setExpandedWeeks(nextExpanded);
  };

  // Auto-distribute when settings change
  React.useEffect(() => {
    if (outline) {
      handleAutoDistribute();
    }
  }, [skipMidterm, reserveRevision]);

  // Sync state
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncComplete, setSyncComplete] = useState(false);

  // Dropzone state
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ─── Term Dates (12 Weeks) ──────────────────────────────
  const termDatesInfo = useMemo(() => {
    const today = new Date();
    const dayOfWeek = today.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const daysToMonday = isWeekend ? (dayOfWeek === 0 ? 1 : 2) : (1 - dayOfWeek);

    const targetMonday = new Date(today);
    targetMonday.setDate(today.getDate() + daysToMonday);
    targetMonday.setHours(0, 0, 0, 0);

    const dates: { dayName: string; dateString: string; dateObj: Date; weekNumber: number }[] = [];
    const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
    
    // Generate 12 weeks
    for (let week = 0; week < 12; week++) {
      for (let i = 0; i < 5; i++) {
        const d = new Date(targetMonday);
        d.setDate(targetMonday.getDate() + (week * 7) + i);
        dates.push({ 
          dayName: DAYS[i], 
          dateString: d.toISOString().split('T')[0], 
          dateObj: d,
          weekNumber: week + 1
        });
      }
    }
    return { monday: targetMonday, dates };
  }, []);

  // ─── Initialize Mapping Slots ───────────────────────
  const initializeMappedSlots = useCallback(() => {
    const slots: MappedSlot[] = [];
    for (const dayInfo of termDatesInfo.dates) {
      const dayEntries = timetable.filter(t => t.dayOfWeek === dayInfo.dayName);
      // Sort dayEntries by time
      dayEntries.sort((a, b) => a.startTime.localeCompare(b.startTime));
      for (const entry of dayEntries) {
        slots.push({
          slotKey: `${dayInfo.weekNumber}-${dayInfo.dayName}-${entry.id}`,
          weekNumber: dayInfo.weekNumber,
          dayName: dayInfo.dayName,
          dateString: dayInfo.dateString,
          dateObj: dayInfo.dateObj,
          entry,
          assignedTopic: null
        });
      }
    }
    setMappedSlots(slots);
  }, [timetable, termDatesInfo]);

  // ─── Loading message rotator ────────────────────────
  const startLoadingRotation = useCallback(() => {
    let idx = 0;
    const interval = setInterval(() => {
      idx = (idx + 1) % LOADING_MESSAGES.length;
      setLoadingMessage(LOADING_MESSAGES[idx]);
    }, 3000);
    return interval;
  }, []);

  // ─── File Upload Handler ────────────────────────────
  const handleFileUpload = async (file: File) => {
    if (!auth.currentUser) {
      setError("You must be logged in to upload an outline.");
      return;
    }
    if (file.type !== "application/pdf" && !file.type.startsWith("image/")) {
      setError("Please upload a PDF or an Image file.");
      return;
    }

    setIsUploading(true);
    setError(null);
    setUploadProgress(5);
    const rotationInterval = startLoadingRotation();

    try {
      // Simulate progress ticks
      const progressInterval = setInterval(() => {
        setUploadProgress(prev => Math.min(prev + Math.random() * 8, 90));
      }, 1500);

      // Convert to base64
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = reject;
      });

      // Send to Gemini
      const extractedOutline = await parseTermlyOutline(base64Data, file.type);

      clearInterval(progressInterval);
      setUploadProgress(100);
      setOutline(extractedOutline);
      initializeMappedSlots();
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to process the outline.");
    } finally {
      clearInterval(rotationInterval);
      setIsUploading(false);
    }
  };

  // ─── Dropzone Handlers ──────────────────────────────
  const handleDropzoneEvent = (e: DragEvent<HTMLDivElement>, type: 'enter' | 'over' | 'leave' | 'drop') => {
    e.preventDefault();
    e.stopPropagation();
    if (type === 'enter' || type === 'over') setIsDragOver(true);
    if (type === 'leave') setIsDragOver(false);
    if (type === 'drop') {
      setIsDragOver(false);
      const file = e.dataTransfer.files?.[0];
      if (file) handleFileUpload(file);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFileUpload(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // ─── NaCCA Predefined Selection ─────────────────────
  const handleSelectPredefined = (schemeId: string) => {
    if (schemeId && NACCA_SCHEMES[schemeId]) {
      const parts = schemeId.split('_'); // e.g. "English", "KG1", "Term1"
      const subject = parts[0];
      const gradeLevel = parts[1];
      setOutline({ ...NACCA_SCHEMES[schemeId], subject, gradeLevel });
      initializeMappedSlots();
      setError(null);
    }
  };

  // ─── Drag & Drop: Topic → Slot ─────────────────────
  const handleDragStart = (week: WeekOutline) => setDraggedWeek(week);
  const handleDragEnd = () => { setDraggedWeek(null); setDragOverSlot(null); };

  const handleSlotDragOver = (e: DragEvent<HTMLDivElement>, slotKey: string) => {
    e.preventDefault();
    setDragOverSlot(slotKey);
  };

  const handleSlotDrop = (e: DragEvent<HTMLDivElement>, slotKey: string) => {
    e.preventDefault();
    setDragOverSlot(null);
    if (!draggedWeek) return;

    const newTopic: MappedTopic = {
      parentWeekNumber: draggedWeek.week_number,
      topic: draggedWeek.topic,
      subTopic: Array.isArray(draggedWeek.sub_topics) && draggedWeek.sub_topics.length > 0 ? draggedWeek.sub_topics.join(' · ') : draggedWeek.topic,
      objective: Array.isArray(draggedWeek.objectives) ? draggedWeek.objectives.join('; ') : ''
    };

    setMappedSlots(prev => {
      const targetSlot = prev.find(s => s.slotKey === slotKey);
      if (!targetSlot) return prev;

      if (applyToAll) {
        const targetBaseGrade = getBaseGrade(targetSlot.entry.gradeLevel);
        return prev.map(s => {
          if (
            isSubjectMatch(s.entry.subject, targetSlot.entry.subject) &&
            getBaseGrade(s.entry.gradeLevel) === targetBaseGrade
          ) {
            return { ...s, assignedTopic: newTopic };
          }
          return s;
        });
      }
      
      // Default: single mapping
      return prev.map(s =>
        s.slotKey === slotKey ? { ...s, assignedTopic: newTopic } : s
      );
    });
    setDraggedWeek(null);
  };

  const handleRemoveMapping = (slotKey: string) => {
    setMappedSlots(prev => prev.map(s =>
      s.slotKey === slotKey ? { ...s, assignedTopic: null, isOverflow: false } : s
    ));
  };

  const handleShiftDown = (slotKey: string) => {
    setMappedSlots(prev => {
      // 1. Identify all valid slots (non-blackout, non-examprep)
      const validSlotKeys = prev
        .filter(s => !s.isBlackout && !s.isExamPrep)
        .map(s => s.slotKey);

      const indexInValid = validSlotKeys.indexOf(slotKey);
      if (indexInValid === -1) return prev;

      // 2. Shift the assignedTopic of these valid slots
      const newSlots = prev.map(s => ({ ...s }));

      const topicsToShift = validSlotKeys.slice(indexInValid).map(key => {
        const slot = prev.find(s => s.slotKey === key);
        return slot ? slot.assignedTopic : null;
      });
      
      const lastValidKey = validSlotKeys[validSlotKeys.length - 1];
      const pushedOffTopic = topicsToShift[topicsToShift.length - 1];

      for (let i = indexInValid; i < validSlotKeys.length; i++) {
        const currentKey = validSlotKeys[i];
        const targetSlot = newSlots.find(s => s.slotKey === currentKey);
        if (targetSlot) {
          if (i === indexInValid) {
            targetSlot.assignedTopic = null;
          } else {
            targetSlot.assignedTopic = topicsToShift[i - indexInValid - 1];
          }
          targetSlot.isOverflow = false;
        }
      }

      // Handle the pushed off topic by making it overflow in the last valid slot
      if (pushedOffTopic) {
        const lastSlot = newSlots.find(s => s.slotKey === lastValidKey);
        if (lastSlot) {
          lastSlot.isOverflow = true;
          if (lastSlot.assignedTopic) {
            const baseSubTopic = lastSlot.assignedTopic.subTopic;
            const addedText = pushedOffTopic.subTopic;
            
            if (baseSubTopic.includes("Revision & Catch-up:")) {
              lastSlot.assignedTopic = {
                ...lastSlot.assignedTopic,
                subTopic: `${baseSubTopic}, ${addedText}`
              };
            } else {
              lastSlot.assignedTopic = {
                ...lastSlot.assignedTopic,
                subTopic: `${baseSubTopic} + Revision & Catch-up: ${addedText}`
              };
            }
          } else {
            lastSlot.assignedTopic = pushedOffTopic;
          }
        }
      }

      return newSlots;
    });
  };

  const handleShiftUp = (slotKey: string) => {
    setMappedSlots(prev => {
      const validSlotKeys = prev
        .filter(s => !s.isBlackout && !s.isExamPrep)
        .map(s => s.slotKey);

      const indexInValid = validSlotKeys.indexOf(slotKey);
      if (indexInValid === -1) return prev;

      const newSlots = prev.map(s => ({ ...s }));

      const topicsToShift = validSlotKeys.slice(indexInValid).map(key => {
        const slot = prev.find(s => s.slotKey === key);
        return slot ? slot.assignedTopic : null;
      });
      
      const lastValidKey = validSlotKeys[validSlotKeys.length - 1];
      const lastSlot = prev.find(s => s.slotKey === lastValidKey);
      
      let overflowTopics: string[] = [];
      if (lastSlot?.isOverflow && lastSlot.assignedTopic) {
        const sub = lastSlot.assignedTopic.subTopic;
        const match = sub.match(/\+ Revision & Catch-up:\s*(.*)/);
        if (match && match[1]) {
          overflowTopics = match[1].split(',').map(st => st.trim());
        }
      }

      for (let i = indexInValid; i < validSlotKeys.length; i++) {
        const currentKey = validSlotKeys[i];
        const targetSlot = newSlots.find(s => s.slotKey === currentKey);
        if (targetSlot) {
          if (i === validSlotKeys.length - 1) {
            if (overflowTopics.length > 0) {
              const nextTopicName = overflowTopics[0];
              const remainingOverflow = overflowTopics.slice(1);
              const originalTopic = lastSlot?.assignedTopic;
              
              targetSlot.assignedTopic = {
                parentWeekNumber: originalTopic?.parentWeekNumber || "",
                topic: originalTopic?.topic || "",
                subTopic: nextTopicName,
                objective: originalTopic?.objective || ""
              };
              
              if (remainingOverflow.length > 0) {
                targetSlot.isOverflow = true;
                targetSlot.assignedTopic.subTopic = `${nextTopicName} + Revision & Catch-up: ${remainingOverflow.join(', ')}`;
              } else {
                targetSlot.isOverflow = false;
              }
            } else {
              targetSlot.assignedTopic = null;
              targetSlot.isOverflow = false;
            }
          } else {
            targetSlot.assignedTopic = topicsToShift[i - indexInValid + 1] || null;
            targetSlot.isOverflow = false;
          }
        }
      }

      return newSlots;
    });
  };

  // ─── Auto-Distribute Topics ─────────────────────────
  const handleAutoDistribute = () => {
    if (!outline) return;

    const outlineSubject = outline.subject?.toLowerCase() || "";
    const isSubjectMatch = (slotSub: string) => {
      if (!outlineSubject) return true;
      if (!slotSub) return true;
      const a = outlineSubject;
      const b = slotSub.toLowerCase();
      if (a.includes(b) || b.includes(a)) return true;
      if (a.includes('math') && b.includes('math')) return true;
      if (a.includes('sci') && b.includes('sci')) return true;
      if (a.includes('eng') && b.includes('eng')) return true;
      return false;
    };

    // Flatten topics
    const flatTopics: MappedTopic[] = [];
    (outline.weeks || []).forEach(w => {
      if (Array.isArray(w.sub_topics) && w.sub_topics.length > 0) {
        w.sub_topics.forEach(sub => {
           flatTopics.push({
             parentWeekNumber: w.week_number,
             topic: w.topic,
             subTopic: sub,
             objective: Array.isArray(w.objectives) ? w.objectives.join('; ') : ''
           });
        });
      } else {
         flatTopics.push({
             parentWeekNumber: w.week_number,
             topic: w.topic,
             subTopic: w.topic,
             objective: Array.isArray(w.objectives) ? w.objectives.join('; ') : ''
         });
      }
    });

    let topicIdx = 0;
    let lastAssignedSlotIndex = -1;

    setMappedSlots(prev => {
      const newSlots = [...prev];
      for (let i = 0; i < newSlots.length; i++) {
        const slot = newSlots[i];
        const slotSubject = slot.entry.subject || "";
        
        if (!isSubjectMatch(slotSubject)) continue;

        // Check blackout
        const blackout = blackoutDates.find(b => b.date === slot.dateString);
        if (blackout) {
          newSlots[i] = { ...slot, isBlackout: true, blackoutReason: blackout.reason, assignedTopic: null };
          continue;
        }

        // Check Midterm
        if (skipMidterm && slot.weekNumber === 6) {
          newSlots[i] = { ...slot, isBlackout: true, blackoutReason: "Midterm Break", assignedTopic: null };
          continue;
        }

        // Check Revision
        if (reserveRevision && slot.weekNumber >= 11) {
          newSlots[i] = { ...slot, isExamPrep: true, assignedTopic: null };
          continue;
        }

        if (topicIdx < flatTopics.length) {
          newSlots[i] = { ...slot, assignedTopic: flatTopics[topicIdx], isBlackout: false, isExamPrep: false };
          lastAssignedSlotIndex = i;
          topicIdx++;
        } else {
          newSlots[i] = { ...slot, assignedTopic: null, isBlackout: false, isExamPrep: false };
        }
      }

      // Overflow Rule
      if (topicIdx < flatTopics.length && lastAssignedSlotIndex !== -1) {
         const remaining = flatTopics.slice(topicIdx).map(t => t.subTopic).join(', ');
         const lastSlot = newSlots[lastAssignedSlotIndex];
         newSlots[lastAssignedSlotIndex] = {
            ...lastSlot,
            isOverflow: true,
            assignedTopic: {
               ...lastSlot.assignedTopic!,
               subTopic: `${lastSlot.assignedTopic!.subTopic} + Revision & Catch-up: ${remaining}`
            }
         };
      }

      return newSlots;
    });

    if (outlineSubject && flatTopics.length > 0 && lastAssignedSlotIndex === -1) {
      setError(`No valid slots found in your timetable that match the subject "${outline.subject}".`);
    } else {
      setError(null);
    }
  };

  const handleClearAll = () => {
    setMappedSlots(prev => prev.map(s => ({ ...s, assignedTopic: null, isBlackout: false, isExamPrep: false, isOverflow: false, blackoutReason: undefined })));
  };

  // ─── Stats ──────────────────────────────────────────
  const mappedCount = mappedSlots.filter(s => s.assignedTopic || s.isExamPrep).length;
  const totalSlots = mappedSlots.length;

  // ─── Confirm & Sync (Batch Write) ───────────────────
  const handleConfirmSync = async () => {
    if (!auth.currentUser || !db) return;
    const slotsToSync = mappedSlots.filter(s => s.assignedTopic || s.isExamPrep);
    if (slotsToSync.length === 0) {
      setError("No topics have been mapped. Drag topics onto slots or use Auto-Distribute first.");
      return;
    }

    setIsSyncing(true);
    setError(null);

    try {
      const batch = writeBatch(db);
      const newSlots: LessonSlot[] = [];

      for (const mapped of slotsToSync) {
        const existingSlot = lessons.find(
          l => l.timetableEntryId === mapped.entry.id && l.date.startsWith(mapped.dateString)
        );
        const slotId = existingSlot?.id || (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2, 15));

        let topicTitle = "Exam Preparation";
        if (mapped.assignedTopic) {
           topicTitle = mapped.assignedTopic.subTopic;
        }

        const slot: LessonSlot = {
          id: slotId,
          date: mapped.dateObj.toISOString(),
          status: 'draft',
          timetableEntryId: mapped.entry.id,
          dayOfWeek: mapped.dayName,
          startTime: mapped.entry.startTime,
          endTime: mapped.entry.endTime,
          subject: mapped.entry.subject,
          gradeLevel: mapped.entry.gradeLevel,
          topic: topicTitle,
        };

        const docRef = doc(db, "users", auth.currentUser!.uid, "lessons", slotId);
        batch.set(docRef, slot, { merge: true });
        newSlots.push(slot);
      }

      // Also handle blackout dates? We should probably delete any existing lessons on those dates.
      const blackoutSlots = mappedSlots.filter(s => s.isBlackout);
      for (const bSlot of blackoutSlots) {
         const existingSlot = lessons.find(
            l => l.timetableEntryId === bSlot.entry.id && l.date.startsWith(bSlot.dateString)
         );
         if (existingSlot) {
            const docRef = doc(db, "users", auth.currentUser!.uid, "lessons", existingSlot.id);
            batch.delete(docRef);
         }
      }

      await batch.commit();
      onLessonsGenerated(newSlots);
      setSyncComplete(true);

      // Navigate to dashboard after brief celebration
      setTimeout(() => onNavigateToDashboard(), 2000);
    } catch (err: any) {
      console.error(err);
      setError("Failed to sync lessons. Please try again.");
    } finally {
      setIsSyncing(false);
    }
  };

  // ═══════════════════════════════════════════════════
  //  RENDER: Sync Complete
  // ═══════════════════════════════════════════════════
  if (syncComplete) {
    return (
      <div className="h-full w-full flex flex-col items-center justify-center bg-[#f6f8fc] dark:bg-[#080a10] animate-fade-in">
        <div className="text-center space-y-4">
          <div className="mx-auto w-20 h-20 bg-emerald-100 dark:bg-emerald-500/20 rounded-full flex items-center justify-center animate-scale-in">
            <CheckCircle2 size={40} className="text-emerald-600 dark:text-emerald-400" />
          </div>
          <h2 className="text-3xl font-black text-[#0f172a] dark:text-white">Sync Complete!</h2>
          <p className="text-[#64748b] dark:text-[#94a3b8] max-w-sm mx-auto">
            {mappedCount} lessons have been added to your dashboard as <span className="text-amber-500 font-bold">Drafts</span>. Redirecting you now...
          </p>
        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════
  //  RENDER: Upload / Loading State
  // ═══════════════════════════════════════════════════
  if (!outline) {
    return (
      <div className="h-full w-full flex flex-col items-center justify-center bg-[#f6f8fc] dark:bg-[#080a10] p-6 overflow-y-auto">
        <div className="max-w-lg w-full space-y-6">

          {/* Loading Overlay */}
          {isUploading && (
            <div className="bg-white dark:bg-[#111422] rounded-3xl p-8 shadow-lg ring-1 ring-slate-200 dark:ring-slate-700 text-center space-y-6 animate-fade-in">
              <div className="mx-auto w-16 h-16 bg-indigo-100 dark:bg-[#456ef4]/20 rounded-full flex items-center justify-center">
                <Sparkles size={32} className="text-[#3a5ed8] dark:text-[#00c0f3] animate-pulse" />
              </div>
              <div>
                <h3 className="text-xl font-black text-[#0f172a] dark:text-white mb-2">{loadingMessage}</h3>
                <p className="text-sm text-[#64748b] dark:text-[#94a3b8]">
                  Extracting topics, sub-topics, and objectives from your document.
                </p>
              </div>
              {/* Progress Bar */}
              <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-3 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#456ef4] via-purple-500 to-pink-500 rounded-full transition-all duration-700 ease-out"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
              <p className="text-xs text-[#94a3b8] font-semibold">{Math.round(uploadProgress)}% complete</p>
            </div>
          )}

          {/* Upload Card */}
          {!isUploading && (
            <div className="bg-white dark:bg-[#111422] rounded-3xl p-8 shadow-sm ring-1 ring-slate-200 dark:ring-slate-700 text-center space-y-6">
              <UploadCloud size={32} className="mx-auto text-slate-400" />
              <div>
                <h2 className="text-2xl font-black text-[#0f172a] dark:text-white mb-1">Curriculum Outline Sync</h2>
                <p className="text-[#64748b] dark:text-[#94a3b8] text-sm">
                  Upload your termly outline or select an official NaCCA Scheme to extract topics and map them to your weekly timetable.
                </p>
              </div>

              {error && (
                <div className="p-4 bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 text-sm font-semibold rounded-xl border border-red-100 dark:border-red-500/20 flex items-start gap-2 text-left">
                  <AlertCircle size={16} className="mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* NaCCA Dropdown */}
              <div className="text-left">
                <label className="block text-sm font-bold text-[#0f172a] dark:text-[#cbd5e1] mb-2">
                  <span className="inline-flex items-center gap-1.5"><BookOpen size={14} /> Use Official NaCCA Scheme</span>
                </label>
                <select
                  className="w-full bg-[#f6f8fc] dark:bg-[#080a10] border border-[#e1e7f0] dark:border-[#2a3154] rounded-xl px-4 py-3 text-sm font-semibold text-[#0f172a] dark:text-[#e2e8f0] outline-none focus:ring-2 focus:ring-[#456ef4] transition-all"
                  onChange={(e) => handleSelectPredefined(e.target.value)}
                  defaultValue=""
                >
                  <option value="" disabled>Select a scheme...</option>
                  <optgroup label="Kindergarten">
                    {PREDEFINED_SCHEME_OPTIONS.filter(o => o.id.includes('KG')).map(opt => (
                      <option key={opt.id} value={opt.id}>{opt.label}</option>
                    ))}
                  </optgroup>
                  <optgroup label="Primary 1–3">
                    {PREDEFINED_SCHEME_OPTIONS.filter(o => o.id.includes('_P1_') || o.id.includes('_P2_') || o.id.includes('_P3_')).map(opt => (
                      <option key={opt.id} value={opt.id}>{opt.label}</option>
                    ))}
                  </optgroup>
                  <optgroup label="Primary 4–6">
                    {PREDEFINED_SCHEME_OPTIONS.filter(o => o.id.includes('_P4_') || o.id.includes('_P5_') || o.id.includes('_P6_')).map(opt => (
                      <option key={opt.id} value={opt.id}>{opt.label}</option>
                    ))}
                  </optgroup>
                  <optgroup label="JHS 1">
                    {PREDEFINED_SCHEME_OPTIONS.filter(o => o.id.includes('JHS1')).map(opt => (
                      <option key={opt.id} value={opt.id}>{opt.label}</option>
                    ))}
                  </optgroup>
                  <optgroup label="JHS 2">
                    {PREDEFINED_SCHEME_OPTIONS.filter(o => o.id.includes('JHS2')).map(opt => (
                      <option key={opt.id} value={opt.id}>{opt.label}</option>
                    ))}
                  </optgroup>
                  <optgroup label="JHS 3">
                    {PREDEFINED_SCHEME_OPTIONS.filter(o => o.id.includes('JHS3')).map(opt => (
                      <option key={opt.id} value={opt.id}>{opt.label}</option>
                    ))}
                  </optgroup>
                </select>
              </div>

              {/* Divider */}
              <div className="flex items-center gap-4">
                <div className="h-px bg-slate-200 dark:bg-slate-700 flex-1"></div>
                <span className="text-xs font-bold text-[#94a3b8] uppercase">Or upload custom</span>
                <div className="h-px bg-slate-200 dark:bg-slate-700 flex-1"></div>
              </div>

              {/* Dropzone */}
              <div
                onDragEnter={(e) => handleDropzoneEvent(e, 'enter')}
                onDragOver={(e) => handleDropzoneEvent(e, 'over')}
                onDragLeave={(e) => handleDropzoneEvent(e, 'leave')}
                onDrop={(e) => handleDropzoneEvent(e, 'drop')}
                onClick={() => fileInputRef.current?.click()}
                className={`cursor-pointer border-2 border-dashed rounded-2xl p-8 transition-all duration-200 ${
                  isDragOver
                    ? 'border-[#456ef4] bg-indigo-50 dark:bg-[#456ef4]/10 scale-[1.02]'
                    : 'border-[#cbd5e1] dark:border-slate-600 hover:border-[#00c0f3] hover:bg-[#f6f8fc] dark:hover:bg-[#111422]/50'
                }`}
              >
                <input
                  type="file"
                  accept="application/pdf,image/*"
                  className="hidden"
                  ref={fileInputRef}
                  onChange={handleFileInputChange}
                />
                <div className="flex flex-col items-center gap-3">
                  <FileText size={28} className={isDragOver ? 'text-[#456ef4]' : 'text-[#94a3b8]'} />
                  <div>
                    <p className="text-sm font-bold text-[#0f172a] dark:text-[#cbd5e1]">
                      {isDragOver ? 'Drop your file here!' : 'Drag & drop your PDF or image here'}
                    </p>
                    <p className="text-xs text-[#94a3b8] mt-1">or click to browse · PDF, PNG, JPG supported</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════
  //  RENDER: Split-Screen Mapping UI
  // ═══════════════════════════════════════════════════
  // Group slots by week number, then by day
  const weeksArray = useMemo(() => {
    const weeks: { weekNumber: number; days: { dayName: string; dateString: string; slots: MappedSlot[] }[] }[] = [];
    
    for (let w = 1; w <= 12; w++) {
      const weekSlots = mappedSlots.filter(s => s.weekNumber === w);
      if (weekSlots.length === 0) continue;
      
      const daysMap: { [key: string]: MappedSlot[] } = {};
      weekSlots.forEach(s => {
        if (!daysMap[s.dateString]) {
          daysMap[s.dateString] = [];
        }
        daysMap[s.dateString].push(s);
      });
      
      const days = Object.keys(daysMap).map(dateStr => {
        const slots = daysMap[dateStr];
        return {
          dayName: slots[0].dayName,
          dateString: dateStr,
          slots
        };
      });
      
      days.sort((a, b) => a.dateString.localeCompare(b.dateString));
      
      weeks.push({
        weekNumber: w,
        days
      });
    }
    
    return weeks;
  }, [mappedSlots]);

  return (
    <div className="h-full w-full overflow-y-auto bg-[#f6f8fc] dark:bg-[#080a10] animate-fade-in">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-white/80 dark:bg-[#080a10]/80 backdrop-blur-lg border-b border-[#e1e7f0] dark:border-[#1e243d] px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-[#0f172a] dark:text-white flex items-center gap-2">
              <LayoutGrid size={22} className="text-[#456ef4]" /> Curriculum Outline Sync
            </h1>
            <p className="text-sm text-[#64748b] dark:text-[#94a3b8] mt-0.5">
              Drag topics from the outline onto your timetable slots, or auto-distribute them across your term.
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {/* Progress badge */}
            <div className={`px-3 py-1.5 rounded-full text-xs font-bold ${
              mappedCount === totalSlots && totalSlots > 0
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400'
                : 'bg-[#e1e7f0] text-[#334155] dark:bg-[#111422] dark:text-[#94a3b8]'
            }`}>
              {mappedCount}/{totalSlots} mapped
            </div>

            <label 
              className="flex items-center gap-2 mr-2 cursor-pointer group"
              onClick={(e) => { e.preventDefault(); setApplyToAll(!applyToAll); }}
            >
              <div className={`w-10 h-5 rounded-full p-0.5 transition-colors ${applyToAll ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'}`}>
                <div className={`w-4 h-4 rounded-full bg-white shadow-sm transform transition-transform ${applyToAll ? 'translate-x-5' : 'translate-x-0'}`}></div>
              </div>
              <span className="text-xs font-bold text-[#334155] dark:text-[#94a3b8] group-hover:text-[#0f172a] dark:group-hover:text-[#e2e8f0] transition-colors">
                Apply to all identical subjects
              </span>
            </label>

            <button onClick={handleAutoDistribute} className="px-4 py-2 bg-indigo-100 dark:bg-[#456ef4]/20 text-indigo-700 dark:text-[#00c0f3] rounded-xl text-sm font-bold hover:bg-indigo-200 dark:hover:bg-[#456ef4]/30 transition-all flex items-center gap-1.5">
              <Zap size={14} /> Auto-Distribute
            </button>
            <button onClick={handleClearAll} className="px-4 py-2 bg-[#e1e7f0] dark:bg-[#111422] text-[#334155] dark:text-[#94a3b8] rounded-xl text-sm font-bold hover:bg-slate-200 dark:hover:bg-slate-700 transition-all flex items-center gap-1.5">
              <Trash2 size={14} /> Clear All
            </button>
            <button onClick={() => { setOutline(null); setMappedSlots([]); setSyncComplete(false); }} className="px-4 py-2 bg-[#e1e7f0] dark:bg-[#111422] text-[#334155] dark:text-[#94a3b8] rounded-xl text-sm font-bold hover:bg-slate-200 dark:hover:bg-slate-700 transition-all">
              New Outline
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="max-w-7xl mx-auto px-6 pt-4">
          <div className="p-4 bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 text-sm font-semibold rounded-xl border border-red-100 dark:border-red-500/20 flex items-start gap-2">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto p-6">
        {/* Buffer Settings Card */}
        <div className="bg-white dark:bg-[#111422] rounded-3xl p-6 shadow-sm border border-[#e1e7f0] dark:border-[#2a3154] mb-6 flex flex-col md:flex-row gap-6 items-start md:items-center justify-between animate-fade-in">
          <div>
            <h3 className="text-base font-black text-[#0f172a] dark:text-white">Calendar Buffer Settings</h3>
            <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-0.5">Skip holidays, reserve revision periods, or handle term overflows automatically.</p>
          </div>
          <div className="flex items-center gap-6 flex-wrap">
            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={skipMidterm}
                onChange={(e) => setSkipMidterm(e.target.checked)}
                className="w-4 h-4 rounded border-[#cbd5e1] text-indigo-650 focus:ring-[#456ef4] bg-[#f6f8fc] dark:bg-[#080a10] border-slate-350 dark:border-[#2a3154]"
              />
              <span className="text-xs font-bold text-[#0f172a] dark:text-[#cbd5e1]">Skip Week 6 for Midterm</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={reserveRevision}
                onChange={(e) => setReserveRevision(e.target.checked)}
                className="w-4 h-4 rounded border-[#cbd5e1] text-indigo-650 focus:ring-[#456ef4] bg-[#f6f8fc] dark:bg-[#080a10] border-slate-350 dark:border-[#2a3154]"
              />
              <span className="text-xs font-bold text-[#0f172a] dark:text-[#cbd5e1]">Reserve last 2 weeks for Revision</span>
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

          {/* ── LEFT: Extracted Outline (Draggable Source) ── */}
          <div className="lg:col-span-4">
            <div className="bg-white dark:bg-[#111422] rounded-2xl shadow-sm border border-[#e1e7f0] dark:border-[#2a3154] sticky top-24 overflow-hidden">
              <div className="px-5 py-4 border-b border-[#e1e7f0] dark:border-[#2a3154]">
                <h3 className="text-base font-black text-[#0f172a] dark:text-white flex items-center gap-2">
                  <FileText size={16} className="text-[#456ef4]" /> Extracted Outline
                </h3>
                <p className="text-xs text-[#94a3b8] mt-0.5">{(outline?.weeks || []).length} weeks found · Drag topics to the right →</p>
              </div>
              <div className="max-h-[calc(100vh-220px)] overflow-y-auto p-3 space-y-2 custom-scrollbar">
                {(outline?.weeks || []).map((week, idx) => (
                  <div
                    key={idx}
                    draggable
                    onDragStart={() => handleDragStart(week)}
                    onDragEnd={handleDragEnd}
                    className={`p-3 rounded-xl border cursor-grab active:cursor-grabbing transition-all group hover:shadow-md ${
                      draggedWeek === week
                        ? 'border-[#456ef4] bg-indigo-50 dark:bg-[#456ef4]/10 shadow-lg scale-[1.02]'
                        : 'border-[#e1e7f0] dark:border-[#2a3154] bg-[#f6f8fc] dark:bg-[#080a10] hover:border-[#00c0f3] dark:hover:border-[#456ef4]/40'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <GripVertical size={16} className="text-[#cbd5e1] dark:text-[#334155] mt-0.5 shrink-0 group-hover:text-[#00c0f3] transition-colors" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-[10px] font-bold text-[#3a5ed8] dark:text-[#00c0f3] bg-indigo-100 dark:bg-[#456ef4]/20 px-1.5 py-0.5 rounded">{week.week_number}</span>
                        </div>
                        <p className="text-sm font-bold text-[#0f172a] dark:text-[#e2e8f0] leading-tight">{week.topic}</p>
                        <p className="text-xs text-[#94a3b8] mt-1 truncate">{Array.isArray(week.sub_topics) ? week.sub_topics.join(' · ') : ''}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ── RIGHT: Weekly Schedule Preview (Drop Targets) ── */}
          <div className="lg:col-span-8 space-y-4">
            {timetable.length === 0 ? (
              <div className="bg-white dark:bg-[#111422] rounded-2xl border border-[#e1e7f0] dark:border-[#2a3154] p-12 text-center">
                <AlertCircle className="text-[#cbd5e1] dark:text-[#334155] mx-auto mb-4" size={40} />
                <p className="text-[#64748b] dark:text-[#94a3b8] font-medium">
                  You haven't set up your timetable yet. Set one up on the Dashboard first.
                </p>
                <button onClick={onNavigateToDashboard} className="mt-4 px-5 py-2.5 bg-indigo-100 dark:bg-[#456ef4]/20 text-indigo-700 dark:text-[#00c0f3] rounded-xl font-bold text-sm hover:bg-indigo-200 dark:hover:bg-[#456ef4]/30 transition-all">
                  Go to Dashboard
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between mb-4 bg-[#e1e7f0]/50 dark:bg-[#111422]/40 p-3 rounded-xl border border-[#e1e7f0]/50 dark:border-[#2a3154]/50">
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#334155] dark:text-[#cbd5e1]">Termly Calendar ({weeksArray.length} Weeks)</h3>
                  <div className="flex gap-2">
                    <button
                      onClick={() => toggleAllWeeks(true)}
                      className="px-2.5 py-1 bg-white hover:bg-[#f6f8fc] dark:bg-[#111422] dark:hover:bg-slate-700 text-[10px] font-bold rounded-lg border border-[#e1e7f0] dark:border-[#2a3154] text-slate-650 dark:text-[#cbd5e1] transition-all active:scale-95"
                    >
                      Expand All
                    </button>
                    <button
                      onClick={() => toggleAllWeeks(false)}
                      className="px-2.5 py-1 bg-white hover:bg-[#f6f8fc] dark:bg-[#111422] dark:hover:bg-slate-700 text-[10px] font-bold rounded-lg border border-[#e1e7f0] dark:border-[#2a3154] text-slate-650 dark:text-[#cbd5e1] transition-all active:scale-95"
                    >
                      Collapse All
                    </button>
                  </div>
                </div>

                <div className="space-y-4">
                  {weeksArray.map((weekObj) => {
                    const isExpanded = !!expandedWeeks[weekObj.weekNumber];
                    const weekMappedCount = weekObj.days.reduce((acc, d) => acc + d.slots.filter(s => s.assignedTopic || s.isExamPrep).length, 0);
                    const weekTotalCount = weekObj.days.reduce((acc, d) => acc + d.slots.length, 0);

                    return (
                      <div key={weekObj.weekNumber} className="bg-white dark:bg-[#111422] rounded-2xl border border-[#e1e7f0] dark:border-[#2a3154] overflow-hidden shadow-sm">
                        {/* Week Accordion Header */}
                        <button
                          onClick={() => toggleWeek(weekObj.weekNumber)}
                          className="w-full px-5 py-4 bg-[#f6f8fc] dark:bg-[#111422]/50 hover:bg-[#e1e7f0] dark:hover:bg-[#111422] flex items-center justify-between border-b border-[#e1e7f0] dark:border-[#2a3154] transition-all"
                        >
                          <div className="flex items-center gap-3">
                            <span className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-[#456ef4]/20 text-indigo-700 dark:text-[#00c0f3] font-bold flex items-center justify-center text-xs">
                              W{weekObj.weekNumber}
                            </span>
                            <div className="text-left">
                              <h4 className="text-sm font-black text-[#0f172a] dark:text-white">Week {weekObj.weekNumber}</h4>
                              <span className="text-[10px] text-[#64748b] dark:text-[#94a3b8] font-medium">
                                {weekObj.days[0].dateString} to {weekObj.days[weekObj.days.length - 1].dateString}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-xs font-bold text-[#64748b]">
                              {weekMappedCount}/{weekTotalCount} mapped
                            </span>
                            <ChevronDown
                              size={16}
                              className={`text-[#94a3b8] transform transition-transform duration-200 ${isExpanded ? 'rotate-180' : 'rotate-0'}`}
                            />
                          </div>
                        </button>

                        {/* Week Days & Slots */}
                        {isExpanded && (
                          <div className="p-4 space-y-4 bg-[#f6f8fc]/20 dark:bg-[#080a10]/10">
                            {weekObj.days.map((day) => (
                              <div key={day.dateString} className="space-y-2">
                                <div className="flex items-center justify-between px-2 pt-1">
                                  <span className="text-xs font-black text-[#334155] dark:text-slate-350 uppercase tracking-wider">{day.dayName}</span>
                                  <span className="text-[10px] text-[#94a3b8] font-medium">{day.dateString}</span>
                                </div>
                                
                                <div className="space-y-2 pl-2 border-l border-[#e1e7f0] dark:border-[#2a3154]">
                                  {day.slots.map((slot) => {
                                    if (slot.isBlackout) {
                                      return (
                                        <div
                                          key={slot.slotKey}
                                          className="rounded-xl border-2 border-red-200 dark:border-red-950/30 bg-red-50/40 dark:bg-red-950/10 p-3"
                                        >
                                          <div className="flex justify-between items-center mb-1">
                                            <div className="flex items-center gap-2">
                                              <Clock size={12} className="text-red-400" />
                                              <span className="text-xs font-bold text-red-500">{slot.entry.startTime} – {slot.entry.endTime}</span>
                                            </div>
                                            <span className="text-[10px] font-black uppercase bg-red-105 dark:bg-red-950/50 text-red-700 dark:text-red-400 px-2 py-0.5 rounded-full">
                                              {slot.entry.subject} · {slot.entry.gradeLevel}
                                            </span>
                                          </div>
                                          <div className="flex items-center gap-1.5 mt-2 text-red-650 dark:text-red-400">
                                            <AlertCircle size={14} className="shrink-0" />
                                            <p className="text-xs font-bold">{slot.blackoutReason || 'Public Holiday (No Lesson)'}</p>
                                          </div>
                                        </div>
                                      );
                                    }

                                    if (slot.isExamPrep) {
                                      return (
                                        <div
                                          key={slot.slotKey}
                                          className="rounded-xl border-2 border-indigo-200 dark:border-indigo-950/30 bg-indigo-50/30 dark:bg-indigo-950/10 p-3"
                                        >
                                          <div className="flex justify-between items-center mb-1">
                                            <div className="flex items-center gap-2">
                                              <Clock size={12} className="text-[#00c0f3]" />
                                              <span className="text-xs font-bold text-[#456ef4]">{slot.entry.startTime} – {slot.entry.endTime}</span>
                                            </div>
                                            <span className="text-[10px] font-black uppercase bg-indigo-100 dark:bg-indigo-950/50 text-indigo-700 dark:text-[#00c0f3] px-2 py-0.5 rounded-full">
                                              {slot.entry.subject} · {slot.entry.gradeLevel}
                                            </span>
                                          </div>
                                          <div className="flex items-center gap-1.5 mt-2 text-indigo-650 dark:text-[#00c0f3]">
                                            <BookOpen size={14} className="shrink-0" />
                                            <p className="text-xs font-bold">Exam Preparation / Revision Week</p>
                                          </div>
                                        </div>
                                      );
                                    }

                                    return (
                                      <div
                                        key={slot.slotKey}
                                        onDragOver={(e) => handleSlotDragOver(e, slot.slotKey)}
                                        onDragLeave={() => setDragOverSlot(null)}
                                        onDrop={(e) => handleSlotDrop(e, slot.slotKey)}
                                        className={`rounded-xl border-2 transition-all duration-200 ${
                                          dragOverSlot === slot.slotKey
                                            ? 'border-[#456ef4] bg-indigo-50 dark:bg-[#456ef4]/10 scale-[1.01]'
                                            : slot.assignedTopic
                                              ? 'border-emerald-250 dark:border-emerald-500/30 bg-emerald-50/50 dark:bg-emerald-500/5'
                                              : 'border-dashed border-slate-205 dark:border-[#2a3154] bg-[#f6f8fc]/50 dark:bg-[#080a10]/50'
                                        }`}
                                      >
                                        <div className="p-3">
                                          <div className="flex items-center justify-between mb-2">
                                            <div className="flex items-center gap-2">
                                              <Clock size={12} className="text-[#94a3b8]" />
                                              <span className="text-xs font-bold text-[#64748b]">{slot.entry.startTime} – {slot.entry.endTime}</span>
                                            </div>
                                            <span className="text-xs font-bold bg-indigo-100 dark:bg-[#456ef4]/20 text-indigo-700 dark:text-[#00c0f3] px-2 py-0.5 rounded-full">
                                              {slot.entry.subject} · {slot.entry.gradeLevel}
                                            </span>
                                          </div>

                                          {slot.assignedTopic ? (
                                            <div className="flex items-start justify-between gap-2">
                                              <div className="flex-1 min-w-0">
                                                <p className="text-sm font-bold text-slate-850 dark:text-[#e2e8f0] flex items-center gap-1.5">
                                                  <BookOpen size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                                                  {slot.assignedTopic.topic}
                                                </p>
                                                <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-1 pl-5">
                                                  <span className="font-semibold">Subtopic:</span> {slot.assignedTopic.subTopic}
                                                </p>
                                                {slot.isOverflow && (
                                                  <div className="mt-1.5 pl-5">
                                                    <span className="inline-block px-1.5 py-0.5 bg-amber-100 dark:bg-amber-500/25 text-amber-800 dark:text-amber-300 text-[9px] font-bold rounded uppercase">
                                                      Overflow Block
                                                    </span>
                                                  </div>
                                                )}
                                              </div>
                                              <div className="flex items-center gap-1 shrink-0">
                                                <button
                                                  onClick={() => handleShiftUp(slot.slotKey)}
                                                  title="Shift Topic Up"
                                                  className="p-1 hover:bg-[#e1e7f0] dark:hover:bg-slate-700 rounded-lg text-[#94a3b8] hover:text-[#456ef4] transition-colors"
                                                >
                                                  <ChevronUp size={14} />
                                                </button>
                                                <button
                                                  onClick={() => handleShiftDown(slot.slotKey)}
                                                  title="Shift Topic Down"
                                                  className="p-1 hover:bg-[#e1e7f0] dark:hover:bg-slate-700 rounded-lg text-[#94a3b8] hover:text-[#456ef4] transition-colors"
                                                >
                                                  <ChevronDown size={14} />
                                                </button>
                                                <button
                                                  onClick={() => handleRemoveMapping(slot.slotKey)}
                                                  title="Remove Assignment"
                                                  className="p-1 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg text-[#94a3b8] hover:text-red-555 transition-colors"
                                                >
                                                  <Trash2 size={14} />
                                                </button>
                                              </div>
                                            </div>
                                          ) : (
                                            <div className="flex items-center justify-center py-3 text-[#cbd5e1] dark:text-[#334155]">
                                              <p className="text-xs font-medium">Drop a topic here</p>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* ── Confirm & Sync Button ── */}
                <div className="sticky bottom-0 bg-gradient-to-t from-slate-50 via-slate-50 to-transparent dark:from-slate-900 dark:via-slate-900 pt-6 pb-4">
                  <button
                    onClick={handleConfirmSync}
                    disabled={isSyncing || mappedCount === 0}
                    className="w-full py-4 bg-gradient-to-r from-[#3a5ed8] to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-black rounded-2xl transition-all shadow-lg shadow-[#456ef4]/25 flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed text-base"
                  >
                    {isSyncing ? (
                      <>
                        <BouncingDots className="w-1.5 h-1.5 bg-current" />
                        Syncing {mappedCount} lessons to your dashboard...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={20} />
                        Confirm & Sync {mappedCount} {mappedCount === 1 ? 'Lesson' : 'Lessons'} to Dashboard
                      </>
                    )}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
