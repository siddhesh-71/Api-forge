"use client";

import { Save, Send } from "lucide-react";
import { HTTP_METHODS, type HttpMethod } from "@/types/apiforge";
import { METHOD_TEXT_CLASS } from "@/lib/format";
import { Button, inputClass } from "@/components/ui";

interface RequestBarProps {
  method: HttpMethod;
  onMethodChange: (method: HttpMethod) => void;
  url: string;
  onUrlChange: (url: string) => void;
  previewUrl: string;
  sending: boolean;
  onSend: () => void;
  onSave: () => void;
  activeName: string | null;
}

export function RequestBar({
  method,
  onMethodChange,
  url,
  onUrlChange,
  previewUrl,
  sending,
  onSend,
  onSave,
  activeName,
}: RequestBarProps) {
  return (
    <div className="border-b border-slate-800 bg-slate-900/40 p-4">
      {activeName && (
        <p className="mb-2 truncate text-xs text-slate-500">
          Editing saved request: <span className="text-slate-300">{activeName}</span>
        </p>
      )}
      <div className="flex flex-wrap gap-2 sm:flex-nowrap">
        <div className="w-28 shrink-0">
          <select
            value={method}
            onChange={(event) => onMethodChange(event.target.value as HttpMethod)}
            className={`${inputClass} font-semibold ${METHOD_TEXT_CLASS[method]}`}
            aria-label="HTTP method"
          >
            {HTTP_METHODS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        <input
          value={url}
          onChange={(event) => onUrlChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              onSend();
            }
          }}
          placeholder="https://jsonplaceholder.typicode.com/users"
          className={`${inputClass} min-w-0 flex-1 font-mono`}
          aria-label="API URL"
          spellCheck={false}
          autoComplete="off"
        />

        <div className="flex gap-2">
          <Button variant="secondary" onClick={onSave} disabled={!url.trim()}>
            <Save className="h-4 w-4" aria-hidden />
            Save
          </Button>
          <Button variant="primary" onClick={onSend} loading={sending} className="min-w-24">
            {!sending && <Send className="h-4 w-4" aria-hidden />}
            Send
          </Button>
        </div>
      </div>

      {previewUrl && previewUrl !== url.trim() && (
        <p className="mt-2 truncate font-mono text-[11px] text-slate-500" title={previewUrl}>
          → {previewUrl}
        </p>
      )}
    </div>
  );
}
