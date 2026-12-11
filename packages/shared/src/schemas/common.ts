import { z } from "zod";

export const uuidSchema = z.string().uuid();

export const isoTimestampSchema = z
  .string()
  .datetime({ offset: true, message: "Must be a valid ISO-8601 timestamp with timezone offset" });

export const slugSchema = z
  .string()
  .min(1, "Slug is required")
  .max(120, "Slug must be at most 120 characters")
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase alphanumeric with hyphens (e.g. software-engineering)");

export const syncTimestampsSchema = z.object({
  created_at: isoTimestampSchema,
  updated_at: isoTimestampSchema,
  deleted_at: isoTimestampSchema.nullable()
});
