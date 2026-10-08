import React, { useState, useEffect, useRef } from 'react';
import { FlashcardSet, Flashcard } from '../types';
import { ThemeColors } from '../themes';
import { Plus, Trash2, Save, GripVertical, Copy, AlertCircle, FileDown, Bold, Italic, Image as ImageIcon, X, Volume2, Palette } from 'lucide-react';

interface FlashcardEditorProps {
  initialSet: FlashcardSet | null;
  topic: string;
  subject?: string;
  theme: ThemeColors;
  isDark: boolean;
  onSave: (set: FlashcardSet) => void;
  onCancel: () => void;
}

const formatText = (text: string, side: 'front' | 'back' = 'front') => {
  if (!text) return '';
  let formatted = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  formatted = formatted.replace(/\*(.*?)\*/g, '<em>$1</em>');
  formatted = formatted.replace(/\n/g, '<br/>');
  
  if (side === 'front') {
    formatted = formatted.replace(/\{\{(.*?)\}\}/g, '<span class="inline-block border-b-2 border-current px-2 mx-1 text-transparent select-none bg-black/10 dark:bg-white/10 rounded" title="Reveal on back">$1</span>');
  } else {
    formatted = formatted.replace(/\{\{(.*?)\}\}/g, '<span class="bg-yellow-200 dark:bg-yellow-500/30 text-black dark:text-yellow-100 px-2 mx-1 rounded font-bold">$1</span>');
  }
  
  return formatted;
};

