/* QT2 Contract Desk – nội dung các mục của trang EVN / PC / NTP */
{
const A = App, esc = A.esc, $ = A.$;
const F = (k, l, t = 'text', o = {}) => ({k, l, t, ...o});
const L1 = {list:true};
const CUR = ['VND', 'USD', 'EUR', 'CNY'];
const PARTY_PAGE = {EVN:'evn', PC:'pc', NTP:'ntp', 'Nội bộ':'evn'};
const open = (r, done) => !done;
const today = () => A.today();
const sum = (arr, f) => arr.reduce((s, x) => s + (+f(x) || 0), 0);

/* ===== Việc của phòng (trên trang Thông báo của từng trang) ===== */
A.def('dailytodo', {title:'Việc cần làm của phòng', one:'việc cần làm', short:'Việc của phòng', route:'evn/thong-bao',
  intro:'Ghi thêm những việc không có sẵn trong hợp đồng (việc sếp giao, việc phát sinh trong ngày). Việc có hạn sẽ hiện trong thông báo hằng ngày.',
  fields:[F('t', 'Việc', 'text', {req:true, w:2, ...L1}), F('due', 'Hạn', 'date', L1), F('who', 'Người làm', 'text', L1), F('page', 'Trang', 'sel', {opts:[['evn','EVN'],['pc','PC'],['ntp','NTP']]}), F('note', 'Ghi chú', 'area'), F('done', 'Đã xong', 'chk', L1)],
  status:r => r.done ? {label:'Đã xong', cls:'ok'} : {label:'Đang làm', cls:'och'},
  sort:(a, b) => (!!a.done - !!b.done) || (a.due || '9').localeCompare(b.due || '9'),
  alerts:r => r.done || !r.due ? [] : [{title:'Việc của phòng: ' + r.t, due:r.due, view:`${r.page || 'evn'}/thong-bao`, pages:[r.page || 'evn']}]});

/* ============================== EVN ============================== */
const STAGES = ['Hồ sơ năng lực', 'Hồ sơ kỹ thuật', 'CĐT phê duyệt danh sách', 'Báo giá các nhà thầu được duyệt', 'Chọn nhà thầu', 'CĐT phê duyệt nhà thầu được chọn', 'Thương thảo', 'Ký hợp đồng', 'Thi công'];
A.STAGES = STAGES;
const stageDots = r => { const s = +r.stage || 0; return `<div class="dots" title="${esc(STAGES[s])}">${STAGES.map((x, i) => `<i class="${i < s ? 'd' : i === s ? 'c' : ''}" title="${i + 1}. ${esc(x)}"></i>`).join('')}</div><small>${s + 1}. ${esc(STAGES[s])}</small>`; };
const hsnlFor = name => { const n = (name || '').toLowerCase().trim(); if(n.length < 2) return []; return A.list('hsnl').filter(h => [h.ntp, h.abbr].some(x => x && (x.toLowerCase().includes(n) || n.includes(x.toLowerCase())))); };
A.def('ntpflow', {title:'Quy trình mua sắm & lựa chọn nhà thầu phụ theo gói', one:'gói thầu', short:'Mua sắm & NTP', route:'evn/mua-sam/quy-trinh', pages:['evn','ntp'],
  intro:'Mỗi dòng là một gói. Các bước: ① Hồ sơ năng lực → ② Hồ sơ kỹ thuật → ③ CĐT phê duyệt danh sách → ④ Báo giá các nhà thầu được duyệt → ⑤ Chọn nhà thầu → ⑥ CĐT phê duyệt nhà thầu được chọn → ⑦ Thương thảo → ⑧ Ký hợp đồng → ⑨ Thi công. Lưu toàn bộ hồ sơ của mọi nhà thầu, kể cả bên không trúng.',
  formNote:'Ghi hạn theo kế hoạch của CĐT và hợp đồng (hồ sơ năng lực: tại họp khởi động hoặc chậm nhất 4 tháng trước khi bắt đầu phần việc – PCC 4.4). Ngày của từng bước ghi khi bước đó xong.',
  chips:'kind',
  fields:[
    F('name', 'Gói thầu', 'text', {req:true, w:2, ...L1}), F('kind', 'Loại', 'sel', {opts:['Thi công xây lắp', 'Dịch vụ – tư vấn', 'Thiết bị – vật tư'], ...L1}), F('owner', 'Người phụ trách', 'text', L1),
    F('scope', 'Phạm vi công việc', 'area'),
    F('stage', 'Đang ở bước', 'sel', {opts:STAGES.map((s, i) => [String(i), `${i + 1}. ${s}`]), fmt:(v, r) => stageDots(r)}),
    F('dHsnl', 'Hạn trình hồ sơ năng lực (KH CĐT)', 'date', {sec:'Hạn theo kế hoạch CĐT & hợp đồng'}), F('dSign', 'Hạn ký hợp đồng', 'date'), F('dMob', 'Hạn huy động / bắt đầu thi công', 'date'),
    F('s0', '① Hồ sơ năng lực xong', 'date', {sec:'Ngày hoàn thành từng bước'}), F('s1', '② Hồ sơ kỹ thuật xong / trình CĐT', 'date'), F('s2', '③ CĐT phê duyệt danh sách', 'date'), F('s3', '④ Nhận đủ báo giá', 'date'), F('s4', '⑤ Chọn nhà thầu / trình CĐT', 'date'), F('s5', '⑥ CĐT phê duyệt nhà thầu', 'date'), F('s6', '⑦ Thương thảo xong', 'date'), F('s7', '⑧ Ký hợp đồng', 'date'), F('s8', '⑨ Bắt đầu thi công', 'date'),
    F('bidders', 'Các nhà thầu tham gia', 'items', {cols:[{k:'name', l:'Nhà thầu'}, {k:'hsnl', l:'Hồ sơ năng lực', t:'sel', opts:['Chưa nộp', 'Đã nộp', 'Thiếu']}, {k:'hskt', l:'Hồ sơ kỹ thuật', t:'sel', opts:['Chưa nộp', 'Đã nộp', 'Thiếu']}, {k:'cdt1', l:'CĐT duyệt danh sách', t:'sel', opts:['Chưa trình', 'Chờ duyệt', 'Đã duyệt', 'Không duyệt']}, {k:'price', l:'Giá chào'}, {k:'chosen', l:'Được chọn', t:'chk'}, {k:'cdt2', l:'CĐT duyệt nhà thầu', t:'sel', opts:['Chưa trình', 'Chờ duyệt', 'Đã duyệt', 'Không duyệt']}, {k:'note', l:'Ghi chú'}]}),
    F('reqs', 'Yêu cầu riêng của CĐT cho gói này (hợp đồng, biên bản chốt)', 'area'),
    F('contract', 'Hợp đồng đã ký', 'contract', {side:'ntp'}),
    F('files', 'Hồ sơ của gói (thư mời, báo giá, hồ sơ năng lực/kỹ thuật, bảng đánh giá, công văn CĐT…)', 'file'), F('note', 'Ghi chú', 'area')],
  extra:[{l:'Tiến trình', v:r => stageDots(r)}, {l:'Nhà thầu', v:r => { const B = r.bidders || []; const ch = B.filter(b => b.chosen).map(b => b.name); return B.length ? `${B.length} nhà thầu${ch.length ? `<br><small>Chọn: <b>${esc(ch.join(', '))}</b></small>` : ''}${B.some(b => hsnlFor(b.name).length) ? '<br><small class="mut">có hồ sơ năng lực trong sổ theo dõi</small>' : ''}` : '<span class="mut">—</span>'; }}],
  sort:(a, b) => (+a.stage || 0) - (+b.stage || 0) || (a.dHsnl || a.dSign || '9').localeCompare(b.dHsnl || b.dSign || '9'),
  top:L => `<section class="panel"><div class="funnel">${STAGES.map((s, i) => `<div><b>${L.filter(r => (+r.stage || 0) === i).length}</b><span>${i + 1}. ${esc(s)}</span></div>`).join('')}</div></section>`,
  rowActions:[{l:'Đánh giá theo tiêu chí CĐT', fn:r => evalMatrix(r)}],
  buttons:[{l:'Tạo gói từ hồ sơ năng lực đã có', fn:() => importFromHsnl()}],
  alerts:r => {
    const s = +r.stage || 0, out = [], rd = A.reviewDays();
    if(s < 2 && r.dHsnl) out.push({title:`${r.name}: hạn trình hồ sơ năng lực cho CĐT`, due:r.dHsnl, ref:'PCC 4.4'});
    if(s === 2 && r.s1) out.push({title:`${r.name}: hạn CĐT phản hồi danh sách nhà thầu (${rd} ngày)`, due:A.addDays(r.s1, rd), ref:'PCC 5.10.2'});
    if(s === 5 && r.s4) out.push({title:`${r.name}: hạn CĐT phê duyệt nhà thầu được chọn (${rd} ngày)`, due:A.addDays(r.s4, rd), ref:'PCC 4.4'});
    if(s < 7 && r.dSign) out.push({title:`${r.name}: hạn ký hợp đồng`, due:r.dSign});
    if(s < 8 && r.dMob) out.push({title:`${r.name}: hạn huy động / bắt đầu thi công`, due:r.dMob});
    return out;
  }});
function evalMatrix(r){
  const kind = r.kind === 'Thiết bị – vật tư' ? 'equip' : 'cons';
  const base = (A.data.plan && A.data.plan.hsnlDocs && A.data.plan.hsnlDocs[kind]) || [];
  const crit = base.concat(r.evalExtra || []);
  const B = (r.bidders || []).map(b => b.name).filter(Boolean);
  if(!B.length) return A.toast('Gói chưa có nhà thầu – bấm “Sửa” để thêm nhà thầu trước.');
  const E = r.eval || {};
  const OPT = ['', 'Đạt', 'Không đạt', 'Thiếu', 'Không áp dụng'];
  const cell = (c, b) => { const v = (E[c] || {})[b] || ''; return `<select class="f ev ${v === 'Đạt' ? 'ok' : v === 'Không đạt' ? 'bad' : v === 'Thiếu' ? 'warn' : ''}" data-c="${esc(c)}" data-b="${esc(b)}">${OPT.map(o => `<option ${o === v ? 'selected' : ''}>${o}</option>`).join('')}</select>`; };
  const m = A.modal({title:`Bảng đánh giá theo tiêu chí CĐT – ${r.name}`, wide:true, body:`<p class="note">Tiêu chí lấy từ danh mục hồ sơ năng lực CĐT yêu cầu (${kind === 'equip' ? 'thiết bị – vật tư' : 'thi công – dịch vụ'}). Thêm tiêu chí riêng của gói ở ô cuối bảng. Ghi chỗ chứng minh (tài liệu, trang) ở phần ghi chú.</p>
    <div class="tbox" style="max-height:60vh"><table class="evt"><thead><tr><th>Tiêu chí</th>${B.map(b => `<th>${esc(b)}</th>`).join('')}</tr></thead><tbody>${crit.map(c => `<tr><td>${esc(c)}</td>${B.map(b => `<td>${cell(c, b)}</td>`).join('')}</tr>`).join('')}
    <tr class="sum"><td><b>Số tiêu chí đạt</b></td>${B.map(b => `<td data-s="${esc(b)}"></td>`).join('')}</tr></tbody></table></div>
    <div class="row"><input class="f" id="nc" placeholder="Thêm tiêu chí riêng của gói…" style="flex:1"><button class="btn" id="ac">+ Thêm tiêu chí</button></div>
    <label class="fl"><span>Ghi chú đánh giá / chỗ chứng minh</span><textarea class="f" rows="4" id="en">${esc(r.evalNote || '')}</textarea></label>`,
    foot:`<button class="btn" data-x>Đóng</button><button class="btn" id="ex">Tải Excel</button><button class="btn pri" id="sv">Lưu bảng đánh giá</button>`});
  const recount = () => B.forEach(b => { const v = A.$$(`select[data-b="${CSS.escape(b)}"]`, m.el).map(s => s.value); $(`[data-s="${CSS.escape(b)}"]`, m.el).innerHTML = `<b>${v.filter(x => x === 'Đạt').length}</b> / ${v.filter(x => x !== 'Không áp dụng').length}${v.includes('Không đạt') ? ' · <span class="red">có tiêu chí không đạt</span>' : ''}`; });
  m.el.addEventListener('change', e => { if(e.target.matches('select.ev')){ const v = e.target.value; e.target.className = `f ev ${v === 'Đạt' ? 'ok' : v === 'Không đạt' ? 'bad' : v === 'Thiếu' ? 'warn' : ''}`; recount(); } });
  recount();
  const collect = () => { const out = {}; A.$$('select.ev', m.el).forEach(s => { if(!s.value) return; (out[s.dataset.c] = out[s.dataset.c] || {})[s.dataset.b] = s.value; }); return out; };
  $('#ac', m.el).onclick = async () => { const v = $('#nc', m.el).value.trim(); if(!v) return; try{ await A.patch('ntpflow', r.id, {eval:collect(), evalNote:$('#en', m.el).value, evalExtra:(r.evalExtra || []).concat([v])}); m.close(); evalMatrix(A.byId('ntpflow', r.id)); }catch(e){} };
  $('#sv', m.el).onclick = async () => { try{ await A.patch('ntpflow', r.id, {eval:collect(), evalNote:$('#en', m.el).value}); A.toast('Đã lưu bảng đánh giá'); m.close(); A.refresh(); }catch(e){} };
  $('#ex', m.el).onclick = async () => { try{ await A.script(A.xlsxSrc()); }catch(e){ return; } const E2 = collect(); const aoa = [['Tiêu chí'].concat(B)].concat(crit.map(c => [c].concat(B.map(b => (E2[c] || {})[b] || '')))); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), 'Đánh giá'); XLSX.writeFile(wb, `Danh gia ${r.name}.xlsx`.replace(/[\\/:*?"<>|]/g, '-')); };
}
async function importFromHsnl(){
  const H = A.list('hsnl'); if(!H.length) return A.toast('Sổ hồ sơ năng lực đang trống.');
  const norm = s => (s || '').toLowerCase().replace(/[_\s]+/g, ' ').trim();
  const have = new Set(A.list('ntpflow').map(r => norm(r.name)));
  const groups = {};
  H.forEach(h => { const k = norm(h.scope); if(!k || have.has(k)) return; (groups[k] = groups[k] || {name:(h.scope || '').replace(/_/g, ' '), kind:h.kind === 'equip' ? 'Thiết bị – vật tư' : 'Thi công xây lắp', B:{}}); const g = groups[k]; const nm = h.ntp || h.abbr; const st = A.hsnlState(h); const prev = g.B[nm]; if(!prev || (h.round || 1) > prev.round) g.B[nm] = {round:h.round || 1, st}; });
  const list = Object.values(groups);
  if(!list.length) return A.toast('Mọi gói trong sổ hồ sơ năng lực đã có trong bảng.');
  if(!await A.confirm(`Tạo ${list.length} gói từ sổ hồ sơ năng lực (${list.map(g => g.name).slice(0, 6).join('; ')}${list.length > 6 ? '…' : ''})?`, 'Tạo')) return;
  const now = new Date().toISOString();
  const ops = list.map(g => { const B = Object.entries(g.B).map(([name, x]) => ({name, hsnl:'Đã nộp', hskt:'', cdt1:x.st.k === 'ok' ? 'Đã duyệt' : x.st.k === 'rej' ? 'Không duyệt' : x.st.k === 'draft' ? 'Chưa trình' : 'Chờ duyệt', price:'', chosen:false, cdt2:'', note:x.st.label}));
    return {path:`ntpflow/${A.uid()}`, data:{name:g.name, kind:g.kind, stage:String(B.some(b => b.cdt1 === 'Đã duyệt') ? 3 : 2), bidders:B, note:'Tạo từ sổ hồ sơ năng lực', createdAt:now, updatedAt:now}}; });
  try{ if(A.db.setMany) await A.db.setMany(ops); else for(const o of ops) await A.db.doc(o.path).set(o.data); A.toast(`Đã tạo ${ops.length} gói`); A.refresh(); }catch(e){ A.toast('Không tạo được: ' + (e.message || e)); }
}

A.def('cdtreq', {title:'Yêu cầu của CĐT về mua sắm & nhà thầu phụ', one:'yêu cầu', short:'Yêu cầu CĐT', route:'evn/mua-sam/yeu-cau',
  intro:'Những yêu cầu bắt buộc khi mua sắm và thuê nhà thầu phụ, lấy từ hợp đồng, biên bản chốt và hồ sơ mời thầu. Thêm yêu cầu mới khi CĐT có thư hoặc biên bản họp.',
  chips:'src',
  fields:[F('req', 'Yêu cầu', 'area', {req:true, ...L1}), F('ref', 'Căn cứ', 'text', L1), F('src', 'Nguồn', 'sel', {opts:['Hợp đồng', 'Biên bản chốt', 'Hồ sơ mời thầu', 'Thư CĐT', 'Biên bản họp'], ...L1}), F('scope', 'Áp dụng cho', 'text', L1), F('when', 'Thời điểm / hạn', 'text', L1), F('due', 'Hạn cụ thể (nếu có)', 'date'), F('state', 'Tình trạng', 'sel', {opts:['Chưa thực hiện', 'Đang thực hiện', 'Đã đáp ứng', 'Không áp dụng'], cls:{'Đã đáp ứng':'ok', 'Đang thực hiện':'och'}, ...L1}), F('note', 'Ghi chú', 'area')],
  sort:(a, b) => (a.id || '').localeCompare(b.id || '', undefined, {numeric:true}),
  alerts:r => r.due && !/Đã đáp ứng|Không áp dụng/.test(r.state || '') ? [{title:'Yêu cầu CĐT: ' + (r.req || '').slice(0, 90), due:r.due, ref:r.ref}] : [],
  seed:[
    ['Chỉ dùng nhà thầu phụ / nhà cung cấp có trong Phụ lục 5A/5B; ngoài danh sách hoặc thay đổi phải xin CĐT chấp thuận', 'PCC 4.4; biên bản chốt mục 143', 'Biên bản chốt', 'Tất cả gói', 'Trước khi mua sắm'],
    ['Trước khi mua sắm phải trình danh sách ứng viên kèm hồ sơ để CĐT chấp thuận; chỉ chọn nhà thầu trong danh sách đã duyệt', 'PCC 4.4; biên bản chốt', 'Biên bản chốt', 'Tất cả gói', 'Trước khi phát hành thư mời chào giá / ký hợp đồng'],
    ['Trình hồ sơ năng lực nhà thầu phụ (ngoài danh sách nhà thầu phụ đặc biệt) để CĐT chấp thuận', 'PCC 4.4', 'Hợp đồng', 'Tất cả gói', 'Tại họp khởi động hoặc chậm nhất 4 tháng trước khi bắt đầu phần việc'],
    ['Bổ sung hồ sơ chứng minh năng lực nhà thầu phụ đặc biệt (Phụ lục 5A, có dấu *) để được công nhận', 'Phụ lục 5A', 'Hợp đồng', 'Nhà thầu phụ đặc biệt', 'Trước họp khởi động'],
    ['Hồ sơ bị trả “chấp thuận có ý kiến” hoặc “trả lại để sửa” phải sửa và trình lại', 'PCC 5.10', 'Hợp đồng', 'Mọi hồ sơ trình', 'Trong 21 ngày từ khi nhận lại'],
    ['Phần khoản tạm tính: trình báo giá nhà cung cấp / nhà thầu phụ cho CĐT trước khi đặt hàng', 'GCC 13.5', 'Hợp đồng', 'Khoản tạm tính', 'Trước khi đặt hàng'],
    ['Cung cấp đúng model / loại thiết bị chính đã xác nhận (tuabin hơi Shanghai, lò thu hồi nhiệt XIZI, máy phát GE, máy biến áp tăng áp); không dùng thiết bị mẫu thử', 'Part V G8.1, G8.2; HSMT P2 1.4.4', 'Hồ sơ mời thầu', 'Thiết bị chính', 'Khi đặt hàng'],
    ['Lò hơi và bình áp lực phải có dấu ASME và đăng ký / kiểm định tại Việt Nam', 'Biên bản chốt', 'Biên bản chốt', 'Lò thu hồi nhiệt, bình áp lực', 'Đưa vào yêu cầu mua sắm'],
    ['Trình đại diện nhà thầu, gồm Chỉ huy trưởng công trường của các nhà thầu phụ trong Phụ lục 5, để CĐT chấp thuận', 'GCC 4.3; PCC 4.3', 'Hợp đồng', 'Nhà thầu phụ trong Phụ lục 5', 'Trước ngày khởi công'],
    ['Gói cọc / cừ: trình tính toán, bản vẽ và lịch đóng cọc', 'HSMT P2CVIIS7', 'Hồ sơ mời thầu', 'Gói cọc / cừ', 'Ít nhất 2 tháng trước khi đóng cọc'],
    ['Phản đối nhà thầu phụ do CĐT chỉ định (nếu có lý do)', 'GCC 4.5', 'Hợp đồng', 'Nhà thầu phụ chỉ định', 'Trong 14 ngày từ khi nhận chỉ thị'],
    ['Thay đổi xuất xứ hoặc giá thiết bị so với Phụ lục 5B phải đề xuất điều chỉnh và được CĐT duyệt', 'Phụ lục 5', 'Hợp đồng', 'Thiết bị chính', 'Trước khi thay đổi']
  ].map((x, i) => ({id:`req-${String(i + 1).padStart(2, '0')}`, req:x[0], ref:x[1], src:x[2], scope:x[3], when:x[4], state:'Chưa thực hiện'}))});

A.def('mobplan', {title:'Kế hoạch vận chuyển vật tư & huy động nhân lực, thiết bị', one:'kế hoạch', short:'Vận chuyển & huy động', route:'evn/kiem-soat/van-chuyen',
  intro:'Theo dõi kế hoạch vận chuyển vật tư – thiết bị về công trường và kế hoạch huy động nhân lực, máy thi công của các nhà thầu (đưa vào báo cáo ngày của dự án).', chips:'kind',
  fields:[F('kind', 'Loại', 'sel', {opts:['Vận chuyển vật tư – thiết bị', 'Huy động nhân lực', 'Huy động thiết bị thi công'], ...L1}), F('item', 'Nội dung', 'text', {req:true, w:2, ...L1}), F('unit', 'Nhà thầu / đơn vị', 'text', L1), F('qty', 'Số lượng', 'text', L1), F('plan', 'Ngày kế hoạch', 'date', L1), F('actual', 'Ngày thực tế', 'date', L1), F('note', 'Ghi chú', 'area')],
  status:r => r.actual ? {label:'Đã thực hiện', cls:'ok'} : r.plan && r.plan < today() ? {label:'Chậm', cls:'red'} : {label:'Kế hoạch', cls:''},
  sort:(a, b) => (a.plan || '9').localeCompare(b.plan || '9'),
  alerts:r => !r.actual && r.plan ? [{title:`${r.kind || 'Kế hoạch'}: ${r.item}${r.unit ? ' – ' + r.unit : ''}`, due:r.plan}] : []});

A.def('progrep', {title:'Sổ báo cáo tiến độ (ngày / 3 tuần / tháng)', one:'báo cáo', short:'Báo cáo tiến độ', route:'evn/kiem-soat/bao-cao',
  intro:'Lưu các báo cáo đã lập theo quy chế: báo cáo ngày của dự án (gom từ các nhà thầu phụ), kế hoạch 3 tuần, báo cáo tiến độ tháng (đường cong chữ S). Số liệu tiến độ sẽ nối với P6 khi P6 xây dựng xong.', chips:'kind',
  fields:[F('kind', 'Loại báo cáo', 'sel', {opts:['Báo cáo ngày của dự án', 'Kế hoạch 3 tuần', 'Báo cáo tiến độ tháng', 'Báo cáo khác'], ...L1}), F('period', 'Kỳ báo cáo', 'text', {req:true, ...L1, ph:'VD: 11/12/2026 hoặc Tháng 12/2026'}), F('made', 'Ngày lập', 'date', L1), F('toBGD', 'Ngày trình Ban giám đốc', 'date', L1), F('toCDT', 'Ngày gửi CĐT', 'date', L1), F('files', 'Tệp báo cáo', 'file', L1), F('note', 'Ghi chú', 'area')],
  sort:(a, b) => (b.made || '').localeCompare(a.made || '')});

A.def('schedver', {title:'Các phiên bản tiến độ', one:'phiên bản tiến độ', short:'Tiến độ tổng thể', route:'evn/hop-dong/tien-do',
  fields:[F('name', 'Tên phiên bản', 'text', {req:true, w:2, ...L1, ph:'VD: Phụ lục phụ 3 – tiến độ thi công cấp 3, bản 1'}), F('level', 'Cấp tiến độ', 'sel', {opts:['Cấp 1 – tổng thể', 'Cấp 2', 'Cấp 3 – tổng hợp', 'Cấp 4 – chi tiết'], ...L1}), F('date', 'Ngày', 'date', L1), F('state', 'Tình trạng', 'sel', {opts:['Đang lập', 'Đã trình CĐT', 'CĐT chấp thuận', 'Đã thay thế'], cls:{'CĐT chấp thuận':'ok', 'Đang lập':'och'}, ...L1}), F('dReply', 'Hạn CĐT phản hồi', 'date'), F('files', 'Tệp tiến độ (PDF, xuất từ P6…)', 'file', L1), F('note', 'Ghi chú', 'area')],
  sort:(a, b) => (b.date || '').localeCompare(a.date || ''),
  alerts:r => r.state === 'Đã trình CĐT' && r.dReply ? [{title:`CĐT phản hồi tiến độ: ${r.name}`, due:r.dReply, ref:'PCC 8.3'}] : []});
A.CUSTOM.schedule = el => {
  const M = (A.data.contract && A.data.contract.milestones) || [], t = A.today();
  const next = M.filter(m => (m.end || m.start) >= t).sort((a, b) => (a.end || a.start).localeCompare(b.end || b.start)).slice(0, 6);
  el.innerHTML = `<div class="grid"><section class="panel c7"><header><h2>Tiến độ tổng thể & tiến độ gốc</h2></header>
    <p>Tiến độ thi công là <b>Phụ lục phụ 3</b>; tiến độ cấp 3 đang được xây dựng lại trên P6. P6 dùng để <b>lập</b> tiến độ, trang web dùng để <b>kiểm soát</b>: khi P6 xong, người phụ trách xuất file Excel từ P6 hằng ngày, trang web sẽ đọc file đó và tóm tắt (sớm / trễ bao nhiêu ngày, việc đang trễ, đường cong chữ S).</p>
    <p class="note">Trong lúc chờ P6: lưu các phiên bản tiến độ ở bảng bên dưới; các mốc hợp đồng Phụ lục 3 vẫn được theo dõi tự động ở mục “Việc & mốc hợp đồng”.</p>
    <div class="row"><a class="btn" href="#evn/hop-dong/viec">Mở mốc Phụ lục 3</a><a class="btn" href="#evn/kiem-soat/bao-cao">Sổ báo cáo tiến độ</a></div></section>
    <section class="panel c5"><header><h2>Mốc Phụ lục 3 sắp tới</h2></header><ul class="ledger">${next.map(m => `<li><div class="d">${A.fmt(m.end || m.start)}<small>${esc(A.rel(m.end || m.start))}</small></div><div class="t">${esc(m.name)}<small>Mốc ${esc(m.code)}${m.rel ? ' · ' + esc(m.rel) : ''}</small></div><div></div></li>`).join('') || '<li><div></div><div class="mut">Không có.</div><div></div></li>'}</ul></section></div><div data-r style="margin-top:12px"></div>`;
  return A.reg($('[data-r]', el), 'schedver');
};

A.def('insur', {title:'Bảo hiểm', one:'đơn bảo hiểm', short:'Bảo hiểm', route:'evn/bao-lanh/bao-hiem',
  intro:'Bảo hiểm công trình xây dựng & lắp đặt: trình dự thảo cho CĐT ít nhất 30 ngày trước khởi công xây dựng → CĐT chấp thuận → ký → nộp bản sao kèm hồ sơ thanh toán đợt 1 (Phụ lục 6, 7). Có tổn thất phải báo trong 30 ngày.', chips:'party',
  fields:[F('kind', 'Loại bảo hiểm', 'sel', {opts:['Mọi rủi ro xây dựng & lắp đặt', 'Trách nhiệm đối với bên thứ ba', 'Hàng hóa vận chuyển', 'Tai nạn con người', 'Thiết bị thi công', 'Khác'], ...L1}), F('party', 'Bên mua', 'sel', {opts:['Liên danh', 'LILAMA', 'PC', 'NTP'], ...L1}), F('insurer', 'Nhà bảo hiểm', 'text', L1), F('no', 'Số đơn', 'text', L1), F('sum', 'Số tiền bảo hiểm', 'money', L1), F('cur', 'Tiền tệ', 'sel', {opts:CUR}), F('fee', 'Phí bảo hiểm', 'money'), F('from', 'Hiệu lực từ', 'date'), F('to', 'Hiệu lực đến', 'date', L1),
    F('state', 'Tình trạng', 'sel', {opts:['Dự thảo', 'Đã gửi CĐT', 'CĐT chấp thuận', 'Đã ký', 'Hết hiệu lực'], cls:{'Đã ký':'ok', 'Dự thảo':'och'}, ...L1}), F('dDraft', 'Ngày gửi dự thảo cho CĐT', 'date'), F('dApprove', 'Ngày CĐT chấp thuận', 'date'), F('loss', 'Tổn thất / sự cố đã báo', 'area'), F('dLoss', 'Ngày xảy ra tổn thất (nếu có)', 'date'), F('lossNotified', 'Đã báo tổn thất cho nhà bảo hiểm', 'chk'), F('files', 'Tệp (đơn, giấy chứng nhận, công văn)', 'file'), F('note', 'Ghi chú', 'area')],
  alerts:r => { const out = [], pg = r.party === 'PC' ? ['evn', 'pc'] : r.party === 'NTP' ? ['evn', 'ntp'] : ['evn'];
    if(r.to && r.state !== 'Hết hiệu lực') out.push({title:`Bảo hiểm ${r.kind || ''} ${r.no || ''} hết hiệu lực`, due:r.to, win:30, pages:pg});
    if(/xây dựng & lắp đặt/.test(r.kind || '') && !r.dDraft){ const c = A.base().CONSTR; if(c) out.push({title:'Gửi dự thảo hợp đồng bảo hiểm xây dựng & lắp đặt cho CĐT (≥30 ngày trước khởi công xây dựng)', due:A.addDays(c, -30), ref:'Phụ lục 6', pages:pg}); }
    if(r.dLoss && !r.lossNotified) out.push({title:`Báo tổn thất cho nhà bảo hiểm (30 ngày) – ${r.no || r.kind}`, due:A.addDays(r.dLoss, 30), ref:'Phụ lục 6', pages:pg});
    return out; }});

A.def('variations', {title:'Phát sinh (thay đổi)', one:'phát sinh', short:'Phát sinh', route:'evn/khieu-nai/phat-sinh',
  intro:'Mỗi yêu cầu thay đổi của CĐT hoặc đề xuất của nhà thầu là một dòng. Nếu phát sinh kéo theo đòi thêm tiền hoặc thêm thời gian ngoài thủ tục thay đổi, mở thêm một dòng ở “Sổ thông báo / khiếu nại / EOT” (hạn thông báo 28 ngày).', chips:'state',
  fields:[F('no', 'Số', 'text', L1), F('title', 'Nội dung', 'text', {req:true, w:2, ...L1}), F('src', 'Nguồn', 'sel', {opts:['CĐT yêu cầu / chỉ thị', 'Nhà thầu đề xuất'], ...L1}), F('dRecv', 'Ngày nhận yêu cầu', 'date', L1), F('doc', 'Văn bản', 'text'), F('value', 'Giá trị đề xuất', 'money', L1), F('cur', 'Tiền tệ', 'sel', {opts:CUR}), F('days', 'Ảnh hưởng tiến độ (ngày)', 'num'), F('dDue', 'Hạn trả lời / nộp đề xuất', 'date', L1),
    F('state', 'Tình trạng', 'sel', {opts:['Mới', 'Đã đề xuất', 'Đang đàm phán', 'Đã duyệt', 'Từ chối', 'Đóng'], cls:{'Đã duyệt':'ok', 'Từ chối':'red', 'Mới':'och'}, ...L1}), F('approved', 'Giá trị được duyệt', 'money'), F('claim', 'Liên quan khiếu nại / EOT', 'text'), F('files', 'Tệp', 'file'), F('note', 'Ghi chú', 'area')],
  alerts:r => r.dDue && /^(Mới|Đã đề xuất|Đang đàm phán)$/.test(r.state || 'Mới') ? [{title:`Phát sinh ${r.no || ''}: ${r.title}`, due:r.dDue, ref:'GCC 13'}] : []});

const meetView = r => PARTY_PAGE[r.party] || 'evn';
A.def('meetings', {title:'Cuộc họp & việc phải làm sau họp', one:'cuộc họp', short:'Họp', route:'evn/hop-cdt/hop',
  titleFor:f => f.party === 'PC' ? 'Biên bản họp tuần với PC' : f.party === 'EVN' ? 'Cuộc họp với CĐT & việc CĐT yêu cầu' : 'Cuộc họp',
  intro:'Lưu biên bản họp (tiếng Anh) và tách từng việc phải làm: ai làm, hạn, xong chưa. Việc chưa xong hiện trong thông báo hằng ngày.',
  fields:[F('party', 'Họp với', 'sel', {opts:['EVN', 'PC', 'NTP', 'Nội bộ'], ...L1}), F('kind', 'Loại họp', 'sel', {opts:['Giao ban tuần', 'Giao ban tháng', 'Họp kỹ thuật', 'Họp thương mại / hợp đồng', 'Khác'], ...L1}), F('date', 'Ngày họp', 'date', {req:true, ...L1}), F('no', 'Số biên bản', 'text', L1), F('chair', 'Chủ trì', 'text'), F('content', 'Nội dung chính', 'area', L1),
    F('actions', 'Việc phải làm sau họp', 'items', {list:true, cols:[{k:'t', l:'Việc'}, {k:'who', l:'Ai làm'}, {k:'due', l:'Hạn', t:'date'}, {k:'done', l:'Xong', t:'chk'}]}), F('files', 'Biên bản họp', 'file', L1)],
  sort:(a, b) => (b.date || '').localeCompare(a.date || ''),
  alerts:r => (r.actions || []).filter(x => !x.done && x.due).map(x => ({title:`Việc sau họp ${A.fmt(r.date)}${r.party ? ' (' + r.party + ')' : ''}: ${x.t}${x.who ? ' – ' + x.who : ''}`, due:x.due, view:meetView(r) === 'pc' ? 'pc/hop/hop' : meetView(r) === 'ntp' ? 'ntp/thong-bao' : 'evn/hop-cdt/hop', pages:[meetView(r)]}))});

const EPC_DOCS = ['Đề nghị thanh toán', 'Bảng kê / bảng tính giá trị', 'Hóa đơn GTGT', 'Bảo lãnh tạm ứng (nếu là tạm ứng)', 'Bảo lãnh thực hiện hợp đồng', 'Biên bản nghiệm thu / xác nhận khối lượng', 'Giấy xác nhận giao hàng (biên bản nhận hàng có CĐT ký)', 'Bản sao hợp đồng bảo hiểm & giấy chứng nhận (đợt 1)', 'Giấy tờ khác theo Phụ lục 7'];
const epcStep = r => r.dPaid ? {label:'Tiền đã về Tổng công ty', cls:'ok'} : r.dInvoice ? {label:'Đã đề nghị xuất hóa đơn', cls:'och'} : r.dComplete ? {label:'CĐT đã nhận đủ hồ sơ – chờ trả', cls:'och'} : r.dSubmit ? {label:'Đã nộp CĐT', cls:'och'} : {label:'Đang lập hồ sơ', cls:''};
A.def('epcpay', {title:'Các đợt thanh toán EPC (đòi tiền CĐT)', one:'đợt thanh toán EPC', short:'Thanh toán EPC', route:'evn/thanh-toan/dot',
  intro:'Quy trình: lập hồ sơ → nộp CĐT → <b>CĐT nhận đủ hồ sơ hợp lệ</b> (bắt đầu tính 42 ngày – PCC 14.7) → đề nghị Tổng công ty xuất hóa đơn → tiền về tài khoản Tổng công ty → chia phần LILAMA / PC. Trả chậm: yêu cầu chi phí tài chính (GCC 14.8, không cần thông báo khiếu nại riêng).', chips:'kind',
  fields:[F('no', 'Đợt', 'text', {req:true, ...L1}), F('kind', 'Loại khoản', 'sel', {opts:['Tạm ứng', 'Tạm ứng tuabin khí', 'Tạm thanh toán', 'Tiền giữ lại', 'Quyết toán', 'Khác'], ...L1}), F('usd', 'Giá trị đợt – USD', 'money', L1), F('vnd', 'Giá trị đợt – VND', 'money', L1), F('lUsd', 'Phần LILAMA – USD', 'money'), F('lVnd', 'Phần LILAMA – VND', 'money'),
    F('docs', 'Hồ sơ đã đủ', 'checklist', {opts:EPC_DOCS, list:true}),
    F('dPlan', 'Ngày dự kiến nộp', 'date', {sec:'Các bước'}), F('dSubmit', 'Ngày nộp CĐT', 'date'), F('dComplete', 'Ngày CĐT nhận đủ hồ sơ hợp lệ', 'date', L1), F('dInvoice', 'Ngày đề nghị TCT xuất hóa đơn', 'date'), F('dPaid', 'Ngày tiền về tài khoản TCT', 'date', L1), F('dL', 'Ngày LILAMA nhận phần mình', 'date'), F('dPC', 'Ngày PC nhận phần mình', 'date'),
    F('files', 'Tệp hồ sơ', 'file'), F('note', 'Ghi chú', 'area')],
  extra:[{l:'Hạn CĐT phải trả', v:r => r.dComplete ? `<b>${A.fmt(A.addDays(r.dComplete, 42))}</b>` : '<span class="mut">—</span>'}],
  status:epcStep, sort:(a, b) => (a.dPlan || a.dSubmit || '9').localeCompare(b.dPlan || b.dSubmit || '9'),
  alerts:r => { const out = [];
    if(!r.dSubmit && r.dPlan) out.push({title:`Nộp hồ sơ thanh toán EPC đợt ${r.no}`, due:r.dPlan, ref:'PL7; PCC 14'});
    if(r.dSubmit && !r.dComplete) out.push({title:`Xác nhận ngày CĐT nhận đủ hồ sơ hợp lệ – đợt ${r.no}`, due:A.addDays(r.dSubmit, 7), ref:'PCC 14.7'});
    if(r.dComplete && !r.dPaid){ const d = A.addDays(r.dComplete, 42); out.push({title:d < A.today() ? `CĐT quá hạn thanh toán đợt ${r.no} – yêu cầu chi phí tài chính (GCC 14.8)` : `Hạn CĐT thanh toán đợt ${r.no} (42 ngày)`, due:d, ref:'PCC 14.7; GCC 14.8'}); }
    return out; }});

A.def('cashplan', {title:'Khoản thu – chi nhập tay', one:'khoản thu / chi', short:'Dòng tiền', route:'evn/dong-tien',
  intro:'Các khoản không có trong đợt thanh toán EPC hay hợp đồng nhà thầu phụ (chi phí Ban, khoản Tổng công ty cấp…).',
  fields:[F('month', 'Tháng (yyyy-mm)', 'text', {req:true, ...L1, ph:'2027-01'}), F('dir', 'Thu / chi', 'sel', {opts:['Thu', 'Chi'], ...L1}), F('item', 'Khoản', 'text', {req:true, w:2, ...L1}), F('amount', 'Số tiền', 'money', L1), F('cur', 'Tiền tệ', 'sel', {opts:CUR, ...L1}), F('actual', 'Đã thực hiện', 'chk', L1), F('note', 'Ghi chú', 'area')],
  sort:(a, b) => (a.month || '').localeCompare(b.month || '')});
A.cashRows = () => {
  const rows = [];
  A.list('epcpay').forEach(r => {
    const due = r.dPaid || (r.dComplete ? A.addDays(r.dComplete, 42) : r.dSubmit ? A.addDays(r.dSubmit, 49) : r.dPlan ? A.addDays(r.dPlan, 49) : null); if(!due) return;
    const vnd = +(r.lVnd || r.vnd) || 0, usd = +(r.lUsd || r.usd) || 0;
    if(vnd) rows.push({m:due.slice(0, 7), dir:'Thu', cur:'VND', amt:vnd, actual:!!r.dPaid, src:`EPC đợt ${r.no}`});
    if(usd) rows.push({m:due.slice(0, 7), dir:'Thu', cur:'USD', amt:usd, actual:!!r.dPaid, src:`EPC đợt ${r.no}`});
  });
  A.list('contracts').filter(c => A.contractSide(c) === 'ntp').forEach(c => (c.payments || []).forEach(p => {
    const amt = A.moneyOf(p.amount); if(!amt) return;
    const paid = p.status === 'Đã thanh toán' || !!p.paidDate;
    const due = p.paidDate || (p.submitDate ? A.addDays(p.submitDate, +(c.payDays || 42)) : p.plan ? A.addDays(p.plan, +(c.payDays || 42)) : null); if(!due) return;
    rows.push({m:due.slice(0, 7), dir:'Chi', cur:A.curOf(p.amount || c.value), amt, actual:paid, src:`${c.no || c.name} – ${p.name || ''}`});
  }));
  A.list('cashplan').forEach(r => { if(r.month && +r.amount) rows.push({m:r.month.slice(0, 7), dir:r.dir || 'Chi', cur:r.cur || 'VND', amt:+r.amount, actual:!!r.actual, src:r.item}); });
  return rows;
};
A.CUSTOM.cashflow = el => {
  let cur = A.ls.get('cf.cur', 'VND');
  el.innerHTML = `<div class="vhead"><div><h2>Kế hoạch dòng tiền</h2><p>Tiền <b>vào</b> lấy từ các đợt thanh toán EPC (phần LILAMA nếu đã nhập, hạn = ngày CĐT nhận đủ hồ sơ + 42 ngày); tiền <b>ra</b> lấy từ các đợt thanh toán trong hợp đồng nhà thầu phụ; cộng thêm khoản nhập tay. Không phải nhập lại số liệu.</p></div><span class="sp"></span><div class="chips" data-cur></div><button class="btn" data-xl>Tải Excel</button></div>
    <section class="panel"><div class="tbox"><table data-t></table></div><p class="note">“Kế hoạch” gồm cả khoản chưa thực hiện; “Thực tế” chỉ gồm khoản đã có ngày tiền về / đã trả. Tháng âm tiền được tô đỏ.</p></section><div data-r style="margin-top:12px"></div>`;
  const build = () => {
    const R = A.cashRows().filter(r => r.cur === cur);
    const t = A.today().slice(0, 7);
    const months = [...new Set(R.map(r => r.m).concat([t]))].sort();
    const from = months[0] < t ? months[0] : t; const list = []; let d = A.parse(from + '-01');
    const last = months[months.length - 1] > A.addMonths(t + '-01', 11).slice(0, 7) ? months[months.length - 1] : A.addMonths(t + '-01', 11).slice(0, 7);
    while(A.iso(d).slice(0, 7) <= last){ list.push(A.iso(d).slice(0, 7)); d.setMonth(d.getMonth() + 1); }
    let acc = 0;
    return list.map(m => { const X = R.filter(r => r.m === m); const inP = sum(X.filter(r => r.dir === 'Thu'), r => r.amt), outP = sum(X.filter(r => r.dir === 'Chi'), r => r.amt), inA = sum(X.filter(r => r.dir === 'Thu' && r.actual), r => r.amt), outA = sum(X.filter(r => r.dir === 'Chi' && r.actual), r => r.amt); acc += inP - outP; return {m, inP, outP, inA, outA, net:inP - outP, acc, X}; });
  };
  const paint = () => {
    $('[data-cur]', el).innerHTML = ['VND', 'USD'].map(c => `<button class="chip ${c === cur ? 'on' : ''}" data-c="${c}">${c}</button>`).join('');
    const rows = build();
    $('[data-t]', el).innerHTML = `<thead><tr><th>Tháng</th><th>Thu kế hoạch</th><th>Thu thực tế</th><th>Chi kế hoạch</th><th>Chi thực tế</th><th>Chênh lệch kế hoạch</th><th>Lũy kế</th><th>Gồm</th></tr></thead><tbody>${rows.map(r => `<tr class="${r.m === A.today().slice(0, 7) ? 'cur' : ''}"><td><b>${r.m.slice(5)}/${r.m.slice(0, 4)}</b></td><td class="num">${A.num(r.inP)}</td><td class="num">${A.num(r.inA)}</td><td class="num">${A.num(r.outP)}</td><td class="num">${A.num(r.outA)}</td><td class="num ${r.net < 0 ? 'red' : ''}"><b>${A.num(r.net)}</b></td><td class="num ${r.acc < 0 ? 'red' : ''}">${A.num(r.acc)}</td><td><small>${r.X.slice(0, 4).map(x => `${x.dir === 'Thu' ? '＋' : '－'} ${esc(x.src)}`).join('<br>')}${r.X.length > 4 ? `<br>… +${r.X.length - 4}` : ''}</small></td></tr>`).join('')}</tbody>`;
    A.$$('[data-c]', el).forEach(b => b.onclick = () => { cur = b.dataset.c; A.ls.set('cf.cur', cur); paint(); });
  };
  $('[data-xl]', el).onclick = async () => { try{ await A.script(A.xlsxSrc()); }catch(e){ return; } const rows = build(); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Tháng', 'Thu kế hoạch', 'Thu thực tế', 'Chi kế hoạch', 'Chi thực tế', 'Chênh lệch', 'Lũy kế']].concat(rows.map(r => [r.m, r.inP, r.inA, r.outP, r.outA, r.net, r.acc])).concat([[], ['Chi tiết'], ['Tháng', 'Thu/Chi', 'Khoản', 'Số tiền', 'Đã thực hiện']]).concat(A.cashRows().filter(r => r.cur === cur).map(r => [r.m, r.dir, r.src, r.amt, r.actual ? 'Có' : '']))), 'Dòng tiền ' + cur); XLSX.writeFile(wb, `Dong tien ${cur} ${A.today()}.xlsx`); };
  paint();
  const offR = A.reg($('[data-r]', el), 'cashplan');
  const off = A.onChange(() => { if(A.idle()) paint(); });
  return () => { off(); offR(); };
};

/* ----- Hàng nhập khẩu ----- */
const IMP_ST = ['Dự kiến', 'Đã tới cảng', 'Đang làm thủ tục', 'Đã thông quan', 'Đã về công trường', 'Phòng Vật tư đã kiểm tra', 'Hoàn tất'];
const IMP_DOCS = ['Hóa đơn thương mại', 'Phiếu đóng gói', 'Vận đơn', 'Giấy chứng nhận xuất xứ', 'Giấy chứng nhận chất lượng', 'Bảo hiểm hàng hóa (110%)', 'Thông báo giao hàng cho CĐT (≥21 ngày trước xếp hàng)', 'Bộ chứng từ gửi CĐT (1 gốc + 6 bản sao)', 'Tờ khai hải quan', 'Biên bản nhận hàng có CĐT ký', 'Giấy xác nhận giao hàng'];
const impPages = r => r.importer === 'PC' ? ['evn', 'pc'] : r.importer === 'NTP' ? ['evn', 'ntp'] : ['evn'];
A.def('imports', {title:'Lô hàng nhập khẩu & chứng từ', one:'lô hàng', short:'Hàng nhập khẩu', route:'evn/nhap-khau/lo-hang', chips:'state',
  titleFor:f => f.importer === 'PC' ? 'Hàng nhập khẩu do PC đứng tên' : 'Lô hàng nhập khẩu & chứng từ',
  intro:'Mỗi lô ứng với một tờ khai. Theo dõi từ lúc rời cảng đi đến khi về công trường và xong thủ tục. Phòng Vật tư báo tình trạng hàng về, phòng Hợp đồng nhập vào đây. Giá trị khai báo được so với giá trị trong hợp đồng.',
  formNote:'Hạn theo hợp đồng: thông báo giao hàng ≥21 ngày trước ngày xếp hàng; gửi vận đơn, hóa đơn, phiếu đóng gói trong 2 ngày sau ngày vận đơn; bộ chứng từ 1 gốc + 6 bản sao, bảo hiểm 110% (PCC 7.9). Biên bản nhận hàng phải có CĐT ký để lấy giấy xác nhận giao hàng (PCC 7.9(g); 14.3).',
  fields:[F('ref', 'Số lô / tham chiếu', 'text', {req:true, ...L1}), F('goods', 'Hàng hóa / gói thiết bị', 'text', {w:2, ...L1}), F('importer', 'Đứng tên nhập', 'sel', {opts:['LILAMA', 'PC', 'NTP'], ...L1}), F('supplier', 'Nhà cung cấp', 'text'), F('contract', 'Thuộc hợp đồng', 'text'), F('dfLine', 'Dòng trong danh mục miễn thuế', 'text', {hint:'Ghi đúng mã dòng ở bảng “Danh mục miễn thuế” để tự cộng hạn mức đã dùng'}), F('qty', 'Số lượng (theo đơn vị của dòng miễn thuế)', 'num'),
    F('state', 'Tình trạng', 'sel', {opts:IMP_ST, cls:{'Hoàn tất':'ok', 'Đã tới cảng':'och', 'Đang làm thủ tục':'och'}, ...L1}),
    F('dShip', 'Ngày xếp hàng (dự kiến)', 'date', {sec:'Mốc thời gian'}), F('dBL', 'Ngày vận đơn', 'date'), F('dEta', 'Ngày dự kiến tới cảng', 'date', L1), F('dArrive', 'Ngày tới cảng thực tế', 'date'), F('port', 'Cảng', 'text'), F('decl', 'Số tờ khai', 'text', L1), F('dDecl', 'Ngày tờ khai', 'date'), F('lane', 'Luồng hải quan', 'sel', {opts:['Xanh', 'Vàng', 'Đỏ'], cls:{'Đỏ':'red', 'Vàng':'och', 'Xanh':'ok'}}), F('dClear', 'Ngày thông quan', 'date'), F('dSite', 'Ngày về công trường', 'date'), F('dCheck', 'Ngày phòng Vật tư kiểm tra (biên bản)', 'date'),
    F('valContract', 'Giá trị theo hợp đồng', 'money', {sec:'Giá trị & thuế'}), F('valDecl', 'Giá trị khai báo', 'money'), F('cur', 'Tiền tệ', 'sel', {opts:CUR}), F('tax', 'Thuế phải nộp (nếu ngoài danh mục miễn thuế)', 'money'),
    F('docs', 'Chứng từ đã có', 'checklist', {opts:IMP_DOCS, list:true}), F('files', 'Tệp chứng từ', 'file'), F('note', 'Ghi chú', 'area')],
  extra:[{l:'Khai báo so với HĐ', v:r => { const a = +r.valContract, b = +r.valDecl; if(!a || !b) return '<span class="mut">—</span>'; const d = b - a; return d === 0 ? '<span class="tag ok">Khớp</span>' : `<span class="tag ${d > 0 ? 'red' : 'och'}">${d > 0 ? 'Vượt' : 'Thấp hơn'} ${A.num(Math.abs(d))} (${(d / a * 100).toFixed(1)}%)</span>`; }}],
  sort:(a, b) => IMP_ST.indexOf(a.state) - IMP_ST.indexOf(b.state) || (a.dEta || '9').localeCompare(b.dEta || '9'),
  top:(L, fixed) => { const port = L.filter(r => /tới cảng|thủ tục/.test(r.state || '')).length, miss = L.filter(r => r.state !== 'Hoàn tất' && (r.docs || []).length < 5).length, over = L.filter(r => +r.valDecl > +r.valContract && +r.valContract).length;
    return `<section class="panel"><div class="kpis"><div class="kpi och"><span class="v">${port}</span><span class="l">Lô đang ở cảng</span></div><div class="kpi"><span class="v">${L.filter(r => r.state !== 'Hoàn tất').length}</span><span class="l">Lô đang xử lý</span></div><div class="kpi ${miss ? 'red' : ''}"><span class="v">${miss}</span><span class="l">Lô còn thiếu nhiều chứng từ</span></div><div class="kpi ${over ? 'red' : ''}"><span class="v">${over}</span><span class="l">Lô khai vượt giá trị HĐ</span></div></div></section>`; },
  alerts:r => { const out = [], pg = impPages(r), portDays = +(A.cfg.portDays || 5);
    if(r.state === 'Hoàn tất') return out;
    if(r.dShip && !(r.docs || []).some(x => /Thông báo giao hàng/.test(x))) out.push({title:`Thông báo giao hàng cho CĐT (≥21 ngày trước xếp hàng) – lô ${r.ref}`, due:A.addDays(r.dShip, -21), ref:'PCC 7.9', pages:pg});
    if(r.dBL && !['Vận đơn', 'Hóa đơn thương mại', 'Phiếu đóng gói'].every(x => (r.docs || []).includes(x))) out.push({title:`Gửi vận đơn, hóa đơn, phiếu đóng gói (2 ngày sau vận đơn) – lô ${r.ref}`, due:A.addDays(r.dBL, 2), ref:'PCC 7.9', pages:pg});
    if(!r.dArrive && r.dEta && IMP_ST.indexOf(r.state) < 1) out.push({title:`Lô ${r.ref} dự kiến tới cảng${r.port ? ' ' + r.port : ''}`, due:r.dEta, win:7, pages:pg});
    if(r.dArrive && !r.dClear) out.push({title:`Lô ${r.ref} nằm cảng chưa thông quan (quá ${portDays} ngày là phát sinh phí lưu kho)`, due:A.addDays(r.dArrive, portDays), pages:pg});
    if(r.dSite && !(r.docs || []).includes('Biên bản nhận hàng có CĐT ký')) out.push({title:`Lập biên bản nhận hàng có CĐT ký – lô ${r.ref}`, due:A.addDays(r.dSite, 3), ref:'PCC 7.9(g); 14.3', pages:pg});
    if(+r.valDecl > +r.valContract && +r.valContract) out.push({title:`Giá trị khai báo vượt hợp đồng – lô ${r.ref}: kiểm tra, giải trình`, due:r.dDecl || A.today(), pages:pg});
    return out; }});
A.dfUsed = line => { const L = A.list('imports').filter(r => (r.dfLine || '').trim().toLowerCase() === (line || '').trim().toLowerCase() && line); return {qty:sum(L, r => r.qty), val:sum(L, r => r.valDecl), n:L.length}; };
A.def('dutyfree', {title:'Danh mục miễn thuế', one:'dòng miễn thuế', short:'Miễn thuế', route:'evn/nhap-khau/mien-thue',
  intro:'Danh mục hàng miễn thuế đã đăng ký. Số đã dùng được cộng tự động từ các lô hàng có ghi đúng mã dòng. Sau khi nhập khẩu xong phải đối chiếu / quyết toán danh mục trong 10 ngày làm việc (Phụ lục 9).',
  fields:[F('code', 'Mã dòng', 'text', {req:true, ...L1}), F('name', 'Tên hàng', 'text', {w:2, ...L1}), F('unit', 'Đơn vị', 'text', L1), F('qty', 'Số lượng được miễn', 'num', L1), F('val', 'Giá trị được miễn', 'money', L1), F('cur', 'Tiền tệ', 'sel', {opts:CUR}), F('regNo', 'Số văn bản đăng ký', 'text'), F('dDone', 'Ngày nhập khẩu xong', 'date'), F('reconciled', 'Đã đối chiếu / quyết toán danh mục', 'chk'), F('note', 'Ghi chú', 'area')],
  extra:[{l:'Đã dùng', v:r => { const u = A.dfUsed(r.code); const pq = +r.qty ? u.qty / r.qty : 0, pv = +r.val ? u.val / r.val : 0, p = Math.max(pq, pv); return `${+r.qty ? `${A.num(u.qty)} / ${A.num(r.qty)} ${esc(r.unit || '')}<br>` : ''}${+r.val ? `${A.num(u.val)} / ${A.num(r.val)}<br>` : ''}<div class="bar"><i style="width:${Math.min(100, p * 100).toFixed(0)}%;background:${p >= 1 ? 'var(--red)' : p >= .9 ? 'var(--ochre)' : 'var(--teal)'}"></i></div><small>${(p * 100).toFixed(0)}% · ${u.n} lô</small>`; }}],
  sort:(a, b) => (a.code || '').localeCompare(b.code || '', undefined, {numeric:true}),
  alerts:r => { const out = [], u = A.dfUsed(r.code), p = Math.max(+r.qty ? u.qty / r.qty : 0, +r.val ? u.val / r.val : 0);
    if(p >= .9) out.push({title:`Hạn mức miễn thuế dòng ${r.code} đã dùng ${(p * 100).toFixed(0)}%${p > 1 ? ' – VƯỢT hạn mức' : p === 1 ? ' – đã hết hạn mức' : ''}`, due:A.today(), ref:'Phụ lục 9'});
    if(r.dDone && !r.reconciled) out.push({title:`Đối chiếu / quyết toán danh mục miễn thuế dòng ${r.code} (10 ngày làm việc)`, due:A.addDays(r.dDone, 14), ref:'Phụ lục 9'});
    return out; }});
A.def('discrep', {title:'Hàng sai, thiếu, hỏng', one:'trường hợp sai khác', short:'Sai khác hàng', route:'evn/nhap-khau/sai-khac', chips:'state',
  intro:'Lấy từ biên bản kiểm tra của phòng Vật tư. Theo dõi việc phòng Hợp đồng giải trình với CĐT, hoặc yêu cầu PC / nhà thầu phụ / nhà cung cấp giải trình.',
  fields:[F('lot', 'Lô hàng', 'text', {req:true, ...L1}), F('kind', 'Loại', 'sel', {opts:['Sai chủng loại / thông số', 'Thiếu', 'Hỏng'], ...L1}), F('desc', 'Mô tả', 'area', L1), F('resp', 'Bên chịu trách nhiệm', 'sel', {opts:['Nhà cung cấp', 'PC', 'Nhà thầu phụ', 'LILAMA', 'Vận chuyển / bảo hiểm', 'CĐT'], ...L1}), F('to', 'Phải giải trình với / yêu cầu giải trình', 'sel', {opts:['CĐT', 'PC', 'Nhà thầu phụ', 'Nhà cung cấp'], ...L1}), F('dFound', 'Ngày phát hiện (biên bản)', 'date'), F('dDue', 'Hạn giải trình', 'date', L1), F('doc', 'Văn bản giải trình / yêu cầu', 'text'), F('state', 'Tình trạng', 'sel', {opts:['Mở', 'Đã giải trình', 'Đóng'], cls:{'Đóng':'ok', 'Mở':'red'}, ...L1}), F('files', 'Biên bản & văn bản', 'file'), F('note', 'Ghi chú', 'area')],
  alerts:r => r.dDue && r.state !== 'Đóng' && r.state !== 'Đã giải trình' ? [{title:`Giải trình hàng ${(r.kind || 'sai khác').toLowerCase()} – lô ${r.lot} (với ${r.to || '…'})`, due:r.dDue, pages:r.resp === 'PC' || r.to === 'PC' ? ['evn', 'pc'] : r.to === 'Nhà thầu phụ' ? ['evn', 'ntp'] : ['evn']}] : []});
A.def('refunds', {title:'Hoàn thuế nhập khẩu', one:'hồ sơ hoàn thuế', short:'Hoàn thuế', route:'evn/nhap-khau/hoan-thue',
  fields:[F('name', 'Hồ sơ', 'text', {req:true, w:2, ...L1}), F('amount', 'Số tiền', 'money', L1), F('cur', 'Tiền tệ', 'sel', {opts:CUR}), F('agency', 'Cơ quan', 'text', L1), F('dSubmit', 'Ngày nộp', 'date', L1), F('dFollow', 'Ngày cần đôn đốc', 'date'), F('state', 'Tình trạng', 'sel', {opts:['Đang lập', 'Đã nộp', 'Đã nhận tiền'], cls:{'Đã nhận tiền':'ok'}, ...L1}), F('dRecv', 'Ngày nhận tiền', 'date'), F('files', 'Tệp', 'file'), F('note', 'Ghi chú', 'area')],
  alerts:r => r.state !== 'Đã nhận tiền' && (r.dFollow || r.dSubmit) ? [{title:`Đôn đốc hoàn thuế: ${r.name}`, due:r.dFollow || A.addDays(r.dSubmit, 30)}] : []});

/* ============================== PC ============================== */
A.def('poa', {title:'Ủy quyền đại diện', one:'giấy ủy quyền', short:'Ủy quyền', route:'pc/lien-danh/uy-quyen',
  intro:'Giấy ủy quyền ký hợp đồng, sửa đổi, biên bản của các bên (Phụ lục 1). Hết hạn thì phải có văn bản ủy quyền mới trước khi ký.',
  fields:[F('party', 'Bên', 'sel', {opts:['EVN', 'POWERCHINA', 'LILAMA'], ...L1}), F('person', 'Người được ủy quyền', 'text', {req:true, ...L1}), F('docNo', 'Số văn bản', 'text', L1), F('scope', 'Phạm vi', 'text', {w:2, ...L1}), F('to', 'Hiệu lực đến', 'date', L1), F('files', 'Tệp', 'file'), F('note', 'Ghi chú', 'area')],
  status:r => !r.to ? {label:'Không thời hạn', cls:''} : r.to < today() ? {label:'Đã hết hạn', cls:'red'} : {label:'Còn hiệu lực', cls:'ok'},
  alerts:r => r.to ? [{title:`Ủy quyền của ${r.party} (${r.person}) ${r.to < A.today() ? 'đã hết hạn – cần văn bản mới trước khi ký' : 'sắp hết hạn'}`, due:r.to, win:30, pages:['pc', 'evn'], ref:'Phụ lục 1'}] : [],
  seed:[{id:'poa-evn', party:'EVN', person:'Giám đốc / Phó giám đốc Ban QLDA Điện 2', docNo:'7643/UQ-EVN (18/12/2023)', scope:'Ký hợp đồng và sửa đổi'}, {id:'poa-pc', party:'POWERCHINA', person:'Wu Di', docNo:'', scope:'Đại diện ký cho POWERCHINA', to:'2026-09-27'}, {id:'poa-llm', party:'LILAMA', person:'Phạm Trung Thanh', docNo:'', scope:'Đại diện ký cho LILAMA', to:'2026-09-26'}]});
A.def('jvscope', {title:'Phân chia công việc trong liên danh', one:'hạng mục', short:'Phân chia công việc', route:'pc/lien-danh/phan-chia', chips:'side',
  fields:[F('item', 'Hạng mục / phạm vi', 'text', {req:true, w:2, ...L1}), F('side', 'Bên thực hiện', 'sel', {opts:['PC', 'LILAMA', 'Chung'], cls:{PC:'och', LILAMA:'teal'}, ...L1}), F('ref', 'Căn cứ', 'text', L1), F('value', 'Giá trị (nếu có)', 'text', L1), F('note', 'Ghi chú', 'area', L1)],
  sort:(a, b) => (a.id || '').localeCompare(b.id || ''),
  seed:[{id:'jv-1', item:'Thiết kế, mua sắm phần đảo nguồn (tuabin khí, tuabin hơi, lò thu hồi nhiệt, máy phát) và một phần hạng mục phụ trợ; chạy thử', side:'PC', ref:'Phụ lục 14', value:'74,35%'}, {id:'jv-2', item:'Thiết kế, mua sắm một phần hạng mục phụ trợ; xây dựng và lắp đặt', side:'LILAMA', ref:'Phụ lục 14; Phụ lục 8', value:'25,65% – 18.578.962,71 USD + 5.375.896.148.700 VND (chưa thuế)'}, {id:'jv-3', item:'Trách nhiệm liên đới với CĐT; một thành viên vi phạm thì bảo lãnh của tất cả thành viên có thể bị tịch thu', side:'Chung', ref:'PCC 4.2, 4.24'}]});
A.CUSTOM.jv = el => {
  const ap = (A.data.plan && A.data.plan.appx) || [], g = c => ap.find(a => a.code === c) || {key:[]};
  el.innerHTML = `<div class="grid"><section class="panel c6"><header><h2>Phụ lục 14 – Thỏa thuận liên danh</h2></header><ul>${g('PL14').key.map(k => `<li>${esc(k)}</li>`).join('')}</ul>${g('PL14').watch ? `<div class="alert"><div><b>Cảnh báo:</b> ${esc(g('PL14').watch)}</div></div>` : ''}</section>
    <section class="panel c6"><header><h2>Giá trị & ủy quyền</h2></header><ul>${g('PL8').key.map(k => `<li>${esc(k)}</li>`).join('')}</ul>${g('PL1').watch ? `<div class="alert soon"><div><b>Ủy quyền:</b> ${esc(g('PL1').watch)}</div><a class="btn sm x" href="#pc/lien-danh/uy-quyen">Mở</a></div>` : ''}</section></div><div data-r style="margin-top:12px"></div>`;
  return A.reg($('[data-r]', el), 'jvscope');
};
A.def('pcnego', {title:'Việc đã thương thảo / thống nhất với PC', one:'nội dung thống nhất', short:'Thương thảo với PC', route:'pc/thuong-thao', chips:'state',
  intro:'Mỗi nội dung đã thống nhất với PC là một dòng, kèm biên bản / văn bản. Tải biên bản lên ở ô “Tệp”.',
  fields:[F('title', 'Nội dung đã thống nhất', 'area', {req:true, ...L1}), F('doc', 'Biên bản / văn bản', 'text', L1), F('date', 'Ngày', 'date', L1), F('side', 'Bên thực hiện', 'sel', {opts:['PC', 'LILAMA', 'Hai bên'], ...L1}), F('due', 'Hạn thực hiện', 'date', L1), F('state', 'Tình trạng', 'sel', {opts:['Chưa thực hiện', 'Đang thực hiện', 'Đã xong'], cls:{'Đã xong':'ok', 'Đang thực hiện':'och'}, ...L1}), F('files', 'Tệp', 'file', L1), F('note', 'Ghi chú', 'area')],
  alerts:r => r.due && r.state !== 'Đã xong' ? [{title:`Thống nhất với PC: ${(r.title || '').slice(0, 90)}${r.side ? ' (' + r.side + ' làm)' : ''}`, due:r.due}] : []});
A.def('pchand', {title:'Giao nhận giữa PC và LILAMA', one:'điểm giao nhận', short:'Giao nhận PC', route:'pc/giao-nhan', chips:'kind',
  intro:'Phần việc LILAMA phụ thuộc PC (bản vẽ thiết kế để thi công, thiết bị đảo nguồn để lắp đặt…). Ghi nhận mọi lần giao trễ kèm văn bản để bảo vệ LILAMA khi CĐT hỏi trách nhiệm chậm tiến độ.',
  fields:[F('item', 'Điểm giao nhận', 'text', {req:true, w:2, ...L1}), F('kind', 'Loại', 'sel', {opts:['Bản vẽ thiết kế', 'Thiết bị', 'Vật tư', 'Thông tin / tài liệu', 'Mặt bằng'], ...L1}), F('dir', 'Chiều', 'sel', {opts:['PC giao LILAMA', 'LILAMA giao PC'], ...L1}), F('area', 'Hạng mục', 'text'), F('due', 'Ngày phải giao', 'date', L1), F('actual', 'Ngày giao thực tế', 'date', L1), F('doc', 'Văn bản ghi nhận', 'text'), F('impact', 'Ảnh hưởng đến phần LILAMA', 'area'), F('files', 'Tệp', 'file'), F('note', 'Ghi chú', 'area')],
  extra:[{l:'Trễ', v:r => { const d = r.due ? A.diff(r.due, r.actual || A.today()) : null; return d > 0 ? `<span class="tag red">${d} ngày${r.actual ? '' : ' (đang trễ)'}</span>` : r.actual ? '<span class="tag ok">Đúng hạn</span>' : '<span class="mut">—</span>'; }}],
  sort:(a, b) => (!!a.actual - !!b.actual) || (a.due || '9').localeCompare(b.due || '9'),
  alerts:r => !r.actual && r.due ? [{title:`${r.dir || 'Giao nhận'}: ${r.item}`, due:r.due}] : []});
A.def('jvsec', {title:'Bảo lãnh của liên danh (LILAMA và PC)', one:'bảo lãnh', short:'Bảo lãnh liên danh', route:'pc/bao-lanh/bao-lanh', chips:'member',
  intro:'Mỗi thành viên phát hành phần bảo lãnh theo tỷ lệ của mình. Bảo lãnh của PC hết hạn cũng là rủi ro cho LILAMA vì trách nhiệm liên đới (PCC 4.2, 4.24). Còn 28 ngày phải quyết định gia hạn; nộp bản gia hạn chậm nhất 14 ngày trước hết hạn (bảo hành: 21 ngày).',
  fields:[F('member', 'Thành viên', 'sel', {opts:['LILAMA', 'PC'], cls:{PC:'och', LILAMA:'teal'}, ...L1}), F('type', 'Loại bảo lãnh', 'sel', {opts:['Bảo lãnh thực hiện hợp đồng', 'Bảo lãnh tạm ứng', 'Bảo lãnh tạm ứng bổ sung tuabin khí', 'Bảo lãnh bảo hành', 'Bảo lãnh tiền giữ lại', 'Khác'], ...L1}), F('no', 'Số bảo lãnh', 'text', L1), F('bank', 'Ngân hàng', 'text', L1), F('amount', 'Giá trị', 'money', L1), F('cur', 'Tiền tệ', 'sel', {opts:CUR, ...L1}), F('issue', 'Ngày phát hành', 'date'), F('expiry', 'Ngày hết hạn', 'date', L1), F('status', 'Tình trạng', 'sel', {opts:['Còn hiệu lực', 'Chưa phát hành', 'Đã gia hạn', 'Đã giải tỏa'], cls:{'Còn hiệu lực':'ok', 'Chưa phát hành':'och'}, ...L1}), F('files', 'Tệp', 'file'), F('note', 'Ghi chú', 'area')],
  sort:(a, b) => (a.expiry || '9').localeCompare(b.expiry || '9'),
  alerts:r => { if(!r.expiry || r.status === 'Đã giải tỏa') return []; const lead = /bảo hành/i.test(r.type || '') ? 21 : 14; return [{title:`Quyết định gia hạn ${r.type} của ${r.member} (còn 28 ngày)`, due:A.addDays(r.expiry, -28), ref:'PCC 4.2 / PL7', pages:['pc', 'evn']}, {title:`Hạn nộp bản gia hạn ${r.type} của ${r.member} (trước hết hạn ${lead} ngày)`, due:A.addDays(r.expiry, -lead), ref:'PCC 4.2 / 4.24', pages:['pc', 'evn']}]; }});

/* ============================== NTP ============================== */
const ntpContracts = () => A.list('contracts').filter(c => A.contractSide(c) === 'ntp' && (c.no || c.name) && !/^tổng cộng/i.test(c.no || ''));
const PSTEPS = [['submitDate', 'NTP nộp đủ hồ sơ'], ['sCheck', 'Phòng HĐ kiểm tra xong'], ['sSign', 'Lãnh đạo Ban ký'], ['sTct', 'Chuyển TCT / kế toán Ban'], ['paidDate', 'Đã trả tiền']];
const NTP_PDOCS = ['Đề nghị thanh toán', 'Biên bản nghiệm thu khối lượng', 'Bảng tính giá trị', 'Hóa đơn GTGT', 'Bảo lãnh tạm ứng / thực hiện (nếu có)', 'Xác nhận hóa đơn (NTP ngoài LILAMA)'];
const payStep = p => { if(p.status === 'Đã thanh toán' || p.paidDate) return 4; for(let i = 3; i >= 0; i--) if(p[PSTEPS[i][0]]) return i; return -1; };
A.payStep = payStep;
const paidOf = p => p.status === 'Đã thanh toán' || !!p.paidDate;
A.ntpDebt = () => ntpContracts().map(c => { const P = c.payments || []; const val = A.contractValue(c.value); const paid = sum(P.filter(paidOf), p => A.moneyOf(p.amount)); const wait = sum(P.filter(p => !paidOf(p) && p.submitDate), p => A.moneyOf(p.amount)); return {c, val, paid, wait, left:val ? val - paid : 0, cur:A.curOf(c.value)}; });
A.CUSTOM.ntppay = el => {
  let f = A.ls.get('np.f', 'open');
  el.innerHTML = `<div class="vhead"><div><h2>Thanh toán nhà thầu phụ</h2><p>Mọi đợt thanh toán trong các hợp đồng nhà thầu phụ. Mỗi đợt đi qua các bước: NTP nộp đủ hồ sơ → phòng Hợp đồng kiểm tra (phối hợp phòng kỹ thuật xác nhận khối lượng) → lãnh đạo Ban ký → chuyển Tổng công ty (gói Ban ký: chuyển kế toán Ban) → trả tiền. Hạn trả tính từ ngày NTP nộp đủ hồ sơ theo số ngày trong hợp đồng.</p></div><span class="sp"></span><div class="chips" data-f></div><button class="btn" data-xl>Tải Excel</button></div>
    <section class="panel"><div class="tbox" style="max-height:62vh"><table class="stack" data-t></table></div></section>
    <section class="panel" style="margin-top:12px"><header><h2>Bảng công nợ nhà thầu phụ</h2></header><div class="tbox"><table class="stack" data-d></table></div><p class="note">Giá trị hợp đồng lấy giá đã gồm VAT nếu ô “Giá trị” của hợp đồng có ghi, nếu không thì lấy số đầu tiên. Hợp đồng theo đơn giá (VD: đồng/vị trí/tháng) không tính được tổng nên để trống. Đợt thanh toán phải có ô “Giá trị” để được cộng.</p></section>`;
  const rows = () => { const out = []; ntpContracts().forEach(c => (c.payments || []).forEach((p, i) => out.push({c, p, i, step:payStep(p), due:p.submitDate && !paidOf(p) ? A.addDays(p.submitDate, +(c.payDays || 42)) : null}))); return out; };
  const paint = () => {
    const R = rows(); const F = {open:R.filter(r => r.step >= 0 && r.step < 4), plan:R.filter(r => r.step < 0), paid:R.filter(r => r.step === 4), all:R};
    $('[data-f]', el).innerHTML = [['open', 'Đang xử lý'], ['plan', 'Chưa nộp'], ['paid', 'Đã trả'], ['all', 'Tất cả']].map(x => `<button class="chip ${f === x[0] ? 'on' : ''}" data-c="${x[0]}">${x[1]} (${F[x[0]].length})</button>`).join('');
    const t = A.today();
    $('[data-t]', el).innerHTML = `<thead><tr><th>Hợp đồng</th><th>Đợt</th><th>Giá trị</th><th>Các bước</th><th>Đang ở bước</th><th>Hạn trả</th><th></th></tr></thead><tbody>${F[f].sort((a, b) => (a.due || a.p.plan || '9').localeCompare(b.due || b.p.plan || '9')).map(r => { const cur = r.step >= 0 ? r.p[PSTEPS[r.step][0]] : null; const days = cur && r.step < 4 ? A.diff(cur, t) : null;
      return `<tr><td data-l="Hợp đồng"><b>${esc(r.c.no || r.c.name)}</b><br><small>${esc((r.c.party || '').slice(0, 60))}</small></td><td data-l="Đợt">${esc(r.p.name || '')}${r.p.plan && r.step < 0 ? `<br><small>Dự kiến nộp ${A.fmt(r.p.plan)}</small>` : ''}</td><td data-l="Giá trị" class="num">${esc(r.p.amount || '—')}</td>
      <td data-l="Các bước"><div class="steps">${PSTEPS.map((s, j) => `<span class="${j <= r.step ? 'd' : ''}" title="${esc(s[1])}${r.p[s[0]] ? ': ' + A.fmt(r.p[s[0]]) : ''}">${j + 1}</span>`).join('')}</div></td>
      <td data-l="Đang ở bước">${r.step >= 0 ? `${esc(PSTEPS[r.step][1])}<br><small>${A.fmt(cur)}${days !== null ? ` · <b class="${days > +(A.cfg.stepDays || 5) ? 'red' : ''}">${days} ngày</b>` : ''}</small>` : '<span class="mut">Chưa nộp</span>'}</td>
      <td data-l="Hạn trả">${r.due ? `<b class="${r.due < t ? 'red' : A.diff(t, r.due) <= 7 ? 'och' : ''}">${A.fmt(r.due)}</b><br><small>${esc(A.rel(r.due))}</small>` : r.p.paidDate ? `<small>Đã trả ${A.fmt(r.p.paidDate)}</small>` : '<span class="mut">—</span>'}</td>
      <td><button class="btn sm" data-u="${esc(r.c.id)}|${r.i}">Cập nhật</button></td></tr>`; }).join('') || '<tr><td colspan="7"><div class="empty">Không có đợt nào. Thêm đợt thanh toán trong “Sổ hợp đồng”.</div></td></tr>'}</tbody>`;
    const D = A.ntpDebt();
    $('[data-d]', el).innerHTML = `<thead><tr><th>Hợp đồng</th><th>Nhà thầu</th><th>Bên ký</th><th>Giá trị HĐ</th><th>Đã trả</th><th>Đang chờ trả</th><th>Còn lại</th></tr></thead><tbody>${D.map(x => `<tr><td data-l="Hợp đồng"><b>${esc(x.c.no || x.c.name)}</b></td><td data-l="Nhà thầu"><small>${esc((x.c.party || '').slice(0, 60))}</small></td><td data-l="Bên ký"><small>${esc(A.signerOf(x.c))}</small></td><td data-l="Giá trị HĐ" class="num">${x.val ? A.num(x.val) : '—'}</td><td data-l="Đã trả" class="num">${A.num(x.paid)}</td><td data-l="Đang chờ trả" class="num">${x.wait ? `<b>${A.num(x.wait)}</b>` : '0'}</td><td data-l="Còn lại" class="num">${x.val ? A.num(x.left) : '—'}</td></tr>`).join('')}
      <tr class="sum"><td colspan="3"><b>Tổng (VND)</b></td><td class="num"><b>${A.num(sum(D.filter(x => x.cur === 'VND'), x => x.val))}</b></td><td class="num"><b>${A.num(sum(D.filter(x => x.cur === 'VND'), x => x.paid))}</b></td><td class="num"><b>${A.num(sum(D.filter(x => x.cur === 'VND'), x => x.wait))}</b></td><td class="num"><b>${A.num(sum(D.filter(x => x.cur === 'VND'), x => x.left))}</b></td></tr></tbody>`;
    A.$$('[data-c]', el).forEach(b => b.onclick = () => { f = b.dataset.c; A.ls.set('np.f', f); paint(); });
  };
  el.addEventListener('click', e => { const u = e.target.closest('[data-u]'); if(u){ const [id, i] = u.dataset.u.split('|'); editPayStep(A.byId('contracts', id), +i); } });
  $('[data-xl]', el).onclick = async () => { try{ await A.script(A.xlsxSrc()); }catch(e){ return; } const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Hợp đồng', 'Nhà thầu', 'Đợt', 'Giá trị'].concat(PSTEPS.map(s => s[1])).concat(['Hạn trả', 'Trạng thái'])].concat(rows().map(r => [r.c.no, r.c.party, r.p.name, r.p.amount].concat(PSTEPS.map(s => r.p[s[0]] ? A.fmt(r.p[s[0]]) : '')).concat([r.due ? A.fmt(r.due) : '', r.p.status || ''])))), 'Thanh toán NTP');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Hợp đồng', 'Nhà thầu', 'Bên ký', 'Giá trị HĐ', 'Đã trả', 'Đang chờ trả', 'Còn lại']].concat(A.ntpDebt().map(x => [x.c.no, x.c.party, A.signerOf(x.c), x.val, x.paid, x.wait, x.left]))), 'Công nợ NTP');
    XLSX.writeFile(wb, `Thanh toan NTP ${A.today()}.xlsx`); };
  paint();
  return A.onChange(() => { if(A.idle()) paint(); });
};
function editPayStep(c, i){
  const p = (c.payments || [])[i]; if(!p) return;
  const m = A.modal({title:`Cập nhật đợt thanh toán – ${c.no || c.name}`, body:`<p><b>${esc(p.name || '')}</b> · ${esc(p.amount || '')}</p><div class="form">
    ${PSTEPS.map(s => `<label class="fl"><span>${esc(s[1])}</span><input class="f" type="date" name="${s[0]}" value="${esc(p[s[0]] || '')}"></label>`).join('')}
    <label class="fl w3"><span>Hồ sơ đã đủ</span><div class="cl">${NTP_PDOCS.map(o => `<label><input type="checkbox" value="${esc(o)}" ${(p.docsOk || []).includes(o) ? 'checked' : ''}> ${esc(o)}</label>`).join('')}</div></label>
    <label class="fl w3"><span>Ghi chú</span><textarea class="f" rows="2" name="stepNote">${esc(p.stepNote || '')}</textarea></label></div>`,
    foot:`<button class="btn" data-x>Hủy</button><button class="btn pri" data-ok>Lưu</button>`});
  $('[data-ok]', m.el).onclick = async () => {
    const f = A.formData(m.el); const np = {...p}; PSTEPS.forEach(s => { np[s[0]] = f[s[0]] || ''; }); np.stepNote = f.stepNote; np.docsOk = A.$$('.cl input:checked', m.el).map(x => x.value);
    np.status = np.paidDate ? 'Đã thanh toán' : np.submitDate ? 'Đã nộp hồ sơ' : (p.status === 'Đã thanh toán' ? 'Chưa nộp' : p.status || 'Chưa nộp');
    const P = (c.payments || []).slice(); P[i] = np;
    try{ await A.patch('contracts', c.id, {payments:P}); m.close(); A.toast('Đã cập nhật'); A.refresh(); }catch(e){}
  };
}
A.CUSTOM.ntpsec = el => {
  el.innerHTML = `<div class="vhead"><div><h2>Bảo lãnh của nhà thầu phụ</h2><p>Tổng hợp bảo lãnh thực hiện, tạm ứng, bảo hành của mọi hợp đồng nhà thầu phụ. Bấm “Mở hợp đồng” để sửa. Cảnh báo: chưa nộp khi đã quá hạn, còn 28 ngày đến hạn, hạn nộp bản gia hạn.</p></div></div>
    <section class="panel"><div class="tbox" style="max-height:70vh"><table class="stack" data-t></table></div></section>`;
  const paint = () => {
    const t = A.today(); const R = [];
    ntpContracts().forEach(c => (c.securities || []).forEach(s => R.push({c, s})));
    const due = s => { if(s.status === 'Chưa phát hành') return s.dueSubmit || null; const d = A.secDue(s); return d ? d.decide : null; };
    R.sort((a, b) => (due(a.s) || '9').localeCompare(due(b.s) || '9'));
    $('[data-t]', el).innerHTML = `<thead><tr><th>Hợp đồng</th><th>Loại</th><th>Số / ngân hàng</th><th>Giá trị</th><th>Hết hạn</th><th>Tình trạng</th><th>Nhắc</th><th></th></tr></thead><tbody>${R.map(({c, s}) => { const d = due(s); const exp = s.expiry && s.expiry < t;
      return `<tr><td data-l="Hợp đồng"><b>${esc(c.no || c.name)}</b><br><small>${esc((c.party || '').slice(0, 50))}</small></td><td data-l="Loại">${esc(s.type || '')}</td><td data-l="Số">${esc(s.no || '—')}<br><small>${esc(s.bank || '')}</small></td><td data-l="Giá trị" class="num">${esc(s.amount || '—')}</td><td data-l="Hết hạn">${s.expiry ? `<b class="${exp ? 'red' : ''}">${A.fmt(s.expiry)}</b>` : '—'}</td><td data-l="Tình trạng"><span class="tag ${s.status === 'Chưa phát hành' ? 'och' : exp ? 'red' : 'ok'}">${esc(s.status || '')}</span></td>
      <td data-l="Nhắc">${d ? `<b class="${d < t ? 'red' : A.diff(t, d) <= 14 ? 'och' : ''}">${A.fmt(d)}</b><br><small>${esc(A.rel(d))}</small>` : s.status === 'Chưa phát hành' ? '<small class="mut">Chưa có hạn nộp – ghi trong hợp đồng</small>' : '—'}${s.ref ? `<br><small class="mut">${esc(String(s.ref).slice(0, 120))}</small>` : ''}</td><td><button class="btn sm" data-o="${esc(c.id)}">Mở hợp đồng</button></td></tr>`; }).join('') || '<tr><td colspan="8"><div class="empty">Chưa có bảo lãnh nào.</div></td></tr>'}</tbody>`;
  };
  el.addEventListener('click', e => { const o = e.target.closest('[data-o]'); if(o){ A.nextCtx = {sel:o.dataset.o}; A.go('ntp/hop-dong'); } });
  paint();
  return A.onChange(() => { if(A.idle()) paint(); });
};
A.def('ntpclaims', {title:'Phát sinh, khiếu nại, bảo hiểm của nhà thầu phụ', one:'mục', short:'Phát sinh NTP', route:'ntp/phat-sinh', chips:'kind',
  intro:'Nhà thầu phụ đề nghị phát sinh, gia hạn, khiếu nại; mình phạt vi phạm; bảo hiểm mà nhà thầu phụ phải mua. <b>Nếu nhà thầu phụ chậm vì lỗi của CĐT</b> (chậm bàn giao mặt bằng, chậm duyệt bản vẽ…) phải mở ngay sự kiện khiếu nại với CĐT ở trang EVN – hạn thông báo 28 ngày vẫn đang chạy.',
  fields:[F('contract', 'Hợp đồng', 'contract', {side:'ntp', ...L1}), F('kind', 'Loại', 'sel', {opts:['Phát sinh', 'Gia hạn thời gian', 'Khiếu nại', 'Phạt vi phạm', 'Bảo hiểm của NTP'], ...L1}), F('title', 'Nội dung', 'text', {req:true, w:2, ...L1}), F('dRecv', 'Ngày nhận / xảy ra', 'date', L1), F('value', 'Giá trị', 'money', L1), F('days', 'Số ngày (gia hạn)', 'num'), F('dReply', 'Hạn trả lời', 'date'), F('expiry', 'Hết hạn (bảo hiểm)', 'date'),
    F('state', 'Tình trạng', 'sel', {opts:['Mới', 'Đang xem xét', 'Đã trả lời', 'Đã chấp thuận', 'Từ chối', 'Đóng'], cls:{'Đã chấp thuận':'ok', 'Từ chối':'red', 'Mới':'och'}, ...L1}), F('ownerFault', 'Do lỗi của CĐT', 'chk', {cl:'Nguyên nhân thuộc CĐT', list:true}), F('evnClaim', 'Đã mở khiếu nại với CĐT (số / ngày)', 'text'), F('files', 'Tệp', 'file'), F('note', 'Ghi chú', 'area')],
  alerts:r => { const out = [], c = A.byId('contracts', r.contract), cn = c ? (c.no || c.name) : '';
    if(r.dReply && /^(Mới|Đang xem xét)$/.test(r.state || 'Mới')) out.push({title:`Trả lời ${(r.kind || '').toLowerCase()} của NTP – ${cn}: ${r.title}`, due:r.dReply});
    if(r.ownerFault && !r.evnClaim && r.dRecv) out.push({title:`Mở khiếu nại với CĐT (thông báo 28 ngày) cho sự việc của NTP – ${cn}: ${r.title}`, due:A.addDays(r.dRecv, 28), ref:'GCC 20.2.1', pages:['ntp', 'evn']});
    if(r.kind === 'Bảo hiểm của NTP' && r.expiry) out.push({title:`Bảo hiểm của NTP hết hạn – ${cn}`, due:r.expiry, win:30});
    return out; }});
