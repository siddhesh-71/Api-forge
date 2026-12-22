"use client";

import { useState } from "react";
import { apiRequest, errorInfo } from "@/lib/client/api-client";
import { HTTP_METHODS, type HttpMethod, type SavedRequestItem } from "@/types/apiforge";
import { METHOD_TEXT_CLASS } from "@/lib/format";
import { isHttpUrl } from "@/lib/url-utils";
import { AlertBox, Button, Field, inputClass } from "@/components/ui";
import { Modal } from "@/components/ui/Modal";

interface RequestEditDialogProps {
  request: SavedRequestItem;
  onClose: () => void;
  onSaved: (updated: SavedRequestItem) => void;
}

/**
 * Edits the core identity of a saved request: name, method and URL.
 * Parameters, headers, auth and body stay editable in the API workspace.
 */
export function RequestEditDialog({ request, onClose, onSaved }: RequestEditDialogProps) {
  const [name, setName] = useState(request.name);
  const [method, setMethod] = useState<HttpMethod>(request.method);
  const [url, setUrl] = useState(request.url);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setError(null);

    if (!name.trim()) {
      setError("Request name is required.");
      return;
    }
    if (!url.trim()) {
      setError("URL is required.");
      return;
    }

    setSaving(true);
    try {
      const updated = await apiRequest<SavedRequestItem>(`/api/requests/${request.id}`, {
        method: "PUT",
        body: { name: name.trim(), method, url: url.trim() },
      });
      onSaved(updated);
    } catch (err) {
      setError(errorInfo(err).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      title="Edit saved request"
      description="Update the name, method and URL. Open the request in the workspace to edit its parameters, headers, auth and body."
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" loading={saving} onClick={save}>
            Save changes
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Request name">
          <input
            className={inputClass}
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={120}
            aria-label="Request name"
          />
        </Field>

        <Field label="HTTP method">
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
        </Field>

        <Field label="URL">
          <input
            className={`${inputClass} font-mono`}
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            maxLength={2048}
            spellCheck={false}
            aria-label="Request URL"
          />
        </Field>

        {error && <AlertBox>{error}</AlertBox>}
      </div>
    </Modal>
  );
}
