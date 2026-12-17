/* HSTT NTP – the subcontractor payment tracker as an Excel-style workbook.
   Payment sheets (LLM-NTP VND/USD): contract groups + payment rows; computed columns follow the Excel formulas.
   Other sheets: editable grids with the workbook's columns, merges, colours and formulas.
   Every edit is logged (who, when, old → new) and can be restored. */
{
const A = App, esc = A.esc, H = A.hstt;
const XC = () => window.XCalc;
const src = p => A.V ? p + '?v=' + A.V : p;
let META = null, STY = null;           // hstt.json (sheet layouts) and seed styles by row id
let S = {sheet:A.ls.get('hstt.sheet', 'vnd'), q:'', st:'', g:'', hideDone:A.ls.get('hstt.hideDone', false), tuv:A.ls.get('hstt.tuv', false)};
let undo = [];
const STEPS = ['Đã nhận bản scan', 'Đang kiểm tra', 'Trả lại NTP sửa', 'Đủ hồ sơ – chờ trình', 'Đã trình duyệt', 'Đã phê duyệt', 'Đã chuyển tiền'];
const ADDED = {
  vnd:[{k:'Z', label:'Bước xử lý HSTT', w:17, kind:'sel', opts:STEPS}, {k:'AA', label:'Số ĐNTT / văn bản', w:16, kind:'text'}, {k:'AB', label:'Kiểm tra tự động', w:30, kind:'calc'}],
  usd:[{k:'U', label:'Bước xử lý HSTT', w:17, kind:'sel', opts:STEPS}, {k:'V', label:'Kiểm tra tự động', w:28, kind:'calc'}]};
/* field kinds of payment rows */
const KV = {E:'any', F:'num', G:'num', J:'num', K:'num', L:'num', M:'num', T:'num', U:'num', V:'num', O:'date', Q:'date', R:'any', W:'pct', S:'text', D:'text', C:'text', B:'text', Y:'text', AA:'text', A:'num'};
const KU = {E:'num', F:'num', G:'num', H:'num', I:'num', J:'num', K:'num', L:'num', M:'num', N:'num', P:'date', R:'any', D:'text', C:'text', B:'text', T:'text', A:'num'};
const RATE = {D:'text', F:'pctnum', G:'num', H:'num', I:'num', J:'pctnum', K:'pctnum', P:'rule', W:'pct', Y:'text', L:'pctnum', M:'pctnum', Q:'rule'};

/* ---------------- formatting ---------------- */
const isIso = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
function show(v, kind){
  if(v === '' || v == null) return '';
  if(v instanceof (XC().Err)) return String(v);
  if(kind === 'pct' || (kind === 'pctnum' && typeof v === 'number' && Math.abs(v) < 1.5)) return typeof v === 'number' ? XC().fmtNum(Math.round(v * 10000) / 100, 2) + '%' : String(v);
  if(isIso(v)) return XC().fmtDate(v);
  if(typeof v === 'number'){ if(kind === 'date') return XC().fmtDate(XC().iso(v)); return v === 0 && kind === 'calc0' ? '-' : XC().fmtNum(v, Math.abs(v) < 100 && !Number.isInteger(v) ? 3 : 0); }
  if(typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  return String(v);
}
function parseFor(kind, s){
  const X = XC(); s = String(s ?? '');
  if(kind === 'text' || kind === 'sel') return s.trim();
  const v = X.parseInput(s, kind === 'date' ? 'date' : 'any');
  if(kind === 'pct' && typeof v === 'number' && !/%/.test(s) && Math.abs(v) >= 1) return v / 100;
  if(kind === 'pctnum' && typeof v === 'number' && !/%/.test(s) && Math.abs(v) >= 1 && Math.abs(v) <= 100 && !/[.,]\d{3}/.test(s)) return v / 100;
  return v;
}
const rawText = (v, kind) => { if(v === '' || v == null) return ''; if(isIso(v)) return XC().fmtDate(v); if(typeof v === 'number') return kind === 'pct' || (kind === 'pctnum' && Math.abs(v) < 1.5) ? (Math.round(v * 1e6) / 1e4) + '%' : String(v); return String(v); };

/* ---------------- who edits ---------------- */
async function who(){
  if(A.me && A.me.name) return A.me.name;
  let w = A.ls.get('who', ''); if(w) return w;
  w = await new Promise(res => {
    const m = A.modal({title:'Tên người chỉnh sửa', body:`<p class="mut">Tên này được ghi vào lịch sử chỉnh sửa của bảng theo dõi (chỉ hỏi một lần trên máy này).</p><label class="fl"><span>Họ tên</span><input class="f" id="wn" autofocus></label>`, foot:`<button class="btn pri" data-ok>Lưu</button>`});
    const ok = () => { const v = A.$('#wn', m.el).value.trim(); if(!v) return; m.close(); res(v); };
    A.$('[data-ok]', m.el).onclick = ok; A.$('#wn', m.el).onkeydown = e => { if(e.key === 'Enter') ok(); };
    m.el.addEventListener('click', e => { if(e.target.closest('[data-x]') || e.target === m.el) res('Không rõ'); });
  });
  A.ls.set('who', w); return w;
}
A.hsttWho = who;

/* ---------------- review gate: nothing read from a scan counts until a person checks it against the paper ---------------- */
const INVRE = /^\s*[0-9A-Z]{5,9}\s*[–-]\s*\d{1,8}\s*$/i;
const pendList = () => A.list('hsttr').filter(r => (r.pend || r.prop) && A.byId('hsttg', r.g)).sort((a, b) => String(a.pendAt || a.updatedAt || '').localeCompare(String(b.pendAt || b.updatedAt || '')));
function missing(v){
  const out = [], N = H.N;
  if(!String(v.C || '').trim()) out.push('Tên đợt (cột C)');
  if(!String(v.D || '').trim()) out.push('Nội dung thanh toán (cột D)');
  if(v.kind === 'tu'){ if(!N(v.F)) out.push('Giá trị tạm ứng (F)'); }
  else { if(!N(v.G)) out.push('GTHT chưa thuế (G)'); if(v.sheet === 'vnd' && (v.W === '' || v.W === undefined || v.W === null)) out.push('Thuế suất (W)');
    const S = String(v.S || '').split(';').map(x => x.trim()).filter(Boolean);
    if(v.sheet === 'vnd'){ if(!S.length) out.push('Hóa đơn – ký hiệu và số (S)'); else if(!S.every(x => INVRE.test(x))) out.push('Hóa đơn phải đủ cả ký hiệu và số, dạng “1C26TTT – 00000183”'); if(!(v.T && v.U && v.V)) out.push('Ngày hóa đơn'); } }
  if(!isIso(v.O)) out.push('Ngày nhận / xác nhận HSTT (O) – theo dấu đến / ký nhận trên hồ sơ');
  return out;
}
A.hsttMissing = v => missing(v);
A.hsttApprove = async id => {
  const r0 = A.byId('hsttr', id); if(!r0) return; const g = A.byId('hsttg', r0.g); if(!g) return;
  const r = {...r0, ...(r0.prop || {})}, sc = r0.scan || (r0.prop && r0.prop.scan) || {}, f = v => v === '' || v == null ? '' : typeof v === 'number' ? XC().fmtNum(v) : String(v);
  const invDate = r.T && r.U && r.V ? `${String(r.T).padStart(2, '0')}/${String(r.U).padStart(2, '0')}/${r.V}` : '';
  const st = sc.fields || {}, mark = k => st[k] === 'bad' ? 'rv-bad' : st[k] === 'warn' ? 'rv-warn' : st[k] === 'ok' ? 'rv-ok' : '';
  const tu = r.kind === 'tu', vnd = r.sheet === 'vnd';
  const me = await who();
  const m = A.modal({title:`Duyệt HSTT nạp từ scan – ${g.B || g.C} – ${r.C || ''}`, wide:true, body:`
    <p class="note" style="margin-top:0">${r0.prop ? 'Bản scan đề xuất <b>sửa</b> số liệu của dòng đã có. Số cũ giữ nguyên cho tới khi bạn duyệt.' : 'Dòng này được tạo từ bản scan và <b>chưa được tính</b> vào tổng, hạn thanh toán, cảnh báo hay các trang khác cho tới khi duyệt.'} Người nạp: <b>${esc(r0.pendBy || (r0.prop || {}).by || '—')}</b>${r0.pendAt ? ' · ' + esc(XC().fmtDate(String(r0.pendAt).slice(0, 10))) : ''}${sc.by ? ' · Đã đọc: ' + esc(sc.by) : ''}</p>
    <div class="form" id="apf">
      <label class="fl"><span>Đợt (C)</span><input class="f" name="C" value="${esc(r.C || '')}"></label>
      <label class="fl w2"><span>Nội dung thanh toán (D)</span><input class="f" name="D" value="${esc(r.D || '')}"></label>
      ${tu ? `<label class="fl ${mark('F')}"><span>Giá trị tạm ứng (F)</span><input class="f" name="F" value="${esc(f(r.F))}"></label>` : `
      <label class="fl ${mark('G')}"><span>GTHT chưa thuế (G)</span><input class="f" name="G" value="${esc(f(r.G))}"></label>
      ${vnd ? `<label class="fl ${mark('W')}"><span>Thuế suất (W)</span><input class="f" name="W" value="${r.W === '' || r.W == null ? '' : Math.round(r.W * 100) + '%'}"></label>` : ''}
      <label class="fl ${mark('J')}"><span>Giữ lại (J)</span><input class="f" name="J" value="${esc(f(r.J))}"></label>
      <label class="fl ${mark('K')}"><span>Thu hồi tạm ứng (K)</span><input class="f" name="K" value="${esc(f(r.K))}"></label>
      <label class="fl ${mark('L')}"><span>Khấu trừ (L)</span><input class="f" name="L" value="${esc(f(r.L))}"></label>`}
      <label class="fl"><span>Ngày nhận / xác nhận HSTT (O)</span><input class="f" name="O" value="${esc(isIso(r.O) ? XC().fmtDate(r.O) : '')}" placeholder="dd/mm/yyyy"></label>
      ${vnd && !tu ? `<label class="fl ${mark('S')}"><span>Hóa đơn – ký hiệu – số (S)</span><input class="f" name="S" value="${esc(r.S || '')}" placeholder="1C26TTT – 00000183"></label>
      <label class="fl ${mark('inv')}"><span>Ngày hóa đơn</span><input class="f" name="inv" value="${esc(invDate)}" placeholder="dd/mm/yyyy"></label>` : ''}
      <label class="fl ${mark('AA')}"><span>Số ĐNTT</span><input class="f" name="AA" value="${esc(r.AA || '')}"></label>
    </div>
    <div class="row" style="gap:12px;margin-top:10px;flex-wrap:wrap"><div style="flex:1;min-width:260px"><h3>Tính theo công thức</h3><div class="kv" id="apc"></div></div>
      <div style="flex:1.3;min-width:280px"><h3>Còn thiếu / cần xem</h3><ul class="ckl" id="apm"></ul></div></div>
    ${(sc.invoices || []).length ? `<h3 style="margin-top:8px">Hóa đơn đọc được từ scan</h3><ul class="ckl">${sc.invoices.map(x => `<li class="info">${esc(`${x.ky_hieu || ''} – ${x.so || ''}`)} · ${esc(x.ngay ? XC().fmtDate(x.ngay) : '')} · chưa thuế ${esc(f(x.tien_chua_thue))} · thuế ${esc(f(x.tien_thue))} · tổng ${esc(f(x.tong))}</li>`).join('')}</ul>` : ''}
    ${(sc.docs || []).length ? `<h3 style="margin-top:8px">Giấy tờ trong bộ hồ sơ</h3><ul class="ckl">${sc.docs.map(d => `<li class="${d.ky === false || d.dong_dau === false ? 'bad' : 'ok'}">${d.ky === false || d.dong_dau === false ? '⚠' : '✓'} ${esc(d.ten || '')}${d.so_ngay ? ' · ' + esc(d.so_ngay) : ''} · ${d.ky === false ? 'chưa ký' : 'có ký'}, ${d.dong_dau === false ? 'chưa đóng dấu' : 'có dấu'}</li>`).join('')}</ul>` : ''}
    ${(sc.unclear || []).length ? `<h3 style="margin-top:8px">Chỗ không đọc rõ trên scan</h3><ul class="ckl">${sc.unclear.map(t => `<li class="bad">⚠ ${esc(t)}</li>`).join('')}</ul>` : ''}
    <div class="form" style="margin-top:10px"><label class="fl"><span>Người duyệt</span><input class="f" id="apw" value="${esc(me)}"></label></div>
    <label class="ack"><input type="checkbox" id="apok"> Tôi đã đối chiếu từng con số, số hóa đơn, ngày tháng ở trên với bộ HSTT gốc (có chữ ký, đóng dấu) và xác nhận đúng</label>`,
    foot:`<button class="btn" id="aprej" style="color:#b91c1c">${r0.prop ? 'Bỏ đề xuất sửa' : r0.scanNew ? 'Từ chối – xóa dòng' : 'Từ chối – xóa số liệu scan'}</button><span style="flex:1"></span><span class="mut" id="apfoot"></span><button class="btn" data-x>Để sau</button><button class="btn pri" id="apgo" disabled>Duyệt – đưa vào số liệu</button>`});
  const el = m.el, N = H.N;
  const read = () => { const F = A.formData(A.$('#apf', el)), n = s => { const v = XC().parseNum(String(s || '')); return v === null ? '' : v; };
    const o = {C:(F.C || '').trim(), D:(F.D || '').trim(), O:XC().parseInput(F.O || '', 'date'), AA:(F.AA || '').trim(), sheet:r.sheet, kind:r.kind};
    if(tu) o.F = n(F.F); else { o.G = n(F.G); o.J = n(F.J); o.K = n(F.K); o.L = n(F.L); if(vnd){ const w = String(F.W || '').trim(); o.W = w === '' ? '' : (parseFloat(w.replace(',', '.')) || 0) / (/%/.test(w) || parseFloat(w) >= 1 ? 100 : 1); } }
    if(vnd && !tu){ o.S = String(F.S || '').replace(/\s*[-–]\s*/g, ' – ').trim(); const d = XC().parseInput(F.inv || '', 'date'); if(isIso(d)){ const [y, mo, dd] = d.split('-').map(Number); o.T = dd; o.U = mo; o.V = y; } else { o.T = o.U = o.V = ''; } }
    return o; };
  const paint = () => {
    const v = read(), c = H.calc({...r0, ...v, pend:false, R:'', Q:''}, g), miss = missing(v);
    A.$('#apc', el).innerHTML = tu ? `<div>Đề nghị tạm ứng</div><div><b>${esc(XC().fmtNum(N(c.N)))}</b></div>` : `<div>Thuế GTGT (H)</div><div>${esc(XC().fmtNum(N(c.H)))}</div><div>Gồm thuế (I)</div><div>${esc(XC().fmtNum(N(c.I)))}</div><div>Đề nghị TT (N)</div><div><b>${esc(XC().fmtNum(N(c.N)))}</b></div><div>Hạn thanh toán (P)</div><div>${c.P ? esc(XC().fmtDate(c.P)) : '—'}</div>`;
    const dupInv = vnd && !tu ? String(v.S || '').split(';').map(x => x.trim()).filter(Boolean).filter(x => A.list('hsttr').some(o => o.id !== id && String(o.S || '').split(';').some(y => alnumK(y) === alnumK(x)))) : [];
    const warn = [...Object.entries(st).filter(([, s]) => s === 'bad').map(([k]) => `Ô ${k}: các lần đọc scan không khớp – đối chiếu kỹ`), ...dupInv.map(x => `Hóa đơn ${x} đã có ở dòng khác – có thể nộp trùng`)];
    A.$('#apm', el).innerHTML = [...miss.map(t => `<li class="bad">✗ Thiếu: ${esc(t)}</li>`), ...warn.map(t => `<li class="bad">⚠ ${esc(t)}</li>`)].join('') || '<li class="ok">✓ Đủ thông tin bắt buộc</li>';
    const nm = A.$('#apw', el).value.trim(), ok = A.$('#apok', el).checked;
    A.$('#apgo', el).disabled = !!miss.length || !!dupInv.length || !ok || !nm;
    A.$('#apfoot', el).textContent = miss.length ? `Còn thiếu ${miss.length} mục` : dupInv.length ? 'Hóa đơn trùng' : !ok ? 'Đánh dấu đã đối chiếu để duyệt' : '';
  };
  el.addEventListener('input', paint); el.addEventListener('change', paint); paint();
  A.$('#apgo', el).onclick = async () => {
    const v = read(); if(missing(v).length) return; delete v.sheet; delete v.kind;
    const nm = A.$('#apw', el).value.trim(), at = new Date().toISOString(), label = `${g.B || g.C} – ${v.C}`;
    try{
      await A.patch('hsttr', id, {...v, pend:false, prop:null, appr:{by:nm, at, from:r0.pendBy || ''}});
      const logs = Object.entries(v).filter(([k, val]) => String(r0[k] ?? '') !== String(val ?? '')).map(([k, val]) => ({at, who:nm, sheet:r.sheet, path:'hsttr/' + id, field:k, cell:k, label, old:r0[k] ?? '', new:val, src:'approve'}));
      logs.push({at, who:nm, sheet:r.sheet, path:'hsttr/' + id, field:'(duyệt)', cell:'', label, old:'Chờ duyệt', new:`Đã duyệt – đưa vào số liệu (người nạp: ${r0.pendBy || '—'})`, src:'approve'});
      if(A.db.setMany) await A.db.setMany(logs.map(l => ({path:'hsttlog/' + A.uid(), data:{...l, updatedAt:at}}))); else for(const l of logs) await A.save('hsttlog', null, l);
      m.close(); A.toast(`Đã duyệt ${label}. Số liệu đã được tính vào bảng và các trang liên quan.`, 4000);
    }catch(e){ A.toast('Không ghi được: ' + (e.message || e)); }
  };
  A.$('#aprej', el).onclick = async () => {
    const nm = A.$('#apw', el).value.trim() || me, at = new Date().toISOString(), label = `${g.B || g.C} – ${r0.C || ''}`;
    if(!(await A.confirm(r0.prop ? 'Bỏ đề xuất sửa từ scan? Số liệu hiện có giữ nguyên.' : r0.scanNew ? 'Xóa dòng nạp từ scan này? Có thể khôi phục từ Lịch sử chỉnh sửa.' : 'Xóa các số liệu đã nạp từ scan ở dòng này?', 'Từ chối'))) return;
    try{
      if(r0.prop) await A.patch('hsttr', id, {prop:null});
      else if(r0.scanNew){ await A.del('hsttr', id); await A.save('hsttlog', null, {at, who:nm, sheet:r0.sheet, path:'hsttr/' + id, field:'(dòng)', cell:'', label, old:JSON.stringify(A.strip(r0)), new:'Từ chối – xóa dòng nạp từ scan', src:'delete'}); }
      else await A.patch('hsttr', id, {pend:false, G:'', J:'', K:'', L:'', F:'', S:'', T:'', U:'', V:'', O:'', AA:'', scan:null});
      if(!r0.scanNew || r0.prop) await A.save('hsttlog', null, {at, who:nm, sheet:r0.sheet, path:'hsttr/' + id, field:'(từ chối)', cell:'', label, old:'Chờ duyệt', new:'Từ chối số liệu nạp từ scan', src:'reject'});
      m.close(); A.toast('Đã từ chối.');
    }catch(e){ A.toast('Không ghi được: ' + (e.message || e)); }
  };
};
const alnumK = s => String(s || '').toUpperCase().normalize('NFD').replace(/[^A-Z0-9]/g, '').replace(/^(\D*)0+/, '$1').replace(/(\D)0+(?=\d)/g, '$1');
function pendBar(){
  if(S.sheet === 'log') return '';
  const L = pendList(); if(!L.length) return '';
  return `<div class="pendbar"><b>⏳ ${L.length} HSTT nạp từ scan đang chờ duyệt</b> – chưa tính vào tổng, hạn thanh toán, cảnh báo và các trang khác cho tới khi có người đối chiếu với bản gốc và duyệt:
    ${L.map(r => { const g = A.byId('hsttg', r.g); return `<button class="btn sm" data-apr="${esc(r.id)}">${esc((g.B || g.C || '') + ' – ' + (r.C || ''))}${r.prop ? ' (đề xuất sửa)' : ''} · Duyệt…</button>`; }).join(' ')}</div>`;
}


/* ---------------- writes + history ---------------- */
async function writeMany(list, src = 'edit'){
  // list: [{col, id, field, value, old, label, cell}]
  if(!A.db) return A.toast('Chưa kết nối kho dữ liệu dùng chung.');
  const w = await who(), at = new Date().toISOString();
  const byDoc = new Map();
  list.forEach(x => { const k = x.col + '/' + x.id; if(!byDoc.has(k)) byDoc.set(k, {col:x.col, id:x.id, data:{}}); byDoc.get(k).data[x.field] = x.value; });
  try{
    for(const d of byDoc.values()) await A.patch(d.col, d.id, d.data);
  }catch(e){ return false; }
  const logs = list.map(x => ({at, who:w, sheet:x.sheet || S.sheet, path:x.col + '/' + x.id, field:x.field, cell:x.cell || '', label:x.label || '', old:x.old ?? '', new:x.value ?? '', src}));
  try{
    if(A.db.setMany) await A.db.setMany(logs.map(l => ({path:'hsttlog/' + A.uid(), data:{...l, updatedAt:at, by:(A.me && A.me.id) || null}})));
    else for(const l of logs) await A.save('hsttlog', null, l);
  }catch(e){ console.warn('log', e); }
  if(src === 'edit' || src === 'paste' || src === 'clear') undo.push(list.map(x => ({...x}))); if(undo.length > 50) undo.shift();
  return true;
}
async function logOnly(entry){
  const w = await who(), at = new Date().toISOString();
  try{ await A.save('hsttlog', null, {at, who:w, sheet:S.sheet, ...entry}); }catch(e){}
}
A.hsttLog = logOnly;

/* ---------------- sheet models ---------------- */
const NARROW = {vnd:{D:36, Y:18, B:14, C:20}};
const colW = (sheet, k, def) => { const o = A.ls.get('hstt.w2.' + sheet, {}); const w = (NARROW[sheet] || {})[k] || def || 9; return o[k] || Math.round(Math.min(w, 60) * 6.2 + 4); };
function payModel(sheet){
  const M = META.sheets.find(s => s.id === sheet);
  const usd = sheet === 'usd', K = usd ? KU : KV;
  const added = ADDED[sheet];
  let cols = M.cols.map(c => ({k:c.c, w:colW(sheet, c.c, c.w)})).concat(added.map(a => ({k:a.k, w:colW(sheet, a.k, a.w), added:1})));
  if(!usd && !S.tuv) cols = cols.filter(c => !['T', 'U', 'V'].includes(c.k));
  const head = M.head.map((hr, i) => hr.filter(h => cols.some(c => c.k === h.c)).map(h => ({c:h.c, v:h.v, m:h.m}))).map((hr, i) => i === 0 ? hr.concat(added.map(a => ({c:a.k, v:a.label, m:[2, 1], added:1}))) : hr);
  if(!usd && !S.tuv){ head[0] = head[0].map(h => h.c === 'S' ? {...h, m:[1, 1]} : h); }
  const today = A.today(), q = S.q.toLowerCase();
  const rows = [], tot = {};
  const sumKeys = usd ? ['F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O'] : ['F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N'];
  sumKeys.forEach(k => tot[k] = 0);
  rows.push({t:'total'});
  const groups = H.groups(sheet);
  groups.forEach(g => {
    if(S.g && S.g !== g.id) return;
    const R = H.rows(g.id, true).map(r => ({r, c:H.calc(r, g)}));
    const gtxt = [g.B, g.C, g.D, g.Y].join(' ').toLowerCase();
    let vis = R.filter(({r, c}) => {
      if(q && !gtxt.includes(q) && ![r.C, r.D, r.Y, r.S, r.AA, r.T].join(' ').toLowerCase().includes(q)) return false;
      if(S.st){ const due = usd ? c.Q : c.P, unpaid = c.st && c.st !== 'paid';
        if(S.st === 'over' && c.st !== 'over') return false;
        if(S.st === 'soon' && !(unpaid && c.st !== 'over' && due && A.diff(today, due) <= 7)) return false;
        if(S.st === 'unconf' && c.st !== 'unconf') return false;
        if(S.st === 'appr' && c.st !== 'appr') return false;
        if(S.st === 'unpaid' && !unpaid) return false;
        if(S.st === 'paid' && c.st !== 'paid') return false; }
      return true; });
    const allPaid = R.length && R.every(({c}) => !c.st || c.st === 'paid') ;
    if((q || S.st) && !vis.length && !(q && gtxt.includes(q) && !S.st)) return;
    if(S.hideDone && allPaid && !q && !S.st) return;
    const sub = {}; sumKeys.forEach(k => sub[k] = 0);
    vis.filter(({r}) => !r.pend).forEach(({r, c}) => sumKeys.forEach(k => { const v = (usd ? (k === 'O' ? c.O : r[k]) : (['H', 'I', 'N'].includes(k) ? c[k] : r[k])); sub[k] += H.N(v); }));
    sumKeys.forEach(k => tot[k] += sub[k]);
    rows.push({t:'grp', g, sub, R, fold:A.ls.get('hstt.fold', {})[g.id]});
    rows.push({t:'rate', g});
    if(!A.ls.get('hstt.fold', {})[g.id]) vis.forEach(({r, c}) => rows.push({t:'row', g, r, c}));
    rows.push({t:'gap', g});
  });
  rows[0].sub = tot;
  return {sheet, kind:'pay', usd, cols, head, rows, frozen:usd ? 4 : 4, K};
}
function gridModel(sheet){
  const M = META.sheets.find(s => s.id === sheet);
  const cols = M.cols.map(c => ({k:c.c, w:colW(sheet, c.c, c.w)}));
  const list = A.list('hsttx').filter(r => r.sheet === sheet).sort((a, b) => (a.ord || 0) - (b.ord || 0));
  const q = S.q.toLowerCase();
  const rows = list.map((r, i) => ({t:'grid', r, n:M.first + i})).filter(x => !q || cols.some(c => String(x.r[c.k] ?? '').toLowerCase().includes(q)));
  return {sheet, kind:'grid', cols, head:M.head, rows, frozen:M.freeze || 0, M, list};
}

/* ---------------- cells ---------------- */
function gridCtx(model){
  const byN = new Map(model.list.map((r, i) => [model.M.first + i, r]));
  const others = {};
  const sheetOf = name => { if(!name) return null; const s = META.sheets.find(x => x.name === name || x.id === name); return s ? s.id : null; };
  const depth = {n:0};
  const getFrom = (sid, c, n) => {
    let map = byN;
    if(sid && sid !== model.sheet){
      if(!others[sid]){ const M2 = META.sheets.find(s => s.id === sid); if(!M2 || M2.kind !== 'grid') return ''; const L = A.list('hsttx').filter(r => r.sheet === sid).sort((a, b) => (a.ord || 0) - (b.ord || 0)); others[sid] = {m:new Map(L.map((r, i) => [M2.first + i, r])), M:M2}; }
      map = others[sid].m;
    }
    const r = map.get(n); if(!r) return '';
    let v = r[c]; if(v === undefined || v === null) return '';
    if(typeof v === 'string' && v[0] === '='){ if(depth.n > 30) return new (XC().Err)('#CIRC!'); depth.n++; try{ v = XC().evaluate(v, {row:n, get:(sh, cc, rr) => getFrom(sheetOf(sh) || sid || model.sheet, cc, rr)}); } finally { depth.n--; } }
    if(isIso(v)) return XC().serial(v);
    return v;
  };
  return {val:(r, n, c) => { const v = r[c]; if(typeof v === 'string' && v[0] === '=') return XC().evaluate(v, {row:n, get:(sh, cc, rr) => getFrom(sheetOf(sh), cc, rr)}); return v; }};
}
function cell(model, row, k, ctx){
  // returns {v (raw), d (display), kind, edit:{col,id,field}|null, cls, tip, f (formula text)}
  if(model.kind === 'grid'){
    const r = row.r, raw = r[k];
    const st = (STY[r.sid] || {})[k] || {};
    let v = raw, f = null;
    if(typeof raw === 'string' && raw[0] === '='){ f = raw.replace(/\{r\}/g, row.n); v = ctx.val(r, row.n, k); if(typeof v === 'number' && st.nf === 'date') v = XC().iso(v); }
    const kind = st.nf === 'pct' || st.nf === 'pct1' ? 'pct' : st.nf === 'date' ? 'date' : 'any';
    let d = show(v, kind === 'any' && typeof v === 'number' && Math.abs(v) < 1 && st.nf === 'pct' ? 'pct' : kind);
    const cls = [], sty = [];
    if(st.b) cls.push('b'); if(st.i) cls.push('i');
    if(st.bg) sty.push(`background:color-mix(in srgb,${st.bg} var(--cellmix),var(--paper))`); if(st.fc && !/^#(000|1f1f1f)/.test(st.fc)) sty.push(`color:${st.fc}`);
    if(typeof v === 'number' || st.al === 'r') cls.push('n'); else if(st.al === 'c') cls.push('ctr');
    if(f) cls.push('fx');
    if(v instanceof (XC().Err)) cls.push('err');
    if(typeof v === 'string' && /quá hạn|hết hạn/i.test(v)) cls.push('bad'); else if(typeof v === 'string' && /gia hạn/i.test(v)) cls.push('warn');
    return {v:raw, d, kind, edit:{col:'hsttx', id:r.id, field:k}, cls:cls.join(' '), style:sty.join(';'), f, m:null};
  }
  const usd = model.usd, K = model.K;
  if(row.t === 'total'){
    if(k === 'B') return {d:'Tổng cộng' + (S.q || S.st || S.g ? ' (đang lọc)' : ''), cls:'b'};
    if(row.sub[k] !== undefined) return {v:row.sub[k], d:show(row.sub[k], 'num'), cls:'n b', f:'Tổng các hợp đồng'};
    return {d:''};
  }
  if(row.t === 'gap') return {d:''};
  const g = row.g;
  if(row.t === 'grp'){
    if(['A', 'B', 'C', 'D', 'E', 'Y'].includes(k) || (usd && k === 'T')){
      const fk = usd && k === 'T' ? 'Y' : k; const v = g[fk];
      const fold = k === 'A' ? `<button class="fold" data-fold="${esc(g.id)}" title="Thu gọn / mở các đợt">${row.fold ? '▸' : '▾'}</button>` : '';
      return {v, d:show(v, 'num'), html:fold ? fold + esc(show(v, 'num')) : null, kind:k === 'A' ? 'num' : k === 'E' ? 'any' : 'text', edit:{col:'hsttg', id:g.id, field:fk}, cls:(['A', 'E'].includes(k) ? 'n ' : '') + 'b'};
    }
    if(row.sub[k] !== undefined) return {v:row.sub[k], d:show(row.sub[k], 'num'), cls:'n b', f:`=SUBTOTAL(9, các đợt của HĐ)`};
    if(k === (usd ? 'V' : 'AB')){ const c = groupChecks(g, row); return {d:c.text, tip:c.tip, cls:c.bad ? 'warn' : 'mut2'}; }
    if(k === (usd ? 'S' : 'X')){ const pd = row.R.filter(x => x.r.pend).length, n = row.R.length - pd, p = row.R.filter(x => x.c.st === 'paid').length, o = row.R.filter(x => x.c.st === 'over').length; return {d:n || pd ? `${p}/${n} đợt đã TT${o ? ` · ${o} quá hạn` : ''}${pd ? ` · ${pd} chờ duyệt` : ''}` : '', cls:o ? 'bad' : pd ? 'warn' : 'mut2'}; }
    return {d:''};
  }
  if(row.t === 'rate'){
    if(k === 'C') return {d:'GTHĐ & tỷ lệ HĐ', cls:'i'};
    const map = usd ? {D:'D', F:'F', G:'G', L:'L', M:'M', Q:'Q', T:'Y'} : {D:'D', F:'F', G:'G', H:'H', I:'I', J:'J', K:'K', P:'P', W:'W', Y:'Y'};
    if(!map[k]) return {d:''};
    const fk = 'r' + map[k], v = g[fk], kind = RATE[k] || (usd && k === 'T' ? 'text' : 'text');
    if(kind === 'rule'){ const t = H.ruleText(g.pt || 'cal', g.pn || 42); return {v, d:(v ? v + ' · ' : '') + t, kind:'rule', edit:{col:'hsttg', id:g.id, field:fk, rule:true}, tip:'Quy tắc tính hạn thanh toán mặc định của HĐ – bấm đúp để sửa', cls:'i'}; }
    return {v, d:show(v, kind === 'pctnum' ? 'pctnum' : kind === 'pct' ? 'pct' : 'num'), kind, edit:{col:'hsttg', id:g.id, field:fk}, cls:(typeof v === 'number' ? 'n ' : '') + 'i'};
  }
  // payment row
  const r = row.r, c = row.c;
  const calcKeys = usd ? {O:'oO', Q:'oQ'} : {H:'oH', I:'oI', N:'oN', P:'oP'};
  if(calcKeys[k]){
    const ov = r[calcKeys[k]] !== undefined && r[calcKeys[k]] !== '';
    const v = c[k], isDate = k === 'P' || k === 'Q';
    const f = ov ? 'Giá trị nhập tay (thay công thức) – xóa ô để dùng lại công thức' : formulaText(k, r, g, usd);
    return {v:ov ? r[calcKeys[k]] : '', d:isDate ? show(v, 'date') : (r.kind === 'tu' && (k === 'H' || k === 'I') ? '' : show(v, 'calc0')), kind:isDate ? 'date' : 'num',
      edit:{col:'hsttr', id:r.id, field:calcKeys[k], calc:true}, cls:(isDate ? 'ctr ' : 'n ') + 'calc' + (ov ? ' ov' : '') + (isDate && c.st === 'over' ? ' bad' : ''), f};
  }
  if(k === (usd ? 'S' : 'X')) return {d:c[k], cls:'st st-' + (c.st || 'none'), f:usd ? '=IF(O=0,"",IF(R<>"","Đã thanh toán",IF(Q="","Chưa xác nhận HSTT",IF(Q>=TODAY(),"Trong hạn","Quá hạn …"))))' : '=IF(N=0,"",IF(R<>"","Đã thanh toán",IF(P="",…,IF(P>=TODAY(),"Trong hạn","Quá hạn n ngày"))))'};
  if(k === (usd ? 'V' : 'AB')){ const ch = rowChecks(r, g, c, usd); return {d:ch.text, tip:ch.tip, cls:ch.bad ? 'warn' : 'mut2'}; }
  if(k === 'A' || (k === 'B' && !usd) || (k === 'E')) return {d:''};
  if(usd && k === 'B') return {d:''};
  const a = ADDED[model.sheet].find(x => x.k === k);
  const fk = usd && k === 'U' ? 'Z' : k;
  const kind = a ? a.kind : (K[k] || 'text');
  const v = r[fk];
  let d = show(v, kind === 'pct' ? 'pct' : 'num');
  const cls = [];
  if(typeof v === 'number' && kind !== 'pct') cls.push('n'); if(kind === 'pct') cls.push('ctr'); if(kind === 'date' || isIso(v)) cls.push('ctr');
  if(['C'].includes(k)) cls.push('lbl');
  if(r.flags && r.flags[fk]) cls.push('flag');
  return {v, d, kind, edit:{col:'hsttr', id:r.id, field:fk}, cls:cls.join(' '), opts:a && a.opts, tip:r.flags && r.flags[fk]};
}
function formulaText(k, r, g, usd){
  if(usd) return k === 'O' ? (r.kind === 'tu' ? '=F' : '=G-L-M-N') : `=P + ${H.ruleText(H.rule(r, g).t, H.rule(r, g).n)}`;
  if(k === 'H') return r.kind === 'tu' ? '(tạm ứng: không tính VAT)' : '=ROUND(G*W,0)';
  if(k === 'I') return r.kind === 'tu' ? '' : '=G+H';
  if(k === 'N') return r.kind === 'tu' ? '=F' : '=I-J-K-L';
  if(k === 'P'){ const {t, n} = H.rule(r, g); return t === 'wd' ? `=WORKDAY(O,${n - 1},Holiday) · ${n} ngày làm việc` : t === 'roll' ? `=WORKDAY(O+${n - 1},1,Holiday) · ${n} ngày, rơi ngày nghỉ thì lùi` : `=O+${n} · ${n} ngày lịch`; }
  return '';
}
const pctOf = v => typeof v === 'number' && v > 0 && v < 1 ? v : null;
function rowChecks(r, g, c, usd){
  const out = [], N = H.N;
  if(usd) return {text:(r.chk || []).join(' · '), tip:(r.chk || []).join('\n'), bad:(r.chk || []).some(x => /⚠/.test(x))};
  const G0 = N(r.G), I0 = N(c.I);
  if(r.kind === 'dot' && G0 > 0){
    const rj = pctOf(g.rJ), rk = pctOf(g.rK);
    if(rj){ const J = N(r.J); if(!J) out.push(`⚠ Chưa giữ lại (HĐ ${Math.round(rj * 1000) / 10}%)`); else if(Math.abs(J - rj * G0) > 2 && Math.abs(J - rj * I0) > 2) out.push(`ℹ Giữ lại ${(J / G0 * 100).toFixed(2)}% GTHT (HĐ ${Math.round(rj * 1000) / 10}%)`); }
    if(rk){ const Kk = N(r.K); const all = H.rows(g.id); const adv = all.filter(x => x.kind === 'tu').reduce((s, x) => s + N(x.F), 0); const recBefore = all.filter(x => (x.ord || 0) < (r.ord || 0)).reduce((s, x) => s + N(x.K), 0);
      if(adv > 0 && !Kk && recBefore < adv) out.push(`⚠ Chưa thu hồi tạm ứng (HĐ ${Math.round(rk * 1000) / 10}%)`);
      if(Kk && recBefore + Kk > adv + 2 && adv > 0) out.push('⚠ Thu hồi vượt số đã tạm ứng');
      if(Kk && adv > 0 && Math.abs(Kk - rk * G0) > 2 && Math.abs(Kk - rk * I0) > 2 && Math.abs(recBefore + Kk - adv) > 2) out.push(`ℹ Thu hồi ${(Kk / G0 * 100).toFixed(2)}% GTHT`); }
    const w = N(r.W); if(w && ![0.05, 0.08, 0.1, 0].includes(Math.round(w * 1000) / 1000)) out.push('⚠ Thuế suất lạ');
  }
  if(r.R && c.P && isIso(r.R) && r.R > c.P) out.push(`ℹ Chuyển tiền trễ ${A.diff(c.P, r.R)} ngày`);
  (r.chk || []).forEach(x => out.push(x));
  return {text:out.join(' · '), tip:out.join('\n'), bad:out.some(x => /⚠/.test(x))};
}
function groupChecks(g, row){
  const N = H.N, s = H.sum(g.id), out = [];
  const val = typeof g.E === 'number' ? g.E : (typeof g.rG === 'number' ? g.rG : null);
  if(val && s.G > val + 1 && !/đơn giá/i.test(String(g.E))) out.push(`⚠ Lũy kế GTHT vượt GTHĐ ${XC().fmtNum(s.G - val)}`);
  if(val && s.G) out.push(`Lũy kế ${Math.round(s.G / val * 1000) / 10}% GTHĐ`);
  const rec = row.R.reduce((t, x) => t + N(g.sheet === 'usd' ? x.r.M : x.r.K), 0);
  if(s.adv) out.push(`TU còn phải thu hồi ${XC().fmtNum(s.adv - rec)}`);
  return {text:out.join(' · '), tip:out.join('\n'), bad:out.some(x => /⚠/.test(x))};
}

/* ---------------- colours: column bands like the workbook's groups, one hue per contract ---------------- */
const BAND = {A:'id', B:'id', C:'id', D:'id', E:'id', F:'adv', G:'val', H:'val', I:'val', J:'ded', K:'ded', L:'ded', M:'ded', N:'pay', O:'date', P:'date', Q:'date', R:'date', S:'inv', T:'inv', U:'inv', V:'inv', W:'st', X:'st', Y:'note', Z:'add', AA:'add', AB:'add'};
const HUES = ['#4f7cff', '#13a38b', '#e0782f', '#9b5de5', '#e04f7a', '#2fa4d9', '#7aa31a', '#d4a106', '#5c6ac4', '#c2452d', '#119da4', '#8f5f3a'];
const hueOf = g => HUES[((g.A || g.ord / 10 || 1) - 1) % HUES.length];
/* ---------------- render ---------------- */
let model = null, sel = {r:1, c:2}, anchor = null, editor = null, wrapEl = null, rootEl = null;
function render(box){
  if(!META) return;
  const sheets = META.sheets.filter(s => !s.hidden);
  const isHist = S.sheet === 'log';
  if(!isHist) model = (META.sheets.find(s => s.id === S.sheet) || {}).kind === 'pay' ? payModel(S.sheet) : gridModel(S.sheet);
  const kp = kpis();
  box.innerHTML = `<div class="vhead"><div><h1>Theo dõi HSTT nhà thầu phụ</h1><p>Bố cục như file Excel <i>${esc(META.source)}</i>: sửa trực tiếp trong ô, công thức tự tính (VAT, đề nghị TT, hạn TT theo ngày lịch / ngày làm việc / lùi ngày nghỉ, tình trạng). Mọi chỉnh sửa đều được ghi lịch sử.</p></div><span class="sp"></span>
    <button class="btn pri" id="scan">⬆ Nạp HSTT (bản scan)</button><button class="btn" id="xls">Xuất Excel</button></div>
    <div class="kpis hk">${kp.map(k => `<button class="kpi ${k.cls} ${S.st === k.st ? 'on' : ''}" data-st="${k.st}"><b>${k.n}</b><span>${esc(k.t)}</span><small>${esc(k.sub)}</small></button>`).join('')}</div>
    ${pendBar()}
    <div class="xbar">${isHist ? '' : `<span class="nbx" id="nbx">${esc(addr())}</span><span class="fxl">fx</span><input class="fxi" id="fxi" spellcheck="false" autocomplete="off"><button class="btn sm ghost" id="hc" title="Lịch sử của ô đang chọn">🕘 Lịch sử ô</button>`}</div>
    <div class="xtools">${isHist ? histTools() : `<input class="f sm" id="q" placeholder="Tìm trong sheet…" value="${esc(S.q)}">
      ${model.kind === 'pay' ? `<select class="f sm" id="gsel"><option value="">Tất cả hợp đồng</option>${H.groups(S.sheet).map(g => `<option value="${esc(g.id)}" ${S.g === g.id ? 'selected' : ''}>${esc((g.B || '') + ' – ' + (g.C || ''))}</option>`).join('')}</select>
      <select class="f sm" id="stsel"><option value="">Mọi tình trạng</option>${[['over', 'Quá hạn'], ['soon', 'Đến hạn ≤ 7 ngày'], ['unconf', 'Chưa xác nhận HSTT'], ['appr', 'Đã duyệt – chờ chuyển tiền'], ['unpaid', 'Chưa thanh toán'], ['paid', 'Đã thanh toán']].map(([v, t]) => `<option value="${v}" ${S.st === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <label class="chk"><input type="checkbox" id="hd" ${S.hideDone ? 'checked' : ''}> Ẩn HĐ đã TT hết</label>${S.sheet === 'vnd' ? `<label class="chk"><input type="checkbox" id="tuv" ${S.tuv ? 'checked' : ''}> Hiện cột ngày/tháng/năm HĐ</label>` : ''}
      <span class="sp"></span><button class="btn sm" id="addRow">+ Đợt</button><button class="btn sm" id="addGrp">+ Hợp đồng</button>` :
      `<span class="mut">${esc(model.M.title || '')}${model.M.note ? ' · ' + esc(model.M.note) : ''}</span><span class="sp"></span><button class="btn sm" id="addRow">+ Dòng</button>`}<button class="btn sm ghost" id="delRow" title="Xóa dòng đang chọn">Xóa dòng</button>`}</div>
    <div class="xwrap" id="xw" tabindex="0">${isHist ? histTable() : table(model)}</div>
    <div class="stabs" role="tablist">${sheets.map(s => `<button role="tab" class="${S.sheet === s.id ? 'on' : ''}" data-sheet="${s.id}">${esc(s.name)}</button>`).join('')}<button role="tab" class="${isHist ? 'on' : ''}" data-sheet="log">🕘 Lịch sử chỉnh sửa</button></div>`;
  wrapEl = A.$('#xw', box); rootEl = box;
  bind(box);
  if(!isHist){ fixSticky(); paintSel(); }
}
function kpis(){
  const out = {over:[0, 0], soon:[0, 0], unconf:[0, 0], appr:[0, 0], unpaid:[0, 0]}, today = A.today();
  A.list('hsttr').forEach(r => { const g = A.byId('hsttg', r.g); if(!g) return; const c = H.calc(r, g), v = H.N(r.sheet === 'usd' ? c.O : c.N), due = r.sheet === 'usd' ? c.Q : c.P;
    if(!c.st || c.st === 'pend') return; const add = k => { out[k][0]++; out[k][1] += r.sheet === 'usd' ? 0 : v; };
    if(c.st === 'over') add('over'); if(c.st !== 'paid' && c.st !== 'over' && due && A.diff(today, due) <= 7) add('soon');
    if(c.st === 'unconf') add('unconf'); if(c.st === 'appr') add('appr'); if(c.st !== 'paid') add('unpaid'); });
  const f = v => XC() ? XC().fmtNum(v) + ' đ' : '';
  return [{st:'over', t:'Quá hạn thanh toán', n:out.over[0], sub:f(out.over[1]), cls:out.over[0] ? 'red' : ''}, {st:'soon', t:'Đến hạn trong 7 ngày', n:out.soon[0], sub:f(out.soon[1]), cls:out.soon[0] ? 'och' : ''},
    {st:'unconf', t:'Chưa xác nhận HSTT', n:out.unconf[0], sub:'có số liệu, chưa có ngày nhận HS', cls:''}, {st:'appr', t:'Đã duyệt – chờ chuyển tiền', n:out.appr[0], sub:f(out.appr[1]), cls:''},
    {st:'unpaid', t:'Chưa thanh toán', n:out.unpaid[0], sub:f(out.unpaid[1]), cls:''}];
}
function table(m){
  let left = 46; const fz = [];
  m.cols.forEach((c, i) => { if(i < m.frozen){ fz[i] = left; left += c.w; } });
  const band = k => m.kind === 'pay' && BAND[k] ? 'bd-' + BAND[k] : '';
  const th = (c, i) => `<th class="xcl ${band(c.k)} ${i < m.frozen ? 'fz' : ''} ${c.added ? 'added' : ''}" data-ci="${i}" style="${i < m.frozen ? `left:${fz[i]}px` : ''}">${c.k}<i class="rz" data-rz="${c.k}"></i></th>`;
  const tw = 46 + m.cols.reduce((s, c) => s + c.w, 0);
  let h = `<table class="xl" id="xt" style="width:${tw}px"><colgroup><col style="width:46px">${m.cols.map(c => `<col style="width:${c.w}px">`).join('')}</colgroup><thead><tr class="letters"><th class="rn corner" data-all="1"></th>${m.cols.map(th).join('')}</tr>`;
  // header rows from the workbook (merges inside the visible columns)
  const idx = new Map(m.cols.map((c, i) => [c.k, i]));
  const cover = new Set();
  (m.head || []).forEach((hr, ri) => {
    h += `<tr class="hd"><th class="rn">${m.M && m.M.headRows ? m.M.headRows[ri] : ri + 1}</th>`;
    m.cols.forEach((c, ci) => {
      if(cover.has(ri + ':' + ci)) return;
      const cell = hr.find(x => x.c === c.k) || {v:''};
      let rs = 1, cs = 1; if(cell.m){ rs = cell.m[0]; cs = cell.m[1]; let k = 0; for(let j = ci; j < m.cols.length && k < cell.m[1]; j++) k++; cs = Math.min(cs, m.cols.length - ci); for(let a = 0; a < rs; a++) for(let b = 0; b < cs; b++) if(a || b) cover.add((ri + a) + ':' + (ci + b)); }
      const st = cell.s || {};
      h += `<th class="${band(c.k)} ${ci < m.frozen ? 'fz' : ''} ${cell.added ? 'added' : ''}" ${rs > 1 ? `rowspan="${rs}"` : ''} ${cs > 1 ? `colspan="${cs}"` : ''} style="${ci < m.frozen ? `left:${fz[ci]}px;` : ''}${st.bg ? `background:color-mix(in srgb,${st.bg} var(--cellmix),var(--xhead))` : ''}">${esc(cell.v)}</th>`;
    });
    h += '</tr>';
  });
  h += '</thead><tbody>';
  const ctx = m.kind === 'grid' ? gridCtx(m) : null;
  const hrows = (m.head || []).length;
  const gcover = new Set();
  m.rows.forEach((row, ri) => {
    const cls = row.t === 'grid' ? '' : 'r-' + row.t + (row.t === 'row' ? ' k-' + (row.r.kind || 'dot') + (row.c.st ? ' s-' + row.c.st : '') : '');
    const hue = row.g ? hueOf(row.g) : '';
    h += `<tr class="${cls}" data-ri="${ri}" ${hue ? `style="--gh:${hue}"` : ''}><th class="rn" data-row="${ri}">${row.t === 'grid' ? row.n : hrows + 1 + ri}</th>`;
    m.cols.forEach((c, ci) => {
      if(gcover.has(ri + ':' + ci)) return;
      if(row.t === 'gap'){ h += `<td class="gapc ${ci < m.frozen ? 'fz' : ''}" style="${ci < m.frozen ? `left:${fz[ci]}px` : ''}" data-r="${ri}" data-c="${ci}"></td>`; return; }
      const x = cell(m, row, c.k, ctx);
      let span = '';
      if(m.kind === 'grid'){ const mg = row.r.m || ((STY.__m[row.r.sid] || {})[c.k]); if(mg && (mg[0] > 1 || mg[1] > 1)){ const rs = Math.min(mg[0], m.rows.length - ri), cs = Math.min(mg[1], m.cols.length - ci); span = `${rs > 1 ? `rowspan="${rs}"` : ''} ${cs > 1 ? `colspan="${cs}"` : ''}`; for(let a = 0; a < rs; a++) for(let b = 0; b < cs; b++) if(a || b) gcover.add((ri + a) + ':' + (ci + b)); } }
      const tip = x.tip || (typeof x.d === 'string' && x.d.length > 14 ? x.d : '');
      h += `<td class="${x.cls || ''} ${band(c.k)} ${ci < m.frozen ? 'fz' : ''} ${x.edit ? '' : 'ro'}" ${span} data-r="${ri}" data-c="${ci}" style="${ci < m.frozen ? `left:${fz[ci]}px;` : ''}${x.style || ''}" ${tip ? `title="${esc(tip)}"` : ''}><div class="cv">${x.html || esc(x.d ?? '')}</div></td>`;
    });
    h += '</tr>';
  });
  if(!m.rows.length || (m.kind === 'pay' && m.rows.length === 1)) h += `<tr><td colspan="${m.cols.length + 1}"><div class="empty">${A.dbState === 'off' ? 'Cần kết nối kho dữ liệu dùng chung để xem bảng.' : m.kind === 'pay' ? 'Chưa có hợp đồng nào trong sheet này – bấm “+ Hợp đồng”.' : 'Sheet trống – bấm “+ Dòng”.'}</div></td></tr>`;
  return h + '</tbody></table>';
}
function fixSticky(){
  const t = A.$('#xt', rootEl); if(!t) return;
  let top = 0; A.$$('thead tr', t).forEach(tr => { A.$$('th', tr).forEach(th => { th.style.top = top + 'px'; }); top += tr.getBoundingClientRect().height; });
}

/* ---------------- selection & editing ---------------- */
const tdAt = (r, c) => wrapEl && wrapEl.querySelector(`td[data-r="${r}"][data-c="${c}"]`);
function addr(){
  if(!model) return '';
  const c = model.cols[sel.c]; const row = model.rows[sel.r]; if(!c || !row) return '';
  return c.k + (row.t === 'grid' ? row.n : (model.head.length + 1 + sel.r));
}
function curCell(){ const row = model && model.rows[sel.r], c = model && model.cols[sel.c]; if(!row || !c || row.t === 'gap') return null; return {row, col:c, x:cell(model, row, c.k, model.kind === 'grid' ? gridCtx(model) : null)}; }
function paintSel(scroll){
  if(!wrapEl || !model) return;
  wrapEl.querySelectorAll('td.sel, td.ins').forEach(t => t.classList.remove('sel', 'ins'));
  const a = anchor || sel, r1 = Math.min(a.r, sel.r), r2 = Math.max(a.r, sel.r), c1 = Math.min(a.c, sel.c), c2 = Math.max(a.c, sel.c);
  if(r1 !== r2 || c1 !== c2) for(let r = r1; r <= r2; r++) for(let c = c1; c <= c2; c++){ const t = tdAt(r, c); if(t) t.classList.add('ins'); }
  const td = tdAt(sel.r, sel.c); if(td){ td.classList.add('sel'); if(scroll) scrollInto(td); }
  wrapEl.querySelectorAll('th.hi').forEach(t => t.classList.remove('hi'));
  const rn = wrapEl.querySelector(`th.rn[data-row="${sel.r}"]`); if(rn) rn.classList.add('hi');
  const cl = wrapEl.querySelector(`th.xcl[data-ci="${sel.c}"]`); if(cl) cl.classList.add('hi');
  const nb = A.$('#nbx', rootEl); if(nb) nb.textContent = addr() + (r1 !== r2 || c1 !== c2 ? ` (${r2 - r1 + 1}×${c2 - c1 + 1})` : '');
  const fx = A.$('#fxi', rootEl), cc = curCell();
  if(fx && document.activeElement !== fx){ fx.value = cc ? fxText(cc.x) : ''; fx.readOnly = !(cc && cc.x.edit && !cc.x.edit.rule); fx.title = cc && cc.x.tip ? cc.x.tip : ''; }
}
function fxText(x){
  if(x.edit && x.edit.calc) return x.v !== '' && x.v != null ? rawText(x.v, x.kind) : (x.f || '');
  if(x.f) return x.f;                       // grid formula (with this row's number)
  if(x.edit) return rawText(x.v, x.kind);
  return x.d || '';
}
function scrollInto(td){
  const w = wrapEl, rb = td.getBoundingClientRect(), wb = w.getBoundingClientRect();
  const head = A.$('thead', w).getBoundingClientRect().height, fzw = [...A.$$('th.fz', A.$('thead tr', w))].reduce((s, t) => s + t.getBoundingClientRect().width, 46);
  if(rb.top < wb.top + head) w.scrollTop -= (wb.top + head - rb.top) + 2; else if(rb.bottom > wb.bottom - 14) w.scrollTop += rb.bottom - wb.bottom + 16;
  if(!td.classList.contains('fz')){ if(rb.left < wb.left + fzw) w.scrollLeft -= (wb.left + fzw - rb.left) + 2; else if(rb.right > wb.right - 14) w.scrollLeft += rb.right - wb.right + 16; }
}
function move(dr, dc, extend){
  if(!model) return;
  if(extend && !anchor) anchor = {...sel}; if(!extend) anchor = null;
  let r = sel.r + dr, c = sel.c + dc;
  r = Math.max(0, Math.min(model.rows.length - 1, r)); c = Math.max(0, Math.min(model.cols.length - 1, c));
  // skip gap rows
  let guard = 0; while(model.rows[r] && model.rows[r].t === 'gap' && guard++ < 5){ r += dr >= 0 ? 1 : -1; r = Math.max(0, Math.min(model.rows.length - 1, r)); }
  sel = {r, c}; paintSel(true);
}
function startEdit(init){
  const cc = curCell(); if(!cc || !cc.x.edit) return;
  if(cc.x.edit.rule) return editRule(cc.row.g);
  const td = tdAt(sel.r, sel.c); if(!td) return;
  closeEditor(false);
  const w = wrapEl, rb = td.getBoundingClientRect(), wb = w.getBoundingClientRect();
  let el;
  if(cc.x.opts){ el = document.createElement('select'); el.innerHTML = `<option value=""></option>` + cc.x.opts.map(o => `<option ${o === cc.x.v ? 'selected' : ''}>${esc(o)}</option>`).join(''); }
  else { el = document.createElement('textarea'); el.value = init !== undefined ? init : (cc.x.f && !cc.x.edit.calc ? cc.x.f : rawText(cc.x.v, cc.x.kind)); el.rows = 1; }
  el.className = 'xed';
  Object.assign(el.style, {left:(rb.left - wb.left + w.scrollLeft) + 'px', top:(rb.top - wb.top + w.scrollTop) + 'px', minWidth:Math.max(rb.width, 120) + 'px', minHeight:rb.height + 'px'});
  w.appendChild(el); el.focus(); if(el.setSelectionRange && init === undefined) el.setSelectionRange(el.value.length, el.value.length);
  if(el.tagName === 'TEXTAREA'){ const fit = () => { el.style.height = 'auto'; el.style.height = Math.max(rb.height, el.scrollHeight) + 'px'; }; el.addEventListener('input', fit); fit(); }
  editor = {el, r:sel.r, c:sel.c, cc};
  el.addEventListener('keydown', e => {
    if(e.key === 'Escape'){ e.preventDefault(); closeEditor(false); wrapEl.focus(); }
    else if(e.key === 'Enter' && !e.altKey && !e.shiftKey && el.tagName === 'TEXTAREA'){ e.preventDefault(); closeEditor(true).then(() => { move(1, 0); wrapEl.focus(); }); }
    else if(e.key === 'Enter' && el.tagName === 'SELECT'){ e.preventDefault(); closeEditor(true).then(() => { move(1, 0); wrapEl.focus(); }); }
    else if(e.key === 'Tab'){ e.preventDefault(); closeEditor(true).then(() => { move(0, e.shiftKey ? -1 : 1); wrapEl.focus(); }); }
    e.stopPropagation();
  });
  if(el.tagName === 'SELECT') el.addEventListener('change', () => closeEditor(true).then(() => wrapEl.focus()));
  el.addEventListener('blur', () => setTimeout(() => { if(editor && editor.el === el) closeEditor(true); }, 0));
}
async function closeEditor(commit){
  if(!editor) return; const ed = editor; editor = null;
  const val = ed.el.value; ed.el.remove();
  if(!commit) return;
  await commitCell(ed.cc, val);
}
async function commitCell(cc, text, src = 'edit'){
  const e = cc.x.edit; if(!e) return;
  const kind = cc.x.kind === 'num' || cc.x.kind === 'any' ? cc.x.kind : cc.x.kind;
  let v = parseFor(kind || 'any', text);
  if(e.calc && typeof v === 'string' && v && cc.x.kind === 'num'){ const n = XC().parseNum(v); if(n !== null) v = n; }
  const old = cc.x.v === undefined ? '' : cc.x.v;
  if(String(v ?? '') === String(old ?? '') || (cc.x.f && !e.calc && String(text).trim() === cc.x.f)) return;
  if(typeof v === 'string' && v[0] === '=' && cc.row.t !== 'grid'){
    const r = XC().evaluate(v, {row:0, get:() => 0}); if(typeof r === 'number') v = r; else { A.toast('Ô này chỉ nhận số liệu hoặc phép tính số (VD: =52500000*2).'); return; }
  }
  await writeMany([{col:e.col, id:e.id, field:e.field, value:v, old, cell:addr(), label:rowLabel(cc.row), sheet:S.sheet}], src);
}
function rowLabel(row){
  if(!row) return '';
  if(row.t === 'grid') return `${(META.sheets.find(s => s.id === S.sheet) || {}).name} – dòng ${row.n}`;
  const g = row.g; const base = `${g.B || ''} ${g.C ? '(' + g.C + ')' : ''}`.trim();
  return row.t === 'grp' ? base : row.t === 'rate' ? base + ' – GTHĐ & tỷ lệ' : base + ' – ' + (row.r.C || 'đợt');
}
function rangeCells(){
  const a = anchor || sel; const r1 = Math.min(a.r, sel.r), r2 = Math.max(a.r, sel.r), c1 = Math.min(a.c, sel.c), c2 = Math.max(a.c, sel.c);
  const ctx = model.kind === 'grid' ? gridCtx(model) : null; const out = [];
  for(let r = r1; r <= r2; r++){ const line = []; for(let c = c1; c <= c2; c++){ const row = model.rows[r]; line.push(row && row.t !== 'gap' ? {row, ci:c, x:cell(model, row, model.cols[c].k, ctx)} : null); } out.push(line); }
  return out;
}
async function clearSel(){
  const list = []; rangeCells().flat().forEach(z => { if(z && z.x.edit && !z.x.edit.rule && z.x.v !== '' && z.x.v !== undefined && z.x.v !== null) list.push({col:z.x.edit.col, id:z.x.edit.id, field:z.x.edit.field, value:'', old:z.x.v, cell:model.cols[z.ci].k, label:rowLabel(z.row), sheet:S.sheet}); });
  if(list.length) await writeMany(list, 'clear');
}
function copySel(e){
  const txt = rangeCells().map(l => l.map(z => z ? (typeof z.x.v === 'number' ? String(z.x.v) : (z.x.d ?? '')).replace(/\t|\n/g, ' ') : '').join('\t')).join('\n');
  if(e && e.clipboardData){ e.clipboardData.setData('text/plain', txt); e.preventDefault(); } else if(navigator.clipboard) navigator.clipboard.writeText(txt).catch(() => {});
  A.toast('Đã chép vùng chọn');
}
async function pasteText(t){
  const lines = t.replace(/\r/g, '').replace(/\n$/, '').split('\n').map(l => l.split('\t'));
  const ctx = model.kind === 'grid' ? gridCtx(model) : null; const list = [];
  lines.forEach((l, i) => l.forEach((s, j) => {
    const row = model.rows[sel.r + i], col = model.cols[sel.c + j]; if(!row || !col || row.t === 'gap') return;
    const x = cell(model, row, col.k, ctx); if(!x.edit || x.edit.rule) return;
    let v = parseFor(x.kind || 'any', s); const old = x.v ?? ''; if(String(v) === String(old)) return;
    list.push({col:x.edit.col, id:x.edit.id, field:x.edit.field, value:v, old, cell:col.k, label:rowLabel(row), sheet:S.sheet});
  }));
  if(list.length){ await writeMany(list, 'paste'); A.toast(`Đã dán ${list.length} ô`); }
}
async function doUndo(){
  const last = undo.pop(); if(!last) return A.toast('Không còn thao tác để hoàn tác');
  await writeMany(last.map(x => ({...x, value:x.old, old:x.value})), 'undo');
  A.toast('Đã hoàn tác');
}

/* ---------------- rows: add / delete ---------------- */
async function addRow(kind){
  if(!model) return;
  const row = model.rows[sel.r];
  if(model.kind === 'grid'){
    const L = model.list, i = row && row.t === 'grid' ? L.indexOf(row.r) : L.length - 1;
    const a = L[i] ? L[i].ord || 0 : 0, b = L[i + 1] ? L[i + 1].ord : a + 20;
    const id = await A.save('hsttx', null, {sheet:S.sheet, ord:(a + b) / 2});
    await logOnly({path:'hsttx/' + id, field:'(dòng)', label:'Thêm dòng', old:'', new:'(dòng mới)', src:'add'});
    return;
  }
  const g = row && row.g ? row.g : H.groups(S.sheet).slice(-1)[0];
  if(!g) return A.toast('Chưa có hợp đồng – bấm “+ Hợp đồng”.');
  const R = H.rows(g.id);
  const after = row && row.t === 'row' ? row.r : R[R.length - 1];
  const i = after ? R.indexOf(after) : -1;
  const a = after ? after.ord || 0 : 0, b = R[i + 1] ? R[i + 1].ord : a + 20;
  const nDot = R.filter(r => r.kind === 'dot').length + 1;
  const lastDot = [...R].reverse().find(r => r.kind === 'dot');
  const k = kind || 'dot';
  const tuRule = R.find(r => r.kind === 'tu' && r.pt);
  const data = {sheet:S.sheet, g:g.id, ord:(a + b) / 2, kind:k, C:k === 'tu' ? 'Tạm ứng' : k === 'gl' ? 'Giữ lại' : `Đợt ${nDot}`};
  if(S.sheet === 'vnd' && k !== 'tu') data.W = lastDot && lastDot.W !== undefined ? lastDot.W : (typeof g.rW === 'number' ? g.rW : 0.08);
  if(k === 'tu' && tuRule){ data.pt = tuRule.pt; data.pn = tuRule.pn; }
  else if(lastDot && lastDot.pt){ data.pt = lastDot.pt; data.pn = lastDot.pn; }
  const id = await A.save('hsttr', null, data);
  await logOnly({path:'hsttr/' + id, field:'(dòng)', label:`${g.B || g.C} – ${data.C}`, old:'', new:'Thêm ' + data.C, src:'add'});
  A.toast(`Đã thêm “${data.C}” vào ${g.B || g.C}`);
}
async function delRow(){
  const row = model && model.rows[sel.r]; if(!row) return;
  if(row.t === 'grid' || row.t === 'row'){
    const col = row.t === 'grid' ? 'hsttx' : 'hsttr', doc = row.r;
    if(!(await A.confirm(`Xóa ${rowLabel(row)}? Có thể khôi phục lại từ Lịch sử chỉnh sửa.`, 'Xóa'))) return;
    await A.del(col, doc.id);
    await logOnly({path:col + '/' + doc.id, field:'(dòng)', label:rowLabel(row), old:JSON.stringify(A.strip(doc)), new:'', src:'delete'});
    return;
  }
  if(row.t === 'grp' || row.t === 'rate'){
    const g = row.g, R = H.rows(g.id);
    if(!(await A.confirm(`Xóa hợp đồng ${g.B || ''} ${g.C || ''} cùng ${R.length} đợt? Có thể khôi phục từ Lịch sử chỉnh sửa.`, 'Xóa HĐ'))) return;
    for(const r of R) await A.del('hsttr', r.id);
    await A.del('hsttg', g.id);
    await logOnly({path:'hsttg/' + g.id, field:'(hợp đồng)', label:`${g.B || ''} ${g.C || ''}`, old:JSON.stringify({__grp:A.strip(g), rows:R.map(r => ({id:r.id, ...A.strip(r)}))}), new:'', src:'delete'});
  }
}
function editGroup(g){
  const usd = S.sheet === 'usd';
  const C = A.list('contracts').filter(c => /phụ|dịch vụ|mua sắm/i.test(c.type || '') || c.src);
  const m = A.modal({title:g ? 'Sửa hợp đồng' : 'Thêm hợp đồng vào ' + (usd ? 'LLM-NTP (USD)' : 'LLM-NTP (VND)'), wide:true, body:`<div class="form">
    ${g ? '' : `<label class="fl w3"><span>Lấy thông tin từ danh sách HĐ (tùy chọn)</span><select class="f" id="pick"><option value="">—</option>${C.map(c => `<option value="${esc(c.id)}">${esc((c.abbr || c.party || '') + ' – ' + (c.no || ''))}</option>`).join('')}</select></label>`}
    <label class="fl"><span>Nhà thầu (tên ngắn)</span><input class="f" name="B" value="${esc(g ? g.B || '' : '')}"></label>
    <label class="fl"><span>Số hợp đồng</span><input class="f" name="C" value="${esc(g ? g.C || '' : '')}"></label>
    <label class="fl"><span>Giá HĐ chưa thuế ${usd ? '(USD)' : ''}</span><input class="f" name="E" value="${esc(g ? rawText(g.E) : '')}" placeholder="số hoặc “Theo đơn giá”"></label>
    <label class="fl w3"><span>Nội dung hợp đồng</span><textarea class="f" name="D">${esc(g ? g.D || '' : '')}</textarea></label>
    <label class="fl"><span>Tạm ứng (% hoặc “Không”)</span><input class="f" name="rF" value="${esc(g ? rawText(g.rF, 'pctnum') : '')}"></label>
    <label class="fl"><span>Giữ lại (%)</span><input class="f" name="r${usd ? 'L' : 'J'}" value="${esc(g ? rawText(g[usd ? 'rL' : 'rJ'], 'pctnum') : '')}"></label>
    <label class="fl"><span>Thu hồi tạm ứng (% mỗi đợt)</span><input class="f" name="r${usd ? 'M' : 'K'}" value="${esc(g ? rawText(g[usd ? 'rM' : 'rK'], 'pctnum') : '')}"></label>
    ${usd ? '' : `<label class="fl"><span>Thuế suất GTGT mặc định</span><input class="f" name="rW" value="${esc(g ? rawText(g.rW, 'pct') : '8%')}"></label>`}
    <label class="fl"><span>Hạn thanh toán – cách tính</span><select class="f" name="pt">${[['cal', 'Ngày lịch'], ['wd', 'Ngày làm việc (ngày nhận HS là ngày 1)'], ['roll', 'Ngày lịch, rơi ngày nghỉ thì lùi']].map(([v, t]) => `<option value="${v}" ${(g ? g.pt : 'cal') === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <label class="fl"><span>Số ngày</span><input class="f" type="number" min="0" name="pn" value="${esc(g ? g.pn : 42)}"></label>
    <label class="fl w3"><span>Ghi chú</span><input class="f" name="Y" value="${esc(g ? g.Y || '' : '')}"></label></div>
    <p class="note">Quy tắc hạn TT ở đây là mặc định cho các đợt mới; từng đợt có thể có quy tắc riêng (ví dụ tạm ứng 7 ngày làm việc) – bấm đúp vào ô P của đợt đó.</p>`,
    foot:`<span style="flex:1"></span><button class="btn" data-x>Hủy</button><button class="btn pri" data-ok>Lưu</button>`});
  const pick = A.$('#pick', m.el);
  if(pick) pick.onchange = () => { const c = A.byId('contracts', pick.value); if(!c) return; const set = (n, v) => { const x = A.$(`[name=${n}]`, m.el); if(x && !x.value && v !== undefined && v !== null) x.value = v; };
    set('B', c.abbr || c.party); set('C', c.no); set('D', c.name); set('E', (String(c.value || '').match(/^[\d.]+/) || [''])[0]); if(typeof c.advance === 'number') set('rF', c.advance * 100 + '%'); if(typeof c.retention === 'number') set('rJ', c.retention * 100 + '%'); if(c.payDays) A.$('[name=pn]', m.el).value = c.payDays; if(/làm việc/i.test(c.dayType || '')) A.$('[name=pt]', m.el).value = 'wd'; };
  A.$('[data-ok]', m.el).onclick = async () => {
    const f = A.formData(m.el); if(!f.B && !f.C) return A.toast('Nhập tên nhà thầu hoặc số HĐ');
    const data = {B:f.B, C:f.C, D:f.D, E:parseFor('any', f.E), rF:parseFor('pctnum', f.rF), pt:f.pt, pn:+f.pn || 0, Y:f.Y};
    if(usd){ data.rL = parseFor('pctnum', f.rL); data.rM = parseFor('pctnum', f.rM); } else { data.rJ = parseFor('pctnum', f.rJ); data.rK = parseFor('pctnum', f.rK); data.rW = parseFor('pct', f.rW); }
    if(g){ const list = Object.entries(data).filter(([k, v]) => String(v ?? '') !== String(g[k] ?? '')).map(([k, v]) => ({col:'hsttg', id:g.id, field:k, value:v, old:g[k] ?? '', cell:k, label:`${g.B || ''} ${g.C || ''}`})); if(list.length) await writeMany(list); m.close(); return; }
    const G = H.groups(S.sheet); const ord = (G.length ? Math.max(...G.map(x => x.ord || 0)) : 0) + 10;
    const id = await A.save('hsttg', null, {...data, sheet:S.sheet, ord, A:G.length + 1});
    await A.save('hsttr', null, {sheet:S.sheet, g:id, ord:10, kind:'dot', C:'Đợt 1', ...(usd ? {} : {W:data.rW || 0.08})});
    await logOnly({path:'hsttg/' + id, field:'(hợp đồng)', label:`${data.B} ${data.C}`, old:'', new:'Thêm hợp đồng', src:'add'});
    S.g = ''; m.close(); A.toast('Đã thêm hợp đồng');
  };
}
function editRule(g, r){
  const cur = r ? H.rule(r, g) : {t:g.pt || 'cal', n:g.pn || 42};
  const m = A.modal({title:'Quy tắc tính hạn thanh toán' + (r ? ` – ${r.C || ''}` : ` – ${g.B || g.C}`), body:`<div class="form">
    <label class="fl w2"><span>Cách tính</span><select class="f" name="pt">${[['cal', 'Ngày lịch: hạn = ngày nhận HS + n'], ['wd', 'Ngày làm việc: ngày nhận HS là ngày 1, trừ T7, CN, ngày lễ (sheet Holiday)'], ['roll', 'Ngày lịch, rơi T7/CN/ngày lễ thì lùi sang ngày làm việc kế tiếp']].map(([v, t]) => `<option value="${v}" ${cur.t === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <label class="fl"><span>Số ngày (n)</span><input class="f" type="number" min="0" name="pn" value="${esc(cur.n)}"></label>
    ${r ? '' : `<label class="fl w3"><span>Ghi chú hiển thị (cột P)</span><input class="f" name="rP" value="${esc(g.rP || '')}"></label>`}</div>
    <p class="note">Công thức Excel tương ứng: ngày lịch <code>=O+n</code>; ngày làm việc <code>=WORKDAY(O,n-1,Holiday)</code>; lùi ngày nghỉ <code>=WORKDAY(O+n-1,1,Holiday)</code>.</p>`,
    foot:`${r && r.pt ? '<button class="btn" data-def>Dùng quy tắc của HĐ</button>' : ''}<span style="flex:1"></span><button class="btn" data-x>Hủy</button><button class="btn pri" data-ok>Lưu</button>`});
  A.$('[data-ok]', m.el).onclick = async () => { const f = A.formData(m.el); const list = [];
    const tgt = r ? {col:'hsttr', id:r.id, o:r} : {col:'hsttg', id:g.id, o:g};
    if(f.pt !== (tgt.o.pt || '')) list.push({col:tgt.col, id:tgt.id, field:'pt', value:f.pt, old:tgt.o.pt || '', cell:'P', label:r ? `${g.B} – ${r.C}` : `${g.B} ${g.C}`});
    if(+f.pn !== +(tgt.o.pn || 0)) list.push({col:tgt.col, id:tgt.id, field:'pn', value:+f.pn || 0, old:tgt.o.pn || '', cell:'P', label:r ? `${g.B} – ${r.C}` : `${g.B} ${g.C}`});
    if(!r && f.rP !== (g.rP || '')) list.push({col:'hsttg', id:g.id, field:'rP', value:f.rP, old:g.rP || '', cell:'P', label:`${g.B} ${g.C}`});
    if(list.length) await writeMany(list); m.close(); };
  const d = A.$('[data-def]', m.el); if(d) d.onclick = async () => { await writeMany([{col:'hsttr', id:r.id, field:'pt', value:'', old:r.pt, cell:'P', label:r.C}, {col:'hsttr', id:r.id, field:'pn', value:'', old:r.pn, cell:'P', label:r.C}]); m.close(); };
}

/* ---------------- history ---------------- */
const SRC = {edit:'Sửa', paste:'Dán', clear:'Xóa ô', undo:'Hoàn tác', add:'Thêm', delete:'Xóa', scan:'Nạp scan', restore:'Khôi phục'};
let HQ = {q:'', who:'', sheet:''};
function histTools(){
  const L = A.list('hsttlog'); const ws = [...new Set(L.map(l => l.who).filter(Boolean))];
  return `<input class="f sm" id="hq" placeholder="Tìm theo nội dung, ô, giá trị…" value="${esc(HQ.q)}"><select class="f sm" id="hw"><option value="">Mọi người</option>${ws.map(w => `<option ${HQ.who === w ? 'selected' : ''}>${esc(w)}</option>`).join('')}</select>
  <select class="f sm" id="hs"><option value="">Mọi sheet</option>${META.sheets.filter(s => !s.hidden).map(s => `<option value="${s.id}" ${HQ.sheet === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select><span class="sp"></span><span class="mut">${L.length} thay đổi</span>`;
}
const showVal = v => { if(v === '' || v == null) return '<i class="mut">(trống)</i>'; if(typeof v === 'string' && v.startsWith('{') && v.length > 60) return '<i class="mut">(dữ liệu dòng)</i>'; return esc(typeof v === 'number' ? XC().fmtNum(v, 4) : isIso(v) ? XC().fmtDate(v) : v); };
function histRows(L){
  return L.map(l => `<tr><td class="dt">${esc(new Date(l.at).toLocaleString('vi-VN'))}</td><td>${esc(l.who || '')}</td><td><small>${esc((META.sheets.find(s => s.id === l.sheet) || {}).name || l.sheet || '')}</small></td><td><b>${esc(l.label || '')}</b>${l.cell ? ` <span class="tag">${esc(l.cell)}</span>` : ''}</td><td><span class="tag ${l.src === 'delete' ? 'red' : l.src === 'scan' ? 'teal' : ''}">${esc(SRC[l.src] || l.src || '')}</span></td><td>${showVal(l.old)}</td><td>${showVal(l.new)}</td><td>${restorable(l) ? `<button class="btn sm" data-rs="${esc(l.id)}">Khôi phục</button>` : ''}</td></tr>`).join('');
}
function histTable(){
  let L = A.list('hsttlog').slice().sort((a, b) => (b.at || '').localeCompare(a.at || ''));
  const q = HQ.q.toLowerCase();
  if(HQ.who) L = L.filter(l => l.who === HQ.who); if(HQ.sheet) L = L.filter(l => l.sheet === HQ.sheet);
  if(q) L = L.filter(l => JSON.stringify([l.label, l.cell, l.old, l.new, l.who]).toLowerCase().includes(q));
  const n = L.length; L = L.slice(0, 500);
  return `<table class="tbl hist"><thead><tr><th>Thời điểm</th><th>Người sửa</th><th>Sheet</th><th>Dòng / ô</th><th>Thao tác</th><th>Giá trị cũ</th><th>Giá trị mới</th><th></th></tr></thead><tbody>${histRows(L) || '<tr><td colspan="8"><div class="empty">Chưa có chỉnh sửa nào.</div></td></tr>'}</tbody></table>${n > 500 ? `<p class="note">Hiện 500/${n} thay đổi gần nhất – dùng ô tìm kiếm để lọc.</p>` : ''}`;
}
const restorable = l => l.src === 'delete' ? !!l.old : (l.path && l.field && !l.field.startsWith('('));
async function restore(l){
  const [col, id] = (l.path || '').split('/');
  if(l.src === 'delete'){
    let o; try{ o = JSON.parse(l.old); }catch(e){ return; }
    if(o.__grp){ await A.db.doc('hsttg/' + id).set({...o.__grp, updatedAt:new Date().toISOString()}); for(const r of o.rows){ const {id:rid, ...d} = r; await A.db.doc('hsttr/' + rid).set({...d, updatedAt:new Date().toISOString()}); } }
    else await A.db.doc(col + '/' + id).set({...o, updatedAt:new Date().toISOString()});
    await logOnly({path:l.path, field:'(dòng)', label:l.label, old:'', new:'Khôi phục dòng đã xóa', src:'restore'}); A.toast('Đã khôi phục'); return;
  }
  const doc = A.byId(col, id); if(!doc) return A.toast('Dòng này không còn – khôi phục dòng trước.');
  await writeMany([{col, id, field:l.field, value:l.old ?? '', old:doc[l.field] ?? '', cell:l.cell, label:l.label, sheet:l.sheet}], 'restore');
  A.toast('Đã khôi phục giá trị cũ');
}
function cellHistory(){
  const cc = curCell(); if(!cc || !cc.x.edit) return A.toast('Ô này là công thức/tổng – không có lịch sử nhập.');
  const path = cc.x.edit.col + '/' + cc.x.edit.id, f = cc.x.edit.field;
  const L = A.list('hsttlog').filter(l => l.path === path && (l.field === f || (l.field || '').startsWith('('))).sort((a, b) => (b.at || '').localeCompare(a.at || ''));
  const m = A.modal({title:`Lịch sử ô ${addr()} – ${rowLabel(cc.row)}`, wide:true, body:L.length ? `<div class="scroll"><table class="tbl hist"><thead><tr><th>Thời điểm</th><th>Người sửa</th><th>Sheet</th><th>Dòng / ô</th><th>Thao tác</th><th>Giá trị cũ</th><th>Giá trị mới</th><th></th></tr></thead><tbody>${histRows(L)}</tbody></table></div>` : '<div class="empty">Ô này chưa được sửa trên web (giá trị lấy từ file Excel ban đầu).</div>'});
  m.el.addEventListener('click', async e => { const b = e.target.closest('[data-rs]'); if(b){ const l = A.byId('hsttlog', b.dataset.rs); if(l){ await restore(l); m.close(); } } });
}

/* ---------------- context menu ---------------- */
function menu(x, y){
  closeMenu();
  const row = model.rows[sel.r]; if(!row) return;
  const items = [];
  if(model.kind === 'pay'){
    if(row.g){ items.push(['dot', '+ Thêm đợt thanh toán (dưới dòng này)'], ['tu', '+ Thêm dòng tạm ứng'], ['gl', '+ Thêm dòng trả tiền giữ lại']); }
    if(row.t === 'row') items.push(['rule', 'Quy tắc hạn TT riêng cho đợt này…']);
    if(row.g) items.push(['grp', 'Sửa thông tin hợp đồng…'], ['fold', A.ls.get('hstt.fold', {})[row.g.id] ? 'Mở các đợt của HĐ' : 'Thu gọn các đợt của HĐ']);
    items.push(['addg', '+ Thêm hợp đồng mới']);
  } else items.push(['add', '+ Chèn dòng bên dưới']);
  items.push(['hist', '🕘 Lịch sử ô'], ['copy', 'Chép (Ctrl+C)']);
  if(row.t === 'row' || row.t === 'grid') items.push(['del', 'Xóa dòng']); else if(row.t === 'grp' || row.t === 'rate') items.push(['del', 'Xóa hợp đồng…']);
  const d = document.createElement('div'); d.className = 'cmenu'; d.innerHTML = items.map(([k, t]) => `<button data-m="${k}" class="${k === 'del' ? 'danger' : ''}">${esc(t)}</button>`).join('');
  document.body.appendChild(d);
  const W = d.getBoundingClientRect(); d.style.left = Math.min(x, innerWidth - W.width - 8) + 'px'; d.style.top = Math.min(y, innerHeight - W.height - 8) + 'px';
  d.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if(!b) return; closeMenu(); const k = b.dataset.m;
    if(k === 'dot' || k === 'tu' || k === 'gl') addRow(k); else if(k === 'add') addRow(); else if(k === 'rule') editRule(row.g, row.r); else if(k === 'grp') editGroup(row.g); else if(k === 'addg') editGroup(null);
    else if(k === 'fold') toggleFold(row.g.id); else if(k === 'hist') cellHistory(); else if(k === 'copy') copySel(); else if(k === 'del') delRow(); });
  setTimeout(() => document.addEventListener('mousedown', outMenu), 0);
}
const outMenu = e => { if(!e.target.closest('.cmenu')) closeMenu(); };
function closeMenu(){ A.$$('.cmenu').forEach(m => m.remove()); document.removeEventListener('mousedown', outMenu); }
function toggleFold(id){ const f = A.ls.get('hstt.fold', {}); f[id] = !f[id]; A.ls.set('hstt.fold', f); repaint(); }

/* ---------------- export ---------------- */
async function exportXlsx(){
  await A.script(A.xlsxSrc()); const XL = window.XLSX; const wb = XL.utils.book_new();
  META.sheets.filter(s => !s.hidden).forEach(s => {
    const m = s.kind === 'pay' ? payModelFull(s.id) : gridModel(s.id);
    const aoa = [], fm = {};
    (m.head || []).forEach(hr => aoa.push(m.cols.map(c => { const h = hr.find(x => x.c === c.k); return h ? h.v : ''; })));
    const ctx = m.kind === 'grid' ? gridCtx(m) : null;
    m.rows.forEach((row, ri) => {
      const R = aoa.length + 1;
      aoa.push(m.cols.map(c => { if(row.t === 'gap') return ''; const x = cell(m, row, c.k, ctx); let v = x.v !== undefined && x.v !== '' && !(typeof x.v === 'string' && x.v[0] === '=') ? x.v : x.d;
        if(m.kind === 'pay' && row.t === 'row' && x.edit && x.edit.calc && (x.v === '' || x.v == null)){ v = c.k === 'P' || c.k === 'Q' ? (row.c[c.k] || '') : H.N(row.c[c.k]);
          if(!m.usd){ if(c.k === 'H' && row.r.kind !== 'tu') fm[c.k + R] = `ROUND(G${R}*W${R},0)`; if(c.k === 'I' && row.r.kind !== 'tu') fm[c.k + R] = `G${R}+H${R}`; if(c.k === 'N') fm[c.k + R] = row.r.kind === 'tu' ? `F${R}` : `I${R}-J${R}-K${R}-L${R}`; } }
        if(isIso(v)) return new Date(v + 'T00:00:00'); if(v === '-') return 0; return v ?? ''; }));
    });
    const ws = XL.utils.aoa_to_sheet(aoa, {cellDates:true});
    Object.entries(fm).forEach(([a, f]) => { if(ws[a]) ws[a].f = f; });
    ws['!cols'] = m.cols.map(c => ({wpx:c.w}));
    XL.utils.book_append_sheet(wb, ws, s.name.slice(0, 31));
  });
  const L = A.list('hsttlog').slice().sort((a, b) => (b.at || '').localeCompare(a.at || ''));
  XL.utils.book_append_sheet(wb, XL.utils.aoa_to_sheet([['Thời điểm', 'Người sửa', 'Sheet', 'Dòng', 'Ô', 'Thao tác', 'Giá trị cũ', 'Giá trị mới']].concat(L.map(l => [new Date(l.at).toLocaleString('vi-VN'), l.who, l.sheet, l.label, l.cell, SRC[l.src] || l.src, String(l.old ?? '').slice(0, 300), String(l.new ?? '').slice(0, 300)]))), 'Lịch sử chỉnh sửa');
  XL.writeFile(wb, `theo_doi_HSTT_NTP_${A.today()}.xlsx`);
}
function payModelFull(id){ const keep = {...S}; S = {...S, q:'', st:'', g:'', hideDone:false, tuv:true}; const f = A.ls.get('hstt.fold', {}); A.ls.set('hstt.fold', {}); try{ return payModel(id); } finally { S = keep; A.ls.set('hstt.fold', f); } }

/* ---------------- events ---------------- */
let repaint = () => {};
function bind(box){
  A.$$('[data-sheet]', box).forEach(b => b.onclick = () => { S.sheet = b.dataset.sheet; A.ls.set('hstt.sheet', S.sheet); S.q = ''; sel = {r:1, c:2}; anchor = null; repaint(); });
  A.$$('.kpi[data-st]', box).forEach(b => b.onclick = () => { S.st = S.st === b.dataset.st ? '' : b.dataset.st; if(!['vnd', 'usd'].includes(S.sheet)){ S.sheet = 'vnd'; A.ls.set('hstt.sheet', 'vnd'); } sel = {r:1, c:2}; repaint(); });
  box.querySelectorAll('[data-apr]').forEach(b => b.onclick = () => A.hsttApprove(b.dataset.apr));
  A.$('#scan', box).onclick = async () => { try{ await A.script(src('assets/hstt-scan.js')); A.hsttScan({sheet:S.sheet === 'usd' ? 'usd' : 'vnd'}); }catch(e){ A.toast('Không tải được bộ đọc scan: ' + e.message); } };
  A.$('#xls', box).onclick = () => exportXlsx().catch(e => A.toast('Không xuất được: ' + e.message));
  if(S.sheet === 'log'){
    const hq = A.$('#hq', box); if(hq) hq.oninput = e => { HQ.q = e.target.value; const w = A.$('#xw', box); w.innerHTML = histTable(); };
    const hw = A.$('#hw', box); if(hw) hw.onchange = e => { HQ.who = e.target.value; A.$('#xw', box).innerHTML = histTable(); };
    const hs = A.$('#hs', box); if(hs) hs.onchange = e => { HQ.sheet = e.target.value; A.$('#xw', box).innerHTML = histTable(); };
    A.$('#xw', box).addEventListener('click', async e => { const b = e.target.closest('[data-rs]'); if(b){ const l = A.byId('hsttlog', b.dataset.rs); if(l) await restore(l); } });
    return;
  }
  const q = A.$('#q', box); q.oninput = e => { S.q = e.target.value; clearTimeout(q._t); q._t = setTimeout(() => { repaint(); const n = A.$('#q', rootEl); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); };
  const gs = A.$('#gsel', box); if(gs) gs.onchange = e => { S.g = e.target.value; repaint(); };
  const ss = A.$('#stsel', box); if(ss) ss.onchange = e => { S.st = e.target.value; repaint(); };
  const hd = A.$('#hd', box); if(hd) hd.onchange = e => { S.hideDone = e.target.checked; A.ls.set('hstt.hideDone', S.hideDone); repaint(); };
  const tv = A.$('#tuv', box); if(tv) tv.onchange = e => { S.tuv = e.target.checked; A.ls.set('hstt.tuv', S.tuv); repaint(); };
  A.$('#addRow', box).onclick = () => addRow();
  const ag = A.$('#addGrp', box); if(ag) ag.onclick = () => editGroup(null);
  A.$('#delRow', box).onclick = () => delRow();
  A.$('#hc', box).onclick = cellHistory;
  const fx = A.$('#fxi', box);
  fx.addEventListener('keydown', async e => { if(e.key === 'Enter'){ e.preventDefault(); const cc = curCell(); if(cc && cc.x.edit && !cc.x.edit.rule) await commitCell(cc, fx.value); fx.blur(); wrapEl.focus(); } else if(e.key === 'Escape'){ fx.blur(); paintSel(); wrapEl.focus(); } });
  const w = wrapEl;
  w.addEventListener('mousedown', e => {
    if(e.target.closest('.xed')) return;
    const fold = e.target.closest('[data-fold]'); if(fold){ e.preventDefault(); toggleFold(fold.dataset.fold); return; }
    const rz = e.target.closest('[data-rz]'); if(rz){ e.preventDefault(); return startResize(e, rz.dataset.rz); }
    const td = e.target.closest('td[data-r]'), rn = e.target.closest('th.rn[data-row]'), cl = e.target.closest('th.xcl'), all = e.target.closest('[data-all]');
    if(editor) closeEditor(true);
    if(td){ const p = {r:+td.dataset.r, c:+td.dataset.c}; if(e.shiftKey){ if(!anchor) anchor = {...sel}; sel = p; } else { anchor = null; sel = p; } if(e.button === 0) dragging = true; paintSel(); w.focus({preventScroll:true}); }
    else if(rn){ anchor = {r:+rn.dataset.row, c:0}; sel = {r:+rn.dataset.row, c:model.cols.length - 1}; paintSel(); w.focus({preventScroll:true}); }
    else if(cl){ anchor = {r:0, c:+cl.dataset.ci}; sel = {r:model.rows.length - 1, c:+cl.dataset.ci}; paintSel(); w.focus({preventScroll:true}); }
    else if(all){ anchor = {r:0, c:0}; sel = {r:model.rows.length - 1, c:model.cols.length - 1}; paintSel(); }
  });
  w.addEventListener('mouseover', e => { if(!dragging) return; const td = e.target.closest('td[data-r]'); if(!td) return; if(!anchor) anchor = {...sel}; sel = {r:+td.dataset.r, c:+td.dataset.c}; paintSel(); });
  w.addEventListener('dblclick', e => { if(e.target.closest('td[data-r]')) startEdit(); });
  w.addEventListener('contextmenu', e => { const td = e.target.closest('td[data-r], th.rn[data-row]'); if(!td) return; e.preventDefault(); if(td.dataset.r){ const p = {r:+td.dataset.r, c:+td.dataset.c}; const a = anchor || sel; const inR = p.r >= Math.min(a.r, sel.r) && p.r <= Math.max(a.r, sel.r) && p.c >= Math.min(a.c, sel.c) && p.c <= Math.max(a.c, sel.c); if(!inR){ anchor = null; sel = p; } } else { sel = {r:+td.dataset.row, c:sel.c}; anchor = null; } paintSel(); menu(e.clientX, e.clientY); });
  w.addEventListener('keydown', async e => {
    if(editor) return;
    const k = e.key, ctrl = e.ctrlKey || e.metaKey;
    const nav = {ArrowUp:[-1, 0], ArrowDown:[1, 0], ArrowLeft:[0, -1], ArrowRight:[0, 1]};
    if(nav[k]){ e.preventDefault(); const [dr, dc] = nav[k]; if(ctrl) move(dr * 1e4, dc * 1e4, e.shiftKey); else move(dr, dc, e.shiftKey); return; }
    if(k === 'Tab'){ e.preventDefault(); move(0, e.shiftKey ? -1 : 1); return; }
    if(k === 'Enter'){ e.preventDefault(); move(e.shiftKey ? -1 : 1, 0); return; }
    if(k === 'PageDown' || k === 'PageUp'){ e.preventDefault(); move(k === 'PageDown' ? 20 : -20, 0, e.shiftKey); return; }
    if(k === 'Home'){ e.preventDefault(); if(ctrl) sel = {r:0, c:0}; else sel = {r:sel.r, c:0}; anchor = null; paintSel(true); return; }
    if(k === 'End' && ctrl){ e.preventDefault(); sel = {r:model.rows.length - 1, c:model.cols.length - 1}; anchor = null; paintSel(true); return; }
    if(k === 'F2'){ e.preventDefault(); startEdit(); return; }
    if(k === 'Delete' || k === 'Backspace'){ e.preventDefault(); await clearSel(); return; }
    if(ctrl && (k === 'z' || k === 'Z')){ e.preventDefault(); await doUndo(); return; }
    if(ctrl && (k === 'a' || k === 'A')){ e.preventDefault(); anchor = {r:0, c:0}; sel = {r:model.rows.length - 1, c:model.cols.length - 1}; paintSel(); return; }
    if(ctrl) return;
    if(k.length === 1 && !e.altKey){ const cc = curCell(); if(cc && cc.x.edit && !cc.x.opts){ e.preventDefault(); startEdit(k); } else if(cc && cc.x.opts) startEdit(); }
  });
  w.addEventListener('copy', e => { if(!editor && document.activeElement === w) copySel(e); });
  w.addEventListener('paste', e => { if(editor) return; const t = e.clipboardData && e.clipboardData.getData('text/plain'); if(t){ e.preventDefault(); pasteText(t); } });
  w.addEventListener('scroll', () => { if(editor) closeEditor(true); closeMenu(); }, {passive:true});
}
let dragging = false;
window.addEventListener('mouseup', () => { dragging = false; });
function startResize(e, k){
  const x0 = e.clientX, col = model.cols.find(c => c.k === k), i = model.cols.indexOf(col); const cg = A.$$('#xt col', rootEl)[i + 1]; const w0 = col.w;
  const mv = ev => { col.w = Math.max(30, w0 + ev.clientX - x0); cg.style.width = col.w + 'px'; };
  const up = () => { window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); const o = A.ls.get('hstt.w2.' + S.sheet, {}); o[k] = col.w; A.ls.set('hstt.w2.' + S.sheet, o); repaint(); };
  window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up);
}

A.register('hstt', {async render(el){
  el.innerHTML = '<div class="loading">Đang tải bảng theo dõi…</div>';
  const mainEl = el.closest('main'); if(mainEl) mainEl.classList.add('full');
  await A.script(src('assets/xcalc.js'));
  window.XCalc.hsttAgg = (c, k) => H.agg(c, k);
  window.XCalc.holidays = () => [...H.holidays()];
  if(!META){ META = await A.hsttData(); STY = {__m:{}}; Object.values(META.grid).forEach(L => L.forEach(r => { STY[r.sid] = r.st || {}; if(r.m) STY.__m[r.sid] = r.m; })); }
  if(S.sheet !== 'log' && !META.sheets.find(s => s.id === S.sheet && !s.hidden)) S.sheet = 'vnd';
  let scroll = null;
  repaint = () => { const w = A.$('#xw', el); scroll = w ? [w.scrollTop, w.scrollLeft] : null; const keep = {...sel}; render(el); if(model){ sel = {r:Math.min(keep.r, Math.max(0, model.rows.length - 1)), c:Math.min(keep.c, model.cols.length - 1)}; } const w2 = A.$('#xw', el); if(w2 && scroll){ w2.scrollTop = scroll[0]; w2.scrollLeft = scroll[1]; } if(model && S.sheet !== 'log') paintSel(); };
  A.hsttFocus = (sheet, gid, rid) => { S.sheet = sheet; S.g = ''; S.st = ''; S.q = ''; A.ls.set('hstt.sheet', sheet); repaint(); const i = model.rows.findIndex(x => x.r && x.r.id === rid); if(i >= 0){ sel = {r:i, c:model.cols.findIndex(c => c.k === 'G') || 6}; anchor = null; paintSel(true); } };
  repaint();
  let rt = null;
  const off = A.onChange(() => { clearTimeout(rt); rt = setTimeout(onData, 120); });
  const onData = () => { if(editor || document.querySelector('.scrim') || document.activeElement && document.activeElement.id === 'fxi') return; const a = document.activeElement; const focused = a === wrapEl; repaint(); if(focused) A.$('#xw', el).focus({preventScroll:true}); };
  return () => { off(); clearTimeout(rt); closeMenu(); A.hsttFocus = null; if(mainEl) mainEl.classList.remove('full'); };
}});
}
