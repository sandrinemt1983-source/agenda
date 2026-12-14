// Lecture / écriture iCalendar (RFC 5545) — Google Agenda, iCloud, Calendrier iPhone
export const pad = (n) => String(n).padStart(2, '0');
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

function parseDT(val, params) {
  if (/VALUE=DATE(?!-)/.test(params) || /^\d{8}$/.test(val)) {
    return { date: new Date(+val.slice(0, 4), +val.slice(4, 6) - 1, +val.slice(6, 8)), allDay: true };
  }
  const m = val.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/);
  if (!m) return null;
  const [, y, mo, d, h, mi, s = '0', z] = m;
  const date = z ? new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +s)) : new Date(+y, +mo - 1, +d, +h, +mi, +s);
  return { date, allDay: false };
}
const unesc = (s) => s.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');

export function parseICS(text) {
  const lines = text.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '').split('\n');
  const out = [];
  let cur = null;
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') { cur = {}; continue; }
    if (line === 'END:VEVENT') { if (cur) out.push(cur); cur = null; continue; }
    if (!cur) continue;
    const i = line.indexOf(':');
    if (i < 0) continue;
    const head = line.slice(0, i), val = line.slice(i + 1);
    const [name, ...ps] = head.split(';');
    const params = ps.join(';');
    if (name === 'SUMMARY') cur.title = unesc(val);
    else if (name === 'LOCATION') cur.location = unesc(val);
    else if (name === 'DESCRIPTION') cur.desc = unesc(val);
    else if (name === 'DTSTART') cur.start = parseDT(val, params);
    else if (name === 'DTEND') cur.end = parseDT(val, params);
    else if (name === 'RRULE') cur.rrule = val;
    else if (name === 'UID') cur.uid = val;
  }
  const events = [];
  const horizon = new Date(); horizon.setFullYear(horizon.getFullYear() + 1);
  for (const e of out) {
    if (!e.start) continue;
    const s = e.start.date, allDay = e.start.allDay;
    const dur = e.end ? e.end.date - s : (allDay ? 864e5 : 36e5);
    const base = { title: e.title || 'Sans titre', location: e.location || '', desc: e.desc || '', allDay, source: 'ics' };
    const occ = expand(s, e.rrule, horizon);
    occ.forEach((d, k) => events.push({ ...base, id: (e.uid || uid()) + (k ? '-' + k : ''), start: d.toISOString(), end: new Date(+d + dur).toISOString() }));
  }
  return events;
}

// Répétitions simples : DAILY / WEEKLY (BYDAY) / MONTHLY / YEARLY avec INTERVAL, COUNT, UNTIL
function expand(start, rrule, horizon) {
  if (!rrule) return [start];
  const r = Object.fromEntries(rrule.split(';').map((p) => p.split('=')));
  const interval = +(r.INTERVAL || 1);
  const count = r.COUNT ? +r.COUNT : Infinity;
  const until = r.UNTIL ? (parseDT(r.UNTIL, '')?.date || horizon) : horizon;
  const limit = until < horizon ? until : horizon;
  const res = [];
  const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  const by = r.BYDAY ? r.BYDAY.split(',').map((d) => DAYS.indexOf(d.slice(-2))) : null;
  let d = new Date(start), n = 0, guard = 0;
  while (d <= limit && n < count && guard++ < 2000) {
    if (r.FREQ === 'WEEKLY' && by) {
      const wk = new Date(d); wk.setDate(wk.getDate() - ((wk.getDay() + 6) % 7));
      for (let k = 0; k < 7 && n < count; k++) {
        const x = new Date(wk); x.setDate(wk.getDate() + k);
        if (by.includes(x.getDay()) && x >= start && x <= limit) { res.push(x); n++; }
      }
      d = new Date(wk); d.setDate(d.getDate() + 7 * interval);
      d.setHours(start.getHours(), start.getMinutes(), start.getSeconds());
      continue;
    }
    res.push(new Date(d)); n++;
    if (r.FREQ === 'DAILY') d.setDate(d.getDate() + interval);
    else if (r.FREQ === 'WEEKLY') d.setDate(d.getDate() + 7 * interval);
    else if (r.FREQ === 'MONTHLY') d.setMonth(d.getMonth() + interval);
    else if (r.FREQ === 'YEARLY') d.setFullYear(d.getFullYear() + interval);
    else break;
  }
  return res.length ? res : [start];
}

const esc = (s = '') => String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
const utc = (d) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
const dOnly = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
function fold(line) {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const parts = []; let cur = '';
  for (const ch of line) {
    if (enc.encode(cur + ch).length > (parts.length ? 74 : 75)) { parts.push(cur); cur = ''; }
    cur += ch;
  }
  parts.push(cur);
  return parts.join('\r\n ');
}

export function buildICS(events) {
  const now = utc(new Date());
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Agenda digital//Carnet//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const e of events) {
    const s = new Date(e.start), en = new Date(e.end || +s + 36e5);
    L.push('BEGIN:VEVENT', `UID:${e.id}@agenda-digital`, `DTSTAMP:${now}`);
    if (e.allDay) {
      const end = new Date(s); end.setDate(end.getDate() + Math.max(1, Math.round((en - s) / 864e5)));
      L.push(`DTSTART;VALUE=DATE:${dOnly(s)}`, `DTEND;VALUE=DATE:${dOnly(end)}`);
    } else L.push(`DTSTART:${utc(s)}`, `DTEND:${utc(en)}`);
    L.push(`SUMMARY:${esc(e.title)}`);
    if (e.location) L.push(`LOCATION:${esc(e.location)}`);
    if (e.desc) L.push(`DESCRIPTION:${esc(e.desc)}`);
    L.push('END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.map(fold).join('\r\n') + '\r\n';
}

export function googleLink(e) {
  const s = new Date(e.start), en = new Date(e.end || +s + 36e5);
  const dates = e.allDay ? `${dOnly(s)}/${dOnly(new Date(+s + 864e5))}` : `${utc(s)}/${utc(en)}`;
  const q = new URLSearchParams({ action: 'TEMPLATE', text: e.title, dates, details: e.desc || '', location: e.location || '' });
  return `https://calendar.google.com/calendar/render?${q}`;
}
