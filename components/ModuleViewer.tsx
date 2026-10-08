import React, { useState, useEffect } from 'react';
import { InteractiveModule, ModulePage } from '../types';
import { ThemeColors } from '../themes';
import { ChevronLeft, ChevronRight, PlayCircle, Volume2, VolumeX, CheckCircle2, ArrowRight, XCircle, Award, Target, Trophy, Clock, X, Sparkles, BookOpen, Layers, RotateCcw, HelpCircle, List, Flame, Zap, Check, FileText } from 'lucide-react';

const playSound = (type: 'correct' | 'incorrect' | 'fanfare' | 'streak') => {
  try {
    const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    if (type === 'correct') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1046.50, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    } else if (type === 'streak') {
      const notes = [[523.25, 0.08], [659.25, 0.08], [783.99, 0.08], [1046.50, 0.2]];
      let startTime = ctx.currentTime;
      notes.forEach(([freq, dur]) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.connect(g);
        g.connect(ctx.destination);
        o.frequency.value = freq;
        g.gain.setValueAtTime(0.12, startTime);
        g.gain.exponentialRampToValueAtTime(0.01, startTime + dur - 0.02);
        o.start(startTime);
        o.stop(startTime + dur);
        startTime += dur;
      });
    } else if (type === 'incorrect') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(90, ctx.currentTime + 0.25);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.25);
      osc.start();
      osc.stop(ctx.currentTime + 0.25);
    } else if (type === 'fanfare') {
      const notes = [[523.25, 0.12], [659.25, 0.12], [783.99, 0.12], [1046.50, 0.45]];
      let startTime = ctx.currentTime;
      notes.forEach(([freq, dur]) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'square';
        o.connect(g);
        g.connect(ctx.destination);
        o.frequency.value = freq;
        g.gain.setValueAtTime(0.12, startTime);
        g.gain.exponentialRampToValueAtTime(0.01, startTime + dur - 0.05);
        o.start(startTime);
        o.stop(startTime + dur);
        startTime += dur;
      });
    }
  } catch (e) {
    console.warn("AudioContext playback error", e);
  }
};

const getEmbedUrl = (url: string) => {
  if (!url) return '';
  try {
    if (url.includes('youtube.com') || url.includes('youtu.be')) {
      let videoId = '';
      if (url.includes('shorts/')) {
        videoId = url.split('shorts/')[1]?.split('?')[0];
      } else if (url.includes('v=')) {
        videoId = url.split('v=')[1]?.split('&')[0];
      } else if (url.includes('youtu.be/')) {
        videoId = url.split('youtu.be/')[1]?.split('?')[0];
      } else if (url.includes('embed/')) {
        return url;
      }
      
      if (videoId) return `https://www.youtube.com/embed/${videoId}`;
    }
  } catch (e) {
    console.error("Failed to parse video url", e);
  }
  return url;
};

interface ModuleViewerProps {
  module: InteractiveModule;
  theme: ThemeColors;
  isDark: boolean;
  onComplete?: (score: number, totalQuestions: number, timeSpent: Record<string, number>, answers: Record<string, string>) => void;
  onClose?: () => void;
}

