-- Exercise sets: answer sheets for the multiple-choice questions printed in the
-- course books. Students read the question in the book, pick a choice here, and
-- the server grades it; the answer key, explanations and answer clip are only
-- shown after a submit.
--
-- Answers are secret until a student submits, so neither table is readable by
-- anon/authenticated at all: every read and write goes through the /api routes
-- with the service role, which check course ownership (or admin) themselves.

create table if not exists public.exercise_sets (
  id uuid primary key default gen_random_uuid(),
  course_id integer not null,
  title text not null,
  book_ref text,                        -- e.g. "เล่ม 1 หน้า 42–43"
  sort_index integer not null default 0,
  is_published boolean not null default false,
  -- [{ "choices": 4, "answer": 1, "explanation": "..." }, ...]
  -- answer is a 0-based choice index (0 = ก); null while still a draft.
  questions jsonb not null default '[]'::jsonb,
  video_storage_key text,               -- answer clip in R2, shown after submit
  video_size_bytes bigint,
  video_duration_seconds integer,
  video_uploaded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint exercise_sets_questions_is_array check (jsonb_typeof(questions) = 'array')
);

create index if not exists exercise_sets_course_idx
  on public.exercise_sets (course_id, sort_index);

create table if not exists public.exercise_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  set_id uuid not null references public.exercise_sets (id) on delete cascade,
  course_id integer not null,
  answers jsonb not null,               -- [1, 3, 0, ...] chosen index per question
  score integer not null,
  total integer not null,
  created_at timestamptz not null default now()
);

create index if not exists exercise_attempts_set_user_idx
  on public.exercise_attempts (set_id, user_id, created_at desc);
create index if not exists exercise_attempts_user_course_idx
  on public.exercise_attempts (user_id, course_id);

alter table public.exercise_sets enable row level security;
alter table public.exercise_attempts enable row level security;

-- No policies: RLS denies anon/authenticated everything. Only the service role
-- (server routes) touches these tables.
revoke all on public.exercise_sets from anon, authenticated;
revoke all on public.exercise_attempts from anon, authenticated;
grant select, insert, update, delete on public.exercise_sets to service_role;
grant select, insert, update, delete on public.exercise_attempts to service_role;
