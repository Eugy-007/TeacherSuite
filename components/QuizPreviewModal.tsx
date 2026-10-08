import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { QuizQuestion } from '../types';
import { 
  X, CheckCircle2, XCircle, User, PlayCircle, Smartphone, Monitor, Edit, 
  Sparkles, RotateCcw, Flame, Trophy, Award, Clock, ArrowRight, Eye, HelpCircle,
  Volume2, VolumeX, KeyRound, Bug, Layers, ChevronLeft, ChevronRight, Check, Command, Save, Printer
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface QuizPreviewModalProps {
  quiz: QuizQuestion[];
  onClose: () => void;
  onEditQuestion?: (index: number) => void;
  onSaveQuizQuestions?: (updatedQuestions: QuizQuestion[]) => void | Promise<void>;
  title?: string;
}

let audioCtx: AudioContext | null = null;

const playPopSound = (isCorrect?: boolean) => {
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    if (isCorrect === true) {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(659.25, audioCtx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.15);
      osc.start(audioCtx.currentTime);
      osc.stop(audioCtx.currentTime + 0.15);
    } else if (isCorrect === false) {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(164.81, audioCtx.currentTime + 0.2);
      gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.2);
      osc.start(audioCtx.currentTime);
      osc.stop(audioCtx.currentTime + 0.2);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(400, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(800, audioCtx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.08);
      osc.start(audioCtx.currentTime);
      osc.stop(audioCtx.currentTime + 0.08);
    }
  } catch(e) {}
};

