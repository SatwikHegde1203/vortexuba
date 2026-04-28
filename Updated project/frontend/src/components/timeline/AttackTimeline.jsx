import { motion } from 'framer-motion';
import { AlertCircle, ArrowUpToLine, KeyRound, ShieldAlert } from 'lucide-react';

const iconMap = {
  login: KeyRound,
  'shield-alert': ShieldAlert,
  'upload-cloud': ArrowUpToLine,
  'file-lock': AlertCircle,
};

export function AttackTimeline({ items = [] }) {
  if (!items.length) {
    return <p className="text-sm text-slate-500">No correlated attack sequence for this user.</p>;
  }

  return (
    <div className="relative ml-2 border-l border-slate-200/90 pl-7">
      {items.map((item, idx) => {
        const Icon = iconMap[item.icon] || AlertCircle;
        return (
          <motion.div
            key={`${item.stage}-${item.timestamp}-${idx}`}
            className="relative mb-6"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.12 }}
          >
            <motion.span
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: idx * 0.12 + 0.05 }}
              className="absolute -left-[39px] top-1 rounded-full bg-gradient-to-r from-primaryA to-secondary p-2 text-white shadow-soft"
            >
              <Icon size={12} />
            </motion.span>

            {idx < items.length - 1 ? (
              <motion.span
                className="absolute -left-[32px] top-8 h-12 w-[2px] rounded-full bg-gradient-to-b from-primaryA/40 to-secondary/30"
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ delay: idx * 0.12 + 0.12, duration: 0.3 }}
              />
            ) : null}

            <p className="text-xs uppercase tracking-wide text-slate-400">{new Date(item.timestamp).toLocaleString()}</p>
            <p className="text-sm font-semibold text-slate-900">{item.stage.replaceAll('_', ' ')}</p>
            <p className="text-xs text-slate-500">Risk score: {item.risk_score.toFixed(1)}</p>
          </motion.div>
        );
      })}
    </div>
  );
}
