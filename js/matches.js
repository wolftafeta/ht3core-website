import { getMatches } from './api.js';
import { $, clear, mountChrome, syncPreview, empty, skeleton, reveal, mountRegionToggle, failNode } from './ui.js';
import { matchCard } from './matchcard.js';

mountChrome('matches.html');

let token = 0;
async function show() {
  const mine = ++token;
  const box = $('#list'); box.replaceChildren(skeleton(6));
  try {
    const ms = await getMatches();
    if (mine !== token) return;
    clear(box);
    if (!ms.length) return box.append(empty('No matches here yet. They show up after the next duel.'));
    ms.forEach((m) => box.append(matchCard(m)));
    reveal(); syncPreview();
  } catch (e) { if (mine === token) clear(box).append(failNode(e)); }
}
if ($('#list')) {
  mountRegionToggle(() => show());
  show();
}


