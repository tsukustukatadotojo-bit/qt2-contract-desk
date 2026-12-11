{
const A = App, esc = A.esc;
const RESULTS = ['Chờ CĐT phản hồi', 'Đã chấp thuận', 'Chấp thuận có ý kiến', 'Trả lại để sửa', 'Từ chối', 'Rút hồ sơ'];
let f = 'live', q = '';
function editH(h = {}, opt = {}){
  const P = A.data.plan, kind = h.kind || 'cons';
  const docsHtml = k => P.hsnlDocs[k].map((d, i) => `<label class="row" style="gap:6px;font-size:13.5px"><input type="checkbox" name="doc${i}" ${(h.docs || []).includes(i) ? 'checked' : ''}>${esc(d)}</label>`).join('');
  const hl = k => (opt.found || []).includes(k) ? ' auto' : '';
  const m = A.modal({title:opt.title || (h.id ? 'Sửa hồ sơ năng lực' : 'Thêm hồ sơ năng lực (HSNL) nhà thầu phụ'), wide:true, body:`${opt.banner || ''}<div class="form">
    <label class="fl w2"><span>Nhà thầu phụ / nhà cung cấp</span><input class="f" name="ntp" value="${esc(h.ntp || '')}"></label>
    <label class="fl"><span>Loại</span><select class="f" name="kind"><option value="cons">Xây lắp</option><option value="equip" ${kind === 'equip' ? 'selected' : ''}>Thiết bị / vật tư</option></select></label>
    <label class="fl w2"><span>Hạng mục công việc</span><input class="f" name="scope" value="${esc(h.scope || '')}" placeholder="VD: Cọc khoan nhồi khối chính"></label>
    <label class="fl"><span>Quan hệ với PL5</span><select class="f" name="pl5">${['Có trong PL5A','Bổ sung mới (ngoài PL5)','Thay thế NTP trong PL5'].map(o => `<option ${h.pl5 === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
    <label class="fl${hl('coverNo')}"><span>Số tờ bìa / transmittal trình CĐT</span><input class="f" name="coverNo" value="${esc(h.coverNo || '')}" placeholder="QTII-PCLLM-EVNPMB2-L-xxxx"></label>
    <label class="fl${hl('docNo')}"><span>Số hiệu tài liệu (Doc No.)</span><input class="f" name="docNo" value="${esc(h.docNo || '')}" placeholder="QTII-L-00ZEN00-PRP-PP-xxxx"></label>
    <label class="fl${hl('rev')}"><span>Rev.</span><input class="f" name="rev" value="${esc(h.rev || '')}"></label>
    <label class="fl${hl('trToPc')}"><span>Transmittal LILAMA → PC</span><input class="f" name="trToPc" value="${esc(h.trToPc || '')}" placeholder="QTII-LLM-PC-DT-xxxx"></label>
    <label class="fl"><span>Ngày gửi PC</span><input class="f" type="date" name="trToPcDate" value="${esc(h.trToPcDate || '')}"></label>
    <label class="fl"><span>Số công văn trình</span><input class="f" name="letterNo" value="${esc(h.letterNo || '')}"></label>
    <label class="fl${hl('ttNo')}"><span>Số tờ trình (nội bộ)</span><input class="f" name="ttNo" value="${esc(h.ttNo || '')}" placeholder="VD: 318/KTKT-TT"></label>
    <label class="fl${hl('ttDate')}"><span>Ngày tờ trình</span><input class="f" type="date" name="ttDate" value="${esc(h.ttDate || '')}"></label>
    <label class="fl"><span>Lần trình</span><input class="f" type="number" min="1" name="round" value="${esc(h.round || 1)}"></label>
    <label class="fl${hl('sentDate')}"><span>Ngày trình CĐT</span><input class="f" type="date" name="sentDate" value="${esc(h.sentDate || '')}"></label>
    <label class="fl"><span>Ngày bắt đầu phần việc</span><input class="f" type="date" name="workStart" value="${esc(h.workStart || '')}"><small>PCC 4.4: trình ≥ 4 tháng trước</small></label>
    <label class="fl"><span>Kết quả CĐT</span><select class="f" name="result">${RESULTS.map(o => `<option ${(h.result || RESULTS[0]) === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
    <label class="fl"><span>Ngày nhận phản hồi</span><input class="f" type="date" name="replyDate" value="${esc(h.replyDate || '')}"></label>
    <label class="fl${hl('replyRef')}"><span>Số văn bản CĐT trả lời</span><input class="f" name="replyRef" value="${esc(h.replyRef || '')}"></label>
    <label class="fl w3"><span>CĐT báo lại / yêu cầu bổ sung</span><textarea class="f" name="ownerComments">${esc(h.ownerComments || '')}</textarea></label>
    <label class="fl w3"><span>Việc tiếp theo / ghi chú</span><input class="f" name="nextAction" value="${esc(h.nextAction || '')}"></label></div>
    ${(h.files || []).length || opt.pending ? `<h3 style="margin-top:12px">Tệp hồ sơ ${opt.pending ? `(${opt.pending} tệp sẽ tải lên Drive khi bấm Lưu)` : ''}</h3><ul class="flist">${(h.files || []).map(x => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.name)}</a> <small class="mut">${A.fmtSize ? A.fmtSize(x.size) : ''}</small></li>`).join('')}${opt.fileList || ''}</ul>` : ''}
    <h3 style="margin-top:12px">Thành phần hồ sơ đã có (PCC 4.4)</h3><div id="docs" class="form" style="grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:4px 12px">${docsHtml(kind)}</div>`,
    foot:`${h.id ? '<button class="btn danger" data-del>Xóa</button>' : ''}<span style="flex:1"></span><button class="btn" data-x>Hủy</button><button class="btn pri" data-ok>Lưu</button>`});
  A.$('[name=kind]', m.el).onchange = e => { A.$('#docs', m.el).innerHTML = docsHtml(e.target.value); };
  A.$('[data-ok]', m.el).onclick = async () => {
    const v = A.formData(m.el); if(!v.ntp) return A.toast('Nhập tên nhà thầu phụ');
    const docs = []; Object.keys(v).forEach(k => { if(/^doc\d+$/.test(k)){ if(v[k]) docs.push(+k.slice(3)); delete v[k]; } });
    v.round = +v.round || 1;
    try{ const id = await A.save('hsnl', h.id || null, {...A.strip(h), ...v, docs}); m.close(); A.toast('Đã lưu HSNL'); if(opt.onSaved) opt.onSaved(id, {...h, ...v}); }catch(e){}
  };
  const d = A.$('[data-del]', m.el); if(d) d.onclick = async () => { if(await A.confirm('Xóa hồ sơ này?')){ await A.del('hsnl', h.id); m.close(); } };
}
/* ---------- nạp bộ HSNL đã trình: nhận diện số tờ bìa, ngày trình… rồi lưu tệp gốc lên Drive ---------- */
async function dossier(){
  await A.script('assets/extract.js');
  const m = A.modal({title:'Nạp bộ HSNL đã trình Chủ đầu tư', wide:true, body:`<p class="mut" style="margin-top:0">Chọn các tệp (hoặc cả thư mục) của một lần trình: tờ bìa/transmittal, công văn, hồ sơ năng lực, phản hồi của CĐT nếu có. Trang tự đọc số tờ bìa, số tài liệu, Rev, ngày trình, số tờ trình, số văn bản CĐT… để điền sẵn – bạn kiểm tra rồi bấm Lưu. Tệp gốc được lưu nguyên vẹn lên Google Drive (không giới hạn dung lượng).</p>
    <div class="dz" id="dz"><b>Kéo thả tệp/thư mục vào đây</b><div class="row" style="justify-content:center;margin-top:8px"><label class="btn pri">Chọn tệp<input type="file" id="f1" multiple hidden></label><label class="btn">Chọn cả thư mục<input type="file" id="f2" webkitdirectory multiple hidden></label></div></div><div id="dst" class="mut" style="margin-top:10px"></div>`,
    foot:`<button class="btn" data-x>Đóng</button>`});
  const go = async list => {
    if(!list.length) return;
    const st = A.$('#dst', m.el);
    const size = list.reduce((s, x) => s + x.file.size, 0);
    const rank = x => (/cover|transmittal|b[iì]a|tờ trình|to trinh|letter|công văn|L-0\d{3}|DT-0\d{3}/i.test(x.file.name) ? 0 : 1) + (/\.(pdf|docx)$/i.test(x.file.name) ? 0 : 2);
    const probe = [...list].sort((a, b) => rank(a) - rank(b)).filter(x => /\.(pdf|docx|xlsx|txt)$/i.test(x.file.name) && x.file.size < 80e6).slice(0, 12);
    const texts = [];
    for(let i = 0; i < probe.length; i++){ st.textContent = `Đang đọc ${i + 1}/${probe.length}: ${probe[i].file.name}…`; try{ const r = await A.extractText(probe[i].file, {maxPages:6}); texts.push({name:probe[i].file.name, path:probe[i].rel, text:r.text}); }catch(e){ texts.push({name:probe[i].file.name, path:probe[i].rel, text:''}); } }
    if(!probe.length) list.forEach(x => texts.push({name:x.file.name, path:x.rel, text:''}));
    const seen = new Map(); A.list('hsnl').forEach(h => { const k = (h.ntp || '').trim(); if(k && !seen.has(k)) seen.set(k, {ntp:k, abbr:h.abbr || '', names:[k, h.abbr || ''].filter(Boolean)}); });
    A.list('contracts').forEach(c => { if(c.party && !seen.has(c.party)) seen.set(c.party, {ntp:c.party, abbr:c.abbr || '', names:[c.party.replace(/\s*\(MST.*\)$/, ''), c.abbr || ''].filter(Boolean)}); });
    const d = A.detectSubmittal(texts, [...seen.values()]);
    const prev = d.coverNo ? A.list('hsnl').find(h => (h.coverNo || '').replace(/\s/g, '') === d.coverNo) : null;
    const base = prev ? {...prev} : (() => { const last = A.list('hsnl').filter(h => d.ntp && h.ntp === d.ntp && (!d.scope || (h.scope || '').toLowerCase() === d.scope.toLowerCase())).sort((a, b) => (b.round || 1) - (a.round || 1))[0]; return last ? {ntp:last.ntp, abbr:last.abbr, scope:last.scope, kind:last.kind, pl5:last.pl5, round:(last.round || 1) + 1, prevId:last.id} : {}; })();
    const rec = {...base}; ['ntp','abbr','scope','kind','coverNo','docNo','rev','trToPc','ttNo','ttDate','sentDate','replyRef'].forEach(k => { if(d[k] && !(prev && prev[k])) rec[k] = d[k]; });
    if(d.round && !prev && !(base.prevId && d.round === 1)) rec.round = d.round;
    if(d.result && (!prev || d.replyRef)) rec.result = d.result;
    if(d.replyRef && !rec.replyDate){ const t = texts.find(x => (x.text || '').includes(d.replyRef.split('/')[0] + '/EVNPMB2')); const dd = t ? A.findDates(t.text) : []; if(dd[0]) rec.replyDate = dd[0].v; }
    m.close();
    const found = d.found.filter(k => !(prev && prev[k]));
    const banner = `<div class="note" style="margin:0 0 10px">${prev ? `Đã có dòng theo dõi cùng số tờ bìa <b>${esc(prev.coverNo)}</b> – sẽ cập nhật dòng đó và gắn thêm tệp.` : 'Dòng HSNL mới.'} Ô viền xanh là thông tin trang tự nhận diện (${found.length ? found.map(k => ({coverNo:'số tờ bìa', docNo:'số tài liệu', rev:'Rev', trToPc:'transmittal PC', ttNo:'số tờ trình', ttDate:'ngày tờ trình', sentDate:'ngày trình', replyRef:'số VB CĐT', ntp:'tên NTP', scope:'hạng mục', round:'lần trình', statusCode:'mã kết quả', abbr:'tên viết tắt'}[k] || k)).join(', ') : 'không nhận diện được – tệp có thể là bản scan'}). Kiểm tra lại trước khi lưu.${d.allCovers.length > 1 ? ` Trong bộ có nhiều số tờ bìa: ${d.allCovers.slice(0, 4).map(esc).join(', ')}.` : ''}</div>`;
    const fileList = list.slice(0, 40).map(x => `<li>${esc((x.rel ? x.rel + '/' : '') + x.file.name)} <small class="mut">${A.fmtSize(x.file.size)}</small></li>`).join('') + (list.length > 40 ? `<li class="mut">… và ${list.length - 40} tệp khác (${A.fmtSize(size)})</li>` : '');
    editH(rec, {title:'Kiểm tra thông tin HSNL vừa nạp', banner, found, pending:list.length, fileList, onSaved:async (id, h) => {
      const L = window.QT2_LIB;
      if(L && L.ok){
        await A.script('assets/v-lib.js');
        const folder = ['HSNL nhà thầu phụ', (h.abbr || h.ntp || 'NTP').replace(/[\/\\]/g, '-').slice(0, 60), (h.coverNo || h.sentDate || A.today()).replace(/[\/\\]/g, '-')].join('/');
        const files = [...((A.byId('hsnl', id) || h).files || [])];
        A.libEnqueue(list.map(x => ({file:x.file, rel:folder + (x.rel ? '/' + x.rel : '')})), '', async (it, meta) => { files.push({name:it.file.name, url:meta.url, id:meta.id, size:it.file.size}); await A.patch('hsnl', id, {files}); });
        A.toast(`Đang tải ${list.length} tệp (${A.fmtSize(size)}) lên Drive – xem tiến độ ở trang Thư viện HĐ.`, 4500);
      } else {
        const assets = await claude.use('assets').catch(() => null);
        if(!assets) return A.toast('Đã lưu thông tin. Tệp gốc chưa được lưu (chưa có kho tệp).', 4000);
        const files = [...((A.byId('hsnl', id) || h).files || [])]; let skipped = 0;
        for(const x of list){ try{ const r = await assets.upload(x.file); files.push({name:x.file.name, url:r.url, id:r.id, size:x.file.size}); }catch(e){ skipped++; A.reportFailed && A.reportFailed([{file:x.file, name:x.file.name, size:x.file.size, folder:'Hồ sơ năng lực', why:e.message || String(e)}]); } }
        await A.patch('hsnl', id, {files}); A.toast(`Đã lưu ${files.length} tệp${skipped ? `, ${skipped} tệp không tải lên được (xem thông báo góc dưới)` : ''}.`, 4500);
      }
    }});
  };
  A.$('#f1', m.el).onchange = e => go([...e.target.files].map(file => ({file, rel:''})));
  A.$('#f2', m.el).onchange = e => go([...e.target.files].map(file => ({file, rel:(file.webkitRelativePath || '').split('/').slice(1, -1).join('/')})));
  const dz = A.$('#dz', m.el);
  dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('drag'); });
  dz.addEventListener('dragleave', () => dz.classList.remove('drag'));
  dz.addEventListener('drop', async e => { e.preventDefault(); dz.classList.remove('drag'); go(await A.droppedFiles(e.dataTransfer)); });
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
  el.innerHTML = `<div class="vhead"><div><h1>Theo dõi hồ sơ năng lực nhà thầu phụ</h1><p>Mỗi lần trình là một dòng: ngày trình, số tờ bìa, hạn ${A.reviewDays()} ngày CĐT phản hồi, CĐT báo lại gì và việc tiếp theo. Quá hạn sẽ tự hiện cảnh báo.</p></div><span class="sp"></span><button class="btn pri" id="up">⬆ Nạp bộ HSNL đã trình</button><button class="btn" id="add">+ Thêm thủ công</button></div>
  <div class="grid"><section class="panel c12"><div id="k" class="kpis"></div></section>
  <section class="panel c9"><div class="row"><div class="chips" id="fc"></div><span style="flex:1"></span><input class="f" id="q" placeholder="Tìm NTP, hạng mục, số tờ bìa…" style="width:240px"></div><div class="tbox" style="max-height:640px"><table class="stack" id="t"></table></div></section>
  <section class="panel c3"><header><h2>Quy định cần nhớ</h2></header>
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
  A.$('#up', el).onclick = () => dossier();
  A.$('#q', el).oninput = e => { q = e.target.value.toLowerCase(); paint(); };
  const paint = () => {
    const H = A.list('hsnl').map(h => ({h, s:A.hsnlState(h)})); const today = A.today();
    const n = k => H.filter(x => k === 'over' ? (x.s.due && x.s.due < today && (x.s.k === 'wait' || x.s.k === 'resub')) : x.s.k === k).length;
    A.$('#k', el).innerHTML = [['', H.length, 'hồ sơ đã ghi'], ['teal', n('wait'), 'đang chờ CĐT'], ['red', n('over'), 'quá hạn (CĐT hoặc nộp lại)'], ['och', n('resub'), 'phải sửa & nộp lại'], ['teal', n('ok'), 'đã chấp thuận'], ['red', n('rej'), 'bị từ chối']].map(k => `<div class="kpi ${k[0]}"><span class="v">${k[1]}</span><span class="l">${k[2]}</span></div>`).join('');
    A.$('#fc', el).innerHTML = [['live','Đang theo dõi'],['wait','Chờ CĐT'],['over','Quá hạn'],['resub','Phải nộp lại'],['ok','Đã duyệt'],['draft','Chưa trình'],['all','Toàn bộ lịch sử']].map(c => `<button class="chip ${f === c[0] ? 'on' : ''}" data-f="${c[0]}">${c[1]}</button>`).join('');
    A.$('#fc', el).querySelectorAll('[data-f]').forEach(b => b.onclick = () => { f = b.dataset.f; paint(); });
    const rows = H.filter(x => (f === 'all' || (f === 'live' && x.s.k !== 'closed') || (f === 'over' ? (x.s.due && x.s.due < today && ['wait','resub'].includes(x.s.k)) : x.s.k === f)) && (!q || JSON.stringify(x.h).toLowerCase().includes(q)))
      .sort((a, b) => (a.s.k === 'closed') - (b.s.k === 'closed') || (a.s.due || 'z').localeCompare(b.s.due || 'z') || (b.h.sentDate || '').localeCompare(a.h.sentDate || ''));
    A.$('#t', el).innerHTML = `<thead><tr><th>Nhà thầu phụ / hạng mục</th><th>Tờ bìa / CV</th><th>Ngày trình</th><th>Hạn CĐT</th><th>Kết quả CĐT</th><th>CĐT báo lại · việc tiếp theo</th><th></th></tr></thead><tbody>${rows.map(({h, s}) => {
      const late4 = h.workStart && h.sentDate && h.sentDate > A.addMonths(h.workStart, -4);
      const st = s.due ? A.status(s.due, false, 5) : 'na';
      return `<tr class="${['wait','resub'].includes(s.k) && st === 'over' ? 'over' : s.k === 'closed' ? 'dim' : ''}"><td data-l="NTP"><b>${esc(h.ntp)}</b> <span class="tag">${h.kind === 'equip' ? 'Thiết bị' : 'Xây lắp'}</span><br><small>${esc(h.scope || '')} · ${esc(h.pl5 || '')}</small>${late4 ? '<br><small style="color:var(--red)">Trình muộn hơn mốc 4 tháng trước khi bắt đầu việc</small>' : ''}</td>
      <td data-l="Tờ bìa/CV"><b style="font-weight:600">${esc(h.coverNo || '—')}</b><br><small>${esc(h.docNo || '')}${h.rev ? ' Rev.' + esc(h.rev) : ''}${h.round ? ' · lần ' + h.round : ''}</small>${h.trToPc ? `<br><small class="mut">PC: ${esc(h.trToPc)}</small>` : ''}${h.ttNo ? `<br><small class="mut">TTr: ${esc(h.ttNo)}</small>` : ''}${(h.files || []).length ? `<br><small>📎 <a href="${esc(h.files[0].url)}" target="_blank" rel="noopener">${h.files.length} tệp</a></small>` : ''}</td>
      <td class="dt" data-l="Ngày trình">${A.fmt(h.sentDate)}</td>
      <td class="dt" data-l="Hạn CĐT">${s.due ? `<span class="tag ${st === 'over' ? 'red' : st === 'soon' ? 'och' : ''}">${A.fmt(s.due)}</span><br><small>${esc(A.rel(s.due))}${s.k === 'resub' ? ' (nộp lại)' : ''}</small>` : '—'}</td>
      <td data-l="Kết quả"><span class="tag ${s.k === 'ok' ? 'ok' : s.k === 'rej' ? 'red' : s.k === 'resub' ? 'och' : s.k === 'closed' ? '' : 'teal'}">${esc(s.label)}</span>${h.replyDate ? `<br><small>${A.fmt(h.replyDate)} ${esc(h.replyRef || '')}</small>` : ''}</td>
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
