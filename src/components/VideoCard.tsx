import { Flag, Play, Share2 } from 'lucide-react';
import { useState } from 'react';
import { formatCompactNumber } from '../shared/moderation';
import type { VideoItem } from '../shared/types';

interface VideoCardProps {
  video: VideoItem;
  onPlay: (video: VideoItem) => void;
  onShare: (video: VideoItem) => void;
  onReport: (video: VideoItem) => void;
}

export function VideoCard({ video, onPlay, onShare, onReport }: VideoCardProps) {
  const isUnderReview = video.moderationStatus === 'under_review';
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <article className="group flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden transition-colors duration-150 hover:border-slate-300">
      <button
        type="button"
        onClick={() => onPlay(video)}
        aria-label={`Play video ${video.title}`}
        className="relative aspect-video w-full overflow-hidden bg-slate-900 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 focus-visible:ring-inset"
      >
        {video.thumbnailUrl && !imgFailed ? (
          <img
            src={video.thumbnailUrl}
            alt={video.title}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-5 text-white">
            <span className="text-xs font-medium text-slate-300">{video.category}</span>
            <p className="font-display text-base font-semibold leading-snug text-white line-clamp-2">
              {video.title}
            </p>
          </div>
        )}

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-80" />

        <span className="pointer-events-none absolute bottom-2.5 right-2.5 rounded bg-slate-950/85 px-1.5 py-0.5 font-mono text-xs font-medium text-white tabular-nums">
          {video.duration}
        </span>

        <span className="pointer-events-none absolute left-3 bottom-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-white/95 opacity-0 transition-opacity duration-150 group-hover:opacity-100">
          <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
          Watch
        </span>
      </button>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <button
            type="button"
            onClick={() => onPlay(video)}
            className="text-left font-display text-base font-semibold leading-snug text-slate-900 hover:text-rose-600 transition-colors line-clamp-2 focus-visible:outline-none focus-visible:underline"
          >
            {video.title}
          </button>

          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
            <span className="font-medium text-slate-800">{video.creator}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{formatCompactNumber(video.views)} views</span>
            <span aria-hidden="true">·</span>
            <span>{video.category}</span>
          </div>

          {isUnderReview && (
            <p className="mt-2 text-xs font-medium text-amber-700">
              Under safety review ({video.reportCount} report)
            </p>
          )}
        </div>

        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onPlay(video)}
            className="text-xs font-semibold text-slate-900 hover:text-rose-600 transition-colors whitespace-nowrap shrink-0"
          >
            Open Player
          </button>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onShare(video)}
              aria-label={`Share "${video.title}"`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onReport(video)}
              aria-label={`Report "${video.title}"`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors"
            >
              <Flag className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
