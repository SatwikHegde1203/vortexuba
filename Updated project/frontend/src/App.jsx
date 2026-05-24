import { useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  Activity,
  AlertTriangle,
  Bell,
  Bot,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  CircleDot,
  Clock3,
  Eye,
  FileWarning,
  Flame,
  Gauge,
  LayoutDashboard,
  LogOut,
  Moon,
  Network,
  Play,
  Radar,
  Search,
  Shield,
  ShieldAlert,
  Sparkles,
  Sun,
  UserRound,
  Users,
  Zap,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from './context/AuthContext';
import { api } from './services/api';
import { useVortexStore } from './store/useVortexStore';

const navItems = [
  { label: 'Overview', path: '/dashboard/overview', icon: LayoutDashboard },
  { label: 'Users', path: '/dashboard/users', icon: Users },
  { label: 'Alerts', path: '/dashboard/alerts', icon: ShieldAlert },
  { label: 'Analytics', path: '/dashboard/analytics', icon: BrainCircuit },
  { label: 'Incidents', path: '/dashboard/incidents', icon: FileWarning },
  { label: 'Intelligence', path: '/dashboard/intelligence', icon: Radar },
  { label: 'Simulation', path: '/dashboard/simulation', icon: Play },
];

const severityClass = {
  Critical: 'border-red-400/30 bg-red-500/15 text-red-200',
  High: 'border-red-400/25 bg-red-500/10 text-red-200',
  Medium: 'border-amber-400/30 bg-amber-500/15 text-amber-100',
  Low: 'border-emerald-400/30 bg-emerald-500/15 text-emerald-100',
};

function cx(...classes) {
  return classes.filter(Boolean).join(' ');
}

function CyberBackground() {
  return (
    <div className="cyber-backdrop pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 cyber-grid opacity-70" />
      <SmoothFlow3D />
      <div className="absolute -left-24 top-10 h-96 w-96 rounded-full bg-[#6D5DF6]/20 blur-3xl" />
      <div className="absolute right-0 top-1/4 h-[32rem] w-[32rem] rounded-full bg-[#3B82F6]/15 blur-3xl" />
      <div className="absolute bottom-0 left-1/3 h-96 w-96 rounded-full bg-[#9333EA]/15 blur-3xl" />
      <div className="scanline" />
    </div>
  );
}

function SmoothFlow3D() {
  return (
    <div className="flow-3d" aria-hidden="true">
      <div className="flow-orbit flow-orbit-a" />
      <div className="flow-orbit flow-orbit-b" />
      <div className="flow-ribbon flow-ribbon-a" />
      <div className="flow-ribbon flow-ribbon-b" />
      <span className="flow-node flow-node-a" />
      <span className="flow-node flow-node-b" />
      <span className="flow-node flow-node-c" />
    </div>
  );
}

function ThemeSwitch({ theme, onToggle }) {
  const isLight = theme === 'light';
  return (
    <button
      type="button"
      className={cx('theme-switcher', isLight && 'is-light')}
      onClick={onToggle}
      aria-label="Toggle dark and light mode"
      title="Dark / light mode"
    >
      <span className="theme-switcher-track">
        <span className="theme-switcher-thumb">
          {isLight ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </span>
      </span>
    </button>
  );
}

function useVortexTheme() {
  const [theme, setTheme] = useState(() => localStorage.getItem('vortex-theme') || 'dark');

  useEffect(() => {
    document.body.dataset.theme = theme;
    localStorage.setItem('vortex-theme', theme);
  }, [theme]);

  return {
    theme,
    toggleTheme: () => setTheme((current) => (current === 'dark' ? 'light' : 'dark')),
  };
}

function Brand({ compact = false }) {
  return (
    <div className="flex items-center gap-3">
      <div className="relative grid h-11 w-11 place-items-center rounded-2xl border border-cyan-300/30 bg-cyan-300/10 shadow-[0_0_30px_rgba(59,130,246,0.25)]">
        <Shield className="h-6 w-6 text-cyan-200" />
        <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-emerald-400 shadow-[0_0_14px_rgba(34,197,94,0.9)]" />
      </div>
      {!compact && (
        <div>
          <p className="text-base font-black tracking-tight text-white">VortexUBA</p>
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-cyan-200/70">Insider Threat AI</p>
        </div>
      )}
    </div>
  );
}

function GlassCard({ children, className = '', hover = true }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45 }}
      className={cx('glass-panel rounded-2xl p-5', hover && 'hover-glow', className)}
    >
      {children}
    </motion.div>
  );
}

function MetricCard({ icon: Icon, label, value, detail, tone = 'cyan' }) {
  const colors = {
    cyan: 'from-cyan-400/25 to-blue-500/10 text-cyan-200',
    purple: 'from-violet-400/25 to-fuchsia-500/10 text-violet-200',
    amber: 'from-amber-400/25 to-orange-500/10 text-amber-100',
    red: 'from-red-400/25 to-pink-500/10 text-red-100',
    green: 'from-emerald-400/25 to-teal-500/10 text-emerald-100',
  };
  return (
    <GlassCard className="min-h-[128px]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-400">{label}</p>
          <p className="mt-2 text-2xl font-black text-white">{value}</p>
          <p className="mt-2 text-xs text-slate-400">{detail}</p>
        </div>
        <div className={cx('rounded-2xl bg-gradient-to-br p-3', colors[tone])}>
          <Icon className="h-6 w-6" />
        </div>
      </div>
    </GlassCard>
  );
}

function Badge({ children, tone = 'Medium' }) {
  return (
    <span className={cx('inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-bold', severityClass[tone] || severityClass.Medium)}>
      {children}
    </span>
  );
}

