import React, { useState, useEffect } from 'react';
import { db } from '../services/firebase';
import { collection, query, orderBy, getDocs, limit, where } from 'firebase/firestore';
import { LessonPlan } from '../types';
import { ThemeColors, isDarkTheme } from '../themes';
import { BookOpen, Search, Download, Sparkles } from 'lucide-react';
import { CardGridSkeleton } from './ui/skeleton';

interface PublicLibraryProps {
  theme: ThemeColors;
  onClonePlan: (plan: LessonPlan) => void;
}

export const PublicLibrary: React.FC<PublicLibraryProps> = ({ theme, onClonePlan }) => {
  const [plans, setPlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  const isDark = theme ? isDarkTheme(theme.id) : true;

  useEffect(() => {
    const fetchPublicPlans = async () => {
      setLoading(true);
      try {
        const q = query(
          collection(db, 'public_lessons'),
          orderBy('publishedAt', 'desc'),
          limit(50)
        );
        const snapshot = await getDocs(q);
        const fetched = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setPlans(fetched);
      } catch (err) {
        console.error("Error fetching public plans", err);
      }
      setLoading(false);
    };

    fetchPublicPlans();
  }, []);

  const filteredPlans = plans.filter(p => 
    (p.topic || '').toLowerCase().includes(searchTerm.toLowerCase()) || 
    (p.subject || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className={`flex-1 overflow-y-auto p-4 md:p-10 ${theme.bgBody}`}>
      <div className="max-w-6xl mx-auto space-y-8">
        
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-emerald-500 rounded-xl text-white shadow-lg shadow-emerald-500/20">
              <BookOpen size={24} />
            </div>
            <div>
              <h1 className={`text-3xl font-black ${theme.textBody}`}>Public Library</h1>
              <p className={`font-medium ${theme.textMuted}`}>Discover and clone lesson plans from other teachers</p>
            </div>
          </div>
        </div>

        <div className="relative mb-8">
          <Search size={20} className={`absolute left-4 top-1/2 transform -translate-y-1/2 ${theme.textMuted}`} />
          <input 
            type="text"
            placeholder="Search by topic or subject..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={`w-full pl-12 pr-4 py-4 rounded-2xl border transition-all shadow-sm
              ${isDark 
                ? 'bg-[#111422] border-[#2a3154] text-white focus:border-emerald-500 focus:bg-[#1a1e36]' 
                : 'bg-white border-[#e1e7f0] focus:border-emerald-500'
              }
            `}
          />
        </div>

        {loading ? (
          <CardGridSkeleton count={6} />
        ) : filteredPlans.length === 0 ? (
          <div className={`p-10 text-center ${theme.textMuted}`}>
            <Sparkles size={64} className="mx-auto mb-4 opacity-20" />
            <h2 className={`text-xl font-bold ${theme.textBody} mb-2`}>No Plans Found</h2>
            <p>Try a different search term or check back later.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPlans.map(plan => (
              <div key={plan.id} className={`p-6 rounded-3xl border flex flex-col group transition-all hover:shadow-xl ${isDark ? 'bg-[#111422] border-[#2a3154] hover:border-emerald-500/50' : 'bg-white border-[#e1e7f0] hover:border-emerald-500/50'}`}>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-500 bg-emerald-500/10 px-2 py-1 rounded-full">
                      {plan.subject}
                    </span>
                    <span className={`text-xs font-bold uppercase tracking-wider px-2 py-1 rounded-full ${isDark ? 'bg-white/5 text-slate-400' : 'bg-slate-100 text-slate-500'}`}>
                      {plan.gradeLevel}
                    </span>
                  </div>
                  <h3 className={`text-xl font-black mb-2 line-clamp-2 ${theme.textBody}`}>{plan.topic}</h3>
                  <p className={`text-sm mb-4 line-clamp-3 ${theme.textMuted}`}>{plan.learningObjectives?.[0]}</p>
                </div>
                
                <div className={`pt-4 border-t flex items-center justify-between mt-4 ${isDark ? 'border-[#2a3154]' : 'border-[#e1e7f0]'}`}>
                  <span className={`text-xs font-medium ${theme.textMuted}`}>By {plan.authorName || 'Anonymous'}</span>
                  <button 
                    onClick={() => onClonePlan(plan.data as LessonPlan)}
                    className="flex items-center gap-2 text-sm font-bold text-emerald-500 hover:text-emerald-600 transition-colors"
                  >
                    <Download size={16} /> Clone
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

      </div>
    </div>
  );
};
