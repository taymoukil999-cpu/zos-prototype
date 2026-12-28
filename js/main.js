// ZOS prototype 0.0.2.13 — shell: boot, lock, desktop/springboard, taskbar, dock.
import { $, el, toast, sound, battery, VERSION, isMobile } from './system.js';
import { APPS, renderApp } from './apps.js';
import { openApp, focusWin, goHome, openWins, setOnChange } from './wm.js';
import { seedFS } from './fs.js';

const ctx = { open: (id, arg) => { const app = APPS.find(a => a.id === id); if (app) openApp(app, body => renderApp(id, body, ctx, arg)); } };

// restore settings
document.body.dataset.theme = localStorage.getItem('zos-theme') || 'dark';
document.body.dataset.wall = localStorage.getItem('zos-wall') || '0';
const bright = localStorage.getItem('zos-bright');
if (bright) $('#brightness').style.opacity = (100 - bright) / 130;

/* ---------- boot ---------- */
async function boot() {
  const checks = [], fill = $('#bootFill'), list = $('#bootChecks');
  const step = async (label, fn) => {
    let ok = false, note = '';
    try { note = await fn() || ''; ok = true; } catch (e) { note = e.message; }
    checks.push(ok);
    list.append(el('li', '', `${ok ? '✓' : '⚠'} ${label}${note ? ' — ' + note : ''}`));
    fill.style.width = (checks.length / 5 * 100) + '%';
    await new Promise(r => setTimeout(r, 220));
  };
  await step('Kernel (web shell)', () => VERSION);
  await step('File system (IndexedDB)', async () => { await seedFS(); return 'ready'; });
  await step('Network', () => navigator.onLine ? 'online' : 'offline (PWA cache)');
  await step('Battery', async () => { const b = await battery(); return b ? Math.round(b.level * 100) + '%' + (b.charging ? ' ⚡' : '') : 'not available on this browser'; });
  await step('Offline / PWA', async () => {
    if (!('serviceWorker' in navigator)) return 'service workers unsupported here';
    if (location.protocol.startsWith('http')) { await navigator.serviceWorker.register('sw.js'); return 'service worker registered'; }
    return 'open over https for PWA install';
  });
  await new Promise(r => setTimeout(r, 350));
  $('#boot').classList.add('hidden'); $('#lock').classList.remove('hidden');
  tickClock();
}
function unlock() {
  const lock = $('#lock'); lock.classList.add('leaving'); sound('open');
  setTimeout(() => { lock.classList.add('hidden'); lock.classList.remove('leaving'); $('#desktop').classList.remove('hidden'); toast('Welcome to ' + VERSION + ' ✨'); }, 420);
}
$('#unlockBtn').onclick = e => { e.stopPropagation(); unlock(); };
$('#lock').onclick = unlock;
let lockY = null;
$('#lock').addEventListener('touchstart', e => lockY = e.touches[0].clientY, { passive: true });
$('#lock').addEventListener('touchend', e => { if (lockY != null && lockY - e.changedTouches[0].clientY > 50) unlock(); lockY = null; });
function relock() { goHome(); $('#desktop').classList.add('hidden'); $('#lock').classList.remove('hidden'); }

/* ---------- icons / springboard / dock ---------- */
function iconBtn(app) {
  const b = el('button', 'app-icon');
  const g = el('span', 'glyph', app.glyph); g.style.background = app.color;
  b.append(g, el('span', '', app.name));
  b.onclick = () => ctx.open(app.id);
  return b;
}
function buildIcons() {
  const grid = $('#iconGrid'), dots = $('#pageDots');
  grid.innerHTML = ''; dots.innerHTML = '';
  if (isMobile()) {
    const per = 16, pages = Math.ceil(APPS.length / per);
    for (let p = 0; p < pages; p++) {
      const page = el('div', 'page');
      APPS.slice(p * per, (p + 1) * per).forEach(a => page.append(iconBtn(a)));
      grid.append(page); dots.append(el('i', p === 0 ? 'on' : ''));
    }
    grid.onscroll = () => {
      const p = Math.round(grid.scrollLeft / grid.clientWidth);
      [...dots.children].forEach((d, i) => d.className = i === p ? 'on' : '');
    };
  } else APPS.forEach(a => grid.append(iconBtn(a)));
  const dock = $('#dock'); dock.innerHTML = '';
  APPS.filter(a => a.dock).forEach(a => dock.append(iconBtn(a)));
}
let wasMobile = isMobile();
addEventListener('resize', () => { if (isMobile() !== wasMobile) { wasMobile = isMobile(); buildIcons(); } });