function LandingPage() {
  const features = [
    ['AI/ML Detection', BrainCircuit, 'Ensemble behavioral models spot subtle insider drift before policy controls fire.'],
    ['Real-Time Monitoring', Activity, 'Live alert ingestion, ITS refresh, and SOC timelines keep triage moving.'],
    ['User Intelligence', UserRound, 'Baseline-aware identity context makes every score explainable and auditable.'],
    ['Threat Analytics', Network, 'Risk trends, coverage metrics, and threat-chain correlation in one command surface.'],
  ];
  return (
    <main className="min-h-screen text-white">
      <CyberBackground />
      <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6">
        <Brand />
        <nav className="hidden items-center gap-6 text-sm text-slate-300 md:flex">
          <a href="#features">Features</a>
          <a href="#stats">Accuracy</a>
          <Link to="/login" className="neon-button px-5 py-2.5">SOC Login</Link>
        </nav>
      </header>
      <section className="mx-auto grid min-h-[calc(100vh-92px)] max-w-7xl items-center gap-10 px-6 pb-14 pt-6 lg:grid-cols-[1fr_0.78fr]">
        <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/10 px-4 py-2 text-sm font-semibold text-cyan-100">
            <Sparkles className="h-4 w-4" /> Enterprise UEBA Command Platform
          </div>
          <h1 className="max-w-4xl text-4xl font-black leading-tight tracking-tight md:text-5xl">
            Detect Insider Threats Before They Strike
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-300">
            VortexUBA blends supervised and unsupervised AI with live SOC workflows to detect anomalous behavior,
            prioritize risk, and accelerate incident response.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link to="/login" className="neon-button px-6 py-3 text-sm font-black">Get Started</Link>
            <button className="rounded-xl border border-white/10 bg-white/5 px-6 py-3 text-sm font-bold text-white backdrop-blur hover:border-cyan-300/40 hover:bg-cyan-300/10">Watch Demo</button>
          </div>
        </motion.div>
        <LiveThreatPreview />
      </section>
      <section id="stats" className="mx-auto grid max-w-7xl gap-4 px-6 pb-12 md:grid-cols-3">
        {[
          ['94.5%', 'Detection Accuracy'],
          ['<1s', 'Response Time'],
          ['10K+', 'Users Protected'],
        ].map(([value, label]) => (
          <GlassCard key={label} className="text-center">
            <p className="text-3xl font-black text-white">{value}</p>
            <p className="mt-2 text-sm uppercase tracking-[0.2em] text-cyan-100/70">{label}</p>
          </GlassCard>
        ))}
      </section>
      <section id="features" className="mx-auto grid max-w-7xl gap-4 px-6 pb-20 md:grid-cols-4">
        {features.map(([title, Icon, copy]) => (
          <GlassCard key={title}>
            <Icon className="mb-5 h-8 w-8 text-cyan-200" />
            <h3 className="text-lg font-black text-white">{title}</h3>
            <p className="mt-3 text-sm leading-6 text-slate-400">{copy}</p>
          </GlassCard>
        ))}
      </section>
    </main>
  );
}

function LiveThreatPreview() {
  const rows = [
    ['ALT-9482', 'Critical', 'Unmanaged device credential use'],
    ['ALT-9479', 'Critical', 'Sensitive archive staged'],
    ['ALT-9468', 'High', 'Off-hours repository clone'],
    ['ALT-9442', 'Medium', 'External email burst'],
  ];
  return (
    <GlassCard className="relative overflow-hidden p-0">
      <div className="border-b border-white/10 p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-cyan-200/70">Live Threat Activity</p>
            <h2 className="mt-2 text-xl font-black text-white">SOC Signal Feed</h2>
          </div>
          <span className="flex items-center gap-2 rounded-full bg-emerald-400/10 px-3 py-1 text-xs font-bold text-emerald-200">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" /> Active
          </span>
        </div>
      </div>
      <div className="space-y-3 p-5">
        {rows.map(([id, sev, title], index) => (
          <motion.div
            key={id}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.12 }}
            className="rounded-xl border border-white/10 bg-white/[0.04] p-4"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="font-mono text-sm text-cyan-100">{id}</p>
              <Badge tone={sev}>{sev}</Badge>
            </div>
            <p className="mt-2 text-sm text-slate-300">{title}</p>
          </motion.div>
        ))}
      </div>
    </GlassCard>
  );
}

