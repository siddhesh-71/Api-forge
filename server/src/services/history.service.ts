import { RequestHistoryModel } from "../models/RequestHistory.js";
import type { HistoryItem, HistoryOutcome, HttpMethod, Paginated } from "../types/apiforge.js";
import { Errors } from "../lib/errors.js";
import type { HistoryQuery, HistoryStatusFilter } from "../validators/history.schema.js";
import { toHistoryItem } from "./mappers.js";

export interface HistoryRecord {
  method: HttpMethod;
  url: string;
  outcome: HistoryOutcome;
  statusCode?: number | null;
  responseTime?: number | null;
  responseSize?: number | null;
  errorMessage?: string | null;
}

const STATUS_RANGES: Record<Exclude<HistoryStatusFilter, "error">, [number, number]> = {
  "2xx": [200, 299],
  "3xx": [300, 399],
  "4xx": [400, 499],
  "5xx": [500, 599],
};

const NO_RESPONSE_OUTCOMES: HistoryOutcome[] = ["network_error", "timeout", "blocked"];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Stores one execution attempt. Only safe metadata is written: no headers, bodies or credentials. */
export async function recordHistory(userId: string, record: HistoryRecord): Promise<void> {
  await RequestHistoryModel.create({
    userId,
    method: record.method,
    url: record.url,
    outcome: record.outcome,
    statusCode: record.statusCode ?? null,
    responseTime: record.responseTime ?? null,
    responseSize: record.responseSize ?? null,
    errorMessage: record.errorMessage ?? null,
  });
}

function buildFilter(userId: string, query: HistoryQuery): Record<string, unknown> {
  const filter: Record<string, unknown> = { userId };

  if (query.search) {
    filter.url = { $regex: escapeRegex(query.search), $options: "i" };
  }
  if (query.method) {
    filter.method = query.method;
  }
  if (query.status) {
    if (query.status === "error") {
      filter.outcome = { $in: NO_RESPONSE_OUTCOMES };
    } else {
      const [min, max] = STATUS_RANGES[query.status];
      filter.statusCode = { $gte: min, $lte: max };
    }
  }

  return filter;
}

export async function listHistory(userId: string, query: HistoryQuery): Promise<Paginated<HistoryItem>> {
  const filter = buildFilter(userId, query);

  const [total, docs] = await Promise.all([
    RequestHistoryModel.countDocuments(filter),
    RequestHistoryModel.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((query.page - 1) * query.pageSize)
      .limit(query.pageSize),
  ]);

  return {
    items: docs.map(toHistoryItem),
    page: query.page,
    pageSize: query.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}

export async function getHistoryEntry(userId: string, id: string): Promise<HistoryItem> {
  const doc = await RequestHistoryModel.findById(id);
  if (!doc) {
    throw Errors.notFound("History entry not found.");
  }
  if (doc.userId.toString() !== userId) {
    throw Errors.forbidden("You do not have access to this history entry.");
  }
  return toHistoryItem(doc);
}

export async function clearHistory(userId: string): Promise<number> {
  const result = await RequestHistoryModel.deleteMany({ userId });
  return result.deletedCount ?? 0;
}
