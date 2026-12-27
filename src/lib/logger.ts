export type LogLevel = 'info' | 'warn' | 'error';

export interface LogContext {
  [key: string]: unknown;
}

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  context?: LogContext;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
}

interface ParsedSentryDsn {
  endpoint: string;
  publicKey: string;
  dsn: string;
}

let sentryConfig: ParsedSentryDsn | null = null;
let initialized = false;

function parseSentryDsn(dsn: string): ParsedSentryDsn | null {
  try {
    const trimmed = dsn.trim();
    if (!trimmed) return null;
    const url = new URL(trimmed);
    const publicKey = url.username;
    const projectId = url.pathname.replace(/^\/+/, '').split('/')[0];
    if (!publicKey || !projectId) return null;

    const endpoint = `${url.protocol}//${url.host}/api/${projectId}/store/`;
    return { endpoint, publicKey, dsn: trimmed };
  } catch {
    return null;
  }
}

function getEnvSentryDsn(): string {
  try {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    return (env?.VITE_SENTRY_DSN || '').trim();
  } catch {
    return '';
  }
}

function getEnvMode(): string {
  try {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    return env?.MODE || 'production';
  } catch {
    return 'production';
  }
}

/**
 * Initializes optional lightweight Sentry reporting using VITE_SENTRY_DSN.
 * Works with zero extra dependencies and never throws if DSN is absent or invalid.
 */
export function initSentry(customDsn?: string): boolean {
  const dsn = (customDsn ?? getEnvSentryDsn()).trim();
  sentryConfig = parseSentryDsn(dsn);
  initialized = true;
  return sentryConfig !== null;
}

function ensureInitialized(): void {
  if (!initialized) {
    initSentry();
  }
}

export function isSentryEnabled(): boolean {
  ensureInitialized();
  return sentryConfig !== null;
}

function sendToSentry(entry: LogEntry): void {
  ensureInitialized();
  if (!sentryConfig) return;

  try {
    const globalSentry = (
      globalThis as unknown as {
        Sentry?: { captureException?: (err: unknown, ctx?: unknown) => void };
      }
    ).Sentry;

    if (globalSentry && typeof globalSentry.captureException === 'function') {
      globalSentry.captureException(
        entry.error ? new Error(`${entry.error.name}: ${entry.error.message}`) : new Error(entry.message),
        { extra: entry.context }
      );
      return;
    }

    if (typeof fetch !== 'function') return;

    const payload = {
      level: entry.level,
      timestamp: entry.timestamp,
      platform: 'javascript',
      environment: getEnvMode(),
      message: entry.message,
      extra: entry.context ?? {},
      exception: entry.error
        ? {
            values: [
              {
                type: entry.error.name,
                value: entry.error.message,
                stacktrace: entry.error.stack
                  ? { frames: [{ filename: 'app', function: entry.error.stack }] }
                  : undefined,
              },
            ],
          }
        : undefined,
    };

    const url = `${sentryConfig.endpoint}?sentry_key=${encodeURIComponent(sentryConfig.publicKey)}&sentry_version=7`;
    void fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {
      // Never allow telemetry failure to disrupt the app
    });
  } catch {
    // Swallow telemetry errors safely
  }
}

function formatEntry(
  level: LogLevel,
  message: string,
  context?: LogContext,
  err?: unknown
): LogEntry {
  const entry: LogEntry = {
    timestamp: new Date().toISOString(),
    level,
    message,
  };

  if (context && Object.keys(context).length > 0) {
    entry.context = context;
  }

  if (err instanceof Error) {
    entry.error = {
      name: err.name,
      message: err.message,
      stack: err.stack,
    };
  } else if (err !== undefined) {
    entry.error = {
      name: 'UnknownError',
      message: String(err),
    };
  }

  return entry;
}

export const logger = {
  info(message: string, context?: LogContext): LogEntry {
    const entry = formatEntry('info', message, context);
    console.info(`[INFO] ${entry.timestamp} ${entry.message}`, context ?? '');
    return entry;
  },

  warn(message: string, context?: LogContext): LogEntry {
    const entry = formatEntry('warn', message, context);
    console.warn(`[WARN] ${entry.timestamp} ${entry.message}`, context ?? '');
    return entry;
  },

  error(message: string, context?: LogContext): LogEntry {
    const entry = formatEntry('error', message, context);
    console.error(`[ERROR] ${entry.timestamp} ${entry.message}`, context ?? '');
    return entry;
  },

  captureException(error: unknown, context?: LogContext): LogEntry {
    const message =
      error instanceof Error ? error.message : String(error ?? 'Unknown error');
    const entry = formatEntry('error', message, context, error);
    console.error(`[EXCEPTION] ${entry.timestamp} ${entry.message}`, {
      error,
      ...(context ?? {}),
    });
    sendToSentry(entry);
    return entry;
  },

  initSentry,
  isSentryEnabled,
};
