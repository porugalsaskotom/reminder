import { DEFAULT_STATE } from "../config/default-state.js";
import { migrateStateToPeriodic } from "../domain/recurrence-migration.js";

export async function loadState(env) {
  const row = await env.DB
    .prepare("SELECT state_json FROM bot_state WHERE id=1")
    .first();

  const stored = row ? JSON.parse(row.state_json) : { ...DEFAULT_STATE };
  const merged = { ...DEFAULT_STATE, ...stored };
  const migration = migrateStateToPeriodic(merged);

  if (migration.changed || !row) {
    await saveState(env, migration.state);
  }

  return migration.state;
}

export async function saveState(env, state) {
  await env.DB.prepare(
    "INSERT INTO bot_state(id,state_json) VALUES(1,?) " +
    "ON CONFLICT(id) DO UPDATE SET state_json=excluded.state_json"
  ).bind(JSON.stringify(state)).run();
}
