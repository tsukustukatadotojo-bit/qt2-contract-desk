/* QT2 Contract Desk – shared core: utils, data store (db), task & alert engine, router */
{
const App = window.App = {views:{}, store:{}, subs:{}, data:{}, listeners:new Set()};
const $ = (s, r=document) => r.querySelector(s);
App.$ = $; App.$$ = (s, r=document) => [...r.querySelectorAll(s)];

/* ---------- utils ---------- */
const ESC = {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
App.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ESC[c]);
const pad = n => String(n).padStart(2,'0');
App.iso = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
App.today = () => App.iso(new Date());
App.parse = s => { if(!s) return null; const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); return m ? new Date(+m[1], +m[2]-1, +m[3]) : null; };
App.addDays = (s, n) => { const d = App.parse(s); if(!d) return null; d.setDate(d.getDate()+n); return App.iso(d); };
App.addMonths = (s, n) => { const d = App.parse(s); if(!d) return null; const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth()+n); const last = new Date(d.getFullYear(), d.getMonth()+1, 0).getDate(); d.setDate(Math.min(day, last)); return App.iso(d); };
App.diff = (a, b) => { const x = App.parse(a), y = App.parse(b); return (x && y) ? Math.round((y - x) / 864e5) : null; };
App.fmt = s => { const d = App.parse(s); return d ? `${pad(d.getDate())}/${pad(d.getMonth()+1)}/${d.getFullYear()}` : '—'; };
App.num = (v, dec=0) => { const n = typeof v === 'number' ? v : parseFloat(String(v).replace(/,/g,'')); return isFinite(n) ? n.toLocaleString('vi-VN', {maximumFractionDigits:dec, minimumFractionDigits:0}) : (v || '—'); };
App.rel = s => { const n = App.diff(App.today(), s); if(n === null) return ''; if(n === 0) return 'hôm nay'; return n > 0 ? `còn ${n} ngày` : `quá ${-n} ngày`; };
App.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,8);
App.ls = {get(k, d){ try{ const v = localStorage.getItem('qt2:'+k); return v === null ? d : JSON.parse(v); }catch(e){ return d; } }, set(k, v){ try{ localStorage.setItem('qt2:'+k, JSON.stringify(v)); }catch(e){} }};
const jcache = {};
App.json = name => jcache[name] || (jcache[name] = window.QT2_FETCH ? window.QT2_FETCH(name) : fetch('data/' + name).then(r => { if(!r.ok) throw new Error(name); return r.json(); }));
const scache = {};
App.script = src => scache[src] || (scache[src] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error(src)); document.body.appendChild(s); }));
App.toast = (msg, ms=2600) => { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), ms); };
App.modal = ({title, body, foot='', wide=false, onMount}) => {
  const s = document.createElement('div'); s.className = 'scrim';
  s.innerHTML = `<div class="modal" role="dialog" aria-modal="true" style="${wide ? 'max-width:1100px' : ''}"><header><h2></h2><button class="btn ghost" data-x aria-label="Đóng">✕</button></header><div class="mb">${body}</div>${foot ? `<footer>${foot}</footer>` : ''}</div>`;
  $('h2', s).textContent = title;
  const close = () => { s.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = e => { if(e.key === 'Escape') close(); };
  s.addEventListener('click', e => { if(e.target === s || e.target.closest('[data-x]')) close(); });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(s);
  const api = {el:s, close};
  onMount && onMount(api);
  return api;
};
App.confirm = (msg, ok='Đồng ý') => new Promise(res => {
  const m = App.modal({title:'Xác nhận', body:`<p></p>`, foot:`<button class="btn" data-x>Hủy</button><button class="btn pri" data-ok>${App.esc(ok)}</button>`});
  $('p', m.el).textContent = msg;
  $('[data-ok]', m.el).onclick = () => { m.close(); res(true); };
  m.el.addEventListener('click', e => { if(e.target.closest('[data-x]')) res(false); });
});
App.formData = el => { const o = {}; App.$$('[name]', el).forEach(i => { o[i.name] = i.type === 'checkbox' ? i.checked : i.value.trim(); }); return o; };
App.strip = o => { const r = {...(o || {})}; ['id','updatedAt','by','createdAt'].forEach(k => delete r[k]); Object.keys(r).forEach(k => r[k] === undefined && delete r[k]); return r; };
App.idle = () => { if(document.querySelector('.scrim')) return false; const a = document.activeElement; return !(a && (a.tagName === 'TEXTAREA' || a.tagName === 'SELECT' || (a.tagName === 'INPUT' && a.type !== 'checkbox'))); };
App.onChange = fn => { App.listeners.add(fn); return () => App.listeners.delete(fn); };
const emit = () => { App.listeners.forEach(f => { try{ f(); }catch(e){ console.error(e); } }); updateBadges(); };

/* ---------- data store ---------- */
const COLS = ['hsnl','contracts','claims','taskstate','tasks','checks','pkgstate','decisions','techpoints','docs','negosum','rfq','letters','oblstate'];
App.COLS = COLS;
App.cfg = {};
App.list = name => App.store[name] || [];
App.byId = (name, id) => App.list(name).find(x => x.id === id);
App.dbState = 'loading';
async function initDb(){
  const timer = setTimeout(() => { if(App.dbState === 'loading'){ App.dbState = 'slow'; emit(); } }, 10000);
  try{
    App.db = await claude.use('db');
    App.user = await claude.use('user');
  }catch(e){ App.db = null; }
  if(!App.db){ App.dbState = 'off'; clearTimeout(timer); emit(); return; }
  try{ App.me = App.user ? await App.user.me() : null; App.canWrite = App.user ? await App.user.can('data.write') : null; }catch(e){}
  let pending = COLS.length + 1;
  const done = () => { if(--pending <= 0){ App.dbState = 'ok'; clearTimeout(timer); importSeed2().then(() => { if(App.autoload) setTimeout(App.autoload, 1500); }); } emit(); };
  COLS.forEach(name => {
    let first = true;
    App.subs[name] = App.db.collection(name).onSnapshot(snap => {
      App.store[name] = snap.docs.map(d => ({id:d.id, ...d.data()}));
      if(first && !snap.metadata.fromCache){ first = false; done(); } else emit();
    }, err => { console.warn(name, err); if(first){ first = false; done(); } });
  });
  let firstCfg = true;
  App.subs.cfg = App.db.doc('config/main').onSnapshot(s => { App.cfg = s.exists ? s.data() : {}; if(firstCfg){ firstCfg = false; done(); } else emit(); }, () => { if(firstCfg){ firstCfg = false; done(); } });
}
/* one-time import of the department's Excel trackers (data/seed2.json); never overwrites existing records */
let seedBusy = false;
async function importSeed2(){
  if(seedBusy || !App.db) return;
  let seed; try{ seed = await App.json('seed2.json'); }catch(e){ return; }
  const flag = seed.__flag; if(!flag || App.cfg.seed2 === flag || App.canWrite === false) return;
  seedBusy = true;
  const ops = Object.entries(seed).filter(([p]) => p !== '__flag' && p.includes('/')).filter(([p]) => { const [c, id] = p.split('/'); return !App.byId(c, id); })
    .map(([path, data]) => ({path, data:{...data, updatedAt:new Date().toISOString(), by:null}}));
  try{
    if(App.db.setMany) await App.db.setMany(ops);
    else for(const o of ops) await App.db.doc(o.path).set(o.data);
    await App.setCfg({seed2:flag});
    if(ops.length) App.toast(`Đã nhập ${ops.length} dòng từ các file Excel theo dõi (HSNL, hợp đồng NTP, bảo lãnh, thanh toán, thư mời chào giá, thư đến–đi).`, 5000);
  }catch(e){ console.warn('seed2', e); }
  seedBusy = false;
}
const stamp = d => ({...d, updatedAt:new Date().toISOString(), by:(App.me && App.me.id) || null});
App.save = async (col, id, data) => {
  if(!App.db) throw new Error('Chưa kết nối kho dữ liệu');
  try{
    if(id){ await App.db.doc(`${col}/${id}`).set(stamp(data)); return id; }
    const ref = await App.db.collection(col).add(stamp({...data, createdAt:new Date().toISOString()}));
    return ref.id;
  }catch(e){ handleErr(e); throw e; }
};
App.patch = async (col, id, data) => { try{ await App.db.doc(`${col}/${id}`).update(stamp(data)); }catch(e){ handleErr(e); throw e; } };
App.del = async (col, id) => { try{ await App.db.doc(`${col}/${id}`).delete(); }catch(e){ handleErr(e); throw e; } };
function handleErr(e){
  const c = e && e.code;
  if(c === 'invalid_argument') App.toast('Không lưu được: bạn chưa có quyền ghi (cần quyền Contributor trở lên) hoặc dữ liệu quá lớn.', 4200);
  else if(c === 'quota_exceeded') App.toast('Kho dữ liệu đã đầy – hãy xóa bớt tài liệu cũ.', 4200);
  else if(c === 'resource_exhausted') App.toast('Thao tác quá nhanh – thử lại sau ít giây.');
  else App.toast('Lỗi lưu dữ liệu: ' + ((e && e.message) || c || 'không rõ'));
}
App.setCfg = async patch => { const next = {...App.cfg, ...patch}; await App.db.doc('config/main').set(stamp(next)); };
App.done = key => { const s = App.byId('taskstate', key); return !!(s && s.done); };
App.toggleDone = async (key, val) => { await App.save('taskstate', key.replace(/[^A-Za-z0-9_\-.~:@+]/g,'_'), {done:val, doneDate:val ? App.today() : null}); };
App.stateKey = k => k.replace(/[^A-Za-z0-9_\-.~:@+]/g,'_');

/* ---------- base dates ---------- */
App.base = () => {
  const f = (App.data.plan && App.data.plan.fixed) || {};
  const c = App.cfg || {};
  const ob = (App.data.obl && App.data.obl.bases) || {};
  return {SIGN:f.SIGN, CD:f.CD, PT1:f.PT1, COD1:f.COD1, COD2:f.COD2, ED:c.ed || null, KOM:c.kom || null,
          CONSTR:c.constr || f.CD, COMM:c.comm || App.addMonths(f.FIRE1, -6), SHIP1:c.ship1 || f.SHIP1,
          LOA:ob.LOA || null, SITE:ob.SITE || null, TOC1:f.COD1, TOC2:f.COD2, DLP1:f.COD1 ? App.addMonths(f.COD1, 24) : null, DLP2:f.COD2 ? App.addMonths(f.COD2, 24) : null};
};

/* ---------- task engine ---------- */
function recurOcc(rule, today, startIso){
  // returns {due, period} of the current occurrence to act on
  const t = App.parse(today);
  if(rule.recur === 'monthly'){
    let d = new Date(t.getFullYear(), t.getMonth(), rule.day || 7);
    const prevKey = `${d.getFullYear()}-${pad(d.getMonth()+1)}`;
    return {due:App.iso(d), period:prevKey};
  }
  if(rule.recur === 'weekly' || rule.recur === 'biweekly'){
    const d = new Date(t); const dow = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dow + 4); // Friday
    const onejan = new Date(d.getFullYear(), 0, 1); const wk = Math.ceil(((d - onejan) / 864e5 + onejan.getDay() + 1) / 7);
    return {due:App.iso(d), period:`${d.getFullYear()}-W${wk}`};
  }
  if(rule.recur === 'quarterly'){
    const q = Math.floor(t.getMonth() / 3); const d = new Date(t.getFullYear(), q * 3 + 2, 25);
    return {due:App.iso(d), period:`${t.getFullYear()}-Q${q+1}`};
  }
  return null;
}
function parseTiming(s, B){
  s = (s || '').trim();
  let m = /^(?:Within\s+)?(\d+)\s*months?\s*(ED|CD)/i.exec(s);
  if(m){ const base = B[m[2].toUpperCase()]; return {due: base ? App.addMonths(base, +m[1]) : null, need: base ? null : m[2].toUpperCase()}; }
  if(/^KOM/i.test(s)) return {due:B.KOM, need:B.KOM ? null : 'KOM'};
  m = /(\d+)\s*months?\s*before\s*(?:of\s*)?(acceptance|start of commissioning)/i.exec(s);
  if(m){ const base = /accept/i.test(m[2]) ? B.PT1 : B.COMM; return {due:App.addMonths(base, -m[1])}; }
  if(/weekly|monthly|quarterly/i.test(s)) return {recurInfo:true};
  return {event:true};
}
App.tasks = () => {
  const P = App.data.plan, C = App.data.contract; if(!P) return [];
  const B = App.base(), today = App.today(), out = [];
  for(const r of P.rules){
    if(r.recur){
      const o = recurOcc(r, today, B.ED || B.SIGN); if(!o) continue;
      const key = `${r.id}@${o.period}`;
      out.push({...r, src:'rule', key, due:o.due, done:App.done(App.stateKey(key)), recurLabel:{monthly:'Hằng tháng',weekly:'Hằng tuần',biweekly:'2 tuần/lần',quarterly:'Hằng quý'}[r.recur]});
      continue;
    }
    let due = r.date || null, need = null;
    if(!due && r.base){ const b = B[r.base]; if(b){ due = r.months ? App.addMonths(b, r.months) : App.addDays(b, r.days || 0); } else need = r.base; }
    out.push({...r, src:'rule', key:r.id, due, need, done:App.done(r.id)});
  }
  if(C){
    C.submittals.forEach((s, i) => {
      if(!s.copies) return;
      const t = parseTiming(s.timing, B);
      if(t.recurInfo) return;
      const key = 'pl4-' + i;
      out.push({id:key, key, src:'pl4', cat:'Hồ sơ PL4', title:s.name, due:t.due || null, need:t.need || null, event:!!t.event, timing:s.timing, purpose:s.purpose, copies:s.copies,
        ref:'PL4', how:`${s.copies} – mục đích ${s.purpose || '—'} (${({A:'phê duyệt',I:'thông tin',R:'lưu hồ sơ'})[s.purpose] || ''})`, done:App.done(key)});
    });
  }
  (App.data.obl ? App.data.obl.items : []).forEach(o => {
    if(o.dup || o.base === 'STAND') return;
    const party = App.oblParty(o);
    if(o.recur){
      if(!['monthly','weekly','quarterly'].includes(o.recur)) return;
      const r = recurOcc(o, today); if(!r) return; const key = `obl-${o.id}@${r.period}`;
      out.push({id:o.id, key, src:'obl', cat:o.cat, title:o.title, ref:o.ref, note:o.note, how:o.when, party, recur:o.recur, due:r.due, done:App.done(App.stateKey(key)), recurLabel:{monthly:'Hằng tháng',weekly:'Hằng tuần',quarterly:'Hằng quý'}[o.recur]});
      return;
    }
    if(!o.base) return;
    const due = App.oblDue(o, B), key = 'obl-' + o.id;
    out.push({id:key, key, src:'obl', cat:o.cat, title:o.title, ref:o.ref, note:o.note, how:o.when, party, due, need:due ? null : o.base, done:App.done(key)});
  });
  App.list('tasks').forEach(t => out.push({...t, key:'u-'+t.id, src:'user', done:!!t.done}));
  return out;
};
App.xlsxSrc = () => window.QT2_CONFIG ? 'assets/vendor/xlsx.full.min.js' : 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
App.oblDue = (o, B) => { B = B || App.base(); const b = B[o.base]; if(!b) return null; return o.unit === 'm' ? App.addMonths(b, o.off || 0) : App.addDays(b, o.off || 0); };
App.oblParty = o => { const s = App.byId('oblstate', o.id); return (s && s.party) || o.party; };
App.status = (due, done, win) => {
  if(done) return 'done'; if(!due) return 'na';
  const n = App.diff(App.today(), due); win = win ?? (App.cfg.window || 14);
  return n < 0 ? 'over' : n <= win ? 'soon' : 'later';
};

