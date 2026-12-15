import { z } from "zod";
import { isoTimestampSchema, slugSchema, syncTimestampsSchema, uuidSchema } from "./common.js";

export const DOC_TYPES = ["article", "book", "course"] as const;
export const docTypeSchema = z.enum(DOC_TYPES);
export type DocType = z.infer<typeof docTypeSchema>;

export const IMPORT_MODES = ["create", "append", "replace"] as const;
export const importModeSchema = z.enum(IMPORT_MODES);
export type ImportMode = z.infer<typeof importModeSchema>;

export const SEGMENT_TYPES = ["text", "image", "code", "video"] as const;
export const segmentTypeSchema = z.enum(SEGMENT_TYPES);
export type SegmentType = z.infer<typeof segmentTypeSchema>;

export const STUDY_ITEM_KINDS = ["explanation", "example", "saved"] as const;
export const studyItemKindSchema = z.enum(STUDY_ITEM_KINDS);
export type StudyItemKind = z.infer<typeof studyItemKindSchema>;

export const STUDY_ITEM_STATUSES = ["pending", "processing", "ready", "failed"] as const;
export const studyItemStatusSchema = z.enum(STUDY_ITEM_STATUSES);
export type StudyItemStatus = z.infer<typeof studyItemStatusSchema>;

export const HIGHLIGHT_COLORS = ["yellow", "green", "blue", "pink", "purple"] as const;
export const highlightColorSchema = z.enum(HIGHLIGHT_COLORS);
export type HighlightColor = z.infer<typeof highlightColorSchema>;

export const folderSchema = z
  .object({
    id: uuidSchema,
    owner_id: uuidSchema.nullable(),
    is_public: z.boolean(),
    slug: slugSchema,
    title: z.string().min(1),
    description: z.string().nullable()
  })
  .merge(syncTimestampsSchema);
export type Folder = z.infer<typeof folderSchema>;

export const documentSchema = z
  .object({
    id: uuidSchema,
    folder_id: uuidSchema,
    slug: slugSchema,
    title: z.string().min(1),
    doc_type: docTypeSchema,
    source: z.string().nullable(),
    cover_image_url: z.string().nullable().optional(),
    author: z.string().nullable().optional(),
    description: z.string().nullable().optional(),
    published_at: z.string().nullable().optional(),
    level: z.string().nullable().optional(),
    tags: z.array(z.string()).optional(),
    metadata: z.record(z.unknown()).optional(),
    order_index: z.number().int().min(0)
  })
  .merge(syncTimestampsSchema);
export type Document = z.infer<typeof documentSchema>;

export const segmentSchema = z
  .object({
    id: uuidSchema,
    document_id: uuidSchema,
    order_index: z.number().int().min(1),
    section_title: z.string().nullable(),
    is_heading: z.boolean().optional(),
    segment_type: segmentTypeSchema.optional().default("text"),
    media_url: z.string().nullable().optional().default(null),
    en_text: z.string().min(1),
    ar_translation: z.string().min(1),
    ar_explanation: z.string().min(1)
  })
  .merge(syncTimestampsSchema);
export type Segment = z.infer<typeof segmentSchema>;

export const highlightSchema = z
  .object({
    id: uuidSchema,
    user_id: uuidSchema,
    segment_id: uuidSchema,
    selected_text: z.string().min(1),
    start_offset: z.number().int().min(0),
    end_offset: z.number().int().min(1),
    color: highlightColorSchema,
    note: z.string().nullable()
  })
  .merge(syncTimestampsSchema)
  .refine((val) => val.end_offset > val.start_offset, {
    message: "end_offset must be greater than start_offset",
    path: ["end_offset"]
  });
export type Highlight = z.infer<typeof highlightSchema>;

export const studyItemSchema = z
  .object({
    id: uuidSchema,
    user_id: uuidSchema,
    folder_id: uuidSchema,
    document_id: uuidSchema.nullable(),
    segment_id: uuidSchema.nullable(),
    kind: z.string().min(1),
    trigger_text: z.string().min(1),
    context_text: z.string().nullable(),
    content: z.string().nullable(),
    status: studyItemStatusSchema,
    payload: z.record(z.unknown()).default({})
  })
  .merge(syncTimestampsSchema);
export type StudyItem = z.infer<typeof studyItemSchema>;

export const readingProgressSchema = z.object({
  user_id: uuidSchema.optional(),
  document_id: uuidSchema,
  last_segment_id: uuidSchema.nullable(),
  last_segment_index: z.number().int().min(0),
  scroll_offset: z.number().min(0),
  progress_percent: z.number().int().min(0).max(100),
  furthest_segment_id: uuidSchema.nullable(),
  furthest_segment_index: z.number().int().min(0),
  furthest_scroll_offset: z.number().min(0),
  max_progress_percent: z.number().int().min(0).max(100),
  bookmark_segment_id: uuidSchema.nullable(),
  bookmark_segment_index: z.number().int().min(0).nullable(),
  updated_at: isoTimestampSchema
});
export type ReadingProgress = z.infer<typeof readingProgressSchema>;
