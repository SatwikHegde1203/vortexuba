import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Bot, LogOut, RefreshCw, ShieldAlert, Sparkles } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../services/api';
import { useApiData } from '../hooks/useApiData';
import { useAuth } from '../context/AuthContext';
import { UniverseCanvas } from '../components/universe/UniverseCanvas';
import { ADMIN_ONLY_MODULES, MENU_BY_ROLE, MODULES } from '../components/universe/modules';
import { Button } from '../components/ui/button';
import { ThemeToggle } from '../components/ui/ThemeToggle';
import { RiskGauge } from '../components/RiskGauge';
import { AnomalyScatterPanel3D } from '../components/panels/AnomalyScatterPanel3D';
import { PeerClusterConstellation } from '../components/panels/PeerClusterConstellation';
import { RelationshipGraph3D } from '../components/visual3d/RelationshipGraph3D';
import { SimulationScene3D } from '../components/visual3d/SimulationScene3D';
import { SpaceTimeline } from '../components/panels/SpaceTimeline';

const ACTION_THRESHOLD = 50;
const AUTO_BLOCK_THRESHOLD = 80;
const ALERT_ACTION_OPTIONS = [
  { value: 'block_user', label: 'Block User' },
  { value: 'restrict_user_activities', label: 'Restrict Activities' },
  { value: 'lock_user_permissions', label: 'Lock Permissions' },
  { value: 'step_up_authentication', label: 'Force Step-up Authentication' },
  { value: 'open_investigation_case', label: 'Open Investigation Case' },
];
const RISK_DECILE_COLORS = [
  '#16a34a',
  '#22c55e',
  '#4ade80',
  '#84cc16',
  '#eab308',
  '#facc15',
  '#f59e0b',
  '#f97316',
  '#ef4444',
  '#dc2626',
];

function clampRiskScore(score) {
  return Math.min(100, Math.max(0, Number(score) || 0));
}

function getRiskDecileColor(score) {
  const safe = clampRiskScore(score);
  const idx = Math.min(9, Math.floor(safe / 10));
  return RISK_DECILE_COLORS[idx];
}

