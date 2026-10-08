import React, { useState, useEffect } from 'react';
import { db, auth } from '../services/firebase';
import { collection, query, where, onSnapshot, deleteDoc, doc } from 'firebase/firestore';
import { FlashcardDeck } from '../types';
import { ThemeColors, isDarkTheme } from '../themes';
import { Layers, Loader2, Sparkles, Clock, PlaySquare, Trash2 } from 'lucide-react';
import { FlashcardViewer } from './FlashcardViewer';
import { useDialog } from './GlobalDialogContext';

interface FlashcardLibraryProps {
  theme: ThemeColors;
}

export const FlashcardLibrary: React.FC<FlashcardLibraryProps> = ({ theme }) => {
  const { confirm } = useDialog();
  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewingDeck, setViewingDeck] = useState<FlashcardDeck | null>(null);
  const [selectedSubject, setSelectedSubject] = useState<string>('All Subjects');

  const uniqueSubjects = Array.from(new Set(decks.map(d => d.subject || 'Uncategorized'))).sort();
  const filteredDecks = selectedSubject === 'All Subjects' 
    ? decks 
    : decks.filter(d => (d.subject || 'Uncategorized') === selectedSubject);

  const isDark = theme ? isDarkTheme(theme.id) : true;

  useEffect(() => {
    if (!auth.currentUser) return;
    const q = query(
      collection(db, "flashcard_decks"),
      where("teacherId", "==", auth.currentUser.uid)
    );
    const unsub = onSnapshot(q, (snap) => {
      const fetchedDecks = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as FlashcardDeck));
      // Sort client-side so we don't exclude decks missing the updatedAt field
      fetchedDecks.sort((a, b) => {
        const dateA = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
        const dateB = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
        return dateB - dateA;
      });
      setDecks(fetchedDecks);
      setLoading(false);
    }, (err) => {
      console.error("Error fetching flashcard decks", err);
      setLoading(false);
    });
    
    return () => unsub();
  }, []);

  const handleDeleteDeck = async (deckId: string) => {
    const isConfirmed = await confirm("Are you sure you want to delete this flashcard deck?");
    if (isConfirmed) {
      try {
        await deleteDoc(doc(db, 'flashcard_decks', deckId));
      } catch (e) {
        console.error("Error deleting deck", e);
      }
    }
  };

  return (
    <div className={`flex-1 overflow-y-auto p-4 md:p-10 ${theme.bgBody}`}>
      <div className="max-w-6xl mx-auto space-y-8">
        
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-indigo-500 rounded-xl text-white shadow-lg shadow-indigo-500/20">
              <Layers size={24} />
            </div>
            <div>
              <h1 className={`text-3xl font-black ${theme.textBody}`}>Flashcard Library</h1>
              <p className={`font-medium ${theme.textMuted}`}>Manage and share your saved flashcard decks</p>
            </div>
          </div>

          {uniqueSubjects.length > 0 && (
            <div className="flex items-center gap-2">
              <span className={`text-sm font-bold uppercase tracking-wider ${theme.textMuted}`}>Filter by Subject:</span>
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className={`p-2 rounded-xl border font-semibold focus:outline-none focus:ring-2 transition-all ${
                  isDark ? 'bg-[#111422] border-[#2a3154] text-white focus:ring-indigo-500/50' : 'bg-white border-[#e1e7f0] text-slate-900 focus:ring-indigo-500/50'
                }`}
              >
                <option value="All Subjects">All Subjects</option>
                {uniqueSubjects.map(subj => (
                  <option key={subj} value={subj}>{subj}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        {loading ? (
          <div className="flex justify-center p-12">
            <Loader2 size={32} className={`animate-spin ${theme.textMuted}`} />
          </div>
        ) : decks.length === 0 ? (
          <div className={`p-10 text-center ${theme.textMuted}`}>
            <Sparkles size={64} className="mx-auto mb-4 opacity-20" />
            <h2 className={`text-xl font-bold ${theme.textBody} mb-2`}>No Flashcards Saved</h2>
            <p>Generate and save flashcards from the Resources tab to see them here.</p>
          </div>
        ) : filteredDecks.length === 0 ? (
          <div className={`p-10 text-center ${theme.textMuted}`}>
            <h2 className={`text-xl font-bold ${theme.textBody} mb-2`}>No Flashcards Found</h2>
            <p>No flashcards match the selected subject "{selectedSubject}".</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredDecks.map(deck => (
              <div key={deck.id} className={`p-6 rounded-3xl border flex flex-col group transition-all hover:shadow-xl ${isDark ? 'bg-[#111422] border-[#2a3154] hover:border-indigo-500/50' : 'bg-white border-[#e1e7f0] hover:border-indigo-500/50'}`}>
                <div className="flex-1 mb-6">
                  <div className="flex justify-between items-start mb-2 gap-2">
                    <h3 className={`text-xl font-bold line-clamp-2 ${theme.textBody}`}>{deck.topic}</h3>
                    {deck.subject && (
                      <span className="px-2 py-1 bg-indigo-500/10 text-indigo-500 dark:text-indigo-400 text-xs font-bold rounded-lg whitespace-nowrap">
                        {deck.subject}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-4 text-sm font-medium">
                    <span className={`flex items-center gap-1 ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`}>
                      <Layers size={14} /> {deck.cards.length} Cards
                    </span>
                    {deck.updatedAt && (
                      <span className={`flex items-center gap-1 ${theme.textMuted}`}>
                        <Clock size={14} /> {new Date(deck.updatedAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>
                
                <div className="flex gap-2">
                  <button 
                    onClick={() => setViewingDeck(deck)}
                    className="flex-1 py-3 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white font-bold transition-colors flex items-center justify-center gap-2"
                  >
                    <PlaySquare size={18} /> Open
                  </button>
                  <button 
                    onClick={() => handleDeleteDeck(deck.id!)}
                    className="p-3 rounded-xl bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 transition-colors flex items-center justify-center"
                    title="Delete Deck"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {viewingDeck && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4 sm:p-8 animate-fade-in">
          <div className={`w-full max-w-5xl h-full max-h-[90vh] rounded-3xl shadow-2xl border overflow-hidden flex flex-col ${isDark ? 'bg-[#0f172a] border-white/10' : 'bg-slate-50 border-slate-200'}`}>
            <div className={`p-4 border-b flex justify-between items-center shrink-0 ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
              <h3 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>{viewingDeck.topic}</h3>
              <button 
                onClick={() => setViewingDeck(null)}
                className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors ${isDark ? 'bg-white/10 hover:bg-white/20 text-white' : 'bg-slate-200 hover:bg-slate-300 text-slate-800'}`}
              >
                Close
              </button>
            </div>
            <div className="p-4 sm:p-8 flex-1 overflow-y-auto">
              <FlashcardViewer 
                set={viewingDeck} 
                isDark={isDark} 
                theme={theme}
                onClose={() => setViewingDeck(null)} 
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
