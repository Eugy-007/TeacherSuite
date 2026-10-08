import React, { useState, useMemo } from 'react';
import { 
  AppControlConfig, 
  DEFAULT_APP_CONTROL_CONFIG, 
  DEFAULT_NACCA_MASTER_PROMPT,
  FeatureAccessLevel, 
  FeatureCategory, 
  FeatureControl 
} from '../types/adminControl';
import { useAppControl } from '../hooks/useAppControl';
import { useToast } from './GlobalToastContext';
import { useDialog } from './GlobalDialogContext';
import { 
  SlidersHorizontal, Search, ShieldAlert, Sparkles, Brain, CheckCircle2,
  AlertTriangle, RefreshCw, Lock, Unlock, Zap, Save, Wrench, Eye, EyeOff,
  Coins, Gamepad2, School, MessageSquare, ChevronDown, ChevronUp, Layers,
  FileText, GraduationCap, Calendar, BookOpen, Image as ImageIcon, Flame,
  DollarSign, Power, RotateCcw, Sliders, Shield, Award, HelpCircle, ArrowRight
} from 'lucide-react';
import { collection, addDoc } from 'firebase/firestore';
import { db } from '../services/firebase';

interface AdminAppControlPanelProps {
  isDarkMode: boolean;
  adminEmail: string;
}

const CATEGORY_MAP: Record<FeatureCategory, { label: string; icon: any; color: string }> = {
  ai_planning: { label: 'AI & Curriculum Planning', icon: Brain, color: 'text-cyan-800 bg-cyan-50 border-cyan-200 dark:text-cyan-400 dark:bg-cyan-500/10 dark:border-cyan-500/20' },
  assessment: { label: 'Assessments & Quizzes', icon: GraduationCap, color: 'text-amber-800 bg-amber-50 border-amber-200 dark:text-amber-400 dark:bg-amber-500/10 dark:border-amber-500/20' },
  content: { label: 'Content & Studio', icon: Layers, color: 'text-purple-800 bg-purple-50 border-purple-200 dark:text-purple-400 dark:bg-purple-500/10 dark:border-purple-500/20' },
  student_portal: { label: 'Student Portal & Games', icon: Gamepad2, color: 'text-emerald-800 bg-emerald-50 border-emerald-200 dark:text-emerald-400 dark:bg-emerald-500/10 dark:border-emerald-500/20' },
  school_system: { label: 'School Governance', icon: School, color: 'text-indigo-800 bg-indigo-50 border-indigo-200 dark:text-indigo-400 dark:bg-indigo-500/10 dark:border-indigo-500/20' },
  monetization: { label: 'Monetization & Plans', icon: DollarSign, color: 'text-rose-800 bg-rose-50 border-rose-200 dark:text-rose-400 dark:bg-rose-500/10 dark:border-rose-500/20' },
  system: { label: 'System Operations', icon: Shield, color: 'text-blue-800 bg-blue-50 border-blue-200 dark:text-blue-400 dark:bg-blue-500/10 dark:border-blue-500/20' }
};

const FEATURE_ICONS: Record<string, any> = {
  lesson_planner: FileText,
  exam_builder: GraduationCap,
  weekly_planner: Calendar,
  termly_scheme: BookOpen,
  handwriting_ocr: ImageIcon,
  chalkboard_notes: Layers,
  quiz_generator: Zap,
  flashcards_studio: Layers,
  interactive_modules: Layers,
  public_library: BookOpen,
  active_assignments: FileText,
  student_portal_access: Gamepad2,
  live_quiz_arena: Zap,
  student_store_economy: Coins,
  student_leaderboard: Award,
  student_messaging: MessageSquare,
  headteacher_vetting: Shield,
  timetable_sync: Calendar,
  class_analytics: SlidersHorizontal
};

