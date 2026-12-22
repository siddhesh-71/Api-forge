"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Check, ChevronDown, ChevronRight, Folder, FolderOpen, History, Plus, Trash2, Zap } from "lucide-react";
import { apiRequest, errorInfo } from "@/lib/client/api-client";
import { loadCollectionsData } from "@/lib/client/collections";
import type { CollectionItem, HistoryItem, SavedRequestItem } from "@/types/apiforge";
import { METHOD_TEXT_CLASS } from "@/lib/format";
import { Button, inputClass } from "@/components/ui";
import { ConfirmDialog } from "@/components/ui/Modal";
import { HistoryPanel } from "./HistoryPanel";

interface WorkspaceSidebarProps {
  refreshKey: number;
  activeRequestId: string | null;
  onOpenRequest: (item: SavedRequestItem) => void;
  onReRunRequest: (item: SavedRequestItem) => void;
  onOpenHistory: (item: HistoryItem) => void;
  onRequestDeleted: (id: string) => void;
}

type SidebarTab = "collections" | "history";

export function WorkspaceSidebar({
  refreshKey,
  activeRequestId,
  onOpenRequest,
  onReRunRequest,
  onOpenHistory,
  onRequestDeleted,
}: WorkspaceSidebarProps) {
  const [tab, setTab] = useState<SidebarTab>("collections");

  return (
    <aside className="flex max-h-[40vh] w-full shrink-0 flex-col border-b border-slate-800 bg-[#0a0f1b] lg:h-screen lg:max-h-none lg:w-72 lg:border-b-0 lg:border-r">
      <div className="flex gap-1 border-b border-slate-800 p-2" role="tablist" aria-label="Sidebar">
        <SidebarTabButton
          active={tab === "collections"}
          onClick={() => setTab("collections")}
          icon={<Folder className="h-3.5 w-3.5" />}
          label="Collections"
        />
        <SidebarTabButton
          active={tab === "history"}
          onClick={() => setTab("history")}
          icon={<History className="h-3.5 w-3.5" />}
          label="History"
        />
      </div>

      {tab === "collections" ? (
        <CollectionsTree
          refreshKey={refreshKey}
          activeRequestId={activeRequestId}
          onOpenRequest={onOpenRequest}
          onReRunRequest={onReRunRequest}
          onRequestDeleted={onRequestDeleted}
        />
      ) : (
        <HistoryPanel refreshKey={refreshKey} onSelect={onOpenHistory} />
      )}
    </aside>
  );
}

function SidebarTabButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition ${
        active ? "bg-slate-800 text-slate-100" : "text-slate-500 hover:text-slate-300"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function CollectionsTree({
  refreshKey,
  activeRequestId,
  onOpenRequest,
  onReRunRequest,
  onRequestDeleted,
}: {
  refreshKey: number;
  activeRequestId: string | null;
  onOpenRequest: (item: SavedRequestItem) => void;
  onReRunRequest: (item: SavedRequestItem) => void;
  onRequestDeleted: (id: string) => void;
}) {
  const [collections, setCollections] = useState<CollectionItem[]>([]);
  const [requests, setRequests] = useState<SavedRequestItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [localVersion, setLocalVersion] = useState(0);
  const [newName, setNewName] = useState("");
  const [pendingDelete, setPendingDelete] = useState<SavedRequestItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  // Tracks which (refreshKey, localVersion) pair has finished loading, so the spinner can
  // be derived without calling setState synchronously inside the effect.
  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  const loadKey = `${refreshKey}:${localVersion}`;
  const loading = loadedKey !== loadKey;
  // Only show the "No collections yet" hint when the list actually loaded.
  const showEmptyHint = !loading && !error && collections.length === 0;

  useEffect(() => {
    let cancelled = false;

    async function load() {
      // Shared helper: independent loads, so a failure in one endpoint cannot blank the other list.
      const data = await loadCollectionsData();
      if (cancelled) return;

      setCollections(data.collections);
      setRequests(data.requests);
      setError(data.loadErrors.length > 0 ? data.loadErrors.join(" ") : null);
      // Built from refreshKey/localVersion rather than the derived loadKey, so the effect
      // does not need loadKey in its dependency array.
      setLoadedKey(`${refreshKey}:${localVersion}`);
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [refreshKey, localVersion]);

  async function createCollection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = newName.trim();
    if (!name) return;
    try {
      await apiRequest("/api/collections", { method: "POST", body: { name } });
      setNewName("");
      setLocalVersion((v) => v + 1);
    } catch (err) {
      setError(errorInfo(err).message);
    }
  }

  async function confirmDeleteRequest() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/requests/${pendingDelete.id}`, { method: "DELETE" });
      onRequestDeleted(pendingDelete.id);
      setPendingDelete(null);
      setLocalVersion((v) => v + 1);
    } catch (err) {
      setError(errorInfo(err).message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <form onSubmit={createCollection} className="flex gap-2 border-b border-slate-800 p-3">
        <input
          className={`${inputClass} h-8`}
          value={newName}
          onChange={(event) => setNewName(event.target.value)}
          placeholder="New collection"
          maxLength={100}
          aria-label="New collection name"
        />
        <Button type="submit" size="sm" variant="secondary" disabled={!newName.trim()} aria-label="Create collection">
          <Plus className="h-3.5 w-3.5" aria-hidden />
        </Button>
      </form>

      {error && <p className="px-3 pt-2 text-xs text-rose-300">{error}</p>}

      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {loading ? (
          <p className="p-2 text-xs text-slate-500">Loading...</p>
        ) : showEmptyHint ? (
          <p className="p-2 text-xs leading-relaxed text-slate-500">
            No collections yet. Create one above, then use Save to store requests in it.
          </p>
        ) : (
          collections.map((collection) => {
            const items = requests.filter((request) => request.collectionId === collection.id);
            const isCollapsed = collapsed[collection.id] ?? false;
            return (
              <div key={collection.id} className="mb-1">
                <button
                  type="button"
                  onClick={() => setCollapsed((prev) => ({ ...prev, [collection.id]: !isCollapsed }))}
                  className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm text-slate-200 hover:bg-slate-800/60"
                >
                  {isCollapsed ? (
                    <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
                  )}
                  {isCollapsed ? (
                    <Folder className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <FolderOpen className="h-3.5 w-3.5 text-emerald-400" />
                  )}
                  <span className="min-w-0 flex-1 truncate">{collection.name}</span>
                  <span className="text-xs text-slate-500">{items.length}</span>
                </button>

                {!isCollapsed &&
                  (items.length === 0 ? (
                    <p className="ml-5 px-2 py-1 text-[11px] text-slate-600">No saved requests</p>
                  ) : (
                    items.map((item) => {
                      const active = activeRequestId === item.id;
                      return (
                        <div
                          key={item.id}
                          className={`group ml-5 flex items-center gap-1 rounded px-2 py-1 ${
                            active ? "bg-emerald-500/10 ring-1 ring-emerald-500/30" : "hover:bg-slate-800/60"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onOpenRequest(item)}
                            className="flex min-w-0 flex-1 items-center gap-2 py-0.5 text-left"
                            title="Load this request into the builder"
                          >
                            <span
                              className={`w-11 shrink-0 font-mono text-[10px] font-semibold ${METHOD_TEXT_CLASS[item.method]}`}
                            >
                              {item.method}
                            </span>
                            <span className="truncate text-xs text-slate-300">{item.name}</span>
                            {active && <Check className="ml-auto h-3 w-3 shrink-0 text-emerald-400" aria-hidden />}
                          </button>
                          <button
                            type="button"
                            onClick={() => onReRunRequest(item)}
                            aria-label={`Re-run ${item.name}`}
                            title="Load and execute this request"
                            className="grid h-6 w-6 shrink-0 place-items-center rounded text-slate-500 opacity-0 hover:text-emerald-300 group-hover:opacity-100"
                          >
                            <Zap className="h-3 w-3" aria-hidden />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(item)}
                            aria-label={`Delete ${item.name}`}
                            title="Delete this saved request"
                            className="grid h-6 w-6 shrink-0 place-items-center rounded text-slate-500 opacity-0 hover:text-rose-300 group-hover:opacity-100"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden />
                          </button>
                        </div>
                      );
                    })
                  ))}
              </div>
            );
          })
        )}
      </div>

      {pendingDelete && (
        <ConfirmDialog
          title="Delete saved request"
          confirmLabel="Delete request"
          loading={deleting}
          onCancel={() => setPendingDelete(null)}
          onConfirm={confirmDeleteRequest}
          message={
            <>
              <p>
                Delete <span className="font-medium text-slate-100">{pendingDelete.name}</span>?
              </p>
              <p className="mt-2">This removes the saved request from its collection. This cannot be undone.</p>
            </>
          }
        />
      )}
    </div>
  );
}
