import { DEFAULT_STATE } from "../config/default-state.js";

const UPDATE_RETENTION_SECONDS = 30 * 24 * 60 * 60;
const UPDATE_CLAIM_LEASE_SECONDS = 5 * 60;

const STATE_LOCK_LEASE_SECONDS = 20 * 60;

export async function loadState(env, claimToken = null) {
  const row = await env.DB
    .prepare("SELECT state_json FROM bot_state WHERE id=1")
    .first();

  if (!row) {
    const initialState = { ...DEFAULT_STATE, tasks: [...DEFAULT_STATE.tasks] };
    if (claimToken) await saveStateWithLock(env, initialState, claimToken);
    else await saveState(env, initialState);
    return initialState;
  }

  let storedState;
  try {
    storedState = JSON.parse(row.state_json);
  } catch (error) {
    throw new Error("Failed to parse bot_state.state_json for id=1", { cause: error });
  }

  if (!storedState || typeof storedState !== "object" ||
      Array.isArray(storedState) || !Array.isArray(storedState.tasks)) {
    throw new Error("Invalid bot_state.state_json structure for id=1: expected an object with a tasks array");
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

export async function saveStateWithLock(env, state, claimToken) {
  const now = Math.floor(Date.now() / 1000);
  const lock = await env.DB.prepare(
    "UPDATE bot_state_lock SET claimed_at=? " +
    "WHERE id=1 AND claim_token=? AND claimed_at>?"
  ).bind(now, claimToken, now - STATE_LOCK_LEASE_SECONDS).run();

  if (lock.meta.changes !== 1) {
    throw new Error("Failed to save state: D1 state lock is no longer owned");
  }

  const result = await env.DB.prepare(
    "INSERT INTO bot_state(id,state_json) " +
    "SELECT 1, ? WHERE EXISTS (" +
    "SELECT 1 FROM bot_state_lock " +
    "WHERE id=1 AND claim_token=? AND claimed_at>?) " +
    "ON CONFLICT(id) DO UPDATE SET state_json=excluded.state_json"
  ).bind(JSON.stringify(state), claimToken, now - STATE_LOCK_LEASE_SECONDS).run();

  if (result.meta.changes !== 1) {
    throw new Error("Failed to save state: D1 state lock is no longer owned");
  }
}

export async function acquireStateLock(env, claimToken) {
  const now = Math.floor(Date.now() / 1000);
  const claim = await env.DB.prepare(
    "INSERT INTO bot_state_lock(id,claim_token,claimed_at) VALUES(1,?,?) " +
    "ON CONFLICT(id) DO UPDATE SET " +
    "claim_token=excluded.claim_token, claimed_at=excluded.claimed_at " +
    "WHERE bot_state_lock.claimed_at <= ? " +
    "RETURNING id"
  ).bind(claimToken, now, now - STATE_LOCK_LEASE_SECONDS).first();

  return Boolean(claim);
}

export async function releaseStateLock(env, claimToken) {
  await env.DB.prepare(
    "DELETE FROM bot_state_lock WHERE id=1 AND claim_token=?"
  ).bind(claimToken).run();
}

export async function claimTelegramUpdate(env, updateId, claimToken) {
  const now = Math.floor(Date.now() / 1000);

  await env.DB.prepare(
    "DELETE FROM telegram_updates WHERE COALESCE(processed_at, claimed_at) < ?"
  ).bind(now - UPDATE_RETENTION_SECONDS).run();

  const claim = await env.DB.prepare(
    "INSERT INTO telegram_updates(update_id,status,claim_token,claimed_at,processed_at) " +
    "VALUES(?, 'processing', ?, ?, NULL) " +
    "ON CONFLICT(update_id) DO UPDATE SET " +
    "status='processing', claim_token=excluded.claim_token, " +
    "claimed_at=excluded.claimed_at, processed_at=NULL " +
    "WHERE telegram_updates.status='failed' " +
    "OR (telegram_updates.status='processing' AND telegram_updates.claimed_at <= ?) " +
    "RETURNING update_id"
  ).bind(
    updateId,
    claimToken,
    now,
    now - UPDATE_CLAIM_LEASE_SECONDS
  ).first();

  if (claim) return "claimed";

  const existing = await env.DB.prepare(
    "SELECT status FROM telegram_updates WHERE update_id=?"
  ).bind(updateId).first();

  return existing?.status === "processed" ? "processed" : "busy";
}

export async function completeTelegramUpdate(env, updateId, claimToken) {
  const now = Math.floor(Date.now() / 1000);
  const result = await env.DB.prepare(
    "UPDATE telegram_updates SET status='processed', processed_at=? " +
    "WHERE update_id=? AND status='processing' AND claim_token=?"
  ).bind(now, updateId, claimToken).run();

  if (result.meta.changes !== 1) {
    throw new Error("Failed to complete Telegram update claim");
  }
}

export async function releaseTelegramUpdate(env, updateId, claimToken) {
  await env.DB.prepare(
    "UPDATE telegram_updates SET status='failed' " +
    "WHERE update_id=? AND status='processing' AND claim_token=?"
  ).bind(updateId, claimToken).run();
}
