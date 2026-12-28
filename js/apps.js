// Built-in apps. Every control works; embedded tools get an honest fallback.
import { $, el, sysInfo, fmtBytes, toast, sound, VERSION, battery } from './system.js';
import * as FS from './fs.js';

export const APPS = [
  { id: 'files', name: 'Files', glyph: '📁', color: 'linear-gradient(140deg,#f5a623,#f76b1c)', dock: true, w: 720, h: 520 },
  { id: 'terminal', name: 'Terminal', glyph: '⌨️', color: 'linear-gradient(140deg,#232a3a,#0c1018)', dock: true, w: 700, h: 480 },
  { id: 'editor', name: 'Code Editor', glyph: '📝', color: 'linear-gradient(140deg,#4a7dff,#7c6cff)', dock: true, w: 760, h: 540 },
  { id: 'hub', name: 'System Hub', glyph: '🛰️', color: 'linear-gradient(140deg,#2dd4bf,#0e7c86)', dock: true, w: 720, h: 560 },
  { id: 'notes', name: 'Notes', glyph: '🗒️', color: 'linear-gradient(140deg,#ffd23f,#f5a623)' },
  { id: 'calc', name: 'Calculator', glyph: '🧮', color: 'linear-gradient(140deg,#5b6577,#232a3a)' },
  { id: 'clock', name: 'Clock', glyph: '⏰', color: 'linear-gradient(140deg,#ff5c6c,#b81d3a)' },
  { id: 'photopea', name: 'Photopea', glyph: '🎨', color: 'linear-gradient(140deg,#18a999,#0b6e63)', flush: true, w: 980, h: 640 },
  { id: 'excalidraw', name: 'Excalidraw', glyph: '✏️', color: 'linear-gradient(140deg,#6965db,#4338ca)', flush: true, w: 980, h: 640 },
  { id: 'vscode', name: 'VS Code Web', glyph: '💻', color: 'linear-gradient(140deg,#2f7fd0,#175a9e)', flush: true, w: 980, h: 640 },
  { id: 'settings', name: 'Settings', glyph: '⚙️', color: 'linear-gradient(140deg,#8a94a6,#4a5264)' },
];
const EMBEDS = {
  photopea: { url: 'https://www.photopea.com', note: 'Photopea allows embedding.' },
  excalidraw: { url: 'https://excalidraw.com', note: 'Excalidraw allows embedding.' },
  vscode: { url: 'https://vscode.dev', note: 'vscode.dev sends frame-ancestors \'none\', so it refuses iframes — use Open in new tab.' },
};
export function renderApp(id, body, ctx, arg) {
  ({ files: appFiles, terminal: appTerminal, editor: appEditor, hub: appHub, notes: appNotes,
     calc: appCalc, clock: appClock, settings: appSettings }[id] || appEmbed)(body, ctx, arg, id);
}

