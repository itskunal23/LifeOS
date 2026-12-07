-- Indexes for foreign keys that had no leading index (Supabase advisor: unindexed_foreign_keys).
-- save_id ones back loadGame's per-save reads; the rest keep cascade deletes of a save from
-- seq-scanning child tables once per NPC/account/post.
create index if not exists club_memberships_save_idx on public.club_memberships (save_id);
create index if not exists education_records_save_idx on public.education_records (save_id);
create index if not exists player_goals_save_idx on public.player_goals (save_id);
create index if not exists social_reactions_save_idx on public.social_reactions (save_id);

create index if not exists career_records_manager_npc_idx on public.career_records (manager_npc_id);
create index if not exists course_enrollments_education_idx on public.course_enrollments (education_id);
create index if not exists financial_transactions_account_idx on public.financial_transactions (account_id);
create index if not exists messages_npc_idx on public.messages (npc_id);
create index if not exists npc_memories_npc_only_idx on public.npc_memories (npc_id);
create index if not exists relationship_history_npc_only_idx on public.relationship_history (npc_id);
create index if not exists relationships_npc_idx on public.relationships (npc_id);
create index if not exists social_posts_author_npc_idx on public.social_posts (author_npc_id);
create index if not exists social_reactions_reactor_npc_idx on public.social_reactions (reactor_npc_id);
create index if not exists story_entries_npc_idx on public.story_entries (npc_id);

-- Supabase's default privileges grant EXECUTE on new functions to anon/authenticated directly,
-- which `revoke ... from public` doesn't remove. The signup trigger is never called by clients,
-- and every RLS policy using owns_save is scoped to authenticated.
revoke execute on function public.handle_new_user() from anon, authenticated;
revoke execute on function public.owns_save(uuid) from anon;
