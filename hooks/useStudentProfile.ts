import { useState, useEffect } from 'react';

export interface PersistentStudentProfile {
  id: string;
  name: string;
  avatar: string;
}

const generateId = () => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
};

export const useStudentProfile = () => {
  const [profile, setProfile] = useState<PersistentStudentProfile | null>(() => {
    const saved = localStorage.getItem('navii_student_profile');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return null;
      }
    }
    
    // Migrate legacy data
    const legacyName = localStorage.getItem('navii_student_name');
    const legacyAvatar = localStorage.getItem('navii_student_avatar');
    
    if (legacyName && legacyAvatar) {
      const newProfile = {
        id: generateId(),
        name: legacyName,
        avatar: legacyAvatar
      };
      localStorage.setItem('navii_student_profile', JSON.stringify(newProfile));
      return newProfile;
    }
    
    return null;
  });

  const saveProfile = (name: string, avatar: string) => {
    const newProfile = {
      id: profile?.id || generateId(),
      name,
      avatar
    };
    localStorage.setItem('navii_student_profile', JSON.stringify(newProfile));
    setProfile(newProfile);
    
    // Also save legacy formats for backwards compatibility
    localStorage.setItem('navii_student_name', name);
    localStorage.setItem('navii_student_avatar', avatar);
    
    return newProfile;
  };

  return { profile, saveProfile };
};
