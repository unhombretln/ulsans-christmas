// GET /api/entries -> every registered pair of the tournament, by event (MD/WD/XD × league).
// Players known from the Ulsans roster are marked; the page adds the rest by club id once matches exist.
const { TOURNAMENT, fetchPage, parseEvents, parseEntries, classify } = require('../lib/parse');
const ROSTER = new Set(require('../lib/roster.json').map(n => n.toLowerCase()));

async function inBatches(items, size, fn) {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(...await Promise.all(items.slice(i, i + size).map(fn)));
  return out;
}

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  try {
    const events = parseEvents(await fetchPage('sport/events.aspx?id=' + TOURNAMENT));
    const list = await inBatches(events, 6, async e => {
      const entries = parseEntries(await fetchPage('sport/event.aspx?id=' + TOURNAMENT + '&event=' + e.id));
      return { ...e, ...classify(e.name), entries: entries.map(x => ({ ...x, us: x.names.map(n => ROSTER.has(n.toLowerCase())) })) };
    });
    // Entries change only until 16.12; one copy for everyone for 10 minutes.
    res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=600');
    res.end(JSON.stringify({ ok: true, fetched: new Date().toISOString(), events: list }));
  } catch (e) {
    res.setHeader('Cache-Control', 'public, s-maxage=20');
    res.statusCode = 502;
    res.end(JSON.stringify({ ok: false, error: String(e.message || e) }));
  }
};
