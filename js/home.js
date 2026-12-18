import { CONFIG } from './config.js';
import { getStatus, refreshMs, getAllMatches } from './api.js';
import { getRegionStatuses, regionCards, mergedOnline } from './regions.js';
import { renderPanel, headsRow, updatedText } from './statuscard.js';
import { el, icon, $, clear, head, playerLink, addressRows, skeleton, storeButton, mountChrome, syncPreview, empty, timeAgo, regionChip, failNode } from './ui.js';

mountChrome('index.html');
$('#ip').append(el('span', { class: 'play-label' }, 'Play'), addressRows('addr-rows hero-addr'));
$('#store-slot').append(storeButton());
$('#discord').href = CONFIG.DISCORD_URL; $('#discord').append(icon('discord'), 'Discord');

async function refreshStatus() {
  const box = $('#status');
  try {
    const mainP = getStatus();
    mainP.catch(() => {});
    const regP = getRegionStatuses(mainP.catch(() => ({ unknown: true }))).catch(() => []);
    const s = await mainP;
    const rl = await regP;
    const c = regionCards(rl);
    if (c) box.replaceChildren(c, headsRow({ ...s, ...mergedOnline(rl, s) }, 12));   // compact region cards + heads row only
    else renderPanel(box, s, { limit: 12, noAddr: true });
    $('#upd').textContent = updatedText(s);
    syncPreview();
  } catch (e) { renderPanel(box, { unknown: true }, { noAddr: true }); }
}
box0();
function box0() { $('#status').replaceChildren(skeleton(3)); }refreshStatus();
setInterval(refreshStatus, refreshMs());
let tickTok = 0;
async function ticker() {
  const mine = ++tickTok;
  const box = clear($('#ticker'));
  try {
    const ms = (await getAllMatches()).slice(0, 5);
    if (mine !== tickTok) return;
    if (!ms.length) return box.append(empty('No matches have been played yet in either region.'));
    for (const m of ms) {
      box.append(el('div', { class: 'tick' }, head({ name: m.winner, uuid: m.winnerUuid }, 24, 'head sm'), playerLink(m.winner), ' beat ', playerLink(m.loser),
        el('span', { class: 'kitchip' }, m.kitName || m.kit), regionChip(m.region), el('span', { class: 'muted' }, timeAgo(m.time))));
    }
    syncPreview();
  } catch (e) { if (mine === tickTok) box.append(failNode(e)); }
}
ticker();

