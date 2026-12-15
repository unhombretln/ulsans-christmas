// GET /api/day -> every match of 19.12 (time, court, draw, both pairs, set scores, winner)
// plus the player ids of Ulsans SK, so the page can show "our" matches.
const { TOURNAMENT, DAY, fetchPage, parseMatchList, parseClubs, playerIds } = require('../lib/parse');

let clubCache = null; // { at, ids } — club lineup changes rarely, keep it 10 minutes per instance

async function ulsansIds() {
  if (clubCache && Date.now() - clubCache.at < 600000) return clubCache.ids;
  const clubs = parseClubs(await fetchPage('clubs.aspx?id=' + TOURNAMENT));
  const c = clubs.find(x => /ulsans/i.test(x.name));
  const ids = c ? playerIds(await fetchPage('club.aspx?id=' + TOURNAMENT + '&cid=' + c.id)) : [];
  clubCache = { at: Date.now(), ids, cid: c ? c.id : null };
  return ids;
}

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  // ?raw=matches|clubs -> the tournament page as served, for checking the parser against the real layout.
  const RAW = { matches: 'matches.aspx?id=' + TOURNAMENT + '&d=' + DAY, clubs: 'clubs.aspx?id=' + TOURNAMENT, draws: 'draws.aspx?id=' + TOURNAMENT, players: 'players.aspx?id=' + TOURNAMENT,
    // A finished doubles tournament at the same hall (Victor Cup I, 12.12), to check the parser before 17.12.
    sample: 'matches.aspx?id=869EA089-189B-436C-96FF-3F4198AA8964&d=20261212' };
  if (req.query && RAW[req.query.raw]) {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    try { return res.end(await fetchPage(RAW[req.query.raw])); } catch (e) { res.statusCode = 502; return res.end('ERR ' + e.message); }
  }
  try {
    const [html, club] = await Promise.all([
      fetchPage('matches.aspx?id=' + TOURNAMENT + '&d=' + DAY),
      ulsansIds().catch(() => []),
    ]);
    const matches = parseMatchList(html);
    // One copy for everyone for 60 s: the tournament site sees at most ~1 request a minute.
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=60');
    const version = process.env.VERCEL_GIT_COMMIT_SHA || null;
    res.end(JSON.stringify({ ok: true, fetched: new Date().toISOString(), version, club, matches }));
  } catch (e) {
    res.setHeader('Cache-Control', 'public, s-maxage=20');
    res.statusCode = 502;
    res.end(JSON.stringify({ ok: false, error: String(e.message || e) }));
  }
};
