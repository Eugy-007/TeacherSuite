import React, { useEffect, useState } from 'react';
import { collection, getDocs, query, orderBy, limit } from 'firebase/firestore';
import { db } from '../services/firebase';
import { ShieldAlert, ShieldCheck, Crown, Clock, Mail } from 'lucide-react';

interface UserSubscriptionTableProps {
  theme: any;
  isDarkMode: boolean;
}

export const UserSubscriptionTable: React.FC<UserSubscriptionTableProps> = ({ theme: t, isDarkMode }) => {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const usersRef = collection(db, 'users');
        // Fetch all users and sort them on the client-side to avoid missing documents due to index exclusion
        const snapshot = await getDocs(usersRef);
        const usersList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as any));
        
        // Sort by lastActive (descending) or another field
        usersList.sort((a: any, b: any) => {
          const dateA = a.lastActive ? new Date(a.lastActive).getTime() : 0;
          const dateB = b.lastActive ? new Date(b.lastActive).getTime() : 0;
          return dateB - dateA;
        });
        
        setUsers(usersList.slice(0, 100)); // Limit to 100 on the client side
      } catch (err: any) {
        console.error("Error fetching users:", err);
        // Fallback if index is missing: just fetch without order
        try {
          const snapshot = await getDocs(collection(db, 'users'));
          setUsers(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        } catch (e: any) {
          console.error("Fallback fetch failed", e);
          setErrorMsg(e.message || "Failed to fetch users");
        }
      } finally {
        setLoading(false);
      }
    };
    fetchUsers();
  }, []);

  // 1. Date Calculation Logic
  const calculateDaysRemaining = (expirationDate: string | null | undefined): number | null => {
    if (!expirationDate) return null;
    const expiry = new Date(expirationDate);
    const now = new Date();
    const diffTime = expiry.getTime() - now.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  };

  return (
    <section className={`rounded-xl border overflow-hidden ${t.card}`}>
      <div className={`px-5 py-4 border-b flex items-center justify-between ${isDarkMode ? 'bg-[#14161f] border-[#1f2333]' : 'bg-zinc-50/50 border-zinc-100'}`}>
        <h2 className={`flex items-center gap-2 font-bold text-sm uppercase tracking-wider ${isDarkMode ? 'text-[#f8fafc]' : 'text-[#0f172a]'}`}>
          <Crown className={t.muted} size={16} /> Monetization & Plan Grid
        </h2>
      </div>
      
      <div className="overflow-x-auto max-h-[400px] overflow-y-auto custom-scrollbar">
        {loading ? (
          <div className="p-10 flex justify-center">
             <span className="w-6 h-6 border-2 border-indigo-500/40 border-t-indigo-500 rounded-full animate-spin" />
          </div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className={`text-[10px] uppercase font-bold tracking-wider sticky top-0 z-10 shadow-sm ${t.tableHead}`}>
              <tr>
                <th className={`px-5 py-3 border-b ${isDarkMode ? 'border-[#1f2333]' : 'border-[#e2e8f0]'}`}>User / UID</th>
                <th className={`px-5 py-3 border-b ${isDarkMode ? 'border-[#1f2333]' : 'border-[#e2e8f0]'}`}>Status</th>
                <th className={`px-5 py-3 border-b ${isDarkMode ? 'border-[#1f2333]' : 'border-[#e2e8f0]'}`}>Plan Tier</th>
                <th className={`px-5 py-3 border-b ${isDarkMode ? 'border-[#1f2333]' : 'border-[#e2e8f0]'}`}>Time Left</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDarkMode ? 'divide-[#1f2333] bg-[#090a0f]' : 'divide-zinc-100 bg-white'}`}>
              {users.map(user => {
                const daysRemaining = calculateDaysRemaining(user.expiry_date);
                const isFree = !user.subscription_status;
                const isLifetime = user.subscription_status && !user.expiry_date;

                // 2 & 3. UI Integration & Conditional Styling for Time Left Badge
                let timeBadgeClass = "";
                let timeBadgeText = "";
                
                if (isFree) {
                  timeBadgeClass = isDarkMode ? "bg-zinc-800 text-zinc-400 border border-zinc-700" : "bg-zinc-100 text-zinc-500 border border-zinc-200";
                  timeBadgeText = "N/A (Free)";
                } else if (isLifetime) {
                  timeBadgeClass = isDarkMode ? "bg-indigo-900/30 text-indigo-300 border border-indigo-500/30" : "bg-indigo-100 text-indigo-700 border border-indigo-200";
                  timeBadgeText = "Lifetime";
                } else if (daysRemaining !== null) {
                  if (daysRemaining > 7) {
                    timeBadgeClass = isDarkMode ? "bg-green-900/30 text-green-300 border border-green-500/30" : "bg-green-100 text-green-800 border border-green-200";
                    timeBadgeText = `${daysRemaining} days`;
                  } else if (daysRemaining > 0) {
                    timeBadgeClass = isDarkMode ? "bg-amber-900/30 text-amber-300 border border-amber-500/30" : "bg-amber-100 text-amber-800 border border-amber-200";
                    timeBadgeText = `Expiring (${daysRemaining}d)`;
                  } else {
                    timeBadgeClass = isDarkMode ? "bg-red-900/30 text-red-300 border border-red-500/30" : "bg-red-100 text-red-800 border border-red-200";
                    timeBadgeText = "Expired";
                  }
                }

                return (
                  <tr key={user.id} className={`transition-colors hover:bg-zinc-50/50 dark:hover:bg-[#14161f]/50 ${t.tableRow}`}>
                    <td className={`py-3 px-5 text-xs ${t.text}`}>
                      <div className="flex flex-col">
                        <span className="font-bold flex items-center gap-1"><Mail size={10} className="opacity-50"/> {user.email || 'No email'}</span>
                        <span className={`font-mono text-[10px] mt-0.5 ${t.muted}`}>{user.id}</span>
                      </div>
                    </td>
                    <td className="py-3 px-5">
                      <div className="flex items-center gap-1">
                        {user.isBanned ? (
                           <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${isDarkMode ? 'bg-red-500/10 text-red-400' : 'bg-red-50 text-red-600'}`}>
                             Banned
                           </span>
                        ) : (
                           <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${isDarkMode ? 'bg-emerald-500/10 text-emerald-400' : 'bg-emerald-50 text-emerald-600'}`}>
                             Active
                           </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-5">
                       <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide border ${
                          user.subscription_status
                            ? isDarkMode ? 'bg-[#00c0f3]/15 text-[#00c0f3] border-[#00c0f3]/30' : 'bg-[#0284c7]/8 text-[#0369a1] border-[#0284c7]/20'
                            : isDarkMode ? 'bg-zinc-800 text-zinc-400 border-zinc-700' : 'bg-zinc-100 text-zinc-500 border-zinc-200'
                        }`}>
                          <Crown size={9} />
                          {user.subscription_status ? 'Premium' : 'Free'}
                        </span>
                    </td>
                    <td className="py-3 px-5">
                       <span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded text-[11px] font-semibold tracking-wide ${timeBadgeClass}`}>
                          <Clock size={11} />
                          {timeBadgeText}
                        </span>
                    </td>
                  </tr>
                );
              })}
              {errorMsg && (
                <tr>
                  <td colSpan={4} className={`px-5 py-12 text-center text-red-500`}>
                    {errorMsg}
                  </td>
                </tr>
              )}
              {!errorMsg && users.length === 0 && (
                <tr>
                  <td colSpan={4} className={`px-5 py-12 text-center ${t.muted}`}>
                    No users found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
};
