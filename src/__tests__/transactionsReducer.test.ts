import { describe, it, expect } from 'vitest';
import {
  transactionsReducer,
  createInitialTransactionsState,
  canUndo,
  canRedo,
} from '../lib/transactionsReducer';
import type { Transaction } from '../types';

const tx1: Transaction = {
  id: 'tx-1',
  date: '2026-12-27',
  type: 'expense',
  title: 'Coffee',
  amount: 65,
  category: 'อาหาร',
  wallet: 'SCB',
};

const tx2: Transaction = {
  id: 'tx-2',
  date: '2026-12-27',
  type: 'income',
  title: 'Freelance',
  amount: 3500,
  category: 'ค่าจ้าง',
  wallet: 'K+',
};

const tx3: Transaction = {
  id: 'tx-3',
  date: '2026-12-26',
  type: 'expense',
  title: 'Grab',
  amount: 120,
  category: 'เดินทาง, รถ',
  wallet: 'เงินสด',
};

describe('transactionsReducer', () => {
  describe('SET_TRANSACTIONS validation guard', () => {
    it('ignores non-array payloads so existing state is never wiped', () => {
      const initial = createInitialTransactionsState([tx1]);
      const nextNull = transactionsReducer(initial, {
        type: 'SET_TRANSACTIONS',
        payload: null,
      });
      const nextObj = transactionsReducer(initial, {
        type: 'SET_TRANSACTIONS',
        payload: { corrupted: true },
      });

      expect(nextNull).toBe(initial);
      expect(nextObj).toBe(initial);
      expect(nextNull.present).toEqual([tx1]);
    });

    it('rejects non-empty arrays where all items are corrupt', () => {
      const initial = createInitialTransactionsState([tx1]);
      const next = transactionsReducer(initial, {
        type: 'SET_TRANSACTIONS',
        payload: [{ id: '', amount: -5 }, 'bad-item'],
      });

      expect(next).toBe(initial);
      expect(next.present).toEqual([tx1]);
    });

    it('filters out invalid items while keeping valid items in mixed arrays', () => {
      const initial = createInitialTransactionsState([tx1]);
      const next = transactionsReducer(initial, {
        type: 'SET_TRANSACTIONS',
        payload: [tx2, { invalid: true }, tx3],
      });

      expect(next.present).toEqual([tx2, tx3]);
    });

    it('allows explicit empty array to clear transactions', () => {
      const initial = createInitialTransactionsState([tx1]);
      const next = transactionsReducer(initial, {
        type: 'SET_TRANSACTIONS',
        payload: [],
      });

      expect(next.present).toEqual([]);
    });
  });

  describe('optimistic add / confirm / rollback', () => {
    it('adds transaction optimistically, tracks pendingAdds, and confirms with synced: true', () => {
      const initial = createInitialTransactionsState([tx1]);
      const added = transactionsReducer(initial, {
        type: 'OPTIMISTIC_ADD',
        payload: tx2,
      });

      expect(added.present).toEqual([tx2, tx1]);
      expect(added.pendingAdds['tx-2']).toEqual(tx2);
      expect(canUndo(added)).toBe(true);

      const confirmed = transactionsReducer(added, {
        type: 'CONFIRM_ADD',
        payload: { id: 'tx-2' },
      });

      expect(confirmed.pendingAdds['tx-2']).toBeUndefined();
      expect(confirmed.present[0].synced).toBe(true);
    });

    it('rolls back optimistic add on failure and pops stale history so canUndo is false', () => {
      const initial = createInitialTransactionsState([tx1]);
      const added = transactionsReducer(initial, {
        type: 'OPTIMISTIC_ADD',
        payload: tx2,
      });
      expect(canUndo(added)).toBe(true);

      const rolledBack = transactionsReducer(added, {
        type: 'ROLLBACK_ADD',
        payload: { id: 'tx-2' },
      });

      expect(rolledBack.present).toEqual([tx1]);
      expect(rolledBack.pendingAdds['tx-2']).toBeUndefined();
      expect(canUndo(rolledBack)).toBe(false);
      expect(rolledBack.past).toEqual([]);
    });

    it('preserves earlier history when rolling back a subsequent optimistic add', () => {
      let state = createInitialTransactionsState([tx1]);
      state = transactionsReducer(state, {
        type: 'OPTIMISTIC_ADD',
        payload: tx2,
      });
      state = transactionsReducer(state, {
        type: 'OPTIMISTIC_ADD',
        payload: tx3,
      });
      state = transactionsReducer(state, {
        type: 'ROLLBACK_ADD',
        payload: { id: 'tx-3' },
      });

      expect(state.present).toEqual([tx2, tx1]);
      expect(canUndo(state)).toBe(true);
      const undone = transactionsReducer(state, { type: 'UNDO' });
      expect(undone.present).toEqual([tx1]);
      expect(canUndo(undone)).toBe(false);
    });

    it('ignores invalid transaction payload on OPTIMISTIC_ADD', () => {
      const initial = createInitialTransactionsState([tx1]);
      const next = transactionsReducer(initial, {
        type: 'OPTIMISTIC_ADD',
        payload: { ...tx2, amount: -100 },
      });
      expect(next).toBe(initial);
    });
  });

  describe('optimistic delete / confirm / rollback', () => {
    it('deletes transaction optimistically, tracks pendingDeletes, and confirms', () => {
      const initial = createInitialTransactionsState([tx1, tx2, tx3]);
      const deleted = transactionsReducer(initial, {
        type: 'OPTIMISTIC_DELETE',
        payload: { id: 'tx-2' },
      });

      expect(deleted.present).toEqual([tx1, tx3]);
      expect(deleted.pendingDeletes['tx-2']).toEqual({
        transaction: tx2,
        index: 1,
      });

      const confirmed = transactionsReducer(deleted, {
        type: 'CONFIRM_DELETE',
        payload: { id: 'tx-2' },
      });
      expect(confirmed.pendingDeletes['tx-2']).toBeUndefined();
      expect(confirmed.present).toEqual([tx1, tx3]);
    });

    it('rolls back optimistic delete to its original index and pops stale history so canUndo is false', () => {
      const initial = createInitialTransactionsState([tx1, tx2, tx3]);
      const deleted = transactionsReducer(initial, {
        type: 'OPTIMISTIC_DELETE',
        payload: { id: 'tx-2' },
      });
      expect(canUndo(deleted)).toBe(true);

      const rolledBack = transactionsReducer(deleted, {
        type: 'ROLLBACK_DELETE',
        payload: { id: 'tx-2' },
      });

      expect(rolledBack.present).toEqual([tx1, tx2, tx3]);
      expect(rolledBack.pendingDeletes['tx-2']).toBeUndefined();
      expect(canUndo(rolledBack)).toBe(false);
      expect(rolledBack.past).toEqual([]);
    });
  });

  describe('undo / redo stack', () => {
    it('supports multi-step undo and redo, and clears future on new mutation', () => {
      let state = createInitialTransactionsState([tx1]);
      expect(canUndo(state)).toBe(false);
      expect(canRedo(state)).toBe(false);

      // Step 1: Add tx2
      state = transactionsReducer(state, {
        type: 'OPTIMISTIC_ADD',
        payload: tx2,
      });
      // Step 2: Delete tx1
      state = transactionsReducer(state, {
        type: 'OPTIMISTIC_DELETE',
        payload: { id: 'tx-1' },
      });
      expect(state.present).toEqual([tx2]);
      expect(canUndo(state)).toBe(true);
      expect(canRedo(state)).toBe(false);

      // Undo Step 2 -> [tx2, tx1]
      state = transactionsReducer(state, { type: 'UNDO' });
      expect(state.present).toEqual([tx2, tx1]);
      expect(canRedo(state)).toBe(true);

      // Undo Step 1 -> [tx1]
      state = transactionsReducer(state, { type: 'UNDO' });
      expect(state.present).toEqual([tx1]);
      expect(canUndo(state)).toBe(false);
      expect(canRedo(state)).toBe(true);

      // Redo Step 1 -> [tx2, tx1]
      state = transactionsReducer(state, { type: 'REDO' });
      expect(state.present).toEqual([tx2, tx1]);
      expect(canUndo(state)).toBe(true);
      expect(canRedo(state)).toBe(true);

      // New mutation clears redo stack
      state = transactionsReducer(state, {
        type: 'OPTIMISTIC_ADD',
        payload: tx3,
      });
      expect(state.present).toEqual([tx3, tx2, tx1]);
      expect(canRedo(state)).toBe(false);
    });

    it('is a no-op when undoing with empty past or redoing with empty future', () => {
      const initial = createInitialTransactionsState([tx1]);
      expect(transactionsReducer(initial, { type: 'UNDO' })).toBe(initial);
      expect(transactionsReducer(initial, { type: 'REDO' })).toBe(initial);
    });
  });
});
