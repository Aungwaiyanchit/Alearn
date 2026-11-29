import { randomUUID } from "node:crypto";
import { getSupabaseClient, throwIfSupabaseError } from "@/db/client";
import {
  buildSlug,
  mapCategoryRow,
  mapQuestionRow,
  type SupabaseCategoryRow,
  type SupabaseQuestionRow,
  shuffleItems,
} from "@/db/mappers";
import type {
  Category,
  CreateRandomCategoryInput,
  Difficulty,
  LessonQuestion,
  PracticeStats,
} from "@/types/practice";

const RANDOM_ACCENT_COLORS = [
  "amber",
  "emerald",
  "indigo",
  "rose",
  "sky",
  "violet",
] as const;

const RANDOM_BURMESE_LABELS: Record<Difficulty | "all", string> = {
  all: "ကျပန်း ရောနှောလေ့ကျင့်ခန်း",
  beginner: "ကျပန်း အခြေခံလေ့ကျင့်ခန်း",
  intermediate: "ကျပန်း အလယ်အလတ်လေ့ကျင့်ခန်း",
  advanced: "ကျပန်း အဆင့်မြင့်လေ့ကျင့်ခန်း",
};

interface CategoryQuestionLinkRow {
  category_id: string;
  question_id: string;
  position: number;
}

