"use client";

import { useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { apiRequest, errorInfo } from "@/lib/client/api-client";
import { HTTP_METHODS, type HttpMethod, type SavedRequestItem } from "@/types/apiforge";
import { METHOD_TEXT_CLASS } from "@/lib/format";
import { isHttpUrl } from "@/lib/url-utils";
import { defaultRequestName } from "@/components/workspace/workspace-utils";
import { AlertBox, Button, inputClass } from "@/components/ui";

interface AddRequestFormProps {
  collectionId: string;
  onCreated: (item: SavedRequestItem) => void;
}

/**
 * Adds a new saved request directly inside a collection: method, URL and optional name.
 * Headers, params, auth and body can be refined afterwards by opening the request.
 */
export function AddRequestForm({ collectionId, onCreated }: AddRequestFormProps) {
  const [open, setOpen] = useState(false);
  const [method, setMethod] = useState<HttpMethod>("GET");
  const [url, setUrl] = useState("");
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setOpen(false);
    setMethod("GET");
    setUrl("");
    setName("");
    setError(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedUrl = url.trim();

    if (!trimmedUrl) {
      setError("URL is required.");
      return;
    }
    if (!isHttpUrl(trimmedUrl)) {
      setError("Enter a full URL starting with http:// or https://.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const created = await apiRequest<SavedRequestItem>("/api/requests", {
        method: "POST",
        body: {
          collectionId,
          name: name.trim() || defaultRequestName(method, trimmedUrl),
          method,
          url: trimmedUrl,
          params: [],
          headers: [],
          body: "",
          authType: "none",
        },
      });
      reset();
      onCreated(created);
    } catch (err) {
      setError(errorInfo(err).message);
    } finally {
      setSaving(false);
    }
  }

  if (!open) {
    return (
      <div className="border-t border-slate-800/80 px-5 py-3">
        <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
          <Plus className="h-3.5 w-3.5" aria-hidden />
          Add request
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="space-y-3 border-t border-slate-800/80 bg-slate-950/30 px-5 py-4"
      aria-label="Add request to collection"
    >
      <div className="grid gap-2 md:grid-cols-[8rem_1fr]">
        <select
          className={`${inputClass} font-semibold ${METHOD_TEXT_CLASS[method]}`}
          value={method}
          onChange={(event) => setMethod(event.target.value as HttpMethod)}
          aria-label="HTTP method"
        >
          {HTTP_METHODS.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <input
          className={`${inputClass} font-mono`}
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://jsonplaceholder.typicode.com/users"
          aria-label="Request URL"
          maxLength={2048}
          spellCheck={false}
          autoFocus
        />
      </div>

      <input
        className={inputClass}
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder={url.trim() ? defaultRequestName(method, url.trim()) : "Request name (optional)"}
        aria-label="Request name"
        maxLength={120}
      />

      {error && <AlertBox>{error}</AlertBox>}

      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={reset} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" size="sm" loading={saving} disabled={!url.trim()}>
          Add to collection
        </Button>
      </div>
    </form>
  );
}