A.def('draftsets', {title:'Bộ hồ sơ soạn thảo & đàm phán hợp đồng', one:'bộ hồ sơ', short:'Bộ soạn thảo', route:'ntp/soan-thao/bo-ho-so', chips:'kind',
  intro:'Mỗi gói lưu trọn bộ theo thứ tự: thư mời chào giá → báo giá các nhà thầu → báo cáo kết quả lựa chọn → thư mời đàm phán → biên bản thương thảo → dự thảo hợp đồng → tờ trình → hợp đồng đã ký. Lưu cả mẫu hợp đồng chuẩn của Ban để dùng lại.',
  fields:[F('kind', 'Loại', 'sel', {opts:['Bộ hồ sơ gói', 'Mẫu chuẩn'], ...L1}), F('name', 'Gói / tên mẫu', 'text', {req:true, w:2, ...L1}), F('contract', 'Hợp đồng', 'contract', {side:'ntp', ...L1}), F('signer', 'Bên ký', 'sel', {opts:['Ban dự án ký (≤ 5 tỷ)', 'Tổng công ty ký', 'Ký theo ủy quyền riêng của TGĐ'], ...L1}),
    F('docs', 'Tài liệu đã đủ', 'checklist', {opts:['Thư mời chào giá', 'Báo giá các nhà thầu', 'Báo cáo kết quả lựa chọn nhà thầu', 'Thư mời đàm phán', 'Biên bản thương thảo', 'Dự thảo hợp đồng', 'Tờ trình', 'Hợp đồng đã ký'], list:true}), F('files', 'Tệp', 'file', L1), F('note', 'Ghi chú', 'area')]});
