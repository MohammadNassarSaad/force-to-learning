import Dexie, { type Table } from "dexie";

export interface LocalFolder {
  id: string;
  ownerId: string | null;
  isPublic: boolean;
  slug: string;
  title: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface LocalDocument {
  id: string;
  folderId: string;
  slug: string;
  title: string;
  docType: "article" | "book" | "course";
  source: string | null;
  coverImageUrl?: string | null;
  author?: string | null;
  description?: string | null;
  publishedAt?: string | null;
  level?: string | null;
  tags?: string[];
  metadata?: Record<string, unknown>;
  orderIndex: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface LocalSegment {
  id: string;
  documentId: string;
  orderIndex: number;
  sectionTitle: string | null;
  isHeading: number;
  segmentType: string;
  mediaUrl: string | null;
  enText: string;
  arTranslation: string;
  arExplanation: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface LocalHighlight {
  id: string;
  userId: string;
  segmentId: string;
  selectedText: string;
  startOffset: number;
  endOffset: number;
  color: string;
  note: string | null;
  isDirty: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface LocalStudyItem {
  id: string;
  userId: string;
  folderId: string;
  documentId: string | null;
  segmentId: string | null;
  kind: string;
  triggerText: string;
  contextText: string | null;
  content: string | null;
  status: string;
  payload: string;
  isDirty: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface LocalReadingProgress {
  documentId: string;
  lastSegmentId: string | null;
  lastSegmentIndex: number;
  scrollOffset: number;
  progressPercent: number;
  furthestSegmentId: string | null;
  furthestSegmentIndex: number;
  furthestScrollOffset: number;
  maxProgressPercent: number;
  bookmarkSegmentId: string | null;
  bookmarkSegmentIndex: number | null;
  isDirty?: number;
  updatedAt: string;
}

export interface LocalSyncMeta {
  key: string;
  value: string;
}

export interface LocalMediaCache {
  url: string;
  blob: Blob;
  mimeType: string;
  cachedAt: string;
}

export class ForceToLearningWebDB extends Dexie {
  folders!: Table<LocalFolder, string>;
  documents!: Table<LocalDocument, string>;
  segments!: Table<LocalSegment, string>;
  highlights!: Table<LocalHighlight, string>;
  studyItems!: Table<LocalStudyItem, string>;
  readingProgress!: Table<LocalReadingProgress, string>;
  syncMeta!: Table<LocalSyncMeta, string>;
  mediaCache!: Table<LocalMediaCache, string>;

  constructor(dbName = "force_to_learning_web") {
    super(dbName);
    this.version(1).stores({
      folders: "id, slug, updatedAt, deletedAt",
      documents: "id, folderId, orderIndex, updatedAt, deletedAt",
      segments: "id, documentId, [documentId+orderIndex], updatedAt, deletedAt",
      highlights: "id, segmentId, userId, isDirty, updatedAt, deletedAt",
      studyItems: "id, folderId, [folderId+kind], [folderId+status], documentId, segmentId, isDirty, updatedAt, deletedAt",
      readingProgress: "documentId, updatedAt",
      syncMeta: "key",
      mediaCache: "url, cachedAt"
    });
    this.version(2)
      .stores({
        readingProgress: "documentId, isDirty, updatedAt"
      })
      .upgrade((tx) =>
        tx
          .table("readingProgress")
          .toCollection()
          .modify((row: LocalReadingProgress) => {
            if (typeof row.isDirty !== "number") {
              row.isDirty = 1;
            }
          })
      );
  }
}

export const webDb = new ForceToLearningWebDB();
