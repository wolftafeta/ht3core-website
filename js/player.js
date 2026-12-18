import { getPlayer, getKits } from './api.js';
import { el, $, clear, body, mountChrome, syncPreview, empty, num, pct, fmtPlay, reveal, regionChip } from './ui.js';
import { donut } from './chart.js';
import { matchCard } from './matchcard.js';

mountChrome('player.html');
const root = $('#player');
const name = new URLSearchParams(location.search).get('name') || '';

let kitNames = {};
const isHttps = (u) => typeof u === 'string' && /^https:\/\//i.test(u);
// Tier order (best first): HT1 > MT1 > LT1 > HT2 > MT2 > LT2 > ... > LT6 > ST6. Lower score = better.
const tierParse = (t) => /^([HMLS])T?\s*([1-6])$/i.exec(String(t || '').trim());
const tierRank = (t) => {
  const m = tierParse(t);
  return m ? (Number(m[2]) - 1) * 3 + 'HMLS'.indexOf(m[1].toUpperCase()) : 99;
};
// One hue per tier number (so LT3 is clearly above HT4); H brightest, then M, L, S dimmer.
const TIER_HUE = { 1: [255, 210, 74], 2: [240, 138, 60], 3: [160, 116, 240], 4: [63, 197, 192], 5: [151, 160, 178], 6: [108, 116, 135] };
const LETTER_DIM = { H: 1, M: 0.88, L: 0.76, S: 0.66 };
const tierCol = (t) => {
  const m = tierParse(t);
  if (!m) return '#97A0B2';
  const f = LETTER_DIM[m[1].toUpperCase()];
  return '#' + TIER_HUE[m[2]].map((v) => Math.round(v * f).toString(16).padStart(2, '0')).join('');
};
function modesOf(d) {
  if (!d || typeof d !== 'object') return [];
  const m = d.modes ?? d.gamemodes ?? d.tiers ?? d;
  // Feed format: {tier:1-5, pos:0 (HT) | 1 (LT), peak_tier, peak_pos (null = same as current), retired}. Plain strings like "HT3" also accepted.
  const label = (t, pos) => (t == null || t === '' ? '' : typeof t === 'number' ? (pos === 1 ? 'LT' : 'HT') + t : String(t));
  const pretty = (k) => (kitNames[k] || String(k).replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()));
  const norm = (k, v) => {
    if (typeof v === 'string') return { mode: pretty(k), tier: label(v) };
    const tier = label(v.tier ?? v.code ?? v.current ?? v.rank, v.pos);
    const pk = label(v.peak_tier ?? v.peak ?? v.peakTier, v.peak_pos ?? v.pos);
    return { mode: pretty(v.mode ?? v.gamemode ?? v.name ?? k), tier, peak: pk && tierRank(pk) < tierRank(tier) ? pk : '', retired: !!v.retired };
  };
  if (Array.isArray(m)) return m.map((x, i) => norm(String(i), x)).filter((x) => x.mode);
  return Object.entries(m).filter(([k, v]) => !['url', 'profileUrl', 'link', 'name', 'uuid', 'status', 'overall', 'points', 'message'].includes(k) && (typeof v === 'string' || (v && typeof v === 'object')))
    .map(([k, v]) => norm(k, v));
}


/** state: 'pending' = still loading, 'final' = gave up waiting. headInfo = {code, points, max} overrides the computed best tier. */
function tierList(title, data, state, headInfo, link) {
  const box = tierListBody(title, data, state, headInfo);
  if (link && isHttps(link.href)) box.append(el('a', { class: 'tlink', href: link.href, target: '_blank', rel: 'noopener noreferrer' }, link.label));
  return box;
}
function tierListBody(title, data, state, headInfo) {
  const modes = (data == null ? [] : modesOf(data)).sort((a, b) => tierRank(a.tier) - tierRank(b.tier) || a.mode.localeCompare(b.mode));
  const bestMode = modes.find((m) => m.tier && !m.retired) || modes.find((m) => m.tier);
  const code = String(headInfo?.code || bestMode?.tier || '').toUpperCase();
  const pts = headInfo?.points != null ? `${num(headInfo.points)}${headInfo.max != null ? '/' + num(headInfo.max) : ''} pts` : '';
  const badge = code ? el('span', { class: 'bigtier', style: '--c:' + tierCol(code) }, code, pts ? el('small', {}, ' \u00b7 ' + pts) : null) : null;
  const box = el('div', { class: 'card tlist' }, el('div', { class: 'sh' }, el('h3', {}, title), badge));
  if (!modes.length) {
    if (state === 'pending') {
      box.append(el('p', { class: 'muted' }, 'Loading tiers\u2026'), el('div', { class: 'chips' }, Array.from({ length: 6 }, () => el('span', { class: 'tchip skelchip' }))));
    } else box.append(el('p', { class: 'muted' }, state === 'notmc' ? 'Not on MCPVP.' : state === 'mcerr' ? "MCPVP didn't respond, try again later." : data == null && !state ? 'Not loaded yet.' : 'Not tiered.'));
    return box;
  }
  const chips = el('div', { class: 'chips' });
  for (const m of modes) {
    const has = !!m.tier;
    chips.append(el('span', { class: 'tchip' + (has ? '' : ' none') + (m.retired ? ' retired' : ''), style: '--c:' + (has ? tierCol(m.tier) : '#5A6275') },
      el('em', {}, m.mode), el('b', {}, has ? String(m.tier).toUpperCase() : 'Not tiered'),
      m.peak ? el('small', {}, 'Peak ' + String(m.peak).toUpperCase()) : null, m.retired ? el('small', {}, 'Retired') : null));
  }
  box.append(chips);
  return box;
}

