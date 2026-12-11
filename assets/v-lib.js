{
const A = App, esc = A.esc;
const STD = ['Part I', 'Part II', 'Part III', 'Part IV', 'Part V', 'Bản vẽ', 'Hình ảnh', 'HSNL nhà thầu phụ', 'Hợp đồng NTP', 'Thanh toán & bảo lãnh', 'Thư đến – đi', 'Kho tài liệu'];
const TXT = /\.(pdf|docx|xlsx|xlsm|xls|txt|csv|md)$/i;
const ICON = (it) => it.t === 'd' ? '📁' : /pdf/.test(it.mime) ? '📕' : /image/.test(it.mime) ? '🖼' : /sheet|excel/.test(it.mime) ? '📗' : /word|document/.test(it.mime) ? '📘' : /dwg|dxf|acad/i.test(it.name) ? '📐' : /zip|rar|7z/.test(it.mime + it.name) ? '🗜' : '📄';
const Q = []; let busy = false; let crumbs = A.ls.get('lib.crumbs', [{id:'', name:'Thư viện'}]);
let cur = null, rootUrl = '', filter = '', hits = null, lastQ = '';
const lib = () => window.QT2_LIB;
A.libEnqueue = (items, parentId, onEach) => { items.forEach(x => Q.push({...x, parentId, onEach, st:'chờ', p:0})); run(); };
async function run(){
  if(busy) return; busy = true;
  window.addEventListener('beforeunload', guard);
  while(true){
    const it = Q.find(x => x.st === 'chờ'); if(!it) break;
    it.st = 'đang tải'; paintQ();
    try{
      let h = ''; try{ h = await A.fileHash(it.file); }catch(e){}
      const k = A.knownFile && A.knownFile(h);
      const twin = h && Q.find(x => x !== it && x.hash === h && x.url);
      if(k || twin){ it.hash = h; it.url = (k && k.url) || twin.url; it.id = (k && k.fid) || twin.id; it.st = 'trùng'; it.txt = 'trùng nội dung với ' + ((k && k.name) || twin.file.name) + ' – không tải lại'; it.p = 1;
        if(it.onEach) try{ await it.onEach(it, {id:it.id, name:it.file.name, url:it.url, dup:true}); }catch(e){} paintQ(); continue; }
      it.hash = h;
      let up = it.file;
      if(A.ls.get('lib.compress', true) && /\.(pdf|jpe?g)$/i.test(it.file.name) && it.file.size > 1.5e6){
        it.st = 'đang nén'; paintQ();
        const c = await A.compressFile(it.file, {onPage:(i, n) => { it.cp = `${i}/${n} trang`; paintQ(); }});
        up = c.file; if(c.after < c.before) it.txt = `nén ${A.fmtSize(c.before)} → ${A.fmtSize(c.after)}`;
        it.st = 'đang tải'; it.cp = ''; paintQ();
      }
      it.sent = up.size;
      const r = await lib().upload(up, it.parentId, it.rel, p => { it.p = p; paintQ(); });
      it.id = r.id; it.url = r.url;
      if(h) A.save('filehash', A.hashKey(h), {name:it.file.name, url:r.url, fid:r.id, size:it.file.size, folder:[it.base, it.rel].filter(Boolean).join('/'), hash:h, at:new Date().toISOString()}).catch(() => {});
      const meta = {id:r.id, name:it.file.name, path:[it.base, it.rel].filter(Boolean).join('/'), url:r.url};
      if(TXT.test(it.file.name) && it.file.size < 150e6){
        it.st = 'đọc chữ'; paintQ();
        const pre = it.txt ? it.txt + ' · ' : '';
        try{ const x = await A.extractText(it.file); if(x.text && x.text.replace(/\s|\[Trang \d+\]/g, '').length > 40){ await lib().saveText(meta, x.text); it.txt = pre + (x.pages ? `${x.pages} trang` : 'có chữ'); } else it.txt = pre + 'scan – cần OCR'; }catch(e){ it.txt = pre + 'không đọc được chữ'; }
      }
      it.st = 'xong'; it.p = 1;
      if(it.onEach) try{ await it.onEach(it, meta); }catch(e){ console.warn(e); }
    }catch(e){ it.st = 'lỗi'; it.err = e.message || String(e.code || e); A.reportFailed && A.reportFailed([{file:it.file, name:it.file.name, size:it.file.size, folder:'Thư viện/' + [it.base, it.rel].filter(Boolean).join('/'), why:it.err}]); }
    paintQ();
    if(!Q.some(x => x.st === 'chờ') && cur) load(cur.id, true);
  }
  busy = false; window.removeEventListener('beforeunload', guard); paintQ();
}
const guard = e => { e.preventDefault(); e.returnValue = ''; };
function pill(){
  let p = document.getElementById('uppill'); const left = Q.filter(x => x.st !== 'xong' && x.st !== 'lỗi').length;
  if(!left && !Q.some(x => x.st === 'lỗi')){ if(p) p.remove(); return; }
  if(!p){ p = document.createElement('button'); p.id = 'uppill'; p.className = 'uppill'; p.onclick = () => App.go('tai-lieu/thu-vien'); document.body.appendChild(p); }
  const bytes = Q.reduce((s, x) => s + x.file.size, 0), sent = Q.reduce((s, x) => s + x.file.size * (x.st === 'xong' ? 1 : x.p || 0), 0);
  p.textContent = left ? `⬆ Đang tải lên Drive: còn ${left} tệp · ${bytes ? Math.round(sent / bytes * 100) : 0}%` : '⚠ Có tệp tải lỗi – bấm để xem';
}
function paintQ(){
  pill();
  const box = document.getElementById('libq'); if(!box) return;
  const done = Q.filter(x => x.st === 'xong').length, total = Q.length;
  const bytes = Q.reduce((s, x) => s + x.file.size, 0), sent = Q.reduce((s, x) => s + x.file.size * (x.st === 'xong' ? 1 : x.p || 0), 0);
  box.innerHTML = total ? `<div class="row"><b>${done}/${total} tệp</b><span class="sp" style="flex:1"></span><small>${A.fmtSize(sent)} / ${A.fmtSize(bytes)}</small></div><div class="bar"><i style="width:${bytes ? Math.round(sent / bytes * 100) : 0}%"></i></div>
    <ul class="qlist">${Q.slice(-60).reverse().map(x => `<li class="${x.st === 'lỗi' ? 'err' : x.st === 'xong' ? 'ok' : ''}"><span title="${esc((x.rel ? x.rel + '/' : '') + x.file.name)}">${esc(x.file.name)}</span><small>${x.st === 'đang tải' ? Math.round(x.p * 100) + '%' : esc(x.st) + (x.cp ? ' ' + esc(x.cp) : '')}${x.txt ? ' · ' + esc(x.txt) : ''}${x.err ? ' · ' + esc(x.err) : ''}</small></li>`).join('')}</ul>
    ${Q.some(x => x.st === 'lỗi') ? '<button class="btn sm" id="qretry">Tải lại các tệp lỗi</button>' : ''}${!busy && done === total ? ' <button class="btn sm" id="qclear">Xóa danh sách</button>' : ''}` : '<p class="mut" style="margin:0">Chưa có tệp đang tải. Kéo thả tệp hoặc cả thư mục vào khung bên trái.</p>';
  const r = document.getElementById('qretry'); if(r) r.onclick = () => { Q.forEach(x => { if(x.st === 'lỗi'){ x.st = 'chờ'; x.err = ''; x.p = 0; } }); run(); };
  const c = document.getElementById('qclear'); if(c) c.onclick = () => { Q.length = 0; paintQ(); };
}
/* in-page viewer: Drive renders PDF, Word, Excel, PowerPoint, images… without downloading */
const VCACHE = new Map();
A.preview = async f => {
  const L = lib();
  const drive = `<a class="btn" href="${esc(f.url || ('https://drive.google.com/file/d/' + f.id + '/view'))}" target="_blank" rel="noopener">Mở bằng Google Drive ↗</a>`;
  const m = A.modal({title:f.name || 'Tài liệu', wide:true, body:`<div id="pvb" style="min-height:60vh;display:flex;flex-direction:column;gap:8px"><div class="loading">Đang mở tài liệu…</div></div>`, foot:`${drive}<span style="flex:1"></span><span id="pvdl"></span><button class="btn pri" data-x>Đóng</button>`});
  const d = m.el.querySelector('.modal'); if(d) d.style.maxWidth = '1240px';
  const box = m.el.querySelector('#pvb');
  if(!L || !L.canStream){
    box.innerHTML = `<iframe src="https://drive.google.com/file/d/${encodeURIComponent(f.id)}/preview" style="width:100%;height:74vh;border:0;border-radius:8px;background:var(--soft)" title="${esc(f.name || '')}"></iframe><p class="mut" style="margin:0">Nếu khung hiện “Allow Google Drive access to your necessary cookies” hoặc đứng ở trạng thái đang tải: bấm “Mở bằng Google Drive” ở dưới. Cập nhật Code.gs phiên bản 4 để xem trực tiếp trong trang, không cần cookie hay quyền Drive.</p>`;
    return;
  }
  try{
    let meta = f.size && f.mime ? f : await L.meta(f.id);
    const name = meta.name || f.name || '', size = meta.size || 0, mime = meta.mime || '';
    const ext = (name.split('.').pop() || '').toLowerCase();
    if(/google-apps/.test(mime)){ box.innerHTML = `<div class="empty">Đây là tệp Google (Docs/Sheets) – mở bằng Google Drive.</div>`; return; }
    const known = /^(pdf|png|jpe?g|gif|webp|bmp|svg|docx|xlsx|xlsm|xls|csv|txt|md|json|xml|html?)$/.test(ext);
    if(!known){ box.innerHTML = `<div class="empty">Định dạng .${esc(ext)} không xem trực tiếp được trên trình duyệt (bản vẽ CAD, tệp nén…).<br>Bấm “Mở bằng Google Drive” hoặc tải về.</div>`; return; }
    if(size > 150e6 && !await A.confirm(`Tệp nặng ${A.fmtSize(size)} – tải để xem có thể mất vài phút. Tiếp tục?`, 'Tiếp tục')){ box.innerHTML = '<div class="empty">Đã hủy. Có thể mở bằng Google Drive.</div>'; return; }
    let blob = VCACHE.get(f.id);
    if(!blob){
      box.innerHTML = `<div style="margin:auto;width:min(420px,90%)"><p style="margin:0 0 6px">Đang tải ${esc(name)} (${A.fmtSize(size)})…</p><div class="bar"><i id="pvp" style="width:0%"></i></div></div>`;
      blob = await L.download(f.id, size, p => { const e = m.el.querySelector('#pvp'); if(e) e.style.width = Math.round(p * 100) + '%'; });
      if(blob.size < 80e6){ VCACHE.set(f.id, blob); if(VCACHE.size > 6) VCACHE.delete(VCACHE.keys().next().value); }
    }
    if(!m.el.isConnected) return;
    const typed = new Blob([blob], {type: ext === 'pdf' ? 'application/pdf' : /^(png|jpe?g|gif|webp|bmp)$/.test(ext) ? 'image/' + (ext === 'jpg' ? 'jpeg' : ext) : ext === 'svg' ? 'image/svg+xml' : (mime || 'application/octet-stream')});
    const url = URL.createObjectURL(typed);
    m.el.querySelector('#pvdl').innerHTML = `<a class="btn" href="${url}" download="${esc(name)}">⬇ Tải về</a>`;
    if(ext === 'pdf') box.innerHTML = `<iframe src="${url}" style="width:100%;height:76vh;border:0;border-radius:8px" title="${esc(name)}"></iframe>`;
    else if(/^(png|jpe?g|gif|webp|bmp|svg)$/.test(ext)) box.innerHTML = `<div style="overflow:auto;max-height:76vh;text-align:center"><img src="${url}" alt="${esc(name)}" style="max-width:100%;cursor:zoom-in" onclick="this.style.maxWidth=this.style.maxWidth?'':'none'"></div>`;
    else if(ext === 'docx'){ await A.script('assets/vendor/mammoth.browser.min.js'); const r = await window.mammoth.convertToHtml({arrayBuffer:await blob.arrayBuffer()}); box.innerHTML = `<div class="docview" style="overflow:auto;max-height:76vh;padding:16px 22px;background:#fff;color:#111;border-radius:8px;line-height:1.5">${r.value}</div>`; }
    else if(/^(xlsx|xlsm|xls|csv)$/.test(ext)){
      await A.script(App.xlsxSrc());
      const wb = window.XLSX.read(await blob.arrayBuffer(), {type:'array'});
      const show = n => { box.querySelector('#xs').innerHTML = window.XLSX.utils.sheet_to_html(wb.Sheets[n], {editable:false}); box.querySelectorAll('[data-sh]').forEach(b => b.classList.toggle('on', b.dataset.sh === n)); };
      box.innerHTML = `<div class="chips">${wb.SheetNames.map(n => `<button class="chip" data-sh="${esc(n)}">${esc(n)}</button>`).join('')}</div><div id="xs" class="xlview" style="overflow:auto;max-height:70vh;background:#fff;color:#111;border-radius:8px"></div>`;
      box.querySelectorAll('[data-sh]').forEach(b => b.onclick = () => show(b.dataset.sh)); show(wb.SheetNames[0]);
    }
    else if(/^(txt|md|json|xml|csv|html?)$/.test(ext)) box.innerHTML = `<pre style="overflow:auto;max-height:76vh;white-space:pre-wrap;margin:0">${esc((await blob.text()).slice(0, 2e6))}</pre>`;
    m.el.addEventListener('click', e => { if(e.target.closest('[data-x]')) setTimeout(() => URL.revokeObjectURL(url), 60000); });
  }catch(e){ box.innerHTML = `<div class="empty">Không mở được: ${esc(e.message || e.code || e)}<br>Bấm “Mở bằng Google Drive”.</div>`; }
};
let quota = null;
async function loadQuota(){ try{ const q = await lib().quota(); if(q && q.ok){ quota = q; paintQuota(); } }catch(e){} }
function paintQuota(){
  const b = document.getElementById('libquota'); if(!b) return;
  if(!quota){ b.hidden = true; return; } b.hidden = false;
  const free = quota.limit ? quota.limit - quota.used : 0, pct = quota.limit ? quota.used / quota.limit : 0;
  b.innerHTML = quota.limit ? `<div class="row"><b>Dung lượng Drive</b><span style="flex:1"></span><small>${A.fmtSize(quota.used)} / ${A.fmtSize(quota.limit)}</small></div><div class="bar"><i style="width:${Math.min(100, Math.round(pct * 100))}%;${pct > .9 ? 'background:var(--red)' : pct > .75 ? 'background:var(--ochre)' : ''}"></i></div><small class="${pct > .9 ? '' : 'mut'}" style="${pct > .9 ? 'color:var(--red)' : ''}">Còn trống ${A.fmtSize(free)}</small>` : `<b>Dung lượng Drive</b><br><small class="mut">Đã dùng ${A.fmtSize(quota.used)} (không giới hạn)</small>`;
}
async function load(id, quiet){
  const box = document.getElementById('libt'); if(!box) return;
  if(!quiet) box.innerHTML = '<div class="loading">Đang đọc thư mục trên Drive…</div>';
  try{ const j = await lib().ls(id); cur = j; rootUrl = j.rootUrl; if(!crumbs[0].id) crumbs[0].id = j.rootId; paintT(); }
  catch(e){ const m = String(e.message || e.code); box.innerHTML = /permission|quyền|authoriz/i.test(m) ? `<div class="empty"><b>Apps Script chưa được cấp quyền dùng Drive / gửi yêu cầu.</b><br>Trong Apps Script: chọn hàm <b>capQuyen</b> → ▷ Chạy → Xem xét quyền → Cho phép. Rồi tải lại trang này.<br><small class="mut">${esc(m.slice(0, 220))}</small></div>` : `<div class="empty">Không đọc được thư mục: ${esc(m)}</div>`; }
}
function paintT(){
  const box = document.getElementById('libt'); if(!box || !cur) return;
  A.$('#crumbs').innerHTML = crumbs.map((c, i) => `<a href="#tai-lieu/thu-vien" data-c="${i}">${esc(c.name)}</a>`).join(' <span class="mut">›</span> ');
  A.$$('#crumbs [data-c]').forEach(a => a.onclick = e => { e.preventDefault(); crumbs = crumbs.slice(0, +a.dataset.c + 1); A.ls.set('lib.crumbs', crumbs); load(crumbs[crumbs.length - 1].id); });
  const f = filter.toLowerCase();
  const items = cur.items.filter(x => !f || x.name.toLowerCase().includes(f));
  const nF = cur.items.filter(x => x.t === 'f').length, size = cur.items.reduce((s, x) => s + (x.size || 0), 0);
  A.$('#libsum').textContent = `${cur.items.length - nF} thư mục · ${nF} tệp · ${A.fmtSize(size)}`;
  box.innerHTML = items.length ? `<table class="stack lib"><thead><tr><th>Tên</th><th class="num">Dung lượng</th><th>Cập nhật</th><th>Chữ để tra cứu</th><th></th></tr></thead><tbody>${items.map(x => x.t === 'd'
    ? `<tr class="dir" data-d="${esc(x.id)}" data-n="${esc(x.name)}"><td data-l="Tên" colspan="4"><span class="ic">📁</span><b>${esc(x.name)}</b></td><td><a class="btn sm" href="${esc(x.url)}" target="_blank" rel="noopener" title="Mở thư mục trên Google Drive">Drive ↗</a></td></tr>`
    : `<tr><td data-l="Tên"><span class="ic">${ICON(x)}</span><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.name)}</a></td><td class="num" data-l="Dung lượng">${A.fmtSize(x.size)}</td><td class="dt" data-l="Cập nhật">${A.fmt((x.mod || '').slice(0, 10))}</td>
      <td data-l="Chữ">${x.text ? `<span class="tag ok">✓ ${x.text > 1e6 ? (x.text / 1e6).toFixed(1) + ' tr' : (x.text >= 1e3 ? Math.round(x.text / 1e3) + 'k' : x.text)} ký tự</span>` : /pdf|image/.test(x.mime) ? `<button class="btn sm" data-o="${esc(x.id)}" title="Google OCR đọc chữ từ bản scan/ảnh">Đọc chữ (OCR)</button>` : '<small class="mut">—</small>'}</td>
      <td><button class="btn sm pri" data-v="${esc(x.id)}">Xem</button> <a class="btn sm" href="${esc(x.url)}" target="_blank" rel="noopener" title="Mở trong tab mới">↗</a> <button class="btn sm" data-x="${esc(x.id)}" data-n="${esc(x.name)}" aria-label="Xóa">✕</button></td></tr>`).join('')}</tbody></table>`
    : `<div class="empty">${f ? 'Không có tệp khớp bộ lọc.' : 'Thư mục trống. Kéo thả tệp/thư mục vào đây, hoặc bấm “Tải tệp lên”.'}${!f && crumbs.length === 1 ? '<br><button class="btn" id="mkstd" style="margin-top:10px;white-space:normal;height:auto">Tạo cấu trúc thư mục chuẩn (Part I–V, Bản vẽ, HSNL…)</button>' : ''}</div>`;
  box.querySelectorAll('[data-d]').forEach(r => r.onclick = e => { if(e.target.closest('a')) return; crumbs.push({id:r.dataset.d, name:r.dataset.n}); A.ls.set('lib.crumbs', crumbs); filter = ''; A.$('#lf').value = ''; load(r.dataset.d); });
  box.querySelectorAll('[data-v]').forEach(b => b.onclick = () => A.preview(cur.items.find(i => i.id === b.dataset.v)));
  box.querySelectorAll('[data-o]').forEach(b => b.onclick = async () => { const x = cur.items.find(i => i.id === b.dataset.o); b.disabled = true; b.textContent = 'Đang OCR…'; try{ const r = await lib().ocr({...x, path:crumbs.slice(1).map(c => c.name).join('/')}); A.toast(r.len > 30 ? `Đã đọc được ${r.len.toLocaleString('vi')} ký tự` : 'Google OCR không đọc được chữ trong tệp này (bản vẽ/ảnh mờ). Có thể nhờ Claude đọc trực tiếp.', 4500); load(cur.id, true); }catch(e){ b.disabled = false; b.textContent = 'Đọc chữ (OCR)'; A.toast('OCR lỗi: ' + (e.message || e.code), 4500); } });
  box.querySelectorAll('[data-x]').forEach(b => b.onclick = async () => { if(!await A.confirm(`Chuyển “${b.dataset.n}” vào Thùng rác của Google Drive? (Khôi phục được trong 30 ngày.)`, 'Xóa')) return; try{ await lib().trash(b.dataset.x); load(cur.id, true); }catch(e){ A.toast('Không xóa được: ' + (e.message || e.code)); } });
  const ms = A.$('#mkstd'); if(ms) ms.onclick = async () => { ms.disabled = true; ms.textContent = 'Đang tạo…'; try{ for(const n of STD) await lib().mkdir(cur.id, n); load(cur.id); }catch(e){ A.toast('Lỗi: ' + (e.message || e.code)); } };
}
function paintHits(){
  const box = A.$('#libs'); if(!box) return;
  if(hits === null){ box.innerHTML = ''; return; }
  box.onclick = e => { const a = e.target.closest('[data-pv]'); if(a && !e.ctrlKey && !e.metaKey){ e.preventDefault(); A.preview({id:a.dataset.pv, name:a.textContent, url:a.href}); } };
  box.innerHTML = hits === 'loading' ? '<div class="loading">Đang tìm trong toàn bộ thư viện…</div>' : hits.length ? `<p class="mut" style="margin:0">${hits.length} tệp có “${esc(lastQ)}”</p>${hits.map(h => `<div class="hit"><a href="${esc(h.url)}" data-pv="${esc(h.id)}" target="_blank" rel="noopener"><b>${esc(h.name)}</b></a>${h.page ? ` <span class="tag">tr. ${h.page}</span>` : ''}<br><small class="mut">${esc(h.path || '')}</small>${h.snippet ? `<p>${esc(h.snippet.replace(/\[Trang \d+\]/g, ' '))}</p>` : ''}</div>`).join('')}` : `<p class="mut">Không tìm thấy “${esc(lastQ)}”. Bản scan chưa OCR và bản vẽ không tra cứu chữ được.</p>`;
}
A.register('thu-vien', {async render(el){
  await A.script('assets/extract.js');
  const L = lib();
  el.innerHTML = `<div class="vhead"><div><h1>Thư viện hồ sơ hợp đồng</h1><p>Toàn bộ tài liệu hợp đồng (Part I–V, bản vẽ, hình ảnh, bản scan, HSNL, hồ sơ thanh toán…) nằm trên Google Drive của phòng, giữ nguyên tệp gốc, không giới hạn dung lượng mỗi tệp. Bấm tên tệp để mở ngay trên trình duyệt.</p></div></div><div id="libwrap"></div>`;
  const W = A.$('#libwrap', el);
  if(!L){ W.innerHTML = `<section class="panel"><div class="empty">Thư viện Google Drive có trên bản web của phòng (GitHub). Ở bản này dùng mục <a href="#tai-lieu/nhap">Nhập dữ liệu</a>.</div></section>`; return; }
  if(!window.QT2_SCRIPT_V){ W.innerHTML = '<div class="loading">Đang kết nối Google Drive…</div>'; for(let i = 0; i < 100 && !window.QT2_SCRIPT_V; i++) await new Promise(r => setTimeout(r, 200)); if(!el.isConnected) return; }
  if(!L.ok){ W.innerHTML = `<section class="panel"><h2>Cần cập nhật Apps Script (Code.gs phiên bản 2)</h2><p>Kho dữ liệu vẫn chạy bình thường. Để tải tệp không giới hạn dung lượng và xem thư viện: mở Google Sheet “QT2 Contract Desk – dữ liệu chung” → Extensions → Apps Script → dán đè Code.gs mới → Lưu → Deploy → Manage deployments → bút chì → Version: New version → Deploy, cấp quyền khi được hỏi. Sau đó tải lại trang này.</p></section>`; return; }
  W.innerHTML = `<div class="grid"><section class="panel c9" id="drop"><header><nav id="crumbs" class="crumbs"></nav><span class="sp"></span><small class="mut" id="libsum"></small></header>
    <div class="row"><label class="btn pri">⬆ Tải tệp lên<input type="file" id="fin" multiple hidden></label><label class="btn">📁 Tải cả thư mục<input type="file" id="din" webkitdirectory multiple hidden></label><button class="btn" id="nd">+ Thư mục mới</button><button class="btn" id="rf" title="Tải lại">⟳</button><label class="row" style="gap:6px;font-size:13.5px;cursor:pointer" title="PDF scan & ảnh JPG lớn được nén về ~150 dpi, giữ màu"><input type="checkbox" id="cmp" ${A.ls.get('lib.compress', true) ? 'checked' : ''}> Nén bản scan</label><span style="flex:1"></span><input class="f" id="lf" placeholder="Lọc theo tên trong thư mục này" style="width:230px"><a class="btn" id="drv" target="_blank" rel="noopener">Mở trên Drive ↗</a></div>
    <div id="libt" class="tbox" style="max-height:66vh"></div><div class="dropmask">Thả để tải lên thư mục này</div></section>
   <aside class="c3" style="display:flex;flex-direction:column;gap:12px">
    <section class="panel"><header><h2>Tìm trong nội dung</h2></header><form id="sf" class="row"><input class="f" id="sq" placeholder="VD: Hold point, retention, 4.4…" style="flex:1"><button class="btn pri">Tìm</button></form><div id="libs" class="hits"></div></section>
    <section class="panel" id="libquota" hidden></section>
    <section class="panel"><header><h2>Đang tải lên</h2></header><div id="libq"></div></section>
    <section class="panel howto"><header><h2>Lưu ý</h2></header><ul class="notes">
     <li><b>Nén bản scan</b> (bật mặc định): PDF scan và ảnh JPG lớn được chuyển về ~150 dpi, giữ màu – mộc đỏ, chữ ký vẫn rõ, nhẹ đi 3–8 lần. PDF có chữ giữ nguyên. Bỏ tích khi cần giữ độ nét gốc (bản vẽ chi tiết).</li>
     <li>Tệp lớn được chia nhỏ 8 MB/lần gửi – chỉ giới hạn bởi dung lượng Google Drive. Đừng đóng trang khi đang tải.</li>
     <li>PDF/Word/Excel được đọc chữ ngay trên máy để tra cứu. Bản scan và ảnh: bấm “Đọc chữ (OCR)”. Bản vẽ giữ nguyên để mở xem.</li>
     <li><b>Part V</b>: tải vào thư mục “Part V” rồi nhắn Claude “đã nạp Part V” – Claude đọc từ Drive, phân tích và cập nhật dữ liệu tra cứu, ma trận, cảnh báo.</li>
     <li>Thư mục rất lớn (nhiều GB): kéo thẳng vào thư mục này trên Google Drive (nút “Mở trên Drive”) – trang tự hiện tệp.</li>
     <li>Đồng nghiệp mở được tệp khi thư mục gốc đã được chia sẻ cho email của họ trên Drive.</li></ul></section></aside></div>`;
  const parent = () => cur ? cur.id : '';
  const enqueue = async arr => { if(!arr.length) return;
    if(cur){
      /* skip files already in Drive at the same relative path (also inside sub-folders) – lets an interrupted folder upload resume */
      const have = new Set(cur.items.filter(i => i.t === 'f').map(i => i.name));
      const tops = [...new Set(arr.filter(x => x.rel).map(x => x.rel.split('/')[0]))];
      if(tops.length){
        A.toast('Đang kiểm tra các tệp đã có trên Drive…', 2500);
        const walk = async (id, path, depth) => { const j = await lib().ls(id); for(const it of j.items){ const pth = path ? path + '/' + it.name : it.name; if(it.t === 'f') have.add(pth); else if(depth < 12) await walk(it.id, pth, depth + 1); } };
        try{ for(const t of tops){ const d = cur.items.find(i => i.t === 'd' && i.name === t); if(d) await walk(d.id, t, 0); } }catch(e){ console.warn('dedupe', e); }
      }
      const dup = arr.filter(x => have.has((x.rel ? x.rel + '/' : '') + x.file.name));
      if(dup.length){ arr = arr.filter(x => !dup.includes(x)); A.toast(`Bỏ qua ${dup.length} tệp đã có trên Drive (cùng tên, cùng thư mục) – chỉ tải ${arr.length} tệp còn thiếu.`, 6000); if(!arr.length) return; }
    }
    const total = arr.reduce((s, x) => s + x.file.size, 0);
    if(quota && quota.limit && total > quota.limit - quota.used && !await A.confirm(`Bộ tệp nặng ${A.fmtSize(total)} nhưng Drive chỉ còn ${A.fmtSize(quota.limit - quota.used)}. Bật “Nén bản scan” có thể giảm 3–8 lần với PDF scan. Vẫn tải lên? Tệp nào vượt dung lượng sẽ báo lỗi.`, 'Vẫn tải lên')) return; A.libEnqueue(arr.map(x => ({file:x.file, rel:x.rel, base:crumbs.slice(1).map(c => c.name).join('/')})), parent()); A.toast(`Đã xếp ${arr.length} tệp vào hàng chờ tải lên`); };
  A.$('#fin', el).onchange = e => { enqueue([...e.target.files].map(file => ({file, rel:''}))); e.target.value = ''; };
  A.$('#din', el).onchange = e => { enqueue([...e.target.files].map(file => ({file, rel:(file.webkitRelativePath || '').split('/').slice(0, -1).join('/')}))); e.target.value = ''; };
  A.$('#nd', el).onclick = async () => { const n = prompt('Tên thư mục mới'); if(!n) return; try{ await L.mkdir(parent(), n.trim()); load(parent(), true); }catch(e){ A.toast('Lỗi: ' + (e.message || e.code)); } };
  A.$('#rf', el).onclick = () => { load(parent()); loadQuota(); };
  A.$('#cmp', el).onchange = e => A.ls.set('lib.compress', e.target.checked);
  A.$('#lf', el).oninput = e => { filter = e.target.value; paintT(); };
  A.$('#drv', el).onclick = e => { const u = cur && crumbs.length > 1 ? `https://drive.google.com/drive/folders/${cur.id}` : rootUrl; if(!u){ e.preventDefault(); return; } e.currentTarget.href = u; };
  A.$('#sf', el).onsubmit = async e => { e.preventDefault(); lastQ = A.$('#sq', el).value.trim(); if(!lastQ) return; hits = 'loading'; paintHits(); try{ hits = (await L.search(lastQ)).hits || []; }catch(err){ hits = []; A.toast('Tìm lỗi: ' + (err.message || err.code)); } paintHits(); };
  const drop = A.$('#drop', el);
  drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('drag'); });
  drop.addEventListener('dragleave', e => { if(!drop.contains(e.relatedTarget)) drop.classList.remove('drag'); });
  drop.addEventListener('drop', async e => { e.preventDefault(); drop.classList.remove('drag'); enqueue(await A.droppedFiles(e.dataTransfer)); });
  load(crumbs[crumbs.length - 1].id); paintQ(); paintHits(); loadQuota();
}});
}
