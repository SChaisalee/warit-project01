-- LINE Open Chat link per course, shown only to students who bought it.
-- course_id covers both static (id < 100) and DB courses, so no FK.
-- RLS with no policies + no anon/authenticated grants: only the service-role
-- /api/community and /api/admin/community routes read it, after checking that
-- the caller owns the course — the link never ships in public code or data.
create table if not exists public.course_community (
  course_id integer primary key,
  openchat_url text not null check (openchat_url ~ '^https://line\.me/' and char_length(openchat_url) <= 300),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

alter table public.course_community enable row level security;
revoke all on public.course_community from anon, authenticated;
grant select, insert, update, delete on public.course_community to service_role;
