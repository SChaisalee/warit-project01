-- Migration: live-class Zoom link per course, shown only to students who bought it
-- Created: 2026-12-22
-- Same setup as course_community: course_id covers static and DB courses (no
-- FK), RLS with no policies and no anon/authenticated grants. Only the
-- service-role /api/community and /api/admin/zoom routes touch it, after
-- checking the caller, so the link never ships in public code or data.
create table if not exists public.course_zoom (
  course_id integer primary key,
  zoom_url text not null check (zoom_url ~ '^https://([a-z0-9-]+\.)*zoom\.us/' and char_length(zoom_url) <= 500),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

alter table public.course_zoom enable row level security;
revoke all on public.course_zoom from anon, authenticated;
grant select, insert, update, delete on public.course_zoom to service_role;
