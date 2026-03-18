import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ThemeContextProvider, useThemeContext } from '../../context/ThemeContext';

// A test consumer that exposes the context values
function ThemeConsumer() {
  const { mode, toggleTheme } = useThemeContext();
  return (
    <div>
      <span data-testid="mode">{mode}</span>
      <button onClick={toggleTheme}>Toggle</button>
    </div>
  );
}

// Mock localStorage since jsdom may not provide a full implementation
const storageMap = new Map<string, string>();
const mockLocalStorage = {
  getItem: vi.fn((key: string) => storageMap.get(key) ?? null),
  setItem: vi.fn((key: string, value: string) => storageMap.set(key, value)),
  removeItem: vi.fn((key: string) => storageMap.delete(key)),
  clear: vi.fn(() => storageMap.clear()),
  get length() {
    return storageMap.size;
  },
  key: vi.fn((_i: number) => null),
};

Object.defineProperty(globalThis, 'localStorage', { value: mockLocalStorage, writable: true });

describe('ThemeContext', () => {
  beforeEach(() => {
    storageMap.clear();
    vi.clearAllMocks();
    document.documentElement.classList.remove('dark');
  });

  it('provides default light mode', () => {
    render(
      <ThemeContextProvider>
        <ThemeConsumer />
      </ThemeContextProvider>,
    );
    expect(screen.getByTestId('mode').textContent).toBe('light');
  });

  it('toggles from light to dark', () => {
    render(
      <ThemeContextProvider>
        <ThemeConsumer />
      </ThemeContextProvider>,
    );
    fireEvent.click(screen.getByText('Toggle'));
    expect(screen.getByTestId('mode').textContent).toBe('dark');
  });

  it('toggles from dark back to light', () => {
    render(
      <ThemeContextProvider>
        <ThemeConsumer />
      </ThemeContextProvider>,
    );
    fireEvent.click(screen.getByText('Toggle'));
    expect(screen.getByTestId('mode').textContent).toBe('dark');
    fireEvent.click(screen.getByText('Toggle'));
    expect(screen.getByTestId('mode').textContent).toBe('light');
  });

  it('persists theme to localStorage', () => {
    render(
      <ThemeContextProvider>
        <ThemeConsumer />
      </ThemeContextProvider>,
    );
    fireEvent.click(screen.getByText('Toggle'));
    expect(mockLocalStorage.setItem).toHaveBeenCalledWith('mms_theme', 'dark');
  });

  it('reads saved theme from localStorage', () => {
    storageMap.set('mms_theme', 'dark');
    render(
      <ThemeContextProvider>
        <ThemeConsumer />
      </ThemeContextProvider>,
    );
    expect(screen.getByTestId('mode').textContent).toBe('dark');
  });

  it('reads legacy mms_theme_mode key from localStorage', () => {
    storageMap.set('mms_theme_mode', 'dark');
    render(
      <ThemeContextProvider>
        <ThemeConsumer />
      </ThemeContextProvider>,
    );
    expect(screen.getByTestId('mode').textContent).toBe('dark');
  });

  it('adds dark class to document element when dark mode', () => {
    render(
      <ThemeContextProvider>
        <ThemeConsumer />
      </ThemeContextProvider>,
    );
    fireEvent.click(screen.getByText('Toggle'));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('removes dark class when switching back to light', () => {
    render(
      <ThemeContextProvider>
        <ThemeConsumer />
      </ThemeContextProvider>,
    );
    fireEvent.click(screen.getByText('Toggle'));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    fireEvent.click(screen.getByText('Toggle'));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('defaults to light when localStorage has an invalid value', () => {
    storageMap.set('mms_theme', 'invalid');
    render(
      <ThemeContextProvider>
        <ThemeConsumer />
      </ThemeContextProvider>,
    );
    expect(screen.getByTestId('mode').textContent).toBe('light');
  });
});
