-- Migration: exercise pass mark + coin rewards
-- Created: 2026-12-20
-- Additive only.
--
-- * exercise_sets.pass_percent   score (in %) a student needs to pass the set.
--                                Below it they see only their total and retake;
--                                the key, explanations and answer clip open
--                                once they pass, and then the set is done.
-- * exercise_sets.pass_coins     coins for passing (once per student per set)
-- * exercise_sets.perfect_coins  coins instead of pass_coins for a full score
-- * exercise_attempts.passed     whether that attempt met the pass mark in
--                                force when it was sent (so a later change of
--                                pass mark never takes a pass away)

alter table public.exercise_sets
  add column if not exists pass_percent smallint not null default 60
    check (pass_percent between 1 and 100),
  add column if not exists pass_coins integer not null default 0
    check (pass_coins between 0 and 100000),
  add column if not exists perfect_coins integer not null default 0
    check (perfect_coins between 0 and 100000);

alter table public.exercise_attempts
  add column if not exists passed boolean not null default false;

-- Earlier attempts: judged against the default pass mark (60%).
update public.exercise_attempts
set passed = (total > 0 and score * 100 >= 60 * total)
where not passed;

create index if not exists idx_exercise_attempts_set_user_passed
  on public.exercise_attempts (set_id, user_id) where passed;
