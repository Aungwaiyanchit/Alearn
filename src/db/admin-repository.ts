import { randomUUID } from "node:crypto";
import { getSupabaseClient, throwIfSupabaseError } from "@/db/client";
import {
  buildSlug,
  mapQuestionRow,
  type SupabaseQuestionRow,
} from "@/db/mappers";
import { listCategories } from "@/db/repository";
import type { BulkCsvQuestionRow } from "@/lib/csv-questions";
import type {
  CategoryMutationInput,
  QuestionMutationInput,
} from "@/types/admin";
import type { Category, LessonQuestion } from "@/types/practice";

const IMPORT_ACCENT_COLORS = [
  "amber",
  "indigo",
  "emerald",
  "rose",
  "sky",
  "violet",
] as const;

export interface BulkImportSummary {
  insertedQuestions: number;
  createdCategories: number;
}

export interface DestroyAllSummary {
  deletedCategories: number;
  deletedQuestions: number;
  deletedAttempts: number;
  deletedGuideLessons: number;
}

export async function listAllQuestions(): Promise<LessonQuestion[]> {
  const supabase = getSupabaseClient("read");

  const [questionsRes, categoriesRes] = await Promise.all([
    supabase
      .from("questions")
      .select(
        "id, category_id, burmese_prompt, english_answer, accepted_answers, hint, grammar_note, difficulty, created_at",
      )
      .order("created_at", { ascending: false }),
    supabase.from("categories").select("id, name"),
  ]);

  throwIfSupabaseError(questionsRes.error, "Failed to list all questions");
  throwIfSupabaseError(categoriesRes.error, "Failed to load categories");

  const categoryNameById = new Map<string, string>();
  for (const row of (categoriesRes.data ?? []) as Array<{
    id: string;
    name: string;
  }>) {
    categoryNameById.set(row.id, row.name);
  }

  return ((questionsRes.data ?? []) as SupabaseQuestionRow[]).map((row) =>
    mapQuestionRow(row, categoryNameById.get(row.category_id)),
  );
}

export async function getCategoryById(id: string): Promise<Category | null> {
  const categories = await listCategories();
  return categories.find((category) => category.id === id) ?? null;
}

export async function getQuestionById(
  id: string,
): Promise<LessonQuestion | null> {
  const supabase = getSupabaseClient("read");
  const res = await supabase
    .from("questions")
    .select(
      "id, category_id, burmese_prompt, english_answer, accepted_answers, hint, grammar_note, difficulty",
    )
    .eq("id", id)
    .maybeSingle();

  throwIfSupabaseError(res.error, "Failed to load question");
  if (!res.data) {
    return null;
  }

  const row = res.data as SupabaseQuestionRow;
  const catRes = await supabase
    .from("categories")
    .select("name")
    .eq("id", row.category_id)
    .maybeSingle();

  const categoryName = (catRes.data as { name?: string } | null)?.name;
  return mapQuestionRow(row, categoryName);
}

export async function createCategory(
  input: CategoryMutationInput,
): Promise<Category> {
  const supabase = getSupabaseClient("write");
  const id = `cat-${randomUUID().slice(0, 8)}`;
  const slug = buildSlug(input.name, id.slice(-4));

  const res = await supabase.from("categories").insert({
    id,
    slug,
    name: input.name.trim(),
    burmese_name: input.burmeseName.trim(),
    description: input.description.trim(),
    icon: input.icon,
    accent_color: input.accentColor,
    is_random: false,
  });

  throwIfSupabaseError(res.error, "Failed to create category");

  const created = await getCategoryById(id);
  if (!created) {
    throw new Error("Failed to load created category");
  }
  return created;
}

export async function updateCategory(
  id: string,
  input: CategoryMutationInput,
): Promise<Category | null> {
  const supabase = getSupabaseClient("write");
  const res = await supabase
    .from("categories")
    .update({
      name: input.name.trim(),
      burmese_name: input.burmeseName.trim(),
      description: input.description.trim(),
      icon: input.icon,
      accent_color: input.accentColor,
    })
    .eq("id", id)
    .select("id");

  throwIfSupabaseError(res.error, "Failed to update category");
  if ((res.data ?? []).length === 0) {
    return null;
  }

  return getCategoryById(id);
}

export async function deleteCategoryById(id: string): Promise<boolean> {
  const supabase = getSupabaseClient("write");
  const res = await supabase
    .from("categories")
    .delete()
    .eq("id", id)
    .select("id");

  throwIfSupabaseError(res.error, "Failed to delete category");
  return (res.data ?? []).length > 0;
}

async function getNextCategoryPosition(categoryId: string): Promise<number> {
  const supabase = getSupabaseClient("read");
  const res = await supabase
    .from("category_questions")
    .select("position")
    .eq("category_id", categoryId)
    .order("position", { ascending: false })
    .limit(1);

  throwIfSupabaseError(res.error, "Failed to read category position");
  const top = (res.data ?? [])[0] as { position?: number } | undefined;
  return top?.position !== undefined ? top.position + 1 : 0;
}

