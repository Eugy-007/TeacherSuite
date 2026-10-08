import React, { useState, useEffect } from 'react';


interface AppLoadingScreenProps {
  isDark: boolean;
}

const loadingMessages = [
  'Assembling your dashboard...',
  'Syncing NaCCA curriculum structures...',
  'Polishing your workspace...',
  'Authenticating session...',
  'Preparing AI models...'
];

export const AppLoadingScreen: React.FC<AppLoadingScreenProps> = ({ isDark }) => {
  const [messageIndex, setMessageIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setMessageIndex((prev) => (prev + 1) % loadingMessages.length);
    }, 2500);
    return () => clearInterval(interval);
  }, []);

  const bgClass = isDark ? 'bg-[#080a10]' : 'bg-[#f6f8fc]';
  const textClass = isDark ? 'text-[#f8fafc]' : 'text-[#0f172a]';
  const trackClass = isDark ? 'bg-[#1e243d]' : 'bg-[#e1e7f0]';
  
  return (
    <div className={`flex flex-col items-center justify-center h-[100dvh] w-full transition-colors duration-500 ${bgClass} overflow-hidden px-4`}>
      <div className="flex flex-col items-center max-w-sm w-full relative z-10">
        
        {/* Breathing Logo Glow Container */}
        <div className="relative flex items-center justify-center mb-8">
            <div className="absolute inset-0 bg-gradient-to-tr from-[#456ef4] to-[#00c0f3] opacity-40 blur-2xl rounded-full animate-breathe"></div>
            <div className="relative animate-breathe">
                <div className="w-[80px] h-[80px] md:w-[96px] md:h-[96px] flex items-center justify-center relative">
                    <img src="/web-app-manifest-192x192.png" alt="TeacherSuite Logo" className="w-full h-full object-contain rounded-[1.25rem] drop-shadow-2xl" />
                </div>
            </div>
        </div>

        {/* App Title */}
        <h1 className={`text-2xl md:text-3xl font-black tracking-tight mb-6 ${textClass}`}>
            TeacherSuite
        </h1>

        {/* Sleek Accent Loader */}
        <div className={`w-[140px] md:w-[200px] h-1 md:h-1.5 rounded-full overflow-hidden relative mb-6 ${trackClass}`}>
            <div className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#456ef4] to-[#00c0f3] w-1/2 rounded-full animate-slide-right"></div>
        </div>

        {/* Dynamic Micro-Copy */}
        <div className="h-6 relative w-full flex justify-center items-center">
            {loadingMessages.map((msg, idx) => (
                <p 
                    key={idx}
                    className={`absolute text-sm font-medium text-[#94a3b8] transition-all duration-500 ease-in-out text-center w-full px-4
                        ${idx === messageIndex ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 pointer-events-none'}
                    `}
                >
                    {msg}
                </p>
            ))}
        </div>
        
      </div>
    </div>
  );
};
