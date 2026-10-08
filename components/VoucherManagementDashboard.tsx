import React, { useState, useEffect } from 'react';
import { useDialog } from './GlobalDialogContext';
import { useToast } from './GlobalToastContext';
import { 
  Ticket, 
  CheckCircle, 
  TrendingUp, 
  Download, 
  Printer, 
  Copy, 
  Check, 
  ChevronDown, 
  RefreshCw 
} from 'lucide-react';
import { collection, doc, writeBatch, onSnapshot, query, orderBy, limit, serverTimestamp } from 'firebase/firestore';
import { db } from '../services/firebase';

export const VoucherManagementDashboard: React.FC = () => {
  const { confirm } = useDialog();
  const { showSuccess, showError } = useToast();
  // --- STATE ---
  const [duration, setDuration] = useState('1 Term');
  const [quantity, setQuantity] = useState(1);
  const [isGenerating, setIsGenerating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [vouchers, setVouchers] = useState<any[]>([]);

  // --- DATA FETCHING ---
  useEffect(() => {
    const q = query(collection(db, 'vouchers'), orderBy('createdAt', 'desc'), limit(100));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => {
        const docData = doc.data();
        return {
          id: doc.id,
          ...docData,
          createdDate: docData.createdAt 
            ? new Date(docData.createdAt.toDate()).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) 
            : 'Just now'
        };
      });
      setVouchers(data);
    }, (error) => {
       console.error("Error fetching vouchers:", error);
    });

    return () => unsubscribe();
  }, []);

  // --- HANDLERS ---
  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsGenerating(true);
    
    try {
      let remaining = quantity;
      
      while (remaining > 0) {
        const batchSize = Math.min(remaining, 500); // Firestore max batch size is 500
        const batch = writeBatch(db);
        
        for (let i = 0; i < batchSize; i++) {
          const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
          const randomPart = () => Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
          const code = `TS-${randomPart()}-${randomPart()}`;
          
          const docRef = doc(collection(db, 'vouchers'), code);
          batch.set(docRef, {
            code,
            duration,
            status: 'Unused',
            redeemedBy: null,
            createdAt: serverTimestamp(),
          });
        }
        
        await batch.commit();
        remaining -= batchSize;
      }
      
      setQuantity(1);
    } catch (error) {
      console.error('Error generating vouchers:', error);
      showError('Failed to generate vouchers. Check console for details.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyCode = (code: string, id: string) => {
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // --- STATS CALCULATION ---
  const activeCount = vouchers.filter(v => v.status === 'Unused').length;
  const redeemedCount = vouchers.filter(v => v.status === 'Redeemed').length;
  
  const calculateValue = (v: any) => {
    if (v.duration.includes('Month')) return 50;
    if (v.duration.includes('Term')) return 150;
    if (v.duration.includes('Year')) return 400;
    return 0;
  };
  const revenue = vouchers.reduce((sum, v) => sum + calculateValue(v), 0);

  // --- CSS HELPERS ---
  const cardClasses = "rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#2a3154] dark:bg-[#080a10]/80";
  const inputBaseClass = "w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 px-3 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-[#456ef4] focus:ring-4 focus:ring-[#456ef4]/10 dark:border-[#2a3154] dark:bg-[#111422] dark:text-[#f8fafc] dark:focus:border-[#00c0f3] dark:focus:ring-[#00c0f3]/20";
  const labelBaseClass = "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-[#94a3b8]";

  return (
    <div className="mx-auto w-full space-y-6 animate-fade-in text-slate-900 dark:text-white">
      
      {/* ─── SECTION 1: TOP ROW STATS ────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className={cardClasses}>
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500 dark:text-[#94a3b8]">Active / Unused (Recent)</p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 dark:bg-emerald-900/30">
              <Ticket size={16} className="text-emerald-600 dark:text-emerald-400" />
            </div>
          </div>
          <p className="mt-4 text-3xl font-bold tracking-tight">{activeCount}</p>
        </div>

        <div className={cardClasses}>
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500 dark:text-[#94a3b8]">Redeemed Vouchers (Recent)</p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-900/30">
              <CheckCircle size={16} className="text-blue-600 dark:text-blue-400" />
            </div>
          </div>
          <p className="mt-4 text-3xl font-bold tracking-tight">{redeemedCount}</p>
        </div>

        <div className={cardClasses}>
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500 dark:text-[#94a3b8]">Revenue Value (GHS)</p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100 dark:bg-indigo-900/30">
              <TrendingUp size={16} className="text-indigo-600 dark:text-indigo-400" />
            </div>
          </div>
          <p className="mt-4 text-3xl font-bold tracking-tight">{revenue.toLocaleString()}</p>
        </div>
      </div>

      {/* ─── SECTION 2: GENERATOR FORM ───────────────────────────────────────── */}
      <div className={cardClasses}>
        <div className="mb-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Generate New Batch</h2>
          <p className="text-sm text-slate-500 dark:text-[#94a3b8]">Create single codes for manual dispatch or large batches for schools.</p>
        </div>

        <form onSubmit={handleGenerate} className="flex flex-col md:flex-row gap-4 items-end">
          <div className="w-full md:w-1/3">
            <label className={labelBaseClass}>Access Tier / Duration</label>
            <div className="relative">
              <select 
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className={`${inputBaseClass} appearance-none cursor-pointer`}
              >
                <option value="1 Month">1 Month</option>
                <option value="1 Term">1 Term</option>
                <option value="1 Academic Year">1 Academic Year</option>
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-slate-400">
                <ChevronDown size={16} />
              </div>
            </div>
          </div>

          <div className="w-full md:w-1/4">
            <label className={labelBaseClass}>Batch Quantity</label>
            <input 
              type="number" 
              min="1" 
              max="1000"
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
              className={inputBaseClass}
              placeholder="e.g. 50"
              required
            />
          </div>

          <div className="w-full md:w-auto flex-1">
            <button 
              type="submit"
              disabled={isGenerating || quantity < 1}
              className="w-full inline-flex h-[42px] items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#456ef4] to-[#0369a1] px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-[#456ef4]/20 transition-all hover:opacity-90 hover:shadow-[#456ef4]/40 active:scale-[0.98] disabled:cursor-wait disabled:opacity-70 dark:from-[#456ef4] dark:to-[#00c0f3] dark:shadow-[#00c0f3]/10"
            >
              {isGenerating ? (
                <>
                  <RefreshCw size={16} className="animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Ticket size={16} />
                  Generate Vouchers
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* ─── SECTION 3: VOUCHER LEDGER ───────────────────────────────────────── */}
      <div className={cardClasses}>
        {/* Table Header Actions */}
        <div className="mb-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Voucher Ledger</h2>
            <p className="text-sm text-slate-500 dark:text-[#94a3b8]">Recent access codes and redemption status (showing last 100).</p>
          </div>
          
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <button className="flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 shadow-sm transition hover:bg-slate-50 dark:border-[#2a3154] dark:bg-[#111422] dark:text-[#cbd5e1] dark:hover:bg-[#1e2338]">
              <Download size={14} />
              Export to CSV
            </button>
            <button className="flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 shadow-sm transition hover:bg-slate-50 dark:border-[#2a3154] dark:bg-[#111422] dark:text-[#cbd5e1] dark:hover:bg-[#1e2338]">
              <Printer size={14} />
              Print Batch
            </button>
          </div>
        </div>

        {/* High-Density Data Table */}
        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-[#2a3154]">
          <table className="w-full text-left text-sm text-slate-600 dark:text-[#cbd5e1]">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-[#111422] dark:text-[#94a3b8]">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold tracking-wider">Voucher Code</th>
                <th scope="col" className="px-4 py-3 font-semibold tracking-wider">Duration</th>
                <th scope="col" className="px-4 py-3 font-semibold tracking-wider">Status</th>
                <th scope="col" className="px-4 py-3 font-semibold tracking-wider">Redeemed By</th>
                <th scope="col" className="px-4 py-3 font-semibold tracking-wider">Created Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white dark:divide-[#2a3154] dark:bg-transparent">
              {vouchers.map((v) => (
                <tr key={v.id} className="transition-colors hover:bg-slate-50/50 dark:hover:bg-[#111422]/50">
                  <td className="whitespace-nowrap px-4 py-3 font-mono font-medium text-slate-900 dark:text-white">
                    <div className="flex items-center gap-2">
                      {v.code}
                      <button 
                        onClick={() => handleCopyCode(v.code, v.id)}
                        className="text-slate-400 hover:text-[#456ef4] dark:text-[#64748b] dark:hover:text-[#00c0f3] focus:outline-none focus:ring-2 focus:ring-[#456ef4]/30 rounded p-1 transition-colors"
                        title="Click to copy"
                      >
                        {copiedId === v.id ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                      </button>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {v.duration}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {v.status === 'Unused' ? (
                      <span className="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-900/20 dark:text-emerald-400">
                        Unused
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
                        Redeemed
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {v.status === 'Redeemed' ? (
                      <span className="text-slate-900 dark:text-slate-300">{v.redeemedBy}</span>
                    ) : (
                      <span className="text-slate-400 dark:text-slate-600">-</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-500 dark:text-[#94a3b8]">
                    {v.createdDate}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          
          {/* Empty State / Pagination Placeholder */}
          {vouchers.length === 0 && (
             <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
               No vouchers generated yet.
             </div>
          )}
        </div>
      </div>
      
    </div>
  );
};
