import { CheckCircle2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import type { ModerationLogEntry, ModerationReport } from '../shared/types';

interface SafetyCenterProps {
  approvedCount: number;
  quarantinedCount: number;
  reports: ModerationReport[];
  logs: ModerationLogEntry[];
  onResolveReport: (reportId: string, decision: 'quarantine' | 'restore') => Promise<void>;
}

const POLICY_CHARTER = [
  {
    title: 'Zero Illegal or Exploitative Material',
    body: 'Contraband, fraud, stolen credentials, or unlawful blueprints are blocked before indexing.',
  },
  {
    title: 'No Explicit or Graphic Violence',
    body: 'Adult sexual material, gore, self-harm instruction, and violent extremism are strictly prohibited.',
  },
  {
    title: 'Copyright & Piracy Enforcement',
    body: 'Cracked software, keygens, leaked films, and unauthorized copyrighted mirrors are rejected.',
  },
  {
    title: 'Malware & External Link Screening',
    body: 'Obfuscated shorteners, raw IP payloads, and trojan/stealer links are automatically blocked.',
  },
];

export function SafetyCenter({
  approvedCount,
  quarantinedCount,
  reports,
  logs,
  onResolveReport,
}: SafetyCenterProps) {
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  const handleDecision = async (reportId: string, decision: 'quarantine' | 'restore') => {
    setResolvingId(reportId);
    try {
      await onResolveReport(reportId, decision);
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <div className="space-y-10">
      <section aria-labelledby="safety-overview-heading" className="space-y-5">
        <div>
          <h2 id="safety-overview-heading" className="font-display text-2xl font-bold text-slate-900">
            Safety Charter & Automated Moderation
          </h2>
          <p className="mt-1 max-w-3xl text-sm text-slate-600">
            Every video upload and community app link undergoes automated policy screening prior to
            publication. High-severity community reports trigger immediate quarantine.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Active Approved Listings</p>
            <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {approvedCount}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Quarantined Items</p>
            <p className="mt-1.5 font-mono text-2xl font-bold text-rose-600 tabular-nums">
              {quarantinedCount}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Recorded Community Reports</p>
            <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {reports.length}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {POLICY_CHARTER.map((rule, idx) => (
            <div key={rule.title} className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="font-display text-sm font-bold text-slate-900">
                0{idx + 1}. {rule.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{rule.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="reports-queue-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 id="reports-queue-heading" className="font-display text-xl font-bold text-slate-900">
            Community Reports Queue
          </h2>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {reports.length} total
          </span>
        </div>

        {reports.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
            No community safety reports filed yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white overflow-hidden">
            {reports.map((report) => (
              <div
                key={report.id}
                className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    <span className="font-semibold text-slate-900 uppercase">
                      {report.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{report.targetType === 'video' ? 'Video Hub' : 'App Store'}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        report.status === 'quarantined'
                          ? 'font-semibold text-rose-700'
                          : report.status === 'dismissed'
                            ? 'font-semibold text-emerald-700'
                            : 'font-semibold text-amber-700'
                      }
                    >
                      Status: {report.status}
                    </span>
                  </div>
                  <p className="font-display text-base font-semibold text-slate-900 truncate">
                    {report.targetTitle}
                  </p>
                  <p className="text-sm text-slate-600">{report.details}</p>
                  <p className="text-xs text-slate-500">{report.automatedAction}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {report.status !== 'quarantined' && (
                    <button
                      type="button"
                      disabled={resolvingId === report.id}
                      onClick={() => handleDecision(report.id, 'quarantine')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Quarantine Item</span>
                    </button>
                  )}
                  {report.status !== 'dismissed' && (
                    <button
                      type="button"
                      disabled={resolvingId === report.id}
                      onClick={() => handleDecision(report.id, 'restore')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                      <span>Restore as Safe</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="audit-log-heading" className="space-y-4">
        <h2 id="audit-log-heading" className="font-display text-xl font-bold text-slate-900">
          Automated Moderation Audit Log
        </h2>
        <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white overflow-hidden">
          {logs.slice(0, 12).map((entry) => (
            <div key={entry.id} className="flex items-start justify-between gap-4 px-5 py-3.5">
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={`font-semibold ${
                      entry.action === 'blocked' || entry.action === 'quarantined'
                        ? 'text-rose-700'
                        : entry.action === 'approved' || entry.action === 'restored'
                          ? 'text-emerald-700'
                          : 'text-amber-700'
                    }`}
                  >
                    {entry.action.toUpperCase()}
                  </span>
                  <span aria-hidden="true" className="text-slate-400">
                    ·
                  </span>
                  <span className="font-semibold text-slate-900">{entry.targetTitle}</span>
                  <span aria-hidden="true" className="text-slate-400">
                    ·
                  </span>
                  <span className="text-slate-500">{entry.engine}</span>
                </div>
                <p className="text-xs text-slate-600">{entry.reason}</p>
              </div>
              <time
                dateTime={entry.timestamp}
                className="font-mono text-xs text-slate-500 whitespace-nowrap shrink-0 tabular-nums"
              >
                {new Date(entry.timestamp).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </time>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
          <span>
            Moderation logs record automated pre-screening decisions and community escalations.
          </span>
        </div>
      </section>
    </div>
  );
}
