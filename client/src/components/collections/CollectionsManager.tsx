"use client";

import { Link } from "react-router-dom";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Boxes,
  Check,
  ChevronDown,
  ChevronRight,
  FolderPlus,
  AlertTriangle,
  LoaderCircle,
  Pencil,
  Play,
  RefreshCw,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { apiRequest, errorInfo } from "@/lib/client/api-client";
import { loadCollectionsData } from "@/lib/client/collections";
import type { CollectionItem, SavedRequestItem } from "@/types/apiforge";
import {
  AlertBox,
  Button,
  Card,
  EmptyState,
  MethodChip,
  PageHeader,
  buttonClass,
  inputClass,
} from "@/components/ui";
import { ConfirmDialog } from "@/components/ui/Modal";
import { RequestEditDialog } from "./RequestEditDialog";
import { AddRequestForm } from "./AddRequestForm";

type Notice = { tone: "success" | "danger"; text: string } | null;

type PendingDelete =
  | { kind: "collection"; collection: CollectionItem; requestCount: number }
  | { kind: "request"; request: SavedRequestItem }
  | null;

/** Collections page: manage collections and the saved requests inside them. */
export function CollectionsManager() {
  const [collections, setCollections] = useState<CollectionItem[]>([]);
  const [requests, setRequests] = useState<SavedRequestItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  // Failures from loading the page's data, kept separate from action errors so a
  // failed fetch is never mistaken for "this user has no collections".
  const [loadError, setLoadError] = useState<string[] | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [version, setVersion] = useState(0);
  // -1 means the first load has not completed yet. Deriving `loading` from this keeps the
  // effect free of synchronous setState calls while still showing a spinner on reload.
  const [loadedVersion, setLoadedVersion] = useState(-1);

  // Create form
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [creating, setCreating] = useState(false);

  // Inline collection rename
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftDescription, setDraftDescription] = useState("");
  const [savingCollection, setSavingCollection] = useState(false);

  // Dialogs
  const [pendingDelete, setPendingDelete] = useState<PendingDelete>(null);
  const [deleting, setDeleting] = useState(false);
  const [editingRequest, setEditingRequest] = useState<SavedRequestItem | null>(null);

  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const reload = useCallback(() => setVersion((value) => value + 1), []);

  const loading = loadedVersion < version;

  useEffect(() => {
    let cancelled = false;

    async function load() {
      // Independent loads via the shared helper: a failure in one endpoint never blanks
      // the other list, and failures surface as messages instead of an empty state.
      const data = await loadCollectionsData();
      if (cancelled) return;

      setCollections(data.collections);
      setRequests(data.requests);
      setLoadError(data.loadErrors.length > 0 ? data.loadErrors : null);
      setLoadedVersion(version);
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [version]);

  // Success and error notices auto-dismiss so the page does not accumulate banners.
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  async function createCollection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newName.trim()) {
      setError("Collection name is required.");
      return;
    }
    setCreating(true);
    setError(null);
    try {
      await apiRequest("/api/collections", {
        method: "POST",
        body: { name: newName.trim(), description: newDescription.trim() },
      });
      setNotice({ tone: "success", text: `Collection "${newName.trim()}" created.` });
      setNewName("");
      setNewDescription("");
      reload();
    } catch (err) {
      setError(errorInfo(err).message);
    } finally {
      setCreating(false);
    }
  }

  function startEdit(collection: CollectionItem) {
    setEditingId(collection.id);
    setDraftName(collection.name);
    setDraftDescription(collection.description);
  }

  async function saveCollectionEdit(collection: CollectionItem) {
    if (!draftName.trim()) {
      setError("Collection name is required.");
      return;
    }
    setSavingCollection(true);
    setError(null);
    try {
      await apiRequest(`/api/collections/${collection.id}`, {
        method: "PUT",
        body: { name: draftName.trim(), description: draftDescription.trim() },
      });
      setNotice({ tone: "success", text: `Collection "${draftName.trim()}" updated.` });
      setEditingId(null);
      reload();
    } catch (err) {
      setError(errorInfo(err).message);
    } finally {
      setSavingCollection(false);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    setError(null);
    try {
      if (pendingDelete.kind === "collection") {
        const result = await apiRequest<{ deleted: boolean; removedRequests: number }>(
          `/api/collections/${pendingDelete.collection.id}`,
          { method: "DELETE" },
        );
        setNotice({
          tone: "success",
          text:
            result.removedRequests > 0
              ? `Deleted "${pendingDelete.collection.name}" and ${result.removedRequests} saved request(s).`
              : `Deleted "${pendingDelete.collection.name}".`,
        });
      } else {
        await apiRequest(`/api/requests/${pendingDelete.request.id}`, { method: "DELETE" });
        setNotice({ tone: "success", text: `Deleted "${pendingDelete.request.name}".` });
      }
      setPendingDelete(null);
      reload();
    } catch (err) {
      setError(errorInfo(err).message);
    } finally {
      setDeleting(false);
    }
  }

  function handleRequestCreated(item: SavedRequestItem) {
    setNotice({ tone: "success", text: `Request "${item.name}" added to the collection.` });
    reload();
  }

  function handleRequestSaved(updated: SavedRequestItem) {
    setNotice({ tone: "success", text: `Request "${updated.name}" updated.` });
    setEditingRequest(null);
    reload();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Collections"
        description="Organize saved requests by project or resource. Open any request to load it into the workspace."
        actions={
          <Button variant="ghost" onClick={reload} aria-label="Refresh collections">
            <RefreshCw className="h-4 w-4" aria-hidden />
            Refresh
          </Button>
        }
      />

      {notice && <AlertBox tone={notice.tone}>{notice.text}</AlertBox>}
      {error && <AlertBox tone="danger">{error}</AlertBox>}
      {loadError && !loading && (
        <AlertBox tone="danger">
          <span className="block">
            <span className="font-semibold">Could not load some data from the server.</span>
          </span>
          {loadError.map((message) => (
            <span key={message} className="mt-1 block">
              {message}
            </span>
          ))}
        </AlertBox>
      )}

      <Card className="p-5">
        <form onSubmit={createCollection} className="grid gap-3 md:grid-cols-[1fr_1.5fr_auto] md:items-end">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-400">New collection name</span>
            <input
              className={inputClass}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="E-Commerce API"
              maxLength={100}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-400">Description (optional)</span>
            <input
              className={inputClass}
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              placeholder="Endpoints for the storefront service"
              maxLength={500}
            />
          </label>
          <Button type="submit" variant="primary" loading={creating} disabled={!newName.trim()}>
            <FolderPlus className="h-4 w-4" aria-hidden />
            Create
          </Button>
        </form>
      </Card>

      {loading ? (
        <Card className="flex items-center justify-center gap-2 p-10 text-sm text-slate-400">
          <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
          Loading collections...
        </Card>
      ) : collections.length === 0 && loadError ? (
        // A load error is not the same as "no collections". Never show the empty state
        // when the request failed, as that would imply the user's data is gone.
        <Card>
          <EmptyState
            icon={<AlertTriangle className="h-5 w-5" aria-hidden />}
            title="Could not load your collections"
            description={loadError.join(" ")}
            action={
              <Button variant="secondary" size="sm" onClick={reload}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden />
                Try again
              </Button>
            }
          />
        </Card>
      ) : collections.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Boxes className="h-5 w-5" aria-hidden />}
            title="No collections yet"
            description="Create a collection above, then save requests into it from the workspace."
            action={
              <Link to="/workspace" className={buttonClass("secondary", "sm")}>
                Go to workspace
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {collections.map((collection) => {
            const items = requests.filter((request) => request.collectionId === collection.id);
            const isOpen = expanded[collection.id] ?? true;
            const isEditing = editingId === collection.id;

            return (
              <Card key={collection.id} className="overflow-hidden">
                <div className="flex flex-wrap items-start gap-3 px-5 py-4">
                  <button
                    type="button"
                    onClick={() => setExpanded((prev) => ({ ...prev, [collection.id]: !isOpen }))}
                    className="mt-0.5 text-slate-500 hover:text-slate-200"
                    aria-label={isOpen ? `Collapse ${collection.name}` : `Expand ${collection.name}`}
                    aria-expanded={isOpen}
                  >
                    {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  </button>

                  {isEditing ? (
                    <div className="grid min-w-0 flex-1 gap-2 md:grid-cols-2">
                      <input
                        className={inputClass}
                        value={draftName}
                        onChange={(e) => setDraftName(e.target.value)}
                        aria-label="Collection name"
                        maxLength={100}
                      />
                      <input
                        className={inputClass}
                        value={draftDescription}
                        onChange={(e) => setDraftDescription(e.target.value)}
                        aria-label="Collection description"
                        maxLength={500}
                        placeholder="Description"
                      />
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setExpanded((prev) => ({ ...prev, [collection.id]: !isOpen }))}
                      className="min-w-0 flex-1 text-left"
                    >
                      <span className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-slate-100">{collection.name}</span>
                        <span className="shrink-0 rounded-full border border-slate-700 bg-slate-800/70 px-2 py-0.5 text-[11px] text-slate-300">
                          {collection.requestCount} {collection.requestCount === 1 ? "request" : "requests"}
                        </span>
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-slate-500">
                        {collection.description || "No description"}
                      </span>
                    </button>
                  )}

                  <div className="flex items-center gap-1">
                    {isEditing ? (
                      <>
                        <Button
                          size="sm"
                          variant="primary"
                          loading={savingCollection}
                          onClick={() => saveCollectionEdit(collection)}
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden />
                          Save
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setEditingId(null)} aria-label="Cancel edit">
                          <X className="h-3.5 w-3.5" aria-hidden />
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => startEdit(collection)}
                          aria-label={`Edit ${collection.name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setPendingDelete({ kind: "collection", collection, requestCount: collection.requestCount })}
                          aria-label={`Delete ${collection.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden />
                        </Button>
                      </>
                    )}
                  </div>
                </div>

                {isOpen && (
                  <div className="border-t border-slate-800/80">
                    {items.length === 0 ? (
                      <div className="px-5 py-8 text-center">
                        <p className="text-sm text-slate-400">No saved requests in this collection yet.</p>
                        <p className="mt-1 text-xs text-slate-500">
                          Use Add request below, or build one in the workspace and save it here.
                        </p>
                        <Link to="/workspace" className={buttonClass("secondary", "sm", "mt-4")}>
                          Open workspace
                        </Link>
                      </div>
                    ) : (
                      <ul className="divide-y divide-slate-800/80">
                        {items.map((item) => (
                          <li key={item.id} className="flex flex-wrap items-center gap-3 px-5 py-3 hover:bg-slate-800/30">
                            <MethodChip method={item.method} />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm text-slate-200">{item.name}</p>
                              <p className="truncate font-mono text-xs text-slate-500" title={item.url}>
                                {item.url}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Link
                                to={`/workspace?request=${item.id}`}
                                className={buttonClass("secondary", "sm")}
                                title="Load this request into the workspace"
                              >
                                <Play className="h-3.5 w-3.5" aria-hidden />
                                Open
                              </Link>
                              <Link
                                to={`/workspace?request=${item.id}&run=1`}
                                className={buttonClass("primary", "sm")}
                                title="Load and execute this request immediately"
                              >
                                <Zap className="h-3.5 w-3.5" aria-hidden />
                                Re-run
                              </Link>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setEditingRequest(item)}
                                aria-label={`Edit ${item.name}`}
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setPendingDelete({ kind: "request", request: item })}
                                aria-label={`Delete ${item.name}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden />
                              </Button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                    <AddRequestForm collectionId={collection.id} onCreated={handleRequestCreated} />
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {pendingDelete?.kind === "collection" && (
        <ConfirmDialog
          title="Delete collection"
          confirmLabel="Delete collection"
          loading={deleting}
          onCancel={() => setPendingDelete(null)}
          onConfirm={confirmDelete}
          message={
            <>
              <p>
                Delete <span className="font-medium text-slate-100">{pendingDelete.collection.name}</span>?
              </p>
              <p className="mt-2">
                This also permanently deletes{" "}
                <span className="font-medium text-slate-100">
                  {pendingDelete.requestCount} saved {pendingDelete.requestCount === 1 ? "request" : "requests"}
                </span>{" "}
                in this collection. This cannot be undone.
              </p>
            </>
          }
        />
      )}

      {pendingDelete?.kind === "request" && (
        <ConfirmDialog
          title="Delete saved request"
          confirmLabel="Delete request"
          loading={deleting}
          onCancel={() => setPendingDelete(null)}
          onConfirm={confirmDelete}
          message={
            <>
              <p>
                Delete <span className="font-medium text-slate-100">{pendingDelete.request.name}</span>?
              </p>
              <p className="mt-2">
                {pendingDelete.request.method} {pendingDelete.request.url} will be removed from its collection. This
                cannot be undone.
              </p>
            </>
          }
        />
      )}

      {editingRequest && (
        <RequestEditDialog
          request={editingRequest}
          onClose={() => setEditingRequest(null)}
          onSaved={handleRequestSaved}
        />
      )}

    </div>
  );
}
