{
const A = App, esc = A.esc;
const RESULTS = ['Chờ CĐT phản hồi', 'Đã chấp thuận', 'Chấp thuận có ý kiến', 'Trả lại để sửa', 'Từ chối'];
let f = 'all', q = '';
function editH(h = {}){
  const P = A.data.plan, kind = h.kind || 'cons';
  const docsHtml = k => P.hsnlDocs[k].map((d, i) => `<label class="row" style="gap:6px;font-size:13.5px"><input type="checkbox" name="doc${i}" ${(h.docs || []).includes(i) ? 'checked' : ''}>${esc(d)}</label>`).join('');
  const m = A.modal({title:h.id ? 'Sửa hồ sơ năng lực' : 'Thêm hồ sơ năng lực (HSNL) nhà thầu phụ', wide:true, body:`<div class="form">
    <label class="fl w2"><span>Nhà thầu phụ / nhà cung cấp</span><input class="f" name="ntp" value="${esc(h.ntp || '')}"></label>
    <label class="fl"><span>Loại</span><select class="f" name="kind"><option value="cons">Xây lắp</option><option value="equip" ${kind === 'equip' ? 'selected' : ''}>Thiết bị / vật tư</option></select></label>
    <label class="fl w2"><span>Hạng mục công việc</span><input class="f" name="scope" value="${esc(h.scope || '')}" placeholder="VD: Cọc khoan nhồi khối chính"></label>
    <label class="fl"><span>Quan hệ với PL5</span><select class="f" name="pl5">${['Có trong PL5A','Bổ sung mới (ngoài PL5)','Thay thế NTP trong PL5'].map(o => `<option ${h.pl5 === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
    <label class="fl"><span>Số tờ bìa / transmittal</span><input class="f" name="coverNo" value="${esc(h.coverNo || '')}"></label>
    <label class="fl"><span>Số công văn trình</span><input class="f" name="letterNo" value="${esc(h.letterNo || '')}"></label>
    <label class="fl"><span>Lần trình</span><input class="f" type="number" min="1" name="round" value="${esc(h.round || 1)}"></label>
    <label class="fl"><span>Ngày trình CĐT</span><input class="f" type="date" name="sentDate" value="${esc(h.sentDate || '')}"></label>
    <label class="fl"><span>Ngày bắt đầu phần việc</span><input class="f" type="date" name="workStart" value="${esc(h.workStart || '')}"><small>PCC 4.4: trình ≥ 4 tháng trước</small></label>
    <label class="fl"><span>Kết quả CĐT</span><select class="f" name="result">${RESULTS.map(o => `<option ${(h.result || RESULTS[0]) === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
    <label class="fl"><span>Ngày nhận phản hồi</span><input class="f" type="date" name="replyDate" value="${esc(h.replyDate || '')}"></label>
    <label class="fl"><span>Số văn bản CĐT</span><input class="f" name="replyRef" value="${esc(h.replyRef || '')}"></label>
    <label class="fl w3"><span>CĐT báo lại / yêu cầu bổ sung</span><textarea class="f" name="ownerComments">${esc(h.ownerComments || '')}</textarea></label>
    <label class="fl w3"><span>Việc tiếp theo / ghi chú</span><input class="f" name="nextAction" value="${esc(h.nextAction || '')}"></label></div>
    <h3 style="margin-top:12px">Thành phần hồ sơ đã có (PCC 4.4)</h3><div id="docs" class="form" style="grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:4px 12px">${docsHtml(kind)}</div>`,
    foot:`${h.id ? '<button class="btn danger" data-del>Xóa</button>' : ''}<span style="flex:1"></span><button class="btn" data-x>Hủy</button><button class="btn pri" data-ok>Lưu</button>`});
  A.$('[name=kind]', m.el).onchange = e => { A.$('#docs', m.el).innerHTML = docsHtml(e.target.value); };
  A.$('[data-ok]', m.el).onclick = async () => {
    const v = A.formData(m.el); if(!v.ntp) return A.toast('Nhập tên nhà thầu phụ');
    const docs = []; Object.keys(v).forEach(k => { if(/^doc\d+$/.test(k)){ if(v[k]) docs.push(+k.slice(3)); delete v[k]; } });
    v.round = +v.round || 1;
    try{ await A.save('hsnl', h.id || null, {...A.strip(h), ...v, docs}); m.close(); A.toast('Đã lưu HSNL'); }catch(e){}
  };
  const d = A.$('[data-del]', m.el); if(d) d.onclick = async () => { if(await A.confirm('Xóa hồ sơ này?')){ await A.del('hsnl', h.id); m.close(); } };
}
async function cover(h){
  const sample = await claude.use('sample').catch(() => null); if(!sample) return A.toast('Tính năng AI chưa khả dụng.');
  const P = A.data.plan, list = (h.docs || []).map(i => P.hsnlDocs[h.kind || 'cons'][i]);
  const m = A.modal({title:'Dự thảo tờ bìa trình HSNL (tiếng Anh)', wide:true, body:`<div class="ans" id="out">Đang soạn…</div>`, foot:`<button class="btn" id="cp">Sao chép</button><button class="btn pri" data-x>Đóng</button>`});
  const out = A.$('#out', m.el);
  const prompt = `Draft a short formal transmittal/cover letter in English from the EPC Contractor (POWERCHINA–LILAMA Consortium) to the Owner (Vietnam Electricity represented by EVNPMB2) under EPC Contract No. 10/2026/QT2-EVNPMB2-PC-LILAMA, Quang Trach II LNG Thermal Power Plant.
Subject: Submission of qualification documents of the proposed ${h.kind === 'equip' ? 'equipment supplier/manufacturer' : 'construction/erection subcontractor'} "${h.ntp}" for "${h.scope || '[scope]'}" for the Owner's approval in accordance with PCC Sub-Clause 4.4 [Subcontractors]. Relationship to Appendix 5: ${h.pl5 || 'listed in Appendix 5A'}. Submission round: ${h.round || 1}. Transmittal No.: ${h.coverNo || '[No.]'}.
Stamp line "FOR APPROVAL". Request review and approval within 21 days of receipt (PCC 5.10.2). Enclosure list (number each item): ${list.length ? list.join('; ') : '[list of documents]'}.
${h.ownerComments ? 'This is a resubmission addressing the Owner comments: ' + h.ownerComments : ''}
Keep under 250 words, placeholders in [brackets], no commentary outside the letter.`;
  try{ const r = await sample(prompt, {onText:({text}) => { out.textContent = text; }}); out.textContent = r.text; }catch(e){ out.textContent = 'Không soạn được: ' + (e.message || e.code); }
  A.$('#cp', m.el).onclick = () => navigator.clipboard.writeText(out.textContent).then(() => A.toast('Đã sao chép'), () => A.toast('Không sao chép được'));
}
A.register('hsnl', {render(el){
  el.innerHTML = `<div class="vhead"><div><h1>Theo dõi hồ sơ năng lực nhà thầu phụ</h1><p>Mỗi lần trình là một dòng: ngày trình, số tờ bìa, hạn ${A.reviewDays()} ngày CĐT phản hồi, CĐT báo lại gì và việc tiếp theo. Quá hạn sẽ tự hiện cảnh báo.</p></div><span class="sp"></span><button class="btn pri" id="add">+ Thêm HSNL</button></div>
  <div class="grid"><section class="panel c12"><div id="k" class="kpis"></div></section>
  <section class="panel c9" style="grid-column:span 9"><div class="row"><div class="chips" id="fc"></div><span style="flex:1"></span><input class="f" id="q" placeholder="Tìm NTP, hạng mục, số tờ bìa…" style="width:240px"></div><div class="tbox" style="max-height:640px"><table class="stack" id="t"></table></div></section>
  <section class="panel c3" style="grid-column:span 3"><header><h2>Quy định cần nhớ</h2></header>
   <ul style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:6px;font-size:13.5px">
    <li>Trình tại KOM (nếu được) hoặc <b>chậm nhất 4 tháng</b> trước khi bắt đầu phần việc – PCC 4.4.</li>
    <li>Thương thảo đã chốt: trình <b>danh sách ứng viên kèm hồ sơ trước khi mua sắm</b>, chỉ chọn trong danh sách CĐT đã chấp thuận – biên bản NEG-Co-190126 #6.</li>
    <li>NTP ngoài PL5 hoặc thay thế: phải được CĐT chấp thuận; thời gian CĐT xem xét <b>không là căn cứ EOT</b>, không được ngừng việc chờ duyệt – PCC 4.4.</li>
    <li>NTP đặc biệt (GT, ST, HRSG, DCS, máy phát, MBA tăng áp, chạy thử) <b>không được thay</b>.</li>
    <li>CĐT phản hồi trong <b>21 ngày</b>; hồ sơ trả lại phải nộp lại trong 21 ngày – PCC 5.10.2.</li>
    <li>Tổng giao thầu phụ ≤ 60% – PCC 4.4. Đổi xuất xứ/giá phải kèm đề xuất điều chỉnh giá.</li>
    <li>NTP trong nước: xác nhận ngân hàng nợ nhóm 1 + CIC tại thời điểm nộp.</li></ul>
   <p class="note">Mẫu báo cáo đánh giá của Nhà thầu chốt tại KOM. “10 năm” tính từ thời điểm mở thầu (ITB 31.1).</p></section></div>`;
  A.$('#add', el).onclick = () => editH();
  A.$('#q', el).oninput = e => { q = e.target.value.toLowerCase(); paint(); };
  const paint = () => {
    const H = A.list('hsnl').map(h => ({h, s:A.hsnlState(h)})); const today = A.today();
    const n = k => H.filter(x => k === 'over' ? (x.s.due && x.s.due < today && (x.s.k === 'wait' || x.s.k === 'resub')) : x.s.k === k).length;
    A.$('#k', el).innerHTML = [['', H.length, 'hồ sơ đã ghi'], ['teal', n('wait'), 'đang chờ CĐT'], ['red', n('over'), 'quá hạn (CĐT hoặc nộp lại)'], ['och', n('resub'), 'phải sửa & nộp lại'], ['teal', n('ok'), 'đã chấp thuận'], ['red', n('rej'), 'bị từ chối']].map(k => `<div class="kpi ${k[0]}"><span class="v">${k[1]}</span><span class="l">${k[2]}</span></div>`).join('');
    A.$('#fc', el).innerHTML = [['all','Tất cả'],['wait','Chờ CĐT'],['over','Quá hạn'],['resub','Nộp lại'],['ok','Đã duyệt'],['draft','Chưa trình']].map(c => `<button class="chip ${f === c[0] ? 'on' : ''}" data-f="${c[0]}">${c[1]}</button>`).join('');
    A.$('#fc', el).querySelectorAll('[data-f]').forEach(b => b.onclick = () => { f = b.dataset.f; paint(); });
    const rows = H.filter(x => (f === 'all' || (f === 'over' ? (x.s.due && x.s.due < today && ['wait','resub'].includes(x.s.k)) : x.s.k === f)) && (!q || JSON.stringify(x.h).toLowerCase().includes(q)))
      .sort((a, b) => (a.s.due || 'z').localeCompare(b.s.due || 'z'));
    A.$('#t', el).innerHTML = `<thead><tr><th>Nhà thầu phụ / hạng mục</th><th>Tờ bìa / CV</th><th>Ngày trình</th><th>Hạn CĐT</th><th>Kết quả CĐT</th><th>CĐT báo lại · việc tiếp theo</th><th></th></tr></thead><tbody>${rows.map(({h, s}) => {
      const late4 = h.workStart && h.sentDate && h.sentDate > A.addMonths(h.workStart, -4);
      const st = s.due ? A.status(s.due, false, 5) : 'na';
      return `<tr class="${['wait','resub'].includes(s.k) && st === 'over' ? 'over' : s.k === 'ok' ? '' : ''}"><td data-l="NTP"><b>${esc(h.ntp)}</b> <span class="tag">${h.kind === 'equip' ? 'Thiết bị' : 'Xây lắp'}</span><br><small>${esc(h.scope || '')} · ${esc(h.pl5 || '')}</small>${late4 ? '<br><small style="color:var(--red)">Trình muộn hơn mốc 4 tháng trước khi bắt đầu việc</small>' : ''}</td>
      <td data-l="Tờ bìa/CV">${esc(h.coverNo || '—')}<br><small>${esc(h.letterNo || '')}${h.round > 1 ? ' · lần ' + h.round : ''}</small></td>
      <td class="dt" data-l="Ngày trình">${A.fmt(h.sentDate)}</td>
      <td class="dt" data-l="Hạn CĐT">${s.due ? `<span class="tag ${st === 'over' ? 'red' : st === 'soon' ? 'och' : ''}">${A.fmt(s.due)}</span><br><small>${esc(A.rel(s.due))}${s.k === 'resub' ? ' (nộp lại)' : ''}</small>` : '—'}</td>
      <td data-l="Kết quả"><span class="tag ${s.k === 'ok' ? 'ok' : s.k === 'rej' ? 'red' : s.k === 'resub' ? 'och' : 'teal'}">${esc(s.label)}</span>${h.replyDate ? `<br><small>${A.fmt(h.replyDate)} ${esc(h.replyRef || '')}</small>` : ''}</td>
      <td data-l="CĐT báo lại"><small>${esc(h.ownerComments || '')}${h.nextAction ? '<br><b>→ ' + esc(h.nextAction) + '</b>' : ''}</small><br><small class="mut">${(h.docs || []).length}/12 thành phần</small></td>
      <td><button class="btn sm" data-e="${esc(h.id)}">Sửa</button> <button class="btn sm" data-ai data-c="${esc(h.id)}">Tờ bìa</button>${['resub','rej'].includes(s.k) ? ` <button class="btn sm" data-r="${esc(h.id)}">Trình lại</button>` : ''}</td></tr>`; }).join('') || `<tr><td colspan="7"><div class="empty">${A.dbState === 'off' ? 'Cần đăng nhập để lưu và xem dữ liệu dùng chung.' : 'Chưa có HSNL. Bấm “+ Thêm HSNL” hoặc tải công văn lên Kho tài liệu để AI tự điền.'}</div></td></tr>`}</tbody>`;
    el.querySelectorAll('[data-e]').forEach(b => b.onclick = () => editH(A.byId('hsnl', b.dataset.e)));
    el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => cover(A.byId('hsnl', b.dataset.c)));
    el.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { const o = A.byId('hsnl', b.dataset.r); editH({...A.strip(o), id:undefined, prevId:o.id, round:(o.round || 1) + 1, sentDate:'', result:'Chờ CĐT phản hồi', replyDate:'', replyRef:'', nextAction:''}); });
  };
  paint();
  return A.onChange(() => { if(A.idle()) paint(); });
}});
}
