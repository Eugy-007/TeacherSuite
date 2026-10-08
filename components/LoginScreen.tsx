import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Mail, Eye, EyeOff, AlertCircle, MessageCircle } from 'lucide-react';
import { AppIconMark } from './AppIcon';
import { auth } from '../services/firebase';
import { signInWithPopup, GoogleAuthProvider, createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';

interface LoginScreenProps {
  onLogin: () => void;
}

const getFriendlyErrorMessage = (err: any) => {
  const code = err?.code || '';
  if (code === 'auth/email-already-in-use') return 'This email is already registered. Try signing in instead.';
  if (code === 'auth/invalid-email') return 'Please enter a valid email address.';
  if (code === 'auth/weak-password') return 'Password should be at least 6 characters long.';
  if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') return 'Incorrect email or password.';
  if (code === 'auth/user-not-found') return 'No account found with this email.';
  if (code === 'auth/too-many-requests') return 'Too many failed attempts. Please try again later.';
  if (code === 'auth/operation-not-allowed') return 'Email/Password sign in is not enabled in the Firebase Console. Please contact the administrator.';
  return err.message || 'Authentication failed. Please try again.';
};

// ─── Theme Icons ─────────────────────────────────────────────────────────────
const SunIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
  </svg>
);

const MoonIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
  </svg>
);

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLogin }) => {
  // ─── Theme State & Persistence ─────────────────────────────────────────────
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');

  useEffect(() => {
    const saved = localStorage.getItem('teacherSuiteTheme') as 'light' | 'dark' | null;
    const initial = saved ?? 'dark';
    setTheme(initial);
    if (initial === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      localStorage.setItem('teacherSuiteTheme', next);
      if (next === 'dark') {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
      return next;
    });
  }, []);

  // ─── Auth State ────────────────────────────────────────────────────────────
  const [isLoading, setIsLoading] = useState(false);
  const [isLoginView, setIsLoginView] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [modalMessage, setModalMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // ─── Draggable Support Widget State ────────────────────────────────────────
  const widgetRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [widgetPos, setWidgetPos] = useState({ x: 0, y: 0 });
  const [floatOffset, setFloatOffset] = useState(0);
  const dragOffset = useRef({ x: 0, y: 0 });
  const hasDragged = useRef(false);

  useEffect(() => {
    let frame: number;
    const animate = () => {
      setFloatOffset(Math.sin(Date.now() / 1200) * 4);
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, []);

  const onDragStart = useCallback((e: React.PointerEvent) => {
    e.preventDefault();
    const el = widgetRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    dragOffset.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    setWidgetPos({ x: rect.left, y: rect.top });
    setIsDragging(true);
    hasDragged.current = false;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);

    const onMove = (ev: PointerEvent) => {
      hasDragged.current = true;
      setWidgetPos({
        x: Math.max(0, Math.min(ev.clientX - dragOffset.current.x, window.innerWidth - rect.width)),
        y: Math.max(0, Math.min(ev.clientY - dragOffset.current.y, window.innerHeight - rect.height)),
      });
    };
    const onUp = () => {
      setIsDragging(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }, []);

  const preventClickAfterDrag = useCallback((e: React.MouseEvent) => {
    if (hasDragged.current) { e.preventDefault(); e.stopPropagation(); }
  }, []);

  // ─── Validation ────────────────────────────────────────────────────────────
  const emailIsValid = /^\S+@\S+\.\S+$/.test(email.trim());
  const passwordLongEnough = password.length >= 6;
  const passwordsMatch = isLoginView || password === confirmPassword;
  const canSubmit = isLoginView
    ? emailIsValid && password.length > 0 && !isLoading
    : emailIsValid && passwordLongEnough && passwordsMatch && !isLoading;

  const handleKeyDownPassword = (e: React.KeyboardEvent) => {
    setCapsLockOn(e.getModifierState('CapsLock'));
  };

  // ─── Auth Handlers ────────────────────────────────────────────────────────
  const handleGoogleSignIn = () => {
    if (!auth) {
      onLogin();
      return;
    }
    const provider = new GoogleAuthProvider();
    signInWithPopup(auth, provider)
      .then(() => {
        setIsLoading(true);
        setError(null);
        onLogin();
      })
      .catch((err: any) => {
        console.error(err);
        setError(getFriendlyErrorMessage(err));
        setIsLoading(false);
      });
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please fill in all fields');
      return;
    }
    if (!isLoginView && password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      if (auth) {
        if (isLoginView) {
          await signInWithEmailAndPassword(auth, email, password);
        } else {
          await createUserWithEmailAndPassword(auth, email, password);
        }
        onLogin();
      } else {
        onLogin();
      }
    } catch (err: any) {
      console.error(err);
      setError(getFriendlyErrorMessage(err));
      setIsLoading(false);
    }
  };

  const toggleView = () => {
    setIsLoginView(!isLoginView);
    setError(null);
    setPassword('');
    setConfirmPassword('');
  };

  return (
    <div className="relative min-h-[100dvh] w-full overflow-y-auto sm:overflow-hidden bg-[#f8fafc] dark:bg-[#090d16] text-slate-900 dark:text-white font-sans flex items-center justify-center p-4 sm:p-6 lg:p-10 transition-colors duration-300">

      {/* ── Subtle Ambient Glows ────────────────────────────────────────────── */}
      <div className="absolute top-1/4 -left-20 w-80 h-80 rounded-full bg-blue-500/10 dark:bg-blue-600/10 blur-[100px] pointer-events-none" />
      <div className="absolute bottom-1/4 -right-20 w-80 h-80 rounded-full bg-indigo-500/10 dark:bg-indigo-600/10 blur-[100px] pointer-events-none" />

      {/* ── Theme Toggle Button ─────────────────────────────────────────────── */}
      <button
        onClick={toggleTheme}
        aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        className="fixed top-5 right-5 z-50 flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white/80 text-slate-700 shadow-sm hover:bg-white hover:border-slate-300 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10 transition-colors"
      >
        {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
      </button>

      {/* ── Card Container ──────────────────────────────────────────────────── */}
      <div className="relative z-10 w-full max-w-4xl my-auto">
        <div className="w-full overflow-hidden rounded-3xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 shadow-[0_20px_60px_rgba(0,0,0,0.06)] dark:shadow-2xl grid grid-cols-1 lg:grid-cols-12">

          {/* ── LEFT PANEL: Clean Brand Hero ─────────────────────────────────── */}
          <div className="lg:col-span-5 relative flex flex-col justify-between p-6 sm:p-8 bg-gradient-to-b from-blue-50 via-indigo-50/40 to-blue-50/20 dark:from-[#131d35] dark:to-[#0d1424] border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800">
            
            {/* Logo */}
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-md shadow-blue-600/30">
                <AppIconMark size={20} />
              </div>
              <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">TeacherSuite</span>
            </div>

            {/* Content */}
            <div className="my-6 sm:my-8 space-y-2.5">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white leading-snug">
                Empowering Teachers,<br />
                <span className="text-blue-600 dark:text-blue-400">Inspiring Learners.</span>
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Curriculum lesson plans, schemes of work, quizzes, and classroom tools in one place.
              </p>
            </div>

            {/* Avatar Image */}
            <div className="w-full flex justify-center mt-auto">
              <img
                src="/3d_teachers_avatar_custom.png"
                alt="TeacherSuite Characters"
                className="w-full max-h-[220px] sm:max-h-[250px] object-contain object-bottom"
              />
            </div>

          </div>

          {/* ── RIGHT PANEL: Clean Auth Form ─────────────────────────────────── */}
          <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center bg-white dark:bg-[#0f172a]">
            <div className="w-full max-w-sm mx-auto space-y-6">
              
              {/* Header */}
              <div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                  {isLoginView ? 'Sign in to your account' : 'Create an account'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {isLoginView 
                    ? 'Welcome back! Please enter your credentials.' 
                    : 'Get started in seconds to access your lesson tools.'}
                </p>
              </div>

              {/* Error Banner */}
              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2 dark:bg-rose-500/10 dark:border-rose-500/30 dark:text-rose-300">
                  <AlertCircle size={15} className="shrink-0 text-rose-500 dark:text-rose-400" />
                  <span>{error}</span>
                </div>
              )}

              {/* Form */}
              <form onSubmit={handleEmailAuth} className="space-y-4">
                
                {/* Email */}
                <div className="space-y-1.5">
                  <label htmlFor="email" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Email address
                  </label>
                  <input
                    id="email"
                    type="email"
                    required
                    placeholder="name@school.com"
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); if (error) setError(null); }}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 outline-none transition-colors focus:bg-white focus:border-blue-600 focus:ring-1 focus:ring-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-blue-500 dark:focus:ring-blue-500"
                  />
                </div>

                {/* Password */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="password" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Password
                    </label>
                    {isLoginView && (
                      <button
                        type="button"
                        onClick={() => setModalMessage('To reset your password, please contact support@teachersuite.online or message our support team on WhatsApp.')}
                        className="text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="••••••••"
                      value={password}
                      onKeyDown={handleKeyDownPassword}
                      onChange={(e) => { setPassword(e.target.value); if (error) setError(null); }}
                      className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 outline-none transition-colors focus:bg-white focus:border-blue-600 focus:ring-1 focus:ring-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-blue-500 dark:focus:ring-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                  {capsLockOn && (
                    <p className="text-[11px] text-amber-500 dark:text-amber-400 mt-1">⚠️ Caps Lock is on</p>
                  )}
                </div>

                {/* Confirm Password (only on Sign Up) */}
                {!isLoginView && (
                  <div className="space-y-1.5">
                    <label htmlFor="confirmPassword" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Confirm password
                    </label>
                    <input
                      id="confirmPassword"
                      type="password"
                      required
                      placeholder="••••••••"
                      value={confirmPassword}
                      onChange={(e) => { setConfirmPassword(e.target.value); if (error) setError(null); }}
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 outline-none transition-colors focus:bg-white focus:border-blue-600 focus:ring-1 focus:ring-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-blue-500 dark:focus:ring-blue-500"
                    />
                  </div>
                )}

                {/* Primary Button */}
                <button
                  type="submit"
                  disabled={!canSubmit || isLoading}
                  className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed mt-2 shadow-sm"
                >
                  {isLoading ? 'Signing in...' : (isLoginView ? 'Sign in' : 'Create account')}
                </button>
              </form>

              {/* Divider */}
              <div className="relative flex items-center">
                <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                <span className="flex-shrink mx-3 text-xs text-slate-400 dark:text-slate-500">or</span>
                <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
              </div>

              {/* Google Button */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isLoading}
                className="w-full py-2.5 px-4 rounded-xl text-sm font-medium border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 shadow-xs dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors flex items-center justify-center gap-2.5"
              >
                <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google logo" className="h-4 w-4" />
                <span>Continue with Google</span>
              </button>

              {/* Toggle Login/Sign Up */}
              <p className="text-center text-xs text-slate-500 dark:text-slate-400">
                {isLoginView ? "Don't have an account? " : "Already have an account? "}
                <button
                  type="button"
                  onClick={toggleView}
                  className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
                >
                  {isLoginView ? 'Sign up' : 'Sign in'}
                </button>
              </p>

            </div>
          </div>

        </div>
      </div>

      {/* ── Simple Modal ────────────────────────────────────────────────────── */}
      {modalMessage && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-800 bg-[#0f172a] p-6 text-white shadow-2xl space-y-4 text-center">
            <h3 className="text-sm font-semibold text-white">Need Help?</h3>
            <p className="text-xs text-slate-300 leading-relaxed">{modalMessage}</p>
            <button
              type="button"
              onClick={() => setModalMessage(null)}
              className="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* ── Support Widget ──────────────────────────────────────────────────── */}
      <div
        ref={widgetRef}
        onPointerDown={onDragStart}
        className="fixed z-50 select-none touch-none"
        style={{
          bottom: isDragging ? 'auto' : undefined,
          right: isDragging ? 'auto' : undefined,
          ...(isDragging
            ? { left: widgetPos.x, top: widgetPos.y }
            : { bottom: 24, right: 24 }),
          cursor: isDragging ? 'grabbing' : 'grab',
          transition: isDragging ? 'none' : 'transform 0.3s ease-out',
          transform: isDragging ? 'scale(1.04)' : `translateY(${floatOffset}px)`,
        }}
      >
        <div className="group relative flex flex-col items-end gap-2">
          <a
            href="https://wa.me/233260876856"
            target="_blank"
            rel="noreferrer"
            onClick={preventClickAfterDrag}
            className="flex items-center gap-2.5 rounded-full px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-600/30 transition-all active:scale-95"
          >
            <MessageCircle size={16} />
            <span className="text-xs font-semibold">Help & Support</span>
          </a>

          <div className="mr-1 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
            <a
              href="mailto:admin@teachersuite.online"
              onClick={preventClickAfterDrag}
              className="flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-[11px] text-slate-300 hover:text-white"
            >
              <Mail size={11} />
              admin@teachersuite.online
            </a>
          </div>
        </div>
      </div>

    </div>
  );
};