A.def('closeout', {title:'Nghiệm thu, quyết toán, thanh lý hợp đồng', one:'hợp đồng', short:'Thanh lý', route:'ntp/thanh-ly',
  intro:'Hợp đồng xong việc mà chưa thanh lý sẽ được nhắc (30 ngày sau nghiệm thu hoàn thành). Ghi cả ngày trả tiền giữ lại và giải tỏa bảo lãnh.',
  fields:[F('contract', 'Hợp đồng', 'contract', {side:'ntp', req:true, ...L1}), F('dAccept', 'Nghiệm thu hoàn thành', 'date', L1), F('dSettle', 'Quyết toán', 'date', L1), F('settleVal', 'Giá trị quyết toán', 'money'), F('dLiquid', 'Thanh lý hợp đồng', 'date', L1), F('dWarranty', 'Nhận bảo lãnh bảo hành', 'date'), F('dRetention', 'Trả tiền giữ lại', 'date', L1), F('dRelease', 'Giải tỏa bảo lãnh thực hiện', 'date'), F('files', 'Tệp', 'file'), F('note', 'Ghi chú', 'area')],
  status:r => r.dLiquid ? {label:'Đã thanh lý', cls:'ok'} : r.dSettle ? {label:'Đã quyết toán', cls:'och'} : r.dAccept ? {label:'Đã nghiệm thu', cls:'och'} : {label:'Đang thực hiện', cls:''},
  alerts:r => { const c = A.byId('contracts', r.contract), cn = c ? (c.no || c.name) : ''; const out = [];
    if(r.dAccept && !r.dLiquid) out.push({title:`Quyết toán & thanh lý hợp đồng ${cn}`, due:A.addDays(r.dAccept, 30)});
    if(r.dAccept && !r.dWarranty) out.push({title:`Nhận bảo lãnh bảo hành trước khi trả tiền giữ lại – ${cn}`, due:A.addDays(r.dAccept, 14)});
    return out; }});

