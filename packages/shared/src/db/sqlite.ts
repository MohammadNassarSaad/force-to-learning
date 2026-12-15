import { index, integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const foldersSqlite = sqliteTable("folders", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id"),
  isPublic: integer("is_public", { mode: "boolean" }).notNull().default(true),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  description: text("description"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
  deletedAt: text("deleted_at")
});

export const documentsSqlite = sqliteTable(
  "documents",
  {
    id: text("id").primaryKey(),
    folderId: text("folder_id")
      .notNull()
      .references(() => foldersSqlite.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    docType: text("doc_type").notNull(),
    source: text("source"),
    coverImageUrl: text("cover_image_url"),
    author: text("author"),
    description: text("description"),
    publishedAt: text("published_at"),
    level: text("level"),
    tags: text("tags").notNull().default("[]"),
    metadata: text("metadata").notNull().default("{}"),
    orderIndex: integer("order_index").notNull().default(0),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    deletedAt: text("deleted_at")
  },
  (table) => [
    index("idx_documents_folder").on(table.folderId, table.orderIndex),
    uniqueIndex("uq_documents_folder_slug").on(table.folderId, table.slug)
  ]
);

export const segmentsSqlite = sqliteTable(
  "segments",
  {
    id: text("id").primaryKey(),
    documentId: text("document_id")
      .notNull()
      .references(() => documentsSqlite.id, { onDelete: "cascade" }),
    orderIndex: integer("order_index").notNull(),
    sectionTitle: text("section_title"),
    isHeading: integer("is_heading").notNull().default(0),
    segmentType: text("segment_type").notNull().default("text"),
    mediaUrl: text("media_url"),
    enText: text("en_text").notNull(),
    arTranslation: text("ar_translation").notNull(),
    arExplanation: text("ar_explanation").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    deletedAt: text("deleted_at")
  },
  (table) => [
    index("idx_segments_doc_order").on(table.documentId, table.orderIndex),
    index("idx_segments_doc_section").on(table.documentId, table.sectionTitle, table.orderIndex),
    index("idx_segments_doc_heading").on(table.documentId, table.isHeading, table.orderIndex)
  ]
);

export const highlightsSqlite = sqliteTable(
  "highlights",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    segmentId: text("segment_id")
      .notNull()
      .references(() => segmentsSqlite.id, { onDelete: "cascade" }),
    selectedText: text("selected_text").notNull(),
    startOffset: integer("start_offset").notNull(),
    endOffset: integer("end_offset").notNull(),
    color: text("color").notNull(),
    note: text("note"),
    isDirty: integer("is_dirty").notNull().default(0),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    deletedAt: text("deleted_at")
  },
  (table) => [
    index("idx_highlights_segment").on(table.segmentId),
    index("idx_highlights_user").on(table.userId, table.updatedAt)
  ]
);

export const studyItemsSqlite = sqliteTable(
  "study_items",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    folderId: text("folder_id")
      .notNull()
      .references(() => foldersSqlite.id, { onDelete: "cascade" }),
    documentId: text("document_id").references(() => documentsSqlite.id, { onDelete: "set null" }),
    segmentId: text("segment_id").references(() => segmentsSqlite.id, { onDelete: "set null" }),
    kind: text("kind").notNull(),
    triggerText: text("trigger_text").notNull(),
    contextText: text("context_text"),
    content: text("content"),
    status: text("status").notNull().default("pending"),
    payload: text("payload").notNull().default("{}"),
    isDirty: integer("is_dirty").notNull().default(0),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    deletedAt: text("deleted_at")
  },
  (table) => [
    index("idx_study_items_folder_kind_status").on(table.folderId, table.kind, table.status),
    index("idx_study_items_user_updated").on(table.userId, table.updatedAt)
  ]
);

export const syncMetaSqlite = sqliteTable("sync_meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull()
});

export const readingProgressSqlite = sqliteTable("reading_progress", {
  documentId: text("document_id")
    .primaryKey()
    .references(() => documentsSqlite.id, { onDelete: "cascade" }),
  lastSegmentId: text("last_segment_id"),
  lastSegmentIndex: integer("last_segment_index").notNull().default(0),
  scrollOffset: real("scroll_offset").notNull().default(0),
  progressPercent: integer("progress_percent").notNull().default(0),
  furthestSegmentId: text("furthest_segment_id"),
  furthestSegmentIndex: integer("furthest_segment_index").notNull().default(0),
  furthestScrollOffset: real("furthest_scroll_offset").notNull().default(0),
  maxProgressPercent: integer("max_progress_percent").notNull().default(0),
  bookmarkSegmentId: text("bookmark_segment_id"),
  bookmarkSegmentIndex: integer("bookmark_segment_index"),
  isDirty: integer("is_dirty").notNull().default(0),
  updatedAt: text("updated_at").notNull()
});
