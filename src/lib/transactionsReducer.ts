import type { Transaction } from '../types';
import { isValidTransaction } from './validation';

export const MAX_HISTORY_LENGTH = 50;

export interface PendingDeleteEntry {
  transaction: Transaction;
  index: number;
}

export interface TransactionsState {
  past: Transaction[][];
  present: Transaction[];
  future: Transaction[][];
  pendingAdds: Record<string, Transaction>;
  pendingDeletes: Record<string, PendingDeleteEntry>;
}

export type TransactionsAction =
  | {
      type: 'SET_TRANSACTIONS';
      payload: unknown;
      recordHistory?: boolean;
    }
  | {
      type: 'OPTIMISTIC_ADD';
      payload: Transaction;
    }
  | {
      type: 'CONFIRM_ADD';
      payload: { id: string; transaction?: Transaction };
    }
  | {
      type: 'ROLLBACK_ADD';
      payload: { id: string };
    }
  | {
      type: 'OPTIMISTIC_DELETE';
      payload: { id: string };
    }
  | {
      type: 'CONFIRM_DELETE';
      payload: { id: string };
    }
  | {
      type: 'ROLLBACK_DELETE';
      payload: { id: string };
    }
  | {
      type: 'UNDO';
    }
  | {
      type: 'REDO';
    };

export const initialTransactionsState: TransactionsState = {
  past: [],
  present: [],
  future: [],
  pendingAdds: {},
  pendingDeletes: {},
};

export function createInitialTransactionsState(
  initialTransactions: unknown = []
): TransactionsState {
  const validItems = Array.isArray(initialTransactions)
    ? initialTransactions.filter(isValidTransaction)
    : [];

  return {
    ...initialTransactionsState,
    present: validItems,
  };
}

function pushHistory(
  past: Transaction[][],
  snapshot: Transaction[]
): Transaction[][] {
  const nextPast = [...past, snapshot];
  if (nextPast.length > MAX_HISTORY_LENGTH) {
    return nextPast.slice(nextPast.length - MAX_HISTORY_LENGTH);
  }
  return nextPast;
}

function areTransactionListsEqual(a: Transaction[], b: Transaction[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i].id !== b[i].id) return false;
  }
  return true;
}

export function canUndo(state: TransactionsState): boolean {
  return state.past.length > 0;
}

export function canRedo(state: TransactionsState): boolean {
  return state.future.length > 0;
}

export function transactionsReducer(
  state: TransactionsState,
  action: TransactionsAction
): TransactionsState {
  switch (action.type) {
    case 'SET_TRANSACTIONS': {
      // Guard: non-array payloads must never wipe existing state
      if (!Array.isArray(action.payload)) {
        return state;
      }

      const validItems = action.payload.filter(isValidTransaction);

      // Guard: if payload was non-empty but every item failed validation,
      // reject the corrupt payload rather than wiping valid transactions.
      if (action.payload.length > 0 && validItems.length === 0) {
        return state;
      }

      return {
        ...state,
        past: action.recordHistory
          ? pushHistory(state.past, state.present)
          : state.past,
        present: validItems,
        future: action.recordHistory ? [] : state.future,
      };
    }

    case 'OPTIMISTIC_ADD': {
      if (!isValidTransaction(action.payload)) {
        return state;
      }

      const nextPresent = [
        action.payload,
        ...state.present.filter((tx) => tx.id !== action.payload.id),
      ];

      return {
        ...state,
        past: pushHistory(state.past, state.present),
        present: nextPresent,
        future: [],
        pendingAdds: {
          ...state.pendingAdds,
          [action.payload.id]: action.payload,
        },
      };
    }

    case 'CONFIRM_ADD': {
      const { id, transaction } = action.payload;
      const { [id]: _removed, ...remainingPendingAdds } = state.pendingAdds;

      const nextPresent =
        transaction && isValidTransaction(transaction)
          ? state.present.map((tx) =>
              tx.id === id ? { ...transaction, synced: true } : tx
            )
          : state.present.map((tx) =>
              tx.id === id ? { ...tx, synced: true } : tx
            );

      return {
        ...state,
        present: nextPresent,
        pendingAdds: remainingPendingAdds,
      };
    }

    case 'ROLLBACK_ADD': {
      const { id } = action.payload;
      const { [id]: _removed, ...remainingPendingAdds } = state.pendingAdds;
      const nextPresent = state.present.filter((tx) => tx.id !== id);
      const lastPast =
        state.past.length > 0 ? state.past[state.past.length - 1] : null;
      const nextPast =
        lastPast && areTransactionListsEqual(nextPresent, lastPast)
          ? state.past.slice(0, -1)
          : state.past;

      return {
        ...state,
        past: nextPast,
        present: nextPresent,
        pendingAdds: remainingPendingAdds,
      };
    }

    case 'OPTIMISTIC_DELETE': {
      const { id } = action.payload;
      const targetIndex = state.present.findIndex((tx) => tx.id === id);
      if (targetIndex === -1) {
        return state;
      }

      const targetTransaction = state.present[targetIndex];
      const nextPresent = state.present.filter((tx) => tx.id !== id);

      return {
        ...state,
        past: pushHistory(state.past, state.present),
        present: nextPresent,
        future: [],
        pendingDeletes: {
          ...state.pendingDeletes,
          [id]: {
            transaction: targetTransaction,
            index: targetIndex,
          },
        },
      };
    }

    case 'CONFIRM_DELETE': {
      const { id } = action.payload;
      if (!(id in state.pendingDeletes)) {
        return state;
      }
      const { [id]: _removed, ...remainingPendingDeletes } =
        state.pendingDeletes;

      return {
        ...state,
        pendingDeletes: remainingPendingDeletes,
      };
    }

    case 'ROLLBACK_DELETE': {
      const { id } = action.payload;
      const pending = state.pendingDeletes[id];
      if (!pending) {
        return state;
      }

      const { [id]: _removed, ...remainingPendingDeletes } =
        state.pendingDeletes;

      // Avoid duplicate if already restored via sync or undo
      const alreadyExists = state.present.some((tx) => tx.id === id);
      if (alreadyExists) {
        return {
          ...state,
          pendingDeletes: remainingPendingDeletes,
        };
      }

      const clampedIndex = Math.max(
        0,
        Math.min(pending.index, state.present.length)
      );
      const nextPresent = [
        ...state.present.slice(0, clampedIndex),
        pending.transaction,
        ...state.present.slice(clampedIndex),
      ];
      const lastPast =
        state.past.length > 0 ? state.past[state.past.length - 1] : null;
      const nextPast =
        lastPast && areTransactionListsEqual(nextPresent, lastPast)
          ? state.past.slice(0, -1)
          : state.past;

      return {
        ...state,
        past: nextPast,
        present: nextPresent,
        pendingDeletes: remainingPendingDeletes,
      };
    }

    case 'UNDO': {
      if (state.past.length === 0) {
        return state;
      }

      const previous = state.past[state.past.length - 1];
      const nextPast = state.past.slice(0, -1);

      return {
        ...state,
        past: nextPast,
        present: previous,
        future: [state.present, ...state.future].slice(0, MAX_HISTORY_LENGTH),
      };
    }

    case 'REDO': {
      if (state.future.length === 0) {
        return state;
      }

      const [next, ...remainingFuture] = state.future;

      return {
        ...state,
        past: pushHistory(state.past, state.present),
        present: next,
        future: remainingFuture,
      };
    }

    default:
      return state;
  }
}
