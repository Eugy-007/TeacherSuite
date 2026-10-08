import React, { useState, useEffect } from 'react';
import { getAllInteractiveModules, getClasses } from '../services/firebase';
import { InteractiveModule, ClassDef } from '../types';
import { ThemeColors, isDarkTheme } from '../themes';
import { Layers, Loader2, Sparkles, Clock, PlaySquare, Send, Edit3, Trash, Download, PenLine, FileText, Info, X, Clipboard, Check, AlertCircle, Eye, Layout, CheckCircle, Folder, FolderPlus, Star, Tag, Filter, Plus, Copy, ChevronRight, MoreVertical } from 'lucide-react';
import { CardGridSkeleton } from './ui/skeleton';
import { parseModuleDeterministically } from '../utils/moduleParser';
import { ModuleViewer } from './ModuleViewer';
import { ModuleEditor } from './ModuleEditor';
import { ModuleAnalyticsDashboard } from './ModuleAnalyticsDashboard';
import { doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db, saveInteractiveModule } from '../services/firebase';
import { generateInteractiveModule } from '../services/geminiService';
import { exportModuleToPDF, exportModuleToPPTX } from '../utils/exportModule';
import { NotificationToast } from './NotificationToast';

interface ModuleLibraryProps {
  theme: ThemeColors;
}

