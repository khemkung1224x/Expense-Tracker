/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useReducer, useRef } from 'react';
import { Transaction } from './types';
import {
  loadStoredTransactions,
  saveStoredTransactions,
  clearStoredTransactions,
  getStoredWebAppUrl,
  saveStoredWebAppUrl,
} from './data/mockData';
import {
  fetchTransactionsFromSheets as fetchSheetsWithRetry,
  buildGetTransactionsUrl,
  postToSheets,
} from './lib/fetchTransactionsFromSheets';
import {
  transactionsReducer,
  createInitialTransactionsState,
  canUndo,
  canRedo,
} from './lib/transactionsReducer';
import { logger } from './lib/logger';
import { ThemeProvider } from './lib/theme';
import { I18nProvider, useI18n } from './lib/i18n';
import { Navbar, TabType } from './components/Navbar';
import { EntryFormTab } from './components/EntryFormTab';
import { MonthlyDashboardTab } from './components/MonthlyDashboardTab';
import { AnnualDashboardTab } from './components/AnnualDashboardTab';
import { GoogleSheetsModal } from './components/GoogleSheetsModal';
import { Toast, ToastMessage } from './components/Toast';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SkeletonLoader } from './components/SkeletonLoader';

function AppContent() {
  const { language, t } = useI18n();
  const locale = language === 'th' ? 'th-TH' : 'en-US';

  // Navigation tab
  const [activeTab, setActiveTab] = useState<TabType>('entry');

  // Transactions State managed via transactionsReducer (with validation guard, optimistic updates, undo/redo)
  const [txState, dispatch] = useReducer(
    transactionsReducer,
    undefined,
    () => createInitialTransactionsState(loadStoredTransactions())
  );
  const transactions = txState.present;
  const undoAvailable = canUndo(txState);
  const redoAvailable = canRedo(txState);

  // Google Apps Script Web App URL (prioritizes VITE_GOOGLE_APPS_SCRIPT_URL from Vercel)
  const [webAppUrl, setWebAppUrl] = useState<string>(() => getStoredWebAppUrl());

  // Sheets Modal & Loading states
  const [isSheetsModalOpen, setIsSheetsModalOpen] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isForegroundSync, setIsForegroundSync] = useState<boolean>(false);
  const [hasInitialSynced, setHasInitialSynced] = useState<boolean>(false);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback((type: 'success' | 'error' | 'info', text: string) => {
    const id = Date.now().toString() + Math.random().toString().slice(2, 6);
    setToasts((prev) => [...prev, { id, type, text }]);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  // Track pending background re-sync timer & request sequence to prevent race conditions
  const resyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncRequestIdRef = useRef(0);

  useEffect(() => {
    return () => {
      if (resyncTimerRef.current) {
        clearTimeout(resyncTimerRef.current);
      }
    };
  }, []);

  // Initialize optional Sentry telemetry & purge legacy mock storage keys (preserve theme & language)
  useEffect(() => {
    logger.initSentry();
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem('EXPENSE_TRACKER_TRANSACTIONS_V1');
        localStorage.removeItem('STANDALONE_EXPENSE_DATA');
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  // Sync latest transactions into LocalStorage as an offline/cold-start cache
  useEffect(() => {
    saveStoredTransactions(transactions);
  }, [transactions]);

  /**
   * Core function to fetch transactions from Google Sheets (Single Source of Truth)
   * Uses retry + timeout + res.ok check from src/lib/fetchTransactionsFromSheets.ts
   */
  const syncTransactionsFromSheets = useCallback(
    async (
      targetUrl: string,
      showNotification = false,
      foreground = false
    ): Promise<boolean> => {
      const url = targetUrl.trim();
      if (!url) return false;

      const requestId = ++syncRequestIdRef.current;
      setIsSyncing(true);
      if (foreground) setIsForegroundSync(true);

      try {
        const getUrl = buildGetTransactionsUrl(url);
        const result = await fetchSheetsWithRetry(getUrl);

        if (requestId !== syncRequestIdRef.current) {
          return false;
        }

        if (result.success && Array.isArray(result.data)) {
          dispatch({ type: 'SET_TRANSACTIONS', payload: result.data });
          saveStoredTransactions(result.data);
          logger.info('Synced transactions from Google Sheets', {
            count: result.data.length,
            responseTimeMs: result.responseTimeMs,
          });

          if (showNotification) {
            if (result.data.length > 0) {
              addToast(
                'success',
                t('toasts.syncSuccess', { count: result.data.length })
              );
            } else {
              addToast('info', t('toasts.syncEmpty'));
            }
          }
          return true;
        }

        const errMessage = result.error || 'Unknown sync error';
        logger.warn('Google Sheets sync failed', { error: errMessage });
        if (showNotification) {
          addToast('error', t('toasts.syncError', { message: errMessage }));
        }
        return false;
      } catch (err: unknown) {
        if (requestId !== syncRequestIdRef.current) {
          return false;
        }
        logger.captureException(err, { action: 'syncTransactionsFromSheets' });
        const errMessage = err instanceof Error ? err.message : String(err);
        if (showNotification) {
          addToast('error', t('toasts.syncError', { message: errMessage }));
        }
        return false;
      } finally {
        if (requestId === syncRequestIdRef.current) {
          setIsSyncing(false);
          setIsForegroundSync(false);
        }
      }
    },
    [addToast, t]
  );

  const scheduleResync = useCallback(
    (targetUrl: string) => {
      if (resyncTimerRef.current) {
        clearTimeout(resyncTimerRef.current);
      }
      resyncTimerRef.current = setTimeout(() => {
        resyncTimerRef.current = null;
        void syncTransactionsFromSheets(targetUrl, false, false);
      }, 2000);
    },
    [syncTransactionsFromSheets]
  );

  const syncHistoryDiffToSheets = useCallback(
    async (currentList: Transaction[], targetList: Transaction[]) => {
      const url = webAppUrl.trim();
      if (!url) return;

      if (resyncTimerRef.current) {
        clearTimeout(resyncTimerRef.current);
        resyncTimerRef.current = null;
      }

      const currentIds = new Set(currentList.map((tx) => tx.id));
      const targetIds = new Set(targetList.map((tx) => tx.id));

      const removed = currentList.filter((tx) => !targetIds.has(tx.id));
      const restored = targetList.filter((tx) => !currentIds.has(tx.id));

      if (removed.length === 0 && restored.length === 0) return;

      try {
        for (const tx of removed) {
          await postToSheets(url, { action: 'delete', id: tx.id });
        }
        for (const tx of restored) {
          await postToSheets(url, tx as unknown as Record<string, unknown>);
        }
        scheduleResync(url);
      } catch (err: unknown) {
        logger.captureException(err, { action: 'syncHistoryDiffToSheets' });
        const errMessage = err instanceof Error ? err.message : String(err);
        addToast('error', t('toasts.syncError', { message: errMessage }));
      }
    },
    [webAppUrl, scheduleResync, addToast, t]
  );

  // Undo / Redo handlers
  const handleUndo = useCallback(() => {
    if (!undoAvailable) return;
    const currentPresent = txState.present;
    const targetPresent = txState.past[txState.past.length - 1];
    dispatch({ type: 'UNDO' });
    addToast('info', t('toasts.undone'));
    if (webAppUrl.trim() && targetPresent) {
      void syncHistoryDiffToSheets(currentPresent, targetPresent);
    }
  }, [
    undoAvailable,
    txState.present,
    txState.past,
    webAppUrl,
    syncHistoryDiffToSheets,
    addToast,
    t,
  ]);

  const handleRedo = useCallback(() => {
    if (!redoAvailable) return;
    const currentPresent = txState.present;
    const targetPresent = txState.future[0];
    dispatch({ type: 'REDO' });
    addToast('info', t('toasts.redone'));
    if (webAppUrl.trim() && targetPresent) {
      void syncHistoryDiffToSheets(currentPresent, targetPresent);
    }
  }, [
    redoAvailable,
    txState.present,
    txState.future,
    webAppUrl,
    syncHistoryDiffToSheets,
    addToast,
    t,
  ]);

  // Global keyboard shortcuts for Undo (Ctrl/Cmd+Z) and Redo (Ctrl/Cmd+Y or Ctrl/Cmd+Shift+Z)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isEditable) return;

      const isMod = e.ctrlKey || e.metaKey;
      if (!isMod) return;

      if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (undoAvailable) {
          e.preventDefault();
          handleUndo();
        }
      } else if (
        e.key.toLowerCase() === 'y' ||
        (e.key.toLowerCase() === 'z' && e.shiftKey)
      ) {
        if (redoAvailable) {
          e.preventDefault();
          handleRedo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undoAvailable, redoAvailable, handleUndo, handleRedo]);

  /**
   * 1. Auto-fetch on initial load / mount
   */
  useEffect(() => {
    if (webAppUrl.trim() && !hasInitialSynced) {
      setHasInitialSynced(true);
      void syncTransactionsFromSheets(webAppUrl, false, true).then((success) => {
        if (success) {
          addToast('info', t('toasts.autoSynced'));
        }
      });
    }
  }, [webAppUrl, hasInitialSynced, syncTransactionsFromSheets, addToast, t]);

  /**
   * 2. Handle Add Transaction (Optimistic Add + Confirm/Rollback)
   */
  const handleAddTransaction = useCallback(
    async (newTxData: Omit<Transaction, 'id'>) => {
      setIsSaving(true);
      const newId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? 'tx-' + crypto.randomUUID()
          : 'tx-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
      const newTx: Transaction = {
        ...newTxData,
        id: newId,
        createdAt: new Date().toISOString(),
      };

      // Optimistically update UI immediately
      dispatch({ type: 'OPTIMISTIC_ADD', payload: newTx });

      if (webAppUrl.trim()) {
        try {
          await postToSheets(webAppUrl, newTx as unknown as Record<string, unknown>);

          dispatch({ type: 'CONFIRM_ADD', payload: { id: newId } });
          addToast('success', t('toasts.savedSynced', { title: newTx.title }));
          scheduleResync(webAppUrl);
        } catch (err: unknown) {
          dispatch({ type: 'ROLLBACK_ADD', payload: { id: newId } });
          logger.captureException(err, { action: 'addTransaction', id: newId });
          const errMessage = err instanceof Error ? err.message : String(err);
          addToast('error', t('toasts.savedOffline', { message: errMessage }));
        }
      } else {
        dispatch({ type: 'CONFIRM_ADD', payload: { id: newId } });
        addToast(
          'success',
          t('toasts.savedLocal', {
            title: newTx.title,
            amount: newTx.amount.toLocaleString(locale),
          })
        );
      }

      setIsSaving(false);
    },
    [webAppUrl, addToast, scheduleResync, t, locale]
  );

  /**
   * 3. Handle Delete Transaction (Optimistic Delete + Confirm/Rollback)
   */
  const handleDeleteTransaction = useCallback(
    async (id: string) => {
      const target = transactions.find((tx) => tx.id === id);
      dispatch({ type: 'OPTIMISTIC_DELETE', payload: { id } });
      addToast('info', t('toasts.deleted', { title: target?.title || '' }));

      if (webAppUrl.trim()) {
        try {
          await postToSheets(webAppUrl, { action: 'delete', id });
          dispatch({ type: 'CONFIRM_DELETE', payload: { id } });
          scheduleResync(webAppUrl);
        } catch (err: unknown) {
          dispatch({ type: 'ROLLBACK_DELETE', payload: { id } });
          logger.captureException(err, { action: 'deleteTransaction', id });
          const errMessage = err instanceof Error ? err.message : String(err);
          addToast('error', t('toasts.syncError', { message: errMessage }));
        }
      } else {
        dispatch({ type: 'CONFIRM_DELETE', payload: { id } });
      }
    },
    [transactions, webAppUrl, addToast, scheduleResync, t]
  );

  /**
   * 4. Handle Save / Disconnect Web App URL
   */
  const handleSaveWebAppUrl = useCallback(
    (url: string) => {
      const trimmed = url.trim();
      const previousUrl = webAppUrl.trim();
      const isChangingSheet = trimmed !== previousUrl;

      if (resyncTimerRef.current) {
        clearTimeout(resyncTimerRef.current);
        resyncTimerRef.current = null;
      }
      // Invalidate any in-flight sync from the previous sheet
      syncRequestIdRef.current += 1;

      setWebAppUrl(trimmed);
      saveStoredWebAppUrl(trimmed);

      if (isChangingSheet) {
        clearStoredTransactions();
        dispatch({ type: 'SET_TRANSACTIONS', payload: [] });
      }

      if (trimmed) {
        setHasInitialSynced(true);
        addToast('success', t('toasts.urlSaved'));
        void syncTransactionsFromSheets(trimmed, true, true);
      } else {
        addToast('info', t('toasts.urlDisconnected'));
      }
    },
    [webAppUrl, addToast, syncTransactionsFromSheets, t]
  );

  /**
   * 5. Manual Sync / Refresh
   */
  const handleManualRefresh = useCallback(async () => {
    if (!webAppUrl.trim()) {
      addToast('error', t('toasts.urlRequired'));
      setIsSheetsModalOpen(true);
      return;
    }
    await syncTransactionsFromSheets(webAppUrl, true, true);
  }, [webAppUrl, addToast, syncTransactionsFromSheets, t]);

  const handleOpenSheetsModal = useCallback(() => {
    setIsSheetsModalOpen(true);
  }, []);

  const handleCloseSheetsModal = useCallback(() => {
    setIsSheetsModalOpen(false);
  }, []);

  const handleSyncFromModal = useCallback(async () => {
    await syncTransactionsFromSheets(webAppUrl, true, true);
  }, [syncTransactionsFromSheets, webAppUrl]);

  const showSkeleton = isSyncing && (isForegroundSync || transactions.length === 0);

  return (
    <div className="min-h-screen overflow-x-hidden bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 flex flex-col antialiased selection:bg-emerald-500 selection:text-white pb-mobile-nav transition-colors duration-200">
      <Navbar
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        onOpenSheetsModal={handleOpenSheetsModal}
        hasSheetsConfigured={Boolean(webAppUrl.trim())}
        onRefreshData={handleManualRefresh}
        isSyncing={isSyncing}
      />

      {/* Sync Status Banner if connected */}
      {webAppUrl.trim() && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-100 dark:border-emerald-900/60 px-4 py-1.5 text-xs text-emerald-800 dark:text-emerald-200 flex items-center justify-between">
          <div className="max-w-6xl mx-auto w-full flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <span
                className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"
                aria-hidden="true"
              />
              <span>{t('banner.connected')}</span>
            </span>
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={isSyncing}
              className="text-emerald-700 dark:text-emerald-300 hover:text-emerald-900 dark:hover:text-emerald-100 font-medium underline cursor-pointer disabled:opacity-50 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              {isSyncing ? t('banner.fetching') : t('banner.quickSync')}
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-3.5 sm:px-6 py-5 sm:py-8">
        {showSkeleton ? (
          <div className="animate-tab-enter">
            <SkeletonLoader variant={activeTab} />
          </div>
        ) : (
          <div key={activeTab} className="animate-tab-enter">
            {activeTab === 'entry' && (
              <EntryFormTab
                transactions={transactions}
                onAddTransaction={handleAddTransaction}
                onDeleteTransaction={handleDeleteTransaction}
                isSaving={isSaving}
                onOpenSheetsModal={handleOpenSheetsModal}
              />
            )}

            {activeTab === 'monthly' && (
              <MonthlyDashboardTab
                transactions={transactions}
                onDeleteTransaction={handleDeleteTransaction}
              />
            )}

            {activeTab === 'annual' && (
              <AnnualDashboardTab transactions={transactions} />
            )}
          </div>
        )}
      </main>

      {/* Toast Notification Container */}
      <Toast toasts={toasts} onDismiss={dismissToast} />

      {/* Google Sheets Setup Modal */}
      <GoogleSheetsModal
        isOpen={isSheetsModalOpen}
        onClose={handleCloseSheetsModal}
        webAppUrl={webAppUrl}
        onSaveWebAppUrl={handleSaveWebAppUrl}
        onSyncWithSheets={handleSyncFromModal}
        isSyncing={isSyncing}
      />

      {/* Minimal Footer */}
      <footer className="hidden md:block py-6 border-t border-slate-200/60 dark:border-slate-800/80 text-center text-xs text-slate-400 dark:text-slate-500">
        <div className="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>{t('banner.footerDesc')}</span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleOpenSheetsModal}
              className="hover:text-slate-800 dark:hover:text-slate-200 underline cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              {t('banner.footerSettings')}
            </button>
            <span aria-hidden="true">•</span>
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={isSyncing}
              className="hover:text-slate-800 dark:hover:text-slate-200 underline cursor-pointer disabled:opacity-50 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              {isSyncing ? t('common.syncing') : t('banner.footerRefresh')}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <I18nProvider>
          <AppContent />
        </I18nProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
