import { TENSE_LESSONS, WRITING_TIPS } from "../src/data/lessons-guide-data";
import { getSupabaseClient, throwIfSupabaseError } from "../src/db/client";
import { SEED_CATEGORIES, SEED_QUESTIONS } from "../src/db/seed-data";

async function seedSupabase(): Promise<void> {
  const supabase = getSupabaseClient("write");

  console.log("Seeding categories...");
  const catRes = await supabase.from("categories").upsert(
    SEED_CATEGORIES.map((category) => ({
      id: category.id,
      slug: category.slug,
      name: category.name,
      burmese_name: category.burmeseName,
      description: category.description,
      icon: category.icon,
      accent_color: category.accentColor,
      is_random: false,
    })),
    { onConflict: "id" },
  );
  throwIfSupabaseError(catRes.error, "Failed to seed categories");

  console.log("Seeding questions...");
  const qRes = await supabase.from("questions").upsert(
    SEED_QUESTIONS.map((question) => ({
      id: question.id,
      category_id: question.categoryId,
      burmese_prompt: question.burmesePrompt,
      english_answer: question.englishAnswer,
      accepted_answers: question.acceptedAnswers,
      hint: question.hint,
      grammar_note: question.grammarNote,
      difficulty: question.difficulty,
    })),
    { onConflict: "id" },
  );
  throwIfSupabaseError(qRes.error, "Failed to seed questions");

  const positionByCategory = new Map<string, number>();
  const links = SEED_QUESTIONS.map((question) => {
    const pos = positionByCategory.get(question.categoryId) ?? 0;
    positionByCategory.set(question.categoryId, pos + 1);
    return {
      category_id: question.categoryId,
      question_id: question.id,
      position: pos,
    };
  });

  console.log("Seeding category_questions links...");
  const linkRes = await supabase
    .from("category_questions")
    .upsert(links, { onConflict: "category_id,question_id" });
  throwIfSupabaseError(linkRes.error, "Failed to seed category links");

  console.log("Seeding guide_tips...");
  const tipsRes = await supabase.from("guide_tips").upsert(
    WRITING_TIPS.map((tip) => ({
      id: tip.id,
      tag: tip.tag,
      title: tip.title,
      burmese_title: tip.burmeseTitle,
      summary: tip.summary,
      trick: tip.trick,
      before_text: tip.before,
      after_text: tip.after,
    })),
    { onConflict: "id" },
  );
  throwIfSupabaseError(tipsRes.error, "Failed to seed guide tips");

  console.log("Seeding guide_lessons...");
  const lessonsRes = await supabase.from("guide_lessons").upsert(
    TENSE_LESSONS.map((lesson, index) => ({
      id: lesson.id,
      title: lesson.title,
      burmese_title: lesson.burmeseTitle,
      track: lesson.track,
      subgroup: lesson.subgroup,
      level: lesson.level,
      summary: lesson.summary,
      burmese_summary: lesson.burmeseSummary,
      timeline_type: lesson.timelineType,
      timeline_caption: lesson.timelineCaption,
      formula: lesson.formula,
      when_to_use: lesson.whenToUse,
      signal_words: lesson.signalWords,
      examples: lesson.examples,
      mistake: lesson.mistake,
      cheat_sheet: lesson.cheatSheet,
      related_tip_ids: lesson.relatedTipIds,
      practice_category_id: lesson.practiceCategoryId,
      position: index,
    })),
    { onConflict: "id" },
  );
  throwIfSupabaseError(lessonsRes.error, "Failed to seed guide lessons");

  await supabase.from("app_meta").upsert(
    [
      { key: "initialized", value: "1" },
      { key: "guide_initialized", value: "1" },
    ],
    { onConflict: "key" },
  );

  console.log(
    `Seeded ${SEED_CATEGORIES.length} categories, ${SEED_QUESTIONS.length} questions, ${TENSE_LESSONS.length} guide lessons, and ${WRITING_TIPS.length} guide tips into Supabase.`,
  );
}

seedSupabase().catch((error) => {
  console.error("Supabase seed failed:", error);
  process.exit(1);
});
