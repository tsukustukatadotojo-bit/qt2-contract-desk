/* Các bảng chính: Tiến độ, Kế hoạch 3 tuần, Tiến độ thi công, Theo dõi thanh toán EPC & NTP, Bảng đánh giá hồ sơ năng lực */
{
const A = App, esc = A.esc, $ = A.$;
const today = () => A.today();
const sum = (arr, f) => arr.reduce((s, x) => s + (+f(x) || 0), 0);
const n0 = v => v === null || v === undefined || v === '' ? null : +v;
const pctTxt = v => v === null || v === undefined || isNaN(v) ? '—' : (Math.round(v * 10) / 10).toLocaleString('vi-VN') + '%';
['schedchunk', 'schedmeta', 'dailyrep'].forEach(c => { if(!A.COLS.includes(c)) A.COLS.push(c); });
const xls = async () => { await A.script(A.xlsxSrc()); return window.XLSX; };
const kpi = (v, l, cls = '') => `<div class="kpi ${cls}"><span class="v">${v}</span><span class="l">${esc(l)}</span></div>`;

/* =================================================================== TIẾN ĐỘ */
let sCache = {src:null, rows:[]};
A.schedRows = () => { const L = A.list('schedchunk'); if(sCache.src !== L){ sCache = {src:L, rows:L.slice().sort((a, b) => (a.i || 0) - (b.i || 0)).flatMap(c => c.rows || [])}; } return sCache.rows; };
A.schedMeta = () => A.byId('schedmeta', 'current') || {};
const wOf = r => Math.max(1, +r.dur || (r.bs && r.bf ? A.diff(r.bs, r.bf) + 1 : 1));
const fracAt = (t, s, f) => { if(!s || !f) return 0; if(t < s) return 0; if(t >= f) return 1; const d = A.diff(s, f) + 1; return d > 0 ? (A.diff(s, t) + 1) / d : 1; };
A.schedPlanPct = (rows, t) => { const R = rows.filter(r => r.bs && r.bf); const W = sum(R, wOf); return W ? sum(R, r => wOf(r) * fracAt(t, r.bs, r.bf)) / W * 100 : null; };
A.schedActPct = rows => { const R = rows.filter(r => r.bs && r.bf); const W = sum(R, wOf); return W ? sum(R, r => wOf(r) * Math.min(100, +r.p || 0) / 100) / W * 100 : null; };
const isDone = r => (+r.p || 0) >= 100 || !!r.af;
A.schedStatus = r => {
  if(isDone(r)) return {k:'done', label:'Đã xong', cls:'ok'};
  const t = today(), late = (r.bf && r.f && r.f > r.bf) || (r.bf && r.bf < t);
  const started = r.as || (+r.p || 0) > 0 || (r.s && r.s <= t);
  return late ? {k:'late', label:'Trễ', cls:'red'} : started ? {k:'run', label:'Đang làm', cls:'och'} : {k:'wait', label:'Chưa bắt đầu', cls:''};
};
const crit = r => r.tf !== null && r.tf !== undefined && r.tf !== '' && +r.tf <= 0 && !isDone(r);
const varDays = r => r.bf && r.f ? A.diff(r.bf, r.f) : null;
async function writeSched(rows, meta){
  const CH = 80, old = A.list('schedchunk'), ops = [];
  for(let i = 0; i * CH < rows.length; i++) ops.push({path:`schedchunk/c${String(i).padStart(3, '0')}`, data:{i, rows:rows.slice(i * CH, i * CH + CH)}});
  old.forEach(c => { if(!ops.some(o => o.path === `schedchunk/${c.id}`)) ops.push({op:'delete', path:`schedchunk/${c.id}`}); });
  const prev = A.schedMeta(); const hist = (prev.history || []).filter(h => h.date !== today());
  hist.push({date:today(), plan:A.schedPlanPct(rows, today()), act:A.schedActPct(rows)});
  ops.push({path:'schedmeta/current', data:{...prev, ...meta, count:rows.length, importedAt:new Date().toISOString(), history:hist.slice(-120)}});
  await A.batchWrite(ops, 'Đang lưu tiến độ');
}
function keepBaseline(rows, keep){
  const old = new Map(A.schedRows().map(r => [r.c, r]));
  return rows.map(r => { const o = old.get(r.c); if(keep && o && o.bs && o.bf){ return {...r, bs:o.bs, bf:o.bf}; } if(!r.bs) r.bs = r.s; if(!r.bf) r.bf = r.f; return r; });
}
A.importSchema('sched', {label:'Tiến độ tổng thể', route:'evn/tien-do/tong-the',
  fields:[{k:'c', l:'Mã công việc', syn:['activity id', 'ma cong viec', 'ma cv', 'task code', 'id', 'ma']}, {k:'n', l:'Tên công việc', syn:['activity name', 'ten cong viec', 'noi dung cong viec', 'task name', 'cong viec', 'noi dung', 'description']},
    {k:'w', l:'Hạng mục (WBS)', syn:['wbs', 'wbs name', 'wbs path', 'hang muc', 'wbs code']}, {k:'dur', l:'Thời gian (ngày)', t:'num', syn:['original duration', 'duration', 'thoi gian', 'thoi luong', 'so ngay']},
    {k:'bs', l:'Bắt đầu kế hoạch gốc', t:'date', syn:['bl project start', 'baseline start', 'bl start', 'bat dau ke hoach', 'bat dau goc', 'planned start', 'target start']}, {k:'bf', l:'Kết thúc kế hoạch gốc', t:'date', syn:['bl project finish', 'baseline finish', 'bl finish', 'ket thuc ke hoach', 'ket thuc goc', 'planned finish', 'target finish']},
    {k:'s', l:'Bắt đầu', t:'date', syn:['start', 'bat dau', 'ngay bat dau', 'early start', 'start date']}, {k:'f', l:'Kết thúc', t:'date', syn:['finish', 'ket thuc', 'ngay ket thuc', 'early finish', 'finish date']},
    {k:'as', l:'Bắt đầu thực tế', t:'date', syn:['actual start', 'bat dau thuc te']}, {k:'af', l:'Kết thúc thực tế', t:'date', syn:['actual finish', 'ket thuc thuc te']},
    {k:'p', l:'% hoàn thành', t:'pct', syn:['activity % complete', 'physical % complete', '% complete', 'percent complete', '% hoan thanh', 'hoan thanh', 'phan tram hoan thanh', 'tien do %']},
    {k:'tf', l:'Dự trữ (ngày)', t:'num', syn:['total float', 'du tru', 'float', 'thoi gian du tru']}, {k:'r', l:'Đơn vị thực hiện', syn:['responsible', 'don vi thuc hien', 'don vi', 'phong', 'nha thau', 'bo phan']}],
  required:[['n'], ['s', 'bs', 'f', 'bf']],
  example:{c:'A1010', n:'Đóng cọc khu tuabin tổ 1', w:'Xây dựng / Tổ 1 / Móng', dur:45, bs:'01/05/2027', bf:'14/06/2027', s:'05/05/2027', f:'20/06/2027', p:30, tf:-6, r:'Phòng Xây dựng'},
  options:[{k:'keep', l:'Giữ kế hoạch gốc của lần cập nhật trước (nếu file không có cột kế hoạch gốc)', def:true}],
  apply:async (rows, ctx) => {
    const fr = rows.some(r => r.p !== null && r.p !== undefined && r.p > 1) ? 1 : 100;
    let i = 0; const seen = new Set();
    const out = rows.map(r => { let c = String(r.c || '').trim() || `R${++i}`; while(seen.has(c)) c += '*'; seen.add(c); const w = String(r.w || '').trim(); return {c, n:r.n, w, l:w ? w.split(/\s*[\/>|]\s*/).length : 0, dur:n0(r.dur), bs:r.bs || '', bf:r.bf || '', s:r.s || r.bs || '', f:r.f || r.bf || '', as:r.as || '', af:r.af || '', p:r.p === null || r.p === undefined ? null : Math.round(r.p * fr * 10) / 10, tf:n0(r.tf), r:r.r || ''}; });
    const hasBl = ctx.map.bs !== undefined && ctx.map.bs !== '';
    await writeSched(keepBaseline(out, !hasBl && ctx.opts.keep), {file:ctx.file.name, url:ctx.orig ? ctx.orig.url : '', source:'Excel'});
    return {n:out.length};
  },
  applyXer:async (file, X) => {
    const T = X.TASK || [], W = X.PROJWBS || [], P = (X.PROJECT || [])[0] || {};
    if(!T.length) return A.toast('File .xer không có bảng công việc (TASK).', 4200);
    const wm = new Map(W.map(w => [w.wbs_id, w]));
    const path = id => { const out = []; let w = wm.get(id), g = 0; while(w && g++ < 30){ if(w.proj_node_flag !== 'Y') out.unshift(w.wbs_name || w.wbs_short_name); w = wm.get(w.parent_wbs_id); } return out.join(' / '); };
    const d = v => A.toISO((v || '').slice(0, 10));
    const seen = new Set();
    const rows = T.map(t => { let c = t.task_code || t.task_id; while(seen.has(c)) c += '*'; seen.add(c); const w = path(t.wbs_id);
      return {c, n:t.task_name, w, l:w ? w.split(' / ').length : 0, dur:t.target_drtn_hr_cnt ? Math.round(+t.target_drtn_hr_cnt / 8) : null,
        bs:d(t.target_start_date), bf:d(t.target_end_date), s:d(t.act_start_date || t.restart_date || t.early_start_date || t.target_start_date), f:d(t.act_end_date || t.reend_date || t.early_end_date || t.target_end_date),
        as:d(t.act_start_date), af:d(t.act_end_date), p:t.phys_complete_pct !== '' && t.phys_complete_pct !== undefined ? +t.phys_complete_pct : (t.status_code === 'TK_Complete' ? 100 : 0),
        tf:t.total_float_hr_cnt !== '' && t.total_float_hr_cnt !== undefined ? Math.round(+t.total_float_hr_cnt / 8) : null, r:'', m:/Mile/i.test(t.task_type || '') ? 1 : 0}; })
      .sort((a, b) => a.w.localeCompare(b.w) || (a.s || '').localeCompare(b.s || ''));
    const dd = d(P.last_recalc_date || P.next_data_date || '');
    const m = A.modal({title:`Cập nhật tiến độ từ P6: ${file.name}`, body:`<div class="kv2"><div><span class="mut">Dự án trong file</span><b>${esc(P.proj_short_name || '—')}</b></div><div><span class="mut">Ngày số liệu</span><b>${A.fmt(dd)}</b></div><div><span class="mut">Số công việc</span><b>${rows.length.toLocaleString('vi-VN')}</b></div><div><span class="mut">Số hạng mục (WBS)</span><b>${W.length.toLocaleString('vi-VN')}</b></div></div>
      <label class="row" style="margin-top:10px"><input type="checkbox" data-keep checked> Giữ kế hoạch gốc của lần cập nhật trước</label><label class="row"><input type="checkbox" data-orig checked> Lưu file gốc vào Thư viện</label>`, foot:`<button class="btn" data-x>Hủy</button><button class="btn pri" data-ok>Cập nhật ${rows.length.toLocaleString('vi-VN')} công việc</button>`});
    $('[data-ok]', m.el).onclick = async () => { const b = $('[data-ok]', m.el); b.disabled = true; b.textContent = 'Đang cập nhật…';
      try{ const orig = $('[data-orig]', m.el).checked ? await A.saveOriginal(file, 'Tải lên/Tiến độ') : null;
        const keep = $('[data-keep]', m.el).checked && A.schedRows().length;
        await writeSched(keepBaseline(rows, keep), {file:file.name, url:orig ? orig.url : '', source:'P6', dataDate:dd, project:P.proj_short_name || ''});
        await A.logUpload({name:file.name, url:orig ? orig.url : '', table:'sched', label:'Tiến độ tổng thể', rows:rows.length});
        m.close(); A.toast(`Đã cập nhật tiến độ: ${rows.length} công việc`, 3600); A.refresh(); A.go('evn/tien-do/tong-the');
      }catch(e){ b.disabled = false; b.textContent = 'Thử lại'; A.toast('Không cập nhật được: ' + (e.message || e), 4500); } };
  }});
const pl3Rows = () => ((A.data.contract && A.data.contract.milestones) || []).map(m => ({c:'PL3-' + m.code, n:m.name, w:'Mốc hợp đồng – Phụ lục 3', l:1, bs:m.start, bf:m.end || m.start, s:m.start, f:m.end || m.start, p:(m.end || m.start) < today() ? null : 0, m:1, pl3:true}));
function scurve(rows){
  const R = rows.filter(r => r.bs && r.bf); if(R.length < 2) return '';
  let a = R.reduce((x, r) => r.bs < x ? r.bs : x, R[0].bs), b = R.reduce((x, r) => r.bf > x ? r.bf : x, R[0].bf);
  const pts = []; let d = A.parse(a.slice(0, 7) + '-01'); const end = A.parse(b);
  while(d <= end && pts.length < 120){ const iso = A.iso(new Date(d.getFullYear(), d.getMonth() + 1, 0)); pts.push({t:iso, p:A.schedPlanPct(R, iso)}); d.setMonth(d.getMonth() + 1); }
  if(pts.length < 2) return '';
  const fc = pts.map(x => { const W = sum(R, wOf); return {t:x.t, p:W ? sum(R, r => wOf(r) * fracAt(x.t, r.s || r.bs, r.f || r.bf)) / W * 100 : 0}; });
  const H = A.schedMeta().history || [];
  const W = 760, Hh = 220, L = 40, B = 24, x = i => L + i * (W - L - 10) / (pts.length - 1), y = p => 10 + (Hh - B - 10) * (1 - p / 100);
  const xi = t => { const t0 = A.parse(pts[0].t), t1 = A.parse(pts[pts.length - 1].t); return L + (A.parse(t) - t0) / (t1 - t0 || 1) * (W - L - 10); };
  const line = arr => arr.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.p).toFixed(1)}`).join('');
  const ti = today(), tx = ti >= pts[0].t && ti <= pts[pts.length - 1].t ? xi(ti) : null;
  const step = Math.max(1, Math.ceil(pts.length / 10));
  return `<svg class="scurve" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Đường cong chữ S"><g class="ax">${[0, 25, 50, 75, 100].map(p => `<line x1="${L}" x2="${W - 10}" y1="${y(p)}" y2="${y(p)}"/><text x="${L - 6}" y="${y(p) + 4}" text-anchor="end">${p}%</text>`).join('')}${pts.map((p, i) => i % step && i !== pts.length - 1 ? '' : `<text x="${x(i)}" y="${Hh - 6}" text-anchor="${i === 0 ? 'start' : i === pts.length - 1 ? 'end' : 'middle'}">${p.t.slice(5, 7)}/${p.t.slice(2, 4)}</text>`).join('')}</g>
    <path d="${line(pts)}" class="pl"/><path d="${line(fc)}" class="fc"/>${H.length ? `<path d="${H.map((h, i) => `${i ? 'L' : 'M'}${xi(h.date).toFixed(1)},${y(h.act || 0).toFixed(1)}`).join('')}" class="ac"/>${H.map(h => `<circle cx="${xi(h.date).toFixed(1)}" cy="${y(h.act || 0).toFixed(1)}" r="3.5" class="acp"/>`).join('')}` : ''}${tx ? `<line x1="${tx}" x2="${tx}" y1="8" y2="${Hh - B}" class="td"/>` : ''}</svg>
    <div class="legend"><span><i class="pl"></i>Kế hoạch gốc</span><span><i class="fc"></i>Dự báo theo tiến độ hiện tại</span><span><i class="ac"></i>Thực tế (mỗi lần cập nhật)</span></div>`;
}
const SCH_F = [['all', 'Tất cả'], ['late', 'Đang trễ'], ['crit', 'Đường găng'], ['3w', '3 tuần tới'], ['run', 'Đang làm'], ['wait', 'Chưa bắt đầu'], ['done', 'Đã xong']];
let sState = {f:'all', q:'', r:'', closed:null, lim:400};
A.CUSTOM.sched = el => {
  el.innerHTML = `<div class="vhead"><div><h2>Tiến độ tổng thể</h2><div class="meta" data-meta></div></div><span class="sp"></span><div class="btns"><button class="btn pri" data-up>⬆ Tải file tiến độ (P6 .xer / Excel)</button><button class="btn" data-tpl>File mẫu</button><button class="btn" data-xl>Tải Excel</button><button class="btn" data-bl>Chốt làm kế hoạch gốc</button></div></div>
    <section class="panel"><div class="kpis" data-k></div></section>
    <section class="panel" data-sc style="margin-top:12px"></section>
    <section class="panel" style="margin-top:12px"><div class="row"><div class="chips" data-f></div><span style="flex:1"></span><select class="f" data-r style="width:auto;max-width:220px"></select><input class="f" data-q placeholder="Tìm mã, tên công việc…" style="width:220px"></div><div class="tbox sched" style="max-height:70vh"><table class="stack" data-t></table></div><div data-more></div></section>`;
  const paint = () => {
    const real = A.schedRows(), meta = A.schedMeta(), has = real.length > 0, rows = has ? real : pl3Rows(), t = today();
    $('[data-meta]', el).innerHTML = has ? `Số liệu từ <b>${esc(meta.file || '—')}</b>${meta.source ? ' (' + esc(meta.source) + ')' : ''} · cập nhật ${A.fmt((meta.importedAt || '').slice(0, 10))}${meta.dataDate ? ' · ngày số liệu ' + A.fmt(meta.dataDate) : ''}` : 'Chưa có file tiến độ – đang hiện các mốc hợp đồng Phụ lục 3';
    const pp = has ? A.schedPlanPct(real, t) : null, ap = has ? A.schedActPct(real) : null;
    const late = real.filter(r => A.schedStatus(r).k === 'late').length, cr = real.filter(crit).length;
    const bfMax = real.reduce((x, r) => r.bf && r.bf > x ? r.bf : x, ''), fMax = real.reduce((x, r) => r.f && r.f > x ? r.f : x, '');
    const slip = bfMax && fMax ? A.diff(bfMax, fMax) : null;
    $('[data-k]', el).innerHTML = kpi(pctTxt(pp), 'Kế hoạch đến hôm nay') + kpi(pctTxt(ap), 'Thực tế', ap !== null && pp !== null && ap < pp ? 'red' : 'teal') + kpi(ap !== null && pp !== null ? (ap - pp >= 0 ? '+' : '') + (Math.round((ap - pp) * 10) / 10).toLocaleString('vi-VN') : '—', 'Chênh lệch (điểm %)', ap !== null && pp !== null && ap < pp ? 'red' : '') + kpi(has ? late : '—', 'Công việc đang trễ', late ? 'red' : '') + kpi(has ? cr : '—', 'Công việc găng', cr ? 'och' : '') + kpi(fMax ? A.fmt(fMax) : '—', slip ? `Hoàn thành dự báo (${slip > 0 ? 'trễ ' + slip : 'sớm ' + -slip} ngày)` : 'Hoàn thành dự báo', slip > 0 ? 'red' : '');
    const sc = has ? scurve(real) : ''; $('[data-sc]', el).hidden = !sc; $('[data-sc]', el).innerHTML = sc ? `<header><h3>Đường cong chữ S</h3></header>${sc}` : '';
    $('[data-f]', el).innerHTML = SCH_F.map(f => `<button class="chip ${sState.f === f[0] ? 'on' : ''}" data-c="${f[0]}">${f[1]}</button>`).join('');
    const units = [...new Set(rows.map(r => r.r).filter(Boolean))].sort();
    $('[data-r]', el).innerHTML = `<option value="">Mọi đơn vị</option>${units.map(u => `<option ${sState.r === u ? 'selected' : ''}>${esc(u)}</option>`).join('')}`; $('[data-r]', el).hidden = !units.length;
    const t21 = A.addDays(t, 21);
    let L = rows.filter(r => (!sState.r || r.r === sState.r) && (!sState.q || (r.c + ' ' + r.n + ' ' + r.w).toLowerCase().includes(sState.q)));
    const fl = {late:r => A.schedStatus(r).k === 'late', crit, '3w':r => !isDone(r) && (r.s || r.bs) <= t21 && (r.f || r.bf) >= t, run:r => A.schedStatus(r).k === 'run', wait:r => A.schedStatus(r).k === 'wait', done:isDone}[sState.f];
    if(fl) L = L.filter(fl);
    const grouped = sState.f === 'all' && !sState.q && L.some(r => r.w);
    if(sState.closed === null) sState.closed = new Set(L.length > 300 ? [...new Set(L.map(r => (r.w || '').split(' / ')[0]))] : []);
    const cells = r => { const s = A.schedStatus(r), v = varDays(r);
      return `<td data-l="Mã"><b>${esc(r.c)}</b></td><td data-l="Công việc" class="nm" style="--lv:${r.l || 0}">${r.m ? '◆ ' : ''}${esc(r.n)}</td><td data-l="KH bắt đầu">${A.fmt(r.bs)}</td><td data-l="KH kết thúc">${A.fmt(r.bf)}</td><td data-l="Bắt đầu">${A.fmt(r.s)}${r.as ? ' <small class="mut">TT</small>' : ''}</td><td data-l="Kết thúc">${A.fmt(r.f)}${r.af ? ' <small class="mut">TT</small>' : ''}</td>
        <td data-l="% hoàn thành" class="num">${r.p === null || r.p === undefined ? '—' : `<div class="bar sm"><i style="width:${Math.min(100, +r.p)}%"></i></div>${r.p}%`}</td><td data-l="Chênh lệch" class="num ${v > 0 ? 'red' : v < 0 ? 'ok' : ''}">${v === null ? '—' : (v > 0 ? '+' : '') + v + ' ngày'}</td><td data-l="Dự trữ" class="num ${crit(r) ? 'och' : ''}">${r.tf === null || r.tf === undefined || r.tf === '' ? '—' : r.tf}</td><td data-l="Đơn vị">${esc(r.r || '')}</td><td data-l="Tình trạng"><span class="tag ${s.cls}">${s.label}</span>${crit(r) ? ' <span class="tag och">Găng</span>' : ''}</td>`; };
    let html = '', count = 0;
    if(grouped){
      const agg = {}; L.forEach(r => { const parts = (r.w || 'Khác').split(' / '); for(let i = 1; i <= parts.length; i++){ const k = parts.slice(0, i).join(' / '); (agg[k] = agg[k] || []).push(r); } });
      const shownHdr = new Set();
      for(const r of L){
        const parts = (r.w || 'Khác').split(' / ');
        let hidden = false;
        for(let i = 1; i <= parts.length; i++){
          const k = parts.slice(0, i).join(' / ');
          const parentClosed = [...Array(i - 1).keys()].some(j => sState.closed.has(parts.slice(0, j + 1).join(' / ')));
          if(parentClosed){ hidden = true; break; }
          if(!shownHdr.has(k)){ shownHdr.add(k); const G = agg[k], gp = A.schedActPct(G), gl = G.filter(x => A.schedStatus(x).k === 'late').length;
            const mn = (a) => G.reduce((x, y) => y[a] && (!x || y[a] < x) ? y[a] : x, ''), mx = (a) => G.reduce((x, y) => y[a] && y[a] > x ? y[a] : x, '');
            html += `<tr class="grp lv${i}" data-g="${esc(k)}"><td data-l="" colspan="2"><span class="tw">${sState.closed.has(k) ? '▸' : '▾'}</span> <b style="--lv:${i - 1}" class="gn">${esc(parts[i - 1])}</b> <small class="mut">${G.length} việc${gl ? ` · <span class="red">${gl} trễ</span>` : ''}</small></td><td data-l="KH bắt đầu">${A.fmt(mn('bs'))}</td><td data-l="KH kết thúc">${A.fmt(mx('bf'))}</td><td data-l="Bắt đầu">${A.fmt(mn('s'))}</td><td data-l="Kết thúc">${A.fmt(mx('f'))}</td><td data-l="%" class="num"><b>${pctTxt(gp)}</b></td><td></td><td></td><td></td><td></td></tr>`; }
          if(sState.closed.has(k)){ hidden = true; break; }
        }
        if(hidden) continue;
        if(++count > sState.lim) break;
        html += `<tr data-c="${esc(r.c)}" class="${r.pl3 ? '' : 'ed'}">${cells(r)}</tr>`;
      }
    } else { L.slice().sort((a, b) => (a.s || a.bs || '').localeCompare(b.s || b.bs || '')).slice(0, sState.lim).forEach(r => { html += `<tr data-c="${esc(r.c)}" class="${r.pl3 ? '' : 'ed'}">${cells(r)}</tr>`; count++; }); }
    $('[data-t]', el).innerHTML = `<thead><tr><th>Mã</th><th>Công việc</th><th>KH bắt đầu</th><th>KH kết thúc</th><th>Bắt đầu</th><th>Kết thúc</th><th>% hoàn thành</th><th>Chênh lệch</th><th>Dự trữ</th><th>Đơn vị</th><th>Tình trạng</th></tr></thead><tbody>${html || `<tr class="emptyrow"><td data-l="" colspan="11"><div class="empty">Không có công việc nào.</div></td></tr>`}</tbody>`;
    $('[data-more]', el).innerHTML = L.length > sState.lim && !grouped ? `<button class="btn" data-ml>Hiện thêm (${L.length - sState.lim} việc)</button>` : '';
  };
  el.addEventListener('click', e => {
    const c = e.target.closest('[data-c]'); if(c && c.classList.contains('chip')){ sState.f = c.dataset.c; sState.lim = 400; paint(); return; }
    const g = e.target.closest('tr.grp'); if(g){ const k = g.dataset.g; sState.closed.has(k) ? sState.closed.delete(k) : sState.closed.add(k); paint(); return; }
    const tr = e.target.closest('tr.ed'); if(tr) editAct(tr.dataset.c);
    if(e.target.closest('[data-ml]')){ sState.lim += 400; paint(); }
  });
  $('[data-q]', el).oninput = e => { sState.q = e.target.value.toLowerCase(); paint(); };
  $('[data-r]', el).onchange = e => { sState.r = e.target.value; paint(); };
  $('[data-up]', el).onclick = () => A.pickFile('.xer,.xlsx,.xls,.csv', f => A.openImport(f, {target:'sched'}));
  $('[data-tpl]', el).onclick = () => A.downloadTemplate('sched');
  $('[data-bl]', el).onclick = async () => { const R = A.schedRows(); if(!R.length) return A.toast('Chưa có tiến độ.'); if(!await A.confirm('Lấy ngày bắt đầu / kết thúc hiện tại làm kế hoạch gốc cho toàn bộ công việc?', 'Chốt')) return; try{ await writeSched(R.map(r => ({...r, bs:r.s, bf:r.f})), {baselineAt:today()}); A.toast('Đã chốt kế hoạch gốc'); A.refresh(); }catch(e){ A.toast('Lỗi: ' + (e.message || e)); } };
  $('[data-xl]', el).onclick = async () => { const X = await xls(); const R = A.schedRows().length ? A.schedRows() : pl3Rows(); const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['Mã', 'Công việc', 'Hạng mục', 'KH bắt đầu', 'KH kết thúc', 'Bắt đầu', 'Kết thúc', '% hoàn thành', 'Chênh lệch (ngày)', 'Dự trữ', 'Đơn vị', 'Tình trạng']].concat(R.map(r => [r.c, r.n, r.w, A.fmt(r.bs), A.fmt(r.bf), A.fmt(r.s), A.fmt(r.f), r.p, varDays(r), r.tf, r.r, A.schedStatus(r).label]))), 'Tiến độ'); X.writeFile(wb, `Tien do ${today()}.xlsx`); };
  paint();
  return A.onChange(() => { if(A.idle()) paint(); });
};
function editAct(code){
  const C = A.list('schedchunk'); let ch = null, idx = -1;
  for(const c of C){ const i = (c.rows || []).findIndex(r => r.c === code); if(i >= 0){ ch = c; idx = i; break; } }
  if(!ch) return; const r = ch.rows[idx];
  const m = A.modal({title:`${r.c} – ${r.n}`, body:`<div class="form"><label class="fl"><span>Bắt đầu</span><input class="f" type="date" name="s" value="${esc(r.s || '')}"></label><label class="fl"><span>Kết thúc</span><input class="f" type="date" name="f" value="${esc(r.f || '')}"></label><label class="fl"><span>Bắt đầu thực tế</span><input class="f" type="date" name="as" value="${esc(r.as || '')}"></label><label class="fl"><span>Kết thúc thực tế</span><input class="f" type="date" name="af" value="${esc(r.af || '')}"></label><label class="fl"><span>% hoàn thành</span><input class="f" inputmode="decimal" name="p" value="${esc(r.p ?? '')}"></label><label class="fl"><span>Đơn vị thực hiện</span><input class="f" name="r" value="${esc(r.r || '')}"></label><label class="fl w3"><span>Ghi chú</span><textarea class="f" rows="2" name="note">${esc(r.note || '')}</textarea></label></div>`, foot:`<button class="btn" data-x>Hủy</button><button class="btn pri" data-ok>Lưu</button>`});
  $('[data-ok]', m.el).onclick = async () => { const f = A.formData(m.el); const rows = ch.rows.slice(); rows[idx] = {...r, ...f, p:f.p === '' ? null : A.toNum(f.p)}; try{ await A.save('schedchunk', ch.id, {...A.strip(ch), rows}); m.close(); A.refresh(); }catch(e){} };
}
A.CUSTOM.lookahead = el => {
  el.innerHTML = `<div class="vhead"><div><h2>Kế hoạch 3 tuần</h2></div><span class="sp"></span><div class="btns"><button class="btn" data-xl>Tải Excel</button></div></div><div data-w></div>`;
  const weeks = () => { const t = today(), R = A.schedRows().filter(r => !isDone(r)); return [0, 1, 2].map(w => { const a = A.addDays(t, w * 7), b = A.addDays(t, w * 7 + 6); return {a, b, rows:R.filter(r => (r.s || r.bs) <= b && (r.f || r.bf) >= a && (w === 0 || (r.s || r.bs) >= a)).sort((x, y) => (x.s || '').localeCompare(y.s || ''))}; }); };
  const paint = () => {
    if(!A.schedRows().length){ $('[data-w]', el).innerHTML = `<section class="panel"><div class="empty">Chưa có file tiến độ. <a href="#evn/tien-do/tong-the">Tải file tiến độ</a> để web tự lập kế hoạch 3 tuần.</div></section>`; return; }
    $('[data-w]', el).innerHTML = weeks().map((w, i) => `<section class="panel" style="margin-bottom:12px"><header><h3>Tuần ${i + 1}: ${A.fmt(w.a)} – ${A.fmt(w.b)}</h3><span class="sp"></span><span class="mut">${w.rows.length} việc</span></header><div class="tbox"><table class="stack"><thead><tr><th>Mã</th><th>Công việc</th><th>Bắt đầu</th><th>Kết thúc</th><th>%</th><th>Đơn vị</th><th>Tình trạng</th></tr></thead><tbody>${w.rows.map(r => { const s = A.schedStatus(r); return `<tr><td data-l="Mã"><b>${esc(r.c)}</b></td><td data-l="Công việc">${esc(r.n)}<br><small class="mut">${esc(r.w || '')}</small></td><td data-l="Bắt đầu">${A.fmt(r.s)}</td><td data-l="Kết thúc">${A.fmt(r.f)}</td><td data-l="%" class="num">${r.p ?? 0}%</td><td data-l="Đơn vị">${esc(r.r || '')}</td><td data-l="Tình trạng"><span class="tag ${s.cls}">${s.label}</span></td></tr>`; }).join('') || '<tr class="emptyrow"><td data-l="" colspan="7"><div class="empty">Không có việc.</div></td></tr>'}</tbody></table></div></section>`).join('');
  };
  $('[data-xl]', el).onclick = async () => { const X = await xls(); const wb = X.utils.book_new(); weeks().forEach((w, i) => X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([[`Tuần ${i + 1}: ${A.fmt(w.a)} – ${A.fmt(w.b)}`], ['Mã', 'Công việc', 'Hạng mục', 'Bắt đầu', 'Kết thúc', '%', 'Đơn vị']].concat(w.rows.map(r => [r.c, r.n, r.w, A.fmt(r.s), A.fmt(r.f), r.p, r.r]))), `Tuan ${i + 1}`)); X.writeFile(wb, `Ke hoach 3 tuan ${today()}.xlsx`); };
  paint(); return A.onChange(() => { if(A.idle()) paint(); });
};
A.CUSTOM.schedlog = el => {
  el.innerHTML = `<section class="panel"><header><h2>Các lần cập nhật tiến độ</h2></header><div class="tbox"><table class="stack" data-t></table></div></section><div data-r style="margin-top:12px"></div>`;
  const paint = () => { const L = A.list('uplog').filter(x => x.table === 'sched').sort((a, b) => (b.at || '').localeCompare(a.at || ''));
    $('[data-t]', el).innerHTML = `<thead><tr><th>Ngày</th><th>File</th><th>Số công việc</th></tr></thead><tbody>${L.map(x => `<tr><td data-l="Ngày">${A.fmt((x.at || '').slice(0, 10))}</td><td data-l="File">${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.name)}</a>` : esc(x.name)}</td><td data-l="Số công việc" class="num">${x.rows || ''}</td></tr>`).join('') || '<tr class="emptyrow"><td data-l="" colspan="3"><div class="empty">Chưa có lần cập nhật nào.</div></td></tr>'}</tbody>`; };
  paint(); const off = A.onChange(() => { if(A.idle()) paint(); }); const off2 = A.reg($('[data-r]', el), 'schedver'); return () => { off(); off2(); };
};