/* ---------- Files ---------- */
async function appFiles(body, ctx) {
  let cwd = 'root', stack = [];
  body.innerHTML = '';
  const bar = el('div', 'toolbar'), list = el('div', 'list');
  const back = el('button', '', '← Back'), path = el('b', 'grow', '/');
  const search = el('input'); search.type = 'search'; search.placeholder = 'Search all files…';
  const newFolder = el('button', '', '＋ Folder'), newFile = el('button', '', '＋ File');
  const up = el('button', '', '⬆ Upload'), fileIn = el('input'); fileIn.type = 'file'; fileIn.multiple = true; fileIn.hidden = true;
  bar.append(back, path, search, newFolder, newFile, up, fileIn); body.append(bar, list);
  async function draw() {
    list.innerHTML = '';
    let items, label = '/';
    if (search.value.trim()) {
      const q = search.value.toLowerCase();
      items = (await FS.allNodes()).filter(n => n.name.toLowerCase().includes(q)); label = 'Search';
    } else items = await FS.children(cwd);
    path.textContent = label === 'Search' ? '🔎 Search' : '/' + stack.map(s => s.name).join('/');
    back.disabled = !stack.length && !search.value;
    if (!items.length) list.append(el('p', 'muted', 'Empty here. Create or upload something ✨'));
    for (const n of items) {
      const row = el('div', 'row');
      const main = el('button', 'grow', `${n.type === 'folder' ? '📁' : '📄'}  ${n.name}`);
      main.style.textAlign = 'left'; main.title = n.type === 'folder' ? 'Open folder' : 'Open in editor';
      main.onclick = () => n.type === 'folder'
        ? (stack.push(n), cwd = n.id, search.value = '', draw())
        : ctx.open('editor', n);
      const meta = el('small', 'muted', n.type === 'file' ? FS.fmtSize(n) : '');
      const ren = el('button', 'icon-btn', '✏️'); ren.title = 'Rename';
      ren.onclick = async () => { const name = prompt('Rename to:', n.name); if (name?.trim()) { n.name = name.trim(); await FS.putNode(n); draw(); } };
      const dl = el('button', 'icon-btn', '⬇'); dl.title = 'Download'; dl.disabled = n.type !== 'file';
      dl.onclick = () => FS.downloadNode(n);
      const del = el('button', 'icon-btn danger', '🗑'); del.title = 'Delete';
      del.onclick = async () => { if (confirm(`Delete "${n.name}"${n.type === 'folder' ? ' and everything inside' : ''}?`)) { await FS.deleteNode(n.id); draw(); toast('Deleted ' + n.name); } };
      row.append(main, meta, ren, dl, del); list.append(row);
    }
  }
  back.onclick = () => { if (search.value) search.value = ''; else { stack.pop(); cwd = stack.length ? stack[stack.length - 1].id : 'root'; } draw(); };
  search.oninput = draw;
  newFolder.onclick = async () => { const name = prompt('Folder name:'); if (name?.trim()) { await FS.putNode({ id: FS.uid(), parent: cwd, name: name.trim(), type: 'folder', content: '' }); draw(); } };
  newFile.onclick = async () => { const name = prompt('File name:', 'untitled.txt'); if (name?.trim()) { const n = await FS.putNode({ id: FS.uid(), parent: cwd, name: name.trim(), type: 'file', content: '', mime: 'text/plain' }); ctx.open('editor', n); draw(); } };
  up.onclick = () => fileIn.click();
  fileIn.onchange = async () => {
    for (const f of fileIn.files) {
      const content = await new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); f.type.startsWith('text/') || f.size < 200000 && !f.type ? r.readAsText(f) : r.readAsDataURL(f); });
      await FS.putNode({ id: FS.uid(), parent: cwd, name: f.name, type: 'file', content: String(content), mime: f.type || 'text/plain' });
    }
    toast('Uploaded ' + fileIn.files.length + ' file(s)'); draw();
  };
  draw();
}

/* ---------- Editor ---------- */
async function appEditor(body, ctx, node) {
  body.innerHTML = '';
  if (!node) { const docs = await FS.findByPath('/Documents/Welcome.txt'); node = docs; }
  const bar = el('div', 'toolbar'), wrap = el('div', 'editor-wrap');
  const name = el('input'); name.value = node?.name || 'untitled.txt'; name.style.flex = '1';
  const save = el('button', '', '💾 Save'), dl = el('button', '', '⬇ Download'), words = el('span', 'muted', '');
  const lines = el('div', 'lines', '1'), code = el('textarea', 'code');
  code.spellcheck = false; code.value = node && !String(node.content).startsWith('data:') ? node.content : '';
  if (node && String(node.content).startsWith('data:')) code.value = '(binary file — download it from Files)';
  bar.append(name, save, dl, words); wrap.append(lines, code); body.append(bar, wrap);
  const sync = () => { lines.textContent = code.value.split('\n').map((_, i) => i + 1).join('\n'); lines.scrollTop = code.scrollTop; words.textContent = code.value.trim() ? code.value.trim().split(/\s+/).length + ' words' : '0 words'; };
  code.oninput = sync; code.onscroll = sync;
  code.onkeydown = e => { if (e.key === 'Tab') { e.preventDefault(); document.execCommand('insertText', false, '  '); } if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); save.click(); } };
  save.onclick = async () => {
    if (!node) node = { id: FS.uid(), parent: 'root', type: 'file', mime: 'text/plain' };
    node.name = name.value.trim() || 'untitled.txt'; node.content = code.value;
    await FS.putNode(node); toast('Saved ' + node.name); sound('pop');
  };
  dl.onclick = () => FS.downloadNode({ name: name.value || 'untitled.txt', content: code.value, mime: 'text/plain' });
  sync();
}

