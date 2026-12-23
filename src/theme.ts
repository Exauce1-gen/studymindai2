import { useEffect, useState } from 'react';

// Thème de l'application : sombre par défaut, clair au choix.
// Le choix est mémorisé dans ce navigateur (clé "sm_theme") ; le script placé dans index.html
// l'applique avant l'affichage pour éviter tout flash.
export type Theme = 'dark' | 'light';

const KEY = 'sm_theme';

export function getTheme(): Theme {
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}

export function setTheme(theme: Theme) {
  const w = window as any;
  if (typeof w.smSetTheme === 'function') {
    w.smSetTheme(theme);
    return;
  }
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* ignoré */
  }
  document.documentElement.setAttribute('data-theme', theme);
  window.dispatchEvent(new Event('sm-theme'));
}

export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(getTheme);

  useEffect(() => {
    const sync = () => setThemeState(getTheme());
    window.addEventListener('sm-theme', sync);
    return () => window.removeEventListener('sm-theme', sync);
  }, []);

  return {
    theme,
    setTheme,
    toggle: () => setTheme(getTheme() === 'light' ? 'dark' : 'light'),
  };
}
