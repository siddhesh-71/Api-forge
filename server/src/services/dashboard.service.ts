import mongoose from "mongoose";
import { CollectionModel } from "../models/Collection.js";
import { RequestHistoryModel } from "../models/RequestHistory.js";
import { SavedRequestModel } from "../models/SavedRequest.js";
import type { DashboardStats } from "../types/apiforge.js";
import { listCollections } from "./collection.service.js";
import { toHistoryItem } from "./mappers.js";

/** Every figure is computed from the user's stored MongoDB records. Nothing is hardcoded. */
export async function getDashboardStats(userId: string): Promise<DashboardStats> {
  const userObjectId = new mongoose.Types.ObjectId(userId);

  const [savedCount, collectionCount, historyAgg, recentDocs, recentCollections] = await Promise.all([
    SavedRequestModel.countDocuments({ userId }),
    CollectionModel.countDocuments({ userId }),
    RequestHistoryModel.aggregate<{
      total: number;
      successful: number;
      avgResponseTime: number | null;
    }>([
      { $match: { userId: userObjectId } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          successful: { $sum: { $cond: [{ $eq: ["$outcome", "success"] }, 1, 0] } },
          avgResponseTime: { $avg: "$responseTime" },
        },
      },
    ]),
    RequestHistoryModel.find({ userId }).sort({ createdAt: -1, _id: -1 }).limit(8),
    listCollections(userId),
  ]);

  const totals = historyAgg[0];
  const total = totals?.total ?? 0;
  const successful = totals?.successful ?? 0;
  const average = totals?.avgResponseTime ?? null;

  return {
    totals: {
      savedRequests: savedCount,
      collections: collectionCount,
      historyAttempts: total,
      successfulAttempts: successful,
    },
    successRate: total > 0 ? Math.round((successful / total) * 100) : null,
    averageResponseTimeMs: average === null ? null : Math.round(average),
    recentActivity: recentDocs.map(toHistoryItem),
    recentCollections: recentCollections.slice(0, 5),
  };
}
