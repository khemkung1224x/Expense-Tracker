import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  Transaction,
  TransactionType,
  WalletType,
  WALLET_CONFIG,
  INCOME_CATEGORIES,
  EXPENSE_CATEGORIES,
} from '../types';
import {
  MAX_TITLE_LENGTH,
  MIN_AMOUNT,
  MAX_AMOUNT,
  sanitizeText,
  validateTransactionInput,
  type TransactionFieldErrorKey,
} from '../lib/validation';
import { useI18n } from '../lib/i18n';
import { usePrefersReducedMotion } from '../lib/motion';
import {
  SlidingPillTabs,
  AnimatedNumber,
  type SlidingPillOption,
} from './SlidingPillTabs';
import {
  PlusCircle,
  MinusCircle,
  Calendar,
  Wallet,
  Tag,
  FileText,
  Trash2,
  CheckCircle,
  Clock,
  Sparkles,
  AlertCircle,
} from 'lucide-react';

interface EntryFormTabProps {
  transactions: Transaction[];
  onAddTransaction: (tx: Omit<Transaction, 'id'>) => Promise<void>;
  onDeleteTransaction: (id: string) => void;
  isSaving: boolean;
  onOpenSheetsModal: () => void;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900';

export const EntryFormTab: React.FC<EntryFormTabProps> = React.memo(({
  transactions,
  onAddTransaction,
  onDeleteTransaction,
  isSaving,
  onOpenSheetsModal,
}) => {
  const { language, t } = useI18n();
  const locale = language === 'th' ? 'th-TH' : 'en-US';
  const prefersReducedMotion = usePrefersReducedMotion();

  // Form State
  const todayStr = new Date().toLocaleDateString('en-CA');
  const [date, setDate] = useState<string>(todayStr);
  const [type, setType] = useState<TransactionType>('expense');
  const [title, setTitle] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [wallet, setWallet] = useState<WalletType>('เงินสด');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<TransactionFieldErrorKey, string>>
  >({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Micro-interaction states
  const [amountFlashKey, setAmountFlashKey] = useState(0);
  const [titleFlashKey, setTitleFlashKey] = useState(0);
  const [knownIds, setKnownIds] = useState<Set<string>>(
    () => new Set(transactions.map((tx) => tx.id))
  );
  const [collapsingIds, setCollapsingIds] = useState<Set<string>>(() => new Set());
  const collapseTimersRef = useRef<Map<string, number>>(new Map());

  // Clean up any pending delete collapse timers on unmount
  useEffect(() => {
    const timers = collapseTimersRef.current;
    return () => {
      timers.forEach((timerId) => window.clearTimeout(timerId));
      timers.clear();
    };
  }, []);

  // Track newly added transaction IDs for smooth slide-in animation
  const unseenCount = useMemo(
    () => transactions.reduce((acc, tx) => (knownIds.has(tx.id) ? acc : acc + 1), 0),
    [transactions, knownIds]
  );
  const isBulkLoad = unseenCount > 3;

  useEffect(() => {
    if (unseenCount === 0) return;
    const delay = isBulkLoad || prefersReducedMotion ? 0 : 350;
    const timer = window.setTimeout(() => {
      setKnownIds(new Set(transactions.map((tx) => tx.id)));
    }, delay);
    return () => window.clearTimeout(timer);
  }, [transactions, unseenCount, isBulkLoad, prefersReducedMotion]);

  const handleConfirmDelete = useCallback(
    (id: string) => {
      setDeleteConfirmId(null);
      if (prefersReducedMotion) {
        onDeleteTransaction(id);
        return;
      }
      if (collapseTimersRef.current.has(id)) {
        return;
      }
      setCollapsingIds((prev) => {
        const next = new Set(prev);
        next.add(id);
        return next;
      });
      const timerId = window.setTimeout(() => {
        collapseTimersRef.current.delete(id);
        setCollapsingIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        onDeleteTransaction(id);
      }, 220);
      collapseTimersRef.current.set(id, timerId);
    },
    [onDeleteTransaction, prefersReducedMotion]
  );

  const typeOptions: SlidingPillOption<TransactionType>[] = useMemo(
    () => [
      {
        id: 'income',
        label: t('entry.income'),
        icon: <PlusCircle className="w-4 h-4" aria-hidden="true" />,
        activeClassName: 'bg-emerald-600 shadow-sm',
      },
      {
        id: 'expense',
        label: t('entry.expense'),
        icon: <MinusCircle className="w-4 h-4" aria-hidden="true" />,
        activeClassName: 'bg-rose-600 shadow-sm',
      },
    ],
    [t]
  );

  const formatCurrency = useCallback(
    (v: number) =>
      `฿${v.toLocaleString(locale, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`,
    [locale]
  );

  // Quick Amount adders
  const quickAmounts = [50, 100, 500, 1000];

  // Quick Titles based on type
  const quickExpenseTitles = ['7-eleven', 'Grab', 'Line man', 'เติมน้ำมัน', 'อื่นๆ'];
  const quickIncomeTitles = ['เงินเดือน', 'มีคนให้', 'รับจ้างฟรีแลนซ์', 'อื่นๆ'];

  const clearErrors = useCallback(() => {
    setFormError(null);
    setFieldErrors({});
  }, []);

  // Handle Switch Type
  const handleTypeChange = useCallback(
    (newType: TransactionType) => {
      setType(newType);
      clearErrors();
      if (newType === 'income') {
        setCategory(INCOME_CATEGORIES[0]);
      } else {
        setCategory(EXPENSE_CATEGORIES[0]);
      }
    },
    [clearErrors]
  );

  // Map validation errors to localized strings
  const localizeFieldErrors = useCallback(
    (
      rawErrors: Partial<Record<TransactionFieldErrorKey, string>>
    ): Partial<Record<TransactionFieldErrorKey, string>> => {
      const localized: Partial<Record<TransactionFieldErrorKey, string>> = {};
      if (rawErrors.type) {
        localized.type = t('validation.invalidType');
      }
      if (rawErrors.title) {
        const trimmedLen = title.trim().length;
        localized.title =
          trimmedLen > MAX_TITLE_LENGTH
            ? t('validation.titleTooLong', { max: MAX_TITLE_LENGTH })
            : t('validation.titleRequired');
      }
      if (rawErrors.amount) {
        localized.amount = t('validation.invalidAmount', {
          min: MIN_AMOUNT.toLocaleString(locale),
          max: MAX_AMOUNT.toLocaleString(locale),
        });
      }
      if (rawErrors.date) {
        localized.date = t('validation.dateRequired');
      }
      if (rawErrors.category) {
        localized.category = t('validation.categoryRequired');
      }
      if (rawErrors.wallet) {
        localized.wallet = t('validation.walletRequired');
      }
      return localized;
    },
    [locale, t, title]
  );

  // Handle Submit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const validation = validateTransactionInput({
      title,
      amount,
      date,
      category,
      wallet,
      type,
    });

    if (!validation.valid || validation.parsedAmount === null) {
      const localized = localizeFieldErrors(validation.errors);
      setFieldErrors(localized);
      const firstLocalized =
        Object.values(localized).find(Boolean) || validation.firstError;
      setFormError(firstLocalized || t('validation.saveFailed'));
      return;
    }

    clearErrors();
    setIsSubmitting(true);

    try {
      const safeTitle = sanitizeText(title, MAX_TITLE_LENGTH);
      await onAddTransaction({
        date,
        type,
        title: safeTitle,
        amount: validation.parsedAmount,
        category,
        wallet,
      });

      setTitle('');
      setAmount('');
      setDate(todayStr);
      setCategory(type === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : t('validation.saveFailed'));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Recent 10 transactions — useMemo to prevent re-calc on unrelated state changes
  const recentTransactions = useMemo(() => {
    return [...transactions]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 10);
  }, [transactions]);

  // Quick calculations for today — useMemo for performance
  const { todayExpense, todayIncome } = useMemo(() => {
    let expense = 0;
    let income = 0;
    for (const tx of transactions) {
      if (tx.date === todayStr) {
        if (tx.type === 'expense') expense += tx.amount;
        else if (tx.type === 'income') income += tx.amount;
      }
    }
    return { todayExpense: expense, todayIncome: income };
  }, [transactions, todayStr]);

  const busy = isSaving || isSubmitting;

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      {/* Quick Today Overview Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div
          style={{ '--stagger-index': 0 } as React.CSSProperties}
          className="animate-stagger-card hover-card-lift bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 rounded-2xl shadow-sm hover:shadow-md transition-shadow duration-200"
        >
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mb-1">
            <Clock className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" aria-hidden="true" />
            <span>{t('entry.todayExpense')}</span>
          </div>
          <div className="text-base sm:text-lg font-bold text-rose-600 dark:text-rose-400">
            <AnimatedNumber value={todayExpense} format={formatCurrency} durationMs={600} />
          </div>
        </div>

        <div
          style={{ '--stagger-index': 1 } as React.CSSProperties}
          className="animate-stagger-card hover-card-lift bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 rounded-2xl shadow-sm hover:shadow-md transition-shadow duration-200"
        >
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mb-1">
            <CheckCircle className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
            <span>{t('entry.todayIncome')}</span>
          </div>
          <div className="text-base sm:text-lg font-bold text-emerald-600 dark:text-emerald-400">
            <AnimatedNumber value={todayIncome} format={formatCurrency} durationMs={600} />
          </div>
        </div>

        <div
          style={{ '--stagger-index': 2 } as React.CSSProperties}
          className="animate-stagger-card hover-card-lift col-span-2 sm:col-span-1 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 rounded-2xl shadow-sm hover:shadow-md flex items-center justify-between gap-2 transition-shadow duration-200"
        >
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
              {t('entry.sheetsCardTitle')}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {t('entry.sheetsCardSubtitle')}
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenSheetsModal}
            className={`min-h-[40px] text-xs font-semibold px-3 py-2 bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white rounded-xl transition-colors duration-150 chip-press cursor-pointer flex-shrink-0 ${FOCUS_RING}`}
          >
            {t('nav.setupSheets')}
          </button>
        </div>
      </div>

      {/* Main Form Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-7 shadow-sm transition-colors">
        <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" aria-hidden="true" />
              {t('entry.formTitle')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t('entry.formSubtitle')}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          {/* 1. Toggle Switch: Income vs Expense */}
          <SlidingPillTabs<TransactionType>
            options={typeOptions}
            value={type}
            onChange={handleTypeChange}
            role="group"
            ariaLabel="Transaction type"
            containerClassName="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl"
            pillClassName="rounded-lg"
            buttonClassName={`min-h-[44px] py-2.5 px-3 rounded-lg font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors duration-200 chip-press cursor-pointer ${FOCUS_RING}`}
            activeTextClassName="text-white"
            inactiveTextClassName="text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
          />

          {/* 2. Amount Input */}
          <div>
            <label
              htmlFor="tx-amount"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              {t('entry.amountLabel')}
            </label>
            <div className="relative">
              <span
                className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-bold text-slate-400 dark:text-slate-500"
                aria-hidden="true"
              >
                ฿
              </span>
              <input
                id="tx-amount"
                type="number"
                step="any"
                min={MIN_AMOUNT}
                max={MAX_AMOUNT}
                placeholder="0.00"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  if (formError || fieldErrors.amount) clearErrors();
                }}
                required
                aria-label={t('entry.amountLabel')}
                aria-required="true"
                aria-invalid={Boolean(fieldErrors.amount)}
                aria-describedby={fieldErrors.amount ? 'amount-error' : undefined}
                className={`w-full pl-11 pr-4 py-3 text-2xl sm:text-3xl font-bold rounded-xl border transition-all focus:outline-none focus:ring-2 ${
                  type === 'income'
                    ? 'border-emerald-200 dark:border-emerald-800/80 text-emerald-600 dark:text-emerald-400 focus:border-emerald-500 focus:ring-emerald-100 dark:focus:ring-emerald-900/50 bg-emerald-50/20 dark:bg-emerald-950/20'
                    : 'border-rose-200 dark:border-rose-800/80 text-rose-600 dark:text-rose-400 focus:border-rose-500 focus:ring-rose-100 dark:focus:ring-rose-900/50 bg-rose-50/20 dark:bg-rose-950/20'
                }`}
              />
              {amountFlashKey > 0 && (
                <span
                  key={amountFlashKey}
                  aria-hidden="true"
                  className={`input-flash-overlay absolute inset-0 rounded-xl ${
                    type === 'income'
                      ? 'bg-emerald-400/50 dark:bg-emerald-400/35'
                      : 'bg-rose-400/50 dark:bg-rose-400/35'
                  }`}
                />
              )}
            </div>
            {fieldErrors.amount && (
              <p id="amount-error" role="alert" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {fieldErrors.amount}
              </p>
            )}