export async function createQuestion(
  input: QuestionMutationInput,
): Promise<LessonQuestion> {
  const supabase = getSupabaseClient("write");
  const id = `q-${randomUUID().slice(0, 8)}`;
  const cleanAccepted = input.acceptedAnswers
    .map((item) => item.trim())
    .filter((item) => item.length > 0);

  const insertRes = await supabase.from("questions").insert({
    id,
    category_id: input.categoryId,
    burmese_prompt: input.burmesePrompt.trim(),
    english_answer: input.englishAnswer.trim(),
    accepted_answers: cleanAccepted,
    hint: input.hint.trim(),
    grammar_note: input.grammarNote.trim(),
    difficulty: input.difficulty,
  });

  throwIfSupabaseError(insertRes.error, "Failed to create question");

  const nextPos = await getNextCategoryPosition(input.categoryId);
  const linkRes = await supabase.from("category_questions").upsert(
    {
      category_id: input.categoryId,
      question_id: id,
      position: nextPos,
    },
    { onConflict: "category_id,question_id" },
  );

  throwIfSupabaseError(linkRes.error, "Failed to link created question");

  const created = await getQuestionById(id);
  if (!created) {
    throw new Error("Failed to load created question");
  }
  return created;
}

export async function updateQuestion(
  id: string,
  input: QuestionMutationInput,
): Promise<LessonQuestion | null> {
  const supabase = getSupabaseClient("write");
  const existingRes = await supabase
    .from("questions")
    .select("category_id")
    .eq("id", id)
    .maybeSingle();

  throwIfSupabaseError(existingRes.error, "Failed to inspect question");
  if (!existingRes.data) {
    return null;
  }

  const previousCategoryId = (existingRes.data as { category_id: string })
    .category_id;
  const cleanAccepted = input.acceptedAnswers
    .map((item) => item.trim())
    .filter((item) => item.length > 0);

  const updateRes = await supabase
    .from("questions")
    .update({
      category_id: input.categoryId,
      burmese_prompt: input.burmesePrompt.trim(),
      english_answer: input.englishAnswer.trim(),
      accepted_answers: cleanAccepted,
      hint: input.hint.trim(),
      grammar_note: input.grammarNote.trim(),
      difficulty: input.difficulty,
    })
    .eq("id", id);

  throwIfSupabaseError(updateRes.error, "Failed to update question");

  if (previousCategoryId !== input.categoryId) {
    const delLinkRes = await supabase
      .from("category_questions")
      .delete()
      .eq("category_id", previousCategoryId)
      .eq("question_id", id);
    throwIfSupabaseError(delLinkRes.error, "Failed to remove old link");

    const nextPos = await getNextCategoryPosition(input.categoryId);
    const addLinkRes = await supabase.from("category_questions").upsert(
      {
        category_id: input.categoryId,
        question_id: id,
        position: nextPos,
      },
      { onConflict: "category_id,question_id" },
    );
    throwIfSupabaseError(addLinkRes.error, "Failed to add new link");
  }

  return getQuestionById(id);
}

export async function deleteQuestionById(id: string): Promise<boolean> {
  const supabase = getSupabaseClient("write");
  const res = await supabase
    .from("questions")
    .delete()
    .eq("id", id)
    .select("id");

  throwIfSupabaseError(res.error, "Failed to delete question");
  return (res.data ?? []).length > 0;
}

export async function resetAllAttempts(): Promise<number> {
  const supabase = getSupabaseClient("write");
  const res = await supabase
    .from("attempts")
    .delete()
    .gte("id", 0)
    .select("id");

  throwIfSupabaseError(res.error, "Failed to reset attempts");
  return (res.data ?? []).length;
}

function formatCategoryDisplayName(rawCategory: string): string {
  const trimmed = rawCategory.trim();
  if (!trimmed.includes("-") || trimmed.includes(" ")) {
    return trimmed;
  }

  return trimmed
    .split("-")
    .filter(Boolean)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(" ");
}

