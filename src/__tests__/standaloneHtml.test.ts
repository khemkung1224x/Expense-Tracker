import { describe, it, expect, afterEach } from 'vitest';
import { STANDALONE_HTML_CONTENT } from '../lib/standaloneHtml';

interface TestWindow extends Window {
  __xss?: number;
}

function extractMainScript(html: string): string {
  const parser = new DOMParser();
  const parsed = parser.parseFromString(html, 'text/html');
  const scripts = Array.from(parsed.querySelectorAll('script'))
    .map((s) => s.textContent ?? '')
    .filter((code) => code.includes('function renderRecentList'));

  if (scripts.length !== 1) {
    throw new Error(`Expected 1 main app script, found ${scripts.length}`);
  }
  return scripts[0];
}

function mountStandaloneApp(transactions: Array<Record<string, unknown>>) {
  const parser = new DOMParser();
  const parsed = parser.parseFromString(STANDALONE_HTML_CONTENT, 'text/html');
  // Remove scripts from body before mounting innerHTML
  parsed.body.querySelectorAll('script').forEach((s) => s.remove());
  document.body.innerHTML = parsed.body.innerHTML;

  window.localStorage.setItem(
    'STANDALONE_EXPENSE_DATA',
    JSON.stringify(transactions)
  );

  // Capture DOMContentLoaded listeners registered by the script so we can invoke
  // and clean them up without leaking across tests.
  const domReadyListeners: EventListenerOrEventListenerObject[] = [];
  const origAddEventListener = window.addEventListener.bind(window);
  window.addEventListener = ((
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | AddEventListenerOptions
  ) => {
    if (type === 'DOMContentLoaded') {
      domReadyListeners.push(listener);
      return;
    }
    origAddEventListener(type, listener, options);
  }) as typeof window.addEventListener;

  try {
    const mainScript = extractMainScript(STANDALONE_HTML_CONTENT);
    new Function(mainScript)();
  } finally {
    window.addEventListener = origAddEventListener;
  }

  const event = new Event('DOMContentLoaded');
  for (const listener of domReadyListeners) {
    if (typeof listener === 'function') {
      listener(event);
    } else {
      listener.handleEvent(event);
    }
  }
}

describe('STANDALONE_HTML_CONTENT XSS protection (CR-001)', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    window.localStorage.clear();
    delete (window as TestWindow).__xss;
  });

  it('defines escapeHtml helper in the embedded script', () => {
    expect(STANDALONE_HTML_CONTENT).toContain('function escapeHtml(value)');
    expect(STANDALONE_HTML_CONTENT).toContain(".replace(/&/g, '&amp;')");
    expect(STANDALONE_HTML_CONTENT).toContain(".replace(/</g, '&lt;')");
    expect(STANDALONE_HTML_CONTENT).toContain(".replace(/>/g, '&gt;')");
    expect(STANDALONE_HTML_CONTENT).toContain(".replace(/\"/g, '&quot;')");
    expect(STANDALONE_HTML_CONTENT).toContain(".replace(/'/g, '&#39;')");
  });

  it('uses data-delete-id with event delegation instead of inline onclick deleteTransaction', () => {
    expect(STANDALONE_HTML_CONTENT).toContain('data-delete-id="');
    expect(STANDALONE_HTML_CONTENT).not.toContain('onclick="deleteTransaction(');
    expect(STANDALONE_HTML_CONTENT).toContain("closest('[data-delete-id]')");
  });

  it('escapes malicious XSS payloads in title, category, date, and id across all rendered views', () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const currentMonthDate = `${year}-${month}-15`;

    const titlePayload = '<img src=x onerror="window.__xss=1">';
    const categoryPayload = '<img src=x onerror="window.__xss=2">อาหาร';
    const idPayload = `tx-1'" onclick="window.__xss=3" data-x="<script>window.__xss=4</script>`;

    mountStandaloneApp([
      {
        id: idPayload,
        date: currentMonthDate,
        type: 'expense',
        title: titlePayload,
        amount: 250,
        category: categoryPayload,
        wallet: 'SCB',
      },
      {
        id: 'tx-safe-2',
        date: currentMonthDate,
        type: 'income',
        title: '<b>Safe Income</b>',
        amount: 1000,
        category: '<svg onload="window.__xss=5">',
        wallet: 'K+',
      },
    ]);

    const win = window as TestWindow;

    // Ensure no XSS payload executed
    expect(win.__xss).toBeUndefined();

    // Recent list must not contain injected elements and must display escaped text
    const recentList = document.getElementById('recent-list');
    expect(recentList).not.toBeNull();
    expect(recentList?.querySelectorAll('img, script, svg').length).toBe(0);
    expect(recentList?.textContent).toContain(titlePayload);
    expect(recentList?.textContent).toContain(categoryPayload);

    // Monthly transaction list must escape title & category
    const monthlyTxList = document.getElementById('monthly-tx-list');
    expect(monthlyTxList).not.toBeNull();
    expect(monthlyTxList?.querySelectorAll('img, script, svg').length).toBe(0);
    expect(monthlyTxList?.textContent).toContain(titlePayload);
    expect(monthlyTxList?.textContent).toContain(categoryPayload);

    // Donut legends must escape category labels
    const expenseLegend = document.getElementById('donut-expense-legend');
    const incomeLegend = document.getElementById('donut-income-legend');
    expect(expenseLegend?.querySelectorAll('img, script, svg').length).toBe(0);
    expect(expenseLegend?.textContent).toContain(categoryPayload);
    expect(incomeLegend?.querySelectorAll('img, script, svg').length).toBe(0);
    expect(incomeLegend?.textContent).toContain('<svg onload="window.__xss=5">');

    // Delete button uses data-delete-id and preserves exact ID without inline onclick
    const deleteButtons = recentList?.querySelectorAll<HTMLButtonElement>('[data-delete-id]');
    expect(deleteButtons?.length).toBe(2);
    const maliciousBtn = deleteButtons?.[0];
    expect(maliciousBtn?.getAttribute('onclick')).toBeNull();
    expect(maliciousBtn?.getAttribute('data-delete-id')).toBe(idPayload);

    // Clicking the delete button via event delegation removes only that item cleanly
    maliciousBtn?.click();
    expect(win.__xss).toBeUndefined();

    const remainingButtons = recentList?.querySelectorAll<HTMLButtonElement>('[data-delete-id]');
    expect(remainingButtons?.length).toBe(1);
    expect(remainingButtons?.[0]?.getAttribute('data-delete-id')).toBe('tx-safe-2');
  });
});
