/**
 * fetchTransactionsFromSheets.ts
 *
 * Fetch transactions from Google Sheets with:
 * - HTTP status (`res.ok`) verification
 * - AbortController request timeout (default 10s)
 * - Exponential backoff retry logic (default maxRetries = 3)
 * - Circuit breaker protection
 * - Graceful error handling
 */

import type { Transaction } from '../types';
import { logger } from './logger';

// ─── Configuration ───────────────────────────────────────────────────────────

export interface SheetsConfig {
  /** Google Sheets Web App URL (must be HTTPS) */
  url: string;
  /** Maximum number of retry attempts after the initial request */
  maxRetries: number;
  /** Base delay in milliseconds between retries (exponential backoff) */
  baseDelayMs: number;
  /** Maximum delay between retries */
  maxDelayMs: number;
  /** Request timeout in milliseconds */
  requestTimeoutMs: number;
  /** Circuit breaker consecutive failure threshold */
  failureThreshold: number;
  /** Cooldown time before half-open retry when circuit is open */
  resetTimeoutMs: number;
  /** Optional bearer token for authenticated endpoints */
  authorizationToken?: string;
}

export const SHEETS_CONFIG: Readonly<SheetsConfig> = Object.freeze({
  url: 'https://script.google.com/macros/s/YOUR_SHEET_WEB_APP_URL/exec',
  maxRetries: 3,
  baseDelayMs: 1000,
  maxDelayMs: 10_000,
  requestTimeoutMs: 10_000,
  failureThreshold: 5,
  resetTimeoutMs: 30_000,
});

// ─── Types ───────────────────────────────────────────────────────────────────

export interface FetchResult {
  success: boolean;
  error?: string;
  data?: Transaction[];
  retryAttempt?: number;
  responseTimeMs?: number;
  status?: number;
}

export interface CircuitState {
  state: 'closed' | 'open' | 'half-open';
  failureCount: number;
  lastFailureTime: number | null;
}

// ─── Circuit Breaker ─────────────────────────────────────────────────────────

export class CircuitBreaker {
  private config: Readonly<SheetsConfig>;
  private state: CircuitState;

  constructor(config: Readonly<SheetsConfig>) {
    this.config = config;
    this.state = {
      state: 'closed',
      failureCount: 0,
      lastFailureTime: null,
    };
  }

  public shouldExecute(): boolean {
    if (this.state.state === 'open') {
      const elapsed = Date.now() - (this.state.lastFailureTime ?? 0);
      if (elapsed >= this.config.resetTimeoutMs) {
        this.state.state = 'half-open';
        return true;
      }
      return false;
    }
    return true;
  }

  public recordResult(success: boolean): void {
    if (success) {
      this.state.state = 'closed';
      this.state.failureCount = 0;
      this.state.lastFailureTime = null;
    } else {
      this.state.failureCount += 1;
      this.state.lastFailureTime = Date.now();
      if (this.state.failureCount >= this.config.failureThreshold) {
        this.state.state = 'open';
      }
    }
  }

  public getStatus(): Readonly<CircuitState> {
    return { ...this.state };
  }

  public reset(): void {
    this.state = {
      state: 'closed',
      failureCount: 0,
      lastFailureTime: null,
    };
  }
}

const defaultCircuitBreaker = new CircuitBreaker(SHEETS_CONFIG);

// ─── Helpers ─────────────────────────────────────────────────────────────────

function sleep(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function buildGetTransactionsUrl(baseUrl: string): string {
  const trimmed = baseUrl.trim();
  if (!trimmed) return '';
  if (/[?&]action=/.test(trimmed)) return trimmed;
  return trimmed.includes('?')
    ? `${trimmed}&action=getTransactions`
    : `${trimmed}?action=getTransactions`;
}

function extractTransactions(payload: unknown): Transaction[] {
  if (Array.isArray(payload)) {
    return payload as Transaction[];
  }
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    if (record.success === false) {
      throw new Error(
        typeof record.message === 'string' && record.message
          ? record.message
          : 'Invalid response from Google Sheets'
      );
    }
    if (Array.isArray(record.transactions)) {
      return record.transactions as Transaction[];
    }
    if (Array.isArray(record.data)) {
      return record.data as Transaction[];
    }
  }
  throw new Error('Invalid response structure from Google Sheets');
}

// ─── Main Fetch Function ─────────────────────────────────────────────────────

/**
 * Fetch transactions from Google Sheets with `res.ok` check, AbortController
 * timeout, and exponential backoff retry logic (`maxRetries = 3` by default).
 *
 * Accepts either a partial config object or `(url, partialConfig)` for convenience.
 */
