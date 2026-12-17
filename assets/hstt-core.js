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
    if(r.pend){ out.X = 'Chờ duyệt – chưa tính'; out.st = 'pend'; }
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
  /* rows read from a scan wait for a reviewer (pend) and count nowhere until approved; pass all=true to list them too */
  rows(gid, all){ return A.list('hsttr').filter(r => r.g === gid && (all || !r.pend)).sort((a, b) => (a.ord || 0) - (b.ord || 0)); },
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
  A.list('hsttr').forEach(r => { const g = G[r.g]; if(!g) return;
    if(r.pend || r.prop){ out.push({due:A.today(), view, ref:'HSTT NTP', sub:'Thanh toán NTP', pages:['ntp'], lvl:'soon', title:`HSTT nạp từ scan chờ duyệt: ${g.B || g.C || ''} – ${r.C || ''}`}); if(r.pend) return; }
    const c = H.calc(r, g); const due = r.sheet === 'usd' ? c.Q : c.P;
    const who = `${g.B || g.C || ''} – ${r.C || ''}`, base = {due, view, ref:'HSTT NTP', sub:'Thanh toán NTP', pages:['ntp']};
    if(c.st === 'over') out.push({...base, lvl:'over', title:`Quá hạn thanh toán cho NTP: ${who}`});
    else if((c.st === 'ok' || c.st === 'appr') && due && A.diff(today, due) <= 5) out.push({...base, lvl:'soon', title:`Sắp đến hạn thanh toán cho NTP: ${who}`}); });
  return out;
};
/* the hub's “payment dossier stuck at a step” alerts read the older payment list – skip contracts now in the workbook */
if(A.extAlerts2){ const p2 = A.extAlerts2; A.extAlerts2 = win => p2(win).filter(a => !A.list('hsttg').some(g => g.C && String(a.title || '').includes(g.C))); }

