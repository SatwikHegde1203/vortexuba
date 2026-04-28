import { animate } from 'framer-motion';
import { useEffect, useState } from 'react';

export function AnimatedCounter({ value, format = (n) => Math.round(n).toString() }) {
  const [displayValue, setDisplayValue] = useState(format(0));

  useEffect(() => {
    const controls = animate(0, value || 0, {
      duration: 0.9,
      ease: 'easeOut',
      onUpdate: (latest) => {
        setDisplayValue(format(latest));
      },
    });
    return controls.stop;
  }, [value, format]);

  return <span>{displayValue}</span>;
}
