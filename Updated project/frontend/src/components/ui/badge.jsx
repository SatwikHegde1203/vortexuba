import { cn } from '../../lib/utils';

const styles = {
  Low: 'bg-cyan-100 text-cyan-700',
  Medium: 'bg-amber-100 text-amber-700',
  High: 'bg-orange-100 text-orange-700',
  Critical: 'bg-red-100 text-red-700',
};

export function RiskBadge({ level, className }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold',
        styles[level] || 'bg-slate-100 text-slate-700',
        className
      )}
    >
      {level}
    </span>
  );
}
