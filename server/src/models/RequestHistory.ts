import mongoose, { Schema, type InferSchemaType, type HydratedDocument } from "mongoose";
import { HISTORY_OUTCOMES, HTTP_METHODS } from "../types/apiforge.js";

const requestHistorySchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    method: { type: String, enum: HTTP_METHODS, required: true },
    url: { type: String, required: true },
    statusCode: { type: Number, default: null },
    responseTime: { type: Number, default: null },
    responseSize: { type: Number, default: null },
    outcome: { type: String, enum: HISTORY_OUTCOMES, required: true },
    errorMessage: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

requestHistorySchema.index({ userId: 1, createdAt: -1, _id: -1 });

export type RequestHistoryAttrs = InferSchemaType<typeof requestHistorySchema>;
export type RequestHistoryDoc = HydratedDocument<RequestHistoryAttrs>;

export const RequestHistoryModel = mongoose.model<RequestHistoryAttrs>("RequestHistory", requestHistorySchema);
