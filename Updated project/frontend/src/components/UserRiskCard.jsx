import { motion } from 'framer-motion';
import { RiskBadge } from './ui/badge';

export function UserRiskCard({ user, onClick }) {
  return (
    <motion.button
      type="button"
      onClick={() => onClick?.(user.user_id)}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="micro-lift w-full rounded-xl2 border border-slate-200/90 bg-white/90 p-4 text-left shadow-soft backdrop-blur"
      whileHover={{ y: -4 }}
      transition={{ duration: 0.2 }}
    >
      <div className="mb-2 flex items-center justify-between">
        <p className="font-semibold text-slate-900">{user.user_id}</p>
        <RiskBadge level={user.risk_level} />
      </div>
      <p className="text-sm text-slate-600">Score: {user.risk_score.toFixed(1)}</p>
      <p className="mt-2 text-xs text-slate-500">{user.suspicious_actions.join(' • ')}</p>
      <p className="mt-2 line-clamp-2 text-xs text-slate-500">{user.explanation}</p>
    </motion.button>
  );
}
