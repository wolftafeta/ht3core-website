// Generates data/sample/*.json (preview data). Run: node tools/make-sample.mjs
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'sample');
const w = (n, o) => writeFileSync(join(out, n + '.json'), JSON.stringify(o, null, 1));

let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const kits = [['sword','Sword'],['axe','Axe'],['mace','Mace'],['spear','Spear'],['netherite_pot','Netherite Pot'],['diamond_pot','Diamond Pot'],['smp','SMP'],['early_game','Early Game'],['late_game','Late Game'],['end_game','End Game']];
const ranks = ['Owner','Admin','Helper','VIP','Member'], places = ['In match','Hub','In queue','Hub'];
w('status', { online: 18, max: 100, playing: 8, queued: 3, tps: 19.9, uptimeSeconds: 187000, mcVersion: '1.21.11', motd: 'HT3Core - sample MOTD',
  players: Array.from({ length: 18 }, (_, i) => ({ name: 'Player_' + String(i + 1).padStart(2, '0'), uuid: i % 2 ? 'MHF_Alex' : 'MHF_Steve', rank: ranks[i < 1 ? 0 : i < 2 ? 1 : i < 4 ? 2 : i < 8 ? 3 : 4], place: places[i % 4] })),
  version: '1.21.11', serverName: 'HT3Core', updatedAt: Date.now() });
w('kits', kits.map(([id,name]) => ({ id, name, icon: id })));

const names = Array.from({ length: 20 }, (_, i) => 'Player_' + String(i + 1).padStart(2, '0'));

for (const type of ['wins','kills','streak','winrate']) for (const kid of ['all', ...kits.map(k => k[0])]) {
  w('leaderboard-' + type + '-' + kid, names.map((name, i) => {
    const v = type === 'winrate' ? +(82 - i * 2.1 - rnd() * 2).toFixed(1) : Math.floor((type === 'streak' ? 30 : 900) * (1 - i * 0.07) * (0.9 + rnd() * 0.1));
    return { pos: i + 1, uuid: i % 2 ? 'MHF_Alex' : 'MHF_Steve', name, value: v };
  }));
}

function matches() {
  const now = Date.now();
  return Array.from({ length: 16 }, (_, i) => {
    const [kit, kitName] = kits[i % kits.length];
    const a = names[(i * 3) % 20], b = names[(i * 3 + 5) % 20];
    return { id: 'd' + i, time: now - (i + 1) * 4.5 * 60000, type: 'duel', kit, kitName,
      score: ['5-2','5-3','3-1','5-4','3-0'][i % 5], seconds: 60 + Math.floor(rnd() * 240),
      winners: [{ name: a }], losers: [{ name: b }] };
  });
}
w('matches', matches());

const perKit = {};
kits.forEach(([id], i) => {
  const g = 40 + i * 13, wn = Math.floor(g * 0.6);
  perKit[id] = { games: g, wins: wn, losses: g - wn };
});
const swap = (m, i) => {
  if (i % 3 === 0) return { ...m, winners: [{ ...m.winners[0], name: 'Player_01' }] };
  return { ...m, losers: [{ ...m.losers[0], name: 'Player_01' }] };
};
const P = { name: 'Player_01', uuid: 'MHF_Steve', rank: 'Owner', online: true, previousNames: ['Example_Old'],
  stats: { overall: { wins: 262, losses: 176, kills: 524, deaths: 380, streak: 4, bestStreak: 17, duelWins: 40, duelLosses: 22, partyWins: 9, partyLosses: 6 }, perKit },
  tiers: { pvptiers: { sword: { tier: 3, pos: 0, peak_tier: 2, peak_pos: 0, retired: false }, axe: { tier: 2, pos: 1, peak_tier: null, peak_pos: null, retired: false }, mace: { tier: 4, pos: 1, peak_tier: 3, peak_pos: 1, retired: true } }, mctiers: {}, mcpvp: { modes: [{ mode: 'sword', code: 'MT2' }, { mode: 'axe', code: 'HT3' }, { mode: 'mace', code: 'LT3' }], overall: { code: 'MT4', points: 30.5 } } },
  recentMatches: matches().slice(0, 8).map(swap) };
w('players', { player_01: P });






