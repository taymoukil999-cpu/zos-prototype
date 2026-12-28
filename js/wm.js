// Window manager: desktop draggable windows / mobile full-screen app cards.
import { $, el, isMobile, sound } from './system.js';
let z = 10, cascade = 0;
export const openWins = new Map(); // appId -> {win, body, app}
let onChange = () => {};
export const setOnChange = fn => { onChange = fn; };

export function focusWin(id) {
  const w = openWins.get(id); if (!w) return;
  w.win.classList.remove('min'); w.win.style.zIndex = ++z;
  $('#topApp').textContent = w.app.name; onChange();
}
export function closeWin(id) {
  const w = openWins.get(id); if (!w) return;
  w.win.classList.add('closing'); sound('close');
  setTimeout(() => { w.win.remove(); openWins.delete(id); $('#topApp').textContent = 'Desktop'; onChange(); }, 200);
}
export function minimizeWin(id) { openWins.get(id)?.win.classList.add('min'); onChange(); }
export function goHome() { for (const id of openWins.keys()) minimizeWin(id); $('#topApp').textContent = 'Desktop'; }

export function openApp(app, render) {
  if (openWins.has(app.id)) { focusWin(app.id); return openWins.get(app.id).body; }
  const win = el('section', 'win'); win.dataset.app = app.id;
  const head = el('div', 'win-head');
  const mkDot = (cls, label, fn) => { const b = el('button', 'dot ' + cls, label); b.title = label; b.onclick = e => { e.stopPropagation(); fn(); }; return b; };
  head.append(
    mkDot('c', '✕', () => closeWin(app.id)),
    mkDot('m', '–', () => minimizeWin(app.id)),
    mkDot('x', '＋', () => win.classList.toggle('max')),
    el('span', 't', `${app.glyph}  ${app.name}`));
  const body = el('div', 'win-body' + (app.flush ? ' flush' : ''));
  const grip = el('div', 'resize');
  win.append(head, body, grip);
  if (!isMobile()) {
    const W = Math.min(app.w || 680, innerWidth - 40), H = Math.min(app.h || 500, innerHeight - 140);
    cascade = (cascade + 34) % 170;
    Object.assign(win.style, { width: W + 'px', height: H + 'px', left: (60 + cascade) + 'px', top: (24 + cascade / 2) + 'px' });
  }
  win.style.zIndex = ++z;
  win.addEventListener('pointerdown', () => focusWin(app.id));
  dragify(win, head); resizify(win, grip);
  // mobile: swipe down on header = go home
  let sy = null;
  head.addEventListener('touchstart', e => { sy = e.touches[0].clientY; }, { passive: true });
  head.addEventListener('touchend', e => { if (sy != null && e.changedTouches[0].clientY - sy > 70) goHome(); sy = null; });
  $('#windows').append(win);
  openWins.set(app.id, { win, body, app });
  $('#topApp').textContent = app.name; sound('open'); onChange();
  render(body);
  return body;
}
function dragify(win, head) {
  head.addEventListener('pointerdown', e => {
    if (isMobile() || win.classList.contains('max') || e.target.closest('.dot')) return;
    const r = win.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    const move = ev => {
      let x = ev.clientX - dx, y = ev.clientY - dy;
      // edge snap
      if (x < 8) { win.style.left = '0px'; win.style.width = '50%'; }
      else if (x + r.width > innerWidth - 8) { win.style.left = '50%'; win.style.width = '50%'; }
      else { win.style.left = x + 'px'; }
      win.style.top = Math.max(0, y) + 'px';
      if (y < 4) win.classList.add('max');
    };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  });
  head.addEventListener('dblclick', () => { if (!isMobile()) win.classList.toggle('max'); });
}
function resizify(win, grip) {
  grip.addEventListener('pointerdown', e => {
    if (isMobile()) return; e.preventDefault();
    const r = win.getBoundingClientRect(), sx = e.clientX, sy = e.clientY;
    const move = ev => { win.style.width = Math.max(280, r.width + ev.clientX - sx) + 'px'; win.style.height = Math.max(200, r.height + ev.clientY - sy) + 'px'; };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  });
}
