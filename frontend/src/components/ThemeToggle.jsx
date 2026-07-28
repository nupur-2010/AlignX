import { Sun, Moon, Eye } from "lucide-react";
import { useTheme, THEMES } from "../context/ThemeContext.jsx";

const THEME_ICONS = {
  [THEMES.dark]: Moon,
  [THEMES.light]: Sun,
  [THEMES.eyeshield]: Eye,
};

const THEME_ICON_CLASS = {
  [THEMES.dark]: "text-[var(--ax-primary-400)] drop-shadow-[0_0_10px_var(--ax-primary-400)]",
  [THEMES.light]: "text-[var(--ax-warning-400)] drop-shadow-[0_0_10px_var(--ax-warning-400)]",
  [THEMES.eyeshield]: "text-[var(--ax-success-400)] drop-shadow-[0_0_10px_var(--ax-success-400)]",
};

export const ThemeToggle = ({ className = "" }) => {
  const { theme, cycleTheme } = useTheme();
  const ThemeIcon = THEME_ICONS[theme];

  return (
    <button
      onClick={cycleTheme}
      className={`group relative p-3 rounded-2xl bg-[var(--ax-surface)] border border-[var(--ax-border)] hover:border-[var(--ax-border-strong)] hover:bg-[var(--ax-surface-hover)] shadow-lg transition-all duration-200 hover:scale-105 ${className}`}
      aria-label="Toggle theme"
    >
      <ThemeIcon className={`w-5 h-5 transition-all duration-200 ${THEME_ICON_CLASS[theme]}`} />
      <span className="ax-tooltip capitalize">{theme} theme</span>
    </button>
  );
};