/* ---------- Terminal ---------- */
function appTerminal(body, ctx) {
  body.innerHTML = '';
  const term = el('div', 'term'), out = el('div');
  const line = el('div'); const promptEl = el('span', '', 'zos:~$ ');
  const input = el('input'); input.autocomplete = 'off'; input.setAttribute('aria-label', 'Terminal input');
  line.append(promptEl, input); term.append(out, line); body.append(term);
  let cwdPath = '/', history = [], hi = -1;
  const print = (t = '') => { out.append(el('div', '', t)); term.scrollTop = term.scrollHeight; };
  print(`${VERSION} — type "help"`);
  const resolve = p => !p ? cwdPath : p.startsWith('/') ? p : (cwdPath === '/' ? '/' + p : cwdPath + '/' + p);
  async function run(raw) {
    print(`zos:${cwdPath}$ ${raw}`);
    const [cmd, ...args] = raw.trim().split(/\s+/), arg = args.join(' ');
    try {
      switch (cmd) {
        case '': break;
        case 'help': print('help · sysinfo · theme [dark|light] · open <app> · ls [path] · cd <path> · mkdir <name> · cat <file> · echo <text> · date · battery · clear'); print('apps: ' + APPS.map(a => a.id).join(' ')); break;
        case 'clear': out.innerHTML = ''; break;
        case 'date': print(new Date().toString()); break;
        case 'echo': print(arg); break;
        case 'sysinfo': { const s = await sysInfo(); print(`${s.version}\nCPU cores: ${s.cores ?? 'not available'} · RAM: ${s.deviceMemory ? '~' + s.deviceMemory + ' GB' : 'not available'}\nGPU: ${s.gpu || 'not available'}\nScreen: ${s.screen} @${s.dpr}x · Network: ${s.online ? (s.network || 'online') : 'offline'}\nBattery: ${s.battery ? s.battery.level + '%' + (s.battery.charging ? ' ⚡' : '') : 'not available on this browser'}`); break; }
        case 'battery': { const b = await battery(); print(b ? `${Math.round(b.level * 100)}%${b.charging ? ' charging ⚡' : ''}` : 'Battery API not available (iPhone Safari does not provide it)'); break; }
        case 'theme': { const t = arg === 'light' ? 'light' : 'dark'; document.body.dataset.theme = t; localStorage.setItem('zos-theme', t); print('Theme: ' + t); break; }
        case 'open': { const app = APPS.find(a => a.id === arg.toLowerCase() || a.name.toLowerCase() === arg.toLowerCase()); app ? (ctx.open(app.id), print('Opening ' + app.name)) : print('Unknown app. Try: ' + APPS.map(a => a.id).join(' ')); break; }
        case 'ls': { const n = await FS.findByPath(resolve(arg)); if (!n) print('No such folder'); else print((await FS.children(n.id)).map(c => (c.type === 'folder' ? c.name + '/' : c.name)).join('  ') || '(empty)'); break; }
        case 'cd': { if (!arg || arg === '/') { cwdPath = '/'; break; } if (arg === '..') { cwdPath = '/' + cwdPath.split('/').filter(Boolean).slice(0, -1).join('/'); break; } const n = await FS.findByPath(resolve(arg)); if (n?.type === 'folder') cwdPath = resolve(arg); else print('No such folder: ' + arg); break; }
        case 'mkdir': { const parent = await FS.findByPath(cwdPath); if (!arg) print('Usage: mkdir <name>'); else { await FS.putNode({ id: FS.uid(), parent: parent.id, name: arg, type: 'folder', content: '' }); print('Created ' + arg + '/'); } break; }
        case 'cat': { const n = await FS.findByPath(resolve(arg)); print(n?.type === 'file' ? String(n.content).slice(0, 4000) : 'No such file: ' + arg); break; }
        default: print(`Unknown command: ${cmd} — type "help"`); sound('err');
      }
    } catch (e) { print('Error: ' + e.message); }
    promptEl.textContent = `zos:${cwdPath}$ `;
  }
  input.onkeydown = e => {
    if (e.key === 'Enter') { history.unshift(input.value); hi = -1; run(input.value); input.value = ''; }
    if (e.key === 'ArrowUp') { e.preventDefault(); if (hi < history.length - 1) input.value = history[++hi]; }
    if (e.key === 'ArrowDown') { e.preventDefault(); input.value = hi > 0 ? history[--hi] : (hi = -1, ''); }
  };
  term.onclick = () => input.focus(); setTimeout(() => input.focus(), 60);
}