export const ModuleViewer: React.FC<ModuleViewerProps> = ({ module, theme, isDark, onComplete, onClose }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [timeSpent, setTimeSpent] = useState<Record<string, number>>({});
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [wrongShake, setWrongShake] = useState<string | null>(null);
  const [isFlipped, setIsFlipped] = useState(false);
  const [pageStartTime, setPageStartTime] = useState(Date.now());
  const [showResults, setShowResults] = useState(false);
  const [flashcardStatus, setFlashcardStatus] = useState<Record<string, 'got_it' | 'review'>>({});
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [activeReadingIndex, setActiveReadingIndex] = useState<number | 'all' | null>(null);
  const [showToc, setShowToc] = useState(false);
  const [streak, setStreak] = useState(0);

  const pages = (module.pages || []).map((p, index) => ({
    ...p,
    id: p.id ? `${p.id}_${index}` : `fallback_${index}`
  }));
  const currentPage = pages[currentIndex];

  useEffect(() => {
    setPageStartTime(Date.now());
    setIsFlipped(false);
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  }, [currentIndex]);

  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' || 
        document.activeElement?.tagName === 'TEXTAREA' ||
        (document.activeElement as HTMLElement)?.isContentEditable
      ) {
        return;
      }
      
      if (showResults) return;
      if (e.key === 'ArrowRight') {
        if (currentPage.type !== 'mini_question' || answers[currentPage.id]) {
          handleNext();
        }
      } else if (e.key === 'ArrowLeft') {
        handlePrev();
      } else if (e.key === ' ' || e.key === 'Spacebar') {
        if (currentPage.type === 'flashcard') {
          e.preventDefault();
          setIsFlipped(prev => !prev);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentIndex, showResults, currentPage, answers]);

  const handleNext = () => {
    const spent = Math.floor((Date.now() - pageStartTime) / 1000);
    setTimeSpent(prev => ({
      ...prev,
      [currentPage.id]: (prev[currentPage.id] || 0) + spent
    }));

    if (currentIndex < pages.length - 1) {
      setCurrentIndex(prev => prev + 1);
    } else {
      setShowResults(true);
      playSound('fanfare');
      import('canvas-confetti').then(module => {
        const confetti = module.default;
        confetti({
          particleCount: 120,
          spread: 80,
          origin: { y: 0.6 }
        });
      });
    }
  };

  const handleFinish = () => {
    let score = 0;
    let totalQuestions = 0;
    pages.forEach(p => {
      if (p.type === 'mini_question') {
        totalQuestions++;
        if (answers[p.id] === p.correctAnswer) score++;
      }
    });
    if (onComplete) onComplete(score, totalQuestions, timeSpent, answers);
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(prev => prev - 1);
    }
  };

  const getBestVoice = (): SpeechSynthesisVoice | null => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return null;

    const preferredVoiceNames = [
      'Google US English',
      'Google UK English Female',
      'Samantha',
      'Karen',
      'Serena',
      'Daniel',
      'Microsoft Jenny Online (Natural) - English (United States)',
      'Microsoft Aria Online (Natural) - English (United States)',
      'Microsoft Guy Online (Natural) - English (United States)',
      'Microsoft Zira - English (United States)',
      'Alex'
    ];

    for (const name of preferredVoiceNames) {
      const found = voices.find(v => v.name.includes(name) || v.name === name);
      if (found) return found;
    }

    const englishVoice = voices.find(v => v.lang.startsWith('en') && (v.name.includes('Natural') || v.name.includes('Enhanced')));
    if (englishVoice) return englishVoice;

    return voices.find(v => v.lang.startsWith('en')) || voices[0] || null;
  };

  const handleSpeak = (text: string, index: number | 'all' = 'all') => {
    if ('speechSynthesis' in window) {
      if (isSpeaking && activeReadingIndex === index) {
        window.speechSynthesis.cancel();
        setIsSpeaking(false);
        setActiveReadingIndex(null);
        return;
      }

      window.speechSynthesis.cancel();
      const cleanText = text
        .replace(/\*\*(.*?)\*\*/g, '$1')
        .replace(/\*(.*?)\*/g, '$1')
        .replace(/#/g, '')
        .replace(/`([^`]+)`/g, '$1')
        .trim();

      const utterance = new SpeechSynthesisUtterance(cleanText);
      const bestVoice = getBestVoice();
      if (bestVoice) {
        utterance.voice = bestVoice;
      }
      utterance.rate = 0.88;
      utterance.pitch = 1.05;

      utterance.onend = () => {
        setIsSpeaking(false);
        setActiveReadingIndex(null);
      };
      utterance.onerror = () => {
        setIsSpeaking(false);
        setActiveReadingIndex(null);
      };
      
      setIsSpeaking(true);
      setActiveReadingIndex(index);
      window.speechSynthesis.speak(utterance);
    }
  };

  if (!currentPage && !showResults) return null;

  const progressPct = showResults ? 100 : ((currentIndex + 1) / pages.length) * 100;

  // Flashcard counts
  const totalFlashcards = pages.filter(p => p.type === 'flashcard').length;
  const gotItCount = Object.values(flashcardStatus).filter(s => s === 'got_it').length;

  if (showResults) {
    let totalQs = 0;
    let correct = 0;
    let totalTime = 0;
    Object.values(timeSpent).forEach(t => totalTime += t);

    const incorrectAnswers: any[] = [];
    pages.forEach(p => {
      if (p.type === 'mini_question') {
        totalQs++;
        if (answers[p.id] === p.correctAnswer) {
          correct++;
        } else {
          incorrectAnswers.push({
            question: p.question,
            selected: answers[p.id],
            correct: p.correctAnswer
          });
        }
      }
    });

    const accuracy = totalQs > 0 ? Math.round((correct / totalQs) * 100) : 100;

    return (
      <div className={`h-full w-full flex flex-col items-center justify-center p-6 overflow-y-auto ${isDark ? 'bg-[#0a0d18] text-white' : 'bg-[#f6f8fc] text-slate-900'}`}>
        <div className="w-full max-w-3xl animate-fade-in-up py-8">
          <div className="text-center mb-10">
            <div className="w-28 h-28 mx-auto bg-gradient-to-tr from-indigo-500/30 via-purple-500/20 to-amber-500/30 text-amber-500 rounded-full flex items-center justify-center mb-6 relative shadow-[0_0_50px_rgba(99,102,241,0.3)] border border-amber-500/30">
              <Trophy size={56} />
              <div className={`absolute -top-1 -right-1 bg-emerald-500 text-white w-9 h-9 rounded-full flex items-center justify-center font-black border-4 ${isDark ? 'border-[#0a0d18]' : 'border-white'} shadow-lg`}>
                ✨
              </div>
            </div>
            
            <div className="inline-flex items-center gap-2 bg-gradient-to-r from-amber-500/20 via-indigo-500/20 to-emerald-500/20 border border-amber-500/30 px-4 py-1.5 rounded-full font-black text-amber-700 dark:text-amber-300 mb-4 shadow-md text-sm">
              <Zap size={16} className="text-amber-500 animate-bounce" /> +250 XP & Rewards Unlocked!
            </div>

            <h1 className={`text-3xl md:text-5xl font-black mb-3 ${isDark ? 'text-white' : 'text-slate-900'} tracking-tight`}>Module Completed!</h1>
            <p className={`text-lg ${isDark ? 'text-slate-300' : 'text-slate-600'} mb-8 max-w-md mx-auto`}>
              {accuracy === 100 ? '🎉 Flawless performance! You mastered this entire module.' : accuracy >= 80 ? '🌟 Great effort! Excellent grasp of the concepts.' : '💪 Good practice! Review key points below to sharpen your knowledge.'}
            </p>
            
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <div className={`p-5 rounded-3xl border ${isDark ? 'bg-[#14182b] border-[#222946] text-white' : 'bg-white border-slate-200 shadow-md text-slate-900'}`}>
                <Target size={22} className="text-indigo-500 mx-auto mb-2" />
                <div className={`text-3xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>{correct}/{totalQs}</div>
                <div className={`text-xs font-bold ${isDark ? 'text-slate-400' : 'text-slate-500'} uppercase tracking-widest mt-1`}>Quiz Score</div>
              </div>
              <div className={`p-5 rounded-3xl border ${isDark ? 'bg-[#14182b] border-[#222946] text-white' : 'bg-white border-slate-200 shadow-md text-slate-900'}`}>
                <Award size={22} className="text-emerald-500 mx-auto mb-2" />
                <div className="text-3xl font-black text-emerald-600 dark:text-emerald-400">{accuracy}%</div>
                <div className={`text-xs font-bold ${isDark ? 'text-slate-400' : 'text-slate-500'} uppercase tracking-widest mt-1`}>Accuracy</div>
              </div>
              <div className={`col-span-2 md:col-span-1 p-5 rounded-3xl border ${isDark ? 'bg-[#14182b] border-[#222946] text-white' : 'bg-white border-slate-200 shadow-md text-slate-900'}`}>
                <Clock size={22} className="text-amber-500 mx-auto mb-2" />
                <div className="text-3xl font-black text-amber-600 dark:text-amber-300">{Math.floor(totalTime / 60)}m {totalTime % 60}s</div>
                <div className={`text-xs font-bold ${isDark ? 'text-slate-400' : 'text-slate-500'} uppercase tracking-widest mt-1`}>Time Spent</div>
              </div>
            </div>
          </div>

          {incorrectAnswers.length > 0 && (
            <div className={`p-6 md:p-8 rounded-3xl mb-8 border shadow-xl ${isDark ? 'bg-[#14182b] border-[#222946]' : 'bg-white border-slate-200'}`}>
              <h2 className={`text-xl font-black ${isDark ? 'text-white border-white/10' : 'text-slate-900 border-slate-200'} mb-4 border-b pb-3 flex items-center gap-2`}>
                <HelpCircle size={20} className="text-amber-500" /> Review Mistakes
              </h2>
              <div className="space-y-4">
                {incorrectAnswers.map((item, idx) => (
                  <div key={idx} className={`p-4 rounded-2xl border ${isDark ? 'bg-[#1a203a] border-[#283158]' : 'bg-slate-50 border-slate-200'}`}>
                    <p className={`font-bold text-base ${isDark ? 'text-white' : 'text-slate-900'} mb-2`}>{item.question}</p>
                    <div className="flex flex-col gap-1.5 text-xs font-medium">
                      <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 bg-rose-500/10 px-3 py-1.5 rounded-lg border border-rose-500/20">
                        <XCircle size={14} /> <span>Your answer: <span className="font-bold">{item.selected || 'No answer'}</span></span>
                      </div>
                      <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-3 py-1.5 rounded-lg border border-emerald-500/20">
                        <CheckCircle2 size={14} /> <span>Correct answer: <span className="font-bold">{item.correct}</span></span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          
          <div className="flex justify-center">
            <button 
              onClick={handleFinish}
              className="w-full md:w-auto px-10 py-4 rounded-2xl font-black text-lg bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-600 hover:from-indigo-500 hover:to-purple-500 text-white shadow-xl shadow-indigo-500/30 transition-all hover:-translate-y-1 flex items-center justify-center gap-2"
            >
              <Sparkles size={20} /> Claim Rewards & Return
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`h-full w-full flex flex-col relative ${isDark ? 'bg-[#0a0d18] text-white' : 'bg-[#f6f8fc] text-slate-900'}`}>
      
      {/* Table of Contents Slide-out Overlay Drawer */}
      {showToc && (
        <div className="absolute inset-0 bg-black/70 backdrop-blur-md z-40 flex justify-start animate-fade-in">
          <div className={`w-80 max-w-[85vw] h-full ${isDark ? 'bg-[#111528] border-white/10' : 'bg-white border-slate-200'} border-r p-6 flex flex-col overflow-y-auto shadow-2xl`}>
            <div className={`flex items-center justify-between pb-4 border-b ${isDark ? 'border-white/10' : 'border-slate-200'} mb-4`}>
              <div className="flex items-center gap-2">
                <List size={20} className="text-indigo-500" />
                <h3 className={`font-black ${isDark ? 'text-white' : 'text-slate-900'} text-lg`}>Table of Contents</h3>
              </div>
              <button onClick={() => setShowToc(false)} className={`p-1.5 ${isDark ? 'text-slate-400 hover:text-white bg-white/5' : 'text-slate-500 hover:text-slate-900 bg-slate-100'} rounded-lg`}>
                <X size={18} />
              </button>
            </div>

            <div className="space-y-2 flex-1 overflow-y-auto">
              {pages.map((p, idx) => {
                const isActive = idx === currentIndex;
                const isAnswered = p.type === 'mini_question' && answers[p.id];
                return (
                  <button
                    key={p.id}
                    onClick={() => {
                      setCurrentIndex(idx);
                      setShowToc(false);
                    }}
                    className={`w-full p-3 rounded-xl text-left font-bold text-xs flex items-center justify-between border transition-all ${
                      isActive 
                        ? (isDark ? 'bg-indigo-500/20 border-indigo-500/40 text-white shadow-md' : 'bg-indigo-50 border-indigo-300 text-indigo-900 shadow-sm') 
                        : (isDark ? 'bg-white/5 border-white/5 text-slate-300 hover:bg-white/10' : 'bg-slate-50 border-slate-100 text-slate-700 hover:bg-slate-100')
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`w-5 h-5 rounded-full ${isDark ? 'bg-white/10 text-indigo-300' : 'bg-indigo-100 text-indigo-700'} text-[10px] font-black flex items-center justify-center shrink-0`}>
                        {idx + 1}
                      </span>
                      <span className="truncate">
                        {p.type === 'slide' ? (p.title || 'Slide') : p.type === 'mini_question' ? 'Knowledge Check' : p.type === 'flashcard' ? 'Flashcard' : 'Video Lesson'}
                      </span>
                    </div>
                    {isAnswered && <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Top Header & Glow Progress Bar */}
      <div className={`px-4 py-3 md:px-6 md:py-4 shadow-lg z-20 sticky top-0 border-b ${isDark ? 'border-white/10 bg-[#111528]/95' : 'border-slate-200 bg-white/95'} backdrop-blur-xl transition-colors`}>
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2 min-w-0">
            {onClose && (
              <button 
                onClick={onClose}
                className={`p-2 rounded-xl ${isDark ? 'bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900'} transition-colors shrink-0`}
                title="Close module"
              >
                <X size={18} />
              </button>
            )}
            <button 
              onClick={() => setShowToc(true)}
              className={`p-2 rounded-xl ${isDark ? 'bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 border-indigo-500/30' : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200'} border transition-colors shrink-0 flex items-center gap-1 text-xs font-bold`}
              title="Table of Contents"
            >
              <List size={18} />
              <span className="hidden sm:inline">Topics</span>
            </button>
            <div className="min-w-0 ml-1">
              <span className={`text-[10px] font-extrabold uppercase tracking-widest ${isDark ? 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20' : 'text-indigo-700 bg-indigo-50 border-indigo-200'} px-2 py-0.5 rounded-full border`}>
                {module.subject || 'Module'}
              </span>
              <h1 className={`text-base md:text-xl font-black ${isDark ? 'text-white' : 'text-slate-900'} truncate leading-tight mt-0.5`}>{module.topic}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {streak >= 2 && (
              <span className="text-xs font-black text-amber-700 dark:text-amber-300 bg-amber-500/20 px-2.5 py-1 rounded-xl border border-amber-500/30 flex items-center gap-1 animate-pulse shadow-sm">
                <Flame size={14} className="text-amber-500" /> {streak} Streak!
              </span>
            )}
            <span className={`text-xs font-black ${isDark ? 'text-slate-300 bg-white/10 border-white/10' : 'text-slate-700 bg-slate-100 border-slate-200'} px-3 py-1.5 rounded-xl border backdrop-blur-md`}>
              {currentIndex + 1} / {pages.length}
            </span>
          </div>
        </div>

        {/* Animated Glowing Progress Bar */}
        <div className={`max-w-4xl mx-auto h-2 ${isDark ? 'bg-slate-800/80 border-white/5' : 'bg-slate-200 border-slate-300'} rounded-full overflow-hidden p-0.5 border`}>
          <div 
            className="h-full bg-gradient-to-r from-indigo-500 via-purple-500 to-[#89fff1] rounded-full transition-all duration-500 ease-out shadow-[0_0_12px_rgba(137,255,241,0.5)]" 
            style={{ width: `${progressPct}%` }} 
          />
        </div>
      </div>

      {/* Content Canvas */}
      <div className="flex-1 overflow-y-auto p-4 md:p-8 flex flex-col justify-start items-center pb-24 min-h-0">
        <div className="w-full max-w-3xl my-auto py-4">
          
          {/* Media Attachments */}
          {currentPage.type !== 'video' && (currentPage.imageUrl || currentPage.videoUrl) && (
            <div className={`mb-6 p-4 rounded-3xl border shadow-xl ${isDark ? 'bg-[#14182b] border-[#222946]' : 'bg-white border-slate-200'}`}>
              {currentPage.videoUrl && (
                <div className="aspect-video w-full rounded-2xl overflow-hidden bg-black mb-3 last:mb-0 shadow-inner">
                  <iframe 
                    src={getEmbedUrl(currentPage.videoUrl)} 
                    title="Video player" 
                    className="w-full h-full"
                    allowFullScreen
                  />
                </div>
              )}
              {currentPage.imageUrl && (
                <img src={currentPage.imageUrl} alt="Media content" className="w-full max-h-[360px] object-cover rounded-2xl shadow-md mb-3 last:mb-0" />
              )}
            </div>
          )}
          
          {/* SLIDE PAGE */}
          {currentPage.type === 'slide' && (
            <div className={`p-6 md:p-10 rounded-[2.5rem] border shadow-xl relative overflow-hidden backdrop-blur-xl ${isDark ? 'bg-gradient-to-br from-[#14182b]/95 via-[#1a203a]/90 to-[#101426]/95 border-[#283158]' : 'bg-white border-slate-200'}`}>
              <div className="flex justify-between items-start gap-4 mb-6">
                <div>
                  <span className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20' : 'text-indigo-700 bg-indigo-50 border-indigo-200'} px-3 py-1 rounded-full border`}>
                    Slide {currentIndex + 1}
                  </span>
                  <h2 className={`text-2xl md:text-4xl font-black ${isDark ? 'text-white' : 'text-slate-900'} mt-2 leading-tight tracking-tight`}>{currentPage.title}</h2>
                </div>
                <button 
                  onClick={() => handleSpeak(`${currentPage.title}. ${currentPage.content?.join('. ')}`)}
                  className={`p-3.5 rounded-2xl transition-all shadow-md flex items-center justify-center ${isSpeaking ? 'bg-amber-500 text-white shadow-amber-500/30 animate-pulse' : (isDark ? 'bg-indigo-500/20 text-indigo-300 hover:bg-indigo-500/30 border border-indigo-500/30' : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200')}`}
                  title={isSpeaking ? 'Stop reading' : 'Read aloud'}
                >
                  {isSpeaking ? <VolumeX size={22} /> : <Volume2 size={22} />}
                </button>
              </div>

              <div className={`space-y-4 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                {currentPage.content?.map((text, i) => {
                  const cleanText = text.replace(/^[\s\-\*\•\d+\.]+\s*/, '').trim();
                  const isParagraphSpeaking = isSpeaking && activeReadingIndex === i;
                  return (
                    <div 
                      key={i} 
                      className={`flex items-start justify-between gap-3 p-4 rounded-2xl border backdrop-blur-sm transition-all ${
                        isParagraphSpeaking 
                          ? 'bg-amber-500/20 border-amber-400 ring-2 ring-amber-400/50 shadow-[0_0_20px_rgba(251,191,36,0.3)]' 
                          : (isDark ? 'bg-white/5 border-white/5' : 'bg-slate-50 border-slate-200')
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 mt-2 shrink-0 shadow-[0_0_8px_rgba(99,102,241,0.8)]" />
                        <p className="text-base md:text-lg font-medium leading-relaxed">{cleanText}</p>
                      </div>

                      <button
                        onClick={() => handleSpeak(cleanText, i)}
                        className={`p-2 rounded-xl transition-all border shrink-0 ${
                          isParagraphSpeaking 
                            ? 'bg-amber-500 text-white border-amber-400 animate-bounce shadow-md' 
                            : (isDark ? 'bg-white/5 hover:bg-white/20 text-slate-300 hover:text-white border-white/10 opacity-70 hover:opacity-100' : 'bg-white hover:bg-slate-100 text-slate-600 hover:text-slate-900 border-slate-200')
                        }`}
                        title="Read paragraph aloud"
                      >
                        <Volume2 size={16} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* VIDEO PAGE */}
          {currentPage.type === 'video' && (
            <div className={`p-6 rounded-[2.5rem] border shadow-xl ${isDark ? 'bg-[#14182b] border-[#222946]' : 'bg-white border-slate-200'}`}>
              <div className="flex items-center gap-3 mb-6">
                <div className={`p-2.5 ${isDark ? 'bg-indigo-500/20 text-indigo-400 border-indigo-500/30' : 'bg-indigo-50 text-indigo-700 border-indigo-200'} rounded-xl border`}>
                  <PlayCircle size={22} />
                </div>
                <h2 className={`text-xl md:text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>Watch Video Lesson</h2>
              </div>
              <div className="aspect-video w-full rounded-2xl overflow-hidden bg-black shadow-2xl border border-white/10">
                {currentPage.videoUrl ? (
                   <iframe 
                    src={getEmbedUrl(currentPage.videoUrl)} 
                    title="Video player" 
                    className="w-full h-full"
                    allowFullScreen
                  />
                ) : (
                  <div className={`w-full h-full flex flex-col items-center justify-center ${isDark ? 'text-slate-400' : 'text-slate-500'} gap-2`}>
                    <PlayCircle size={40} className="opacity-40" />
                    <span>No video link provided</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* FLASHCARD PAGE */}
          {currentPage.type === 'flashcard' && (
            <div className="flex flex-col items-center">
              <div className="text-center mb-6">
                <div className="flex items-center gap-2 justify-center mb-1">
                  <span className={`text-xs font-black uppercase tracking-widest ${isDark ? 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20' : 'text-indigo-700 bg-indigo-50 border-indigo-200'} px-3 py-1 rounded-full border`}>
                    Interactive Flashcard
                  </span>
                  {totalFlashcards > 0 && (
                    <span className={`text-xs font-bold ${isDark ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20' : 'text-emerald-700 bg-emerald-50 border-emerald-200'} px-2.5 py-1 rounded-full border`}>
                      Got it: {gotItCount}/{totalFlashcards}
                    </span>
                  )}
                </div>
                <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'} mt-1 font-medium`}>Tap the card or press <kbd className={`px-1.5 py-0.5 ${isDark ? 'bg-white/10 border-white/20 text-white' : 'bg-slate-200 border-slate-300 text-slate-800'} rounded border font-mono`}>Space</kbd> to flip</p>
              </div>

              <div 
                onClick={() => setIsFlipped(!isFlipped)}
                className="w-full h-80 perspective-1000 cursor-pointer group"
              >
                <div className={`relative w-full h-full transition-transform duration-500 preserve-3d ${isFlipped ? 'rotate-y-180' : ''}`}>
                  {/* FRONT */}
                  <div className={`absolute w-full h-full backface-hidden p-8 rounded-[2.5rem] border shadow-2xl flex flex-col items-center justify-center text-center ${isDark ? 'bg-gradient-to-br from-[#181d38] via-[#1f2648] to-[#12162b] border-indigo-500/30' : 'bg-white border-slate-200'}`}>
                    <span className={`text-xs font-bold ${isDark ? 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20' : 'text-indigo-700 bg-indigo-50 border-indigo-200'} uppercase tracking-widest mb-4 px-3 py-1 rounded-full border`}>
                      Question / Concept
                    </span>
                    <h3 className={`text-2xl md:text-3xl font-black ${isDark ? 'text-white' : 'text-slate-900'} leading-snug px-4`}>{currentPage.front}</h3>
                    <div className={`absolute bottom-6 text-xs font-bold ${isDark ? 'text-slate-400 bg-white/5 border-white/10' : 'text-slate-600 bg-slate-100 border-slate-200'} flex items-center gap-2 px-3 py-1.5 rounded-full border`}>
                      <RotateCcw size={14} className="text-indigo-500" /> Tap to flip card
                    </div>
                  </div>

                  {/* BACK */}
                  <div className="absolute w-full h-full backface-hidden rotate-y-180 p-8 rounded-[2.5rem] border shadow-2xl flex flex-col items-center justify-center text-center bg-gradient-to-br from-indigo-600 via-purple-700 to-indigo-800 border-indigo-400/40 text-white">
                    <span className="text-xs font-bold text-indigo-200 uppercase tracking-widest mb-4 bg-white/10 px-3 py-1 rounded-full border border-white/20">
                      Answer / Explanation
                    </span>
                    <h3 className="text-2xl md:text-3xl font-black text-white flex-1 flex items-center justify-center px-4 leading-snug">{currentPage.back}</h3>
                    
                    <div className="flex gap-3 mt-4 w-full max-w-sm" onClick={e => e.stopPropagation()}>
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          setFlashcardStatus(p => ({...p, [currentPage.id]: 'got_it'}));
                          playSound('correct');
                          setTimeout(() => {
                            setIsFlipped(false);
                            handleNext();
                          }, 350);
                        }}
                        className={`flex-1 py-3 rounded-xl font-bold transition-all text-sm flex items-center justify-center gap-1.5 shadow-lg ${flashcardStatus[currentPage.id] === 'got_it' ? 'bg-emerald-500 text-white' : 'bg-white/15 hover:bg-white/25 text-white border border-white/20'}`}
                      >
                        👍 Got It
                      </button>
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          setFlashcardStatus(p => ({...p, [currentPage.id]: 'review'}));
                          playSound('incorrect');
                          setTimeout(() => {
                            setIsFlipped(false);
                            handleNext();
                          }, 350);
                        }}
                        className={`flex-1 py-3 rounded-xl font-bold transition-all text-sm flex items-center justify-center gap-1.5 shadow-lg ${flashcardStatus[currentPage.id] === 'review' ? 'bg-amber-500 text-white' : 'bg-white/15 hover:bg-white/25 text-white border border-white/20'}`}
                      >
                        🔄 Need Review
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  handleSpeak(isFlipped ? currentPage.back || '' : currentPage.front || '');
                }}
                className={`mt-6 p-3 ${isDark ? 'bg-white/5 hover:bg-white/10 text-slate-300 border-white/10' : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200 shadow-sm'} rounded-full border transition-colors`}
                title="Read card aloud"
              >
                <Volume2 size={20} />
              </button>
            </div>
          )}

          {/* MINI QUESTION PAGE */}
          {currentPage.type === 'mini_question' && (
            <div className={`p-6 md:p-10 rounded-[2.5rem] border shadow-xl backdrop-blur-xl ${isDark ? 'bg-gradient-to-br from-[#14182b]/95 via-[#1a203a]/90 to-[#101426]/95 border-[#283158]' : 'bg-white border-slate-200'}`}>
              <div className="flex justify-between items-start gap-4 mb-6">
                <div>
                  <span className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-amber-400 bg-amber-500/10 border-amber-500/20' : 'text-amber-700 bg-amber-100 border-amber-200'} px-3 py-1 rounded-full border flex items-center gap-1.5 w-fit`}>
                    <Sparkles size={13} /> Check Knowledge
                  </span>
                  <h2 className={`text-xl md:text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'} mt-3 leading-snug`}>{currentPage.question}</h2>
                </div>
                <button 
                  onClick={() => handleSpeak(currentPage.question || '')}
                  className={`p-3 ${isDark ? 'bg-white/5 hover:bg-white/10 text-slate-300 border-white/10' : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'} rounded-2xl border transition-colors shrink-0`}
                >
                  <Volume2 size={20} />
                </button>
              </div>
              
              <div className="space-y-3 mt-6">
                {currentPage.options?.map((opt, i) => {
                  const optionLetter = String.fromCharCode(65 + i);
                  const isSelected = answers[currentPage.id] === opt;
                  const hasAnswered = !!answers[currentPage.id];
                  const isCorrect = opt === currentPage.correctAnswer;
                  
                  let buttonClass = '';
                  let badgeClass = '';
                  
                  if (!hasAnswered) {
                    buttonClass = isDark ? 'bg-[#181d38] hover:bg-[#22294e] border-[#29325c] text-white' : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-900 shadow-sm';
                    badgeClass = isDark ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30' : 'bg-indigo-100 text-indigo-700 border-indigo-200';
                  } else if (isCorrect) {
                    buttonClass = 'bg-emerald-500/20 border-emerald-500 text-emerald-700 dark:text-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.3)]';
                    badgeClass = 'bg-emerald-500 text-white border-emerald-400';
                  } else if (isSelected && !isCorrect) {
                    buttonClass = 'bg-rose-500/20 border-rose-500 text-rose-700 dark:text-rose-300 shadow-[0_0_20px_rgba(244,63,94,0.3)]';
                    badgeClass = 'bg-rose-500 text-white border-rose-400';
                  } else {
                    buttonClass = `opacity-40 ${isDark ? 'bg-[#14182b] border-[#1e243d] text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-400'}`;
                    badgeClass = isDark ? 'bg-white/10 text-slate-400 border-white/10' : 'bg-slate-200 text-slate-500 border-slate-300';
                  }

                  if (wrongShake === opt) {
                    buttonClass += ' animate-shake';
                  }

                  return (
                    <button
                      key={i}
                      disabled={hasAnswered}
                      onClick={(e) => {
                        setAnswers(prev => ({ ...prev, [currentPage.id]: opt }));
                        if (opt === currentPage.correctAnswer) {
                          setStreak(prev => {
                            const newStreak = prev + 1;
                            if (newStreak >= 2) playSound('streak');
                            else playSound('correct');
                            return newStreak;
                          });
                          import('canvas-confetti').then(module => {
                            const confetti = module.default;
                            const rect = e.currentTarget.getBoundingClientRect();
                            const x = (rect.left + rect.width / 2) / window.innerWidth;
                            const y = (rect.top + rect.height / 2) / window.innerHeight;
                            confetti({
                              particleCount: 50,
                              spread: 60,
                              origin: { x, y },
                              colors: ['#10b981', '#3b82f6', '#f59e0b']
                            });
                          });
                        } else {
                          setStreak(0);
                          setWrongShake(opt);
                          setTimeout(() => setWrongShake(null), 500);
                          playSound('incorrect');
                        }
                      }}
                      className={`w-full p-4 md:p-5 rounded-2xl border text-left font-bold text-base md:text-lg transition-all flex items-center justify-between gap-3 group ${buttonClass}`}
                    >
                      <div className="flex items-start gap-3.5 flex-1 min-w-0">
                        <span className={`w-8 h-8 rounded-xl font-black text-sm flex items-center justify-center border shrink-0 transition-colors mt-0.5 ${badgeClass}`}>
                          {optionLetter}
                        </span>
                        <span className="flex-1 leading-snug whitespace-normal break-words text-left">{opt}</span>
                      </div>
                      {hasAnswered && isCorrect && <CheckCircle2 size={20} className="text-emerald-500 shrink-0 mt-1" />}
                      {hasAnswered && isSelected && !isCorrect && <XCircle size={20} className="text-rose-500 shrink-0 mt-1" />}
                    </button>
                  );
                })}
              </div>

              {answers[currentPage.id] && (
                <div className={`mt-6 p-4 rounded-2xl border text-sm font-medium animate-fade-in ${
                  answers[currentPage.id] === currentPage.correctAnswer
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-800 dark:text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/20 text-rose-800 dark:text-rose-300'
                }`}>
                  {answers[currentPage.id] === currentPage.correctAnswer ? (
                    <div className="flex items-center gap-2 font-bold">
                      <CheckCircle2 size={16} /> Correct! Excellent thinking. Tap "Continue" to proceed.
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-center gap-2 font-bold mb-1">
                        <XCircle size={16} /> Not quite right.
                      </div>
                      <p className="text-xs opacity-90">The correct answer is: <strong className="underline">{currentPage.correctAnswer}</strong></p>
                    </div>
                  )}
                  {currentPage.explanation && (
                    <div className="mt-3 pt-2.5 border-t border-current/15 flex items-start gap-2 text-xs">
                      <Sparkles size={14} className="shrink-0 mt-0.5 opacity-80" />
                      <div className="leading-relaxed">
                        <strong className="uppercase tracking-wider text-[10px] block opacity-90 mb-0.5">Explanation</strong>
                        {currentPage.explanation}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

        </div>
      </div>

      {/* Footer Controls */}
      <div className={`p-4 md:px-8 md:py-5 flex items-center justify-between gap-4 sticky bottom-0 border-t ${isDark ? 'border-white/10 bg-[#111528]/95' : 'border-slate-200 bg-white/95 shadow-lg'} backdrop-blur-xl z-20 transition-colors`}>
        <button
          onClick={handlePrev}
          disabled={currentIndex === 0}
          className={`px-5 py-3 rounded-2xl font-bold text-sm flex items-center gap-2 border ${isDark ? 'border-white/10 bg-white/5 hover:bg-white/10 text-white' : 'border-slate-200 bg-slate-100 hover:bg-slate-200 text-slate-700'} disabled:opacity-30 disabled:pointer-events-none transition-all`}
        >
          <ChevronLeft size={18} /> Back
        </button>

        <button
          onClick={handleNext}
          disabled={currentPage.type === 'mini_question' && !answers[currentPage.id]}
          className="px-8 py-3.5 rounded-2xl font-black text-sm flex items-center gap-2 bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-600 hover:from-indigo-500 hover:to-purple-500 text-white shadow-xl shadow-indigo-500/25 transition-all disabled:opacity-40 disabled:shadow-none disabled:pointer-events-none"
        >
          {currentIndex === pages.length - 1 ? 'Finish Module' : 'Continue'} <ArrowRight size={18} />
        </button>
      </div>
    </div>
  );
};
