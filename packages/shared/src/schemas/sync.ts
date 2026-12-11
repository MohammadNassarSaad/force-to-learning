import { z } from "zod";
import { isoTimestampSchema } from "./common.js";
import {
  documentSchema,
  folderSchema,
  highlightSchema,
  readingProgressSchema,
  segmentSchema,
  studyItemSchema
} from "./entities.js";

export const syncPushRequestSchema = z.object({
  highlights: z.array(highlightSchema).default([]),
  study_items: z.array(studyItemSchema).default([]),
  reading_progress: z.array(readingProgressSchema).default([])
});
export type SyncPushRequest = z.infer<typeof syncPushRequestSchema>;

export const syncPushResponseSchema = z.object({
  synced_highlight_ids: z.array(z.string().uuid()),
  synced_study_item_ids: z.array(z.string().uuid()),
  synced_reading_progress_doc_ids: z.array(z.string().uuid()).optional().default([]),
  server_time: isoTimestampSchema
});
export type SyncPushResponse = z.infer<typeof syncPushResponseSchema>;

export const syncPullRequestSchema = z.object({
  last_synced_at: isoTimestampSchema.nullable(),
  cursor: z.number().int().min(0).optional(),
  limit: z.number().int().min(50).max(1000).optional()
});
export type SyncPullRequest = z.infer<typeof syncPullRequestSchema>;

export const syncPullResponseSchema = z.object({
  folders: z.array(folderSchema),
  documents: z.array(documentSchema),
  segments: z.array(segmentSchema),
  highlights: z.array(highlightSchema),
  study_items: z.array(studyItemSchema),
  reading_progress: z.array(readingProgressSchema).optional().default([]),
  server_time: isoTimestampSchema,
  has_more: z.boolean().optional(),
  next_cursor: z.number().int().min(0).nullable().optional()
});
export type SyncPullResponse = z.infer<typeof syncPullResponseSchema>;
