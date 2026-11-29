-- ALearn PostgreSQL schema for Supabase
-- Run in Supabase SQL Editor or via `supabase db push`

CREATE TABLE IF NOT EXISTS public.app_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.categories (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  burmese_name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT 'book-open',
  accent_color TEXT NOT NULL DEFAULT 'amber',
  is_random BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.questions (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  burmese_prompt TEXT NOT NULL,
  english_answer TEXT NOT NULL,
  accepted_answers JSONB NOT NULL DEFAULT '[]'::jsonb,
  hint TEXT NOT NULL DEFAULT '',
  grammar_note TEXT NOT NULL DEFAULT '',
  difficulty TEXT NOT NULL CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.category_questions (
  category_id TEXT NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (category_id, question_id)
);

CREATE TABLE IF NOT EXISTS public.attempts (
  id BIGSERIAL PRIMARY KEY,
  question_id TEXT NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  user_answer TEXT NOT NULL,
  is_correct BOOLEAN NOT NULL,
  accuracy INTEGER NOT NULL CHECK (accuracy >= 0 AND accuracy <= 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.guide_lessons (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  burmese_title TEXT NOT NULL,
  track TEXT NOT NULL CHECK (track IN ('tenses', 'grammar')),
  subgroup TEXT NOT NULL DEFAULT 'Grammar',
  level TEXT NOT NULL CHECK (level IN ('beginner', 'intermediate', 'advanced')),
  summary TEXT NOT NULL,
  burmese_summary TEXT NOT NULL DEFAULT '',
  timeline_type TEXT NOT NULL DEFAULT 'rule-pattern',
  timeline_caption TEXT NOT NULL DEFAULT '',
  formula JSONB NOT NULL DEFAULT '{"positive":"","negative":"","question":""}'::jsonb,
  when_to_use JSONB NOT NULL DEFAULT '[]'::jsonb,
  signal_words JSONB NOT NULL DEFAULT '[]'::jsonb,
  examples JSONB NOT NULL DEFAULT '[]'::jsonb,
  mistake JSONB NOT NULL DEFAULT '{"wrong":"","correct":"","reason":""}'::jsonb,
  cheat_sheet JSONB NOT NULL DEFAULT '[]'::jsonb,
  related_tip_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  practice_category_id TEXT NOT NULL DEFAULT 'random-mix',
  position INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.guide_tips (
  id TEXT PRIMARY KEY,
  tag TEXT NOT NULL CHECK (tag IN ('structure', 'grammar', 'vocabulary', 'polish')),
  title TEXT NOT NULL,
  burmese_title TEXT NOT NULL,
  summary TEXT NOT NULL,
  trick TEXT NOT NULL,
  before_text TEXT NOT NULL,
  after_text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_questions_category_id ON public.questions(category_id);
CREATE INDEX IF NOT EXISTS idx_questions_difficulty ON public.questions(difficulty);
CREATE INDEX IF NOT EXISTS idx_category_questions_cat_pos ON public.category_questions(category_id, position);
CREATE INDEX IF NOT EXISTS idx_guide_lessons_position ON public.guide_lessons(position, created_at);

-- Enable Row Level Security (server writes use SUPABASE_SECRET_KEY)
ALTER TABLE public.app_meta ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.category_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guide_lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guide_tips ENABLE ROW LEVEL SECURITY;

-- Public read access for learning content
DROP POLICY IF EXISTS "Public read categories" ON public.categories;
CREATE POLICY "Public read categories" ON public.categories FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read questions" ON public.questions;
CREATE POLICY "Public read questions" ON public.questions FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read category_questions" ON public.category_questions;
CREATE POLICY "Public read category_questions" ON public.category_questions FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read guide_lessons" ON public.guide_lessons;
CREATE POLICY "Public read guide_lessons" ON public.guide_lessons FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read guide_tips" ON public.guide_tips;
CREATE POLICY "Public read guide_tips" ON public.guide_tips FOR SELECT USING (true);

-- Refresh PostgREST schema cache immediately
NOTIFY pgrst, 'reload schema';
