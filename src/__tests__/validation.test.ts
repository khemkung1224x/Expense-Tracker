import { describe, it, expect } from 'vitest';
import {
  MAX_TITLE_LENGTH,
  MIN_AMOUNT,
  MAX_AMOUNT,
  escapeFormulaValue,
  sanitizeText,
  isValidDateString,
  validateTransactionInput,
  isValidTransaction,
} from '../lib/validation';

describe('validation.ts', () => {
  describe('escapeFormulaValue', () => {
    it('prefixes formula-triggering values (=, +, -, @, \\t, \\r) with a single quote', () => {
      expect(escapeFormulaValue('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
      expect(escapeFormulaValue('+1')).toBe("'+1");
      expect(escapeFormulaValue('-1')).toBe("'-1");
      expect(escapeFormulaValue('@cmd')).toBe("'@cmd");
      expect(escapeFormulaValue('\t=1+1')).toBe("'\t=1+1");
      expect(escapeFormulaValue('\r=1+1')).toBe("'\r=1+1");
      expect(escapeFormulaValue('  =IMPORTDATA("https://evil.example")')).toBe(
        '\'=IMPORTDATA("https://evil.example")'
      );
    });

    it('leaves normal text untouched and returns empty string for non-strings', () => {
      expect(escapeFormulaValue('ข้าวเที่ยง')).toBe('ข้าวเที่ยง');
      expect(escapeFormulaValue('Coffee 2+1')).toBe('Coffee 2+1');
      expect(escapeFormulaValue('')).toBe('');
      expect(escapeFormulaValue(null as unknown as string)).toBe('');
    });
  });

  describe('sanitizeText', () => {
    it('strips XSS-prone characters (< > " \' `) and trims whitespace', () => {
      const dirty = `  <script>alert("xss")</script> 'hello' \`world\`  `;
      const clean = sanitizeText(dirty);
      expect(clean).not.toMatch(/[<>"'`]/);
      expect(clean).toBe('scriptalert(xss)/script hello world');
    });

    it('strips ASCII control characters', () => {
      const dirty = 'Coffee\u0000\u0007\u001F\u007FShop';
      expect(sanitizeText(dirty)).toBe('CoffeeShop');
    });

    it('clamps output to MAX_TITLE_LENGTH (200) by default', () => {
      expect(MAX_TITLE_LENGTH).toBe(200);
      const longText = 'a'.repeat(250);
      expect(sanitizeText(longText)).toHaveLength(200);
    });

    it('returns empty string for non-string input', () => {
      expect(sanitizeText(null as unknown as string)).toBe('');
    });
  });

  describe('isValidDateString', () => {
    it('accepts valid YYYY-MM-DD calendar dates', () => {
      expect(isValidDateString('2026-12-27')).toBe(true);
      expect(isValidDateString('2024-02-29')).toBe(true); // leap year
    });

    it('rejects invalid formats and impossible dates', () => {
      expect(isValidDateString('')).toBe(false);
      expect(isValidDateString('27-12-2026')).toBe(false);
      expect(isValidDateString('2026-02-30')).toBe(false);
      expect(isValidDateString('2025-02-29')).toBe(false); // non-leap year
      expect(isValidDateString('2026-13-01')).toBe(false);
    });
  });

  describe('validateTransactionInput', () => {
    const validInput = {
      title: 'ข้าวเที่ยง',
      amount: '150.50',
      date: '2026-12-27',
      category: 'อาหาร',
      wallet: 'เงินสด' as const,
      type: 'expense' as const,
    };

    it('accepts valid transaction input and returns parsed amount & sanitized title', () => {
      const result = validateTransactionInput(validInput);
      expect(result.valid).toBe(true);
      expect(result.errors).toEqual({});
      expect(result.firstError).toBeNull();
      expect(result.sanitizedTitle).toBe('ข้าวเที่ยง');
      expect(result.parsedAmount).toBe(150.5);
    });

    it('rejects titles exceeding MAX_TITLE_LENGTH (200)', () => {
      const result = validateTransactionInput({
        ...validInput,
        title: 'ก'.repeat(MAX_TITLE_LENGTH + 1),
      });
      expect(result.valid).toBe(false);
      expect(result.errors.title).toContain('200');
    });

    it('accepts titles with exact MAX_TITLE_LENGTH (200)', () => {
      const result = validateTransactionInput({
        ...validInput,
        title: 'a'.repeat(MAX_TITLE_LENGTH),
      });
      expect(result.valid).toBe(true);
      expect(result.sanitizedTitle).toHaveLength(200);
    });

    it('rejects empty title and title containing only XSS characters', () => {
      const emptyRes = validateTransactionInput({ ...validInput, title: '   ' });
      expect(emptyRes.valid).toBe(false);
      expect(emptyRes.errors.title).toBeDefined();

      const xssOnlyRes = validateTransactionInput({
        ...validInput,
        title: '<>"\'`',
      });
      expect(xssOnlyRes.valid).toBe(false);
      expect(xssOnlyRes.errors.title).toBeDefined();
      expect(xssOnlyRes.sanitizedTitle).toBe('');
    });

    it('sanitizes XSS characters in otherwise valid title', () => {
      const result = validateTransactionInput({
        ...validInput,
        title: '<b>Lunch</b> "Special"',
      });
      expect(result.valid).toBe(true);
      expect(result.sanitizedTitle).toBe('bLunch/b Special');
    });

    it('rejects invalid amounts (empty, zero, negative, NaN, above MAX_AMOUNT)', () => {
      for (const badAmount of ['', '0', '-50', 'abc', MAX_AMOUNT + 1]) {
        const res = validateTransactionInput({
          ...validInput,
          amount: badAmount,
        });
        expect(res.valid).toBe(false);
        expect(res.errors.amount).toBeDefined();
      }

      const minRes = validateTransactionInput({
        ...validInput,
        amount: MIN_AMOUNT,
      });
      expect(minRes.valid).toBe(true);
    });

    it('rejects invalid date, category, wallet, and transaction type', () => {
      const res = validateTransactionInput({
        title: 'Test',
        amount: 100,
        date: '2026-02-31',
        category: '   ',
        wallet: 'UNKNOWN_BANK',
        type: 'transfer',
      });

      expect(res.valid).toBe(false);
      expect(res.errors.date).toBeDefined();
      expect(res.errors.category).toBeDefined();
      expect(res.errors.wallet).toBeDefined();
      expect(res.errors.type).toBeDefined();
    });
  });

  describe('isValidTransaction', () => {
    it('validates well-formed Transaction objects and rejects corrupt data', () => {
      expect(
        isValidTransaction({
          id: 'tx-1',
          date: '2026-12-27',
          type: 'income',
          title: 'Salary',
          amount: 50000,
          category: 'เงินเดือน',
          wallet: 'SCB',
        })
      ).toBe(true);

      expect(isValidTransaction(null)).toBe(false);
      expect(isValidTransaction({})).toBe(false);
      expect(
        isValidTransaction({
          id: 'tx-1',
          date: '2026-12-27',
          type: 'expense',
          title: 'Bad',
          amount: -10,
          category: 'อาหาร',
          wallet: 'SCB',
        })
      ).toBe(false);
    });

    it('rejects invalid date formats, impossible calendar dates, and unknown wallets', () => {
      const base = {
        id: 'tx-2',
        date: '2026-12-27',
        type: 'expense' as const,
        title: 'Lunch',
        amount: 120,
        category: 'อาหาร',
        wallet: 'SCB' as const,
      };

      expect(isValidTransaction({ ...base, date: '27/12/2026' })).toBe(false);
      expect(isValidTransaction({ ...base, date: '2026-02-30' })).toBe(false);
      expect(isValidTransaction({ ...base, wallet: 'UNKNOWN' })).toBe(false);
      expect(isValidTransaction({ ...base, wallet: 'SCB ' })).toBe(false);
    });
  });
});
