import type { DocType, ImportMode, SegmentType, StudyItemKind } from "../schemas/entities.js";

export interface DocumentFrontmatter {
  type: "document";
  folder: string;
  slug: string;
  title?: string;
  docType?: DocType;
  mode: ImportMode;
  section?: string;
  source?: string;
  coverImageUrl?: string;
  author?: string;
  description?: string;
  publishedAt?: string;
  level?: string;
  tags?: string[];
  metadata?: Record<string, unknown>;
}

export interface ParsedSegment {
  orderInBatch: number;
  sectionTitle: string | null;
  segmentType: SegmentType;
  mediaUrl: string | null;
  enText: string;
  arTranslation: string;
  arExplanation: string;
  startLine: number;
  endLine: number;
}

export interface ParsedDocumentFile {
  type: "document";
  frontmatter: DocumentFrontmatter;
  segments: ParsedSegment[];
}

export interface StudyItemsFrontmatter {
  type: "study_items";
  folder: string;
}

export interface ParsedStudyItem {
  kind: StudyItemKind;
  trigger: string;
  id: string | null;
  content: string;
  startLine: number;
  endLine: number;
}

export interface ParsedStudyItemsFile {
  type: "study_items";
  frontmatter: StudyItemsFrontmatter;
  items: ParsedStudyItem[];
}

export interface MarkdownValidationError {
  line: number;
  blockIndex?: number;
  field?: string;
  message: string;
}

export type ParseResult<T> =
  | { ok: true; data: T }
  | { ok: false; errors: MarkdownValidationError[] };
