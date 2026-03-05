import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import type { ThemeMode, ThemePalette } from '../theme';
import { themePalettes } from '../theme';

interface ThemeContextType {
  mode: ThemeMode;
  palette: ThemePalette;
  toggleTheme: () => void;
  setPalette: (palette: ThemePalette) => void;
}

const ThemeContext = createContext<ThemeContextType>({ 
  mode: 'light', 
  palette: 'default',
  toggleTheme: () => {},
  setPalette: () => {}
});

export const useThemeContext = () => useContext(ThemeContext);

interface Props { children: ReactNode }

export const ThemeContextProvider: React.FC<Props> = ({ children }) => {
  const [mode, setMode] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('mms_theme_mode');
    return (saved === 'dark' || saved === 'light') ? saved : 'light';
  });

  const [palette, setPaletteState] = useState<ThemePalette>(() => {
    const saved = localStorage.getItem('mms_theme_palette');
    return (saved === 'default' || saved === 'slate' || saved === 'ocean' || saved === 'warm') ? saved as ThemePalette : 'default';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', mode === 'dark');
    localStorage.setItem('mms_theme_mode', mode);
  }, [mode]);

  useEffect(() => {
    // Apply palette colors as CSS variables
    const colors = themePalettes[palette];
    Object.entries(colors).forEach(([key, value]) => {
      document.documentElement.style.setProperty(`--color-${key}`, value);
    });
    localStorage.setItem('mms_theme_palette', palette);
  }, [palette]);

  const toggleTheme = () => setMode(prev => prev === 'light' ? 'dark' : 'light');
  const setPalette = (p: ThemePalette) => setPaletteState(p);

  return <ThemeContext.Provider value={{ mode, palette, toggleTheme, setPalette }}>{children}</ThemeContext.Provider>;
};
