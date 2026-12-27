import { describe, it, expect, vi } from 'vitest';
import { GOOGLE_APPS_SCRIPT_CODE } from '../data/appsScriptCode';

interface MockAppsScriptEnv {
  escapeSheetFormula: (value: unknown) => string;
  handleApiGet: (e: unknown) => { _raw: string; json: Record<string, unknown> };
  doPost: (e: unknown) => { _raw: string; json: Record<string, unknown> };
  appendedRows: unknown[][];
  deletedRows: number[];
  lockMock: {
    waitLock: ReturnType<typeof vi.fn>;
    releaseLock: ReturnType<typeof vi.fn>;
  };
}

function loadAppsScript(initialRows: unknown[][] = [['Timestamp', 'Date', 'Type', 'Title', 'Amount', 'Category', 'Wallet', 'ID']]): MockAppsScriptEnv {
  const rows = initialRows.map((r) => [...r]);
  const appendedRows: unknown[][] = [];
  const deletedRows: number[] = [];

  const sheetMock = {
    getDataRange: () => ({
      getValues: () => rows,
    }),
    appendRow: (row: unknown[]) => {
      appendedRows.push(row);
      rows.push(row);
    },
    deleteRow: (rowIndex: number) => {
      deletedRows.push(rowIndex);
      rows.splice(rowIndex - 1, 1);
    },
    getRange: () => ({
      setFontWeight: vi.fn(),
      setBackground: vi.fn(),
      setFontColor: vi.fn(),
    }),
    setFrozenRows: vi.fn(),
  };

  const SpreadsheetApp = {
    getActiveSpreadsheet: () => ({
      getSheetByName: () => sheetMock,
      insertSheet: () => sheetMock,
    }),
  };

  const lockMock = {
    waitLock: vi.fn(),
    releaseLock: vi.fn(),
  };

  const LockService = {
    getScriptLock: () => lockMock,
  };

  const ContentService = {
    MimeType: { JSON: 'application/json' },
    createTextOutput: (raw: string) => ({
      _raw: raw,
      json: JSON.parse(raw),
      setMimeType() {
        return this;
      },
    }),
  };

  const Utilities = {
    formatDate: (date: Date) => date.toISOString().slice(0, 10),
    getUuid: () => 'generated-uuid-1',
  };

  const HtmlService = {
    XFrameOptionsMode: { ALLOWALL: 'ALLOWALL' },
    createHtmlOutputFromFile: vi.fn(),
  };

  const factory = new Function(
    'SpreadsheetApp',
    'LockService',
    'ContentService',
    'Utilities',
    'HtmlService',
    `${GOOGLE_APPS_SCRIPT_CODE}\nreturn { escapeSheetFormula, handleApiGet, doPost };`
  );

  const exports = factory(
    SpreadsheetApp,
    LockService,
    ContentService,
    Utilities,
    HtmlService
  );

  return {
    ...exports,
    appendedRows,
    deletedRows,
    lockMock,
  };
}

