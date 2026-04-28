import { motion } from 'framer-motion';

export function PeerClusterConstellation({ clusters = [] }) {
  if (!clusters.length) {
    return <p className="text-sm text-slate-500">No peer cluster data available.</p>;
  }

  const width = 640;
  const height = 260;

  return (
    <div className="rounded-[20px] border border-slate-200 bg-white/70 p-4">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-[260px] w-full">
        {clusters.slice(0, 6).map((cluster, i) => {
          const cx = 90 + (i % 3) * 220;
          const cy = 74 + Math.floor(i / 3) * 130;
          const riskColor = cluster.avg_risk >= 75 ? '#EF4444' : cluster.avg_risk >= 55 ? '#F59E0B' : '#06B6D4';
          const outliers = cluster.outliers || [];

          return (
            <g key={cluster.role}>
              {outliers.slice(0, 4).map((id, k) => {
                const angle = (k / Math.max(outliers.length, 1)) * Math.PI * 2;
                const ox = cx + Math.cos(angle) * 40;
                const oy = cy + Math.sin(angle) * 40;
                return (
                  <g key={`${cluster.role}-${id}`}>
                    <line x1={cx} y1={cy} x2={ox} y2={oy} stroke="#cbd5e1" strokeWidth="1.2" />
                    <circle cx={ox} cy={oy} r="5" fill="#f8fafc" stroke={riskColor} strokeWidth="1.5" />
                  </g>
                );
              })}

              <circle cx={cx} cy={cy} r="16" fill={riskColor} fillOpacity="0.15" stroke={riskColor} strokeWidth="2" />
              <text x={cx} y={cy + 4} textAnchor="middle" fontSize="10" fill="#334155" fontWeight="600">
                {cluster.role.slice(0, 6)}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="mt-3 grid gap-2 md:grid-cols-3">
        {clusters.slice(0, 6).map((cluster, idx) => (
          <motion.div
            key={cluster.role}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.04 }}
            className="rounded-xl2 border border-slate-200 bg-white/80 px-3 py-2 text-xs"
          >
            <p className="font-semibold text-slate-800">{cluster.role}</p>
            <p className="text-slate-500">Avg risk {cluster.avg_risk.toFixed(1)}</p>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