function LoginPage() {
  const { login, isAuthenticated, role } = useAuth();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useVortexTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [captcha, setCaptcha] = useState(null);
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [captchaLoading, setCaptchaLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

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
    } catch (error) {
      setCaptcha(null);
      toast.error(error.message === 'Not Found' ? 'Captcha endpoint not found. Restart the updated backend.' : error.message || 'Could not load captcha');
    } finally {
      setCaptchaLoading(false);
    }
  };

  useEffect(() => {
    loadCaptcha();
  }, []);

  if (isAuthenticated) return <Navigate to={role === 'user' ? '/user-portal' : '/dashboard/overview'} replace />;

  const submit = async (event) => {
    event.preventDefault();
    if (!captcha?.captcha_token || !captchaAnswer.trim()) {
      toast.error('Complete the captcha to continue');
      return;
    }
    setSubmitting(true);
    try {
      const response = await login(email, password, {
        token: captcha.captcha_token,
        answer: captchaAnswer,
      });
      toast.success('SOC session established');
      navigate(response.role === 'user' ? '/user-portal' : '/dashboard/overview', { replace: true });
    } catch (error) {
      toast.error(error.message || 'Login failed');
      loadCaptcha();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="grid min-h-screen place-items-center px-6 py-10 text-white">
      <CyberBackground />
      <div className="absolute right-6 top-6 z-20 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-3 backdrop-blur-2xl">
        <span className="hidden text-xs font-black uppercase tracking-[0.2em] text-cyan-200/70 sm:inline">
          {theme === 'light' ? 'Light Mode' : 'Dark Mode'}
        </span>
        <ThemeSwitch theme={theme} onToggle={toggleTheme} />
      </div>
      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-white/10 bg-white/[0.04] shadow-2xl backdrop-blur-2xl lg:grid-cols-[0.9fr_1.1fr]">
        <div className="relative min-h-[520px] border-r border-white/10 bg-gradient-to-br from-[#6D5DF6]/25 via-[#0F172A]/50 to-[#3B82F6]/20 p-8">
          <Brand />
          <div className="absolute bottom-8 left-8 right-8">
            <p className="text-sm font-bold uppercase tracking-[0.24em] text-cyan-100/70">SentinelIQ SOC Node</p>
            <h1 className="mt-4 text-3xl font-black leading-tight">Identity risk control for high-stakes environments.</h1>
            <div className="mt-8 grid grid-cols-2 gap-3">
              <GlassCard className="p-4">
                <p className="text-2xl font-black">94.5%</p>
                <p className="mt-1 text-xs text-slate-400">Detection accuracy</p>
              </GlassCard>
              <GlassCard className="p-4">
                <p className="text-2xl font-black">&lt;1s</p>
                <p className="mt-1 text-xs text-slate-400">Response time</p>
              </GlassCard>
            </div>
          </div>
        </div>
        <form onSubmit={submit} className="p-8 md:p-12">
          <div className="mb-8">
            <p className="text-sm font-bold uppercase tracking-[0.24em] text-cyan-100/70">Authentication</p>
            <h2 className="mt-3 text-2xl font-black">Enter Command Console</h2>
            <p className="mt-2 text-sm text-slate-400">Demo admin: admin@system.com / admin123</p>
          </div>
          <label className="space-y-2 text-sm font-semibold text-slate-300">
            <span>Username</span>
            <input
              className="field"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
              placeholder="Enter your user name/UserID/Email"
            />
          </label>
          <label className="mt-5 block space-y-2 text-sm font-semibold text-slate-300">
            <span>Password</span>
            <input
              className="field"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type="password"
              autoComplete="current-password"
              placeholder="Enter the password"
            />
          </label>
          <div className="mt-5 rounded-2xl border border-cyan-300/20 bg-cyan-300/10 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <label className="block flex-1 space-y-2 text-sm font-semibold text-slate-300">
                <span>Captcha</span>
                <div className="flex min-h-[46px] items-center rounded-xl border border-white/10 bg-white/[0.04] px-4 font-mono text-lg font-black text-cyan-100">
                  {captchaLoading ? 'Loading...' : `${captcha?.challenge || '--'} = ?`}
                </div>
              </label>
              <label className="block w-full space-y-2 text-sm font-semibold text-slate-300 sm:w-36">
                <span>Answer</span>
                <input
                  className="field text-center"
                  value={captchaAnswer}
                  onChange={(e) => setCaptchaAnswer(e.target.value)}
                  inputMode="numeric"
                  autoComplete="off"
                  required
                />
              </label>
              <button
                type="button"
                className="rounded-xl border border-cyan-300/20 bg-cyan-300/10 px-4 py-3 text-sm font-black text-cyan-100 disabled:opacity-50"
                onClick={loadCaptcha}
                disabled={captchaLoading || submitting}
              >
                Refresh
              </button>
            </div>
          </div>
          <button disabled={submitting || captchaLoading || !captcha?.captcha_token} className="neon-button mt-8 w-full py-3 font-black">
            {submitting ? 'Validating...' : 'Login'}
          </button>
        </form>
      </div>
    </main>
  );
}

