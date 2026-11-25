import { describe, expect, test } from "bun:test";
import {
  buildSlug,
  mapCategoryRow,
  mapGuideLessonRow,
  mapQuestionRow,
  shuffleItems,
} from "@/db/mappers";

describe("supabase row mappers", () => {
  test("maps category rows and deduplicates question IDs", () => {
    const category = mapCategoryRow(
      {
        id: "cat-daily",
        slug: "daily-conversations",
        name: "Daily Conversations",
        burmese_name: "နေ့စဉ်စကားပြော",
        description: "Everyday English",
        icon: "message-circle",
        accent_color: "amber",
        is_random: false,
        created_at: "2026-11-25T00:00:00Z",
      },
      ["q-1", "q-2", "q-1"],
    );

    expect(category.questionCount).toBe(2);
    expect(category.questionIds).toEqual(["q-1", "q-2"]);
    expect(category.isRandom).toBe(false);
  });

  test("maps JSONB and stringified question accepted answers cleanly", () => {
    const fromArray = mapQuestionRow(
      {
        id: "q-1",
        category_id: "cat-daily",
        burmese_prompt: "မင်္ဂလာပါ",
        english_answer: "Hello.",
        accepted_answers: ["Hi.", "Hello!"],
        hint: "Greeting",
        grammar_note: "Basic greeting",
        difficulty: "beginner",
      },
      "Daily Conversations",
    );

    expect(fromArray.acceptedAnswers).toEqual(["Hi.", "Hello!"]);
    expect(fromArray.categoryName).toBe("Daily Conversations");
  });

  test("maps guide lessons with nested JSONB fields", () => {
    const lesson = mapGuideLessonRow({
      id: "used-to",
      title: "used to",
      burmese_title: "အရင်က",
      track: "grammar",
      subgroup: "Past Habits",
      level: "beginner",
      summary: "Past habits",
      burmese_summary: "အရင်က အလေ့အကျင့်",
      timeline_type: "past-habit",
      timeline_caption: "Stopped before now",
      formula: {
        positive: "S + used to + V1",
        negative: "S + didn't use to + V1",
        question: "Did + S + use to + V1?",
      },
      when_to_use: ["Stopped habits"],
      signal_words: ["before", "in the past"],
      examples: [
        {
          id: "ex-1",
          burmese: "စက်ဘီးစီးလေ့ရှိ",
          english: "I used to ride a bike.",
          highlight: "used to ride",
          note: "Past habit",
        },
      ],
      mistake: {
        wrong: "Did you used to?",
        correct: "Did you use to?",
        reason: "Drop -d after did.",
      },
      cheat_sheet: [],
      related_tip_ids: ["tip-svo"],
      practice_category_id: "cat-grammar",
      position: 0,
    });

    expect(lesson.formula.positive).toBe("S + used to + V1");
    expect(lesson.examples.length).toBe(1);
    expect(lesson.relatedTipIds).toEqual(["tip-svo"]);
  });

  test("shuffles items without mutating the original array and builds slugs", () => {
    const source = [1, 2, 3, 4, 5];
    const shuffled = shuffleItems(source);
    expect(source).toEqual([1, 2, 3, 4, 5]);
    expect(shuffled.length).toBe(5);
    expect(shuffled.sort()).toEqual([1, 2, 3, 4, 5]);
    expect(buildSlug("Daily Fluency!", "a1b2")).toBe("daily-fluency-a1b2");
  });
});
