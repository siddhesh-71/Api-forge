"use client";

import { useState, type ReactNode } from "react";
import { AlertTriangle, Inbox, LoaderCircle } from "lucide-react";
import type { ExecuteResult } from "@/types/apiforge";
import { formatBytes, statusHint, statusTone } from "@/lib/format";
import { Badge, EmptyState } from "@/components/ui";
import { JsonHighlight } from "./JsonHighlight";

export interface RequestFailure {
  code: string;
  message: string;
}

interface ResponseViewerProps {
  result: ExecuteResult | null;
  failure: RequestFailure | null;
  sending: boolean;
}

type ResponseTab = "body" | "headers" | "raw";

const RESPONSE_TABS: { id: ResponseTab; label: string }[] = [
  { id: "body", label: "Body" },
  { id: "headers", label: "Headers" },
  { id: "raw", label: "Raw" },
];

export function ResponseViewer({ result, failure, sending }: ResponseViewerProps) {
  const [tab, setTab] = useState<ResponseTab>("body");

  if (sending) {
    return (
      <div className="flex flex-1 items-center justify-center gap-2 text-sm text-slate-400">
        <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
        Sending request to the target API...
      </div>
    );
  }

  if (failure) {
    return (
      <div className="m-4 rounded-lg border border-rose-500/30 bg-rose-500/5 p-4">
        <div className="flex items-center gap-2 text-rose-300">
          <AlertTriangle className="h-4 w-4" aria-hidden />
          <span className="font-semibold">Request not completed</span>
          <span className="ml-auto font-mono text-xs text-rose-400/80">{failure.code}</span>
        </div>
        <p className="mt-2 text-sm text-slate-200">{failure.message}</p>
        <p className="mt-2 text-xs text-slate-500">
          No response was returned by the target API. APIForge never generates simulated responses.
        </p>
      </div>
    );
  }

  if (!result) {
    return (
      <EmptyState
        icon={<Inbox className="h-5 w-5" aria-hidden />}
        title="No response yet"
        description="Send a request to see the actual status, headers and body returned by the target API."
      />
    );
  }

  const hint = statusHint(result.status);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-slate-800 px-4 py-2.5 text-xs">
        <Badge tone={statusTone(result.status)}>
          {result.status} {result.statusText}
        </Badge>
        <span className="text-slate-400">
          Time <span className="font-mono text-slate-200">{result.timeMs} ms</span>
        </span>
        <span className="text-slate-400">
          Size <span className="font-mono text-slate-200">{formatBytes(result.sizeBytes)}</span>
          {result.truncated && <span className="ml-1 text-amber-300">(truncated at limit)</span>}
        </span>
        {result.contentType && <span className="truncate font-mono text-slate-500">{result.contentType}</span>}
      </div>

      {hint && <p className="border-b border-slate-800 bg-slate-900/40 px-4 py-2 text-xs text-slate-400">{hint}</p>}

      <div role="tablist" aria-label="Response views" className="flex gap-1 border-b border-slate-800 px-4">
        {RESPONSE_TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`border-b-2 px-3 py-2 text-xs font-medium transition ${
              tab === item.id ? "border-emerald-400 text-slate-100" : "border-transparent text-slate-500 hover:text-slate-300"
            }`}
          >
            {item.label}
            {item.id === "headers" && (
              <span className="ml-1.5 rounded bg-slate-800 px-1.5 text-[10px] text-slate-300">{result.headers.length}</span>
            )}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-auto p-4" role="tabpanel">
        {tab === "body" && <BodyView result={result} />}
        {tab === "headers" && <HeadersView result={result} />}
        {tab === "raw" && <RawView result={result} />}
      </div>
    </div>
  );
}

function BodyView({ result }: { result: ExecuteResult }): ReactNode {
  switch (result.bodyType) {
    case "empty":
      return <p className="text-sm text-slate-400">No response body (empty content).</p>;
    case "binary":
      return (
        <p className="text-sm text-slate-400">
          Binary response ({result.contentType ?? "unknown type"}) is not displayed. Size: {formatBytes(result.sizeBytes)}.
        </p>
      );
    case "json":
      return <JsonHighlight text={result.body} />;
    default:
      return (
        <pre className="whitespace-pre-wrap break-all font-mono text-xs leading-relaxed text-slate-200">
          {result.body || "(empty body)"}
        </pre>
      );
  }
}

function HeadersView({ result }: { result: ExecuteResult }): ReactNode {
  if (result.headers.length === 0) {
    return <p className="text-sm text-slate-400">The response did not include any headers.</p>;
  }
  return (
    <table className="w-full text-left text-xs">
      <thead className="border-b border-slate-800 text-slate-500">
        <tr>
          <th className="w-1/3 py-2 pr-4 font-medium">Name</th>
          <th className="py-2 font-medium">Value</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-800/70">
        {result.headers.map((header, index) => (
          <tr key={`${header.name}-${index}`}>
            <td className="py-2 pr-4 align-top font-mono text-sky-300">{header.name}</td>
            <td className="break-all py-2 font-mono text-slate-300">{header.value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function RawView({ result }: { result: ExecuteResult }): ReactNode {
  const lines = [
    `HTTP ${result.status} ${result.statusText}`.trimEnd(),
    ...result.headers.map((header) => `${header.name}: ${header.value}`),
    "",
    result.bodyType === "binary" ? "[binary body not displayed]" : result.body,
  ];
  return <pre className="whitespace-pre-wrap break-all font-mono text-xs leading-relaxed text-slate-300">{lines.join("\n")}</pre>;
}