/* ---------- alert engine ---------- */
App.reviewDays = () => +(App.cfg.reviewDays || 21);
App.hsnlDue = h => h.sentDate ? App.addDays(h.sentDate, App.reviewDays()) : null;
let supCache = null, supSrc = null;
App.hsnlSuperseded = h => {
  const L = App.list('hsnl');
  if(supSrc !== L){ supSrc = L; supCache = new Map(); const key = x => ((x.abbr || x.ntp || '') + '|' + (x.scope || '')).toLowerCase().replace(/\s+/g, ' ').trim();
    L.forEach(x => { if(x.prevId) supCache.set(x.prevId, x.round || 2); const k = key(x); L.forEach(y => { if(y !== x && key(y) === k && (y.round || 1) > (x.round || 1)) supCache.set(x.id, Math.max(supCache.get(x.id) || 0, y.round || 1)); }); }); }
  return supCache.get(h.id) || 0;
};
App.hsnlState = h => {
  const res = h.result || 'Chờ CĐT phản hồi';
  if(res === 'Rút hồ sơ') return {k:'closed', label:'Đã rút hồ sơ'};
  const sup = App.hsnlSuperseded(h);
  if(sup && res !== 'Đã chấp thuận') return {k:'closed', label:`${res} → đã trình lại (lần ${sup})`};
  if(/^(Approved|Chấp thuận)$/i.test(res) || res === 'Đã chấp thuận') return {k:'ok', label:'Đã chấp thuận'};
  if(res === 'Từ chối') return {k:'rej', label:'Bị từ chối', due:null};
  if(res === 'Chấp thuận có ý kiến' || res === 'Trả lại để sửa') return {k:'resub', label:res, due:h.replyDate ? App.addDays(h.replyDate, 21) : null};
  if(!h.sentDate) return {k:'draft', label:'Chưa trình'};
  return {k:'wait', label:'Chờ CĐT phản hồi', due:App.hsnlDue(h)};
};
App.secDue = s => { // security: decide extend at expiry-28, submit amended at expiry-14 (warranty -21)
  if(!s.expiry || s.status === 'Đã giải tỏa' || s.status === 'Đã trả') return null;
  const lead = /bảo hành|BLBH/i.test(s.type || '') ? 21 : 14;
  return {decide:App.addDays(s.expiry, -28), submit:App.addDays(s.expiry, -lead), expiry:s.expiry, lead};
};
App.alerts = () => {
  const A = [], today = App.today(), win = +(App.cfg.window || 14);
  const push = (lvl, title, due, view, ref, sub) => A.push({lvl, title, due, view, ref, sub});
  App.tasks().forEach(t => {
    if(t.done || !t.due) return;
    const st = App.status(t.due, false, win);
    if(st === 'over' || st === 'soon'){ push(st, t.title, t.due, 'ke-hoach', t.ref, t.cat); A[A.length - 1].party = t.party; }
  });
  App.list('hsnl').forEach(h => {
    const s = App.hsnlState(h);
    if(s.k === 'wait' && s.due){ const st = App.status(s.due, false, 5); if(st === 'over') push('over', `CĐT quá ${App.reviewDays()} ngày chưa phản hồi HSNL: ${h.ntp}`, s.due, 'hsnl', 'PCC 5.10.2 / 4.4', 'HSNL'); else if(st === 'soon') push('soon', `Sắp hết hạn CĐT phản hồi HSNL: ${h.ntp}`, s.due, 'hsnl', 'PCC 5.10.2', 'HSNL'); }
    if(s.k === 'resub' && s.due){ const st = App.status(s.due, false, 7); if(st === 'over' || st === 'soon') push(st, `Nộp lại HSNL đã sửa: ${h.ntp}`, s.due, 'hsnl', 'PCC 5.10.2 (21 ngày)', 'HSNL'); }
  });
  App.list('rfq').forEach(r => {
    if(!r.deadline || /hoàn thành|hủy/i.test(r.status || '') || r.nReceived) return;
    const st = App.status(r.deadline, false, 5); if(st === 'over' || st === 'soon') push(st, `Hạn nộp chào giá ${r.no || ''}: ${r.name}`, r.deadline, 'so-theo-doi', 'Sổ TMCG', 'Mua sắm');
  });
  App.list('contracts').forEach(c => {
    const cv = App.isEpc && App.isEpc(c) ? 'evn/thanh-toan/hop-dong' : 'ntp/hop-dong/chi-tiet', cvp = App.isEpc && App.isEpc(c) ? 'evn/thanh-toan/hop-dong' : 'ntp/thanh-toan';
    (c.securities || []).forEach(s => {
      if(s.status === 'Chưa phát hành'){ if(s.dueSubmit){ const st = App.status(s.dueSubmit, false, win); if(st !== 'later') push(st, `Phải nộp ${s.type} – ${c.no || c.name}`, s.dueSubmit, cv, s.ref || '', 'Bảo lãnh'); } return; }
      const d = App.secDue(s); if(!d) return;
      if(App.diff(today, d.expiry) < 0) push('over', `${s.type} đã hết hạn – ${c.no || c.name}`, d.expiry, cv, s.ref || '', 'Bảo lãnh');
      else if(App.diff(today, d.submit) <= 0) push('over', `Hạn nộp bản gia hạn ${s.type} (trước hết hạn ${d.lead} ngày) – ${c.no || c.name}`, d.submit, cv, 'PCC 4.2 / PL7 / PCC 4.24', 'Bảo lãnh');
      else if(App.diff(today, d.decide) <= 0) push('soon', `Còn ≤28 ngày đến hạn ${s.type}: quyết định gia hạn – ${c.no || c.name}`, d.decide, cv, 'PCC 4.2 / PL7', 'Bảo lãnh');
      else if(App.diff(today, d.decide) <= win) push('soon', `Sắp đến mốc 28 ngày trước hạn ${s.type} – ${c.no || c.name}`, d.decide, cv, '', 'Bảo lãnh');
    });
    (c.payments || []).forEach(p => {
      if(p.status === 'Đã thanh toán' || (App.hsttCovers && App.hsttCovers(c))) return;   // subcontract payments tracked in the HSTT workbook
      if(p.status === 'Đã nộp hồ sơ' && p.submitDate){
        const due = App.addDays(p.submitDate, +(c.payDays || 42));
        const st = App.status(due, false, 7);
        if(st === 'over') push('over', `Quá hạn thanh toán: ${p.name} – ${c.no || c.name} (tính chi phí tài chính GCC 14.8)`, due, cvp, 'PCC 14.7', 'Thanh toán');
        else if(st === 'soon') push('soon', `Sắp đến hạn CĐT thanh toán: ${p.name}`, due, cvp, 'PCC 14.7', 'Thanh toán');
      } else if(p.plan){
        const st = App.status(p.plan, false, win);
        if(st === 'over' || st === 'soon') push(st, `Nộp hồ sơ thanh toán: ${p.name} – ${c.no || c.name}`, p.plan, cvp, p.ref || '', 'Thanh toán');
      }
    });
  });
  App.list('claims').forEach(c => {
    if(c.closed || !c.aware) return;
    const nd = App.addDays(c.aware, c.kind === 'exceptional' ? 14 : 28);
    if(!c.noticeDate){ const st = App.status(nd, false, 10); if(st !== 'later') push(st === 'over' ? 'over' : 'soon', `Notice ${c.kind === 'exceptional' ? '18.2' : '20.2.1'}: ${c.title}`, nd, 'evn/khieu-nai/su-kien', c.kind === 'exceptional' ? 'GCC 18.2 (14 ngày)' : 'GCC 20.2.1 (28 ngày)', 'Claim/EOT'); }
    const fd = App.addDays(c.aware, 84);
    if(!c.fullDate){ const st = App.status(fd, false, 14); if(st !== 'later') push(st === 'over' ? 'over' : 'soon', `Hồ sơ claim chi tiết: ${c.title}`, fd, 'evn/khieu-nai/su-kien', 'GCC 20.2.4 (84 ngày)', 'Claim/EOT'); }
  });
  // procurement steps (only within window)
  if(App.pkgSchedule) App.pkgSchedule().forEach(s => { if(s.done || !s.due) return; const st = App.status(s.due, false, win); if(st !== 'later') push(st, `${s.pkg}: ${s.t}`, s.due, 'mua-sam', s.ref, 'Mua sắm'); });
  if(App.extAlerts) try{ App.extAlerts(win).forEach(a => A.push(a)); }catch(e){ console.warn('extAlerts', e); }
  A.sort((a, b) => (a.lvl === b.lvl ? 0 : a.lvl === 'over' ? -1 : 1) || (a.due || '').localeCompare(b.due || ''));
  return A;
};