export async function fetchTransactionsFromSheets(
  urlOrConfig?: string | Partial<SheetsConfig>,
  extraConfig?: Partial<Omit<SheetsConfig, 'url'>>
): Promise<FetchResult> {
  const customConfig: Partial<SheetsConfig> =
    typeof urlOrConfig === 'string'
      ? { ...extraConfig, url: urlOrConfig }
      : urlOrConfig ?? {};

  const config: SheetsConfig = { ...SHEETS_CONFIG, ...customConfig };
  const targetUrl = config.url.trim();

  if (!targetUrl) {
    return {
      success: false,
      error: 'Google Sheets Web App URL is empty.',
    };
  }

  if (!defaultCircuitBreaker.shouldExecute()) {
    return {
      success: false,
      error: 'Circuit breaker is open. Please retry shortly.',
    };
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (config.authorizationToken) {
    headers['Authorization'] = `Bearer ${config.authorizationToken}`;
  }

  let lastErrorMessage = 'Unknown error';
  let lastStatus: number | undefined;
  const maxRetries = Math.max(0, config.maxRetries);

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(
      () => controller.abort(),
      config.requestTimeoutMs
    );
    const attemptStart =
      typeof performance !== 'undefined' ? performance.now() : Date.now();

    try {
      const response = await fetch(targetUrl, {
        method: 'GET',
        headers,
        signal: controller.signal,
      });

      const attemptEnd =
        typeof performance !== 'undefined' ? performance.now() : Date.now();
      const responseTimeMs = Math.max(0, Math.round(attemptEnd - attemptStart));

      if (!response.ok) {
        lastStatus = response.status;
        throw new Error(
          `HTTP ${response.status}: ${response.statusText || 'Request failed'}`
        );
      }

      const rawData = await response.json();
      const transactions = extractTransactions(rawData);

      defaultCircuitBreaker.recordResult(true);
      return {
        success: true,
        data: transactions,
        retryAttempt: attempt,
        responseTimeMs,
        status: response.status,
      };
    } catch (error) {
      const isAbortError =
        (error instanceof DOMException && error.name === 'AbortError') ||
        (error instanceof Error && error.name === 'AbortError');

      lastErrorMessage = isAbortError
        ? `Request timed out after ${config.requestTimeoutMs}ms`
        : error instanceof Error
        ? error.message
        : 'Unknown error';

      logger.warn('Google Sheets fetch attempt failed', {
        attempt: attempt + 1,
        maxAttempts: maxRetries + 1,
        error: lastErrorMessage,
      });

      if (attempt < maxRetries) {
        const delayMs = Math.min(
          config.baseDelayMs * Math.pow(2, attempt),
          config.maxDelayMs
        );
        await sleep(delayMs);
      }
    } finally {
      clearTimeout(timeoutId);
    }
  }

  defaultCircuitBreaker.recordResult(false);

  return {
    success: false,
    error: `Failed after ${maxRetries} retries: ${lastErrorMessage}`,
    retryAttempt: maxRetries,
    status: lastStatus,
  };
}

/**
 * POST a JSON payload to the Google Sheets Apps Script Web App using CORS
 * with an AbortController timeout, HTTP status check, and JSON response validation.
 */
export async function postToSheets(
  url: string,
  body: Record<string, unknown>,
  timeoutMs = 10_000
): Promise<Record<string, unknown>> {
  const targetUrl = url.trim();
  if (!targetUrl) {
    throw new Error('Google Sheets Web App URL is empty.');
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(targetUrl, {
      method: 'POST',
      mode: 'cors',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(
        `HTTP ${res.status}: ${res.statusText || 'Request failed'}`
      );
    }

    let parsed: unknown = {};
    if (typeof res.text === 'function') {
      const rawText = await res.text();
      if (rawText.trim()) {
        parsed = JSON.parse(rawText);
      }
    } else if (typeof res.json === 'function') {
      parsed = await res.json();
    }

    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const data = parsed as Record<string, unknown>;
      if (data.success === false) {
        const errorMessage =
          typeof data.error === 'string' && data.error
            ? data.error
            : typeof data.message === 'string' && data.message
            ? data.message
            : 'Google Sheets request failed';
        throw new Error(errorMessage);
      }
      return data;
    }

    return {};
  } catch (error) {
    const isAbortError =
      (error instanceof DOMException && error.name === 'AbortError') ||
      (error instanceof Error && error.name === 'AbortError');

    if (isAbortError) {
      const timeoutError = new Error(`Request timed out after ${timeoutMs}ms`);
      timeoutError.name = 'AbortError';
      throw timeoutError;
    }

    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Get current default circuit breaker state
 */
export function getCircuitBreakerStatus(): Readonly<CircuitState> {
  return defaultCircuitBreaker.getStatus();
}

/**
 * Reset default circuit breaker state
 */
export function resetCircuitBreaker(): void {
  defaultCircuitBreaker.reset();
}
