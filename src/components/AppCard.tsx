import { ArrowUpRight, Flag, FolderArchive, Terminal } from 'lucide-react';
import { useState } from 'react';
import { formatCompactNumber } from '../shared/moderation';
import type { AppListing } from '../shared/types';

interface AppCardProps {
  app: AppListing;
  onInspect: (app: AppListing) => void;
  onReport: (app: AppListing) => void;
}

export function AppCard({ app, onInspect, onReport }: AppCardProps) {
  const isTerabox = app.hostProvider === 'Terabox';
  const isUnderReview = app.moderationStatus === 'under_review';
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <article className="flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden transition-colors duration-150 hover:border-slate-300">
      {app.bannerUrl && !imgFailed ? (
        <button
          type="button"
          onClick={() => onInspect(app)}
          aria-label={`Inspect ${app.name}`}
          className="aspect-[16/9] w-full overflow-hidden bg-slate-100 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 focus-visible:ring-inset"
        >
          <img
            src={app.bannerUrl}
            alt={app.name}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-200 hover:scale-[1.02]"
          />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onInspect(app)}
          aria-label={`Inspect ${app.name}`}
          className="relative flex aspect-[16/9] w-full flex-col justify-between bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-5 text-left text-white transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 focus-visible:ring-inset"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs text-slate-300">{app.hostProvider}</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white">
              {isTerabox ? (
                <FolderArchive className="h-4 w-4 text-rose-400" aria-hidden="true" />
              ) : (
                <Terminal className="h-4 w-4 text-slate-200" aria-hidden="true" />
              )}
            </span>
          </div>
          <div>
            <p className="font-display text-base font-semibold leading-snug text-white line-clamp-1">
              {app.name}
            </p>
            <p className="mt-1 font-mono text-xs text-slate-300 tabular-nums">
              {app.version} · {app.fileSize}
            </p>
          </div>
        </button>
      )}

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex items-start justify-between gap-2">
            <button
              type="button"
              onClick={() => onInspect(app)}
              className="text-left font-display text-base font-bold text-slate-900 hover:text-rose-600 transition-colors focus-visible:outline-none focus-visible:underline"
            >
              {app.name}
            </button>
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
            <span className="font-medium text-slate-800">{app.hostProvider}</span>
            <span aria-hidden="true">·</span>
            <span>{app.category}</span>
            <span aria-hidden="true">·</span>
            <span>{app.platform}</span>
          </div>

          <p className="mt-2.5 text-sm leading-relaxed text-slate-600 line-clamp-2">
            {app.summary}
          </p>

          {app.teraboxShareId && (
            <p className="mt-2.5 font-mono text-xs text-slate-500 truncate">
              Share ID: {app.teraboxShareId}
              {app.extractCode ? ` · Code: ${app.extractCode}` : ''}
            </p>
          )}

          {isUnderReview && (
            <p className="mt-2 text-xs font-medium text-amber-700">
              Under safety review ({app.reportCount} report)
            </p>
          )}
        </div>

        <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between gap-3">
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {formatCompactNumber(app.downloads)} accesses
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onReport(app)}
              aria-label={`Report "${app.name}"`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors"
            >
              <Flag className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onInspect(app)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-600 transition-colors whitespace-nowrap shrink-0"
            >
              <span>Inspect Link</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
