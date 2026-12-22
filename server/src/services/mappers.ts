import type { CollectionDoc } from "../models/Collection.js";
import type { RequestHistoryDoc } from "../models/RequestHistory.js";
import type { SavedRequestDoc } from "../models/SavedRequest.js";
import type { UserDoc } from "../models/User.js";
import type {
  ApiUser,
  CollectionItem,
  HistoryItem,
  KeyValueItem,
  SavedRequestItem,
} from "../types/apiforge.js";

function toIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return new Date(String(value)).toISOString();
}

export function toApiUser(doc: UserDoc): ApiUser {
  return {
    id: doc._id.toString(),
    name: doc.name,
    email: doc.email,
    createdAt: toIso(doc.createdAt),
  };
}

export function toCollectionItem(doc: CollectionDoc, requestCount: number): CollectionItem {
  return {
    id: doc._id.toString(),
    name: doc.name,
    description: doc.description ?? "",
    requestCount,
    createdAt: toIso(doc.createdAt),
    updatedAt: toIso(doc.updatedAt),
  };
}

export function toSavedRequestItem(doc: SavedRequestDoc): SavedRequestItem {
  const params: KeyValueItem[] = (doc.params ?? []).map((p) => ({
    key: p.key,
    value: p.value,
    enabled: p.enabled,
  }));
  const headers: KeyValueItem[] = (doc.headers ?? []).map((h) => ({
    key: h.key,
    value: h.value,
    enabled: h.enabled,
  }));

  return {
    id: doc._id.toString(),
    collectionId: doc.collectionId.toString(),
    name: doc.name,
    method: doc.method,
    url: doc.url,
    params,
    headers,
    body: doc.body ?? "",
    authType: doc.authType ?? "none",
    createdAt: toIso(doc.createdAt),
    updatedAt: toIso(doc.updatedAt),
  };
}

export function toHistoryItem(doc: RequestHistoryDoc): HistoryItem {
  return {
    id: doc._id.toString(),
    method: doc.method,
    url: doc.url,
    statusCode: doc.statusCode ?? null,
    responseTime: doc.responseTime ?? null,
    responseSize: doc.responseSize ?? null,
    outcome: doc.outcome,
    errorMessage: doc.errorMessage ?? null,
    createdAt: toIso(doc.createdAt),
  };
}
