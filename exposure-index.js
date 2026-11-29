const SNAPSHOT_URL = "https://raw.githubusercontent.com/Namak7678/n3mak-exposure-index/main/data/latest.json";
const MAX_SNAPSHOT_AGE_MS = 48 * 60 * 60 * 1000;

function validCountries(value) {
  if (!Array.isArray(value)) return [];
  return value.filter((row) =>
    row &&
    typeof row.country === "string" &&
    /^[A-Z]{2}$/.test(row.country) &&
    Number.isFinite(Number(row.victims)) &&
    Number(row.victims) >= 0
  ).map((row) => ({
    country: row.country,
    victims: Number(row.victims),
    index: Number.isFinite(Number(row.index)) ? Number(row.index) : 0,
    level: typeof row.level === "string" ? row.level : "watch",
  })).sort((a, b) => b.victims - a.victims).slice(0, 60);
}

async function getExposureIndex(databaseRows, options = {}) {
  const now = options.now ?? Date.now();
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const rows = validCountries(databaseRows);
  if (rows.length) {
    return { updated: new Date(now).toISOString(), countries: rows, source: "database", stale: false };
  }

  try {
    const response = await fetchImpl(SNAPSHOT_URL, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`snapshot HTTP ${response.status}`);
    const snapshot = await response.json();
    const countries = validCountries(snapshot && snapshot.countries);
    if (!countries.length || !snapshot || typeof snapshot.updated !== "string") {
      throw new Error("snapshot schema invalid or empty");
    }
    const timestamp = Date.parse(snapshot.updated);
    const stale = !Number.isFinite(timestamp) || timestamp > now + 5 * 60 * 1000 || now - timestamp > MAX_SNAPSHOT_AGE_MS;
    return {
      updated: snapshot.updated,
      countries,
      source: "github-snapshot-fallback",
      stale,
    };
  } catch (error) {
    return { updated: null, countries: [], source: "unavailable", stale: true };
  }
}

module.exports = { getExposureIndex, SNAPSHOT_URL, MAX_SNAPSHOT_AGE_MS };