describe('appsScriptCode.ts (Code.gs)', () => {
  it('has valid JavaScript syntax', () => {
    expect(() => new Function(GOOGLE_APPS_SCRIPT_CODE)).not.toThrow();
  });

  describe('escapeSheetFormula (CR-002)', () => {
    it('prefixes formula-starting values (=, +, -, @, \\t, \\r) with a single quote', () => {
      const { escapeSheetFormula } = loadAppsScript();
      expect(escapeSheetFormula('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
      expect(escapeSheetFormula('+100')).toBe("'+100");
      expect(escapeSheetFormula('-50')).toBe("'-50");
      expect(escapeSheetFormula('@cmd')).toBe("'@cmd");
      expect(escapeSheetFormula('\t=1+1')).toBe("'\t=1+1");
      expect(escapeSheetFormula('\r=1+1')).toBe("'\r=1+1");
      expect(escapeSheetFormula('  =IMPORTDATA("https://evil.example")')).toBe(
        '\'=IMPORTDATA("https://evil.example")'
      );
      expect(escapeSheetFormula('Normal title')).toBe('Normal title');
      expect(escapeSheetFormula(null)).toBe('');
    });

    it('escapes formula payloads before sheet.appendRow in doPost', () => {
      const { doPost, appendedRows } = loadAppsScript();
      const res = doPost({
        postData: {
          contents: JSON.stringify({
            id: '=ID1',
            date: '2026-12-27',
            type: 'expense',
            title: '=IMPORTDATA("https://attacker.example")',
            amount: 100,
            category: '+Food',
            wallet: '-SCB',
          }),
        },
      });

      expect(res.json.success).toBe(true);
      expect(appendedRows).toHaveLength(1);
      const row = appendedRows[0];
      expect(row[1]).toBe('2026-12-27');
      expect(row[2]).toBe('expense');
      expect(row[3]).toBe('\'=IMPORTDATA("https://attacker.example")');
      expect(row[4]).toBe(100);
      expect(row[5]).toBe("'+Food");
      expect(row[6]).toBe("'-SCB");
      expect(row[7]).toBe("'=ID1");
    });
  });

  describe('handleApiGet safe Date parsing & trimming (CR-008 & CR-009)', () => {
    it('does not throw on invalid Timestamp cell and trims wallet/category', () => {
      const { handleApiGet } = loadAppsScript([
        ['Timestamp', 'Date', 'Type', 'Title', 'Amount', 'Category', 'Wallet', 'ID'],
        ['not-a-valid-date', '2026-12-27', ' EXPENSE ', 'Coffee', 85, ' อาหาร ', ' SCB ', 'tx-1'],
        ['2026-12-27T08:00:00.000Z', '2026-12-27', 'income', 'Bonus', 5000, ' โบนัส ', ' K+ ', 'tx-2'],
      ]);

      const res = handleApiGet({ parameter: { action: 'getTransactions' } });
      expect(res.json.success).toBe(true);
      const transactions = res.json.transactions as Array<Record<string, unknown>>;
      expect(transactions).toHaveLength(2);
      // Reversed order: tx-2 first, tx-1 second
      expect(transactions[0].createdAt).toBe('2026-12-27T08:00:00.000Z');
      expect(transactions[0].category).toBe('โบนัส');
      expect(transactions[0].wallet).toBe('K+');

      expect(transactions[1].createdAt).toBe('');
      expect(transactions[1].type).toBe('expense');
      expect(transactions[1].category).toBe('อาหาร');
      expect(transactions[1].wallet).toBe('SCB');
    });
  });

  describe('doPost LockService & server-side validation (CR-008)', () => {
    it('acquires and releases script lock on add and delete', () => {
      const { doPost, lockMock, deletedRows } = loadAppsScript([
        ['Timestamp', 'Date', 'Type', 'Title', 'Amount', 'Category', 'Wallet', 'ID'],
        ['2026-12-27T08:00:00.000Z', '2026-12-27', 'expense', 'Lunch', 50, 'อาหาร', 'SCB', 'tx-del'],
      ]);

      const addRes = doPost({
        postData: {
          contents: JSON.stringify({
            type: 'expense',
            title: 'Dinner',
            amount: 120,
            category: 'อาหาร',
            wallet: 'เงินสด',
          }),
        },
      });
      expect(addRes.json.success).toBe(true);
      expect(lockMock.waitLock).toHaveBeenCalledWith(10000);
      expect(lockMock.releaseLock).toHaveBeenCalledTimes(1);

      const delRes = doPost({
        postData: {
          contents: JSON.stringify({ action: 'delete', id: 'tx-del' }),
        },
      });
      expect(delRes.json.success).toBe(true);
      expect(deletedRows).toEqual([2]);
      expect(lockMock.waitLock).toHaveBeenCalledTimes(2);
      expect(lockMock.releaseLock).toHaveBeenCalledTimes(2);
    });

    it('rejects invalid type, amount, and title with { success: false, error } and still releases lock', () => {
      const invalidPayloads = [
        { type: 'transfer', title: 'Bad type', amount: 100 },
        { type: 'expense', title: 'Zero amount', amount: 0 },
        { type: 'expense', title: 'Negative amount', amount: -5 },
        { type: 'expense', title: 'Over max', amount: 100000001 },
        { type: 'expense', title: 'NaN amount', amount: 'abc' },
        { type: 'expense', title: '   ', amount: 100 },
        { type: 'expense', title: 'a'.repeat(201), amount: 100 },
      ];

      for (const payload of invalidPayloads) {
        const { doPost, appendedRows, lockMock } = loadAppsScript();
        const res = doPost({
          postData: { contents: JSON.stringify(payload) },
        });
        expect(res.json.success).toBe(false);
        expect(typeof res.json.error).toBe('string');
        expect((res.json.error as string).length).toBeGreaterThan(0);
        expect(appendedRows).toHaveLength(0);
        expect(lockMock.waitLock).toHaveBeenCalledWith(10000);
        expect(lockMock.releaseLock).toHaveBeenCalledTimes(1);
      }
    });
  });
});