/* ---------- one source for NTP payments: every page reads the đợt of a contract from the HSTT workbook ---------- */
const nk = v => String(v || '').trim().toLowerCase();
const isIso = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const noAcc = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const payKey = s => { const t = noAcc(s).replace(/\s+/g, ' ').trim(); const m = /^(tam ung(?: (?:dot|lan) \d+)?|dot \d+|lan \d+|quyet toan|giu lai)/.exec(t); return m ? m[1] : t.slice(0, 24); };
const fmtN = v => Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
A.hsttGroupOf = c => c && A.list('hsttg').find(g => g.sheet === 'vnd' && nk(g.C) && nk(g.C) === nk(c.no));
function derivePays(c, g, R){
  const stored = c.payments || [];
  return R.map(r => {
    const x = H.calc(r, g), s = stored.find(p => p.hsttId === r.id) || stored.find(p => payKey(p.name) === payKey(r.C)) || {};
    const paid = x.st === 'paid', paidDate = isIso(r.R) ? r.R : '';
    const inv = r.S ? `Hóa đơn ${r.S}${r.T && r.U && r.V ? ` ngày ${String(r.T).padStart(2, '0')}/${String(r.U).padStart(2, '0')}/${r.V}` : ''}` : '';
    return {...s, hsttId:r.id, name:`${r.C || ''}${r.D ? ' – ' + r.D : ''}`, kind:r.kind, amount:N(x.N) ? fmtN(N(x.N)) + ' VND' : '', ap:N(x.N) || '', gtht:N(r.G) || '', gthtVat:N(x.I) || '',
      ret:N(r.J) || '', rec:N(r.K) || '', vatRate:r.W ?? '', submitDate:isIso(r.O) ? r.O : '', dueDate:x.P || '', approveDate:isIso(r.Q) ? r.Q : '',
      paidDate:paidDate || (paid ? s.paidDate || '' : ''), paidNote:paid && !paidDate ? 'Đã TT (không ghi ngày chuyển tiền)' : '', cond:inv, invoice:r.S || '',
      status:paid ? 'Đã thanh toán' : isIso(r.O) ? 'Đã nộp hồ sơ' : 'Chưa nộp', hsttStatus:x.X || '', ref:'Bảng theo dõi HSTT'};
  });
}
const baseList = A.list;
let memo = {};
A.list = name => {
  const L = baseList(name);
  if(name !== 'contracts') return L;
  const R = baseList('hsttr'), G = baseList('hsttg'), X = baseList('hsttx'), J = baseList('jvsec'), day = A.today();
  if(!G.length && !J.length) return L;
  if(memo.L === L && memo.R === R && memo.G === G && memo.X === X && memo.J === J && memo.day === day) return memo.out;
  const byG = {}; R.filter(r => !r.pend).forEach(r => (byG[r.g] = byG[r.g] || []).push(r)); Object.values(byG).forEach(a => a.sort((x, y) => (x.ord || 0) - (y.ord || 0)));
  const gi = new Map(G.filter(g => g.sheet === 'vnd' && g.C).map(g => [nk(g.C), g]));
  const lil = J.filter(s => s.member === 'LILAMA');
  const out = L.map(c => {
    const g = gi.get(nk(c.no)); let x = g ? {...c, payments:derivePays(c, g, byG[g.id] || []), hsttGroup:g.id} : c;
    /* LILAMA's guarantees to the Owner: one register (Bảo lãnh LILAMA nộp CĐT) feeds the EPC contract too */
    if(lil.length && (A.isEpc ? A.isEpc(c) : c.id === 'epc-qt2')) x = {...x, securities:lil.slice().sort((a, b) => (a.dueFirst || a.expiry || '9').localeCompare(b.dueFirst || b.expiry || '9')).map(s => ({jvsecId:s.id, type:s.title || s.type, no:s.no || '', bank:s.bank || '', amount:s.amount ? `${fmtN(+s.amount || 0)} ${s.cur || ''}`.trim() : '', issue:s.issue || '', expiry:s.expiry || '', dueSubmit:s.dueFirst || '', status:s.status || '', ref:s.note || ''}))};
    return x; });
  memo = {L, R, G, X, J, day, out};
  return out;
};
/* a step date entered on “Quy trình & công nợ” for an HSTT row goes back into the workbook (O = nộp đủ hồ sơ, R = chuyển tiền) */
A.hsttFromPay = async (c, p) => {
  if(!p || !p.hsttId) return;
  const r = A.byId('hsttr', p.hsttId); if(!r) return;
  const ch = {}; if((p.submitDate || '') !== (isIso(r.O) ? r.O : '')) ch.O = p.submitDate || ''; if(p.paidDate && p.paidDate !== r.R) ch.R = p.paidDate;
  if(!Object.keys(ch).length) return;
  await A.patch('hsttr', r.id, ch);
  const g = A.byId('hsttg', r.g), who = A.me && A.me.name || A.ls.get('who', '') || 'Không rõ', at = new Date().toISOString();
  for(const [k, v] of Object.entries(ch)) try{ await A.save('hsttlog', null, {at, who, sheet:'vnd', path:'hsttr/' + r.id, field:k, cell:k, label:`${(g && (g.B || g.C)) || ''} – ${r.C || ''} (từ Quy trình & công nợ)`, old:r[k] ?? '', new:v, src:'edit'}); }catch(e){}
};
/* a new đợt for a contract tracked in the workbook is added in the workbook */
A.hsttAddFor = async c => {
  const g = A.hsttGroupOf(c); if(!g) return false;
  const R = H.rows(g.id), lastDot = [...R].reverse().find(r => r.kind === 'dot');
  const id = await A.save('hsttr', null, {sheet:'vnd', g:g.id, ord:(R.length ? Math.max(...R.map(r => r.ord || 0)) : 0) + 10, kind:'dot', C:`Đợt ${R.filter(r => r.kind === 'dot').length + 1}`, W:lastDot && lastDot.W !== undefined ? lastDot.W : 0.08, ...(lastDot && lastDot.pt ? {pt:lastDot.pt, pn:lastDot.pn} : {})});
  A.ls.set('hstt.sheet', 'vnd'); A.go(A.hsttRoute());
  setTimeout(() => A.hsttFocus && A.hsttFocus('vnd', g.id, id), 900);
  return true;
};

