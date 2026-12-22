"use client";

import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { History, Play, RefreshCw, Search, Trash2 } from "lucide-react";
import { apiRequest, errorInfo } from "@/lib/client/api-client";
import type { HistoryItem, HttpMethod, Paginated } from "@/types/apiforge";
import { HTTP_METHODS } from "@/types/apiforge";
import { formatBytes, formatDateTime, OUTCOME_LABELS, OUTCOME_TONES, statusTone } from "@/lib/format";
import { AlertBox, Badge, Button, Card, EmptyState, inputClass, MethodBadge, PageHeader, buttonClass } from "@/components/ui";

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "Any status" },
  { value: "2xx", label: "2xx Success" },
  { value: "3xx", label: "3xx Redirect" },
  { value: "4xx", label: "4xx Client error" },
  { value: "5xx", label: "5xx Server error" },
  { value: "error", label: "No response (network, timeout, blocked)" },
];

export function HistoryManager() {
  const [search, setSearch] = useState("");
  const [method, setMethod] = useState<"" | HttpMethod>("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);

  const [data, setData] = useState<Paginated<HistoryItem> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ page: String(page), pageSize: "15" });
    if (search.trim()) params.set("search", search.trim());
    if (method) params.set("method", method);
    if (status) params.set("status", status);

    // Debounce typing in the search box so each keystroke does not hit the API.
    const timer = setTimeout(() => {
      setLoading(true);
      apiRequest<Paginated<HistoryItem>>(`/api/history?${params.toString()}`)
        .then((result) => {
          if (!cancelled) {
            setData(result);
            setError(null);
          }
        })
        .catch((err: unknown) => {
          if (!cancelled) setError(errorInfo(err).message);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search, method, status, page, version]);

  async function clearAll() {
    if (!window.confirm("Clear all request history? This cannot be undone.")) return;
    try {
      await apiRequest("/api/history", { method: "DELETE" });
      setPage(1);
      setVersion((v) => v + 1);
    } catch (err) {
      setError(errorInfo(err).message);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Request history"
        description="Every real execution attempt, with its outcome and timing. Credentials are never recorded."
        actions={
          <>
            <Button variant="ghost" onClick={() => setVersion((v) => v + 1)} aria-label="Refresh history">
              <RefreshCw className="h-4 w-4" aria-hidden />
            </Button>
            <Button variant="danger" onClick={clearAll} disabled={!data || data.total === 0}>
              <Trash2 className="h-4 w-4" aria-hidden />
              Clear history
            </Button>
          </>
        }
      />

      <Card className="grid gap-3 p-4 md:grid-cols-[1.5fr_0.7fr_1fr]">
        <label className="relative block">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" aria-hidden />
          <input
            className={`${inputClass} pl-9`}
            placeholder="Search by URL"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            aria-label="Search by URL"
          />
        </label>
        <select
          className={inputClass}
          value={method}
          onChange={(e) => {
            setMethod(e.target.value as "" | HttpMethod);
            setPage(1);
          }}
          aria-label="Filter by method"
        >
          <option value="">All methods</option>
          {HTTP_METHODS.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <select
          className={inputClass}
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by status"
        >
          {STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </Card>

      {error && <AlertBox>{error}</AlertBox>}

      <Card className="overflow-hidden">
        {loading && !data ? (
          <p className="px-5 py-10 text-center text-sm text-slate-500">Loading history...</p>
        ) : !data || data.items.length === 0 ? (
          <EmptyState
            icon={<History className="h-5 w-5" aria-hidden />}
            title={search || method || status ? "No matching requests" : "No request history yet"}
            description={
              search || method || status
                ? "Try clearing the filters."
                : "Send a request from the workspace and it will appear here with its real result."
            }
          />
        ) : (
          <div className={`overflow-x-auto transition-opacity ${loading ? "opacity-60" : ""}`}>
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Time</th>
                  <th className="px-4 py-3 font-medium">Method</th>
                  <th className="px-4 py-3 font-medium">URL</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Duration</th>
                  <th className="px-4 py-3 text-right font-medium">Size</th>
                  <th className="px-4 py-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {data.items.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-800/30">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-400">
                      {formatDateTime(entry.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <MethodBadge method={entry.method} />
                    </td>
                    <td className="max-w-md px-4 py-3">
                      <span className="block truncate font-mono text-xs text-slate-300" title={entry.url}>
                        {entry.url}
                      </span>
                      {entry.errorMessage && (
                        <span className="block truncate text-xs text-slate-500">{entry.errorMessage}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {entry.statusCode !== null ? (
                        <Badge tone={statusTone(entry.statusCode)}>{entry.statusCode}</Badge>
                      ) : (
                        <Badge tone={OUTCOME_TONES[entry.outcome]}>{OUTCOME_LABELS[entry.outcome]}</Badge>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs text-slate-300">
                      {entry.responseTime !== null ? `${entry.responseTime} ms` : "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs text-slate-300">
                      {entry.responseSize !== null ? formatBytes(entry.responseSize) : "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/workspace?method=${entry.method}&url=${encodeURIComponent(entry.url)}&run=1`}
                        className={buttonClass("secondary", "sm")}
                      >
                        <Play className="h-3.5 w-3.5" aria-hidden />
                        Re-run
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data && data.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-800 px-4 py-3 text-sm text-slate-400">
            <span>
              Page {data.page} of {data.totalPages} · {data.total} records
            </span>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={page >= data.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
