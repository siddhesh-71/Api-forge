import mongoose, { Schema, type InferSchemaType, type HydratedDocument } from "mongoose";

const collectionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true },
    nameLower: { type: String, required: true, lowercase: true, trim: true },
    description: { type: String, default: "" },
  },
  { timestamps: true },
);

collectionSchema.index({ userId: 1, nameLower: 1 }, { unique: true });

export type CollectionAttrs = InferSchemaType<typeof collectionSchema>;
export type CollectionDoc = HydratedDocument<CollectionAttrs>;

export const CollectionModel = mongoose.model<CollectionAttrs>("Collection", collectionSchema);
