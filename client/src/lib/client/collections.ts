import { apiRequest, errorInfo } from "./api-client";
import type { CollectionItem, SavedRequestItem } from "@/types/apiforge";

export interface CollectionsData {
  collections: CollectionItem[];
  requests: SavedRequestItem[];
  /** One entry per failed endpoint; empty when both loads succeeded. */
  loadErrors: string[];
}

/**
 * Loads the two lists every collections UI needs, independently of each other.
 * A failure in one endpoint never blanks the other list: each result is settled
 * separately and failures are reported as messages instead of being swallowed.
 */
export async function loadCollectionsData(): Promise<CollectionsData> {
  const results = await Promise.allSettled([
    apiRequest<{ items: CollectionItem[] }>("/api/collections"),
    apiRequest<{ items: SavedRequestItem[] }>("/api/requests"),
  ]);

  const data: CollectionsData = { collections: [], requests: [], loadErrors: [] };

  const collectionResult = results[0];
  if (collectionResult.status === "fulfilled") {
    data.collections = collectionResult.value.items;
  } else {
    data.loadErrors.push(`Collections: ${errorInfo(collectionResult.reason).message}`);
  }

  const requestResult = results[1];
  if (requestResult.status === "fulfilled") {
    data.requests = requestResult.value.items;
  } else {
    data.loadErrors.push(`Saved requests: ${errorInfo(requestResult.reason).message}`);
  }

  return data;
}
