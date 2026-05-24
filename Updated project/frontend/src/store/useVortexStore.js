import { create } from 'zustand';
import { api } from '../services/api';

const fallback = {
  metrics: {
    totalUsers: 10248,
    highRiskUsers: 128,
    alertsToday: 47,
    averageItsScore: 41.8,
    activeThreats: 12,
  },
  trend: [
    { day: 'D-29', score: 34 },
    { day: 'D-24', score: 39 },
    { day: 'D-19', score: 36 },
    { day: 'D-14', score: 45 },
    { day: 'D-9', score: 52 },
    { day: 'D-4', score: 48 },
    { day: 'Now', score: 58 },
  ],
  distribution: [
    { name: 'Low', value: 61, color: '#22C55E' },
    { name: 'Medium', value: 26, color: '#F59E0B' },
    { name: 'High', value: 10, color: '#EF4444' },
    { name: 'Critical', value: 3, color: '#9333EA' },
  ],
  users: [
    { user_id: 'U-1024', full_name: 'Maya R. Chen', role: 'Data Engineer', department: 'Finance', risk_score: 91, risk_level: 'Critical', last_seen: '3 min ago' },
    { user_id: 'U-0911', full_name: 'Owen Malik', role: 'Cloud Admin', department: 'Platform', risk_score: 84, risk_level: 'High', last_seen: '8 min ago' },
    { user_id: 'U-0772', full_name: 'Priya Shah', role: 'Analyst', department: 'Security', risk_score: 68, risk_level: 'High', last_seen: '14 min ago' },
    { user_id: 'U-0431', full_name: 'Daniel Brooks', role: 'Manager', department: 'Legal', risk_score: 54, risk_level: 'Medium', last_seen: '26 min ago' },
  ],
  alerts: [
    { id: 'ALT-9482', title: 'Credential use from unmanaged device', timestamp: 'Live - 16s ago', user_id: 'U-1024', risk_score: 94, severity: 'Critical', tags: ['new-device', 'impossible-travel'] },
    { id: 'ALT-9479', title: 'Large sensitive archive staged for transfer', timestamp: '2 min ago', user_id: 'U-0911', risk_score: 87, severity: 'Critical', tags: ['exfiltration', 'finance'] },
    { id: 'ALT-9468', title: 'Off-hours repository clone outside baseline', timestamp: '9 min ago', user_id: 'U-0772', risk_score: 71, severity: 'High', tags: ['off-hours', 'source-code'] },
    { id: 'ALT-9442', title: 'External email burst with confidential terms', timestamp: '18 min ago', user_id: 'U-0431', risk_score: 58, severity: 'Medium', tags: ['email', 'dlp'] },
  ],
  incidents: [
    { id: 'INC-3121', user_id: 'U-1024', title: 'Suspected data exfiltration chain', severity: 'Critical', status: 'OPEN', owner: 'Tier 3 SOC' },
    { id: 'INC-3098', user_id: 'U-0911', title: 'Privilege escalation with file staging', severity: 'High', status: 'IN PROCESS', owner: 'IR Lead' },
    { id: 'INC-3077', user_id: 'U-0431', title: 'Sensitive contract forwarding', severity: 'Medium', status: 'RESOLVED', owner: 'Compliance' },
  ],
};

function incidentFromAlert(alert) {
  const numericId = String(alert.id || '').replace(/\D/g, '').slice(-4) || Math.floor(Math.random() * 9000) + 1000;
  return {
    id: `INC-${numericId}`,
    user_id: alert.user_id,
    title: alert.title,
    severity: alert.severity,
    status: 'OPEN',
    owner: 'SOC Triage',
    alert_id: alert.id,
    created_at: new Date().toISOString(),
  };
}

function applyIncidentStatus(current, id, patch) {
  return {
    ...current,
    incidents: current.incidents.map((incident) =>
      incident.id === id ? { ...incident, ...patch } : incident
    ),
  };
}

