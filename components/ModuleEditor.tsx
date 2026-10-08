import React, { useState } from 'react';
import { InteractiveModule, ModulePage, ModulePageType } from '../types';
import { ThemeColors } from '../themes';
import { Plus, Trash, GripVertical, Check, X, MoveUp, MoveDown, MonitorPlay, Save, ImagePlus, Loader2 } from 'lucide-react';
import { storage } from '../services/firebase';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { useToast } from './GlobalToastContext';

interface ModuleEditorProps {
  initialModule: InteractiveModule | null;
  topic: string;
  theme: ThemeColors;
  isDark: boolean;
  onSave: (module: InteractiveModule) => Promise<void>;
  onCancel: () => void;
}

export const ModuleEditor: React.FC<ModuleEditorProps> = ({ initialModule, topic, theme, isDark, onSave, onCancel }) => {
  const { showError } = useToast();
  const [pages, setPages] = useState<ModulePage[]>(
    (initialModule?.pages || []).map((p, index) => ({
      ...p,
      id: p.id ? `${p.id}_${index}` : `${Date.now()}_${Math.random().toString(36).substr(2, 9)}_${index}`
    }))
  );
  const [uploadingImage, setUploadingImage] = useState<string | null>(null);
  const [topicState, setTopicState] = useState(initialModule?.topic || topic || '');
  const [subject, setSubject] = useState(initialModule?.subject || '');
  const [gradeLevel, setGradeLevel] = useState(initialModule?.gradeLevel || '');
  const [category, setCategory] = useState(initialModule?.category || 'General');

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, pageId: string) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingImage(pageId);
    try {
      const storageRef = ref(storage, `module_images/${Date.now()}_${file.name}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      updatePage(pageId, { imageUrl: url });
    } catch (error) {
      console.error("Error uploading image:", error);
      showError("Failed to upload image.");
    } finally {
      setUploadingImage(null);
    }
  };

  const addPage = (type: ModulePageType) => {
    const newPage: ModulePage = { id: `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`, type };
    if (type === 'slide') {
      newPage.title = 'New Slide';
      newPage.content = ['Point 1', 'Point 2'];
    } else if (type === 'flashcard') {
      newPage.front = 'Question';
      newPage.back = 'Answer';
    } else if (type === 'mini_question') {
      newPage.question = 'What is...?';
      newPage.options = ['A', 'B', 'C', 'D'];
      newPage.correctAnswer = 'A';
    } else if (type === 'video') {
      newPage.videoUrl = 'https://youtube.com/watch?v=...';
    }
    setPages([...pages, newPage]);
  };

  const updatePage = (id: string, updates: Partial<ModulePage>) => {
    setPages(pages.map(p => p.id === id ? { ...p, ...updates } : p));
  };

  const removePage = (id: string) => {
    setPages(pages.filter(p => p.id !== id));
  };

  const movePage = (index: number, direction: 'up' | 'down') => {
    if (direction === 'up' && index > 0) {
      const newPages = [...pages];
      [newPages[index - 1], newPages[index]] = [newPages[index], newPages[index - 1]];
      setPages(newPages);
    } else if (direction === 'down' && index < pages.length - 1) {
      const newPages = [...pages];
      [newPages[index + 1], newPages[index]] = [newPages[index], newPages[index + 1]];
      setPages(newPages);
    }
  };

  const handleSave = async () => {
    if (pages.length === 0) {
      showError("Please add at least one page to the module.");
      return;
    }

    for (let i = 0; i < pages.length; i++) {
      const p = pages[i];
      if (p.type === 'slide') {
        if (!p.title || p.title.trim() === '') {
          showError(`Slide ${i + 1} is missing a title.`);
          return;
        }
      } else if (p.type === 'flashcard') {
        if (!p.front || !p.back || p.front.trim() === '' || p.back.trim() === '') {
          showError(`Flashcard ${i + 1} is missing a front or back text.`);
          return;
        }
      } else if (p.type === 'mini_question') {
        if (!p.question || p.question.trim() === '') {
          showError(`Question ${i + 1} is missing the question text.`);
          return;
        }
        if (!p.options || p.options.length < 2) {
          showError(`Question ${i + 1} must have at least 2 options.`);
          return;
        }
        if (!p.correctAnswer || !p.options.map(o => o.trim()).includes(p.correctAnswer.trim())) {
          showError(`Question ${i + 1} has an invalid correct answer. It must exactly match one of the options.`);
          return;
        }
      } else if (p.type === 'video') {
        if (!p.videoUrl || p.videoUrl.trim() === '') {
          showError(`Video ${i + 1} is missing a URL.`);
          return;
        }
      }
    }

    const mod: InteractiveModule = {
      ...(initialModule || {}),
      id: initialModule?.id || '',
      teacherId: initialModule?.teacherId || '',
      topic: topicState || 'Untitled Module',
      subject: subject,
      gradeLevel: gradeLevel,
      category: category,
      createdAt: initialModule?.createdAt || Date.now(),
      pages: pages.map(p => {
        if (p.type === 'mini_question') {
          return { 
            ...p, 
            correctAnswer: p.correctAnswer?.trim(),
            options: p.options?.map(o => o.trim())
          };
        }
        return p;
      })
    };
    await onSave(mod);
  };

  return (
    <div className={`p-6 rounded-3xl flex flex-col h-full ${isDark ? 'bg-[#080a10] text-white' : 'bg-white text-[#0f172a]'}`}>
      <div className="flex justify-between items-center mb-6 shrink-0">
        <h2 className="text-2xl font-black">Edit Interactive Module</h2>
        <div className="flex gap-2">
          <button onClick={onCancel} className="px-4 py-2 rounded-xl font-bold opacity-70 hover:bg-slate-200 dark:hover:bg-slate-800 transition">Cancel</button>
          <button onClick={handleSave} className="px-6 py-2 rounded-xl font-bold bg-indigo-500 text-white shadow-lg hover:bg-indigo-600 transition flex items-center gap-2">
            <Save size={16} /> Save Module
          </button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-4 mb-6 shrink-0">
        <div className="flex-[2]">
          <label className="block text-sm font-bold mb-2 opacity-70">Module Topic / Title</label>
          <input 
            type="text" 
            value={topicState} 
            onChange={e => setTopicState(e.target.value)}
            className={`w-full p-3 rounded-xl font-bold text-lg border outline-none ${isDark ? 'bg-[#1e243d] text-white border-slate-700 focus:border-indigo-500' : 'bg-white border-slate-200 focus:border-indigo-400'}`} 
            placeholder="e.g. Synonyms and Antonyms"
          />
        </div>
        <div className="flex-1">
          <label className="block text-sm font-bold mb-2 opacity-70">Category / Folder</label>
          <input 
            type="text" 
            value={category} 
            onChange={e => setCategory(e.target.value)}
            className={`w-full p-3 rounded-xl font-medium border outline-none ${isDark ? 'bg-[#1e243d] text-white border-slate-700 focus:border-indigo-500' : 'bg-white border-slate-200 focus:border-indigo-400'}`} 
            placeholder="e.g. Science Units"
          />
        </div>
        <div className="flex-1">
          <label className="block text-sm font-bold mb-2 opacity-70">Subject (optional)</label>
          <input 
            type="text" 
            value={subject} 
            onChange={e => setSubject(e.target.value)}
            className={`w-full p-3 rounded-xl font-medium border outline-none ${isDark ? 'bg-[#1e243d] text-white border-slate-700 focus:border-indigo-500' : 'bg-white border-slate-200 focus:border-indigo-400'}`} 
            placeholder="e.g. Science"
          />
        </div>
        <div className="flex-1">
          <label className="block text-sm font-bold mb-2 opacity-70">Grade (optional)</label>
          <input 
            type="text" 
            value={gradeLevel} 
            onChange={e => setGradeLevel(e.target.value)}
            className={`w-full p-3 rounded-xl font-medium border outline-none ${isDark ? 'bg-[#1e243d] text-white border-slate-700 focus:border-indigo-500' : 'bg-white border-slate-200 focus:border-indigo-400'}`} 
            placeholder="e.g. Grade 4"
          />
        </div>
      </div>

      <div className="space-y-4 mb-8 overflow-y-auto pr-2 pb-20">
        {pages.map((page, index) => (
          <div key={page.id} className={`p-4 rounded-2xl border flex gap-4 ${isDark ? 'bg-[#111422] border-[#1e243d]' : 'bg-[#f6f8fc] border-slate-200'}`}>
            <div className="flex flex-col gap-2 opacity-50 items-center justify-center">
              <button onClick={() => movePage(index, 'up')} disabled={index === 0} className="hover:opacity-100 disabled:opacity-20"><MoveUp size={16}/></button>
              <GripVertical size={20} />
              <button onClick={() => movePage(index, 'down')} disabled={index === pages.length - 1} className="hover:opacity-100 disabled:opacity-20"><MoveDown size={16}/></button>
            </div>
            
            <div className="flex-1 space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold uppercase tracking-widest text-indigo-500">{page.type}</span>
                <button onClick={() => removePage(page.id)} className="text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 p-2 rounded-lg transition">
                  <Trash size={16} />
                </button>
              </div>

              {page.type === 'slide' && (
                <>
                  <input 
                    type="text" 
                    value={page.title || ''} 
                    onChange={e => updatePage(page.id, { title: e.target.value })}
                    className={`w-full p-2 rounded-lg font-bold ${isDark ? 'bg-[#1e243d] text-white' : 'bg-white border'}`} 
                    placeholder="Slide Title"
                  />
                  <textarea 
                    value={page.content?.join('\n') || ''} 
                    onChange={e => updatePage(page.id, { content: e.target.value.split('\n') })}
                    className={`w-full p-2 rounded-lg text-sm ${isDark ? 'bg-[#1e243d] text-white' : 'bg-white border'}`} 
                    placeholder="Slide Content (one point per line)"
                    rows={3}
                  />
                </>
              )}

              {page.type === 'flashcard' && (
                <>
                  <input 
                    type="text" 
                    value={page.front || ''} 
                    onChange={e => updatePage(page.id, { front: e.target.value })}
                    className={`w-full p-2 rounded-lg font-bold ${isDark ? 'bg-[#1e243d] text-white' : 'bg-white border'}`} 
                    placeholder="Front (Question/Term)"
                  />
                  <input 
                    type="text" 
                    value={page.back || ''} 
                    onChange={e => updatePage(page.id, { back: e.target.value })}
                    className={`w-full p-2 rounded-lg ${isDark ? 'bg-[#1e243d] text-white' : 'bg-white border'}`} 
                    placeholder="Back (Answer/Definition)"
                  />
                </>
              )}

              {page.type === 'mini_question' && (
                <>
                  <input 
                    type="text" 
                    value={page.question || ''} 
                    onChange={e => updatePage(page.id, { question: e.target.value })}
                    className={`w-full p-2 rounded-lg font-bold ${isDark ? 'bg-[#1e243d] text-white' : 'bg-white border'}`} 
                    placeholder="Question"
                  />
                  <textarea 
                    value={page.options?.join('\n') || ''} 
                    onChange={e => updatePage(page.id, { options: e.target.value.split('\n') })}
                    className={`w-full p-2 rounded-lg text-sm ${isDark ? 'bg-[#1e243d] text-white' : 'bg-white border'}`} 
                    placeholder="Options (one per line)"
                    rows={4}
                  />
                  <select
                    value={page.correctAnswer || ''}
                    onChange={e => updatePage(page.id, { correctAnswer: e.target.value })}
                    className={`w-full p-2 rounded-lg text-sm text-green-600 font-bold appearance-none ${isDark ? 'bg-[#1e243d]' : 'bg-green-50 border border-green-200'}`}
                  >
                    <option value="" disabled>Select Correct Answer</option>
                    {page.options?.map((opt, i) => (
                      <option key={i} value={opt}>{opt}</option>
                    ))}
                  </select>
                </>
              )}

              {page.type === 'video' && (
                <div className="text-sm opacity-70 italic mb-2">Use the media inputs below to add your video link.</div>
              )}

              <div className={`mt-4 pt-4 border-t ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                <p className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-3">Media (Optional)</p>
                <div className="flex flex-col gap-3">
                  <div className="flex gap-2 items-center">
                    <input 
                      type="text" 
                      value={page.imageUrl || ''} 
                      onChange={e => updatePage(page.id, { imageUrl: e.target.value })}
                      className={`flex-1 p-2 rounded-lg text-sm ${isDark ? 'bg-[#1e243d] text-white' : 'bg-white border'}`} 
                      placeholder="Image URL (optional)"
                    />
                    <label className={`cursor-pointer flex items-center justify-center p-2 rounded-lg ${isDark ? 'bg-[#1e243d] hover:bg-[#2a3154]' : 'bg-slate-100 hover:bg-slate-200'} transition-colors`}>
                      <input 
                        type="file" 
                        accept="image/*" 
                        className="hidden" 
                        onChange={(e) => handleImageUpload(e, page.id)}
                        disabled={uploadingImage === page.id}
                      />
                      {uploadingImage === page.id ? <Loader2 size={20} className="animate-spin text-indigo-500" /> : <ImagePlus size={20} className="text-slate-500" />}
                    </label>
                  </div>
                  <input 
                    type="text" 
                    value={page.videoUrl || ''} 
                    onChange={e => updatePage(page.id, { videoUrl: e.target.value })}
                    className={`w-full p-2 rounded-lg text-sm ${isDark ? 'bg-[#1e243d] text-white' : 'bg-white border'}`} 
                    placeholder="YouTube Video URL (optional)"
                  />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="flex gap-2 justify-center">
        <button onClick={() => addPage('slide')} className="flex items-center gap-1 px-3 py-2 rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-100 text-sm font-bold dark:bg-indigo-500/10"><Plus size={14} /> Slide</button>
        <button onClick={() => addPage('flashcard')} className="flex items-center gap-1 px-3 py-2 rounded-lg bg-pink-50 text-pink-600 hover:bg-pink-100 text-sm font-bold dark:bg-pink-500/10"><Plus size={14} /> Flashcard</button>
        <button onClick={() => addPage('mini_question')} className="flex items-center gap-1 px-3 py-2 rounded-lg bg-amber-50 text-amber-600 hover:bg-amber-100 text-sm font-bold dark:bg-amber-500/10"><Plus size={14} /> Question</button>
        <button onClick={() => addPage('video')} className="flex items-center gap-1 px-3 py-2 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 text-sm font-bold dark:bg-red-500/10"><Plus size={14} /> Video</button>
      </div>
    </div>
  );
};
