import { AlertCircle, CheckCircle2, FileVideo, Link2, ShieldAlert, X } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { parseHostingProvider } from '../shared/moderation';
import type { AppCategory, VideoCategory } from '../shared/types';

interface SubmitModalProps {
  isOpen: boolean;
  initialTab: 'video' | 'app';
  onClose: () => void;
  onSubmitted: () => Promise<void>;
}

const VIDEO_CATEGORIES: VideoCategory[] = [
  'Tutorials',
  'Design',
  'Engineering',
  'Nature',
  'Audio',
  'Community',
];

const APP_CATEGORIES: AppCategory[] = ['Apps', 'Games', 'Tools', 'Open Source'];

const SAMPLE_CLIPS = [
  { label: 'Studio Courtyard Loop (MP4)', url: '/media/blender_courtyard.mp4', duration: '00:06' },
  { label: 'Modular Synth Bench (MP4)', url: '/media/modular_synth.mp4', duration: '00:06' },
  { label: 'Robotics Lab Test (MP4)', url: '/media/open_robotics.mp4', duration: '00:06' },
];

export function SubmitModal({
  isOpen,
  initialTab,
  onClose,
  onSubmitted,
}: SubmitModalProps) {
  const [tab, setTab] = useState<'video' | 'app'>(initialTab);
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Video form state
  const [videoTitle, setVideoTitle] = useState('');
  const [videoCreator, setVideoCreator] = useState('');
  const [videoCategory, setVideoCategory] = useState<VideoCategory>('Tutorials');
  const [videoDescription, setVideoDescription] = useState('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [selectedSampleUrl, setSelectedSampleUrl] = useState(SAMPLE_CLIPS[0].url);

  // App form state
  const [appName, setAppName] = useState('');
  const [appDeveloper, setAppDeveloper] = useState('');
  const [appCategory, setAppCategory] = useState<AppCategory>('Apps');
  const [appPlatform, setAppPlatform] = useState('Cross-Platform');
  const [appVersion, setAppVersion] = useState('v1.0.0');
  const [appFileSize, setAppFileSize] = useState('24.0 MB');
  const [appUrl, setAppUrl] = useState('');
  const [appExtractCode, setAppExtractCode] = useState('');
  const [appSha256, setAppSha256] = useState('');
  const [appSummary, setAppSummary] = useState('');

  useEffect(() => {
    setTab(initialTab);
    setErrorMsg(null);
    setSuccessMsg(null);
  }, [initialTab, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const hostPreview = useMemo(() => {
    if (!appUrl.trim()) return null;
    return parseHostingProvider(appUrl);
  }, [appUrl]);

  if (!isOpen) return null;

  const resetForms = () => {
    setVideoTitle('');
    setVideoCreator('');
    setVideoDescription('');
    setVideoFile(null);
    setAppName('');
    setAppDeveloper('');
    setAppUrl('');
    setAppExtractCode('');
    setAppSha256('');
    setAppSummary('');
    setPolicyAccepted(false);
  };

  const handleVideoSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!policyAccepted) {
      setErrorMsg('You must confirm compliance with Linkflix Safety Guidelines before publishing.');
      return;
    }

    setSubmitting(true);
    try {
      let videoUrl = selectedSampleUrl;
      let fileName = 'sample.mp4';

      if (videoFile) {
        const uploadRes = await fetch('/api/videos/upload-file', {
          method: 'POST',
          headers: {
            'Content-Type': videoFile.type || 'application/octet-stream',
            'x-file-name': videoFile.name,
          },
          body: videoFile,
        });
        const uploadText = await uploadRes.text();
        let uploadData: { videoUrl?: string; error?: string } = {};
        try {
          uploadData = JSON.parse(uploadText) as { videoUrl?: string; error?: string };
        } catch {
          uploadData = { error: uploadText || 'Video file upload failed.' };
        }
        if (!uploadRes.ok || !uploadData.videoUrl) {
          setErrorMsg(uploadData.error || 'Video file upload failed.');
          setSubmitting(false);
          return;
        }
        videoUrl = uploadData.videoUrl;
        fileName = videoFile.name;
      }

      const res = await fetch('/api/videos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: videoTitle,
          creator: videoCreator || 'Community Creator',
          category: videoCategory,
          description: videoDescription,
          duration: '01:24',
          videoUrl,
          fileName,
        }),
      });

      const rawText = await res.text();
      let data: {
        error?: string;
        moderation?: { engine?: string; summary?: string };
      } = {};
      try {
        data = JSON.parse(rawText) as typeof data;
      } catch {
        data = { error: rawText || 'Unexpected server response.' };
      }

      if (!res.ok) {
        setErrorMsg(data.error || 'Submission blocked by automated moderation.');
        await onSubmitted();
        return;
      }

      await onSubmitted();
      setSuccessMsg(
        `Published to Video Hub (${data.moderation?.engine || 'Automated Safety Check'}).`
      );
      resetForms();
      window.setTimeout(() => {
        onClose();
      }, 900);
    } catch {
      setErrorMsg('Network error while contacting moderation server.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAppSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!policyAccepted) {
      setErrorMsg('You must confirm compliance with Linkflix Safety Guidelines before publishing.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/apps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: appName,
          developer: appDeveloper || 'Community Publisher',
          category: appCategory,
          platform: appPlatform,
          version: appVersion,
          fileSize: appFileSize,
          externalUrl: appUrl,
          extractCode: appExtractCode,
          sha256: appSha256,
          summary: appSummary,
          description: appSummary,
        }),
      });

      const rawText = await res.text();
      let data: {
        error?: string;
        moderation?: { engine?: string; summary?: string };
      } = {};
      try {
        data = JSON.parse(rawText) as typeof data;
      } catch {
        data = { error: rawText || 'Unexpected server response.' };
      }

      if (!res.ok) {
        setErrorMsg(data.error || 'App link rejected by automated safety moderation.');
        await onSubmitted();
        return;
      }

      await onSubmitted();
      setSuccessMsg(
        `Listed in App Store (${data.moderation?.engine || 'Automated Safety Check'}).`
      );
      resetForms();
      window.setTimeout(() => {
        onClose();
      }, 900);
    } catch {
      setErrorMsg('Network error while contacting moderation server.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="submit-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 overflow-y-auto"
    >
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden my-auto">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="submit-modal-title" className="font-display text-lg font-bold text-slate-900">
              Publish to Linkflix
            </h2>
            <p className="text-xs text-slate-600">
              Every video and external link is screened automatically before publication.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close submission modal"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-6 pt-4">
          <div className="inline-flex rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setTab('video');
                setErrorMsg(null);
                setSuccessMsg(null);
              }}
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                tab === 'video'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileVideo className="h-4 w-4" aria-hidden="true" />
              <span>Upload Video</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('app');
                setErrorMsg(null);
                setSuccessMsg(null);
              }}
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                tab === 'app'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Link2 className="h-4 w-4" aria-hidden="true" />
              <span>Post App Link</span>
            </button>
          </div>
        </div>

        <div className="p-6 space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900"
            >
              <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
            >
              <CheckCircle2
                className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>{successMsg}</span>
            </div>
          )}

          {tab === 'video' ? (
            <form onSubmit={handleVideoSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="video-title"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Video Title
                  </label>
                  <input
                    id="video-title"
                    type="text"
                    required
                    value={videoTitle}
                    onChange={(e) => setVideoTitle(e.target.value)}
                    placeholder="e.g. Open Hardware Acoustic Test"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-rose-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="video-creator"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Creator Name
                  </label>
                  <input
                    id="video-creator"
                    type="text"
                    required
                    value={videoCreator}
                    onChange={(e) => setVideoCreator(e.target.value)}
                    placeholder="e.g. Studio Nord"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-rose-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="video-category"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Category
                  </label>
                  <select
                    id="video-category"
                    value={videoCategory}
                    onChange={(e) => setVideoCategory(e.target.value as VideoCategory)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-rose-600 focus:outline-none"
                  >
                    {VIDEO_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="video-file-upload"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Upload Video File (MP4/WebM)
                  </label>
                  <input
                    id="video-file-upload"
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime,video/ogg"
                    onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
                    className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-md file:border file:border-slate-300 file:bg-slate-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-800 hover:file:bg-slate-100"
                  />
                </div>
              </div>

              {!videoFile && (
                <div>
                  <label
                    htmlFor="sample-stream"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Or Use a Local Studio Clip
                  </label>
                  <select
                    id="sample-stream"
                    value={selectedSampleUrl}
                    onChange={(e) => setSelectedSampleUrl(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-rose-600 focus:outline-none"
                  >
                    {SAMPLE_CLIPS.map((clip) => (
                      <option key={clip.url} value={clip.url}>
                        {clip.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label
                  htmlFor="video-description"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Description
                </label>
                <textarea
                  id="video-description"
                  required
                  rows={3}
                  value={videoDescription}
                  onChange={(e) => setVideoDescription(e.target.value)}
                  placeholder="Describe what viewers will see and verify originality or license."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-rose-600 focus:outline-none"
                />
              </div>

              <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={policyAccepted}
                  onChange={(e) => setPolicyAccepted(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-600"
                />
                <span>
                  I confirm this video contains no illegal, explicit, violent, copyright-infringing,
                  or malicious material.
                </span>
              </label>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-rose-600 px-5 py-2 text-sm font-semibold text-white hover:bg-rose-700 transition-colors disabled:opacity-60"
                >
                  {submitting ? 'Running Safety Audit...' : 'Publish Video'}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleAppSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="app-name"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    App or Tool Name
                  </label>
                  <input
                    id="app-name"
                    type="text"
                    required
                    value={appName}
                    onChange={(e) => setAppName(e.target.value)}
                    placeholder="e.g. OpenRaster Brush Kit"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-rose-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="app-developer"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Publisher / Developer
                  </label>
                  <input
                    id="app-developer"
                    type="text"
                    required
                    value={appDeveloper}
                    onChange={(e) => setAppDeveloper(e.target.value)}
                    placeholder="e.g. Creative Commons Guild"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-rose-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="app-url"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  External Mirror URL (Terabox, GitHub Releases, IPFS, HTTPS)
                </label>
                <input
                  id="app-url"
                  type="url"
                  required
                  value={appUrl}
                  onChange={(e) => setAppUrl(e.target.value)}
                  placeholder="https://terabox.com/s/1ExampleShareId"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-rose-600 focus:outline-none"
                />
                {hostPreview && (
                  <p
                    className={`mt-1.5 text-xs ${
                      hostPreview.valid ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {hostPreview.valid
                      ? `Detected host: ${hostPreview.hostProvider}${
                          hostPreview.teraboxShareId
                            ? ` (Share ID: ${hostPreview.teraboxShareId})`
                            : ''
                        }`
                      : hostPreview.reason}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label
                    htmlFor="app-category"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Category
                  </label>
                  <select
                    id="app-category"
                    value={appCategory}
                    onChange={(e) => setAppCategory(e.target.value as AppCategory)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-rose-600 focus:outline-none"
                  >
                    {APP_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="app-platform"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Platform
                  </label>
                  <input
                    id="app-platform"
                    type="text"
                    required
                    value={appPlatform}
                    onChange={(e) => setAppPlatform(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm text-slate-900 focus:border-rose-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="app-version"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Version
                  </label>
                  <input
                    id="app-version"
                    type="text"
                    required
                    value={appVersion}
                    onChange={(e) => setAppVersion(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-sm text-slate-900 focus:border-rose-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="app-size"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Package Size
                  </label>
                  <input
                    id="app-size"
                    type="text"
                    required
                    value={appFileSize}
                    onChange={(e) => setAppFileSize(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-sm text-slate-900 focus:border-rose-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="app-extract-code"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Terabox Extract Code (optional)
                  </label>
                  <input
                    id="app-extract-code"
                    type="text"
                    value={appExtractCode}
                    onChange={(e) => setAppExtractCode(e.target.value)}
                    placeholder="e.g. a7b2"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-rose-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="app-sha256"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    SHA-256 Checksum (optional)
                  </label>
                  <input
                    id="app-sha256"
                    type="text"
                    value={appSha256}
                    onChange={(e) => setAppSha256(e.target.value)}
                    placeholder="64-character hex digest"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-rose-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="app-summary"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Description & License Verification
                </label>
                <textarea
                  id="app-summary"
                  required
                  rows={2}
                  value={appSummary}
                  onChange={(e) => setAppSummary(e.target.value)}
                  placeholder="Explain what this app or archive provides and confirm legitimate distribution rights."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-rose-600 focus:outline-none"
                />
              </div>

              <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={policyAccepted}
                  onChange={(e) => setPolicyAccepted(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-600"
                />
                <span>
                  <ShieldAlert className="inline h-3.5 w-3.5 text-rose-600 mr-1" aria-hidden="true" />
                  I confirm this link does not distribute malware, cracked/pirated software,
                  copyright-infringing files, or prohibited material.
                </span>
              </label>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-rose-600 px-5 py-2 text-sm font-semibold text-white hover:bg-rose-700 transition-colors disabled:opacity-60"
                >
                  {submitting ? 'Scanning & Verifying...' : 'Submit App Link'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
