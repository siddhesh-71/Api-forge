"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest, errorInfo } from "@/lib/client/api-client";
import { isHttpUrl } from "@/lib/url-utils";
import type {
  AuthType,
  ExecutePayload,
  ExecuteResult,
  HistoryItem,
  HttpMethod,
  KeyValueItem,
  SavedRequestItem,
} from "@/types/apiforge";
import { AuthEditor } from "./AuthEditor";
import { BodyEditor } from "./BodyEditor";
import { KeyValueEditor } from "./KeyValueEditor";
import { RequestBar } from "./RequestBar";
import { ResponseViewer, type RequestFailure } from "./ResponseViewer";
import { SaveRequestDialog, type SaveableRequest } from "./SaveRequestDialog";
import { WorkspaceSidebar } from "./WorkspaceSidebar";
import {
  buildPreviewUrl,
  createRow,
  DEFAULT_AUTH,
  methodSupportsBody,
  stripRows,
  toRows,
  validateJsonBody,
  type AuthState,
  type KeyValueRow,
} from "./workspace-utils";

type RequestTab = "params" | "headers" | "auth" | "body";

export interface WorkspaceProps {
  initialRequestId?: string;
  initialMethod?: HttpMethod;
  initialUrl?: string;
  autoRun?: boolean;
}

export interface ActiveSavedRequest {
  id: string;
  name: string;
  collectionId: string;
}

/** The exact configuration sent to POST /api/execute. */
type RunConfig = ExecutePayload;

function createDefaultHeaders(): KeyValueRow[] {
  return [createRow("Accept", "application/json")];
}

/**
 * Builds a runnable configuration from a saved request.
 * Saved requests never store credentials, so auth is sent as "none"; the auth editor
 * keeps the saved auth type so the user only has to re-enter the secret.
 */
function payloadFromSavedRequest(item: SavedRequestItem): RunConfig {
  return {
    method: item.method,
    url: item.url,
    params: item.params,
    headers: item.headers,
    auth: { type: "none" },
    body: methodSupportsBody(item.method) ? item.body : "",
  };
}

