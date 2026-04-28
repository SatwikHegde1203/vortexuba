import { motion } from 'framer-motion';
import { RiskBadge } from '../ui/badge';

export function AlertFeed({ items = [], onSelect }) {
  return (
    <div className="space-y-3">
      {items.slice(0, 10).map((item, idx) => (
        <motion.button
          key={`${item.user_id}-${item.timestamp}-${idx}`}
          type="button"
          onClick={() => onSelect?.(item.user_id)}
          className="micro-lift w-full rounded-xl2 border border-slate-200/90 bg-white/90 p-4 text-left shadow-soft backdrop-blur"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: idx * 0.03 }}
        >
          <div className="mb-2 flex items-center justify-between">
            <p className="font-semibold text-slate-900">{item.user_id}</p>
            <RiskBadge level={item.risk_level} />
          </div>
          <p className="text-sm text-slate-700">{item.event_type.replaceAll('_', ' ')}</p>
          <p className="mt-1 text-xs text-slate-500">{item.explanation}</p>
        </motion.button>
      ))}
    </div>
  );
}