function Protected({ children, userOnly = false }) {
  const { isAuthenticated, role, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (userOnly && role !== 'user') return <Navigate to="/dashboard/overview" replace />;
  if (!userOnly && role === 'user') return <Navigate to="/user-portal" replace />;
  return children;
}

function LoadingScreen() {
  return (
    <div className="grid min-h-screen place-items-center text-white">
      <CyberBackground />
      <div className="flex items-center gap-3 rounded-2xl border border-cyan-300/20 bg-white/[0.04] px-5 py-4 backdrop-blur">
        <span className="h-3 w-3 animate-ping rounded-full bg-cyan-300" />
        Initializing VortexUBA...
      </div>
    </div>
  );
}

function AppShell({ children }) {
  const { logout, user } = useAuth();
  const { hydrate } = useVortexStore();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useVortexTheme();

  useEffect(() => {
    hydrate();
    const id = setInterval(hydrate, 30000);
    return () => clearInterval(id);
  }, [hydrate]);

  return (
    <div className="min-h-screen text-white">
      <CyberBackground />
      <header className="app-header sticky top-0 z-30 border-b border-white/10 bg-[#0F172A]/75 backdrop-blur-2xl">
        <div className="flex h-18 items-center justify-between px-4 py-3 lg:px-6">
          <div className="flex items-center gap-4">
            <Brand />
            <span className="hidden rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3 py-1 text-xs font-black uppercase tracking-[0.2em] text-cyan-100 md:inline-flex">
              SentinelIQ SOC
            </span>
            <span className="hidden items-center gap-2 text-sm text-emerald-200 md:flex">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" /> Active Monitoring
            </span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeSwitch theme={theme} onToggle={toggleTheme} />
            <button className="icon-button" title="Notifications"><Bell className="h-5 w-5" /></button>
            <button className="hidden items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-slate-200 md:flex">
              <UserRound className="h-4 w-4" /> {user?.email || 'Admin'} <ChevronDown className="h-4 w-4" />
            </button>
            <button
              className="icon-button"
              title="Logout"
              onClick={() => {
                logout();
                navigate('/login', { replace: true });
              }}
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>
      <aside className="module-bar sticky top-[73px] z-20 border-b border-white/10 bg-white/[0.035] px-4 py-3 backdrop-blur-2xl lg:px-6">
        <nav className="flex gap-2 overflow-x-auto pb-1">
          {navItems.map(({ label, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              className={({ isActive }) =>
                cx(
                  'module-nav-item flex shrink-0 items-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold transition',
                  isActive ? 'is-active bg-cyan-300/15 text-cyan-100 shadow-[0_0_24px_rgba(59,130,246,0.12)]' : 'text-slate-400 hover:bg-white/[0.05] hover:text-white'
                )
              }
            >
              <Icon className="h-5 w-5" /> {label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div>
        <main className="p-4 lg:p-6">
          <div className="pointer-events-none absolute right-6 top-36 hidden h-52 w-52 rounded-full border border-cyan-300/10 bg-cyan-300/5 blur-sm lg:block" />
          <AnimatePresence mode="wait">
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }}>
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}

function PageTitle({ eyebrow, title, copy }) {
  return (
    <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
      <div>
        <p className="text-xs font-black uppercase tracking-[0.24em] text-cyan-200/70">{eyebrow}</p>
        <h1 className="mt-2 text-2xl font-black tracking-tight text-white md:text-3xl">{title}</h1>
        {copy && <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">{copy}</p>}
      </div>
      <div className="flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-300/10 px-4 py-2 text-sm font-bold text-emerald-100">
        <CircleDot className="h-4 w-4 animate-pulse" /> Live feed synced
      </div>
    </div>
  );
}

function OverviewPage() {
  const { dashboard } = useVortexStore();
  const { metrics, trend, distribution, users, alerts } = dashboard;
  return (
    <>
      <PageTitle eyebrow="Command Overview" title="Insider Threat Operations" copy="Real-time UEBA risk, active insider threat signals, and analyst-ready context across the enterprise." />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <MetricCard icon={Users} label="Total Users" value={metrics.totalUsers.toLocaleString()} detail="Protected identities" tone="purple" />
        <MetricCard icon={Flame} label="High Risk Users" value={metrics.highRiskUsers} detail="+7 in 24h" tone="red" />
        <MetricCard icon={AlertTriangle} label="Alerts Today" value={metrics.alertsToday} detail="Live SOC queue" tone="amber" />
        <MetricCard icon={Gauge} label="Average ITS Score" value={metrics.averageItsScore} detail="Ensemble weighted" tone="cyan" />
        <MetricCard icon={Zap} label="Active Threats" value={metrics.activeThreats} detail="Requires triage" tone="green" />
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-[1.4fr_0.8fr]">
        <GlassCard>
          <h2 className="mb-4 text-lg font-black">ITS Score Trend</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend}>
                <defs>
                  <linearGradient id="itsGlow" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.6} />
                    <stop offset="95%" stopColor="#6D5DF6" stopOpacity={0.04} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--chart-grid)" />
                <XAxis dataKey="day" stroke="var(--chart-axis)" />
                <YAxis stroke="var(--chart-axis)" />
                <Tooltip contentStyle={{ background: 'var(--tooltip-bg)', border: '1px solid var(--tooltip-border)', color: 'var(--text-strong)' }} />
                <Area type="monotone" dataKey="score" stroke="#3B82F6" fill="url(#itsGlow)" strokeWidth={3} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>
        <GlassCard>
          <h2 className="mb-4 text-lg font-black">Risk Distribution</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={distribution} dataKey="value" innerRadius={68} outerRadius={104} paddingAngle={4}>
                  {distribution.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                </Pie>
                <Tooltip contentStyle={{ background: 'var(--tooltip-bg)', border: '1px solid var(--tooltip-border)', color: 'var(--text-strong)' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <RiskyUsers users={users} />
        <RecentAlerts alerts={alerts} />
        <ThreatTimeline />
      </div>
    </>
  );
}

function RiskyUsers({ users }) {
  return (
    <GlassCard>
      <h2 className="mb-4 text-lg font-black">Top Risky Users</h2>
      <div className="space-y-3">
        {users.slice(0, 5).map((user) => (
          <div key={user.user_id} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.035] p-3">
            <div>
              <p className="font-bold text-white">{user.full_name}</p>
              <p className="text-xs text-slate-400">{user.department} - {user.role}</p>
            </div>
            <Badge tone={user.risk_level}>{user.risk_score}</Badge>
          </div>
        ))}
      </div>
    </GlassCard>
  );
}

function RecentAlerts({ alerts }) {
  return (
    <GlassCard>
      <h2 className="mb-4 text-lg font-black">Recent Alerts</h2>
      <div className="space-y-3">
        {alerts.slice(0, 5).map((alert) => (
          <div key={alert.id} className="rounded-xl border border-white/10 bg-white/[0.035] p-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-cyan-200">{alert.id}</span>
              <Badge tone={alert.severity}>{alert.severity}</Badge>
            </div>
            <p className="mt-2 text-sm text-slate-200">{alert.title}</p>
          </div>
        ))}
      </div>
    </GlassCard>
  );
}

function ThreatTimeline() {
  const events = ['Baseline drift detected', 'Privilege scope expanded', 'Sensitive files staged', 'External transfer blocked'];
  return (
    <GlassCard>
      <h2 className="mb-4 text-lg font-black">Threat Timeline</h2>
      <div className="space-y-4">
        {events.map((event, index) => (
          <div key={event} className="flex gap-3">
            <div className="mt-1 h-3 w-3 rounded-full bg-cyan-300 shadow-[0_0_18px_rgba(34,211,238,0.9)]" />
            <div>
              <p className="font-bold text-white">{event}</p>
              <p className="text-xs text-slate-400">{index * 7 + 2} min ago</p>
            </div>
          </div>
        ))}
      </div>
    </GlassCard>
  );
}

function UsersPage() {
  const { dashboard, setSelectedUserId } = useVortexStore();
  const [query, setQuery] = useState('');
  const [risk, setRisk] = useState('All');
  const filtered = dashboard.users.filter((user) => {
    const matchesQuery = `${user.full_name} ${user.department} ${user.role}`.toLowerCase().includes(query.toLowerCase());
    return matchesQuery && (risk === 'All' || user.risk_level === risk);
  });
  return (
    <>
      <PageTitle eyebrow="Identity Monitoring" title="Enterprise User Monitoring" copy="Search, filter, and inspect user risk posture with color-coded ITS severity." />
      <GlassCard>
        <div className="mb-4 flex flex-col gap-3 md:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
            <input className="field pl-10" placeholder="Search user, role, department" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <select className="field md:w-48" value={risk} onChange={(e) => setRisk(e.target.value)}>
            {['All', 'Critical', 'High', 'Medium', 'Low'].map((item) => <option key={item}>{item}</option>)}
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="text-xs uppercase tracking-[0.16em] text-slate-500">
              <tr>{['User', 'Role', 'Department', 'ITS Score', 'Risk Level', 'Last Activity', 'Actions'].map((h) => <th key={h} className="border-b border-white/10 py-3">{h}</th>)}</tr>
            </thead>
            <tbody>
              {filtered.map((user) => (
                <tr key={user.user_id} className="border-b border-white/5 text-slate-300">
                  <td className="py-4 font-bold text-white">{user.full_name}<p className="font-mono text-xs text-cyan-200">{user.user_id}</p></td>
                  <td>{user.role}</td>
                  <td>{user.department}</td>
                  <td className="font-black text-white">{user.risk_score}</td>
                  <td><Badge tone={user.risk_level}>{user.risk_level}</Badge></td>
                  <td>{user.last_seen}</td>
                  <td>
                    <Link onClick={() => setSelectedUserId(user.user_id)} to="/dashboard/intelligence" className="inline-flex items-center gap-2 rounded-xl border border-cyan-300/20 bg-cyan-300/10 px-3 py-2 font-bold text-cyan-100">
                      <Eye className="h-4 w-4" /> View profile
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </>
  );
}

function IntelligencePage() {
  const { dashboard, selectedUserId, setSelectedUserId } = useVortexStore();
  const sortedUsers = [...dashboard.users].sort((a, b) => a.full_name.localeCompare(b.full_name));
  const user = dashboard.users.find((item) => item.user_id === selectedUserId) || dashboard.users[0];
  const userAlerts = dashboard.alerts.filter((alert) => alert.user_id === user?.user_id);
  const featureData = [
    { name: 'Off-hours', value: 86 },
    { name: 'Downloads', value: 78 },
    { name: 'External Email', value: 64 },
    { name: 'Privilege', value: 58 },
    { name: 'Device Trust', value: 46 },
  ];
  return (
    <>
      <PageTitle eyebrow="User Intelligence" title="Behavioral Analytics Profile" copy="Explainable identity risk with baseline drift, feature importance, and top anomaly patterns." />
      <GlassCard className="mb-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.2em] text-cyan-200/70">User Selector</p>
            <h2 className="mt-2 text-lg font-black text-white">Select Monitored Identity</h2>
            <p className="mt-1 text-sm text-slate-400">{sortedUsers.length} users available from the database feed</p>
          </div>
          <div className="w-full lg:max-w-xl">
            <select
              className="field"
              value={user?.user_id || ''}
              onChange={(event) => setSelectedUserId(event.target.value)}
            >
              {sortedUsers.map((item) => (
                <option key={item.user_id} value={item.user_id}>
                  {item.full_name} - {item.user_id} - {item.department} - {item.risk_level}
                </option>
              ))}
            </select>
          </div>
        </div>
      </GlassCard>
      <div className="grid gap-4 xl:grid-cols-[0.8fr_1.2fr]">
        <GlassCard>
          <div className="flex items-center gap-4">
            <div className="grid h-16 w-16 place-items-center rounded-2xl bg-cyan-300/10 text-cyan-100"><UserRound className="h-8 w-8" /></div>
            <div>
              <h2 className="text-xl font-black">{user.full_name}</h2>
              <p className="text-sm text-slate-400">{user.user_id} - {user.department} - {user.role}</p>
            </div>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <MetricMini label="ITS Score" value={user.risk_score} />
            <MetricMini label="Risk Level" value={user.risk_level} />
          </div>
          <div className="mt-6 space-y-4">
            {['Behavioral patterns', 'Work hour compliance', 'Data access behavior', 'Email pattern analysis'].map((label, index) => (
              <div key={label}>
                <div className="mb-2 flex justify-between text-sm"><span>{label}</span><span>{86 - index * 9}%</span></div>
                <div className="h-2 rounded-full bg-white/10"><motion.div initial={{ width: 0 }} animate={{ width: `${86 - index * 9}%` }} className="h-full rounded-full bg-gradient-to-r from-[#6D5DF6] to-[#3B82F6]" /></div>
              </div>
            ))}
          </div>
        </GlassCard>
        <GlassCard>
          <h2 className="mb-4 text-lg font-black">Risk Trend Over 30 Days</h2>
          <div className="h-72"><ResponsiveContainer width="100%" height="100%"><LineChart data={dashboard.trend}><CartesianGrid stroke="rgba(255,255,255,0.06)" /><XAxis dataKey="day" stroke="#94A3B8" /><YAxis stroke="#94A3B8" /><Tooltip contentStyle={{ background: '#111827', border: '1px solid rgba(255,255,255,0.1)' }} /><Line type="monotone" dataKey="score" stroke="#9333EA" strokeWidth={3} dot={{ fill: '#3B82F6' }} /></LineChart></ResponsiveContainer></div>
        </GlassCard>
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_0.9fr]">
        <GlassCard>
          <h2 className="mb-4 text-lg font-black">Feature Importance</h2>
          <div className="h-72"><ResponsiveContainer width="100%" height="100%"><BarChart data={featureData}><CartesianGrid stroke="rgba(255,255,255,0.06)" /><XAxis dataKey="name" stroke="#94A3B8" /><YAxis stroke="#94A3B8" /><Tooltip contentStyle={{ background: '#111827', border: '1px solid rgba(255,255,255,0.1)' }} /><Bar dataKey="value" fill="#3B82F6" radius={[8, 8, 0, 0]} /></BarChart></ResponsiveContainer></div>
        </GlassCard>
        <GlassCard>
          <h2 className="mb-4 text-lg font-black">Top Anomalies</h2>
          {['Off-hours logons', 'Large file downloads', 'External emails'].map((item, index) => (
            <div key={item} className="mb-3 rounded-xl border border-white/10 bg-white/[0.035] p-4">
              <p className="font-bold">{item}</p>
              <p className="mt-1 text-sm text-slate-400">Model confidence {94 - index * 8}%</p>
            </div>
          ))}
        </GlassCard>
      </div>
      <GlassCard className="mt-4">
        <div className="mb-4 flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div>
            <h2 className="text-lg font-black">Detected Alerts For This User</h2>
            <p className="mt-1 text-sm text-slate-400">{userAlerts.length} alert{userAlerts.length === 1 ? '' : 's'} mapped to {user?.user_id}</p>
          </div>
          <Badge tone={userAlerts.some((alert) => alert.severity === 'Critical') ? 'Critical' : userAlerts.some((alert) => alert.severity === 'High') ? 'High' : 'Medium'}>
            User Alert Feed
          </Badge>
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          {(userAlerts.length ? userAlerts : [{ id: 'NO-ALERTS', title: 'No active alerts detected for this user', timestamp: 'Current window', risk_score: 0, severity: 'Low', tags: ['baseline-normal'] }]).slice(0, 8).map((alert) => (
            <div key={alert.id} className="rounded-2xl border border-white/10 bg-white/[0.035] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs text-cyan-200">{alert.id}</span>
                <Badge tone={alert.severity}>{alert.severity}</Badge>
              </div>
              <p className="mt-3 font-bold text-white">{alert.title}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span>{alert.timestamp}</span>
                <span>Risk {alert.risk_score}</span>
                {alert.tags?.map((tag) => (
                  <span key={tag} className="rounded-full bg-white/10 px-2 py-1 text-slate-300">{tag}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </GlassCard>
    </>
  );
}

function MetricMini({ label, value }) {
  return <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4"><p className="text-xs text-slate-400">{label}</p><p className="mt-2 text-xl font-black text-white">{value}</p></div>;
}

function AlertsPage() {
  const { dashboard, convertAlertToIncident } = useVortexStore();
  const [busyId, setBusyId] = useState(null);

  const convertAlert = async (alert) => {
    setBusyId(alert.id);
    try {
      const result = await convertAlertToIncident(alert.id);
      if (result.alreadyConverted) {
        toast.success(`${alert.id} is already in the incident queue`);
      } else {
        toast.success(`${alert.id} converted to ${result.incident.id}`);
      }
    } catch (error) {
      toast.error(error.message || 'Could not convert alert');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <PageTitle eyebrow="Alert Management" title="SOC Threat Alerts Feed" copy="Live insider threat detections with severity, tags, risk score, and incident conversion workflow." />
      <div className="grid gap-4">
        {dashboard.alerts.map((alert) => (
          <GlassCard key={alert.id} className="relative overflow-hidden">
            <div className={cx('absolute left-0 top-0 h-full w-1', alert.severity === 'Critical' ? 'bg-red-400' : 'bg-amber-400')} />
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono text-sm text-cyan-200">{alert.id}</span>
                  <Badge tone={alert.severity}>{alert.severity}</Badge>
                  <span className="text-sm text-slate-400">{alert.timestamp}</span>
                </div>
                <h2 className="mt-3 text-xl font-black text-white">{alert.title}</h2>
                <p className="mt-2 text-sm text-slate-400">User ID {alert.user_id} - Risk score {alert.risk_score}</p>
                <div className="mt-3 flex flex-wrap gap-2">{alert.tags.map((tag) => <span key={tag} className="rounded-full bg-white/10 px-2.5 py-1 text-xs text-slate-300">{tag}</span>)}</div>
                {alert.incident_id && (
                  <p className="mt-3 inline-flex items-center gap-2 rounded-full border border-emerald-300/25 bg-emerald-300/10 px-3 py-1 text-xs font-black text-emerald-100">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Converted to {alert.incident_id}
                  </p>
                )}
              </div>
              <button
                onClick={() => convertAlert(alert)}
                disabled={busyId === alert.id || alert.status === 'CONVERTED'}
                className="neon-button px-5 py-3 text-sm font-black"
              >
                {busyId === alert.id ? 'Converting...' : alert.status === 'CONVERTED' ? 'Converted' : 'Convert to Incident'}
              </button>
            </div>
          </GlassCard>
        ))}
      </div>
    </>
  );
}

function IncidentsPage() {
  const { dashboard, startIncident, resolveIncident, reopenIncident } = useVortexStore();
  const [active, setActive] = useState(null);
  const [notes, setNotes] = useState('');
  const [busyId, setBusyId] = useState(null);
  const stats = [
    ['Open', dashboard.incidents.filter((i) => i.status === 'OPEN').length],
    ['In Process', dashboard.incidents.filter((i) => i.status === 'IN PROCESS' || i.status === 'IN PROGRESS').length],
    ['Resolved', dashboard.incidents.filter((i) => i.status === 'RESOLVED').length],
  ];

  const runWorkflow = async (incident, action) => {
    setBusyId(incident.id);
    try {
      if (action === 'start') {
        await startIncident(incident.id);
        toast.success(`${incident.id} moved to in process`);
      }
      if (action === 'reopen') {
        await reopenIncident(incident.id);
        toast.success(`${incident.id} reopened`);
      }
    } finally {
      setBusyId(null);
    }
  };

  const submitResolution = async () => {
    if (!active) return;
    setBusyId(active.id);
    try {
      await resolveIncident(active.id, notes);
      toast.success('Incident resolved');
      setActive(null);
      setNotes('');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <PageTitle eyebrow="Incident Management" title="Incident Response Dashboard" copy="Track open cases, workflow state, severity, ownership, and resolution notes." />
      <div className="mb-4 grid gap-4 md:grid-cols-3">{stats.map(([label, value]) => <MetricCard key={label} icon={FileWarning} label={label} value={value} detail="Incident workflow" tone={label === 'Open' ? 'red' : label === 'Resolved' ? 'green' : 'amber'} />)}</div>
      <GlassCard>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="text-xs uppercase tracking-[0.16em] text-slate-500">
              <tr>{['Incident', 'User', 'Severity', 'Status', 'Owner', 'Actions'].map((h) => <th key={h} className="border-b border-white/10 py-3">{h}</th>)}</tr>
            </thead>
            <tbody>
              {dashboard.incidents.map((incident) => {
                const status = incident.status === 'IN PROGRESS' ? 'IN PROCESS' : incident.status;
                const busy = busyId === incident.id;
                return (
                  <tr key={incident.id} className="border-b border-white/5 text-slate-300">
                    <td className="py-4 font-bold text-white">
                      {incident.title}
                      <p className="font-mono text-xs text-cyan-200">{incident.id}</p>
                    </td>
                    <td>{incident.user_id}</td>
                    <td><Badge tone={incident.severity}>{incident.severity}</Badge></td>
                    <td><span className="rounded-full bg-white/10 px-3 py-1 text-xs font-black">{status}</span></td>
                    <td>{incident.owner}</td>
                    <td>
                      <div className="flex flex-wrap gap-2">
                        {status === 'OPEN' && (
                          <button
                            className="rounded-xl border border-cyan-300/20 bg-cyan-300/10 px-3 py-2 font-bold text-cyan-100 disabled:opacity-50"
                            disabled={busy}
                            onClick={() => runWorkflow(incident, 'start')}
                          >
                            Start
                          </button>
                        )}
                        {status !== 'RESOLVED' && (
                          <button
                            className="rounded-xl border border-emerald-300/20 bg-emerald-300/10 px-3 py-2 font-bold text-emerald-100 disabled:opacity-50"
                            disabled={busy}
                            onClick={() => setActive(incident)}
                          >
                            Resolve
                          </button>
                        )}
                        {status === 'RESOLVED' && (
                          <button
                            className="rounded-xl border border-amber-300/20 bg-amber-300/10 px-3 py-2 font-bold text-amber-100 disabled:opacity-50"
                            disabled={busy}
                            onClick={() => runWorkflow(incident, 'reopen')}
                          >
                            Reopen
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </GlassCard>
      <AnimatePresence>
        {active && (
          <motion.div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div initial={{ scale: 0.96, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, y: 20 }} className="glass-panel w-full max-w-xl rounded-3xl p-6">
              <h2 className="text-xl font-black">Resolve Incident</h2>
              <p className="mt-2 text-sm text-slate-400">{active.id} - {active.title}</p>
              <textarea className="field mt-5 min-h-32" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Add resolution notes" />
              <div className="mt-5 flex justify-end gap-3">
                <button className="rounded-xl border border-white/10 px-4 py-2 font-bold" onClick={() => setActive(null)}>Cancel</button>
                <button className="neon-button px-4 py-2 font-black" disabled={busyId === active.id} onClick={submitResolution}>
                  {busyId === active.id ? 'Resolving...' : 'Resolve'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function AnalyticsPage() {
  const models = [
    ['XGBoost', 94.5, 0.93, 0.97],
    ['Random Forest', 91.7, 0.9, 0.94],
    ['Isolation Forest', 86.2, 0.84, 0.9],
  ];
  return (
    <>
      <PageTitle eyebrow="ML Analytics" title="Advanced Ensemble Analytics" copy="Model-level performance, ensemble rationale, and SOC-ready explainability for insider threat detection." />
      <div className="grid gap-4 md:grid-cols-3">{models.map(([name, acc, f1, auc]) => <GlassCard key={name}><Bot className="mb-4 h-8 w-8 text-cyan-200" /><h2 className="text-xl font-black">{name}</h2><div className="mt-5 space-y-3"><MetricLine label="Accuracy" value={acc} suffix="%" /><MetricLine label="F1 Score" value={f1 * 100} suffix="%" /><MetricLine label="AUC-ROC" value={auc * 100} suffix="%" /></div></GlassCard>)}</div>
      <GlassCard className="mt-4">
        <h2 className="text-xl font-black">Why Ensemble Learning Despite XGBoost Being Higher?</h2>
        <div className="mt-5 grid gap-3 md:grid-cols-5">
          {['Reduces overfitting', 'Improves generalization', 'Lowers false positives', 'Increases detection coverage', 'Combines supervised + unsupervised learning'].map((item) => <div key={item} className="rounded-2xl border border-white/10 bg-white/[0.035] p-4 text-sm font-bold text-slate-200"><CheckCircle2 className="mb-3 h-5 w-5 text-emerald-300" />{item}</div>)}
        </div>
        <div className="mt-6 rounded-2xl border border-cyan-300/20 bg-cyan-300/10 p-5 text-center font-mono text-base font-black text-cyan-100">
          (XGBoost x 0.50) + (Random Forest x 0.30) + (Isolation Forest x 0.20)
        </div>
      </GlassCard>
    </>
  );
}

function MetricLine({ label, value, suffix }) {
  return <div><div className="mb-2 flex justify-between text-xs"><span className="text-slate-400">{label}</span><span>{value.toFixed(1)}{suffix}</span></div><div className="h-2 rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-[#9333EA] to-[#3B82F6]" style={{ width: `${Math.min(value, 100)}%` }} /></div></div>;
}

function SimulationPage() {
  const { dashboard, triggerSimulation } = useVortexStore();
  const [userId, setUserId] = useState(dashboard.users[0]?.user_id || 'U-1024');
  const [attackType, setAttackType] = useState('Data Exfiltration');
  const [running, setRunning] = useState(false);
  const submit = async () => {
    setRunning(true);
    try {
      await triggerSimulation({ user_id: userId, attack_type: attackType });
      toast.success('Simulation anomaly generated');
    } finally {
      setRunning(false);
    }
  };
  return (
    <>
      <PageTitle eyebrow="Simulation Engine" title="Attack Simulation Panel" copy="Generate anomalies, recalculate ITS score, push alerts, update analytics, and promote correlated incidents." />
      <div className="grid gap-4 xl:grid-cols-[1fr_0.8fr]">
        <GlassCard>
          <label className="block text-sm font-bold text-slate-300">User</label>
          <select className="field mt-2" value={userId} onChange={(e) => setUserId(e.target.value)}>{dashboard.users.map((user) => <option key={user.user_id} value={user.user_id}>{user.full_name} ({user.user_id})</option>)}</select>
          <label className="mt-5 block text-sm font-bold text-slate-300">Attack Type</label>
          <select className="field mt-2" value={attackType} onChange={(e) => setAttackType(e.target.value)}>{['Data Exfiltration', 'Off-Hours Activity', 'Insider Sabotage'].map((item) => <option key={item}>{item}</option>)}</select>
          <button onClick={submit} disabled={running} className="neon-button mt-8 px-6 py-3 font-black">{running ? 'Triggering...' : 'Trigger Anomaly'}</button>
        </GlassCard>
        <GlassCard>
          <h2 className="text-xl font-black">Simulation Process</h2>
          {['Select monitored identity', 'Choose attack pattern', 'Inject anomaly into activity stream', 'Recalculate ITS score', 'Push alerts, analytics, and incident updates'].map((step, index) => (
            <div key={step} className="mt-4 flex gap-3"><span className="grid h-7 w-7 place-items-center rounded-full bg-cyan-300/10 text-xs font-black text-cyan-100">{index + 1}</span><p className="text-sm text-slate-300">{step}</p></div>
          ))}
          <p className="mt-6 rounded-2xl border border-white/10 bg-white/[0.035] p-4 text-sm leading-6 text-slate-400">The dashboard refresh loop consumes new simulation output automatically, creating the feel of a live SOC data plane.</p>
        </GlassCard>
      </div>
    </>
  );
}

function UserPortal() {
  const { hydrate, dashboard } = useVortexStore();
  const { logout } = useAuth();
  const navigate = useNavigate();
  useEffect(() => { hydrate(); }, [hydrate]);
  const user = dashboard.users[0];
  return (
    <main className="min-h-screen p-4 text-white lg:p-6">
      <CyberBackground />
      <div className="mb-6 flex items-center justify-between"><Brand /><button className="icon-button" onClick={() => { logout(); navigate('/login'); }}><LogOut className="h-5 w-5" /></button></div>
      <PageTitle eyebrow="User Portal" title="Personal Risk Dashboard" copy="A cleaner user-facing view of personal ITS score, risk level, alerts, and behavioral activity logs." />
      <div className="grid gap-4 md:grid-cols-3"><MetricCard icon={Gauge} label="Personal ITS Score" value={user?.risk_score || 42} detail="30-day behavior" tone="cyan" /><MetricCard icon={Shield} label="Risk Level" value={user?.risk_level || 'Medium'} detail="Current posture" tone="green" /><MetricCard icon={Clock3} label="My Alerts" value="3" detail="Requires review" tone="amber" /></div>
      <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_0.8fr]"><GlassCard><h2 className="mb-4 text-lg font-black">ITS Trend</h2><div className="h-72"><ResponsiveContainer width="100%" height="100%"><LineChart data={dashboard.trend}><CartesianGrid stroke="rgba(255,255,255,0.06)" /><XAxis dataKey="day" stroke="#94A3B8" /><YAxis stroke="#94A3B8" /><Line type="monotone" dataKey="score" stroke="#3B82F6" strokeWidth={3} /></LineChart></ResponsiveContainer></div></GlassCard><GlassCard><h2 className="mb-4 text-lg font-black">Personal Activity Timeline</h2>{['VPN login from known device', 'Finance report accessed', 'DLP review acknowledged', 'Password rotated'].map((item) => <div key={item} className="mb-3 rounded-xl border border-white/10 bg-white/[0.035] p-3 text-sm text-slate-300">{item}</div>)}</GlassCard></div>
    </main>
  );
}

function DashboardRoutes() {
  return (
    <AppShell>
      <Routes>
        <Route path="overview" element={<OverviewPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="alerts" element={<AlertsPage />} />
        <Route path="analytics" element={<AnalyticsPage />} />
        <Route path="incidents" element={<IncidentsPage />} />
        <Route path="intelligence" element={<IntelligencePage />} />
        <Route path="simulation" element={<SimulationPage />} />
        <Route path="*" element={<Navigate to="overview" replace />} />
      </Routes>
    </AppShell>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/dashboard/*" element={<Protected><DashboardRoutes /></Protected>} />
      <Route path="/user-portal" element={<Protected userOnly><UserPortal /></Protected>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