export const FlashcardEditor: React.FC<FlashcardEditorProps> = ({ 
  initialSet, 
  topic, 
  subject,
  theme, 
  isDark, 
  onSave, 
  onCancel 
}) => {
  const [cards, setCards] = useState<Flashcard[]>(() => {
    if (initialSet?.cards) return initialSet.cards;
    try {
      const draft = localStorage.getItem('flashcardDraft');
      if (draft) {
        const parsed = JSON.parse(draft);
        if (parsed.cards && parsed.cards.length > 0) return parsed.cards;
      }
    } catch (e) {}
    return [{ front: '', back: '', hint: '' }];
  });
  const [deckTopic, setDeckTopic] = useState(() => {
    if (initialSet?.topic) return initialSet.topic;
    try {
      const draft = localStorage.getItem('flashcardDraft');
      if (draft) {
        const parsed = JSON.parse(draft);
        if (parsed.topic) return parsed.topic;
      }
    } catch (e) {}
    return topic || 'New Flashcard Deck';
  });
  const [deckSubject, setDeckSubject] = useState(() => {
    if (initialSet?.subject) return initialSet.subject;
    try {
      const draft = localStorage.getItem('flashcardDraft');
      if (draft) {
        const parsed = JSON.parse(draft);
        if (parsed.subject) return parsed.subject;
      }
    } catch (e) {}
    return subject || '';
  });
  const [colorTheme, setColorTheme] = useState(() => {
    if (initialSet?.colorTheme) return initialSet.colorTheme;
    try {
      const draft = localStorage.getItem('flashcardDraft');
      if (draft) {
        const parsed = JSON.parse(draft);
        if (parsed.colorTheme) return parsed.colorTheme;
      }
    } catch (e) {}
    return 'indigo';
  });
  const [error, setError] = useState<string | null>(null);

  // Drag and drop state
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  // Interactive features state
  const [focusedCardIndex, setFocusedCardIndex] = useState<number>(0);
  const [activeField, setActiveField] = useState<'front' | 'back' | null>(null);
  const [isPreviewFlipped, setIsPreviewFlipped] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [tiltStyle, setTiltStyle] = useState({ rotateX: 0, rotateY: 0 });

  useEffect(() => {
    if (activeField === 'front') setIsPreviewFlipped(false);
    else if (activeField === 'back') setIsPreviewFlipped(true);
  }, [activeField]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    const rotateX = ((y - centerY) / centerY) * -10;
    const rotateY = ((x - centerX) / centerX) * 10;
    setTiltStyle({ rotateX, rotateY });
  };
  const handleMouseLeave = () => setTiltStyle({ rotateX: 0, rotateY: 0 });

  const handleAddCard = () => {
    setCards([...cards, { front: '', back: '', hint: '' }]);
    setFocusedCardIndex(cards.length);
    setError(null);
  };

  const handleRemoveCard = (index: number) => {
    setCards(cards.filter((_, i) => i !== index));
    if (focusedCardIndex >= cards.length - 1) {
      setFocusedCardIndex(Math.max(0, cards.length - 2));
    }
    setError(null);
  };

  const handleDuplicateCard = (index: number) => {
    const cardToDuplicate = cards[index];
    const newCards = [...cards];
    newCards.splice(index + 1, 0, { ...cardToDuplicate });
    setCards(newCards);
    setFocusedCardIndex(index + 1);
    setError(null);
  };

  const handleChange = (index: number, field: keyof Flashcard, value: string) => {
    const newCards = [...cards];
    newCards[index] = { ...newCards[index], [field]: value };
    setCards(newCards);
    setError(null);
  };

  const insertFormatting = (index: number, field: 'front' | 'back', prefix: string, suffix: string) => {
    const textarea = document.getElementById(`textarea-${index}-${field}`) as HTMLTextAreaElement;
    if (!textarea) return;
    
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const currentText = cards[index][field];
    const selectedText = currentText.substring(start, end);
    const newText = currentText.substring(0, start) + prefix + (selectedText || 'text') + suffix + currentText.substring(end);
    
    handleChange(index, field, newText);
    
    // Attempt to restore focus/selection (might be slightly delayed due to react state)
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + prefix.length, start + prefix.length + (selectedText || 'text').length);
    }, 10);
  };

  const handleSave = () => {
    const validCards = cards.filter(c => c.front.trim() !== '' || c.back.trim() !== '');
    if (validCards.length === 0) {
      setError("Please add at least one valid flashcard before saving.");
      return;
    }
    localStorage.removeItem('flashcardDraft');
    onSave({ topic: deckTopic, subject: deckSubject, cards: validCards, colorTheme });
  };

  const handleBulkImport = () => {
    if (!importText.trim()) return;
    const lines = importText.split('\n');
    const newCards: Flashcard[] = [];
    
    for (const line of lines) {
      if (!line.trim()) continue;
      // Support common separators like -, \t, ,
      let separator = '\t';
      if (!line.includes('\t')) {
        if (line.includes(' - ')) separator = ' - ';
        else if (line.includes(',')) separator = ',';
      }
      
      const parts = line.split(separator);
      const front = parts[0]?.trim() || '';
      const back = parts.slice(1).join(separator).trim() || '';
      
      if (front || back) {
        newCards.push({ front, back });
      }
    }
    
    if (newCards.length > 0) {
      if (cards.length === 1 && !cards[0].front && !cards[0].back) {
        setCards(newCards);
      } else {
        setCards([...cards, ...newCards]);
      }
      setIsImportModalOpen(false);
      setImportText('');
    }
  };

  const handleImageUpload = (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        handleChange(index, 'imageUrl', reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        // Don't save if the import modal is open
        if (!isImportModalOpen) {
          e.preventDefault();
          handleSave();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cards, deckTopic, colorTheme, isImportModalOpen]);

  // Auto-save draft
  useEffect(() => {
    const validCards = cards.filter(c => c.front.trim() || c.back.trim());
    if (validCards.length > 0 || deckTopic !== 'New Flashcard Deck' || deckSubject) {
      localStorage.setItem('flashcardDraft', JSON.stringify({
        topic: deckTopic,
        subject: deckSubject,
        cards,
        colorTheme
      }));
    } else {
      localStorage.removeItem('flashcardDraft');
    }
  }, [cards, deckTopic, deckSubject, colorTheme]);

  // Drag and drop handlers
  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    const crt = document.createElement('div');
    crt.style.display = 'none';
    document.body.appendChild(crt);
    e.dataTransfer.setDragImage(crt, 0, 0);
    setTimeout(() => document.body.removeChild(crt), 0);
  };
  const handleDragEnter = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    setDragOverIndex(index);
  };
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault(); 
    e.dataTransfer.dropEffect = 'move';
  };
  const handleDrop = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedIndex === null) return;
    const newCards = [...cards];
    const draggedCard = newCards[draggedIndex];
    newCards.splice(draggedIndex, 1);
    newCards.splice(index, 0, draggedCard);
    setCards(newCards);
    setDraggedIndex(null);
    setDragOverIndex(null);
    if (focusedCardIndex === draggedIndex) setFocusedCardIndex(index);
  };
  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const focusedCard = cards[focusedCardIndex] || cards[0];

  return (
    <div className={`flex flex-col h-full animate-fade-in`}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div className="flex w-full lg:w-2/3 gap-4">
          <div className="flex-[2] flex flex-col sm:flex-row gap-4">
            <div className="flex-[2]">
              <label className={`block text-xs font-bold uppercase tracking-wider mb-2 ${theme.textMuted}`}>
                Deck Topic
              </label>
              <input 
                type="text" 
                value={deckTopic}
                onChange={(e) => setDeckTopic(e.target.value)}
                className={`w-full text-2xl font-black bg-transparent border-b-2 focus:outline-none transition-colors ${
                  isDark 
                    ? 'text-white border-white/10 focus:border-indigo-500 placeholder-white/20' 
                    : 'text-slate-900 border-slate-200 focus:border-indigo-500 placeholder-slate-300'
                }`}
                placeholder="e.g. Cellular Respiration"
              />
            </div>
            <div className="flex-1">
              <label className={`block text-xs font-bold uppercase tracking-wider mb-2 ${theme.textMuted}`}>
                Subject
              </label>
              <input 
                type="text" 
                value={deckSubject}
                onChange={(e) => setDeckSubject(e.target.value)}
                className={`w-full text-lg font-bold bg-transparent border-b-2 focus:outline-none transition-colors pb-1 ${
                  isDark 
                    ? 'text-indigo-300 border-white/10 focus:border-indigo-500 placeholder-white/20' 
                    : 'text-indigo-600 border-slate-200 focus:border-indigo-500 placeholder-slate-300'
                }`}
                placeholder="e.g. Biology"
              />
            </div>
          </div>
          <div className="flex-1">
            <label className={`block text-xs font-bold uppercase tracking-wider mb-2 ${theme.textMuted} flex items-center gap-1`}>
              <Palette size={14} /> Theme
            </label>
            <select 
              value={colorTheme}
              onChange={(e) => setColorTheme(e.target.value)}
              className={`w-full p-2.5 rounded-lg border font-semibold focus:outline-none focus:ring-2 transition-all text-sm ${
                isDark ? 'bg-[#080a10] border-[#2a3154] text-white focus:ring-indigo-500/50' : 'bg-[#f8fafc] border-[#e1e7f0] text-slate-900 focus:ring-indigo-500/50'
              }`}
            >
              <option value="indigo">Indigo</option>
              <option value="rose">Rose</option>
              <option value="emerald">Emerald</option>
              <option value="amber">Amber</option>
            </select>
          </div>
        </div>
        
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button 
            onClick={() => setIsImportModalOpen(true)}
            className={`px-4 py-2 flex items-center gap-2 rounded-xl text-sm font-bold border transition-colors ${
              isDark 
                ? 'border-indigo-500/30 text-indigo-400 hover:bg-indigo-500/10' 
                : 'border-indigo-200 text-indigo-600 hover:bg-indigo-50'
            }`}
          >
            <FileDown size={16} /> Quick Add
          </button>
          <button 
            onClick={onCancel}
            className={`px-4 py-2 rounded-xl text-sm font-bold border transition-colors ${
              isDark ? 'border-[#2a3154] text-[#94a3b8] hover:bg-[#1e243d]' : 'border-[#e1e7f0] text-[#64748b] hover:bg-[#f6f8fc]'
            }`}
          >
            Cancel
          </button>
          <button 
            onClick={handleSave}
            title="Cmd/Ctrl + Enter to Save"
            className="flex items-center gap-2 px-6 py-2 rounded-xl text-sm font-bold bg-indigo-500 hover:bg-indigo-600 text-white shadow-lg shadow-indigo-500/25 transition-all"
          >
            <Save size={16} /> Save Deck
          </button>
        </div>
      </div>

      {error && (
        <div className={`mb-6 p-4 rounded-xl flex items-center gap-3 animate-slide-up ${isDark ? 'bg-rose-500/10 border border-rose-500/20 text-rose-400' : 'bg-rose-50 border border-rose-200 text-rose-600'}`}>
          <AlertCircle size={20} className="shrink-0" />
          <p className="text-sm font-bold">{error}</p>
        </div>
      )}

      {/* Main Content Layout */}
      <div className="flex flex-col lg:flex-row gap-8 pb-12">
        {/* Left Column: Card List */}
        <div className="flex-1 space-y-4 lg:max-h-[70vh] lg:overflow-y-auto pr-2 custom-scrollbar">
          {cards.map((card, index) => {
            const isDragging = draggedIndex === index;
            const isDragOver = dragOverIndex === index;
            const isFocused = focusedCardIndex === index;
            
            return (
              <div 
                key={index} 
                draggable
                onDragStart={(e) => handleDragStart(e, index)}
                onDragEnter={(e) => handleDragEnter(e, index)}
                onDragOver={handleDragOver}
                onDrop={(e) => handleDrop(e, index)}
                onDragEnd={handleDragEnd}
                onClick={() => setFocusedCardIndex(index)}
                className={`flex flex-col md:flex-row gap-4 p-5 rounded-2xl border relative group transition-all duration-300 ${
                  isDragging ? 'opacity-40 scale-95 z-0' : 'opacity-100 scale-100 z-10'
                } ${
                  isDragOver ? (isDark ? 'border-indigo-500 bg-indigo-500/10' : 'border-indigo-500 bg-indigo-50') : ''
                } ${
                  !isDragging && !isDragOver 
                    ? isFocused
                      ? (isDark ? 'bg-[#1a1f35] border-indigo-500 shadow-md shadow-indigo-500/10' : 'bg-white border-indigo-400 shadow-md shadow-indigo-200/50')
                      : (isDark ? 'bg-[#111422] border-[#2a3154] hover:border-[#3b4574]' : 'bg-[#f8fafc] border-[#e1e7f0] hover:bg-white hover:border-[#cbd5e1]')
                    : ''
                }`}
              >
                <div 
                  className={`hidden md:flex items-center justify-center p-2 cursor-grab active:cursor-grabbing opacity-30 hover:opacity-100 transition-opacity ${theme.textMuted}`}
                  title="Drag to reorder"
                >
                  <GripVertical size={20} />
                </div>
                
                <div className="flex-1 space-y-4">
                  <div className="flex justify-between items-center mb-2">
                    <span className={`text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-md ${isDark ? 'bg-[#1e243d] text-[#94a3b8]' : 'bg-[#f6f8fc] text-[#64748b]'}`}>
                      Card {index + 1}
                    </span>
                    <div className="flex items-center gap-1 md:hidden">
                      <button onClick={(e) => { e.stopPropagation(); handleDuplicateCard(index); }} className={`p-1.5 rounded-lg transition-colors ${isDark ? 'text-[#94a3b8] hover:text-white hover:bg-white/10' : 'text-[#64748b] hover:text-black hover:bg-black/5'}`}><Copy size={16} /></button>
                      <button onClick={(e) => { e.stopPropagation(); handleRemoveCard(index); }} disabled={cards.length === 1} className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 disabled:opacity-30 transition-colors"><Trash2 size={16} /></button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* FRONT */}
                    <div className="relative">
                      <div className="flex justify-between items-end mb-2">
                        <label className={`block text-xs font-bold uppercase tracking-wider ${theme.textMuted}`}>
                          Front <span className="lowercase font-normal opacity-70">(Term)</span>
                        </label>
                        {/* Formatting Toolbar */}
                        {isFocused && (
                          <div className="flex items-center gap-1 bg-black/5 dark:bg-white/5 rounded-md p-1">
                            <button onClick={() => insertFormatting(index, 'front', '**', '**')} className={`p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 ${theme.textMuted}`} title="Bold"><Bold size={14} /></button>
                            <button onClick={() => insertFormatting(index, 'front', '*', '*')} className={`p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 ${theme.textMuted}`} title="Italic"><Italic size={14} /></button>
                            <button onClick={() => insertFormatting(index, 'front', '{{', '}}')} className={`p-1 px-1.5 text-[10px] font-bold rounded hover:bg-black/10 dark:hover:bg-white/10 ${theme.textMuted}`} title="Cloze Deletion (Fill in the blank)">[_]</button>
                          </div>
                        )}
                      </div>
                      <textarea 
                        id={`textarea-${index}-front`}
                        value={card.front}
                        onChange={(e) => handleChange(index, 'front', e.target.value)}
                        onFocus={() => { setFocusedCardIndex(index); setActiveField('front'); }}
                        placeholder="Enter the term or question..."
                        className={`w-full p-3 rounded-xl border resize-none h-24 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all ${
                          isDark ? 'bg-[#080a10] border-[#2a3154] text-white placeholder-white/20' : 'bg-[#f8fafc] border-[#e1e7f0] text-slate-900 placeholder-slate-400'
                        }`}
                      />
                    </div>

                    {/* BACK */}
                    <div className="relative">
                      <div className="flex justify-between items-end mb-2">
                        <label className={`block text-xs font-bold uppercase tracking-wider ${theme.textMuted}`}>
                          Back <span className="lowercase font-normal opacity-70">(Definition)</span>
                        </label>
                        {isFocused && (
                          <div className="flex items-center gap-1 bg-black/5 dark:bg-white/5 rounded-md p-1">
                            <button onClick={() => insertFormatting(index, 'back', '**', '**')} className={`p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 ${theme.textMuted}`} title="Bold"><Bold size={14} /></button>
                            <button onClick={() => insertFormatting(index, 'back', '*', '*')} className={`p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 ${theme.textMuted}`} title="Italic"><Italic size={14} /></button>
                            <button onClick={() => insertFormatting(index, 'back', '{{', '}}')} className={`p-1 px-1.5 text-[10px] font-bold rounded hover:bg-black/10 dark:hover:bg-white/10 ${theme.textMuted}`} title="Cloze Deletion (Fill in the blank)">[_]</button>
                          </div>
                        )}
                      </div>
                      <textarea 
                        id={`textarea-${index}-back`}
                        value={card.back}
                        onChange={(e) => handleChange(index, 'back', e.target.value)}
                        onFocus={() => { setFocusedCardIndex(index); setActiveField('back'); }}
                        placeholder="Enter the definition or answer..."
                        className={`w-full p-3 rounded-xl border resize-none h-24 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 transition-all ${
                          isDark ? 'bg-[#080a10] border-[#2a3154] text-white placeholder-white/20' : 'bg-[#f8fafc] border-[#e1e7f0] text-slate-900 placeholder-slate-400'
                        }`}
                      />
                    </div>
                  </div>
                  
                  {isFocused && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-slide-up">
                      <div>
                        <label className={`block text-xs font-bold uppercase tracking-wider mb-2 flex items-center justify-between ${theme.textMuted}`}>
                          <span className="flex items-center gap-2"><ImageIcon size={14} /> Image</span>
                          {card.imageUrl && (
                            <button onClick={() => handleChange(index, 'imageUrl', '')} className="text-rose-500 hover:text-rose-600 font-normal lowercase flex items-center gap-1">
                              <X size={12} /> remove
                            </button>
                          )}
                        </label>
                        <div className={`w-full p-1.5 rounded-lg border transition-all text-sm flex items-center ${
                            isDark ? 'bg-[#080a10] border-[#2a3154]' : 'bg-[#f8fafc] border-[#e1e7f0]'
                          }`}>
                          <input 
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleImageUpload(index, e)}
                            className="w-full text-xs file:mr-2 file:py-1 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 dark:file:bg-indigo-500/20 dark:file:text-indigo-300 dark:hover:file:bg-indigo-500/30"
                          />
                        </div>
                      </div>
                      <div>
                        <label className={`block text-xs font-bold uppercase tracking-wider mb-2 flex items-center gap-2 ${theme.textMuted}`}>
                          Hint <span className="opacity-50 lowercase font-normal">(Optional)</span>
                        </label>
                        <input 
                          type="text"
                          value={card.hint || ''}
                          onChange={(e) => handleChange(index, 'hint', e.target.value)}
                          placeholder="Add a small hint or mnemonic..."
                          className={`w-full p-2.5 rounded-lg border focus:outline-none focus:ring-2 focus:ring-amber-500/50 transition-all text-sm ${
                            isDark ? 'bg-[#080a10] border-[#2a3154] text-amber-200 placeholder-white/20' : 'bg-[#f8fafc] border-[#e1e7f0] text-amber-700 placeholder-slate-400'
                          }`}
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="hidden md:flex flex-col justify-start items-center gap-2 pt-8">
                  <button 
                    onClick={(e) => { e.stopPropagation(); handleDuplicateCard(index); }}
                    className={`p-2 rounded-xl transition-colors ${isDark ? 'text-[#94a3b8] hover:text-white hover:bg-white/10' : 'text-[#64748b] hover:text-black hover:bg-black/5'}`}
                    title="Duplicate Card"
                  >
                    <Copy size={20} />
                  </button>
                  <button 
                    onClick={(e) => { e.stopPropagation(); handleRemoveCard(index); }}
                    disabled={cards.length === 1}
                    className="p-2 rounded-xl text-rose-500 hover:bg-rose-500/10 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                    title="Delete Card"
                  >
                    <Trash2 size={20} />
                  </button>
                </div>
              </div>
            );
          })}
          
          <button 
            onClick={handleAddCard}
            className={`w-full flex items-center justify-center gap-2 px-6 py-4 rounded-xl font-bold border-2 border-dashed transition-all hover:-translate-y-0.5 ${
              isDark 
                ? 'border-indigo-500/30 text-indigo-400 hover:border-indigo-500 hover:bg-indigo-500/10' 
                : 'border-indigo-300 text-indigo-600 hover:border-indigo-500 hover:bg-indigo-50'
            }`}
          >
            <Plus size={18} /> Add New Card
          </button>
        </div>

        {/* Right Column: Live 3D Preview */}
        <div className="hidden lg:flex w-[350px] shrink-0 flex-col gap-4 sticky top-4 self-start">
          <div className="flex items-center justify-between mb-2">
            <h3 className={`text-sm font-black uppercase tracking-widest ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
              Live Preview
            </h3>
            <span className={`text-xs ${theme.textMuted}`}>Click card to flip</span>
          </div>
          
          <div 
            className="w-full aspect-[4/3] rounded-3xl cursor-pointer perspective-1000 relative group"
            onClick={() => setIsPreviewFlipped(!isPreviewFlipped)}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
          >
            <div 
              className="w-full h-full transition-transform duration-500 transform-style-3d relative shadow-xl"
              style={{ transform: `rotateX(${tiltStyle.rotateX}deg) rotateY(${tiltStyle.rotateY + (isPreviewFlipped ? 180 : 0)}deg)` }}
            >
              {/* Preview Front */}
              <div 
                className={`absolute inset-0 flex flex-col items-center justify-center p-6 rounded-3xl border text-center backface-hidden ${
                  isDark ? 'bg-[#111422] border-indigo-500/30' : 'bg-white border-indigo-200'
                }`}
                style={{ transform: 'rotateY(0deg) translateZ(1px)' }}
              >
                <div className="absolute top-4 left-4 right-4 flex justify-between items-center z-10">
                  <span className={`text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full border ${isDark ? 'text-indigo-400 border-indigo-500/30 bg-indigo-500/10' : 'text-indigo-600 border-indigo-200 bg-indigo-50'}`}>
                    FRONT
                  </span>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      if ('speechSynthesis' in window) {
                        window.speechSynthesis.cancel();
                        const msg = new SpeechSynthesisUtterance(focusedCard.front.replace(/\*\*(.*?)\*\*/g, '$1').replace(/\*(.*?)\*/g, '$1'));
                        window.speechSynthesis.speak(msg);
                      }
                    }}
                    className={`p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/5 transition-colors ${theme.textMuted}`}
                    title="Read aloud"
                  >
                    <Volume2 size={16} />
                  </button>
                </div>
                <div className="flex-1 flex flex-col items-center justify-center w-full overflow-hidden mt-6">
                  {focusedCard.imageUrl && (
                    <img src={focusedCard.imageUrl} alt="Preview" className="max-h-24 object-contain mb-4 rounded-xl shadow-sm" />
                  )}
                  <div 
                    className={`text-lg font-bold leading-snug w-full px-2 break-words overflow-y-auto custom-scrollbar ${isDark ? 'text-white' : 'text-[#0f172a]'}`}
                    dangerouslySetInnerHTML={{ __html: formatText(focusedCard.front || 'Term', 'front') }}
                  />
                </div>
              </div>

              {/* Preview Back */}
              <div 
                className={`absolute inset-0 flex flex-col items-center justify-center p-6 rounded-3xl border text-center backface-hidden ${
                  isDark ? 'bg-[#111422] border-emerald-500/30' : 'bg-white border-emerald-200'
                }`}
                style={{ transform: 'rotateY(180deg) translateZ(1px)' }}
              >
                <div className="absolute top-4 left-4 right-4 flex justify-between items-center z-10">
                  <span className={`text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full border ${isDark ? 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10' : 'text-emerald-700 border-emerald-200 bg-emerald-100'}`}>
                    ANSWER
                  </span>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      if ('speechSynthesis' in window) {
                        window.speechSynthesis.cancel();
                        const msg = new SpeechSynthesisUtterance(focusedCard.back.replace(/\*\*(.*?)\*\*/g, '$1').replace(/\*(.*?)\*/g, '$1'));
                        window.speechSynthesis.speak(msg);
                      }
                    }}
                    className={`p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/5 transition-colors ${theme.textMuted}`}
                    title="Read aloud"
                  >
                    <Volume2 size={16} />
                  </button>
                </div>
                <div className="flex-1 flex flex-col items-center justify-center w-full overflow-hidden mt-6">
                  {focusedCard.imageUrl && (
                    <img src={focusedCard.imageUrl} alt="Preview" className="max-h-24 object-contain mb-4 rounded-xl shadow-sm" />
                  )}
                  <div 
                    className={`text-lg font-bold leading-snug w-full px-2 break-words overflow-y-auto custom-scrollbar ${isDark ? 'text-white' : 'text-[#0f172a]'}`}
                    dangerouslySetInnerHTML={{ __html: formatText(focusedCard.back || 'Definition', 'back') }}
                  />
                </div>
              </div>
            </div>
          </div>
          
          <div className={`text-center text-xs mt-2 ${theme.textMuted}`}>
            Card {focusedCardIndex + 1} of {cards.length}
          </div>
        </div>
      </div>

      {/* Bulk Import Modal */}
      {isImportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className={`w-full max-w-2xl rounded-3xl shadow-2xl p-6 sm:p-8 ${isDark ? 'bg-[#111422] border border-[#2a3154]' : 'bg-white'}`}>
            <div className="flex justify-between items-start mb-6">
              <div>
                <h2 className={`text-2xl font-black mb-1 ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>Quick Add (Bulk Import)</h2>
                <p className={`text-sm ${isDark ? 'text-[#94a3b8]' : 'text-[#64748b]'}`}>
                  Paste your terms and definitions below. We support Word, Excel, CSV, or plain text.
                </p>
              </div>
              <button onClick={() => setIsImportModalOpen(false)} className={`p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/5 transition-colors ${theme.textMuted}`}>
                <X size={24} />
              </button>
            </div>
            
            <div className="mb-4">
              <label className={`block text-xs font-bold uppercase tracking-wider mb-2 ${theme.textMuted}`}>
                Terms / Definitions
              </label>
              <textarea 
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder="Term 1 - Definition 1&#10;Term 2 - Definition 2&#10;Term 3 - Definition 3"
                className={`w-full p-4 rounded-2xl border resize-none h-64 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all font-mono text-sm ${
                  isDark ? 'bg-[#080a10] border-[#2a3154] text-white placeholder-white/20' : 'bg-[#f8fafc] border-[#e1e7f0] text-slate-900 placeholder-slate-400'
                }`}
              />
            </div>
            
            <div className="flex justify-end gap-3 mt-8">
              <button 
                onClick={() => setIsImportModalOpen(false)}
                className={`px-5 py-2.5 rounded-xl font-bold transition-colors ${isDark ? 'hover:bg-white/5 text-white' : 'hover:bg-black/5 text-[#0f172a]'}`}
              >
                Cancel
              </button>
              <button 
                onClick={handleBulkImport}
                disabled={!importText.trim()}
                className="px-6 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 text-white font-bold shadow-lg shadow-indigo-500/20 transition-all"
              >
                Import Cards
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