/* =================================================================== TIẾN ĐỘ THI CÔNG HẰNG NGÀY */
A.dailyDocs = () => A.list('dailyrep').slice().sort((a, b) => (a.date || a.id).localeCompare(b.date || b.id));
const DKEY = r => [r.ntp, r.area, r.item].map(x => A.normText(x)).join('|');
A.dailyCum = upto => { const acc = new Map(); A.dailyDocs().forEach(d => { if(upto && d.date > upto) return; (d.rows || []).forEach(r => { const k = DKEY(r); const o = acc.get(k) || {ntp:r.ntp, area:r.area, item:r.item, unit:r.unit, qc:null, cum:0, last:''}; if(r.qc) o.qc = +r.qc; if(r.qcum !== null && r.qcum !== undefined && r.qcum !== '') o.cum = +r.qcum; else o.cum += +r.qd || 0; o.last = d.date; acc.set(k, o); }); }); return [...acc.values()]; };
A.importSchema('daily', {label:'Báo cáo tiến độ thi công hằng ngày', route:'evn/thi-cong/ngay',
  fields:[{k:'date', l:'Ngày', t:'date', syn:['ngay', 'date', 'ngay bao cao', 'ngay thuc hien']}, {k:'ntp', l:'Nhà thầu', syn:['nha thau', 'nha thau phu', 'don vi thi cong', 'contractor', 'subcontractor', 'don vi']}, {k:'area', l:'Hạng mục', syn:['hang muc', 'khu vuc', 'area', 'vi tri', 'cong trinh']},
    {k:'item', l:'Công việc', syn:['cong viec', 'noi dung cong viec', 'noi dung', 'work item', 'description', 'dien giai', 'ten cong viec']}, {k:'unit', l:'Đơn vị tính', syn:['don vi tinh', 'dvt', 'unit', 'd v t']},
    {k:'qc', l:'Khối lượng hợp đồng', t:'num', syn:['kl hop dong', 'khoi luong hop dong', 'kl thiet ke', 'khoi luong thiet ke', 'tong khoi luong', 'contract qty', 'kl ke hoach', 'khoi luong ke hoach']},
    {k:'qd', l:'Khối lượng hôm nay', t:'num', syn:['kl ngay', 'kl trong ngay', 'thuc hien ngay', 'kl thuc hien', 'khoi luong thuc hien', 'khoi luong trong ngay', 'hom nay', 'today', 'daily qty', 'thuc hien']},
    {k:'qcum', l:'Lũy kế', t:'num', syn:['luy ke', 'kl luy ke', 'khoi luong luy ke', 'cumulative', 'luy ke den nay']}, {k:'men', l:'Nhân lực (người)', t:'num', syn:['nhan luc', 'nhan cong', 'so nguoi', 'cong nhan', 'manpower', 'workers', 'lao dong']},
    {k:'eq', l:'Thiết bị (chiếc)', t:'num', syn:['thiet bi', 'may thi cong', 'xe may', 'equipment', 'may moc']}, {k:'note', l:'Ghi chú / vướng mắc', syn:['ghi chu', 'vuong mac', 'kien nghi', 'remark', 'note', 'kho khan']}],
  required:[['item', 'area'], ['qd', 'qcum', 'men', 'eq']],
  example:{date:'11/12/2026', ntp:'HAVICON', area:'San nền nhà máy chính', item:'Đắp cát san nền', unit:'m3', qc:250000, qd:3200, qcum:41500, men:45, eq:12, note:'Mưa chiều, nghỉ 2 giờ'},
  options:[{k:'replace', l:'Thay số liệu cũ của cùng ngày và cùng nhà thầu', def:true}],
  apply:async (rows, ctx) => {
    let def = today(); const head = (ctx.raw.rows || []).slice(0, 8).flat().map(String).join(' '); const dm = /(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/.exec(head); if(dm) def = A.toISO(dm[0]) || def;
    const byDate = {}; rows.forEach(r => { const d = r.date || def; (byDate[d] = byDate[d] || []).push(r); });
    const ops = Object.entries(byDate).map(([d, R]) => { const cur = A.byId('dailyrep', d) || {date:d, rows:[]}; const ntps = new Set(R.map(r => A.normText(r.ntp)));
      const keep = ctx.opts.replace ? (cur.rows || []).filter(x => !ntps.has(A.normText(x.ntp))) : (cur.rows || []);
      return {path:`dailyrep/${d}`, data:{...A.strip(cur), date:d, rows:keep.concat(R.map(r => ({id:A.uid(), ntp:r.ntp || '', area:r.area || '', item:r.item || r.area || '', unit:r.unit || '', qc:n0(r.qc), qd:n0(r.qd), qcum:n0(r.qcum), men:n0(r.men), eq:n0(r.eq), note:r.note || ''})))}}; });
    await A.batchWrite(ops, 'Đang lưu báo cáo ngày'); A.dailyDate = Object.keys(byDate).sort().pop();
    return {n:rows.length, note:Object.keys(byDate).length + ' ngày'};
  }});
const D_DOCS = () => A.dailyDocs();
A.dailyDate = null;
function editDailyRow(date, row){
  const isNew = !row; row = row || {};
  const ntps = [...new Set(A.list('contracts').filter(c => A.contractSide(c) === 'ntp').map(c => (c.party || '').replace(/\s*\(MST.*$/i, '').trim()).filter(Boolean))];
  const m = A.modal({title:isNew ? 'Thêm dòng báo cáo ngày' : 'Sửa dòng báo cáo', body:`<div class="form"><label class="fl"><span>Ngày</span><input class="f" type="date" name="date" value="${esc(date)}"></label><label class="fl w2"><span>Nhà thầu</span><input class="f" name="ntp" list="ntpl" value="${esc(row.ntp || '')}"><datalist id="ntpl">${ntps.map(n => `<option value="${esc(n)}">`).join('')}</datalist></label>
    <label class="fl"><span>Hạng mục</span><input class="f" name="area" value="${esc(row.area || '')}"></label><label class="fl w2"><span>Công việc</span><input class="f" name="item" value="${esc(row.item || '')}"></label><label class="fl"><span>Đơn vị tính</span><input class="f" name="unit" value="${esc(row.unit || '')}"></label>
    <label class="fl"><span>Khối lượng hợp đồng</span><input class="f" inputmode="decimal" name="qc" value="${esc(row.qc ?? '')}"></label><label class="fl"><span>Khối lượng hôm nay</span><input class="f" inputmode="decimal" name="qd" value="${esc(row.qd ?? '')}"></label><label class="fl"><span>Lũy kế (nếu có)</span><input class="f" inputmode="decimal" name="qcum" value="${esc(row.qcum ?? '')}"></label>
    <label class="fl"><span>Nhân lực (người)</span><input class="f" inputmode="numeric" name="men" value="${esc(row.men ?? '')}"></label><label class="fl"><span>Thiết bị (chiếc)</span><input class="f" inputmode="numeric" name="eq" value="${esc(row.eq ?? '')}"></label><label class="fl w3"><span>Ghi chú / vướng mắc</span><textarea class="f" rows="2" name="note">${esc(row.note || '')}</textarea></label></div>`,
    foot:`${isNew ? '' : '<button class="btn danger" data-del>Xóa</button><span style="flex:1"></span>'}<button class="btn" data-x>Hủy</button><button class="btn pri" data-ok>Lưu</button>`});
  const save = async del => { const f = A.formData(m.el); const d = f.date || date; const src = A.byId('dailyrep', date) || {date, rows:[]};
    let rows = (src.rows || []).filter(x => x.id !== row.id); const rec = {id:row.id || A.uid(), ntp:f.ntp, area:f.area, item:f.item, unit:f.unit, qc:A.toNum(f.qc), qd:A.toNum(f.qd), qcum:A.toNum(f.qcum), men:A.toNum(f.men), eq:A.toNum(f.eq), note:f.note};
    const ops = [];
    if(d === date){ if(!del) rows.push(rec); ops.push({path:`dailyrep/${date}`, data:{...A.strip(src), date, rows}}); }
    else { ops.push({path:`dailyrep/${date}`, data:{...A.strip(src), date, rows}}); const dst = A.byId('dailyrep', d) || {date:d, rows:[]}; if(!del) ops.push({path:`dailyrep/${d}`, data:{...A.strip(dst), date:d, rows:(dst.rows || []).concat([rec])}}); A.dailyDate = d; }
    try{ await A.batchWrite(ops); m.close(); A.refresh(); }catch(e){ A.toast('Lỗi: ' + (e.message || e)); } };
  $('[data-ok]', m.el).onclick = () => { if(!$('[name=item]', m.el).value.trim()) return A.toast('Chưa nhập công việc'); save(false); };
  const dl = $('[data-del]', m.el); if(dl) dl.onclick = async () => { if(await A.confirm('Xóa dòng này?', 'Xóa')) save(true); };
}
function editDayInfo(date){
  const d = A.byId('dailyrep', date) || {date, rows:[]};
  const m = A.modal({title:`Thời tiết, ghi chú & hình ảnh – ${A.fmt(date)}`, body:`<div class="form"><label class="fl"><span>Thời tiết</span><input class="f" name="weather" value="${esc(d.weather || '')}" placeholder="VD: Nắng sáng, mưa chiều"></label><label class="fl w3"><span>Ghi chú chung trong ngày</span><textarea class="f" rows="3" name="note">${esc(d.note || '')}</textarea></label><label class="fl w3"><span>Hình ảnh, video</span><div class="files" data-files="photos">${(d.photos || []).map((x, i) => `<div class="row fi" data-i="${i}"><a href="${esc(x.url)}" target="_blank" rel="noopener">📷 ${esc(x.name)}</a><button type="button" class="btn sm ghost" data-rm>✕</button></div>`).join('')}<input type="file" multiple accept="image/*,video/*" data-up></div></label></div>`, foot:`<button class="btn" data-x>Hủy</button><button class="btn pri" data-ok>Lưu</button>`});
  const keep = (d.photos || []).slice();
  m.el.addEventListener('click', e => { const r = e.target.closest('[data-rm]'); if(r){ keep[+r.closest('.fi').dataset.i] = null; r.closest('.fi').remove(); } });
  $('[data-ok]', m.el).onclick = async () => { const f = A.formData(m.el); const up = await A.uploadFiles([...$('[data-up]', m.el).files], `Hình ảnh thi công/${date}`); try{ await A.save('dailyrep', date, {...A.strip(d), date, weather:f.weather, note:f.note, photos:keep.filter(Boolean).concat(up)}); m.close(); A.refresh(); }catch(e){} };
}
A.CUSTOM.dailyDay = el => {
  el.innerHTML = `<div class="vhead"><div><h2>Báo cáo tiến độ thi công hằng ngày</h2></div><span class="sp"></span><div class="btns"><button class="btn pri" data-up>⬆ Tải báo cáo ngày (Excel)</button><button class="btn" data-tpl>File mẫu</button><button class="btn" data-add>+ Thêm dòng</button><button class="btn" data-xl>Tải Excel</button></div></div>
    <section class="panel"><div class="row dnav"><button class="btn sm" data-p aria-label="Ngày trước">‹</button><input class="f" type="date" data-d style="width:auto"><button class="btn sm" data-n aria-label="Ngày sau">›</button><button class="btn sm" data-t>Hôm nay</button><span style="flex:1"></span><button class="btn sm" data-info>Thời tiết · hình ảnh</button></div><div class="kpis" data-k style="margin-top:10px"></div><div data-day class="mut"></div></section>
    <section class="panel" style="margin-top:12px"><div class="tbox" style="max-height:70vh"><table class="stack" data-tb></table></div></section>`;
  const cur = () => A.dailyDate || (D_DOCS().filter(d => (d.rows || []).length).pop() || {}).date || today();
  const paint = () => {
    const date = cur(); $('[data-d]', el).value = date;
    const d = A.byId('dailyrep', date) || {rows:[]}, R = (d.rows || []).slice().sort((a, b) => (a.ntp || '').localeCompare(b.ntp || '') || (a.area || '').localeCompare(b.area || ''));
    const cum = new Map(A.dailyCum(date).map(x => [DKEY(x), x]));
    const ntps = [...new Set(R.map(r => r.ntp).filter(Boolean))];
    $('[data-k]', el).innerHTML = kpi(ntps.length, 'Nhà thầu báo cáo') + kpi(A.num(sum(R, r => r.men)), 'Nhân lực (người)') + kpi(A.num(sum(R, r => r.eq)), 'Thiết bị (chiếc)') + kpi(R.filter(r => +r.qd > 0).length, 'Công việc có khối lượng') + kpi(R.filter(r => r.note).length, 'Ghi chú / vướng mắc', R.some(r => r.note) ? 'och' : '');
    $('[data-day]', el).innerHTML = [d.weather ? `Thời tiết: <b>${esc(d.weather)}</b>` : '', d.note ? esc(d.note) : '', (d.photos || []).length ? `${d.photos.length} ảnh/video` : ''].filter(Boolean).join(' · ');
    let last = null;
    $('[data-tb]', el).innerHTML = `<thead><tr><th>Nhà thầu</th><th>Hạng mục</th><th>Công việc</th><th>ĐVT</th><th>KL hợp đồng</th><th>KL hôm nay</th><th>Lũy kế</th><th>% hoàn thành</th><th>Nhân lực</th><th>Thiết bị</th><th>Ghi chú / vướng mắc</th></tr></thead><tbody>${R.map(r => { const c = cum.get(DKEY(r)) || {}; const qc = +r.qc || c.qc, cv = r.qcum !== null && r.qcum !== undefined && r.qcum !== '' ? +r.qcum : c.cum; const p = qc ? cv / qc * 100 : null; const head = r.ntp !== last; last = r.ntp;
      return `<tr class="ed ${head ? 'first' : ''}" data-id="${esc(r.id)}"><td data-l="Nhà thầu"><b>${esc(r.ntp || '—')}</b></td><td data-l="Hạng mục">${esc(r.area || '')}</td><td data-l="Công việc">${esc(r.item || '')}</td><td data-l="ĐVT">${esc(r.unit || '')}</td><td data-l="KL hợp đồng" class="num">${qc ? A.num(qc, 2) : '—'}</td><td data-l="KL hôm nay" class="num"><b>${r.qd !== null && r.qd !== undefined ? A.num(r.qd, 2) : '—'}</b></td><td data-l="Lũy kế" class="num">${cv ? A.num(cv, 2) : '—'}</td><td data-l="% hoàn thành" class="num">${p === null ? '—' : `<div class="bar sm"><i style="width:${Math.min(100, p)}%"></i></div>${pctTxt(p)}`}</td><td data-l="Nhân lực" class="num">${r.men ?? '—'}</td><td data-l="Thiết bị" class="num">${r.eq ?? '—'}</td><td data-l="Ghi chú">${esc(r.note || '')}</td></tr>`; }).join('') || `<tr class="emptyrow"><td data-l="" colspan="11"><div class="empty">Chưa có báo cáo ngày ${A.fmt(date)}.</div></td></tr>`}</tbody>`;
  };
  const go = n => { A.dailyDate = A.addDays(cur(), n); paint(); };
  el.addEventListener('click', e => { const tr = e.target.closest('tr.ed'); if(tr){ const d = A.byId('dailyrep', cur()); editDailyRow(cur(), (d.rows || []).find(r => r.id === tr.dataset.id)); } });
  $('[data-p]', el).onclick = () => go(-1); $('[data-n]', el).onclick = () => go(1); $('[data-t]', el).onclick = () => { A.dailyDate = today(); paint(); };
  $('[data-d]', el).onchange = e => { if(e.target.value){ A.dailyDate = e.target.value; paint(); } };
  $('[data-info]', el).onclick = () => editDayInfo(cur());
  $('[data-add]', el).onclick = () => editDailyRow(cur(), null);
  $('[data-up]', el).onclick = () => A.pickFile('.xlsx,.xls,.csv', f => A.openImport(f, {target:'daily'}));
  $('[data-tpl]', el).onclick = () => A.downloadTemplate('daily');
  $('[data-xl]', el).onclick = async () => { const X = await xls(); const date = cur(), d = A.byId('dailyrep', date) || {rows:[]}; const cum = new Map(A.dailyCum(date).map(x => [DKEY(x), x])); const wb = X.utils.book_new();
    X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([[`BÁO CÁO TIẾN ĐỘ THI CÔNG NGÀY ${A.fmt(date)}`], [d.weather ? 'Thời tiết: ' + d.weather : ''], ['Nhà thầu', 'Hạng mục', 'Công việc', 'ĐVT', 'KL hợp đồng', 'KL hôm nay', 'Lũy kế', '% hoàn thành', 'Nhân lực', 'Thiết bị', 'Ghi chú']].concat((d.rows || []).map(r => { const c = cum.get(DKEY(r)) || {}; const qc = +r.qc || c.qc, cv = r.qcum ?? c.cum; return [r.ntp, r.area, r.item, r.unit, qc || '', r.qd ?? '', cv ?? '', qc ? Math.round(cv / qc * 1000) / 10 : '', r.men ?? '', r.eq ?? '', r.note || '']; }))), 'Bao cao ngay'); X.writeFile(wb, `Bao cao thi cong ${date}.xlsx`); };
  paint(); return A.onChange(() => { if(A.idle()) paint(); });
};
A.CUSTOM.dailyCumView = el => {
  let fN = '';
  el.innerHTML = `<div class="vhead"><div><h2>Lũy kế khối lượng theo công việc</h2></div><span class="sp"></span><div class="btns"><button class="btn" data-xl>Tải Excel</button></div></div><section class="panel"><div class="chips" data-f></div><div class="tbox" style="max-height:72vh;margin-top:10px"><table class="stack" data-t></table></div></section>`;
  const paint = () => { const C = A.dailyCum(); const ntps = [...new Set(C.map(x => x.ntp).filter(Boolean))].sort();
    $('[data-f]', el).innerHTML = [''].concat(ntps).map(n => `<button class="chip ${fN === n ? 'on' : ''}" data-c="${esc(n)}">${esc(n || 'Tất cả')}</button>`).join('');
    const L = C.filter(x => !fN || x.ntp === fN).sort((a, b) => (a.ntp || '').localeCompare(b.ntp || '') || (a.area || '').localeCompare(b.area || ''));
    $('[data-t]', el).innerHTML = `<thead><tr><th>Nhà thầu</th><th>Hạng mục</th><th>Công việc</th><th>ĐVT</th><th>KL hợp đồng</th><th>Lũy kế</th><th>% hoàn thành</th><th>Cập nhật</th></tr></thead><tbody>${L.map(x => { const p = x.qc ? x.cum / x.qc * 100 : null; return `<tr><td data-l="Nhà thầu"><b>${esc(x.ntp || '')}</b></td><td data-l="Hạng mục">${esc(x.area || '')}</td><td data-l="Công việc">${esc(x.item || '')}</td><td data-l="ĐVT">${esc(x.unit || '')}</td><td data-l="KL hợp đồng" class="num">${x.qc ? A.num(x.qc, 2) : '—'}</td><td data-l="Lũy kế" class="num"><b>${A.num(x.cum, 2)}</b></td><td data-l="% hoàn thành" class="num">${p === null ? '—' : `<div class="bar sm"><i style="width:${Math.min(100, p)}%"></i></div>${pctTxt(p)}`}</td><td data-l="Cập nhật">${A.fmt(x.last)}</td></tr>`; }).join('') || '<tr class="emptyrow"><td data-l="" colspan="8"><div class="empty">Chưa có số liệu thi công.</div></td></tr>'}</tbody>`;
    A.$$('[data-c]', el).forEach(b => b.onclick = () => { fN = b.dataset.c; paint(); }); };
  $('[data-xl]', el).onclick = async () => { const X = await xls(); const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['Nhà thầu', 'Hạng mục', 'Công việc', 'ĐVT', 'KL hợp đồng', 'Lũy kế', '% hoàn thành', 'Cập nhật']].concat(A.dailyCum().map(x => [x.ntp, x.area, x.item, x.unit, x.qc, x.cum, x.qc ? Math.round(x.cum / x.qc * 1000) / 10 : '', A.fmt(x.last)]))), 'Luy ke'); X.writeFile(wb, `Luy ke thi cong ${today()}.xlsx`); };
  paint(); return A.onChange(() => { if(A.idle()) paint(); });
};
A.CUSTOM.dailyRes = el => {
  el.innerHTML = `<div class="vhead"><div><h2>Nhân lực & thiết bị 30 ngày gần nhất</h2></div></div><section class="panel" data-c></section><section class="panel" style="margin-top:12px"><div class="tbox" style="max-height:60vh"><table class="stack" data-t></table></div></section>`;
  const paint = () => { const t = today(), days = [...Array(30).keys()].map(i => A.addDays(t, i - 29)); const D = new Map(D_DOCS().map(d => [d.date, d]));
    const vals = days.map(d => { const R = (D.get(d) || {}).rows || []; return {d, men:sum(R, r => r.men), eq:sum(R, r => r.eq)}; });
    const mx = Math.max(10, ...vals.map(v => v.men)), mxe = Math.max(5, ...vals.map(v => v.eq)); const W = 760, H = 200, bw = (W - 40) / 30;
    $('[data-c]', el).innerHTML = `<svg class="bars" viewBox="0 0 ${W} ${H + 22}" role="img" aria-label="Biểu đồ nhân lực và thiết bị">${vals.map((v, i) => `<rect x="${30 + i * bw + 2}" y="${H - v.men / mx * H}" width="${bw * .5 - 2}" height="${v.men / mx * H}" class="bm"><title>${A.fmt(v.d)}: ${v.men} người</title></rect><rect x="${30 + i * bw + bw * .5}" y="${H - v.eq / mxe * H}" width="${bw * .4}" height="${v.eq / mxe * H}" class="be"><title>${A.fmt(v.d)}: ${v.eq} thiết bị</title></rect>${i % 5 === 0 ? `<text x="${30 + i * bw}" y="${H + 16}">${v.d.slice(8)}/${v.d.slice(5, 7)}</text>` : ''}`).join('')}</svg><div class="legend"><span><i class="bm"></i>Nhân lực (cao nhất ${mx})</span><span><i class="be"></i>Thiết bị (cao nhất ${mxe})</span></div>`;
    const ntps = [...new Set(D_DOCS().flatMap(d => (d.rows || []).map(r => r.ntp)).filter(Boolean))].sort();
    $('[data-t]', el).innerHTML = `<thead><tr><th>Ngày</th>${ntps.map(n => `<th>${esc(n)}</th>`).join('')}<th>Tổng người</th><th>Tổng thiết bị</th></tr></thead><tbody>${vals.slice().reverse().filter(v => v.men || v.eq).map(v => { const R = (D.get(v.d) || {}).rows || []; return `<tr><td data-l="Ngày"><b>${A.fmt(v.d)}</b></td>${ntps.map(n => `<td data-l="${esc(n)}" class="num">${A.num(sum(R.filter(r => r.ntp === n), r => r.men)) || '—'}</td>`).join('')}<td data-l="Tổng người" class="num"><b>${v.men}</b></td><td data-l="Tổng thiết bị" class="num">${v.eq}</td></tr>`; }).join('') || `<tr class="emptyrow"><td data-l="" colspan="${ntps.length + 3}"><div class="empty">Chưa có số liệu.</div></td></tr>`}</tbody>`; };
  paint(); return A.onChange(() => { if(A.idle()) paint(); });
};

