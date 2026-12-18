// Pure cross-region merge rules (no DOM, no fetch). Sources are listed main first; ties keep the earlier source.
const tms = (t) => (typeof t === 'number' ? (t < 1e11 ? t * 1000 : t) : new Date(t).getTime() || 0);
const isObj = (r) => r && typeof r === 'object';

/** Matches of every region, newest first, tagged with the region. */
export function mergeMatches(sources) {
  const all = [];
  for (const { region, rows } of sources) for (const m of rows || []) if (isObj(m)) all.push({ ...m, region });
  return all.sort((a, b) => tms(b.time) - tms(a.time));
}


const isNum = (v) => typeof v === 'number' && isFinite(v);
const SUM = (a, b) => (isNum(a) || isNum(b) ? (isNum(a) ? a : 0) + (isNum(b) ? b : 0) : undefined);
const MAXF = (a, b) => (isNum(a) && isNum(b) ? Math.max(a, b) : isNum(a) ? a : b);
/** Combine same-shaped stat objects: additive fields summed, peak fields max, streak from `latest`, derived fields dropped. */
function foldStats(objs, latest) {
  const rows = objs.filter(isObj);
  if (!rows.length) return undefined;
  if (rows.length === 1) return rows[0];
  const out = {};
  for (const r of rows) for (const [k, v] of Object.entries(r)) {
    if (!isNum(v)) { if (!(k in out) && v != null && !isObj(v)) out[k] = v; continue; }
    out[k] = /^(bestStreak|peak)$/.test(k) ? MAXF(out[k], v) : /^(streak)$/.test(k) ? (r === latest ? v : out[k] ?? v) : SUM(out[k], v);
  }
  // The plugin's own combined totals (it knows which rows are mirrored) beat summing; if several regions give one, the larger wins.
  const cw = rows.map((r) => r.combined?.wins ?? r.combinedWins).filter(isNum), cl = rows.map((r) => r.combined?.losses ?? r.combinedLosses).filter(isNum);
  if (cw.length) out.wins = Math.max(...cw);
  if (cl.length) out.losses = Math.max(...cl);
  if ((cw.length || cl.length) && 'games' in out) out.games = (out.wins ?? 0) + (out.losses ?? 0);
  for (const k of ['winrate', 'combined', 'combinedWins', 'combinedLosses']) delete out[k];
  return out;
}

/**
 * Player profile = the COMBINED view of every region (sources[0] = main region).
 * Games / wins / losses / kills / deaths / playtime are summed, best streak takes the max, streak/online/lastSeen the most recent region.
 */
export function mergePlayers(sources) {
  const list = sources.filter((s) => s && isObj(s.p));
  if (list.length < 2) return list.length ? list[0].p : null;
  const latest = list.reduce((a, s) => (tms(s.p.lastSeen) > tms(a.p.lastSeen) ? s : a), list[0]);
  const out = { ...list[0].p };
  out.recent = [];
  const seenIds = new Set();
  for (const m of mergeMatches(list.map((s) => ({ region: s.region, rows: s.p.recent || [] })))) {
    if (m.id != null) { if (seenIds.has(m.id)) continue; seenIds.add(m.id); }   // the same match published by both regions
    out.recent.push(m);
  }
  const ids = new Set();
  for (const s of list) for (const k of Object.keys(s.p.stats?.perKit || {})) ids.add(k);
  const stats = {};
  for (const k of ids) {
    const st = foldStats(list.map((s) => s.p.stats?.perKit?.[k]), latest.p.stats?.perKit?.[k]);
    if (st) stats[k] = st;
  }
  const so = foldStats(list.map((s) => s.p.stats?.overall), latest.p.stats?.overall);
  if (Object.keys(stats).length || so) out.stats = { ...(out.stats || {}), ...(so ? { overall: so } : {}), perKit: stats };
  delete out.regionOf;
  // Profile header: most recent region's rank / lastSeen; online if online anywhere; playtime summed; earliest join.
  for (const f of ['rank', 'lastSeen']) if (latest.p[f] != null) out[f] = latest.p[f];
  out.online = list.some((s) => s.p.online);
  const pm = list.reduce((a, s) => SUM(a, s.p.playtimeMinutes), undefined), ps = list.reduce((a, s) => SUM(a, s.p.playtime), undefined);
  if (pm !== undefined) out.playtimeMinutes = pm; else if (ps !== undefined) out.playtime = ps;
  const fj = list.map((s) => s.p.firstJoin ?? s.p.firstJoined).filter(isNum);
  if (fj.length) { out.firstJoin = Math.min(...fj); out.firstJoined = out.firstJoin; }
  const pn = [...new Set(list.flatMap((s) => s.p.previousNames || []))];
  if (pn.length) out.previousNames = pn;
  return out;
}

