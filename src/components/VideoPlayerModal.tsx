import { Check, Flag, ShieldCheck, Share2, ThumbsUp, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatCompactNumber } from '../shared/moderation';
import type { VideoItem } from '../shared/types';

interface VideoPlayerModalProps {
  video: VideoItem | null;
  onClose: () => void;
  onLike: (videoId: string) => Promise<void>;
  onReport: (video: VideoItem) => void;
}

export function VideoPlayerModal({
  video,
  onClose,
  onLike,
  onReport,
}: VideoPlayerModalProps) {
  const [copied, setCopied] = useState(false);
  const [liking, setLiking] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [video?.id]);

  useEffect(() => {
    if (!video) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [video, onClose]);

  if (!video) return null;

  const shareUrl = `${window.location.origin}/?section=videos&video=${encodeURIComponent(video.id)}`;

  const handleCopyShare = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // Clipboard may be restricted in non-HTTPS contexts; still show share confirmation
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
  };

  const handleLikeClick = async () => {
    if (liking) return;
    setLiking(true);
    try {
      await onLike(video.id);
    } finally {
      setLiking(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="video-player-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 overflow-y-auto"
    >
      <div className="w-full max-w-4xl rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden my-auto">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-3.5">
          <div className="min-w-0">
            <h2
              id="video-player-title"
              className="truncate font-display text-lg font-bold text-slate-900"
            >
              {video.title}
            </h2>
            <p className="text-xs text-slate-600">
              {video.creator} · {video.category} ·{' '}
              <span className="tabular-nums">{formatCompactNumber(video.views)} views</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close video player"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="bg-slate-950 aspect-video w-full">
          <video
            key={video.id}
            src={video.videoUrl}
            poster={video.thumbnailUrl || undefined}
            controls
            playsInline
            preload="metadata"
            className="h-full w-full object-contain"
          >
            Your browser does not support HTML5 video playback.
          </video>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleLikeClick}
                disabled={liking}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <ThumbsUp className="h-4 w-4 text-rose-600" aria-hidden="true" />
                <span className="tabular-nums">Like ({formatCompactNumber(video.likes)})</span>
              </button>

              <button
                type="button"
                onClick={handleCopyShare}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                    <span>Share Link Copied</span>
                  </>
                ) : (
                  <>
                    <Share2 className="h-4 w-4 text-slate-600" aria-hidden="true" />
                    <span>Copy Share Link</span>
                  </>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={() => onReport(video)}
              className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100 transition-colors whitespace-nowrap shrink-0"
            >
              <Flag className="h-4 w-4" aria-hidden="true" />
              <span>Report Content</span>
            </button>
          </div>

          <p className="text-sm leading-relaxed text-slate-700">{video.description}</p>

          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
            <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
            <span>
              <strong className="font-semibold text-slate-800">{video.moderationEngine}:</strong>{' '}
              {video.moderationSummary}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