/* ---------- while the shared store loads, sections say “đang tải”, not “chưa có” ---------- */
const root = document.documentElement;
const wait = () => root.classList.toggle('dbwait', A.dbState === 'loading' || A.dbState === 'slow');
wait(); A.onChange(wait);

/* ---------- one-time tidy-up of the shared data (17/12/2026) ---------- */
const MIG = 'hstt-tidy-20261217';
let migDone = false;
async function tidy(){
  if(migDone || !A.db || A.canWrite === false || A.dbState !== 'ok' || (A.cfg || {}).hsttTidy === MIG) return;
  if(!A.list('hsttg').length || (A.autoload && !(A.cfg || {}).autoload)) return;   // wait for the workbook and the department's files to be imported
  migDone = true;
  const ops = [], now = new Date().toISOString(), log = [];
  // 1. column Y “Ghi chú” of LLM-NTP (VND): emptied
  baseList('hsttr').filter(r => r.sheet === 'vnd' && r.Y).forEach(r => ops.push({path:'hsttr/' + r.id, data:{...A.strip(r), Y:'', updatedAt:now}}));
  baseList('hsttg').filter(g => g.sheet === 'vnd' && (g.Y || g.rY)).forEach(g => ops.push({path:'hsttg/' + g.id, data:{...A.strip(g), Y:'', rY:'', updatedAt:now}}));
  if(ops.length) log.push(`Xóa nội dung cột Y “Ghi chú” (${ops.length} dòng)`);
  // 2. payment-dossier check log: every “bắt buộc sửa” counts as fixed
  const fix = baseList('hsttchk').filter(r => /bắt buộc/i.test(r.level || '') && r.status !== 'Đã sửa');
  fix.forEach(r => ops.push({path:'hsttchk/' + r.id, data:{...A.strip(r), status:'Đã sửa', updatedAt:now}}));
  if(fix.length) log.push(`${fix.length} lỗi “bắt buộc sửa” trong Nhật ký kiểm tra HSTT → Đã sửa`);
  // 3. a “contract” made from the Excel total row
  const junk = baseList('contracts').filter(c => /^t[oổ]ng c[oộ]ng/i.test(String(c.no || '').trim()));
  // 4. every NTP contract appears in the workbook (LLM-NTP group + Danh sách NTP row)
  const G = baseList('hsttg').filter(g => g.sheet === 'vnd'), DS = baseList('hsttx').filter(r => r.sheet === 'ds');
  const side = c => A.contractSide ? A.contractSide(c) : (/EPC/i.test(c.type || '') ? 'epc' : 'ntp');
  const miss = baseList('contracts').filter(c => side(c) === 'ntp' && c.no && !junk.includes(c) && !/ban (quản lý )?dự án/i.test(c.party || '') && !G.some(g => nk(g.C) === nk(c.no)));
  let ord = G.length ? Math.max(...G.map(g => g.ord || 0)) : 0, dsOrd = DS.length ? Math.max(...DS.map(r => r.ord || 0)) : 0, stt = G.length;
  const money = v => { const m = /\d{1,3}(?:\.\d{3})+|\d{4,}/.exec(String(v || '')); return m ? +m[0].replace(/\./g, '') : (v || ''); };
  miss.forEach(c => {
    const short = c.abbr || String(c.party || '').replace(/\s*\(MST.*$/i, '').replace(/^(công ty|cty)\s+(tnhh|cổ phần|cp)?\s*/i, '').slice(0, 30);
    const gid = 'vnd-x' + String(c.no).replace(/[^A-Za-z0-9]/g, '').slice(0, 24);
    ops.push({path:'hsttg/' + gid, data:{sheet:'vnd', ord:(ord += 10), A:++stt, B:short, C:c.no, D:c.name || '', E:money(c.value), pt:/làm việc/i.test(c.dayType || '') ? 'wd' : 'cal', pn:+c.payDays || 42, updatedAt:now, by:null}});
    if(!DS.some(r => nk(r.D) === nk(c.no))) ops.push({path:'hsttx/ds-x' + gid.slice(5), data:{sheet:'ds', ord:(dsOrd += 10), A:'=ROW()-4', C:c.party || short, D:c.no, E:c.signDate || '', G:c.name || '', H:money(c.value), O:'=HSTT("F",D{r})', P:'=HSTT("G",D{r})', Q:'=HSTT("N",D{r})', updatedAt:now, by:null}});
  });
  if(miss.length) log.push(`Thêm ${miss.length} hợp đồng NTP còn thiếu vào bảng HSTT: ${miss.map(c => c.no).join(', ')}`);
  // 5. guarantees whose number/status the department's file never gave are “Chưa cập nhật”, not “Chưa phát hành”
  const guess = baseList('jvsec').filter(s => s.status === 'Chưa phát hành' && !s.no && !(s.dueFirst && s.dueFirst >= A.today()));
  guess.forEach(s => ops.push({path:'jvsec/' + s.id, data:{...A.strip(s), status:'Chưa cập nhật', updatedAt:now}}));
  if(guess.length) log.push(`${guess.length} bảo lãnh LILAMA nộp CĐT đã quá hạn nộp lần đầu nhưng file chưa ghi số/tình trạng → “Chưa cập nhật”`);
  try{
    if(ops.length){ if(A.db.setMany) for(let i = 0; i < ops.length; i += 150) await A.db.setMany(ops.slice(i, i + 150)); else for(const o of ops) await A.db.doc(o.path).set(o.data); }
    for(const c of junk){ await A.del('contracts', c.id); log.push(`Xóa dòng “${c.no}” bị nhập nhầm thành hợp đồng`); }
    if(log.length) await A.save('hsttlog', null, {at:now, who:'Web (dọn dữ liệu theo yêu cầu)', sheet:'vnd', path:'', field:'(dữ liệu)', label:'Dọn dữ liệu 17/12/2026', old:'', new:log.join(' · '), src:'edit'});
    await A.setCfg({hsttTidy:MIG});
  }catch(e){ console.warn('hstt tidy', e); migDone = false; }
}
/* rows already written straight from a scan before the review step existed go back to “chờ duyệt” */
const PEND = 'hstt-pend-20261217'; let pendDone = false;
async function pendMig(){
  if(pendDone || !A.db || A.canWrite === false || A.dbState !== 'ok' || (A.cfg || {}).hsttPend === PEND || !A.list('hsttr').length) return;
  pendDone = true; const now = new Date().toISOString(), L = A.list('hsttlog'), byPath = {};
  L.forEach(l => { if(l.path) (byPath[l.path] = byPath[l.path] || []).push(l); });
  const hit = baseList('hsttr').filter(r => !r.pend && !r.appr && (byPath['hsttr/' + r.id] || []).some(l => l.src === 'scan'));
  try{
    for(const r of hit){ const ls = byPath['hsttr/' + r.id]; const fresh = ls.every(l => l.src === 'scan' && (l.old === '' || l.old === undefined || l.old === null));
      await A.patch('hsttr', r.id, {pend:true, scanNew:fresh, pendAt:now, pendBy:(ls.find(l => l.src === 'scan') || {}).who || ''}); }
    if(hit.length) await A.save('hsttlog', null, {at:now, who:'Web (kiểm soát dữ liệu)', sheet:'vnd', path:'', field:'(dữ liệu)', label:'Đưa HSTT nạp từ scan về chờ duyệt', old:'', new:`${hit.length} dòng nạp từ scan chưa ai duyệt → “Chờ duyệt”, không tính vào số liệu cho tới khi duyệt: ${hit.map(r => (A.byId('hsttg', r.g) || {}).B + ' – ' + (r.C || '')).join(', ')}`, src:'edit'});
    await A.setCfg({hsttPend:PEND});
  }catch(e){ console.warn('hstt pend', e); pendDone = false; }
}
A.onChange(() => { if(A.dbState === 'ok' && !migDone) setTimeout(tidy, 4000); if(A.dbState === 'ok' && !pendDone) setTimeout(pendMig, 5000); });
}