export async function bulkInsertQuestionsFromCsv(
  rows: BulkCsvQuestionRow[],
): Promise<BulkImportSummary> {
  const supabase = getSupabaseClient("write");

  const [existingCatRes, existingLinksRes] = await Promise.all([
    supabase.from("categories").select("id, slug, name").eq("is_random", false),
    supabase.from("category_questions").select("category_id, position"),
  ]);

  throwIfSupabaseError(existingCatRes.error, "Failed to load categories");
  throwIfSupabaseError(existingLinksRes.error, "Failed to load link positions");

  const existingCategories = (existingCatRes.data ?? []) as Array<{
    id: string;
    slug: string;
    name: string;
  }>;

  const categoryLookup = new Map<string, string>();
  for (const cat of existingCategories) {
    categoryLookup.set(cat.id.toLowerCase(), cat.id);
    categoryLookup.set(cat.slug.toLowerCase(), cat.id);
    categoryLookup.set(cat.name.toLowerCase(), cat.id);
  }

  const nextPositionByCategory = new Map<string, number>();
  for (const link of (existingLinksRes.data ?? []) as Array<{
    category_id: string;
    position: number;
  }>) {
    const current = nextPositionByCategory.get(link.category_id) ?? 0;
    nextPositionByCategory.set(
      link.category_id,
      Math.max(current, link.position + 1),
    );
  }

  const categoriesToInsert: Array<Record<string, unknown>> = [];
  const questionsToInsert: Array<Record<string, unknown>> = [];
  const linksToInsert: Array<Record<string, unknown>> = [];

  let createdCategories = 0;

  for (const row of rows) {
    const normalizedKey = row.category.trim().toLowerCase();
    let categoryId = categoryLookup.get(normalizedKey);

    if (!categoryId) {
      const displayName = formatCategoryDisplayName(row.category);
      const newId = `cat-${randomUUID().slice(0, 8)}`;
      const slug = buildSlug(displayName, newId.slice(-4));
      const color =
        IMPORT_ACCENT_COLORS[
          (existingCategories.length + createdCategories) %
            IMPORT_ACCENT_COLORS.length
        ];

      categoriesToInsert.push({
        id: newId,
        slug,
        name: displayName,
        burmese_name: row.categoryBurmese || displayName,
        description: "Imported writing practice lessons.",
        icon: "book-open",
        accent_color: color,
        is_random: false,
      });

      categoryId = newId;
      createdCategories += 1;
      categoryLookup.set(normalizedKey, newId);
      categoryLookup.set(displayName.toLowerCase(), newId);
      categoryLookup.set(slug.toLowerCase(), newId);
    }

    const questionId = `q-${randomUUID().slice(0, 8)}`;
    questionsToInsert.push({
      id: questionId,
      category_id: categoryId,
      burmese_prompt: row.burmesePrompt,
      english_answer: row.englishAnswer,
      accepted_answers: row.acceptedAnswers,
      hint: row.hint,
      grammar_note: row.grammarNote,
      difficulty: row.difficulty,
    });

    const pos = nextPositionByCategory.get(categoryId) ?? 0;
    nextPositionByCategory.set(categoryId, pos + 1);
    linksToInsert.push({
      category_id: categoryId,
      question_id: questionId,
      position: pos,
    });
  }

  if (categoriesToInsert.length > 0) {
    const catInsertRes = await supabase
      .from("categories")
      .insert(categoriesToInsert);
    throwIfSupabaseError(catInsertRes.error, "Failed to insert CSV categories");
  }

  if (questionsToInsert.length > 0) {
    const qInsertRes = await supabase
      .from("questions")
      .insert(questionsToInsert);
    throwIfSupabaseError(qInsertRes.error, "Failed to insert CSV questions");
  }

  if (linksToInsert.length > 0) {
    const linkInsertRes = await supabase
      .from("category_questions")
      .upsert(linksToInsert, { onConflict: "category_id,question_id" });
    throwIfSupabaseError(
      linkInsertRes.error,
      "Failed to link imported CSV questions",
    );
  }

  return {
    insertedQuestions: questionsToInsert.length,
    createdCategories,
  };
}

export async function destroyAllData(): Promise<DestroyAllSummary> {
  const supabase = getSupabaseClient("write");

  const attemptsRes = await supabase
    .from("attempts")
    .delete()
    .gte("id", 0)
    .select("id");
  throwIfSupabaseError(attemptsRes.error, "Failed to clear attempts");

  const linksRes = await supabase
    .from("category_questions")
    .delete()
    .neq("category_id", "");
  throwIfSupabaseError(linksRes.error, "Failed to clear category links");

  const questionsRes = await supabase
    .from("questions")
    .delete()
    .neq("id", "")
    .select("id");
  throwIfSupabaseError(questionsRes.error, "Failed to clear questions");

  const categoriesRes = await supabase
    .from("categories")
    .delete()
    .neq("id", "")
    .select("id");
  throwIfSupabaseError(categoriesRes.error, "Failed to clear categories");

  const guideLessonsRes = await supabase
    .from("guide_lessons")
    .delete()
    .neq("id", "")
    .select("id");
  throwIfSupabaseError(guideLessonsRes.error, "Failed to clear guide lessons");

  await supabase.from("app_meta").upsert(
    [
      { key: "initialized", value: "1" },
      { key: "guide_initialized", value: "1" },
    ],
    { onConflict: "key" },
  );

  return {
    deletedCategories: (categoriesRes.data ?? []).length,
    deletedQuestions: (questionsRes.data ?? []).length,
    deletedAttempts: (attemptsRes.data ?? []).length,
    deletedGuideLessons: (guideLessonsRes.data ?? []).length,
  };
}
