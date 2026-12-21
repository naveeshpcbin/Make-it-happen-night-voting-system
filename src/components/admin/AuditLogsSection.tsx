"use client";

import { useMemo, useState } from "react";
import type { AuditLogRecord } from "@/types/voting";

interface AuditLogsSectionProps {
  logs: AuditLogRecord[];
}

export function AuditLogsSection({ logs }: AuditLogsSectionProps) {
  const [severity, setSeverity] = useState<"all" | "info" | "warning" | "security">("all");

  const filtered = useMemo(() => {
    if (severity === "all") return logs;
    return logs.filter((l) => l.severity === severity);
  }, [logs, severity]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-glass-border bg-navy-surface p-5">
        <div>
          <h2 className="font-display text-lg text-ink">Security & Audit Trail</h2>
          <p className="text-xs text-ink-muted">
            Immutable chronological log of code issuance, failed validation attempts, ballot reviews, and settings changes.
          </p>
        </div>
        <div className="flex gap-1.5">
          {(["all", "info", "warning", "security"] as const).map((sev) => (
            <button
              key={sev}
              type="button"
              onClick={() => setSeverity(sev)}
              className={`min-h-[38px] rounded-xl border px-3 text-xs font-semibold capitalize ${
                severity === sev
                  ? "border-star-gold bg-star-gold/15 text-star-light"
                  : "border-glass-border bg-surface-container text-ink-muted"
              }`}
            >
              {sev}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-glass-border bg-navy-surface">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-glass-border bg-surface-low uppercase text-ink-subtle">
              <th className="px-4 py-3">Timestamp</th>
              <th className="px-4 py-3">Severity</th>
              <th className="px-4 py-3">Event</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-glass-border">
            {filtered.map((log) => (
              <tr key={log.id} className="hover:bg-surface-container/60">
                <td className="whitespace-nowrap px-4 py-3 font-mono text-ink-subtle">
                  {new Date(log.created_at).toLocaleString()}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex rounded-full px-2.5 py-0.5 font-semibold capitalize ${
                      log.severity === "security"
                        ? "bg-danger-bg/50 text-danger"
                        : log.severity === "warning"
                          ? "bg-star-gold/15 text-star-light"
                          : "bg-cyan-live/15 text-cyan-live"
                    }`}
                  >
                    {log.severity}
                  </span>
                </td>
                <td className="px-4 py-3 font-mono text-ink">{log.event_type}</td>
                <td className="px-4 py-3 text-ink-muted">
                  {log.actor_email || "public / system"}
                </td>
                <td className="max-w-md truncate px-4 py-3 font-mono text-[11px] text-ink-subtle">
                  {JSON.stringify(log.details)}
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-sm text-ink-muted">
                  No audit events recorded for this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