/* =================================================================== THEO DÕI THANH TOÁN EPC */
const money2 = (u, v) => [u ? `<div>${A.num(u, 2)} <small>USD</small></div>` : '', v ? `<div>${A.num(v)} <small>VND</small></div>` : ''].join('') || '<span class="mut">—</span>';
const EPC_STEPS = ['Lập hồ sơ', 'Nộp CĐT', 'CĐT nhận đủ hồ sơ (bắt đầu 42 ngày)', 'Đề nghị TCT xuất hóa đơn', 'Tiền về tài khoản TCT', 'Chia phần LILAMA / PC'];
const epcStepIdx = r => r.dL || r.dPC ? 5 : r.dPaid ? 4 : r.dInvoice ? 3 : r.dComplete ? 2 : r.dSubmit ? 1 : 0;
const procChain = (steps, counts) => `<div class="proc">${steps.map((s, i) => `<div class="ps"><b>${i + 1}</b><span>${esc(s)}</span>${counts ? `<em>${counts[i] || 0}</em>` : ''}</div>`).join('<i>›</i>')}</div>`;
const lilamaValue = () => { const k = (((A.data.plan || {}).appx || []).find(a => a.code === 'PL8') || {key:[]}).key.find(x => /^LILAMA/.test(x)) || ''; const m = /([\d.,]+)\s*USD\s*\+\s*([\d.,]+)\s*VND/.exec(k); return m ? {usd:A.toNum(m[1].replace(/\./g, '').replace(',', '.')), vnd:A.toNum(m[2])} : {usd:0, vnd:0}; };
A.importSchema('epcpay', {label:'Theo dõi thanh toán EPC', route:'evn/thanh-toan/theo-doi',
  fields:[{k:'no', l:'Đợt', syn:['dot', 'dot thanh toan', 'so dot', 'payment no', 'ipc', 'ky thanh toan']}, {k:'kind', l:'Loại khoản', syn:['loai', 'loai khoan', 'noi dung', 'hang muc thanh toan']},
    {k:'usd', l:'Đề nghị (USD)', t:'num', syn:['de nghi usd', 'gia tri de nghi usd', 'usd', 'gia tri usd']}, {k:'vnd', l:'Đề nghị (VND)', t:'num', syn:['de nghi vnd', 'gia tri de nghi vnd', 'vnd', 'gia tri vnd', 'gia tri de nghi']},
    {k:'apUsd', l:'Được duyệt (USD)', t:'num', syn:['duoc duyet usd', 'gia tri duyet usd', 'approved usd']}, {k:'apVnd', l:'Được duyệt (VND)', t:'num', syn:['duoc duyet vnd', 'gia tri duyet vnd', 'approved vnd', 'gia tri duoc duyet']},
    {k:'dSubmit', l:'Ngày nộp CĐT', t:'date', syn:['ngay nop', 'ngay trinh', 'ngay nop cdt', 'submitted']}, {k:'dComplete', l:'Ngày CĐT nhận đủ hồ sơ', t:'date', syn:['ngay cdt nhan', 'nhan du ho so', 'ngay nhan du', 'ngay nhan ho so hop le']},
    {k:'dPaid', l:'Ngày tiền về', t:'date', syn:['ngay tien ve', 'ngay thanh toan', 'ngay nhan tien', 'paid date']}],
  required:[['no'], ['usd', 'vnd', 'apUsd', 'apVnd']],
  example:{no:'TT-01', kind:'Tạm thanh toán', usd:1250000, vnd:25000000000, dSubmit:'05/01/2027'},
  apply:async rows => { const E = A.list('epcpay'); const ops = rows.map(r => { const ex = E.find(x => A.normText(x.no) === A.normText(r.no)); const data = {...(ex ? A.strip(ex) : {}), ...Object.fromEntries(Object.entries(r).filter(([, v]) => v !== '' && v !== null))}; return {path:`epcpay/${ex ? ex.id : A.uid()}`, data}; }); await A.batchWrite(ops); return {n:ops.length}; }});
