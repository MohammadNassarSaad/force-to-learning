import { parse as parseYaml } from "yaml";
import { z } from "zod";
import { slugSchema, uuidSchema } from "../schemas/common.js";
import {
  docTypeSchema,
  importModeSchema,
  segmentTypeSchema,
  studyItemKindSchema,
  type SegmentType,
  type StudyItemKind
} from "../schemas/entities.js";
import type {
  DocumentFrontmatter,
  MarkdownValidationError,
  ParsedDocumentFile,
  ParsedSegment,
  ParsedStudyItem,
  ParsedStudyItemsFile,
  ParseResult,
  StudyItemsFrontmatter
} from "./types.js";

const tagsInputSchema = z
  .union([z.array(z.string().trim().min(1)), z.string()])
  .transform((val) =>
    Array.isArray(val)
      ? val.map((v) => v.trim()).filter(Boolean)
      : val
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean)
  );

const documentFrontmatterSchema = z
  .object({
    type: z.literal("document"),
    folder: slugSchema,
    slug: slugSchema,
    title: z.string().trim().min(1).optional(),
    doc_type: docTypeSchema.optional(),
    mode: importModeSchema.default("create"),
    section: z.string().trim().min(1).optional(),
    source: z.string().trim().min(1).optional(),
    cover_image_url: z.string().trim().min(1).optional(),
    cover: z.string().trim().min(1).optional(),
    author: z.string().trim().min(1).optional(),
    description: z.string().trim().min(1).optional(),
    published_at: z
      .union([z.string().trim().min(1), z.date()])
      .transform((v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v))
      .optional(),
    level: z.string().trim().min(1).optional(),
    tags: tagsInputSchema.optional(),
    metadata: z.record(z.unknown()).optional()
  })
  .superRefine((val, ctx) => {
    if (val.mode !== "append") {
      if (!val.title) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["title"],
          message: "title is required when mode is create or replace"
        });
      }
      if (!val.doc_type) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["doc_type"],
          message: "doc_type is required when mode is create or replace"
        });
      }
    }
  });

const studyItemsFrontmatterSchema = z.object({
  type: z.literal("study_items"),
  folder: slugSchema
});

interface RawFrontmatter {
  data: Record<string, unknown>;
  bodyStartLine: number; // 1-based line number after closing ---
  lines: string[];
}

function extractFrontmatter(input: string): ParseResult<RawFrontmatter> {
  const normalized = input.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines = normalized.split("\n");

  let firstNonEmpty = 0;
  while (firstNonEmpty < lines.length && lines[firstNonEmpty].trim() === "") {
    firstNonEmpty++;
  }

  if (firstNonEmpty >= lines.length || lines[firstNonEmpty].trim() !== "---") {
    return {
      ok: false,
      errors: [
        {
          line: firstNonEmpty + 1,
          field: "frontmatter",
          message: "Missing YAML frontmatter opening '---'"
        }
      ]
    };
  }

  let closingIndex = -1;
  for (let i = firstNonEmpty + 1; i < lines.length; i++) {
    if (lines[i].trim() === "---") {
      closingIndex = i;
      break;
    }
  }

  if (closingIndex === -1) {
    return {
      ok: false,
      errors: [
        {
          line: firstNonEmpty + 1,
          field: "frontmatter",
          message: "Unclosed YAML frontmatter: missing closing '---'"
        }
      ]
    };
  }

  const yamlText = lines.slice(firstNonEmpty + 1, closingIndex).join("\n");
  try {
    const parsed = parseYaml(yamlText);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {
        ok: false,
        errors: [
          {
            line: firstNonEmpty + 1,
            field: "frontmatter",
            message: "YAML frontmatter must be a key-value object"
          }
        ]
      };
    }
    return {
      ok: true,
      data: {
        data: parsed as Record<string, unknown>,
        bodyStartLine: closingIndex + 2, // 1-based
        lines
      }
    };
  } catch (err) {
    return {
      ok: false,
      errors: [
        {
          line: firstNonEmpty + 1,
          field: "frontmatter",
          message: `Invalid YAML frontmatter: ${err instanceof Error ? err.message : String(err)}`
        }
      ]
    };
  }
}

