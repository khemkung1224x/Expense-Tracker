import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  fetchTransactionsFromSheets,
  buildGetTransactionsUrl,
  CircuitBreaker,
  SHEETS_CONFIG,
  resetCircuitBreaker,
  getCircuitBreakerStatus,
} from '../lib/fetchTransactionsFromSheets';
import type { Transaction } from '../types';

const sampleTransactions: Transaction[] = [
  {
    id: 'tx-1',
    date: '2026-12-27',
    type: 'expense',
    title: 'Lunch',
    amount: 120,
    category: 'อาหาร',
    wallet: 'เงินสด',
  },
];

describe('fetchTransactionsFromSheets', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    resetCircuitBreaker();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('returns error immediately when URL is empty', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const result = await fetchTransactionsFromSheets('   ');
    expect(result.success).toBe(false);
    expect(result.error).toContain('empty');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns transactions when response is ok and payload is an array', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      json: async () => sampleTransactions,
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await fetchTransactionsFromSheets(
      'https://script.google.com/macros/s/test/exec',
      { baseDelayMs: 0 }
    );

    expect(result.success).toBe(true);
    expect(result.data).toEqual(sampleTransactions);
    expect(result.retryAttempt).toBe(0);
    expect(result.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('supports { success: true, transactions: [...] } payload shape', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      json: async () => ({
        success: true,
        transactions: sampleTransactions,
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await fetchTransactionsFromSheets(
      'https://script.google.com/macros/s/test/exec',
      { baseDelayMs: 0 }
    );

    expect(result.success).toBe(true);
    expect(result.data).toEqual(sampleTransactions);
  });

  it('handles non-ok HTTP responses (res.ok === false) and exhausts maxRetries', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      statusText: 'Internal Server Error',
      json: async () => ({}),
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await fetchTransactionsFromSheets(
      'https://script.google.com/macros/s/test/exec',
      { maxRetries: 2, baseDelayMs: 0 }
    );

    expect(result.success).toBe(false);
    expect(result.status).toBe(500);
    expect(result.retryAttempt).toBe(2);
    expect(result.error).toContain('HTTP 500');
    expect(result.error).toContain('Failed after 2 retries');
    // 1 initial attempt + 2 retries = 3 calls
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('retries with exponential backoff on transient failures and succeeds', async () => {
    vi.useFakeTimers();

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        statusText: 'Service Unavailable',
      })
      .mockRejectedValueOnce(new Error('Network blip'))
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        statusText: 'OK',
        json: async () => ({ success: true, transactions: sampleTransactions }),
      });

    vi.stubGlobal('fetch', fetchMock);

    const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout');

    const promise = fetchTransactionsFromSheets(
      'https://script.google.com/macros/s/test/exec',
      {
        maxRetries: 3,
        baseDelayMs: 500,
        maxDelayMs: 10_000,
        requestTimeoutMs: 10_000,
      }
    );

    // Run all timers so exponential backoff delays resolve: 500ms (attempt 0), 1000ms (attempt 1)
    await vi.runAllTimersAsync();
    const result = await promise;

    expect(result.success).toBe(true);
    expect(result.data).toEqual(sampleTransactions);
    expect(result.retryAttempt).toBe(2);
    expect(fetchMock).toHaveBeenCalledTimes(3);

    // Verify exponential backoff delays (500 * 2^0 = 500, 500 * 2^1 = 1000)
    const delays = setTimeoutSpy.mock.calls.map((call) => call[1]);
    expect(delays).toContain(500);
    expect(delays).toContain(1000);
  });

  it('aborts request when requestTimeoutMs is exceeded', async () => {
    vi.useFakeTimers();

    const fetchMock = vi.fn().mockImplementation(
      (_url: string, init?: RequestInit) =>
        new Promise((_resolve, reject) => {
          const signal = init?.signal;
          if (signal) {
            signal.addEventListener('abort', () => {
              const abortErr = new Error('The operation was aborted.');
              abortErr.name = 'AbortError';
              reject(abortErr);
            });
          }
        })
    );
    vi.stubGlobal('fetch', fetchMock);

    const promise = fetchTransactionsFromSheets(
      'https://script.google.com/macros/s/test/exec',
      {
        maxRetries: 1,
        baseDelayMs: 100,
        requestTimeoutMs: 250,
      }
    );

    await vi.runAllTimersAsync();
    const result = await promise;

    expect(result.success).toBe(false);
    expect(result.error).toContain('timed out after 250ms');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('updates circuit breaker failure count when retries are exhausted', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('Offline'));
    vi.stubGlobal('fetch', fetchMock);

    await fetchTransactionsFromSheets(
      'https://script.google.com/macros/s/test/exec',
      { maxRetries: 0, baseDelayMs: 0 }
    );

    expect(getCircuitBreakerStatus().failureCount).toBe(1);
  });

  it('buildGetTransactionsUrl appends action=getTransactions safely', () => {
    expect(buildGetTransactionsUrl('')).toBe('');
    expect(
      buildGetTransactionsUrl('https://script.google.com/macros/s/abc/exec')
    ).toBe('https://script.google.com/macros/s/abc/exec?action=getTransactions');
    expect(
      buildGetTransactionsUrl(
        'https://script.google.com/macros/s/abc/exec?foo=bar'
      )
    ).toBe(
      'https://script.google.com/macros/s/abc/exec?foo=bar&action=getTransactions'
    );
    expect(
      buildGetTransactionsUrl(
        'https://script.google.com/macros/s/abc/exec?action=getTransactions'
      )
    ).toBe('https://script.google.com/macros/s/abc/exec?action=getTransactions');
  });

  it('CircuitBreaker opens after failureThreshold and transitions to half-open after cooldown', () => {
    vi.useFakeTimers();
    const cb = new CircuitBreaker({
      ...SHEETS_CONFIG,
      failureThreshold: 2,
      resetTimeoutMs: 1000,
    });

    expect(cb.shouldExecute()).toBe(true);
    cb.recordResult(false);
    expect(cb.getStatus().state).toBe('closed');
    cb.recordResult(false);
    expect(cb.getStatus().state).toBe('open');
    expect(cb.shouldExecute()).toBe(false);

    vi.advanceTimersByTime(1000);
    expect(cb.shouldExecute()).toBe(true);
    expect(cb.getStatus().state).toBe('half-open');

    cb.recordResult(true);
    expect(cb.getStatus().state).toBe('closed');
    expect(cb.getStatus().failureCount).toBe(0);
  });
});
