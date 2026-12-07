-- LifeOS initial schema.
-- Accounts (auth.users/profiles) are separate from lives (game_saves). Each save owns its
-- own persistent world: NPCs, relationships, ledger, history.
--
-- Security model:
--   * RLS is enabled on every table. Players may only READ rows belonging to their own saves.
--   * Players never write game state directly. All writes go through server code using the
--     service role, which calls commit_game_state() after running the simulation engine.
--   * commit_game_state() is executable by service_role only.

create extension if not exists pgcrypto;

-- ── Accounts ────────────────────────────────────────────────────────────────

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, nullif(split_part(coalesce(new.email, ''), '@', 1), ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── Saves ───────────────────────────────────────────────────────────────────

create table public.game_saves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  slot_name text not null check (char_length(slot_name) between 1 and 80),
  status text not null default 'active' check (status in ('active', 'ended')),
  seed text not null,
  rng_counter integer not null default 0 check (rng_counter >= 0),
  version integer not null default 0 check (version >= 0),
  day integer not null default 0 check (day >= 0),
  hour real not null default 8 check (hour >= 0 and hour <= 24),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_played_at timestamptz not null default now()
);
create index game_saves_user_idx on public.game_saves (user_id, last_played_at desc);

create table public.player_characters (
  id uuid primary key,
  save_id uuid not null unique references public.game_saves (id) on delete cascade,
  first_name text not null check (char_length(first_name) between 1 and 40),
  last_name text not null check (char_length(last_name) between 1 and 40),
  pronouns text not null check (pronouns in ('he', 'she', 'they')),
  background text not null,
  birth_day integer not null,
  traits jsonb not null,
  energy real not null check (energy between 0 and 100),
  wellbeing real not null check (wellbeing between 0 and 100),
  stress real not null check (stress between 0 and 100),
  location_key text not null,
  home_key text not null,
  flags jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.character_skills (
  id uuid primary key,
  save_id uuid not null references public.game_saves (id) on delete cascade,
  skill_key text not null,
  xp real not null check (xp >= 0),
  unique (save_id, skill_key)
);

create table public.character_interests (
  id uuid primary key,
  save_id uuid not null references public.game_saves (id) on delete cascade,
  interest_key text not null,
  unique (save_id, interest_key)
);

-- ── People ──────────────────────────────────────────────────────────────────

create table public.npc_characters (
  id uuid primary key,
  save_id uuid not null references public.game_saves (id) on delete cascade,
  npc_key text not null,
  first_name text not null,
  last_name text not null,
  pronouns text not null check (pronouns in ('he', 'she', 'they')),
  birth_day integer not null,
  traits jsonb not null,
  occupation text not null,
  org_key text,
  major_key text,
  status text not null check (status in ('active', 'away')),
  progress jsonb not null default '{}'::jsonb,
  flags jsonb not null default '{}'::jsonb,
  unique (save_id, npc_key)
);

create table public.relationships (
  id uuid primary key,
  save_id uuid not null references public.game_saves (id) on delete cascade,
  npc_id uuid not null references public.npc_characters (id) on delete cascade,
  met_day integer,
  closeness real not null check (closeness between -100 and 100),
  trust real not null check (trust between 0 and 100),
  romance real not null check (romance between 0 and 100),
  status text not null check (status in ('acquaintance', 'friend', 'close_friend', 'strained', 'dating', 'partner')),
  roles jsonb not null default '[]'::jsonb,
  last_interaction_day integer,
  flags jsonb not null default '{}'::jsonb,
  unique (save_id, npc_id)
);

create table public.npc_memories (
  id uuid primary key,
  save_id uuid not null references public.game_saves (id) on delete cascade,
  npc_id uuid not null references public.npc_characters (id) on delete cascade,
  day integer not null,
  kind text not null,
  summary text not null check (char_length(summary) <= 500),
  weight smallint not null check (weight between 1 and 5),
  created_at timestamptz not null default now()
);
create index npc_memories_npc_idx on public.npc_memories (save_id, npc_id, day desc);

create table public.relationship_history (
  id uuid primary key,
  save_id uuid not null references public.game_saves (id) on delete cascade,
  npc_id uuid not null references public.npc_characters (id) on delete cascade,
  day integer not null,
  closeness_delta real not null,
  trust_delta real not null,
  romance_delta real not null,
  reason text not null,
  created_at timestamptz not null default now()
);
create index relationship_history_npc_idx on public.relationship_history (save_id, npc_id, day desc);

-- ── Education ───────────────────────────────────────────────────────────────

create table public.education_records (
  id uuid primary key,
  save_id uuid not null references public.game_saves (id) on delete cascade,
  institution_key text not null,
  major_key text,
  status text not null check (status in ('enrolled', 'graduated', 'withdrawn')),
  start_day integer not null,
  end_day integer,
  credits_earned integer not null default 0 check (credits_earned >= 0),
  credits_attempted integer not null default 0 check (credits_attempted >= 0),
  grade_points real not null default 0,
  terms_completed integer not null default 0,
  honors text
);

create table public.course_enrollments (
  id uuid primary key,
  save_id uuid not null references public.game_saves (id) on delete cascade,
  education_id uuid not null references public.education_records (id) on delete cascade,
  course_key text not null,
  term_index integer not null check (term_index >= 0),
  mastery real not null check (mastery between 0 and 100),
  sessions_held integer not null default 0,
  sessions_attended integer not null default 0,
  last_attended_day integer,
  assignment_progress real not null default 0,
  assignment_scores jsonb not null default '[]'::jsonb,
  exam_score real,
  final_score real,
  letter text,
  status text not null check (status in ('active', 'passed', 'failed', 'dropped'))
);
create index course_enrollments_term_idx on public.course_enrollments (save_id, term_index);

-- ── Careers ─────────────────────────────────────────────────────────────────

create table public.career_records (
  id uuid primary key,
  save_id uuid not null references public.game_saves (id) on delete cascade,
  position_key text not null,
  org_key text not null,
  track_key text not null,
  kind text not null check (kind in ('part_time', 'internship', 'full_time')),
  level integer not null default 0,
  title text not null,
  status text not null check (status in ('pending', 'active', 'completed', 'quit', 'let_go')),
  start_day integer not null,
  end_day integer,
  pay_cents bigint not null check (pay_cents >= 0),
  performance real not null check (performance between 0 and 100),
  metrics jsonb not null default '{}'::jsonb,
  manager_npc_id uuid references public.npc_characters (id) on delete set null,
  last_review_day integer,
  review_history jsonb not null default '[]'::jsonb
);
create index career_records_save_idx on public.career_records (save_id, status);

create table public.job_applications (
  id uuid primary key,
  save_id uuid not null references public.game_saves (id) on delete cascade,
  position_key text not null,
  status text not null check (status in ('submitted', 'interviewing', 'offered', 'rejected', 'accepted', 'declined', 'expired')),
  applied_day integer not null,
  next_step_day integer not null,
  score real,
  note text
);
create index job_applications_save_idx on public.job_applications (save_id, status);

-- ── Money ───────────────────────────────────────────────────────────────────

create table public.financial_accounts (
  id uuid primary key,
  save_id uuid not null references public.game_saves (id) on delete cascade,
  kind text not null check (kind in ('checking', 'savings', 'credit', 'student_loan')),
  name text not null,
  balance_cents bigint not null,
  limit_cents bigint,
  unique (save_id, kind),
  -- Cash accounts can never go negative; debt lives on credit/loan accounts.
  constraint cash_accounts_non_negative check (kind not in ('checking', 'savings') or balance_cents >= 0)
);

create table public.financial_transactions (
  id uuid primary key,
  save_id uuid not null references public.game_saves (id) on delete cascade,
  account_id uuid not null references public.financial_accounts (id) on delete cascade,
  day integer not null,
  amount_cents bigint not null,
  category text not null,
  description text not null,
  balance_after_cents bigint not null,
  created_at timestamptz not null default now()
);
create index financial_transactions_save_idx on public.financial_transactions (save_id, day desc);

-- ── Events, goals, achievements, story ──────────────────────────────────────

create table public.game_events (
  id uuid primary key,
  save_id uuid not null references public.game_saves (id) on delete cascade,
  event_key text not null,
  day integer not null,
  status text not null check (status in ('pending', 'resolved', 'expired')),
  context jsonb not null default '{}'::jsonb,
  choice_key text,
  resolved_day integer,
  expires_day integer,
  outcome text
);
create index game_events_save_idx on public.game_events (save_id, status, day desc);

create table public.player_goals (
  id uuid primary key,
  save_id uuid not null references public.game_saves (id) on delete cascade,
  goal_key text not null,
  status text not null check (status in ('active', 'completed', 'abandoned')),
  created_day integer not null,
  completed_day integer
);

create table public.character_achievements (
  id uuid primary key,
  save_id uuid not null references public.game_saves (id) on delete cascade,
  achievement_key text not null,
  day integer not null,
  unique (save_id, achievement_key)
);

create table public.story_entries (
  id uuid primary key,
  save_id uuid not null references public.game_saves (id) on delete cascade,
  day integer not null,
  age integer not null,
  category text not null check (category in ('education', 'career', 'relationships', 'finance', 'life', 'achievement', 'health')),
  title text not null,
  body text not null,
  significance smallint not null check (significance between 1 and 3),
  npc_id uuid references public.npc_characters (id) on delete set null,
  created_at timestamptz not null default now()
);
create index story_entries_save_idx on public.story_entries (save_id, day);

-- ── Connect (social) ────────────────────────────────────────────────────────

create table public.social_posts (
  id uuid primary key,
  save_id uuid not null references public.game_saves (id) on delete cascade,
  author_npc_id uuid references public.npc_characters (id) on delete cascade,
  day integer not null,
  kind text not null,
  body text not null check (char_length(body) <= 2000),
  created_at timestamptz not null default now()
);
create index social_posts_save_idx on public.social_posts (save_id, day desc);

create table public.social_reactions (
  id uuid primary key,
  save_id uuid not null references public.game_saves (id) on delete cascade,
  post_id uuid not null references public.social_posts (id) on delete cascade,
  reactor_npc_id uuid references public.npc_characters (id) on delete cascade,
  kind text not null check (kind in ('applaud', 'support', 'insightful')),
  day integer not null
);
create index social_reactions_post_idx on public.social_reactions (post_id);
-- One reaction per person per post; the player is the NULL reactor.
create unique index social_reactions_unique_npc on public.social_reactions (post_id, reactor_npc_id) where reactor_npc_id is not null;
create unique index social_reactions_unique_player on public.social_reactions (post_id) where reactor_npc_id is null;

create table public.messages (
  id uuid primary key,
  save_id uuid not null references public.game_saves (id) on delete cascade,
  npc_id uuid not null references public.npc_characters (id) on delete cascade,
  from_player boolean not null,
  day integer not null,
  hour real not null,
  body text not null check (char_length(body) <= 1000),
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index messages_thread_idx on public.messages (save_id, npc_id, day desc);

create table public.club_memberships (
  id uuid primary key,
  save_id uuid not null references public.game_saves (id) on delete cascade,
  club_key text not null,
  status text not null check (status in ('active', 'left')),
  joined_day integer not null,
  left_day integer,
  standing real not null check (standing between 0 and 100)
);

-- ── Simulation bookkeeping ──────────────────────────────────────────────────

create table public.simulation_snapshots (
  id uuid primary key,
  save_id uuid not null references public.game_saves (id) on delete cascade,
  day integer not null,
  kind text not null check (kind in ('year_start')),
  data jsonb not null,
  created_at timestamptz not null default now()
);
create index simulation_snapshots_save_idx on public.simulation_snapshots (save_id, day);

-- Every committed action, keyed for idempotency: a retried request with the same key
-- returns the original result instead of applying twice.
create table public.action_log (
  id uuid primary key default gen_random_uuid(),
  save_id uuid not null references public.game_saves (id) on delete cascade,
  idempotency_key text not null check (char_length(idempotency_key) between 8 and 100),
  day integer not null,
  hour real not null,
  action_type text not null,
  summary text not null,
  result jsonb not null,
  created_at timestamptz not null default now(),
  unique (save_id, idempotency_key)
);
create index action_log_save_idx on public.action_log (save_id, created_at desc);

-- ── Row Level Security ──────────────────────────────────────────────────────

alter table public.profiles enable row level security;
alter table public.game_saves enable row level security;

create policy "Own profile: read" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "Own profile: update" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "Own saves: read" on public.game_saves for select to authenticated using (user_id = (select auth.uid()));

-- Helper used by per-save policies. SECURITY DEFINER so it can read game_saves without
-- recursive policy evaluation; it only ever answers for the calling user.
create or replace function public.owns_save(p_save_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.game_saves s where s.id = p_save_id and s.user_id = (select auth.uid()));
$$;
revoke all on function public.owns_save(uuid) from public;
grant execute on function public.owns_save(uuid) to authenticated;

do $$
declare
  t text;
begin
  foreach t in array array[
    'player_characters', 'character_skills', 'character_interests', 'npc_characters', 'relationships',
    'npc_memories', 'relationship_history', 'education_records', 'course_enrollments', 'career_records',
    'job_applications', 'financial_accounts', 'financial_transactions', 'game_events', 'player_goals',
    'character_achievements', 'story_entries', 'social_posts', 'social_reactions', 'messages',
    'club_memberships', 'simulation_snapshots', 'action_log'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "Own save: read" on public.%I for select to authenticated using (public.owns_save(save_id))', t);
  end loop;
end;
$$;

-- No insert/update/delete policies exist for game tables: browsers cannot write game state.

-- ── Atomic commit ───────────────────────────────────────────────────────────

-- Upserts rows (as JSON) into one whitelisted per-save table. Every row must belong to p_save_id.
create or replace function public.lp_upsert_rows(p_table text, p_save_id uuid, p_rows jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_cols text;
  v_updates text;
  v_bad integer;
begin
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then
    return;
  end if;
  if p_table not in (
    'player_characters', 'character_skills', 'character_interests', 'npc_characters', 'relationships',
    'npc_memories', 'relationship_history', 'education_records', 'course_enrollments', 'career_records',
    'job_applications', 'financial_accounts', 'financial_transactions', 'game_events', 'player_goals',
    'character_achievements', 'story_entries', 'social_posts', 'social_reactions', 'messages',
    'club_memberships', 'simulation_snapshots'
  ) then
    raise exception 'table % is not writable', p_table using errcode = '42501';
  end if;
  select count(*) into v_bad from jsonb_array_elements(p_rows) r where (r ->> 'save_id')::uuid is distinct from p_save_id;
  if v_bad > 0 then
    raise exception 'rows for another save were rejected' using errcode = '42501';
  end if;

  select
    string_agg(format('%I', a.attname), ', ' order by a.attnum),
    string_agg(format('%1$I = excluded.%1$I', a.attname), ', ' order by a.attnum)
      filter (where a.attname not in ('id', 'save_id'))
  into v_cols, v_updates
  from pg_attribute a
  where a.attrelid = format('public.%I', p_table)::regclass
    and a.attnum > 0
    and not a.attisdropped
    and a.attname not in ('created_at', 'updated_at');

  execute format(
    'insert into public.%1$I (%2$s) select %2$s from jsonb_populate_recordset(null::public.%1$I, $1) on conflict (id) do update set %3$s',
    p_table, v_cols, v_updates
  ) using p_rows;
end;
$$;

-- Applies one simulated action atomically:
--   * idempotent on (save_id, idempotency_key)
--   * optimistic concurrency on game_saves.version
--   * ownership re-checked against p_user_id
create or replace function public.commit_game_state(
  p_save_id uuid,
  p_user_id uuid,
  p_expected_version integer,
  p_idempotency_key text,
  p_save jsonb,
  p_changes jsonb,
  p_log jsonb
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_version integer;
  v_existing jsonb;
  v_table text;
begin
  select result into v_existing from public.action_log where save_id = p_save_id and idempotency_key = p_idempotency_key;
  if found then
    return jsonb_build_object('status', 'duplicate', 'result', v_existing);
  end if;

  select version into v_version from public.game_saves where id = p_save_id and user_id = p_user_id for update;
  if not found then
    raise exception 'save not found' using errcode = 'P0002';
  end if;
  if v_version <> p_expected_version then
    return jsonb_build_object('status', 'conflict', 'version', v_version);
  end if;

  update public.game_saves set
    version = version + 1,
    day = (p_save ->> 'day')::integer,
    hour = (p_save ->> 'hour')::real,
    rng_counter = (p_save ->> 'rng_counter')::integer,
    status = p_save ->> 'status',
    updated_at = now(),
    last_played_at = now()
  where id = p_save_id;

  -- Order matters for foreign keys (parents before children).
  foreach v_table in array array[
    'player_characters', 'character_skills', 'character_interests', 'npc_characters', 'relationships',
    'education_records', 'course_enrollments', 'career_records', 'job_applications', 'financial_accounts',
    'financial_transactions', 'game_events', 'player_goals', 'character_achievements', 'story_entries',
    'social_posts', 'social_reactions', 'messages', 'club_memberships', 'npc_memories',
    'relationship_history', 'simulation_snapshots'
  ] loop
    perform public.lp_upsert_rows(v_table, p_save_id, p_changes -> v_table);
  end loop;

  if p_log is not null then
    insert into public.action_log (save_id, idempotency_key, day, hour, action_type, summary, result)
    values (
      p_save_id, p_idempotency_key, (p_log ->> 'day')::integer, (p_log ->> 'hour')::real,
      p_log ->> 'action_type', p_log ->> 'summary', coalesce(p_log -> 'result', '{}'::jsonb)
    );
  end if;

  return jsonb_build_object('status', 'ok', 'version', v_version + 1);
end;
$$;

revoke all on function public.lp_upsert_rows(text, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.commit_game_state(uuid, uuid, integer, text, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.lp_upsert_rows(text, uuid, jsonb) to service_role;
grant execute on function public.commit_game_state(uuid, uuid, integer, text, jsonb, jsonb, jsonb) to service_role;
