/* HSTT NTP – shared core: data collections, the payment-sheet formulas of the Excel tracker, one-time import of the
   workbook, alerts. Loaded right after the page core (and after the EVN / PC / NTP hub when it is present). */
{
const App = window.App, A = App;
['hsttg', 'hsttr', 'hsttx', 'hsttlog'].forEach(c => { if(A.COLS && !A.COLS.includes(c)) A.COLS.push(c); });
if(A.VIEWFILES) A.VIEWFILES.hstt = 'v-hstt.js';
/* where the tracker lives: a section of the NTP page on the hub site, its own tab otherwise */
A.hsttRoute = () => A.PAGES ? 'ntp/thanh-toan/hstt' : 'hstt';
if(A.PAGES && A.PAGES.ntp){
  const sec = A.PAGES.ntp.secs.find(s => s.k === 'thanh-toan');
  if(sec && sec.subs && !sec.subs.some(s => s.k === 'hstt')) sec.subs.unshift({k:'hstt', l:'Bảng theo dõi HSTT (như Excel)', view:'hstt'});
}
A.hsttData = () => A.json('hstt.json');
A.script((A.V ? 'assets/xcalc.js?v=' + A.V : 'assets/xcalc.js')).catch(() => {});

/* ---------- one-time import of the HSTT workbook (data/hstt.json) ---------- */
let busy = false, tried = false;
async function importHstt(){
  if(busy || !A.db || A.canWrite === false) return;
  let H; try{ H = await A.hsttData(); }catch(e){ return; }
  if(A.cfg.hstt === H.flag || A.list('hsttg').length || A.list('hsttx').length) return;
  busy = true;
  const now = new Date().toISOString(), ops = [];
  Object.entries(H.groups).forEach(([sh, G]) => G.forEach(g => { const {sid, ...d} = g; ops.push({path:'hsttg/' + sid, data:{...d, sheet:sh, ord:g.ord * 10, updatedAt:now, by:null}}); }));
  Object.entries(H.pay).forEach(([sh, R]) => R.forEach(r => { const {sid, ...d} = r; ops.push({path:'hsttr/' + sid, data:{...d, sheet:sh, ord:r.ord * 10, updatedAt:now, by:null}}); }));
  Object.entries(H.grid).forEach(([sh, R]) => R.forEach((r, i) => ops.push({path:'hsttx/' + r.sid, data:{...r.cells, sheet:sh, sid:r.sid, ord:(i + 1) * 10, updatedAt:now, by:null}})));
  try{
    if(A.db.setMany){ for(let i = 0; i < ops.length; i += 150) await A.db.setMany(ops.slice(i, i + 150)); }
    else await Promise.all(ops.map(o => A.db.doc(o.path).set(o.data)));
    await A.setCfg({hstt:H.flag});
    A.toast(`Đã nhập file theo dõi HSTT NTP: ${H.groups.vnd.length} hợp đồng, ${H.pay.vnd.length} đợt thanh toán và ${Object.keys(H.grid).length} sheet kèm theo.`, 5000);
  }catch(e){ console.warn('hstt seed', e); }
  busy = false;
}
A.onChange(() => { if(A.dbState === 'ok' && !tried){ tried = true; setTimeout(importHstt, 2500); } });

/* ---------- the payment-sheet formulas ---------- */
const EP = Date.UTC(1899, 11, 30);
const ser = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? Math.round((Date.UTC(+m[1], +m[2] - 1, +m[3]) - EP) / 864e5) : null; };
const iso = n => new Date(EP + n * 864e5).toISOString().slice(0, 10);
const N = v => { if(typeof v === 'number') return v; if(v === '' || v == null) return 0; const x = parseFloat(String(v).replace(/\./g, '').replace(',', '.')); return isFinite(x) && /^-?[\d.,]+$/.test(String(v).trim()) ? x : 0; };
let holSrc = null, holSet = new Set();
const H = A.hstt = {
  N, ser, iso,
  holidays(){
    const L = A.list('hsttx'); if(L === holSrc) return holSet; holSrc = L;
    holSet = new Set(L.filter(r => r.sheet === 'hol').map(r => ser(r.A)).filter(x => x !== null)); return holSet;
  },
  workday(s, n){ let d = s, k = n; const Hs = H.holidays(); while(k > 0){ d++; const w = new Date(EP + d * 864e5).getUTCDay(); if(w && w !== 6 && !Hs.has(d)) k--; } return d; },
  rule(r, g){ return r && r.pt ? {t:r.pt, n:+r.pn} : {t:(g && g.pt) || 'cal', n:+((g && g.pn) || 42)}; },
  ruleText(t, n){ return t === 'wd' ? `${n} ngày làm việc (ngày nhận HS là ngày 1)` : t === 'roll' ? `${n} ngày, rơi ngày nghỉ thì lùi` : `${n} ngày lịch`; },
  due(r, g, from){
    const o = ser(from); if(o === null) return '';
    const {t, n} = H.rule(r, g);
    return iso(t === 'wd' ? H.workday(o, n - 1) : t === 'roll' ? H.workday(o + n - 1, 1) : o + n);
  },
  /* one payment row → computed cells (VND sheet: H I N P X; USD sheet: O Q S) */
  calc(r, g){
    const out = {}, today = ser(A.today());
    if(r.sheet === 'usd'){
      out.O = r.oO !== undefined && r.oO !== '' ? N(r.oO) : r.kind === 'tu' ? N(r.F) : N(r.G) - N(r.L) - N(r.M) - N(r.N);
      out.Q = r.oQ || (r.P ? H.due(r, g, r.P) : '');
      const s = H.status(out.O, r.R, out.Q, '', today); out.S = s.t; out.st = s.k;
      return out;
    }
    const tu = r.kind === 'tu';
    out.H = r.oH !== undefined && r.oH !== '' ? N(r.oH) : tu ? '' : Math.round(N(r.G) * N(r.W));
    out.I = r.oI !== undefined && r.oI !== '' ? N(r.oI) : tu ? '' : N(r.G) + N(out.H);
    out.N = r.oN !== undefined && r.oN !== '' ? N(r.oN) : tu ? N(r.F) : N(out.I) - N(r.J) - N(r.K) - N(r.L);
    out.P = r.oP || (r.O ? H.due(r, g, r.O) : '');
    const s = H.status(out.N, r.R, out.P, r.Q, today); out.X = s.t; out.st = s.k;
    return out;
  },
  /* =IF(N=0,"",IF(R<>"","Đã thanh toán",IF(P="",IF(Q<>"","Đã phê duyệt – thiếu ngày trình HS","Chưa xác nhận HSTT"),IF(P>=TODAY(),…,"Quá hạn n ngày"…)))) */
  status(n, paid, due, appr, today){
    if(!N(n)) return {t:'', k:''};
    if(paid !== undefined && paid !== null && paid !== '') return {t:'Đã thanh toán', k:'paid'};
    if(!due) return appr ? {t:'Đã phê duyệt – thiếu ngày trình HS', k:'appr'} : {t:'Chưa xác nhận HSTT', k:'unconf'};
    const d = ser(due) - today;
    if(d >= 0) return appr ? {t:'Đã phê duyệt – trong hạn', k:'appr'} : {t:'Trong hạn', k:'ok'};
    return {t:`Quá hạn ${-d} ngày${appr ? ' (đã phê duyệt)' : ''}`, k:'over'};
  },
  groups(sheet){ return A.list('hsttg').filter(g => g.sheet === sheet).sort((a, b) => (a.ord || 0) - (b.ord || 0)); },
  rows(gid){ return A.list('hsttr').filter(r => r.g === gid).sort((a, b) => (a.ord || 0) - (b.ord || 0)); },
  sum(gid){
    const t = {F:0, G:0, H:0, I:0, J:0, K:0, L:0, M:0, N:0, O:0, adv:0, rec:0, paid:0}; const g = A.byId('hsttg', gid);
    H.rows(gid).forEach(r => { const c = H.calc(r, g); const usd = r.sheet === 'usd';
      ['F', 'G', 'J', 'K', 'L', 'M'].forEach(k => t[k] += N(r[k]));
      if(usd){ t.O += N(c.O); t.N += N(r.N); t.H += N(r.H); t.I += N(r.I); } else { t.H += N(c.H); t.I += N(c.I); t.N += N(c.N); }
      if(r.kind === 'tu') t.adv += N(r.F);
      t.rec += usd ? N(r.M) : N(r.K);
      if(c.st === 'paid') t.paid += N(usd ? c.O : c.N); });
    return t;
  },
  /* =HSTT("F", "contract no") – used by the Danh sách NTP sheet (Excel linked to the group subtotal row) */
  agg(col, no){
    const k = String(no || '').trim().toLowerCase(); if(!k) return 0;
    const g = A.list('hsttg').find(x => x.sheet === 'vnd' && String(x.C || '').trim().toLowerCase() === k); if(!g) return 0;
    return H.sum(g.id)[col] || 0;
  }
};
/* a contract whose payments are tracked in the workbook: its older payment list no longer raises alerts */
let covSrc = null, covSet = new Set();
A.hsttCovers = c => { const L = A.list('hsttg'); if(L !== covSrc){ covSrc = L; covSet = new Set(L.map(g => String(g.C || '').trim().toLowerCase()).filter(Boolean)); } return !!c && covSet.has(String(c.no || '').trim().toLowerCase()); };

