import { z } from "zod";
import { LIMITS } from "../config/index.js";
import { httpMethodSchema, keyValueSchema, urlSchema } from "./common.js";

export const executePayloadSchema = z.object({
  method: httpMethodSchema,
  url: urlSchema,
  params: z.array(keyValueSchema).max(LIMITS.maxParams, "Too many query parameters.").optional(),
  headers: z.array(keyValueSchema).max(LIMITS.maxHeaders, "Too many headers.").optional(),
  auth: z
    .discriminatedUnion("type", [
      z.object({ type: z.literal("none") }),
      z.object({
        type: z.literal("bearer"),
        token: z.string().trim().min(1, "Bearer token is required.").max(4096, "Token is too long."),
      }),
      z.object({
        type: z.literal("basic"),
        username: z.string().min(1, "Username is required.").max(512, "Username is too long."),
        password: z.string().max(512, "Password is too long."),
      }),
    ])
    .optional(),
  body: z.string().max(LIMITS.maxBodyBytes, "Request body is too large (max 256 KB).").optional(),
});

export type ExecuteInput = z.infer<typeof executePayloadSchema>;
