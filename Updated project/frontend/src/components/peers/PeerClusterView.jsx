import { motion } from 'framer-motion';

export function PeerClusterView({ clusters = [] }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {clusters.map((cluster, idx) => (
        <motion.div
          key={cluster.role}
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ delay: idx * 0.05 }}
          viewport={{ once: true }}
          className="glass rounded-xl2 p-5 transition hover:-translate-y-1 hover:shadow-lift"
        >
          <p className="text-sm font-medium text-slate-500">{cluster.role}</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{cluster.avg_risk.toFixed(1)}</p>
          <p className="text-xs text-slate-500">Average risk score • {cluster.users} users</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {cluster.outliers.map((id) => (
              <span key={id} className="rounded-full bg-orange-100 px-2.5 py-1 text-xs font-semibold text-orange-700">
                {id}
              </span>
            ))}
          </div>
        </motion.div>
      ))}
    </div>
  );
}
