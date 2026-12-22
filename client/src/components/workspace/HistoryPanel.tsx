"use client";

import { useEffect, useState } from "react";
import { apiRequest, errorInfo } from "@/lib/client/api-client";
import type { HistoryItem, Paginated } from "@/types/apiforge";
import { METHOD_TEXT_CLASS, OUTCOME_LABELS, OUTCOME_TONES, statusTone } from "@/lib/format";
import { Badge } from "@/components/ui";

interface HistoryPanelProps {
  refreshKey: number;
  onSelect: (item: HistoryItem) => void;
}

export function HistoryPanel({ refreshKey, onSelect }: HistoryPanelProps) {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiRequest<Paginated<HistoryItem>>("/api/history?pageSize=30")
      .then((data) => {
        if (!cancelled) {
          setItems(data.items);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorInfo(err).message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-2">
      {error && <p className="px-2 pb-2 text-xs text-rose-300">{error}</p>}
      {loading ? (
        <p className="p-2 text-xs text-slate-500">Loading...</p>
      ) : items.length === 0 ? (
        <p className="p-2 text-xs leading-relaxed text-slate-500">
          No history yet. Each request you send is recorded here with its real result.
        </p>
      ) : (
        <ul className="space-y-0.5">
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onSelect(item)}
                className="flex w-full flex-col gap-1 rounded px-2 py-1.5 text-left hover:bg-slate-800/60"
                title="Load this request into the builder"
              >
                <span className="flex w-full items-center gap-2">
                  <span className={`font-mono text-[10px] font-semibold ${METHOD_TEXT_CLASS[item.method]}`}>{item.method}</span>
                  {item.statusCode !== null ? (
                    <Badge tone={statusTone(item.statusCode)} className="px-1.5 py-0 text-[10px]">
                      {item.statusCode}
                    </Badge>
                  ) : (
                    <Badge tone={OUTCOME_TONES[item.outcome]} className="px-1.5 py-0 text-[10px]">
                      {OUTCOME_LABELS[item.outcome]}
                    </Badge>
                  )}
                  {item.responseTime !== null && (
                    <span className="ml-auto font-mono text-[10px] text-slate-500">{item.responseTime} ms</span>
                  )}
                </span>
                <span className="block w-full truncate font-mono text-[11px] text-slate-400">{item.url}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
