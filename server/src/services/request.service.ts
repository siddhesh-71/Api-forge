import { CollectionModel } from "../models/Collection.js";
import { SavedRequestModel, type SavedRequestDoc } from "../models/SavedRequest.js";
import type { KeyValueItem, SavedRequestItem } from "../types/apiforge.js";
import { Errors } from "../lib/errors.js";
import type { SavedRequestCreateInput, SavedRequestUpdateInput } from "../validators/saved-request.schema.js";
import { getOwnedCollection } from "./collection.service.js";
import { toSavedRequestItem } from "./mappers.js";

const CREDENTIAL_HEADER_NAMES = new Set(["authorization", "proxy-authorization", "cookie"]);

/** Strips credential-bearing headers so secrets are never persisted with a saved request. */
export function sanitizeHeadersForStorage(headers: KeyValueItem[] | undefined): KeyValueItem[] {
  return (headers ?? []).filter((header) => !CREDENTIAL_HEADER_NAMES.has(header.key.trim().toLowerCase()));
}

async function touchCollection(collectionId: string): Promise<void> {
  await CollectionModel.findByIdAndUpdate(collectionId, { $set: { updatedAt: new Date() } });
}

async function getOwnedRequestDoc(userId: string, id: string): Promise<SavedRequestDoc> {
  const doc = await SavedRequestModel.findById(id);
  if (!doc) {
    throw Errors.notFound("Saved request not found.");
  }
  if (doc.userId.toString() !== userId) {
    throw Errors.forbidden("You do not have access to this request.");
  }
  return doc;
}

export async function listRequests(userId: string, collectionId?: string): Promise<SavedRequestItem[]> {
  const filter: Record<string, unknown> = { userId };
  if (collectionId) {
    filter.collectionId = collectionId;
  }

  const docs = await SavedRequestModel.find(filter).sort({ updatedAt: -1 });
  return docs.map(toSavedRequestItem);
}

export async function getRequest(userId: string, id: string): Promise<SavedRequestItem> {
  return toSavedRequestItem(await getOwnedRequestDoc(userId, id));
}

export async function createRequest(userId: string, input: SavedRequestCreateInput): Promise<SavedRequestItem> {
  await getOwnedCollection(userId, input.collectionId);

  const doc = await SavedRequestModel.create({
    userId,
    collectionId: input.collectionId,
    name: input.name,
    method: input.method,
    url: input.url,
    params: input.params ?? [],
    headers: sanitizeHeadersForStorage(input.headers),
    body: input.body ?? "",
    authType: input.authType ?? "none",
  });

  await touchCollection(input.collectionId);
  return toSavedRequestItem(doc);
}

export async function updateRequest(
  userId: string,
  id: string,
  input: SavedRequestUpdateInput,
): Promise<SavedRequestItem> {
  const existing = await getOwnedRequestDoc(userId, id);
  const existingCollectionId = existing.collectionId.toString();

  if (input.collectionId !== undefined && input.collectionId !== existingCollectionId) {
    await getOwnedCollection(userId, input.collectionId);
  }

  const patch: Record<string, unknown> = {};
  if (input.collectionId !== undefined) patch.collectionId = input.collectionId;
  if (input.name !== undefined) patch.name = input.name;
  if (input.method !== undefined) patch.method = input.method;
  if (input.url !== undefined) patch.url = input.url;
  if (input.params !== undefined) patch.params = input.params;
  if (input.headers !== undefined) patch.headers = sanitizeHeadersForStorage(input.headers);
  if (input.body !== undefined) patch.body = input.body;
  if (input.authType !== undefined) patch.authType = input.authType;

  const doc = await SavedRequestModel.findByIdAndUpdate(id, { $set: patch }, { new: true });
  if (!doc) {
    throw Errors.notFound("Saved request not found.");
  }

  const targetCollectionId = input.collectionId ?? existingCollectionId;
  await touchCollection(targetCollectionId);
  if (input.collectionId !== undefined && input.collectionId !== existingCollectionId) {
    await touchCollection(existingCollectionId);
  }

  return toSavedRequestItem(doc);
}

export async function deleteRequest(userId: string, id: string): Promise<void> {
  const existing = await getOwnedRequestDoc(userId, id);
  await SavedRequestModel.deleteOne({ _id: id, userId });
  await touchCollection(existing.collectionId.toString());
}
