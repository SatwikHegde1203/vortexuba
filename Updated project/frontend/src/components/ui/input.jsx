import { cn } from '../../lib/utils';

export function Input({ className, ...props }) {
  return (
    <input
      className={cn(
        'h-11 w-full rounded-xl2 border border-slate-200/90 bg-white/85 px-4 text-sm text-slate-800 shadow-sm backdrop-blur transition focus:border-primaryA/45 focus:outline-none focus:ring-2 focus:ring-primaryA/20',
        className
      )}
      {...props}
    />
  );
}
