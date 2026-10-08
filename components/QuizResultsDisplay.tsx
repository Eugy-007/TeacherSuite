import React from 'react';
import { ActiveQuiz } from '../types';
import { ThemeColors } from '../themes';
import { Trophy, Users, CheckCircle2, XCircle, ArrowLeft, BarChart3, AlertCircle, Medal, Sparkles, ChevronDown, Repeat } from 'lucide-react';

interface QuizResultsDisplayProps {
  quizResult: ActiveQuiz;
  theme: ThemeColors;
  isDark: boolean;
  onClose: () => void;
  onReuseQuiz?: (quizResult: ActiveQuiz) => void;
}

export const QuizResultsDisplay: React.FC<QuizResultsDisplayProps> = ({ quizResult, theme, isDark, onClose, onReuseQuiz }) => {
  const [expandedQuestion, setExpandedQuestion] = React.useState<number | null>(null);

  const studentsList = Object.values(quizResult.students || {}).sort(
    (a, b) => (b.totalPoints || b.score || 0) - (a.totalPoints || a.score || 0)
  );

  const totalStudents = studentsList.length;
  const totalQuestions = quizResult.questions.length;

  const dateStr = new Date(quizResult.createdAt || Date.now()).toLocaleDateString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'
  });

  // Calculate missed counts for each question
  const questionStats = quizResult.questions.map((q, idx) => {
    let missed = 0;
    let correct = 0;
    let missedBy: string[] = [];
    studentsList.forEach(s => {
      if (s.answers && s.answers[idx]) {
        if (s.answers[idx] === q.correctAnswer) {
          correct++;
        } else {
          missed++;
          missedBy.push(s.name);
        }
      }
    });
    return { ...q, missed, correct, idx, missedBy };
  });

  return (
    <div className={`p-6 md:p-8 rounded-3xl ${isDark ? 'bg-[#111422]' : 'bg-white'} border ${isDark ? 'border-[#2a3154]' : 'border-[#e1e7f0]'} shadow-2xl animate-fade-in`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <button 
          onClick={onClose}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${isDark ? 'bg-[#080a10]' : 'bg-[#f6f8fc]'} ${theme.textMuted} hover:text-indigo-500`}
        >
          <ArrowLeft size={16} /> Back to History
        </button>
        <div className="flex items-center gap-3">
          {onReuseQuiz && (
            <button 
              onClick={() => onReuseQuiz(quizResult)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all bg-indigo-500 text-white hover:bg-indigo-600 shadow-lg shadow-indigo-500/20"
            >
              <Repeat size={16} /> Reuse Assignment
            </button>
          )}
          <div className={`px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest bg-emerald-500/10 text-emerald-500`}>
            Completed Quiz
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid md:grid-cols-3 gap-6 mb-8">
        <div className={`md:col-span-2 p-8 rounded-3xl relative overflow-hidden border border-white/10 shadow-[0_8px_32px_0_rgba(99,102,241,0.2)] flex flex-col justify-center min-h-[160px]`}>
          <div className="absolute inset-0 bg-gradient-to-br from-indigo-600 to-blue-700 z-0"></div>
          <div className="absolute -top-[50%] -right-[20%] w-[80%] h-[150%] bg-white/10 rounded-full blur-3xl animate-pulse mix-blend-screen z-0"></div>
          <div className="absolute -bottom-[20%] -left-[10%] w-[60%] h-[100%] bg-blue-400/20 rounded-full blur-2xl animate-pulse mix-blend-screen z-0" style={{ animationDelay: '1s' }}></div>
          
          <div className="relative z-10 flex items-start justify-between">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/20 backdrop-blur-md rounded-full text-white text-xs font-bold uppercase tracking-wider mb-4 border border-white/20">
                <Sparkles size={14} className="text-amber-300" />
                Performance Report
              </div>
              <h2 className="text-3xl md:text-5xl font-black mb-3 text-white drop-shadow-md tracking-tight">
                {quizResult.topic || "Quiz Assessment"}
              </h2>
              <p className="text-blue-100 font-medium opacity-90 flex items-center gap-2 text-lg">
                Completed on {dateStr}
              </p>
            </div>
            <div className="hidden md:flex w-24 h-24 bg-white/10 backdrop-blur-md rounded-full items-center justify-center border border-white/20 shadow-inner">
              <Trophy size={48} className="text-amber-300 drop-shadow-lg" />
            </div>
          </div>
        </div>
        
        <div className={`p-6 rounded-3xl flex flex-col justify-center items-center text-center relative overflow-hidden group shadow-lg ${isDark ? 'bg-gradient-to-b from-[#1a1f35] to-[#111422] border-[#2a3154]' : 'bg-gradient-to-b from-slate-50 to-white border-slate-200'} border`}>
          <div className="absolute inset-0 bg-indigo-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
          <div className={`w-20 h-20 rounded-2xl flex items-center justify-center mb-4 transition-transform duration-500 group-hover:scale-110 shadow-inner ${isDark ? 'bg-indigo-500/20 border border-indigo-500/30' : 'bg-indigo-100 border border-indigo-200'}`}>
            <Users size={32} className="text-indigo-500 drop-shadow-sm" />
          </div>
          <p className={`text-5xl font-black bg-gradient-to-br from-indigo-500 to-purple-600 bg-clip-text text-transparent drop-shadow-sm`}>{totalStudents}</p>
          <p className={`text-sm font-bold ${theme.textMuted} mt-2 uppercase tracking-widest`}>Total Students</p>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-8">
        {/* Leaderboard */}
        <div>
          <div className="flex items-center gap-2 mb-4">
            <Trophy size={20} className="text-amber-500" />
            <h3 className={`text-xl font-bold ${theme.textBody}`}>Leaderboard</h3>
          </div>
          
          <div className={`rounded-3xl border overflow-hidden shadow-sm ${isDark ? 'border-[#2a3154] bg-[#080a10]/50' : 'border-slate-200 bg-slate-50/50'}`}>
            {totalStudents === 0 ? (
              <div className={`p-12 text-center ${theme.textMuted} font-medium`}>No students joined this quiz.</div>
            ) : (
              <div className="divide-y divide-slate-200/50 dark:divide-slate-800/50 max-h-[500px] overflow-y-auto custom-scrollbar">
                {studentsList.map((student, idx) => {
                  const isGold = idx === 0;
                  const isSilver = idx === 1;
                  const isBronze = idx === 2;
                  
                  let medalClass = 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400';
                  let rowClass = 'hover:bg-black/5 dark:hover:bg-white/5 transition-colors duration-300';
                  
                  if (isGold) {
                    medalClass = 'bg-gradient-to-br from-yellow-300 to-yellow-500 text-yellow-900 border border-yellow-200 shadow-md';
                    rowClass = isDark ? 'bg-yellow-500/10 hover:bg-yellow-500/20' : 'bg-yellow-50 hover:bg-yellow-100/80';
                  } else if (isSilver) {
                    medalClass = 'bg-gradient-to-br from-slate-300 to-slate-400 text-slate-800 border border-slate-200 shadow-md';
                  } else if (isBronze) {
                    medalClass = 'bg-gradient-to-br from-orange-300 to-orange-500 text-orange-950 border border-orange-200 shadow-md';
                  }

                  return (
                    <div 
                      key={student.name} 
                      className={`flex items-center justify-between px-6 py-4 animate-slide-up ${rowClass}`}
                      style={{ animationDelay: `${idx * 50}ms`, animationFillMode: 'both' }}
                    >
                      <div className="flex items-center gap-4">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center font-black text-sm relative z-10 ${medalClass}`}>
                          {isGold ? <Trophy size={16} /> : idx + 1}
                        </div>
                        <p className={`font-bold text-lg ${theme.textBody}`}>{student.name}</p>
                      </div>
                      <div className="text-right">
                        <p className={`font-black text-xl ${isGold ? 'text-yellow-600 dark:text-yellow-500' : theme.textBody}`}>
                          {student.totalPoints || student.score || 0}
                        </p>
                        <p className={`text-xs ${theme.textMuted} font-semibold uppercase tracking-wider`}>Points</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Detailed Breakdown */}
        <div>
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 size={20} className="text-blue-500" />
            <h3 className={`text-xl font-bold ${theme.textBody}`}>Question Breakdown</h3>
          </div>
          
          <div className="space-y-4 max-h-[500px] overflow-y-auto custom-scrollbar pr-2 pb-4">
            {questionStats.map((stat, i) => {
              const totalAnswers = stat.correct + stat.missed;
              const correctPct = totalAnswers > 0 ? Math.round((stat.correct / totalAnswers) * 100) : 0;
              const isHardest = totalAnswers > 0 && correctPct <= 50;

              return (
                <div 
                  key={i} 
                  onClick={() => setExpandedQuestion(expandedQuestion === i ? null : i)}
                  className={`p-5 rounded-3xl border transition-all duration-300 hover:shadow-lg hover:-translate-y-1 animate-slide-up cursor-pointer group ${isDark ? 'border-[#2a3154] bg-[#111422] hover:border-indigo-500/50' : 'border-slate-200 bg-white hover:border-indigo-300'} ${expandedQuestion === i ? (isDark ? 'ring-2 ring-indigo-500/50' : 'ring-2 ring-indigo-300') : ''}`}
                  style={{ animationDelay: `${i * 100}ms`, animationFillMode: 'both' }}
                >
                  <div className="flex justify-between items-start gap-4 mb-4">
                    <p className={`font-semibold text-base leading-relaxed ${theme.textBody} flex-1`}>
                      <span className="opacity-40 font-black mr-2 text-lg">{i + 1}.</span> 
                      {stat.question}
                    </p>
                    <div className="flex items-center gap-3 shrink-0 mt-0.5">
                      {isHardest && (
                        <span className="flex items-center gap-1 text-xs font-black text-rose-500 bg-rose-500/10 px-3 py-1.5 rounded-xl whitespace-nowrap border border-rose-500/20 shadow-sm">
                          <AlertCircle size={14} className="animate-pulse" /> Hard
                        </span>
                      )}
                      <div className={`p-1.5 rounded-full transition-all duration-300 ${isDark ? 'bg-white/5 group-hover:bg-white/10' : 'bg-black/5 group-hover:bg-black/10'}`}>
                        <ChevronDown 
                          size={18} 
                          className={`transition-transform duration-300 ${expandedQuestion === i ? 'rotate-180 text-indigo-500' : theme.textMuted}`} 
                        />
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between mt-5">
                    <div className="flex items-center gap-6">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-500 flex items-center justify-center shadow-inner">
                          <CheckCircle2 size={18} />
                        </div>
                        <div className="flex flex-col">
                          <span className="font-black text-emerald-500 text-lg leading-none">{stat.correct}</span>
                          <span className={`text-xs font-semibold uppercase tracking-wider ${theme.textMuted} mt-0.5`}>Correct</span>
                        </div>
                      </div>
                      <div className="w-px h-8 bg-slate-200 dark:bg-slate-800"></div>
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-rose-500/20 text-rose-500 flex items-center justify-center shadow-inner">
                          <XCircle size={18} />
                        </div>
                        <div className="flex flex-col">
                          <span className="font-black text-rose-500 text-lg leading-none">{stat.missed}</span>
                          <span className={`text-xs font-semibold uppercase tracking-wider ${theme.textMuted} mt-0.5`}>Missed</span>
                        </div>
                      </div>
                    </div>
                    
                    <div className={`font-black text-xl ${correctPct >= 70 ? 'text-emerald-500' : correctPct >= 40 ? 'text-amber-500' : 'text-rose-500'}`}>
                      {correctPct}%
                    </div>
                  </div>
                  
                  {totalAnswers > 0 && (
                    <div className="mt-5 w-full h-3 rounded-full bg-slate-100 dark:bg-[#080a10] flex overflow-hidden shadow-inner relative">
                      <div 
                        style={{ width: `${correctPct}%` }} 
                        className="h-full bg-gradient-to-r from-emerald-400 to-emerald-500 transition-all duration-1000 ease-out relative"
                      >
                        <div className="absolute inset-0 bg-white/20" style={{ backgroundImage: 'linear-gradient(45deg, rgba(255,255,255,.15) 25%, transparent 25%, transparent 50%, rgba(255,255,255,.15) 50%, rgba(255,255,255,.15) 75%, transparent 75%, transparent)', backgroundSize: '1rem 1rem' }}></div>
                      </div>
                      <div 
                        style={{ width: `${100 - correctPct}%` }} 
                        className="h-full bg-gradient-to-r from-rose-500 to-rose-400 transition-all duration-1000 ease-out"
                      ></div>
                    </div>
                  )}

                  {/* Expanded Insights Panel */}
                  <div 
                    className={`grid transition-all duration-300 ease-in-out ${expandedQuestion === i ? 'grid-rows-[1fr] opacity-100 mt-5' : 'grid-rows-[0fr] opacity-0 mt-0'}`}
                  >
                    <div className="overflow-hidden">
                      {stat.imageUrl && (
                        <div className="mb-6 flex justify-center">
                          <img src={stat.imageUrl} alt="Question figure" className="max-h-48 rounded-lg object-contain border border-slate-700/50 shadow-md" />
                        </div>
                      )}
                      <div className={`pt-4 border-t ${isDark ? 'border-white/10' : 'border-slate-100'}`}>
                        <h4 className={`text-xs font-bold uppercase tracking-wider mb-3 ${theme.textMuted}`}>
                          {stat.missed > 0 ? "Students who missed this" : "Student Insights"}
                        </h4>
                        
                        {stat.missed === 0 ? (
                          <div className={`p-4 rounded-2xl flex items-center justify-center gap-3 ${isDark ? 'bg-emerald-500/10 border border-emerald-500/20' : 'bg-emerald-50 border border-emerald-100'}`}>
                            <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-500 flex items-center justify-center animate-bounce-short">
                              <Sparkles size={16} />
                            </div>
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">Everyone got this right! 🎉</span>
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {stat.missedBy.map((name, idx) => (
                              <div 
                                key={idx}
                                className={`px-3 py-1.5 rounded-xl text-sm font-semibold flex items-center gap-2 ${isDark ? 'bg-rose-500/10 text-rose-300 border border-rose-500/20' : 'bg-rose-50 text-rose-700 border border-rose-100'}`}
                              >
                                <div className="w-1.5 h-1.5 rounded-full bg-rose-500"></div>
                                {name}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