function hexToRgba(hex, alpha) {
  const clean = String(hex || '').replace('#', '');
  const value = clean.length === 3 ? clean.split('').map((char) => `${char}${char}`).join('') : clean;
  const int = Number.parseInt(value, 16);
  const r = (int >> 16) & 255;
  const g = (int >> 8) & 255;
  const b = int & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function getRiskBadgeStyle(score) {
  const color = getRiskDecileColor(score);
  return {
    color,
    backgroundColor: hexToRgba(color, 0.12),
    border: `1px solid ${hexToRgba(color, 0.3)}`,
  };
}

function getRiskTextStyle(score) {
  return {
    color: getRiskDecileColor(score),
    fontWeight: 600,
  };
}

function RoleBadge({ role }) {
  const cls = role === 'admin' ? 'bg-violet-500/15 text-violet-700' : 'bg-blue-500/15 text-blue-700';
  return (
    <span className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.1em] ${cls}`}>
      {role}
    </span>
  );
}

function PanelWrapper({ title, subtitle, children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18, rotateX: 4 }}
      animate={{ opacity: 1, y: 0, rotateX: 0 }}
      exit={{ opacity: 0, y: 10 }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      className="pointer-events-auto float-panel max-h-[72vh] w-full overflow-auto rounded-[24px] border border-white/80 bg-white/74 p-6 shadow-lift backdrop-blur-2xl"
      style={{ transformStyle: 'preserve-3d' }}
    >
      <div className="mb-5">
        <h2 className="text-2xl font-semibold text-slate-900">{title}</h2>
        <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
      </div>
      {children}
    </motion.div>
  );
}

function OverviewPanel({ summary, topUsers, role, systemStatus }) {
  const metrics = summary?.metrics || {};
  return (
    <PanelWrapper
      title={role === 'admin' ? 'Admin Dashboard' : 'Analyst Dashboard'}
      subtitle="Role-based overview of insider threat posture and anomaly intelligence"
    >
      <div className="mb-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[
          ['Total users', metrics.total_users || 0],
          ['High risk users', metrics.high_risk_users || 0],
          ['Active anomalies', metrics.active_anomalies || 0],
          ['Average risk', metrics.average_risk_score || 0],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl2 border border-slate-200 bg-white/80 p-4 shadow-soft">
            <p className="text-xs uppercase tracking-[0.14em] text-slate-500">{label}</p>
            <p className="mt-2 text-3xl font-semibold text-slate-900">
              {typeof value === 'number' ? Number(value).toFixed(label === 'Average risk' ? 1 : 0) : value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-[1fr_1fr]">
        <div className="rounded-xl2 border border-slate-200 bg-white/80 p-4">
          <h3 className="text-sm font-semibold text-slate-800">Flagged users</h3>
          <div className="mt-3 space-y-2">
            {topUsers.slice(0, 8).map((u) => (
              <div key={u.user_id} className="flex items-center justify-between rounded-xl2 border border-slate-200/80 bg-white px-3 py-2">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{u.user_id}</p>
                  <p className="text-xs text-slate-500">{u.department || 'Security'}</p>
                </div>
                <span className="rounded-full px-2.5 py-1 text-xs font-semibold" style={getRiskBadgeStyle(u.risk_score)}>
                  {Number(u.risk_score || 0).toFixed(1)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <RiskGauge score={metrics.average_risk_score || 0} label="Environment Risk" />
          <RiskGauge score={Math.min(100, (metrics.high_risk_users || 0) * 3)} label="Threat Intensity" />
        </div>
      </div>

      {role === 'admin' && systemStatus ? (
        <div className="mt-5 rounded-xl2 border border-slate-200 bg-white/80 p-4">
          <h3 className="text-sm font-semibold text-slate-800">System health metrics</h3>
          <div className="mt-2 grid gap-2 text-sm text-slate-600 md:grid-cols-3">
            <p>Status: {systemStatus.service_status}</p>
            <p>Events: {systemStatus.event_count}</p>
            <p>Model ready: {systemStatus.model_ready ? 'Yes' : 'No'}</p>
          </div>
        </div>
      ) : null}
    </PanelWrapper>
  );
}

function AnomalyPanel({ points, anomalies, peerClusters }) {
  return (
    <PanelWrapper
      title="Anomaly Analytics"
      subtitle="Adaptive anomaly intelligence with behavior scatter and peer deviation mapping"
    >
      <AnomalyScatterPanel3D users={points} />
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl2 border border-slate-200 bg-white/80 p-4">
          <h3 className="text-sm font-semibold text-slate-800">Recent anomaly events</h3>
          <div className="mt-3 space-y-2">
            {(anomalies || []).slice(0, 10).map((item) => (
              <div key={`${item.user_id}-${item.timestamp}`} className="rounded-xl2 border border-slate-200 bg-white px-3 py-2">
                <p className="text-sm font-semibold text-slate-900">
                  {item.user_id} • {String(item.event_type || '').replaceAll('_', ' ')}
                </p>
                <p className="text-xs text-slate-500">{item.explanation}</p>
              </div>
            ))}
          </div>
        </div>
        <PeerClusterConstellation clusters={peerClusters || []} />
      </div>
    </PanelWrapper>
  );
}

function AlertsPanel({ anomalies, selectedActions, onActionChange, onActionApply, userControls, blockedUsers }) {
  return (
    <PanelWrapper
      title="Alerts Feed"
      subtitle="Prioritized anomaly alerts for analyst triage and investigation handoff"
    >
      <div className="space-y-2">
        {(anomalies || []).slice(0, 25).map((item) => (
          <div key={`${item.user_id}-${item.timestamp}`} className="rounded-xl2 border border-slate-200 bg-white/85 px-4 py-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-900">{item.user_id}</p>
              <span className="rounded-full px-2 py-0.5 text-xs font-semibold" style={getRiskBadgeStyle(item.risk_score)}>
                {Number(item.risk_score || 0).toFixed(1)}
              </span>
            </div>
            <p className="text-xs text-slate-500">{String(item.event_type || '').replaceAll('_', ' ')}</p>
            <p className="mt-1 text-xs text-slate-600">{item.explanation}</p>

            <div className="mt-2 flex flex-wrap items-center gap-2">
              {blockedUsers[item.user_id] ? (
                <span className="rounded-full bg-danger/15 px-2 py-1 text-[11px] font-semibold text-danger">
                  Blocked
                </span>
              ) : null}
              {userControls[item.user_id]?.restricted ? (
                <span className="rounded-full bg-warning/15 px-2 py-1 text-[11px] font-semibold text-warning">
                  Restricted
                </span>
              ) : null}
              {userControls[item.user_id]?.permissionsLocked ? (
                <span className="rounded-full bg-primaryA/15 px-2 py-1 text-[11px] font-semibold text-primaryA">
                  Permissions Locked
                </span>
              ) : null}
            </div>

            {Number(item.risk_score || 0) >= ACTION_THRESHOLD ? (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <select
                  className="h-9 min-w-[220px] rounded-xl2 border border-slate-200 bg-white px-3 text-xs text-slate-700"
                  value={selectedActions[item.user_id] || ''}
                  onChange={(e) => onActionChange(item.user_id, e.target.value)}
                >
                  <option value="">Choose action...</option>
                  {ALERT_ACTION_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <Button
                  size="sm"
                  onClick={() => onActionApply(item)}
                  disabled={!selectedActions[item.user_id]}
                >
                  Take Action
                </Button>
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </PanelWrapper>
  );
}

function TimelinePanel({ anomalies }) {
  const events = (anomalies || []).slice(0, 12).map((item) => ({
    stage: item.event_type,
    timestamp: item.timestamp,
  }));
  return (
    <PanelWrapper
      title="Activity Timeline"
      subtitle="Sequential event storyline for anomaly and user-activity investigations"
    >
      <SpaceTimeline events={events} />
    </PanelWrapper>
  );
}

function SimulationPanel({ users, onRun, running, result, visibleSteps }) {
  const [selectedUser, setSelectedUser] = useState('');

  useEffect(() => {
    if (!users?.length) return;
    if (!selectedUser) setSelectedUser(users[0].user_id);
  }, [users, selectedUser]);

  return (
    <PanelWrapper
      title="Attack Simulation Controls"
      subtitle="Admin-only simulation engine for staged insider attack sequence replay"
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <select
          className="h-11 rounded-xl2 border border-slate-200 bg-white px-4 text-sm text-slate-700"
          value={selectedUser}
          onChange={(e) => setSelectedUser(e.target.value)}
        >
          {users.slice(0, 60).map((u) => (
            <option key={u.user_id} value={u.user_id}>
              {u.user_id} • {u.full_name}
            </option>
          ))}
        </select>
        <Button onClick={() => onRun(selectedUser)} disabled={running}>
          {running ? 'Simulating...' : 'Run Insider Attack Simulation'}
        </Button>
      </div>

      <SimulationScene3D activeStage={visibleSteps.length ? visibleSteps[visibleSteps.length - 1].stage : null} />

      {result ? (
        <div className="mt-5 space-y-3">
          <div className="rounded-xl2 border border-slate-200 bg-white/80 p-4">
            <p className="text-sm text-slate-500">Simulation target {result.user_id}</p>
            <p className="text-lg font-semibold text-slate-900">
              Final risk {Number(result.final_risk_score || 0).toFixed(1)} ({result.final_risk_level})
            </p>
          </div>
          <SpaceTimeline
            events={visibleSteps.map((s, i) => ({
              stage: s.stage,
              timestamp: new Date(Date.now() + i * 120000).toISOString(),
            }))}
          />
        </div>
      ) : null}
    </PanelWrapper>
  );
}

function ReportsPanel({ summary, reports, anomalies }) {
  const timelineEvents =
    reports?.attack_chain_events?.slice(0, 10)?.map((item) => ({
      stage: item.event_type,
      timestamp: item.timestamp,
    })) ||
    (anomalies || []).slice(0, 10).map((item) => ({ stage: item.event_type, timestamp: item.timestamp }));

  return (
    <PanelWrapper
      title="Reports Module"
      subtitle="Admin reporting with relationship graph, anomalies, and attack-chain evidence"
    >
      <RelationshipGraph3D graph={summary?.relationship_graph} />
      <div className="mt-5 rounded-xl2 border border-slate-200 bg-white/80 p-4">
        <h3 className="mb-3 text-sm font-semibold text-slate-800">Investigation Timeline</h3>
        <SpaceTimeline events={timelineEvents} />
      </div>
    </PanelWrapper>
  );
}

function UserManagementPanel({ users }) {
  return (
    <PanelWrapper
      title="User Management"
      subtitle="Admin-only user inventory and role/governance visibility"
    >
      <div className="overflow-x-auto rounded-xl2 border border-slate-200 bg-white/80">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-slate-50/70 text-left text-xs uppercase tracking-[0.12em] text-slate-500">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Department</th>
              <th className="px-4 py-3">Risk</th>
              <th className="px-4 py-3">Level</th>
            </tr>
          </thead>
          <tbody>
            {users.slice(0, 120).map((u) => (
              <tr key={u.user_id} className="border-t border-slate-200/80 text-slate-700">
                <td className="px-4 py-3 font-semibold text-slate-900">{u.user_id}</td>
                <td className="px-4 py-3">{u.role}</td>
                <td className="px-4 py-3">{u.department}</td>
                <td className="px-4 py-3">
                  <span style={getRiskTextStyle(u.risk_score)}>{Number(u.risk_score || 0).toFixed(1)}</span>
                </td>
                <td className="px-4 py-3">{u.risk_level}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </PanelWrapper>
  );
}

function BlockedListPanel({ blockedUsers, anomalies, actionLog, selectedUser, onSelectUser }) {
  const blockedList = Object.values(blockedUsers || {}).sort(
    (a, b) => new Date(b.blockedAt).getTime() - new Date(a.blockedAt).getTime()
  );

  if (!blockedList.length) {
    return (
      <PanelWrapper
        title="Blocked Users"
        subtitle="Users with risk score above 80% are automatically moved here with action reports"
      >
        <div className="rounded-xl2 border border-slate-200 bg-white/85 p-4 text-sm text-slate-600">
          No blocked users yet.
        </div>
      </PanelWrapper>
    );
  }

  const activeUserId = selectedUser && blockedUsers[selectedUser] ? selectedUser : blockedList[0].user_id;
  const activeMeta = blockedUsers[activeUserId];
  const activeEvents = (anomalies || [])
    .filter((item) => item.user_id === activeUserId)
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 12);
  const actions = actionLog[activeUserId] || [];

  return (
    <PanelWrapper
      title="Blocked Users"
      subtitle="Automatic and manual containment actions with detailed user incident report"
    >
      <div className="grid gap-4 xl:grid-cols-[300px_1fr]">
        <div className="space-y-2 rounded-xl2 border border-slate-200 bg-white/80 p-3">
          {blockedList.map((entry) => (
            <button
              key={entry.user_id}
              onClick={() => onSelectUser(entry.user_id)}
              className={`w-full rounded-xl2 border px-3 py-2 text-left transition ${
                activeUserId === entry.user_id
                  ? 'border-danger/40 bg-danger/10'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <p className="text-sm font-semibold text-slate-900">{entry.user_id}</p>
              <p className="text-xs">
                <span className="text-slate-500">Risk </span>
                <span style={getRiskTextStyle(entry.triggerRisk)}>{Number(entry.triggerRisk || 0).toFixed(1)}</span>
              </p>
              <p className="mt-1 text-[11px] font-medium text-danger">
                {entry.mode === 'auto' ? 'Auto-blocked (>{AUTO_BLOCK_THRESHOLD}%)' : 'Manually blocked'}
              </p>
            </button>
          ))}
        </div>

        <div className="space-y-4 rounded-xl2 border border-slate-200 bg-white/80 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xl font-semibold text-slate-900">{activeMeta.user_id}</p>
            <span className="rounded-full bg-danger/15 px-2 py-1 text-xs font-semibold text-danger">Blocked</span>
            <span className="rounded-full px-2 py-1 text-xs font-semibold" style={getRiskBadgeStyle(activeMeta.triggerRisk)}>
              Trigger Risk {Number(activeMeta.triggerRisk || 0).toFixed(1)}
            </span>
          </div>

          <div className="rounded-xl2 border border-slate-200 bg-white p-3">
            <p className="text-sm font-semibold text-slate-800">Containment summary</p>
            <p className="mt-1 text-sm text-slate-600">
              User was blocked on {new Date(activeMeta.blockedAt).toLocaleString()} due to high-risk behavior and
              suspicious activity correlation. Current status: <strong>{activeMeta.status || 'Blocked'}</strong>.
            </p>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl2 border border-slate-200 bg-white p-3">
              <p className="mb-2 text-sm font-semibold text-slate-800">Actions Taken</p>
              <div className="space-y-2">
                {(actions.length ? actions : [{ actionLabel: 'Auto block', timestamp: activeMeta.blockedAt }]).map(
                  (entry, idx) => (
                    <div key={`${entry.actionLabel}-${idx}`} className="rounded-lg border border-slate-200 px-2 py-1.5">
                      <p className="text-xs font-semibold text-slate-800">{entry.actionLabel}</p>
                      <p className="text-[11px] text-slate-500">{new Date(entry.timestamp).toLocaleString()}</p>
                    </div>
                  )
                )}
              </div>
            </div>

            <div className="rounded-xl2 border border-slate-200 bg-white p-3">
              <p className="mb-2 text-sm font-semibold text-slate-800">User Activity Report</p>
              <div className="space-y-2">
                {activeEvents.length ? (
                  activeEvents.map((event) => (
                    <div key={`${event.user_id}-${event.timestamp}`} className="rounded-lg border border-slate-200 px-2 py-1.5">
                      <p className="text-xs font-semibold text-slate-800">
                        {String(event.event_type || '').replaceAll('_', ' ')} •{' '}
                        <span style={getRiskTextStyle(event.risk_score)}>{Number(event.risk_score || 0).toFixed(1)}</span>
                      </p>
                      <p className="text-[11px] text-slate-500">{new Date(event.timestamp).toLocaleString()}</p>
                      <p className="text-[11px] text-slate-600">{event.explanation}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500">No recent events found for this user.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </PanelWrapper>
  );
}

function AccessDeniedPanel() {
  return (
    <PanelWrapper title="Access denied" subtitle="This module is restricted by role policy">
      <div className="rounded-xl2 border border-danger/20 bg-danger/10 p-4 text-sm text-danger">
        You do not have permission to access this page.
      </div>
    </PanelWrapper>
  );
}

function FloatingMenu({ active, links, onSelect }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-20 z-50 flex justify-center px-4">
      <motion.nav
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="theme-glass theme-fade pointer-events-auto flex w-max max-w-full items-center gap-2 overflow-x-auto rounded-full px-2 py-2 no-scrollbar"
      >
        {links.map((item) => (
          <button
            key={item.id}
            onClick={() => onSelect(item.id)}
            className={`nav-pill-btn rounded-full px-4 py-2 text-sm font-medium ${
              active === item.id
                ? 'bg-gradient-to-r from-primaryA to-secondary text-white shadow-soft'
                : 'text-slate-600 hover:bg-white/80 hover:text-slate-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </motion.nav>
    </div>
  );
}

function TopCenterBrand() {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="brand-pill pointer-events-none fixed left-1/2 top-6 z-[60] -translate-x-1/2 rounded-full px-6 py-2.5 text-sm font-semibold uppercase tracking-[0.18em] text-slate-700"
    >
      Behavior Intelligence
    </motion.div>
  );
}

function TopRightControls({ role, email, onSwitchUser, onLogout }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-36 z-50 flex justify-center px-4">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="theme-glass theme-fade pointer-events-auto flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-full px-2 py-1.5"
      >
        <ThemeToggle />
        <RoleBadge role={role} />
        <span className="max-w-[180px] truncate text-xs text-slate-600">{email}</span>

        <div className="h-5 w-px bg-slate-300/70" />

        <button
          onClick={onSwitchUser}
          className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          title="Switch user"
        >
          <RefreshCw size={12} />
          Switch User
        </button>

        <button
          onClick={onLogout}
          className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          title="Logout"
        >
          <LogOut size={12} />
          Logout
        </button>
      </motion.div>
    </div>
  );
}

function buildTopUsers(adminUsers, anomalies) {
  if (adminUsers?.length) return adminUsers;
  const byUser = new Map();
  (anomalies || []).forEach((item) => {
    if (!byUser.has(item.user_id)) {
      byUser.set(item.user_id, {
        user_id: item.user_id,
        department: 'Investigation',
        risk_score: item.risk_score || 0,
      });
    }
  });
  return Array.from(byUser.values()).sort((a, b) => b.risk_score - a.risk_score);
}

export function UniversePage() {
  const navigate = useNavigate();
  const { module } = useParams();
  const { user, role, logout } = useAuth();
  const isAdmin = role === 'admin';

  const menuLinks = MENU_BY_ROLE[role] || [];
  const availableModuleIds = useMemo(() => new Set(menuLinks.map((item) => item.id)), [menuLinks]);
  const defaultModule = menuLinks[0]?.id || 'overview';
  const requestedModule = module || defaultModule;
  const unauthorizedModule = module ? !availableModuleIds.has(module) : false;
  const activeModule = unauthorizedModule ? defaultModule : requestedModule;

  const moduleDefinitions = useMemo(
    () => MODULES.filter((item) => availableModuleIds.has(item.id)),
    [availableModuleIds]
  );

  useEffect(() => {
    if (!module && defaultModule) {
      navigate(`/dashboard/${defaultModule}`, { replace: true });
    }
  }, [module, defaultModule, navigate]);

  const summary = useApiData(() => api.getRiskSummary(), []);
  const anomalies = useApiData(() => api.getAnomalies({ limit: 120 }), []);
  const users = useApiData(
    () => (isAdmin ? api.getUsers({ limit: 220 }) : Promise.resolve({ count: 0, items: [] })),
    [isAdmin]
  );
  const systemStatus = useApiData(
    () => (isAdmin ? api.getSystemStatus() : Promise.resolve(null)),
    [isAdmin]
  );
  const reports = useApiData(
    () => (isAdmin ? api.getReports({ limit: 120 }) : Promise.resolve(null)),
    [isAdmin]
  );

  const [hoveredModule, setHoveredModule] = useState(null);
  const [zoomLevel, setZoomLevel] = useState(4.8);
  const [simRunning, setSimRunning] = useState(false);
  const [simResult, setSimResult] = useState(null);
  const [visibleSteps, setVisibleSteps] = useState([]);
  const [selectedActions, setSelectedActions] = useState({});
  const [userControls, setUserControls] = useState({});
  const [actionLog, setActionLog] = useState({});
  const [blockedUsers, setBlockedUsers] = useState({});
  const [blockedSelectedUser, setBlockedSelectedUser] = useState('');

  useEffect(() => {
    const onWheel = (event) => {
      setZoomLevel((z) => Math.min(8.2, Math.max(2.8, z + event.deltaY * 0.0028)));
    };
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => window.removeEventListener('wheel', onWheel);
  }, []);

  const runSimulation = async (userId) => {
    if (!isAdmin) return;
    setSimRunning(true);
    setVisibleSteps([]);
    try {
      const payload = await api.simulateAttack({ user_id: userId || undefined });
      setSimResult(payload);
      await Promise.all([users.refresh(), anomalies.refresh(), summary.refresh(), reports.refresh()]);
    } finally {
      setSimRunning(false);
    }
  };

  useEffect(() => {
    if (!simResult?.steps?.length) return;
    setVisibleSteps([]);
    let idx = 0;
    const timer = setInterval(() => {
      idx += 1;
      setVisibleSteps(simResult.steps.slice(0, idx));
      if (idx >= simResult.steps.length) clearInterval(timer);
    }, 430);
    return () => clearInterval(timer);
  }, [simResult]);

  useEffect(() => {
    const highRiskAlerts = (anomalies.data?.items || []).filter(
      (item) => Number(item.risk_score || 0) >= AUTO_BLOCK_THRESHOLD
    );
    if (!highRiskAlerts.length) return;

    setBlockedUsers((prev) => {
      const next = { ...prev };
      let changed = false;
      highRiskAlerts.forEach((item) => {
        if (!next[item.user_id]) {
          next[item.user_id] = {
            user_id: item.user_id,
            blockedAt: new Date().toISOString(),
            triggerRisk: Number(item.risk_score || 0),
            triggerEvent: item.event_type || 'high_risk_event',
            mode: 'auto',
            status: 'Blocked',
            reason: `Risk exceeded ${AUTO_BLOCK_THRESHOLD}% threshold`,
          };
          changed = true;
        }
      });
      return changed ? next : prev;
    });

    setUserControls((prev) => {
      const next = { ...prev };
      highRiskAlerts.forEach((item) => {
        next[item.user_id] = {
          ...(next[item.user_id] || {}),
          blocked: true,
          restricted: true,
          permissionsLocked: true,
          lastUpdated: new Date().toISOString(),
        };
      });
      return next;
    });

    setActionLog((prev) => {
      const next = { ...prev };
      highRiskAlerts.forEach((item) => {
        const existing = next[item.user_id] || [];
        const alreadyLogged = existing.some((entry) => entry.action === 'auto_block_high_risk');
        if (!alreadyLogged) {
          next[item.user_id] = [
            {
              action: 'auto_block_high_risk',
              actionLabel: `Auto block (risk > ${AUTO_BLOCK_THRESHOLD}%)`,
              timestamp: new Date().toISOString(),
              triggerRisk: Number(item.risk_score || 0),
              eventType: item.event_type || 'high_risk_event',
              detail: item.explanation || '',
            },
            ...existing,
          ];
        }
      });
      return next;
    });
  }, [anomalies.data]);

  useEffect(() => {
    const ids = Object.keys(blockedUsers);
    if (!ids.length) {
      if (blockedSelectedUser) setBlockedSelectedUser('');
      return;
    }
    if (!blockedSelectedUser || !blockedUsers[blockedSelectedUser]) {
      setBlockedSelectedUser(ids[0]);
    }
  }, [blockedUsers, blockedSelectedUser]);

  const loading =
    summary.loading ||
    anomalies.loading ||
    (isAdmin && (users.loading || systemStatus.loading || reports.loading));

  const topUsers = useMemo(
    () => buildTopUsers(users.data?.items || [], anomalies.data?.items || []),
    [users.data, anomalies.data]
  );

  const scatterPoints = useMemo(() => {
    if (isAdmin && users.data?.items?.length) return users.data.items;
    return (anomalies.data?.items || []).map((item) => ({
      ...item,
      login_deviation: item.login_deviation || 0,
      data_deviation: item.data_deviation || 0,
      file_sensitivity: item.file_sensitivity || 1,
    }));
  }, [isAdmin, users.data, anomalies.data]);

  const focusText = useMemo(() => {
    if (hoveredModule) return `Hovering ${hoveredModule}`;
    return `Focused ${activeModule}`;
  }, [activeModule, hoveredModule]);

  const onLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const onSwitchUser = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const onActionChange = (userId, action) => {
    setSelectedActions((prev) => ({ ...prev, [userId]: action }));
  };

  const onActionApply = (alertItem) => {
    const userId = alertItem.user_id;
    const action = selectedActions[userId];
    if (!action) return;

    const actionLabel =
      ALERT_ACTION_OPTIONS.find((option) => option.value === action)?.label || action.replaceAll('_', ' ');
    const timestamp = new Date().toISOString();
    const riskScore = Number(alertItem.risk_score || 0);

    setActionLog((prev) => ({
      ...prev,
      [userId]: [
        {
          action,
          actionLabel,
          timestamp,
          triggerRisk: riskScore,
          eventType: alertItem.event_type || 'alert_event',
          detail: alertItem.explanation || '',
        },
        ...(prev[userId] || []),
      ],
    }));

    setUserControls((prev) => {
      const current = prev[userId] || {};
      const next = { ...current, lastUpdated: timestamp };

      if (action === 'block_user') {
        next.blocked = true;
        next.restricted = true;
        next.permissionsLocked = true;
      } else if (action === 'restrict_user_activities') {
        next.restricted = true;
      } else if (action === 'lock_user_permissions') {
        next.permissionsLocked = true;
      } else if (action === 'step_up_authentication') {
        next.stepUpAuth = true;
      } else if (action === 'open_investigation_case') {
        next.investigationOpen = true;
      }

      return { ...prev, [userId]: next };
    });

    if (action === 'block_user') {
      setBlockedUsers((prev) => ({
        ...prev,
        [userId]: {
          user_id: userId,
          blockedAt: timestamp,
          triggerRisk: riskScore,
          triggerEvent: alertItem.event_type || 'manual_action',
          mode: 'manual',
          status: 'Blocked',
          reason: 'Manually blocked from alerts feed',
        },
      }));
    }

    setSelectedActions((prev) => ({ ...prev, [userId]: '' }));
  };

  const renderModule = () => {
    if (unauthorizedModule) return <AccessDeniedPanel />;
    if (loading) {
      return (
        <div className="rounded-[24px] border border-white/80 bg-white/75 p-6 text-slate-600 shadow-soft backdrop-blur-xl">
          Loading module data universe...
        </div>
      );
    }

    if (ADMIN_ONLY_MODULES.has(activeModule) && role !== 'admin') {
      return <AccessDeniedPanel />;
    }

    switch (activeModule) {
      case 'anomaly':
        return (
          <AnomalyPanel
            points={scatterPoints}
            anomalies={anomalies.data?.items || []}
            peerClusters={summary.data?.peer_clusters || []}
          />
        );
      case 'alerts':
        return (
          <AlertsPanel
            anomalies={anomalies.data?.items || []}
            selectedActions={selectedActions}
            onActionChange={onActionChange}
            onActionApply={onActionApply}
            userControls={userControls}
            blockedUsers={blockedUsers}
          />
        );
      case 'timeline':
        return <TimelinePanel anomalies={anomalies.data?.items || []} />;
      case 'blocked-list':
        return (
          <BlockedListPanel
            blockedUsers={blockedUsers}
            anomalies={anomalies.data?.items || []}
            actionLog={actionLog}
            selectedUser={blockedSelectedUser}
            onSelectUser={setBlockedSelectedUser}
          />
        );
      case 'simulation':
        return (
          <SimulationPanel
            users={users.data?.items || []}
            onRun={runSimulation}
            running={simRunning}
            result={simResult}
            visibleSteps={visibleSteps}
          />
        );
      case 'reports':
        return <ReportsPanel summary={summary.data} reports={reports.data} anomalies={anomalies.data?.items || []} />;
      case 'user-management':
        return <UserManagementPanel users={users.data?.items || []} />;
      default:
        return (
          <OverviewPanel
            summary={summary.data}
            topUsers={topUsers}
            role={role}
            systemStatus={systemStatus.data}
          />
        );
    }
  };

  return (
    <div className="theme-page relative min-h-screen overflow-hidden">
      <TopCenterBrand />
      <FloatingMenu
        active={activeModule}
        links={menuLinks}
        onSelect={(id) => {
          setZoomLevel(id === 'overview' ? 4.8 : 3.8);
          navigate(`/dashboard/${id}`);
        }}
      />
      <TopRightControls
        role={role}
        email={user?.email || ''}
        onSwitchUser={onSwitchUser}
        onLogout={onLogout}
      />

      <div className="theme-glass pointer-events-none absolute left-6 top-48 z-40 rounded-xl2 px-4 py-3 text-sm text-slate-600">
        <p className="font-semibold text-slate-900">Data Universe</p>
        <p>{focusText}</p>
      </div>

      <div className="theme-glass pointer-events-none absolute right-6 top-48 z-40 rounded-xl2 px-4 py-3 text-sm text-slate-600">
        <div className="flex items-center gap-2">
          <Bot size={15} className="text-primaryA" />
          <p>Core Online</p>
        </div>
        <div className="mt-1 flex items-center gap-2">
          <AlertTriangle size={15} className="text-accent" />
          <p>{summary.data?.metrics?.high_risk_users || 0} high risk users</p>
        </div>
        <div className="mt-1 flex items-center gap-2">
          <ShieldAlert size={15} className="text-slate-600" />
          <p>Role: {role}</p>
        </div>
      </div>

      <div className="relative z-10 mx-auto max-w-[1700px] px-6 pb-8 pt-20 lg:px-10">
        <UniverseCanvas
          modules={moduleDefinitions}
          activeModuleId={activeModule}
          onPlanetSelect={(id) => {
            if (!availableModuleIds.has(id)) return;
            setZoomLevel(id === 'overview' ? 4.8 : 3.8);
            navigate(`/dashboard/${id}`);
          }}
          zoomLevel={zoomLevel}
          hoveredId={hoveredModule}
          setHoveredId={setHoveredModule}
        />
      </div>

      <div className="pointer-events-none absolute bottom-6 left-1/2 z-30 w-[92%] max-w-5xl -translate-x-1/2">
        <AnimatePresence mode="wait">
          <motion.div key={`${role}-${activeModule}-${String(unauthorizedModule)}`} className="pointer-events-auto">
            {renderModule()}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="pointer-events-none absolute bottom-3 left-1/2 z-20 -translate-x-1/2 text-xs text-slate-500">
        <div className="flex items-center gap-1">
          <Sparkles size={12} />
          Role-based secure analytics • Scroll to zoom • Click planets to navigate
        </div>
      </div>
    </div>
  );
}
