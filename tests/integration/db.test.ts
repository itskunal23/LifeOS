// Exercises the real Postgres schema in the local Supabase stack: RLS isolation, the atomic
// commit RPC, idempotency and optimistic versioning. Runs SQL through psql inside the DB
// container, so it needs no API keys. Skips when the local stack isn't running.
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { performAction } from "@/game-engine/actions";
import { createNewLife } from "@/game-engine/create";
import { COLLECTIONS, type GameState } from "@/game-engine/types";
import { diffState, toRow } from "@/server/rows";

const CONTAINER = process.env.SUPABASE_DB_CONTAINER ?? "supabase_db_lifepath";

function dbUp(): boolean {
  try {
    return execFileSync("docker", ["inspect", "-f", "{{.State.Running}}", CONTAINER], { encoding: "utf8" }).trim() === "true";
  } catch {
    return false;
  }
}

function sql(query: string): string {
  return execFileSync("docker", ["exec", "-i", CONTAINER, "psql", "-U", "postgres", "-d", "postgres", "-At", "-v", "ON_ERROR_STOP=1", "-q"], { input: query, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }).trim();
}

function sqlFails(query: string): string {
  try {
    sql(query);
    return "";
  } catch (e) {
    return String((e as { stderr?: string }).stderr ?? e);
  }
}

const lit = (v: unknown) => `$j$${JSON.stringify(v)}$j$::jsonb`;

const asUser = (uid: string, q: string) => `begin; set local role authenticated; set local request.jwt.claims = '{"sub":"${uid}","role":"authenticated"}'; ${q}; commit;`;
const asService = (q: string) => `begin; set local role service_role; ${q}; commit;`;

function commitSql(saveId: string, userId: string, expected: number, key: string, state: GameState, changes: unknown) {
  const save = { day: state.save.day, hour: state.save.hour, rng_counter: state.save.rngCounter, status: state.save.status };
  const log = { day: state.save.day, hour: state.save.hour, action_type: "test", summary: "test", result: { ok: true, key } };
  return asService(`select public.commit_game_state('${saveId}', '${userId}', ${expected}, '${key}', ${lit(save)}, ${lit(changes)}, ${lit(log)})`);
}

function baselineOf(state: GameState) {
  const b = new Map<string, string>();
  b.set(`character:${state.character.id}`, JSON.stringify(toRow(state.character)));
  for (const c of COLLECTIONS) for (const row of state[c] as { id: string }[]) b.set(`${c}:${row.id}`, JSON.stringify(toRow(row)));
  return b;
}