interface RawBlock {
  blockType: string;
  startLine: number; // 1-based
  endLine: number; // 1-based
  lines: string[];
}

function extractBlocks(
  lines: string[],
  startLine1Based: number,
  expectedBlockType: "segment" | "item"
): ParseResult<RawBlock[]> {
  const blocks: RawBlock[] = [];
  const errors: MarkdownValidationError[] = [];

  let currentBlock: { blockType: string; startLine: number; lines: string[] } | null = null;

  for (let idx = startLine1Based - 1; idx < lines.length; idx++) {
    const lineNum = idx + 1;
    const rawLine = lines[idx];
    const trimmed = rawLine.trim();

    if (trimmed.startsWith(":::")) {
      if (trimmed === ":::") {
        if (!currentBlock) {
          errors.push({
            line: lineNum,
            message: "Unexpected closing ':::' outside of any block"
          });
        } else {
          blocks.push({
            blockType: currentBlock.blockType,
            startLine: currentBlock.startLine,
            endLine: lineNum,
            lines: currentBlock.lines
          });
          currentBlock = null;
        }
        continue;
      }

      const blockType = trimmed.slice(3).trim();
      if (currentBlock) {
        errors.push({
          line: lineNum,
          message: `Nested ':::${blockType}' found before closing previous ':::${currentBlock.blockType}' (opened at line ${currentBlock.startLine})`
        });
        continue;
      }

      if (blockType !== expectedBlockType) {
        errors.push({
          line: lineNum,
          message: `Unexpected block ':::${blockType}'; expected ':::${expectedBlockType}'`
        });
      }

      currentBlock = { blockType, startLine: lineNum, lines: [] };
      continue;
    }

    if (currentBlock) {
      currentBlock.lines.push(rawLine);
    } else if (trimmed !== "" && !trimmed.startsWith("<!--")) {
      errors.push({
        line: lineNum,
        message: `Unexpected content outside ':::${expectedBlockType}' block`
      });
    }
  }

  if (currentBlock) {
    errors.push({
      line: currentBlock.startLine,
      message: `Unclosed ':::${currentBlock.blockType}' block: missing closing ':::'`
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  if (blocks.length === 0) {
    return {
      ok: false,
      errors: [
        {
          line: startLine1Based,
          message: `No ':::${expectedBlockType}' blocks found`
        }
      ]
    };
  }

  return { ok: true, data: blocks };
}

function parseSegmentBlock(
  block: RawBlock,
  blockIndex: number,
  defaultSectionTitle: string | null
): { segment?: ParsedSegment; errors: MarkdownValidationError[] } {
  const errors: MarkdownValidationError[] = [];
  let currentSection: "en" | "ar" | "ex" | null = null;
  let sectionTitle: string | null = defaultSectionTitle;
  let explicitTypeRaw: string | null = null;
  let mediaUrl: string | null = null;

  const buffers: Record<"en" | "ar" | "ex", string[]> = {
    en: [],
    ar: [],
    ex: []
  };
  const seen = new Set<"en" | "ar" | "ex">();

  for (let i = 0; i < block.lines.length; i++) {
    const lineNum = block.startLine + 1 + i;
    const rawLine = block.lines[i];
    const trimmed = rawLine.trim();

    const headingMatch = /^##\s+(en|ar|ex)\s*$/i.exec(trimmed);
    if (headingMatch) {
      const key = headingMatch[1].toLowerCase() as "en" | "ar" | "ex";
      if (seen.has(key)) {
        errors.push({
          line: lineNum,
          blockIndex,
          field: key,
          message: `Duplicate '## ${key}' section in segment #${blockIndex}`
        });
      }
      seen.add(key);
      currentSection = key;
      continue;
    }

    if (currentSection === null) {
      if (trimmed === "") continue;
      const metaMatch = /^([a-zA-Z_]+)\s*:\s*(.+)$/.exec(trimmed);
      if (metaMatch) {
        const metaKey = metaMatch[1].toLowerCase();
        const metaVal = metaMatch[2].trim().replace(/^["']|["']$/g, "");
        if (metaKey === "section") {
          sectionTitle = metaVal;
          continue;
        }
        if (metaKey === "type" || metaKey === "segment_type") {
          explicitTypeRaw = metaVal.toLowerCase();
          continue;
        }
        if (metaKey === "media" || metaKey === "media_url") {
          mediaUrl = metaVal.trim();
          continue;
        }
      }
      errors.push({
        line: lineNum,
        blockIndex,
        message: `Unexpected text before '## en' in segment #${blockIndex}`
      });
      continue;
    }

    buffers[currentSection].push(rawLine);
  }

  let segmentType: SegmentType = mediaUrl ? "image" : "text";
  if (explicitTypeRaw !== null) {
    const parsedType = segmentTypeSchema.safeParse(explicitTypeRaw);
    if (!parsedType.success) {
      errors.push({
        line: block.startLine,
        blockIndex,
        field: "type",
        message: `Segment #${blockIndex} has invalid type '${explicitTypeRaw}' (expected: text | image | code | video)`
      });
    } else {
      segmentType = parsedType.data;
    }
  }

  if ((segmentType === "image" || segmentType === "video") && (!mediaUrl || mediaUrl.length === 0)) {
    errors.push({
      line: block.startLine,
      blockIndex,
      field: "media",
      message: `Segment #${blockIndex} with type '${segmentType}' is missing non-empty 'media:' URL`
    });
  }

  if (mediaUrl && !/^(https?:\/\/\S+|\/\S+)$/i.test(mediaUrl)) {
    errors.push({
      line: block.startLine,
      blockIndex,
      field: "media",
      message: `Segment #${blockIndex} has invalid 'media' URL '${mediaUrl}'`
    });
  }

  const enText = buffers.en.join("\n").trim();
  const arTranslation = buffers.ar.join("\n").trim();
  const arExplanation = buffers.ex.join("\n").trim();

  if (!seen.has("en") || enText.length === 0) {
    errors.push({
      line: block.startLine,
      blockIndex,
      field: "en",
      message: `Segment #${blockIndex} is missing non-empty '## en' section`
    });
  }
  if (!seen.has("ar") || arTranslation.length === 0) {
    errors.push({
      line: block.startLine,
      blockIndex,
      field: "ar",
      message: `Segment #${blockIndex} is missing non-empty '## ar' section`
    });
  }
  if (!seen.has("ex") || arExplanation.length === 0) {
    errors.push({
      line: block.startLine,
      blockIndex,
      field: "ex",
      message: `Segment #${blockIndex} is missing non-empty '## ex' section`
    });
  }

  if (errors.length > 0) {
    return { errors };
  }

  return {
    segment: {
      orderInBatch: blockIndex,
      sectionTitle,
      segmentType,
      mediaUrl,
      enText,
      arTranslation,
      arExplanation,
      startLine: block.startLine,
      endLine: block.endLine
    },
    errors: []
  };
}

function parseStudyItemBlock(
  block: RawBlock,
  blockIndex: number
): { item?: ParsedStudyItem; errors: MarkdownValidationError[] } {
  const errors: MarkdownValidationError[] = [];
  let inContent = false;
  let kindRaw: string | undefined;
  let triggerRaw: string | undefined;
  let idRaw: string | undefined;
  const contentLines: string[] = [];

  for (let i = 0; i < block.lines.length; i++) {
    const lineNum = block.startLine + 1 + i;
    const rawLine = block.lines[i];
    const trimmed = rawLine.trim();

    if (!inContent) {
      if (/^##\s+content\s*$/i.test(trimmed)) {
        inContent = true;
        continue;
      }
      if (trimmed === "") continue;

      const kvMatch = /^([a-zA-Z_]+)\s*:\s*(.*)$/.exec(trimmed);
      if (!kvMatch) {
        errors.push({
          line: lineNum,
          blockIndex,
          message: `Invalid metadata line in item #${blockIndex}; expected 'key: value' or '## content'`
        });
        continue;
      }

      const key = kvMatch[1].toLowerCase();
      const value = kvMatch[2].trim();
      if (key === "kind") {
        kindRaw = value;
      } else if (key === "trigger") {
        triggerRaw = value;
      } else if (key === "id") {
        idRaw = value;
      } else {
        errors.push({
          line: lineNum,
          blockIndex,
          field: key,
          message: `Unknown metadata key '${key}' in item #${blockIndex}`
        });
      }
      continue;
    }

    contentLines.push(rawLine);
  }

  const kindParsed = studyItemKindSchema.safeParse(kindRaw);
  if (!kindParsed.success) {
    errors.push({
      line: block.startLine,
      blockIndex,
      field: "kind",
      message: `Item #${blockIndex} has invalid or missing 'kind' (expected: explanation | example | saved)`
    });
  }

  if (!triggerRaw || triggerRaw.length === 0) {
    errors.push({
      line: block.startLine,
      blockIndex,
      field: "trigger",
      message: `Item #${blockIndex} is missing 'trigger'`
    });
  }

  let parsedId: string | null = null;
  if (idRaw !== undefined && idRaw.length > 0) {
    const idCheck = uuidSchema.safeParse(idRaw);
    if (!idCheck.success) {
      errors.push({
        line: block.startLine,
        blockIndex,
        field: "id",
        message: `Item #${blockIndex} has invalid UUID for 'id': '${idRaw}'`
      });
    } else {
      parsedId = idCheck.data;
    }
  }

  const content = contentLines.join("\n").trim();
  if (!inContent || content.length === 0) {
    errors.push({
      line: block.startLine,
      blockIndex,
      field: "content",
      message: `Item #${blockIndex} is missing non-empty '## content' section`
    });
  }

  if (errors.length > 0 || !kindParsed.success || !triggerRaw) {
    return { errors };
  }

  return {
    item: {
      kind: kindParsed.data,
      trigger: triggerRaw,
      id: parsedId,
      content,
      startLine: block.startLine,
      endLine: block.endLine
    },
    errors: []
  };
}

export function parseDocumentMarkdown(input: string): ParseResult<ParsedDocumentFile> {
  const fmResult = extractFrontmatter(input);
  if (!fmResult.ok) return fmResult;

  const { data, bodyStartLine, lines } = fmResult.data;
  const fmParsed = documentFrontmatterSchema.safeParse(data);
  if (!fmParsed.success) {
    return {
      ok: false,
      errors: fmParsed.error.issues.map((issue) => ({
        line: 1,
        field: issue.path.join(".") || "frontmatter",
        message: issue.message
      }))
    };
  }

  const blocksResult = extractBlocks(lines, bodyStartLine, "segment");
  if (!blocksResult.ok) return blocksResult;

  const errors: MarkdownValidationError[] = [];
  const segments: ParsedSegment[] = [];

  blocksResult.data.forEach((block, idx) => {
    const blockIndex = idx + 1;
    const defaultSection = idx === 0 ? (fmParsed.data.section ?? null) : null;
    const { segment, errors: segErrors } = parseSegmentBlock(block, blockIndex, defaultSection);
    if (segErrors.length > 0) {
      errors.push(...segErrors);
    } else if (segment) {
      segments.push(segment);
    }
  });

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const frontmatter: DocumentFrontmatter = {
    type: "document",
    folder: fmParsed.data.folder,
    slug: fmParsed.data.slug,
    title: fmParsed.data.title,
    docType: fmParsed.data.doc_type,
    mode: fmParsed.data.mode,
    section: fmParsed.data.section,
    source: fmParsed.data.source,
    coverImageUrl: fmParsed.data.cover_image_url ?? fmParsed.data.cover,
    author: fmParsed.data.author,
    description: fmParsed.data.description,
    publishedAt: fmParsed.data.published_at,
    level: fmParsed.data.level,
    tags: fmParsed.data.tags,
    metadata: fmParsed.data.metadata
  };

  return {
    ok: true,
    data: {
      type: "document",
      frontmatter,
      segments
    }
  };
}

export function parseStudyItemsMarkdown(input: string): ParseResult<ParsedStudyItemsFile> {
  const fmResult = extractFrontmatter(input);
  if (!fmResult.ok) return fmResult;

  const { data, bodyStartLine, lines } = fmResult.data;
  const fmParsed = studyItemsFrontmatterSchema.safeParse(data);
  if (!fmParsed.success) {
    return {
      ok: false,
      errors: fmParsed.error.issues.map((issue) => ({
        line: 1,
        field: issue.path.join(".") || "frontmatter",
        message: issue.message
      }))
    };
  }

  const blocksResult = extractBlocks(lines, bodyStartLine, "item");
  if (!blocksResult.ok) return blocksResult;

  const errors: MarkdownValidationError[] = [];
  const items: ParsedStudyItem[] = [];

  blocksResult.data.forEach((block, idx) => {
    const blockIndex = idx + 1;
    const { item, errors: itemErrors } = parseStudyItemBlock(block, blockIndex);
    if (itemErrors.length > 0) {
      errors.push(...itemErrors);
    } else if (item) {
      items.push(item);
    }
  });

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const frontmatter: StudyItemsFrontmatter = {
    type: "study_items",
    folder: fmParsed.data.folder
  };

  return {
    ok: true,
    data: {
      type: "study_items",
      frontmatter,
      items
    }
  };
}

export function parseMarkdown(
  input: string
): ParseResult<ParsedDocumentFile | ParsedStudyItemsFile> {
  const fmResult = extractFrontmatter(input);
  if (!fmResult.ok) return fmResult;

  const docType = fmResult.data.data.type;
  if (docType === "document") {
    return parseDocumentMarkdown(input);
  }
  if (docType === "study_items") {
    return parseStudyItemsMarkdown(input);
  }

  return {
    ok: false,
    errors: [
      {
        line: 1,
        field: "type",
        message: `Invalid frontmatter 'type': expected 'document' or 'study_items', got '${String(docType ?? "")}'`
      }
    ]
  };
}

export interface PendingStudyItemExportInput {
  id: string;
  kind: StudyItemKind;
  trigger_text: string;
  context_text: string | null;
}

export function exportPendingStudyItemsPrompt(
  folderSlug: string,
  items: PendingStudyItemExportInput[]
): string {
  const header = [
    "أكمل القالب التالي باللغة العربية مع إبقاء المصطلحات التقنية الإنجليزية داخل علامات الكود (`term`).",
    "حافظ على نفس الـ `id` و `kind` و `trigger` لكل عنصر، وأعد النتيجة كاملة داخل كتلة Markdown واحدة جاهزة للاستيراد:",
    "",
    "```markdown",
    "---",
    "type: study_items",
    `folder: ${folderSlug}`,
    "---",
    ""
  ].join("\n");

  const blocks = items.map((item) => {
    const contextComment = item.context_text
      ? `<!-- context: ${item.context_text.replace(/-->/g, "-- >")} -->\n`
      : "";
    return [
      ":::item",
      `kind: ${item.kind}`,
      `trigger: ${item.trigger_text}`,
      `id: ${item.id}`,
      "## content",
      `${contextComment}<!-- اكتب المحتوى هنا -->`,
      ":::"
    ].join("\n");
  });

  return `${header}${blocks.join("\n\n")}\n\`\`\``;
}
