import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

export function ThemeToggle() {
  const [light, setLight] = useState(() => {
    try { return localStorage.getItem('fitsim-theme') === 'light'; } catch { return false; }
  });
  useEffect(() => {
    document.documentElement.dataset.theme = light ? 'light' : 'dark';
    try { localStorage.setItem('fitsim-theme', light ? 'light' : 'dark'); } catch { /* Keep the current theme usable when preference storage is unavailable. */ }
  }, [light]);
  return <button type="button" className="icon-button" aria-label={light ? 'Use dark theme' : 'Use light theme'} onClick={() => setLight(!light)}>{light ? <Moon size={18} /> : <Sun size={18} />}</button>;
}
