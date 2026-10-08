import React, { useState } from 'react';
import { QuizQuestion } from '../types';
import { ThemeColors } from '../themes';
import { CheckCircle, Edit, Trash2, Plus, Save, X, ImageIcon, Layers, ArrowUp, ArrowDown } from 'lucide-react';
import { ref, uploadBytesResumable, getDownloadURL, deleteObject } from 'firebase/storage';
import { storage } from '../services/firebase';
import { useDialog } from './GlobalDialogContext';
import { useToast } from './GlobalToastContext';

interface QuizEditorProps {
  quiz: QuizQuestion[];
  onQuizUpdate: (newQuiz: QuizQuestion[]) => void | Promise<void>;
  theme: ThemeColors;
  isDark: boolean;
  onBulkImportClick?: () => void;
  externalEditingIndex?: number | null;
}

export const QuizEditor: React.FC<QuizEditorProps> = ({ quiz, onQuizUpdate, theme, isDark, onBulkImportClick, externalEditingIndex }) => {
  const { confirm } = useDialog();
  const { showError } = useToast();
  const [editingQuestionIndex, setEditingQuestionIndex] = useState<number | null>(null);
  const [editedQuestion, setEditedQuestion] = useState<QuizQuestion | null>(null);
  const [isAddingQuestion, setIsAddingQuestion] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [originalImageUrl, setOriginalImageUrl] = useState<string | undefined>(undefined);

  React.useEffect(() => {
    if (externalEditingIndex !== undefined && externalEditingIndex !== null && externalEditingIndex >= 0) {
      if (quiz && quiz[externalEditingIndex]) {
        setEditingQuestionIndex(externalEditingIndex);
        setEditedQuestion(JSON.parse(JSON.stringify(quiz[externalEditingIndex])));
        setOriginalImageUrl(quiz[externalEditingIndex].imageUrl || undefined);
        setIsAddingQuestion(false);
      }
    }
  }, [externalEditingIndex, quiz]);

  const handleEditQuestion = (index: number) => {
    if (!quiz) return;
    setEditingQuestionIndex(index);
    setEditedQuestion(JSON.parse(JSON.stringify(quiz[index])));
    setOriginalImageUrl(quiz[index].imageUrl || undefined);
    setIsAddingQuestion(false);
  };

  const handleAddQuestionClick = () => {
    setEditingQuestionIndex(null);
    setEditedQuestion({
      question: '',
      options: ['', '', '', ''],
      correctAnswer: ''
    });
    setOriginalImageUrl(undefined);
    setIsAddingQuestion(true);
  };

  const handleSaveQuestion = async () => {
    if (!quiz || !editedQuestion || !onQuizUpdate) return;

    if (!editedQuestion.question.trim()) {
      showError('Question text cannot be empty.');
      return;
    }
    if (editedQuestion.options.some(opt => !opt.trim())) {
      showError('All options must contain text.');
      return;
    }
    const uniqueOptions = new Set(editedQuestion.options.map(opt => opt.trim()));
    if (uniqueOptions.size !== editedQuestion.options.length) {
      showError('All options must be unique.');
      return;
    }
    if (!editedQuestion.correctAnswer) {
      showError('Please select a correct answer.');
      return;
    }
    if (!editedQuestion.options.includes(editedQuestion.correctAnswer)) {
      showError('The correct answer must be one of the given options.');
      return;
    }

    setIsSaving(true);
    try {
      const newQuiz = [...quiz];
      
      if (originalImageUrl && originalImageUrl !== editedQuestion.imageUrl && originalImageUrl.startsWith('http')) {
        try { await deleteObject(ref(storage, originalImageUrl)); } catch(e) { console.error(e); }
      }

      if (editingQuestionIndex !== null) {
        newQuiz[editingQuestionIndex] = editedQuestion;
      } else if (isAddingQuestion) {
        newQuiz.push(editedQuestion);
      }
      
      await onQuizUpdate(newQuiz);
      
      setEditingQuestionIndex(null);
      setIsAddingQuestion(false);
      setEditedQuestion(null);
      setOriginalImageUrl(undefined);
    } catch (e) {
      console.error('Failed to save question', e);
      showError('Failed to save the question. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelQuestion = async () => {
    if (editedQuestion?.imageUrl && editedQuestion.imageUrl !== originalImageUrl && editedQuestion.imageUrl.startsWith('http')) {
      try { await deleteObject(ref(storage, editedQuestion.imageUrl)); } catch(e) { console.error(e); }
    }
    setEditingQuestionIndex(null);
    setIsAddingQuestion(false);
    setEditedQuestion(null);
    setOriginalImageUrl(undefined);
  };

  const handleDeleteQuestion = async (index: number) => {
    if (!quiz || !onQuizUpdate) return;
    const isConfirmed = await confirm('Are you sure you want to delete this question?');
    if (isConfirmed) {
      const q = quiz[index];
      if (q.imageUrl && q.imageUrl.startsWith('http')) {
        try { await deleteObject(ref(storage, q.imageUrl)); } catch(e) { console.error(e); }
      }
      const newQuiz = quiz.filter((_, i) => i !== index);
      onQuizUpdate(newQuiz);
    }
  };

  const handleMoveUp = async (index: number) => {
    if (!quiz || !onQuizUpdate || index === 0) return;
    const newQuiz = [...quiz];
    const temp = newQuiz[index - 1];
    newQuiz[index - 1] = newQuiz[index];
    newQuiz[index] = temp;
    await onQuizUpdate(newQuiz);
  };

  const handleMoveDown = async (index: number) => {
    if (!quiz || !onQuizUpdate || index === quiz.length - 1) return;
    const newQuiz = [...quiz];
    const temp = newQuiz[index + 1];
    newQuiz[index + 1] = newQuiz[index];
    newQuiz[index] = temp;
    await onQuizUpdate(newQuiz);
  };

  return (
    <div className="space-y-6" role="list" aria-label="Quiz questions">
        {quiz.map((q, idx) => (
            <div 
                key={idx} 
                id={`quiz-question-${idx}`}
                role="listitem"
                className={`p-6 rounded-2xl border transition-all relative group ${
                    idx % 2 === 0 
                    ? (isDark ? 'bg-[#111422] border-[#2a3154] shadow-md' : 'bg-white border-[#e1e7f0] shadow-md')
                    : (isDark ? 'bg-[#111422]/50 border-[#1e243d]' : 'bg-[#f6f8fc] border-[#e1e7f0]')
                }`}
            >
              {editingQuestionIndex === idx && editedQuestion ? (
                <div className="space-y-4">
                  <div className="flex justify-between items-center mb-4">
                    <h4 className={`font-bold ${theme.textBody}`}>Edit Question {idx + 1}</h4>
                    <div className="flex gap-2">
                      <button onClick={handleSaveQuestion} disabled={isUploadingImage || isSaving} className={`flex items-center gap-1 text-white px-3 py-1.5 rounded-lg text-sm font-bold ${isUploadingImage || isSaving ? 'bg-slate-400 cursor-not-allowed' : 'bg-emerald-500 hover:bg-emerald-600'}`} title="Save">
                        <Save size={16}/> {isSaving ? 'Saving...' : 'Save'}
                      </button>
                      <button onClick={handleCancelQuestion} disabled={isUploadingImage || isSaving} className={`flex items-center gap-1 text-white px-3 py-1.5 rounded-lg text-sm font-bold ${isUploadingImage || isSaving ? 'bg-slate-400 cursor-not-allowed' : 'bg-slate-500 hover:bg-slate-600'}`} title="Cancel">
                        <X size={16}/> Cancel
                      </button>
                    </div>
                  </div>
                  <input 
                    type="text"
                    value={editedQuestion.question}
                    onChange={(e) => setEditedQuestion({...editedQuestion, question: e.target.value})}
                    className={`w-full p-3 rounded-xl border ${isDark ? 'bg-[#080a10] border-[#2a3154] text-white' : 'bg-white border-[#e1e7f0] text-black'}`}
                    placeholder="Question text..."
                  />
                  <div className="flex items-center gap-4 mt-2 mb-2">
                    <label className={`flex items-center gap-2 text-sm font-medium ${isUploadingImage ? 'text-slate-400 cursor-not-allowed' : 'text-indigo-500 hover:text-indigo-600 cursor-pointer'}`}>
                      <ImageIcon size={16} />
                      <span>{isUploadingImage ? 'Uploading Image...' : (editedQuestion.imageUrl ? 'Change Image' : 'Add Image')}</span>
                      <input 
                        type="file" 
                        accept="image/*" 
                        className="hidden" 
                        disabled={isUploadingImage}
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (file && editedQuestion) {
                              if (editedQuestion.imageUrl && editedQuestion.imageUrl !== originalImageUrl && editedQuestion.imageUrl.startsWith('http')) {
                                  try { await deleteObject(ref(storage, editedQuestion.imageUrl)); } catch(e) {}
                              }
                              setIsUploadingImage(true);
                              try {
                                  const fileRef = ref(storage, `quiz_images/${Date.now()}_${file.name}`);
                                  const uploadTask = uploadBytesResumable(fileRef, file);
                                  uploadTask.on('state_changed', 
                                      () => {}, 
                                      (error) => {
                                          console.error("Upload failed", error);
                                          setIsUploadingImage(false);
                                      }, 
                                      async () => {
                                          const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
                                          setEditedQuestion({ ...editedQuestion, imageUrl: downloadURL });
                                          setIsUploadingImage(false);
                                      }
                                  );
                              } catch (err) {
                                  console.error("Upload Error", err);
                                  setIsUploadingImage(false);
                              }
                          }
                        }} 
                      />
                    </label>
                    {editedQuestion.imageUrl && (
                      <button 
                        onClick={async () => {
                          if (editedQuestion.imageUrl && editedQuestion.imageUrl !== originalImageUrl && editedQuestion.imageUrl.startsWith('http')) {
                              try { await deleteObject(ref(storage, editedQuestion.imageUrl)); } catch(e) {}
                          }
                          setEditedQuestion({ ...editedQuestion, imageUrl: undefined });
                        }}
                        disabled={isUploadingImage}
                        className={`text-sm font-medium ${isUploadingImage ? 'text-slate-400 cursor-not-allowed' : 'text-red-500 hover:text-red-600'}`}
                      >
                        Remove Image
                      </button>
                    )}
                  </div>
                  {editedQuestion.imageUrl && (
                    <div className="mb-4">
                      <img src={editedQuestion.imageUrl} alt="Question preview" className="max-h-32 rounded-lg border border-slate-200" />
                    </div>
                  )}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {editedQuestion.options.map((opt, oIdx) => (
                      <div key={oIdx} className="flex gap-2 items-center">
                        <input 
                          type="radio" 
                          name={`correct-${idx}`} 
                          checked={editedQuestion.correctAnswer === opt && opt !== ''}
                          onChange={() => setEditedQuestion({...editedQuestion, correctAnswer: opt})}
                          className="w-5 h-5 flex-shrink-0 accent-emerald-500"
                        />
                        <div className={`flex flex-1 items-center rounded-lg border ${isDark ? 'bg-[#080a10] border-[#2a3154]' : 'bg-white border-[#e1e7f0]'} focus-within:ring-2 focus-within:ring-emerald-500`}>
                          <input 
                            type="text"
                            value={opt}
                            onChange={(e) => {
                              const newOpts = [...editedQuestion.options];
                              const oldOpt = newOpts[oIdx];
                              newOpts[oIdx] = e.target.value;
                              setEditedQuestion({
                                ...editedQuestion, 
                                options: newOpts,
                                correctAnswer: editedQuestion.correctAnswer === oldOpt ? e.target.value : editedQuestion.correctAnswer
                              });
                            }}
                            className={`flex-1 p-2 bg-transparent focus:outline-none ${isDark ? 'text-white' : 'text-black'}`}
                            placeholder={`Option ${String.fromCharCode(65 + oIdx)}`}
                          />
                          {editedQuestion.options.length > 2 && (
                            <button
                              onClick={() => {
                                const newOpts = editedQuestion.options.filter((_, i) => i !== oIdx);
                                setEditedQuestion({
                                  ...editedQuestion,
                                  options: newOpts,
                                  correctAnswer: editedQuestion.correctAnswer === opt ? '' : editedQuestion.correctAnswer
                                });
                              }}
                              className={`p-2 text-red-500 hover:text-red-600 hover:bg-red-500/10 transition-colors border-l ${isDark ? 'border-[#2a3154]' : 'border-[#e1e7f0]'}`}
                              title="Remove Option"
                            >
                              <X size={16} />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  {editedQuestion.options.length < 6 && (
                    <button
                      onClick={() => setEditedQuestion({...editedQuestion, options: [...editedQuestion.options, '']})}
                      className={`mt-4 flex items-center gap-1 text-sm font-medium transition-colors ${isDark ? 'text-emerald-400 hover:text-emerald-300' : 'text-emerald-600 hover:text-emerald-700'}`}
                    >
                      <Plus size={16} /> Add Option
                    </button>
                  )}
                </div>
              ) : (
                <>
                <div className="absolute top-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  {idx > 0 && (
                    <button onClick={() => handleMoveUp(idx)} className={`p-2 rounded-lg transition-colors ${isDark ? 'bg-[#2a3154]/50 hover:bg-[#2a3154] text-[#94a3b8] hover:text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800'}`} title="Move Up"><ArrowUp size={16} /></button>
                  )}
                  {idx < quiz.length - 1 && (
                    <button onClick={() => handleMoveDown(idx)} className={`p-2 rounded-lg transition-colors ${isDark ? 'bg-[#2a3154]/50 hover:bg-[#2a3154] text-[#94a3b8] hover:text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800'}`} title="Move Down"><ArrowDown size={16} /></button>
                  )}
                  <button onClick={() => handleEditQuestion(idx)} className="p-2 bg-[#456ef4]/10 text-[#456ef4] hover:bg-[#456ef4] hover:text-white rounded-lg transition-colors" title="Edit Question"><Edit size={16} /></button>
                  <button onClick={() => handleDeleteQuestion(idx)} className="p-2 bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white rounded-lg transition-colors" title="Delete Question"><Trash2 size={16} /></button>
                </div>
                <div className="flex flex-col md:flex-row gap-5">
                    <div className="flex-shrink-0">
                        <span className={`flex items-center justify-center w-12 h-12 rounded-2xl text-white text-xl font-bold shadow-lg ${isDark ? 'bg-gradient-to-br from-[#456ef4] to-violet-600 shadow-indigo-900/30' : `bg-gradient-to-br ${theme.gradient} shadow-slate-200`}`} aria-label={`Question ${idx + 1}`}>
                            {idx + 1}
                        </span>
                    </div>
                    <div className="flex-1 space-y-4 pt-1">
                        <p className={`text-lg font-semibold leading-snug ${isDark ? 'text-[#f8fafc]' : 'text-[#0f172a]'}`}>{q.question}</p>
                        {q.imageUrl && (
                            <div className="mb-4">
                                <img src={q.imageUrl} alt="Question figure" className="max-h-48 rounded-xl object-contain border border-slate-200" />
                            </div>
                        )}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4" role="group" aria-label={`Options for question ${idx + 1}`}>
                            {q.options.map((opt, oIdx) => {
                                const isCorrect = opt === q.correctAnswer;
                                return (
                                    <div 
                                        key={oIdx} 
                                        className={`
                                            relative flex items-center p-4 rounded-xl border-2 transition-all cursor-default group/opt
                                            ${isCorrect 
                                                ? (isDark ? 'bg-emerald-900/10 border-emerald-500/50' : 'bg-emerald-50 border-emerald-400/50')
                                                : (isDark ? 'bg-[#080a10] border-[#2a3154] hover:border-indigo-700' : 'bg-white border-[#e1e7f0] hover:border-[#00c0f3]')}
                                        `}
                                        aria-label={`Option ${String.fromCharCode(65 + oIdx)}: ${opt}${isCorrect ? ' (Correct Answer)' : ''}`}
                                    >
                                        <span className={`
                                            w-8 h-8 rounded-full flex items-center justify-center text-sm mr-4 font-bold flex-shrink-0 transition-colors
                                            ${isCorrect
                                                ? 'bg-emerald-500 text-white shadow-sm'
                                                : (isDark ? 'bg-[#111422] text-[#94a3b8] border-[#2a3154] group-hover/opt:text-[#00c0f3]' : 'bg-[#e1e7f0] text-[#64748b] border-[#e1e7f0] group-hover/opt:bg-indigo-50 group-hover/opt:text-[#3a5ed8]')}
                                        `} aria-hidden="true">
                                            {String.fromCharCode(65 + oIdx)}
                                        </span>
                                        <span className={`text-base leading-snug ${isCorrect ? (isDark ? 'text-emerald-100 font-medium' : 'text-emerald-900 font-medium') : (isDark ? 'text-[#cbd5e1]' : 'text-[#0f172a]')}`}>
                                            {opt}
                                        </span>
                                        {isCorrect && (
                                            <CheckCircle className="w-6 h-6 text-emerald-500 ml-auto flex-shrink-0" aria-label="Correct Answer" />
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
                </>
              )}
            </div>
        ))}
        
        {isAddingQuestion && editedQuestion && (
            <div className={`p-6 rounded-2xl border transition-all ${isDark ? 'bg-[#111422] border-emerald-500/50 shadow-md' : 'bg-white border-emerald-500/50 shadow-md'}`}>
              <div className="space-y-4">
                <div className="flex justify-between items-center mb-4">
                  <h4 className={`font-bold ${theme.textBody}`}>Add New Question</h4>
                  <div className="flex gap-2">
                    <button onClick={handleSaveQuestion} disabled={isUploadingImage || isSaving} className={`flex items-center gap-1 text-white px-3 py-1.5 rounded-lg text-sm font-bold ${isUploadingImage || isSaving ? 'bg-slate-400 cursor-not-allowed' : 'bg-emerald-500 hover:bg-emerald-600'}`} title="Save">
                      <Save size={16}/> {isSaving ? 'Saving...' : 'Save'}
                    </button>
                    <button onClick={handleCancelQuestion} disabled={isUploadingImage || isSaving} className={`flex items-center gap-1 text-white px-3 py-1.5 rounded-lg text-sm font-bold ${isUploadingImage || isSaving ? 'bg-slate-400 cursor-not-allowed' : 'bg-slate-500 hover:bg-slate-600'}`} title="Cancel">
                      <X size={16}/> Cancel
                    </button>
                  </div>
                </div>
                <input 
                  type="text"
                  value={editedQuestion.question}
                  onChange={(e) => setEditedQuestion({...editedQuestion, question: e.target.value})}
                  className={`w-full p-3 rounded-xl border ${isDark ? 'bg-[#080a10] border-[#2a3154] text-white' : 'bg-white border-[#e1e7f0] text-black'}`}
                  placeholder="Question text..."
                />
                <div className="flex items-center gap-4 mt-2 mb-2">
                  <label className={`flex items-center gap-2 text-sm font-medium ${isUploadingImage ? 'text-slate-400 cursor-not-allowed' : 'text-indigo-500 hover:text-indigo-600 cursor-pointer'}`}>
                    <ImageIcon size={16} />
                    <span>{isUploadingImage ? 'Uploading Image...' : (editedQuestion.imageUrl ? 'Change Image' : 'Add Image')}</span>
                    <input 
                      type="file" 
                      accept="image/*" 
                      className="hidden" 
                      disabled={isUploadingImage}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (file && editedQuestion) {
                            if (editedQuestion.imageUrl && editedQuestion.imageUrl !== originalImageUrl && editedQuestion.imageUrl.startsWith('http')) {
                                try { await deleteObject(ref(storage, editedQuestion.imageUrl)); } catch(e) {}
                            }
                            setIsUploadingImage(true);
                            try {
                                const fileRef = ref(storage, `quiz_images/${Date.now()}_${file.name}`);
                                const uploadTask = uploadBytesResumable(fileRef, file);
                                uploadTask.on('state_changed', 
                                    () => {}, 
                                    (error) => {
                                        console.error("Upload failed", error);
                                        setIsUploadingImage(false);
                                    }, 
                                    async () => {
                                        const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
                                        setEditedQuestion({ ...editedQuestion, imageUrl: downloadURL });
                                        setIsUploadingImage(false);
                                    }
                                );
                            } catch (err) {
                                console.error("Upload Error", err);
                                setIsUploadingImage(false);
                            }
                        }
                      }} 
                    />
                  </label>
                  {editedQuestion.imageUrl && (
                    <button 
                      onClick={async () => {
                        if (editedQuestion.imageUrl && editedQuestion.imageUrl !== originalImageUrl && editedQuestion.imageUrl.startsWith('http')) {
                            try { await deleteObject(ref(storage, editedQuestion.imageUrl)); } catch(e) {}
                        }
                        setEditedQuestion({ ...editedQuestion, imageUrl: undefined });
                      }}
                      disabled={isUploadingImage}
                      className={`text-sm font-medium ${isUploadingImage ? 'text-slate-400 cursor-not-allowed' : 'text-red-500 hover:text-red-600'}`}
                    >
                      Remove Image
                    </button>
                  )}
                </div>
                {editedQuestion.imageUrl && (
                  <div className="mb-4">
                    <img src={editedQuestion.imageUrl} alt="Question preview" className="max-h-32 rounded-lg border border-slate-200" />
                  </div>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {editedQuestion.options.map((opt, oIdx) => (
                    <div key={oIdx} className="flex gap-2 items-center">
                      <input 
                        type="radio" 
                        name="correct-new" 
                        checked={editedQuestion.correctAnswer === opt && opt !== ''}
                        onChange={() => setEditedQuestion({...editedQuestion, correctAnswer: opt})}
                        className="w-5 h-5 accent-emerald-500"
                      />
                      <input 
                        type="text"
                        value={opt}
                        onChange={(e) => {
                          const newOpts = [...editedQuestion.options];
                          const oldOpt = newOpts[oIdx];
                          newOpts[oIdx] = e.target.value;
                          setEditedQuestion({
                            ...editedQuestion, 
                            options: newOpts,
                            correctAnswer: editedQuestion.correctAnswer === oldOpt ? e.target.value : editedQuestion.correctAnswer
                          });
                        }}
                        className={`flex-1 p-2 rounded-lg border ${isDark ? 'bg-[#080a10] border-[#2a3154] text-white' : 'bg-white border-[#e1e7f0] text-black'}`}
                        placeholder={`Option ${String.fromCharCode(65 + oIdx)}`}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
        )}
        
        {!isAddingQuestion && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button 
              onClick={handleAddQuestionClick}
              className={`w-full py-4 rounded-2xl border-2 border-dashed flex items-center justify-center gap-2 font-bold transition-colors ${isDark ? 'border-[#2a3154] text-[#94a3b8] hover:bg-[#111422] hover:text-emerald-400 hover:border-emerald-500/30' : 'border-[#e1e7f0] text-[#64748b] hover:bg-[#f6f8fc] hover:text-emerald-600 hover:border-emerald-200'}`}
            >
              <Plus size={20} /> Add Custom Question
            </button>
            {onBulkImportClick && (
              <button 
                onClick={onBulkImportClick}
                className={`w-full py-4 rounded-2xl border-2 border-dashed flex items-center justify-center gap-2 font-bold transition-colors ${isDark ? 'border-[#2a3154] text-[#94a3b8] hover:bg-[#111422] hover:text-blue-400 hover:border-blue-500/30' : 'border-[#e1e7f0] text-[#64748b] hover:bg-[#f6f8fc] hover:text-blue-600 hover:border-blue-200'}`}
              >
                <Layers size={20} /> Bulk Import Questions
              </button>
            )}
          </div>
        )}
    </div>
  );
};