export const AdminAppControlPanel: React.FC<AdminAppControlPanelProps> = ({ isDarkMode, adminEmail }) => {
  const { config, updateConfig } = useAppControl();
  const { showSuccess, showError } = useToast();
  const { confirm, prompt } = useDialog();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [activeSubTab, setActiveSubTab] = useState<'matrix' | 'ai_studio' | 'student_economy' | 'emergency'>('matrix');
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [isSavingAll, setIsSavingAll] = useState(false);

  // Local draft state for batch editing
  const [draftConfig, setDraftConfig] = useState<AppControlConfig>(config);

  // Synchronize when remote config updates if not dirty
  React.useEffect(() => {
    setDraftConfig(config);
  }, [config]);

  const logAdminAction = async (action: string, details: any) => {
    try {
      await addDoc(collection(db, 'activity_logs'), {
        action: `admin_${action}`,
        email: adminEmail,
        userId: adminEmail,
        isPro: true,
        topic: `Admin Control: ${action.replace(/_/g, ' ')}`,
        metadata: {
          ...details,
          source: 'app_controls'
        },
        timestamp: new Date().toISOString()
      });
    } catch (e) {
      console.warn("Could not record activity log:", e);
    }
  };

  const handleToggleFeature = async (featureKey: keyof AppControlConfig['features'], currentEnabled: boolean) => {
    const newEnabled = !currentEnabled;
    const feat = draftConfig.features[featureKey];
    if (!feat) return;

    setSavingKey(featureKey);
    try {
      const updatedFeatures = {
        ...draftConfig.features,
        [featureKey]: {
          ...feat,
          enabled: newEnabled
        }
      };

      await updateConfig({ features: updatedFeatures }, adminEmail);
      await logAdminAction('toggle_feature', { feature: featureKey, enabled: newEnabled });
      showSuccess(`${feat.name} is now ${newEnabled ? 'ENABLED' : 'PAUSED'}`);
    } catch (err: any) {
      showError(`Failed to update ${feat.name}: ${err.message}`);
    } finally {
      setSavingKey(null);
    }
  };

  const handleUpdateAccessLevel = async (featureKey: keyof AppControlConfig['features'], level: FeatureAccessLevel) => {
    const feat = draftConfig.features[featureKey];
    if (!feat) return;

    setSavingKey(featureKey);
    try {
      const updatedFeatures = {
        ...draftConfig.features,
        [featureKey]: {
          ...feat,
          accessLevel: level
        }
      };

      await updateConfig({ features: updatedFeatures }, adminEmail);
      await logAdminAction('update_feature_access', { feature: featureKey, accessLevel: level });
      showSuccess(`Updated ${feat.name} access level to "${level.toUpperCase()}"`);
    } catch (err: any) {
      showError(`Failed to update access level: ${err.message}`);
    } finally {
      setSavingKey(null);
    }
  };

  const handleUpdateQuota = async (
    featureKey: keyof AppControlConfig['features'], 
    field: 'dailyQuotaFree' | 'dailyQuotaPro' | 'cooldownSeconds',
    val: number
  ) => {
    const feat = draftConfig.features[featureKey];
    if (!feat) return;

    try {
      const updatedFeatures = {
        ...draftConfig.features,
        [featureKey]: {
          ...feat,
          [field]: val
        }
      };

      await updateConfig({ features: updatedFeatures }, adminEmail);
      showSuccess(`Updated ${field} for ${feat.name}`);
    } catch (err: any) {
      showError(`Failed to update quota: ${err.message}`);
    }
  };

  const handleUpdateMaintenanceMessage = async (featureKey: keyof AppControlConfig['features'], message: string) => {
    const feat = draftConfig.features[featureKey];
    if (!feat) return;

    try {
      const updatedFeatures = {
        ...draftConfig.features,
        [featureKey]: {
          ...feat,
          maintenanceMessage: message
        }
      };

      await updateConfig({ features: updatedFeatures }, adminEmail);
      showSuccess(`Saved maintenance notice for ${feat.name}`);
    } catch (err: any) {
      showError(`Failed to update notice: ${err.message}`);
    }
  };

  const handleToggleMaintenanceMode = async () => {
    const current = draftConfig.system_ops?.maintenance_mode ?? false;
    const nextState = !current;
    
    if (nextState) {
      const proceed = await confirm(
        '⚠️ ACTIVATE GLOBAL MAINTENANCE LOCKDOWN?\n\nThis will immediately lock out all regular teachers and students from accessing the app. Only authorized administrators will be able to bypass the lockdown.',
        'Global Maintenance Lockdown'
      );
      if (!proceed) return;
    }

    try {
      const updatedOps = {
        ...draftConfig.system_ops,
        maintenance_mode: nextState
      };

      await updateConfig({ system_ops: updatedOps }, adminEmail);
      await logAdminAction('toggle_global_maintenance', { maintenance_mode: nextState });
      showSuccess(nextState ? 'GLOBAL MAINTENANCE MODE IS NOW ACTIVE' : 'Maintenance mode deactivated. System is live.');
    } catch (err: any) {
      showError(`Failed to toggle maintenance mode: ${err.message}`);
    }
  };

  const handleResetToDefaults = async () => {
    const proceed = await confirm(
      'Are you sure you want to reset ALL feature gates, rate limits, AI engine settings, and economy rules to system default benchmarks?',
      'Reset All Features to Factory Defaults'
    );
    if (!proceed) return;

    setIsSavingAll(true);
    try {
      await updateConfig(DEFAULT_APP_CONTROL_CONFIG, adminEmail);
      await logAdminAction('reset_defaults', { resetBy: adminEmail });
      showSuccess('All system features and controls successfully reset to factory defaults.');
    } catch (err: any) {
      showError(`Reset failed: ${err.message}`);
    } finally {
      setIsSavingAll(false);
    }
  };

  // Filtered features
  const featureList = useMemo(() => {
    const entries = Object.entries(draftConfig.features || {}) as [keyof AppControlConfig['features'], FeatureControl][];
    
    return entries.filter(([key, feat]) => {
      if (!feat) return false;
      const matchesSearch = 
        feat.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        feat.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        key.toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchesCategory = selectedCategory === 'all' || feat.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [draftConfig.features, searchQuery, selectedCategory]);

  const totalFeatures = Object.keys(draftConfig.features || {}).length;
  const activeFeatures = Object.values(draftConfig.features || {}).filter(f => f.enabled).length;

  const t = {
    card: isDarkMode 
      ? 'bg-[#111422]/90 border-[#1e2338] text-white shadow-xl hover:border-cyan-500/40' 
      : 'bg-white border-slate-200/90 text-slate-900 shadow-sm hover:shadow-md hover:border-cyan-400/60',
    cardInner: isDarkMode ? 'bg-[#090b14]/80 border-[#1a1d2e]' : 'bg-slate-50/90 border-slate-200',
    input: isDarkMode 
      ? 'bg-[#080a12] border-[#22273d] text-white focus:border-cyan-400 placeholder:text-slate-600' 
      : 'bg-white border-slate-200 text-slate-900 focus:border-cyan-600 focus:ring-2 focus:ring-cyan-500/10 placeholder:text-slate-400 shadow-xs',
    muted: isDarkMode ? 'text-slate-400' : 'text-slate-600',
    accentText: isDarkMode ? 'text-cyan-400' : 'text-cyan-700 font-bold',
  };

  return (
    <div className="space-y-8 animate-fade-in text-slate-900 dark:text-white">
      
      {/* ── 1. COMMAND HEADER & REAL-TIME SYSTEM TELEMETRY ── */}
      <div className={`flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-6 rounded-3xl border transition-all ${
        isDarkMode
          ? 'bg-gradient-to-br from-cyan-950/20 via-slate-900/10 to-indigo-950/20 border-cyan-500/20 backdrop-blur-xl'
          : 'bg-gradient-to-br from-cyan-50/90 via-white to-indigo-50/80 border-cyan-200/80 shadow-sm'
      }`}>
        <div>
          <div className="flex items-center gap-3.5">
            <div className={`p-3 rounded-2xl border transition-all ${
              isDarkMode
                ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30 shadow-[0_0_25px_rgba(0,192,243,0.2)]'
                : 'bg-cyan-600 text-white border-cyan-600 shadow-md shadow-cyan-600/20'
            }`}>
              <SlidersHorizontal size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
                  App Control & Feature Command Plane
                </h2>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-black border uppercase tracking-wider ${
                  isDarkMode
                    ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30'
                    : 'bg-cyan-100 text-cyan-800 border-cyan-300'
                }`}>
                  REAL-TIME SYNC
                </span>
              </div>
              <p className={`text-xs ${t.muted} font-medium mt-1`}>
                Instant zero-latency governance across all 18 core generators, AI prompts, quotas, live arenas, and emergency locks.
              </p>
            </div>
          </div>
        </div>

        {/* Global Action Badges */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className={`px-3.5 py-2 rounded-2xl border text-xs font-mono font-bold flex items-center gap-2 ${
            draftConfig.system_ops?.maintenance_mode 
              ? isDarkMode ? 'bg-rose-500/15 border-rose-500/30 text-rose-400' : 'bg-rose-100 border-rose-300 text-rose-800'
              : isDarkMode ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400' : 'bg-emerald-100 border-emerald-300 text-emerald-800'
          }`}>
            <span className={`w-2.5 h-2.5 rounded-full animate-pulse ${draftConfig.system_ops?.maintenance_mode ? 'bg-rose-500' : 'bg-emerald-500'}`} />
            <span>{draftConfig.system_ops?.maintenance_mode ? 'LOCKDOWN ACTIVE' : 'SYSTEM OPERATIONAL'}</span>
          </div>

          <div className={`px-3.5 py-2 rounded-2xl border text-xs font-mono font-bold ${
            isDarkMode 
              ? 'border-cyan-500/20 bg-cyan-500/5 text-cyan-300' 
              : 'border-cyan-200 bg-cyan-50 text-cyan-800'
          }`}>
            ⚡ {activeFeatures}/{totalFeatures} Modules Active
          </div>

          <button
            type="button"
            onClick={handleToggleMaintenanceMode}
            className={`px-4 py-2 rounded-2xl text-xs font-black flex items-center gap-2 transition-all shadow-md active:scale-95 cursor-pointer ${
              draftConfig.system_ops?.maintenance_mode 
                ? 'bg-emerald-500 hover:bg-emerald-400 text-black shadow-emerald-500/20' 
                : 'bg-rose-600 hover:bg-rose-500 text-white shadow-rose-600/30'
            }`}
          >
            <Power size={14} />
            <span>{draftConfig.system_ops?.maintenance_mode ? 'Deactivate Lockdown' : 'Emergency Lockdown'}</span>
          </button>

          <button
            type="button"
            onClick={handleResetToDefaults}
            disabled={isSavingAll}
            className={`px-3.5 py-2 rounded-2xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              isDarkMode
                ? 'border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white bg-slate-900/50'
                : 'border-slate-300 hover:border-slate-400 text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-50 shadow-xs'
            }`}
          >
            <RotateCcw size={13} className={isSavingAll ? 'animate-spin' : ''} />
            <span>Reset Defaults</span>
          </button>
        </div>
      </div>

      {/* ── 2. SUB-SECTION TABS ── */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {[
          { id: 'matrix', label: 'Feature Matrix & Toggles (18)', icon: SlidersHorizontal },
          { id: 'ai_studio', label: 'AI Engine & Prompt Studio', icon: Brain },
          { id: 'student_economy', label: 'Student Economy & Games', icon: Gamepad2 },
          { id: 'emergency', label: 'Lockdown & Emergency', icon: ShieldAlert },
        ].map(sub => {
          const isActive = activeSubTab === sub.id;
          const Icon = sub.icon;
          return (
            <button
              key={sub.id}
              onClick={() => setActiveSubTab(sub.id as any)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                isActive
                  ? isDarkMode 
                    ? 'bg-cyan-500 text-slate-950 font-black shadow-md shadow-cyan-500/20' 
                    : 'bg-cyan-600 text-white font-black shadow-md shadow-cyan-600/20'
                  : isDarkMode 
                    ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40' 
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 bg-white border border-slate-200/90 shadow-xs'
              }`}
            >
              <Icon size={15} />
              <span>{sub.label}</span>
            </button>
          );
        })}
      </div>

      {/* ═════════ SUB-TAB 1: FEATURE MATRIX & TOGGLES ═════════ */}
      {activeSubTab === 'matrix' && (
        <div className="space-y-6 animate-fade-in">
          
          {/* Search & Category Filter Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search feature by name, category, or key..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className={`w-full pl-10 pr-4 py-2.5 text-xs rounded-xl border outline-none font-medium transition-all ${t.input}`}
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5 overflow-x-auto py-1">
              {[
                { id: 'all', label: 'All Features' },
                { id: 'ai_planning', label: 'AI & Planning' },
                { id: 'assessment', label: 'Assessments' },
                { id: 'content', label: 'Content Studio' },
                { id: 'student_portal', label: 'Student Portal' },
                { id: 'school_system', label: 'School System' },
              ].map(cat => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    selectedCategory === cat.id
                      ? isDarkMode 
                        ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40' 
                        : 'bg-cyan-600 text-white shadow-xs font-black'
                      : isDarkMode 
                        ? 'text-slate-400 hover:text-white bg-slate-800/30 border border-transparent' 
                        : 'text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 shadow-xs'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Feature Grid Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {featureList.map(([featureKey, feat]) => {
              const Icon = FEATURE_ICONS[featureKey] || SlidersHorizontal;
              const catMeta = CATEGORY_MAP[feat.category] || CATEGORY_MAP.system;
              const isUpdating = savingKey === featureKey;

              return (
                <div 
                  key={featureKey}
                  className={`p-5 rounded-3xl border flex flex-col justify-between transition-all duration-300 hover:border-cyan-500/40 ${t.card} ${
                    !feat.enabled ? 'opacity-75 grayscale-[20%]' : ''
                  }`}
                >
                  <div>
                    {/* Header with Icon, Category & Master Switch */}
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex items-center gap-3">
                        <div className={`p-2.5 rounded-2xl border ${catMeta.color}`}>
                          <Icon size={20} />
                        </div>
                        <div>
                          <h4 className="text-sm font-black tracking-tight">{feat.name}</h4>
                          <span className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md border mt-0.5 inline-block ${catMeta.color}`}>
                            {catMeta.label}
                          </span>
                        </div>
                      </div>

                      {/* Main Power Switch */}
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() => handleToggleFeature(featureKey, feat.enabled)}
                        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer border ${
                          feat.enabled 
                            ? 'bg-cyan-500 border-cyan-400 shadow-[0_0_15px_rgba(0,192,243,0.3)]' 
                            : isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-300 border-slate-400'
                        }`}
                      >
                        <span className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                          feat.enabled ? 'translate-x-6 shadow-md' : 'translate-x-1'
                        }`} />
                      </button>
                    </div>

                    <p className={`text-xs leading-relaxed ${t.muted} mb-4`}>
                      {feat.description}
                    </p>

                    {/* Access Level Selector */}
                    <div className={`p-3 rounded-2xl border space-y-2 mb-3 ${t.cardInner}`}>
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className={t.muted}>Access Tier</span>
                        <span className="font-mono text-cyan-700 dark:text-cyan-400 font-black uppercase">{feat.accessLevel}</span>
                      </div>

                      <select
                        value={feat.accessLevel}
                        onChange={e => handleUpdateAccessLevel(featureKey, e.target.value as FeatureAccessLevel)}
                        className={`w-full px-2.5 py-1.5 text-xs rounded-xl border font-bold outline-none cursor-pointer ${t.input}`}
                      >
                        <option value="all">🌐 All Users (Public)</option>
                        <option value="pro_only">⭐ Pro Users Only</option>
                        <option value="school_only">🏫 School Licenses Only</option>
                        <option value="admin_only">🔒 Admin Preview Only</option>
                        <option value="disabled">⛔ Fully Disabled</option>
                      </select>
                    </div>

                    {/* Quota Limits & Cooldowns */}
                    <div className="grid grid-cols-2 gap-2 mb-3 text-[11px]">
                      <div className={`p-2.5 rounded-xl border ${t.cardInner}`}>
                        <span className={`block text-[10px] font-bold uppercase ${t.muted}`}>Free Quota</span>
                        <input
                          type="number"
                          value={feat.dailyQuotaFree ?? -1}
                          onChange={e => {
                            const val = e.target.value === '' ? -1 : parseInt(e.target.value);
                            setDraftConfig(prev => ({
                              ...prev,
                              features: {
                                ...prev.features,
                                [featureKey]: { ...feat, dailyQuotaFree: isNaN(val) ? -1 : val }
                              }
                            }));
                          }}
                          onBlur={e => {
                            const val = parseInt(e.target.value);
                            handleUpdateQuota(featureKey, 'dailyQuotaFree', isNaN(val) ? -1 : val);
                          }}
                          className={`w-full mt-1 px-2 py-1 text-xs rounded-lg border font-mono font-bold ${t.input}`}
                          placeholder="-1 for unlimited"
                        />
                      </div>

                      <div className={`p-2.5 rounded-xl border ${t.cardInner}`}>
                        <span className={`block text-[10px] font-bold uppercase ${t.muted}`}>Cooldown (s)</span>
                        <input
                          type="number"
                          value={feat.cooldownSeconds ?? 0}
                          onChange={e => {
                            const val = e.target.value === '' ? 0 : parseInt(e.target.value);
                            setDraftConfig(prev => ({
                              ...prev,
                              features: {
                                ...prev.features,
                                [featureKey]: { ...feat, cooldownSeconds: isNaN(val) ? 0 : val }
                              }
                            }));
                          }}
                          onBlur={e => {
                            const val = parseInt(e.target.value);
                            handleUpdateQuota(featureKey, 'cooldownSeconds', isNaN(val) ? 0 : val);
                          }}
                          className={`w-full mt-1 px-2 py-1 text-xs rounded-lg border font-mono font-bold ${t.input}`}
                          placeholder="0s"
                        />
                      </div>
                    </div>

                    {/* Maintenance Notice Preview */}
                    <div className="space-y-1">
                      <label className={`text-[10px] font-bold uppercase tracking-wider ${t.muted}`}>
                        Lockout / Maintenance Notice
                      </label>
                      <input
                        type="text"
                        value={feat.maintenanceMessage || ''}
                        onChange={e => {
                          const val = e.target.value;
                          setDraftConfig(prev => ({
                            ...prev,
                            features: {
                              ...prev.features,
                              [featureKey]: { ...feat, maintenanceMessage: val }
                            }
                          }));
                        }}
                        onBlur={e => handleUpdateMaintenanceMessage(featureKey, e.target.value)}
                        placeholder="Message shown when disabled..."
                        className={`w-full px-2.5 py-1.5 text-xs rounded-xl border font-medium ${t.input}`}
                      />
                    </div>
                  </div>

                  {/* Card Footer Key & Live Status */}
                  <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[10px] font-mono">
                    <span className={t.muted}>{featureKey}</span>
                    <span className={`font-bold flex items-center gap-1.5 ${
                      feat.enabled ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
                    }`}>
                      <span className={`w-2 h-2 rounded-full ${feat.enabled ? 'bg-emerald-600 dark:bg-emerald-400' : 'bg-rose-600 dark:bg-rose-400'}`} />
                      {feat.enabled ? 'OPERATIONAL' : 'PAUSED'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ═════════ SUB-TAB 2: AI ENGINE & PROMPT STUDIO ═════════ */}
      {activeSubTab === 'ai_studio' && (
        <div className="space-y-6 animate-fade-in">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* Left Column: Model Parameters & Sub-engines */}
            <div className="lg:col-span-5 space-y-5">
              <div className={`p-6 rounded-3xl border space-y-4 ${t.card}`}>
                <h3 className="text-sm font-black uppercase tracking-wider flex items-center gap-2 text-cyan-700 dark:text-cyan-400">
                  <Brain size={18} /> Model Parameters & Endpoints
                </h3>

                <div className="space-y-3">
                  <div>
                    <label className={`block text-xs font-bold mb-1.5 ${t.muted}`}>Primary Gemini Model</label>
                    <select
                      value={draftConfig.ai_engine?.primary_model || 'gemini-2.5-flash'}
                      onChange={async e => {
                        const newModel = e.target.value;
                        const updated = {
                          ...draftConfig.ai_engine,
                          primary_model: newModel
                        };
                        await updateConfig({ ai_engine: updated }, adminEmail);
                        showSuccess(`Primary AI model switched to: ${newModel}`);
                      }}
                      className={`w-full px-3 py-2.5 text-xs rounded-xl border font-mono font-bold cursor-pointer ${t.input}`}
                    >
                      <option value="gemini-2.5-flash">gemini-2.5-flash (Recommended - Speed & Efficiency)</option>
                      <option value="gemini-1.5-pro">gemini-1.5-pro (Extended Depth & Reasoning)</option>
                      <option value="gemini-flash-latest">gemini-flash-latest (Auto Latest Endpoint)</option>
                    </select>
                  </div>

                  <div>
                    <label className={`block text-xs font-bold mb-1.5 ${t.muted}`}>Fallback Failover Model</label>
                    <select
                      value={draftConfig.ai_engine?.fallback_model || 'gemini-1.5-pro'}
                      onChange={async e => {
                        const newModel = e.target.value;
                        const updated = {
                          ...draftConfig.ai_engine,
                          fallback_model: newModel
                        };
                        await updateConfig({ ai_engine: updated }, adminEmail);
                        showSuccess(`Fallback model switched to: ${newModel}`);
                      }}
                      className={`w-full px-3 py-2.5 text-xs rounded-xl border font-mono font-bold cursor-pointer ${t.input}`}
                    >
                      <option value="gemini-1.5-pro">gemini-1.5-pro</option>
                      <option value="gemini-2.5-flash">gemini-2.5-flash</option>
                    </select>
                  </div>

                  {/* Temperature & Token Limits */}
                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <div>
                      <div className="flex items-center justify-between text-xs font-bold mb-1">
                        <span className={t.muted}>Creativity / Temp</span>
                        <span className="font-mono text-cyan-700 dark:text-cyan-400 font-bold">{(draftConfig.ai_engine?.temperature ?? 0.7).toFixed(2)}</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={draftConfig.ai_engine?.temperature ?? 0.7}
                        onChange={e => {
                          const val = parseFloat(e.target.value);
                          setDraftConfig(prev => ({
                            ...prev,
                            ai_engine: { ...prev.ai_engine, temperature: val }
                          }));
                        }}
                        onMouseUp={async e => {
                          const val = parseFloat((e.target as HTMLInputElement).value);
                          await updateConfig({ ai_engine: { ...draftConfig.ai_engine, temperature: val } }, adminEmail);
                          showSuccess(`AI Temperature set to ${val}`);
                        }}
                        onTouchEnd={async e => {
                          const val = parseFloat((e.target as HTMLInputElement).value);
                          await updateConfig({ ai_engine: { ...draftConfig.ai_engine, temperature: val } }, adminEmail);
                          showSuccess(`AI Temperature set to ${val}`);
                        }}
                        className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-600 dark:accent-cyan-500"
                      />
                    </div>

                    <div>
                      <label className={`block text-xs font-bold mb-1 ${t.muted}`}>Max Output Tokens</label>
                      <select
                        value={draftConfig.ai_engine?.max_output_tokens ?? 4096}
                        onChange={async e => {
                          const val = parseInt(e.target.value) || 4096;
                          const updated = { ...draftConfig.ai_engine, max_output_tokens: val };
                          await updateConfig({ ai_engine: updated }, adminEmail);
                          showSuccess(`Max output tokens set to ${val}`);
                        }}
                        className={`w-full px-2.5 py-1.5 text-xs rounded-xl border font-mono font-bold cursor-pointer ${t.input}`}
                      >
                        <option value={2048}>2,048 tokens</option>
                        <option value={4096}>4,096 tokens</option>
                        <option value={8192}>8,192 tokens</option>
                      </select>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <h5 className="text-xs font-bold text-slate-900 dark:text-white">RAG Curriculum Retrieval</h5>
                        <p className={`text-[11px] ${t.muted}`}>Ground outputs in NaCCA syllabus store</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={draftConfig.ai_engine?.enable_rag_search ?? true}
                        onChange={async e => {
                          const val = e.target.checked;
                          const updated = { ...draftConfig.ai_engine, enable_rag_search: val };
                          await updateConfig({ ai_engine: updated }, adminEmail);
                          showSuccess(`RAG retrieval ${val ? 'enabled' : 'disabled'}`);
                        }}
                        className="h-4 w-4 rounded accent-cyan-600 dark:accent-cyan-500 cursor-pointer"
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <h5 className="text-xs font-bold text-slate-900 dark:text-white">AI Lesson Illustration Generator</h5>
                        <p className={`text-[11px] ${t.muted}`}>Generate starter & activity visual cards</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={draftConfig.ai_engine?.enable_ai_image_generation ?? true}
                        onChange={async e => {
                          const val = e.target.checked;
                          const updated = { ...draftConfig.ai_engine, enable_ai_image_generation: val };
                          await updateConfig({ ai_engine: updated }, adminEmail);
                          showSuccess(`AI Image generation ${val ? 'enabled' : 'disabled'}`);
                        }}
                        className="h-4 w-4 rounded accent-cyan-600 dark:accent-cyan-500 cursor-pointer"
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <h5 className="text-xs font-bold text-slate-900 dark:text-white">Science & Math Diagram Renderer</h5>
                        <p className={`text-[11px] ${t.muted}`}>Render SVG apparatus and biology diagrams</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={draftConfig.ai_engine?.enable_diagram_rendering ?? true}
                        onChange={async e => {
                          const val = e.target.checked;
                          const updated = { ...draftConfig.ai_engine, enable_diagram_rendering: val };
                          await updateConfig({ ai_engine: updated }, adminEmail);
                          showSuccess(`Diagram engine ${val ? 'enabled' : 'disabled'}`);
                        }}
                        className="h-4 w-4 rounded accent-cyan-600 dark:accent-cyan-500 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Master Prompt Studio & A/B Testing */}
            <div className="lg:col-span-7 space-y-5">
              <div className={`p-6 rounded-3xl border space-y-4 ${t.card}`}>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black uppercase tracking-wider flex items-center gap-2 text-cyan-700 dark:text-cyan-400">
                    <Sparkles size={18} /> Master NaCCA System Prompt Studio
                  </h3>
                  <button
                    type="button"
                    onClick={async () => {
                      const updated = {
                        ...draftConfig.ai_engine,
                        master_system_prompt_a: DEFAULT_NACCA_MASTER_PROMPT
                      };
                      await updateConfig({ ai_engine: updated }, adminEmail);
                      showSuccess('System prompt reset to SBC default standard.');
                    }}
                    className="text-[11px] font-bold text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <RotateCcw size={12} /> Reset to NaCCA Standard
                  </button>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                    <span className="text-slate-900 dark:text-white">Variant A (Production Prompt)</span>
                    <span className={`font-mono text-[10px] ${t.muted}`}>
                      {(draftConfig.ai_engine?.master_system_prompt_a || '').length} chars (~{Math.round((draftConfig.ai_engine?.master_system_prompt_a || '').length / 4)} tokens)
                    </span>
                  </div>
                  <textarea
                    rows={8}
                    value={draftConfig.ai_engine?.master_system_prompt_a || ''}
                    onChange={e => {
                      setDraftConfig({
                        ...draftConfig,
                        ai_engine: {
                          ...draftConfig.ai_engine,
                          master_system_prompt_a: e.target.value
                        }
                      });
                    }}
                    className={`w-full p-3.5 text-xs font-mono rounded-2xl border outline-none leading-relaxed custom-scrollbar ${t.input}`}
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      await updateConfig({ ai_engine: draftConfig.ai_engine }, adminEmail);
                      showSuccess('Master prompt Variant A published to live clients!');
                    }}
                    className="mt-2 px-4 py-2 rounded-xl text-xs font-black bg-cyan-600 hover:bg-cyan-500 text-white dark:bg-cyan-500 dark:hover:bg-cyan-400 dark:text-black shadow-md shadow-cyan-600/20 cursor-pointer transition-all"
                  >
                    Save & Deploy Variant A
                  </button>
                </div>

                {/* A/B Testing Toggle */}
                <div className={`p-4 rounded-2xl border mt-4 ${t.cardInner}`}>
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h4 className="text-xs font-black text-slate-900 dark:text-white">A/B Testing Experimentation</h4>
                      <p className={`text-[11px] ${t.muted}`}>Distribute requests across Variant A and Variant B</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={draftConfig.ai_engine?.ab_test_active ?? false}
                      onChange={async e => {
                        const val = e.target.checked;
                        const updated = { ...draftConfig.ai_engine, ab_test_active: val };
                        await updateConfig({ ai_engine: updated }, adminEmail);
                        showSuccess(`Prompt A/B testing ${val ? 'ACTIVATED' : 'PAUSED'}`);
                      }}
                      className="h-5 w-5 rounded accent-cyan-600 dark:accent-cyan-500 cursor-pointer"
                    />
                  </div>

                  {draftConfig.ai_engine?.ab_test_active && (
                    <div className="space-y-4 pt-2">
                      {/* Traffic Split Slider */}
                      <div className="p-3.5 rounded-2xl border bg-slate-50 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800 space-y-2">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className="text-slate-900 dark:text-white">Traffic Distribution</span>
                          <span className="font-mono text-cyan-700 dark:text-cyan-400 font-bold">
                            {Math.round((draftConfig.ai_engine?.ab_test_split_ratio ?? 0.5) * 100)}% Variant A / {100 - Math.round((draftConfig.ai_engine?.ab_test_split_ratio ?? 0.5) * 100)}% Variant B
                          </span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.05"
                          value={draftConfig.ai_engine?.ab_test_split_ratio ?? 0.5}
                          onChange={e => {
                            const val = parseFloat(e.target.value);
                            setDraftConfig(prev => ({
                              ...prev,
                              ai_engine: { ...prev.ai_engine, ab_test_split_ratio: val }
                            }));
                          }}
                          onMouseUp={async e => {
                            const val = parseFloat((e.target as HTMLInputElement).value);
                            await updateConfig({ ai_engine: { ...draftConfig.ai_engine, ab_test_split_ratio: val } }, adminEmail);
                            showSuccess(`Traffic split set to ${Math.round(val * 100)}% Variant A / ${100 - Math.round(val * 100)}% Variant B`);
                          }}
                          onTouchEnd={async e => {
                            const val = parseFloat((e.target as HTMLInputElement).value);
                            await updateConfig({ ai_engine: { ...draftConfig.ai_engine, ab_test_split_ratio: val } }, adminEmail);
                            showSuccess(`Traffic split set to ${Math.round(val * 100)}% Variant A / ${100 - Math.round(val * 100)}% Variant B`);
                          }}
                          className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-600 dark:accent-cyan-500"
                        />
                      </div>

                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-slate-900 dark:text-white">Variant B Prompt</span>
                        <span className={`font-mono text-[10px] ${t.muted}`}>
                          {(draftConfig.ai_engine?.master_system_prompt_b || '').length} chars
                        </span>
                      </div>
                      <textarea
                        rows={6}
                        value={draftConfig.ai_engine?.master_system_prompt_b || ''}
                        onChange={e => {
                          setDraftConfig({
                            ...draftConfig,
                            ai_engine: {
                              ...draftConfig.ai_engine,
                              master_system_prompt_b: e.target.value
                            }
                          });
                        }}
                        className={`w-full p-3 text-xs font-mono rounded-xl border outline-none leading-relaxed ${t.input}`}
                        placeholder="Enter experimental prompt Variant B..."
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          await updateConfig({ ai_engine: draftConfig.ai_engine }, adminEmail);
                          showSuccess('Prompt Variant B saved.');
                        }}
                        className="px-4 py-2 rounded-xl text-xs font-black bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-600/20 cursor-pointer transition-all"
                      >
                        Save Variant B
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═════════ SUB-TAB 3: STUDENT ECONOMY & GAMIFICATION ═════════ */}
      {activeSubTab === 'student_economy' && (
        <div className="space-y-6 animate-fade-in max-w-4xl">
          <div className={`p-6 rounded-3xl border space-y-6 ${t.card}`}>
            <div className="flex items-center gap-3">
              <div className={`p-3 rounded-2xl border ${
                isDarkMode 
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                  : 'bg-emerald-100 text-emerald-800 border-emerald-200'
              }`}>
                <Coins size={22} />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">Student Gamification & Points Economy</h3>
                <p className={`text-xs ${t.muted}`}>
                  Govern classroom rewards, live multiplayer arena rules, store unlocks, and anti-farming caps.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className={`p-4 rounded-2xl border space-y-2 ${t.cardInner}`}>
                <label className="block text-xs font-bold text-slate-900 dark:text-white">Points per Correct Quiz Question</label>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    value={draftConfig.student_economy?.points_per_correct_answer ?? 50}
                    onChange={e => {
                      const val = parseInt(e.target.value);
                      setDraftConfig(prev => ({
                        ...prev,
                        student_economy: {
                          ...prev.student_economy,
                          points_per_correct_answer: isNaN(val) ? 50 : val
                        }
                      }));
                    }}
                    onBlur={async e => {
                      const val = parseInt(e.target.value) || 50;
                      await updateConfig({
                        student_economy: {
                          ...draftConfig.student_economy,
                          points_per_correct_answer: val
                        }
                      }, adminEmail);
                      showSuccess(`Points per correct answer updated to ${val} pts`);
                    }}
                    className={`w-32 px-3 py-2 text-sm font-mono font-bold rounded-xl border ${t.input}`}
                  />
                  <span className={`text-xs ${t.muted}`}>pts awarded</span>
                </div>
              </div>

              <div className={`p-4 rounded-2xl border space-y-2 ${t.cardInner}`}>
                <label className="block text-xs font-bold text-slate-900 dark:text-white">Points per Completed Module</label>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    value={draftConfig.student_economy?.points_per_module_completion ?? 200}
                    onChange={e => {
                      const val = parseInt(e.target.value);
                      setDraftConfig(prev => ({
                        ...prev,
                        student_economy: {
                          ...prev.student_economy,
                          points_per_module_completion: isNaN(val) ? 200 : val
                        }
                      }));
                    }}
                    onBlur={async e => {
                      const val = parseInt(e.target.value) || 200;
                      await updateConfig({
                        student_economy: {
                          ...draftConfig.student_economy,
                          points_per_module_completion: val
                        }
                      }, adminEmail);
                      showSuccess(`Module completion points updated to ${val} pts`);
                    }}
                    className={`w-32 px-3 py-2 text-sm font-mono font-bold rounded-xl border ${t.input}`}
                  />
                  <span className={`text-xs ${t.muted}`}>pts awarded</span>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className={`p-4 rounded-2xl border flex items-center justify-between ${t.cardInner}`}>
                <div>
                  <h5 className="text-xs font-bold text-slate-900 dark:text-white">Streak Multipliers</h5>
                  <p className={`text-[10px] ${t.muted}`}>Bonus for consecutive answers</p>
                </div>
                <input
                  type="checkbox"
                  checked={draftConfig.student_economy?.streak_multiplier_active ?? true}
                  onChange={async e => {
                    const val = e.target.checked;
                    const updated = { ...draftConfig.student_economy, streak_multiplier_active: val };
                    await updateConfig({ student_economy: updated }, adminEmail);
                    showSuccess(`Streak bonuses ${val ? 'enabled' : 'disabled'}`);
                  }}
                  className="h-5 w-5 rounded accent-emerald-600 dark:accent-emerald-500 cursor-pointer"
                />
              </div>

              <div className={`p-4 rounded-2xl border flex items-center justify-between ${t.cardInner}`}>
                <div>
                  <h5 className="text-xs font-bold text-slate-900 dark:text-white">Avatar Shop</h5>
                  <p className={`text-[10px] ${t.muted}`}>Allow spending pts on avatars</p>
                </div>
                <input
                  type="checkbox"
                  checked={draftConfig.student_economy?.avatar_shop_enabled ?? true}
                  onChange={async e => {
                    const val = e.target.checked;
                    const updated = { ...draftConfig.student_economy, avatar_shop_enabled: val };
                    await updateConfig({ student_economy: updated }, adminEmail);
                    showSuccess(`Avatar shop ${val ? 'enabled' : 'disabled'}`);
                  }}
                  className="h-5 w-5 rounded accent-emerald-600 dark:accent-emerald-500 cursor-pointer"
                />
              </div>

              <div className={`p-4 rounded-2xl border flex items-center justify-between ${t.cardInner}`}>
                <div>
                  <h5 className="text-xs font-bold text-slate-900 dark:text-white">Daily Quests</h5>
                  <p className={`text-[10px] ${t.muted}`}>Daily challenge goals</p>
                </div>
                <input
                  type="checkbox"
                  checked={draftConfig.student_economy?.daily_quests_enabled ?? true}
                  onChange={async e => {
                    const val = e.target.checked;
                    const updated = { ...draftConfig.student_economy, daily_quests_enabled: val };
                    await updateConfig({ student_economy: updated }, adminEmail);
                    showSuccess(`Daily quests ${val ? 'enabled' : 'disabled'}`);
                  }}
                  className="h-5 w-5 rounded accent-emerald-600 dark:accent-emerald-500 cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═════════ SUB-TAB 4: EMERGENCY LOCKDOWN & SYSTEM OPS ═════════ */}
      {activeSubTab === 'emergency' && (
        <div className="space-y-6 animate-fade-in max-w-4xl">
          <div className={`p-6 rounded-3xl border space-y-6 transition-all ${
            isDarkMode 
              ? 'border-rose-500/30 bg-rose-950/10 text-white' 
              : 'border-rose-200 bg-gradient-to-br from-rose-50/80 via-white to-amber-50/50 text-slate-900 shadow-sm'
          }`}>
            <div className="flex items-center gap-3.5">
              <div className={`p-3 rounded-2xl border ${
                isDarkMode 
                  ? 'bg-rose-500/10 border-rose-500/30 text-rose-400' 
                  : 'bg-rose-600 text-white border-rose-600 shadow-md shadow-rose-600/20'
              }`}>
                <ShieldAlert size={24} />
              </div>
              <div>
                <h3 className="text-lg font-black text-rose-900 dark:text-rose-400">Emergency Operations & Maintenance Mode</h3>
                <p className="text-xs text-rose-800/80 dark:text-rose-300/80">
                  Instantly restrict platform access during critical updates, database migrations, or scheduled maintenance.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div className={`p-4 rounded-2xl border flex items-center justify-between ${
                draftConfig.system_ops?.maintenance_mode 
                  ? isDarkMode ? 'bg-rose-500/20 border-rose-500/40' : 'bg-rose-100 border-rose-300'
                  : t.cardInner
              }`}>
                <div>
                  <h4 className="text-sm font-black text-slate-900 dark:text-white">Global Maintenance Mode</h4>
                  <p className={`text-xs ${t.muted}`}>
                    When active, redirects all non-admin users to a full-screen branded maintenance countdown page.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleToggleMaintenanceMode}
                  className={`px-5 py-2.5 rounded-2xl text-xs font-black transition-all cursor-pointer ${
                    draftConfig.system_ops?.maintenance_mode 
                      ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-600/30' 
                      : 'bg-slate-900 hover:bg-slate-800 text-white shadow-xs dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300'
                  }`}
                >
                  {draftConfig.system_ops?.maintenance_mode ? 'DEACTIVATE LOCKDOWN' : 'ACTIVATE LOCKDOWN'}
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold mb-1 text-slate-900 dark:text-white">Maintenance Screen Title</label>
                  <input
                    type="text"
                    value={draftConfig.system_ops?.maintenance_title || ''}
                    onChange={e => {
                      setDraftConfig({
                        ...draftConfig,
                        system_ops: {
                          ...draftConfig.system_ops,
                          maintenance_title: e.target.value
                        }
                      });
                    }}
                    className={`w-full px-3 py-2 text-xs rounded-xl border ${t.input}`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1 text-slate-900 dark:text-white">Maintenance Detailed Explanation</label>
                  <textarea
                    rows={3}
                    value={draftConfig.system_ops?.maintenance_message || ''}
                    onChange={e => {
                      setDraftConfig({
                        ...draftConfig,
                        system_ops: {
                          ...draftConfig.system_ops,
                          maintenance_message: e.target.value
                        }
                      });
                    }}
                    className={`w-full p-3 text-xs rounded-xl border ${t.input}`}
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await updateConfig({ system_ops: draftConfig.system_ops }, adminEmail);
                      showSuccess('Maintenance screen settings saved.');
                    }}
                    className="px-5 py-2.5 rounded-xl text-xs font-black bg-cyan-600 hover:bg-cyan-500 text-white dark:bg-cyan-500 dark:hover:bg-cyan-400 dark:text-black shadow-md shadow-cyan-600/20 cursor-pointer transition-all"
                  >
                    Save Lockdown Settings
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