/* ---------- System Hub ---------- */
async function appHub(body, ctx) {
  body.innerHTML = '';
  const cards = el('div', 'cards'), notesBox = el('div');
  body.append(el('h3', '', '🛰️ System Hub'), cards, el('h4', '', 'Quick notes'), notesBox);
  const note = el('textarea', 'full'); note.placeholder = 'Quick note… saved automatically'; note.style.minHeight = '90px';
  note.value = localStorage.getItem('zos-quicknote') || '';
  note.oninput = () => localStorage.setItem('zos-quicknote', note.value);
  const gh = el('button', '', '🐙 Open GitHub repo');
  gh.onclick = () => window.open('https://github.com/taymoukil999-cpu/zos-prototype', '_blank');
  notesBox.append(note, gh);
  async function draw() {
    if (!body.isConnected) return;
    const s = await sysInfo(); cards.innerHTML = '';
    const card = (label, value, sub, pct) => {
      const c = el('div', 'card'); c.append(el('small', '', label), el('b', '', value));
      if (sub) c.append(el('small', '', sub));
      if (pct != null) { const b = el('div', 'bar'), i = el('i'); i.style.width = Math.min(100, pct) + '%'; b.append(i); c.append(b); }
      cards.append(c);
    };
    card('OS VERSION', '0.0.2.13', 'ZOS prototype');
    card('BATTERY', s.battery ? s.battery.level + '%' + (s.battery.charging ? ' ⚡' : '') : 'Not available',
      s.battery ? (s.battery.charging ? 'Charging' : 'On battery') : 'This browser (e.g. iPhone Safari) has no Battery API', s.battery?.level);
    card('CPU CORES', s.cores ?? 'Not available', s.platform || '');
    card('MEMORY', s.deviceMemory ? '~' + s.deviceMemory + ' GB' : 'Not available',
      s.jsHeap != null ? `JS heap in use: ${s.jsHeap} MB` : 'deviceMemory is Chromium-only');
    card('GPU', s.gpu ? String(s.gpu).slice(0, 42) : 'Not available', '');
    card('DISPLAY', s.screen, `Viewport ${s.viewport} · @${s.dpr}x · ${s.touch ? 'touch' : 'mouse'}`);
    card('NETWORK', s.online ? (s.network || 'Online') : 'Offline', s.downlink ? `~${s.downlink} Mbps downlink` : '');
    card('STORAGE', s.storage ? fmtBytes(s.storage.used) : 'Not available',
      s.storage ? 'of ' + fmtBytes(s.storage.quota) + ' browser quota' : '', s.storage ? s.storage.used / s.storage.quota * 100 : null);
    card('MODE', s.standalone ? 'Installed PWA' : 'Browser tab', 'Language: ' + (s.language || '—'));
  }
  draw(); const t = setInterval(draw, 4000);
  if (window.MutationObserver) new window.MutationObserver(() => { if (!body.isConnected) clearInterval(t); }).observe(document.body, { childList: true, subtree: true });
}

