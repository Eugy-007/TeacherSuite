import { doc, onSnapshot, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';
import { AppControlConfig, DEFAULT_APP_CONTROL_CONFIG, FeatureControl } from '../types/adminControl';

const CONFIG_DOC_PATH = 'system_config';
const CONFIG_DOC_ID = 'app_control';
const LOCAL_STORAGE_KEY = 'teachersuite_app_control_cache';

let cachedConfig: AppControlConfig = (() => {
  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (stored) {
        return { ...DEFAULT_APP_CONTROL_CONFIG, ...JSON.parse(stored) };
      }
    } catch (e) {
      console.warn("Failed to parse cached app control config", e);
    }
  }
  return DEFAULT_APP_CONTROL_CONFIG;
})();

const listeners = new Set<(config: AppControlConfig) => void>();
let unsubscribeFirestore: (() => void) | null = null;
let isInitialized = false;

export const getCachedAppControl = (): AppControlConfig => cachedConfig;

export const initAppControlService = (): (() => void) => {
  if (typeof window === 'undefined') return () => {};

  if (!isInitialized) {
    isInitialized = true;
    const configDocRef = doc(db, CONFIG_DOC_PATH, CONFIG_DOC_ID);

    unsubscribeFirestore = onSnapshot(configDocRef, (snap) => {
      if (snap.exists()) {
        const remoteData = snap.data() as Partial<AppControlConfig>;
        
        // Deep merge with defaults to ensure any newly added feature keys exist
        const mergedFeatures = {
          ...DEFAULT_APP_CONTROL_CONFIG.features,
          ...(remoteData.features || {})
        };

        const mergedConfig: AppControlConfig = {
          ...DEFAULT_APP_CONTROL_CONFIG,
          ...remoteData,
          features: mergedFeatures as any,
          ai_engine: { ...DEFAULT_APP_CONTROL_CONFIG.ai_engine, ...(remoteData.ai_engine || {}) },
          student_economy: { ...DEFAULT_APP_CONTROL_CONFIG.student_economy, ...(remoteData.student_economy || {}) },
          monetization: { ...DEFAULT_APP_CONTROL_CONFIG.monetization, ...(remoteData.monetization || {}) },
          system_ops: { ...DEFAULT_APP_CONTROL_CONFIG.system_ops, ...(remoteData.system_ops || {}) },
        };

        cachedConfig = mergedConfig;
        try {
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(mergedConfig));
        } catch (err) {
          console.warn("Could not save app control to localStorage", err);
        }

        listeners.forEach(cb => cb(mergedConfig));
      } else {
        // Initialize default document in Firestore if missing
        setDoc(configDocRef, {
          ...DEFAULT_APP_CONTROL_CONFIG,
          createdAt: new Date().toISOString()
        }, { merge: true }).catch(err => {
          console.warn("Could not seed default app_control config in Firestore", err);
        });
      }
    }, (error) => {
      console.warn("App control snapshot listener notice:", error);
    });
  }

  return () => {
    // We maintain singleton listener for lifetime of app
  };
};

export const subscribeToAppControl = (callback: (config: AppControlConfig) => void): (() => void) => {
  listeners.add(callback);
  callback(cachedConfig); // Send current cache immediately
  initAppControlService();

  return () => {
    listeners.delete(callback);
  };
};

export const saveAppControlConfig = async (
  updates: Partial<AppControlConfig>,
  adminEmail: string = 'admin'
): Promise<void> => {
  const configDocRef = doc(db, CONFIG_DOC_PATH, CONFIG_DOC_ID);
  
  const payload = {
    ...updates,
    lastUpdated: new Date().toISOString(),
    updatedBy: adminEmail
  };

  await setDoc(configDocRef, payload, { merge: true });

  // Update local cache immediately
  cachedConfig = {
    ...cachedConfig,
    ...payload,
    features: {
      ...cachedConfig.features,
      ...(updates.features || {})
    },
    ai_engine: {
      ...cachedConfig.ai_engine,
      ...(updates.ai_engine || {})
    },
    student_economy: {
      ...cachedConfig.student_economy,
      ...(updates.student_economy || {})
    },
    monetization: {
      ...cachedConfig.monetization,
      ...(updates.monetization || {})
    },
    system_ops: {
      ...cachedConfig.system_ops,
      ...(updates.system_ops || {})
    }
  };

  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(cachedConfig));
  } catch {}
  
  listeners.forEach(cb => cb(cachedConfig));
};

export const isFeatureAccessible = (
  featureId: keyof AppControlConfig['features'],
  options: {
    isAdmin?: boolean;
    isPro?: boolean;
    isSchoolUser?: boolean;
    isHeadteacher?: boolean;
  } = {}
): { allowed: boolean; reason?: string; feature: FeatureControl } => {
  const feat = cachedConfig?.features?.[featureId] || DEFAULT_APP_CONTROL_CONFIG.features[featureId] || {
    name: String(featureId),
    description: '',
    category: 'system',
    enabled: true,
    accessLevel: 'all'
  };
  
  // Admin bypass
  if (options.isAdmin) {
    return { allowed: true, feature: feat };
  }

  // Global feature disable
  if (!feat.enabled) {
    return { 
      allowed: false, 
      reason: feat.maintenanceMessage || `${feat.name} is currently undergoing scheduled maintenance.`,
      feature: feat 
    };
  }

  // Access level checks
  switch (feat.accessLevel) {
    case 'admin_only':
      return { 
        allowed: false, 
        reason: 'This feature is currently available in admin preview mode only.', 
        feature: feat 
      };
    case 'school_only':
      if (!options.isSchoolUser && !options.isHeadteacher && !options.isAdmin) {
        return { 
          allowed: false, 
          reason: 'This feature is exclusively available to school license accounts.', 
          feature: feat 
        };
      }
      return { allowed: true, feature: feat };
    case 'pro_only':
      if (!options.isPro && !options.isSchoolUser && !options.isAdmin) {
        return { 
          allowed: false, 
          reason: 'This feature requires a TeacherSuite Pro or School subscription.', 
          feature: feat 
        };
      }
      return { allowed: true, feature: feat };
    case 'disabled':
      return { 
        allowed: false, 
        reason: feat.maintenanceMessage || 'This feature is currently disabled.', 
        feature: feat 
      };
    case 'all':
    default:
      return { allowed: true, feature: feat };
  }
};
