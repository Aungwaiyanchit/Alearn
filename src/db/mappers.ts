import type {
  CommonMistake,
  LessonCheatSheetRow,
  LessonTrack,
  TenseExample,
  TenseFormula,
  TenseLesson,
  TimelineVisualType,
  WritingTip,
} from "@/types/guide";
import type { Category, Difficulty, LessonQuestion } from "@/types/practice";

export interface SupabaseCategoryRow {
  id: string;
  slug: string;
  name: string;
  burmese_name: string;
  description: string;
  icon: string;
  accent_color: string;
  is_random: boolean;
  created_at: string;
}

export interface SupabaseQuestionRow {
  id: string;
  category_id: string;
  burmese_prompt: string;
  english_answer: string;
  accepted_answers: unknown;
  hint: string;
  grammar_note: string;
  difficulty: Difficulty;
  created_at?: string;
}

export interface SupabaseGuideLessonRow {
  id: string;
  title: string;
  burmese_title: string;
  track: Exclude<LessonTrack, "all">;
  subgroup: string;
  level: Difficulty;
  summary: string;
  burmese_summary: string;
  timeline_type: TimelineVisualType;
  timeline_caption: string;
  formula: unknown;
  when_to_use: unknown;
  signal_words: unknown;
  examples: unknown;
  mistake: unknown;
  cheat_sheet: unknown;
  related_tip_ids: unknown;
  practice_category_id: string;
  position: number;
  created_at?: string;
}

export interface SupabaseGuideTipRow {
  id: string;
  tag: WritingTip["tag"];
  title: string;
  burmese_title: string;
  summary: string;
  trick: string;
  before_text: string;
  after_text: string;
  created_at?: string;
}

export function parseStringList(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.filter((item): item is string => typeof item === "string");
  }
  if (typeof raw === "string") {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (item): item is string => typeof item === "string",
        );
      }
    } catch {
      return [];
    }
  }
  return [];
}

export function parseJsonObject<T>(raw: unknown, fallback: T): T {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    return raw as T;
  }
  if (typeof raw === "string") {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        return parsed as T;
      }
    } catch {
      return fallback;
    }
  }
  return fallback;
}

export function parseJsonArray<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) {
    return raw as T[];
  }
  if (typeof raw === "string") {
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function mapCategoryRow(
  row: SupabaseCategoryRow,
  questionIds: string[],
): Category {
  const uniqueIds = Array.from(new Set(questionIds));
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    burmeseName: row.burmese_name,
    description: row.description,
    icon: row.icon,
    accentColor: row.accent_color,
    isRandom: Boolean(row.is_random),
    questionCount: uniqueIds.length,
    completedCount: 0,
    questionIds: uniqueIds,
    createdAt: row.created_at,
  };
}

export function mapQuestionRow(
  row: SupabaseQuestionRow,
  categoryName?: string,
): LessonQuestion {
  return {
    id: row.id,
    categoryId: row.category_id,
    categoryName,
    burmesePrompt: row.burmese_prompt,
    englishAnswer: row.english_answer,
    acceptedAnswers: parseStringList(row.accepted_answers),
    hint: row.hint ?? "",
    grammarNote: row.grammar_note ?? "",
    difficulty: row.difficulty,
  };
}

export function mapGuideLessonRow(row: SupabaseGuideLessonRow): TenseLesson {
  return {
    id: row.id,
    title: row.title,
    burmeseTitle: row.burmese_title,
    track: row.track,
    subgroup: row.subgroup,
    level: row.level,
    summary: row.summary,
    burmeseSummary: row.burmese_summary ?? "",
    timelineType: row.timeline_type,
    timelineCaption: row.timeline_caption ?? "",
    formula: parseJsonObject<TenseFormula>(row.formula, {
      positive: "",
      negative: "",
      question: "",
    }),
    whenToUse: parseStringList(row.when_to_use),
    signalWords: parseStringList(row.signal_words),
    examples: parseJsonArray<TenseExample>(row.examples),
    mistake: parseJsonObject<CommonMistake>(row.mistake, {
      wrong: "",
      correct: "",
      reason: "",
    }),
    cheatSheet: parseJsonArray<LessonCheatSheetRow>(row.cheat_sheet),
    relatedTipIds: parseStringList(row.related_tip_ids),
    practiceCategoryId: row.practice_category_id || "random-mix",
  };
}

export function mapGuideTipRow(row: SupabaseGuideTipRow): WritingTip {
  return {
    id: row.id,
    tag: row.tag,
    title: row.title,
    burmeseTitle: row.burmese_title,
    summary: row.summary,
    trick: row.trick,
    before: row.before_text,
    after: row.after_text,
  };
}

export function shuffleItems<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const current = copy[i];
    copy[i] = copy[j];
    copy[j] = current;
  }
  return copy;
}

export function buildSlug(name: string, suffix: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${base || "category"}-${suffix}`;
}