A.CUSTOM.epctrack = el => {
  el.innerHTML = `<div class="vhead"><div><h2>Bảng theo dõi thanh toán EPC</h2></div><span class="sp"></span><div class="btns"><button class="btn pri" data-add>+ Thêm đợt</button><button class="btn" data-up>⬆ Tải file</button><button class="btn" data-tpl>File mẫu</button><button class="btn" data-xl>Tải Excel</button></div></div>
    <section class="panel" data-proc></section><section class="panel" style="margin-top:12px"><div class="kpis" data-k></div></section>
    <section class="panel" style="margin-top:12px"><div class="tbox" style="max-height:72vh"><table class="stack" data-t></table></div></section>`;
  const paint = () => {
    const L = A.list('epcpay').slice().sort((a, b) => (a.dPlan || a.dSubmit || '9').localeCompare(b.dPlan || b.dSubmit || '9')), t = today(), lv = lilamaValue();
    const cnt = [0, 0, 0, 0, 0, 0]; L.forEach(r => cnt[epcStepIdx(r)]++);
    $('[data-proc]', el).innerHTML = procChain(EPC_STEPS, cnt);
    const recv = L.filter(r => r.dL || r.dPaid), rU = sum(recv, r => r.lUsd), rV = sum(recv, r => r.lVnd);
    const wait = L.filter(r => r.dComplete && !r.dPaid), over = wait.filter(r => A.addDays(r.dComplete, 42) < t);
    $('[data-k]', el).innerHTML = kpi(`${A.compact(lv.usd)} USD<br>${A.compact(lv.vnd)} VND`, 'Giá trị phần LILAMA (chưa thuế)') + kpi(`${A.compact(rU)} USD<br>${A.compact(rV)} VND`, `LILAMA đã nhận${lv.vnd ? ` (${pctTxt(rV / lv.vnd * 100)} VND)` : ''}`, 'teal') + kpi(wait.length, 'Đợt chờ CĐT trả', wait.length ? 'och' : '') + kpi(over.length, 'Đợt CĐT quá hạn 42 ngày', over.length ? 'red' : '');
    $('[data-t]', el).innerHTML = `<thead><tr><th>Đợt</th><th>Loại</th><th>Đề nghị</th><th>Được duyệt</th><th>Thu hồi tạm ứng</th><th>Giữ lại</th><th>Phần LILAMA</th><th>Hồ sơ</th><th>Nộp CĐT</th><th>CĐT nhận đủ</th><th>Hạn CĐT trả</th><th>Tiền về</th><th>Chậm</th><th>Bước</th></tr></thead><tbody>${L.map(r => { const due = r.dComplete ? A.addDays(r.dComplete, 42) : null; const late = due ? A.diff(due, r.dPaid || t) : null; const si = epcStepIdx(r);
      return `<tr class="ed" data-id="${esc(r.id)}"><td data-l="Đợt"><b>${esc(r.no || '')}</b></td><td data-l="Loại">${esc(r.kind || '')}</td><td data-l="Đề nghị" class="num">${money2(r.usd, r.vnd)}</td><td data-l="Được duyệt" class="num">${money2(r.apUsd, r.apVnd)}</td><td data-l="Thu hồi tạm ứng" class="num">${money2(r.recUsd, r.recVnd)}</td><td data-l="Giữ lại" class="num">${money2(r.retUsd, r.retVnd)}</td><td data-l="Phần LILAMA" class="num">${money2(r.lUsd, r.lVnd)}</td>
        <td data-l="Hồ sơ"><span class="tag ${(r.docs || []).length >= 6 ? 'ok' : (r.docs || []).length ? 'och' : ''}">${(r.docs || []).length}/9</span></td><td data-l="Nộp CĐT">${A.fmt(r.dSubmit)}${!r.dSubmit && r.dPlan ? `<br><small class="mut">dự kiến ${A.fmt(r.dPlan)}</small>` : ''}</td><td data-l="CĐT nhận đủ">${A.fmt(r.dComplete)}</td><td data-l="Hạn CĐT trả"><b class="${due && !r.dPaid && due < t ? 'red' : ''}">${A.fmt(due)}</b></td><td data-l="Tiền về">${A.fmt(r.dPaid)}</td><td data-l="Chậm" class="num ${late > 0 ? 'red' : ''}">${late > 0 ? late + ' ngày' : '—'}</td><td data-l="Bước"><span class="tag ${si >= 4 ? 'ok' : si ? 'och' : ''}">${si + 1}. ${esc(EPC_STEPS[si].replace(/ \(.*\)/, ''))}</span></td></tr>`; }).join('') || '<tr class="emptyrow"><td data-l="" colspan="14"><div class="empty">Chưa có đợt thanh toán.</div></td></tr>'}</tbody>`;
  };
  el.addEventListener('click', e => { const tr = e.target.closest('tr.ed'); if(tr) A.regEdit('epcpay', A.byId('epcpay', tr.dataset.id)); });
  $('[data-add]', el).onclick = () => A.regEdit('epcpay', null);
  $('[data-up]', el).onclick = () => A.pickFile('.xlsx,.xls,.csv', f => A.openImport(f, {target:'epcpay'}));
  $('[data-tpl]', el).onclick = () => A.downloadTemplate('epcpay');
  $('[data-xl]', el).onclick = () => A.regExport('epcpay', null, 'Theo doi thanh toan EPC');
  paint(); return A.onChange(() => { if(A.idle()) paint(); });
};

