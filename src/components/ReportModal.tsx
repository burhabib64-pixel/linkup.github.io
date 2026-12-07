import { CheckCircle2, Flag, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { ViolationCategory } from '../shared/types';

export interface ReportTarget {
  targetType: 'video' | 'app';
  targetId: string;
  targetTitle: string;
}

interface ReportModalProps {
  target: ReportTarget | null;
  onClose: () => void;
  onReported: () => Promise<void>;
}

const VIOLATION_OPTIONS: { value: ViolationCategory; label: string; hint: string }[] = [
  {
    value: 'malware',
    label: 'Malicious Software or Phishing',
    hint: 'Trojans, keyloggers, deceptive executables, or credential theft (auto-quarantined).',
  },
  {
    value: 'copyright',
    label: 'Copyright Infringement or Piracy',
    hint: 'Cracked apps, keygens, warez, or unauthorized movie/media redistribution.',
  },
  {
    value: 'illegal',
    label: 'Illegal Content or Contraband',
    hint: 'Unlawful goods, exploitation, fraud, or prohibited blueprints (auto-quarantined).',
  },
  {
    value: 'explicit',
    label: 'Explicit or Adult Content',
    hint: 'NSFW, sexually explicit videos, or adult-only links (auto-quarantined).',
  },
  {
    value: 'violence',
    label: 'Extreme Violence or Self-Harm',
    hint: 'Graphic violence, dangerous instructions, or harmful content (auto-quarantined).',
  },
  {
    value: 'misleading',
    label: 'Misleading Metadata or Broken Link',
    hint: 'Dead mirror, wrong version, or spam description.',
  },
];

export function ReportModal({ target, onClose, onReported }: ReportModalProps) {
  const [category, setCategory] = useState<ViolationCategory>('malware');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resultMessage, setResultMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setCategory('malware');
    setDetails('');
    setResultMessage(null);
    setErrorMsg(null);
  }, [target?.targetId]);

  useEffect(() => {
    if (!target) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [target, onClose]);

  if (!target) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetType: target.targetType,
          targetId: target.targetId,
          category,
          details,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        report?: { automatedAction?: string };
      };
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not submit safety report.');
        return;
      }

      await onReported();
      setResultMessage(
        data.report?.automatedAction || 'Report submitted to Linkflix Safety Center.'
      );
    } catch {
      setErrorMsg('Network error submitting report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 overflow-y-auto"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden my-auto">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <h2 id="report-modal-title" className="font-display text-lg font-bold text-slate-900">
              Report Safety Violation
            </h2>
            <p className="truncate text-xs text-slate-600">{target.targetTitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6">
          {resultMessage ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                <CheckCircle2
                  className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold">Report Recorded</p>
                  <p className="mt-1 text-xs text-emerald-800">{resultMessage}</p>
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {errorMsg && (
                <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700">
                  {errorMsg}
                </p>
              )}

              <fieldset className="space-y-2">
                <legend className="text-xs font-semibold text-slate-700 mb-1">
                  Select Policy Violation
                </legend>
                {VIOLATION_OPTIONS.map((opt) => (
                  <label
                    key={opt.value}
                    className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer transition-colors ${
                      category === opt.value
                        ? 'border-rose-600 bg-rose-50/40'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="violation-category"
                      value={opt.value}
                      checked={category === opt.value}
                      onChange={() => setCategory(opt.value)}
                      className="mt-0.5 h-4 w-4 text-rose-600 focus:ring-rose-600"
                    />
                    <div className="text-xs">
                      <span className="block font-semibold text-slate-900">{opt.label}</span>
                      <span className="block text-slate-600 mt-0.5">{opt.hint}</span>
                    </div>
                  </label>
                ))}
              </fieldset>

              <div>
                <label
                  htmlFor="report-details"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Additional Context (optional)
                </label>
                <textarea
                  id="report-details"
                  rows={2}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Describe the timestamp, suspicious file, or copyright holder details."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-rose-600 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-1">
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
                  className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 transition-colors disabled:opacity-60"
                >
                  <Flag className="h-4 w-4" aria-hidden="true" />
                  <span>{submitting ? 'Submitting...' : 'Submit Report'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
