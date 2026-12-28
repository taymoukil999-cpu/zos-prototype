// Virtual file system on IndexedDB. Node: {id,parent,name,type:'folder'|'file',content,mime,modified}
const DB = 'zos-prototype-fs', STORE = 'nodes';
let dbp = null;
function db() {
  if (!dbp) dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  return dbp;
}
function tx(mode, fn) {
  return db().then(d => new Promise((res, rej) => {
    const t = d.transaction(STORE, mode), s = t.objectStore(STORE);
    const out = fn(s);
    t.oncomplete = () => res(out && out._v); t.onerror = () => rej(t.error);
  }));
}
const req = r => { const o = {}; r.onsuccess = () => { o._v = r.result; }; return o; };
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export async function allNodes() { return (await tx('readonly', s => req(s.getAll()))) || []; }
export async function putNode(n) { n.modified = Date.now(); await tx('readwrite', s => s.put(n)); return n; }
export async function deleteNode(id) {
  const nodes = await allNodes(), kill = new Set([id]);
  let grew = true;
  while (grew) { grew = false; for (const n of nodes) if (kill.has(n.parent) && !kill.has(n.id)) { kill.add(n.id); grew = true; } }
  await tx('readwrite', s => { for (const k of kill) s.delete(k); });
}
export async function children(parent) {
  return (await allNodes()).filter(n => n.parent === parent)
    .sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'folder' ? -1 : 1));
}
export async function findByPath(path) {
  const parts = path.split('/').filter(Boolean);
  let cur = 'root', node = { id: 'root', name: '/', type: 'folder' };
  for (const p of parts) {
    node = (await children(cur)).find(n => n.name === p);
    if (!node) return null; cur = node.id;
  }
  return node;
}
export async function seedFS() {
  if ((await allNodes()).length) return;
  const mk = (parent, name, type, content = '', mime = 'text/plain') =>
    putNode({ id: uid(), parent, name, type, content, mime, modified: Date.now() });
  const docs = await mk('root', 'Documents', 'folder');
  await mk(docs.id, 'Welcome.txt', 'file',
    'Welcome to ZOS prototype 0.0.2.13\n\nYour files live in this browser (IndexedDB) and survive reloads.\nTry the Terminal: help, ls, sysinfo, open hub');
  await mk(docs.id, 'Ideas.txt', 'file', 'ZOS ideas:\n- ');
  await mk('root', 'Pictures', 'folder');
  await mk('root', 'Downloads', 'folder');
}
export function downloadNode(n) {
  const a = document.createElement('a');
  a.href = typeof n.content === 'string' && n.content.startsWith('data:')
    ? n.content
    : URL.createObjectURL(new Blob([n.content || ''], { type: n.mime || 'text/plain' }));
  a.download = n.name; a.click();
  setTimeout(() => { if (a.href.startsWith('blob:')) URL.revokeObjectURL(a.href); }, 4000);
}
export const fmtSize = n => {
  const b = (n.content || '').length;
  return b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(1) + ' KB' : (b / 1048576).toFixed(1) + ' MB';
};