/* =================================================================== THEO DÕI THANH TOÁN NTP */
const ntpC = () => A.list('contracts').filter(c => A.contractSide(c) === 'ntp' && (c.no || c.name) && !/^tổng cộng/i.test(c.no || ''));
const PST = [['submitDate', 'NTP nộp đủ hồ sơ'], ['sCheck', 'Phòng HĐ kiểm tra xong'], ['sSign', 'Lãnh đạo Ban ký'], ['sTct', 'Chuyển TCT / kế toán Ban'], ['paidDate', 'Đã trả tiền']];
const pStep = p => { if(p.status === 'Đã thanh toán' || p.paidDate) return 4; for(let i = 3; i >= 0; i--) if(p[PST[i][0]]) return i; return -1; };
const paid = p => p.status === 'Đã thanh toán' || !!p.paidDate;
const NTP_DOCS = ['Đề nghị thanh toán', 'Biên bản nghiệm thu khối lượng', 'Bảng tính giá trị', 'Hóa đơn GTGT', 'Bảo lãnh tạm ứng / thực hiện (nếu có)', 'Xác nhận hóa đơn (NTP ngoài LILAMA)'];
function editPay2(c, i){
  const P = (c.payments || []).slice(); const isNew = i === null || i === undefined; const p = isNew ? {status:'Chưa nộp'} : P[i];
  const fld = (k, l, t = 'text') => `<label class="fl"><span>${l}</span><input class="f" ${t === 'date' ? 'type="date"' : 'inputmode="decimal"'} name="${k}" value="${esc(p[k] ?? '')}"></label>`;
  const m = A.modal({title:`${isNew ? 'Thêm' : 'Cập nhật'} đợt thanh toán – ${c.no || c.name}`, wide:true, body:`<div class="form"><label class="fl w2"><span>Đợt / nội dung</span><input class="f" name="name" value="${esc(p.name || '')}"></label>${fld('amount', 'Giá trị đề nghị', 'text')}${fld('ap', 'Giá trị được duyệt')}${fld('rec', 'Thu hồi tạm ứng')}${fld('ret', 'Giữ lại')}${fld('net', 'Thực trả')}<label class="fl"><span>Ngày dự kiến nộp</span><input class="f" type="date" name="plan" value="${esc(p.plan || '')}"></label>
    <h3 class="w3 fsec">Các bước</h3>${PST.map(s => fld(s[0], s[1], 'date')).join('')}
    <label class="fl w3"><span>Hồ sơ đã đủ</span><div class="cl">${NTP_DOCS.map(o => `<label><input type="checkbox" value="${esc(o)}" ${(p.docsOk || []).includes(o) ? 'checked' : ''}> ${esc(o)}</label>`).join('')}</div></label><label class="fl w3"><span>Ghi chú</span><textarea class="f" rows="2" name="stepNote">${esc(p.stepNote || '')}</textarea></label></div>`,
    foot:`${isNew ? '' : '<button class="btn danger" data-del>Xóa đợt</button><span style="flex:1"></span>'}<button class="btn" data-x>Hủy</button><button class="btn pri" data-ok>Lưu</button>`});
  $('[data-ok]', m.el).onclick = async () => { const f = A.formData(m.el); if(!f.name) return A.toast('Chưa nhập tên đợt'); const np = {...p, ...f, docsOk:A.$$('.cl input:checked', m.el).map(x => x.value)}; ['ap', 'rec', 'ret', 'net'].forEach(k => { np[k] = f[k] === '' ? '' : A.toNum(f[k]); });
    np.status = np.paidDate ? 'Đã thanh toán' : np.submitDate ? 'Đã nộp hồ sơ' : 'Chưa nộp'; if(isNew) P.push(np); else P[i] = np;
    try{ await A.patch('contracts', c.id, {payments:P}); m.close(); A.refresh(); }catch(e){} };
  const d = $('[data-del]', m.el); if(d) d.onclick = async () => { if(!await A.confirm('Xóa đợt thanh toán này?', 'Xóa')) return; P.splice(i, 1); try{ await A.patch('contracts', c.id, {payments:P}); m.close(); A.refresh(); }catch(e){} };
}
A.importSchema('ntppay', {label:'Theo dõi thanh toán nhà thầu phụ', route:'ntp/thanh-toan',
  fields:[{k:'contract', l:'Số hợp đồng', syn:['so hop dong', 'so hd', 'hop dong so', 'hop dong', 'contract no', 'contract']}, {k:'ntp', l:'Nhà thầu', syn:['nha thau', 'don vi', 'ten nha thau', 'ben b']}, {k:'name', l:'Đợt', syn:['dot', 'dot thanh toan', 'noi dung thanh toan', 'noi dung', 'ky thanh toan']},
    {k:'amount', l:'Giá trị đề nghị', t:'num', syn:['gia tri de nghi', 'de nghi', 'so tien de nghi', 'gia tri', 'so tien']}, {k:'ap', l:'Giá trị được duyệt', t:'num', syn:['gia tri duyet', 'duoc duyet', 'gia tri duoc duyet', 'gia tri thanh toan']},
    {k:'rec', l:'Thu hồi tạm ứng', t:'num', syn:['thu hoi tam ung', 'thu hoi']}, {k:'ret', l:'Giữ lại', t:'num', syn:['giu lai', 'tien giu lai', 'bao hanh giu lai']}, {k:'net', l:'Thực trả', t:'num', syn:['thuc tra', 'thuc thanh toan', 'so tien thanh toan']},
    {k:'submitDate', l:'Ngày NTP nộp đủ hồ sơ', t:'date', syn:['ngay nop', 'ngay nhan ho so', 'ngay nhan du ho so', 'ngay trinh']}, {k:'paidDate', l:'Ngày trả tiền', t:'date', syn:['ngay thanh toan', 'ngay tra', 'ngay chuyen tien', 'da tra ngay']}],
  required:[['contract', 'ntp'], ['name', 'amount', 'ap']],
  example:{contract:'171126/QTII-LLM-HAVICON', ntp:'HAVICON', name:'Đợt 1', amount:2460965230, submitDate:'05/12/2026'},
  apply:async rows => {
    const C = ntpC(); const touched = new Map(); let n = 0, miss = 0;
    rows.forEach(r => { const k = A.normText(r.contract), kn = A.normText(r.ntp);
      const c = C.find(x => k && A.normText(x.no) === k) || C.find(x => k && A.normText(x.no).includes(k)) || C.find(x => kn && A.normText(x.party).includes(kn)); if(!c){ miss++; return; }
      const P = touched.get(c.id) || (c.payments || []).slice(); touched.set(c.id, P);
      const nm = A.normText(r.name); let i = P.findIndex(p => nm && A.normText(p.name).startsWith(nm));
      const p = i >= 0 ? {...P[i]} : {name:r.name || 'Đợt ' + (P.length + 1), status:'Chưa nộp'};
      if(r.amount !== null && r.amount !== undefined && r.amount !== '') p.amount = A.num(r.amount) + (/USD/.test(c.value || '') && !/VND/.test(c.value || '') ? ' USD' : ' VND');
      ['ap', 'rec', 'ret', 'net', 'submitDate', 'paidDate'].forEach(f => { if(r[f] !== null && r[f] !== undefined && r[f] !== '') p[f] = r[f]; });
      p.status = p.paidDate ? 'Đã thanh toán' : p.submitDate ? 'Đã nộp hồ sơ' : p.status || 'Chưa nộp';
      if(i >= 0) P[i] = p; else P.push(p); n++; });
    await A.batchWrite([...touched.entries()].map(([id, P]) => { const c = A.byId('contracts', id); return {path:`contracts/${id}`, data:{...A.strip(c), payments:P}}; }));
    if(miss) A.toast(`${miss} dòng không khớp số hợp đồng nào trong Sổ hợp đồng – đã bỏ qua.`, 5000);
    return {n, note:miss ? miss + ' dòng không khớp hợp đồng' : ''};
  }});
A.CUSTOM.ntppay = el => {
  let f = A.ls.get('np.f', 'open');
  el.innerHTML = `<div class="vhead"><div><h2>Bảng theo dõi thanh toán nhà thầu phụ</h2></div><span class="sp"></span><div class="btns"><button class="btn pri" data-add>+ Thêm đợt</button><button class="btn" data-up>⬆ Tải file</button><button class="btn" data-tpl>File mẫu</button><button class="btn" data-xl>Tải Excel</button></div></div>
    <section class="panel" data-proc></section><section class="panel" style="margin-top:12px"><div class="kpis" data-k></div></section>
    <section class="panel" style="margin-top:12px"><div class="chips" data-f></div><div class="tbox" style="max-height:66vh;margin-top:10px"><table class="stack" data-t></table></div></section>
    <section class="panel" style="margin-top:12px"><header><h2>Công nợ theo hợp đồng</h2></header><div class="tbox" style="max-height:60vh"><table class="stack" data-d></table></div></section>`;
  const rows = () => { const out = []; ntpC().forEach(c => (c.payments || []).forEach((p, i) => out.push({c, p, i, step:pStep(p), due:p.submitDate && !paid(p) ? A.addDays(p.submitDate, +(c.payDays || 42)) : null}))); return out; };
  const paint = () => {
    const R = rows(), t = today(), cnt = [0, 0, 0, 0, 0]; R.forEach(r => { if(r.step >= 0) cnt[r.step]++; });
    $('[data-proc]', el).innerHTML = procChain(PST.map(s => s[1]), cnt);
    const open = R.filter(r => r.step >= 0 && r.step < 4), over = open.filter(r => r.due && r.due < t), mon = t.slice(0, 7);
    $('[data-k]', el).innerHTML = kpi(open.length, 'Đợt đang xử lý', open.length ? 'och' : '') + kpi(A.compact(sum(open, r => A.moneyOf(r.p.amount))), 'Đang chờ trả (VND)') + kpi(over.length, 'Quá hạn trả', over.length ? 'red' : '') + kpi(A.compact(sum(R.filter(r => (r.p.paidDate || '').startsWith(mon)), r => r.p.net || A.moneyOf(r.p.amount))), 'Đã trả trong tháng (VND)', 'teal');
    const F = {open, plan:R.filter(r => r.step < 0), paid:R.filter(r => r.step === 4), all:R};
    $('[data-f]', el).innerHTML = [['open', 'Đang xử lý'], ['plan', 'Chưa nộp'], ['paid', 'Đã trả'], ['all', 'Tất cả']].map(x => `<button class="chip ${f === x[0] ? 'on' : ''}" data-c="${x[0]}">${x[1]} (${F[x[0]].length})</button>`).join('');
    $('[data-t]', el).innerHTML = `<thead><tr><th>Hợp đồng</th><th>Đợt</th><th>Đề nghị</th><th>Được duyệt</th><th>Thu hồi TU</th><th>Giữ lại</th><th>Thực trả</th><th>Các bước</th><th>Đang ở bước</th><th>Hạn trả</th><th>Ngày trả</th></tr></thead><tbody>${F[f].sort((a, b) => (a.due || a.p.plan || '9').localeCompare(b.due || b.p.plan || '9')).map(r => { const cur = r.step >= 0 ? r.p[PST[r.step][0]] : null, days = cur && r.step < 4 ? A.diff(cur, t) : null;
      return `<tr class="ed" data-u="${esc(r.c.id)}|${r.i}"><td data-l="Hợp đồng"><b>${esc(r.c.no || r.c.name)}</b><br><small class="mut">${esc((r.c.party || '').replace(/\s*\(MST.*$/i, '').slice(0, 50))}</small></td><td data-l="Đợt">${esc(r.p.name || '')}</td><td data-l="Đề nghị" class="num">${esc(r.p.amount || '—')}</td><td data-l="Được duyệt" class="num">${r.p.ap ? A.num(r.p.ap) : '—'}</td><td data-l="Thu hồi TU" class="num">${r.p.rec ? A.num(r.p.rec) : '—'}</td><td data-l="Giữ lại" class="num">${r.p.ret ? A.num(r.p.ret) : '—'}</td><td data-l="Thực trả" class="num">${r.p.net ? A.num(r.p.net) : '—'}</td>
        <td data-l="Các bước"><div class="steps">${PST.map((s, j) => `<span class="${j <= r.step ? 'd' : ''}" title="${esc(s[1])}${r.p[s[0]] ? ': ' + A.fmt(r.p[s[0]]) : ''}">${j + 1}</span>`).join('')}</div></td>
        <td data-l="Đang ở bước">${r.step >= 0 ? `${esc(PST[r.step][1])}<br><small>${A.fmt(cur)}${days !== null ? ` · <b class="${days > +(A.cfg.stepDays || 5) ? 'red' : ''}">${days} ngày</b>` : ''}</small>` : `<span class="mut">Chưa nộp</span>${r.p.plan ? `<br><small>dự kiến ${A.fmt(r.p.plan)}</small>` : ''}`}</td>
        <td data-l="Hạn trả">${r.due ? `<b class="${r.due < t ? 'red' : A.diff(t, r.due) <= 7 ? 'och' : ''}">${A.fmt(r.due)}</b>` : '—'}</td><td data-l="Ngày trả">${A.fmt(r.p.paidDate)}</td></tr>`; }).join('') || '<tr class="emptyrow"><td data-l="" colspan="11"><div class="empty">Không có đợt nào.</div></td></tr>'}</tbody>`;
    const D = A.ntpDebt();
    $('[data-d]', el).innerHTML = `<thead><tr><th>Hợp đồng</th><th>Nhà thầu</th><th>Bên ký</th><th>Giá trị HĐ</th><th>Đã trả</th><th>Đang chờ trả</th><th>Còn lại</th><th></th></tr></thead><tbody>${D.map(x => `<tr><td data-l="Hợp đồng"><b>${esc(x.c.no || x.c.name)}</b></td><td data-l="Nhà thầu"><small>${esc((x.c.party || '').replace(/\s*\(MST.*$/i, '').slice(0, 60))}</small></td><td data-l="Bên ký"><small>${esc(A.signerOf(x.c))}</small></td><td data-l="Giá trị HĐ" class="num">${x.val ? A.num(x.val) : '—'}</td><td data-l="Đã trả" class="num">${A.num(x.paid)}</td><td data-l="Đang chờ trả" class="num">${x.wait ? `<b>${A.num(x.wait)}</b>` : '0'}</td><td data-l="Còn lại" class="num">${x.val ? A.num(x.left) : '—'}</td><td><button class="btn sm" data-np="${esc(x.c.id)}">+ Đợt</button></td></tr>`).join('')}<tr class="sum"><td data-l="" colspan="3"><b>Tổng (VND)</b></td><td data-l="Giá trị HĐ" class="num"><b>${A.num(sum(D.filter(x => x.cur === 'VND'), x => x.val))}</b></td><td data-l="Đã trả" class="num"><b>${A.num(sum(D.filter(x => x.cur === 'VND'), x => x.paid))}</b></td><td data-l="Đang chờ trả" class="num"><b>${A.num(sum(D.filter(x => x.cur === 'VND'), x => x.wait))}</b></td><td data-l="Còn lại" class="num"><b>${A.num(sum(D.filter(x => x.cur === 'VND'), x => x.left))}</b></td><td></td></tr></tbody>`;
    A.$$('[data-c]', el).forEach(b => b.onclick = () => { f = b.dataset.c; A.ls.set('np.f', f); paint(); });
  };
  el.addEventListener('click', e => { const u = e.target.closest('tr.ed[data-u]'); if(u){ const [id, i] = u.dataset.u.split('|'); editPay2(A.byId('contracts', id), +i); } const np = e.target.closest('[data-np]'); if(np) editPay2(A.byId('contracts', np.dataset.np), null); });
  $('[data-add]', el).onclick = () => { const C = ntpC(); const m = A.modal({title:'Thêm đợt thanh toán – chọn hợp đồng', body:`<select class="f" data-c>${C.map(c => `<option value="${esc(c.id)}">${esc(c.no || c.name)} – ${esc((c.party || '').slice(0, 40))}</option>`).join('')}</select>`, foot:`<button class="btn" data-x>Hủy</button><button class="btn pri" data-ok>Tiếp</button>`}); $('[data-ok]', m.el).onclick = () => { const id = $('[data-c]', m.el).value; m.close(); editPay2(A.byId('contracts', id), null); }; };
  $('[data-up]', el).onclick = () => A.pickFile('.xlsx,.xls,.csv', fl => A.openImport(fl, {target:'ntppay'}));
  $('[data-tpl]', el).onclick = () => A.downloadTemplate('ntppay');
  $('[data-xl]', el).onclick = async () => { const X = await xls(); const wb = X.utils.book_new();
    X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['Hợp đồng', 'Nhà thầu', 'Đợt', 'Đề nghị', 'Được duyệt', 'Thu hồi TU', 'Giữ lại', 'Thực trả'].concat(PST.map(s => s[1])).concat(['Hạn trả', 'Trạng thái'])].concat(rows().map(r => [r.c.no, r.c.party, r.p.name, r.p.amount, r.p.ap, r.p.rec, r.p.ret, r.p.net].concat(PST.map(s => r.p[s[0]] ? A.fmt(r.p[s[0]]) : '')).concat([r.due ? A.fmt(r.due) : '', r.p.status || ''])))), 'Thanh toan NTP');
    X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['Hợp đồng', 'Nhà thầu', 'Bên ký', 'Giá trị HĐ', 'Đã trả', 'Đang chờ trả', 'Còn lại']].concat(A.ntpDebt().map(x => [x.c.no, x.c.party, A.signerOf(x.c), x.val, x.paid, x.wait, x.left]))), 'Cong no NTP');
    X.writeFile(wb, `Theo doi thanh toan NTP ${today()}.xlsx`); };
  paint(); return A.onChange(() => { if(A.idle()) paint(); });
};