/** MCPVP card. data = tiers.mcpvp = {modes:[{mode,code}], overall:{code,points}} */
function mcpvpLink(q, mc) {
  const ok = (u) => isHttps(u) && /^https:\/\/(www\.)?mcpvp\.com\//i.test(u);
  const id = String(q.uuid || '').replace(/-/g, '');
  const href = [mc?.profileUrl, q.mcpvpUrl].find(ok) || (/^[0-9a-f]{32}$/i.test(id) ? 'https://www.mcpvp.com/profile/' + id : '');
  return href ? { href, label: 'Open MCPVP profile' } : null;
}
function mcpvpCard(data, state, link) {
  const o = data && typeof data.overall === 'object' ? data.overall : null;
  const st = data ? String(data.status || 'OK').toUpperCase() : '';
  const eff = state === 'final' ? state : st === 'PENDING' ? 'pending' : st === 'ERROR' ? 'mcerr' : st === 'NOT_TIERED' ? 'notmc' : state;
  return tierList('MCPVP', data == null ? null : { modes: data.modes || [] }, eff, o ? { code: o.code, points: o.points, max: o.maxPoints ?? o.max } : null, link);
}
const isPending = (q) => !!q.tiersPending || String(q.tiers?.mcpvp?.status || '').toUpperCase() === 'PENDING';
const stat = (v, l) => el('div', { class: 'stat' }, el('b', {}, v), el('span', {}, l));
const date = (d) => { const t = new Date(d); return isNaN(t) ? '' : t.toLocaleDateString('en-GB', { year: 'numeric', month: 'short', day: 'numeric' }); };

