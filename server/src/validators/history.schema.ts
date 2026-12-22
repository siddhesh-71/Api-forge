import { z } from "zod";
import { LIMITS } from "../config/index.js";
import { httpMethodSchema } from "./common.js";

export const HISTORY_STATUS_FILTERS = ["2xx", "3xx", "4xx", "5xx", "error"] as const;
export type HistoryStatusFilter = (typeof HISTORY_STATUS_FILTERS)[number];

export const historyQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(LIMITS.historyPageSize).default(20),
  search: z.string().trim().max(200).optional(),
  method: httpMethodSchema.optional(),
  status: z.enum(HISTORY_STATUS_FILTERS).optional(),
});

export type HistoryQuery = z.infer<typeof historyQuerySchema>;