/* ---------- Sổ thanh toán theo hợp đồng (bố cục như trang LLM-NTP của file theo dõi) ---------- */
const vndOf = c => { const v = String(c.value || ''); if(/\/\s*(vị trí|tháng|ngày)|đơn giá/i.test(v)) return null; const m = v.match(/[\d.]{5,}/); return m ? A.toNum(m[0]) : null; };
A.ntp60 = () => { const all = ntpC(), C = all.some(c => c.in60 === 'Có') ? all.filter(c => c.in60 === 'Có') : all.filter(c => c.in60 !== 'Không'), used = sum(C, c => vndOf(c)), epc = +(A.cfg.epcVnd || 0); return {used, epc, pct:epc ? used / epc * 100 : null, n:C.length}; };
A.CUSTOM.ntpbookv = el => {
  let q = '';
  el.innerHTML = `<div class="vhead"><div><h2>Sổ theo dõi thanh toán nhà thầu phụ</h2></div><span class="sp"></span><div class="btns"><button class="btn pri" data-add>+ Thêm đợt</button><button class="btn" data-up>⬆ Tải file</button><button class="btn" data-xl>Tải Excel</button></div></div>
    <section class="panel" data-lim></section><section class="panel" style="margin-top:12px"><div class="kpis" data-k></div></section>
    <section class="panel" style="margin-top:12px"><input class="f" data-q placeholder="Tìm nhà thầu, số hợp đồng, hóa đơn…"><div class="tbox" style="max-height:74vh;margin-top:10px"><table class="stack book" data-t></table></div></section>`;
  const n0 = v => +v || 0, M = v => v ? A.num(v) : '';
  const vat = p => p.gthtVat && p.gtht ? p.gthtVat - p.gtht : null;
  const paint = () => {
    const L = A.ntp60();
    $('[data-lim]', el).innerHTML = `<div class="kv lim"><div>Giá HĐ EPC quy đổi VND</div><div><b>${L.epc ? A.num(L.epc) : '—'}</b></div><div>Giá trị giao thầu phụ (tính vào giới hạn 60%)</div><div><b>${A.num(L.used)}</b> <small class="mut">(${L.n} hợp đồng)</small></div><div>Tỷ lệ đã dùng / giới hạn</div><div>${L.pct !== null ? `<b class="${L.pct > 60 ? 'red' : L.pct > 50 ? 'och' : 'teal'}">${L.pct.toFixed(2).replace('.', ',')}% / 60%</b> – ${L.pct > 60 ? 'vượt giới hạn' : 'trong giới hạn'}` : '<span class="mut">Chưa có giá HĐ EPC quy đổi – tải file Theo dõi HĐ NTP</span>'}</div></div>`;
    const C = ntpC().filter(c => !q || JSON.stringify([c.no, c.party, c.abbr, c.name, (c.payments || []).map(p => [p.name, p.cond])]).toLowerCase().includes(q)).sort((a, b) => ((b.payments || []).length ? 1 : 0) - ((a.payments || []).length ? 1 : 0) || (a.group || '9').localeCompare(b.group || '9') || (a.signDate || '').localeCompare(b.signDate || ''));
    const P = C.flatMap(c => (c.payments || []).filter(p => p.amount || p.gtht || p.ap || p.submitDate || p.paidDate));
    $('[data-k]', el).innerHTML = kpi(A.compact(sum(P, p => p.gtht)), 'Giá trị hoàn thành chưa thuế') + kpi(A.compact(sum(P, p => p.ap || A.moneyOf(p.amount))), 'Đề nghị và chấp nhận thanh toán') + kpi(A.compact(sum(P, p => p.ret)), 'Giá trị giữ lại') + kpi(A.compact(sum(P, p => p.rec)), 'Thu hồi tạm ứng');
    let i = 0;
    $('[data-t]', el).innerHTML = `<thead><tr><th>Stt</th><th>Nhà thầu · Hợp đồng / Đợt</th><th>Nội dung</th><th>Giá HĐ chưa thuế</th><th>Tạm ứng</th><th>GTHT chưa thuế</th><th>Thuế GTGT</th><th>GTHT gồm thuế</th><th>Giữ lại</th><th>Thu hồi TU</th><th>Đề nghị & chấp nhận</th><th>Ngày nhận HSTT</th><th>Hạn TT</th><th>Ngày duyệt TT</th><th>Chuyển tiền</th><th>Hóa đơn</th><th>Tình trạng</th></tr></thead><tbody>${C.map(c => {
      const R = (c.payments || []).map((p, j) => ({p, j})).filter(x => x.p.amount || x.p.gtht || x.p.ap || x.p.submitDate || x.p.paidDate || x.p.status === 'Đã thanh toán');
      const adv = typeof c.advance === 'number' && c.advance > 0 && c.advance < 1 ? `${Math.round(c.advance * 100)}%` : c.advance && c.advance !== 0 ? String(c.advance) : '';
      const head = `<tr class="eg bk"><td data-l="Stt"><b>${++i}</b></td><td data-l="Nhà thầu · HĐ"><b>${esc(c.abbr || (c.party || '').replace(/\s*\(MST.*$/i, '').slice(0, 40))}</b><br><small>${esc(c.no || '')}</small></td><td data-l="Nội dung"><small>${esc((c.name || '').slice(0, 120))}</small></td><td data-l="Giá HĐ chưa thuế" class="num">${vndOf(c) ? A.num(vndOf(c)) : `<small>${esc(String(c.value || '').split(';')[0])}</small>`}</td><td data-l="Tạm ứng" class="num">${esc(adv)}</td>
        <td data-l="GTHT chưa thuế" class="num"><b>${M(sum(R, x => x.p.gtht))}</b></td><td data-l="Thuế GTGT" class="num">${M(sum(R, x => vat(x.p)))}</td><td data-l="GTHT gồm thuế" class="num"><b>${M(sum(R, x => x.p.gthtVat))}</b></td><td data-l="Giữ lại" class="num">${M(sum(R, x => x.p.ret))}</td><td data-l="Thu hồi TU" class="num">${M(sum(R, x => x.p.rec))}</td><td data-l="Đề nghị & chấp nhận" class="num"><b>${M(sum(R, x => x.p.ap || A.moneyOf(x.p.amount)))}</b></td>
        <td data-l="Hạn TT" colspan="6"><small class="mut">${esc(c.payDays ? `Hạn TT ${c.payDays} ${/làm việc/i.test(c.dayType || '') ? 'ngày làm việc' : 'ngày'}` : '')}${c.retention ? ` · giữ lại ${typeof c.retention === 'number' && c.retention < 1 ? Math.round(c.retention * 100) + '%' : esc(String(c.retention))}` : ''}${c.recover && c.recover !== '0' ? ` · thu hồi ${/^0?\.\d+$/.test(String(c.recover)) ? (c.recover * 100).toFixed(1).replace('.0', '').replace('.', ',') + '%' : esc(String(c.recover))}` : ''}</small></td><td data-l=""><button class="btn sm" data-np="${esc(c.id)}">+ Đợt</button></td></tr>`;
      return head + R.map(({p, j}) => { const nm = String(p.name || ''), k = nm.split(' – ')[0], rest = nm.slice(k.length + 3); const paid = p.status === 'Đã thanh toán';
        return `<tr class="ed" data-u="${esc(c.id)}|${j}"><td data-l=""></td><td data-l="Đợt"><b>${esc(k)}</b></td><td data-l="Nội dung"><small>${esc(rest.slice(0, 140))}</small></td><td data-l=""></td><td data-l=""></td><td data-l="GTHT chưa thuế" class="num">${M(p.gtht)}</td><td data-l="Thuế GTGT" class="num">${M(vat(p))}</td><td data-l="GTHT gồm thuế" class="num">${M(p.gthtVat)}</td><td data-l="Giữ lại" class="num">${M(p.ret)}</td><td data-l="Thu hồi TU" class="num">${M(p.rec)}</td><td data-l="Đề nghị & chấp nhận" class="num"><b>${p.ap ? A.num(p.ap) : esc(p.amount || '')}</b></td>
          <td data-l="Ngày nhận HSTT">${p.submitDate ? A.fmt(p.submitDate) : ''}</td><td data-l="Hạn TT">${p.dueDate ? `<span class="${!paid && p.dueDate < today() ? 'red' : ''}">${A.fmt(p.dueDate)}</span>` : ''}</td><td data-l="Ngày duyệt TT">${p.approveDate ? A.fmt(p.approveDate) : ''}</td><td data-l="Chuyển tiền">${p.paidDate ? A.fmt(p.paidDate) : paid ? '<small>Đã TT</small>' : ''}</td><td data-l="Hóa đơn"><small>${esc(String(p.cond || '').replace(/^Hóa đơn\s*/, ''))}</small></td><td data-l="Tình trạng"><span class="tag ${paid ? 'ok' : p.submitDate ? 'och' : ''}">${esc(p.status || 'Chưa nộp')}</span></td></tr>`; }).join(''); }).join('') || '<tr class="emptyrow"><td data-l="" colspan="17"><div class="empty">Chưa có hợp đồng nhà thầu phụ.</div></td></tr>'}</tbody>`;
  };
  el.addEventListener('click', e => { const u = e.target.closest('tr.ed[data-u]'); if(u){ const [id, j] = u.dataset.u.split('|'); editPay2(A.byId('contracts', id), +j); } const np = e.target.closest('[data-np]'); if(np) editPay2(A.byId('contracts', np.dataset.np), null); });
  $('[data-q]', el).oninput = e => { q = e.target.value.toLowerCase(); paint(); };
  $('[data-add]', el).onclick = () => { const C = ntpC(); const m = A.modal({title:'Thêm đợt thanh toán – chọn hợp đồng', body:`<select class="f" data-c>${C.map(c => `<option value="${esc(c.id)}">${esc(c.no || c.name)} – ${esc((c.party || '').slice(0, 40))}</option>`).join('')}</select>`, foot:`<button class="btn" data-x>Hủy</button><button class="btn pri" data-ok>Tiếp</button>`}); $('[data-ok]', m.el).onclick = () => { const id = $('[data-c]', m.el).value; m.close(); editPay2(A.byId('contracts', id), null); }; };
  $('[data-up]', el).onclick = () => A.pickFile('.xlsx,.xls,.xlsm', fl => A.openImport(fl));
  $('[data-xl]', el).onclick = async () => { const X = await xls(); const rows = [['Stt', 'Nhà thầu', 'Hợp đồng số / Đợt', 'Nội dung', 'Giá HĐ chưa thuế', 'Tạm ứng', 'GTHT chưa thuế', 'Thuế GTGT', 'GTHT gồm thuế', 'Giữ lại', 'Thu hồi TU', 'Đề nghị và chấp nhận', 'Ngày nhận HSTT', 'Hạn TT', 'Ngày duyệt TT', 'Ngày chuyển tiền', 'Hóa đơn', 'Tình trạng']]; let i = 0;
    ntpC().forEach(c => { rows.push([++i, c.abbr || c.party, c.no, c.name, vndOf(c) || c.value, c.advance, '', '', '', '', '', '', '', '', '', '', '', '']); (c.payments || []).forEach(p => rows.push(['', '', p.name, '', '', '', n0(p.gtht), n0(vat(p)), n0(p.gthtVat), n0(p.ret), n0(p.rec), p.ap || p.amount || '', A.fmt(p.submitDate), A.fmt(p.dueDate), A.fmt(p.approveDate), p.paidDate ? A.fmt(p.paidDate) : '', p.cond || '', p.status || ''])); });
    const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(rows), 'LLM-NTP (VND)'); X.writeFile(wb, `So theo doi thanh toan NTP ${today()}.xlsx`); };
  paint(); return A.onChange(() => { if(A.idle()) paint(); });
};

