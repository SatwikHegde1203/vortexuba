import { motion } from 'framer-motion';
import { AlertCircle, ArrowUpToLine, FileLock2, KeyRound, ShieldAlert } from 'lucide-react';

const iconMap = {
  login_anomaly: KeyRound,
  privilege_escalation: ShieldAlert,
  sensitive_file_access: FileLock2,
  data_exfiltration: ArrowUpToLine,
  data_spike: AlertCircle,
};

export function SpaceTimeline({ events = [] }) {
  if (!events.length) {
    return <p className="text-sm text-slate-500">No timeline events available.</p>;
  }

  return (
    <div className="overflow-x-auto pb-2">
      <div className="relative flex min-w-[760px] items-start gap-8 pt-8">
        <div className="absolute left-0 right-0 top-[35px] h-[2px] bg-gradient-to-r from-primaryA/40 via-secondary/40 to-accent/40" />

        {events.map((event, idx) => {
          const Icon = iconMap[event.stage || event.event_type] || AlertCircle;
          return (
            <motion.div
              key={`${event.stage || event.event_type}-${event.timestamp}-${idx}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.1 }}
              className="relative z-10 w-44"
            >
              <div className="mx-auto mb-3 flex h-9 w-9 items-center justify-center rounded-full bg-white shadow-soft ring-2 ring-primaryA/30">
                <Icon size={14} className="text-primaryA" />
              </div>
              <div className="rounded-xl2 border border-slate-200 bg-white/90 p-3 text-center shadow-soft">
                <p className="text-xs font-semibold text-slate-800">{(event.stage || event.event_type).replaceAll('_', ' ')}</p>
                <p className="mt-1 text-[11px] text-slate-500">{new Date(event.timestamp).toLocaleString()}</p>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