export function Workspace({ initialRequestId, initialMethod, initialUrl, autoRun = false }: WorkspaceProps) {
  const [method, setMethod] = useState<HttpMethod>(initialMethod ?? "GET");
  const [url, setUrl] = useState(initialUrl ?? "");
  const [params, setParams] = useState<KeyValueRow[]>([]);
  const [headers, setHeaders] = useState<KeyValueRow[]>(createDefaultHeaders);
  const [auth, setAuth] = useState<AuthState>(DEFAULT_AUTH);
  const [body, setBody] = useState("");
  const [tab, setTab] = useState<RequestTab>("params");

  const [activeSaved, setActiveSaved] = useState<ActiveSavedRequest | null>(null);
  const [response, setResponse] = useState<ExecuteResult | null>(null);
  const [failure, setFailure] = useState<RequestFailure | null>(null);
  const [sending, setSending] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const bodyAllowed = methodSupportsBody(method);
  const bodyError = useMemo(() => (bodyAllowed ? validateJsonBody(body) : null), [bodyAllowed, body]);
  const previewUrl = useMemo(() => buildPreviewUrl(url, params), [url, params]);

  const enabledParamCount = params.filter((row) => row.enabled && row.key.trim()).length;
  const enabledHeaderCount = headers.filter((row) => row.enabled && row.key.trim()).length;

  const applySavedRequest = useCallback((item: SavedRequestItem) => {
    setMethod(item.method);
    setUrl(item.url);
    setParams(toRows(item.params));
    setHeaders(toRows(item.headers));
    setBody(item.body);
    setAuth({ ...DEFAULT_AUTH, type: item.authType });
    setActiveSaved({ id: item.id, name: item.name, collectionId: item.collectionId });
    setFailure(null);
    setNotice(`Loaded "${item.name}". Re-enter any credentials it needs. Credentials are never stored.`);
  }, []);

  const openFromHistory = useCallback((item: HistoryItem) => {
    setMethod(item.method);
    setUrl(item.url);
    setActiveSaved(null);
    setFailure(null);
    setNotice(
      `Loaded ${item.method} ${item.url} from history. Headers, auth and body are not stored in history, so add them if needed.`,
    );
  }, []);

  const handleSavedRequestDeleted = useCallback((id: string) => {
    setActiveSaved((current) => (current?.id === id ? null : current));
  }, []);

  /** Performs the real execution for an explicit configuration. */
  const runRequest = useCallback(async (config: RunConfig) => {
    setNotice(null);

    if (!config.url.trim()) {
      setFailure({ code: "URL_REQUIRED", message: "Enter an API URL before sending the request." });
      return;
    }
    if (!isHttpUrl(config.url)) {
      setFailure({ code: "INVALID_URL", message: "Enter a valid absolute URL starting with http:// or https://." });
      return;
    }
    if (config.auth?.type === "bearer" && !config.auth.token.trim()) {
      setTab("auth");
      setFailure({ code: "INVALID_AUTH", message: "Enter a Bearer token or switch Auth to No Auth." });
      return;
    }
    if (config.auth?.type === "basic") {
      if (!config.auth.username) {
        setTab("auth");
        setFailure({ code: "INVALID_AUTH", message: "Enter a Basic auth username or switch Auth to No Auth." });
        return;
      }
      if (config.auth.username.includes(":")) {
        setTab("auth");
        setFailure({ code: "INVALID_AUTH", message: "The Basic auth username cannot contain a colon." });
        return;
      }
    }
    const jsonError = methodSupportsBody(config.method) ? validateJsonBody(config.body) : null;
    if (jsonError) {
      setFailure({ code: "INVALID_JSON", message: jsonError });
      return;
    }

    setSending(true);
    setFailure(null);
    try {
      const result = await apiRequest<ExecuteResult>("/api/execute", { method: "POST", body: config });
      setResponse(result);
    } catch (error) {
      setResponse(null);
      setFailure(errorInfo(error));
    } finally {
      setSending(false);
      setRefreshKey((key) => key + 1);
    }
  }, []);

  function buildPayload(): RunConfig {
    let credentials: ExecutePayload["auth"] = { type: "none" };
    if (auth.type === "bearer") {
      credentials = { type: "bearer", token: auth.token };
    } else if (auth.type === "basic") {
      credentials = { type: "basic", username: auth.username, password: auth.password };
    }

    return {
      method,
      url: url.trim(),
      params: stripRows(params),
      headers: stripRows(headers),
      auth: credentials,
      body: bodyAllowed ? body : "",
    };
  }

  async function send() {
    if (bodyError) {
      setTab("body");
      setFailure({ code: "INVALID_JSON", message: bodyError });
      return;
    }
    await runRequest(buildPayload());
  }

  /** Loads a saved request and immediately executes it (Re-run). */
  const reRunSavedRequest = useCallback(
    (item: SavedRequestItem) => {
      applySavedRequest(item);
      if (item.authType === "none") {
        void runRequest(payloadFromSavedRequest(item));
      } else {
        setNotice(
          `Loaded "${item.name}". It was saved with ${item.authType} auth, so enter the credentials and press Send.`,
        );
      }
    },
    [applySavedRequest, runRequest],
  );

  // Deep link from the collections page: /workspace?request=<id> (optionally &run=1)
  useEffect(() => {
    if (!initialRequestId) return;
    let cancelled = false;
    apiRequest<SavedRequestItem>(`/api/requests/${initialRequestId}`)
      .then((item) => {
        if (cancelled) return;
        if (autoRun) {
          reRunSavedRequest(item);
        } else {
          applySavedRequest(item);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) setFailure(errorInfo(error));
      });
    return () => {
      cancelled = true;
    };
  }, [initialRequestId, autoRun, applySavedRequest, reRunSavedRequest]);

  // Re-run from the history page: /workspace?method=GET&url=...&run=1
  // The execution is deferred so it does not trigger a synchronous render cascade on mount,
  // and it is cancelled if the component unmounts before it starts.
  useEffect(() => {
    if (!autoRun || initialRequestId) return;
    const timer = setTimeout(() => {
      void runRequest({
        method: initialMethod ?? "GET",
        url: initialUrl ?? "",
        params: [],
        headers: stripRows(createDefaultHeaders()),
        auth: { type: "none" },
        body: "",
      });
    }, 0);
    return () => clearTimeout(timer);
  }, [autoRun, initialRequestId, initialMethod, initialUrl, runRequest]);

  function handleSaved(item: SavedRequestItem) {
    setActiveSaved({ id: item.id, name: item.name, collectionId: item.collectionId });
    setSaveOpen(false);
    setNotice(`Saved "${item.name}". Credentials were not stored.`);
    setRefreshKey((key) => key + 1);
  }

  const saveable: SaveableRequest = {
    method,
    url: url.trim(),
    params: stripRows(params),
    headers: stripRows(headers),
    body: bodyAllowed ? body : "",
    authType: auth.type as AuthType,
  };

  const requestTabs: { id: RequestTab; label: string; count?: number; marker?: boolean }[] = [
    { id: "params", label: "Params", count: enabledParamCount },
    { id: "headers", label: "Headers", count: enabledHeaderCount },
    { id: "auth", label: "Auth", marker: auth.type !== "none" },
    { id: "body", label: "Body", marker: bodyAllowed && body.trim().length > 0 },
  ];

  return (
    <div className="flex flex-col lg:h-screen lg:flex-row">
      <WorkspaceSidebar
        refreshKey={refreshKey}
        activeRequestId={activeSaved?.id ?? null}
        onOpenRequest={applySavedRequest}
        onReRunRequest={reRunSavedRequest}
        onOpenHistory={openFromHistory}
        onRequestDeleted={handleSavedRequestDeleted}
      />

      <section className="flex min-w-0 flex-1 flex-col lg:h-screen">
        <RequestBar
          method={method}
          onMethodChange={setMethod}
          url={url}
          onUrlChange={setUrl}
          previewUrl={previewUrl}
          sending={sending}
          onSend={send}
          onSave={() => setSaveOpen(true)}
          activeName={activeSaved?.name ?? null}
        />

        {notice && (
          <div className="border-b border-sky-500/20 bg-sky-500/5 px-4 py-2 text-xs text-sky-200">{notice}</div>
        )}

        <div className="flex shrink-0 flex-col border-b border-slate-800">
          <div role="tablist" aria-label="Request configuration" className="flex gap-1 px-4">
            {requestTabs.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
                  className={`flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium transition ${
                    active ? "border-emerald-400 text-slate-100" : "border-transparent text-slate-500 hover:text-slate-300"
                  }`}
                >
                  {item.label}
                  {item.count !== undefined && item.count > 0 && (
                    <span className="rounded bg-slate-800 px-1.5 text-[10px] text-slate-300">{item.count}</span>
                  )}
                  {item.marker && <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden />}
                </button>
              );
            })}
          </div>

          <div className="max-h-[38vh] min-h-[160px] overflow-y-auto p-4" role="tabpanel">
            {tab === "params" && (
              <KeyValueEditor
                rows={params}
                onChange={setParams}
                keyPlaceholder="page"
                valuePlaceholder="1"
                emptyText="No query parameters. Enabled rows are appended to the URL and encoded automatically."
              />
            )}
            {tab === "headers" && (
              <KeyValueEditor
                rows={headers}
                onChange={setHeaders}
                keyPlaceholder="Header name"
                valuePlaceholder="Header value"
                emptyText="No custom headers. Host, Content-Length and similar connection headers are managed by the server."
              />
            )}
            {tab === "auth" && <AuthEditor value={auth} onChange={setAuth} />}
            {tab === "body" && (
              <BodyEditor value={body} onChange={setBody} enabled={bodyAllowed} error={bodyError} />
            )}
          </div>
        </div>

        <div className="flex min-h-[240px] flex-1 flex-col overflow-hidden">
          <ResponseViewer result={response} failure={failure} sending={sending} />
        </div>
      </section>

      {saveOpen && (
        <SaveRequestDialog
          request={saveable}
          activeSaved={activeSaved}
          onClose={() => setSaveOpen(false)}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}
