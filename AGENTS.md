# HABIT TRAKER — Architecture

## Purpose
A multi-user self-discipline tracker for goals, a self-agreement booklet, `do` and `dont` habits, hardcore XP/leveling, coins and user-defined rewards, food/calorie tracking (3 meals plus a dedicated Snack Corner; `healthy`, `medium`, `junk` categories), `cut`/`bulk` calorie rules, and real-world user-assigned penalties for missed habits or failed calorie goals.

## Stack
Next.js App Router, TypeScript, Tailwind CSS, Supabase Auth and Postgres. Every user-owned table must enforce strict RLS using `auth.uid() = user_id` for reads and writes. Never rely on UI filtering for tenant isolation.

## Architecture
- `src/app/`: routes, layouts, page UI
- `src/components/`: shared UI
- `src/lib/supabase/`: browser/server clients
- `src/lib/`: pure domain logic
- `supabase/migrations/`: schema, constraints, indexes, triggers and policies

Keep all leveling and penalty evaluation math in pure functions under `src/lib/`. They should take explicit inputs and return results without database, network, or UI work.

## System Companion
- `src/components/robo-pet.tsx` is mounted in the authenticated layout as a floating voice and chat companion.
- `src/app/api/pet-chat/route.ts` verifies the Supabase session and uses OpenAI when `OPENAI_API_KEY` is configured; otherwise it answers common app questions with built-in replies.
- `OPENAI_API_KEY` is optional. `OPENAI_MODEL` optionally selects the chat model.

## Shadow Shop
- `src/components/shadow-shop.tsx` presents the built-in coin shop; server-side purchases run through the authenticated, atomic `purchase_shadow_shop` RPC.
- Apply `supabase/migrations/004_shadow_shop.sql` before using the Penalty Pardon Shield, XP Elixir, or Streak Rest Pass. It serializes spends with a profile row lock and records each purchase in `xp_events`.
