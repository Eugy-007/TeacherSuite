import React from 'react';
import { AppControlConfig } from '../../types/adminControl';
import { useAppControl } from '../../hooks/useAppControl';
import { Wrench, ShieldAlert, Sparkles, ArrowRight, Lock } from 'lucide-react';

interface FeatureGateProps {
  feature: keyof AppControlConfig['features'];
  children: React.ReactNode;
  isAdmin?: boolean;
  isPro?: boolean;
  isSchoolUser?: boolean;
  isHeadteacher?: boolean;
  hideCompletely?: boolean;
  fallback?: React.ReactNode;
  onRequestUpgrade?: () => void;
  isDark?: boolean;
}

export const FeatureGate: React.FC<FeatureGateProps> = ({
  feature,
  children,
  isAdmin = false,
  isPro = false,
  isSchoolUser = false,
  isHeadteacher = false,
  hideCompletely = false,
  fallback,
  onRequestUpgrade,
  isDark = true
}) => {
  const { checkFeature } = useAppControl();
  const { allowed, reason, feature: featureMeta } = checkFeature(feature, {
    isAdmin,
    isPro,
    isSchoolUser,
    isHeadteacher
  });

  if (allowed) {
    return <>{children}</>;
  }

  if (hideCompletely) {
    return null;
  }

  if (fallback) {
    return <>{fallback}</>;
  }

  const isProLock = featureMeta.accessLevel === 'pro_only' && !isPro && !isAdmin;
  const isSchoolLock = featureMeta.accessLevel === 'school_only' && !isSchoolUser && !isAdmin;

  return (
    <div className={`w-full max-w-xl mx-auto my-6 p-6 sm:p-8 rounded-3xl border text-center transition-all animate-fade-in ${
      isDark 
        ? 'bg-[#0b0f19]/90 border-slate-800 text-white shadow-2xl backdrop-blur-xl' 
        : 'bg-white border-slate-200 text-slate-900 shadow-xl'
    }`}>
      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500/20 to-orange-500/10 border border-amber-500/30 text-amber-400 shadow-[0_0_25px_rgba(245,158,11,0.2)]">
        {isProLock ? (
          <Sparkles size={28} className="text-amber-400 animate-pulse" />
        ) : isSchoolLock ? (
          <Lock size={28} className="text-indigo-400" />
        ) : (
          <Wrench size={28} className="text-amber-400" />
        )}
      </div>

      <h3 className="text-xl font-black tracking-tight mb-2">
        {featureMeta.name}
      </h3>

      <p className={`text-xs leading-relaxed max-w-md mx-auto mb-6 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
        {reason || featureMeta.maintenanceMessage || 'This feature is currently restricted.'}
      </p>

      {isProLock && onRequestUpgrade && (
        <button
          type="button"
          onClick={onRequestUpgrade}
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-amber-500 text-slate-950 font-black text-xs shadow-lg shadow-amber-500/30 hover:scale-105 active:scale-95 transition-all"
        >
          <Sparkles size={14} /> Upgrade to TeacherSuite Pro <ArrowRight size={14} />
        </button>
      )}

      {isSchoolLock && (
        <div className={`p-3.5 rounded-xl border text-xs ${isDark ? 'bg-indigo-950/40 border-indigo-500/30 text-indigo-300' : 'bg-indigo-50 border-indigo-200 text-indigo-900'}`}>
          Contact your school administrator or headteacher to activate this module.
        </div>
      )}

      {!isProLock && !isSchoolLock && (
        <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[11px] font-bold ${
          isDark ? 'bg-slate-800/80 text-slate-300 border border-slate-700' : 'bg-slate-100 text-slate-700 border border-slate-200'
        }`}>
          <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
          Scheduled maintenance active
        </div>
      )}
    </div>
  );
};
