import React, { useState, useEffect, useCallback, useRef } from 'react';
import confetti from 'canvas-confetti';
import { 
  Sparkles, RefreshCw, Lock, Gamepad2, 
  BookOpen, Apple, Pencil, Calculator, 
  GraduationCap, Library, Beaker, Globe, 
  Trophy, ArrowLeft, Clock, Star, Volume2, VolumeX, Eye
} from 'lucide-react';

interface MaintenanceScreenProps {
  onBypass: () => void;
  isAdmin: boolean;
}

// 8 icons for a 4x4 grid (16 cards)
const GAME_ICONS = [
  BookOpen, Apple, Pencil, Calculator, 
  GraduationCap, Library, Beaker, Globe
];

interface CardData {
  id: number;
  iconIndex: number;
  isFlipped: boolean;
  isMatched: boolean;
  isShaking?: boolean;
  isPopping?: boolean;
}

export const MaintenanceScreen: React.FC<MaintenanceScreenProps> = ({ onBypass, isAdmin }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [cards, setCards] = useState<CardData[]>([]);
  const [flippedIndices, setFlippedIndices] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [isLocked, setIsLocked] = useState(false);
  const [isWon, setIsWon] = useState(false);
  
  // State for Timer and High Scores
  const [time, setTime] = useState(0);
  const [timerActive, setTimerActive] = useState(false);
  const [bestMoves, setBestMoves] = useState<number | null>(null);
  const [bestTime, setBestTime] = useState<number | null>(null);
  
  // State for Parallax Background
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  // Audio State
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Preview Phase State
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [previewTimeLeft, setPreviewTimeLeft] = useState(0);

  // Mouse Parallax effect
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const x = (e.clientX / window.innerWidth - 0.5) * 2;
      const y = (e.clientY / window.innerHeight - 0.5) * 2;
      setMousePos({ x, y });
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  // Load high scores on mount
  useEffect(() => {
    const savedMoves = localStorage.getItem('ts_memory_best_moves');
    const savedTime = localStorage.getItem('ts_memory_best_time');
    if (savedMoves) setBestMoves(parseInt(savedMoves, 10));
    if (savedTime) setBestTime(parseInt(savedTime, 10));
  }, []);

  // Timer Effect
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (timerActive) {
      interval = setInterval(() => {
        setTime(t => t + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [timerActive]);

  // Preview Countdown Effect
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isPreviewing && previewTimeLeft > 0) {
      timer = setTimeout(() => {
        setPreviewTimeLeft(prev => prev - 1);
      }, 1000);
    } else if (isPreviewing && previewTimeLeft === 0) {
      // End preview
      setIsPreviewing(false);
      setIsLocked(false);
      setCards(prev => prev.map(c => ({ ...c, isFlipped: false })));
    }
    return () => clearTimeout(timer);
  }, [isPreviewing, previewTimeLeft]);

  const audioCtxRef = useRef<AudioContext | null>(null);

  // Audio helper using Web Audio API
  const playSound = useCallback((type: 'flip' | 'match' | 'mismatch' | 'win') => {
    if (!soundEnabled) return;
    try {
      if (!audioCtxRef.current) {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioContextClass) return;
        audioCtxRef.current = new AudioContextClass();
      }
      
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }
      
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      if (type === 'flip') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(400, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(600, ctx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
        osc.start();
        osc.stop(ctx.currentTime + 0.1);
      } else if (type === 'match') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, ctx.currentTime);
        osc.frequency.setValueAtTime(554.37, ctx.currentTime + 0.1); // C#
        osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.2); // E
        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.4);
        osc.start();
        osc.stop(ctx.currentTime + 0.4);
      } else if (type === 'mismatch') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(150, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + 0.2);
        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.2);
        osc.start();
        osc.stop(ctx.currentTime + 0.2);
      } else if (type === 'win') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
        osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.15); // E5
        osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.3); // G5
        osc.frequency.setValueAtTime(1046.50, ctx.currentTime + 0.45); // C6
        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.8);
        osc.start();
        osc.stop(ctx.currentTime + 0.8);
      }
    } catch (e) {
      // Ignore audio errors
    }
  }, [soundEnabled]);

  const hasCelebrated = useRef(false);

  // Handle Win Condition
  useEffect(() => {
    if (!isWon) {
      hasCelebrated.current = false;
      return;
    }

    if (isWon && !hasCelebrated.current) {
      hasCelebrated.current = true;
      setTimerActive(false);
      playSound('win');
      
      // Fire confetti celebration
      const duration = 3 * 1000;
      const animationEnd = Date.now() + duration;
      const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 100 };

      const interval = setInterval(function() {
        const timeLeft = animationEnd - Date.now();

        if (timeLeft <= 0) {
          return clearInterval(interval);
        }

        const particleCount = 50 * (timeLeft / duration);
        confetti(Object.assign({}, defaults, { particleCount, origin: { x: Math.random(), y: Math.random() - 0.2 } }));
      }, 250);

      setBestMoves(prev => {
        const newBest = prev === null || moves < prev ? moves : prev;
        localStorage.setItem('ts_memory_best_moves', newBest.toString());
        return newBest;
      });
      
      setBestTime(prev => {
        const newBest = prev === null || time < prev ? time : prev;
        localStorage.setItem('ts_memory_best_time', newBest.toString());
        return newBest;
      });

      return () => clearInterval(interval);
    }
  }, [isWon, moves, time, playSound]);

  const getStars = (totalMoves: number) => {
    if (totalMoves <= 12) return 3;
    if (totalMoves <= 18) return 2;
    return 1;
  };

  const getMoveColor = (m: number) => {
    if (m === 0) return 'text-blue-600 dark:text-blue-400';
    if (m <= 12) return 'text-green-500 dark:text-green-400';
    if (m <= 18) return 'text-yellow-500 dark:text-yellow-400';
    return 'text-red-500 dark:text-red-400';
  };

  const startNewGame = useCallback(() => {
    // Create 16 cards (2 of each icon)
    const newCards: CardData[] = [];
    const iconIndices = [...Array(8).keys(), ...Array(8).keys()];
    
    // Fisher-Yates shuffle
    for (let i = iconIndices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [iconIndices[i], iconIndices[j]] = [iconIndices[j], iconIndices[i]];
    }

    iconIndices.forEach((iconIndex, index) => {
      newCards.push({
        id: index,
        iconIndex: iconIndex,
        isFlipped: true, // Face up for preview phase
        isMatched: false,
        isShaking: false,
        isPopping: false
      });
    });

    setCards(newCards);
    setFlippedIndices([]);
    setMoves(0);
    setIsWon(false);
    setIsLocked(true); // Lock during preview
    setTime(0);
    setTimerActive(false);
    
    // Start preview phase
    setIsPreviewing(true);
    setPreviewTimeLeft(3);
  }, []);

  useEffect(() => {
    if (isPlaying && cards.length === 0) {
      startNewGame();
    }
  }, [isPlaying, cards.length, startNewGame]);

  const handleCardClick = (index: number) => {
    if (isLocked || isPreviewing) return;
    if (cards[index].isFlipped || cards[index].isMatched) return;
    
    playSound('flip');

    const newCards = [...cards];
    newCards[index] = { ...newCards[index], isFlipped: true };
    setCards(newCards);

    const newFlipped = [...flippedIndices, index];
    setFlippedIndices(newFlipped);
    
    // Start timer on very first card flip
    if (moves === 0 && newFlipped.length === 1 && !timerActive) {
      setTimerActive(true);
    }

    if (newFlipped.length === 2) {
      setIsLocked(true);
      setMoves(m => m + 1);

      const [firstIndex, secondIndex] = newFlipped;
      
      if (newCards[firstIndex].iconIndex === newCards[secondIndex].iconIndex) {
        // Match found! Trigger pop animation & sound.
        playSound('match');
        newCards[firstIndex] = { ...newCards[firstIndex], isPopping: true };
        newCards[secondIndex] = { ...newCards[secondIndex], isPopping: true };
        setCards(newCards);

        setTimeout(() => {
          setCards(currentCards => {
            const updated = [...currentCards];
            updated[firstIndex] = { ...updated[firstIndex], isMatched: true, isPopping: false };
            updated[secondIndex] = { ...updated[secondIndex], isMatched: true, isPopping: false };
            
            // Check win condition
            if (updated.every(c => c.isMatched)) {
              setIsWon(true);
            }
            return updated;
          });
          setFlippedIndices([]);
          setIsLocked(false);
        }, 600);
      } else {
        // No match! Trigger shake animation & sound.
        playSound('mismatch');
        newCards[firstIndex] = { ...newCards[firstIndex], isShaking: true };
        newCards[secondIndex] = { ...newCards[secondIndex], isShaking: true };
        setCards(newCards);

        setTimeout(() => {
          setCards(currentCards => {
            const updated = [...currentCards];
            updated[firstIndex] = { ...updated[firstIndex], isFlipped: false, isShaking: false };
            updated[secondIndex] = { ...updated[secondIndex], isFlipped: false, isShaking: false };
            return updated;
          });
          setFlippedIndices([]);
          setIsLocked(false);
        }, 1000);
      }
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen w-full bg-[#f8fafc] dark:bg-[#0f172a] flex items-center justify-center p-4 md:p-6 relative overflow-hidden font-sans transition-colors duration-500">
      
      {/* Soft, Minimalist Ambient Background & Animations */}
      <style>{`
        @keyframes gentle-float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-8px); }
        }
        .animate-gentle-float {
          animation: gentle-float 4s ease-in-out infinite;
        }
        
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-5px) rotate(-3deg); }
          75% { transform: translateX(5px) rotate(3deg); }
        }
        .animate-shake {
          animation: shake 0.4s ease-in-out;
        }

        @keyframes pop {
          0% { transform: scale(1); }
          50% { transform: scale(1.15); }
          100% { transform: scale(1); }
        }
        .animate-pop {
          animation: pop 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275);
        }
        
        .card-container {
          perspective: 1000px;
        }
        .card-inner {
          position: relative;
          width: 100%;
          height: 100%;
          transition: transform 0.6s cubic-bezier(0.4, 0.0, 0.2, 1);
          transform-style: preserve-3d;
        }
        .card-flipped .card-inner {
          transform: rotateY(180deg);
        }
        .card-front, .card-back {
          position: absolute;
          width: 100%;
          height: 100%;
          -webkit-backface-visibility: hidden;
          backface-visibility: hidden;
        }
        .card-back {
          transform: rotateY(180deg);
        }
      `}</style>
      
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none opacity-60">
        <div 
          className="absolute top-[-20%] left-[-10%] w-[70%] h-[70%] bg-blue-400/20 dark:bg-blue-600/20 rounded-full blur-[120px] animate-pulse" 
          style={{ 
            animationDuration: '8s',
            transform: `translate(${mousePos.x * -30}px, ${mousePos.y * -30}px)`,
            transition: 'transform 0.1s ease-out'
          }} 
        />
        <div 
          className="absolute bottom-[-20%] right-[-10%] w-[60%] h-[60%] bg-indigo-400/20 dark:bg-indigo-600/20 rounded-full blur-[100px] animate-pulse" 
          style={{ 
            animationDuration: '12s', 
            animationDelay: '2s',
            transform: `translate(${mousePos.x * 40}px, ${mousePos.y * 40}px)`,
            transition: 'transform 0.1s ease-out'
          }} 
        />
      </div>

      {/* Elegant Frosted Glass Card */}
      <div className={`relative z-10 w-full ${isPlaying ? 'max-w-2xl' : 'max-w-lg'} bg-white/60 dark:bg-slate-900/60 backdrop-blur-3xl border border-white/40 dark:border-white/10 rounded-[2rem] p-8 md:p-12 shadow-[0_8px_32px_rgba(0,0,0,0.05)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.4)] flex flex-col items-center text-center transition-all duration-500`}>
        
        {!isPlaying ? (
          // --- STANDARD MAINTENANCE VIEW ---
          <>
            {/* Simple Pulsing Icon */}
            <div className="relative mb-8">
              <div className="absolute inset-0 bg-blue-500/20 blur-2xl rounded-full scale-150 animate-pulse" style={{ animationDuration: '3s' }} />
              <div className="relative w-24 h-24 flex items-center justify-center">
                <img src="/favicon.svg" alt="TeacherSuite Logo" className="w-20 h-20 object-contain drop-shadow-xl animate-gentle-float" />
              </div>
            </div>

            {/* Clean Typography */}
            <h1 className="text-3xl md:text-4xl font-bold text-slate-900 dark:text-white mb-4 tracking-tight">
              We'll be right back
            </h1>
            
            <p className="text-slate-500 dark:text-slate-400 text-base md:text-lg leading-relaxed mb-8 max-w-sm font-medium">
              TeacherSuite is currently offline for routine maintenance. We're polishing things up and will return shortly.
            </p>

            {/* Subtle Status Indicator */}
            <div className="flex items-center gap-3 text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/50 px-5 py-2.5 rounded-full text-sm font-medium border border-slate-200 dark:border-white/5 mb-8">
              <RefreshCw size={16} className="animate-spin text-blue-500" style={{ animationDuration: '3s' }} />
              System updating...
            </div>

            {/* Play Game Button */}
            <button 
              onClick={() => setIsPlaying(true)}
              className="group flex items-center gap-2 bg-blue-50 hover:bg-blue-100 dark:bg-blue-500/10 dark:hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 px-6 py-3 rounded-xl font-semibold transition-all border border-blue-200 dark:border-blue-500/20 shadow-sm"
            >
              <Gamepad2 size={18} className="group-hover:rotate-12 transition-transform" />
              Play a mini-game while you wait
            </button>

            {/* Admin Bypass */}
            {isAdmin && (
              <div className="mt-8 pt-6 border-t border-slate-200 dark:border-white/10 w-full flex flex-col items-center">
                <button 
                  onClick={onBypass}
                  className="flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 transition-colors px-4 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5"
                >
                  <Lock size={14} />
                  Bypass Maintenance (Admin)
                </button>
              </div>
            )}
          </>
        ) : (
          // --- MINI GAME VIEW ---
          <div className="w-full">
            <div className="flex items-center justify-between mb-6">
              <button 
                onClick={() => setIsPlaying(false)}
                className="flex items-center gap-2 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 transition-colors font-medium text-sm"
              >
                <ArrowLeft size={16} />
                Back to Status
              </button>
              
              <div className="flex items-center gap-3 md:gap-4">
                <div className="text-sm font-semibold text-slate-600 dark:text-slate-300 bg-white/50 dark:bg-slate-800/50 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 shadow-sm flex items-center gap-3">
                  <div className="flex items-center gap-1.5 w-16">
                    <Clock size={14} className={timerActive ? 'text-blue-500 animate-pulse' : 'text-slate-400'} />
                    <span>{formatTime(time)}</span>
                  </div>
                  <div className="w-px h-4 bg-slate-300 dark:bg-slate-600"></div>
                  <div>Moves: <span className={`font-bold transition-colors duration-300 ${getMoveColor(moves)}`}>{moves}</span></div>
                </div>
                <button 
                  onClick={() => setSoundEnabled(!soundEnabled)}
                  className="p-1.5 text-slate-400 hover:text-blue-500 transition-colors bg-white/50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-white/10 shadow-sm hover:shadow-md"
                  title={soundEnabled ? "Disable Sound" : "Enable Sound"}
                >
                  {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
                </button>
                <button 
                  onClick={startNewGame}
                  className="p-1.5 text-slate-400 hover:text-blue-500 transition-colors bg-white/50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-white/10 shadow-sm hover:shadow-md"
                  title="Restart Game"
                >
                  <RefreshCw size={18} />
                </button>
              </div>
            </div>

            {isWon ? (
              <div className="py-8 flex flex-col items-center animate-in fade-in zoom-in duration-500">
                <div className="flex gap-3 mb-6">
                  {[1, 2, 3].map((star) => (
                    <Star 
                      key={star} 
                      size={48} 
                      className={`transition-all duration-500 ${star <= getStars(moves) ? 'text-yellow-400 fill-yellow-400 drop-shadow-[0_0_15px_rgba(250,204,21,0.6)] animate-bounce' : 'text-slate-200 dark:text-slate-700/50'}`} 
                      style={{ animationDelay: `${star * 0.15}s` }}
                    />
                  ))}
                </div>
                <h2 className="text-3xl font-bold text-slate-900 dark:text-white mb-2">
                  {getStars(moves) === 3 ? 'Perfect Memory!' : getStars(moves) === 2 ? 'Great Job!' : 'You Won!'}
                </h2>
                <p className="text-slate-500 dark:text-slate-400 mb-8 font-medium">
                  Completed in {moves} moves and {formatTime(time)}.
                </p>
                
                <div className="flex gap-8 mb-8 text-sm">
                  <div className="flex flex-col items-center bg-white/40 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-white/5 w-32 shadow-sm">
                    <span className="text-slate-400 uppercase tracking-wider text-[10px] font-bold mb-1">Best Moves</span>
                    <span className="text-2xl font-bold text-blue-600 dark:text-blue-400">{bestMoves}</span>
                  </div>
                  <div className="flex flex-col items-center bg-white/40 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-white/5 w-32 shadow-sm">
                    <span className="text-slate-400 uppercase tracking-wider text-[10px] font-bold mb-1">Best Time</span>
                    <span className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">{bestTime ? formatTime(bestTime) : '--'}</span>
                  </div>
                </div>

                <button 
                  onClick={startNewGame}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3 rounded-xl font-semibold transition-colors shadow-lg shadow-blue-500/30 hover:shadow-blue-500/50"
                >
                  Play Again
                </button>
              </div>
            ) : (
              <div className="relative">
                {isPreviewing && (
                  <div className="absolute -top-12 left-1/2 -translate-x-1/2 bg-blue-600 text-white px-6 py-2 rounded-full font-bold shadow-lg shadow-blue-500/40 flex items-center gap-2 animate-bounce z-30 whitespace-nowrap">
                    <Eye size={18} />
                    Memorize! ({previewTimeLeft}s)
                  </div>
                )}
                <div className="grid grid-cols-4 gap-3 md:gap-4 w-full aspect-square max-w-[400px] mx-auto relative z-20">
                  {cards.map((card, index) => {
                    const Icon = GAME_ICONS[card.iconIndex];
                    return (
                      <div 
                        key={card.id}
                        className={`card-container w-full h-full cursor-pointer ${card.isFlipped || card.isMatched ? 'card-flipped' : ''} ${card.isShaking ? 'animate-shake' : ''} ${card.isPopping ? 'animate-pop z-10' : ''}`}
                        onClick={() => handleCardClick(index)}
                      >
                        <div className="card-inner">
                          {/* Card Front (Face Down) */}
                          <div className="card-front bg-blue-500 dark:bg-blue-600 rounded-xl md:rounded-2xl flex items-center justify-center shadow-md hover:shadow-xl hover:scale-[1.05] transition-all duration-300 border border-blue-400 dark:border-blue-500">
                            <Sparkles size={24} className="text-blue-200 opacity-50" />
                          </div>
                          {/* Card Back (Face Up) */}
                          <div className={`card-back rounded-xl md:rounded-2xl flex items-center justify-center shadow-md border ${card.isMatched ? 'bg-green-50 dark:bg-green-500/20 border-green-400 dark:border-green-500/50 shadow-[0_0_15px_rgba(74,222,128,0.3)]' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-white/10'}`}>
                            <Icon size={32} className={card.isMatched ? 'text-green-500 dark:text-green-400 drop-shadow-sm' : 'text-slate-700 dark:text-slate-200'} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