/* procurement back-schedule – shared so alerts see it */
App.pkgSchedule = () => {
  const P = App.data.plan; if(!P) return [];
  const out = [];
  P.packages.forEach(pk => {
    const st = App.byId('pkgstate', pk.id) || {};
    const kind = pk.kind || 'equip', site = st.site || pk.site, lead = +(st.transit ?? (pk.fob ? 2 : 1.5)), mfg = +(st.mfgMonths ?? pk.mfg ?? 10);
    const ship = st.ship || (pk.fob || App.addMonths(site, -Math.round(lead)));
    const mfgStart = st.mfgStart || App.addMonths(ship, -mfg);
    const work = st.work || pk.install || site;
    const dates = {site, ship, mfg:mfgStart, work};
    P.steps.forEach(s => {
      if(s.onlyNormal && pk.special) return;
      if((s.kinds || ['equip']).indexOf(kind) < 0) return;
      const b = dates[s.rel]; if(!b) return;
      const due = s.months ? App.addMonths(b, s.months) : App.addDays(b, s.days || 0);
      const key = `${pk.id}-${s.k}`;
      out.push({pkgId:pk.id, pkg:pk.name, k:s.k, t:s.t, due, ref:s.ref, how:s.how, key, done:!!(st.done && st.done[s.k])});
    });
  });
  return out;
};

