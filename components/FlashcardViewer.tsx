import React, { useState, useEffect, useCallback } from 'react';
import { FlashcardSet, Flashcard } from '../types';
import { ThemeColors } from '../themes';
import { ChevronLeft, ChevronRight, RotateCcw, Shuffle, CheckCircle2, XCircle, Lightbulb, Download, Printer, Volume2, Send, X, Loader2 } from 'lucide-react';
import { db, auth } from '../services/firebase';
import { collection, getDocs, addDoc } from 'firebase/firestore';

interface FlashcardViewerProps {
  set: FlashcardSet;
  theme: ThemeColors;
  isDark: boolean;
  onClose?: () => void;
  hideTeacherControls?: boolean;
  onCardReviewed?: () => void;
}

type CardState = 'unknown' | 'learning' | 'known';

export const FlashcardViewer: React.FC<FlashcardViewerProps> = ({ set, theme, isDark, onClose, hideTeacherControls = false, onCardReviewed }) => {
  const [cards, setCards] = useState<Flashcard[]>(set.cards || []);
  const [index, setIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [cardStates, setCardStates] = useState<Record<number, CardState>>({});
  const [showHint, setShowHint] = useState(false);
  const [sessionComplete, setSessionComplete] = useState(false);
  const [showSendModal, setShowSendModal] = useState(false);

  const current = cards[index];
  const known = Object.values(cardStates).filter(s => s === 'known').length;
  const total = cards.length;
  const progress = Math.round((Object.keys(cardStates).length / total) * 100);

  const formatText = (text: string, side: 'front' | 'back' = 'front') => {
    if (!text) return '';
    let formatted = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    formatted = formatted.replace(/\*(.*?)\*/g, '<em>$1</em>');
    formatted = formatted.replace(/\n/g, '<br/>');
    
    // Cloze deletions: {{text}}
    if (side === 'front') {
      formatted = formatted.replace(/\{\{(.*?)\}\}/g, '<span class="inline-block border-b-2 border-current px-2 mx-1 text-transparent select-none bg-black/10 dark:bg-white/10 rounded" title="Reveal on back">$1</span>');
    } else {
      formatted = formatted.replace(/\{\{(.*?)\}\}/g, '<span class="bg-yellow-200 dark:bg-yellow-500/30 text-black dark:text-yellow-100 px-2 mx-1 rounded font-bold">$1</span>');
    }
    
    return formatted;
  };

  const playAudio = (text: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const cleanText = text.replace(/\*\*(.*?)\*\*/g, '$1').replace(/\*(.*?)\*/g, '$1');
      const msg = new SpeechSynthesisUtterance(cleanText);
      const voices = window.speechSynthesis.getVoices();
      const preferred = ['Google US English', 'Google UK English Female', 'Samantha', 'Karen', 'Serena', 'Daniel', 'Microsoft Jenny Online (Natural)', 'Microsoft Aria Online (Natural)', 'Alex'];
      let bestVoice = null;
      for (const name of preferred) {
        bestVoice = voices.find(v => v.name.includes(name));
        if (bestVoice) break;
      }
      if (!bestVoice) bestVoice = voices.find(v => v.lang.startsWith('en'));
      if (bestVoice) msg.voice = bestVoice;
      msg.rate = 0.9;
      msg.pitch = 1.05;
      window.speechSynthesis.speak(msg);
    }
  };

  useEffect(() => {
    setIsFlipped(false);
    setShowHint(false);
  }, [index]);

  const shuffle = useCallback(() => {
    const shuffled = [...cards].sort(() => Math.random() - 0.5);
    setCards(shuffled);
    setIndex(0);
    setIsFlipped(false);
    setCardStates({});
    setSessionComplete(false);
  }, [cards]);

  const next = useCallback(() => {
    if (index < cards.length - 1) {
      setIndex(i => i + 1);
    } else {
      setSessionComplete(true);
    }
  }, [index, cards.length]);

  const prev = useCallback(() => {
    if (index > 0) setIndex(i => i - 1);
  }, [index]);

  const markCard = useCallback((state: 'known' | 'unknown') => {
    setCardStates(prev => ({ ...prev, [index]: state }));
    if (onCardReviewed) onCardReviewed();
    next();
  }, [index, next, onCardReviewed]);

  // Keyboard Navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (sessionComplete) return;
      if (
        document.activeElement?.tagName === 'INPUT' || 
        document.activeElement?.tagName === 'TEXTAREA' ||
        document.activeElement?.getAttribute('contenteditable') === 'true'
      ) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsFlipped(f => !f);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        next();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        prev();
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        if (isFlipped) markCard('known');
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        if (isFlipped) markCard('unknown');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFlipped, next, prev, markCard, sessionComplete]);

  const restart = () => {
    setIndex(0);
    setIsFlipped(false);
    setCardStates({});
    setSessionComplete(false);
    setShowHint(false);
  };

  const exportTxt = () => {
    const lines = set.cards.map((c, i) => `Card ${i+1}\nFront: ${c.front}\nBack: ${c.back}${c.hint ? `\nHint: ${c.hint}` : ''}\n`);
    const blob = new Blob([`${set.topic}\n${'='.repeat(40)}\n\n${lines.join('\n')}`], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `${set.topic}-flashcards.txt`; a.click();
    URL.revokeObjectURL(url);
  };

  const printDeck = () => {
    window.print();
  };

  // Determine theme colors based on set.colorTheme
  const getThemeClasses = (type: 'front' | 'back') => {
    const color = set.colorTheme || 'indigo';
    if (type === 'front') {
      if (color === 'rose') return isDark ? 'bg-[#111422] border-rose-500/30' : 'bg-rose-50 border-rose-200';
      if (color === 'emerald') return isDark ? 'bg-[#111422] border-emerald-500/30' : 'bg-emerald-50 border-emerald-200';
      if (color === 'amber') return isDark ? 'bg-[#111422] border-amber-500/30' : 'bg-amber-50 border-amber-200';
      return isDark ? 'bg-[#111422] border-indigo-500/30' : 'bg-white border-indigo-200';
    } else {
      if (color === 'rose') return isDark ? 'bg-[#180a10] border-rose-500/50' : 'bg-rose-100 border-rose-300';
      if (color === 'amber') return isDark ? 'bg-[#18120a] border-amber-500/50' : 'bg-amber-100 border-amber-300';
      // Default to emerald for the back
      return isDark ? 'bg-[#0a1020] border-emerald-500/30' : 'bg-emerald-50 border-emerald-200';
    }
  };

  if (sessionComplete) {
    return (
      <div className={`flex flex-col items-center justify-center p-12 text-center rounded-3xl border ${isDark ? 'bg-[#080a10] border-[#1e243d]' : 'bg-[#f6f8fc] border-[#e1e7f0]'}`}>
        <div className="text-6xl mb-4">🎉</div>
        <h3 className={`text-2xl font-black mb-2 ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>Session Complete!</h3>
        <p className={`text-sm mb-6 ${isDark ? 'text-[#94a3b8]' : 'text-[#64748b]'}`}>
          You marked <span className="text-emerald-500 font-bold">{known}</span> of {total} cards as known.
          {known < total && ` ${total - known} still to review!`}
        </p>
        <div className="flex gap-3">
          <button onClick={restart} className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-indigo-500 hover:bg-indigo-600 text-white font-bold text-sm shadow-lg">
            <RotateCcw size={16} /> Study Again
          </button>
          <button onClick={() => { setCards(cards.filter((_, i) => cardStates[i] !== 'known')); restart(); }}
            disabled={known === total}
            className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-sm shadow-lg disabled:opacity-40">
            Review Missed ({total - known})
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 select-none">
      {/* Header */}
      <div className="flex items-center justify-between no-print">
        <div>
          <h3 className={`text-lg font-black flex items-center gap-2 ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
            {set.topic}
            <span className={`text-[10px] uppercase tracking-widest px-2 py-0.5 rounded-md border ${isDark ? 'border-white/20 text-white/50' : 'border-black/20 text-black/50'}`}>
              Study Mode
            </span>
          </h3>
          <p className={`text-xs mt-0.5 ${isDark ? 'text-[#64748b]' : 'text-[#94a3b8]'}`}>
            Card {index + 1} of {total} · {known} known
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={shuffle} title="Shuffle" className={`p-2 rounded-xl border transition-colors ${isDark ? 'border-[#2a3154] bg-[#111422] text-[#94a3b8] hover:bg-[#1e243d]' : 'border-[#e1e7f0] bg-white text-[#64748b] hover:bg-[#f6f8fc]'}`}>
            <Shuffle size={15} />
          </button>
          <button onClick={exportTxt} title="Export as TXT" className={`p-2 rounded-xl border transition-colors ${isDark ? 'border-[#2a3154] bg-[#111422] text-[#94a3b8] hover:bg-[#1e243d]' : 'border-[#e1e7f0] bg-white text-[#64748b] hover:bg-[#f6f8fc]'}`}>
            <Download size={15} />
          </button>
          <button onClick={printDeck} title="Print Deck" className={`p-2 rounded-xl border transition-colors ${isDark ? 'border-[#2a3154] bg-[#111422] text-[#94a3b8] hover:bg-[#1e243d]' : 'border-[#e1e7f0] bg-white text-[#64748b] hover:bg-[#f6f8fc]'}`}>
            <Printer size={15} />
          </button>
          {!hideTeacherControls && (
            <button onClick={() => setShowSendModal(true)} title="Send to Student" className="p-2 rounded-xl border border-indigo-500 bg-indigo-500 text-white hover:bg-indigo-600 transition-colors shadow-sm">
              <Send size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Progress bar */}
      <div className={`h-1.5 rounded-full no-print ${isDark ? 'bg-[#1e243d]' : 'bg-[#e1e7f0]'}`}>
        <div
          className="h-full rounded-full bg-indigo-500 transition-all duration-500"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="hidden sm:flex text-center text-xs opacity-50 no-print justify-center gap-4">
        <span><kbd className="px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10 mr-1">Space</kbd> to flip</span>
        <span><kbd className="px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10 mr-1">←</kbd><kbd className="px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10">→</kbd> to move</span>
        {isFlipped && <span><kbd className="px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10 mr-1">↑</kbd><kbd className="px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10">↓</kbd> to mark</span>}
      </div>

      {/* Card */}
      <div
        className="relative cursor-pointer no-print h-96 w-full max-w-3xl mx-auto"
        style={{ perspective: '1200px' }}
        onClick={() => setIsFlipped(f => !f)}
      >
        <div
          className="w-full h-full transition-transform duration-500 transform-style-3d shadow-xl rounded-3xl"
          style={{ transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0)' }}
        >
          {/* Front */}
          <div
            className={`absolute inset-0 flex flex-col items-center justify-center p-8 rounded-3xl border text-center backface-hidden ${getThemeClasses('front')}`}
            style={{ transform: 'rotateY(0deg) translateZ(1px)' }}
          >
            <div className="absolute top-6 left-6 right-6 flex justify-between items-center">
              <span className={`text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full border ${isDark ? 'text-white/60 border-white/10 bg-white/5' : 'text-black/60 border-black/10 bg-black/5'}`}>
                FRONT
              </span>
              <button 
                onClick={(e) => playAudio(current.front, e)} 
                className={`p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/5 transition-colors ${theme.textMuted}`}
                title="Read aloud"
              >
                <Volume2 size={18} />
              </button>
            </div>
            
            <div className="flex-1 flex flex-col items-center justify-center w-full overflow-y-auto custom-scrollbar pt-6">
              {current.imageUrl && (
                <img src={current.imageUrl} alt="Flashcard visual" className="max-h-32 object-contain mb-4 rounded-xl shadow-sm" />
              )}
              <div 
                className={`text-2xl sm:text-3xl font-bold leading-snug w-full px-4 break-words ${isDark ? 'text-white' : 'text-[#0f172a]'}`}
                dangerouslySetInnerHTML={{ __html: formatText(current.front, 'front') }}
              />
            </div>
            <p className={`text-xs mt-5 ${isDark ? 'text-[#475569]' : 'text-[#cbd5e1]'}`}>Tap to reveal</p>
          </div>

          {/* Back */}
          <div
            className={`absolute inset-0 flex flex-col items-center justify-center p-8 rounded-3xl border text-center backface-hidden ${getThemeClasses('back')}`}
            style={{ transform: 'rotateY(180deg) translateZ(1px)' }}
          >
            <div className="absolute top-6 left-6 right-6 flex justify-between items-center">
              <span className={`text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full border ${isDark ? 'text-white/60 border-white/10 bg-white/5' : 'text-black/60 border-black/10 bg-black/5'}`}>
                ANSWER
              </span>
              <button 
                onClick={(e) => playAudio(current.back, e)} 
                className={`p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/5 transition-colors ${theme.textMuted}`}
                title="Read aloud"
              >
                <Volume2 size={18} />
              </button>
            </div>

            <div className="flex-1 flex flex-col items-center justify-center w-full overflow-y-auto custom-scrollbar pt-6">
              {current.imageUrl && (
                <img src={current.imageUrl} alt="Flashcard visual" className="max-h-32 object-contain mb-4 rounded-xl shadow-sm" />
              )}
              <div 
                className={`text-2xl sm:text-3xl font-bold leading-snug w-full px-4 break-words ${isDark ? 'text-white' : 'text-[#0f172a]'}`}
                dangerouslySetInnerHTML={{ __html: formatText(current.back, 'back') }}
              />
            </div>

            {current.hint && (
              <button
                onClick={(e) => { e.stopPropagation(); setShowHint(h => !h); }}
                className={`mt-4 flex items-center gap-1 text-xs font-semibold ${isDark ? 'text-amber-400 hover:text-amber-300' : 'text-amber-600 hover:text-amber-700'}`}
              >
                <Lightbulb size={13} /> {showHint ? current.hint : 'Show hint'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Send to Student Modal */}
      {showSendModal && (
        <SendToStudentModal 
          deck={set} 
          isDark={isDark} 
          onClose={() => setShowSendModal(false)} 
        />
      )}

      {/* Navigation & marking */}
      <div className="flex items-center justify-between gap-3 max-w-3xl mx-auto w-full no-print">
        {isFlipped ? (
          <>
            <button onClick={() => markCard('unknown')} className="flex-1 flex items-center justify-center gap-2 py-4 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-500 font-bold text-sm hover:bg-red-500/20 transition-colors">
              <XCircle size={18} /> Still Learning
            </button>
            <button onClick={() => markCard('known')} className="flex-1 flex items-center justify-center gap-2 py-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 font-bold text-sm hover:bg-emerald-500/20 transition-colors">
              <CheckCircle2 size={18} /> Got It!
            </button>
          </>
        ) : (
          <>
            <button onClick={prev} disabled={index === 0} className={`p-4 rounded-2xl border transition-colors ${index === 0 ? 'opacity-30 cursor-not-allowed' : (isDark ? 'border-[#2a3154] hover:bg-[#1e243d] text-white' : 'border-[#e1e7f0] hover:bg-[#f6f8fc] text-[#0f172a]')}`}>
              <ChevronLeft size={20} />
            </button>
            <button onClick={() => setIsFlipped(true)} className="flex-1 py-4 rounded-2xl bg-indigo-500 hover:bg-indigo-600 text-white font-bold text-sm shadow-lg shadow-indigo-500/20 transition-all">
              Show Answer
            </button>
            <button onClick={next} disabled={index === cards.length - 1} className={`p-4 rounded-2xl border transition-colors ${index === cards.length - 1 ? 'opacity-30 cursor-not-allowed' : (isDark ? 'border-[#2a3154] hover:bg-[#1e243d] text-white' : 'border-[#e1e7f0] hover:bg-[#f6f8fc] text-[#0f172a]')}`}>
              <ChevronRight size={20} />
            </button>
          </>
        )}
      </div>

      {/* Print View Grid (Hidden on screen) */}
      <div className="hidden print-flashcards w-full">
        {cards.map((c, i) => (
          <React.Fragment key={i}>
            <div className="print-flashcard">
              <div className="text-[10px] mb-2 font-bold uppercase text-gray-500">FRONT (Card {i+1})</div>
              {c.imageUrl && <img src={c.imageUrl} alt="img" />}
              <div dangerouslySetInnerHTML={{ __html: formatText(c.front, 'front') }} className="font-bold text-lg" />
            </div>
            <div className="print-flashcard">
              <div className="text-[10px] mb-2 font-bold uppercase text-gray-500">BACK (Card {i+1})</div>
              {c.imageUrl && <img src={c.imageUrl} alt="img" />}
              <div dangerouslySetInnerHTML={{ __html: formatText(c.back, 'back') }} className="font-bold text-lg" />
              {c.hint && <div className="text-xs mt-2 italic">Hint: {c.hint}</div>}
            </div>
          </React.Fragment>
        ))}
      </div>

    </div>
  );
};

const SendToStudentModal = ({ deck, isDark, onClose }: { deck: FlashcardSet, isDark: boolean, onClose: () => void }) => {
  const [students, setStudents] = useState<{id: string, name: string, avatar: string}[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedStudents, setSelectedStudents] = useState<Set<string>>(new Set());
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const fetchStudents = async () => {
      try {
        const snap = await getDocs(collection(db, 'student_profiles'));
        const st = snap.docs.map(d => ({ id: d.id, name: d.data().name || 'Student', avatar: d.data().avatar || 'Nova' }));
        setStudents(st);
      } catch(e) {
        console.error("Failed to fetch students", e);
      }
      setLoading(false);
    };
    fetchStudents();
  }, []);

  const handleSend = async () => {
    if (selectedStudents.size === 0) return;
    setSending(true);
    try {
      await Promise.all(Array.from(selectedStudents).map(studentId => 
        addDoc(collection(db, 'student_profiles', studentId, 'messages'), {
          teacherId: auth.currentUser?.uid || 'teacher',
          senderName: auth.currentUser?.displayName || 'Teacher',
          senderRole: 'teacher',
          body: `I've sent you a new flashcard deck to study: ${deck.topic}`,
          flashcardDeck: deck,
          sentAt: Date.now(),
          read: false
        })
      ));
      setSent(true);
      setTimeout(() => onClose(), 2000);
    } catch(e) {
      console.error("Failed to send flashcards", e);
    }
    setSending(false);
  };

  const toggleStudent = (id: string) => {
    const next = new Set(selectedStudents);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedStudents(next);
  };

  const toggleAll = () => {
    if (selectedStudents.size === students.length) {
      setSelectedStudents(new Set());
    } else {
      setSelectedStudents(new Set(students.map(s => s.id)));
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 animate-fade-in">
      <div className={`w-full max-w-md p-6 rounded-3xl shadow-2xl ${isDark ? 'bg-[#111422] border border-[#2a3154]' : 'bg-white'} flex flex-col max-h-[90vh]`}>
        <div className="flex justify-between items-center mb-6 shrink-0">
          <h3 className={`text-xl font-bold flex items-center gap-2 ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
            <Send size={20} className="text-indigo-500" /> Send Flashcards
          </h3>
          <button onClick={onClose} className={`p-2 rounded-full transition-colors ${isDark ? 'hover:bg-[#1e243d] text-[#64748b]' : 'hover:bg-slate-100 text-[#64748b]'}`}>
            <X size={20} />
          </button>
        </div>
        
        {sent ? (
          <div className="flex flex-col items-center justify-center py-8">
            <CheckCircle2 size={48} className="text-emerald-500 mb-4" />
            <p className={`font-bold ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>Sent to {selectedStudents.size} student{selectedStudents.size > 1 ? 's' : ''}!</p>
          </div>
        ) : loading ? (
          <div className="flex justify-center py-8"><Loader2 className="animate-spin text-indigo-500" /></div>
        ) : (
          <>
            <div className="flex justify-between items-center mb-3 shrink-0">
              <label className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-[#64748b]' : 'text-[#64748b]'}`}>Select Students</label>
              <button onClick={toggleAll} className={`text-xs font-bold transition-colors ${isDark ? 'text-indigo-400 hover:text-indigo-300' : 'text-indigo-600 hover:text-indigo-500'}`}>
                {selectedStudents.size === students.length ? 'Deselect All' : 'Select All'}
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto min-h-[200px] mb-4 space-y-2 pr-2 custom-scrollbar">
              {students.map(s => {
                const isSelected = selectedStudents.has(s.id);
                return (
                  <button 
                    key={s.id} 
                    onClick={() => toggleStudent(s.id)}
                    className={`w-full flex items-center justify-between p-3 rounded-2xl border transition-all ${
                      isSelected 
                        ? (isDark ? 'bg-indigo-500/20 border-indigo-500/50' : 'bg-indigo-50 border-indigo-200')
                        : (isDark ? 'bg-[#080a10] border-[#2a3154] hover:bg-[#1e243d]' : 'bg-slate-50 border-slate-200 hover:bg-slate-100')
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <img src={`https://api.navii.dev/avatar/${s.avatar}?size=32&tileBg=auto`} alt={s.name} className={`w-8 h-8 rounded-full ${isDark ? 'bg-[#111422]' : 'bg-white'}`} />
                      <span className={`font-medium text-sm ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>{s.name}</span>
                    </div>
                    <div className={`w-5 h-5 rounded-full flex items-center justify-center border transition-colors ${
                      isSelected 
                        ? 'bg-indigo-500 border-indigo-500 text-white' 
                        : (isDark ? 'border-[#2a3154]' : 'border-slate-300')
                    }`}>
                      {isSelected && <CheckCircle2 size={12} className="stroke-[3]" />}
                    </div>
                  </button>
                );
              })}
            </div>
            
            <button 
              onClick={handleSend}
              disabled={selectedStudents.size === 0 || sending}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white font-bold disabled:opacity-50 shrink-0"
            >
              {sending ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
              Send to {selectedStudents.size} Student{selectedStudents.size !== 1 && 's'}
            </button>
          </>
        )}
      </div>
    </div>
  );
};
