import { useState, useEffect } from 'react';
import { AppControlConfig, DEFAULT_APP_CONTROL_CONFIG, FeatureControl } from '../types/adminControl';
import { 
  getCachedAppControl, 
  subscribeToAppControl, 
  saveAppControlConfig, 
  isFeatureAccessible 
} from '../services/appControlService';

export const useAppControl = () => {
  const [config, setConfig] = useState<AppControlConfig>(getCachedAppControl);

  useEffect(() => {
    const unsubscribe = subscribeToAppControl((newConfig) => {
      setConfig(newConfig);
    });

    return () => unsubscribe();
  }, []);

  const checkFeature = (
    featureId: keyof AppControlConfig['features'],
    options: {
      isAdmin?: boolean;
      isPro?: boolean;
      isSchoolUser?: boolean;
      isHeadteacher?: boolean;
    } = {}
  ) => {
    return isFeatureAccessible(featureId, options);
  };

  const isFeatureAllowed = (
    featureId: keyof AppControlConfig['features'],
    options: {
      isAdmin?: boolean;
      isPro?: boolean;
      isSchoolUser?: boolean;
      isHeadteacher?: boolean;
    } = {}
  ): boolean => {
    return isFeatureAccessible(featureId, options).allowed;
  };

  const updateConfig = async (
    updates: Partial<AppControlConfig>,
    adminEmail?: string
  ) => {
    await saveAppControlConfig(updates, adminEmail);
  };

  return {
    config,
    checkFeature,
    isFeatureAllowed,
    updateConfig,
    isMaintenanceActive: config.system_ops?.maintenance_mode ?? false,
    maintenanceInfo: {
      title: config.system_ops?.maintenance_title || 'System Maintenance',
      message: config.system_ops?.maintenance_message || 'The system is currently undergoing scheduled maintenance.',
      eta: config.system_ops?.maintenance_eta || ''
    },
    isReadOnlyMode: config.system_ops?.emergency_read_only_mode ?? false,
    aiConfig: config.ai_engine,
    studentEconomy: config.student_economy,
    monetization: config.monetization
  };
};