            {/* Quick Amount Chips */}
            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              <span className="text-[11px] text-slate-400 dark:text-slate-500">
                {t('entry.quickAdd')}
              </span>
              {quickAmounts.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => {
                    const current = parseFloat(amount) || 0;
                    setAmount((current + q).toString());
                    setAmountFlashKey((k) => k + 1);
                    if (formError) clearErrors();
                  }}
                  className={`min-h-[36px] text-xs px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium chip-press hover-chip cursor-pointer ${FOCUS_RING}`}
                >
                  +{q.toLocaleString(locale)} ฿
                </button>
              ))}
              {amount && (
                <button
                  type="button"
                  onClick={() => {
                    setAmount('');
                    if (formError) clearErrors();
                  }}
                  className={`text-xs px-2 py-1 text-slate-400 dark:text-slate-500 hover:text-rose-500 dark:hover:text-rose-400 transition-colors ml-auto cursor-pointer rounded ${FOCUS_RING}`}
                >
                  {t('common.clear')}
                </button>
              )}
            </div>
          </div>

          {/* 3. Title with Quick Suggestions */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="tx-title"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5"
              >
                <FileText className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" aria-hidden="true" />
                {t('entry.titleLabel')}
              </label>
              <span
                className={`text-[11px] font-medium ${
                  title.trim().length > MAX_TITLE_LENGTH
                    ? 'text-rose-600 dark:text-rose-400 font-semibold'
                    : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                {title.length}/{MAX_TITLE_LENGTH}
              </span>
            </div>
            <div className="relative">
              <input
                id="tx-title"
                type="text"
                placeholder={
                  type === 'income'
                    ? t('entry.titlePlaceholderIncome')
                    : t('entry.titlePlaceholderExpense')
                }
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (formError || fieldErrors.title) clearErrors();
                }}
                required
                aria-label={t('entry.titleLabel')}
                aria-required="true"
                aria-invalid={Boolean(fieldErrors.title)}
                aria-describedby={fieldErrors.title ? 'title-error' : undefined}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-slate-400 dark:focus:border-emerald-500 focus:ring-2 focus:ring-slate-100 dark:focus:ring-emerald-900/40"
              />
              {titleFlashKey > 0 && (
                <span
                  key={titleFlashKey}
                  aria-hidden="true"
                  className="input-flash-overlay absolute inset-0 rounded-xl bg-emerald-400/45 dark:bg-emerald-400/30"
                />
              )}
            </div>
            {fieldErrors.title && (
              <p id="title-error" role="alert" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {fieldErrors.title}
              </p>
            )}
            {/* Quick Title Chips */}
            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              {(type === 'income' ? quickIncomeTitles : quickExpenseTitles).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => {
                    setTitle(item);
                    setTitleFlashKey((k) => k + 1);
                    if (formError) clearErrors();
                  }}
                  className={`min-h-[32px] text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer chip-press hover-chip ${FOCUS_RING}`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          {/* 4. Dropdowns: Date, Category, Wallet */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {/* Date */}
            <div>
              <label
                htmlFor="tx-date"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5"
              >
                <Calendar className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" aria-hidden="true" />
                {t('entry.dateLabel')}
              </label>
              <input
                id="tx-date"
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  if (formError || fieldErrors.date) clearErrors();
                }}
                required
                aria-label={t('entry.dateLabel')}
                aria-required="true"
                aria-invalid={Boolean(fieldErrors.date)}
                aria-describedby={fieldErrors.date ? 'date-error' : undefined}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-400 dark:focus:border-emerald-500 focus:ring-2 focus:ring-slate-100 dark:focus:ring-emerald-900/40 font-medium"
              />
              {fieldErrors.date && (
                <p id="date-error" role="alert" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {fieldErrors.date}
                </p>
              )}
            </div>

            {/* Category Dropdown */}
            <div>
              <label
                htmlFor="tx-category"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5"
              >
                <Tag className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" aria-hidden="true" />
                {t('entry.categoryLabel')} ({type === 'income' ? t('entry.incomeShort') : t('entry.expenseShort')}) *
              </label>
              <select
                id="tx-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                aria-label={`${t('entry.categoryLabel')} (${type === 'income' ? t('entry.incomeShort') : t('entry.expenseShort')})`}
                aria-required="true"
                aria-invalid={Boolean(fieldErrors.category)}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-400 dark:focus:border-emerald-500 focus:ring-2 focus:ring-slate-100 dark:focus:ring-emerald-900/40 font-medium"
              >
                {type === 'income'
                  ? INCOME_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))
                  : EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
              </select>
            </div>

            {/* Wallet Dropdown with Bank Badges */}
            <div>
              <label
                htmlFor="tx-wallet"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5"
              >
                <Wallet className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" aria-hidden="true" />
                {t('entry.walletLabel')}
              </label>
              <select
                id="tx-wallet"
                value={wallet}
                onChange={(e) => setWallet(e.target.value as WalletType)}
                aria-label={t('entry.walletLabel')}
                aria-required="true"
                aria-invalid={Boolean(fieldErrors.wallet)}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-400 dark:focus:border-emerald-500 focus:ring-2 focus:ring-slate-100 dark:focus:ring-emerald-900/40 font-medium"
              >
                <option value="SCB">🟣 {t('wallets.SCB')}</option>
                <option value="K+">🟢 {t('wallets.K+')}</option>
                <option value="BAAC">🔵 {t('wallets.BAAC')}</option>
                <option value="เงินสด">🟡 {t('wallets.เงินสด')}</option>
              </select>
            </div>
          </div>

          {/* Wallet Preview Badge */}
          <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/60 dark:border-slate-700/60 text-xs">
            <span className="text-slate-500 dark:text-slate-400">{t('entry.selectedWallet')}</span>
            <span
              className={`px-2.5 py-0.5 rounded-lg font-semibold flex items-center gap-1.5 ${
                WALLET_CONFIG[wallet].badgeBg
              }`}
            >
              <span aria-hidden="true">{WALLET_CONFIG[wallet].icon}</span>
              <span>{t(`wallets.${wallet}`)}</span>
            </span>
          </div>

          {/* Inline Validation Error Banner */}
          {formError && (
            <div
              role="alert"
              aria-live="assertive"
              className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={busy}
            className={`min-h-[48px] w-full py-3.5 px-6 rounded-xl font-bold text-sm text-white shadow-sm hover:shadow-md transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer ${FOCUS_RING} ${
              type === 'income'
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-rose-600 hover:bg-rose-700'
            } ${busy ? 'opacity-70 cursor-not-allowed' : 'active:scale-[0.97]'}`}
          >
            {busy ? (
              <>
                <div
                  className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"
                  aria-hidden="true"
                />
                <span>{t('entry.saving')}</span>
              </>
            ) : (
              <>
                <CheckCircle className="w-4 h-4" aria-hidden="true" />
                <span>
                  {type === 'income' ? t('entry.submitIncome') : t('entry.submitExpense')}
                  {amount && !Number.isNaN(parseFloat(amount))
                    ? ` ฿${parseFloat(amount).toLocaleString(locale)}`
                    : ''}
                </span>
              </>
            )}
          </button>
        </form>
      </div>

      {/* Recent Transactions List */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-sm transition-colors">
        <div className="flex items-center justify-between mb-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base">
              {t('entry.recentTitle')}
            </h3>
            <p className="text-xs text-slate-400 dark:text-slate-500">
              {t('entry.recentSubtitle')}
            </p>
          </div>
          <span className="text-xs bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg text-slate-600 dark:text-slate-300 font-medium">
            {t('entry.totalItems', { count: transactions.length })}
          </span>
        </div>

        {recentTransactions.length === 0 ? (
          <div className="text-center py-10 text-slate-400 dark:text-slate-500 text-xs">
            <p>{t('entry.emptyTitle')}</p>
            <p className="text-[11px] mt-1 text-slate-300 dark:text-slate-600">
              {t('entry.emptySubtitle')}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentTransactions.map((tx, idx) => {
              const wConfig = WALLET_CONFIG[tx.wallet] || WALLET_CONFIG['เงินสด'];
              const isIncome = tx.type === 'income';
              const isNewlyAdded = !isBulkLoad && !knownIds.has(tx.id);
              const isCollapsing = collapsingIds.has(tx.id);

              return (
                <div
                  key={tx.id}
                  className={`tx-row-wrapper ${isCollapsing ? 'tx-row-collapsing' : ''}`}
                >
                  <div
                    style={
                      isNewlyAdded
                        ? undefined
                        : { animationDelay: `${Math.min(idx * 30, 240)}ms` }
                    }
                    className={`${
                      isNewlyAdded ? 'tx-slide-in' : 'animate-list-item'
                    } py-3 flex items-center justify-between gap-3 group hover-table-row px-2 rounded-xl`}
                  >
                    {/* Left: Icon & Details */}
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm flex-shrink-0 ${
                          isIncome
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                            : 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800'
                        }`}
                        aria-hidden="true"
                      >
                        {isIncome ? '+' : '-'}
                      </div>

                      <div className="min-w-0">
                        <div className="font-semibold text-xs sm:text-sm text-slate-900 dark:text-slate-100 truncate">
                          {tx.title}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mt-0.5">
                          <span className="text-[11px] text-slate-400 dark:text-slate-500">
                            {tx.date}
                          </span>
                          <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">
                            {tx.category}
                          </span>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-md font-semibold flex items-center gap-1 ${wConfig.badgeBg}`}
                          >
                            <span aria-hidden="true">{wConfig.icon}</span>
                            <span>{wConfig.name}</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right: Amount & Delete */}
                    <div className="flex items-center gap-2.5 flex-shrink-0">
                      <span
                        className={`text-xs sm:text-sm font-bold ${
                          isIncome
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {isIncome ? '+' : '-'}฿
                        {tx.amount.toLocaleString(locale, {
                          minimumFractionDigits: 2,
                        })}
                      </span>

                      {deleteConfirmId === tx.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleConfirmDelete(tx.id)}
                            className={`px-2 py-0.5 text-xs bg-rose-600 hover:bg-rose-700 text-white rounded font-medium cursor-pointer chip-press ${FOCUS_RING}`}
                          >
                            {t('common.confirm')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(null)}
                            className={`px-2 py-0.5 text-xs bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded cursor-pointer chip-press ${FOCUS_RING}`}
                          >
                            {t('common.cancel')}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmId(tx.id)}
                          title={t('common.delete')}
                          aria-label={`${t('common.delete')}: ${tx.title}`}
                          className={`text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer chip-press ${FOCUS_RING}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
});

EntryFormTab.displayName = 'EntryFormTab';
