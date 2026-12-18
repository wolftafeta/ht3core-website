// Tiny dependency-free SVG charts (CSP: no CDN libs). donut. Sized from the container, redrawn on resize.
import { el } from './ui.js';

const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs, ...kids) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v != null && v !== false) n.setAttribute(k, v);
  for (const k of kids.flat()) if (k != null) n.append(k);
  return n;
};
let uid = 0;

/** Frame: titled figure with a tooltip layer; draw(width, tip) is called now and on every resize. */
function frame(title, desc, draw, cls = '') {
  const id = 'ch' + ++uid;
  const tip = el('div', { class: 'ch-tip', role: 'status', hidden: '' });
  const holder = el('div', { class: 'ch-holder' });
  const box = el('figure', { class: 'chart ' + cls }, el('figcaption', { class: 'ch-title', id: id + 't' }, title),
    desc ? el('p', { class: 'ch-desc muted', id: id + 'd' }, desc) : null, holder, tip);
  const show = (x, y, html) => {
    tip.replaceChildren(...html); tip.hidden = false;
    const w = box.clientWidth, tw = tip.offsetWidth, hr = holder.offsetTop;
    tip.style.left = Math.max(4, Math.min(w - tw - 4, x - tw / 2)) + 'px';
    tip.style.top = Math.max(0, y + hr - tip.offsetHeight - 10) + 'px';
  };
  const hide = () => { tip.hidden = true; };
  let last = 0;
  const render = () => {
    const w = Math.floor(holder.clientWidth || box.clientWidth);
    if (w < 80 || w === last) return;
    last = w; hide();
    holder.replaceChildren(draw(w, { show, hide, id }));
  };
  if (typeof ResizeObserver === 'function') new ResizeObserver(render).observe(holder);
  else window.addEventListener('resize', render);
  queueMicrotask(render); setTimeout(render, 60);
  return box;
}
const ariaFor = (svg, id, title, summary) => {
  svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', title + '. ' + summary);
  return svg;
};
const line = (a, b) => el('div', {}, el('b', {}, a), b ? ' ' + b : '');

/** Donut. parts: [{label, value, colour}]. centre: {big, small}. */
export function donut(parts, opts = {}) {
  const title = opts.title || 'Chart';
  const total = parts.reduce((a, p) => a + p.value, 0);
  const summary = parts.map((p) => `${p.label} ${p.value}`).join(', ');
  return frame(title, opts.desc, (W, tip) => {
    const size = Math.min(160, W), r = size / 2 - 10, c = size / 2, sw = 16, circ = 2 * Math.PI * r;
    const svg = s('svg', { viewBox: `0 0 ${size} ${size}`, width: size, height: size, class: 'ch-svg ch-donut' });
    ariaFor(svg, tip.id, title, summary);
    svg.append(s('circle', { cx: c, cy: c, r, fill: 'none', class: 'ch-ring', 'stroke-width': sw }));
    let off = 0;
    for (const p of parts) {
      if (!(p.value > 0)) continue;
      const len = (p.value / total) * circ;
      const seg = s('circle', { cx: c, cy: c, r, fill: 'none', stroke: p.colour, 'stroke-width': sw, 'stroke-dasharray': `${len} ${circ - len}`, 'stroke-dashoffset': -off, transform: `rotate(-90 ${c} ${c})`, tabindex: 0, 'aria-label': `${p.label}: ${p.value}` });
      const open = () => tip.show(c, c, [line(String(p.value), p.label), el('div', { class: 'muted' }, Math.round((p.value / total) * 100) + '%')]);
      seg.addEventListener('pointerenter', open); seg.addEventListener('focus', open); seg.addEventListener('pointerdown', open);
      seg.addEventListener('pointerleave', tip.hide); seg.addEventListener('blur', tip.hide);
      svg.append(seg); off += len;
    }
    svg.append(s('text', { x: c, y: c + 2, class: 'ch-big', 'text-anchor': 'middle' }, opts.big ?? ''), s('text', { x: c, y: c + 18, class: 'ch-axis', 'text-anchor': 'middle' }, opts.small ?? ''));
    const legend = el('ul', { class: 'ch-legend' }, parts.map((p) => el('li', {}, el('i', { class: 'sw', style: 'background:' + p.colour }), `${p.label} ${p.value}`)));
    return el('div', { class: 'ch-donutbox' }, svg, legend);
  }, 'ch-donutwrap');
}