describe.skipIf(!dbUp())("database: schema, RLS and commits", () => {
  const userA = randomUUID();
  const userB = randomUUID();
  const saveId = randomUUID();
  const ctx = { newId: () => randomUUID() };
  let state = createNewLife(saveId, "db-test-seed", { firstName: "Ivy", lastName: "Marsh", pronouns: "she", background: "first_gen", interests: ["technology"], tendencies: {}, intendedMajor: "cs", goals: [] }, ctx);

  it("creates profiles for new auth users", () => {
    for (const [id, email] of [
      [userA, `a-${userA}@example.test`],
      [userB, `b-${userB}@example.test`],
    ])
      sql(`insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at) values ('${id}', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '${email}', '{}', '{}', now(), now());`);
    expect(sql(`select count(*) from public.profiles where id in ('${userA}', '${userB}');`)).toBe("2");
  });

  it("writes a whole new life in one commit", () => {
    sql(asService(`insert into public.game_saves (id, user_id, slot_name, seed, rng_counter, version, day, hour) values ('${saveId}', '${userA}', 'Ivy Marsh', 'db-test-seed', 0, 0, 0, 8)`));
    const out = sql(commitSql(saveId, userA, 0, `create:${saveId}`, state, diffState(state, new Map())));
    expect(JSON.parse(out)).toEqual({ status: "ok", version: 1 });
    expect(sql(`select count(*) from public.npc_characters where save_id = '${saveId}';`)).toBe(String(state.npcs.length));
    expect(sql(`select count(*) from public.course_enrollments where save_id = '${saveId}';`)).toBe(String(state.enrollments.length));
  });

  it("keeps the ledger consistent with account balances", () => {
    const rows = sql(
      `select a.kind, a.balance_cents, coalesce(sum(t.amount_cents), 0) from public.financial_accounts a left join public.financial_transactions t on t.account_id = a.id where a.save_id = '${saveId}' group by a.id;`,
    );
    for (const line of rows.split("\n")) {
      const [, balance, sum] = line.split("|");
      expect(balance).toBe(sum);
    }
  });

  it("lets the owner read their save and hides it from everyone else", () => {
    expect(sql(asUser(userA, `select count(*) from public.player_characters where save_id = '${saveId}'`))).toContain("1");
    expect(sql(asUser(userB, `select count(*) from public.player_characters where save_id = '${saveId}'`))).toContain("0");
    expect(sql(asUser(userB, `select count(*) from public.financial_transactions where save_id = '${saveId}'`))).toContain("0");
    expect(sql(`begin; set local role anon; select count(*) from public.game_saves where id = '${saveId}'; commit;`)).toContain("0");
  });

  it("refuses direct writes from browser roles", () => {
    expect(sqlFails(asUser(userA, `update public.financial_accounts set balance_cents = 99999999 where save_id = '${saveId}' returning id`))).toBe("");
    // RLS with no write policy: the update matches no rows, so balances are untouched.
    expect(sql(`select max(balance_cents) < 99999999 from public.financial_accounts where save_id = '${saveId}';`)).toBe("t");
    expect(sqlFails(asUser(userA, `insert into public.game_saves (id, user_id, slot_name, seed) values ('${randomUUID()}', '${userA}', 'x', 'y')`))).toMatch(/row-level security|permission denied/);
    expect(sqlFails(asUser(userA, `select public.commit_game_state('${saveId}', '${userA}', 1, 'k', '{}', '{}', null)`))).toMatch(/permission denied/);
  });

  it("commits an action, then treats a replay as a duplicate and a stale version as a conflict", () => {
    const baseline = baselineOf(state);
    const outcome = performAction(state, { type: "end_day" }, ctx);
    expect(outcome.result.ok).toBe(true);
    const changes = diffState(outcome.state, baseline);
    expect(Object.keys(changes).length).toBeGreaterThan(0);
    const key = randomUUID();

    expect(JSON.parse(sql(commitSql(saveId, userA, 1, key, outcome.state, changes)))).toEqual({ status: "ok", version: 2 });
    expect(sql(`select day, version from public.game_saves where id = '${saveId}';`)).toBe(`${outcome.state.save.day}|2`);

    const dup = JSON.parse(sql(commitSql(saveId, userA, 1, key, outcome.state, changes)));
    expect(dup.status).toBe("duplicate");
    expect(sql(`select version from public.game_saves where id = '${saveId}';`)).toBe("2");

    const conflict = JSON.parse(sql(commitSql(saveId, userA, 1, randomUUID(), outcome.state, changes)));
    expect(conflict).toEqual({ status: "conflict", version: 2 });
    state = outcome.state;
  });

  it("rejects a commit naming a user who doesn't own the save", () => {
    expect(sqlFails(commitSql(saveId, userB, 2, randomUUID(), state, {}))).toMatch(/save not found/);
  });

  it("rejects rows smuggled in for another save", () => {
    const other = { ...toRow(state.character), id: randomUUID(), save_id: randomUUID() };
    expect(sqlFails(commitSql(saveId, userA, 2, randomUUID(), state, { player_characters: [other] }))).not.toBe("");
  });

  it("stores a character's identity, keeps it private, and reads older characters as null", () => {
    // This life was created without identity, like every save made before the feature.
    expect(sql(`select identity is null from public.player_characters where save_id = '${saveId}';`)).toBe("t");

    const identity = { nationality: "IN", ethnicities: ["south_asian"], ethnicitySelfDescribed: null, hometown: { city: "Mumbai", countryCode: "IN", source: "dataset" as const } };
    const baseline = baselineOf(state);
    const outcome = performAction(state, { type: "identity", identity }, ctx);
    expect(outcome.result.ok).toBe(true);
    const changes = diffState(outcome.state, baseline);
    expect(Object.keys(changes)).toEqual(["player_characters"]);
    expect(JSON.parse(sql(commitSql(saveId, userA, 2, randomUUID(), outcome.state, changes)))).toEqual({ status: "ok", version: 3 });
    state = outcome.state;

    expect(JSON.parse(sql(asUser(userA, `select identity from public.player_characters where save_id = '${saveId}'`)))).toEqual(identity);
    expect(sql(asUser(userB, `select count(*) from public.player_characters where identity is not null and save_id = '${saveId}'`))).toContain("0");
    // Browsers can't write it, and the owner can't move the character to another save.
    expect(sqlFails(asUser(userA, `update public.player_characters set identity = '{}'::jsonb, save_id = gen_random_uuid() where save_id = '${saveId}' returning id`))).toBe("");
    expect(JSON.parse(sql(`select identity from public.player_characters where save_id = '${saveId}';`))).toEqual(identity);
    // The column only accepts a small JSON object.
    expect(sqlFails(`update public.player_characters set identity = '["IN"]'::jsonb where save_id = '${saveId}';`)).toMatch(/player_characters_identity_shape/);
    expect(sqlFails(`update public.player_characters set identity = jsonb_build_object('x', repeat('a', 5000)) where save_id = '${saveId}';`)).toMatch(/player_characters_identity_shape/);
  });

  it("only the server can grant the full game, and players only see their own", () => {
    expect(sqlFails(asUser(userA, `insert into public.entitlements (user_id, product_key, source) values ('${userA}', 'full_game', 'purchase')`))).toMatch(/permission denied|row-level security/);
    sql(asService(`insert into public.entitlements (user_id, product_key, source, external_ref) values ('${userA}', 'full_game', 'purchase', 'test-${userA}')`));
    expect(sql(asUser(userA, `select product_key from public.entitlements`))).toContain("full_game");
    expect(sql(asUser(userB, `select count(*) from public.entitlements`))).toContain("0");
    expect(sqlFails(asUser(userA, `update public.entitlements set revoked_at = now() where user_id = '${userA}'`))).toMatch(/permission denied/);
    expect(sqlFails(asUser(userB, `delete from public.entitlements where user_id = '${userA}'`))).toMatch(/permission denied/);
    // A replayed payment webhook can't grant twice.
    expect(sqlFails(asService(`insert into public.entitlements (user_id, product_key, source, external_ref) values ('${userB}', 'full_game', 'purchase', 'test-${userA}')`))).toMatch(/duplicate key/);
  });

  it("rate limits are shared, counted per window, and only the server can use them", () => {
    const key = `test-${randomUUID()}`;
    const hit = () => sql(asService(`select public.rate_limit_hit('${key}', 2, 60000)`));
    expect([hit(), hit(), hit()]).toEqual(["t", "t", "f"]);
    // A window that has passed starts counting again.
    sql(`update public.rate_limits set window_start = now() - interval '2 minutes' where key = '${key}';`);
    expect(hit()).toBe("t");
    expect(sqlFails(asUser(userA, `select public.rate_limit_hit('${key}', 2, 60000)`))).toMatch(/permission denied/);
    expect(sqlFails(asUser(userA, `select count(*) from public.rate_limits`))).toMatch(/permission denied/);
    sql(`delete from public.rate_limits where key = '${key}';`);
  });

  it("deleting the user removes everything they owned", () => {
    sql(`delete from auth.users where id in ('${userA}', '${userB}');`);
    expect(sql(`select count(*) from public.game_saves where id = '${saveId}';`)).toBe("0");
    expect(sql(`select count(*) from public.financial_transactions where save_id = '${saveId}';`)).toBe("0");
    expect(sql(`select count(*) from public.entitlements where user_id = '${userA}';`)).toBe("0");
  });
});
