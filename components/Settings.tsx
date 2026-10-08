import React, { useState, useRef } from 'react';
import { useDialog } from './GlobalDialogContext';
import { useToast } from './GlobalToastContext';
import { User, signOut, updateProfile } from 'firebase/auth';
import { auth, db, storage, requestFCMToken, messaging } from '../services/firebase';
import { doc, setDoc, updateDoc, deleteField } from 'firebase/firestore';
import { deleteToken } from 'firebase/messaging';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { ThemeColors, themes, isDarkTheme } from '../themes';
import { 
  Settings as SettingsIcon, LogOut, Moon, Sun, User as UserIcon, Edit2, Camera, Check, X, RefreshCcw, 
  Bell, BookOpen, Sparkles, Database, Download, ShieldCheck, Cpu, Sliders, Globe, Layers, 
  CheckCircle2, ChevronRight, Cloud, PanelLeftClose, PanelLeftOpen, Pin, PinOff,
  GraduationCap, Calendar, Clock, Users, Wrench, Brain, Lightbulb, Palette, Eye, Target, 
  ShieldAlert, MessageSquare, HelpCircle, Compass, FileText, SlidersHorizontal, Zap,
  Flame, CheckSquare, Square, Info
} from 'lucide-react';

import { 
  EDUCATION_STAGES, 
  GHANAIAN_LANGUAGES, 
  getSubjectsForGrade, 
  getRecentClassSubjects, 
  saveRecentClassSubject 
} from '../data/subjectPresets';

interface UserProfile {
  schoolName?: string;
  assignedClass?: string;
  mascotSeed?: number;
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
}

interface SettingsProps {
  user: User | null;
  currentTheme: ThemeColors;
  setCurrentTheme: (theme: ThemeColors) => void;
  onLogout: () => void;
  subscriptionExpiryDate?: Date | null;
  userProfile?: UserProfile;
  setUserProfile?: React.Dispatch<React.SetStateAction<UserProfile>>;
  forceDefaultMascot?: boolean;
  onOpenSchoolAdminPortal?: () => void;
}

