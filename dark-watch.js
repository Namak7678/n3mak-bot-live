async function sendDarkWatch(chatId, signals, watchStats, sendTelegram) {
  const rows = Array.isArray(signals) ? signals : [];
  const watch = Array.isArray(watchStats) ? watchStats : [];
  const channels = watch.map((item) => `${item.channel} (${item.posts})`).join(", ") || "لا قنوات بعد";
  const body = rows.length
    ? rows.map((item, index) => `${index + 1}. ${item.title}\n${item.detail}`).join("\n\n")
    : "لا إشارات بعد من القنوات العامة.";
  return sendTelegram({
    chat_id: chatId,
    text: `دارك ووتش\n\nالقنوات: ${channels}\n\n${body}`,
  });
}

module.exports = { sendDarkWatch };