/* ---------- views & router ---------- */
/* legacy single-page ids → script file (still used by the EVN / PC / NTP pages, which embed these views) */
const VIEWFILES = {'tong-quan':'v-index.js','ke-hoach':'v-plan.js','mua-sam':'v-proc.js','hsnl':'v-hsnl.js','hop-dong':'v-contracts.js','phu-luc':'v-appx.js',
  'ma-tran':'v-matrix.js','thuong-thao':'v-nego.js','so-theo-doi':'v-reg.js','tra-cuu':'v-ask.js','tai-lieu':'v-docs.js','thu-vien':'v-lib.js'};
App.VIEWFILES = VIEWFILES;
App.register = (id, view) => { App.views[id] = view; };
App.ctx = {};
let cleanup = null, routeSeq = 0;
App.V = '20261217b';
App.loadView = async id => { if(!App.views[id]) await App.script('assets/' + VIEWFILES[id] + '?v=' + App.V); return App.views[id]; };
async function route(){
  const raw = decodeURIComponent((location.hash || '').slice(1)) || 'evn';
  const R = App.resolve ? App.resolve(raw) : {top:raw, view:raw, title:raw};
  if(R.redirect){ location.replace('#' + R.redirect); return; }
  App.route = R;
  if(App.renderHeader) App.renderHeader(R);
  const on = $('.nav a.on'), nv = $('.nav'); if(on && nv && nv.scrollWidth > nv.clientWidth) nv.scrollTo({left:on.offsetLeft - nv.clientWidth / 2 + on.offsetWidth / 2, behavior:'instant'});
  document.title = `${R.title} · QT2 Contract Desk`;
  const main = $('main');
  if(cleanup){ try{ cleanup(); }catch(e){} cleanup = null; }
  const tok = ++routeSeq;
  main.innerHTML = '<div class="loading">Đang tải…</div>';
  try{
    let box = document.createElement('div'); box.className = 'view';
    if(R.frame){ box = R.frame(box); }
    App.ctx = R.ctx || {};
    let r;
    if(R.custom){ main.replaceChildren(R.root || box); r = await R.custom(box); }
    else {
      const v = await App.loadView(R.view);
      if(tok !== routeSeq) return;
      /* each visit gets a fresh container, so listeners a view attaches to it disappear with it */
      main.replaceChildren(R.root || box);
      r = await v.render(box);
    }
    if(tok !== routeSeq){ if(typeof r === 'function') try{ r(); }catch(e){} return; }
    cleanup = typeof r === 'function' ? r : null;
    main.focus({preventScroll:true});
    if(!R.keepScroll) window.scrollTo(0, 0);
  }catch(e){ console.error(e); main.innerHTML = `<div class="empty">Không tải được trang này (${App.esc(e.message)}). Thử tải lại.</div>`; }
}
App.go = id => { if(location.hash === '#' + id) route(); else location.hash = id; };
App.reroute = route;
function header(){
  const h = document.createElement('div'); h.className = 'top';
  h.innerHTML = `<div class="row1"><div class="psw"><button class="pbtn" id="pbtn" aria-haspopup="menu" aria-expanded="false"><span class="pbadge" id="pbB"></span><span class="pl" id="pbT"></span><span class="car" aria-hidden="true">▾</span><span class="badge" id="pbN" hidden></span></button><div class="pmenu" id="pmenu" role="menu" hidden></div></div>
  <span class="sp"></span>
  <form class="qs" role="search"><span aria-hidden="true">⌕</span><input id="gq" placeholder="Tra cứu: điều khoản, BLTU, 4.4, phạt chậm…" autocomplete="off"></form>
  <a class="ib qsm" href="#tra-cuu" title="Tra cứu" aria-label="Tra cứu">⌕</a>
  <button class="ib" id="upl" title="Tải file lên – web tự cập nhật bảng" aria-label="Tải file lên">⬆</button>
  <button class="ib" id="bell" title="Cảnh báo" aria-label="Cảnh báo">🔔<span class="badge" id="bellN" hidden>0</span></button>
  <button class="ib" id="theme" title="Đổi giao diện sáng / tối" aria-label="Đổi giao diện sáng / tối"></button>
  <button class="ib" id="gear" title="Cài đặt ngày gốc" aria-label="Cài đặt">⚙</button></div>
  <nav class="nav" id="snav" aria-label="Các mục"></nav>`;
  document.body.prepend(h);
  $('.qs', h).addEventListener('submit', e => { e.preventDefault(); App.pendingQuery = $('#gq').value.trim(); App.go('tra-cuu'); });
  $('#bell', h).onclick = openAlerts;
  $('#upl', h).onclick = () => App.openUpload && App.openUpload();
  $('#gear', h).onclick = openSettings;
  const pb = $('#pbtn', h), pm = $('#pmenu', h);
  const shut = () => { pm.hidden = true; pb.setAttribute('aria-expanded', 'false'); };
  pb.onclick = e => { e.stopPropagation(); const o = pm.hidden; pm.hidden = !o; pb.setAttribute('aria-expanded', String(o)); if(o && App.paintMenu) App.paintMenu(pm); };
  document.addEventListener('click', e => { if(!pm.hidden && !e.target.closest('.psw')) shut(); });
  document.addEventListener('keydown', e => { if(e.key === 'Escape') shut(); });
  pm.addEventListener('click', e => { if(e.target.closest('a')) shut(); });
  window.addEventListener('hashchange', shut);
  const tb = $('#theme', h), paintT = () => { tb.textContent = document.documentElement.dataset.theme === 'dark' ? '☀' : '☾'; };
  tb.onclick = () => { const d = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = d; try{ localStorage.setItem('qt2.theme', d); }catch(e){} paintT(); };
  paintT();
  /* narrow screens: the tab bar scrolls sideways – also with the mouse wheel and by dragging */
  const nv = $('.nav', h); let drag = null;
  nv.addEventListener('wheel', e => { if(nv.scrollWidth > nv.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)){ nv.scrollLeft += e.deltaY; e.preventDefault(); } }, {passive:false});
  nv.addEventListener('pointerdown', e => { if(e.pointerType === 'mouse' && nv.scrollWidth > nv.clientWidth) drag = {x:e.clientX, l:nv.scrollLeft, moved:false}; });
  window.addEventListener('pointermove', e => { if(!drag) return; const dx = e.clientX - drag.x; if(Math.abs(dx) > 4) drag.moved = true; nv.scrollLeft = drag.l - dx; });
  window.addEventListener('pointerup', () => { if(drag && drag.moved){ const stop = ev => { ev.preventDefault(); ev.stopPropagation(); }; nv.addEventListener('click', stop, {capture:true, once:true}); setTimeout(() => nv.removeEventListener('click', stop, {capture:true}), 50); } drag = null; });
}
function updateBadges(){
  if(!App.data.plan) return;
  const A = App.alerts(); App.lastAlerts = A;
  const over = A.filter(a => a.lvl === 'over').length;
  const b = $('#bellN'); if(b){ b.hidden = !A.length; b.textContent = A.length; b.style.background = over ? '' : 'var(--ochre)'; }
  if(App.paintBadges) App.paintBadges(A);
}
function openAlerts(){
  const A = App.lastAlerts || App.alerts();
  const d = document.createElement('div'); d.className = 'drawer';
  d.innerHTML = `<header><h2 style="flex:1">Cảnh báo (${A.length})</h2><button class="btn ghost" data-x aria-label="Đóng">✕</button></header><div class="body">${A.length ? A.map(a => `<div class="alert ${a.lvl === 'soon' ? 'soon' : ''}"><div><b>${App.esc(a.title)}</b><div class="mut">${App.fmt(a.due)} · ${App.rel(a.due)}${a.ref ? ' · ' + App.esc(a.ref) : ''}</div></div><button class="btn sm x" data-go="${a.view}">Mở</button></div>`).join('') : '<div class="empty">Không có mục quá hạn hay sắp đến hạn.</div>'}</div>`;
  document.body.appendChild(d);
  d.addEventListener('click', e => { if(e.target.closest('[data-x]')) d.remove(); const g = e.target.closest('[data-go]'); if(g){ d.remove(); App.go(g.dataset.go); } });
}
function openSettings(){
  const c = App.cfg, B = App.base();
  const m = App.modal({title:'Cài đặt ngày gốc & cảnh báo', body:`<p class="mut">Các mốc tương đối trong HĐ (ED, KOM, khởi công xây dựng…) được tính từ những ngày này. Dữ liệu dùng chung cho cả phòng.</p>
  <div class="form">
    <label class="fl"><span>Ngày hiệu lực HĐ (ED)</span><input class="f" type="date" name="ed" value="${App.esc(c.ed || '')}"><small>PCC 1.6: ký + nộp BLHĐ + thông báo hiệu lực của CĐT</small></label>
    <label class="fl"><span>Ngày họp khởi động (KOM)</span><input class="f" type="date" name="kom" value="${App.esc(c.kom || '')}"></label>
    <label class="fl"><span>Khởi công xây dựng</span><input class="f" type="date" name="constr" value="${App.esc(c.constr || '')}"><small>Trống = CD ${App.fmt(B.CD)}</small></label>
    <label class="fl"><span>Bắt đầu chạy thử</span><input class="f" type="date" name="comm" value="${App.esc(c.comm || '')}"><small>Trống = 6 tháng trước đốt lửa GT tổ 1</small></label>
    <label class="fl"><span>Chuyến hàng đầu tiên</span><input class="f" type="date" name="ship1" value="${App.esc(c.ship1 || '')}"><small>Trống = ${App.fmt(App.data.plan.fixed.SHIP1)} (ước tính)</small></label>
    <label class="fl"><span>Số ngày CĐT phản hồi HSNL/hồ sơ</span><input class="f" type="number" min="1" name="reviewDays" value="${App.esc(c.reviewDays || 21)}"><small>PCC 5.10.2: 21 ngày</small></label>
    <label class="fl"><span>Cảnh báo trước (ngày)</span><input class="f" type="number" min="1" name="window" value="${App.esc(c.window || 14)}"></label>
  </div>`, foot:`<button class="btn" data-x>Đóng</button><button class="btn pri" data-save>Lưu</button>`});
  $('[data-save]', m.el).onclick = async () => {
    const f = App.formData(m.el); f.reviewDays = +f.reviewDays || 21; f.window = +f.window || 14;
    try{ await App.setCfg(f); m.close(); App.toast('Đã lưu cài đặt'); }catch(e){}
  };
}

/* ---------- boot ---------- */
try{ if(localStorage.getItem('qt2.theme') === 'dark') document.documentElement.dataset.theme = 'dark'; }catch(e){}
async function boot(){
  if(window.QT2_READY) await window.QT2_READY;
  App.noAI = !!window.QT2_NOAI; if(App.noAI) document.documentElement.classList.add('noai');
  header();
  const main = document.createElement('main'); main.tabIndex = -1; document.body.appendChild(main);
  window.addEventListener('hashchange', route);
  try{ App.data.plan = await App.json('plan.json'); App.data.contract = await App.json('contract.json'); }catch(e){ console.error(e); }
  try{ App.data.obl = await App.json('obl.json'); }catch(e){ console.warn('obl', e); }
  initDb();
  route();
  updateBadges();
}
App.boot = boot;
App.updateBadges = () => updateBadges();
}
