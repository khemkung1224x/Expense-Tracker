import React, { useState, useEffect } from 'react';
import {
  GOOGLE_APPS_SCRIPT_CODE,
  DEPLOY_GUIDE_STEPS,
} from '../data/appsScriptCode';
import { isEnvWebAppUrl } from '../data/mockData';
import { useI18n } from '../lib/i18n';
import { logger } from '../lib/logger';
import {
  X,
  Copy,
  Check,
  Download,
  Code2,
  BookOpen,
  Link2,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  FileCode,
  Unlink,
} from 'lucide-react';

interface GoogleSheetsModalProps {
  isOpen: boolean;
  onClose: () => void;
  webAppUrl: string;
  onSaveWebAppUrl: (url: string) => void;
  onSyncWithSheets: () => Promise<void>;
  isSyncing: boolean;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900';

export const GoogleSheetsModal: React.FC<GoogleSheetsModalProps> = React.memo(({
  isOpen,
  onClose,
  webAppUrl,
  onSaveWebAppUrl,
  onSyncWithSheets,
  isSyncing,
}) => {
  const { t } = useI18n();
  const [activeSubTab, setActiveSubTab] = useState<'url' | 'code' | 'html' | 'guide'>('url');
  const [inputUrl, setInputUrl] = useState<string>(webAppUrl);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [copiedHtml, setCopiedHtml] = useState<boolean>(false);
  const [testStatus, setTestStatus] = useState<{
    status: 'idle' | 'testing' | 'success' | 'error';
    message: string;
  }>({ status: 'idle', message: '' });
  const [standaloneHtml, setStandaloneHtml] = useState<string | null>(null);
  const [isLoadingHtml, setIsLoadingHtml] = useState<boolean>(false);

  // Keep inputUrl synced when webAppUrl prop changes or modal re-opens
  useEffect(() => {
    setInputUrl(webAppUrl);
  }, [webAppUrl, isOpen]);

  // Close modal on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Dynamically load standalone HTML bundle only when user opens the 'html' tab
  useEffect(() => {
    if (!isOpen || activeSubTab !== 'html' || standaloneHtml !== null) return;
    let cancelled = false;
    setIsLoadingHtml(true);
    import('../lib/standaloneHtml')
      .then((mod) => {
        if (!cancelled) {
          setStandaloneHtml(mod.STANDALONE_HTML_CONTENT);
        }
      })
      .catch((err) => {
        logger.captureException(err, { context: 'loadStandaloneHtml' });
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingHtml(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, activeSubTab, standaloneHtml]);

  if (!isOpen) return null;

  // Copy Code.gs
  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_CODE);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      logger.warn('Clipboard write failed for Code.gs');
    }
  };

  // Copy HTML
  const handleCopyHtml = async () => {
    if (!standaloneHtml) return;
    try {
      await navigator.clipboard.writeText(standaloneHtml);
      setCopiedHtml(true);
      setTimeout(() => setCopiedHtml(false), 2500);
    } catch {
      logger.warn('Clipboard write failed for Index.html');
    }
  };

  // Download Code.gs
  const handleDownloadCode = () => {
    const blob = new Blob([GOOGLE_APPS_SCRIPT_CODE], {
      type: 'text/javascript;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Code.gs';
    a.click();
    URL.revokeObjectURL(url);
  };

  // Download index.html
  const handleDownloadHtml = () => {
    if (!standaloneHtml) return;
    const blob = new Blob([standaloneHtml], {
      type: 'text/html;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Index.html';
    a.click();
    URL.revokeObjectURL(url);
  };

  // Save URL
  const handleSaveUrl = () => {
    onSaveWebAppUrl(inputUrl);
    setTestStatus({
      status: 'idle',
      message: inputUrl.trim()
        ? t('sheetsModal.urlSavedInline')
        : t('sheetsModal.urlDisconnectedInline'),
    });
  };

  // Disconnect Sheet & clear local cache
  const handleDisconnect = () => {
    setInputUrl('');
    onSaveWebAppUrl('');
    setTestStatus({
      status: 'idle',
      message: t('sheetsModal.urlDisconnectedInline'),
    });
  };

  // Test Connection
  const handleTestConnection = async () => {
    const trimmedUrl = inputUrl.trim();
    if (!trimmedUrl) {
      setTestStatus({
        status: 'error',
        message: t('sheetsModal.urlRequiredInline'),
      });
      return;
    }

    setTestStatus({
      status: 'testing',
      message: t('sheetsModal.testing'),
    });

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10_000);

    try {
      const pingUrl = trimmedUrl.includes('?')
        ? `${trimmedUrl}&action=ping`
        : `${trimmedUrl}?action=ping`;

      const res = await fetch(pingUrl, {
        method: 'GET',
        mode: 'cors',
        signal: controller.signal,
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const data = await res.json();
      if (data.success) {
        setTestStatus({
          status: 'success',
          message: t('sheetsModal.testSuccess'),
        });
        onSaveWebAppUrl(trimmedUrl);
      } else {
        throw new Error(data.message || 'Invalid response');
      }
    } catch (err: unknown) {
      const isAbort =
        controller.signal.aborted ||
        (err instanceof Error && err.name === 'AbortError');
      const errMessage = isAbort
        ? 'Request timed out (10s)'
        : err instanceof Error
        ? err.message
        : String(err);
      setTestStatus({
        status: 'error',
        message: `${t('sheetsModal.testErrorPrefix')} ${errMessage}`,
      });
    } finally {
      clearTimeout(timeoutId);
    }
  };

  const subTabs: {
    id: 'url' | 'html' | 'code' | 'guide';
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    iconClass?: string;
  }[] = [
    { id: 'url', label: t('sheetsModal.tabUrl'), icon: Link2 },
    { id: 'html', label: t('sheetsModal.tabHtml'), icon: FileCode, iconClass: 'text-amber-600 dark:text-amber-400' },
    { id: 'code', label: t('sheetsModal.tabCode'), icon: Code2 },
    { id: 'guide', label: t('sheetsModal.tabGuide'), icon: BookOpen },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50 dark:bg-slate-950/75 backdrop-blur-xs animate-backdrop-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheets-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-slate-900 rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-modal-in pb-safe sm:pb-0">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-100 dark:border-emerald-800">
              <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3
                id="sheets-modal-title"
                className="font-bold text-slate-900 dark:text-slate-100 text-base"
              >
                {t('sheetsModal.title')}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t('sheetsModal.subtitle')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className={`min-h-[40px] min-w-[40px] flex items-center justify-center p-1.5 rounded-lg text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all duration-150 active:scale-95 cursor-pointer ${FOCUS_RING}`}
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Sub Tabs */}
        <div
          role="tablist"
          aria-label="Google Sheets settings tabs"
          className="flex border-b border-slate-100 dark:border-slate-800 px-5 pt-2 gap-2 bg-slate-50/50 dark:bg-slate-950/40 overflow-x-auto"
        >
          {subTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveSubTab(tab.id)}
                className={`pb-2.5 px-3 text-xs sm:text-sm font-semibold flex items-center gap-1.5 border-b-2 transition-all cursor-pointer whitespace-nowrap rounded-t ${FOCUS_RING} ${
                  isActive
                    ? 'border-slate-900 dark:border-emerald-400 text-slate-900 dark:text-slate-100'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Icon className={`w-4 h-4 ${tab.iconClass ?? ''}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content Area */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1">
          {/* TAB 1: Web App URL */}
          {activeSubTab === 'url' && (
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="sheets-webapp-url"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  {t('sheetsModal.urlLabel')}
                </label>
                <div className="flex gap-2">
                  <input
                    id="sheets-webapp-url"
                    type="url"
                    placeholder={t('sheetsModal.urlPlaceholder')}
                    value={inputUrl}
                    onChange={(e) => setInputUrl(e.target.value)}
                    aria-label={t('sheetsModal.urlLabel')}
                    className="flex-1 px-3.5 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-slate-400 dark:focus:border-emerald-500 focus:ring-2 focus:ring-slate-100 dark:focus:ring-emerald-900/40 font-mono"
                  />
                  <button
                    type="button"
                    onClick={handleSaveUrl}
                    className={`px-4 py-2 bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${FOCUS_RING}`}
                  >
                    {t('sheetsModal.saveUrl')}
                  </button>
                </div>
              </div>

              {/* Vercel Env Variable Status */}
              {isEnvWebAppUrl() ? (
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <span className="font-bold">{t('sheetsModal.envConnectedTitle')}</span>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-300 mt-0.5">
                      {t('sheetsModal.envConnectedDesc')}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
                  <span className="font-bold text-slate-800 dark:text-slate-100">
                    🚀 {t('sheetsModal.vercelTipTitle')}
                  </span>
                  <p className="text-[11px] mt-0.5 text-slate-500 dark:text-slate-400">
                    {t('sheetsModal.vercelTipDesc')}
                  </p>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleTestConnection}
                  disabled={testStatus.status === 'testing'}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 transition-colors flex items-center gap-1.5 cursor-pointer ${FOCUS_RING}`}
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${
                      testStatus.status === 'testing' ? 'animate-spin text-slate-600 dark:text-slate-300' : ''
                    }`}
                    aria-hidden="true"
                  />
                  <span>{t('sheetsModal.testConnection')}</span>
                </button>

                <button
                  type="button"
                  onClick={onSyncWithSheets}
                  disabled={isSyncing || !inputUrl}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${FOCUS_RING}`}
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{t('sheetsModal.syncNow')}</span>
                </button>

                {webAppUrl.trim() && (
                  <button
                    type="button"
                    onClick={handleDisconnect}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/80 transition-colors flex items-center gap-1.5 cursor-pointer ${FOCUS_RING}`}
                  >
                    <Unlink className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t('sheetsModal.disconnect')}</span>
                  </button>
                )}
              </div>

              {/* Status Box */}
              {testStatus.status !== 'idle' && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`p-3 rounded-xl text-xs flex items-start gap-2.5 ${
                    testStatus.status === 'success'
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800'
                      : testStatus.status === 'error'
                      ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-800'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {testStatus.status === 'success' && (
                    <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  )}
                  {testStatus.status === 'error' && (
                    <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                  )}
                  {testStatus.status === 'testing' && (
                    <RefreshCw className="w-4 h-4 flex-shrink-0 animate-spin text-slate-600 dark:text-slate-300" aria-hidden="true" />
                  )}
                  <span>{testStatus.message}</span>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Standalone HTML */}
          {activeSubTab === 'html' && (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    {t('sheetsModal.tabHtml')}
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyHtml}
                    disabled={isLoadingHtml || !standaloneHtml}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${FOCUS_RING}`}
                  >
                    {copiedHtml ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-white" aria-hidden="true" />
                        <span>{t('sheetsModal.copiedHtml')}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t('sheetsModal.copyHtml')}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadHtml}
                    disabled={isLoadingHtml || !standaloneHtml}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${FOCUS_RING}`}
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t('sheetsModal.downloadHtml')}</span>
                  </button>
                </div>
              </div>

              <div className="relative">
                {isLoadingHtml || standaloneHtml === null ? (
                  <div className="p-8 rounded-xl bg-slate-900 text-slate-300 text-xs flex items-center justify-center gap-2 border border-slate-800">
                    <RefreshCw className="w-4 h-4 animate-spin text-emerald-400" aria-hidden="true" />
                    <span>{t('sheetsModal.loadingHtml')}</span>
                  </div>
                ) : (
                  <pre className="p-4 rounded-xl bg-slate-900 dark:bg-slate-950 text-slate-100 font-mono text-[11px] leading-relaxed overflow-x-auto max-h-72 border border-slate-800">
                    <code>{standaloneHtml}</code>
                  </pre>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: Code.gs */}
          {activeSubTab === 'code' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {t('sheetsModal.tabCode')}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white flex items-center gap-1.5 transition-colors cursor-pointer ${FOCUS_RING}`}
                  >
                    {copiedCode ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400 dark:text-white" aria-hidden="true" />
                        <span>{t('sheetsModal.copied')}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t('sheetsModal.copyCode')}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadCode}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer ${FOCUS_RING}`}
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t('sheetsModal.downloadGs')}</span>
                  </button>
                </div>
              </div>

              <div className="relative">
                <pre className="p-4 rounded-xl bg-slate-900 dark:bg-slate-950 text-slate-100 font-mono text-[11px] leading-relaxed overflow-x-auto max-h-72 border border-slate-800">
                  <code>{GOOGLE_APPS_SCRIPT_CODE}</code>
                </pre>
              </div>
            </div>
          )}

          {/* TAB 4: Guide */}
          {activeSubTab === 'guide' && (
            <div className="space-y-3">
              {DEPLOY_GUIDE_STEPS.map((step) => (
                <div
                  key={step.step}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/50 flex items-start gap-3"
                >
                  <div className="w-6 h-6 rounded-lg bg-slate-900 dark:bg-emerald-600 text-white font-bold text-xs flex items-center justify-center flex-shrink-0 mt-0.5">
                    {step.step}
                  </div>
                  <div>
                    <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100">
                      {step.title}
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                      {step.desc}
                    </p>
                  </div>
                </div>
              ))}

              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                <span className="font-bold">💡 </span>
                {t('sheetsModal.guideTip')}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3.5 bg-slate-50 dark:bg-slate-950/50 border-t border-slate-100 dark:border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className={`px-4 py-1.5 rounded-xl text-xs font-semibold bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer ${FOCUS_RING}`}
          >
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>
  );
});

GoogleSheetsModal.displayName = 'GoogleSheetsModal';
