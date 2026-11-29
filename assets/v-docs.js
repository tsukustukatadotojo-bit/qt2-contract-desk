{
const A = App, esc = A.esc;
const TYPES = ['Hợp đồng / Phụ lục bổ sung', 'Biên bản thương thảo', 'HSNL nhà thầu phụ', 'Công văn / thư CĐT', 'Tờ trình', 'Hồ sơ kỹ thuật', 'Hồ sơ thanh toán / bảo lãnh', 'Biên bản họp (MOT)', 'Khác'];
const PRIO = t => t === TYPES[0] ? 1 : t === TYPES[1] ? 2 : 5;
const RES = ['Chờ CĐT phản hồi', 'Đã chấp thuận', 'Chấp thuận có ý kiến', 'Trả lại để sửa', 'Từ chối'];
let queue = [], fq = '', ft = '';
/* ---------- text extraction ---------- */
async function extract(file){
  const name = file.name.toLowerCase(), ab = await file.arrayBuffer();
  if(name.endsWith('.pdf')){
    await A.script('assets/vendor/pdf.min.js');
    const lib = window.pdfjsLib; lib.GlobalWorkerOptions.workerSrc = 'assets/vendor/pdf.worker.min.js';
    const pdf = await lib.getDocument({data:new Uint8Array(ab)}).promise; let text = '';
    for(let i = 1; i <= pdf.numPages; i++){ const pg = await pdf.getPage(i); const tc = await pg.getTextContent(); text += `\n[Trang ${i}]\n` + tc.items.map(it => it.str + (it.hasEOL ? '\n' : ' ')).join(''); }
    const clean = text.replace(/\[Trang \d+\]/g, '').trim();
    let images = [];
    if(clean.length < 150 * Math.min(pdf.numPages, 3)){
      for(let i = 1; i <= Math.min(pdf.numPages, 6); i++){ const pg = await pdf.getPage(i); const vp = pg.getViewport({scale:1.6}); const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; await pg.render({canvasContext:c.getContext('2d'), viewport:vp}).promise; images.push(await new Promise(r => c.toBlob(r, 'image/jpeg', 0.82))); }
    }
    return {text, pages:pdf.numPages, images, ab, mime:'application/pdf'};
  }
  if(name.endsWith('.docx')){ await A.script('assets/vendor/mammoth.browser.min.js'); const r = await window.mammoth.extractRawText({arrayBuffer:ab}); return {text:r.value}; }
  if(/\.(xlsx|xlsm|xls)$/.test(name)){ await A.script('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'); const wb = window.XLSX.read(ab, {type:'array'}); return {text:wb.SheetNames.map(s => `# Sheet ${s}\n` + window.XLSX.utils.sheet_to_csv(wb.Sheets[s], {blankrows:false})).join('\n\n')}; }
  if(/\.(txt|csv|md|json)$/.test(name)) return {text:new TextDecoder().decode(ab)};
  if(name.endsWith('.doc')) throw new Error('Định dạng .doc cũ chưa hỗ trợ – hãy lưu lại thành .docx hoặc .pdf');
  throw new Error('Chưa hỗ trợ định dạng này (dùng PDF, DOCX, XLSX, TXT)');
}
const chunkText = (text, max = 2000) => { const out = []; let buf = ''; text.split(/\n/).forEach(p => { if(buf.length + p.length > max && buf){ out.push(buf.trim()); buf = ''; } buf += p + '\n'; while(buf.length > max * 1.6){ out.push(buf.slice(0, max)); buf = buf.slice(max); } }); if(buf.trim()) out.push(buf.trim()); return out; };
/* ---------- AI analysis ---------- */
const SCHEMA = `{"docType":"loại tài liệu","date":"YYYY-MM-DD hoặc null","summary":"tóm tắt 2-4 câu tiếng Việt","keyPoints":["ý chính ngắn, có số liệu"],
"deadlines":[{"title":"việc phải làm","date":"YYYY-MM-DD","ref":"căn cứ/điều khoản","how":"cách báo/nộp CĐT nếu có"}],
"hsnl":[{"ntp":"tên NTP","scope":"hạng mục","kind":"equip|cons","coverNo":"số tờ bìa/transmittal","letterNo":"số công văn","sentDate":"YYYY-MM-DD","result":"Chờ CĐT phản hồi|Đã chấp thuận|Chấp thuận có ý kiến|Trả lại để sửa|Từ chối","replyDate":"YYYY-MM-DD","ownerComments":"CĐT yêu cầu gì"}],
"contracts":[{"no":"số HĐ","name":"tên","party":"đối tác","type":"HĐ thầu phụ|HĐ mua sắm thiết bị/vật tư|HĐ dịch vụ|HĐ EPC chính (với CĐT)|Khác","value":"giá trị kèm tiền tệ","signDate":"YYYY-MM-DD","payments":[{"name":"đợt","amount":"giá trị","plan":"YYYY-MM-DD","docs":"hồ sơ yêu cầu","cond":"điều kiện"}],"securities":[{"type":"Bảo lãnh thực hiện HĐ (BLHĐ)|Bảo lãnh tạm ứng 10% (BLTU)|Bảo lãnh bảo hành (BLBH)|Bảo lãnh khác","no":"","bank":"","amount":"","expiry":"YYYY-MM-DD"}]}],
"decisions":[{"topic":"chủ đề","decision":"nội dung đã chốt","clause":"điều khoản","category":"Hợp đồng|Kỹ thuật"}],
"techpoints":[{"party":"LILAMA|POWERCHINA|Liên danh|CĐT","topic":"chủ đề","content":"nội dung trình/yêu cầu","clarification":"CĐT làm rõ thế nào"}],
"submission":{"no":"số tờ trình","subject":"trích yếu","request":"đề nghị phê duyệt gì"}}`;
async function analyse(text, type, fileName, images, onStep){
  const sample = await claude.use('sample').catch(() => null);
  if(!sample) throw new Error('AI chưa khả dụng trong chế độ xem này');
  const head = `Bạn hỗ trợ Phòng Kế hoạch – Hợp đồng của LILAMA (thành viên Liên danh POWERCHINA–LILAMA) trong HĐ EPC 10/2026/QT2-EVNPMB2-PC-LILAMA, NMNĐ LNG Quảng Trạch II (CĐT: EVN/EVNPMB2). Hôm nay ${A.today()}.
Tài liệu "${fileName}" – người dùng phân loại: ${type}.
Đọc nội dung và trả về DUY NHẤT một đối tượng JSON đúng cấu trúc sau (mảng rỗng nếu không có; không bịa; ngày dạng YYYY-MM-DD; giữ nguyên số hiệu, số tiền):
${SCHEMA}
Hướng dẫn: deadlines = mọi thời hạn/mốc cụ thể bên LILAMA/liên danh phải làm hoặc phải theo dõi (kể cả hạn CĐT phải trả lời). hsnl chỉ khi tài liệu là hồ sơ/công văn trình hoặc phản hồi năng lực nhà thầu phụ. decisions chỉ khi là biên bản thương thảo/họp có nội dung đã chốt. Tối đa 25 mục mỗi mảng.`;
  if(images && images.length){
    const lim = await sample.limits().catch(() => ({}));
    if(lim.images){ onStep('AI đọc bản scan…'); return await sample.json(head + '\nTài liệu là bản scan – đọc từ ảnh đính kèm. Thêm trường "fullText" chứa văn bản đọc được (tối đa 6000 ký tự).', {images}); }
  }
  const PART = 60000, parts = []; for(let i = 0; i < text.length && parts.length < 5; i += PART) parts.push(text.slice(i, i + PART));
  const out = {summary:'', keyPoints:[], deadlines:[], hsnl:[], contracts:[], decisions:[], techpoints:[]};
  for(let i = 0; i < parts.length; i++){
    onStep(`AI phân tích${parts.length > 1 ? ` phần ${i + 1}/${parts.length}` : ''}…`);
    const v = await sample.json(head + `\n\nNỘI DUNG${parts.length > 1 ? ` (phần ${i + 1}/${parts.length})` : ''}:\n` + parts[i]);
    if(!v || typeof v !== 'object') continue;
    out.summary += (out.summary ? ' ' : '') + (v.summary || ''); out.docType = out.docType || v.docType; out.date = out.date || v.date; out.submission = out.submission || v.submission;
    ['keyPoints','deadlines','hsnl','contracts','decisions','techpoints'].forEach(k => { if(Array.isArray(v[k])) out[k] = out[k].concat(v[k]); });
  }
  out.keyPoints = [...new Set(out.keyPoints)].slice(0, 20);
  return out;
}
/* ---------- save ---------- */
async function persist(item, picks){
  const {file, type, ex, ai} = item;
  let assetId = null, url = null;
  try{
    const assets = await claude.use('assets');
    if(assets){
      const blob = ex.mime === 'application/pdf' && file.size < 19.5e6 ? file : new Blob([ex.text || ai.fullText || ''], {type:'text/plain'});
      if(blob.size > 0 && blob.size < 19.5e6){ const r = await assets.upload(blob); assetId = r.id; url = r.url; }
    }
  }catch(e){ console.warn('asset', e); }
  const text = (ex.text && ex.text.replace(/\[Trang \d+\]/g, '').trim().length > 100 ? ex.text : (ai.fullText || ex.text || '')).slice(0, 600000);
  const docId = await A.save('docs', null, {name:file.name, type, size:file.size, pages:ex.pages || null, chars:text.length, assetId, url, summary:ai.summary || '', keyPoints:ai.keyPoints || [], docDate:ai.date || null, submission:ai.submission || null, prio:PRIO(type)});
  const ch = chunkText(text).map((t, i, arr) => ({ref:type, title:`${file.name}${arr.length > 1 ? ` (${i + 1}/${arr.length})` : ''}`, text:t}));
  let part = [], size = 0, k = 0;
  const flush = async () => { if(!part.length) return; await A.db.doc(`docchunks/${docId}-${k++}`).set({docId, file:file.name, kind:type, prio:PRIO(type), chunks:part}); part = []; size = 0; };
  for(const c of ch){ if(size + c.text.length > 150000) await flush(); part.push(c); size += c.text.length + 200; }
  await flush();
  const src = `${file.name}`;
  for(const d of picks.deadlines) await A.save('tasks', null, {title:d.title, due:d.date || '', cat:type, ref:`${src}${d.ref ? ' – ' + d.ref : ''}`, how:d.how || '', done:false, srcDoc:docId});
  for(const h of picks.hsnl) await A.save('hsnl', null, {ntp:h.ntp || '', scope:h.scope || '', kind:h.kind === 'equip' ? 'equip' : 'cons', pl5:'Có trong PL5A', coverNo:h.coverNo || '', letterNo:h.letterNo || '', round:1, sentDate:h.sentDate || '', result:RES.includes(h.result) ? h.result : RES[0], replyDate:h.replyDate || '', ownerComments:h.ownerComments || '', docs:[], srcDoc:docId});
  for(const c of picks.contracts){
    const ex2 = A.list('contracts').find(x => c.no && x.no === c.no);
    const pays = (c.payments || []).map(p => ({name:p.name || '', amount:p.amount || '', plan:p.plan || '', status:'Chưa nộp', docs:p.docs || '', cond:p.cond || '', ref:src}));
    const secs = (c.securities || []).map(s => ({type:s.type || 'Bảo lãnh khác', no:s.no || '', bank:s.bank || '', amount:s.amount || '', expiry:s.expiry || '', status:'Còn hiệu lực', ref:src}));
    if(ex2) await A.patch('contracts', ex2.id, {payments:(ex2.payments || []).concat(pays), securities:(ex2.securities || []).concat(secs)});
    else await A.save('contracts', null, {no:c.no || '', name:c.name || '', party:c.party || '', type:c.type || 'Khác', value:c.value || '', signDate:c.signDate || '', payDays:42, scope:`Nhập từ ${src}`, payments:pays, securities:secs, srcDoc:docId});
  }
  for(const d of picks.decisions) await A.save('decisions', null, {topic:d.topic || '', decision:d.decision || '', clause:d.clause || '', category:d.category === 'Kỹ thuật' ? 'Kỹ thuật' : 'Hợp đồng', source:src, date:ai.date || '', srcDoc:docId});
  for(const t of picks.techpoints) await A.save('techpoints', null, {party:t.party || 'Liên danh', topic:t.topic || '', content:t.content || '', clarification:t.clarification || '', source:src, srcDoc:docId});
  if(A.Search) A.Search.ready = null;
}
function review(item, onDone){
  const ai = item.ai, sets = [['deadlines','Thời hạn → Kế hoạch & việc', d => `<b>${A.fmt(d.date)}</b> ${esc(d.title)} <small>${esc(d.ref || '')}</small>`], ['hsnl','HSNL → Theo dõi HSNL', h => `<b>${esc(h.ntp)}</b> – ${esc(h.scope || '')} <small>${esc([h.coverNo, h.sentDate, h.result].filter(Boolean).join(' · '))}</small>`], ['contracts','Hợp đồng / thanh toán / bảo lãnh', c => `<b>${esc(c.no || c.name)}</b> ${esc(c.party || '')} <small>${(c.payments || []).length} đợt TT · ${(c.securities || []).length} bảo lãnh</small>`], ['decisions','Quyết định thương thảo', d => `<span class="tag">${esc(d.category || '')}</span> <b>${esc(d.topic)}</b>: ${esc(d.decision)} <small>${esc(d.clause || '')}</small>`], ['techpoints','Hồ sơ kỹ thuật / làm rõ', t => `<span class="tag">${esc(t.party || '')}</span> <b>${esc(t.topic)}</b>: ${esc(t.content)}`]];
  const m = A.modal({title:'Kiểm tra trước khi lưu – ' + item.file.name, wide:true, body:`<div class="stack2"><div class="kv"><div>Loại</div><div>${esc(item.type)}${ai.docType ? ' · AI nhận diện: ' + esc(ai.docType) : ''}</div><div>Tóm tắt</div><div>${esc(ai.summary || '(không có)')}</div>${ai.submission && ai.submission.subject ? `<div>Tờ trình</div><div>${esc([ai.submission.no, ai.submission.subject, ai.submission.request].filter(Boolean).join(' – '))}</div>` : ''}</div>
    ${(ai.keyPoints || []).length ? `<h3>Ý chính</h3><ul style="margin:0;padding-left:18px">${ai.keyPoints.map(k => `<li>${esc(k)}</li>`).join('')}</ul>` : ''}
    ${sets.map(([k, label, fn]) => (ai[k] || []).length ? `<h3>${label} (${ai[k].length})</h3><div class="stack2">${ai[k].map((x, i) => `<label class="row" style="align-items:flex-start;gap:8px"><input type="checkbox" data-k="${k}" data-i="${i}" checked><span>${fn(x)}</span></label>`).join('')}</div>` : '').join('')}
    <p class="note">AI đề xuất – bỏ chọn mục không đúng. Toàn văn tài liệu luôn được lưu để tra cứu & hỏi đáp.</p></div>`,
    foot:`<button class="btn" data-x>Để sau</button><button class="btn pri" data-ok>Lưu tài liệu & các mục đã chọn</button>`});
  A.$('[data-ok]', m.el).onclick = async () => {
    const picks = {deadlines:[], hsnl:[], contracts:[], decisions:[], techpoints:[]};
    m.el.querySelectorAll('[data-k]').forEach(c => { if(c.checked) picks[c.dataset.k].push(ai[c.dataset.k][+c.dataset.i]); });
    const b = A.$('[data-ok]', m.el); b.disabled = true; b.textContent = 'Đang lưu…';
    try{ await persist(item, picks); m.close(); item.st = 'Đã lưu'; onDone(); A.toast('Đã lưu và cập nhật các mục theo dõi'); const nx = queue.find(q => q.ai && q.st === 'Chờ bạn kiểm tra'); if(nx) setTimeout(() => review(nx, onDone), 400); }catch(e){ b.disabled = false; b.textContent = 'Thử lưu lại'; }
  };
}
A.register('tai-lieu', {render(el){
  const defType = A.pendingDocType || A.ls.get('docs.type', TYPES[3]); A.pendingDocType = null;
  el.innerHTML = `<div class="vhead"><div><h1>Kho tài liệu & nhập dữ liệu mới</h1><p>Tải lên hợp đồng, biên bản thương thảo, HSNL, tờ trình, công văn CĐT… Hệ thống đọc nội dung, AI tóm tắt và đề xuất thời hạn, HSNL, mốc thanh toán, bảo lãnh, quyết định để bổ sung vào các mục theo dõi. Toàn văn được lập chỉ mục cho Tra cứu & hỏi đáp.</p></div></div>
  ${window.QT2_LIB ? `<div class="alert soon" style="margin-bottom:12px;border-color:var(--teal);background:var(--teal2)"><div><b>Hồ sơ gốc của hợp đồng (Part I–V, bản vẽ, HSNL, hình ảnh…) nằm ở trang Thư viện HĐ</b> – xem trực tiếp mọi định dạng (PDF, Word, Excel, ảnh…) ngay trên web. Trang này dùng để nhập tài liệu mới và lập chỉ mục tra cứu.</div><a class="btn sm x" href="#thu-vien">Mở Thư viện HĐ</a></div>` : ''}
  <div class="grid"><section class="panel c5"><header><h2>Tải tài liệu lên</h2></header>
    <label class="fl"><span>Loại tài liệu</span><select class="f" id="type">${TYPES.map(t => `<option ${t === defType ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <label class="row" style="gap:6px" data-ai><input type="checkbox" id="useai" checked> AI phân tích & đề xuất mục theo dõi</label>
    <div class="drop" id="drop"><p style="margin:0 0 8px"><b>Kéo thả tệp vào đây</b></p><p class="mut" style="margin:0 0 10px">PDF (kể cả bản scan ≤ 6 trang), DOCX, XLSX, TXT · tối đa 20 MB/tệp</p><label class="btn pri">Chọn tệp<input type="file" id="fi" multiple hidden accept=".pdf,.docx,.xlsx,.xls,.xlsm,.txt,.csv,.md"></label></div>
    <div id="queue" class="stack2"></div>
    <p class="note">${A.db ? '' : 'Cần đăng nhập để lưu tài liệu dùng chung. '}Bản PDF gốc được lưu kèm; DOCX/XLSX lưu bản văn bản đã trích.</p></section>
  <section class="panel c7"><header><h2>Tài liệu đã lưu</h2><span class="sp"></span><select class="f" id="ft" style="width:auto"><option value="">Mọi loại</option>${TYPES.map(t => `<option>${t}</option>`).join('')}</select><input class="f" id="fq" placeholder="Tìm…" style="width:180px"></header><div id="dl"></div></section></div>`;
  const qBox = A.$('#queue', el);
  const paintQ = () => { qBox.innerHTML = queue.map((it, i) => `<div class="row" style="border:1px solid var(--line);border-radius:8px;padding:8px"><div style="flex:1"><b>${esc(it.file.name)}</b><br><small>${esc(it.type)} · ${esc(it.st)}</small></div>${it.ai && it.st !== 'Đã lưu' ? `<button class="btn sm pri" data-rv="${i}">Kiểm tra & lưu</button>` : ''}${it.err ? `<span class="tag red">Lỗi</span>` : ''}</div>`).join(''); qBox.querySelectorAll('[data-rv]').forEach(b => b.onclick = () => review(queue[+b.dataset.rv], paintQ)); };
  const handle = async files => {
    if(!A.db) return A.toast('Cần đăng nhập để lưu tài liệu.');
    const type = A.$('#type', el).value, useAi = A.$('#useai', el).checked && !A.noAI; A.ls.set('docs.type', type);
    for(const file of files){
      const it = {file, type, st:'Đang đọc nội dung…'}; queue.unshift(it); paintQ();
      try{
        if(file.size > 20e6) throw new Error('Tệp lớn hơn 20 MB');
        it.ex = await extract(file);
        it.st = `Đã đọc ${(it.ex.text || '').length.toLocaleString('vi-VN')} ký tự${it.ex.images && it.ex.images.length ? ' · bản scan' : ''}`; paintQ();
        if(useAi){ it.ai = await analyse(it.ex.text || '', type, file.name, it.ex.images, s => { it.st = s; paintQ(); }); it.st = 'Chờ bạn kiểm tra'; paintQ(); if(!document.querySelector('.scrim')) review(it, paintQ); }
        else { it.ai = {summary:'', keyPoints:[]}; await persist(it, {deadlines:[], hsnl:[], contracts:[], decisions:[], techpoints:[]}); it.st = 'Đã lưu'; paintQ(); }
      }catch(e){ console.error(e); it.err = true; it.st = (e && (e.message || e.code)) || 'Lỗi'; if(e && e.code === 'rate_limited') it.st = 'AI đang quá tải – thử lại sau ít phút'; paintQ(); }
    }
  };
  A.$('#fi', el).onchange = e => { handle([...e.target.files]); e.target.value = ''; };
  const drop = A.$('#drop', el);
  drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('on'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('on'));
  drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('on'); handle([...e.dataTransfer.files]); });
  A.$('#fq', el).oninput = e => { fq = e.target.value.toLowerCase(); paint(); };
  A.$('#ft', el).onchange = e => { ft = e.target.value; paint(); };
  const paint = () => {
    const D = A.list('docs').filter(d => (!ft || d.type === ft) && (!fq || JSON.stringify([d.name, d.summary, d.keyPoints]).toLowerCase().includes(fq))).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    A.$('#dl', el).innerHTML = D.length ? `<ul class="ledger">${D.map(d => `<li><span class="d">${A.fmt((d.createdAt || '').slice(0, 10))}<small>${esc(d.type)}</small></span><span class="t">${d.url && /^\/_blob\/|^https:\/\//.test(d.url) ? `<a href="${esc(d.url)}" target="_blank" rel="noopener">${esc(d.name)}</a>` : esc(d.name)}<small>${esc(d.summary || '')}</small>${(d.keyPoints || []).length ? `<details><summary class="mut">${d.keyPoints.length} ý chính</summary><ul style="margin:4px 0;padding-left:18px;font-size:13px">${d.keyPoints.map(k => `<li>${esc(k)}</li>`).join('')}</ul></details>` : ''}</span><button class="btn sm ghost danger" data-del="${esc(d.id)}" aria-label="Xóa">✕</button></li>`).join('')}</ul>` : `<div class="empty">${A.db ? 'Chưa có tài liệu nào được tải lên.' : 'Đăng nhập để xem kho tài liệu chung.'}</div>`;
    el.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      const d = A.byId('docs', b.dataset.del); if(!(await A.confirm(`Xóa tài liệu “${d.name}” khỏi kho và chỉ mục tra cứu? (Các mục theo dõi đã tạo từ tài liệu vẫn giữ.)`, 'Xóa'))) return;
      try{
        const snap = await A.db.collection('docchunks').where('docId', '==', d.id).get(); for(const x of snap.docs) await A.db.doc('docchunks/' + x.id).delete();
        if(d.assetId){ const assets = await claude.use('assets'); if(assets) await assets.delete(d.assetId).catch(() => {}); }
        await A.del('docs', d.id); if(A.Search) A.Search.ready = null; A.toast('Đã xóa');
      }catch(e){}
    });
  };
  paint(); paintQ();
  return A.onChange(() => { if(A.idle()) paint(); });
}});
}
