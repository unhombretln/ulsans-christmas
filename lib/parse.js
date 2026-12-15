// Parsing helpers for tournamentsoftware.com pages of an individual (doubles) tournament. No dependencies.
// Ulsans Christmas 2026, 19.12.2026, Lenne Sulgpallikeskus.
const TOURNAMENT = '62B82997-492D-490A-8499-4E0C2A56DB12';
const DAY = '20261219';
const ROOT = 'https://www.tournamentsoftware.com/';

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' };
function decode(s) {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, e) => ENT[e]);
}
// Text of an HTML fragment, without the hidden print-only flag labels like "[EST]".
function text(html) {
  return decode(
    (html || '')
      .replace(/<span class="printonly[^"]*">[\s\S]*?<\/span>/g, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  ).replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
}

// "9:00 AM" / "Sat 12/19/2026 9:00 AM" / "09:00" -> "09:00"
function hhmm(s) {
  const m = (s || '').match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!m) return null;
  let h = +m[1];
  const ap = (m[3] || '').toUpperCase();
  if (ap === 'PM' && h !== 12) h += 12;
  if (ap === 'AM' && h === 12) h = 0;
  return String(h).padStart(2, '0') + ':' + m[2];
}

// Event code and league from the draw name, e.g. "MP 2. liiga - Group A", "SP Esiliiga", "NP II liiga - NP II liiga 3.koht".
// Estonian codes: MP = men's doubles, NP = women's doubles, SP = mixed doubles.
const EVENTS = [
  ['XD', /^\s*SP\b|\bXD\b|mixed|segapaar/i],
  ['WD', /^\s*NP\b|\bWD\b|women|naiste/i],
  ['MD', /^\s*MP\b|\bMD\b|men'?s|meeste/i],
];
const LEAGUES = [
  ['Meistriliiga', /meistri/i],
  ['Esiliiga', /esiliiga|\b1\.\s*liiga/i],
  ['IV liiga', /\bIV\s*liiga|\b4\.\s*liiga/i],
  ['III liiga', /\bIII\s*liiga|\b3\.\s*liiga/i],
  ['II liiga', /\bII\s*liiga|\b2\.\s*liiga/i],
  ['Rahvaliiga', /rahva/i],
];
function classify(draw) {
  const ev = (EVENTS.find(([, re]) => re.test(draw)) || [null])[0];
  const league = (LEAGUES.find(([, re]) => re.test(draw)) || [null])[0];
  return { ev, league };
}

// One side of a match: players with their ids and tournament club ids. Seeds like "[3]" are dropped.
function side(html) {
  return [...html.matchAll(/data-player-id="(\d+)"(?:[^>]*data-club-id="(\d+)")?[^>]*>\s*<span class="nav-link__value">([\s\S]*?)<\/span>/g)]
    .map(m => ({ id: +m[1], club: m[2] ? +m[2] : null, name: text(m[3]).replace(/\s*\[[^\]]*\]\s*$/, '') }));
}
// "Lenne Sulgpallikeskus - 01" -> "1"
function courtOf(t) {
  if (!t) return null;
  const c = t.includes(' - ') ? t.slice(t.lastIndexOf(' - ') + 3).trim() : t.trim();
  return c.replace(/^0+(?=\d)/, '') || null;
}