/* thanh toán NTP: hồ sơ nằm một bước quá lâu */
A.extAlerts2 = win => { const out = [], t = A.today(), lim = +(A.cfg.stepDays || 5);
  ntpContracts().forEach(c => (c.payments || []).forEach(p => { const s = payStep(p); if(s < 1 || s > 3) return; const d = p[PSTEPS[s][0]]; if(!d) return; const due = A.addDays(d, lim); if(A.diff(t, due) > win) return;
    out.push({lvl:due < t ? 'over' : 'soon', title:`Hồ sơ thanh toán ${c.no || c.name} – ${p.name || ''}: nằm ở bước “${PSTEPS[s][1]}” từ ${A.fmt(d)}`, due, view:'ntp/thanh-toan', sub:'Thanh toán NTP', pages:['ntp']}); }));
  return out; };

/* ===== số liệu chính trên trang Thông báo & Tổng quan ===== */
const kpi = (v, l, cls = '') => `<div class="kpi ${cls}"><span class="v">${v}</span><span class="l">${esc(l)}</span></div>`;
const evnNums = () => { const F = A.list('ntpflow'); return {pk:F.filter(r => (+r.stage || 0) < 8).length, wait:F.filter(r => [2, 5].includes(+r.stage)).length, port:A.list('imports').filter(r => /tới cảng|thủ tục/.test(r.state || '')).length, claims:A.list('claims').filter(c => !c.closed).length, epc:A.list('epcpay').filter(r => r.dComplete && !r.dPaid).length}; };
const pcNums = () => ({late:A.list('pchand').filter(r => !r.actual && r.due && r.due < A.today()).length, nego:A.list('pcnego').filter(r => r.state !== 'Đã xong').length, sec:A.list('jvsec').filter(r => r.expiry && r.status !== 'Đã giải tỏa' && A.diff(A.today(), r.expiry) <= 30).length});
const ntpNums = () => { const D = A.ntpDebt(); const P = []; ntpContracts().forEach(c => (c.payments || []).forEach(p => P.push(p))); return {wait:P.filter(p => !paidOf(p) && p.submitDate).length, left:sum(D.filter(x => x.cur === 'VND'), x => x.left), waitAmt:sum(D.filter(x => x.cur === 'VND'), x => x.wait), sec:(A.lastAlerts || []).filter(a => a.sub === 'Bảo lãnh' && A.pagesOf(a).includes('ntp')).length, n:ntpContracts().length}; };
A.KPI.evn = () => { const n = evnNums(); return kpi(n.pk, 'Gói NTP chưa vào thi công') + kpi(n.wait, 'Gói đang chờ CĐT duyệt', n.wait ? 'och' : '') + kpi(n.port, 'Lô hàng đang ở cảng', n.port ? 'och' : '') + kpi(n.epc, 'Đợt EPC chờ CĐT trả') + kpi(n.claims, 'Khiếu nại / EOT đang mở'); };
A.KPI.pc = () => { const n = pcNums(); return kpi(n.late, 'Điểm giao nhận PC đang trễ', n.late ? 'red' : '') + kpi(n.nego, 'Việc thống nhất chưa xong') + kpi(n.sec, 'Bảo lãnh hết hạn trong 30 ngày', n.sec ? 'och' : ''); };
A.KPI.ntp = () => { const n = ntpNums(); return kpi(n.n, 'Hợp đồng NTP') + kpi(n.wait, 'Đợt thanh toán đang chờ trả', n.wait ? 'och' : '') + kpi(A.num(n.waitAmt), 'Đang chờ trả (VND)') + kpi(A.num(n.left), 'Còn phải trả theo HĐ (VND)'); };
A.SUMMARY.evn = () => { const n = evnNums(); return [`${n.pk} gói nhà thầu phụ chưa vào thi công, ${n.wait} gói đang chờ CĐT duyệt`, `${n.port} lô hàng đang ở cảng · ${n.epc} đợt EPC chờ CĐT trả`, `${n.claims} khiếu nại / EOT đang mở`]; };
A.SUMMARY.pc = () => { const n = pcNums(); return [`${n.late} điểm giao nhận PC đang trễ`, `${n.nego} việc thống nhất với PC chưa xong`, `${n.sec} bảo lãnh liên danh hết hạn trong 30 ngày`]; };
A.SUMMARY.ntp = () => { const n = ntpNums(); return [`${n.n} hợp đồng · ${n.wait} đợt thanh toán đang chờ trả`, `Đang chờ trả: ${A.num(n.waitAmt)} VND`, `Còn phải trả theo HĐ: ${A.num(n.left)} VND`]; };