/* =================================================================== BẢNG ĐÁNH GIÁ HỒ SƠ NĂNG LỰC */
const CRIT = [
  {g:'Điều kiện chung của hợp đồng (LILAMA tự kiểm soát)', k:'c1', code:'1', l:'1. Không giao thầu phụ quá 60% khối lượng (trừ NTP đặc biệt và phần tự mua sắm)', kw:[]},
  {g:'Điều kiện chung của hợp đồng (LILAMA tự kiểm soát)', k:'c2', code:'2', l:'2. NTP đặc biệt (tuabin khí, tuabin hơi, HRSG, DCS, máy phát, MBA tăng áp, chạy thử) theo PL hợp đồng – không được thay', kw:[]},
  {g:'3. Năng lực và uy tín', k:'brc', code:'3.1', l:'3.1 Giới thiệu công ty (brochure: lĩnh vực, kinh nghiệm)', kw:['gioi thieu cong ty', 'brochure', 'company profile', 'ho so nang luc', 'profile', 'catalog']},
  {g:'3. Năng lực và uy tín', k:'dkkd', code:'3.2', l:'3.2 Giấy đăng ký kinh doanh (công chứng)', kw:['giay chung nhan dang ky doanh nghiep', 'dang ky kinh doanh', 'dang ky doanh nghiep', 'business registration', 'business license', 'ma so doanh nghiep', 'gpkd', 'dkkd']},
  {g:'3. Năng lực và uy tín', k:'iso', code:'3.3', l:'3.3 Chứng chỉ ISO (còn hiệu lực)', kw:['iso 9001', 'iso 14001', 'iso 45001', 'iso']},
  {g:'3. Năng lực và uy tín', k:'bctc', code:'3.4', l:'3.4 Báo cáo tài chính kiểm toán 3 năm gần nhất', kw:['bao cao tai chinh', 'bang can doi ke toan', 'ket qua hoat dong kinh doanh', 'financial statement', 'bctc', 'bao cao kiem toan']},
  {g:'3. Năng lực và uy tín', k:'phep', code:'3.5', l:'3.5 Chứng chỉ / giấy phép chuyên ngành (nếu luật yêu cầu)', kw:['chung chi nang luc', 'giay phep', 'nang luc hoat dong xay dung', 'license']},
  {g:'Kinh nghiệm và cam kết', k:'htt', code:'4', l:'4. Công trình tương tự trong 10 năm (NTP nước ngoài: có chứng nhận nghiệm thu)', kw:['hop dong tuong tu', 'bien ban nghiem thu', 'thanh ly hop dong', 'taking over', 'hop dong so', 'cong trinh tuong tu', 'similar project']},
  {g:'Kinh nghiệm và cam kết', k:'tyd', code:'5', l:'5. Thư bày tỏ ý định tham gia dự án Quảng Trạch II', kw:['thu y dinh', 'letter of intent', 'y dinh tham gia', 'thu bay to']},
  {g:'Kinh nghiệm và cam kết', k:'ck20', code:'6', l:'6. Cam kết không sự cố, không vi phạm hợp đồng trong 20 năm', kw:['20 nam', 'cam ket khong', 'khong xay ra su co', 'khong vi pham', 'declaration']},
  {g:'Kinh nghiệm và cam kết', k:'bcdg', code:'7', l:'7. Báo cáo đánh giá của Nhà thầu EPC', kw:['bao cao danh gia', 'evaluation report']},
  {g:'Kỹ thuật và tài chính', k:'ts', code:'8', l:'8. Thông số kỹ thuật, tiêu chuẩn chế tạo thiết bị', kw:['thong so ky thuat', 'technical specification', 'datasheet', 'data sheet', 'tieu chuan che tao']},
  {g:'Kỹ thuật và tài chính', k:'uq', code:'9', l:'9. Xác nhận / ủy quyền của nhà sản xuất (nếu không trực tiếp sản xuất)', kw:['giay uy quyen', 'authorization', 'uy quyen', 'dai ly', 'manufacturer authorization']},
  {g:'Kỹ thuật và tài chính', k:'cic', code:'10', l:'10. Xác nhận ngân hàng / CIC: không nợ xấu (NTP trong nước)', kw:['cic', 'trung tam thong tin tin dung', 'no nhom 1', 'xac nhan ngan hang', 'bank confirmation', 'du no', 'tin dung']},
  {g:'Bổ sung cho NTP thi công, cung cấp vật liệu', cons:true, k:'ns', l:'Nhân sự (sơ đồ tổ chức, CV, chứng chỉ)', kw:['so do to chuc', 'ly lich', 'curriculum vitae', 'bang cap', 'nhan su chu chot', 'danh sach nhan su', 'chung chi hanh nghe']},
  {g:'Bổ sung cho NTP thi công, cung cấp vật liệu', cons:true, k:'tb', l:'Thiết bị thi công (sở hữu / thuê, kiểm định)', kw:['danh sach thiet bi', 'thiet bi thi cong', 'kiem dinh', 'dang kiem', 'may thi cong']},
  {g:'Bổ sung cho NTP thi công, cung cấp vật liệu', cons:true, k:'nm', l:'Địa điểm sản xuất / nhà máy', kw:['nha may', 'dia diem san xuat', 'xuong san xuat', 'factory', 'co so san xuat']},
  {g:'Bổ sung cho NTP thi công, cung cấp vật liệu', cons:true, k:'cs', l:'Công suất, chủng loại so với khối lượng và tiến độ', kw:['cong suat', 'san luong', 'nang luc san xuat', 'capacity', 'tien do cung cap']},
  {g:'Bổ sung cho NTP thi công, cung cấp vật liệu', cons:true, k:'vc', l:'Kế hoạch vận chuyển đến công trường', kw:['van chuyen', 'phuong an van chuyen', 'transport', 'giao hang']}];
A.HSNL_CRIT = CRIT;
const ST = {ok:{l:'Đạt', c:'ok'}, warn:{l:'Cần làm rõ', c:'warn'}, miss:{l:'Thiếu', c:'miss'}, na:{l:'Không áp dụng', c:'na'}};
const critFor = r => CRIT.filter(c => !c.cons || r.kind !== 'Thiết bị – vật tư');
const critsOf = r => critFor(r).concat((r.evalCrit || []).map((l, i) => ({g:'Tiêu chí riêng của gói', k:'x' + i, l})));
/* rà soát tự động một bộ hồ sơ */
async function autoReview(r, bidder, files){
  A.toast(`Đang rà soát ${files.length} tệp của ${bidder}…`, 3000);
  await A.script('assets/extract.js?v=' + A.V);
  const docs = []; const unread = [];
  for(const f of files){ let text = ''; try{ const d = await A.readFile(f); text = d.kind === 'sheet' ? d.sheets.map(s => s.rows.map(x => x.join(' ')).join(' ')).join(' ') : (d.text || ''); if(d.kind === 'text' && (d.scanned || text.replace(/\s/g, '').length < 60)) unread.push(f.name); }catch(e){ unread.push(f.name); } docs.push({name:f.name, raw:text, t:A.normText(text), fn:A.normText(f.name)}); }
  const up = await A.uploadFiles(files, `Đánh giá HSNL/${r.name}/${bidder}`);
  const E = {...(r.eval2 || {})}, t = today(), y = +t.slice(0, 4);
  critFor(r).filter(c => c.kw.length).forEach(c => {
    const cur = (E[c.k] || {})[bidder]; if(cur && cur.manual) return;
    const hit = docs.filter(d => c.kw.some(k => (' ' + d.t + ' ').includes(' ' + k + ' ') || (' ' + d.fn + ' ').includes(' ' + k + ' ')));
    let res = hit.length ? {st:'warn', note:'Có tài liệu – cần kiểm tra', src:hit.map(d => d.name).slice(0, 3).join(', ')} : {st:'miss', note:unread.length ? 'Không thấy (có tệp không đọc được)' : 'Không thấy trong hồ sơ', src:''};
    if(hit.length){
      const raw = hit.map(d => d.raw).join(' ');
      if(c.k === 'iso'){ const iso = [...new Set((raw.match(/ISO\s*\d{4,5}(?::\s*\d{4})?/gi) || []).map(s => s.replace(/\s+/g, ' ').toUpperCase()))]; const ds = (A.findDates ? A.findDates(raw) : []).map(x => x.v || x).filter(Boolean).sort(); const exp = ds.filter(d => d > A.addMonths(t, -60)).pop();
        res = exp ? (exp >= t ? {st:'ok', note:`${iso.join(', ') || 'ISO'} – hiệu lực đến ${A.fmt(exp)}`} : {st:'miss', note:`${iso.join(', ') || 'ISO'} – hết hạn ${A.fmt(exp)}`}) : {st:'warn', note:`${iso.join(', ') || 'Có ISO'} – chưa thấy ngày hết hạn`}; res.src = hit[0].name; }
      if(c.k === 'bctc'){ const yrs = [...new Set((raw.match(/\b20[1-3]\d\b/g) || []).map(Number).filter(v => v >= y - 4 && v < y))].sort(); res = yrs.length >= 3 ? {st:'ok', note:`BCTC các năm ${yrs.slice(-3).join(', ')}`, src:hit[0].name} : {st:'warn', note:yrs.length ? `Mới thấy năm ${yrs.join(', ')}` : 'Có BCTC – chưa rõ năm', src:hit[0].name}; }
      if(c.k === 'dkkd'){ const mst = (raw.match(/\b\d{10}(?:-\d{3})?\b/) || [])[0]; res = {st:'ok', note:`Có ĐKKD${mst ? ' – MST ' + mst : ''}`, src:hit[0].name}; }
      if(c.k === 'cic' && /nhom\s*1/.test(hit.map(d => d.t).join(' '))) res = {st:'ok', note:'CIC: nợ nhóm 1', src:hit[0].name};
    }
    E[c.k] = {...(E[c.k] || {}), [bidder]:{...res, auto:true}};
  });
  const ef = {...(r.efiles || {})}; ef[bidder] = (ef[bidder] || []).concat(up.length ? up : files.map(f => ({name:f.name, url:''})));
  const V = {...(r.verdict || {})};
  if(!(V[bidder] && V[bidder].manual)){ const miss = critFor(r).filter(c => (E[c.k] || {})[bidder] && E[c.k][bidder].st === 'miss'), warn = critFor(r).filter(c => (E[c.k] || {})[bidder] && E[c.k][bidder].st === 'warn'); V[bidder] = miss.length ? {v:'Không đạt', note:'Thiếu: ' + miss.map(c => c.l.split(' (')[0]).slice(0, 4).join('; ') + (miss.length > 4 ? '…' : '')} : warn.length ? {v:'Cần làm rõ', note:warn.length + ' mục cần kiểm tra'} : {v:'Đạt', note:''}; }
  const B = (r.bidders || []).slice(); if(!B.some(b => b.name === bidder)) B.push({name:bidder, hsnl:'Đã nộp'});
  await A.patch('ntpflow', r.id, {eval2:E, efiles:ef, verdict:V, bidders:B, evalUnread:{...(r.evalUnread || {}), [bidder]:unread}});
  A.toast(`Đã rà soát hồ sơ ${bidder}${unread.length ? ` – ${unread.length} tệp không đọc được, ghi là thiếu` : ''}`, 4500); A.refresh();
}
A.reviewHsnlFiles = (files, pkgId, bidder) => { const r = A.byId('ntpflow', pkgId); if(r) return autoReview(r, bidder, files); };
function pickBidder(r, cb){
  const B = (r.bidders || []).map(b => b.name).filter(Boolean);
  const m = A.modal({title:`Hồ sơ của nhà thầu nào? – ${r.name}`, body:`<label class="fl"><span>Nhà thầu</span><input class="f" list="bdl" data-b placeholder="Chọn hoặc gõ tên nhà thầu mới"><datalist id="bdl">${B.map(b => `<option value="${esc(b)}">`).join('')}</datalist></label>`, foot:`<button class="btn" data-x>Hủy</button><button class="btn pri" data-ok>Tiếp</button>`});
  $('[data-ok]', m.el).onclick = () => { const b = $('[data-b]', m.el).value.trim(); if(!b) return A.toast('Chưa nhập nhà thầu'); m.close(); cb(b); };
}
function editCell(r, ck, bidder){
  const cell = ((r.eval2 || {})[ck] || {})[bidder] || {};
  const c = critsOf(r).find(x => x.k === ck);
  const m = A.modal({title:`${bidder} – ${c ? c.l : ck}`, body:`<div class="chips st-pick">${Object.entries(ST).map(([k, s]) => `<button class="chip ev-${s.c} ${cell.st === k ? 'on' : ''}" data-s="${k}">${s.l}</button>`).join('')}</div><label class="fl" style="margin-top:10px"><span>Ghi chú ngắn</span><input class="f" name="note" value="${esc(cell.note || '')}"></label><label class="fl"><span>Tài liệu / trang chứng minh</span><input class="f" name="src" value="${esc(cell.src || '')}"></label>`, foot:`<button class="btn" data-x>Hủy</button><button class="btn pri" data-ok>Lưu</button>`});
  let st = cell.st || '';
  m.el.addEventListener('click', e => { const b = e.target.closest('[data-s]'); if(b){ st = b.dataset.s; A.$$('[data-s]', m.el).forEach(x => x.classList.toggle('on', x === b)); } });
  $('[data-ok]', m.el).onclick = async () => { const f = A.formData(m.el); const E = {...(r.eval2 || {})}; E[ck] = {...(E[ck] || {}), [bidder]:{st, note:f.note, src:f.src, manual:true}}; try{ await A.patch('ntpflow', r.id, {eval2:E}); m.close(); A.refresh(); }catch(e){} };
}
function editVerdict(r, bidder){
  const v = (r.verdict || {})[bidder] || {};
  const m = A.modal({title:`Kết luận – ${bidder}`, body:`<div class="chips">${['Đạt', 'Cần làm rõ', 'Không đạt'].map(x => `<button class="chip ${v.v === x ? 'on' : ''}" data-v="${x}">${x}</button>`).join('')}</div><label class="fl" style="margin-top:10px"><span>Lý do / vấn đề cần xem thêm</span><textarea class="f" rows="3" name="note">${esc(v.note || '')}</textarea></label>`, foot:`<button class="btn" data-x>Hủy</button><button class="btn pri" data-ok>Lưu</button>`});
  let val = v.v || ''; m.el.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if(b){ val = b.dataset.v; A.$$('[data-v]', m.el).forEach(x => x.classList.toggle('on', x === b)); } });
  $('[data-ok]', m.el).onclick = async () => { const f = A.formData(m.el); try{ await A.patch('ntpflow', r.id, {verdict:{...(r.verdict || {}), [bidder]:{v:val, note:f.note, manual:true}}}); m.close(); A.refresh(); }catch(e){} };
}
function exportEval(r){
  const B = (r.bidders || []).map(b => b.name).filter(Boolean), C = critsOf(r), E = r.eval2 || {}, V = r.verdict || {};
  const col = {ok:'#c6efce', warn:'#ffeb9c', miss:'#ffc7ce', na:'#eeeeee'};
  let g = '';
  const rowsHtml = C.map(c => { const head = c.g !== g ? `<tr><td colspan="${B.length + 1}" style="background:#dde4f0;font-weight:bold">${esc(c.g)}</td></tr>` : ''; g = c.g; return head + `<tr><td>${esc(c.l)}</td>${B.map(b => { const x = (E[c.k] || {})[b] || {}; return `<td style="background:${col[x.st] || '#ffffff'}">${esc(x.note || '')}</td>`; }).join('')}</tr>`; }).join('');
  const html = `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"></head><body><table border="1" style="border-collapse:collapse;font-family:Arial;font-size:11pt"><tr><th colspan="${B.length + 1}" style="font-size:13pt">SO SÁNH HỒ SƠ NĂNG LỰC – ${esc(r.name)}</th></tr><tr><th style="background:#1b3a86;color:#fff">Tiêu chí</th>${B.map(b => `<th style="background:#1b3a86;color:#fff">${esc(b)}</th>`).join('')}</tr><tr><td><b>Kết luận</b></td>${B.map(b => `<td><b>${esc((V[b] || {}).v || '')}</b> ${esc((V[b] || {}).note || '')}</td>`).join('')}</tr>${rowsHtml}</table><p>Xanh: đạt · Vàng: cần làm rõ · Đỏ: thiếu</p></body></html>`;
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + html], {type:'application/vnd.ms-excel'})); a.download = `So sanh HSNL ${r.name}.xls`.replace(/[\\/:*?"<>|]/g, '-'); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
A.CUSTOM.evalhsnl = el => {
  let pid = (A.ctx && A.ctx.pkg) || A.ls.get('ev.pkg', '');
  el.innerHTML = `<div class="vhead"><div><h2>Bảng đánh giá hồ sơ năng lực nhà thầu</h2></div><span class="sp"></span><div class="btns"><button class="btn pri" data-up>⬆ Tải hồ sơ nhà thầu (tự rà soát)</button><button class="btn" data-up2>⬆ Tải bảng đánh giá / bộ hồ sơ nén</button><button class="btn" data-nb>+ Nhà thầu</button><button class="btn" data-nc>+ Tiêu chí</button><button class="btn" data-xl>Tải Excel</button></div></div>
    <section class="panel"><div class="row"><label class="fl" style="flex:1;min-width:240px"><span>Gói thầu</span><select class="f" data-p></select></label><button class="btn" data-np style="align-self:flex-end">+ Gói mới</button></div><div class="p5ref" data-p5></div><div class="legend ev-leg"><span><i class="ok"></i>Đạt</span><span><i class="warn"></i>Cần làm rõ</span><span><i class="miss"></i>Thiếu</span><span><i class="na"></i>Không áp dụng</span></div></section>
    <section class="panel" style="margin-top:12px"><div class="tbox evbox" style="max-height:74vh"><table class="evm" data-t></table></div><div data-files class="evfiles"></div></section>`;
  const paint = () => {
    const P = A.list('ntpflow').slice().sort((a, b) => (/^Chưa rõ/.test(a.name || '') - /^Chưa rõ/.test(b.name || '')) || ((b.bidders || []).length ? 1 : 0) - ((a.bidders || []).length ? 1 : 0) || (a.name || '').localeCompare(b.name || ''));
    if(!P.some(r => r.id === pid)) pid = P[0] ? P[0].id : '';
    $('[data-p]', el).innerHTML = P.map(r => `<option value="${esc(r.id)}" ${r.id === pid ? 'selected' : ''}>${esc(r.name)} (${(r.bidders || []).length} nhà thầu)</option>`).join('') || '<option value="">Chưa có gói – bấm “+ Gói mới”</option>';
    const r = A.byId('ntpflow', pid);
    if(!r){ $('[data-t]', el).innerHTML = `<tbody><tr><td><div class="empty">Chưa có gói thầu. Bấm “+ Gói mới” hoặc tạo gói ở mục Quy trình theo gói.</div></td></tr></tbody>`; $('[data-files]', el).innerHTML = ''; return; }
    const B = (r.bidders || []).map(b => b.name).filter(Boolean), C = critsOf(r), E = r.eval2 || {}, V = r.verdict || {};
    let g = '';
    $('[data-t]', el).innerHTML = `<thead><tr><th class="sk">Tiêu chí</th>${B.map(b => `<th>${esc(b)}<span data-p5b="${esc(b)}"></span></th>`).join('') || '<th>Chưa có nhà thầu</th>'}</tr></thead><tbody>
      <tr class="vd"><td class="sk"><b>Kết luận</b></td>${B.map(b => { const v = V[b] || {}; return `<td><button class="evc vd-${v.v === 'Đạt' ? 'ok' : v.v === 'Không đạt' ? 'miss' : v.v ? 'warn' : 'none'}" data-v="${esc(b)}"><b>${esc(v.v || 'Chưa kết luận')}</b>${v.note ? `<small>${esc(v.note)}</small>` : ''}</button></td>`; }).join('')}</tr>
      ${C.map(c => { const head = c.g !== g ? `<tr class="eg"><td class="sk" colspan="${B.length + 1}">${esc(c.g)}</td></tr>` : ''; g = c.g; return head + `<tr><td class="sk">${esc(c.l)}</td>${B.map(b => { const x = (E[c.k] || {})[b] || {}; return `<td><button class="evc ev-${x.st ? ST[x.st].c : 'none'}" data-c="${c.k}" data-b="${esc(b)}" title="${esc(x.src || '')}">${x.st ? `<b>${ST[x.st].l}</b>` : '<span class="mut">—</span>'}${x.note && x.note !== ST[x.st || 'na'].l ? `<small>${esc(x.note)}</small>` : ''}</button></td>`; }).join('')}</tr>`; }).join('')}</tbody>`;
    const p5 = $('[data-p5]', el); if(p5){ p5.innerHTML = ''; if(A.pl5Check) A.pl5Check(r).then(x => { if(!x || pid !== r.id) return; p5.innerHTML = `Theo Phụ lục 5: <b>${esc(x.ref)}</b>${r.scope ? ` · <small>${esc(r.scope.replace(/^Theo Phụ lục 5:\s*/, ''))}</small>` : ''}${Object.values(x.tags).some(t => !t.ok) ? ` · <span class="red">${Object.values(x.tags).filter(t => !t.ok).length} nhà thầu không có trong mục này của PL5 – phải trình CĐT chấp thuận (PCC 4.4)</span>` : ''}`;
      A.$$('[data-p5b]', el).forEach(sp => { const t = x.tags[sp.dataset.p5b]; if(t) sp.innerHTML = ` <span class="p5t ${t.ok ? 'ok' : 'no'}" title="${esc(t.text)}">${t.ok ? '✓ PL5' : '✗ ' + esc(t.short)}</span>`; }); }).catch(() => {}); }
    $('[data-files]', el).innerHTML = B.map(b => { const F = (r.efiles || {})[b] || [], U = (r.evalUnread || {})[b] || []; return `<div><b>${esc(b)}</b>: ${F.length ? F.map(f => f.url ? `<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.name)}</a>` : esc(f.name)).join(' · ') : '<span class="mut">chưa tải hồ sơ</span>'}${U.length ? ` <span class="red">· không đọc được: ${esc(U.join(', '))}</span>` : ''}</div>`; }).join('');
  };
  el.addEventListener('click', e => { const r = A.byId('ntpflow', pid); if(!r) return; const c = e.target.closest('[data-c][data-b]'); if(c) editCell(r, c.dataset.c, c.dataset.b); const v = e.target.closest('[data-v]'); if(v) editVerdict(r, v.dataset.v); });
  $('[data-p]', el).onchange = e => { pid = e.target.value; A.ls.set('ev.pkg', pid); paint(); };
  $('[data-np]', el).onclick = () => A.regEdit('ntpflow', null);
  $('[data-nb]', el).onclick = () => { const r = A.byId('ntpflow', pid); if(!r) return A.toast('Chưa có gói'); pickBidder(r, async b => { const B = (r.bidders || []).slice(); if(!B.some(x => x.name === b)) B.push({name:b}); await A.patch('ntpflow', r.id, {bidders:B}); A.refresh(); }); };
  $('[data-nc]', el).onclick = () => { const r = A.byId('ntpflow', pid); if(!r) return; const m = A.modal({title:'Thêm tiêu chí riêng của gói', body:`<input class="f" data-n placeholder="VD: Cọc PHC D600 loại A – chứng nhận hợp quy">`, foot:`<button class="btn" data-x>Hủy</button><button class="btn pri" data-ok>Thêm</button>`}); $('[data-ok]', m.el).onclick = async () => { const v = $('[data-n]', m.el).value.trim(); if(!v) return; await A.patch('ntpflow', r.id, {evalCrit:(r.evalCrit || []).concat([v])}); m.close(); A.refresh(); }; };
  $('[data-up]', el).onclick = () => { const r = A.byId('ntpflow', pid); if(!r) return A.toast('Chọn hoặc tạo gói trước'); pickBidder(r, b => A.pickFile('.pdf,.docx,.xlsx,.xls,.jpg,.jpeg,.png', files => autoReview(A.byId('ntpflow', pid), b, files), true)); };
  $('[data-xl]', el).onclick = () => { const r = A.byId('ntpflow', pid); if(r) exportEval(r); };
  $('[data-up2]', el).onclick = () => A.pickFile('.xlsx,.xls,.xlsm,.zip', f => A.openImport(f));
  paint(); return A.onChange(() => { if(A.idle()) paint(); });
};