// Day schedule (/tournament/<id>/matches/<yyyymmdd>): time headers (h5) followed by match cards.
function parseMatchList(html) {
  const out = [];
  let time = null;
  const parts = html.split(/(?=<h5[^>]*match-group__header)|(?=<div class="match match--)/);
  for (const part of parts) {
    if (/^<h5/.test(part)) { time = hhmm(text(part.slice(0, part.indexOf('</h5>')))); continue; }
    if (!/^<div class="match match--/.test(part)) continue;
    const drawM = part.match(/draw\.aspx\?[^"]*draw=(\d+)[^"]*"[^>]*>\s*<span class="nav-link__value">([\s\S]*?)<\/span>/);
    const draw = drawM ? text(drawM[2]) : null;
    const round = text((part.match(/match__header-title-item">\s*<span title="([^"]*)"/) || [])[1]) || null;
    const body = part.slice(part.indexOf('match__body'));
    const rowsHtml = body.split(/<div class="match__row[ "]/).slice(1);
    const sides = rowsHtml.map(r => ({ won: /^has-won|^[^>]*has-won/.test(r), players: side(r), status: text((r.match(/match__status">([\s\S]*?)<\/span>/) || [])[1]) }));
    const A = sides[0] || { players: [] }, B = sides[1] || { players: [] };
    const res = body.slice(body.indexOf('match__result'));
    const sets = [...res.matchAll(/<ul class="points">([\s\S]*?)<\/ul>/g)].map(u => [...u[1].matchAll(/points__cell[^>]*>\s*(\d+)/g)].map(x => +x[1])).filter(x => x.length === 2);
    const foot = part.slice(part.indexOf('match__footer'));
    const courtTxt = text((foot.match(/icon-marker[\s\S]*?nav-link__value">([\s\S]*?)<\/span>/) || [])[1]) ||
      ((part.match(/title="[^"]*\|\s*([^"]+)"/) || [])[1] || '');
    const notes = [A.status, B.status].filter(x => x && x !== 'W' && x !== 'L');
    const textAll = text(res);
    const note = notes[0] || (textAll.match(/walkover|retired|no match|disqualified/i) || [])[0] || null;
    const w = A.won ? 1 : B.won ? 2 : 0;
    const live = /match--live|is-live|now playing|in progress/i.test(part.slice(0, 600) + textAll);
    out.push({
      time, court: courtOf(courtTxt), draw, round, ...classify(draw || ''),
      a: A.players.map(p => p.name), aid: A.players.map(p => p.id), ac: A.players.map(p => p.club),
      b: B.players.map(p => p.name), bid: B.players.map(p => p.id), bc: B.players.map(p => p.club),
      sets, w, note, live,
    });
  }
  return out;
}

// Ulsans club id in this tournament: the club id shared by most known Ulsans players (names from the club roster).
function ulsansClub(matches, roster) {
  const known = new Set(roster.map(n => n.toLowerCase()));
  const votes = {};
  for (const m of matches) for (const [ns, cs] of [[m.a, m.ac], [m.b, m.bc]])
    ns.forEach((n, i) => { if (cs[i] != null && known.has(n.toLowerCase())) votes[cs[i]] = (votes[cs[i]] || 0) + 1; });
  const top = Object.entries(votes).sort((x, y) => y[1] - x[1])[0];
  return top && top[1] >= 2 ? +top[0] : null;
}

// "Arturi ASPERK" -> "Arturi Asperk" (entry lists print surnames in capitals; match pages do not).
function properName(n) {
  return n.split(/(\s+|-)/).map(w => w.length > 1 && w === w.toUpperCase() && /\p{L}/u.test(w) ? w[0] + w.slice(1).toLowerCase() : w).join('');
}
// Events page: { id, name } of every event (MP/NP/SP × league).
function parseEvents(html) {
  const out = [], seen = new Set();
  for (const m of html.matchAll(/event\.aspx\?id=[^"&]*&(?:amp;)?event=(\d+)"[^>]*>\s*(?:<span[^>]*>)?\s*([^<]+?)\s*</g)) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    out.push({ id: +m[1], name: text(m[2]) });
  }
  return out;
}
// One event page: entries (pairs) with player ids and the entry status (Maindraw, Reserve, ...).
function parseEntries(html) {
  const t = html.indexOf('<table class="ruler">');
  if (t < 0) return [];
  const body = html.slice(html.indexOf('<tbody>', t), html.indexOf('</table>', t));
  return (body.match(/<tr[\s>][\s\S]*?<\/tr>/g) || []).map(r => {
    const ps = [...r.matchAll(/player\.aspx\?[^"]*player=(\d+)"[^>]*>([\s\S]*?)<\/a>/g)].map(m => ({ id: +m[1], name: properName(text(m[2])) }));
    const status = text((r.match(/<td[^>]*>([\s\S]*?)<\/td>/) || [])[1]) || null;
    return { ids: ps.map(p => p.id), names: ps.map(p => p.name), status };
  }).filter(e => e.ids.length);
}

async function fetchPage(path) {
  const r = await fetch(ROOT + path, {
    redirect: 'manual',
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; UlsansChristmas/1.0)',
      'Accept-Language': 'en',
      // Accepts the site's cookie notice so the page itself is served.
      Cookie: 'st=l=1033&exp=46400&c=1&cp=23',
    },
  });
  if (r.status >= 300 && r.status < 400) {
    const loc = r.headers.get('location') || '';
    throw new Error(/cookiewall/i.test(loc) ? 'cookiewall' : 'redirect ' + r.status + ' ' + loc);
  }
  if (!r.ok) throw new Error('status ' + r.status);
  return r.text();
}

module.exports = { TOURNAMENT, DAY, fetchPage, parseMatchList, ulsansClub, parseEvents, parseEntries, properName, classify, hhmm, text };