export const useVortexStore = create((set, get) => ({
  dashboard: fallback,
  loading: false,
  liveTick: 0,
  selectedUserId: 'U-1024',
  async hydrate() {
    set({ loading: true });
    try {
      const dashboard = await api.getVortexDashboard();
      set({ dashboard: { ...fallback, ...dashboard }, loading: false });
    } catch {
      set({ dashboard: fallback, loading: false });
    }
  },
  async triggerSimulation(payload) {
    const response = await api.triggerSimulation(payload);
    const current = get().dashboard;
    const targetUserId = response.user?.user_id || payload.user_id;
    const alert = response.alert || {
      id: `ALT-${Math.floor(Math.random() * 9000) + 1000}`,
      title: `${payload.attack_type || 'Data Exfiltration'} simulation anomaly`,
      timestamp: 'Live - now',
      user_id: targetUserId,
      risk_score: 93,
      severity: 'Critical',
      tags: ['simulation', 'auto-generated'],
    };
    const users = response.user
      ? current.users.map((user) => (user.user_id === response.user.user_id ? response.user : user))
      : current.users.map((user) =>
          user.user_id === targetUserId
            ? {
                ...user,
                risk_score: Math.min(100, Number(user.risk_score || 0) + 10),
                its_score: Math.min(100, Number(user.its_score || user.risk_score || 0) + 10),
                risk_level: 'High',
                last_seen: 'Live - now',
              }
            : user
        );
    const alerts = [alert, ...current.alerts];
    const incidents = response.incident ? [response.incident, ...current.incidents] : current.incidents;
    const highRiskUsers = users.filter((user) => ['High', 'Critical'].includes(user.risk_level)).length;
    const activeThreats = alerts.filter((item) => ['High', 'Critical'].includes(item.severity)).length;
    const averageItsScore = users.length
      ? Number((users.reduce((sum, user) => sum + Number(user.risk_score || 0), 0) / users.length).toFixed(1))
      : current.metrics.averageItsScore;
    set({
      dashboard: {
        ...current,
        users,
        metrics: {
          ...current.metrics,
          totalUsers: users.length,
          highRiskUsers,
          alertsToday: alerts.length,
          averageItsScore,
          activeThreats,
        },
        alerts,
        incidents,
      },
      selectedUserId: targetUserId || get().selectedUserId,
      liveTick: get().liveTick + 1,
    });
    return response;
  },
  async startIncident(id) {
    const patch = { status: 'IN PROCESS', started_at: new Date().toISOString() };
    try {
      const incident = await api.updateIncidentStatus(id, { status: 'IN PROCESS' });
      set({ dashboard: applyIncidentStatus(get().dashboard, id, incident) });
    } catch {
      set({ dashboard: applyIncidentStatus(get().dashboard, id, patch) });
    }
  },
  async resolveIncident(id, notes) {
    const patch = { status: 'RESOLVED', resolution_notes: notes, resolved_at: new Date().toISOString() };
    try {
      const incident = await api.updateIncidentStatus(id, { status: 'RESOLVED', notes });
      set({ dashboard: applyIncidentStatus(get().dashboard, id, incident) });
    } catch {
      set({ dashboard: applyIncidentStatus(get().dashboard, id, patch) });
    }
  },
  async reopenIncident(id) {
    const patch = { status: 'OPEN', reopened_at: new Date().toISOString() };
    try {
      const incident = await api.updateIncidentStatus(id, { status: 'OPEN' });
      set({ dashboard: applyIncidentStatus(get().dashboard, id, incident) });
    } catch {
      set({ dashboard: applyIncidentStatus(get().dashboard, id, patch) });
    }
  },
  async convertAlertToIncident(alertId) {
    const current = get().dashboard;
    const sourceAlert = current.alerts.find((alert) => alert.id === alertId);
    if (!sourceAlert) {
      throw new Error('Alert not found');
    }

    const existingIncident = current.incidents.find((incident) => incident.alert_id === alertId);
    if (existingIncident) {
      return { incident: existingIncident, alert: { ...sourceAlert, status: 'CONVERTED', incident_id: existingIncident.id }, alreadyConverted: true };
    }

    try {
      const response = await api.convertAlertToIncident(alertId);
      const incident = response.incident || response;
      const alert = response.alert || { ...sourceAlert, status: 'CONVERTED', incident_id: incident.id };
      const alreadyConverted = Boolean(response.alreadyConverted || response.already_converted);
      const currentAfterResponse = get().dashboard;
      const incidents = alreadyConverted || currentAfterResponse.incidents.some((item) => item.id === incident.id)
        ? currentAfterResponse.incidents.map((item) => (item.id === incident.id ? { ...item, ...incident } : item))
        : [incident, ...currentAfterResponse.incidents];
      set({
        dashboard: {
          ...currentAfterResponse,
          alerts: currentAfterResponse.alerts.map((item) => (item.id === alertId ? { ...item, ...alert } : item)),
          incidents,
        },
      });
      return { incident, alert, alreadyConverted };
    } catch {
      const incident = incidentFromAlert(sourceAlert);
      set({
        dashboard: {
          ...current,
          alerts: current.alerts.map((item) => (item.id === alertId ? { ...item, status: 'CONVERTED', incident_id: incident.id } : item)),
          incidents: [incident, ...current.incidents],
        },
      });
      return { incident, alert: { ...sourceAlert, status: 'CONVERTED', incident_id: incident.id }, alreadyConverted: false };
    }
  },
  resolveIncidentLocal(id, notes) {
    const current = get().dashboard;
    set({
      dashboard: {
        ...current,
        incidents: current.incidents.map((incident) =>
          incident.id === id ? { ...incident, status: 'RESOLVED', notes } : incident
        ),
      },
    });
  },
  setSelectedUserId(userId) {
    set({ selectedUserId: userId });
  },
}));