export const ModuleLibrary: React.FC<ModuleLibraryProps> = ({ theme }) => {
  const [modules, setModules] = useState<InteractiveModule[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewingModule, setViewingModule] = useState<InteractiveModule | null>(null);
  
  const [assigningModule, setAssigningModule] = useState<InteractiveModule | null>(null);
  const [editingModule, setEditingModule] = useState<InteractiveModule | null>(null);
  const [analyticsModule, setAnalyticsModule] = useState<InteractiveModule | null>(null);
  const [teacherClasses, setTeacherClasses] = useState<ClassDef[]>([]);
  
  const [toast, setToast] = useState<{title?: string, message: string, type: 'success'|'error'} | null>(null);
  const [moduleToDelete, setModuleToDelete] = useState<InteractiveModule | null>(null);
  const [activeMenuModuleId, setActiveMenuModuleId] = useState<string | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('[data-kebab-menu]')) {
        setActiveMenuModuleId(null);
      }
    };
    if (activeMenuModuleId) {
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  }, [activeMenuModuleId]);

  const formatReadableDate = (dateVal?: string | number | Date) => {
    if (!dateVal) return '';
    try {
      if (typeof dateVal === 'string' && dateVal.includes('/')) {
        const parts = dateVal.split('/');
        if (parts.length === 3) {
          const day = parseInt(parts[0], 10);
          const month = parseInt(parts[1], 10);
          const year = parseInt(parts[2], 10);
          if (!isNaN(day) && !isNaN(month) && !isNaN(year)) {
            const parsed = new Date(year, month - 1, day);
            return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
          }
        }
      }
      const d = new Date(dateVal);
      if (isNaN(d.getTime())) return String(dateVal);
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      return String(dateVal || '');
    }
  };

  // Module Creation States
  const [showPasteModal, setShowPasteModal] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [pastePreview, setPastePreview] = useState<{ slides: number, flashcards: number, questions: number, data: InteractiveModule } | null>(null);
  const [showFormatGuide, setShowFormatGuide] = useState(false);
  const [copiedTemplate, setCopiedTemplate] = useState(false);

  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [genTopic, setGenTopic] = useState("");
  const [genGradeLevel, setGenGradeLevel] = useState("5th Grade");
  const [isGenerating, setIsGenerating] = useState(false);

  // Search and Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [filterSubject, setFilterSubject] = useState('');
  const [filterGrade, setFilterGrade] = useState('');

  // Category & Organization States
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [customCategories, setCustomCategories] = useState<string[]>([
    'Science Units',
    'Mathematics',
    'Literacy & Reading',
    'Exam Prep & Quizzes'
  ]);
  const [categorizingModule, setCategorizingModule] = useState<InteractiveModule | null>(null);
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false);

  // Batch Selection States
  const [selectedModuleIds, setSelectedModuleIds] = useState<string[]>([]);
  const [showBatchCategorizeModal, setShowBatchCategorizeModal] = useState(false);

  const handleToggleSelectModule = (id: string) => {
    setSelectedModuleIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllFiltered = () => {
    if (selectedModuleIds.length === filteredModules.length) {
      setSelectedModuleIds([]);
    } else {
      setSelectedModuleIds(filteredModules.map(m => m.id));
    }
  };

  const handleBatchAssignCategory = async (categoryName: string) => {
    if (selectedModuleIds.length === 0) return;
    try {
      const promises = selectedModuleIds.map(id => 
        updateDoc(doc(db, 'interactive_modules', id), { category: categoryName })
      );
      await Promise.all(promises);
      setModules(prev => prev.map(m => selectedModuleIds.includes(m.id) ? { ...m, category: categoryName } : m));
      setShowBatchCategorizeModal(false);
      setSelectedModuleIds([]);
      setToast({ message: `Moved ${selectedModuleIds.length} modules to "${categoryName}".`, type: 'success' });
    } catch (e) {
      console.error("Failed to batch update categories", e);
      setToast({ message: 'Failed to update category for selected modules', type: 'error' });
    }
  };

  const handleBatchDelete = async () => {
    if (selectedModuleIds.length === 0) return;
    try {
      const promises = selectedModuleIds.map(id => deleteDoc(doc(db, 'interactive_modules', id)));
      await Promise.all(promises);
      setModules(prev => prev.filter(m => !selectedModuleIds.includes(m.id)));
      setSelectedModuleIds([]);
      setToast({ message: `Deleted ${selectedModuleIds.length} modules.`, type: 'success' });
    } catch (e) {
      console.error("Failed to batch delete modules", e);
      setToast({ message: 'Failed to delete selected modules', type: 'error' });
    }
  };

  const getCategoryColorTheme = (cat?: string) => {
    if (!cat || cat === 'General') return 'bg-slate-500/10 text-slate-400 border-slate-500/20';
    if (cat.toLowerCase().includes('science') || cat.toLowerCase().includes('stem')) return 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30';
    if (cat.toLowerCase().includes('math')) return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
    if (cat.toLowerCase().includes('exam') || cat.toLowerCase().includes('quiz')) return 'bg-amber-500/15 text-amber-400 border-amber-500/30';
    if (cat.toLowerCase().includes('literacy') || cat.toLowerCase().includes('read')) return 'bg-purple-500/15 text-purple-400 border-purple-500/30';
    return 'bg-teal-500/15 text-teal-400 border-teal-500/30';
  };

  const handleTogglePin = async (mod: InteractiveModule) => {
    try {
      const nextPin = !mod.isPinned;
      await updateDoc(doc(db, 'interactive_modules', mod.id), { isPinned: nextPin });
      setModules(prev => prev.map(m => m.id === mod.id ? { ...m, isPinned: nextPin } : m));
      setToast({ message: `Module ${nextPin ? 'pinned to top' : 'unpinned'}.`, type: 'success' });
    } catch (e) {
      console.error("Failed to pin module", e);
      setToast({ message: 'Failed to update pin status', type: 'error' });
    }
  };

  const handleAssignCategory = async (mod: InteractiveModule, categoryName: string) => {
    try {
      await updateDoc(doc(db, 'interactive_modules', mod.id), { category: categoryName });
      setModules(prev => prev.map(m => m.id === mod.id ? { ...m, category: categoryName } : m));
      setCategorizingModule(null);
      setToast({ message: `Assigned to category "${categoryName}".`, type: 'success' });
    } catch (e) {
      console.error("Failed to update module category", e);
      setToast({ message: 'Failed to update category', type: 'error' });
    }
  };

  const handleCreateCategory = () => {
    if (!newCategoryInput.trim()) return;
    const cat = newCategoryInput.trim();
    if (!customCategories.includes(cat)) {
      setCustomCategories(prev => [...prev, cat]);
    }
    setSelectedCategory(cat);
    setNewCategoryInput('');
    setShowAddCategoryModal(false);
    setToast({ message: `Category "${cat}" created.`, type: 'success' });
  };

  const handleDuplicateModule = async (mod: InteractiveModule) => {
    try {
      const duplicatedMod: InteractiveModule = {
        ...mod,
        id: `mod_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        topic: `${mod.topic} (Copy)`,
        createdAt: Date.now(),
        classIds: []
      };
      await saveInteractiveModule(duplicatedMod);
      setModules(prev => [duplicatedMod, ...prev]);
      setToast({ message: `Duplicated "${mod.topic}" successfully!`, type: 'success' });
    } catch (e) {
      console.error("Failed to duplicate module", e);
      setToast({ message: 'Failed to duplicate module', type: 'error' });
    }
  };

  const uniqueSubjects = Array.from(new Set(modules.map(m => m.subject || 'Uncategorized'))).sort();
  const uniqueGrades = Array.from(new Set(modules.map(m => m.gradeLevel || 'Any'))).sort();

  // Combine default & dynamically discovered categories from modules
  const allCategoryNames = Array.from(new Set([
    ...customCategories,
    ...modules.map(m => m.category).filter((c): c is string => !!c)
  ])).sort();

  const isDark = theme ? isDarkTheme(theme.id) : true;

  useEffect(() => {
    const fetchModules = async () => {
      setLoading(true);
      try {
        const fetchedModules = await getAllInteractiveModules();
        setModules(fetchedModules);
        
        const classes = await getClasses();
        setTeacherClasses(classes);
      } catch (err) {
        console.error("Error fetching modules or classes", err);
      }
      setLoading(false);
    };

    fetchModules();
  }, []);

  const handleAssignToClass = async (classId: string) => {
    if (!assigningModule) return;
    try {
      const modRef = doc(db, 'interactive_modules', assigningModule.id);
      const currentClassIds = assigningModule.classIds || [];
      const isCurrentlyAssigned = currentClassIds.includes(classId);
      
      let updatedClassIds;
      if (isCurrentlyAssigned) {
        updatedClassIds = currentClassIds.filter(id => id !== classId);
      } else {
        updatedClassIds = [...currentClassIds, classId];
      }
      
      await updateDoc(modRef, { classIds: updatedClassIds });
      
      const updatedModule = { ...assigningModule, classIds: updatedClassIds };
      setModules(modules.map(m => m.id === assigningModule.id ? updatedModule : m));
      setAssigningModule(updatedModule);
      setToast({ message: `Module ${isCurrentlyAssigned ? 'unassigned from' : 'assigned to'} class.`, type: 'success' });
    } catch (e) {
      console.error("Failed to toggle module assignment", e);
      setToast({ message: 'Failed to update module assignment', type: 'error' });
    }
  };

  const executeDeleteModule = async () => {
    if (!moduleToDelete) return;
    try {
      await deleteDoc(doc(db, 'interactive_modules', moduleToDelete.id));
      setModules(modules.filter(m => m.id !== moduleToDelete.id));
      setToast({ message: 'Module deleted successfully', type: 'success' });
    } catch (e) {
      console.error("Failed to delete module", e);
      setToast({ message: 'Failed to delete module', type: 'error' });
    } finally {
      setModuleToDelete(null);
    }
  };

  const filteredModules = modules.filter(m => {
    const matchesSearch = (m.topic || '').toLowerCase().includes(searchQuery.toLowerCase()) || 
                          (m.category || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                          (m.subject || '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchesSubject = filterSubject ? (m.subject === filterSubject || (!m.subject && filterSubject === 'Uncategorized')) : true;
    const matchesGrade = filterGrade ? (m.gradeLevel === filterGrade || (!m.gradeLevel && filterGrade === 'Any')) : true;
    
    let matchesCategory = true;
    if (selectedCategory === 'PINNED') {
      matchesCategory = !!m.isPinned;
    } else if (selectedCategory !== 'ALL') {
      matchesCategory = m.category === selectedCategory || (selectedCategory === 'Uncategorized' && !m.category);
    }

    return matchesSearch && matchesSubject && matchesGrade && matchesCategory;
  }).sort((a, b) => {
    if (a.isPinned && !b.isPinned) return -1;
    if (!a.isPinned && b.isPinned) return 1;
    return (b.createdAt || 0) - (a.createdAt || 0);
  });

  return (
    <div className={`flex-1 overflow-y-auto p-4 md:p-10 ${theme.bgBody}`}>
      {toast && (
        <NotificationToast 
          title={toast.title || (toast.type === 'success' ? 'Success' : 'Error')} 
          message={toast.message} 
          icon={toast.type === 'success' ? <CheckCircle size={20} className="text-green-500" /> : <AlertCircle size={20} className="text-red-500" />}
          onClose={() => setToast(null)} 
        />
      )}
      {moduleToDelete && (
         <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 p-4 animate-fade-in">
            <div className={`w-full max-w-sm p-6 rounded-3xl shadow-2xl border ${isDark ? 'bg-[#111422] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'} animate-fade-in-up`}>
              <div className="w-12 h-12 rounded-full bg-red-100 text-red-500 dark:bg-red-500/20 dark:text-red-400 flex items-center justify-center mb-4 mx-auto">
                <Trash size={24} />
              </div>
              <h3 className="text-xl font-bold text-center mb-2">Delete Module?</h3>
              <p className="text-sm opacity-70 text-center mb-6">Are you sure you want to delete "{moduleToDelete.topic}"? This action cannot be undone.</p>
              
              <div className="flex gap-3">
                 <button onClick={() => setModuleToDelete(null)} className="flex-1 py-2.5 rounded-xl font-bold opacity-70 hover:opacity-100 bg-slate-100 dark:bg-slate-800 transition-colors">Cancel</button>
                 <button onClick={executeDeleteModule} className="flex-1 py-2.5 rounded-xl font-bold bg-red-500 hover:bg-red-600 text-white transition-colors">Delete</button>
              </div>
            </div>
         </div>
      )}
      <div className="max-w-6xl mx-auto space-y-8">
        
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-indigo-500 rounded-xl text-white shadow-lg shadow-indigo-500/20">
              <Layers size={24} />
            </div>
            <div>
              <h1 className={`text-3xl font-black ${theme.textBody}`}>Interactive Modules</h1>
              <p className={`font-medium ${theme.textMuted}`}>Manage and assign interactive learning modules to your classes</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => setShowGenerateModal(true)}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm bg-indigo-500 hover:bg-indigo-600 text-white shadow-lg shadow-indigo-500/20 transition-all"
            >
              <Sparkles size={16} /> Generate with AI
            </button>
            <button
              onClick={() => setEditingModule({ id: '', teacherId: '', topic: 'Untitled', subject: 'General', gradeLevel: 'Any', createdAt: Date.now(), pages: [] })}
              className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm border transition-all ${isDark ? 'border-[#2a3154] hover:bg-[#1e243d] text-white' : 'border-slate-200 hover:bg-slate-50 text-slate-700'}`}
            >
              <PenLine size={16} /> Create Manually
            </button>
            <button
              onClick={() => setShowPasteModal(true)}
              className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm border transition-all ${isDark ? 'border-[#2a3154] hover:bg-[#1e243d] text-white' : 'border-slate-200 hover:bg-slate-50 text-slate-700'}`}
            >
              <FileText size={16} /> Paste from Text
            </button>
          </div>
        </div>

        {showPasteModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className={`w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl p-6 ${isDark ? 'bg-[#0f172a] text-white' : 'bg-white text-slate-800'}`}>
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-bold">Paste Module Content</h3>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => setShowFormatGuide(!showFormatGuide)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${showFormatGuide ? 'bg-indigo-500 text-white' : (isDark ? 'bg-[#1e243d] text-slate-300 hover:bg-[#2a3154]' : 'bg-slate-100 text-slate-600 hover:bg-slate-200')}`}
                  >
                    <Info size={16} /> Format Guide
                  </button>
                  <button onClick={() => {
                    setShowPasteModal(false);
                    setPastePreview(null);
                    setPasteError(null);
                    setShowFormatGuide(false);
                  }} className="ml-2 opacity-50 hover:opacity-100 transition-opacity">
                    <X size={24} />
                  </button>
                </div>
              </div>
              
              {showFormatGuide && (
                <div className={`mb-6 p-4 rounded-xl text-sm ${isDark ? 'bg-[#1e243d] border border-slate-700' : 'bg-slate-50 border border-slate-200'}`}>
                  <div className="flex justify-between items-start mb-2">
                    <p className="font-semibold">Expected Format</p>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(`Subject\nEnglish Language\nGrade Level\nGrade 3\nModule Title\nSynonyms and Antonyms\n\nSlide 1\nWhat Are Synonyms?\nWords that have the same or almost the same meaning.\n\nFlashcard 1\nFront:\nHappy\nBack:\nGlad\n\nQuestion 1\nWhich word is a synonym for big?\nOptions:\nSmall\nLarge\nTiny\nFast\nCorrect Answer:\nLarge\nExplanation:\nLarge means the same thing as big.`);
                        setCopiedTemplate(true);
                        setTimeout(() => setCopiedTemplate(false), 2000);
                      }}
                      className="flex items-center gap-1 text-xs font-bold text-indigo-500 hover:text-indigo-600 transition-colors"
                    >
                      {copiedTemplate ? <Check size={14} /> : <Clipboard size={14} />}
                      {copiedTemplate ? 'Copied' : 'Copy Template'}
                    </button>
                  </div>
                  <p className="opacity-70 mb-3">Copy this template into a document, fill it out, and paste it back here. Markdown characters like **bold** are automatically ignored.</p>
                  <pre className={`p-3 rounded-lg overflow-x-auto text-xs ${isDark ? 'bg-[#0f172a]' : 'bg-white'}`}>
{`Subject
English Language
Grade Level
Grade 3
Module Title
Synonyms and Antonyms

Slide 1
What Are Synonyms?
Words that have the same or almost the same meaning.

Flashcard 1
Front:
Happy
Back:
Glad

Question 1
Which word is a synonym for big?
Options:
Small
Large
Tiny
Fast
Correct Answer:
Large
Explanation:
Large means the same thing as big.`}
                  </pre>
                </div>
              )}

              {!pastePreview ? (
                <>
                  <p className="text-sm mb-4 opacity-70">
                    Paste your raw text containing the subject, topic, slides, flashcards, and interactive questions.
                  </p>
                  {pasteError && (
                    <div className="mb-4 p-3 rounded-lg bg-red-100 text-red-700 text-sm flex items-center gap-2">
                      <AlertCircle size={16} />
                      {pasteError}
                    </div>
                  )}
                  <textarea
                    value={pasteText}
                    onChange={(e) => { setPasteText(e.target.value); setPasteError(null); }}
                    placeholder="Paste your module text here..."
                    className={`w-full h-64 p-4 rounded-xl border mb-6 font-mono text-sm resize-none ${isDark ? 'bg-[#1e243d] border-slate-700 text-white placeholder-slate-500 focus:border-indigo-500' : 'bg-white border-slate-200 text-slate-800 focus:border-indigo-400'}`}
                  />
                  <div className="flex justify-end gap-3">
                    <button
                      onClick={() => { setShowPasteModal(false); setPasteError(null); setShowFormatGuide(false); }}
                      className="px-6 py-2.5 rounded-xl font-bold opacity-70 hover:opacity-100 transition-opacity"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => {
                        if (!pasteText.trim()) return;
                        try {
                          const parsed = parseModuleDeterministically(pasteText);
                          const mod: InteractiveModule = {
                            id: '',
                            teacherId: '',
                            topic: parsed.topic || 'Untitled Module',
                            subject: parsed.subject || 'General',
                            gradeLevel: parsed.gradeLevel || 'Any',
                            createdAt: Date.now(),
                            pages: parsed.pages || []
                          };
                          
                          const slides = parsed.pages.filter(p => p.type === 'slide').length;
                          const flashcards = parsed.pages.filter(p => p.type === 'flashcard').length;
                          const questions = parsed.pages.filter(p => p.type === 'mini_question').length;
                          
                          setPastePreview({ slides, flashcards, questions, data: mod });
                          setPasteError(null);
                        } catch (e: any) {
                          setPasteError(e?.message || "Failed to parse text into module.");
                        }
                      }}
                      className="px-6 py-2.5 bg-indigo-500 hover:bg-indigo-600 text-white rounded-xl font-bold shadow-lg shadow-indigo-500/20 flex items-center gap-2 transition-colors"
                    >
                      <Eye size={18} /> Preview Module
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className={`mb-6 p-6 rounded-2xl border ${isDark ? 'bg-[#1e243d] border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
                    <h4 className="font-bold text-lg mb-4 text-center">Module Extracted Successfully!</h4>
                    <div className="grid grid-cols-3 gap-4 text-center">
                      <div className={`p-4 rounded-xl ${isDark ? 'bg-[#0f172a]' : 'bg-white'} shadow-sm`}>
                        <Layout size={24} className="mx-auto mb-2 text-blue-500" />
                        <div className="text-2xl font-bold">{pastePreview.slides}</div>
                        <div className="text-xs font-medium opacity-70 uppercase tracking-wider">Slides</div>
                      </div>
                      <div className={`p-4 rounded-xl ${isDark ? 'bg-[#0f172a]' : 'bg-white'} shadow-sm`}>
                        <Layers size={24} className="mx-auto mb-2 text-amber-500" />
                        <div className="text-2xl font-bold">{pastePreview.flashcards}</div>
                        <div className="text-xs font-medium opacity-70 uppercase tracking-wider">Flashcards</div>
                      </div>
                      <div className={`p-4 rounded-xl ${isDark ? 'bg-[#0f172a]' : 'bg-white'} shadow-sm`}>
                        <CheckCircle size={24} className="mx-auto mb-2 text-green-500" />
                        <div className="text-2xl font-bold">{pastePreview.questions}</div>
                        <div className="text-xs font-medium opacity-70 uppercase tracking-wider">Questions</div>
                      </div>
                    </div>
                    <p className="text-center text-sm opacity-70 mt-6">
                      Does this look correct? If not, you can go back and edit your text.
                    </p>
                  </div>
                  
                  <div className="flex justify-end gap-3">
                    <button
                      onClick={() => setPastePreview(null)}
                      className="px-6 py-2.5 rounded-xl font-bold opacity-70 hover:opacity-100 transition-opacity"
                    >
                      Back to Edit
                    </button>
                    <button
                      onClick={() => {
                        setEditingModule(pastePreview.data);
                        setShowPasteModal(false);
                        setPastePreview(null);
                        setPasteText('');
                        setPasteError(null);
                        setShowFormatGuide(false);
                      }}
                      className="px-6 py-2.5 bg-green-500 hover:bg-green-600 text-white rounded-xl font-bold shadow-lg shadow-green-500/20 flex items-center gap-2 transition-colors"
                    >
                      <CheckCircle size={18} /> Confirm & Create
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
        
        {showGenerateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className={`w-full max-w-md rounded-3xl p-6 ${isDark ? 'bg-[#0f172a] text-white' : 'bg-white text-slate-800'} shadow-2xl animate-fade-in-up`}>
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-black flex items-center gap-2"><Sparkles className="text-indigo-500" size={20} /> Generate Module</h3>
                <button onClick={() => !isGenerating && setShowGenerateModal(false)} className="opacity-50 hover:opacity-100 transition-opacity disabled:opacity-20" disabled={isGenerating}>
                  <X size={24} />
                </button>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-bold opacity-70 mb-1">Topic</label>
                  <input
                    type="text"
                    placeholder="e.g., Photosynthesis"
                    value={genTopic}
                    onChange={(e) => setGenTopic(e.target.value)}
                    disabled={isGenerating}
                    className={`w-full p-3 rounded-xl border font-medium ${isDark ? 'bg-[#1e243d] border-slate-700' : 'bg-slate-50 border-slate-200'}`}
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold opacity-70 mb-1">Grade Level</label>
                  <select
                    value={genGradeLevel}
                    onChange={(e) => setGenGradeLevel(e.target.value)}
                    disabled={isGenerating}
                    className={`w-full p-3 rounded-xl border font-medium appearance-none ${isDark ? 'bg-[#1e243d] border-slate-700' : 'bg-slate-50 border-slate-200'}`}
                  >
                    {["Pre-K", "Kindergarten", "1st Grade", "2nd Grade", "3rd Grade", "4th Grade", "5th Grade", "6th Grade", "7th Grade", "8th Grade", "9th Grade", "10th Grade", "11th Grade", "12th Grade", "General"].map(grade => (
                      <option key={grade} value={grade}>{grade}</option>
                    ))}
                  </select>
                </div>
                <button
                  onClick={async () => {
                    if (!genTopic.trim()) { setToast({ message: 'Please enter a topic.', type: 'error' }); return; }
                    setIsGenerating(true);
                    try {
                      const pages = await generateInteractiveModule(genTopic, genGradeLevel || 'General');
                      const mod: InteractiveModule = {
                        id: '',
                        teacherId: '',
                        topic: genTopic,
                        gradeLevel: genGradeLevel || 'General',
                        createdAt: Date.now(),
                        pages
                      };
                      setShowGenerateModal(false);
                      setEditingModule(mod);
                      setToast({ message: 'Module generated successfully!', type: 'success' });
                    } catch (e: any) {
                      setToast({ message: e?.message || "Failed to generate interactive module.", type: 'error' });
                    } finally {
                      setIsGenerating(false);
                    }
                  }}
                  disabled={isGenerating || !genTopic.trim()}
                  className={`w-full py-3 rounded-xl font-black flex items-center justify-center gap-2 transition-all ${isGenerating ? 'bg-indigo-500/50 cursor-not-allowed' : 'bg-indigo-500 hover:bg-indigo-600'} text-white shadow-lg`}
                >
                  {isGenerating ? <><Loader2 size={18} className="animate-spin" /> Generating...</> : <><Sparkles size={18} /> Generate</>}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Category & Folder Organization Bar */}
        <div className="space-y-3 mb-6">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black uppercase tracking-wider opacity-60 flex items-center gap-2">
              <Folder size={16} className="text-indigo-400" /> Categories & Folders
            </h3>
            <button
              onClick={() => setShowAddCategoryModal(true)}
              className="text-xs font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 bg-indigo-500/10 px-3 py-1.5 rounded-xl border border-indigo-500/20 transition-all hover:bg-indigo-500/20 active:scale-95"
            >
              <FolderPlus size={14} /> New Folder / Category
            </button>
          </div>
          
          <div className="flex items-center gap-2 overflow-x-auto pb-2 custom-scrollbar">
            <button
              onClick={() => setSelectedCategory('ALL')}
              className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-black whitespace-nowrap transition-all shadow-sm flex items-center gap-2 ${
                selectedCategory === 'ALL'
                  ? 'bg-indigo-500 text-white shadow-indigo-500/25'
                  : (isDark ? 'bg-[#1e243d] text-slate-300 hover:bg-[#2a3154]' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50')
              }`}
            >
              📁 All ({modules.length})
            </button>

            <button
              onClick={() => setSelectedCategory('PINNED')}
              className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-black whitespace-nowrap transition-all shadow-sm flex items-center gap-2 ${
                selectedCategory === 'PINNED'
                  ? 'bg-amber-500 text-white shadow-amber-500/25'
                  : (isDark ? 'bg-[#1e243d] text-amber-400 hover:bg-[#2a3154]' : 'bg-white border border-slate-200 text-amber-600 hover:bg-slate-50')
              }`}
            >
              ⭐ Pinned ({modules.filter(m => !!m.isPinned).length})
            </button>

            {allCategoryNames.map(cat => {
              const count = modules.filter(m => m.category === cat).length;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-black whitespace-nowrap transition-all shadow-sm flex items-center gap-2 ${
                    selectedCategory === cat
                      ? 'bg-purple-600 text-white shadow-purple-500/25'
                      : (isDark ? 'bg-[#1e243d] text-slate-300 hover:bg-[#2a3154]' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50')
                  }`}
                >
                  <Folder size={14} className="opacity-70" /> {cat} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Search & Filter Header */}
        <div className="flex flex-col md:flex-row gap-4 mb-8 items-center justify-between">
          <div className="flex-1 w-full max-w-md relative">
            <input 
              type="text" 
              placeholder="Search modules..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`w-full pl-10 pr-4 py-3 rounded-2xl border font-medium transition-colors ${isDark ? 'bg-[#1e243d] border-slate-700 text-white placeholder-slate-500 focus:border-indigo-500' : 'bg-white border-slate-200 text-slate-800 focus:border-indigo-400'}`}
            />
            <Layers className="absolute left-3 top-3.5 text-slate-400" size={20} />
          </div>
          <div className="flex gap-2 w-full md:w-auto flex-wrap items-center">
            {filteredModules.length > 0 && (
              <button
                onClick={handleSelectAllFiltered}
                className={`px-3.5 py-3 rounded-2xl border text-xs font-extrabold transition-all flex items-center gap-1.5 ${
                  selectedModuleIds.length > 0 && selectedModuleIds.length === filteredModules.length
                    ? 'bg-indigo-500 text-white border-indigo-500 shadow-md'
                    : (isDark ? 'bg-[#1e243d] border-slate-700 text-slate-300 hover:bg-[#2a3154]' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50')
                }`}
              >
                <CheckCircle size={14} /> {selectedModuleIds.length > 0 ? `Selected (${selectedModuleIds.length})` : 'Select All'}
              </button>
            )}
            <select 
              value={filterSubject} 
              onChange={e => setFilterSubject(e.target.value)}
              className={`px-4 py-3 rounded-2xl border font-bold ${isDark ? 'bg-[#1e243d] border-slate-700 text-white' : 'bg-white border-slate-200'}`}
            >
              <option value="">All Subjects</option>
              {uniqueSubjects.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <select 
              value={filterGrade} 
              onChange={e => setFilterGrade(e.target.value)}
              className={`px-4 py-3 rounded-2xl border font-bold ${isDark ? 'bg-[#1e243d] border-slate-700 text-white' : 'bg-white border-slate-200'}`}
            >
              <option value="">All Grades</option>
              {uniqueGrades.map(g => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
        </div>

        {loading ? (
          <CardGridSkeleton count={6} />
        ) : filteredModules.length === 0 ? (
          <div className="text-center py-20 animate-fade-in-up">
            <div className={`w-24 h-24 mx-auto rounded-full flex items-center justify-center mb-6 ${isDark ? 'bg-[#1e243d] text-indigo-400' : 'bg-indigo-50 text-indigo-500'}`}>
              <Layers size={48} />
            </div>
            <h3 className="text-2xl font-black mb-2">No modules found</h3>
            <p className="opacity-60 max-w-md mx-auto mb-6">
              {modules.length === 0 ? "You haven't generated any interactive modules yet. Use the Lesson Planner to create one." : "No modules match your current filters."}
            </p>
            {modules.length > 0 && (searchQuery || filterSubject || filterGrade) && (
              <button 
                onClick={() => { setSearchQuery(''); setFilterSubject(''); setFilterGrade(''); }}
                className="px-6 py-2 bg-indigo-500 hover:bg-indigo-600 text-white rounded-xl font-bold shadow-lg shadow-indigo-500/20 transition-colors"
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredModules.map(mod => {
              const isSelected = selectedModuleIds.includes(mod.id);
              const slideCount = mod.pages?.filter(p => p.type === 'slide').length || 0;
              const flashcardCount = mod.pages?.filter(p => p.type === 'flashcard').length || 0;
              const questionCount = mod.pages?.filter(p => p.type === 'mini_question').length || 0;

              const parts: string[] = [];
              if (mod.gradeLevel) parts.push(mod.gradeLevel);
              if (mod.subject && (!mod.gradeLevel || !mod.gradeLevel.toLowerCase().includes(mod.subject.toLowerCase()))) {
                parts.push(mod.subject);
              }
              const combinedBadge = parts.length > 0 ? parts.join(' • ') : (mod.category || 'General');

              return (
                <div 
                  key={mod.id} 
                  className={`p-6 rounded-3xl border flex flex-col group transition-all hover:shadow-xl relative ${
                    isSelected
                      ? 'bg-indigo-500/10 border-indigo-500 shadow-indigo-500/10'
                      : isDark ? 'bg-[#111422] border-[#2a3154] hover:border-indigo-500/50' : 'bg-white border-[#e1e7f0] hover:border-indigo-500/50'
                  }`}
                >
                  <div className="flex-1 mb-4">
                    {/* Card Top Row: Checkbox, Full Title & Actions */}
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <input 
                          type="checkbox"
                          id={`select-module-${mod.id}`}
                          aria-label={`Select ${mod.topic}`}
                          checked={isSelected}
                          onChange={() => handleToggleSelectModule(mod.id)}
                          className="w-4 h-4 rounded border border-slate-300 bg-white checked:bg-indigo-600 checked:border-indigo-600 text-indigo-600 focus:ring-2 focus:ring-indigo-500 focus:ring-offset-1 cursor-pointer shrink-0 mt-1 transition-all"
                        />
                        <h3 className={`text-lg font-black leading-snug line-clamp-2 ${theme.textBody}`}>{mod.topic}</h3>
                      </div>
                      
                      <div className="flex items-center gap-1 shrink-0 relative" data-kebab-menu>
                        <button
                          onClick={() => handleTogglePin(mod)}
                          className={`p-1.5 rounded-lg transition-all ${
                            mod.isPinned 
                              ? 'text-amber-500 bg-amber-50 hover:bg-amber-100 border border-amber-200' 
                              : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100'
                          }`}
                          title={mod.isPinned ? "Unpin Module" : "Pin Module to Top"}
                          aria-label={mod.isPinned ? "Unpin Module" : "Pin Module to Top"}
                        >
                          <Star size={16} className={mod.isPinned ? "fill-amber-500 text-amber-500" : ""} />
                        </button>
                        
                        {/* 3-dots Dropdown (Kebab Menu) */}
                        <div className="relative">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveMenuModuleId(activeMenuModuleId === mod.id ? null : mod.id);
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                            title="More actions"
                            aria-label="More actions"
                          >
                            <MoreVertical size={16} />
                          </button>

                          {activeMenuModuleId === mod.id && (
                            <div className="absolute right-0 top-full mt-1.5 w-48 bg-white border border-slate-200 rounded-xl shadow-xl py-1 z-30 animate-fade-in text-xs font-semibold text-slate-700 divide-y divide-slate-100">
                              <div className="py-1">
                                <button
                                  onClick={() => {
                                    setActiveMenuModuleId(null);
                                    setEditingModule(mod);
                                  }}
                                  className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center gap-2.5 transition-colors text-slate-700"
                                >
                                  <Edit3 size={14} className="text-slate-400" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  onClick={() => {
                                    setActiveMenuModuleId(null);
                                    handleDuplicateModule(mod);
                                  }}
                                  className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center gap-2.5 transition-colors text-slate-700"
                                >
                                  <Copy size={14} className="text-slate-400" />
                                  <span>Duplicate</span>
                                </button>
                                <button
                                  onClick={() => {
                                    setActiveMenuModuleId(null);
                                    setAnalyticsModule(mod);
                                  }}
                                  className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center gap-2.5 transition-colors text-slate-700"
                                >
                                  <Sparkles size={14} className="text-indigo-600" />
                                  <span>Analytics</span>
                                </button>
                              </div>

                              <div className="py-1">
                                <button
                                  onClick={() => {
                                    setActiveMenuModuleId(null);
                                    exportModuleToPDF(mod);
                                  }}
                                  className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center gap-2.5 transition-colors text-slate-700"
                                >
                                  <Download size={14} className="text-rose-500" />
                                  <span>Download PDF</span>
                                </button>
                                <button
                                  onClick={() => {
                                    setActiveMenuModuleId(null);
                                    exportModuleToPPTX(mod);
                                  }}
                                  className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center gap-2.5 transition-colors text-slate-700"
                                >
                                  <Download size={14} className="text-orange-500" />
                                  <span>Export PPT</span>
                                </button>
                              </div>

                              <div className="py-1">
                                <button
                                  onClick={() => {
                                    setActiveMenuModuleId(null);
                                    setCategorizingModule(mod);
                                  }}
                                  className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center gap-2.5 transition-colors text-slate-700"
                                >
                                  <Folder size={14} className="text-slate-400" />
                                  <span>Change Category</span>
                                </button>
                                <button
                                  onClick={() => {
                                    setActiveMenuModuleId(null);
                                    setModuleToDelete(mod);
                                  }}
                                  className="w-full px-3 py-2 text-left hover:bg-rose-50 text-rose-600 flex items-center gap-2.5 transition-colors"
                                >
                                  <Trash size={14} className="text-rose-500" />
                                  <span>Delete Module</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Deduplicated Metadata Tag */}
                    <div className="flex items-center gap-2 mb-3">
                      <span className="px-2.5 py-1 bg-slate-100 text-slate-700 text-xs font-medium rounded-lg">
                        {combinedBadge}
                      </span>
                    </div>

                    {/* Pages & Readable Formatted Date */}
                    <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
                      <span className="flex items-center gap-1.5 text-indigo-700 font-semibold">
                        <Layers size={14} /> {mod.pages?.length || 0} Pages
                      </span>
                      {mod.createdAt && (
                        <span className="flex items-center gap-1.5 text-slate-600">
                          <Clock size={14} /> {formatReadableDate(mod.createdAt)}
                        </span>
                      )}
                    </div>

                    {/* Page type breakdown badges with clear borders and high contrast */}
                    <div className="flex flex-wrap items-center gap-1.5 mt-3 text-[11px] font-bold">
                      {slideCount > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-900 border border-blue-200 flex items-center gap-1">
                          📊 {slideCount} Slides
                        </span>
                      )}
                      {flashcardCount > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-950 border border-amber-200 flex items-center gap-1">
                          🃏 {flashcardCount} Flashcards
                        </span>
                      )}
                      {questionCount > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-950 border border-emerald-200 flex items-center gap-1">
                          ❓ {questionCount} Questions
                        </span>
                      )}
                    </div>

                    {/* Subtle footer note for assigned classes */}
                    {mod.classIds && mod.classIds.length > 0 && (
                      <div className="mt-3 text-xs text-slate-500 font-normal truncate">
                        <span className="text-slate-400">Assigned to:</span>{' '}
                        <span className="text-slate-700 font-medium">
                          {mod.classIds.map(id => teacherClasses.find(c => c.id === id)?.name || 'Class').join(', ')}
                        </span>
                      </div>
                    )}
                  </div>
                  
                  {/* Card Bottom: Single Primary CTA 'Assign' and 'Open Preview' link */}
                  <div className="flex items-center justify-between gap-3 pt-4 border-t border-slate-100">
                    <button 
                      onClick={() => setViewingModule(mod)}
                      className="text-xs font-semibold text-slate-600 hover:text-indigo-600 flex items-center gap-1.5 transition-colors group/preview py-1"
                    >
                      <PlaySquare size={14} className="text-slate-400 group-hover/preview:text-indigo-600 transition-colors" />
                      <span>Open Preview</span>
                    </button>
                    <button 
                      onClick={() => setAssigningModule(mod)}
                      className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 active:scale-95"
                    >
                      <Send size={13} />
                      <span>Assign</span>
                    </button>
                  </div>
                </div>
              );
            })}
        </div>
        )}
      </div>

      {viewingModule && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4 sm:p-8 animate-fade-in">
          <div className={`w-full max-w-5xl h-full max-h-[90vh] rounded-3xl shadow-2xl border overflow-hidden flex flex-col ${isDark ? 'bg-[#0f172a] border-white/10' : 'bg-slate-50 border-slate-200'}`}>
            <div className={`p-4 border-b flex justify-between items-center shrink-0 ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
              <h3 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>{viewingModule.topic}</h3>
              <button 
                onClick={() => setViewingModule(null)}
                className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors ${isDark ? 'bg-white/10 hover:bg-white/20 text-white' : 'bg-slate-200 hover:bg-slate-300 text-slate-800'}`}
              >
                Close
              </button>
            </div>
            <div className="p-0 sm:p-0 flex-1 overflow-hidden">
              <ModuleViewer 
                module={viewingModule} 
                isDark={isDark} 
                theme={theme}
              />
            </div>
          </div>
        </div>
      )}

      {assigningModule && (
         <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 p-4 animate-fade-in">
            <div className={`w-full max-w-md p-6 rounded-3xl shadow-2xl border ${isDark ? 'bg-[#111422] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'}`}>
              <h3 className="text-xl font-bold mb-4">Assign "{assigningModule.topic}"</h3>
              <p className="mb-4 text-sm opacity-70">Select a class to assign this module to. Students in this class will see it in their portal.</p>
              
              <div className="flex gap-2 mb-4">
                 <button 
                   onClick={async () => {
                     const modRef = doc(db, 'interactive_modules', assigningModule.id);
                     const allClassIds = teacherClasses.map(c => c.id);
                     await updateDoc(modRef, { classIds: allClassIds });
                     const updatedModule = { ...assigningModule, classIds: allClassIds };
                     setModules(modules.map(m => m.id === assigningModule.id ? updatedModule : m));
                     setAssigningModule(updatedModule);
                     setToast({ message: 'Assigned to all classes', type: 'success' });
                   }}
                   className="flex-1 py-2 bg-indigo-100 hover:bg-indigo-200 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-400 dark:hover:bg-indigo-500/30 rounded-xl text-sm font-bold transition-colors"
                 >
                   Select All
                 </button>
                 <button 
                   onClick={async () => {
                     const modRef = doc(db, 'interactive_modules', assigningModule.id);
                     await updateDoc(modRef, { classIds: [] });
                     const updatedModule = { ...assigningModule, classIds: [] };
                     setModules(modules.map(m => m.id === assigningModule.id ? updatedModule : m));
                     setAssigningModule(updatedModule);
                     setToast({ message: 'Unassigned from all classes', type: 'success' });
                   }}
                   className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 rounded-xl text-sm font-bold transition-colors"
                 >
                   Unselect All
                 </button>
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto mb-6">
                 {teacherClasses.map(cls => (
                   <button 
                     key={cls.id}
                     onClick={() => handleAssignToClass(cls.id)}
                     className={`w-full p-4 rounded-xl text-left border font-bold flex justify-between items-center transition-colors ${isDark ? 'border-slate-800 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-50'}`}
                   >
                     {cls.name}
                     {assigningModule.classIds?.includes(cls.id) && <span className="text-xs bg-green-500/10 text-green-500 px-2 py-1 rounded">Assigned</span>}
                   </button>
                 ))}
                 {teacherClasses.length === 0 && <p className="text-sm italic opacity-50">No classes found. Create one first.</p>}
              </div>

              <div className="flex justify-end">
                 <button onClick={() => setAssigningModule(null)} className="px-6 py-2 rounded-xl font-bold bg-indigo-500 hover:bg-indigo-600 text-white transition-colors">Done</button>
              </div>
            </div>
         </div>
      )}
      {editingModule && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4 sm:p-8 animate-fade-in">
          <div className={`w-full max-w-5xl h-full max-h-[90vh] rounded-3xl shadow-2xl border overflow-hidden flex flex-col ${isDark ? 'bg-[#0f172a] border-white/10' : 'bg-slate-50 border-slate-200'}`}>
             <ModuleEditor 
                initialModule={editingModule}
                topic={editingModule.topic}
                theme={theme}
                isDark={isDark}
                onSave={async (updatedModule) => {
                  try {
                    if (!updatedModule.id) {
                      const newId = await saveInteractiveModule(updatedModule);
                      const newMod = { ...updatedModule, id: newId };
                      setModules(prev => [newMod, ...prev]);
                    } else {
                      await updateDoc(doc(db, 'interactive_modules', updatedModule.id), {
                        topic: updatedModule.topic,
                        pages: updatedModule.pages,
                        subject: updatedModule.subject || null,
                        gradeLevel: updatedModule.gradeLevel || null
                      });
                      setModules(prev => prev.map(m => m.id === updatedModule.id ? updatedModule : m));
                    }
                    setEditingModule(null);
                  } catch (e) {
                    console.error("Failed to save module:", e);
                  }
                }}
                onCancel={() => setEditingModule(null)}
             />
          </div>
        </div>
      )}

      {analyticsModule && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4 sm:p-8 animate-fade-in">
          <div className={`w-full max-w-5xl max-h-[90vh] overflow-y-auto rounded-3xl shadow-2xl border ${isDark ? 'bg-[#0f172a] border-white/10' : 'bg-slate-50 border-slate-200'}`}>
            <ModuleAnalyticsDashboard 
              module={analyticsModule}
              isDark={isDark}
              onClose={() => setAnalyticsModule(null)}
            />
          </div>
        </div>
      )}

      {/* Categorize Module Modal */}
      {categorizingModule && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 p-4 animate-fade-in">
          <div className={`w-full max-w-md rounded-3xl p-6 ${isDark ? 'bg-[#0f172a] text-white border border-slate-800' : 'bg-white text-slate-800 border border-slate-200'} shadow-2xl animate-fade-in-up`}>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-black flex items-center gap-2">
                <Tag size={18} className="text-indigo-500" /> Assign Category / Folder
              </h3>
              <button onClick={() => setCategorizingModule(null)} className="opacity-50 hover:opacity-100 transition-opacity">
                <X size={20} />
              </button>
            </div>

            <p className="text-xs opacity-70 mb-4">
              Organize "<span className="font-bold">{categorizingModule.topic}</span>" into a folder or collection:
            </p>

            <div className="space-y-2 mb-6 max-h-60 overflow-y-auto custom-scrollbar">
              {allCategoryNames.map(cat => (
                <button
                  key={cat}
                  onClick={() => handleAssignCategory(categorizingModule, cat)}
                  className={`w-full p-3 rounded-2xl border text-left font-bold text-sm transition-all flex items-center justify-between ${
                    categorizingModule.category === cat
                      ? 'bg-indigo-500/20 border-indigo-500 text-indigo-400'
                      : (isDark ? 'bg-[#1e243d] border-slate-700 hover:border-indigo-400' : 'bg-slate-50 border-slate-200 hover:border-indigo-400')
                  }`}
                >
                  <span className="flex items-center gap-2"><Folder size={16} /> {cat}</span>
                  {categorizingModule.category === cat && <Check size={16} className="text-indigo-400" />}
                </button>
              ))}
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex gap-2">
              <input
                type="text"
                placeholder="Or create new category..."
                value={newCategoryInput}
                onChange={(e) => setNewCategoryInput(e.target.value)}
                className={`flex-1 p-2.5 rounded-xl border text-xs font-medium ${isDark ? 'bg-[#1e243d] border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'}`}
              />
              <button
                onClick={() => {
                  if (newCategoryInput.trim()) {
                    handleAssignCategory(categorizingModule, newCategoryInput.trim());
                    setNewCategoryInput('');
                  }
                }}
                disabled={!newCategoryInput.trim()}
                className="px-4 py-2.5 bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-md"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Category Modal */}
      {showAddCategoryModal && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 p-4 animate-fade-in">
          <div className={`w-full max-w-sm rounded-3xl p-6 ${isDark ? 'bg-[#0f172a] text-white border border-slate-800' : 'bg-white text-slate-800 border border-slate-200'} shadow-2xl animate-fade-in-up`}>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-black flex items-center gap-2">
                <FolderPlus size={18} className="text-indigo-500" /> New Folder / Category
              </h3>
              <button onClick={() => setShowAddCategoryModal(false)} className="opacity-50 hover:opacity-100 transition-opacity">
                <X size={20} />
              </button>
            </div>

            <input
              type="text"
              placeholder="e.g. Science Units, Term 1 Review..."
              value={newCategoryInput}
              onChange={(e) => setNewCategoryInput(e.target.value)}
              className={`w-full p-3 rounded-xl border font-bold text-sm mb-4 ${isDark ? 'bg-[#1e243d] border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'}`}
            />

            <div className="flex gap-2 justify-end">
              <button onClick={() => setShowAddCategoryModal(false)} className="px-4 py-2 rounded-xl text-xs font-bold opacity-70">Cancel</button>
              <button onClick={handleCreateCategory} disabled={!newCategoryInput.trim()} className="px-5 py-2 bg-indigo-500 hover:bg-indigo-600 text-white font-bold text-xs rounded-xl shadow-md">Create</button>
            </div>
          </div>
        </div>
      )}

      {/* Batch Categorize Modal */}
      {showBatchCategorizeModal && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 p-4 animate-fade-in">
          <div className={`w-full max-w-md rounded-3xl p-6 ${isDark ? 'bg-[#0f172a] text-white border border-slate-800' : 'bg-white text-slate-800 border border-slate-200'} shadow-2xl animate-fade-in-up`}>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-black flex items-center gap-2">
                <Folder size={18} className="text-indigo-500" /> Move {selectedModuleIds.length} Modules to Folder
              </h3>
              <button onClick={() => setShowBatchCategorizeModal(false)} className="opacity-50 hover:opacity-100 transition-opacity">
                <X size={20} />
              </button>
            </div>

            <p className="text-xs opacity-70 mb-4">
              Select a target category/folder for the selected modules:
            </p>

            <div className="space-y-2 mb-6 max-h-60 overflow-y-auto custom-scrollbar">
              {allCategoryNames.map(cat => (
                <button
                  key={cat}
                  onClick={() => handleBatchAssignCategory(cat)}
                  className={`w-full p-3 rounded-2xl border text-left font-bold text-sm transition-all flex items-center justify-between ${isDark ? 'bg-[#1e243d] border-slate-700 hover:border-indigo-400 text-white' : 'bg-slate-50 border-slate-200 hover:border-indigo-400 text-slate-800'}`}
                >
                  <span className="flex items-center gap-2"><Folder size={16} /> {cat}</span>
                  <ChevronRight size={16} className="opacity-50" />
                </button>
              ))}
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex gap-2">
              <input
                type="text"
                placeholder="Or create & move to new folder..."
                value={newCategoryInput}
                onChange={(e) => setNewCategoryInput(e.target.value)}
                className={`flex-1 p-2.5 rounded-xl border text-xs font-medium ${isDark ? 'bg-[#1e243d] border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'}`}
              />
              <button
                onClick={() => {
                  if (newCategoryInput.trim()) {
                    handleBatchAssignCategory(newCategoryInput.trim());
                    setNewCategoryInput('');
                  }
                }}
                disabled={!newCategoryInput.trim()}
                className="px-4 py-2.5 bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-md"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Batch Action Toolbar */}
      {selectedModuleIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-900/95 text-white border border-indigo-500/40 p-4 rounded-2xl shadow-2xl backdrop-blur-xl flex items-center gap-4 animate-fade-in-up">
          <span className="font-bold text-sm text-indigo-300">
            {selectedModuleIds.length} Selected
          </span>
          <div className="h-4 w-px bg-white/20" />
          <button
            onClick={() => setShowBatchCategorizeModal(true)}
            className="px-4 py-2 bg-indigo-500 hover:bg-indigo-600 text-white rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all shadow-md active:scale-95"
          >
            <Folder size={14} /> Move to Folder
          </button>
          <button
            onClick={handleBatchDelete}
            className="px-4 py-2 bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/30 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all active:scale-95"
          >
            <Trash size={14} /> Delete Selected
          </button>
          <button
            onClick={() => setSelectedModuleIds([])}
            className="p-1.5 rounded-lg opacity-60 hover:opacity-100 transition-opacity"
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
};
