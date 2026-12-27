import React, { StrictMode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MonthlyDashboardTab } from '../components/MonthlyDashboardTab';
import { I18nProvider } from '../lib/i18n';
import { ThemeProvider } from '../lib/theme';

describe('MonthlyDashboardTab under React StrictMode', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  const renderInStrictMode = () =>
    render(
      <StrictMode>
        <ThemeProvider>
          <I18nProvider defaultLanguage="en">
            <MonthlyDashboardTab
              transactions={[]}
              onDeleteTransaction={vi.fn()}
            />
          </I18nProvider>
        </ThemeProvider>
      </StrictMode>
    );

  it('decrements year by exactly 1 when navigating backward from January to December', async () => {
    const user = userEvent.setup();
    renderInStrictMode();

    const monthSelect = screen.getByLabelText('Month') as HTMLSelectElement;
    const yearSelect = screen.getByLabelText('Year:') as HTMLSelectElement;
    const prevButton = screen.getByRole('button', { name: 'Previous month' });

    const initialYear = Number(yearSelect.value);

    // Move to January of initialYear
    await user.selectOptions(monthSelect, '1');
    expect(monthSelect.value).toBe('1');
    expect(Number(yearSelect.value)).toBe(initialYear);

    // Click Previous month -> should become December of (initialYear - 1), NOT (initialYear - 2)
    await user.click(prevButton);
    expect(monthSelect.value).toBe('12');
    expect(Number(yearSelect.value)).toBe(initialYear - 1);
  });

  it('increments year by exactly 1 when navigating forward from December to January', async () => {
    const user = userEvent.setup();
    renderInStrictMode();

    const monthSelect = screen.getByLabelText('Month') as HTMLSelectElement;
    const yearSelect = screen.getByLabelText('Year:') as HTMLSelectElement;
    const nextButton = screen.getByRole('button', { name: 'Next month' });

    const initialYear = Number(yearSelect.value);

    // Move to December of initialYear
    await user.selectOptions(monthSelect, '12');
    expect(monthSelect.value).toBe('12');
    expect(Number(yearSelect.value)).toBe(initialYear);

    // Click Next month -> should become January of (initialYear + 1), NOT (initialYear + 2)
    await user.click(nextButton);
    expect(monthSelect.value).toBe('1');
    expect(Number(yearSelect.value)).toBe(initialYear + 1);
  });
});
