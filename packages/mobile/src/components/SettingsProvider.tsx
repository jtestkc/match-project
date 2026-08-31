import React, { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import {
  setReducedMotionOverride,
} from '../lib/settings';
import { colors as darkColors } from '../ui/tokens';

// Try to import expo-secure-store; fall back to null if native module
// is not linked (e.g. release APK without the native binding).
let SecureStore: {
  getItemAsync: (key: string) => Promise<string | null>;
  setItemAsync: (key: string, value: string) => Promise<void>;
} | null = null;
try {
  const mod = require('expo-secure-store');
  SecureStore = mod?.default ?? mod;
} catch {
  /* SecureStore not available — theme stays default dark */
}

export type Theme = 'dark' | 'light';

const lightColors = {
  canvas: '#f0f2f5',
  canvasAlt: '#e3e6ea',
  surface: '#ffffff',
  surfaceAlt: '#f0f2f5',
  field: '#e3e6ea',
  fieldFocus: '#d1d6dd',
  border: '#d1d6dd',
  borderDark: '#c2c7cf',
  mint: '#3cffd0',
  ultraviolet: '#5200ff',
  text: '#11212e',
  textSecondary: '#5a6675',
  textMuted: '#7a8390',
  white: '#11212e',
  danger: '#ff5b6a',
  warning: '#ffd54f',
  overlay: 'rgba(0,0,0,0.33)',
} as const;

export interface ColorSet {
  canvas: string;
  canvasAlt: string;
  surface: string;
  surfaceAlt: string;
  field: string;
  fieldFocus: string;
  border: string;
  borderDark: string;
  mint: string;
  ultraviolet: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  white: string;
  danger: string;
  warning: string;
  overlay: string;
}
export const themeColors = { dark: darkColors as ColorSet, light: lightColors as ColorSet };

export function getColors(theme: Theme): ColorSet {
  return theme === 'dark' ? darkColors : lightColors;
}

const THEME_KEY = 'beat_match_theme';

interface SettingsContextValue {
  reducedMotion: boolean;
  setReducedMotion: (value: boolean) => Promise<void>;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  colors: ColorSet;
}

const SettingsContext = createContext<SettingsContextValue | undefined>(undefined);

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used within SettingsProvider');
  return ctx;
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [reducedMotion, setReducedMotionState] = useState<boolean>(false);
  const [theme, setThemeState] = useState<Theme>('dark');

  // NOTE: We skip ALL SecureStore calls during boot. The expo-secure-store
  // JSI native module can synchronously block the JS thread during getItemAsync(),
  // which would freeze the app on the loading spinner. Users will see default
  // values on first launch.
  useEffect(() => {}, []); // No-op to satisfy React hooks rules

  const setReducedMotion = useCallback(async (value: boolean) => {
    await setReducedMotionOverride(value);
    setReducedMotionState(value);
  }, []);

  const persistTheme = useCallback((next: Theme) => {
    if (!SecureStore) return;
    SecureStore.setItemAsync(THEME_KEY, next).catch(() => {});
  }, []);

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    persistTheme(next);
  }, [persistTheme]);

  const toggleTheme = useCallback(() => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setThemeState(next);
    persistTheme(next);
  }, [theme, persistTheme]);

  return (
    <SettingsContext.Provider value={{ reducedMotion, setReducedMotion, theme, setTheme, toggleTheme, colors: getColors(theme) }}>
      {children}
    </SettingsContext.Provider>
  );
}