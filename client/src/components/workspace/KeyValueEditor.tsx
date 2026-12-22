"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button, inputClass } from "@/components/ui";
import { createRow, type KeyValueRow } from "./workspace-utils";

interface KeyValueEditorProps {
  rows: KeyValueRow[];
  onChange: (rows: KeyValueRow[]) => void;
  keyPlaceholder: string;
  valuePlaceholder: string;
  emptyText: string;
}

/** Editable list of key/value pairs used for query parameters and headers. */
export function KeyValueEditor({ rows, onChange, keyPlaceholder, valuePlaceholder, emptyText }: KeyValueEditorProps) {
  const updateRow = (id: string, patch: Partial<KeyValueRow>) =>
    onChange(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));

  const removeRow = (id: string) => onChange(rows.filter((row) => row.id !== id));

  return (
    <div className="space-y-2">
      {rows.length === 0 && <p className="text-xs text-slate-500">{emptyText}</p>}

      {rows.map((row) => (
        <div key={row.id} className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={row.enabled}
            onChange={(event) => updateRow(row.id, { enabled: event.target.checked })}
            aria-label="Enable row"
            className="h-4 w-4 shrink-0 accent-emerald-500"
          />
          <input
            value={row.key}
            onChange={(event) => updateRow(row.id, { key: event.target.value })}
            placeholder={keyPlaceholder}
            className={`${inputClass} min-w-0 flex-1 font-mono`}
            aria-label="Key"
            spellCheck={false}
          />
          <input
            value={row.value}
            onChange={(event) => updateRow(row.id, { value: event.target.value })}
            placeholder={valuePlaceholder}
            className={`${inputClass} min-w-0 flex-1 font-mono`}
            aria-label="Value"
            spellCheck={false}
          />
          <button
            type="button"
            onClick={() => removeRow(row.id)}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-md text-slate-500 hover:bg-rose-500/10 hover:text-rose-300"
            aria-label="Remove row"
          >
            <Trash2 className="h-4 w-4" aria-hidden />
          </button>
        </div>
      ))}

      <Button size="sm" variant="ghost" onClick={() => onChange([...rows, createRow()])}>
        <Plus className="h-3.5 w-3.5" aria-hidden />
        Add row
      </Button>
    </div>
  );
}
