# ALearn — Burmese to English Writing Practice

A Next.js web application for practicing English writing skills from Burmese (`မြန်မာဘာသာ`) prompts, featuring an interactive Tenses & Grammar Lessons Guide, animated typing feedback, word-level answer analysis, custom random categories, browser `localStorage` mastery tracking, and a Supabase PostgreSQL backend.

## Features

- **Lessons Guide (Default Page `/`)**: Database-backed English Tenses & Grammar Rules handbook (`Present`, `Past`, `Future`, `used to`, `be going to`, `have to / must / should`, `Conditionals`, `Polite Requests`, `Passive Voice`, `Gerunds vs Infinitives`, `Comparatives`) with animated timelines, `+ / − / ?` formulas, Burmese→English examples, contextual quick cheat sheets, and related writing tips.
- **Animated English Writing Studio (`/practice`)**: Keystroke rhythm bars, spring-animated word chips, shake feedback on retry, confetti celebration burst on correct answers, and LCS word-by-word diff comparison.
- **Personal `localStorage` Mastery**: Tracks each learner's mastered questions, accuracy, and per-category completion counts directly in the browser without requiring authentication.
- **Random Categories**: Instant 8-question Random Mix plus a custom Random Category builder persisted in Supabase.
- **Local-Only Admin Dashboard (`/admin`)**: Available exclusively on `localhost` / `127.0.0.1` (hard-blocked with `404` on Vercel and remote hosts) with full-page editors for Categories, Questions, and Guide Lessons, plus Bulk CSV Import, UTF-8 CSV Template download, and Destroy Everything.

## Tech Stack

- **Framework**: Next.js (App Router, React 19, TypeScript)
- **Package Manager & Runtime**: Bun
- **Database**: Supabase (PostgreSQL via `@supabase/supabase-js`)
- **State Management**: Zustand
- **Styling & Animations**: Tailwind CSS v4 + Framer Motion + Lucide Icons
- **Linting & Formatting**: Biome (Next.js & React recommended rules)
- **Git Commits**: Conventional Commits (`@commitlint/config-conventional`)

## Supabase Setup

1. Create a Supabase project at [supabase.com](https://supabase.com).
2. Copy `.env.example` to `.env.local` and fill in your credentials:

```bash
cp .env.example .env.local
```

```env
NEXT_PUBLIC_SUPABASE_URL="https://your-project-ref.supabase.co"
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="sb_publishable_your_key"
SUPABASE_SECRET_KEY="sb_secret_your_secret_key"
```

3. Apply the SQL schema in [`supabase/migrations/20261125000000_init_alearn.sql`](./supabase/migrations/20261125000000_init_alearn.sql) via the Supabase SQL Editor (or `supabase db push`).
4. Seed the default categories, questions, guide lessons, and tips (or migrate your existing local `data/alearn.sqlite`):

```bash
# Fresh seed with default lessons & questions
bun run db:seed

# Or migrate existing local SQLite rows into Supabase
bun run db:migrate:sqlite
```

5. Start the development server:

```bash
bun install
bun run dev
```

## Scripts

- `bun run dev` — Start the Next.js development server on Bun
- `bun run build` — Create a production build
- `bun run start` — Start the production server
- `bun run db:seed` — Seed default categories, questions, guide lessons, and tips into Supabase
- `bun run db:migrate:sqlite` — Migrate existing rows from `data/alearn.sqlite` into Supabase
- `bun test` — Run unit tests
- `bun run lint` — Run Biome lint and formatting checks
- `bun run lint:fix` — Auto-fix formatting and lint issues with Biome
- `bun run typecheck` — Run TypeScript type checking

## Deploying to Vercel

Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SECRET_KEY` to your Vercel Project Environment Variables, then deploy. [`vercel.json`](./vercel.json) is preconfigured for Next.js + Bun (`bunVersion: "1.x"`).
