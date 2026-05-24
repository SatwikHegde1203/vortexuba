import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, Lock, Mail } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { ThemeToggle } from '../components/ui/ThemeToggle';
import { api } from '../services/api';

export function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [captcha, setCaptcha] = useState(null);
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [captchaLoading, setCaptchaLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadCaptcha = async () => {
    setCaptchaLoading(true);
    try {
      const currentChallenge = captcha?.challenge;
      let challenge = await api.getCaptcha();
      for (let attempt = 0; attempt < 2 && challenge.challenge === currentChallenge; attempt += 1) {
        challenge = await api.getCaptcha();
      }
      setCaptcha(challenge);
      setCaptchaAnswer('');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to load captcha.';
      setCaptcha(null);
      setError(message === 'Not Found' ? 'Captcha endpoint not found. Restart the updated backend.' : message);
    } finally {
      setCaptchaLoading(false);
    }
  };

  useEffect(() => {
    loadCaptcha();
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      const redirectTo = location.state?.from?.pathname || '/dashboard';
      navigate(redirectTo, { replace: true });
    }
  }, [isAuthenticated, navigate, location]);

  const onSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await login(email, password, {
        token: captcha?.captcha_token,
        answer: captchaAnswer,
      });
      const redirectTo = location.state?.from?.pathname || '/dashboard';
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
      loadCaptcha();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="theme-page relative flex min-h-screen items-center justify-center overflow-hidden p-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="theme-glass theme-fade relative w-full max-w-md overflow-hidden rounded-[28px] p-7"
      >
        <div className="mb-3 flex items-center justify-end">
          <ThemeToggle className="ring-1 ring-slate-300/60" />
        </div>

        <motion.div
          initial={{ scaleX: 0.7, opacity: 0 }}
          animate={{ scaleX: 1, opacity: 1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="mb-5 h-[3px] w-full rounded-full bg-gradient-to-r from-primaryA via-secondary to-accent"
        />

        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primaryA">Secure Access</p>
          <h1 className="mt-2 text-3xl font-semibold text-slate-900">Behavior Intelligence</h1>
          <p className="mt-1 text-sm text-slate-600">Sign in with your assigned role account.</p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <label className="block space-y-2">
            <span className="flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-slate-500">
              <Mail size={14} /> Email
            </span>
            <Input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              autoComplete="username"
              placeholder="Enter your user name/UserID/Email"
              required
            />
          </label>

          <label className="block space-y-2">
            <span className="flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-slate-500">
              <Lock size={14} /> Password
            </span>
            <Input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type="password"
              autoComplete="current-password"
              placeholder="Enter the password"
              required
            />
          </label>

          <div className="rounded-xl2 border border-primaryA/20 bg-primaryA/10 p-3">
            <div className="grid gap-3 sm:grid-cols-[1fr_110px_auto] sm:items-end">
              <label className="block space-y-2">
                <span className="text-xs uppercase tracking-[0.16em] text-slate-500">Captcha</span>
                <div className="rounded-xl border border-slate-200/70 px-3 py-2 font-mono text-base font-semibold text-slate-800">
                  {captchaLoading ? 'Loading...' : `${captcha?.challenge || '--'} = ?`}
                </div>
              </label>
              <label className="block space-y-2">
                <span className="text-xs uppercase tracking-[0.16em] text-slate-500">Answer</span>
                <Input value={captchaAnswer} onChange={(e) => setCaptchaAnswer(e.target.value)} inputMode="numeric" required />
              </label>
              <Button type="button" variant="secondary" onClick={loadCaptcha} disabled={captchaLoading || submitting}>
                Refresh
              </Button>
            </div>
          </div>

          {error ? (
            <div className="rounded-xl2 border border-danger/20 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</div>
          ) : null}

          <motion.div
            initial={false}
            animate={{ scale: submitting ? 0.995 : 1 }}
            transition={{ duration: 0.25 }}
          >
            <Button type="submit" className="w-full" disabled={submitting || captchaLoading || !captcha?.captcha_token}>
              <span className="inline-flex items-center gap-2">
                {submitting ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Signing in...
                  </>
                ) : (
                  'Sign in'
                )}
              </span>
            </Button>
          </motion.div>
        </form>

        <AnimatePresence>
          {submitting ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="pointer-events-none absolute inset-0 flex items-center justify-center bg-white/26 backdrop-blur-[2px]"
            >
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                className="theme-glass rounded-2xl px-5 py-3 text-sm font-medium text-slate-700"
              >
                <span className="inline-flex items-center gap-2">
                  <Loader2 size={16} className="animate-spin" />
                  Authenticating secure session
                </span>
              </motion.div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
