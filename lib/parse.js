// Parsing helpers for tournamentsoftware.com pages of an individual (doubles) tournament. No dependencies.
// Ulsans Christmas 2026, 19.12.2026, Lenne Sulgpallikeskus.
const TOURNAMENT = '62B82997-492D-490A-8499-4E0C2A56DB12';
const DAY = '20261219';
const BASE = 'https://www.tournamentsoftware.com/sport/';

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

// Players of one side: names and ids from player.aspx links; winners are printed in bold.
function side(html) {
  const links = [...html.matchAll(/<a[^>]*player\.aspx\?[^"]*player=(\d+)[^"]*"[^>]*>([\s\S]*?)<\/a>/g)];
  return { names: links.map(m => text(m[2])), ids: links.map(m => +m[1]), bold: /<strong|<b>/i.test(html) };
}

// Event code and league from the draw name, e.g. "MD II liiga - Group A", "Segapaarismäng Rahvaliiga".
const EVENTS = [
  ['XD', /\bXD\b|mixed|segapaar|сме/i],
  ['WD', /\bWD\b|women|naiste|ladies|жен/i],
  ['MD', /\bMD\b|men'?s|meeste|муж/i],
  ['WS', /\bWS\b/],
  ['MS', /\bMS\b/],
];
const LEAGUES = [
  ['Meistriliiga', /meistri/i],
  ['Esiliiga', /esiliiga|\b1\.?\s*liiga/i],
  ['IV liiga', /\bIV\s*liiga|\b4\.?\s*liiga/i],
  ['III liiga', /\bIII\s*liiga|\b3\.?\s*liiga/i],
  ['II liiga', /\bII\s*liiga|\b2\.?\s*liiga/i],
  ['Rahvaliiga', /rahva/i],
];
function classify(draw) {
  const ev = (EVENTS.find(([, re]) => re.test(draw)) || [null])[0];
  const league = (LEAGUES.find(([, re]) => re.test(draw)) || [null])[0];
  return { ev, league };
}

// Day list of matches (matches.aspx?id=..&d=YYYYMMDD). Every match row starts with a "plannedtime" cell;
// a row is cut from one such cell to the next, because the players sit in nested tables.
function parseMatchList(html) {
  const start = html.indexOf('class="plannedtime"');
  if (start < 0) return [];
  const endBody = html.indexOf('</tbody>', start);
  const body = html.slice(html.lastIndexOf('<tr', start), endBody < 0 ? undefined : endBody);
  const chunks = body.split(/(?=<tr[^>]*>\s*<td[^>]*class="plannedtime")/);
  const out = [];
  for (const r of chunks) {
    if (!/plannedtime/.test(r)) continue;
    const time = hhmm(text((r.match(/class="plannedtime"[^>]*>([\s\S]*?)<\/td>/) || [])[1]));
    const drawM = r.match(/draw\.aspx\?[^"]*draw=(\d+)[^"]*"[^>]*>([\s\S]*?)<\/a>/);
    const draw = drawM ? text(drawM[2]) : null;
    // Court link text is "<hall> - <court>"; keep only the court.
    const courtRaw = text((r.match(/court\.aspx[^"]*"[^>]*>([\s\S]*?)<\/a>/) || [])[1]);
    const court = courtRaw ? (courtRaw.includes(' - ') ? courtRaw.slice(courtRaw.indexOf(' - ') + 3).trim() : courtRaw) || null : null;
    const mid = (r.match(/match\.aspx\?[^"]*match=(\d+)/) || [])[1];
    // Two sides are separated by a cell that holds only "-".
    const dash = r.search(/<td[^>]*>\s*-\s*<\/td>/);
    if (dash < 0) continue;
    const L = side(r.slice(0, dash));
    const restAll = r.slice(dash).replace(/^<td[^>]*>\s*-\s*<\/td>/, '');
    // Right side runs to its last player link; whatever follows holds the score.
    const lastLink = restAll.lastIndexOf('player.aspx');
    const cut = lastLink >= 0 ? restAll.indexOf('</a>', lastLink) + 4 : 0;
    const R = side(restAll.slice(0, cut));
    let tail = restAll.slice(cut);
    const courtAt = tail.search(/court\.aspx/);
    const scoreHtml = courtAt >= 0 ? tail.slice(0, courtAt) : tail;
    const scoreText = text(scoreHtml);
    const sets = [...scoreText.matchAll(/(\d{1,2})\s*-\s*(\d{1,2})/g)].map(m => [+m[1], +m[2]]);
    const note = (scoreText.match(/walkover|w\.?o\.?|retired|ret\.?|no match|disq\w*/i) || [])[0] || null;
    let w = L.bold && !R.bold ? 1 : R.bold && !L.bold ? 2 : 0;
    if (!w && sets.length >= 2) {
      const won = sets.reduce((a, s) => (s[0] > s[1] ? a + 1 : s[1] > s[0] ? a - 1 : a), 0);
      w = won > 0 ? 1 : won < 0 ? 2 : 0;
    }
    if (!L.names.length && !R.names.length && !draw) continue;
    out.push({
      mid: mid ? +mid : null, time, court, draw, ...classify(draw || ''),
      a: L.names, aid: L.ids, b: R.names, bid: R.ids, sets, w, note,
    });
  }
  return out;
}

// Clubs page: { id, name } of every club; used to find Ulsans' club id in this tournament.
function parseClubs(html) {
  const out = [], seen = new Set();
  for (const m of html.matchAll(/club\.aspx\?[^"]*cid=(\d+)[^"]*"[^>]*>([\s\S]*?)<\/a>/g)) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    out.push({ id: +m[1], name: text(m[2]) });
  }
  return out;
}
// Any page listing players: ids of all player links (club page -> the club's players).
function playerIds(html) {
  return [...new Set([...html.matchAll(/player\.aspx\?[^"]*player=(\d+)/g)].map(m => +m[1]))];
}

async function fetchPage(path) {
  const r = await fetch(BASE + path, {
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

module.exports = { TOURNAMENT, DAY, fetchPage, parseMatchList, parseClubs, playerIds, classify, hhmm, text };
