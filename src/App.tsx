import { Film, FolderArchive, Plus, Search, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppCard } from './components/AppCard';
import { AppDetailModal } from './components/AppDetailModal';
import { ReportModal, type ReportTarget } from './components/ReportModal';
import { SafetyCenter } from './components/SafetyCenter';
import { SubmitModal } from './components/SubmitModal';
import { VideoCard } from './components/VideoCard';
import { VideoPlayerModal } from './components/VideoPlayerModal';
import type {
  AppCategory,
  AppListing,
  CatalogPayload,
  HostProvider,
  VideoCategory,
  VideoItem,
} from './shared/types';

type ActiveSection = 'videos' | 'apps' | 'safety';

const VIDEO_FILTERS: ('All' | VideoCategory)[] = [
  'All',
  'Design',
  'Audio',
  'Engineering',
  'Nature',
  'Tutorials',
  'Community',
];

const APP_FILTERS: ('All' | AppCategory)[] = ['All', 'Apps', 'Games', 'Tools', 'Open Source'];
const HOST_FILTERS: ('All Hosts' | HostProvider)[] = [
  'All Hosts',
  'Terabox',
  'GitHub Releases',
  'IPFS',
  'SourceForge',
  'Direct Mirror',
];

export default function App() {
  const [section, setSection] = useState<ActiveSection>(() => {
    const params = new URLSearchParams(window.location.search);
    const s = params.get('section');
    if (s === 'apps' || s === 'safety' || s === 'videos') return s;
    return 'videos';
  });

  const [catalog, setCatalog] = useState<CatalogPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Video Hub filters & player state
  const [videoCategory, setVideoCategory] = useState<'All' | VideoCategory>('All');
  const [activeVideoId, setActiveVideoId] = useState<string | null>(() => {
    return new URLSearchParams(window.location.search).get('video');
  });

  // App Store filters & detail state
  const [appCategory, setAppCategory] = useState<'All' | AppCategory>('All');
  const [hostFilter, setHostFilter] = useState<'All Hosts' | HostProvider>('All Hosts');
  const [activeAppId, setActiveAppId] = useState<string | null>(() => {
    return new URLSearchParams(window.location.search).get('app');
  });

  // Modals & toast
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [submitTab, setSubmitTab] = useState<'video' | 'app'>('video');
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [shareToast, setShareToast] = useState<string | null>(null);

  const fetchCatalog = useCallback(async () => {
    try {
      const res = await fetch('/api/catalog');
      if (!res.ok) {
        throw new Error('Failed to load Linkflix catalog.');
      }
      const data = (await res.json()) as CatalogPayload;
      setCatalog(data);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Network error loading catalog.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchCatalog();
  }, [fetchCatalog]);

  const switchSection = (next: ActiveSection) => {
    setSection(next);
    const url = new URL(window.location.href);
    url.searchParams.set('section', next);
    url.searchParams.delete('video');
    url.searchParams.delete('app');
    window.history.replaceState({}, '', url.toString());
  };

  const visibleVideos = useMemo(() => {
    if (!catalog) return [];
    const q = searchQuery.trim().toLowerCase();
    return catalog.videos.filter((v) => {
      if (v.moderationStatus === 'quarantined') return false;
      if (videoCategory !== 'All' && v.category !== videoCategory) return false;
      if (!q) return true;
      return (
        v.title.toLowerCase().includes(q) ||
        v.creator.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q)
      );
    });
  }, [catalog, searchQuery, videoCategory]);

  const visibleApps = useMemo(() => {
    if (!catalog) return [];
    const q = searchQuery.trim().toLowerCase();
    return catalog.apps.filter((a) => {
      if (a.moderationStatus === 'quarantined') return false;
      if (appCategory !== 'All' && a.category !== appCategory) return false;
      if (hostFilter !== 'All Hosts' && a.hostProvider !== hostFilter) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.developer.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.hostProvider.toLowerCase().includes(q)
      );
    });
  }, [catalog, searchQuery, appCategory, hostFilter]);

  const activeVideo = useMemo(() => {
    if (!catalog || !activeVideoId) return null;
    return (
      catalog.videos.find(
        (v) => v.id === activeVideoId && v.moderationStatus !== 'quarantined'
      ) || null
    );
  }, [catalog, activeVideoId]);

  const activeApp = useMemo(() => {
    if (!catalog || !activeAppId) return null;
    return (
      catalog.apps.find((a) => a.id === activeAppId && a.moderationStatus !== 'quarantined') ||
      null
    );
  }, [catalog, activeAppId]);

  const approvedCount = useMemo(() => {
    if (!catalog) return 0;
    const vCount = catalog.videos.filter((v) => v.moderationStatus !== 'quarantined').length;
    const aCount = catalog.apps.filter((a) => a.moderationStatus !== 'quarantined').length;
    return vCount + aCount;
  }, [catalog]);

  const quarantinedCount = useMemo(() => {
    if (!catalog) return 0;
    const vCount = catalog.videos.filter((v) => v.moderationStatus === 'quarantined').length;
    const aCount = catalog.apps.filter((a) => a.moderationStatus === 'quarantined').length;
    return vCount + aCount;
  }, [catalog]);

  const openVideoPlayer = async (video: VideoItem) => {
    setActiveVideoId(video.id);
    const url = new URL(window.location.href);
    url.searchParams.set('section', 'videos');
    url.searchParams.set('video', video.id);
    window.history.replaceState({}, '', url.toString());

    try {
      await fetch(`/api/videos/${encodeURIComponent(video.id)}/view`, { method: 'POST' });
      await fetchCatalog();
    } catch {
      // Non-blocking view increment
    }
  };

  const closeVideoPlayer = () => {
    setActiveVideoId(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('video');
    window.history.replaceState({}, '', url.toString());
  };

  const handleShareVideo = async (video: VideoItem) => {
    const shareUrl = `${window.location.origin}/?section=videos&video=${encodeURIComponent(video.id)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // Clipboard fallback
    }
    setShareToast(`Copied share link for "${video.title}"`);
    window.setTimeout(() => setShareToast(null), 2600);
  };

  const handleLikeVideo = async (videoId: string) => {
    await fetch(`/api/videos/${encodeURIComponent(videoId)}/like`, { method: 'POST' });
    await fetchCatalog();
  };

  const handleInspectApp = (app: AppListing) => {
    setActiveAppId(app.id);
    const url = new URL(window.location.href);
    url.searchParams.set('section', 'apps');
    url.searchParams.set('app', app.id);
    window.history.replaceState({}, '', url.toString());
  };

  const closeAppDetail = () => {
    setActiveAppId(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('app');
    window.history.replaceState({}, '', url.toString());
  };

  const handleDownloadAccessed = async (appId: string) => {
    try {
      await fetch(`/api/apps/${encodeURIComponent(appId)}/download`, { method: 'POST' });
      await fetchCatalog();
    } catch {
      // Non-blocking counter
    }
  };

  const handleResolveReport = async (reportId: string, decision: 'quarantine' | 'restore') => {
    await fetch(`/api/moderation/reports/${encodeURIComponent(reportId)}/resolve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision }),
    });
    await fetchCatalog();
  };

  const openSubmitFlow = (preferredTab?: 'video' | 'app') => {
    setSubmitTab(preferredTab || (section === 'apps' ? 'app' : 'video'));
    setSubmitModalOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 sm:gap-8 px-3 sm:px-6 py-3">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="/?section=videos"
            onClick={(e) => {
              e.preventDefault();
              switchSection('videos');
            }}
            className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 rounded"
          >
            Linkflix
          </a>

          {/* Zone 2: Single-line navigation links */}
          <nav aria-label="Primary" className="flex items-center gap-3 sm:gap-7">
            <button
              type="button"
              onClick={() => switchSection('videos')}
              aria-current={section === 'videos' ? 'page' : undefined}
              className={`py-1 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                section === 'videos'
                  ? 'border-rose-600 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="sm:hidden">Videos</span>
              <span className="hidden sm:inline">Video Hub</span>
            </button>
            <button
              type="button"
              onClick={() => switchSection('apps')}
              aria-current={section === 'apps' ? 'page' : undefined}
              className={`py-1 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                section === 'apps'
                  ? 'border-rose-600 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="sm:hidden">Apps</span>
              <span className="hidden sm:inline">App Store</span>
            </button>
            <button
              type="button"
              onClick={() => switchSection('safety')}
              aria-current={section === 'safety' ? 'page' : undefined}
              className={`py-1 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                section === 'safety'
                  ? 'border-rose-600 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="sm:hidden">Safety</span>
              <span className="hidden sm:inline">Safety Center</span>
            </button>
          </nav>

          {/* Zone 3: 1 Primary CTA */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => openSubmitFlow()}
              className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-white hover:bg-rose-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Submit Content</span>
              <span className="sm:hidden">Submit</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 py-8 space-y-8">
        {section !== 'safety' && (
          <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-slate-200">
            <div className="max-w-2xl space-y-2">
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
                {section === 'videos'
                  ? 'Community Video Hub'
                  : 'Decentralized Community App Store'}
              </h1>
              <p className="text-sm sm:text-base text-slate-600">
                {section === 'videos'
                  ? 'Stream, upload, and share creator tutorials, studio demos, and field recordings under automated safety moderation.'
                  : 'Browse community apps, games, and developer utilities hosted across Terabox, GitHub Releases, IPFS, and verified HTTPS mirrors.'}
              </p>
            </div>

            <div className="w-full lg:w-80 shrink-0">
              <label htmlFor="catalog-search" className="sr-only">
                Search {section === 'videos' ? 'videos' : 'apps'}
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="catalog-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    section === 'videos'
                      ? 'Search videos or creators...'
                      : 'Search apps, games, or Terabox...'
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-600 focus:outline-none"
                />
              </div>
            </div>
          </section>
        )}

        {shareToast && (
          <div
            role="status"
            className="rounded-lg border border-slate-200 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-sm"
          >
            {shareToast}
          </div>
        )}

        {loadError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-300 bg-rose-50 p-5 text-sm text-rose-900"
          >
            {loadError}
          </div>
        )}

        {loading && !catalog ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-72 rounded-xl border border-slate-200 bg-white animate-pulse"
              />
            ))}
          </div>
        ) : section === 'videos' ? (
          <section aria-label="Video Hub Directory" className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {VIDEO_FILTERS.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setVideoCategory(cat)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      videoCategory === cat
                        ? 'bg-slate-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {visibleVideos.length} videos
              </span>
            </div>

            {visibleVideos.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-12 text-center space-y-3">
                <Film className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
                <p className="font-display text-base font-semibold text-slate-900">
                  No matching videos found
                </p>
                <p className="text-sm text-slate-600">
                  Try clearing your search filter or upload a compliant video to this category.
                </p>
                <button
                  type="button"
                  onClick={() => openSubmitFlow('video')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 transition-colors"
                >
                  Upload Video
                </button>
              </div>
            ) : (
              <div
                data-testid="video-grid"
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
              >
                {visibleVideos.map((video) => (
                  <VideoCard
                    key={video.id}
                    video={video}
                    onPlay={openVideoPlayer}
                    onShare={handleShareVideo}
                    onReport={(v) =>
                      setReportTarget({
                        targetType: 'video',
                        targetId: v.id,
                        targetTitle: v.title,
                      })
                    }
                  />
                ))}
              </div>
            )}
          </section>
        ) : section === 'apps' ? (
          <section aria-label="Community App Store Directory" className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {APP_FILTERS.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setAppCategory(cat)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      appCategory === cat
                        ? 'bg-slate-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {HOST_FILTERS.map((host) => (
                  <button
                    key={host}
                    type="button"
                    onClick={() => setHostFilter(host)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      hostFilter === host
                        ? 'bg-rose-600 text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {host}
                  </button>
                ))}
              </div>
            </div>

            {visibleApps.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-12 text-center space-y-3">
                <FolderArchive className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
                <p className="font-display text-base font-semibold text-slate-900">
                  No matching community apps found
                </p>
                <p className="text-sm text-slate-600">
                  Adjust your host or category filters, or submit a verified external link.
                </p>
                <button
                  type="button"
                  onClick={() => openSubmitFlow('app')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 transition-colors"
                >
                  Post App Link
                </button>
              </div>
            ) : (
              <div
                data-testid="app-grid"
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
              >
                {visibleApps.map((appItem) => (
                  <AppCard
                    key={appItem.id}
                    app={appItem}
                    onInspect={handleInspectApp}
                    onReport={(a) =>
                      setReportTarget({
                        targetType: 'app',
                        targetId: a.id,
                        targetTitle: a.name,
                      })
                    }
                  />
                ))}
              </div>
            )}
          </section>
        ) : (
          <SafetyCenter
            approvedCount={approvedCount}
            quarantinedCount={quarantinedCount}
            reports={catalog?.reports || []}
            logs={catalog?.moderationLogs || []}
            onResolveReport={handleResolveReport}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-5">
        <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-3 px-4 sm:px-6 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            <span>
              Linkflix enforces strict safety guidelines against illegal, explicit, violent,
              copyright-infringing, and malicious content.
            </span>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => switchSection('safety')}
              className="font-medium text-slate-700 hover:text-rose-600 transition-colors"
            >
              Safety Policy & Reports
            </button>
            <button
              type="button"
              onClick={() => openSubmitFlow()}
              className="font-medium text-slate-700 hover:text-rose-600 transition-colors"
            >
              Submit Content
            </button>
          </div>
        </div>
      </footer>

      <VideoPlayerModal
        video={activeVideo}
        onClose={closeVideoPlayer}
        onLike={handleLikeVideo}
        onReport={(v) =>
          setReportTarget({
            targetType: 'video',
            targetId: v.id,
            targetTitle: v.title,
          })
        }
      />

      <AppDetailModal
        app={activeApp}
        onClose={closeAppDetail}
        onDownloadAccessed={handleDownloadAccessed}
        onReport={(a) =>
          setReportTarget({
            targetType: 'app',
            targetId: a.id,
            targetTitle: a.name,
          })
        }
      />

      <SubmitModal
        isOpen={submitModalOpen}
        initialTab={submitTab}
        onClose={() => setSubmitModalOpen(false)}
        onSubmitted={fetchCatalog}
      />

      <ReportModal
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onReported={fetchCatalog}
      />
    </div>
  );
}