(async () => {
  if (!name) return root.append(el('h1', { class: 'ph' }, 'Find a player'), empty('Use the search box in the top bar.'));
  root.append(el('div', { class: 'skel big' }));
  try {
    const [p, kits] = await Promise.all([getPlayer(name), getKits().catch(() => [])]);
    clear(root); syncPreview();
    if (!p) return root.append(el('h1', { class: 'ph' }, name), empty('Player not found. They may not have played yet, or the profile has not been published yet.'));
    document.title = p.name + ' - HT3Core';
    kitNames = Object.fromEntries(kits.map((k) => [k.id, k.name]));
    const kitName = (id) => (kits.find((k) => k.id === id) || {}).name || id;
    const o = p.stats?.overall || {};
    const w = o.wins ?? 0, g = o.games ?? (w + (o.losses ?? 0));
    // Basic entry (known player, no match data): header + friendly empty state instead of zeroed stats.
    const hasMatches = (o.games ?? 0) > 0 || (o.wins ?? 0) > 0 || Object.keys(p.stats?.perKit || {}).length > 0 || (p.recent || []).length > 0;
    const noStats = !hasMatches;
    const pt = p.playtimeMinutes ? p.playtimeMinutes * 60 : p.playtime;

    root.append(el('div', { class: 'phead rv' }, body(p, 'body hero-body'),
      el('div', { class: 'pinfo' },
        el('h1', {}, p.name), el('div', { class: 'prow' },
          p.rank ? el('span', { class: 'kitchip' }, p.rank) : null,
          el('span', { class: 'onl' }, el('i', { class: 'dot ' + (p.online ? 'on' : 'off') }), p.online ? 'Online' : 'Offline')),
        p.previousNames?.length ? el('p', { class: 'muted' }, 'Previously: ' + p.previousNames.join(', ')) : null,
        el('p', { class: 'muted' }, [(p.firstJoin ?? p.firstJoined) ? 'Joined ' + date(p.firstJoin ?? p.firstJoined) : '', pt ? 'Playtime ' + fmtPlay(pt) : ''].filter(Boolean).join(' \u00b7 ')),
        noStats ? null : el('div', { class: 'stats' }, stat(num(g), 'games'), stat(num(w), 'wins'), stat(o.winrate != null ? o.winrate + '%' : pct(w, g), 'win rate'),
          stat(num(o.kills), 'kills'), stat(num(o.deaths), 'deaths'), stat(num(o.streak), 'streak'), stat(num(o.bestStreak), 'best streak')))));

    if (noStats) { root.append(empty('No matches yet \u2014 stats appear after their first game.')); reveal(); return; }

    // Overall wins and losses.
    const l = o.losses ?? Math.max(0, g - w);
    if (w + l > 0) root.append(el('h2', {}, 'Wins and losses'), el('div', { class: 'rv' },
      donut([{ label: 'Wins', value: w, colour: '#4CC38A' }, { label: 'Losses', value: l, colour: '#E5646E' }],
        { title: 'Wins and losses', big: pct(w, w + l), small: 'win rate' })));
    root.append(el('h2', {}, 'External tier lists'));
    const tiersBox = el('div', {});
    root.append(tiersBox);
    const drawTiers = (q, state) => {
      const t = q.tiers || {};
      const pvp = t.pvptiers ?? q.pvptiers ?? q.pvpTiers, mct = t.mctiers ?? q.mctiers ?? q.mcTiers, mc = t.mcpvp ?? q.mcpvp;
      const has = (d) => d != null && modesOf(d).length > 0;
      // Each card is "loading" only while its own source is still missing.
      const st = (loaded) => (state === 'final' ? 'final' : q.tiersPending && !loaded ? 'pending' : '');
      const mcSt = String(mc?.status || '').toUpperCase();
      const mcState = state === 'final' ? 'final' : mcSt === 'PENDING' || (q.tiersPending && !mc) ? 'pending' : '';
      clear(tiersBox).append(el('div', { class: 'grid tlists' },
        tierList('PvPTiers', pvp, st(has(pvp)), null, { href: 'https://pvptiers.com/ranking/overall', label: 'Open PvPTiers' }),
        tierList('MCTiers', mct, st(has(mct)), null, { href: 'https://mctiers.net/rankings/overall', label: 'Open MCTiers' }),
        mcpvpCard(mc ?? null, mcState, mcpvpLink(q, mc))));
    };
    drawTiers(p, '');
    if (isPending(p)) {   // the plugin is still fetching tiers: re-fetch quickly, redrawing every card as soon as its data arrives
      const delays = [1500, 2000, 3000, 4000, 5000, 5000, 5000, 5000];   // ~30 s in total
      let i = 0;
      const again = async () => {
        let q = null;
        try { q = await getPlayer(name); } catch (e) { /* keep waiting */ }
        if (q) drawTiers(q, '');
        if (q && !isPending(q)) return;
        if (++i >= delays.length) return drawTiers(q || p, 'final');
        setTimeout(again, delays[i]);
      };
      setTimeout(again, delays[0]);
    }
    const pk = Object.entries(p.stats?.perKit || {});
    if (pk.length) {
      root.append(el('h2', {}, 'Kit stats'), el('div', { class: 'tablewrap rv' }, el('table', { class: 'tbl' },
        el('thead', {}, el('tr', {}, ['Kit', 'Games', 'Wins', 'Losses', 'Win rate'].map((h, i) => el('th', { class: i ? 'num' : '' }, h)))),
        el('tbody', {}, pk.map(([id, s]) => el('tr', {}, el('td', {}, kitName(id), p.regionOf?.[id] ? ' ' : null, regionChip(p.regionOf?.[id])), el('td', { class: 'num' }, num(s.games ?? (s.wins ?? 0) + (s.losses ?? 0))), el('td', { class: 'num' }, num(s.wins)),
          el('td', { class: 'num' }, num(s.losses)), el('td', { class: 'num' }, pct(s.wins, s.games ?? (s.wins ?? 0) + (s.losses ?? 0)))))))));
    }
    const cols = window.innerWidth >= 960 ? 3 : window.innerWidth >= 640 ? 2 : 1;
    const rec = (p.recent || []).slice(0, cols * 3);
    root.append(el('h2', {}, 'Recent matches'));
    root.append(rec.length ? el('div', { class: 'grid matches m3' }, rec.map((m) => matchCard(m, p.name))) : empty('No matches yet.'));
    reveal();
  } catch (e) { clear(root).append(el('h1', { class: 'ph' }, name), empty("Couldn't load right now. Please try again in a minute.")); }
})();





