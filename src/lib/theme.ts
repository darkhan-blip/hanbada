import type { ThemePreference } from '../types';

const STORAGE_KEY = 'hanbada-color-scheme';

export function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function resolveEffectiveTheme(pref: ThemePreference): 'light' | 'dark' {
  if (pref === 'light' || pref === 'dark') return pref;
  return getSystemPrefersDark() ? 'dark' : 'light';
}

export function applyThemePreference(pref: ThemePreference): void {
  if (typeof document === 'undefined') return;

  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  const metaContent = pref === 'system' ? 'light dark' : pref;
  if (meta) {
    meta.content = metaContent;
  }

  const effective = resolveEffectiveTheme(pref);
  document.documentElement.classList.toggle('dark', effective === 'dark');

  try {
    if (pref === 'system') {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, pref);
    }
  } catch {
    // Ignore storage block
  }
}

/**
 * Two-state quick toggle behavior:
 * Picks opposite of currently rendered scheme; if target matches system preference,
 * clears override back to 'system' instead of pinning it.
 */
export function computeNextQuickTheme(currentPref: ThemePreference): ThemePreference {
  const effective = resolveEffectiveTheme(currentPref);
  const target: 'light' | 'dark' = effective === 'dark' ? 'light' : 'dark';
  const systemEffective: 'light' | 'dark' = getSystemPrefersDark() ? 'dark' : 'light';
  return target === systemEffective ? 'system' : target;
}

export function subscribeThemeSync(onThemeExternalChange: (pref: ThemePreference) => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY) return;
    const val = e.newValue;
    const pref: ThemePreference = val === 'light' || val === 'dark' ? val : 'system';
    applyThemePreference(pref);
    onThemeExternalChange(pref);
  };

  const mql = window.matchMedia('(prefers-color-scheme: dark)');
  const onMediaChange = () => {
    // Never remove stored override; only re-sync .dark class if following system
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored !== 'light' && stored !== 'dark') {
        document.documentElement.classList.toggle('dark', mql.matches);
      }
    } catch {
      document.documentElement.classList.toggle('dark', mql.matches);
    }
  };

  window.addEventListener('storage', onStorage);
  mql.addEventListener('change', onMediaChange);
  return () => {
    window.removeEventListener('storage', onStorage);
    mql.removeEventListener('change', onMediaChange);
  };
}
