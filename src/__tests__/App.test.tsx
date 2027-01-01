import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, within, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import { resetCircuitBreaker } from '../lib/fetchTransactionsFromSheets';
import {
  getStoredWebAppUrl,
  isEnvWebAppUrl,
  saveStoredWebAppUrl,
} from '../data/mockData';

const TEST_SHEETS_URL = 'https://script.google.com/macros/s/test-sheet/exec';
const TEST_SHEETS_URL_2 = 'https://script.google.com/macros/s/test-sheet-2/exec';

describe('App integration flow', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
    resetCircuitBreaker();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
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

  it('CR-004: rolls back optimistic add and shows error toast when Google Sheets POST fails', async () => {
    localStorage.setItem('EXPENSE_TRACKER_APPS_SCRIPT_URL', TEST_SHEETS_URL);

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (_input, init) => {
        if (init?.method === 'POST') {
          return {
            ok: false,
            status: 500,
            statusText: 'Internal Server Error',
            text: async () => '',
          } as Response;
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, transactions: [] }),
        } as Response;
      });

    const user = userEvent.setup();
    render(<App />);

    // Wait for initial sync to finish so EntryFormTab is visible
    const amountInput = await screen.findByLabelText(/จำนวนเงิน/i);
    const titleInput = screen.getByLabelText(/ชื่อรายการ/i);

    await user.type(amountInput, '180');
    await user.type(titleInput, 'ชาเขียวเย็น');
    await user.click(screen.getByRole('button', { name: /บันทึกรายจ่าย/i }));

    // POST failed -> transaction should be rolled back and error toast displayed
    await waitFor(() => {
      expect(screen.queryByText('ชาเขียวเย็น')).not.toBeInTheDocument();
      expect(screen.getByText('รวม 0 รายการ')).toBeInTheDocument();
    });

    const alerts = screen.getAllByRole('alert');
    expect(alerts.some((el) => el.textContent?.includes('HTTP 500'))).toBe(true);
    expect(fetchSpy).toHaveBeenCalledWith(
      TEST_SHEETS_URL,
      expect.objectContaining({
        method: 'POST',
        mode: 'cors',
      })
    );
  });

  it('CR-005: syncs Undo and Redo diffs with Google Sheets via postToSheets', async () => {
    localStorage.setItem('EXPENSE_TRACKER_APPS_SCRIPT_URL', TEST_SHEETS_URL);

    const postBodies: Array<Record<string, unknown>> = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_input, init) => {
      if (init?.method === 'POST') {
        const parsed = JSON.parse(String(init.body)) as Record<string, unknown>;
        postBodies.push(parsed);
        return {
          ok: true,
          status: 200,
          text: async () => JSON.stringify({ success: true }),
        } as Response;
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ success: true, transactions: [] }),
      } as Response;
    });

    const user = userEvent.setup();
    render(<App />);

    const amountInput = await screen.findByLabelText(/จำนวนเงิน/i);
    const titleInput = screen.getByLabelText(/ชื่อรายการ/i);

    await user.type(amountInput, '320');
    await user.type(titleInput, 'ก๋วยเตี๋ยวเรือ');
    await user.click(screen.getByRole('button', { name: /บันทึกรายจ่าย/i }));

    await waitFor(() => {
      expect(screen.getByText('ก๋วยเตี๋ยวเรือ')).toBeInTheDocument();
      expect(postBodies.length).toBe(1);
    });

    const createdId = String(postBodies[0].id);
    expect(createdId).toMatch(/^tx-/);

    // Undo via Ctrl+Z should send delete action to Google Sheets
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });

    await waitFor(() => {
      expect(screen.queryByText('ก๋วยเตี๋ยวเรือ')).not.toBeInTheDocument();
      expect(postBodies.length).toBe(2);
    });
    expect(postBodies[1]).toEqual({ action: 'delete', id: createdId });

    // Redo via Ctrl+Y should re-post the restored transaction to Google Sheets
    fireEvent.keyDown(window, { key: 'y', ctrlKey: true });

    await waitFor(() => {
      expect(screen.getByText('ก๋วยเตี๋ยวเรือ')).toBeInTheDocument();
      expect(postBodies.length).toBe(3);
    });
    expect(postBodies[2]).toMatchObject({
      id: createdId,
      title: 'ก๋วยเตี๋ยวเรือ',
      amount: 320,
    });
  });

  it('CR-007: keeps the latest sync result when overlapping syncTransactionsFromSheets requests resolve out of order', async () => {
    localStorage.setItem('EXPENSE_TRACKER_APPS_SCRIPT_URL', TEST_SHEETS_URL);

    let resolveFirst!: (value: Response) => void;
    let resolveSecond!: (value: Response) => void;
    let getCallCount = 0;

    vi.spyOn(globalThis, 'fetch').mockImplementation(() => {
      getCallCount += 1;
      if (getCallCount === 1) {
        return new Promise<Response>((resolve) => {
          resolveFirst = resolve;
        });
      }
      return new Promise<Response>((resolve) => {
        resolveSecond = resolve;
      });
    });

    const user = userEvent.setup();
    render(<App />);

    // First sync request is now in flight
    await waitFor(() => {
      expect(getCallCount).toBe(1);
    });

    // Open Google Sheets modal and save a new URL to trigger a second overlapping sync
    const sheetsButton = screen.getByRole('button', {
      name: 'ตั้งค่า Google Sheets',
    });
    await user.click(sheetsButton);

    const dialog = screen.getByRole('dialog');
    const urlInput = within(dialog).getByLabelText(/Google Apps Script Web App URL/i);
    await user.clear(urlInput);
    await user.type(urlInput, TEST_SHEETS_URL_2);
    await user.click(within(dialog).getByRole('button', { name: 'บันทึก' }));

    await waitFor(() => {
      expect(getCallCount).toBe(2);
    });

    // Close modal so EntryFormTab is easy to assert
    fireEvent.keyDown(window, { key: 'Escape' });

    // Resolve the SECOND (latest) request first
    resolveSecond({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        transactions: [
          {
            id: 'tx-latest',
            date: '2026-12-27',
            type: 'expense',
            title: 'รายการล่าสุด',
            amount: 500,
            category: 'อาหาร',
            wallet: 'SCB',
          },
        ],
      }),
    } as Response);

    expect(await screen.findByText('รายการล่าสุด')).toBeInTheDocument();

    // Now resolve the FIRST (stale) request with older data
    resolveFirst({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        transactions: [
          {
            id: 'tx-stale',
            date: '2026-12-26',
            type: 'expense',
            title: 'รายการเก่าที่ตอบช้า',
            amount: 99,
            category: 'อาหาร',
            wallet: 'SCB',
          },
        ],
      }),
    } as Response);

    // Give microtasks a chance to flush and confirm latest result was NOT overwritten
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getByText('รายการล่าสุด')).toBeInTheDocument();
    expect(screen.queryByText('รายการเก่าที่ตอบช้า')).not.toBeInTheDocument();
  });

  it('BYO Sheets: prioritizes localStorage Web App URL over VITE_GOOGLE_APPS_SCRIPT_URL and preserves explicit disconnect', () => {
    vi.stubEnv('VITE_GOOGLE_APPS_SCRIPT_URL', TEST_SHEETS_URL);

    // No local preference yet -> falls back to env URL
    expect(getStoredWebAppUrl()).toBe(TEST_SHEETS_URL);
    expect(isEnvWebAppUrl()).toBe(true);

    // User saves their own Sheet URL -> overrides env URL
    saveStoredWebAppUrl(TEST_SHEETS_URL_2);
    expect(getStoredWebAppUrl()).toBe(TEST_SHEETS_URL_2);
    expect(isEnvWebAppUrl()).toBe(false);

    // User explicitly disconnects -> stays disconnected instead of reverting to env URL
    saveStoredWebAppUrl('');
    expect(getStoredWebAppUrl()).toBe('');
    expect(isEnvWebAppUrl()).toBe(false);
  });

  it('BYO Sheets: disconnecting in GoogleSheetsModal clears local transactions cache and disconnects sheet', async () => {
    localStorage.setItem('EXPENSE_TRACKER_APPS_SCRIPT_URL', TEST_SHEETS_URL);

    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        transactions: [
          {
            id: 'tx-private-1',
            date: '2026-12-27',
            type: 'expense',
            title: 'รายการส่วนตัว',
            amount: 450,
            category: 'อาหาร',
            wallet: 'SCB',
          },
        ],
      }),
    } as Response);

    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByText('รายการส่วนตัว')).toBeInTheDocument();

    const sheetsButton = screen.getByRole('button', {
      name: 'ตั้งค่า Google Sheets',
    });
    await user.click(sheetsButton);

    const dialog = screen.getByRole('dialog');
    const disconnectButton = within(dialog).getByRole('button', {
      name: 'ตัดการเชื่อมต่อ',
    });
    await user.click(disconnectButton);

    expect(localStorage.getItem('EXPENSE_TRACKER_APPS_SCRIPT_URL')).toBe('');
    expect(
      within(dialog).queryByRole('button', { name: 'ตัดการเชื่อมต่อ' })
    ).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });

    await waitFor(() => {
      expect(screen.queryByText('รายการส่วนตัว')).not.toBeInTheDocument();
      expect(screen.getByText('รวม 0 รายการ')).toBeInTheDocument();
    });
  });
});
