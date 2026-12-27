import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  I18nProvider,
  useI18n,
  LANGUAGE_STORAGE_KEY,
} from '../lib/i18n';
import {
  ThemeProvider,
  useTheme,
  THEME_STORAGE_KEY,
} from '../lib/theme';

function I18nTestHarness() {
  const { language, toggleLanguage, setLanguage, t } = useI18n();
  return (
    <div>
      <span data-testid="lang">{language}</span>
      <span data-testid="nav-entry">{t('nav.entry')}</span>
      <span data-testid="interpolated">
        {t('entry.totalItems', { count: 7 })}
      </span>
      <button type="button" onClick={toggleLanguage}>
        Toggle Language
      </button>
      <button type="button" onClick={() => setLanguage('en')}>
        Set EN
      </button>
    </div>
  );
}

function ThemeTestHarness() {
  const { theme, isDark, toggleTheme, setTheme } = useTheme();
  return (
    <div>
      <span data-testid="theme">{theme}</span>
      <span data-testid="is-dark">{String(isDark)}</span>
      <button type="button" onClick={toggleTheme}>
        Toggle Theme
      </button>
      <button type="button" onClick={() => setTheme('dark')}>
        Set Dark
      </button>
    </div>
  );
}

describe('i18n and Theme providers', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
    document.documentElement.lang = '';
  });

  describe('I18nProvider (TH/EN switching & persistence)', () => {
    it('defaults to Thai (th), switches to English (en), interpolates params, and persists', async () => {
      const user = userEvent.setup();
      render(
        <I18nProvider>
          <I18nTestHarness />
        </I18nProvider>
      );

      expect(screen.getByTestId('lang')).toHaveTextContent('th');
      expect(screen.getByTestId('nav-entry')).toHaveTextContent('บันทึกรายการ');
      expect(screen.getByTestId('interpolated')).toHaveTextContent('รวม 7 รายการ');
      expect(document.documentElement.lang).toBe('th');
      expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('th');

      await user.click(screen.getByRole('button', { name: 'Toggle Language' }));

      expect(screen.getByTestId('lang')).toHaveTextContent('en');
      expect(screen.getByTestId('nav-entry')).toHaveTextContent('Add Entry');
      expect(screen.getByTestId('interpolated')).toHaveTextContent('7 total');
      expect(document.documentElement.lang).toBe('en');
      expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');
    });

    it('restores persisted language from localStorage on mount', () => {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en');
      render(
        <I18nProvider>
          <I18nTestHarness />
        </I18nProvider>
      );

      expect(screen.getByTestId('lang')).toHaveTextContent('en');
      expect(screen.getByTestId('nav-entry')).toHaveTextContent('Add Entry');
    });
  });

  describe('ThemeProvider (Light/Dark toggling & persistence)', () => {
    it('defaults to light mode, toggles dark class on documentElement, and persists', async () => {
      const user = userEvent.setup();
      render(
        <ThemeProvider>
          <ThemeTestHarness />
        </ThemeProvider>
      );

      expect(screen.getByTestId('theme')).toHaveTextContent('light');
      expect(screen.getByTestId('is-dark')).toHaveTextContent('false');
      expect(document.documentElement.classList.contains('dark')).toBe(false);
      expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');

      await user.click(screen.getByRole('button', { name: 'Toggle Theme' }));

      expect(screen.getByTestId('theme')).toHaveTextContent('dark');
      expect(screen.getByTestId('is-dark')).toHaveTextContent('true');
      expect(document.documentElement.classList.contains('dark')).toBe(true);
      expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');

      await user.click(screen.getByRole('button', { name: 'Toggle Theme' }));
      expect(screen.getByTestId('theme')).toHaveTextContent('light');
      expect(document.documentElement.classList.contains('dark')).toBe(false);
      expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    });

    it('restores persisted dark theme from localStorage on mount', () => {
      localStorage.setItem(THEME_STORAGE_KEY, 'dark');
      render(
        <ThemeProvider>
          <ThemeTestHarness />
        </ThemeProvider>
      );

      expect(screen.getByTestId('theme')).toHaveTextContent('dark');
      expect(screen.getByTestId('is-dark')).toHaveTextContent('true');
      expect(document.documentElement.classList.contains('dark')).toBe(true);
    });
  });
});
