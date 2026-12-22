"use client";

import { useEffect, useState } from "react";
import { apiRequest, errorInfo } from "@/lib/client/api-client";
import { isHttpUrl } from "@/lib/url-utils";
import type { AuthType, CollectionItem, HttpMethod, KeyValueItem, SavedRequestItem } from "@/types/apiforge";
import { AlertBox, Button, Field, inputClass } from "@/components/ui";
import { Modal } from "@/components/ui/Modal";
import type { ActiveSavedRequest } from "./Workspace";
import { defaultRequestName } from "./workspace-utils";

export interface SaveableRequest {
  method: HttpMethod;
  url: string;
  params: KeyValueItem[];
  headers: KeyValueItem[];
  body: string;
  authType: AuthType;
}

interface SaveRequestDialogProps {
  request: SaveableRequest;
  activeSaved: ActiveSavedRequest | null;
  onClose: () => void;
  onSaved: (item: SavedRequestItem) => void;
}

const NEW_COLLECTION = "__new__";

export function SaveRequestDialog({ request, activeSaved, onClose, onSaved }: SaveRequestDialogProps) {
  const [collections, setCollections] = useState<CollectionItem[]>([]);
  const [loadingCollections, setLoadingCollections] = useState(true);
  const [name, setName] = useState(activeSaved?.name ?? defaultRequestName(request.method, request.url));
  const [choice, setChoice] = useState<string>(activeSaved?.collectionId ?? "");
  const [newCollectionName, setNewCollectionName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiRequest<{ items: CollectionItem[] }>("/api/collections")
      .then((data) => {
        if (cancelled) return;
        setCollections(data.items);
        setChoice((current) => current || data.items[0]?.id || NEW_COLLECTION);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorInfo(err).message);
      })
      .finally(() => {
        if (!cancelled) setLoadingCollections(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function submit(mode: "create" | "update") {
    setError(null);
    if (!name.trim()) {
      setError("Enter a name for this request.");
      return;
    }
    if (!isHttpUrl(request.url)) {
      setError("Enter a full URL starting with http:// or https:// before saving.");
      return;
    }
    if (choice === NEW_COLLECTION && !newCollectionName.trim()) {
      setError("Enter a name for the new collection.");
      return;
    }

    setSaving(true);
    try {
      let collectionId = choice;
      if (choice === NEW_COLLECTION) {
        const created = await apiRequest<CollectionItem>("/api/collections", {
          method: "POST",
          body: { name: newCollectionName.trim() },
        });
        collectionId = created.id;
      }

      const payload = { ...request, name: name.trim(), collectionId };
      const saved =
        mode === "update" && activeSaved
          ? await apiRequest<SavedRequestItem>(`/api/requests/${activeSaved.id}`, { method: "PUT", body: payload })
          : await apiRequest<SavedRequestItem>("/api/requests", { method: "POST", body: payload });

      onSaved(saved);
    } catch (err) {
      setError(errorInfo(err).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      title={activeSaved ? "Save changes" : "Save request"}
      description="Method, URL, parameters, headers, body and auth type are stored. Credentials are not."
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          {activeSaved ? (
            <>
              <Button variant="secondary" loading={saving} onClick={() => submit("create")}>
                Save as new
              </Button>
              <Button variant="primary" loading={saving} onClick={() => submit("update")}>
                Update saved request
              </Button>
            </>
          ) : (
            <Button variant="primary" loading={saving} onClick={() => submit("create")} disabled={loadingCollections}>
              Save request
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-4">
          <Field label="Request name">
            <input className={inputClass} value={name} onChange={(event) => setName(event.target.value)} maxLength={120} />
          </Field>

          <Field label="Collection">
            <select
              className={inputClass}
              value={choice}
              onChange={(event) => setChoice(event.target.value)}
              disabled={loadingCollections}
            >
              {collections.map((collection) => (
                <option key={collection.id} value={collection.id}>
                  {collection.name}
                </option>
              ))}
              <option value={NEW_COLLECTION}>+ New collection</option>
            </select>
          </Field>

          {choice === NEW_COLLECTION && (
            <Field label="New collection name">
              <input
                className={inputClass}
                value={newCollectionName}
                onChange={(event) => setNewCollectionName(event.target.value)}
                placeholder="E-Commerce API"
                maxLength={100}
              />
            </Field>
          )}

          {error && <AlertBox>{error}</AlertBox>}
      </div>
    </Modal>
  );
}
