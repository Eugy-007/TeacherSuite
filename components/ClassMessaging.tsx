import React, { useState, useEffect, useRef } from 'react';
import { useDialog } from './GlobalDialogContext';
import { useToast } from './GlobalToastContext';
import { ThemeColors } from '../themes';
import { db, auth, storage } from '../services/firebase';
import { collection, query, limit, getDocs, addDoc, setDoc, onSnapshot, doc, updateDoc, documentId, where, writeBatch, deleteDoc, collectionGroup } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { Search, Send, Loader2, PlaySquare, CheckCircle2, MessageSquare, AlertCircle, Paperclip, Users, Check, CheckCheck, Image as ImageIcon, Trash2, ArrowLeft, Edit2, X, ChevronRight } from 'lucide-react';
import { StudentMessage, HistoryEntry, BroadcastMessage } from '../types';

const formatStudentDisplayName = (fullName: string): string => {
  if (!fullName) return 'Student';
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 0) return 'Student';
  return parts.slice(0, 2).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
};

interface ClassMessagingProps {
  theme: ThemeColors;
  history: HistoryEntry[];
}

export const ClassMessaging: React.FC<ClassMessagingProps> = ({ theme, history }) => {
  const { confirm } = useDialog();
  const { showSuccess, showError } = useToast();
  const [students, setStudents] = useState<{id: string, name: string, avatar: string, realName?: string}[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [rosterTab, setRosterTab] = useState<'conversations' | 'unread' | 'all'>('conversations');
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  
  const [selectedStudent, setSelectedStudent] = useState<string | null>('all_students');
  const [messageBody, setMessageBody] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  
  const [isSending, setIsSending] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [success, setSuccess] = useState(false);
  
  const [messages, setMessages] = useState<StudentMessage[]>([]);
  const [broadcasts, setBroadcasts] = useState<BroadcastMessage[]>([]);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});
  const [lastMessages, setLastMessages] = useState<Record<string, StudentMessage>>({});
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editBody, setEditBody] = useState('');
  
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = '48px';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 128)}px`;
    }
  }, [messageBody]);
  const [isEditingBroadcast, setIsEditingBroadcast] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Single collectionGroup listener for unread counts & last messages across all students
  useEffect(() => {
    if (!auth.currentUser || students.length === 0) return;
    const currentUid = auth.currentUser.uid;
    const q = query(collectionGroup(db, 'messages'), limit(150));
    
    const unsub = onSnapshot(q, (snap) => {
      const counts: Record<string, number> = {};
      const latest: Record<string, StudentMessage> = {};

      snap.docs.forEach(docSnap => {
        const msg = docSnap.data() as StudentMessage;
        if (msg.teacherId && msg.teacherId !== currentUid) return;
        
        const studentId = docSnap.ref.parent.parent?.id;
        if (!studentId) return;

        if (!msg.read && msg.senderRole === 'student') {
          counts[studentId] = (counts[studentId] || 0) + 1;
        }

        if (!latest[studentId] || msg.sentAt > latest[studentId].sentAt) {
          latest[studentId] = msg;
        }
      });

      setUnreadCounts(counts);
      setLastMessages(latest);
    }, (err) => {
      console.warn("CollectionGroup listener fallback:", err);
    });
    return () => unsub();
  }, [students]);

  useEffect(() => {
    if (!selectedStudent) {
      setMessages([]);
      return;
    }
    const q = query(collection(db, 'student_profiles', selectedStudent, 'messages'), limit(100));
    const unsub = onSnapshot(q, (snap) => {
      const allMsgs = snap.docs.map(d => ({ id: d.id, ...d.data() } as StudentMessage));
      const myMsgs = allMsgs.filter(m => !m.teacherId || m.teacherId === auth.currentUser?.uid);
      const sortedMsgs = myMsgs.sort((a, b) => a.sentAt - b.sentAt);
      setMessages(sortedMsgs);
      
      // Guard against infinite update loops on pending local writes
      if (!snap.metadata.hasPendingWrites) {
        myMsgs.forEach(m => {
          if (!m.read && m.senderRole === 'student' && m.id) {
            updateDoc(doc(db, 'student_profiles', selectedStudent, 'messages', m.id), { read: true }).catch(console.error);
          }
        });
      }
    });
    return () => unsub();
  }, [selectedStudent]);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, broadcasts, selectedStudent]);

  useEffect(() => {
    if (!auth.currentUser) return;
    const q = query(collection(db, 'users', auth.currentUser.uid, 'broadcasts'));
    const unsub = onSnapshot(q, (snap) => {
      const bcasts = snap.docs.map(d => ({ id: d.id, ...d.data() } as BroadcastMessage));
      bcasts.sort((a, b) => a.sentAt - b.sentAt);
      setBroadcasts(bcasts);
    });
    return () => unsub();
  }, [auth.currentUser?.uid]);

  useEffect(() => {
    const fetchStudents = async () => {
      try {
        if (!auth.currentUser) {
          setStudents([]);
          setIsLoading(false);
          return;
        }

        const teacherUid = auth.currentUser.uid;
        const studentIds = new Set<string>();

        // 1. Collect student IDs from history quiz entries
        const quizResults = history.filter(h => h.type === 'quiz_result');
        quizResults.forEach(entry => {
          const qz = entry.data;
          if (qz.students) {
            Object.values(qz.students).forEach((s: any) => {
              if (s.profileId) studentIds.add(s.profileId);
            });
          }
        });

        // 2. Query active_quizzes for this teacher to extract active student profile IDs
        try {
          const activeQuizzesQuery = query(
            collection(db, 'active_quizzes'),
            where('teacherId', '==', teacherUid)
          );
          const activeSnap = await getDocs(activeQuizzesQuery);
          activeSnap.docs.forEach(d => {
            const data = d.data();
            if (data.students) {
              Object.values(data.students).forEach((s: any) => {
                if (s.profileId) studentIds.add(s.profileId);
              });
            }
          });
        } catch (e) {
          console.warn("Active quizzes lookup for teacher failed:", e);
        }

        // 3. Query student_profiles where assignedTeacherId or teacherId matches teacherUid
        try {
          const profileQuery = query(
            collection(db, 'student_profiles'),
            where('teacherId', '==', teacherUid)
          );
          const profileSnap = await getDocs(profileQuery);
          profileSnap.docs.forEach(d => studentIds.add(d.id));
        } catch (e) {
          // teacherId index might not exist on student_profiles in all environments
        }

        const targetIds = Array.from(studentIds);
        if (targetIds.length === 0) {
          setStudents([]);
          setIsLoading(false);
          return;
        }

        const fetchedStudentsMap = new Map<string, {id: string, name: string, avatar: string, realName?: string}>();

        // 4. Batch fetch student profile details for target IDs (max 30 per Firestore 'in' query)
        for (let i = 0; i < targetIds.length; i += 30) {
          const batch = targetIds.slice(i, i + 30);
          const q = query(
            collection(db, 'student_profiles'),
            where(documentId(), 'in', batch)
          );
          const snapshot = await getDocs(q);
          snapshot.docs.forEach(docSnap => {
            const data = docSnap.data();
            fetchedStudentsMap.set(docSnap.id, {
              id: docSnap.id,
              name: data.name || 'Unknown Student',
              avatar: data.avatar || 'Nova',
              realName: data.realName
            });
          });
        }

        const studentList = Array.from(fetchedStudentsMap.values()).sort((a, b) => a.name.localeCompare(b.name));
        setStudents(studentList);
      } catch (e) {
        console.error("Failed to load teacher students", e);
      } finally {
        setIsLoading(false);
      }
    };
    fetchStudents();
  }, [history, auth.currentUser?.uid]);

  const videoId = youtubeUrl.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([^&?\n]{11})/)?.[1];

  const handleSend = async () => {
    if (!selectedStudent || (!messageBody.trim() && !imageFile)) return;
    setIsSending(true);
    setSuccess(false);

    try {
      let uploadedImageUrl: string | null = null;
      if (imageFile && auth.currentUser) {
        setIsUploading(true);
        const storageRef = ref(storage, `messaging_images/${auth.currentUser.uid}/${Date.now()}_${imageFile.name}`);
        await uploadBytes(storageRef, imageFile);
        uploadedImageUrl = await getDownloadURL(storageRef);
        setIsUploading(false);
      }

      if (selectedStudent === 'all_students') {
        // Broadcast to all students
        const broadcastRef = doc(collection(db, 'users', auth.currentUser!.uid, 'broadcasts'));
        const broadcastId = broadcastRef.id;

        await setDoc(broadcastRef, {
          body: messageBody.trim(),
          youtubeUrl: youtubeUrl.trim() || null,
          imageUrl: uploadedImageUrl,
          sentAt: Date.now(),
          readCount: 0,
          totalStudents: students.length
        });
        
        // Firestore batch allows up to 500 writes. 2 writes per student + 1 broadcast = ~249 students per batch.
        let batch = writeBatch(db);
        let count = 0;

        for (const student of students) {
          if (count >= 490) {
            await batch.commit();
            batch = writeBatch(db);
            count = 0;
          }

          const messagesRef = doc(collection(db, 'student_profiles', student.id, 'messages'));
          batch.set(messagesRef, {
            teacherId: auth.currentUser?.uid,
            senderName: auth.currentUser?.displayName || 'Teacher',
            senderRole: 'teacher',
            body: messageBody.trim(),
            youtubeUrl: youtubeUrl.trim() || null,
            imageUrl: uploadedImageUrl,
            broadcastId: broadcastId,
            sentAt: Date.now(),
            read: false,
            isBroadcast: true
          });
          count++;
          
          const notifsRef = doc(collection(db, 'student_profiles', student.id, 'notifications'));
          batch.set(notifsRef, {
            title: 'Class Announcement',
            body: 'You have a new announcement from your teacher.',
            type: 'message',
            read: false,
            broadcastId: broadcastId,
            createdAt: Date.now()
          });
          count++;
        }
        
        if (count > 0) {
          await batch.commit();
        }
      } else {
        // Direct message
        const messagesRef = collection(db, 'student_profiles', selectedStudent, 'messages');
        await addDoc(messagesRef, {
          teacherId: auth.currentUser?.uid,
          senderName: auth.currentUser?.displayName || 'Teacher',
          senderRole: 'teacher',
          body: messageBody.trim(),
          youtubeUrl: youtubeUrl.trim() || null,
          imageUrl: uploadedImageUrl,
          sentAt: Date.now(),
          read: false
        });
        
        const notifsRef = collection(db, 'student_profiles', selectedStudent, 'notifications');
        await addDoc(notifsRef, {
          title: 'New Message from Teacher',
          body: 'You have received a new direct message.',
          type: 'message',
          read: false,
          createdAt: Date.now()
        });
      }
      
      setSuccess(true);
      setMessageBody('');
      setYoutubeUrl('');
      setImageFile(null);
      setShowAttachMenu(false);
      
      // Textarea height is managed by useEffect
      
      setTimeout(() => setSuccess(false), 3000);
    } catch (e) {
      console.error("Failed to send message", e);
      showError("Failed to send message. Check console.");
    } finally {
      setIsSending(false);
      setIsUploading(false);
    }
  };

  const handleDeleteBroadcast = async (broadcastId: string) => {
    if (!(await confirm("Are you sure you want to delete this broadcast? It will be removed from all students' inboxes."))) return;
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'users', auth.currentUser!.uid, 'broadcasts', broadcastId));
      
      const promises = students.map(async (student) => {
        const msgQ = query(collection(db, 'student_profiles', student.id, 'messages'), where('broadcastId', '==', broadcastId));
        const msgSnap = await getDocs(msgQ);
        msgSnap.docs.forEach(d => batch.delete(d.ref));
        
        const notifQ = query(collection(db, 'student_profiles', student.id, 'notifications'), where('broadcastId', '==', broadcastId));
        const notifSnap = await getDocs(notifQ);
        notifSnap.docs.forEach(d => batch.delete(d.ref));
      });
      await Promise.all(promises);
      
      await batch.commit();
    } catch (e) {
      console.error("Failed to delete broadcast:", e);
      showError("Failed to delete broadcast completely. Check console.");
    }
  };

  const handleDeleteDirectMessage = async (msgId: string) => {
    if (!selectedStudent || selectedStudent === 'all_students') return;
    if (!(await confirm("Are you sure you want to delete this message?"))) return;
    try {
      await deleteDoc(doc(db, 'student_profiles', selectedStudent, 'messages', msgId));
    } catch (e) {
      console.error("Failed to delete message", e);
      showError("Failed to delete message. Check console.");
    }
  };

  const handleSaveEdit = async () => {
    if (!editingMessageId) return;
    if (!editBody.trim()) {
      if (isEditingBroadcast) {
        await handleDeleteBroadcast(editingMessageId);
      } else {
        await handleDeleteDirectMessage(editingMessageId);
      }
      setEditingMessageId(null);
      setEditBody('');
      setIsEditingBroadcast(false);
      return;
    }
    
    try {
      if (isEditingBroadcast) {
        const batch = writeBatch(db);
        batch.update(doc(db, 'users', auth.currentUser!.uid, 'broadcasts', editingMessageId), {
          body: editBody.trim(),
          editedAt: Date.now()
        });
        const promises = students.map(async (student) => {
          const msgQ = query(collection(db, 'student_profiles', student.id, 'messages'), where('broadcastId', '==', editingMessageId));
          const msgSnap = await getDocs(msgQ);
          msgSnap.docs.forEach(d => batch.update(d.ref, { body: editBody.trim(), editedAt: Date.now() }));
        });
        await Promise.all(promises);
        await batch.commit();
      } else {
        if (!selectedStudent || selectedStudent === 'all_students') return;
        await updateDoc(doc(db, 'student_profiles', selectedStudent, 'messages', editingMessageId), {
          body: editBody.trim(),
          editedAt: Date.now()
        });
      }
      setEditingMessageId(null);
      setEditBody('');
      setIsEditingBroadcast(false);
    } catch (e) {
      console.error("Failed to update message", e);
      showError("Failed to update message. Check console.");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSaveEdit();
    } else if (e.key === 'Escape') {
      setEditingMessageId(null);
      setEditBody('');
      setIsEditingBroadcast(false);
    }
  };

  const activeStudentsCount = students.filter(s => !!lastMessages[s.id] || (unreadCounts[s.id] || 0) > 0).length;
  const unreadStudentsCount = students.filter(s => (unreadCounts[s.id] || 0) > 0).length;

  const filteredStudents = students.filter(s => {
    const nameMatch = (s.name || '').toLowerCase().includes(searchTerm.toLowerCase()) || 
                      (s.realName || '').toLowerCase().includes(searchTerm.toLowerCase());
    if (!nameMatch) return false;
    
    if (rosterTab === 'conversations' && !searchTerm) {
      return !!lastMessages[s.id] || (unreadCounts[s.id] || 0) > 0;
    }
    if (rosterTab === 'unread' && !searchTerm) {
      return (unreadCounts[s.id] || 0) > 0;
    }
    return true;
  });

  return (
    <div className={`p-4 lg:p-6 w-full h-[calc(100vh-80px)] flex flex-col ${theme.textBody}`}>
      <div className={`flex items-center gap-3 mb-4 lg:mb-6 shrink-0 ${selectedStudent ? 'hidden lg:flex' : 'flex'}`}>
        <div className={`w-10 h-10 lg:w-12 lg:h-12 rounded-xl flex items-center justify-center ${theme.primaryBg} text-white shadow-md`}>
          <MessageSquare size={20} className="lg:hidden" />
          <MessageSquare size={24} className="hidden lg:block" />
        </div>
        <div>
          <h1 className="text-2xl lg:text-3xl font-black text-slate-900 tracking-tight">Class Messaging</h1>
          <p className="text-sm text-slate-600">Communicate directly with your students</p>
        </div>
      </div>

      {/* Two-column Split Layout filling remaining horizontal space */}
      <div className="flex-1 flex flex-col lg:flex-row rounded-2xl lg:rounded-3xl border border-slate-200 bg-white shadow-sm overflow-hidden min-h-0">
        {/* Student Roster Sidebar: fixed w-80 or w-96 */}
        <div className={`w-full lg:w-80 xl:w-96 flex flex-col shrink-0 border-r border-slate-200 bg-slate-50/50 ${selectedStudent ? 'hidden lg:flex' : 'flex'} h-full min-h-0`}>
          <div className="p-4 border-b border-slate-200 shrink-0">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base sm:text-lg font-bold text-slate-900">Messages</h2>
              <span className="text-xs font-semibold bg-slate-100 px-2.5 py-0.5 rounded-full text-slate-600 border border-slate-200">
                {students.length} Students
              </span>
            </div>

            {/* Roster Filter Tabs - Accessible WCAG AA Contrast */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl mb-3 border border-slate-200 text-xs font-semibold shrink-0">
              <button
                type="button"
                onClick={() => setRosterTab('conversations')}
                className={`flex-1 py-1.5 rounded-lg transition-all ${
                  rosterTab === 'conversations'
                    ? 'bg-white text-indigo-700 font-bold shadow-xs border border-slate-200'
                    : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                💬 Active ({activeStudentsCount})
              </button>
              <button
                type="button"
                onClick={() => setRosterTab('unread')}
                className={`flex-1 py-1.5 rounded-lg transition-all relative ${
                  rosterTab === 'unread'
                    ? 'bg-white text-rose-700 font-bold shadow-xs border border-rose-200'
                    : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                🔴 Unread ({unreadStudentsCount})
              </button>
              <button
                type="button"
                onClick={() => setRosterTab('all')}
                className={`flex-1 py-1.5 rounded-lg transition-all ${
                  rosterTab === 'all'
                    ? 'bg-white text-indigo-700 font-bold shadow-xs border border-slate-200'
                    : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                👥 All ({students.length})
              </button>
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder={rosterTab === 'conversations' ? "Search active chats..." : "Search all students..."}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
              />
            </div>
          </div>
          
          <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
            {isLoading ? (
              <div className="flex items-center justify-center h-32">
                <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
              </div>
            ) : filteredStudents.length === 0 ? (
              rosterTab === 'conversations' && !searchTerm ? (
                <div className="text-center py-8 px-4">
                  <div className="w-12 h-12 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-2 border border-indigo-100">
                    <MessageSquare size={24} />
                  </div>
                  <p className="text-xs font-bold text-slate-800 mb-1">No Active Chat Threads</p>
                  <p className="text-[11px] text-slate-600 mb-3">Click 'All' below to message any student in your class.</p>
                  <button 
                    type="button"
                    onClick={() => setRosterTab('all')}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs shadow-xs transition-all active:scale-95"
                  >
                    Show All Students ({students.length})
                  </button>
                </div>
              ) : (
                <div className="text-center py-8 text-xs text-slate-500 font-medium">No students found.</div>
              )
            ) : (
              <>
                {/* Broadcast Option */}
                {!searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSelectedStudent('all_students')}
                    className={`w-full flex items-center gap-3 p-3 mb-1.5 rounded-xl transition-all border text-left ${
                      selectedStudent === 'all_students'
                        ? 'bg-indigo-600 text-white border-transparent shadow-xs'
                        : 'bg-indigo-50/60 hover:bg-indigo-100/70 border-indigo-100 text-slate-900'
                    }`}
                  >
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      selectedStudent === 'all_students' ? 'bg-white/20 text-white' : 'bg-indigo-100 text-indigo-600'
                    }`}>
                      <Users size={20} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="font-bold block text-sm leading-snug">All Students</span>
                      <span className={`text-xs block truncate ${selectedStudent === 'all_students' ? 'text-indigo-100' : 'text-slate-600'}`}>
                        Broadcast Announcement
                      </span>
                    </div>
                  </button>
                )}
                
                {filteredStudents.map(student => (
                  <button
                    key={student.id}
                    type="button"
                    onClick={() => setSelectedStudent(student.id)}
                    className={`w-full flex items-center gap-3 p-2.5 rounded-xl transition-all border text-left ${
                      selectedStudent === student.id
                        ? 'bg-indigo-600 text-white border-transparent shadow-xs'
                        : 'border-transparent hover:bg-white hover:border-slate-200 text-slate-900'
                    }`}
                  >
                    <div className="relative shrink-0">
                      <img 
                        src={`https://api.navii.dev/avatar/${student.avatar}?size=64&tileBg=auto`} 
                        alt={student.name}
                        className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 object-cover"
                      />
                      {unreadCounts[student.id] > 0 && (
                        <div className="absolute -top-1 -right-1 w-4 h-4 bg-rose-500 rounded-full flex items-center justify-center text-[10px] text-white font-bold shadow-xs">
                          {unreadCounts[student.id]}
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-baseline mb-0.5">
                        <span className={`font-semibold text-sm truncate block ${selectedStudent === student.id ? 'text-white' : 'text-slate-900'}`}>
                          {formatStudentDisplayName(student.realName || student.name)}
                        </span>
                        {lastMessages[student.id] && (
                          <span className={`text-[10px] shrink-0 ml-2 ${selectedStudent === student.id ? 'text-indigo-200' : 'text-slate-500'}`}>
                            {new Date(lastMessages[student.id].sentAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                          </span>
                        )}
                      </div>
                      {lastMessages[student.id] ? (
                        <p className={`text-xs truncate ${
                          selectedStudent === student.id
                            ? 'text-indigo-100'
                            : unreadCounts[student.id] > 0
                            ? 'font-bold text-slate-900'
                            : 'text-slate-600'
                        }`}>
                          {lastMessages[student.id].senderRole === 'teacher' ? 'You: ' : ''}{lastMessages[student.id].body || 'Sent an attachment'}
                        </p>
                      ) : (
                        <p className={`text-xs italic ${selectedStudent === student.id ? 'text-indigo-200' : 'text-slate-400'}`}>
                          No messages yet
                        </p>
                      )}
                    </div>
                  </button>
                ))}
              </>
            )}
          </div>
        </div>

        {/* Chat Area */}
        <div className={`flex-1 flex flex-col bg-white overflow-hidden ${!selectedStudent ? 'hidden lg:flex' : 'flex'} h-full min-h-0`}>
          {selectedStudent ? (
            <div className="flex-1 flex flex-col relative h-full min-h-0">
              {/* Chat Header */}
              <div className="px-4 lg:px-6 py-3 lg:py-4 border-b border-slate-200 shrink-0 flex items-center gap-3 lg:gap-4 bg-white">
                <button 
                  type="button"
                  onClick={() => setSelectedStudent(null)}
                  className="lg:hidden p-2 -ml-2 rounded-lg hover:bg-slate-100 text-slate-600 transition-colors"
                >
                  <ArrowLeft size={20} />
                </button>
                {selectedStudent === 'all_students' ? (
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center shadow-xs shrink-0">
                    <Users size={20} />
                  </div>
                ) : (
                  <img 
                    src={`https://api.navii.dev/avatar/${students.find(s => s.id === selectedStudent)?.avatar}?size=64&tileBg=auto`} 
                    alt="Student"
                    className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 shrink-0 object-cover"
                  />
                )}
                <div className="min-w-0">
                  <h2 className="text-base lg:text-lg font-bold text-slate-900 leading-tight truncate">
                    {selectedStudent === 'all_students' ? 'All Students' : formatStudentDisplayName(students.find(s => s.id === selectedStudent)?.name || 'Student')}
                  </h2>
                  <p className="text-xs text-slate-500 truncate">
                    {selectedStudent === 'all_students' ? 'Broadcast Announcement' : 'Direct Message'}
                  </p>
                </div>
              </div>

              {/* Chat Messages */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 custom-scrollbar flex flex-col">
                {selectedStudent === 'all_students' ? (
                  <>
                    <div className="m-auto flex flex-col items-center justify-center text-center py-6 px-4">
                      <div className="w-16 h-16 bg-indigo-50 text-indigo-600 border border-indigo-100 rounded-full flex items-center justify-center mb-4 shadow-xs">
                        <Users size={32} />
                      </div>
                      <h3 className="text-xl font-bold text-slate-900 mb-2">Class Announcement</h3>
                      <p className="max-w-md mx-auto text-sm text-slate-600 leading-relaxed">
                        Messages sent here will be delivered to <strong className="text-slate-800">all {students.length} students</strong> individually. 
                        Student replies will appear in their respective direct message threads.
                      </p>
                    </div>
                    {broadcasts.map(msg => {
                      const vidId = msg.youtubeUrl?.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([^&?\n]{11})/)?.[1];
                      return (
                        <div key={msg.id} className="flex justify-end">
                          <div className={`max-w-[70%] rounded-2xl p-4 shadow-sm border ${theme.primaryBg} text-white border-transparent rounded-tr-sm`}>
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
                              <p className="whitespace-pre-wrap text-[15px]">{msg.body}</p>
                            )}
                            
                            {msg.imageUrl && (
                              <button 
                                type="button"
                                onClick={() => setLightboxImage(msg.imageUrl!)} 
                                className="block mt-3 rounded-lg overflow-hidden relative group bg-black/20 text-left w-full cursor-zoom-in"
                              >
                                <img src={msg.imageUrl} alt="Attachment" className="w-full h-auto object-contain max-h-64 transition-transform group-hover:scale-102" />
                              </button>
                            )}
                            
                            {vidId && (
                              <a href={`https://youtube.com/watch?v=${vidId}`} target="_blank" rel="noopener noreferrer" className="block mt-3 rounded-lg overflow-hidden relative group">
                                <img src={`https://img.youtube.com/vi/${vidId}/hqdefault.jpg`} alt="Video" className="w-full h-auto aspect-video object-cover" />
                                <div className="absolute inset-0 bg-black/30 flex items-center justify-center group-hover:bg-black/10 transition-colors">
                                  <PlaySquare size={32} className="text-white drop-shadow-lg" />
                                </div>
                              </a>
                            )}
                            <div className="text-[10px] mt-2 flex items-center font-medium justify-end text-white/70">
                              {msg.editedAt && <span className="mr-2 italic opacity-75">(edited)</span>}
                              <span className="mr-2">Read by {msg.readCount}/{msg.totalStudents}</span>
                              {new Date(msg.sentAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                              <span className="ml-1.5 flex items-center">
                                {msg.readCount === msg.totalStudents && msg.totalStudents > 0 ? (
                                  <CheckCheck size={14} className="text-blue-300 drop-shadow-sm" />
                                ) : (
                                  <Check size={14} className="opacity-70" />
                                )}
                              </span>
                              <button 
                                onClick={() => {
                                  setEditingMessageId(msg.id);
                                  setEditBody(msg.body);
                                  setIsEditingBroadcast(true);
                                }}
                                className="ml-3 hover:text-white transition-colors opacity-70 hover:opacity-100"
                                title="Edit broadcast"
                              >
                                <Edit2 size={14} />
                              </button>
                              <button 
                                onClick={() => handleDeleteBroadcast(msg.id)}
                                className="ml-2 hover:text-red-400 transition-colors opacity-70 hover:opacity-100"
                                title="Delete broadcast"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </>
                ) : messages.length === 0 ? (
                  <div className="m-auto flex flex-col items-center justify-center text-center py-12 px-4">
                    <div className="w-16 h-16 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
                      <MessageSquare size={32} />
                    </div>
                    <p className="text-slate-800 font-bold text-sm mb-1">No messages yet</p>
                    <p className="text-slate-600 text-xs mb-4">Send a quick greeting or lesson note to start the conversation!</p>
                    <button
                      type="button"
                      onClick={() => {
                        setMessageBody("Hello! Hope you're doing well. Let me know if you need any help with your schoolwork!");
                        textareaRef.current?.focus();
                      }}
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs shadow-xs transition-all active:scale-95"
                    >
                      Say Hello 👋
                    </button>
                  </div>
                ) : (
                  messages.map(msg => {
                    const isTeacher = msg.senderRole === 'teacher' || !msg.senderRole;
                    const vidId = msg.youtubeUrl?.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([^&?\n]{11})/)?.[1];
                    
                    return (
                      <div key={msg.id} className={`flex ${isTeacher ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[70%] rounded-2xl p-4 shadow-sm border ${
                          isTeacher 
                          ? `${theme.primaryBg} text-white border-transparent rounded-tr-sm` 
                          : `${theme.accentBorder} bg-black/5 dark:bg-white/5 rounded-tl-sm`
                        }`}>
                          {editingMessageId === msg.id ? (
                            <div className="w-full min-w-[200px]">
                              <textarea
                                value={editBody}
                                onChange={(e) => setEditBody(e.target.value)}
                                onKeyDown={handleKeyDown}
                                className={`w-full p-2 rounded mb-2 text-sm custom-scrollbar ${isTeacher ? 'text-black' : 'bg-transparent border'}`}
                                rows={Math.max(3, Math.min(editBody.split('\n').length, 10))}
                              />
                              <div className="flex justify-end gap-2">
                                <button onClick={() => setEditingMessageId(null)} className={`text-xs px-2 py-1 rounded border ${isTeacher ? 'border-white/30 hover:bg-white/10' : 'opacity-80 hover:opacity-100'} transition-colors`}>Cancel</button>
                                <button 
                                  onClick={handleSaveEdit} 
                                  disabled={!editBody.trim()}
                                  className={`text-xs font-bold px-2 py-1 rounded border transition-colors ${!editBody.trim() ? 'opacity-50 cursor-not-allowed border-transparent' : isTeacher ? 'border-white/50 bg-white/20 hover:bg-white/30' : 'hover:bg-white/10'}`}
                                >
                                  Save
                                </button>
                              </div>
                            </div>
                          ) : (
                            <p className="whitespace-pre-wrap text-[15px]">{msg.body}</p>
                          )}
                          
                          {msg.imageUrl && (
                            <button 
                              type="button"
                              onClick={() => setLightboxImage(msg.imageUrl!)} 
                              className="block mt-3 rounded-lg overflow-hidden relative group bg-black/20 text-left w-full cursor-zoom-in"
                            >
                              <img src={msg.imageUrl} alt="Attachment" className="w-full h-auto object-contain max-h-64 transition-transform group-hover:scale-102" />
                            </button>
                          )}
                          
                          {vidId && (
                            <a href={`https://youtube.com/watch?v=${vidId}`} target="_blank" rel="noopener noreferrer" className="block mt-3 rounded-lg overflow-hidden relative group">
                              <img src={`https://img.youtube.com/vi/${vidId}/hqdefault.jpg`} alt="Video" className="w-full h-auto aspect-video object-cover" />
                              <div className="absolute inset-0 bg-black/30 flex items-center justify-center group-hover:bg-black/10 transition-colors">
                                <PlaySquare size={32} className="text-white drop-shadow-lg" />
                              </div>
                            </a>
                          )}
                          <div className={`text-[10px] mt-2 flex items-center font-medium ${isTeacher ? 'justify-end text-white/70' : 'justify-start opacity-50'}`}>
                            {msg.editedAt && <span className="mr-2 italic opacity-75">(edited)</span>}
                            {new Date(msg.sentAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                            {isTeacher && (
                              <span className="ml-1.5 flex items-center">
                                {msg.read ? (
                                  <CheckCheck size={14} className="text-blue-300 drop-shadow-sm" />
                                ) : (
                                  <Check size={14} className="opacity-70" />
                                )}
                              </span>
                            )}
                            {isTeacher && (
                              <>
                                <button 
                                  onClick={() => {
                                    setEditingMessageId(msg.id);
                                    setEditBody(msg.body);
                                    setIsEditingBroadcast(false);
                                  }}
                                  className="ml-3 hover:text-white transition-colors opacity-70 hover:opacity-100"
                                  title="Edit message"
                                >
                                  <Edit2 size={14} />
                                </button>
                                <button 
                                  onClick={() => handleDeleteDirectMessage(msg.id)}
                                  className="ml-2 hover:text-red-400 transition-colors opacity-70 hover:opacity-100"
                                  title="Delete message"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Streamlined Message Input Bar: Unified Bottom Dock */}
              <div className="p-3 sm:p-4 border-t border-slate-200 bg-slate-50/70 shrink-0 space-y-2.5">
                {/* Media Attachment Tray */}
                {showAttachMenu && (
                  <div className="p-3 rounded-2xl border border-slate-200 bg-white shadow-xs space-y-2">
                    <div className="flex gap-2 items-center">
                      <PlaySquare size={18} className="text-red-500 shrink-0" />
                      <input 
                        type="text" 
                        placeholder="Paste YouTube Link (optional)..." 
                        value={youtubeUrl}
                        onChange={(e) => setYoutubeUrl(e.target.value)}
                        className="flex-1 text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800 placeholder:text-slate-400"
                      />
                      {youtubeUrl && (
                        <button 
                          type="button"
                          onClick={() => setYoutubeUrl('')} 
                          className="text-slate-400 hover:text-slate-600 text-xs px-1"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <div className="flex gap-2 items-center">
                      <ImageIcon size={18} className="text-slate-500 shrink-0" />
                      <label className="flex-1 text-xs cursor-pointer hover:underline flex items-center justify-between text-slate-700">
                        <span className="truncate max-w-[220px]">{imageFile ? imageFile.name : 'Upload an image...'}</span>
                        {imageFile && (
                          <button 
                            type="button"
                            onClick={(e) => { e.preventDefault(); setImageFile(null); }} 
                            className="text-rose-600 text-xs font-bold px-2 py-0.5 bg-rose-50 rounded border border-rose-200"
                          >
                            Remove
                          </button>
                        )}
                        <input 
                          type="file" 
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            if (e.target.files && e.target.files[0]) {
                              const file = e.target.files[0];
                              if (file.size > 5 * 1024 * 1024) {
                                showError("Image is too large. Please select an image under 5MB.");
                                return;
                              }
                              setImageFile(file);
                            }
                          }}
                        />
                      </label>
                    </div>
                  </div>
                )}

                {/* Quick Teacher Response Chips (WCAG AA Contrast) */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1 custom-scrollbar">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 shrink-0">Quick:</span>
                  {[
                    { label: "🌟 Great job!", text: "🌟 Great job on your work! Keep up the fantastic effort." },
                    { label: "⏰ Homework Due", text: "⏰ Reminder: Please remember to submit your assigned homework before the deadline!" },
                    { label: "💬 Need Help?", text: "💬 Feel free to message me here if you have any questions or need help with the topic!" },
                    { label: "🎉 Outstanding!", text: "🎉 Outstanding performance on your latest quiz! Super proud of your progress!" }
                  ].map((chip, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setMessageBody(chip.text)}
                      className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 border border-slate-200 text-xs font-medium shrink-0 transition-all active:scale-95 shadow-xs"
                    >
                      {chip.label}
                    </button>
                  ))}
                  <div className="h-4 w-px bg-slate-200 shrink-0 mx-1" />
                  {['👍', '🎉', '❤️', '💡', '🚀', '⭐'].map((emoji, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setMessageBody(prev => prev + ' ' + emoji)}
                      className="w-7 h-7 rounded-full bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 border border-slate-200 text-xs font-medium shrink-0 flex items-center justify-center transition-transform hover:scale-110 active:scale-95 shadow-xs"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>

                {/* Unified Input Container: flush paperclip, textarea, clear disabled vs active send button */}
                <div className="flex items-end gap-2 bg-white border border-slate-200 rounded-2xl p-1.5 sm:p-2 shadow-xs focus-within:border-indigo-500 focus-within:ring-1 focus-within:ring-indigo-500 transition-all">
                  <button 
                    type="button"
                    onClick={() => setShowAttachMenu(!showAttachMenu)}
                    title="Attach image or link"
                    className={`p-2 rounded-xl transition-colors shrink-0 ${
                      showAttachMenu || imageFile || youtubeUrl 
                        ? 'bg-indigo-50 text-indigo-600' 
                        : 'text-slate-500 hover:text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Paperclip size={20} />
                  </button>
                  <textarea
                    id="message-input"
                    ref={textareaRef}
                    value={messageBody}
                    onChange={(e) => setMessageBody(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    placeholder="Message..."
                    rows={1}
                    className="flex-1 resize-none min-h-[38px] max-h-32 py-2 px-2 text-sm bg-transparent border-none outline-none text-slate-900 placeholder:text-slate-400 custom-scrollbar"
                  />
                  <button
                    type="button"
                    onClick={handleSend}
                    disabled={(!messageBody.trim() && !imageFile) || isSending}
                    className={`h-9 w-9 sm:h-10 sm:w-10 rounded-xl flex items-center justify-center shrink-0 transition-all ${
                      (messageBody.trim() || imageFile) && !isSending
                        ? 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-xs cursor-pointer active:scale-95'
                        : 'bg-slate-200 text-slate-400 cursor-not-allowed opacity-80'
                    }`}
                  >
                    {isSending ? (
                      <Loader2 size={18} className="animate-spin" />
                    ) : (
                      <Send size={18} />
                    )}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Empty Chat State - Accessible WCAG AA Contrast */
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 relative overflow-hidden bg-slate-50/40">
              <div className="relative z-10 max-w-md mx-auto">
                <div className="w-16 h-16 mx-auto rounded-3xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-5 border border-indigo-100 shadow-xs">
                  <MessageSquare size={32} />
                </div>
                <h3 className="text-xl sm:text-2xl font-black text-slate-900 mb-2">Class Communication Center</h3>
                <p className="text-slate-600 font-medium text-xs sm:text-sm leading-relaxed mb-6">
                  Choose a student from the roster on the left or send a broadcast announcement to your entire class.
                </p>

                {/* Quick Action Announcement Templates */}
                <div className="grid grid-cols-1 gap-2.5 w-full text-left">
                  <button 
                    type="button"
                    onClick={() => {
                      setSelectedStudent('all_students');
                      setMessageBody("📢 Class Reminder: Please review your assigned homework tasks on the student portal today!");
                    }}
                    className="p-3.5 rounded-2xl bg-white hover:bg-indigo-50/50 border border-slate-200 hover:border-indigo-300 transition-all group flex items-center justify-between active:scale-95 shadow-xs"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">📢</span>
                      <div>
                        <span className="font-bold text-slate-900 text-sm block group-hover:text-indigo-700 transition-colors">Class Announcement</span>
                        <span className="text-slate-600 text-xs font-medium">Broadcast reminder to all students</span>
                      </div>
                    </div>
                    <ChevronRight size={18} className="text-slate-400 group-hover:text-indigo-600 transition-colors" />
                  </button>

                  <button 
                    type="button"
                    onClick={() => {
                      setSelectedStudent('all_students');
                      setMessageBody("📚 Upcoming Quiz Notice: Get ready for our upcoming interactive quiz module!");
                    }}
                    className="p-3.5 rounded-2xl bg-white hover:bg-indigo-50/50 border border-slate-200 hover:border-indigo-300 transition-all group flex items-center justify-between active:scale-95 shadow-xs"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">📚</span>
                      <div>
                        <span className="font-bold text-slate-900 text-sm block group-hover:text-indigo-700 transition-colors">Quiz & Task Alert</span>
                        <span className="text-slate-600 text-xs font-medium">Notify class about upcoming interactive quizzes</span>
                      </div>
                    </div>
                    <ChevronRight size={18} className="text-slate-400 group-hover:text-indigo-600 transition-colors" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedStudent('all_students')}
                    className="mt-2 w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs sm:text-sm shadow-xs transition-all active:scale-95 flex items-center justify-center gap-2"
                  >
                    <Users size={16} />
                    <span>Open Class Announcement</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Image Lightbox Modal */}
      {lightboxImage && (
        <div 
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xl flex items-center justify-center p-4 animate-fade-in"
        >
          <button 
            onClick={() => setLightboxImage(null)}
            className="absolute top-6 right-6 p-3 rounded-full bg-white/10 hover:bg-white/20 text-white transition-all"
          >
            <X size={24} />
          </button>
          <img 
            src={lightboxImage} 
            alt="Enlarged attachment"
            className="max-w-full max-h-[90vh] object-contain rounded-2xl shadow-2xl border border-white/10"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
};
