"use client";

import { Wand2, X } from "lucide-react";
import { Button } from "@/components/ui";

interface BodyEditorProps {
  value: string;
  onChange: (value: string) => void;
  enabled: boolean;
  error: string | null;
}

const TEXTAREA_CLASS =
  "w-full min-h-[200px] rounded-md border border-slate-700/80 bg-slate-950/70 p-3 font-mono text-xs leading-relaxed text-slate-100 placeholder:text-slate-600 focus:border-emerald-500/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/20";

export function BodyEditor({ value, onChange, enabled, error }: BodyEditorProps) {
  if (!enabled) {
    return (
      <p className="text-sm text-slate-500">
        GET requests do not send a body. Switch the method to POST, PUT, PATCH or DELETE to add a JSON body.
      </p>
    );
  }

  const hasContent = value.trim().length > 0;

  function formatJson() {
    try {
      onChange(JSON.stringify(JSON.parse(value), null, 2));
    } catch {
      // The inline error already explains the problem.
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-400">JSON body</span>
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" onClick={formatJson} disabled={!hasContent || Boolean(error)}>
            <Wand2 className="h-3.5 w-3.5" aria-hidden />
            Format
          </Button>
          <Button size="sm" variant="ghost" onClick={() => onChange("")} disabled={!hasContent}>
            <X className="h-3.5 w-3.5" aria-hidden />
            Clear
          </Button>
        </div>
      </div>

      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        spellCheck={false}
        rows={10}
        placeholder={'{\n  "name": "Siddhesh",\n  "email": "siddhesh@example.com"\n}'}
        className={`${TEXTAREA_CLASS} ${error ? "border-rose-500/60" : ""}`}
        aria-label="JSON request body"
        aria-invalid={Boolean(error)}
      />

      {error ? (
        <p className="text-xs text-rose-400">{error}</p>
      ) : hasContent ? (
        <p className="text-xs text-emerald-400">Valid JSON. It will be sent as the request body.</p>
      ) : (
        <p className="text-xs text-slate-500">Leave empty to send no body.</p>
      )}
    </div>
  );
}
