function activeChannels(primaryRows, fallbackRows, configuredChannelId) {
  const source = Array.isArray(primaryRows) && primaryRows.length
    ? primaryRows
    : Array.isArray(fallbackRows) && fallbackRows.length
      ? fallbackRows
      : configuredChannelId
        ? [{ chat_id: configuredChannelId, title: "N3mak Radar24", active: true }]
        : [];
  const seen = new Set();
  const result = [];
  for (const row of source) {
    if (!row || row.active === false || !row.chat_id) continue;
    const chatId = String(row.chat_id);
    if (seen.has(chatId)) continue;
    seen.add(chatId);
    result.push({ chat_id: chatId, title: row.title || "" });
  }
  return result;
}

module.exports = { activeChannels };
