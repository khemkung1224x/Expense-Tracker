import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

describe('App integration flow', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  it('adds a transaction via EntryFormTab, shows it in recent transactions and Monthly Dashboard, and supports Undo/Redo via keyboard shortcuts (with no Navbar Undo/Redo buttons)', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Verify key a11y labels on form inputs and selects
    const amountInput = screen.getByLabelText(/จำนวนเงิน/i);
    const titleInput = screen.getByLabelText(/ชื่อรายการ/i);
    const dateInput = screen.getByLabelText(/วันที่/i);
    const categorySelect = screen.getByLabelText(/กลุ่ม/i);
    const walletSelect = screen.getByLabelText(/กระเป๋าตัง/i);

    expect(amountInput).toBeInTheDocument();
    expect(titleInput).toBeInTheDocument();
    expect(dateInput).toBeInTheDocument();
    expect(categorySelect).toBeInTheDocument();
    expect(walletSelect).toBeInTheDocument();

    // Navbar should NOT contain Undo/Redo buttons
    expect(screen.queryByRole('button', { name: 'เลิกทำ' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'ทำซ้ำ' })).not.toBeInTheDocument();

    // Fill out the EntryFormTab and submit a new expense
    await user.type(amountInput, '250');
    await user.type(titleInput, 'ข้าวผัดกุ้ง');
    await user.selectOptions(walletSelect, 'SCB');

    const submitButton = screen.getByRole('button', {
      name: /บันทึกรายจ่าย/i,
    });
    await user.click(submitButton);

    // Transaction appears in Recent Transactions
    expect(screen.getByText('ข้าวผัดกุ้ง')).toBeInTheDocument();
    expect(screen.getByText('รวม 1 รายการ')).toBeInTheDocument();

    // Switch to Monthly Dashboard tab and verify transaction is reflected there
    const desktopNav = screen.getByRole('tablist', {
      name: 'Primary navigation',
    });
    const monthlyTab = within(desktopNav).getByRole('tab', {
      name: 'สรุปรายเดือน',
    });
    await user.click(monthlyTab);

    expect(screen.getByText('แดชบอร์ดสรุปรายเดือน')).toBeInTheDocument();
    expect(screen.getByText('ข้าวผัดกุ้ง')).toBeInTheDocument();

    // Switch back to Entry tab to verify Undo / Redo via Ctrl+Z / Ctrl+Y
    const entryTab = within(desktopNav).getByRole('tab', {
      name: 'บันทึกรายการ',
    });
    await user.click(entryTab);

    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });

    // After Ctrl+Z Undo, transaction is removed
    expect(screen.queryByText('ข้าวผัดกุ้ง')).not.toBeInTheDocument();
    expect(screen.getByText('รวม 0 รายการ')).toBeInTheDocument();

    // After Ctrl+Y Redo, transaction is restored
    fireEvent.keyDown(window, { key: 'y', ctrlKey: true });
    expect(screen.getByText('ข้าวผัดกุ้ง')).toBeInTheDocument();
    expect(screen.getByText('รวม 1 รายการ')).toBeInTheDocument();
  });

  it('shows inline validation error when submitting empty or >200 char title', async () => {
    const user = userEvent.setup();
    render(<App />);

    const amountInput = screen.getByLabelText(/จำนวนเงิน/i);
    const titleInput = screen.getByLabelText(/ชื่อรายการ/i);

    await user.type(amountInput, '100');
    await user.type(titleInput, 'x'.repeat(201));

    await user.click(screen.getByRole('button', { name: /บันทึกรายจ่าย/i }));

    const alerts = screen.getAllByRole('alert');
    expect(
      alerts.some((el) => el.textContent?.includes('200'))
    ).toBe(true);
    expect(screen.getByText('รวม 0 รายการ')).toBeInTheDocument();
  });

  it('toggles language (TH <-> EN) and dark mode from Navbar with accessible attributes', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Toggle Dark Mode
    const darkToggle = screen.getByRole('button', { name: 'โหมดมืด' });
    expect(darkToggle).toHaveAttribute('aria-pressed', 'false');
    await user.click(darkToggle);

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    const lightToggle = screen.getByRole('button', { name: 'โหมดสว่าง' });
    expect(lightToggle).toHaveAttribute('aria-pressed', 'true');

    // Toggle Language to English
    const langToggle = screen.getByRole('button', { name: 'เปลี่ยนภาษา' });
    expect(langToggle).toHaveAttribute('aria-pressed', 'false');
    await user.click(langToggle);

    expect(screen.getByText('New Transaction')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Switch language' })
    ).toHaveAttribute('aria-pressed', 'true');
  });
});
