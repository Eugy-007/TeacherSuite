import React, { useState, useEffect } from 'react';
import { Shield, CheckCircle2, LogOut, AlertCircle, Crown, Zap, BookOpen, Calendar, X, Building2, Ticket, KeyRound, Sparkles, Check, ChevronDown, Lock, CreditCard } from 'lucide-react';
import { AppIconMark } from './AppIcon';
import { User } from 'firebase/auth';
import { doc, setDoc, onSnapshot, collection, query, where, getDocs, updateDoc, increment } from 'firebase/firestore';
import { db, functions } from '../services/firebase';
import { httpsCallable } from 'firebase/functions';

interface PaywallScreenProps {
  user: User | null;
  onSubscriptionActivated: () => void;
  onLogout: () => void;
  isExpired?: boolean;
  onClose?: () => void;
}

const PAYSTACK_PUBLIC_KEY = import.meta.env.VITE_PAYSTACK_PUBLIC_KEY || '';
const PLAN_NAME = 'TeacherSuite Pro — Monthly';

export const PaywallScreen: React.FC<PaywallScreenProps> = ({
  user,
  onSubscriptionActivated,
  onLogout,
  isExpired = false,
  onClose,
}) => {
  const [selectedPlan, setSelectedPlan] = useState<'monthly' | 'termly' | 'annual'>('termly');
  const [monthlyPrice, setMonthlyPrice] = useState<number>(45);
  const [termlyPrice, setTermlyPrice] = useState<number>(180);
  const [annualPrice, setAnnualPrice] = useState<number>(450);

  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  
  const [promoCode, setPromoCode] = useState('');
  const [promoLoading, setPromoLoading] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [promoSuccess, setPromoSuccess] = useState<string | null>(null);

  const [schoolJoinCode, setSchoolJoinCode] = useState('');
  const [schoolJoinLoading, setSchoolJoinLoading] = useState(false);
  const [schoolJoinError, setSchoolJoinError] = useState<string | null>(null);
  const [schoolJoinSuccess, setSchoolJoinSuccess] = useState<string | null>(null);

  const [activationTab, setActivationTab] = useState<'none' | 'school' | 'promo'>('none');

  const handleToggleTab = (tab: 'school' | 'promo') => {
    setSchoolJoinError(null);
    setSchoolJoinSuccess(null);
    setPromoError(null);
    setPromoSuccess(null);
    setActivationTab(prev => prev === tab ? 'none' : tab);
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const joinCodeFromUrl = params.get('join') || params.get('code');
    if (joinCodeFromUrl) {
      setSchoolJoinCode(joinCodeFromUrl.trim().toUpperCase());
      setActivationTab('school');
    }

    const unsub = onSnapshot(doc(db, 'system_config', 'subscription'), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.monthlyPriceGHS) setMonthlyPrice(Number(data.monthlyPriceGHS));
        if (data.termlyPriceGHS) setTermlyPrice(Number(data.termlyPriceGHS));
        if (data.annualPriceGHS) setAnnualPrice(Number(data.annualPriceGHS));
      }
    }, (err) => console.warn('Using default pricing. Config snapshot note:', err));

    return () => unsub();
  }, []);

  const activePriceGHS = selectedPlan === 'monthly' ? monthlyPrice : selectedPlan === 'termly' ? termlyPrice : annualPrice;
  const activeDurationDays = selectedPlan === 'monthly' ? 30 : selectedPlan === 'termly' ? 120 : 365;

  const handlePayment = async () => {
    if (!user?.email) {
      setError('No email found. Please sign out and sign in again.');
      return;
    }

    if (!PAYSTACK_PUBLIC_KEY || PAYSTACK_PUBLIC_KEY.startsWith('pk_test_xxxx')) {
      setError('Paystack has not been configured. Please contact the administrator.');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      // Dynamically import Paystack inline-js
      const PaystackModule = await import('@paystack/inline-js');
      const PaystackPop = PaystackModule.default || PaystackModule;
      const popup = new PaystackPop();

      const amountPesewas = activePriceGHS * 100;

      popup.checkout({
        key: PAYSTACK_PUBLIC_KEY,
        email: user.email,
        amount: amountPesewas,
        currency: 'GHS',
        channels: ['mobile_money', 'card', 'bank'],
        label: `${user.displayName || user.email} (${selectedPlan.toUpperCase()})`,
        onSuccess: async (transaction: any) => {
          try {
            const now = new Date();
            const expiryDate = new Date(now.getTime() + activeDurationDays * 24 * 60 * 60 * 1000);

            await setDoc(doc(db, 'users', user.uid), {
              subscription_status: true,
              last_payment_date: now.toISOString(),
              expiry_date: expiryDate.toISOString(),
              paystack_reference: transaction.reference || transaction.trxref || '',
              lastActive: now.toISOString(),
            }, { merge: true });

            setPaymentSuccess(true);
            setIsProcessing(false);

            // Brief success animation, then activate
            setTimeout(() => {
              onSubscriptionActivated();
            }, 1500);
          } catch (dbErr: any) {
            console.error('Failed to update subscription:', dbErr);
            setError('Payment received but failed to activate subscription. Please contact support with reference: ' + (transaction.reference || ''));
            setIsProcessing(false);
          }
        },
        onCancel: () => {
          setIsProcessing(false);
        },
        onError: (err: any) => {
          console.error('Paystack error:', err);
          setError('Payment failed. Please try again.');
          setIsProcessing(false);
        },
      });
    } catch (err: any) {
      console.error('Failed to load Paystack:', err);
      setError('Failed to initialize payment system. Please check your internet connection and try again.');
      setIsProcessing(false);
    }
  };

  const handleRedeemPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoCode.trim()) return;
    
    setPromoLoading(true);
    setPromoError(null);
    setPromoSuccess(null);
    
    try {
      const redeemFn = httpsCallable(functions, 'redeemPromoCode');
      const result = await redeemFn({ code: promoCode.trim().toUpperCase() });
      const data = result.data as { success: boolean; newExpiry: string; message: string };
      
      if (data.success) {
        setPromoSuccess(data.message);
        setTimeout(() => {
          onSubscriptionActivated();
        }, 2000);
      }
    } catch (err: any) {
      console.error(err);
      setPromoError(err.message || "Failed to redeem promo code.");
    } finally {
      setPromoLoading(false);
    }
  };

  const handleJoinSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolJoinCode.trim()) return;
    if (!user?.uid) {
      setSchoolJoinError("User authentication session missing.");
      return;
    }

    setSchoolJoinLoading(true);
    setSchoolJoinError(null);
    setSchoolJoinSuccess(null);

    try {
      const codeUpper = schoolJoinCode.trim().toUpperCase();
      const q = query(collection(db, 'schools'), where('joinCode', '==', codeUpper));
      const querySnap = await getDocs(q);

      if (querySnap.empty) {
        setSchoolJoinError("Invalid School Join Code. Please check with your Headteacher.");
        return;
      }

      const schoolDoc = querySnap.docs[0];
      const schoolData = schoolDoc.data();

      if (schoolData.status !== 'active') {
        setSchoolJoinError("This school license has expired or is inactive.");
        return;
      }

      const activeCount = schoolData.activeTeacherCount || 0;
      const limit = schoolData.teacherLimit || 10;
      if (activeCount >= limit) {
        setSchoolJoinError(`All ${limit} teacher seats for ${schoolData.name} are occupied. Contact your Headteacher to add seats.`);
        return;
      }

      // Increment activeTeacherCount atomically
      await updateDoc(doc(db, 'schools', schoolDoc.id), {
        activeTeacherCount: increment(1),
      });

      // Update user document
      const expiryDate = schoolData.validUntil || new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
      await setDoc(doc(db, 'users', user.uid), {
        subscription_status: true,
        school_id: schoolDoc.id,
        school_name: schoolData.name,
        school_join_code: schoolData.joinCode,
        last_payment_date: new Date().toISOString(),
        expiry_date: expiryDate,
        school_role: 'teacher',
      }, { merge: true });

      setSchoolJoinSuccess(`Successfully joined ${schoolData.name}! Access activated.`);
      setTimeout(() => {
        onSubscriptionActivated();
      }, 1500);
    } catch (err: any) {
      console.error('Error joining school:', err);
      setSchoolJoinError(err.message || "Failed to join school license.");
    } finally {
      setSchoolJoinLoading(false);
    }
  };

  const features = [
    { icon: BookOpen, text: 'Unlimited lesson plans & schemes' },
    { icon: Calendar, text: 'Weekly planner & scheduling' },
    { icon: Zap, text: 'Quiz & slide generators' },
    { icon: Shield, text: 'Handwriting scan & digitize' },
  ];

  return (
    <div className="relative w-full overflow-y-auto bg-[#030712] text-white font-sans selection:bg-amber-500 selection:text-black flex items-center justify-center p-3 sm:p-5 rounded-3xl">
      {/* Ambient Radial Background Glows */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-3xl">
        <div className="absolute -left-40 top-1/4 h-[500px] w-[500px] rounded-full bg-gradient-to-tr from-amber-500/15 via-orange-500/10 to-transparent blur-[130px]" />
        <div className="absolute -right-40 bottom-1/4 h-[500px] w-[500px] rounded-full bg-gradient-to-br from-cyan-500/15 via-indigo-600/10 to-transparent blur-[130px]" />
        <div className="absolute left-1/2 top-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-500/5 blur-[100px]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:32px_32px] opacity-50" />
      </div>

      <div className="relative z-10 w-full max-w-lg my-auto animate-fade-in py-2">
        {/* Sleek Brand Header Pill */}
        <div className="mb-5 flex items-center justify-between px-2">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-xl bg-gradient-to-br from-cyan-500/20 to-blue-600/20 border border-cyan-500/30 shadow-[0_0_15px_rgba(0,192,243,0.25)]">
              <AppIconMark size={24} />
            </div>
            <span className="text-base font-black tracking-tight bg-gradient-to-r from-white via-slate-100 to-slate-400 bg-clip-text text-transparent">
              TeacherSuite <span className="text-amber-400 text-xs font-mono font-bold">PRO</span>
            </span>
          </div>

          <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/15 text-amber-300 border border-amber-500/30 flex items-center gap-1 shadow-sm">
            <Crown size={11} className="fill-amber-400" /> {isExpired ? 'PLAN EXPIRED' : 'PRO SUITE'}
          </span>
        </div>

        {/* Main Premium Glass Card */}
        <div className="relative overflow-hidden rounded-3xl border border-slate-800/90 bg-[#080c16]/95 p-6 sm:p-7 shadow-[0_25px_80px_rgba(0,0,0,0.9)] backdrop-blur-3xl space-y-6">
          {/* Animated Ambient Top Accent Bar */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-400 via-orange-500 via-emerald-400 to-cyan-400" />

          {/* Close Button if applicable */}
          {onClose && (
            <button 
              onClick={onClose}
              className="absolute right-5 top-5 p-2 rounded-full bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-all border border-white/10 hover:scale-105"
              aria-label="Close paywall"
            >
              <X size={16} />
            </button>
          )}

          {paymentSuccess ? (
            /* Success State */
            <div className="text-center py-8">
              <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/20 ring-4 ring-emerald-400/30 shadow-[0_0_40px_rgba(16,185,129,0.3)] animate-bounce">
                <CheckCircle2 size={40} className="text-emerald-400" />
              </div>
              <h2 className="text-2xl font-black text-white">Welcome to TeacherSuite Pro!</h2>
              <p className="mt-2 text-xs text-slate-400 max-w-sm mx-auto">Your subscription is now fully active. Launching your workspace…</p>
              <div className="mt-6 h-1.5 overflow-hidden rounded-full bg-slate-900 border border-slate-800">
                <div className="h-full animate-progress-indefinite rounded-full bg-gradient-to-r from-emerald-500 to-teal-400" />
              </div>
            </div>
          ) : (
            /* Payment & Activation Screen */
            <>
              {/* Header Title Section */}
              <div className="text-center">
                <div className="relative mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500/20 via-orange-500/15 to-amber-600/5 ring-1 ring-amber-400/40 shadow-[0_0_25px_rgba(245,158,11,0.3)]">
                  <Crown size={28} className="text-amber-400 drop-shadow-[0_2px_8px_rgba(245,158,11,0.6)]" />
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                  {isExpired ? 'Subscription Expired' : 'Unlock TeacherSuite Pro'}
                </h2>
                <p className="mt-1.5 text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
                  {isExpired
                    ? 'Your subscription period has ended. Select a plan below to continue planning.'
                    : 'Get unlimited access to lesson planning, assessments, quizzes, and schemes.'}
                </p>
              </div>

              {/* Multi-Tier Plan Selector */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Select Billing Plan</span>
                  <span className="text-[10px] font-bold text-emerald-400 flex items-center gap-1">
                    <Shield size={10} /> Instant Activation
                  </span>
                </div>
                
                <div className="grid grid-cols-3 gap-2.5">
                  {/* Monthly Plan */}
                  <button
                    type="button"
                    onClick={() => setSelectedPlan('monthly')}
                    className={`relative flex flex-col justify-between p-3 sm:p-3.5 rounded-2xl border text-left transition-all duration-200 ${
                      selectedPlan === 'monthly'
                        ? 'bg-gradient-to-b from-cyan-500/20 via-[#0a1324] to-[#060b14] border-cyan-400 text-white shadow-[0_0_20px_rgba(0,192,243,0.25)] ring-1 ring-cyan-400/50 scale-[1.02]'
                        : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:bg-slate-800/50 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex justify-between items-start w-full">
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-300">Monthly</span>
                      {selectedPlan === 'monthly' && (
                        <div className="w-3.5 h-3.5 rounded-full bg-cyan-400 text-black flex items-center justify-center font-black text-[9px]">✓</div>
                      )}
                    </div>
                    
                    <div className="my-1.5">
                      <div className="flex items-baseline gap-0.5">
                        <span className="text-[9px] font-bold text-slate-400">GHS</span>
                        <span className="text-lg sm:text-xl font-black text-white">{monthlyPrice}</span>
                      </div>
                      <span className="text-[8.5px] text-slate-500 block">30 days access</span>
                    </div>

                    <span className="text-[8.5px] font-bold text-slate-400 bg-white/5 py-0.5 px-1.5 rounded-md w-fit">
                      GHS {monthlyPrice}/mo
                    </span>
                  </button>

                  {/* Termly Plan (POPULAR) */}
                  <button
                    type="button"
                    onClick={() => setSelectedPlan('termly')}
                    className={`relative flex flex-col justify-between p-3 sm:p-3.5 rounded-2xl border text-left transition-all duration-200 ${
                      selectedPlan === 'termly'
                        ? 'bg-gradient-to-b from-amber-500/25 via-[#1a140a] to-[#0e0a04] border-amber-400 text-white shadow-[0_0_25px_rgba(245,158,11,0.3)] ring-1 ring-amber-400/70 scale-[1.03]'
                        : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:bg-slate-800/50 hover:border-slate-700'
                    }`}
                  >
                    <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap">
                      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[8px] font-black bg-gradient-to-r from-amber-400 to-orange-500 text-black uppercase tracking-wider shadow-md shadow-amber-500/30">
                        <Crown size={7} /> POPULAR
                      </span>
                    </div>

                    <div className="flex justify-between items-start w-full mt-1">
                      <span className="text-[10px] font-black uppercase tracking-wider text-amber-300">Termly</span>
                      {selectedPlan === 'termly' && (
                        <div className="w-3.5 h-3.5 rounded-full bg-amber-400 text-black flex items-center justify-center font-black text-[9px]">✓</div>
                      )}
                    </div>

                    <div className="my-1.5">
                      <div className="flex items-baseline gap-0.5">
                        <span className="text-[9px] font-bold text-amber-400/80">GHS</span>
                        <span className="text-lg sm:text-xl font-black text-white">{termlyPrice}</span>
                      </div>
                      <span className="text-[8.5px] text-amber-300/80 font-medium block">4 months access</span>
                    </div>

                    <span className="text-[8.5px] font-bold text-amber-300 bg-amber-500/15 border border-amber-500/30 py-0.5 px-1.5 rounded-md w-fit">
                      GHS {(termlyPrice / 4).toFixed(1)}/mo
                    </span>
                  </button>

                  {/* Annual Plan (BEST VALUE) */}
                  <button
                    type="button"
                    onClick={() => setSelectedPlan('annual')}
                    className={`relative flex flex-col justify-between p-3 sm:p-3.5 rounded-2xl border text-left transition-all duration-200 ${
                      selectedPlan === 'annual'
                        ? 'bg-gradient-to-b from-emerald-500/25 via-[#081812] to-[#040e0a] border-emerald-400 text-white shadow-[0_0_25px_rgba(16,185,129,0.3)] ring-1 ring-emerald-400/70 scale-[1.03]'
                        : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:bg-slate-800/50 hover:border-slate-700'
                    }`}
                  >
                    <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap">
                      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[8px] font-black bg-gradient-to-r from-emerald-400 to-teal-300 text-black uppercase tracking-wider shadow-md shadow-emerald-500/30">
                        BEST VALUE
                      </span>
                    </div>

                    <div className="flex justify-between items-start w-full mt-1">
                      <span className="text-[10px] font-black uppercase tracking-wider text-emerald-300">Annual</span>
                      {selectedPlan === 'annual' && (
                        <div className="w-3.5 h-3.5 rounded-full bg-emerald-400 text-black flex items-center justify-center font-black text-[9px]">✓</div>
                      )}
                    </div>

                    <div className="my-1.5">
                      <div className="flex items-baseline gap-0.5">
                        <span className="text-[9px] font-bold text-emerald-400/80">GHS</span>
                        <span className="text-lg sm:text-xl font-black text-white">{annualPrice}</span>
                      </div>
                      <span className="text-[8.5px] text-emerald-300/80 font-medium block">12 months access</span>
                    </div>

                    <span className="text-[8.5px] font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 py-0.5 px-1.5 rounded-md w-fit">
                      GHS {(annualPrice / 12).toFixed(1)}/mo
                    </span>
                  </button>
                </div>
              </div>

              {/* Pro Feature Badges Grid */}
              <div className="pt-3 border-t border-slate-800/80">
                <p className="text-[9.5px] font-black uppercase tracking-[0.2em] text-slate-400 mb-2">Included in Pro Suite</p>
                <div className="grid grid-cols-2 gap-2">
                  {features.map(({ icon: Icon, text }) => (
                    <div key={text} className="flex items-center gap-2 p-2 rounded-xl bg-slate-900/50 border border-slate-800/60">
                      <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 shadow-inner">
                        <Icon size={12} />
                      </div>
                      <span className="text-[11px] font-medium text-slate-300 truncate">{text}</span>
                    </div>
                  ))}
                </div>
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300" role="alert">
                  <AlertCircle size={15} className="mt-0.5 shrink-0 text-red-400" />
                  <p>{error}</p>
                </div>
              )}

              {/* Glowing CTA Payment Button */}
              <div>
                <button
                  onClick={handlePayment}
                  disabled={isProcessing}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-amber-500 hover:from-amber-300 hover:via-orange-400 hover:to-amber-400 px-5 py-3.5 text-sm font-black text-slate-950 shadow-[0_8px_30px_rgba(245,158,11,0.35)] transition-all duration-200 hover:shadow-[0_10px_40px_rgba(245,158,11,0.5)] hover:scale-[1.01] active:scale-[0.99] disabled:cursor-wait disabled:opacity-70"
                >
                  {isProcessing ? (
                    <>
                      <svg className="h-4 w-4 animate-spin text-slate-950" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.4 0 0 5.4 0 12h4z" />
                      </svg>
                      <span>Connecting Paystack Checkout…</span>
                    </>
                  ) : (
                    <>
                      <Crown size={17} className="fill-slate-950" />
                      <span>
                        {isExpired 
                          ? `Renew ${selectedPlan.toUpperCase()} — GHS ${activePriceGHS}` 
                          : `Activate ${selectedPlan.toUpperCase()} — GHS ${activePriceGHS}`}
                      </span>
                    </>
                  )}
                </button>

                {/* Mobile Money & Card Payment Method Badges Strip */}
                <div className="mt-2.5 flex items-center justify-center gap-1.5 flex-wrap text-[9.5px] font-bold text-slate-400">
                  <span className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-300 border border-amber-500/20">MTN MoMo</span>
                  <span className="px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-300 border border-rose-500/20">Telecel Cash</span>
                  <span className="px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-300 border border-blue-500/20">AT Money</span>
                  <span className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-slate-700">Cards</span>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                    <Lock size={9} /> Paystack 256-Bit
                  </span>
                </div>
              </div>

              {/* Secondary Code Activation Accordion Tabs */}
              <div className="pt-3 border-t border-slate-800/80 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleTab('school')}
                    className={`flex-1 py-2 px-3 rounded-xl text-[10.5px] font-black uppercase transition-all flex items-center justify-center gap-1.5 border ${
                      activationTab === 'school'
                        ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40 shadow-sm'
                        : 'bg-slate-900/40 text-slate-400 border-slate-800 hover:text-white hover:bg-slate-800/40'
                    }`}
                  >
                    <Building2 size={13} /> School Code <ChevronDown size={12} className={`transition-transform ${activationTab === 'school' ? 'rotate-180' : ''}`} />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleToggleTab('promo')}
                    className={`flex-1 py-2 px-3 rounded-xl text-[10.5px] font-black uppercase transition-all flex items-center justify-center gap-1.5 border ${
                      activationTab === 'promo'
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 shadow-sm'
                        : 'bg-slate-900/40 text-slate-400 border-slate-800 hover:text-white hover:bg-slate-800/40'
                    }`}
                  >
                    <Ticket size={13} /> Promo Code <ChevronDown size={12} className={`transition-transform ${activationTab === 'promo' ? 'rotate-180' : ''}`} />
                  </button>
                </div>

                {/* Expanded School Code Input Form */}
                {activationTab === 'school' && (
                  <div className="p-3.5 rounded-2xl border border-cyan-500/30 bg-gradient-to-br from-cyan-500/10 to-blue-600/10 animate-fade-in space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                        <Building2 size={13} /> Join School License
                      </label>
                      <span className="text-[9px] text-slate-400">Provided by Headteacher</span>
                    </div>

                    <form onSubmit={handleJoinSchool} className="flex gap-2">
                      <input 
                        type="text" 
                        placeholder="ENTER SCHOOL CODE (E.G. HON-1358)" 
                        value={schoolJoinCode}
                        onChange={e => setSchoolJoinCode(e.target.value)}
                        className="flex-1 bg-slate-950/90 border border-cyan-500/30 rounded-xl px-3 py-2 text-xs font-mono font-bold text-cyan-300 placeholder-slate-600 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400/50 uppercase transition-all"
                      />
                      <button 
                        type="submit"
                        disabled={schoolJoinLoading || !schoolJoinCode.trim()}
                        className="bg-cyan-500 hover:bg-cyan-400 text-black px-4 py-2 rounded-xl text-xs font-black transition-all disabled:opacity-40 shrink-0 shadow-md shadow-cyan-500/20"
                      >
                        {schoolJoinLoading ? 'Verifying…' : 'Activate'}
                      </button>
                    </form>
                    {schoolJoinError && <p className="text-red-400 text-xs mt-1 font-medium">{schoolJoinError}</p>}
                    {schoolJoinSuccess && (
                      <p className="text-emerald-400 text-xs mt-1 font-medium flex items-center gap-1">
                        <CheckCircle2 size={13}/> {schoolJoinSuccess}
                      </p>
                    )}
                  </div>
                )}

                {/* Expanded Promo Code Input Form */}
                {activationTab === 'promo' && (
                  <div className="p-3.5 rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/10 to-orange-600/10 animate-fade-in space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-extrabold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                        <Ticket size={13} /> Redeem Promo / Voucher Code
                      </label>
                      <span className="text-[9px] text-slate-400">Gift & Voucher Codes</span>
                    </div>

                    <form onSubmit={handleRedeemPromo} className="flex gap-2">
                      <input 
                        type="text" 
                        placeholder="ENTER PROMO CODE" 
                        value={promoCode}
                        onChange={e => setPromoCode(e.target.value)}
                        className="flex-1 bg-slate-950/90 border border-amber-500/30 rounded-xl px-3 py-2 text-xs font-mono font-bold text-amber-300 placeholder-slate-600 focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400/50 uppercase transition-all"
                      />
                      <button 
                        type="submit"
                        disabled={promoLoading || !promoCode.trim()}
                        className="bg-amber-500 hover:bg-amber-400 text-black px-4 py-2 rounded-xl text-xs font-black transition-all disabled:opacity-40 shrink-0 shadow-md shadow-amber-500/20"
                      >
                        {promoLoading ? 'Validating…' : 'Redeem'}
                      </button>
                    </form>
                    {promoError && <p className="text-red-400 text-xs mt-1 font-medium">{promoError}</p>}
                    {promoSuccess && (
                      <p className="text-emerald-400 text-xs mt-1 font-medium flex items-center gap-1">
                        <CheckCircle2 size={13}/> {promoSuccess}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* User Account Bar & Logout */}
        <div className="mt-4 flex items-center justify-between px-2 text-xs text-slate-500">
          {user && (
            <p className="truncate max-w-[240px]">
              Signed in as <span className="font-semibold text-slate-300">{user.email}</span>
            </p>
          )}
          <button
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-400 hover:bg-slate-900 hover:text-slate-200 transition-all border border-transparent hover:border-slate-800"
          >
            <LogOut size={12} />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
};
