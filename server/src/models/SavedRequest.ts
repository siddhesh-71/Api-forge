import mongoose, { Schema, type InferSchemaType, type HydratedDocument } from "mongoose";
import { AUTH_TYPES, HTTP_METHODS } from "../types/apiforge.js";

const keyValueSchema = new Schema(
  {
    key: { type: String, default: "" },
    value: { type: String, default: "" },
    enabled: { type: Boolean, default: true },
  },
  { _id: false },
);

const savedRequestSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    collectionId: { type: Schema.Types.ObjectId, ref: "Collection", required: true, index: true },
    name: { type: String, required: true, trim: true },
    method: { type: String, enum: HTTP_METHODS, required: true },
    url: { type: String, required: true },
    params: { type: [keyValueSchema], default: [] },
    headers: { type: [keyValueSchema], default: [] },
    body: { type: String, default: "" },
    // Only the auth *type* is persisted. Credentials are never stored.
    authType: { type: String, enum: AUTH_TYPES, default: "none" },
  },
  { timestamps: true },
);

export type SavedRequestAttrs = InferSchemaType<typeof savedRequestSchema>;
export type SavedRequestDoc = HydratedDocument<SavedRequestAttrs>;

export const SavedRequestModel = mongoose.model<SavedRequestAttrs>("SavedRequest", savedRequestSchema);