/* ===== nội dung riêng của báo cáo từng trang ===== */
A.REPORTS.evn = days => { const t = A.today(), until = A.addDays(t, days);
  const F = A.list('ntpflow').slice().sort((a, b) => (+a.stage || 0) - (+b.stage || 0));
  const H = A.list('hsnl').map(h => ({h, s:A.hsnlState(h)})).filter(x => ['wait', 'resub'].includes(x.s.k));
  const M = ((A.data.contract && A.data.contract.milestones) || []).filter(m => { const d = m.end || m.start; return d >= t && d <= A.addDays(t, Math.max(days, 30)); });
  return [
    {h:'Mua sắm & nhà thầu phụ theo gói', cols:['Gói', 'Đang ở bước', 'Số nhà thầu', 'Hạn hồ sơ năng lực', 'Hạn ký HĐ'], rows:F.map(r => [r.name, `${(+r.stage || 0) + 1}. ${STAGES[+r.stage || 0]}`, String((r.bidders || []).length), r.dHsnl ? A.fmt(r.dHsnl) : '', r.dSign ? A.fmt(r.dSign) : ''])},
    {h:'Hồ sơ năng lực đang chờ CĐT / phải trình lại', cols:['Nhà thầu', 'Phạm vi', 'Tình trạng', 'Hạn'], rows:H.map(x => [x.h.ntp, x.h.scope || '', x.s.label, x.s.due ? A.fmt(x.s.due) : ''])},
    {h:'Hàng nhập khẩu đang xử lý', cols:['Lô', 'Hàng', 'Đứng tên', 'Tình trạng', 'Tới cảng'], rows:A.list('imports').filter(r => r.state !== 'Hoàn tất').map(r => [r.ref, r.goods || '', r.importer || '', r.state || '', A.fmt(r.dArrive || r.dEta)])},
    {h:'Thanh toán EPC chưa hoàn tất', cols:['Đợt', 'Loại', 'USD', 'VND', 'Bước', 'Hạn CĐT trả'], rows:A.list('epcpay').filter(r => !r.dPaid).map(r => [r.no, r.kind || '', r.usd ? A.num(r.usd) : '', r.vnd ? A.num(r.vnd) : '', epcStep(r).label, r.dComplete ? A.fmt(A.addDays(r.dComplete, 42)) : ''])},
    {h:'Khiếu nại / EOT đang mở', cols:['Sự kiện', 'Ngày biết', 'Đã thông báo', 'Hồ sơ đầy đủ'], rows:A.list('claims').filter(c => !c.closed).map(c => [c.title || '', A.fmt(c.aware), c.noticeDate ? A.fmt(c.noticeDate) : 'Chưa', c.fullDate ? A.fmt(c.fullDate) : 'Chưa'])},
    {h:`Mốc Phụ lục 3 trong ${Math.max(days, 30)} ngày tới`, cols:['Mốc', 'Nội dung', 'Ngày'], rows:M.map(m => [m.code, m.name, A.fmt(m.end || m.start)])}]; };
