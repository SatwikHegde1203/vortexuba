import { motion } from 'framer-motion';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

export function ThemeToggle({ className = '' }) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`theme-switch ${className}`}
      title={isDark ? 'Dark mode' : 'Light mode'}
    >
      <motion.span
        className="theme-switch-thumb"
        initial={false}
        animate={{ x: isDark ? 40 : 0 }}
        transition={{ type: 'spring', stiffness: 380, damping: 28, mass: 0.5 }}
      >
        {isDark ? <Moon size={14} /> : <Sun size={14} />}
      </motion.span>
    </button>
  );
}
