import type { Response } from "express";
import type { AuthenticatedRequest } from "../middleware/auth.js";
import { ok } from "../lib/http.js";
import { parseId } from "../validators/common.js";
import { savedRequestCreateSchema, savedRequestUpdateSchema } from "../validators/saved-request.schema.js";
import {
  createRequest,
  deleteRequest,
  getRequest,
  listRequests,
  updateRequest,
} from "../services/request.service.js";

export async function list(req: AuthenticatedRequest, res: Response): Promise<void> {
  const rawCollectionId = typeof req.query.collectionId === "string" ? req.query.collectionId : undefined;
  const collectionId = rawCollectionId ? parseId(rawCollectionId) : undefined;
  const items = await listRequests(req.user!.id, collectionId);
  ok(res, { items });
}

export async function create(req: AuthenticatedRequest, res: Response): Promise<void> {
  const input = savedRequestCreateSchema.parse(req.body);
  const created = await createRequest(req.user!.id, input);
  ok(res, created, 201);
}

export async function getById(req: AuthenticatedRequest, res: Response): Promise<void> {
  const id = parseId(String(req.params.id));
  const item = await getRequest(req.user!.id, id);
  ok(res, item);
}

export async function update(req: AuthenticatedRequest, res: Response): Promise<void> {
  const id = parseId(String(req.params.id));
  const input = savedRequestUpdateSchema.parse(req.body);
  const updated = await updateRequest(req.user!.id, id, input);
  ok(res, updated);
}

export async function remove(req: AuthenticatedRequest, res: Response): Promise<void> {
  const id = parseId(String(req.params.id));
  await deleteRequest(req.user!.id, id);
  ok(res, { deleted: true });
}
