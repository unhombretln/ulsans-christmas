// GET /api/day -> every match of 19.12 (time, court, draw, both pairs, set scores, winner)
// plus the tournament club id of Ulsans SK, so the page can show "our" matches.
const { TOURNAMENT, DAY, fetchPage, parseMatchList, ulsansClub } = require('../lib/parse');
// Ulsans players from Klubide Karikas 2026: enough to recognise the club id; everyone with that id counts as Ulsans.
const ROSTER = require('../lib/roster.json');

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  // ?raw=1 -> the schedule page as served, for checking the parser against the real layout.
  const page = 'tournament/' + TOURNAMENT + '/matches/' + DAY;
  if (req.query && req.query.raw) {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    try { return res.end(await fetchPage(page)); } catch (e) { res.statusCode = 502; return res.end('ERR ' + e.message); }
  }
  try {
    const matches = parseMatchList(await fetchPage(page));
    // One copy for everyone for 60 s: the tournament site sees at most ~1 request a minute.
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=60');
    res.end(JSON.stringify({ ok: true, fetched: new Date().toISOString(), club: ulsansClub(matches, ROSTER), matches }));
  } catch (e) {
    res.setHeader('Cache-Control', 'public, s-maxage=20');
    res.statusCode = 502;
    res.end(JSON.stringify({ ok: false, error: String(e.message || e) }));
  }
};
