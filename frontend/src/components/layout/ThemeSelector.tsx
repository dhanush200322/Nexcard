import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme, type ThemeMode } from '../../context/ThemeContext';
import './ThemeSelector.css';

const THEME_OPTIONS: Array<{ mode: ThemeMode; label: string; icon: typeof Sun }> = [
  { mode: 'light', label: 'Light', icon: Sun },
  { mode: 'dark', label: 'Dark', icon: Moon },
  { mode: 'system', label: 'System', icon: Monitor },
];

export function ThemeSelector() {
  const { themeMode, setThemeMode } = useTheme();

  return (
    <div className="nc-theme-group" role="group" aria-label="Select theme mode">
      <span className="nc-theme-label">Theme:</span>
      {THEME_OPTIONS.map(({ mode, label, icon: Icon }) => {
        const active = themeMode === mode;
        return (
          <button
            key={mode}
            type="button"
            className={`nc-theme-pill ${active ? 'is-active' : ''}`}
            aria-pressed={active}
            onClick={() => setThemeMode(mode)}
          >
            <Icon size={12} aria-hidden="true" />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
