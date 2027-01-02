import React, { StrictMode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MonthlyDashboardTab } from '../components/MonthlyDashboardTab';
import { I18nProvider } from '../lib/i18n';
import { ThemeProvider } from '../lib/theme';
import type { Transaction } from '../types';

const SAMPLE_TRANSACTIONS: Transaction[] = [
  {
    id: 'tx-1',
    date: '2027-01-01',
    type: 'expense',
    title: 'Fuel',
    amount: 110,
    category: 'เดินทาง, รถ',
    wallet: 'K+',
  },
  {
    id: 'tx-2',
    date: '2027-01-01',
    type: 'expense',
    title: 'Lunch',
    amount: 70,
    category: 'อาหาร',
    wallet: 'เงินสด',
  },
  {
    id: 'tx-3',
    date: '2027-01-02',
    type: 'income',
    title: 'Salary',
    amount: 1000,
    category: 'เงินเดือน',
    wallet: 'SCB',
  },
];

describe('MonthlyDashboardTab under React StrictMode', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  const renderInStrictMode = (
    transactions: Transaction[] = [],
    onDeleteTransaction = vi.fn()
  ) =>
    render(
      <StrictMode>
        <ThemeProvider>
          <I18nProvider defaultLanguage="en">
            <MonthlyDashboardTab
              transactions={transactions}
              onDeleteTransaction={onDeleteTransaction}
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

  it('displays monthly transactions in calendar view and lets users click a day to inspect its items', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    renderInStrictMode(SAMPLE_TRANSACTIONS, onDelete);

    const monthSelect = screen.getByLabelText('Month') as HTMLSelectElement;
    const yearSelect = screen.getByLabelText('Year:') as HTMLSelectElement;
    await user.selectOptions(yearSelect, '2027');
    await user.selectOptions(monthSelect, '1');

    // Latest active day (Jan 2, 2027) is selected by default
    expect(screen.getByText('Transactions on January 2, 2027')).toBeInTheDocument();
    expect(screen.getByText('Salary')).toBeInTheDocument();
    expect(screen.queryByText('Fuel')).not.toBeInTheDocument();

    // Click Jan 1, 2027 to view its 2 transactions
    const jan1Button = screen.getByRole('button', {
      name: 'January 1, 2027 (2 items)',
    });
    await user.click(jan1Button);

    expect(screen.getByText('Transactions on January 1, 2027')).toBeInTheDocument();
    expect(screen.getByText('Fuel')).toBeInTheDocument();
    expect(screen.getByText('Lunch')).toBeInTheDocument();
    expect(screen.queryByText('Salary')).not.toBeInTheDocument();

    // Delete a transaction from the selected day panel
    await user.click(screen.getByRole('button', { name: 'Delete: Fuel' }));
    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(onDelete).toHaveBeenCalledWith('tx-1');

    // Click an empty day (Jan 5, 2027)
    const jan5Button = screen.getByRole('button', {
      name: 'January 5, 2027 (0 items)',
    });
    await user.click(jan5Button);
    expect(screen.getByText('No transactions recorded on this day')).toBeInTheDocument();

    // Switch to List view to see all transactions together
    await user.click(screen.getByRole('button', { name: 'List' }));
    expect(screen.getByText('Salary')).toBeInTheDocument();
    expect(screen.getByText('Fuel')).toBeInTheDocument();
    expect(screen.getByText('Lunch')).toBeInTheDocument();
  });
});