export const QuizPreviewModal: React.FC<QuizPreviewModalProps> = ({ quiz: initialQuiz, onClose, onEditQuestion, onSaveQuizQuestions, title }) => {
  const [quiz, setQuiz] = useState<QuizQuestion[]>(initialQuiz);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [isAnswerCorrect, setIsAnswerCorrect] = useState<boolean | null>(null);
  const [isFinished, setIsFinished] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [userAnswers, setUserAnswers] = useState<Record<number, { answer: string; isCorrect: boolean }>>({});
  const [isMobileView, setIsMobileView] = useState(false);
  const [showAnswerKey, setShowAnswerKey] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [showKeyboardHelp, setShowKeyboardHelp] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [activeReadingIndex, setActiveReadingIndex] = useState<number | 'question' | null>(null);
  const [expandedImage, setExpandedImage] = useState<string | null>(null);

  // Voice & Speech speed controls
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceName, setSelectedVoiceName] = useState<string>('');
  const [speechRate, setSpeechRate] = useState<number>(0.88);

  // Quick inline edit state
  const [inlineEditing, setInlineEditing] = useState<QuizQuestion | null>(null);

  const currentQ = quiz[currentQuestionIndex];

  // Sync state if navigating to an already answered question
  useEffect(() => {
    const existing = userAnswers[currentQuestionIndex];
    if (existing) {
      setSelectedOption(existing.answer);
      setIsAnswerCorrect(existing.isCorrect);
    } else {
      setSelectedOption(null);
      setIsAnswerCorrect(null);
    }
  }, [currentQuestionIndex, userAnswers]);

  // Load available voices into state
  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const loadVoices = () => {
        const v = window.speechSynthesis.getVoices().filter(voice => voice.lang.startsWith('en'));
        setAvailableVoices(v);
        if (!selectedVoiceName && v.length > 0) {
          const defaultVoice = getBestVoice();
          if (defaultVoice) setSelectedVoiceName(defaultVoice.name);
        }
      };
      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }, []);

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

  const handleSpeakQuestion = () => {
    if (!currentQ || !window.speechSynthesis) return;
    if (isPlayingAudio) {
      window.speechSynthesis.cancel();
      setIsPlayingAudio(false);
      setActiveReadingIndex(null);
      return;
    }

    let textToSpeak = `${currentQ.question}.\n\n`;
    if (currentQ.options && currentQ.options.length > 0) {
      textToSpeak += 'Here are the choices:\n';
      currentQ.options.forEach((opt, idx) => {
        const letter = String.fromCharCode(65 + idx);
        textToSpeak += `Option ${letter}: ${opt}.\n`;
      });
    }

    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    if (selectedVoiceName && availableVoices.length > 0) {
      const voice = availableVoices.find(v => v.name === selectedVoiceName);
      if (voice) utterance.voice = voice;
    } else {
      const voice = getBestVoice();
      if (voice) utterance.voice = voice;
    }

    utterance.rate = speechRate;
    utterance.pitch = 1.05;
    setActiveReadingIndex('question');
    setIsPlayingAudio(true);

    utterance.onend = () => {
      setIsPlayingAudio(false);
      setActiveReadingIndex(null);
    };
    utterance.onerror = () => {
      setIsPlayingAudio(false);
      setActiveReadingIndex(null);
    };
    
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  };

  const handleSpeakOption = (opt: string, index: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();

    const letter = String.fromCharCode(65 + index);
    const textToSpeak = `Option ${letter}: ${opt}`;
    const utterance = new SpeechSynthesisUtterance(textToSpeak);

    if (selectedVoiceName && availableVoices.length > 0) {
      const voice = availableVoices.find(v => v.name === selectedVoiceName);
      if (voice) utterance.voice = voice;
    } else {
      const voice = getBestVoice();
      if (voice) utterance.voice = voice;
    }

    utterance.rate = speechRate;
    utterance.pitch = 1.05;
    setActiveReadingIndex(index);
    setIsPlayingAudio(true);

    utterance.onend = () => {
      setActiveReadingIndex(null);
      setIsPlayingAudio(false);
    };
    utterance.onerror = () => {
      setActiveReadingIndex(null);
      setIsPlayingAudio(false);
    };

    window.speechSynthesis.speak(utterance);
  };

  const handlePrintAnswerKey = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>${title || 'Quiz Assessment'} - Answer Key</title>
          <style>
            body { font-family: system-ui, -apple-system, sans-serif; padding: 40px; color: #0f172a; line-height: 1.5; }
            .header { border-bottom: 2px solid #cbd5e1; padding-bottom: 16px; margin-bottom: 24px; }
            h1 { font-size: 24px; font-weight: 900; margin: 0 0 6px 0; color: #1e1b4b; }
            .subtitle { font-size: 13px; color: #64748b; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; }
            .q-block { margin-bottom: 20px; padding: 16px; border: 1px solid #e2e8f0; border-radius: 12px; page-break-inside: avoid; background: #f8fafc; }
            .q-title { font-size: 15px; font-weight: 800; margin-bottom: 10px; color: #0f172a; }
            .opt-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 8px; }
            .opt-item { font-size: 13px; padding: 8px 12px; border-radius: 8px; border: 1px solid #cbd5e1; background: white; font-weight: 600; }
            .opt-item.correct { background: #dcfce7; border-color: #16a34a; color: #14532d; font-weight: 800; }
            .explanation { margin-top: 10px; font-size: 12px; color: #4338ca; font-style: italic; background: #e0e7ff; padding: 10px; border-radius: 8px; font-weight: 600; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>${title || 'Quiz Assessment'}</h1>
            <div class="subtitle">Teacher Answer Key & Diagnostic Reference (${quiz.length} Questions)</div>
          </div>
          ${quiz.map((q, idx) => `
            <div class="q-block">
              <div class="q-title">Q${idx + 1}: ${q.question}</div>
              <div class="opt-grid">
                ${q.options?.map((opt, oIdx) => {
                  const letter = String.fromCharCode(65 + oIdx);
                  const isCorrect = opt === q.correctAnswer;
                  return `<div class="opt-item ${isCorrect ? 'correct' : ''}">${letter}. ${opt} ${isCorrect ? '✓ (Correct)' : ''}</div>`;
                }).join('')}
              </div>
              ${q.explanation ? `<div class="explanation">Explanation: ${q.explanation}</div>` : ''}
            </div>
          `).join('')}
          <script>window.print();</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  // Keyboard Shortcuts Handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (window.speechSynthesis) window.speechSynthesis.cancel();
        onClose();
        return;
      }

      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;
      if (isFinished || inlineEditing || expandedImage) return;

      const q = quiz[currentQuestionIndex];
      if (!q) return;

      const opts = q.options || [];

      if (e.key === '1' || e.key === 'a' || e.key === 'A') {
        if (opts[0]) handleSelectAnswer(opts[0]);
      } else if (e.key === '2' || e.key === 'b' || e.key === 'B') {
        if (opts[1]) handleSelectAnswer(opts[1]);
      } else if (e.key === '3' || e.key === 'c' || e.key === 'C') {
        if (opts[2]) handleSelectAnswer(opts[2]);
      } else if (e.key === '4' || e.key === 'd' || e.key === 'D') {
        if (opts[3]) handleSelectAnswer(opts[3]);
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        if (selectedOption !== null) {
          handleNext();
        }
      } else if (e.key === 'ArrowLeft') {
        if (currentQuestionIndex > 0) {
          handleJumpToQuestion(currentQuestionIndex - 1);
        }
      } else if (e.key === 'k' || e.key === 'K') {
        setShowAnswerKey(prev => !prev);
      } else if (e.key === 'i' || e.key === 'I') {
        setShowDiagnostics(prev => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentQuestionIndex, quiz, selectedOption, isFinished, inlineEditing, expandedImage]);

  const handleSelectAnswer = (opt: string) => {
    if (selectedOption !== null || !currentQ) return;
    
    const correct = opt === currentQ.correctAnswer;
    setSelectedOption(opt);
    setIsAnswerCorrect(correct);
    setUserAnswers(prev => ({ ...prev, [currentQuestionIndex]: { answer: opt, isCorrect: correct } }));
    
    playPopSound(correct);

    if (correct) {
      setScore(s => s + 1);
      setStreak(st => st + 1);
    } else {
      setStreak(0);
    }
  };

  const handleNext = () => {
    if (currentQuestionIndex < quiz.length - 1) {
      setCurrentQuestionIndex(i => i + 1);
    } else {
      setIsFinished(true);
      try {
        confetti({ particleCount: 120, spread: 80, origin: { y: 0.5 } });
      } catch(e){}
    }
  };

  const handleJumpToQuestion = (index: number) => {
    if (index >= 0 && index < quiz.length) {
      setCurrentQuestionIndex(index);
    }
  };

  const handleReset = () => {
    setCurrentQuestionIndex(0);
    setSelectedOption(null);
    setIsAnswerCorrect(null);
    setIsFinished(false);
    setScore(0);
    setStreak(0);
    setUserAnswers({});
    if (window.speechSynthesis) window.speechSynthesis.cancel();
  };

  const handleSaveInlineEdit = async () => {
    if (!inlineEditing) return;
    const newQuiz = [...quiz];
    newQuiz[currentQuestionIndex] = inlineEditing;
    setQuiz(newQuiz);
    if (onSaveQuizQuestions) {
      await onSaveQuizQuestions(newQuiz);
    }
    setInlineEditing(null);
  };

  if (!quiz || quiz.length === 0) return null;

  const progressPercent = Math.round(((currentQuestionIndex + 1) / quiz.length) * 100);

  return createPortal(
    <div className="fixed inset-0 z-[999999] bg-[#070913] text-white font-sans flex flex-col h-screen overflow-hidden select-none">
      {/* ── TEACHER CONTROLS HEADER BAR ── */}
      <div className="bg-[#111428] border-b border-white/10 px-4 md:px-6 py-2.5 flex items-center justify-between shrink-0 z-50 shadow-2xl">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-500/40 text-indigo-300 text-xs font-black uppercase tracking-wider">
            <span className="w-2 h-2 rounded-full bg-indigo-400 animate-ping" />
            Teacher Preview Mode
          </div>
          {title && (
            <span className="hidden md:inline text-xs font-bold text-slate-400 truncate max-w-xs border-l border-white/10 pl-3">
              {title}
            </span>
          )}
        </div>

        {/* Center: Controls & View Toggles */}
        <div className="flex items-center gap-2">
          {/* Answer Key Toggle */}
          <button
            onClick={() => setShowAnswerKey(!showAnswerKey)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border flex items-center gap-1.5 ${
              showAnswerKey 
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-sm' 
                : 'bg-white/5 text-slate-400 hover:text-white border-white/10'
            }`}
            title="Highlight Correct Answers (Press K)"
          >
            <KeyRound size={14} className={showAnswerKey ? 'text-emerald-400' : 'text-slate-400'} />
            <span className="hidden sm:inline">Answer Key (K)</span>
          </button>

          {/* Diagnostic Info Toggle */}
          <button
            onClick={() => setShowDiagnostics(!showDiagnostics)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border flex items-center gap-1.5 ${
              showDiagnostics 
                ? 'bg-purple-500/20 text-purple-300 border-purple-500/40 shadow-sm' 
                : 'bg-white/5 text-slate-400 hover:text-white border-white/10'
            }`}
            title="Inspect Question Data & Diagnostics (Press I)"
          >
            <Bug size={14} className={showDiagnostics ? 'text-purple-300' : 'text-slate-400'} />
            <span className="hidden sm:inline">Diagnostics (I)</span>
          </button>

          {/* Keyboard Shortcuts Helper Toggle */}
          <button
            onClick={() => setShowKeyboardHelp(!showKeyboardHelp)}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border border-white/10 transition-colors"
            title="View Keyboard Shortcuts"
          >
            <Command size={14} />
          </button>

          {/* Device Frame Switcher */}
          <div className="flex items-center bg-black/40 p-1 rounded-xl border border-white/10">
            <button
              onClick={() => setIsMobileView(false)}
              className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition-all flex items-center gap-1 ${
                !isMobileView 
                  ? 'bg-indigo-600 text-white shadow-md' 
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Monitor size={13} />
              <span className="hidden sm:inline">Desktop</span>
            </button>
            <button
              onClick={() => setIsMobileView(true)}
              className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition-all flex items-center gap-1 ${
                isMobileView 
                  ? 'bg-indigo-600 text-white shadow-md' 
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Smartphone size={13} />
              <span className="hidden sm:inline">Mobile</span>
            </button>
          </div>
        </div>

        {/* Right: Print Key, Voice & Speed, Reset, Close */}
        <div className="flex items-center gap-2">
          {/* Printable Answer Key Exporter */}
          <button
            onClick={handlePrintAnswerKey}
            className="p-2 sm:px-3 sm:py-1.5 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 hover:text-white text-xs font-bold transition-all border border-indigo-500/30 flex items-center gap-1.5"
            title="Export / Print Answer Key PDF"
          >
            <Printer size={14} />
            <span className="hidden sm:inline">Print Key</span>
          </button>

          {/* Voice Selector Dropdown (if voices available) */}
          {availableVoices.length > 0 && (
            <select
              value={selectedVoiceName}
              onChange={(e) => setSelectedVoiceName(e.target.value)}
              className="bg-[#1e2342] text-white text-xs font-semibold px-2 py-1.5 rounded-xl border border-white/15 focus:outline-none focus:border-indigo-400 hidden lg:block max-w-[140px] truncate"
              title="Select Voice Accessibility Engine"
            >
              {availableVoices.map(v => (
                <option key={v.name} value={v.name}>
                  {v.name.replace(/Online \(Natural\)|\(United States\)/g, '').trim()}
                </option>
              ))}
            </select>
          )}

          {/* Speech Rate Selector */}
          <select
            value={speechRate}
            onChange={(e) => setSpeechRate(parseFloat(e.target.value))}
            className="bg-[#1e2342] text-white text-xs font-semibold px-2 py-1.5 rounded-xl border border-white/15 focus:outline-none focus:border-indigo-400 hidden lg:block"
            title="Speech Playback Speed"
          >
            <option value={0.75}>0.75x Speed</option>
            <option value={0.88}>0.9x Speed (Natural)</option>
            <option value={1.0}>1.0x Speed</option>
            <option value={1.25}>1.25x Speed</option>
          </select>

          <button
            onClick={handleReset}
            className="p-2 sm:px-3 sm:py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white text-xs font-bold transition-all border border-white/10 flex items-center gap-1.5"
            title="Reset Quiz Progress"
          >
            <RotateCcw size={14} />
            <span className="hidden sm:inline">Reset</span>
          </button>
          <button 
            onClick={() => {
              if (window.speechSynthesis) window.speechSynthesis.cancel();
              onClose();
            }}
            className="px-3.5 py-1.5 bg-rose-500/20 hover:bg-rose-500 text-rose-300 hover:text-white text-xs font-black rounded-xl transition-all border border-rose-500/30 flex items-center gap-1.5 shadow-lg active:scale-95"
          >
            <X size={15} />
            <span>Exit Preview</span>
          </button>
        </div>
      </div>

      {/* ── QUESTION NAVIGATOR JUMP BAR ── */}
      {!isFinished && (
        <div className="bg-[#0c0f20] border-b border-white/10 px-4 py-2 flex items-center justify-between shrink-0 overflow-x-auto custom-scrollbar gap-2 z-40">
          <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar py-0.5 max-w-full">
            <span className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider shrink-0 mr-1">Questions:</span>
            {quiz.map((q, idx) => {
              const answered = userAnswers[idx];
              const isCurrent = idx === currentQuestionIndex;

              let statusClass = 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/15';
              if (isCurrent) {
                statusClass = 'bg-indigo-600 border-indigo-400 text-white font-black scale-110 shadow-lg shadow-indigo-500/30 ring-2 ring-indigo-400/50';
              } else if (answered) {
                statusClass = answered.isCorrect 
                  ? 'bg-emerald-500/30 border-emerald-400/60 text-emerald-300' 
                  : 'bg-rose-500/30 border-rose-400/60 text-rose-300';
              }

              return (
                <button
                  key={idx}
                  onClick={() => handleJumpToQuestion(idx)}
                  className={`w-7 h-7 rounded-lg text-xs font-bold border transition-all shrink-0 flex items-center justify-center ${statusClass}`}
                  title={`Jump to Question ${idx + 1}`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          {/* Quick Prev / Next Arrows */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => handleJumpToQuestion(currentQuestionIndex - 1)}
              disabled={currentQuestionIndex === 0}
              className="p-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 disabled:opacity-30 disabled:cursor-not-allowed border border-white/10"
              title="Previous Question (Left Arrow)"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              onClick={() => handleJumpToQuestion(currentQuestionIndex + 1)}
              disabled={currentQuestionIndex === quiz.length - 1}
              className="p-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 disabled:opacity-30 disabled:cursor-not-allowed border border-white/10"
              title="Next Question (Right Arrow)"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* ── MAIN CONTENT CANVAS ── */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar flex items-center justify-center p-2 sm:p-6 relative bg-gradient-to-b from-[#0b0e1e] via-[#070913] to-[#04050b]">
        {/* Background glow graphic */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-indigo-600/10 rounded-full blur-[140px] pointer-events-none" />

        {/* Container wrapping student view or phone frame */}
        <div className={`w-full transition-all duration-300 ${
          isMobileView 
            ? 'max-w-[410px] h-[820px] rounded-[3rem] border-[8px] border-[#1e243d] bg-[#0c0e1a] shadow-[0_25px_80px_rgba(0,0,0,0.9)] flex flex-col relative overflow-hidden my-auto' 
            : 'max-w-4xl flex flex-col my-auto'
        }`}>
          {/* Mobile Frame Speaker Notch */}
          {isMobileView && (
            <div className="w-full flex justify-center py-2 bg-[#111428] shrink-0 border-b border-white/5">
              <div className="w-20 h-4 bg-black/60 rounded-full border border-white/10 flex items-center justify-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-slate-800" />
                <div className="w-8 h-1 rounded-full bg-slate-800" />
              </div>
            </div>
          )}

          {!isFinished ? (
            <div className="flex-1 flex flex-col min-h-0 p-4 sm:p-6 overflow-y-auto custom-scrollbar relative z-10">
              {/* Top Student Header Bar */}
              <div className="flex items-center justify-between gap-4 mb-4 bg-white/5 p-3 rounded-2xl border border-white/10 backdrop-blur-md shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-500 flex items-center justify-center text-white font-black text-sm shadow-md">
                    {currentQuestionIndex + 1}
                  </div>
                  <div>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-300 block">Question</span>
                    <span className="text-xs font-bold text-white">{currentQuestionIndex + 1} of {quiz.length}</span>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="flex-1 max-w-[180px] hidden sm:block">
                  <div className="flex justify-between text-[10px] font-bold text-slate-400 mb-1">
                    <span>Progress</span>
                    <span>{progressPercent}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-300 rounded-full"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>

                {/* Audio Read Aloud & Score/Streak */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleSpeakQuestion}
                    className={`p-2 rounded-xl border transition-all ${
                      isPlayingAudio 
                        ? 'bg-indigo-500 text-white border-indigo-400 animate-pulse' 
                        : 'bg-white/5 text-slate-300 hover:text-white border-white/10'
                    }`}
                    title="Read Question Aloud (Voice Accessibility)"
                  >
                    <Volume2 size={16} />
                  </button>

                  {streak >= 2 && (
                    <div className="flex items-center gap-1 text-amber-400 bg-amber-500/20 border border-amber-500/30 px-2.5 py-1 rounded-xl text-xs font-black animate-pulse">
                      <Flame size={14} className="text-amber-400 fill-amber-400" />
                      <span>{streak}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-1.5 bg-indigo-500/20 border border-indigo-500/30 px-3 py-1 rounded-xl text-xs font-black text-indigo-200">
                    <Trophy size={14} className="text-amber-400" />
                    <span>{score * 10} pts</span>
                  </div>
                </div>
              </div>

              {/* Question Card */}
              <div className="bg-white/10 backdrop-blur-2xl p-6 sm:p-8 rounded-3xl border border-white/15 shadow-2xl mb-4 relative overflow-hidden shrink-0">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                    Multiple Choice
                  </span>

                  <button
                    onClick={() => {
                      if (onEditQuestion) {
                        onEditQuestion(currentQuestionIndex);
                      } else {
                        setInlineEditing(JSON.parse(JSON.stringify(currentQ)));
                      }
                    }}
                    className="px-2.5 py-1 bg-indigo-500/20 hover:bg-indigo-500/40 text-indigo-200 hover:text-white rounded-lg text-xs font-bold transition-all border border-indigo-500/30 flex items-center gap-1"
                    title="Quick Edit this question"
                  >
                    <Edit size={13} />
                    <span>Quick Edit</span>
                  </button>
                </div>

                <h2 className={`font-black leading-snug text-white tracking-tight ${isMobileView ? 'text-lg' : 'text-xl sm:text-2xl md:text-3xl'}`}>
                  {currentQ.question}
                </h2>

                {currentQ.imageUrl && (
                  <div className="mt-4 flex justify-center">
                    <img 
                      src={currentQ.imageUrl} 
                      alt="Question figure" 
                      onClick={() => setExpandedImage(currentQ.imageUrl || null)}
                      className="max-h-48 rounded-2xl object-contain border border-white/20 shadow-lg cursor-pointer hover:opacity-90 transition-opacity" 
                    />
                  </div>
                )}
              </div>

              {/* Answer Options Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4 shrink-0">
                {currentQ.options?.map((opt, i) => {
                  const isSelected = selectedOption === opt;
                  const isCorrectAnswer = opt === currentQ.correctAnswer;
                  const letter = String.fromCharCode(65 + i);

                  const baseStyles = [
                    { border: 'border-rose-500/40', bg: 'bg-rose-500/10', hoverBg: 'hover:bg-rose-500/20', text: 'text-rose-100', letterBg: 'bg-rose-500/30 text-rose-100' },
                    { border: 'border-indigo-500/40', bg: 'bg-indigo-500/10', hoverBg: 'hover:bg-indigo-500/20', text: 'text-indigo-100', letterBg: 'bg-indigo-500/30 text-indigo-100' },
                    { border: 'border-amber-500/40', bg: 'bg-amber-500/10', hoverBg: 'hover:bg-amber-500/20', text: 'text-amber-100', letterBg: 'bg-amber-500/30 text-amber-100' },
                    { border: 'border-emerald-500/40', bg: 'bg-emerald-500/10', hoverBg: 'hover:bg-emerald-500/20', text: 'text-emerald-100', letterBg: 'bg-emerald-500/30 text-emerald-100' }
                  ];
                  const style = baseStyles[i % baseStyles.length];

                  let btnStyle = `${style.bg} ${style.border} ${style.hoverBg} ${style.text} hover:scale-[1.01]`;
                  let letterStyle = style.letterBg;

                  if (showAnswerKey && isCorrectAnswer && selectedOption === null) {
                    btnStyle = 'bg-emerald-500/20 border-emerald-400 text-emerald-100 ring-2 ring-emerald-500/40';
                    letterStyle = 'bg-emerald-500 text-white border-emerald-400';
                  }

                  if (isSelected) {
                    if (isAnswerCorrect === true) {
                      btnStyle = 'bg-emerald-500/35 border-emerald-400 text-white scale-[1.02] shadow-[0_0_30px_rgba(16,185,129,0.5)] z-10';
                      letterStyle = 'bg-emerald-500 text-white border-emerald-400';
                    } else if (isAnswerCorrect === false) {
                      btnStyle = 'bg-rose-500/35 border-rose-500 text-white scale-[0.98] shadow-[0_0_30px_rgba(244,63,94,0.5)] z-10';
                      letterStyle = 'bg-rose-500 text-white border-rose-400';
                    }
                  } else if (selectedOption !== null) {
                    if (isCorrectAnswer && isAnswerCorrect === false) {
                      btnStyle = 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200 ring-2 ring-emerald-500/30';
                      letterStyle = 'bg-emerald-500/40 text-emerald-100 border-emerald-400';
                    } else {
                      btnStyle = 'bg-white/5 border-white/10 text-white/30 opacity-40 scale-[0.98]';
                      letterStyle = 'bg-white/10 text-white/40';
                    }
                  }

                  if (activeReadingIndex === i) {
                    btnStyle += ' ring-4 ring-amber-400/80 shadow-[0_0_25px_rgba(251,191,36,0.6)] animate-pulse';
                  }

                  return (
                    <button
                      key={i}
                      onClick={() => handleSelectAnswer(opt)}
                      disabled={selectedOption !== null}
                      className={`p-4 rounded-2xl border-2 text-left transition-all duration-200 flex items-center justify-between group ${btnStyle}`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0 pr-2">
                        <div className={`w-9 h-9 rounded-xl border font-black text-base flex items-center justify-center shrink-0 shadow-inner ${letterStyle}`}>
                          {letter}
                        </div>
                        <span className="font-bold text-sm sm:text-base leading-snug break-words">
                          {opt}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={(e) => handleSpeakOption(opt, i, e)}
                          className={`p-1.5 rounded-lg border transition-all ${
                            activeReadingIndex === i 
                              ? 'bg-amber-500 text-white border-amber-400 animate-bounce shadow-md' 
                              : 'bg-white/5 hover:bg-white/20 text-slate-300 hover:text-white border-white/10 opacity-70 hover:opacity-100'
                          }`}
                          title={`Read Option ${letter} Aloud`}
                        >
                          <Volume2 size={13} />
                        </button>

                        {showAnswerKey && isCorrectAnswer && selectedOption === null && (
                          <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-500/30 text-emerald-300 border border-emerald-400/50 shrink-0">
                            ✓ Correct
                          </span>
                        )}

                        {isSelected && isAnswerCorrect === true && (
                          <CheckCircle2 size={24} className="text-emerald-400 shrink-0 animate-bounce-short" />
                        )}
                        {isSelected && isAnswerCorrect === false && (
                          <XCircle size={24} className="text-rose-400 shrink-0 animate-shake" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Explanation Banner */}
              {selectedOption && (
                <div className={`p-4 rounded-2xl border text-xs sm:text-sm font-medium mb-4 flex items-start gap-3 animate-fade-in shrink-0 ${
                  isAnswerCorrect
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-100'
                    : 'bg-indigo-500/15 border-indigo-500/30 text-indigo-100'
                }`}>
                  <Sparkles size={18} className={`${isAnswerCorrect ? 'text-emerald-300' : 'text-indigo-300'} shrink-0 mt-0.5`} />
                  <div>
                    <span className={`font-bold uppercase tracking-wider text-[10px] ${isAnswerCorrect ? 'text-emerald-300' : 'text-indigo-300'} block mb-0.5`}>
                      {isAnswerCorrect ? 'Explanation • Correct' : 'Explanation'}
                    </span>
                    <p className="leading-relaxed">
                      {currentQ.explanation || (isAnswerCorrect 
                        ? `Great job! "${currentQ.correctAnswer}" is the correct answer.`
                        : `The correct answer is "${currentQ.correctAnswer}".`)}
                    </p>
                  </div>
                </div>
              )}

              {/* Diagnostic Inspector Panel (If Toggled) */}
              {showDiagnostics && (
                <div className="p-4 rounded-2xl bg-purple-500/10 border border-purple-500/30 text-purple-200 text-xs mb-4 space-y-2 shrink-0 animate-fade-in">
                  <div className="flex items-center justify-between border-b border-purple-500/20 pb-2">
                    <span className="font-extrabold uppercase text-[10px] tracking-wider text-purple-300 flex items-center gap-1.5">
                      <Bug size={14} /> Diagnostic Data (Q{currentQuestionIndex + 1})
                    </span>
                    <span className="font-mono text-[10px] bg-purple-500/20 px-2 py-0.5 rounded-full text-purple-200">
                      ID: {(currentQ as any).id || `idx-${currentQuestionIndex}`}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                    <div><span className="text-slate-400">Options:</span> {currentQ.options?.length || 0} choices</div>
                    <div><span className="text-slate-400">Correct Answer:</span> <strong className="text-emerald-300">{currentQ.correctAnswer}</strong></div>
                    <div><span className="text-slate-400">Image Attached:</span> {currentQ.imageUrl ? 'Yes' : 'No'}</div>
                    <div><span className="text-slate-400">Has Explanation:</span> {currentQ.explanation ? 'Yes' : 'No'}</div>
                  </div>
                </div>
              )}

              {/* Next Question Floating Button */}
              {selectedOption && (
                <div className="sticky bottom-0 left-0 right-0 pt-2 pb-2 bg-gradient-to-t from-[#070913] via-[#070913]/90 to-transparent flex justify-center z-30 shrink-0">
                  <button
                    onClick={handleNext}
                    className="w-full max-w-md py-4 px-6 rounded-2xl bg-gradient-to-r from-indigo-500 via-purple-600 to-indigo-600 hover:from-indigo-400 hover:to-purple-500 text-white font-black text-base transition-all shadow-xl shadow-indigo-500/40 hover:scale-[1.02] active:scale-95 flex items-center justify-center gap-2"
                  >
                    <span>{currentQuestionIndex < quiz.length - 1 ? 'Next Question (Enter / →)' : 'View Results'}</span>
                    <ArrowRight size={20} />
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* ── STUDENT COMPLETION RESULTS SCREEN ── */
            <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10 text-center animate-fade-in my-auto relative z-10">
              <div className="w-20 h-20 bg-gradient-to-tr from-emerald-500 to-teal-400 rounded-3xl flex items-center justify-center mb-6 border border-emerald-400/40 shadow-[0_0_50px_rgba(16,185,129,0.4)] animate-bounce-short">
                <Trophy size={40} className="text-white" />
              </div>

              <h2 className="text-3xl sm:text-4xl font-black text-white mb-2 tracking-tight">Quiz Completed!</h2>
              <p className="text-xs sm:text-sm text-slate-400 max-w-sm mb-6">
                This is the exact summary screen students see upon finishing their attempt.
              </p>

              {/* Metrics Grid */}
              <div className="grid grid-cols-2 gap-3 w-full max-w-md mb-8">
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md">
                  <span className="text-[10px] font-extrabold uppercase text-slate-400 block mb-1">Final Score</span>
                  <span className="text-2xl sm:text-3xl font-black text-emerald-400">{score} / {quiz.length}</span>
                </div>
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md">
                  <span className="text-[10px] font-extrabold uppercase text-slate-400 block mb-1">Percentage</span>
                  <span className="text-2xl sm:text-3xl font-black text-indigo-300">{Math.round((score / quiz.length) * 100)}%</span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-3 w-full max-w-md">
                <button
                  onClick={handleReset}
                  className="w-full py-3.5 rounded-2xl bg-white/10 hover:bg-white/15 text-white font-extrabold text-sm transition-all border border-white/10 flex items-center justify-center gap-2"
                >
                  <RotateCcw size={16} />
                  <span>Try Again</span>
                </button>
                <button
                  onClick={() => {
                    if (window.speechSynthesis) window.speechSynthesis.cancel();
                    onClose();
                  }}
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 text-white font-black text-sm transition-all shadow-lg shadow-indigo-500/30 flex items-center justify-center gap-2"
                >
                  <X size={16} />
                  <span>Exit Preview</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── KEYBOARD SHORTCUTS HELP MODAL ── */}
      {showKeyboardHelp && (
        <div 
          className="fixed inset-0 z-[100000] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setShowKeyboardHelp(false)}
        >
          <div className="bg-[#111428] border border-white/15 rounded-3xl p-6 max-w-md w-full text-left space-y-4 shadow-2xl relative" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2 text-indigo-300 font-black text-lg">
                <Command size={18} />
                <span>Keyboard Audit Shortcuts</span>
              </div>
              <button onClick={() => setShowKeyboardHelp(false)} className="p-1 rounded-full text-slate-400 hover:text-white">
                <X size={18} />
              </button>
            </div>

            <div className="space-y-2.5 text-xs font-mono">
              <div className="flex justify-between items-center p-2 rounded-xl bg-white/5 border border-white/5">
                <span className="text-slate-300">Select Option A, B, C, D</span>
                <span className="bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 px-2 py-0.5 rounded font-bold">1 / 2 / 3 / 4 or A / B / C / D</span>
              </div>
              <div className="flex justify-between items-center p-2 rounded-xl bg-white/5 border border-white/5">
                <span className="text-slate-300">Next Question</span>
                <span className="bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 px-2 py-0.5 rounded font-bold">Right Arrow (→) or Enter</span>
              </div>
              <div className="flex justify-between items-center p-2 rounded-xl bg-white/5 border border-white/5">
                <span className="text-slate-300">Previous Question</span>
                <span className="bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 px-2 py-0.5 rounded font-bold">Left Arrow (←)</span>
              </div>
              <div className="flex justify-between items-center p-2 rounded-xl bg-white/5 border border-white/5">
                <span className="text-slate-300">Toggle Answer Key</span>
                <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded font-bold">K</span>
              </div>
              <div className="flex justify-between items-center p-2 rounded-xl bg-white/5 border border-white/5">
                <span className="text-slate-300">Toggle Diagnostics</span>
                <span className="bg-purple-500/20 text-purple-300 border border-purple-500/30 px-2 py-0.5 rounded font-bold">I</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── INLINE QUICK QUESTION EDITOR MODAL ── */}
      {inlineEditing && (
        <div 
          className="fixed inset-0 z-[100000] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setInlineEditing(null)}
        >
          <div className="bg-[#111428] border border-white/15 rounded-3xl p-6 max-w-xl w-full text-left space-y-4 shadow-2xl relative max-h-[90vh] overflow-y-auto custom-scrollbar" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-black text-lg text-white flex items-center gap-2">
                <Edit size={18} className="text-indigo-400" />
                <span>Quick Edit Question {currentQuestionIndex + 1}</span>
              </h3>
              <button onClick={() => setInlineEditing(null)} className="p-1 rounded-full text-slate-400 hover:text-white">
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-extrabold uppercase text-slate-400 mb-1">Question Text</label>
                <textarea 
                  value={inlineEditing.question}
                  onChange={e => setInlineEditing({ ...inlineEditing, question: e.target.value })}
                  className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-sm font-bold text-white focus:outline-none focus:border-indigo-500 resize-none h-20"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold uppercase text-slate-400 mb-2">Options & Correct Answer</label>
                <div className="space-y-2">
                  {inlineEditing.options?.map((opt, optIdx) => (
                    <div key={optIdx} className="flex items-center gap-2">
                      <button
                        onClick={() => setInlineEditing({ ...inlineEditing, correctAnswer: opt })}
                        className={`p-2 rounded-xl border text-xs font-bold shrink-0 transition-all ${
                          inlineEditing.correctAnswer === opt
                            ? 'bg-emerald-500 text-white border-emerald-400'
                            : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
                        }`}
                        title="Mark as correct answer"
                      >
                        {inlineEditing.correctAnswer === opt ? '✓ Correct' : `Set Correct (${String.fromCharCode(65 + optIdx)})`}
                      </button>
                      <input 
                        type="text"
                        value={opt}
                        onChange={e => {
                          const newOpts = [...(inlineEditing.options || [])];
                          const oldVal = newOpts[optIdx];
                          newOpts[optIdx] = e.target.value;
                          const newCorrect = inlineEditing.correctAnswer === oldVal ? e.target.value : inlineEditing.correctAnswer;
                          setInlineEditing({ ...inlineEditing, options: newOpts, correctAnswer: newCorrect });
                        }}
                        className="flex-1 bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs font-bold text-white focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-extrabold uppercase text-slate-400 mb-1">Explanation (Optional)</label>
                <textarea 
                  value={inlineEditing.explanation || ''}
                  onChange={e => setInlineEditing({ ...inlineEditing, explanation: e.target.value })}
                  placeholder="Explanation for why this is correct..."
                  className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-xs font-medium text-white focus:outline-none focus:border-indigo-500 resize-none h-16"
                />
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setInlineEditing(null)}
                className="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 font-bold text-xs border border-white/10"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveInlineEdit}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 text-white font-black text-xs shadow-lg shadow-indigo-500/30 flex items-center justify-center gap-1.5"
              >
                <Save size={14} />
                <span>Save Question</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Expanded Image Modal */}
      {expandedImage && (
        <div 
          className="fixed inset-0 z-[100000] bg-black/90 backdrop-blur-lg flex items-center justify-center p-4"
          onClick={() => setExpandedImage(null)}
        >
          <div className="relative max-w-4xl max-h-[90vh]">
            <img src={expandedImage} alt="Expanded figure" className="max-h-[85vh] max-w-full rounded-2xl object-contain shadow-2xl border border-white/20" />
            <button 
              onClick={() => setExpandedImage(null)}
              className="absolute top-4 right-4 p-3 bg-black/60 hover:bg-black text-white rounded-full transition-colors border border-white/20"
            >
              <X size={20} />
            </button>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
};
