import { describe, expect, it } from "vitest";
import {
  documentSchema,
  folderSchema,
  highlightSchema,
  segmentSchema,
  studyItemSchema,
  syncPullResponseSchema,
  syncPushRequestSchema
} from "../index.js";

const NOW = "2026-11-25T19:00:00Z";
const UUID_1 = "11111111-1111-4111-8111-111111111111";
const UUID_2 = "22222222-2222-4222-8222-222222222222";
const UUID_3 = "33333333-3333-4333-8333-333333333333";
const UUID_4 = "44444444-4444-4444-8444-444444444444";

describe("shared entity & sync schemas", () => {
  it("validates folder, document, segment, highlight, and studyItem", () => {
    const folder = folderSchema.parse({
      id: UUID_1,
      owner_id: UUID_2,
      is_public: true,
      slug: "software-engineering",
      title: "Software Engineering",
      description: "Core engineering articles",
      created_at: NOW,
      updated_at: NOW,
      deleted_at: null
    });

    const doc = documentSchema.parse({
      id: UUID_2,
      folder_id: folder.id,
      slug: "write-guardrails-first",
      title: "Write Guardrails First",
      doc_type: "article",
      source: "Engineering Blog",
      order_index: 0,
      created_at: NOW,
      updated_at: NOW,
      deleted_at: null
    });

    const segment = segmentSchema.parse({
      id: UUID_3,
      document_id: doc.id,
      order_index: 1,
      section_title: "Part 1",
      en_text: "A guardrail with no proof is a wish.",
      ar_translation: "الضابط الذي لا يوجد له إثبات هو مجرد أمنية.",
      ar_explanation: "شرح مختصر مع `proof`.",
      created_at: NOW,
      updated_at: NOW,
      deleted_at: null
    });
    expect(segment.segment_type).toBe("text");
    expect(segment.media_url).toBeNull();

    const imageSegment = segmentSchema.parse({
      id: UUID_3,
      document_id: doc.id,
      order_index: 2,
      section_title: "Part 1",
      segment_type: "image",
      media_url: "https://example.com/diagram.png",
      en_text: "Figure I-1. C4 context diagram",
      ar_translation: "الشكل I-1: مخطط السياق",
      ar_explanation: "توضيح المخطط.",
      created_at: NOW,
      updated_at: NOW,
      deleted_at: null
    });
    expect(imageSegment.segment_type).toBe("image");
    expect(imageSegment.media_url).toBe("https://example.com/diagram.png");

    const highlight = highlightSchema.parse({
      id: UUID_4,
      user_id: UUID_1,
      segment_id: segment.id,
      selected_text: "guardrail",
      start_offset: 2,
      end_offset: 11,
      color: "yellow",
      note: null,
      created_at: NOW,
      updated_at: NOW,
      deleted_at: null
    });

    const studyItem = studyItemSchema.parse({
      id: UUID_4,
      user_id: UUID_1,
      folder_id: folder.id,
      document_id: doc.id,
      segment_id: segment.id,
      kind: "explanation",
      trigger_text: "guardrail",
      context_text: segment.en_text,
      content: null,
      status: "pending",
      payload: {},
      created_at: NOW,
      updated_at: NOW,
      deleted_at: null
    });

    const push = syncPushRequestSchema.parse({
      highlights: [highlight],
      study_items: [studyItem]
    });
    expect(push.highlights).toHaveLength(1);
    expect(push.study_items).toHaveLength(1);

    const pull = syncPullResponseSchema.parse({
      folders: [folder],
      documents: [doc],
      segments: [segment],
      highlights: [highlight],
      study_items: [studyItem],
      server_time: NOW
    });
    expect(pull.segments).toHaveLength(1);
  });

  it("rejects highlight where end_offset <= start_offset", () => {
    const res = highlightSchema.safeParse({
      id: UUID_4,
      user_id: UUID_1,
      segment_id: UUID_3,
      selected_text: "guardrail",
      start_offset: 10,
      end_offset: 10,
      color: "yellow",
      note: null,
      created_at: NOW,
      updated_at: NOW,
      deleted_at: null
    });
    expect(res.success).toBe(false);
  });

  it("rejects invalid slug format", () => {
    const res = folderSchema.safeParse({
      id: UUID_1,
      owner_id: null,
      is_public: true,
      slug: "Software Engineering!",
      title: "Software Engineering",
      description: null,
      created_at: NOW,
      updated_at: NOW,
      deleted_at: null
    });
    expect(res.success).toBe(false);
  });
});