/* ---------- Notes / Calc / Clock / Settings / Embeds ---------- */
function appNotes(body) {
  body.innerHTML = '';
  const bar = el('div', 'toolbar'), list = el('div', 'list');
  const add = el('button', '', '＋ New note'), search = el('input'); search.type = 'search'; search.placeholder = 'Search notes…';
  bar.append(add, search); body.append(bar, list);
  const load = () => JSON.parse(localStorage.getItem('zos-notes') || '[]');
  const save = n => localStorage.setItem('zos-notes', JSON.stringify(n));
  function draw() {
    list.innerHTML = '';
    const notes = load().filter(n => (n.title + n.text).toLowerCase().includes(search.value.toLowerCase()));
    if (!notes.length) list.append(el('p', 'muted', 'No notes yet 🗒️'));
    for (const n of notes) {
      const row = el('div', 'row'), grow = el('div', 'grow');
      const title = el('input'); title.value = n.title; title.placeholder = 'Title'; title.style.width = '100%';
      const text = el('textarea'); text.value = n.text; text.placeholder = 'Write…'; text.style.width = '100%'; text.rows = 3;
      const upd = () => { const all = load(), m = all.find(x => x.id === n.id); if (m) { m.title = title.value; m.text = text.value; save(all); } };
      title.oninput = upd; text.oninput = upd;
      const del = el('button', 'icon-btn danger', '🗑');
      del.onclick = () => { save(load().filter(x => x.id !== n.id)); draw(); };
      grow.append(title, text); row.append(grow, del); list.append(row);
    }
  }
  add.onclick = () => { const n = load(); n.unshift({ id: FS.uid(), title: '', text: '' }); save(n); draw(); };
  search.oninput = draw; draw();
}
function appCalc(body) {
  body.innerHTML = '';
  const wrap = el('div', 'calc'), out = el('output', '', '0'); wrap.append(out);
  let cur = '0', prev = null, op = null, fresh = true;
  const show = () => out.textContent = cur;
  const calc = () => { const a = parseFloat(prev), b = parseFloat(cur); return { '+': a + b, '−': a - b, '×': a * b, '÷': b === 0 ? NaN : a / b }[op]; };
  for (const k of ['C', '±', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', '.', '⌫', '=']) {
    const b = el('button', '÷×−+'.includes(k) ? 'op' : k === '=' ? 'eq' : '', k);
    b.onclick = () => {
      sound('pop');
      if (/\d/.test(k)) cur = fresh || cur === '0' ? k : cur + k, fresh = false;
      else if (k === '.') { if (fresh) cur = '0.', fresh = false; else if (!cur.includes('.')) cur += '.'; }
      else if (k === 'C') { cur = '0'; prev = op = null; fresh = true; }
      else if (k === '⌫') cur = cur.length > 1 ? cur.slice(0, -1) : '0';
      else if (k === '±') cur = String(-parseFloat(cur) || 0);
      else if (k === '%') cur = String(parseFloat(cur) / 100);
      else if (k === '=') { if (op && prev != null) { const r = calc(); cur = isFinite(r) ? String(Math.round(r * 1e10) / 1e10) : 'Error'; prev = op = null; fresh = true; } }
      else { if (op && prev != null && !fresh) { const r = calc(); cur = isFinite(r) ? String(r) : 'Error'; } prev = cur; op = k; fresh = true; }
      show();
    };
    wrap.append(b);
  }
  body.append(wrap);
}
function appClock(body) {
  body.innerHTML = '';
  const big = el('div', 'big-clock'), date = el('p', 'muted'); date.style.textAlign = 'center';
  const bar = el('div', 'toolbar'), list = el('div', 'list');
  const time = el('input'); time.type = 'time'; const label = el('input'); label.placeholder = 'Alarm label';
  const add = el('button', '', '＋ Alarm');
  const sw = el('div', 'row'), swOut = el('b', 'grow', '00:00.0');
  const swBtn = el('button', '', 'Start'), swReset = el('button', '', 'Reset');
  sw.append(el('span', '', '⏱ Stopwatch'), swOut, swBtn, swReset);
  bar.append(time, label, add); body.append(big, date, bar, list, sw,
    el('p', 'muted', 'Alarms ring while ZOS is open. Installed PWA + notifications help, but a fully closed app cannot ring — that needs a native app.'));
  const load = () => JSON.parse(localStorage.getItem('zos-alarms') || '[]');
  const save = a => localStorage.setItem('zos-alarms', JSON.stringify(a));
  function draw() {
    list.innerHTML = '';
    for (const a of load()) {
      const row = el('div', 'row');
      const tog = el('input'); tog.type = 'checkbox'; tog.checked = a.on;
      tog.onchange = () => { const all = load(), m = all.find(x => x.id === a.id); m.on = tog.checked; save(all); };
      const del = el('button', 'icon-btn danger', '🗑');
      del.onclick = () => { save(load().filter(x => x.id !== a.id)); draw(); };
      row.append(el('b', '', a.time), el('span', 'grow', a.label || 'Alarm'), tog, del); list.append(row);
    }
    if (!load().length) list.append(el('p', 'muted', 'No alarms.'));
  }
  add.onclick = () => { if (!time.value) return toast('Pick a time first'); const a = load(); a.push({ id: FS.uid(), time: time.value, label: label.value, on: true }); save(a); draw(); toast('Alarm set ' + time.value); };
  let start = null, acc = 0, raf = null;
  const swDraw = () => { const ms = acc + (start ? Date.now() - start : 0); swOut.textContent = `${String(Math.floor(ms / 60000)).padStart(2, '0')}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}.${Math.floor(ms / 100) % 10}`; if (start) raf = requestAnimationFrame(swDraw); };
  swBtn.onclick = () => { if (start) { acc += Date.now() - start; start = null; swBtn.textContent = 'Start'; cancelAnimationFrame(raf); } else { start = Date.now(); swBtn.textContent = 'Pause'; swDraw(); } };
  swReset.onclick = () => { start = null; acc = 0; swBtn.textContent = 'Start'; swDraw(); };
  const tick = () => { if (!body.isConnected) return; const d = new Date(); big.textContent = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }); date.textContent = d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); setTimeout(tick, 500); };
  tick(); draw();
}
function appSettings(body, ctx) {
  body.innerHTML = '';
  const rows = el('div', 'list');
  const row = (label, control) => { const r = el('div', 'row'); r.append(el('span', 'grow', label), control); rows.append(r); };
  const theme = el('button', '', document.body.dataset.theme === 'dark' ? '🌙 Dark' : '☀️ Light');
  theme.onclick = () => { const t = document.body.dataset.theme === 'dark' ? 'light' : 'dark'; document.body.dataset.theme = t; localStorage.setItem('zos-theme', t); theme.textContent = t === 'dark' ? '🌙 Dark' : '☀️ Light'; };
  row('Theme', theme);
  const wall = el('select');
  ['Midnight violet', 'Sunset', 'Deep teal', 'Pure black'].forEach((n, i) => { const o = el('option', '', n); o.value = i; wall.append(o); });
  wall.value = document.body.dataset.wall;
  wall.onchange = () => { document.body.dataset.wall = wall.value; localStorage.setItem('zos-wall', wall.value); };
  row('Wallpaper', wall);
  const bright = el('input'); bright.type = 'range'; bright.min = 40; bright.max = 100; bright.value = localStorage.getItem('zos-bright') || 100;
  bright.oninput = () => { $('#brightness').style.opacity = (100 - bright.value) / 130; localStorage.setItem('zos-bright', bright.value); };
  row('Brightness (overlay)', bright);
  const snd = el('button', '', localStorage.getItem('zos-sound') === 'off' ? '🔇 Off' : '🔊 On');
  snd.onclick = () => { const off = localStorage.getItem('zos-sound') !== 'off'; localStorage.setItem('zos-sound', off ? 'off' : 'on'); snd.textContent = off ? '🔇 Off' : '🔊 On'; if (!off) sound('pop'); };
  row('Sounds', snd);
  const fsBtn = el('button', '', '⛶ Fullscreen');
  fsBtn.onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => toast('Fullscreen blocked — install as PWA instead'));
  row('Display', fsBtn);
  const reset = el('button', 'danger', 'Reset ZOS data');
  reset.onclick = async () => { if (confirm('Delete all ZOS settings, notes, alarms and files in this browser?')) { localStorage.clear(); indexedDB.deleteDatabase('zos-prototype-fs'); toast('Reset — reloading…'); setTimeout(() => location.reload(), 700); } };
  row('Danger zone', reset);
  body.append(el('h3', '', '⚙️ Settings'), rows,
    el('p', 'muted', `${VERSION} · original design, AmeOS-inspired · files & settings stay in this browser.`));
}
function appEmbed(body, ctx, arg, id) {
  const e = EMBEDS[id]; body.innerHTML = '';
  const frame = el('iframe'); frame.src = e.url; frame.title = id;
  frame.setAttribute('allow', 'clipboard-read; clipboard-write; fullscreen');
  const fb = el('div', 'embed-fallback');
  const open = el('button', '', '↗ Open in new tab');
  open.onclick = () => window.open(e.url, '_blank');
  const reload = el('button', '', '⟳ Reload'); reload.onclick = () => { frame.src = e.url; };
  fb.append(el('span', 'grow', e.note), reload, open);
  body.append(frame, fb);
}
