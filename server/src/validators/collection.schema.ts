import { z } from "zod";

export const collectionCreateSchema = z.object({
  name: z.string().trim().min(1, "Collection name is required.").max(100, "Name must be 100 characters or fewer."),
  description: z.string().trim().max(500, "Description must be 500 characters or fewer.").optional(),
});

export const collectionUpdateSchema = collectionCreateSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update.");

export type CollectionCreateInput = z.infer<typeof collectionCreateSchema>;
export type CollectionUpdateInput = z.infer<typeof collectionUpdateSchema>;
