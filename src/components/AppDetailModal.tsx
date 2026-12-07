import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  Flag,
  FolderArchive,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatCompactNumber } from '../shared/moderation';
import type { AppListing } from '../shared/types';

interface AppDetailModalProps {
  app: AppListing | null;
  onClose: () => void;
  onDownloadAccessed: (appId: string) => Promise<void>;
  onReport: (app: AppListing) => void;
}

export function AppDetailModal({
  app,
  onClose,
  onDownloadAccessed,
  onReport,
}: AppDetailModalProps) {
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    setCopiedCode(false);
  }, [app?.id]);

  useEffect(() => {
    if (!app) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [app, onClose]);

  if (!app) return null;

  const handleCopyCode = async () => {
    if (!app.extractCode) return;
    try {
      await navigator.clipboard.writeText(app.extractCode);
    } catch {
      // Ignore clipboard permission errors
    }
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="app-detail-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 overflow-y-auto"
    >
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden my-auto">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <h2 id="app-detail-title" className="font-display text-xl font-bold text-slate-900">
              {app.name}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              {app.developer} · {app.category} · {app.version} · {app.platform}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close app details"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <p className="text-sm leading-relaxed text-slate-700">{app.description}</p>

          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-y border-slate-200 py-4 text-xs">
            <div>
              <dt className="text-slate-500">Host Provider</dt>
              <dd className="mt-1 font-semibold text-slate-900">{app.hostProvider}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Package Size</dt>
              <dd className="mt-1 font-mono font-medium text-slate-900 tabular-nums">
                {app.fileSize}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Version</dt>
              <dd className="mt-1 font-mono font-medium text-slate-900">{app.version}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Total Accesses</dt>
              <dd className="mt-1 font-mono font-medium text-slate-900 tabular-nums">
                {formatCompactNumber(app.downloads)}
              </dd>
            </div>
          </dl>

          {app.hostProvider === 'Terabox' && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <FolderArchive className="h-4 w-4 text-rose-600" aria-hidden="true" />
                <span>Terabox Mirror Integration</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-700">
                <span className="font-mono">Share ID: {app.teraboxShareId}</span>
                {app.extractCode && (
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 font-mono text-xs font-medium text-slate-800 hover:bg-slate-100 transition-colors"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                        <span>Code Copied ({app.extractCode})</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                        <span>Extract Code: {app.extractCode}</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          )}

          {app.sha256 && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-slate-500">SHA-256 Verification Checksum</p>
              <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700 break-all">
                {app.sha256}
              </p>
            </div>
          )}

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>
                {app.moderationEngine}: {app.moderationSummary}
              </span>
            </div>
            <div className="flex items-start gap-2 text-slate-600">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                External mirror notice: Linkflix screens all metadata and URLs automatically, but
                files are hosted externally on {app.hostProvider}. Verify checksums locally before
                running installers.
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => onReport(app)}
              className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100 transition-colors whitespace-nowrap shrink-0"
            >
              <Flag className="h-4 w-4" aria-hidden="true" />
              <span>Report Link</span>
            </button>

            <a
              href={app.externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                void onDownloadAccessed(app.id);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 transition-colors whitespace-nowrap shrink-0"
            >
              <span>Open {app.hostProvider} Mirror</span>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