export async function listCategories(): Promise<Category[]> {
  const supabase = getSupabaseClient("read");

  const [catRes, linkRes] = await Promise.all([
    supabase
      .from("categories")
      .select(
        "id, slug, name, burmese_name, description, icon, accent_color, is_random, created_at",
      )
      .order("is_random", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("category_questions")
      .select("category_id, question_id, position")
      .order("position", { ascending: true }),
  ]);

  throwIfSupabaseError(catRes.error, "Failed to list categories");
  throwIfSupabaseError(linkRes.error, "Failed to list category links");

  const questionIdsByCategory = new Map<string, string[]>();
  for (const link of (linkRes.data ?? []) as CategoryQuestionLinkRow[]) {
    const existing = questionIdsByCategory.get(link.category_id) ?? [];
    existing.push(link.question_id);
    questionIdsByCategory.set(link.category_id, existing);
  }

  return ((catRes.data ?? []) as SupabaseCategoryRow[]).map((row) =>
    mapCategoryRow(row, questionIdsByCategory.get(row.id) ?? []),
  );
}

export async function getQuestionsForCategory(
  categoryId: string,
  options?: { shuffle?: boolean; count?: number },
): Promise<LessonQuestion[]> {
  const supabase = getSupabaseClient("read");

  const catNameRes = await supabase.from("categories").select("id, name");
  throwIfSupabaseError(catNameRes.error, "Failed to load category names");

  const categoryNameById = new Map<string, string>();
  for (const row of (catNameRes.data ?? []) as Array<{
    id: string;
    name: string;
  }>) {
    categoryNameById.set(row.id, row.name);
  }

  if (categoryId === "random-mix") {
    const limit = Math.min(Math.max(options?.count ?? 8, 1), 36);
    const questionsRes = await supabase
      .from("questions")
      .select(
        "id, category_id, burmese_prompt, english_answer, accepted_answers, hint, grammar_note, difficulty",
      );

    throwIfSupabaseError(
      questionsRes.error,
      "Failed to load random-mix questions",
    );

    const shuffled = shuffleItems(
      (questionsRes.data ?? []) as SupabaseQuestionRow[],
    ).slice(0, limit);

    return shuffled.map((row) =>
      mapQuestionRow(row, categoryNameById.get(row.category_id)),
    );
  }

  const linkRes = await supabase
    .from("category_questions")
    .select("question_id, position")
    .eq("category_id", categoryId)
    .order("position", { ascending: true });

  throwIfSupabaseError(linkRes.error, "Failed to load category question links");

  const links = (linkRes.data ?? []) as Array<{
    question_id: string;
    position: number;
  }>;
  if (links.length === 0) {
    return [];
  }

  const orderedIds = links.map((link) => link.question_id);
  const questionsRes = await supabase
    .from("questions")
    .select(
      "id, category_id, burmese_prompt, english_answer, accepted_answers, hint, grammar_note, difficulty",
    )
    .in("id", orderedIds);

  throwIfSupabaseError(questionsRes.error, "Failed to load category questions");

  const byId = new Map<string, SupabaseQuestionRow>();
  for (const row of (questionsRes.data ?? []) as SupabaseQuestionRow[]) {
    byId.set(row.id, row);
  }

  const orderedRows = orderedIds
    .map((id) => byId.get(id))
    .filter((row): row is SupabaseQuestionRow => Boolean(row));

  const finalRows = options?.shuffle ? shuffleItems(orderedRows) : orderedRows;
  return finalRows.map((row) =>
    mapQuestionRow(row, categoryNameById.get(row.category_id)),
  );
}

export async function createRandomCategory(
  input: CreateRandomCategoryInput,
): Promise<Category> {
  const supabase = getSupabaseClient("write");
  const trimmedName = input.name.trim() || "Random Challenge";
  const count = Math.min(Math.max(Math.floor(input.count) || 6, 3), 15);
  const difficulty = input.difficulty;

  const poolQuery = supabase.from("questions").select("id, difficulty");
  const poolRes =
    difficulty === "all"
      ? await poolQuery
      : await poolQuery.eq("difficulty", difficulty);

  throwIfSupabaseError(poolRes.error, "Failed to sample random questions");

  let pool = (poolRes.data ?? []) as Array<{ id: string }>;
  if (pool.length === 0 && difficulty !== "all") {
    const fallbackRes = await supabase.from("questions").select("id");
    throwIfSupabaseError(
      fallbackRes.error,
      "Failed to sample fallback random questions",
    );
    pool = (fallbackRes.data ?? []) as Array<{ id: string }>;
  }

  const sampledIds = shuffleItems(pool)
    .slice(0, count)
    .map((row) => row.id);

  const id = `cat-rand-${randomUUID().slice(0, 8)}`;
  const slug = buildSlug(trimmedName, id.slice(-4));
  const accentColor =
    RANDOM_ACCENT_COLORS[
      Math.floor(Math.random() * RANDOM_ACCENT_COLORS.length)
    ];
  const burmeseName = RANDOM_BURMESE_LABELS[difficulty];
  const difficultyLabel =
    difficulty === "all" ? "mixed levels" : `${difficulty} level`;
  const description = `Custom random set of ${sampledIds.length} ${difficultyLabel} writing prompts.`;

  const insertCatRes = await supabase.from("categories").insert({
    id,
    slug,
    name: trimmedName,
    burmese_name: burmeseName,
    description,
    icon: "shuffle",
    accent_color: accentColor,
    is_random: true,
  });

  throwIfSupabaseError(insertCatRes.error, "Failed to create random category");

  if (sampledIds.length > 0) {
    const insertLinksRes = await supabase.from("category_questions").insert(
      sampledIds.map((questionId, index) => ({
        category_id: id,
        question_id: questionId,
        position: index,
      })),
    );
    throwIfSupabaseError(
      insertLinksRes.error,
      "Failed to link questions to random category",
    );
  }

  const allCategories = await listCategories();
  const created = allCategories.find((cat) => cat.id === id);
  if (!created) {
    throw new Error("Failed to load newly created random category");
  }

  return created;
}

export async function deleteRandomCategory(
  categoryId: string,
): Promise<boolean> {
  const supabase = getSupabaseClient("write");
  const res = await supabase
    .from("categories")
    .delete()
    .eq("id", categoryId)
    .eq("is_random", true)
    .select("id");

  throwIfSupabaseError(res.error, "Failed to delete random category");
  return (res.data ?? []).length > 0;
}

export async function recordAttempt(params: {
  questionId: string;
  userAnswer: string;
  isCorrect: boolean;
  accuracy: number;
}): Promise<void> {
  const supabase = getSupabaseClient("write");
  const res = await supabase.from("attempts").insert({
    question_id: params.questionId,
    user_answer: params.userAnswer,
    is_correct: params.isCorrect,
    accuracy: params.accuracy,
  });

  throwIfSupabaseError(res.error, "Failed to record attempt");
}

export async function getPracticeStats(): Promise<PracticeStats> {
  const supabase = getSupabaseClient("read");

  const [questionsCountRes, attemptsRes] = await Promise.all([
    supabase.from("questions").select("id", { count: "exact" }).limit(1),
    supabase.from("attempts").select("question_id, is_correct, accuracy"),
  ]);

  throwIfSupabaseError(
    questionsCountRes.error,
    "Failed to count questions",
    questionsCountRes.status,
  );
  throwIfSupabaseError(
    attemptsRes.error,
    "Failed to read practice attempts",
    attemptsRes.status,
  );

  const attempts = (attemptsRes.data ?? []) as Array<{
    question_id: string;
    is_correct: boolean;
    accuracy: number;
  }>;

  const totalAttempts = attempts.length;
  let correctAttempts = 0;
  let accuracySum = 0;
  const masteredIds = new Set<string>();

  for (const attempt of attempts) {
    accuracySum += attempt.accuracy;
    if (attempt.is_correct) {
      correctAttempts += 1;
      masteredIds.add(attempt.question_id);
    }
  }

  return {
    totalAttempts,
    correctAttempts,
    averageAccuracy:
      totalAttempts > 0 ? Math.round(accuracySum / totalAttempts) : 0,
    masteredCount: masteredIds.size,
    totalQuestions: questionsCountRes.count ?? 0,
  };
}
