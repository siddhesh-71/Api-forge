import type { Response } from "express";
import type { AuthenticatedRequest } from "../middleware/auth.js";
import { ok } from "../lib/http.js";
import { parseId } from "../validators/common.js";
import { collectionCreateSchema, collectionUpdateSchema } from "../validators/collection.schema.js";
import {
  createCollection,
  deleteCollection,
  getCollectionDetail,
  listCollections,
  updateCollection,
} from "../services/collection.service.js";

export async function list(req: AuthenticatedRequest, res: Response): Promise<void> {
  const items = await listCollections(req.user!.id);
  ok(res, { items });
}

export async function create(req: AuthenticatedRequest, res: Response): Promise<void> {
  const input = collectionCreateSchema.parse(req.body);
  const created = await createCollection(req.user!.id, input);
  ok(res, created, 201);
}

export async function getById(req: AuthenticatedRequest, res: Response): Promise<void> {
  const id = parseId(String(req.params.id));
  const detail = await getCollectionDetail(req.user!.id, id);
  ok(res, detail);
}

export async function update(req: AuthenticatedRequest, res: Response): Promise<void> {
  const id = parseId(String(req.params.id));
  const input = collectionUpdateSchema.parse(req.body);
  const updated = await updateCollection(req.user!.id, id, input);
  ok(res, updated);
}

export async function remove(req: AuthenticatedRequest, res: Response): Promise<void> {
  const id = parseId(String(req.params.id));
  const removedRequests = await deleteCollection(req.user!.id, id);
  ok(res, { deleted: true, removedRequests });
}
