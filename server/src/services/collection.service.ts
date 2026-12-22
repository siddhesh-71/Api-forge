import mongoose from "mongoose";
import { CollectionModel, type CollectionDoc } from "../models/Collection.js";
import { SavedRequestModel } from "../models/SavedRequest.js";
import type { CollectionItem, SavedRequestItem } from "../types/apiforge.js";
import { Errors } from "../lib/errors.js";
import type { CollectionCreateInput, CollectionUpdateInput } from "../validators/collection.schema.js";
import { toCollectionItem, toSavedRequestItem } from "./mappers.js";

async function countRequests(collectionId: string): Promise<number> {
  return SavedRequestModel.countDocuments({ collectionId });
}

async function assertNameAvailable(userId: string, name: string, excludeId?: string): Promise<void> {
  const nameLower = name.trim().toLowerCase();
  const filter: Record<string, unknown> = { userId, nameLower };
  if (excludeId) {
    filter._id = { $ne: excludeId };
  }

  const existing = await CollectionModel.findOne(filter).select("_id").lean();
  if (existing) {
    throw Errors.conflict(`You already have a collection named "${name.trim()}".`);
  }
}

/** Loads a collection and enforces ownership. Returns 404 if missing, 403 if owned by someone else. */
export async function getOwnedCollection(userId: string, id: string): Promise<CollectionDoc> {
  const doc = await CollectionModel.findById(id);
  if (!doc) {
    throw Errors.notFound("Collection not found.");
  }
  if (doc.userId.toString() !== userId) {
    throw Errors.forbidden("You do not have access to this collection.");
  }
  return doc;
}

export async function listCollections(userId: string): Promise<CollectionItem[]> {
  const docs = await CollectionModel.find({ userId }).sort({ updatedAt: -1 });
  if (docs.length === 0) return [];

  const userObjectId = new mongoose.Types.ObjectId(userId);
  const counts = await SavedRequestModel.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
    { $match: { userId: userObjectId } },
    { $group: { _id: "$collectionId", count: { $sum: 1 } } },
  ]);

  const countMap = new Map(counts.map((c) => [c._id.toString(), c.count]));
  return docs.map((doc) => toCollectionItem(doc, countMap.get(doc._id.toString()) ?? 0));
}

export async function getCollectionDetail(
  userId: string,
  id: string,
): Promise<{ collection: CollectionItem; requests: SavedRequestItem[] }> {
  const doc = await getOwnedCollection(userId, id);
  const requestDocs = await SavedRequestModel.find({ collectionId: id }).sort({ updatedAt: -1 });

  return {
    collection: toCollectionItem(doc, requestDocs.length),
    requests: requestDocs.map(toSavedRequestItem),
  };
}

export async function createCollection(userId: string, input: CollectionCreateInput): Promise<CollectionItem> {
  await assertNameAvailable(userId, input.name);

  const doc = await CollectionModel.create({
    userId,
    name: input.name,
    nameLower: input.name.trim().toLowerCase(),
    description: input.description ?? "",
  });
  return toCollectionItem(doc, 0);
}

export async function updateCollection(
  userId: string,
  id: string,
  input: CollectionUpdateInput,
): Promise<CollectionItem> {
  await getOwnedCollection(userId, id);
  if (input.name !== undefined) {
    await assertNameAvailable(userId, input.name, id);
  }

  const patch: Record<string, unknown> = {};
  if (input.name !== undefined) {
    patch.name = input.name;
    patch.nameLower = input.name.trim().toLowerCase();
  }
  if (input.description !== undefined) {
    patch.description = input.description;
  }

  const doc = await CollectionModel.findByIdAndUpdate(id, { $set: patch }, { new: true });
  if (!doc) {
    throw Errors.notFound("Collection not found.");
  }
  return toCollectionItem(doc, await countRequests(id));
}

/** Deletes all saved requests inside the collection first, then removes the collection itself. */
export async function deleteCollection(userId: string, id: string): Promise<number> {
  await getOwnedCollection(userId, id);

  const removed = await SavedRequestModel.deleteMany({ collectionId: id, userId });
  await CollectionModel.deleteOne({ _id: id, userId });
  return removed.deletedCount ?? 0;
}
