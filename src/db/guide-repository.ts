import { randomUUID } from "node:crypto";
import { getSupabaseClient, throwIfSupabaseError } from "@/db/client";
import {
  mapGuideLessonRow,
  mapGuideTipRow,
  type SupabaseGuideLessonRow,
  type SupabaseGuideTipRow,
} from "@/db/mappers";
import type { GuideLessonMutationInput } from "@/types/admin";
import type { TenseExample, TenseLesson, WritingTip } from "@/types/guide";

function buildLessonId(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32);
  return `lesson-${slug || "rule"}-${randomUUID().slice(0, 6)}`;
}

const GUIDE_LESSON_COLUMNS = [
  "id",
  "title",
  "burmese_title",
  "track",
  "subgroup",
  "level",
  "summary",
  "burmese_summary",
  "timeline_type",
  "timeline_caption",
  "formula",
  "when_to_use",
  "signal_words",
  "examples",
  "mistake",
  "cheat_sheet",
  "related_tip_ids",
  "practice_category_id",
  "position",
].join(", ");

export async function listGuideLessons(): Promise<TenseLesson[]> {
  const supabase = getSupabaseClient("read");
  const res = await supabase
    .from("guide_lessons")
    .select(GUIDE_LESSON_COLUMNS)
    .order("position", { ascending: true })
    .order("created_at", { ascending: true });

  throwIfSupabaseError(res.error, "Failed to list guide lessons");
  return ((res.data ?? []) as unknown as SupabaseGuideLessonRow[]).map(
    mapGuideLessonRow,
  );
}

export async function listGuideTips(): Promise<WritingTip[]> {
  const supabase = getSupabaseClient("read");
  const res = await supabase
    .from("guide_tips")
    .select(
      "id, tag, title, burmese_title, summary, trick, before_text, after_text",
    )
    .order("created_at", { ascending: true });

  throwIfSupabaseError(res.error, "Failed to list guide tips");
  return ((res.data ?? []) as SupabaseGuideTipRow[]).map(mapGuideTipRow);
}

export async function getGuideLessonById(
  id: string,
): Promise<TenseLesson | null> {
  const supabase = getSupabaseClient("read");
  const res = await supabase
    .from("guide_lessons")
    .select(GUIDE_LESSON_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  throwIfSupabaseError(res.error, "Failed to load guide lesson");
  if (!res.data) {
    return null;
  }

  return mapGuideLessonRow(res.data as unknown as SupabaseGuideLessonRow);
}

export async function createGuideLesson(
  input: GuideLessonMutationInput,
): Promise<TenseLesson> {
  const supabase = getSupabaseClient("write");
  const id = buildLessonId(input.title);

  const posRes = await supabase
    .from("guide_lessons")
    .select("position")
    .order("position", { ascending: false })
    .limit(1);

  throwIfSupabaseError(posRes.error, "Failed to read guide lesson position");
  const top = (posRes.data ?? [])[0] as { position?: number } | undefined;
  const nextPos = top?.position !== undefined ? top.position + 1 : 0;

  const normalizedExamples: TenseExample[] = input.examples.map(
    (example, idx) => ({
      id: example.id || `${id}-ex-${idx + 1}`,
      burmese: example.burmese.trim(),
      english: example.english.trim(),
      highlight: example.highlight.trim(),
      note: example.note.trim(),
    }),
  );

  const insertRes = await supabase.from("guide_lessons").insert({
    id,
    title: input.title.trim(),
    burmese_title: input.burmeseTitle.trim(),
    track: input.track,
    subgroup: input.subgroup.trim(),
    level: input.level,
    summary: input.summary.trim(),
    burmese_summary: input.burmeseSummary.trim(),
    timeline_type: input.timelineType,
    timeline_caption: input.timelineCaption.trim(),
    formula: input.formula,
    when_to_use: input.whenToUse,
    signal_words: input.signalWords,
    examples: normalizedExamples,
    mistake: input.mistake,
    cheat_sheet: input.cheatSheet,
    related_tip_ids: input.relatedTipIds,
    practice_category_id: input.practiceCategoryId.trim() || "random-mix",
    position: nextPos,
  });

  throwIfSupabaseError(insertRes.error, "Failed to create guide lesson");

  const created = await getGuideLessonById(id);
  if (!created) {
    throw new Error("Failed to load created guide lesson");
  }
  return created;
}

export async function updateGuideLesson(
  id: string,
  input: GuideLessonMutationInput,
): Promise<TenseLesson | null> {
  const supabase = getSupabaseClient("write");

  const normalizedExamples: TenseExample[] = input.examples.map(
    (example, idx) => ({
      id: example.id || `${id}-ex-${idx + 1}`,
      burmese: example.burmese.trim(),
      english: example.english.trim(),
      highlight: example.highlight.trim(),
      note: example.note.trim(),
    }),
  );

  const updateRes = await supabase
    .from("guide_lessons")
    .update({
      title: input.title.trim(),
      burmese_title: input.burmeseTitle.trim(),
      track: input.track,
      subgroup: input.subgroup.trim(),
      level: input.level,
      summary: input.summary.trim(),
      burmese_summary: input.burmeseSummary.trim(),
      timeline_type: input.timelineType,
      timeline_caption: input.timelineCaption.trim(),
      formula: input.formula,
      when_to_use: input.whenToUse,
      signal_words: input.signalWords,
      examples: normalizedExamples,
      mistake: input.mistake,
      cheat_sheet: input.cheatSheet,
      related_tip_ids: input.relatedTipIds,
      practice_category_id: input.practiceCategoryId.trim() || "random-mix",
    })
    .eq("id", id)
    .select("id");

  throwIfSupabaseError(updateRes.error, "Failed to update guide lesson");
  if ((updateRes.data ?? []).length === 0) {
    return null;
  }

  return getGuideLessonById(id);
}

export async function deleteGuideLessonById(id: string): Promise<boolean> {
  const supabase = getSupabaseClient("write");
  const res = await supabase
    .from("guide_lessons")
    .delete()
    .eq("id", id)
    .select("id");

  throwIfSupabaseError(res.error, "Failed to delete guide lesson");
  return (res.data ?? []).length > 0;
}
