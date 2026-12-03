export async function telegramRequest(env, method, payload) {
  const response = await fetch(
    "https://api.telegram.org/bot" + env.BOT_TOKEN + "/" + method,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload)
    }
  );
  const result = await response.json();
  if (!result.ok) throw Error(result.description);
  return result.result;
}

export async function deleteTelegramMessage(env, messageId) {
  if (!messageId) return;
  try {
    await telegramRequest(env, "deleteMessage", {
      chat_id: env.CHAT_ID,
      message_id: messageId
    });
  } catch (error) {
    // A message may already have been deleted or become inaccessible.
  }
}
