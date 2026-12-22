import { z } from "zod";
import { AUTH_TYPES } from "../types/apiforge.js";
import { isHttpUrl } from "../lib/url-utils.js";
import { LIMITS } from "../config/index.js";
import { httpMethodSchema, keyValueSchema, objectIdSchema, urlSchema } from "./common.js";

const savedRequestUrlSchema = urlSchema.refine(isHttpUrl, "Enter a full URL starting with http:// or https://.");

const savedRequestFields = {
  name: z.string().trim().min(1, "Request name is required.").max(120, "Name must be 120 characters or fewer."),
  method: httpMethodSchema,
  url: savedRequestUrlSchema,
  params: z.array(keyValueSchema).max(LIMITS.maxParams, "Too many query parameters.").optional(),
  headers: z.array(keyValueSchema).max(LIMITS.maxHeaders, "Too many headers.").optional(),
  body: z.string().max(LIMITS.maxBodyBytes, "Request body is too large.").optional(),
  authType: z.enum(AUTH_TYPES).optional(),
};

export const savedRequestCreateSchema = z.object({
  collectionId: objectIdSchema("Select a collection for this request."),
  ...savedRequestFields,
});

export const savedRequestUpdateSchema = z
  .object({
    collectionId: objectIdSchema("Select a valid collection.").optional(),
    ...savedRequestFields,
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update.");

export type SavedRequestCreateInput = z.infer<typeof savedRequestCreateSchema>;
export type SavedRequestUpdateInput = z.infer<typeof savedRequestUpdateSchema>;