/* ---------- taskbar / start ---------- */
function buildTaskbar() {
  const box = $('#taskApps'); box.innerHTML = '';
  for (const [id, w] of openWins) {
    const b = el('button', w.win.classList.contains('min') ? '' : 'active', `${w.app.glyph} ${w.app.name}`);
    b.onclick = () => w.win.classList.contains('min') ? focusWin(id) : (w.win.classList.add('min'), buildTaskbar());
    box.append(b);
  }
}
setOnChange(buildTaskbar);
function buildStart(filter = '') {
  const list = $('#startList'); list.innerHTML = '';
  APPS.filter(a => a.name.toLowerCase().includes(filter.toLowerCase())).forEach(a => {
    const b = el('button', '', `${a.glyph}  ${a.name}`);
    b.onclick = () => { $('#startMenu').classList.add('hidden'); ctx.open(a.id); };
    list.append(b);
  });
  if (!list.children.length) list.append(el('p', 'muted', 'No apps match.'));
}
$('#startBtn').onclick = e => { e.stopPropagation(); $('#startMenu').classList.toggle('hidden'); buildStart($('#startSearch').value); $('#startSearch').focus(); };
$('#startSearch').oninput = e => buildStart(e.target.value);
document.addEventListener('click', e => { if (!e.target.closest('#startMenu,#startBtn')) $('#startMenu').classList.add('hidden'); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { $('#startMenu').classList.add('hidden'); if (isMobile()) goHome(); } });
$('#startLock').onclick = relock; $('#topLock').onclick = relock;
$('#startRestart').onclick = () => location.reload();
$('#topLogo').onclick = () => ctx.open('hub');
$('#topFs').onclick = () => document.fullscreenElement ? document.exitFullscreen()
  : document.documentElement.requestFullscreen?.().catch(() => toast('Fullscreen blocked by browser'));
$('#homeBar').onclick = goHome;

/* ---------- clock / status / alarms ---------- */
async function tickClock() {
  const d = new Date(), hm = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  $('#lockClock').textContent = hm;
  $('#lockDate').textContent = d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
  $('#topClock').textContent = hm; $('#taskClock').textContent = hm;
  $('#topNet').textContent = navigator.onLine ? '📶' : '🚫';
  const b = await battery();
  $('#topBatt').textContent = b ? `🔋${Math.round(b.level * 100)}%${b.charging ? '⚡' : ''}` : '';
  $('#lockStatus').innerHTML = '';
  $('#lockStatus').append(
    el('span', '', navigator.onLine ? '📶 Online' : '🚫 Offline'),
    el('span', '', b ? `🔋 ${Math.round(b.level * 100)}%${b.charging ? ' ⚡ charging' : ''}` : '🔋 Battery not available here'),
    el('span', '', VERSION));
  // alarms (ring while ZOS open)
  const now = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  for (const a of JSON.parse(localStorage.getItem('zos-alarms') || '[]')) {
    if (a.on && a.time === now && sessionStorage.getItem('zos-rang') !== now + a.id) {
      sessionStorage.setItem('zos-rang', now + a.id);
      sound('alarm'); toast(`⏰ Alarm: ${a.label || a.time}`);
      if ('Notification' in window && Notification.permission === 'granted') new Notification('ZOS Alarm', { body: a.label || a.time });
    }
  }
  setTimeout(tickClock, 10000);
}
addEventListener('online', () => toast('📶 Back online'));
addEventListener('offline', () => toast('🚫 Offline — ZOS keeps working from cache'));

buildIcons(); buildStart();
boot();
