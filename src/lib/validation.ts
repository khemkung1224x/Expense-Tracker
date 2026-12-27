import type { Transaction, TransactionType, WalletType } from '../types';

export const MAX_TITLE_LENGTH = 200;
export const MIN_AMOUNT = 0.01;
export const MAX_AMOUNT = 100_000_000;

export const VALID_WALLETS: readonly WalletType[] = [
  'SCB',
  'BAAC',
  'K+',
  'เงินสด',
] as const;

export const VALID_TRANSACTION_TYPES: readonly TransactionType[] = [
  'income',
  'expense',
] as const;

export interface TransactionInput {
  title: string;
  amount: number | string;
  date: string;
  category: string;
  wallet: WalletType | string;
  type: TransactionType | string;
}

export type TransactionFieldErrorKey =
  | 'title'
  | 'amount'
  | 'date'
  | 'category'
  | 'wallet'
  | 'type';

export interface ValidationResult {
  valid: boolean;
  errors: Partial<Record<TransactionFieldErrorKey, string>>;
  firstError: string | null;
  sanitizedTitle: string;
  parsedAmount: number | null;
}

/**
 * Prefixes spreadsheet formula-triggering values (=, +, -, @, \t, \r)
 * with a leading single quote to prevent formula injection in Google Sheets / CSV.
 */
export function escapeFormulaValue(input: string): string {
  if (typeof input !== 'string') return '';
  if (/^[=+\-@\t\r]/.test(input)) {
    return `'${input}`;
  }
  const trimmed = input.trim();
  if (/^[=+\-@\t\r]/.test(trimmed)) {
    return `'${trimmed}`;
  }
  return input;
}

/**
 * Strips XSS-prone characters (< > " ' `) and ASCII control characters,
 * trims whitespace, and clamps length to MAX_TITLE_LENGTH.
 */
export function sanitizeText(input: string, maxLength = MAX_TITLE_LENGTH): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[<>"'`\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

/**
 * Validates that a YYYY-MM-DD date string represents a real calendar date.
 */
export function isValidDateString(dateStr: string): boolean {
  if (typeof dateStr !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;

  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

/**
 * Validates all fields of a transaction input before persisting.
 */
export function validateTransactionInput(
  input: TransactionInput
): ValidationResult {
  const errors: Partial<Record<TransactionFieldErrorKey, string>> = {};

  // Type
  if (
    typeof input.type !== 'string' ||
    !VALID_TRANSACTION_TYPES.includes(input.type as TransactionType)
  ) {
    errors.type = 'กรุณาเลือกประเภทรายการที่ถูกต้อง (รายรับ หรือ รายจ่าย)';
  }

  // Title
  const rawTitle = typeof input.title === 'string' ? input.title.trim() : '';
  const sanitizedTitle = sanitizeText(rawTitle, MAX_TITLE_LENGTH);
  if (!rawTitle || !sanitizedTitle) {
    errors.title = 'กรุณาระบุชื่อรายการ';
  } else if (rawTitle.length > MAX_TITLE_LENGTH) {
    errors.title = `ชื่อรายการต้องไม่เกิน ${MAX_TITLE_LENGTH} ตัวอักษร`;
  }

  // Amount
  const parsedAmount =
    typeof input.amount === 'number'
      ? input.amount
      : typeof input.amount === 'string' && input.amount.trim() !== ''
      ? Number(input.amount)
      : NaN;

  if (
    !Number.isFinite(parsedAmount) ||
    parsedAmount < MIN_AMOUNT ||
    parsedAmount > MAX_AMOUNT
  ) {
    errors.amount = `กรุณาระบุจำนวนเงินที่ถูกต้อง (${MIN_AMOUNT.toLocaleString('th-TH')} - ${MAX_AMOUNT.toLocaleString('th-TH')} บาท)`;
  }

  // Date
  if (!input.date || !isValidDateString(input.date)) {
    errors.date = 'กรุณาเลือกวันที่ที่ถูกต้อง (YYYY-MM-DD)';
  }

  // Category
  const sanitizedCategory = sanitizeText(
    typeof input.category === 'string' ? input.category : ''
  );
  if (!sanitizedCategory) {
    errors.category = 'กรุณาเลือกหมวดหมู่';
  }

  // Wallet
  if (
    typeof input.wallet !== 'string' ||
    !VALID_WALLETS.includes(input.wallet as WalletType)
  ) {
    errors.wallet = 'กรุณาเลือกกระเป๋าตังที่ถูกต้อง';
  }

  const errorMessages = Object.values(errors).filter(
    (msg): msg is string => Boolean(msg)
  );

  return {
    valid: errorMessages.length === 0,
    errors,
    firstError: errorMessages[0] ?? null,
    sanitizedTitle,
    parsedAmount: Number.isFinite(parsedAmount)
      ? Math.round(parsedAmount * 100) / 100
      : null,
  };
}

/**
 * Runtime type guard for Transaction objects (used by reducer & storage guards).
 */
export function isValidTransaction(item: unknown): item is Transaction {
  if (!item || typeof item !== 'object') return false;
  const tx = item as Record<string, unknown>;
  return (
    typeof tx.id === 'string' &&
    tx.id.trim().length > 0 &&
    typeof tx.date === 'string' &&
    isValidDateString(tx.date) &&
    (tx.type === 'income' || tx.type === 'expense') &&
    typeof tx.title === 'string' &&
    tx.title.trim().length > 0 &&
    typeof tx.amount === 'number' &&
    Number.isFinite(tx.amount) &&
    tx.amount >= 0 &&
    typeof tx.category === 'string' &&
    typeof tx.wallet === 'string' &&
    VALID_WALLETS.includes(tx.wallet as WalletType)
  );
}
