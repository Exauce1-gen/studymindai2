import type { CSSProperties } from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from './theme';

// Petit bouton rond soleil / lune : bascule entre mode sombre et mode clair
export default function ThemeToggle({ style }: { style?: CSSProperties }) {
  const { theme, toggle } = useTheme();
  const toLight = theme === 'dark';
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={toLight ? 'Passer en mode clair' : 'Passer en mode sombre'}
      title={toLight ? 'Mode clair' : 'Mode sombre'}
      style={{
        width: 36,
        height: 36,
        borderRadius: '50%',
        border: '1px solid var(--sm-border)',
        background: 'var(--sm-card)',
        color: 'var(--sm-text-2)',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 0,
        flexShrink: 0,
        ...style,
      }}
    >
      {toLight ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}
