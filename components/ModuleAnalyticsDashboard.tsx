import React, { useState, useEffect } from 'react';
import { InteractiveModule, ModuleResult } from '../types';
import { db } from '../services/firebase';
import { collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell } from 'recharts';
import { Loader2, Users, Target, Clock, Trophy, ArrowLeft } from 'lucide-react';

interface ModuleAnalyticsDashboardProps {
  module: InteractiveModule;
  onClose: () => void;
  isDark: boolean;
}

export const ModuleAnalyticsDashboard: React.FC<ModuleAnalyticsDashboardProps> = ({ module, onClose, isDark }) => {
  const [results, setResults] = useState<ModuleResult[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchResults = async () => {
      try {
        const q = query(
          collection(db, 'module_results'),
          where('moduleId', '==', module.id)
        );
        const snap = await getDocs(q);
        const data = snap.docs.map(d => ({ id: d.id, ...d.data() } as ModuleResult));
        // Sort manually by score descending since firestore requires composite index for where+orderBy
        setResults(data.sort((a, b) => b.score - a.score));
      } catch (e) {
        console.error("Error fetching analytics", e);
      } finally {
        setLoading(false);
      }
    };
    fetchResults();
  }, [module.id]);

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="animate-spin text-indigo-500" size={32} />
      </div>
    );
  }

  const averageScore = results.length ? results.reduce((acc, r) => acc + r.score, 0) / results.length : 0;
  const averageAccuracy = results.length && results[0].totalQuestions ? (averageScore / results[0].totalQuestions) * 100 : 0;
  const averageTime = results.length ? results.reduce((acc, r) => acc + (r.timeSpent || 0), 0) / results.length : 0;

  const scoreData = results.map(r => ({
    name: r.studentName.split(' ')[0], // First name only
    score: r.totalQuestions > 0 ? (r.score / r.totalQuestions) * 100 : 0,
    raw: r.score
  }));

  const pieData = [
    { name: '>= 80%', value: results.filter(r => (r.score / (r.totalQuestions || 1)) >= 0.8).length },
    { name: '50-79%', value: results.filter(r => (r.score / (r.totalQuestions || 1)) >= 0.5 && (r.score / (r.totalQuestions || 1)) < 0.8).length },
    { name: '< 50%', value: results.filter(r => (r.score / (r.totalQuestions || 1)) < 0.5).length }
  ];
  const COLORS = ['#10b981', '#f59e0b', '#ef4444'];

  return (
    <div className={`p-6 rounded-2xl ${isDark ? 'bg-[#0f172a] text-white' : 'bg-white text-slate-800'}`}>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            Analytics: {module.topic}
          </h2>
          <p className="opacity-70 mt-1">Performance insights and completion data</p>
        </div>
        <button onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800">
          <ArrowLeft size={16} /> Back
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <div className={`p-4 rounded-xl border ${isDark ? 'border-indigo-500/20 bg-indigo-500/5' : 'border-indigo-100 bg-indigo-50'}`}>
          <div className="flex items-center gap-2 text-indigo-500 mb-2 font-bold"><Users size={16} /> Completions</div>
          <div className="text-3xl font-bold">{results.length}</div>
        </div>
        <div className={`p-4 rounded-xl border ${isDark ? 'border-emerald-500/20 bg-emerald-500/5' : 'border-emerald-100 bg-emerald-50'}`}>
          <div className="flex items-center gap-2 text-emerald-500 mb-2 font-bold"><Target size={16} /> Avg Accuracy</div>
          <div className="text-3xl font-bold">{averageAccuracy.toFixed(1)}%</div>
        </div>
        <div className={`p-4 rounded-xl border ${isDark ? 'border-amber-500/20 bg-amber-500/5' : 'border-amber-100 bg-amber-50'}`}>
          <div className="flex items-center gap-2 text-amber-500 mb-2 font-bold"><Trophy size={16} /> Avg Score</div>
          <div className="text-3xl font-bold">{averageScore.toFixed(1)} / {results[0]?.totalQuestions || 0}</div>
        </div>
        <div className={`p-4 rounded-xl border ${isDark ? 'border-blue-500/20 bg-blue-500/5' : 'border-blue-100 bg-blue-50'}`}>
          <div className="flex items-center gap-2 text-blue-500 mb-2 font-bold"><Clock size={16} /> Avg Time</div>
          <div className="text-3xl font-bold">{Math.round(averageTime)}s</div>
        </div>
      </div>

      {results.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className={`col-span-2 p-6 rounded-xl border ${isDark ? 'border-slate-800 bg-slate-900/50' : 'border-slate-200 bg-slate-50'}`}>
            <h3 className="font-bold mb-4">Student Accuracy (%)</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={scoreData} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#334155' : '#e2e8f0'} vertical={false} />
                  <XAxis dataKey="name" stroke={isDark ? '#94a3b8' : '#64748b'} fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke={isDark ? '#94a3b8' : '#64748b'} fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: isDark ? '#1e293b' : '#fff', borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    itemStyle={{ color: isDark ? '#fff' : '#000' }}
                  />
                  <Bar dataKey="score" fill="#6366f1" radius={[4, 4, 0, 0]} name="Accuracy %" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className={`p-6 rounded-xl border ${isDark ? 'border-slate-800 bg-slate-900/50' : 'border-slate-200 bg-slate-50'}`}>
             <h3 className="font-bold mb-4">Score Distribution</h3>
             <div className="h-64 flex flex-col justify-center items-center">
               <ResponsiveContainer width="100%" height="100%">
                 <PieChart>
                   <Pie
                     data={pieData}
                     innerRadius={60}
                     outerRadius={80}
                     paddingAngle={5}
                     dataKey="value"
                   >
                     {pieData.map((entry, index) => (
                       <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                     ))}
                   </Pie>
                   <Tooltip />
                 </PieChart>
               </ResponsiveContainer>
               <div className="flex gap-4 mt-2 text-xs font-bold justify-center w-full">
                 <span className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-emerald-500"></div> &ge; 80%</span>
                 <span className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-amber-500"></div> 50-79%</span>
                 <span className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-red-500"></div> &lt; 50%</span>
               </div>
             </div>
          </div>
        </div>
      ) : (
        <div className="py-12 text-center opacity-50 border-2 border-dashed rounded-xl mb-8">
          <p>No students have completed this module yet.</p>
        </div>
      )}

      {results.length > 0 && (
        <div className={`rounded-xl overflow-hidden border ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
          <table className="w-full text-left text-sm">
            <thead className={`${isDark ? 'bg-slate-800' : 'bg-slate-100'}`}>
              <tr>
                <th className="p-4 font-bold">Student</th>
                <th className="p-4 font-bold">Score</th>
                <th className="p-4 font-bold">Time Spent</th>
                <th className="p-4 font-bold">Completed At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {results.map(r => (
                <tr key={r.id} className={isDark ? 'hover:bg-slate-800/50' : 'hover:bg-slate-50'}>
                  <td className="p-4 font-medium">{r.studentName}</td>
                  <td className="p-4">
                    <span className={`px-2 py-1 rounded-lg text-xs font-bold ${
                      (r.score / r.totalQuestions) >= 0.8 ? 'bg-emerald-500/10 text-emerald-500' :
                      (r.score / r.totalQuestions) >= 0.5 ? 'bg-amber-500/10 text-amber-500' :
                      'bg-red-500/10 text-red-500'
                    }`}>
                      {r.score} / {r.totalQuestions} ({(r.score / r.totalQuestions * 100).toFixed(0)}%)
                    </span>
                  </td>
                  <td className="p-4 opacity-80">{r.timeSpent || '< 1'}s</td>
                  <td className="p-4 opacity-80">{new Date(r.completedAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
