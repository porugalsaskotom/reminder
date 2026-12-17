import { DEFAULT_STATE } from "../config/default-state.js";

export async function loadState(env) {
  const row = await env.DB
    .prepare("SELECT state_json FROM bot_state WHERE id=1")
    .first();

  if (!row) {
    const initialState = { ...DEFAULT_STATE };
    await saveState(env, initialState);
    return initialState;
  }

  let storedState;
  try {
    storedState = JSON.parse(row.state_json);
  } catch (error) {
    throw new Error("Failed to parse bot_state.state_json for id=1", { cause: error });
  }

  const {
    pending_month_day,
    pending_year_month,
    menu_configured,
    ...currentState
  } = storedState;

  return { ...DEFAULT_STATE, ...currentState };
}

export async function saveState(env, state) {
  await env.DB.prepare(
    "INSERT INTO bot_state(id,state_json) VALUES(1,?) " +
    "ON CONFLICT(id) DO UPDATE SET state_json=excluded.state_json"
  ).bind(JSON.stringify(state)).run();
}
