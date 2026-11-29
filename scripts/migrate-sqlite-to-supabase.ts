import { Database } from "bun:sqlite";
import { existsSync } from "node:fs";
import path from "node:path";
import { getSupabaseClient, throwIfSupabaseError } from "../src/db/client";

function parseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function migrateSqliteToSupabase(): Promise<void> {
  const sqlitePath =
    process.env.SQLITE_SOURCE_PATH?.trim() ||
    path.join(process.cwd(), "data", "alearn.sqlite");

  if (!existsSync(sqlitePath)) {
    throw new Error(
      `SQLite source file not found at ${sqlitePath}. Run "bun run db:seed" instead to seed default data.`,
    );
  }

  const sqlite = new Database(sqlitePath, { readonly: true });
  const supabase = getSupabaseClient("write");

  const tableExists = (name: string): boolean => {
    const row = sqlite
      .query<{ name: string }, [string]>(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?",
      )
      .get(name);
    return Boolean(row);
  };

  try {
    if (tableExists("categories")) {
      const categories = sqlite
        .query<
          {
            id: string;
            slug: string;
            name: string;
            burmese_name: string;
            description: string;
            icon: string;
            accent_color: string;
            is_random: number;
            created_at: string;
          },
          []
        >("SELECT * FROM categories")
        .all();

      if (categories.length > 0) {
        const res = await supabase.from("categories").upsert(
          categories.map((row) => ({
            ...row,
            is_random: row.is_random === 1,
          })),
          { onConflict: "id" },
        );
        throwIfSupabaseError(res.error, "Failed to migrate categories");
        console.log(`Migrated ${categories.length} categories`);
      }
    }

    if (tableExists("questions")) {
      const questions = sqlite
        .query<
          {
            id: string;
            category_id: string;
            burmese_prompt: string;
            english_answer: string;
            accepted_answers: string;
            hint: string;
            grammar_note: string;
            difficulty: string;
          },
          []
        >("SELECT * FROM questions")
        .all();

      if (questions.length > 0) {
        const res = await supabase.from("questions").upsert(
          questions.map((row) => ({
            ...row,
            accepted_answers: parseJson<string[]>(row.accepted_answers, []),
          })),
          { onConflict: "id" },
        );
        throwIfSupabaseError(res.error, "Failed to migrate questions");
        console.log(`Migrated ${questions.length} questions`);
      }
    }

    if (tableExists("category_questions")) {
      const links = sqlite
        .query<
          { category_id: string; question_id: string; position: number },
          []
        >("SELECT * FROM category_questions")
        .all();

      if (links.length > 0) {
        const res = await supabase
          .from("category_questions")
          .upsert(links, { onConflict: "category_id,question_id" });
        throwIfSupabaseError(res.error, "Failed to migrate category links");
        console.log(`Migrated ${links.length} category_questions links`);
      }
    }

    if (tableExists("guide_tips")) {
      const tips = sqlite
        .query<
          {
            id: string;
            tag: string;
            title: string;
            burmese_title: string;
            summary: string;
            trick: string;
            before_text: string;
            after_text: string;
          },
          []
        >("SELECT * FROM guide_tips")
        .all();

      if (tips.length > 0) {
        const res = await supabase
          .from("guide_tips")
          .upsert(tips, { onConflict: "id" });
        throwIfSupabaseError(res.error, "Failed to migrate guide tips");
        console.log(`Migrated ${tips.length} guide_tips`);
      }
    }

    if (tableExists("guide_lessons")) {
      const lessons = sqlite
        .query<
          {
            id: string;
            title: string;
            burmese_title: string;
            track: string;
            subgroup: string;
            level: string;
            summary: string;
            burmese_summary: string;
            timeline_type: string;
            timeline_caption: string;
            formula_json: string;
            when_to_use_json: string;
            signal_words_json: string;
            examples_json: string;
            mistake_json: string;
            cheat_sheet_json: string;
            related_tip_ids_json: string;
            practice_category_id: string;
            position: number;
          },
          []
        >("SELECT * FROM guide_lessons")
        .all();

      if (lessons.length > 0) {
        const res = await supabase.from("guide_lessons").upsert(
          lessons.map((row) => ({
            id: row.id,
            title: row.title,
            burmese_title: row.burmese_title,
            track: row.track,
            subgroup: row.subgroup,
            level: row.level,
            summary: row.summary,
            burmese_summary: row.burmese_summary,
            timeline_type: row.timeline_type,
            timeline_caption: row.timeline_caption,
            formula: parseJson(row.formula_json, {
              positive: "",
              negative: "",
              question: "",
            }),
            when_to_use: parseJson(row.when_to_use_json, []),
            signal_words: parseJson(row.signal_words_json, []),
            examples: parseJson(row.examples_json, []),
            mistake: parseJson(row.mistake_json, {
              wrong: "",
              correct: "",
              reason: "",
            }),
            cheat_sheet: parseJson(row.cheat_sheet_json, []),
            related_tip_ids: parseJson(row.related_tip_ids_json, []),
            practice_category_id: row.practice_category_id,
            position: row.position,
          })),
          { onConflict: "id" },
        );
        throwIfSupabaseError(res.error, "Failed to migrate guide lessons");
        console.log(`Migrated ${lessons.length} guide_lessons`);
      }
    }

    console.log("SQLite -> Supabase migration completed successfully!");
  } finally {
    sqlite.close();
  }
}

migrateSqliteToSupabase().catch((error) => {
  console.error("SQLite -> Supabase migration failed:", error);
  process.exit(1);
});