/* ---------- alerts: LILAMA must pay subcontractors on time (status column of the tracker) ---------- */
const prev = A.extAlerts;
A.extAlerts = win => {
  const out = prev ? prev(win) : [];
  if(!A.list('hsttr').length) return out;
  const G = {}; A.list('hsttg').forEach(g => G[g.id] = g); const today = A.today(), view = A.hsttRoute();
  A.list('hsttr').forEach(r => { const g = G[r.g]; if(!g) return; const c = H.calc(r, g); const due = r.sheet === 'usd' ? c.Q : c.P;
    const who = `${g.B || g.C || ''} – ${r.C || ''}`, base = {due, view, ref:'HSTT NTP', sub:'Thanh toán NTP', pages:['ntp']};
    if(c.st === 'over') out.push({...base, lvl:'over', title:`Quá hạn thanh toán cho NTP: ${who}`});
    else if((c.st === 'ok' || c.st === 'appr') && due && A.diff(today, due) <= 5) out.push({...base, lvl:'soon', title:`Sắp đến hạn thanh toán cho NTP: ${who}`}); });
  return out;
};
/* the hub's “payment dossier stuck at a step” alerts read the older payment list – skip contracts now in the workbook */
if(A.extAlerts2){ const p2 = A.extAlerts2; A.extAlerts2 = win => p2(win).filter(a => !A.list('hsttg').some(g => g.C && String(a.title || '').includes(g.C))); }
}
