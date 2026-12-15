import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid
} from "drizzle-orm/pg-core";

export const foldersPg = pgTable("folders", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id"),
  isPublic: boolean("is_public").notNull().default(true),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  description: text("description"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true })
});

export const documentsPg = pgTable(
  "documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    folderId: uuid("folder_id")
      .notNull()
      .references(() => foldersPg.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    docType: text("doc_type").notNull(),
    source: text("source"),
    coverImageUrl: text("cover_image_url"),
    author: text("author"),
    description: text("description"),
    publishedAt: text("published_at"),
    level: text("level"),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    orderIndex: integer("order_index").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true })
  },
  (table) => [
    index("idx_documents_folder").on(table.folderId, table.orderIndex),
    uniqueIndex("uq_documents_folder_slug").on(table.folderId, table.slug)
  ]
);

export const segmentsPg = pgTable(
  "segments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documentsPg.id, { onDelete: "cascade" }),
    orderIndex: integer("order_index").notNull(),
    sectionTitle: text("section_title"),
    isHeading: boolean("is_heading").notNull().default(false),
    segmentType: text("segment_type").notNull().default("text"),
    mediaUrl: text("media_url"),
    enText: text("en_text").notNull(),
    arTranslation: text("ar_translation").notNull(),
    arExplanation: text("ar_explanation").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true })
  },
  (table) => [
    index("idx_segments_doc_order").on(table.documentId, table.orderIndex),
    index("idx_segments_doc_section").on(table.documentId, table.sectionTitle, table.orderIndex),
    index("idx_segments_doc_heading").on(table.documentId, table.isHeading, table.orderIndex)
  ]
);

export const highlightsPg = pgTable(
  "highlights",
  {
    id: uuid("id").primaryKey(),
    userId: uuid("user_id").notNull(),
    segmentId: uuid("segment_id")
      .notNull()
      .references(() => segmentsPg.id, { onDelete: "cascade" }),
    selectedText: text("selected_text").notNull(),
    startOffset: integer("start_offset").notNull(),
    endOffset: integer("end_offset").notNull(),
    color: text("color").notNull(),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true })
  },
  (table) => [
    index("idx_highlights_segment").on(table.segmentId),
    index("idx_highlights_user").on(table.userId, table.updatedAt)
  ]
);

export const studyItemsPg = pgTable(
  "study_items",
  {
    id: uuid("id").primaryKey(),
    userId: uuid("user_id").notNull(),
    folderId: uuid("folder_id")
      .notNull()
      .references(() => foldersPg.id, { onDelete: "cascade" }),
    documentId: uuid("document_id").references(() => documentsPg.id, { onDelete: "set null" }),
    segmentId: uuid("segment_id").references(() => segmentsPg.id, { onDelete: "set null" }),
    kind: text("kind").notNull(),
    triggerText: text("trigger_text").notNull(),
    contextText: text("context_text"),
    content: text("content"),
    status: text("status").notNull().default("pending"),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true })
  },
  (table) => [
    index("idx_study_items_folder_kind_status").on(table.folderId, table.kind, table.status),
    index("idx_study_items_user_updated").on(table.userId, table.updatedAt)
  ]
);

export const readingProgressPg = pgTable(
  "reading_progress",
  {
    userId: uuid("user_id").notNull(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documentsPg.id, { onDelete: "cascade" }),
    lastSegmentId: uuid("last_segment_id").references(() => segmentsPg.id, {
      onDelete: "set null"
    }),
    lastSegmentIndex: integer("last_segment_index").notNull().default(0),
    scrollOffset: doublePrecision("scroll_offset").notNull().default(0),
    progressPercent: integer("progress_percent").notNull().default(0),
    furthestSegmentId: uuid("furthest_segment_id").references(() => segmentsPg.id, {
      onDelete: "set null"
    }),
    furthestSegmentIndex: integer("furthest_segment_index").notNull().default(0),
    furthestScrollOffset: doublePrecision("furthest_scroll_offset").notNull().default(0),
    maxProgressPercent: integer("max_progress_percent").notNull().default(0),
    bookmarkSegmentId: uuid("bookmark_segment_id").references(() => segmentsPg.id, {
      onDelete: "set null"
    }),
    bookmarkSegmentIndex: integer("bookmark_segment_index"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.documentId] }),
    index("idx_reading_progress_user_updated").on(table.userId, table.updatedAt)
  ]
);
