import { motion } from 'framer-motion';
import { AnimatedCounter } from './AnimatedCounter';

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

function colorForRisk(score) {
  const safeScore = Math.min(100, Math.max(0, Number(score) || 0));
  const decile = Math.min(9, Math.floor(safeScore / 10));
  return RISK_DECILE_COLORS[decile];
}

export function RiskGauge({ score = 0, label = 'Risk Score' }) {
  const radius = 47;
  const circ = 2 * Math.PI * radius;
  const pct = Math.max(0, Math.min(100, score));
  const offset = circ - (pct / 100) * circ;
  const color = colorForRisk(score);

  return (
    <motion.div className="glass float-panel rounded-xl2 p-4" whileHover={{ y: -4 }}>
      <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">{label}</p>
      <div className="relative mx-auto flex h-32 w-32 items-center justify-center">
        <svg width="132" height="132" className="-rotate-90">
          <circle cx="66" cy="66" r={radius} stroke="#e2e8f0" strokeWidth="10" fill="none" />
          <circle
            cx="66"
            cy="66"
            r={radius}
            stroke={color}
            strokeWidth="10"
            fill="none"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={offset}
            style={{ transition: 'stroke-dashoffset 900ms cubic-bezier(0.22,1,0.36,1)' }}
          />
        </svg>
        <div className="absolute text-center">
          <p className="text-2xl font-semibold text-slate-900">
            <AnimatedCounter value={pct} format={(n) => `${Math.round(n)}`} />
          </p>
          <p className="text-xs text-slate-500">/ 100</p>
        </div>
      </div>
    </motion.div>
  );
}
