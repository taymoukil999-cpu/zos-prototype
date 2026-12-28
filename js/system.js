// Real hardware info only — unavailable APIs report honestly, never invented.
export const VERSION = 'ZOS prototype 0.0.2.13';
export const $ = (s, r = document) => r.querySelector(s);
export const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
export const isMobile = () => matchMedia('(max-width:760px)').matches;

export async function battery() {
  if (!navigator.getBattery) return null; // e.g. iPhone Safari: no Battery API
  try { return await navigator.getBattery(); } catch { return null; }
}
export function gpu() {
  try {
    const c = document.createElement('canvas'), gl = c.getContext('webgl');
    if (!gl) return null;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  } catch { return null; }
}
export async function sysInfo() {
  const bat = await battery();
  let storage = null;
  try { if (navigator.storage?.estimate) storage = await navigator.storage.estimate(); } catch {}
  const conn = navigator.connection || null;
  return {
    version: VERSION,
    online: navigator.onLine,
    battery: bat ? { level: Math.round(bat.level * 100), charging: bat.charging } : null,
    cores: navigator.hardwareConcurrency || null,
    deviceMemory: navigator.deviceMemory || null, // GB, Chromium only
    jsHeap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null, // MB, Chromium only
    gpu: gpu(),
    screen: `${screen.width}×${screen.height}`,
    viewport: `${innerWidth}×${innerHeight}`,
    dpr: devicePixelRatio || 1,
    network: conn ? (conn.effectiveType || conn.type || null) : null,
    downlink: conn?.downlink ?? null,
    storage: storage && storage.quota ? { used: storage.usage || 0, quota: storage.quota } : null,
    platform: navigator.platform || null,
    language: navigator.language || null,
    touch: matchMedia('(pointer:coarse)').matches,
    standalone: matchMedia('(display-mode: standalone)').matches || navigator.standalone === true,
  };
}
export const fmtBytes = b => b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(1) + ' KB'
  : b < 1073741824 ? (b / 1048576).toFixed(1) + ' MB' : (b / 1073741824).toFixed(2) + ' GB';
export function toast(msg) {
  const t = el('div', 'toast', msg); $('#toasts').append(t);
  setTimeout(() => t.remove(), 4200);
}
export function sound(kind = 'pop') {
  if (localStorage.getItem('zos-sound') === 'off') return;
  try {
    const ctx = sound._c ||= new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator(), g = ctx.createGain(), now = ctx.currentTime;
    const f = { pop: [520, 760], open: [440, 880], close: [700, 380], alarm: [880, 880], err: [220, 180] }[kind] || [520, 760];
    o.frequency.setValueAtTime(f[0], now); o.frequency.exponentialRampToValueAtTime(f[1], now + .14);
    g.gain.setValueAtTime(.12, now); g.gain.exponentialRampToValueAtTime(.001, now + .18);
    o.connect(g).connect(ctx.destination); o.start(now); o.stop(now + .2);
  } catch {}
}
