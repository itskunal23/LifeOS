-- Player-chosen identity: nationality, optional cultural background and a real-world
-- hometown, stored as one small JSON object on the character. Null means not provided,
-- which is also how characters created before this migration read.
-- Shape and allowed values are validated by the server (src/content/identity.ts); the
-- database guarantees it's an object of bounded size. Writes still only happen through
-- commit_game_state, and RLS still limits reads to the owner.

alter table public.player_characters
  add column identity jsonb
  constraint player_characters_identity_shape check (
    identity is null
    or (jsonb_typeof(identity) = 'object' and pg_column_size(identity) <= 2048)
  );