A.REPORTS.pc = days => [
  {h:'Giao nhận PC ↔ LILAMA chưa hoàn tất', cols:['Điểm giao nhận', 'Chiều', 'Ngày phải giao', 'Trễ (ngày)'], rows:A.list('pchand').filter(r => !r.actual).sort((a, b) => (a.due || '9').localeCompare(b.due || '9')).map(r => [r.item, r.dir || '', A.fmt(r.due), r.due && r.due < A.today() ? String(A.diff(r.due, A.today())) : ''])},
  {h:'Việc đã thống nhất với PC chưa xong', cols:['Nội dung', 'Bên làm', 'Hạn', 'Tình trạng'], rows:A.list('pcnego').filter(r => r.state !== 'Đã xong').map(r => [r.title, r.side || '', A.fmt(r.due), r.state || ''])},
  {h:'Bảo lãnh liên danh', cols:['Thành viên', 'Loại', 'Số', 'Hết hạn', 'Tình trạng'], rows:A.list('jvsec').map(r => [r.member || '', r.type || '', r.no || '', A.fmt(r.expiry), r.status || ''])},
  {h:'Việc sau họp tuần với PC chưa xong', cols:['Ngày họp', 'Việc', 'Ai làm', 'Hạn'], rows:A.list('meetings').filter(r => r.party === 'PC').flatMap(r => (r.actions || []).filter(x => !x.done).map(x => [A.fmt(r.date), x.t || '', x.who || '', A.fmt(x.due)]))}];