/* ---------- nhận dạng file văn bản ---------- */
const has = (t, arr) => arr.filter(k => t.includes(k)).length;
A.DOC_HANDLERS.push({id:'hsnl', label:'Hồ sơ năng lực nhà thầu', action:'Đưa vào Bảng đánh giá hồ sơ năng lực (tự rà soát)', test:t => has(t, ['iso', 'bao cao tai chinh', 'dang ky doanh nghiep', 'hop dong tuong tu', 'nang luc', 'ho so nang luc', 'company profile', 'cam ket', 'thu y dinh']),
  run:file => { const P = A.list('ntpflow'); if(!P.length) return A.toast('Chưa có gói thầu – tạo gói ở mục Mua sắm trước.', 4200);
    const m = A.modal({title:'Đưa hồ sơ vào bảng đánh giá', body:`<label class="fl"><span>Gói thầu</span><select class="f" data-p>${P.map(r => `<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('')}</select></label>`, foot:`<button class="btn" data-x>Hủy</button><button class="btn pri" data-ok>Tiếp</button>`});
    $('[data-ok]', m.el).onclick = () => { const r = A.byId('ntpflow', $('[data-p]', m.el).value); m.close(); pickBidder(r, b => { autoReview(r, b, [file]); A.nextCtx = {pkg:r.id}; A.go('evn/mua-sam/danh-gia'); }); }; }});
A.DOC_HANDLERS.push({id:'pay', label:'Hồ sơ thanh toán', action:'Cập nhật đợt thanh toán', test:t => has(t, ['de nghi thanh toan', 'thanh toan dot', 'gia tri de nghi', 'payment application', 'bang ke', 'ho so thanh toan']) * 1.2,
  run:async (file, data) => {
    const raw = data.text || ''; const nums = (raw.match(/\d{1,3}(?:[.,]\d{3}){2,}/g) || []).map(A.toNum).filter(Boolean); const amt = nums.length ? Math.max(...nums) : '';
    const dts = (A.findDates ? A.findDates(raw) : []).map(x => x.v || x).filter(Boolean); const dt = dts[0] || today();
    const orig = await A.saveOriginal(file, 'Tải lên/Hồ sơ thanh toán');
    const C = ntpC();
    const m = A.modal({title:'Hồ sơ thanh toán – cập nhật vào đâu?', body:`<p>Số tiền lớn nhất đọc được: <b>${amt ? A.num(amt) : '—'}</b> · ngày: <b>${A.fmt(dt)}</b></p><label class="fl"><span>Thuộc</span><select class="f" data-w><option value="epc">Hợp đồng EPC (với CĐT)</option>${C.map(c => `<option value="${esc(c.id)}">${esc(c.no || c.name)} – ${esc((c.party || '').slice(0, 40))}</option>`).join('')}</select></label>`, foot:`<button class="btn" data-x>Hủy</button><button class="btn pri" data-ok>Tiếp</button>`});
    $('[data-ok]', m.el).onclick = () => { const w = $('[data-w]', m.el).value; m.close();
      if(w === 'epc') A.regEdit('epcpay', null, null, {vnd:amt || '', dSubmit:dt, files:orig ? [orig] : []});
      else { const c = A.byId('contracts', w); const P = (c.payments || []).slice(); P.push({name:`Đợt ${P.length + 1}`, amount:amt ? A.num(amt) + ' VND' : '', submitDate:dt, status:'Đã nộp hồ sơ', files:orig ? [orig] : []}); A.patch('contracts', c.id, {payments:P}).then(() => { A.refresh(); editPay2(A.byId('contracts', c.id), P.length - 1); }); } };
  }});
A.DOC_HANDLERS.push({id:'mom', label:'Biên bản họp', action:'Lưu vào Cuộc họp (kèm biên bản)', test:t => has(t, ['bien ban hop', 'minutes of meeting', 'mom', 'cuoc hop', 'giao ban']) * 1.1,
  run:async (file, data) => { const dts = (A.findDates ? A.findDates(data.text || '') : []).map(x => x.v || x).filter(Boolean); const orig = await A.saveOriginal(file, 'Tải lên/Biên bản họp'); const t = A.normText(data.text || '');
    A.regEdit('meetings', null, null, {party:/power\s*china|powerchina/.test(t) && !/evnpmb2|chu dau tu/.test(t) ? 'PC' : 'EVN', date:dts[0] || today(), files:orig ? [orig] : []}); }});

/* ---------- cảnh báo từ tiến độ & báo cáo ngày ---------- */
A.EXTRA_ALERTS = (A.EXTRA_ALERTS || []).concat([win => {
  const out = [], t = today(), R = A.schedRows();
  const late = R.filter(r => A.schedStatus(r).k === 'late');
  if(late.length) out.push({lvl:'soon', title:`Tiến độ: ${late.length} công việc đang trễ so với kế hoạch`, due:t, view:'evn/tien-do/tong-the', sub:'Tiến độ', pages:['evn']});
  R.filter(r => r.m && !isDone(r) && r.bf && A.diff(t, r.bf) <= win).forEach(r => out.push({lvl:r.bf < t ? 'over' : 'soon', title:`Mốc tiến độ: ${r.c} – ${r.n}`, due:r.bf, view:'evn/tien-do/tong-the', sub:'Tiến độ', pages:['evn']}));
  if(A.list('dailyrep').length && !A.byId('dailyrep', t) && new Date().getDay() !== 0) out.push({lvl:'soon', title:'Chưa có báo cáo tiến độ thi công hôm nay', due:t, view:'evn/thi-cong/ngay', sub:'Tiến độ thi công', pages:['evn']});
  return out;
}]);

/* ---------- số liệu tiến độ trên trang Thông báo & Tổng quan ---------- */
const prevKpi = A.KPI.evn, prevSum = A.SUMMARY.evn;
A.KPI.evn = () => { const R = A.schedRows(); const pp = R.length ? A.schedPlanPct(R, today()) : null, ap = R.length ? A.schedActPct(R) : null; return kpi(R.length ? `${pctTxt(ap)}` : '—', `Tiến độ thực tế${pp !== null ? ' / kế hoạch ' + pctTxt(pp) : ''}`, ap !== null && pp !== null && ap < pp ? 'red' : 'teal') + (prevKpi ? prevKpi() : ''); };
A.SUMMARY.evn = () => { const R = A.schedRows(); const pp = R.length ? A.schedPlanPct(R, today()) : null, ap = R.length ? A.schedActPct(R) : null; return [R.length ? `Tiến độ: thực tế ${pctTxt(ap)} / kế hoạch ${pctTxt(pp)}` : 'Tiến độ: chưa có file P6'].concat(prevSum ? prevSum() : []); };

A.boot();
}
