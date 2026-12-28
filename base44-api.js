function entityList(payload) {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return null;
  const candidates = [
    payload.data,
    payload.entities,
    payload.results,
    payload.items,
    payload.records,
    payload.data?.entities,
    payload.data?.items,
    payload.data?.records,
    payload.result?.entities,
  ];
  return candidates.find(Array.isArray) || null;
}

module.exports = { entityList };
