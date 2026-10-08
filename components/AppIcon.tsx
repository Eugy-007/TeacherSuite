import React from 'react';

interface AppIconProps {
  size?: number;
  className?: string;
}

/**
 * Custom TeacherSuite app icon — uses the high-fidelity squircle brand asset.
 */
export const AppIcon: React.FC<AppIconProps> = ({ size = 32, className = '' }) => (
  <img 
    src="/web-app-manifest-192x192.png" 
    alt="TeacherSuite Logo" 
    width={size}
    height={size}
    className={`object-contain rounded-[20%] drop-shadow-sm ${className}`}
    style={{ width: size, height: size }}
  />
);

/**
 * Inline variant using the exact same brand asset for perfect consistency.
 */
export const AppIconMark: React.FC<AppIconProps> = ({ size = 24, className = '' }) => (
  <img 
    src="/web-app-manifest-192x192.png" 
    alt="TeacherSuite Logo" 
    width={size}
    height={size}
    className={`object-contain rounded-[20%] drop-shadow-sm ${className}`}
    style={{ width: size, height: size }}
  />
);