A.REPORTS.ntp = days => { const t = A.today(), until = A.addDays(t, days); const P = [];
  ntpContracts().forEach(c => (c.payments || []).forEach(p => { if(paidOf(p)) return; const due = p.submitDate ? A.addDays(p.submitDate, +(c.payDays || 42)) : p.plan; if(due && due <= until) P.push([c.no || c.name, p.name || '', p.amount || '', A.fmt(due), p.submitDate ? 'Hạn trả' : 'Dự kiến nộp']); }));
  return [
    {h:'Bảng công nợ nhà thầu phụ', cols:['Hợp đồng', 'Nhà thầu', 'Giá trị HĐ', 'Đã trả', 'Đang chờ trả', 'Còn lại'], rows:A.ntpDebt().map(x => [x.c.no || x.c.name, (x.c.party || '').slice(0, 60), x.val ? A.num(x.val) : '', A.num(x.paid), A.num(x.wait), x.val ? A.num(x.left) : ''])},
    {h:`Thanh toán đến hạn trong ${days === 1 ? 'hôm nay' : days + ' ngày'}`, cols:['Hợp đồng', 'Đợt', 'Giá trị', 'Ngày', 'Loại'], rows:P},
    {h:'Phát sinh / khiếu nại của NTP đang mở', cols:['Hợp đồng', 'Loại', 'Nội dung', 'Tình trạng'], rows:A.list('ntpclaims').filter(r => !/Đóng|Đã chấp thuận|Từ chối/.test(r.state || '')).map(r => { const c = A.byId('contracts', r.contract); return [c ? c.no : '', r.kind || '', r.title || '', r.state || '']; })}]; };

/* thêm cài đặt: ngày nằm cảng, ngày một bước thanh toán */
const gear = () => { const g = document.getElementById('gear'); if(!g) return setTimeout(gear, 300);
  g.addEventListener('click', () => setTimeout(() => { const form = document.querySelector('.modal .form'); if(!form || form.querySelector('[name=portDays]')) return;
    form.insertAdjacentHTML('beforeend', `<label class="fl"><span>Số ngày lô hàng được nằm cảng</span><input class="f" type="number" min="1" name="portDays" value="${esc(A.cfg.portDays || 5)}"><small>Quá số ngày này chưa thông quan thì báo trễ</small></label><label class="fl"><span>Số ngày tối đa hồ sơ thanh toán NTP nằm ở một bước</span><input class="f" type="number" min="1" name="stepDays" value="${esc(A.cfg.stepDays || 5)}"></label>`); }, 0)); };
gear();
A.boot();
}
