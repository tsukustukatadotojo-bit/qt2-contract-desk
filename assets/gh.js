/* GitHub Pages build: password gate (AES-GCM encrypted data), Google Sheet shared store, Drive uploads. */
{
const CFG = window.QT2_CONFIG || {};
const te = new TextEncoder(), td = new TextDecoder();
const LS = {get(k){ try{ return localStorage.getItem('qt2gh:' + k) || sessionStorage.getItem('qt2gh:' + k); }catch(e){ return null; } },
  set(k, v, keep){ try{ (keep ? localStorage : sessionStorage).setItem('qt2gh:' + k, v); }catch(e){} },
  clear(){ try{ ['key','token'].forEach(k => { localStorage.removeItem('qt2gh:' + k); sessionStorage.removeItem('qt2gh:' + k); }); }catch(e){} }};
const b64e = buf => { const u = new Uint8Array(buf); let s = ''; for(let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const b64d = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
let KEY = null, TOKEN = null, META = null;
async function decryptBuf(buf){
  const u = new Uint8Array(buf);
  const plain = await crypto.subtle.decrypt({name:'AES-GCM', iv:u.slice(0, 12)}, KEY, u.slice(12));
  return plain;
}
async function gunzip(buf){
  const ds = new DecompressionStream('gzip');
  const stream = new Blob([buf]).stream().pipeThrough(ds);
  return await new Response(stream).text();
}
window.QT2_FETCH = async name => {
  const r = await fetch('data/' + name.replace(/\.json$/, '') + '.bin', {cache:'no-cache'});
  if(!r.ok) throw new Error(name);
  return JSON.parse(await gunzip(await decryptBuf(await r.arrayBuffer())));
};
window.QT2_NOAI = true;
async function tryKey(rawB64){
  KEY = await crypto.subtle.importKey('raw', b64d(rawB64), {name:'AES-GCM'}, false, ['decrypt']);
  const ok = td.decode(await decryptBuf(b64d(META.check)));
  if(ok !== 'QT2-OK') throw new Error('bad');
}
async function fromPassword(pw){
  const base = await crypto.subtle.importKey('raw', te.encode(pw), 'PBKDF2', false, ['deriveKey']);
  const k = await crypto.subtle.deriveKey({name:'PBKDF2', salt:b64d(META.salt), iterations:META.iter, hash:'SHA-256'}, base, {name:'AES-GCM', length:256}, true, ['decrypt']);
  const raw = b64e(await crypto.subtle.exportKey('raw', k));
  await tryKey(raw);
  try{ TOKEN = (await window.QT2_FETCH('cfg')).sheetToken; }catch(e){ TOKEN = hex(await crypto.subtle.digest('SHA-256', te.encode('qt2-sheet:' + pw))); }
  return raw;
}
function gate(){
  return new Promise(resolve => {
    const d = document.createElement('div'); d.className = 'gate';
    d.innerHTML = `<form class="gbox"><div class="gmark">QT2</div><h1>QT2 Contract Desk</h1><p>HĐ EPC 10/2026/QT2-EVNPMB2-PC-LILAMA · Phòng Kế hoạch – Hợp đồng</p>
      <label class="fl"><span>Mật khẩu của phòng</span><input class="f" type="password" id="gpw" autocomplete="current-password" required autofocus></label>
      <label class="row" style="gap:6px;font-size:14px"><input type="checkbox" id="gkeep" checked> Ghi nhớ trên máy này</label>
      <button class="btn pri" type="submit" id="gok" style="justify-content:center;min-height:44px">Mở</button><p class="gerr" id="gerr" role="alert"></p>
      <p class="note">Toàn bộ dữ liệu hợp đồng được mã hóa; chỉ người có mật khẩu mới đọc được. Không chia sẻ mật khẩu ra ngoài phòng.</p></form>`;
    document.body.appendChild(d);
    d.querySelector('form').addEventListener('submit', async e => {
      e.preventDefault(); const b = d.querySelector('#gok'); b.disabled = true; b.textContent = 'Đang mở khóa…'; d.querySelector('#gerr').textContent = '';
      try{ const raw = await fromPassword(d.querySelector('#gpw').value); const keep = d.querySelector('#gkeep').checked; LS.set('key', raw, keep); LS.set('token', TOKEN, keep); d.remove(); resolve(); }
      catch(err){ b.disabled = false; b.textContent = 'Mở'; d.querySelector('#gerr').textContent = 'Sai mật khẩu.'; }
    });
  });
}
/* ---------- Google Sheet store with the same API the app uses ---------- */
function sheetDb(url){
  const cache = new Map(); const subs = new Set(); let loaded = null, last = 0, seeded = false;
  const snapDoc = (path) => { const v = cache.get(path); return {id:path.split('/').pop(), exists:v !== undefined, data:() => v, metadata:{fromCache:false, hasPendingWrites:false}}; };
  const colDocs = c => { const n = c.split('/').length + 1; const out = []; cache.forEach((v, p) => { if(p.startsWith(c + '/') && p.split('/').length === n) out.push(snapDoc(p)); }); out.sort((a, b) => a.id.localeCompare(b.id)); return out; };
  const notify = () => subs.forEach(s => { try{ s(); }catch(e){ console.error(e); } });
  const err = (code, message) => ({code, message});
  async function load(){
    const r = await fetch(url + (url.includes('?') ? '&' : '?') + 'action=list&token=' + encodeURIComponent(TOKEN), {cache:'no-store'});
    const j = await r.json();
    if(!j.ok) throw err(j.error === 'token' ? 'revoked' : 'unavailable', j.error === 'token' ? 'Mật khẩu không khớp với Google Sheet (TOKEN trong Apps Script).' : (j.error || 'Lỗi Google Sheet'));
    window.QT2_SCRIPT_V = j.v || 1;
    cache.clear(); (j.docs || []).forEach(d => cache.set(d.path, d.data)); last = Date.now(); notify();
    if(!seeded){ seeded = true;
      if(!cache.has('config/seeded') && ![...cache.keys()].some(k => k.startsWith('contracts/'))){
        try{ const seed = await window.QT2_FETCH('seed.json'); const ops = Object.entries(seed).map(([path, data]) => ({op:'set', path, data})); ops.push({op:'set', path:'config/seeded', data:{at:new Date().toISOString()}}); await write(ops); }catch(e){ console.warn('seed', e); }
      }
    }
  }
  const ensure = () => loaded || (loaded = load());
  async function post(body){
    let r;
    try{ r = await fetch(url, {method:'POST', body:JSON.stringify({token:TOKEN, ...body}), headers:{'Content-Type':'text/plain;charset=utf-8'}, redirect:'follow'}); }catch(e){ throw err('unavailable', 'Không kết nối được Google Sheet'); }
    const j = await r.json().catch(() => ({ok:false, error:'Phản hồi không hợp lệ'}));
    if(!j.ok) throw err(j.error === 'token' ? 'invalid_argument' : 'unavailable', j.error || 'Lỗi ghi');
    return j;
  }
  let timer = null; const later = () => { clearTimeout(timer); timer = setTimeout(() => load().catch(() => {}), 1500); };
  async function write(ops){
    const backup = new Map(cache);
    ops.forEach(o => { if(o.op === 'delete') cache.delete(o.path); else cache.set(o.path, JSON.parse(JSON.stringify(o.data))); });
    notify();
    try{ await post({ops}); later(); }catch(e){ cache.clear(); backup.forEach((v, k) => cache.set(k, v)); notify(); throw e; }
  }
  setInterval(() => { if(!document.hidden && Date.now() - last > 25000) load().catch(() => {}); }, 5000);
  document.addEventListener('visibilitychange', () => { if(!document.hidden && Date.now() - last > 10000) load().catch(() => {}); });
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  const docRef = path => ({id:path.split('/').pop(), path,
    get: async () => { await ensure(); return snapDoc(path); },
    set: data => write([{op:'set', path, data}]),
    update: async data => { await ensure(); const cur = cache.get(path); if(cur === undefined) throw err('invalid_argument', 'Tài liệu không tồn tại'); return write([{op:'set', path, data:{...cur, ...data}}]); },
    delete: () => write([{op:'delete', path}]),
    onSnapshot(next, onErr){ const f = () => next(snapDoc(path)); subs.add(f); ensure().then(f, e => onErr && onErr(e)); return () => subs.delete(f); },
    collection: sub => colRef(path + '/' + sub)});
  const colRef = (c, filters = []) => ({path:c,
    doc: id => docRef(c + '/' + (id || uid())),
    add: async data => { const r = docRef(c + '/' + uid()); await r.set(data); return r; },
    where: (f, op, v) => colRef(c, filters.concat([[f, op, v]])), orderBy(){ return this; }, limit(){ return this; },
    get: async () => { await ensure(); const d = colDocs(c).filter(x => filters.every(([f, op, v]) => op === '==' ? x.data()[f] === v : true)); return {docs:d, size:d.length, empty:!d.length, metadata:{fromCache:false}}; },
    onSnapshot(next, onErr){ const f = () => { const d = colDocs(c); next({docs:d, size:d.length, empty:!d.length, docChanges:() => [], metadata:{fromCache:false, hasPendingWrites:false}}); }; subs.add(f); ensure().then(f, e => onErr && onErr(e)); return () => subs.delete(f); }});
  const db = {doc:docRef, collection:c => colRef(c), setMany:ops => write(ops.map(o => ({op:'set', path:o.path, data:o.data}))), batch:ops => write(ops.map(o => o.op === 'delete' ? {op:'delete', path:o.path} : {op:'set', path:o.path, data:o.data}))};
  const assets = {
    upload: async blob => { if(window.QT2_LIB && window.QT2_LIB.ok){ const r = await window.QT2_LIB.upload(blob, '', 'Kho tài liệu'); return {id:r.id, url:r.url, sizeBytes:blob.size, contentType:blob.type}; } if(blob.size > 15e6) throw err('invalid_argument', 'Tệp > 15 MB'); const b64 = await new Promise((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(',')[1]); fr.onerror = no; fr.readAsDataURL(blob); });
      const j = await post({action:'upload', name:blob.name || 'tai-lieu.txt', mime:blob.type || 'application/octet-stream', b64}); return {id:j.id, url:j.url, sizeBytes:blob.size, contentType:blob.type}; },
    delete: id => post({action:'deleteFile', id}), list: async () => ({assets:[], usage:{}})};
  /* ---------- Drive library: unlimited size via resumable chunks (8 MB each) ---------- */
  const CH = 8 * 1024 * 1024;
  const toB64 = blob => new Promise((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(',')[1] || ''); fr.onerror = () => no(fr.error); fr.readAsDataURL(blob); });
  const retry = async (fn, n = 3) => { for(let i = 0; ; i++){ try{ return await fn(); }catch(e){ if(i >= n - 1) throw e; await new Promise(r => setTimeout(r, 1500 * (i + 1))); } } };
  const lib = {
    get ok(){ return (window.QT2_SCRIPT_V || 1) >= 2; },
    ls: id => post({action:'ls', id:id || ''}),
    mkdir: (parentId, path) => post({action:'mkdirs', parentId:parentId || '', path}),
    trash: id => post({action:'trash', id}),
    search: q => post({action:'search', q}),
    quota: () => (window.QT2_SCRIPT_V || 1) >= 3 ? post({action:'quota'}) : Promise.resolve(null),
    get canStream(){ return (window.QT2_SCRIPT_V || 1) >= 4; },
    meta: id => post({action:'fileMeta', id}),
    async download(id, size, onProg){
      const CHD = 6 * 1024 * 1024, parts = [], n = Math.max(1, Math.ceil(size / CHD)); let got = 0, next = 0;
      const one = async () => { while(next < n){ const i = next++; const r = await retry(() => post({action:'fileChunk', id, start:i * CHD, len:CHD})); const bin = atob(r.b64); const u = new Uint8Array(bin.length); for(let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k); parts[i] = u; got += u.length; onProg && onProg(Math.min(1, got / (size || got))); } };
      await Promise.all([one(), one(), one()]);
      return new Blob(parts);
    },
    ocr: f => post({action:'ocr', fileId:f.id, name:f.name, path:f.path || '', url:f.url || ''}),
    readText: (fileId, from, len) => post({action:'readText', fileId, from, len}),
    saveText: (f, text) => retry(() => post({action:'saveText', fileId:f.id, name:f.name, path:f.path || '', url:f.url || '', text})),
    async upload(file, parentId, relDir, onProg){
      const mime = file.type || 'application/octet-stream', name = file.name;
      if(file.size <= 3 * 1024 * 1024){
        const j = await retry(async () => post({action:'upload', parentId:parentId || '', path:relDir || '', name, mime, b64:await toB64(file)}));
        onProg && onProg(1); return {id:j.id, url:j.url, folderId:j.folderId};
      }
      const init = await retry(() => post({action:'initUpload', parentId:parentId || '', path:relDir || '', name, mime, size:file.size}));
      let start = 0, res = null;
      while(start < file.size){
        const part = file.slice(start, Math.min(start + CH, file.size));
        res = await retry(async () => post({action:'chunk', session:init.session, start, total:file.size, b64:await toB64(part)}));
        start += part.size; onProg && onProg(start / file.size);
      }
      return {id:res.id, url:res.url, folderId:init.folderId};
    }};
  window.QT2_LIB = lib;
  return {db, assets};
}
window.QT2_READY = (async () => {
  try{ META = await (await fetch('data/meta.json', {cache:'no-cache'})).json(); }catch(e){ document.body.innerHTML = '<p style="padding:40px">Không tải được dữ liệu trang.</p>'; throw e; }
  const raw = LS.get('key'); TOKEN = LS.get('token');
  let ok = false;
  if(raw && TOKEN){ try{ await tryKey(raw); ok = true; }catch(e){ LS.clear(); } }
  if(!ok) await gate();
  const url = CFG.sheetUrl || '';
  const store = url ? sheetDb(url) : null;
  window.claude = {use: async n => n === 'db' ? (store && store.db) : n === 'assets' ? (store && store.assets) : null};
  window.QT2_LOGOUT = () => { LS.clear(); location.reload(); };
  const addBtn = () => { const g = document.getElementById('gear'); if(!g) return setTimeout(addBtn, 300); const b = document.createElement('button'); b.className = 'ib'; b.title = 'Khóa trang (đăng xuất trên máy này)'; b.setAttribute('aria-label', 'Khóa trang'); b.textContent = '🔒'; b.onclick = window.QT2_LOGOUT; g.after(b); };
  addBtn();
})();
}