export const Settings: React.FC<SettingsProps> = ({ 
  user, 
  currentTheme, 
  setCurrentTheme,
  onLogout,
  subscriptionExpiryDate,
  userProfile = {},
  setUserProfile,
  forceDefaultMascot,
  onOpenSchoolAdminPortal
}) => {
  const { confirm } = useDialog();
  const { showSuccess, showError } = useToast();
  const [activeTab, setActiveTab] = useState<'profile' | 'teaching' | 'ai' | 'notifications' | 'appearance' | 'data'>('profile');
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editName, setEditName] = useState('');
  const [editSchool, setEditSchool] = useState('');
  const [editClass, setEditClass] = useState('');
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [localMascotSeed, setLocalMascotSeed] = useState(userProfile?.mascotSeed || 0);
  const [isRefreshingMascot, setIsRefreshingMascot] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [themeFilter, setThemeFilter] = useState<'all' | 'dark' | 'light'>('all');
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>(
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );

  // Teaching & Curriculum Defaults States
  const [defaultGrade, setDefaultGrade] = useState(userProfile?.defaultGrade || 'Grade 4');
  const [defaultSubject, setDefaultSubject] = useState(userProfile?.defaultSubject || 'Science');
  const [curriculumStandard, setCurriculumStandard] = useState(userProfile?.curriculumStandard || 'Ghana NaCCA / GES Aligned');
  const [defaultDuration, setDefaultDuration] = useState(userProfile?.defaultDuration || '60 mins');
  const [defaultTerm, setDefaultTerm] = useState(userProfile?.defaultTerm || 'Term 1');
  const [academicYear, setAcademicYear] = useState(userProfile?.academicYear || '2025/2026');
  const [classSize, setClassSize] = useState(userProfile?.classSize || '35');
  const [recentClassPairs, setRecentClassPairs] = useState(() => getRecentClassSubjects());

  const handleGradeChange = (newGrade: string) => {
    setDefaultGrade(newGrade);
    const stageSubjects = getSubjectsForGrade(newGrade);
    if (!stageSubjects.some(s => s.toLowerCase() === defaultSubject.toLowerCase())) {
      setDefaultSubject(stageSubjects[0] || 'Mathematics');
    }
  };
  const [defaultDays, setDefaultDays] = useState<string[]>(
    userProfile?.defaultDays && userProfile.defaultDays.length > 0 
      ? userProfile.defaultDays 
      : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']
  );
  const [availableTLMs, setAvailableTLMs] = useState<string[]>(
    userProfile?.availableTLMs && userProfile.availableTLMs.length > 0
      ? userProfile.availableTLMs
      : [
          'Whiteboard & Dry-Erase Markers',
          'Science Lab Kits & Reagents',
          'Digital Projector / Smart TV',
          'Math Manipulatives & Geometry Sets'
        ]
  );

  // AI Assistant Preferences States
  const [aiTone, setAiTone] = useState(userProfile?.aiTone || 'NaCCA Standards-Master (GES Official)');
  const [pedagogyFramework, setPedagogyFramework] = useState(userProfile?.pedagogyFramework || '5E Instructional Model');
  const [cognitiveRigor, setCognitiveRigor] = useState(userProfile?.cognitiveRigor || 'Balanced (Application & Analysis)');
  const [autoDifferentiate, setAutoDifferentiate] = useState(userProfile?.autoDifferentiate ?? true);
  const [enableTeacherScriptDialogue, setEnableTeacherScriptDialogue] = useState(userProfile?.enableTeacherScriptDialogue ?? true);
  const [enableMisconceptionsAlert, setEnableMisconceptionsAlert] = useState(userProfile?.enableMisconceptionsAlert ?? true);
  const [enableCompetenciesTagging, setEnableCompetenciesTagging] = useState(userProfile?.enableCompetenciesTagging ?? true);
  const [selectedCompetencies, setSelectedCompetencies] = useState<string[]>(
    userProfile?.selectedCompetencies && userProfile.selectedCompetencies.length > 0
      ? userProfile.selectedCompetencies
      : [
          'Critical Thinking & Problem Solving',
          'Creativity & Innovation',
          'Communication & Collaboration',
          'Cultural Identity & Global Citizenship',
          'Digital Literacy'
        ]
  );
  const [showPromptPreview, setShowPromptPreview] = useState(false);

  // Desktop Side Drawer & Workspace Preferences
  const [sidebarCollapsedPref, setSidebarCollapsedPref] = useState(() => {
    try {
      return localStorage.getItem('teacherSuite_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [sidebarPinnedPref, setSidebarPinnedPref] = useState(() => {
    try {
      const saved = localStorage.getItem('teacherSuite_sidebar_pinned');
      return saved !== null ? saved === 'true' : true;
    } catch {
      return true;
    }
  });

  const handleUpdateSidebarCollapsePref = (collapsed: boolean) => {
    setSidebarCollapsedPref(collapsed);
    try {
      localStorage.setItem('teacherSuite_sidebar_collapsed', String(collapsed));
      window.dispatchEvent(new StorageEvent('storage', { key: 'teacherSuite_sidebar_collapsed', newValue: String(collapsed) }));
    } catch (e) {
      // ignore
    }
    showSuccess(collapsed ? "Default PC view set to Compact Icon Rail." : "Default PC view set to Expanded Sidebar.");
  };

  const handleUpdateSidebarPinnedPref = (pinned: boolean) => {
    setSidebarPinnedPref(pinned);
    try {
      localStorage.setItem('teacherSuite_sidebar_pinned', String(pinned));
      window.dispatchEvent(new StorageEvent('storage', { key: 'teacherSuite_sidebar_pinned', newValue: String(pinned) }));
    } catch (e) {
      // ignore
    }
    showSuccess(pinned ? "Desktop drawer set to Pinned (Docked alongside workspace)." : "Desktop drawer set to Floating (Slide-Over overlay).");
  };

  const handleEnablePush = async () => {
    if (!user) return;
    if (typeof Notification === 'undefined') {
      showError("This browser does not support desktop notifications.");
      return;
    }
    const token = await requestFCMToken(user.uid);
    if (token) {
      setNotificationPermission(Notification.permission);
      if (setUserProfile) {
        setUserProfile({ ...userProfile, fcmToken: token });
      }
      showSuccess('Push Notifications Enabled!');
    } else {
      setNotificationPermission(Notification.permission);
      showError("Failed to enable push notifications. You may need to grant permission in browser settings.");
    }
  };

  const handleDisablePush = async () => {
    if (!user || !messaging) return;
    try {
      await deleteToken(messaging);
      await updateDoc(doc(db, "users", user.uid), {
        fcmToken: deleteField(),
        fcmTokenUpdatedAt: deleteField()
      });
      if (setUserProfile) {
        const newProfile = { ...userProfile };
        delete newProfile.fcmToken;
        delete newProfile.fcmTokenUpdatedAt;
        setUserProfile(newProfile);
      }
      showSuccess('Push Notifications Disabled');
    } catch (e) {
      console.error(e);
      showError("Failed to disable push notifications.");
    }
  };

  const handleSaveTeachingDefaults = async () => {
    if (!user) return;
    setIsSaving(true);
    try {
      const payload = {
        defaultGrade,
        defaultSubject,
        curriculumStandard,
        defaultDuration,
        defaultTerm,
        academicYear,
        classSize,
        defaultDays,
        availableTLMs
      };
      await setDoc(doc(db, "users", user.uid), payload, { merge: true });

      if (setUserProfile) {
        setUserProfile(prev => ({
          ...prev,
          ...payload
        }));
      }
      showSuccess("Curriculum & Teaching defaults saved to your cloud profile!");
    } catch (e) {
      console.error("Failed to save teaching defaults:", e);
      showError("Failed to save teaching defaults.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveAiPreferences = async () => {
    if (!user) return;
    setIsSaving(true);
    try {
      const payload = {
        aiTone,
        pedagogyFramework,
        cognitiveRigor,
        autoDifferentiate,
        enableTeacherScriptDialogue,
        enableMisconceptionsAlert,
        enableCompetenciesTagging,
        selectedCompetencies
      };
      await setDoc(doc(db, "users", user.uid), payload, { merge: true });

      if (setUserProfile) {
        setUserProfile(prev => ({
          ...prev,
          ...payload
        }));
      }
      showSuccess("AI Assistant & Pedagogy preferences updated successfully!");
    } catch (e) {
      console.error("Failed to save AI preferences:", e);
      showError("Failed to save AI preferences.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportData = () => {
    const data = {
      user: {
        uid: user?.uid,
        name: user?.displayName,
        email: user?.email,
        school: userProfile?.schoolName,
        class: userProfile?.assignedClass
      },
      preferences: {
        defaultGrade,
        defaultSubject,
        curriculumStandard,
        defaultDuration,
        defaultTerm,
        academicYear,
        classSize,
        defaultDays,
        availableTLMs,
        aiTone,
        pedagogyFramework,
        cognitiveRigor,
        autoDifferentiate,
        enableTeacherScriptDialogue,
        enableMisconceptionsAlert,
        enableCompetenciesTagging,
        selectedCompetencies,
        theme: currentTheme.id
      },
      exportedAt: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `teachersuite_backup_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showSuccess("Backup JSON file exported successfully!");
  };

  const handleRefreshMascot = async () => {
    if (!user) return;
    setIsRefreshingMascot(true);
    const newSeed = localMascotSeed + 1;
    try {
      await setDoc(doc(db, "users", user.uid), {
        mascotSeed: newSeed
      }, { merge: true });
      setLocalMascotSeed(newSeed);
      if (setUserProfile) {
        setUserProfile({ ...(userProfile || {}), mascotSeed: newSeed });
      }
      showSuccess('New Avatar Mascot Generated!');
    } catch (e) {
      console.error(e);
    } finally {
      setIsRefreshingMascot(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      localStorage.removeItem('teacherSuite_auth');
      onLogout();
    } catch (e) {
      console.error("Logout failed:", e);
    }
  };

  const getDaysRemaining = () => {
    if (!subscriptionExpiryDate) return 0;
    const now = new Date();
    const diff = subscriptionExpiryDate.getTime() - now.getTime();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  };
  const daysLeft = getDaysRemaining();

  const handleEditClick = () => {
    if (user) {
      setEditName(user.displayName || '');
      setEditSchool(userProfile?.schoolName || '');
      setEditClass(userProfile?.assignedClass || '');
      setSelectedImage(null);
      setPreviewImage(user.photoURL);
      setIsEditing(true);
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.size > 5 * 1024 * 1024) {
        showError("Image must be smaller than 5MB");
        return;
      }
      setSelectedImage(file);
      setPreviewImage(URL.createObjectURL(file));
    }
  };

  const handleSaveProfile = async () => {
    if (!user) return;
    setIsSaving(true);
    try {
      let newPhotoUrl: string | null = user.photoURL;

      if (selectedImage) {
        try {
          const imageRef = ref(storage, `users/${user.uid}/profile_pic`);
          await uploadBytes(imageRef, selectedImage);
          newPhotoUrl = await getDownloadURL(imageRef);
        } catch (e) {
          console.error("Failed to upload image.", e);
          showError("Failed to upload profile picture.");
        }
      } else if (previewImage === null) {
        newPhotoUrl = "";
      }

      let profileUpdated = false;
      if (editName !== user.displayName || newPhotoUrl !== user.photoURL) {
        await updateProfile(user, {
          displayName: editName,
          photoURL: newPhotoUrl
        });
        profileUpdated = true;
      }

      if (editSchool !== userProfile.schoolName || editClass !== userProfile.assignedClass) {
        await setDoc(doc(db, "users", user.uid), {
          schoolName: editSchool,
          assignedClass: editClass
        }, { merge: true });
        
        if (setUserProfile) {
          setUserProfile({ ...userProfile, schoolName: editSchool, assignedClass: editClass });
        }
      }

      setIsEditing(false);
      showSuccess("Profile saved!");
      if (profileUpdated || selectedImage || previewImage === null) {
        window.location.reload();
      }
    } catch (e) {
      console.error("Failed to save profile:", e);
      showError("Failed to save profile changes.");
    } finally {
      setIsSaving(false);
    }
  };

  const isDark = isDarkTheme(currentTheme.id);
  const inputBaseClass = `w-full rounded-xl border p-3 text-sm font-bold outline-none transition ${isDark ? 'bg-[#080a10] border-[#2a3154] text-[#f8fafc] focus:border-[#456ef4]' : 'bg-[#f6f8fc] border-[#cbd5e1] text-[#0f172a] focus:border-[#456ef4]'}`;

  const tabs = [
    { id: 'profile', label: 'Profile & Account', icon: UserIcon },
    { id: 'teaching', label: 'Curriculum & Teaching', icon: BookOpen },
    { id: 'ai', label: 'AI Preferences', icon: Sparkles },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'appearance', label: 'Appearance & Themes', icon: Moon },
    { id: 'data', label: 'Data & Storage', icon: Database }
  ];

  return (
    <div className={`flex flex-col w-full h-full p-4 sm:p-8 overflow-y-auto custom-scrollbar ${currentTheme.bgBody} ${currentTheme.textBody}`}>
      <div className="max-w-6xl w-full mx-auto flex flex-col gap-6">
        
        {/* Header Banner */}
        <div className={`p-6 sm:p-8 rounded-3xl border flex items-center justify-between gap-4 ${isDark ? 'bg-[#111422] border-[#2a3154]' : 'bg-white border-[#e1e7f0]'} shadow-lg`}>
          <div className="flex items-center gap-4">
            <div className={`p-3.5 rounded-2xl ${isDark ? 'bg-[#456ef4]/15 text-[#00c0f3]' : 'bg-indigo-50 text-indigo-600'}`}>
              <SettingsIcon size={32} />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight">Workspace Settings</h1>
              <p className={`text-xs sm:text-sm font-semibold ${currentTheme.textMuted}`}>Manage profile, teaching defaults, AI personas, and theme preferences</p>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-2">
            <span className="px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-400 text-xs font-extrabold border border-emerald-500/20 flex items-center gap-1.5">
              <Cloud size={14} /> Cloud Synced
            </span>
          </div>
        </div>

        {/* 2-Column Settings Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
          
          {/* Left Navigation Sidebar Tabs */}
          <div className={`p-2 sm:p-3 rounded-3xl border flex flex-row lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible ${isDark ? 'bg-[#111422] border-[#2a3154]' : 'bg-white border-[#e1e7f0]'} shadow-sm`}>
            {tabs.map(t => {
              const isActive = activeTab === t.id;
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id as any)}
                  className={`w-full p-3 rounded-2xl font-bold text-xs sm:text-sm transition-all flex items-center justify-between whitespace-nowrap text-left ${
                    isActive
                      ? 'bg-gradient-to-r from-indigo-600 to-indigo-500 text-white shadow-md shadow-indigo-500/20'
                      : (isDark ? 'text-slate-400 hover:bg-[#1e243d] hover:text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900')
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon size={18} className={isActive ? 'text-white' : 'opacity-70'} />
                    <span>{t.label}</span>
                  </div>
                  <ChevronRight size={16} className={`hidden lg:block transition-transform ${isActive ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-1'}`} />
                </button>
              );
            })}
          </div>

          {/* Right Main Content Panel */}
          <div className="lg:col-span-3 flex flex-col gap-6">

            {/* TAB 1: PROFILE & ACCOUNT */}
            {activeTab === 'profile' && (
              <section className={`p-6 sm:p-8 rounded-3xl shadow-sm border flex flex-col gap-6 ${isDark ? 'bg-[#111422] border-[#2a3154]' : 'bg-white border-[#e1e7f0]'}`}>
                <div className="flex items-center justify-between border-b pb-4 border-slate-200 dark:border-slate-800">
                  <div>
                    <h2 className="text-xl font-black flex items-center gap-2">
                      <UserIcon size={22} className={currentTheme.primaryText} />
                      Profile & Account
                    </h2>
                    <p className={`text-xs mt-0.5 ${currentTheme.textMuted}`}>Personal information and login details</p>
                  </div>
                  {user && !isEditing && (
                    <button onClick={handleEditClick} className={`flex items-center gap-2 px-4 py-2 text-xs font-extrabold rounded-xl transition-all ${isDark ? 'bg-[#1e243d] hover:bg-[#2a3154] text-[#00c0f3]' : 'bg-slate-100 hover:bg-slate-200 text-[#3a5ed8]'}`}>
                      <Edit2 size={14} /> Edit Profile
                    </button>
                  )}
                </div>

                {user ? (
                  <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
                    <div className="relative shrink-0 flex flex-col items-center sm:items-start gap-4">
                      {isEditing ? (
                        <div className="flex flex-col gap-3">
                          <div className="relative">
                            <div className={`w-[96px] h-[96px] min-w-[96px] min-h-[96px] rounded-full overflow-hidden border-2 border-[#00c0f3] shadow-lg transition-all ${(editName !== (user.displayName || '') || editSchool !== (userProfile?.schoolName || '') || editClass !== (userProfile?.assignedClass || '') || selectedImage || previewImage !== user.photoURL) && !isSaving ? 'animate-pulse ring-4 ring-[#00c0f3]/20' : ''}`}>
                              {selectedImage || (previewImage && !forceDefaultMascot) ? (
                                <img src={selectedImage ? URL.createObjectURL(selectedImage) : previewImage!} alt="Avatar Preview" className="w-full h-full object-cover" />
                              ) : (
                                <>
                                  {isRefreshingMascot && <div className="absolute inset-0 bg-white/50 dark:bg-[#080a10]/50 flex items-center justify-center z-10"><span className="w-6 h-6 border-2 border-[#00c0f3]/30 border-t-[#00c0f3] rounded-full animate-spin" /></div>}
                                  <img src={`https://api.navii.dev/avatar/${user.uid}-${localMascotSeed}?size=128&tileBg=auto`} alt="Mascot" className="w-full h-full object-cover" />
                                </>
                              )}
                            </div>
                            <button 
                              onClick={() => fileInputRef.current?.click()}
                              className="absolute bottom-0 right-0 p-2 bg-[#f3d133] text-[#0f172a] rounded-full shadow-lg hover:brightness-110 transition-all hover:scale-110 z-20"
                              title="Upload Photo"
                            >
                              <Camera size={14} className="font-bold" />
                            </button>
                            {!previewImage && (
                              <button 
                                onClick={handleRefreshMascot}
                                disabled={isRefreshingMascot}
                                className="absolute bottom-0 left-0 p-2 bg-[#00c0f3] text-white rounded-full shadow-lg hover:brightness-110 transition-all hover:scale-110 disabled:opacity-50 z-20"
                                title="Refresh Mascot"
                              >
                                <RefreshCcw size={14} className={`font-bold ${isRefreshingMascot ? 'animate-spin' : ''}`} />
                              </button>
                            )}
                            <input type="file" accept="image/*" ref={fileInputRef} className="hidden" onChange={handleImageChange} />
                          </div>
                          
                          <button 
                            onClick={() => { setSelectedImage(null); setPreviewImage(null); }}
                            className={`text-[10px] uppercase tracking-wider font-bold px-3 py-1.5 rounded-md border transition-colors ${isDark ? 'border-[#2a3154] text-[#94a3b8] hover:bg-[#111422]' : 'border-[#cbd5e1] text-[#64748b] hover:bg-[#e1e7f0]'}`}
                          >
                            Switch to Mascot
                          </button>
                        </div>
                      ) : (
                        <div className="w-[96px] h-[96px] min-w-[96px] min-h-[96px] shrink-0 rounded-full overflow-hidden border-2 border-[#00c0f3] shadow-md relative">
                          {user.photoURL && !forceDefaultMascot ? (
                            <img src={user.photoURL} alt="User avatar" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                          ) : (
                            <img src={`https://api.navii.dev/avatar/${user.uid}-${localMascotSeed}?size=128&tileBg=auto`} alt="Mascot" className="w-full h-full object-cover" />
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex-1 text-center sm:text-left space-y-4 w-full min-w-0">
                      {isEditing ? (
                        <div className="space-y-4">
                          <div>
                            <label className={`block text-xs font-bold uppercase tracking-wide mb-1.5 ${currentTheme.textMuted}`}>Teacher Name</label>
                            <input type="text" value={editName} onChange={e => setEditName(e.target.value)} className={inputBaseClass} placeholder="Jane Doe" />
                          </div>
                          
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <label className={`block text-xs font-bold uppercase tracking-wide mb-1.5 ${currentTheme.textMuted}`}>School Name</label>
                              <input type="text" value={editSchool} onChange={e => setEditSchool(e.target.value)} className={inputBaseClass} placeholder="e.g. Lincoln High" />
                            </div>
                            <div>
                              <label className={`block text-xs font-bold uppercase tracking-wide mb-1.5 ${currentTheme.textMuted}`}>Assigned Class</label>
                              <input type="text" value={editClass} onChange={e => setEditClass(e.target.value)} className={inputBaseClass} placeholder="e.g. Grade 4 Science" />
                            </div>
                          </div>

                          <div>
                            <label className={`block text-xs font-bold uppercase tracking-wide mb-1.5 ${currentTheme.textMuted}`}>Email Address (Primary Login)</label>
                            <input type="email" value={user.email || ''} readOnly className={`w-full rounded-xl border p-3 text-sm font-bold cursor-not-allowed ${isDark ? 'bg-[#111422]/50 border-[#2a3154] text-[#64748b]' : 'bg-[#e1e7f0] border-[#cbd5e1] text-[#94a3b8]'}`} />
                          </div>

                          <div className="flex flex-col sm:flex-row items-center gap-3 pt-3">
                            <button onClick={handleSaveProfile} disabled={isSaving} className="w-full sm:w-auto flex justify-center items-center gap-2 px-6 py-2.5 bg-indigo-500 hover:bg-indigo-600 text-white text-xs font-bold rounded-xl shadow-md transition-all disabled:opacity-50">
                              {isSaving ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Check size={16} />}
                              {isSaving ? 'Saving...' : 'Save Changes'}
                            </button>
                            <button onClick={() => setIsEditing(false)} disabled={isSaving} className={`w-full sm:w-auto flex justify-center items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl transition-colors ${isDark ? 'bg-slate-700 text-[#cbd5e1]' : 'bg-slate-200 text-[#0f172a]'}`}>
                              <X size={16} /> Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="space-y-1">
                            <p className="text-2xl font-black truncate">{user.displayName || 'Teacher'}</p>
                            <p className={`text-sm font-semibold truncate ${currentTheme.textMuted}`}>{user.email}</p>
                            {(userProfile?.schoolName || userProfile?.assignedClass) && (
                              <div className={`text-sm mt-2 font-bold truncate ${isDark ? 'text-[#00c0f3]' : 'text-[#3a5ed8]'}`}>
                                {userProfile.schoolName} {userProfile.schoolName && userProfile.assignedClass && '•'} {userProfile.assignedClass}
                              </div>
                            )}
                            <div>
                              <p className={`text-xs mt-2 px-3 py-1 rounded-lg inline-block font-semibold ${isDark ? 'bg-slate-800 text-slate-300' : 'bg-[#e1e7f0] text-slate-700'}`}>
                                Auth Provider: {user.providerData[0]?.providerId === 'google.com' ? 'Google SSO' : user.providerData[0]?.providerId === 'password' ? 'Email & Password' : 'Guest'}
                              </p>
                            </div>
                            {subscriptionExpiryDate && (
                              <div className={`mt-3 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border ${isDark ? 'bg-emerald-900/30 border-emerald-800/50 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700'}`}>
                                <span className="relative flex h-2 w-2 shrink-0">
                                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                                </span>
                                <span className="text-xs font-black uppercase tracking-wider">PRO TEACHER PLAN ACTIVE</span>
                                <span className="text-xs font-bold opacity-80">({daysLeft} days remaining)</span>
                              </div>
                            )}
                          </div>
                          
                          {/* Institutional B2B School Portal Link */}
                          {onOpenSchoolAdminPortal && (
                            <div className="p-4 rounded-2xl border border-cyan-500/30 bg-cyan-500/5 space-y-2">
                              <div className="flex items-center justify-between">
                                <div>
                                  <h4 className="text-xs font-black uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                                    <ShieldCheck size={16} /> Headteacher & School Admin Portal
                                  </h4>
                                  <p className={`text-[11px] mt-0.5 ${currentTheme.textMuted}`}>
                                    Manage teacher seats, customize school crest logo exports, and inspect lesson plans.
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={onOpenSchoolAdminPortal}
                                  className="px-4 py-2 rounded-xl text-xs font-black uppercase bg-cyan-500 hover:bg-cyan-400 text-black shadow-md shadow-cyan-500/20 shrink-0"
                                >
                                  Open Portal
                                </button>
                              </div>
                            </div>
                          )}

                          <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                            <button 
                              onClick={handleSignOut}
                              className="flex items-center justify-center w-full sm:w-auto gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-red-500 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 transition-all"
                            >
                              <LogOut size={16} /> Sign Out
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-6">
                    <p className={`${currentTheme.textMuted}`}>You are not signed in.</p>
                  </div>
                )}
              </section>
            )}

            {/* TAB 2: CURRICULUM & TEACHING DEFAULTS */}
            {activeTab === 'teaching' && (
              <section className={`p-6 sm:p-8 rounded-3xl shadow-sm border flex flex-col gap-6 ${isDark ? 'bg-[#111422] border-[#2a3154]' : 'bg-white border-[#e1e7f0]'}`}>
                {/* Section Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4 border-slate-200 dark:border-slate-800">
                  <div>
                    <h2 className="text-xl font-black flex items-center gap-2">
                      <BookOpen size={22} className={currentTheme.primaryText} />
                      Curriculum & Teaching Defaults
                    </h2>
                    <p className={`text-xs mt-0.5 ${currentTheme.textMuted}`}>
                      Configure your persistent classroom parameters, grade level, and curriculum pacing defaults.
                    </p>
                  </div>
                  <span className={`text-[11px] font-bold px-3 py-1 rounded-full border self-start sm:self-auto ${
                    isDark ? 'bg-indigo-950/40 text-indigo-300 border-indigo-500/30' : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                  }`}>
                    ⚡ Auto-populates all Studios
                  </span>
                </div>

                {/* Recent Class Pairings */}
                {recentClassPairs.length > 0 && (
                  <div className="space-y-1.5">
                    <label className={`block text-xs font-bold uppercase tracking-wider ${currentTheme.textMuted}`}>
                      Recent Class Pairings
                    </label>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {recentClassPairs.map((pair, idx) => {
                        const isMatch = defaultGrade === pair.grade && defaultSubject === pair.subject;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              setDefaultGrade(pair.grade);
                              setDefaultSubject(pair.subject);
                              showSuccess(`Set default to ${pair.grade} · ${pair.subject}`);
                            }}
                            className={`px-3 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                              isMatch
                                ? 'bg-indigo-600 border-indigo-600 text-white font-semibold'
                                : isDark
                                ? 'bg-[#080a10] border-[#2a3154] text-slate-300 hover:border-slate-600'
                                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            <strong>{pair.grade}</strong> · {pair.subject}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 1-Click Stage Presets */}
                <div className="space-y-2">
                  <label className={`block text-xs font-bold uppercase tracking-wider ${currentTheme.textMuted}`}>
                    1-Click Stage Presets
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {[
                      { id: 'kg', label: 'Kindergarten', sub: 'KG 1 – 2', grade: 'KG 1', duration: '30 mins', subj: 'Language and Literacy', size: '25' },
                      { id: 'lower_pri', label: 'Lower Primary', sub: 'Basic 1 – 3', grade: 'Primary 2', duration: '45 mins', subj: 'Mathematics', size: '35' },
                      { id: 'upper_pri', label: 'Upper Primary', sub: 'Basic 4 – 6', grade: 'Primary 5', duration: '60 mins', subj: 'Science', size: '40' },
                      { id: 'jhs', label: 'Junior High', sub: 'Basic 7 – 9 (JHS)', grade: 'JHS 2', duration: '60 mins', subj: 'Integrated Science', size: '45' },
                      { id: 'shs', label: 'Senior High', sub: 'SHS 1 – 3', grade: 'SHS 1', duration: '90 mins', subj: 'Core Mathematics', size: '45' }
                    ].map(preset => {
                      const isMatch = defaultGrade === preset.grade;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            setDefaultGrade(preset.grade);
                            setDefaultDuration(preset.duration);
                            setDefaultSubject(preset.subj);
                            setClassSize(preset.size);
                            const updated = saveRecentClassSubject(preset.grade, preset.subj);
                            setRecentClassPairs(updated);
                            showSuccess(`Applied ${preset.label} stage presets!`);
                          }}
                          className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                            isMatch
                              ? 'bg-indigo-600 border-indigo-500 text-white shadow-xs scale-[1.01]'
                              : isDark
                              ? 'bg-[#080a10] border-[#2a3154] text-slate-300 hover:border-slate-600'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 shadow-xs'
                          }`}
                        >
                          <span className="block font-black text-xs">{preset.label}</span>
                          <span className={`block text-[10px] mt-0.5 ${isMatch ? 'text-indigo-200' : 'text-slate-400'}`}>
                            {preset.sub}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Core Parameters Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {/* Grade Level */}
                  <div>
                    <label className={`block text-xs font-bold uppercase tracking-wide mb-1.5 ${currentTheme.textMuted}`}>
                      Default Grade Level / Class
                    </label>
                    <select
                      value={defaultGrade}
                      onChange={e => handleGradeChange(e.target.value)}
                      className={inputBaseClass}
                    >
                      {EDUCATION_STAGES.map(stage => (
                        <optgroup key={stage.id} label={stage.label}>
                          {stage.grades.map(g => (
                            <option key={g} value={g}>{g}</option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>

                  {/* Primary Subject */}
                  <div>
                    <label className={`block text-xs font-bold uppercase tracking-wide mb-1.5 ${currentTheme.textMuted}`}>
                      Default Subject
                    </label>
                    <select
                      value={defaultSubject}
                      onChange={e => {
                        setDefaultSubject(e.target.value);
                        const updated = saveRecentClassSubject(defaultGrade, e.target.value);
                        setRecentClassPairs(updated);
                      }}
                      className={inputBaseClass}
                    >
                      <optgroup label={`Recommended for ${defaultGrade}`}>
                        {getSubjectsForGrade(defaultGrade).map(s => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </optgroup>
                      <optgroup label="Ghanaian Languages (Official Dialects)">
                        {GHANAIAN_LANGUAGES.map(l => (
                          <option key={l} value={`Ghanaian Language (${l})`}>Ghanaian Language ({l})</option>
                        ))}
                      </optgroup>
                      <optgroup label="All Curriculum Subjects">
                        {[
                          'Mathematics',
                          'Integrated Science',
                          'English Language',
                          'Social Studies',
                          'Computing / ICT',
                          'Religious and Moral Education (RME)',
                          'Creative Arts and Design',
                          'Career Technology',
                          'Physical and Health Education',
                          'French',
                          'Arabic'
                        ].map(s => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </optgroup>
                    </select>
                  </div>

                  {/* Academic Term */}
                  <div>
                    <label className={`block text-xs font-bold uppercase tracking-wide mb-1.5 ${currentTheme.textMuted}`}>
                      Default Academic Term
                    </label>
                    <select
                      value={defaultTerm}
                      onChange={e => setDefaultTerm(e.target.value)}
                      className={inputBaseClass}
                    >
                      {['Term 1', 'Term 2', 'Term 3'].map(t => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>

                  {/* Academic Year */}
                  <div>
                    <label className={`block text-xs font-bold uppercase tracking-wide mb-1.5 ${currentTheme.textMuted}`}>
                      Academic Year
                    </label>
                    <input
                      type="text"
                      value={academicYear}
                      onChange={e => setAcademicYear(e.target.value)}
                      placeholder="e.g. 2025/2026"
                      className={inputBaseClass}
                    />
                  </div>

                  {/* Curriculum Standard */}
                  <div>
                    <label className={`block text-xs font-bold uppercase tracking-wide mb-1.5 ${currentTheme.textMuted}`}>
                      Curriculum Framework Standard
                    </label>
                    <select
                      value={curriculumStandard}
                      onChange={e => setCurriculumStandard(e.target.value)}
                      className={inputBaseClass}
                    >
                      {[
                        'Ghana NaCCA / GES Aligned',
                        'Cambridge Assessment International',
                        'Common Core State Standards (CCSS)',
                        'Next Generation Science (NGSS)',
                        'UK National Curriculum'
                      ].map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>

                  {/* Lesson Duration */}
                  <div>
                    <label className={`block text-xs font-bold uppercase tracking-wide mb-1.5 ${currentTheme.textMuted}`}>
                      Default Lesson Duration
                    </label>
                    <select
                      value={defaultDuration}
                      onChange={e => setDefaultDuration(e.target.value)}
                      className={inputBaseClass}
                    >
                      {['30 mins', '45 mins', '60 mins', '90 mins', '120 mins'].map(d => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>

                  {/* Class Size */}
                  <div>
                    <label className={`block text-xs font-bold uppercase tracking-wide mb-1.5 ${currentTheme.textMuted}`}>
                      Average Class Size (Learners)
                    </label>
                    <input
                      type="number"
                      min={5}
                      max={120}
                      value={classSize}
                      onChange={e => setClassSize(e.target.value)}
                      className={inputBaseClass}
                    />
                  </div>
                </div>

                {/* Weekly Schedule Days */}
                <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <label className={`block text-xs font-bold uppercase tracking-wide ${currentTheme.textMuted}`}>
                      Default Weekly Schedule Days
                    </label>
                    <span className="text-[11px] text-slate-400">Used by Weekly Pacing Matrix</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map(day => {
                      const isSelected = defaultDays.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => {
                            if (isSelected) {
                              if (defaultDays.length > 1) setDefaultDays(defaultDays.filter(d => d !== day));
                            } else {
                              setDefaultDays([...defaultDays, day]);
                            }
                          }}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-indigo-600 border-indigo-500 text-white shadow-xs'
                              : isDark
                              ? 'bg-[#080a10] border-[#2a3154] text-slate-400 hover:border-slate-600'
                              : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Available Classroom TLMs & Learning Resources */}
                <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <label className={`block text-xs font-bold uppercase tracking-wide ${currentTheme.textMuted}`}>
                      Available Classroom Resources (TLMs)
                    </label>
                    <span className="text-[11px] text-slate-400">AI automatically suggests tailored activities</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      'Whiteboard & Dry-Erase Markers',
                      'Digital Projector / Smart TV',
                      'Science Lab Kits & Reagents',
                      'Math Manipulatives & Geometry Sets',
                      'Computers / Tablets / ICT Lab',
                      'Local Environmental Materials (Realia)',
                      'Wall Charts & Diagrams',
                      'Flashcards & Word Banks'
                    ].map(tlm => {
                      const isChecked = availableTLMs.includes(tlm);
                      return (
                        <button
                          key={tlm}
                          type="button"
                          onClick={() => {
                            if (isChecked) {
                              setAvailableTLMs(availableTLMs.filter(t => t !== tlm));
                            } else {
                              setAvailableTLMs([...availableTLMs, tlm]);
                            }
                          }}
                          className={`p-2.5 rounded-xl border text-left text-xs font-medium flex items-center justify-between transition-all cursor-pointer ${
                            isChecked
                              ? isDark ? 'bg-indigo-950/40 border-indigo-500/50 text-indigo-200' : 'bg-indigo-50/80 border-indigo-300 text-indigo-900'
                              : isDark ? 'bg-[#080a10] border-[#2a3154] text-slate-400 hover:border-slate-600' : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          <span>{tlm}</span>
                          {isChecked ? (
                            <CheckCircle2 size={16} className="text-indigo-500 shrink-0" />
                          ) : (
                            <Square size={16} className="text-slate-400 shrink-0 opacity-40" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Live Context Blueprint Preview Card */}
                <div className={`p-4 rounded-2xl border text-xs space-y-1.5 ${
                  isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-slate-50 border-slate-200 shadow-xs'
                }`}>
                  <div className="flex items-center justify-between font-bold">
                    <span className="text-indigo-400 flex items-center gap-1.5">
                      <Sparkles size={14} /> Active Classroom Blueprint Profile
                    </span>
                    <span className="text-slate-400 font-mono text-[11px]">{defaultTerm} · {academicYear}</span>
                  </div>
                  <p className={isDark ? 'text-slate-300' : 'text-slate-700'}>
                    <span className="font-bold">{defaultGrade}</span> • {defaultSubject} • {defaultDuration} lessons • Class of {classSize} learners • {curriculumStandard}
                  </p>
                </div>

                {/* Save Button */}
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex justify-end">
                  <button
                    onClick={handleSaveTeachingDefaults}
                    disabled={isSaving}
                    className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer"
                  >
                    <Check size={16} /> Save Teaching Defaults
                  </button>
                </div>
              </section>
            )}

            {/* TAB 3: AI ASSISTANT PREFERENCES */}
            {activeTab === 'ai' && (
              <section className={`p-6 sm:p-8 rounded-3xl shadow-sm border flex flex-col gap-6 ${isDark ? 'bg-[#111422] border-[#2a3154]' : 'bg-white border-[#e1e7f0]'}`}>
                {/* Section Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4 border-slate-200 dark:border-slate-800">
                  <div>
                    <h2 className="text-xl font-black flex items-center gap-2">
                      <Sparkles size={22} className="text-indigo-400" />
                      AI Assistant & Pedagogy Preferences
                    </h2>
                    <p className={`text-xs mt-0.5 ${currentTheme.textMuted}`}>
                      Customize AI prompt generation style, pedagogical frameworks, and inclusive differentiation engines.
                    </p>
                  </div>
                  <span className={`text-[11px] font-bold px-3 py-1 rounded-full border self-start sm:self-auto ${
                    isDark ? 'bg-indigo-950/40 text-indigo-300 border-indigo-500/30' : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                  }`}>
                    🧠 Prompt Tuning Engine v3.4
                  </span>
                </div>

                {/* 1. Pedagogy Personas Grid */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className={`block text-xs font-bold uppercase tracking-wide ${currentTheme.textMuted}`}>
                      AI Pedagogy Persona & Tone
                    </label>
                    <span className="text-[11px] text-slate-400">Determines tone, vocabulary, and activity flow</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      {
                        id: 'NaCCA Standards-Master (GES Official)',
                        title: 'NaCCA Standards-Master',
                        badge: 'GES Official',
                        desc: 'Strictly weaves NaCCA learning indicators, Ghanaian cultural context, and the 6 core competencies into every lesson phase.',
                        icon: GraduationCap
                      },
                      {
                        id: 'Inquiry & STEM 5E Model',
                        title: 'Inquiry & 5E STEM Explorer',
                        badge: 'Hands-on Labs',
                        desc: 'Structures lessons around the 5E cycle (Engage, Explore, Explain, Elaborate, Evaluate) with guided experimentation.',
                        icon: Sparkles
                      },
                      {
                        id: 'Direct Instruction & Exam Mastery (BECE / WASSCE)',
                        title: 'Direct Instruction & Exam Mastery',
                        badge: 'High Rigor',
                        desc: 'Emphasizes clear scaffolding, worked examples, common pitfall analysis, and exam-style assessment questions.',
                        icon: Target
                      },
                      {
                        id: 'Differentiated & Multi-Sensory (UDL)',
                        title: 'Differentiated & Inclusive (UDL)',
                        badge: 'Multi-Tier',
                        desc: 'Generates parallel learning pathways for visual, auditory, and kinesthetic learners, plus dedicated Tier 1/2/3 adaptations.',
                        icon: Palette
                      },
                      {
                        id: 'Concise High-Efficiency',
                        title: 'Concise High-Efficiency',
                        badge: 'Fast Reference',
                        desc: 'Produces crystal-clear, high-density bulleted points, quick pacing cues, and rapid formative checks for quick classroom delivery.',
                        icon: Zap
                      }
                    ].map(tone => {
                      const isSelected = aiTone === tone.id;
                      const IconComp = tone.icon;
                      return (
                        <button
                          key={tone.id}
                          type="button"
                          onClick={() => setAiTone(tone.id)}
                          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between space-y-2 ${
                            isSelected
                              ? isDark ? 'bg-indigo-950/40 border-indigo-500 text-white shadow-xs' : 'bg-indigo-50/70 border-indigo-300 text-indigo-950 shadow-xs'
                              : isDark ? 'bg-[#080a10] border-[#2a3154] text-slate-300 hover:border-slate-600' : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <IconComp size={16} className={isSelected ? 'text-indigo-400' : 'text-slate-400'} />
                              <span className="font-bold text-xs">{tone.title}</span>
                            </div>
                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${
                              isSelected
                                ? 'bg-indigo-500/20 text-indigo-400 border-indigo-500/30'
                                : 'bg-slate-200/50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-transparent'
                            }`}>
                              {tone.badge}
                            </span>
                          </div>
                          <p className="text-xs opacity-75 leading-relaxed">{tone.desc}</p>
                          {isSelected && (
                            <div className="flex items-center gap-1.5 text-[11px] text-indigo-400 font-bold pt-1 border-t border-indigo-500/20">
                              <CheckCircle2 size={13} /> Selected Persona
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Instructional Framework & Cognitive Rigor */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div>
                    <label className={`block text-xs font-bold uppercase tracking-wide mb-1.5 ${currentTheme.textMuted}`}>
                      Primary Instructional Framework
                    </label>
                    <select
                      value={pedagogyFramework}
                      onChange={e => setPedagogyFramework(e.target.value)}
                      className={inputBaseClass}
                    >
                      {[
                        '5E Instructional Model (Engage, Explore, Explain, Elaborate, Evaluate)',
                        "Bloom's Revised Taxonomy (Remembering → Creating)",
                        'Universal Design for Learning (UDL Multiple Means)',
                        "Gagne's 9 Events of Instruction",
                        'Explicit Direct Instruction & Guided Practice'
                      ].map(f => (
                        <option key={f} value={f}>{f}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className={`block text-xs font-bold uppercase tracking-wide mb-1.5 ${currentTheme.textMuted}`}>
                      Target Cognitive Rigor (Bloom's Level)
                    </label>
                    <select
                      value={cognitiveRigor}
                      onChange={e => setCognitiveRigor(e.target.value)}
                      className={inputBaseClass}
                    >
                      {[
                        'Foundational (Knowledge & Understanding Focus)',
                        'Balanced (Application & Analysis Focus)',
                        'High-Rigor (Evaluation & Problem-Solving Focus)'
                      ].map(r => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* 3. NaCCA Core Competencies Auto-Injection */}
                <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <label className={`block text-xs font-bold uppercase tracking-wide ${currentTheme.textMuted}`}>
                      NaCCA Core Competencies Auto-Injection Engine
                    </label>
                    <span className="text-[11px] text-slate-400">Automatically highlighted in generated plans</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {[
                      { id: 'Critical Thinking & Problem Solving', label: 'Critical Thinking', desc: 'Analytical reasoning & logic' },
                      { id: 'Creativity & Innovation', label: 'Creativity & Innovation', desc: 'Design thinking & original solutions' },
                      { id: 'Communication & Collaboration', label: 'Communication & Teamwork', desc: 'Group dialogue & presentations' },
                      { id: 'Cultural Identity & Global Citizenship', label: 'Cultural Identity', desc: 'Ghanaian values & global context' },
                      { id: 'Personal Development & Leadership', label: 'Personal Leadership', desc: 'Self-regulation & ethics' },
                      { id: 'Digital Literacy', label: 'Digital Literacy', desc: 'Technology & digital research' }
                    ].map(comp => {
                      const isIncluded = selectedCompetencies.includes(comp.id);
                      return (
                        <button
                          key={comp.id}
                          type="button"
                          onClick={() => {
                            if (isIncluded) {
                              if (selectedCompetencies.length > 1) {
                                setSelectedCompetencies(selectedCompetencies.filter(c => c !== comp.id));
                              }
                            } else {
                              setSelectedCompetencies([...selectedCompetencies, comp.id]);
                            }
                          }}
                          className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                            isIncluded
                              ? isDark ? 'bg-indigo-950/40 border-indigo-500 text-indigo-300' : 'bg-indigo-50 border-indigo-300 text-indigo-900'
                              : isDark ? 'bg-[#080a10] border-[#2a3154] text-slate-400 hover:border-slate-600' : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-bold text-xs">{comp.label}</span>
                            {isIncluded && <CheckCircle2 size={14} className="text-indigo-400 shrink-0" />}
                          </div>
                          <p className="text-[10.5px] opacity-75">{comp.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 4. Inclusive Differentiation & Output Intelligence Switches */}
                <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <label className={`block text-xs font-bold uppercase tracking-wide ${currentTheme.textMuted}`}>
                    Classroom Output Intelligence Features
                  </label>

                  {/* Switch 1: Auto Differentiation */}
                  <div className={`p-3.5 rounded-2xl border flex items-center justify-between gap-4 ${
                    isDark ? 'bg-[#080a10] border-[#2a3154]' : 'bg-slate-50 border-slate-200'
                  }`}>
                    <div>
                      <h4 className="font-bold text-xs sm:text-sm">Auto-Generate Multi-Tier Differentiation Matrix</h4>
                      <p className={`text-xs ${currentTheme.textMuted}`}>
                        Generates explicit strategies for Tier 1 (Struggling), Tier 2 (Core), Tier 3 (Gifted), and Language Learners.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAutoDifferentiate(!autoDifferentiate)}
                      className={`w-12 h-6 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${autoDifferentiate ? 'bg-indigo-600' : 'bg-slate-700'}`}
                    >
                      <div className={`w-4 h-4 rounded-full bg-white transition-transform ${autoDifferentiate ? 'translate-x-6' : 'translate-x-0'}`} />
                    </button>
                  </div>

                  {/* Switch 2: Scripted Teacher Dialogue */}
                  <div className={`p-3.5 rounded-2xl border flex items-center justify-between gap-4 ${
                    isDark ? 'bg-[#080a10] border-[#2a3154]' : 'bg-slate-50 border-slate-200'
                  }`}>
                    <div>
                      <h4 className="font-bold text-xs sm:text-sm">Step-by-Step Teacher Script & Guiding Questions</h4>
                      <p className={`text-xs ${currentTheme.textMuted}`}>
                        Includes exact verbatim teacher prompts and probe questions to ask the class during instructional phases.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEnableTeacherScriptDialogue(!enableTeacherScriptDialogue)}
                      className={`w-12 h-6 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${enableTeacherScriptDialogue ? 'bg-indigo-600' : 'bg-slate-700'}`}
                    >
                      <div className={`w-4 h-4 rounded-full bg-white transition-transform ${enableTeacherScriptDialogue ? 'translate-x-6' : 'translate-x-0'}`} />
                    </button>
                  </div>

                  {/* Switch 3: Misconception Shield */}
                  <div className={`p-3.5 rounded-2xl border flex items-center justify-between gap-4 ${
                    isDark ? 'bg-[#080a10] border-[#2a3154]' : 'bg-slate-50 border-slate-200'
                  }`}>
                    <div>
                      <h4 className="font-bold text-xs sm:text-sm">Student Misconception Alerts & Correction Guides</h4>
                      <p className={`text-xs ${currentTheme.textMuted}`}>
                        Highlights common cognitive stumbling blocks on this topic and provides actionable redirection tips.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEnableMisconceptionsAlert(!enableMisconceptionsAlert)}
                      className={`w-12 h-6 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${enableMisconceptionsAlert ? 'bg-indigo-600' : 'bg-slate-700'}`}
                    >
                      <div className={`w-4 h-4 rounded-full bg-white transition-transform ${enableMisconceptionsAlert ? 'translate-x-6' : 'translate-x-0'}`} />
                    </button>
                  </div>
                </div>

                {/* 5. Live Prompt Preview Accordion */}
                <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setShowPromptPreview(!showPromptPreview)}
                      className={`text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                        showPromptPreview ? 'text-indigo-400' : 'text-slate-400 hover:text-slate-300'
                      }`}
                    >
                      <Info size={14} />
                      <span>{showPromptPreview ? 'Hide Live AI System Prompt Preview' : 'Inspect Live AI System Prompt Preview'}</span>
                    </button>
                  </div>

                  {showPromptPreview && (
                    <div className={`p-4 rounded-2xl border font-mono text-[11px] space-y-1.5 overflow-x-auto leading-relaxed animate-in fade-in duration-200 ${
                      isDark ? 'bg-black/50 border-slate-800 text-slate-300' : 'bg-slate-100 border-slate-300 text-slate-800'
                    }`}>
                      <div className="text-emerald-400 font-bold">// Dynamic System Prompt Header</div>
                      <div><span className="text-indigo-400">PEDAGOGY_PERSONA:</span> "{aiTone}"</div>
                      <div><span className="text-indigo-400">FRAMEWORK:</span> "{pedagogyFramework}" ({cognitiveRigor})</div>
                      <div><span className="text-indigo-400">CORE_COMPETENCIES:</span> [{selectedCompetencies.map(c => `"${c}"`).join(', ')}]</div>
                      <div><span className="text-indigo-400">DIFFERENTIATION_ENGINE:</span> {autoDifferentiate ? 'ENABLED (Tier 1/2/3 matrix)' : 'DISABLED'}</div>
                      <div><span className="text-indigo-400">TEACHER_DIALOGUE_SCRIPTS:</span> {enableTeacherScriptDialogue ? 'ENABLED' : 'DISABLED'}</div>
                      <div><span className="text-indigo-400">MISCONCEPTION_SHIELD:</span> {enableMisconceptionsAlert ? 'ENABLED' : 'DISABLED'}</div>
                    </div>
                  )}
                </div>

                {/* Save Button */}
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex justify-end">
                  <button
                    onClick={handleSaveAiPreferences}
                    disabled={isSaving}
                    className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer"
                  >
                    <Check size={16} /> Save AI Preferences
                  </button>
                </div>
              </section>
            )}

            {/* TAB 4: NOTIFICATIONS */}
            {activeTab === 'notifications' && (
              <section className={`p-6 sm:p-8 rounded-3xl shadow-sm border flex flex-col gap-6 ${isDark ? 'bg-[#111422] border-[#2a3154]' : 'bg-white border-[#e1e7f0]'}`}>
                <div className="border-b pb-4 border-slate-200 dark:border-slate-800">
                  <h2 className="text-xl font-black flex items-center gap-2">
                    <Bell size={22} className={currentTheme.primaryText} />
                    Push Notifications & Alerts
                  </h2>
                  <p className={`text-xs mt-0.5 ${currentTheme.textMuted}`}>Manage real-time browser push notifications and assignment completion alerts</p>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-500/5">
                  <div>
                    <p className={`font-bold text-sm ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
                      Real-time Browser Push Notifications
                    </p>
                    <p className={`text-xs mt-0.5 ${currentTheme.textMuted}`}>
                      Get alerted instantly when students join or complete interactive quiz modules.
                    </p>
                  </div>
                  
                  <div className="flex items-center gap-3 shrink-0">
                    {notificationPermission === 'granted' && userProfile?.fcmToken ? (
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold px-3 py-1.5 rounded-xl border bg-emerald-500/10 text-emerald-400 border-emerald-500/30">
                          Enabled
                        </span>
                        <button
                          onClick={handleDisablePush}
                          className="px-3.5 py-1.5 text-xs font-bold rounded-xl border bg-slate-500/10 hover:bg-slate-500/20 text-slate-300 border-slate-500/20 transition-all"
                        >
                          Disable
                        </button>
                      </div>
                    ) : notificationPermission === 'denied' ? (
                      <span className="text-xs font-extrabold px-3 py-1.5 rounded-xl border bg-red-500/10 text-red-400 border-red-500/30">
                        Blocked in Browser
                      </span>
                    ) : (
                      <button
                        onClick={handleEnablePush}
                        className="px-5 py-2.5 bg-indigo-500 hover:bg-indigo-600 text-white text-xs font-bold rounded-xl shadow-md transition-all whitespace-nowrap"
                      >
                        Enable Push
                      </button>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* TAB 5: APPEARANCE & THEMES */}
            {activeTab === 'appearance' && (
              <section className={`p-6 sm:p-8 rounded-3xl shadow-sm border flex flex-col gap-6 ${isDark ? 'bg-[#111422] border-[#2a3154]' : 'bg-white border-[#e1e7f0]'}`}>
                <div className="border-b pb-4 border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-black flex items-center gap-2">
                      <Moon size={22} className={currentTheme.primaryText} />
                      Appearance & Theme Palettes
                    </h2>
                    <p className={`text-xs mt-0.5 ${currentTheme.textMuted}`}>Select a color theme suited to your teaching workspace</p>
                  </div>
                  
                  {/* Theme Category Filter Pills */}
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-500/10 border border-slate-500/20 text-xs font-bold">
                    {(['all', 'dark', 'light'] as const).map(f => (
                      <button
                        key={f}
                        onClick={() => setThemeFilter(f)}
                        className={`px-3 py-1.5 rounded-lg capitalize transition-all ${
                          themeFilter === f
                            ? 'bg-indigo-500 text-white shadow-sm'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {f === 'all' ? 'All Palettes' : `${f} Modes`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Interactive Theme Preview Card */}
                <div className="p-6 rounded-2xl border border-indigo-500/30 bg-indigo-500/5 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-indigo-400 flex items-center gap-1.5">
                      <Sparkles size={14} /> Live Theme Preview
                    </span>
                    <span className={`text-xs font-extrabold px-3 py-1 rounded-full ${currentTheme.badgeBg} border ${currentTheme.badgeBorder}`}>
                      Theme: {currentTheme.name}
                    </span>
                  </div>

                  {/* Sample Mockup Components in Current Theme */}
                  <div className={`p-5 rounded-2xl border ${currentTheme.cardBorder} ${currentTheme.cardBg} ${currentTheme.textBody} transition-all space-y-3.5 shadow-md`}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-xl ${currentTheme.primaryBg} flex items-center justify-center text-white font-black text-xs shadow-sm`}>
                          GES
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded border ${currentTheme.badgeBg} ${currentTheme.badgeBorder}`}>
                              B4.1.1.1.1
                            </span>
                            <span className={`text-xs ${currentTheme.textMuted}`}>Science · Class 4</span>
                          </div>
                          <h4 className="font-extrabold text-sm leading-tight mt-0.5">Living & Non-Living Things in the Environment</h4>
                        </div>
                      </div>
                      <button className={`px-3.5 py-1.5 text-xs font-extrabold rounded-xl text-white ${currentTheme.primaryBg} ${currentTheme.primaryBgHover} transition-all shadow-sm self-start sm:self-auto`}>
                        Export Document
                      </button>
                    </div>

                    {/* Mini 3-Phase Architecture Bar */}
                    <div className={`p-3 rounded-xl border ${currentTheme.accentBorder} ${currentTheme.assessmentBg} grid grid-cols-3 gap-2 text-center`}>
                      <div className="space-y-0.5">
                        <span className={`text-[9px] font-black uppercase tracking-wider ${currentTheme.primaryText}`}>Phase 1: Starter (10m)</span>
                        <p className={`text-[11px] truncate ${currentTheme.textMuted}`}>Real-world object sorting hook</p>
                      </div>
                      <div className={`space-y-0.5 border-x ${currentTheme.accentBorder} px-2`}>
                        <span className={`text-[9px] font-black uppercase tracking-wider ${currentTheme.primaryText}`}>Phase 2: Main (38m)</span>
                        <p className={`text-[11px] truncate ${currentTheme.textMuted}`}>Hands-on classification & TLMs</p>
                      </div>
                      <div className="space-y-0.5">
                        <span className={`text-[9px] font-black uppercase tracking-wider ${currentTheme.primaryText}`}>Phase 3: Plenary (12m)</span>
                        <p className={`text-[11px] truncate ${currentTheme.textMuted}`}>Formative exit ticket quiz</p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1 text-xs">
                      <div className="flex items-center gap-2">
                        <span className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${currentTheme.badgeBg} ${currentTheme.badgeBorder} border`}>
                          {currentTheme.tagline}
                        </span>
                        <span className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${currentTheme.primaryLight} ${currentTheme.primaryText}`}>
                          3-Tier Differentiation
                        </span>
                      </div>
                      <span className={`text-[11px] italic ${currentTheme.textMuted}`}>
                        {currentTheme.bestFor}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Theme Selection Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {Object.values(themes)
                    .filter(t => {
                      const isDark = ['dark', 'neon', 'emerald', 'ocean'].includes(t.id);
                      if (themeFilter === 'dark') return isDark;
                      if (themeFilter === 'light') return !isDark;
                      return true;
                    })
                    .map(theme => {
                      const isActive = currentTheme.id === theme.id;
                      const isDarkTheme = ['dark', 'neon', 'emerald', 'ocean'].includes(theme.id);
                      
                      return (
                        <button
                          key={theme.id}
                          onClick={() => setCurrentTheme(theme)}
                          className={`relative flex flex-col items-start p-4 rounded-2xl border-2 transition-all ${
                            isActive 
                              ? 'border-indigo-500 ring-2 ring-indigo-500/30 shadow-xl scale-[1.02]' 
                              : (isDark ? 'bg-[#080a10] border-[#2a3154] hover:border-slate-600' : 'bg-slate-50 border-slate-200 hover:border-slate-300')
                          }`}
                        >
                          <div className="flex w-full items-center justify-between mb-1.5">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-sm">{theme.name}</span>
                              <span className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded ${isDarkTheme ? 'bg-indigo-500/20 text-indigo-300' : 'bg-slate-200 text-slate-700'}`}>
                                {isDarkTheme ? 'Dark' : 'Light'}
                              </span>
                            </div>
                            {isActive && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-indigo-500 text-white shadow-sm">Active</span>
                            )}
                          </div>

                          {/* Tagline & Purpose */}
                          <div className="mb-3 text-left w-full">
                            <p className="text-xs font-semibold text-indigo-500 dark:text-indigo-400">
                              {theme.tagline}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug line-clamp-2">
                              {theme.bestFor}
                            </p>
                          </div>

                          {/* Color Palette Swatch Bar */}
                          <div className={`flex gap-2 w-full h-7 rounded-xl overflow-hidden border ${isDarkTheme ? 'border-[#2a3154]' : 'border-[#e1e7f0]'}`}>
                            <div className={`w-1/3 h-full ${theme.primaryBg}`}></div>
                            <div className={`w-1/3 h-full ${theme.primaryLight}`}></div>
                            <div className={`w-1/3 h-full ${isDarkTheme ? 'bg-[#111422]' : 'bg-[#e1e7f0]'}`}></div>
                          </div>
                        </button>
                      );
                    })}
                </div>

                {/* Section: Desktop Workspace & Side Drawer Layout */}
                <div className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-4">
                  <div>
                    <h3 className="text-base font-black flex items-center gap-2">
                      <PanelLeftClose size={18} className="text-indigo-400" />
                      Desktop Workspace & Side Drawer Layout
                    </h3>
                    <p className={`text-xs mt-0.5 ${currentTheme.textMuted}`}>Configure how the navigation sidebar behaves on PC, laptops, and wide screens</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Default Width State */}
                    <div className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 ${isDark ? 'bg-[#080b18]/60 border-[#1e243d]' : 'bg-slate-50 border-slate-200'}`}>
                      <div>
                        <div className="flex items-center justify-between">
                          <h4 className="font-bold text-xs">Default PC Sidebar View</h4>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-400 font-bold">
                            ⌘B / Ctrl+B
                          </span>
                        </div>
                        <p className={`text-xs mt-1 ${currentTheme.textMuted}`}>
                          Choose whether the sidebar starts in full expanded view or compact icon rail.
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleUpdateSidebarCollapsePref(false)}
                          className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                            !sidebarCollapsedPref
                              ? 'bg-indigo-500 text-white border-indigo-600 shadow-sm'
                              : isDark ? 'bg-slate-900 border-slate-800 text-slate-400 hover:bg-slate-800' : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <PanelLeftClose size={14} />
                          Expanded (w-80)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateSidebarCollapsePref(true)}
                          className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                            sidebarCollapsedPref
                              ? 'bg-indigo-500 text-white border-indigo-600 shadow-sm'
                              : isDark ? 'bg-slate-900 border-slate-800 text-slate-400 hover:bg-slate-800' : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <PanelLeftOpen size={14} />
                          Compact Rail (w-16)
                        </button>
                      </div>
                    </div>

                    {/* Docking / Floating Behavior */}
                    <div className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 ${isDark ? 'bg-[#080b18]/60 border-[#1e243d]' : 'bg-slate-50 border-slate-200'}`}>
                      <div>
                        <div className="flex items-center justify-between">
                          <h4 className="font-bold text-xs">Desktop Docking Behavior</h4>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-bold">
                            Docking
                          </span>
                        </div>
                        <p className={`text-xs mt-1 ${currentTheme.textMuted}`}>
                          Pinned keeps sidebar in-flow with the workspace. Floating auto-hides with backdrop.
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleUpdateSidebarPinnedPref(true)}
                          className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                            sidebarPinnedPref
                              ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm'
                              : isDark ? 'bg-slate-900 border-slate-800 text-slate-400 hover:bg-slate-800' : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <Pin size={14} />
                          Pinned (Docked)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateSidebarPinnedPref(false)}
                          className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                            !sidebarPinnedPref
                              ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm'
                              : isDark ? 'bg-slate-900 border-slate-800 text-slate-400 hover:bg-slate-800' : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <PinOff size={14} />
                          Floating (Slide-Over)
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* TAB 6: DATA & STORAGE */}
            {activeTab === 'data' && (
              <section className={`p-6 sm:p-8 rounded-3xl shadow-sm border flex flex-col gap-6 ${isDark ? 'bg-[#111422] border-[#2a3154]' : 'bg-white border-[#e1e7f0]'}`}>
                <div className="border-b pb-4 border-slate-200 dark:border-slate-800">
                  <h2 className="text-xl font-black flex items-center gap-2">
                    <Database size={22} className="text-indigo-400" />
                    Data Export & Cloud Sync
                  </h2>
                  <p className={`text-xs mt-0.5 ${currentTheme.textMuted}`}>Export your teaching data and monitor Cloud Firestore synchronization</p>
                </div>

                <div className="space-y-4">
                  <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-500/5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div>
                      <h4 className="font-bold text-sm">Export Workspace Data</h4>
                      <p className={`text-xs ${currentTheme.textMuted}`}>Download a full JSON backup of your teacher profile and preference settings.</p>
                    </div>
                    <button
                      onClick={handleExportData}
                      className="px-5 py-2.5 bg-indigo-500 hover:bg-indigo-600 text-white text-xs font-bold rounded-xl shadow-md transition-all flex items-center gap-2 shrink-0"
                    >
                      <Download size={14} /> Export Backup JSON
                    </button>
                  </div>
                </div>

                {/* About System Box */}
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                  <h4 className="font-bold text-sm mb-3">System Information</h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                    <div className="p-3 rounded-xl bg-slate-500/5 border border-slate-200 dark:border-slate-800">
                      <span className="opacity-60 block mb-1 font-semibold">Application</span>
                      <span className="font-bold">TeacherSuite AI</span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-500/5 border border-slate-200 dark:border-slate-800">
                      <span className="opacity-60 block mb-1 font-semibold">Version</span>
                      <span className="font-bold">v1.0.0</span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-500/5 border border-slate-200 dark:border-slate-800">
                      <span className="opacity-60 block mb-1 font-semibold">AI Model Engine</span>
                      <span className="font-bold text-indigo-400">Gemini 3 Flash</span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-500/5 border border-slate-200 dark:border-slate-800">
                      <span className="opacity-60 block mb-1 font-semibold">Cloud Sync</span>
                      <span className="font-bold text-emerald-400">Cloud Firestore</span>
                    </div>
                  </div>
                </div>
              </section>
            )}

          </div>
        </div>
      </div>
    </div>
  );
};
