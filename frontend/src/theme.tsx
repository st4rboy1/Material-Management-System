export type ThemeMode = 'light' | 'dark';
export type ThemePalette = 'default' | 'slate' | 'ocean' | 'warm';

export const themePalettes: Record<ThemePalette, Record<string, string>> = {
  default: {
    primary: '#1976d2',
    'primary-50': '#e3f2fd',
    'primary-100': '#bbdefb',
    'primary-200': '#90caf9',
    'primary-300': '#64b5f6',
    'primary-400': '#42a5f5',
    'primary-500': '#1976d2',
    'primary-600': '#1565c0',
    'primary-700': '#0d47a1',
  },
  slate: {
    primary: '#475569',
    'primary-50': '#f1f5f9',
    'primary-100': '#e2e8f0',
    'primary-200': '#cbd5e1',
    'primary-300': '#94a3b8',
    'primary-400': '#64748b',
    'primary-500': '#475569',
    'primary-600': '#334155',
    'primary-700': '#1e293b',
  },
  ocean: {
    primary: '#0369a1',
    'primary-50': '#f0f9ff',
    'primary-100': '#e0f2fe',
    'primary-200': '#bae6fd',
    'primary-300': '#7dd3fc',
    'primary-400': '#38bdf8',
    'primary-500': '#0ea5e9',
    'primary-600': '#0284c7',
    'primary-700': '#0369a1',
  },
  warm: {
    primary: '#d97706',
    'primary-50': '#fef3c7',
    'primary-100': '#fde68a',
    'primary-200': '#fcd34d',
    'primary-300': '#fbbf24',
    'primary-400': '#f59e0b',
    'primary-500': '#d97706',
    'primary-600': '#b45309',
    'primary-700': '#92400e',
  },
};

export const colors = {
  primary: { 50: '#e3f2fd', 100: '#bbdefb', 200: '#90caf9', 300: '#64b5f6', 400: '#42a5f5', 500: '#1976d2', 600: '#1565c0', 700: '#0d47a1' },
  secondary: { 500: '#dc004e' },
  success: { 500: '#2e7d32' },
  warning: { 500: '#ed6c02' },
  error: { 500: '#d32f2f' },
  info: { 500: '#0288d1' },
};
