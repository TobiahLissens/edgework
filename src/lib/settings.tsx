import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type Theme = 'ice' | 'arena' | 'gala' | 'show';
export type Lang = 'en' | 'nl';
export type Rotation = 'ccw' | 'cw';

export interface Settings {
  theme: Theme;
  lang: Lang;
  /** Most skaters rotate counter-clockwise; clockwise skaters see feet and edges swapped. */
  rotation: Rotation;
  /** Show ISU codes (3Lz) first instead of names (triple Lutz). */
  codesFirst: boolean;
}

const KEY = 'edgework.settings.v1';

function defaults(): Settings {
  const nav = typeof navigator !== 'undefined' ? navigator.language.toLowerCase() : 'en';
  return { theme: 'ice', lang: nav.startsWith('nl') ? 'nl' : 'en', rotation: 'ccw', codesFirst: false };
}

export function loadSettings(): Settings {
  const d = defaults();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return d;
    const s = JSON.parse(raw) as Partial<Settings>;
    return {
      theme: (['ice', 'arena', 'gala', 'show'] as const).includes(s.theme as Theme) ? (s.theme as Theme) : d.theme,
      lang: s.lang === 'nl' || s.lang === 'en' ? s.lang : d.lang,
      rotation: s.rotation === 'cw' ? 'cw' : 'ccw',
      codesFirst: !!s.codesFirst
    };
  } catch {
    return d;
  }
}

interface Ctx {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
}

const SettingsContext = createContext<Ctx | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(loadSettings);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
      /* private mode: settings just won't persist */
    }
    const root = document.documentElement;
    root.className = 't-' + settings.theme;
    root.lang = settings.lang;
    const meta = document.querySelector('meta[name="theme-color"]');
    const bg = getComputedStyle(root).getPropertyValue('--bg').trim();
    if (meta && bg) meta.setAttribute('content', bg);
  }, [settings]);

  return (
    <SettingsContext.Provider value={{ settings, update: (patch) => setSettings((s) => ({ ...s, ...patch })) }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): Ctx {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings outside SettingsProvider');
  return ctx;
}
