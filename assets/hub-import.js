/* Đọc file tải lên (Excel, CSV, P6 .xer, PDF, Word), tự nhận ra bảng và cột, cập nhật dữ liệu, lưu file gốc */
{
const A = App, esc = A.esc, $ = A.$;
if(!A.COLS.includes('uplog')) A.COLS.push('uplog');

/* ---------- chuẩn hóa ---------- */
const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9%]+/g, ' ').trim();
A.normText = norm;
const MON = {jan:1, feb:2, mar:3, apr:4, may:5, jun:6, jul:7, aug:8, sep:9, oct:10, nov:11, dec:12};
const pad = n => String(n).padStart(2, '0');
const mk = (y, m, d) => { y = +y; m = +m; d = +d; if(y < 100) y += 2000; if(!(y > 1990 && y < 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return ''; return `${y}-${pad(m)}-${pad(d)}`; };
A.toISO = v => {
  if(v === null || v === undefined || v === '') return '';
  if(v instanceof Date && !isNaN(v)) return mk(v.getFullYear(), v.getMonth() + 1, v.getDate());
  if(typeof v === 'number'){ if(v > 20000 && v < 80000 && window.XLSX){ const d = XLSX.SSF.parse_date_code(v); return d ? mk(d.y, d.m, d.d) : ''; } return ''; }
  let s = String(v).trim().replace(/\s*[A*]$/, '').trim(); let m;
  if((m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s))) return mk(m[1], m[2], m[3]);
  if((m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/.exec(s))) return mk(m[3], m[2], m[1]);
  if((m = /^(\d{1,2})[\s\-]([A-Za-z]{3})[a-z]*[\s\-,]+(\d{2,4})/.exec(s))) return MON[m[2].toLowerCase()] ? mk(m[3], MON[m[2].toLowerCase()], m[1]) : '';
  if((m = /^([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/.exec(s))) return MON[m[1].toLowerCase()] ? mk(m[3], MON[m[1].toLowerCase()], m[2]) : '';
  if(/^\d{5}(\.\d+)?$/.test(s)) return A.toISO(+s);
  return '';
};
A.toNum = v => {
  if(v === null || v === undefined || v === '') return null;
  if(typeof v === 'number') return isFinite(v) ? v : null;
  let s = String(v).replace(/[^\d.,\-]/g, ''); if(!s || s === '-') return null;
  const lc = s.lastIndexOf(','), ld = s.lastIndexOf('.');
  if(lc >= 0 && ld >= 0) s = lc > ld ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if(lc >= 0) s = /^-?\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
  else if(ld >= 0 && /^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = parseFloat(s); return isFinite(n) ? n : null;
};
const conv = (f, v) => f.t === 'date' ? A.toISO(v) : (f.t === 'num' || f.t === 'pct') ? A.toNum(v) : String(v ?? '').trim();

/* ---------- đọc file ---------- */
function parseXER(text){
  const T = {}; let cur = null, fields = null;
  text.split(/\r?\n/).forEach(line => {
    const p = line.split('\t');
    if(p[0] === '%T'){ cur = p[1]; T[cur] = []; fields = null; }
    else if(p[0] === '%F'){ fields = p.slice(1); }
    else if(p[0] === '%R' && cur && fields){ const o = {}; fields.forEach((f, i) => { o[f] = p[i + 1] ?? ''; }); T[cur].push(o); }
  });
  return T;
}
A.readFile = async file => {
  const n = (file.name || '').toLowerCase();
  if(n.endsWith('.xer')){ const buf = await file.arrayBuffer(); let t; try{ t = new TextDecoder('utf-8', {fatal:true}).decode(buf); }catch(e){ t = new TextDecoder('windows-1252').decode(buf); } return {kind:'xer', xer:parseXER(t)}; }
  if(n.endsWith('.zip')){
    await A.script('assets/vendor/jszip.min.js');
    const dec = b => { try{ return new TextDecoder('utf-8', {fatal:true}).decode(b); }catch(e){ return new TextDecoder('windows-1252').decode(b); } };
    const zip = await JSZip.loadAsync(file, {decodeFileName:dec});
    const entries = []; zip.forEach((path, z) => entries.push({path:path.replace(/\/$/, ''), name:path.replace(/\/$/, '').split('/').pop(), dir:z.dir, size:(z._data && z._data.uncompressedSize) || 0, crc:z._data && z._data.crc32, blob:() => z.async('blob')}));
    return {kind:'zip', entries};
  }
  if(/\.(xlsx|xlsm|xls|csv)$/.test(n)){
    await A.script(A.xlsxSrc());
    const wb = XLSX.read(await file.arrayBuffer(), {type:'array', raw:false, cellDates:false});
    return {kind:'sheet', sheets:wb.SheetNames.map(s => ({name:s, rows:XLSX.utils.sheet_to_json(wb.Sheets[s], {header:1, raw:true, defval:'', blankrows:false})})).filter(s => s.rows.length)};
  }
  await A.script('assets/extract.js?v=' + A.V);
  try{ const t = await A.extractText(file, {maxPages:60}); return {kind:'text', text:t.text || '', scanned:!!t.scanned, unsupported:!!t.unsupported}; }
  catch(e){ return {kind:'text', text:'', scanned:true, error:e.message}; }
};

/* ---------- mẫu bảng nhận file ---------- */
A.SCHEMAS = {};
A.importSchema = (id, s) => { A.SCHEMAS[id] = {id, ...s}; };
const quality = (cell, syns) => { let q = 0; for(const sy of syns){ if(cell === sy) return 3; if(cell.startsWith(sy + ' ') || cell.endsWith(' ' + sy)) q = Math.max(q, 2); else if((' ' + cell + ' ').includes(' ' + sy + ' ')) q = Math.max(q, 1); } return q; };
function mapRow(cells, schema){
  const cand = [];
  schema.fields.forEach(f => cells.forEach((c, i) => { if(!c) return; const q = quality(c, f.syn.map(norm)); if(q) cand.push({k:f.k, i, q}); }));
  cand.sort((a, b) => b.q - a.q);
  const map = {}, used = new Set(); let score = 0;
  cand.forEach(c => { if(map[c.k] !== undefined || used.has(c.i)) return; map[c.k] = c.i; used.add(c.i); score += c.q; });
  const reqOk = (schema.required || []).every(g => g.some(k => map[k] !== undefined));
  return {map, score, reqOk};
}
A.detectSheet = (sheet, schema) => {
  let best = null;
  for(let r = 0; r < Math.min(30, sheet.rows.length); r++){
    const cells = sheet.rows[r].map(norm); if(cells.filter(Boolean).length < 2) continue;
    const m = mapRow(cells, schema);
    if(!best || m.score > best.score || (m.reqOk && !best.reqOk)) best = {...m, header:r};
  }
  return best;
};
A.detectFile = (data, prefer) => {
  if(data.kind === 'xer') return {schema:'sched', xer:true};
  if(data.kind !== 'sheet') return null;
  let best = null;
  Object.values(A.SCHEMAS).forEach(s => data.sheets.forEach((sh, si) => {
    const d = A.detectSheet(sh, s); if(!d) return;
    const norm1 = d.score / (3 * s.fields.length) + (d.reqOk ? 1 : 0) + (prefer === s.id ? .3 : 0);
    if(!best || norm1 > best.n) best = {schema:s.id, sheet:si, ...d, n:norm1};
  }));
  return best && best.reqOk ? best : (best ? {...best, weak:true} : null);
};
A.rowsFrom = (sheet, header, map, schema) => {
  const out = [];
  sheet.rows.slice(header + 1).forEach(r => {
    const o = {}; let any = false;
    schema.fields.forEach(f => { const i = map[f.k]; if(i === undefined || i === '' || i === null) return; const v = conv(f, r[+i]); if(v !== '' && v !== null) any = true; o[f.k] = v; });
    if(any && (schema.required || []).every(g => g.some(k => o[k] !== '' && o[k] !== null && o[k] !== undefined))) out.push(o);
  });
  return out;
};

/* ---------- ghi hàng loạt, lưu file gốc, nhật ký ---------- */
A.batchWrite = async (ops, label) => {
  if(!A.db) throw new Error('Chưa kết nối kho dữ liệu');
  const now = new Date().toISOString();
  ops = ops.map(o => o.op === 'delete' ? o : {...o, data:{...o.data, updatedAt:now}});
  const CH = 150;
  for(let i = 0; i < ops.length; i += CH){
    const part = ops.slice(i, i + CH);
    if(ops.length > CH) A.toast(`${label || 'Đang lưu'}: ${Math.min(i + CH, ops.length)}/${ops.length}`, 1500);
    if(A.db.batch) await A.db.batch(part);
    else for(const o of part){ if(o.op === 'delete') await A.db.doc(o.path).delete(); else await A.db.doc(o.path).set(o.data); }
  }
};
A.saveOriginal = async (file, folder) => { const r = await A.uploadFiles([file], folder); return r[0] || null; };
A.logUpload = async o => { try{ await A.save('uplog', null, {...o, at:new Date().toISOString()}); }catch(e){} };
A.downloadTemplate = async id => {
  const s = A.SCHEMAS[id]; if(!s) return;
  try{ await A.script(A.xlsxSrc()); }catch(e){ return A.toast('Không tải được thư viện Excel'); }
  const head = s.fields.map(f => f.l), ex = s.fields.map(f => s.example ? (s.example[f.k] ?? '') : '');
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([head, ex]), 'Mau');
  XLSX.writeFile(wb, `Mau ${s.label}.xlsx`.replace(/[\\/:*?"<>|]/g, '-'));
};

/* ---------- hộp thoại cập nhật từ một file ---------- */
A.openImport = async (file, opt = {}) => {
  A.toast(`Đang đọc ${file.name}…`, 1800);
  let data; try{ data = await A.readFile(file); }catch(e){ return A.toast('Không đọc được file: ' + (e.message || e), 4200); }
  if(data.kind === 'text') return A.openDocFile(file, data, opt);
  if(data.kind === 'zip') return A.openZip(file, data);
  if(data.kind === 'sheet' && !opt.generic && A.matchProfile){ const p = A.matchProfile(data); if(p) return A.openProfile(file, data, p); }
  if(data.kind === 'xer'){ const s = A.SCHEMAS.sched; if(s && s.applyXer) return s.applyXer(file, data.xer); return; }
  const det = A.detectFile(data, opt.target) || {schema:opt.target || Object.keys(A.SCHEMAS)[0], sheet:0, header:0, map:{}};
  let sid = opt.target && A.SCHEMAS[opt.target] && det.schema !== opt.target ? opt.target : det.schema;
  let si = det.sheet || 0, header = det.header || 0, map = det.map || {};
  if(sid !== det.schema){ const d = A.detectSheet(data.sheets[si], A.SCHEMAS[sid]); if(d){ header = d.header; map = d.map; } }
  const m = A.modal({title:`Cập nhật từ file: ${file.name}`, wide:true, body:`<div class="imp"><div class="row imp-top"><label class="fl"><span>Đưa vào bảng</span><select class="f" data-s>${Object.values(A.SCHEMAS).map(s => `<option value="${s.id}">${esc(s.label)}</option>`).join('')}</select></label>
      <label class="fl"><span>Trang tính</span><select class="f" data-sh>${data.sheets.map((s, i) => `<option value="${i}">${esc(s.name)} (${s.rows.length} dòng)</option>`).join('')}</select></label>
      <label class="fl"><span>Dòng tiêu đề</span><input class="f" type="number" min="1" data-h style="width:90px"></label></div>
    <div data-msg></div><h3>Cột trong file ↔ cột trong bảng</h3><div class="form imp-map" data-map></div><h3>Xem trước</h3><div class="tbox" style="max-height:240px"><table data-pv></table></div><div data-opt class="row"></div>
    <label class="row"><input type="checkbox" data-keep checked> Lưu file gốc vào Thư viện (thư mục “Trang web/Tải lên”)</label></div>`,
    foot:`<button class="btn" data-x>Hủy</button><button class="btn" data-tpl>File mẫu</button><button class="btn pri" data-ok>Cập nhật</button>`});
  const S = () => A.SCHEMAS[sid], sh = () => data.sheets[si];
  const optVals = {};
  const paint = () => {
    $('[data-s]', m.el).value = sid; $('[data-sh]', m.el).value = si; $('[data-h]', m.el).value = header + 1;
    const hdr = sh().rows[header] || [];
    $('[data-map]', m.el).innerHTML = S().fields.map(f => `<label class="fl"><span>${esc(f.l)}${(S().required || []).some(g => g.length === 1 && g[0] === f.k) ? ' *' : ''}</span><select class="f" data-f="${f.k}"><option value="">— không có —</option>${hdr.map((h, i) => `<option value="${i}" ${String(map[f.k]) === String(i) ? 'selected' : ''}>${esc(String(h || `Cột ${i + 1}`)).slice(0, 60)}</option>`).join('')}</select></label>`).join('');
    const rows = A.rowsFrom(sh(), header, map, S());
    const shown = S().fields.filter(f => map[f.k] !== undefined && map[f.k] !== '');
    $('[data-pv]', m.el).innerHTML = `<thead><tr>${shown.map(f => `<th>${esc(f.l)}</th>`).join('')}</tr></thead><tbody>${rows.slice(0, 6).map(r => `<tr>${shown.map(f => `<td>${esc(f.t === 'date' ? A.fmt(r[f.k]) : r[f.k] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody>`;
    const ok = (S().required || []).every(g => g.some(k => map[k] !== undefined && map[k] !== ''));
    $('[data-msg]', m.el).innerHTML = ok ? `<div class="alert soon" style="background:var(--teal2);border-color:var(--teal)"><div>Web nhận ra file này là <b>${esc(S().label)}</b> – <b>${rows.length}</b> dòng hợp lệ.</div></div>` : `<div class="alert"><div>Chưa đủ cột bắt buộc cho <b>${esc(S().label)}</b>. Chọn lại cột ở bên dưới hoặc đổi bảng.</div></div>`;
    $('[data-ok]', m.el).disabled = !ok || !rows.length; $('[data-ok]', m.el).textContent = `Cập nhật ${rows.length} dòng`;
    $('[data-opt]', m.el).innerHTML = (S().options || []).map(o => `<label class="row"><input type="checkbox" data-o="${o.k}" ${(optVals[o.k] ?? o.def) ? 'checked' : ''}> ${esc(o.l)}</label>`).join('');
  };
  m.el.addEventListener('change', e => {
    if(e.target.matches('[data-s]')){ sid = e.target.value; const d = A.detectSheet(sh(), S()); header = d ? d.header : 0; map = d ? d.map : {}; paint(); }
    else if(e.target.matches('[data-sh]')){ si = +e.target.value; const d = A.detectSheet(sh(), S()); header = d ? d.header : 0; map = d ? d.map : {}; paint(); }
    else if(e.target.matches('[data-h]')){ header = Math.max(0, (+e.target.value || 1) - 1); const d = mapRow((sh().rows[header] || []).map(norm), S()); map = d.map; paint(); }
    else if(e.target.matches('[data-f]')){ map[e.target.dataset.f] = e.target.value; paint(); }
    else if(e.target.matches('[data-o]')) optVals[e.target.dataset.o] = e.target.checked;
  });
  $('[data-tpl]', m.el).onclick = () => A.downloadTemplate(sid);
  $('[data-ok]', m.el).onclick = async () => {
    const btn = $('[data-ok]', m.el); btn.disabled = true; btn.textContent = 'Đang cập nhật…';
    const rows = A.rowsFrom(sh(), header, map, S());
    (S().options || []).forEach(o => { if(optVals[o.k] === undefined) optVals[o.k] = o.def; });
    try{
      const keep = $('[data-keep]', m.el).checked;
      const orig = keep ? await A.saveOriginal(file, 'Tải lên/' + S().label) : null;
      const res = await S().apply(rows, {file, orig, opts:optVals, map, raw:sh()});
      await A.logUpload({name:file.name, url:orig ? orig.url : '', table:S().id, label:S().label, rows:rows.length, note:res && res.note || ''});
      m.close(); A.toast(`Đã cập nhật ${S().label}: ${res && res.n !== undefined ? res.n : rows.length} dòng`, 3600); A.refresh();
      if(S().route && opt.go !== false) A.go(S().route);
    }catch(e){ console.error(e); btn.disabled = false; btn.textContent = 'Thử lại'; A.toast('Không cập nhật được: ' + (e.message || e), 4500); }
  };
  paint();
};

/* ---------- file văn bản (PDF, Word, ảnh): nhận dạng loại hồ sơ ---------- */
A.DOC_HANDLERS = [];
A.openDocFile = async (file, data, opt = {}) => {
  if((data.scanned || (data.text || '').replace(/\s/g, '').length < 60) && /\.(pdf|jpe?g|png|webp|bmp|tiff?)$/i.test(file.name || '') && A.ocrFile){
    A.toast('File là bản scan – đang nhận dạng chữ (OCR)…', 6000);
    try{ const t = await A.ocrFile(file, 3, x => A.toast(x, 2500)); if(t.replace(/\s/g, '').length > 80) data = {...data, text:t, scanned:false, ocr:true}; }catch(e){ console.warn(e); } }
  const t = norm(data.text + ' ' + file.name);
  const ranked = A.DOC_HANDLERS.map(h => ({h, s:h.test(t, file, data)})).filter(x => x.s > 0).sort((a, b) => b.s - a.s);
  const unread = data.scanned || data.unsupported || data.text.replace(/\s/g, '').length < 60;
  const m = A.modal({title:`File: ${file.name}`, body:`${unread ? `<div class="alert soon"><div>File là bản scan hoặc ảnh – web không đọc được chữ. File vẫn được lưu; mục nào cần thông tin từ file này sẽ được ghi là <b>thiếu</b> cho tới khi có bản đọc được.</div></div>` : `<div class="alert soon" style="background:var(--teal2);border-color:var(--teal)"><div>Đã đọc ${data.text.length.toLocaleString('vi-VN')} ký tự.${ranked[0] ? ` Web nhận ra: <b>${esc(ranked[0].h.label)}</b>.` : ''}</div></div>`}
    <div class="stack2">${ranked.map((x, i) => `<button class="btn ${i ? '' : 'pri'}" data-h="${i}">${esc(x.h.action)}</button>`).join('')}<button class="btn" data-only>Chỉ lưu vào Thư viện</button></div>`, foot:`<button class="btn" data-x>Đóng</button>`});
  m.el.addEventListener('click', async e => {
    const b = e.target.closest('[data-h]'); if(b){ m.close(); ranked[+b.dataset.h].h.run(file, data, opt); }
    if(e.target.closest('[data-only]')){ m.close(); const o = await A.saveOriginal(file, 'Tải lên'); if(o){ await A.logUpload({name:file.name, url:o.url, table:'', label:'Thư viện', rows:0}); A.toast('Đã lưu vào Thư viện'); } }
  });
};

/* ---------- nút “Tải file lên” chung: nhận nhiều file, tự chuyển vào đúng bảng ---------- */
A.openUpload = () => {
  const m = A.modal({title:'Tải file lên – web tự cập nhật bảng', wide:true, body:`<div class="dz up-dz" data-dz><b>Kéo thả file vào đây</b><span class="mut">Excel, CSV, P6 (.xer), PDF, Word, ảnh, file nén .zip – không giới hạn dung lượng; file trùng nội dung được tự bỏ qua</span><input type="file" multiple data-f hidden><button class="btn pri" data-pick>Chọn file</button></div><div class="stack2" data-l style="margin-top:10px"></div>`, foot:`<button class="btn" data-x>Đóng</button>`});
  const L = $('[data-l]', m.el);
  const seen = new Map();
  const add = async files => {
    for(const f of files){
      const row = document.createElement('div'); row.className = 'uprow'; row.innerHTML = `<div><b>${esc(f.name)}</b><small class="mut">Đang đọc…</small></div>`; L.appendChild(row);
      let h = ''; try{ h = await A.fileHash(f); }catch(e){}
      if(h && seen.has(h)){ row.innerHTML = `<div><b>${esc(f.name)}</b><small class="och">Trùng nội dung với “${esc(seen.get(h))}” trong lần tải này – bỏ qua</small></div>`; continue; }
      if(h) seen.set(h, f.name);
      const known = A.knownFile(h);
      try{
        const data = await A.readFile(f); const prof = A.matchProfile ? A.matchProfile(data) : null; const det = data.kind === 'sheet' && !prof ? A.detectFile(data) : null;
        const label = data.kind === 'xer' ? 'Tiến độ (file P6)' : data.kind === 'zip' ? `File nén – ${data.entries.filter(e => !e.dir).length} tệp` : prof ? prof.label : det && !det.weak ? A.SCHEMAS[det.schema].label : data.kind === 'text' ? 'Hồ sơ / văn bản' : 'Chưa nhận ra';
        row.innerHTML = `<div><b>${esc(f.name)}</b><small class="mut">${esc(label)}</small>${known ? `<small class="och">Nội dung giống hệt file “${esc(known.name)}” đã tải lên ${known.at ? A.fmt(known.at.slice(0, 10)) : 'trước đây'} – số liệu đã có trên web</small>` : ''}</div><button class="btn sm ${known ? '' : 'pri'}">${known ? 'Vẫn mở' : 'Mở'}</button>`;
        row.querySelector('button').onclick = () => { m.close(); if(data.kind === 'text') A.openDocFile(f, data); else if(data.kind === 'zip') A.openZip(f, data); else if(prof) A.openProfile(f, data, prof); else A.openImport(f, {target:det && det.schema}); };
      }catch(e){
        row.innerHTML = `<div><b>${esc(f.name)}</b><small class="red">Không đọc được nội dung (${esc(e.message || e)}) – đang lưu nguyên file vào Thư viện…</small></div>`;
        const up = await A.uploadFiles([f], 'Tải lên');
        row.querySelector('small').textContent = up.length ? `Không đọc được nội dung (${e.message || e}) – đã lưu nguyên file vào Thư viện` : 'Không đọc được và không tải lên được – xem thông báo góc dưới';
      }
    }
  };
  const dz = $('[data-dz]', m.el), fi = $('[data-f]', m.el);
  $('[data-pick]', m.el).onclick = () => fi.click();
  fi.onchange = () => add([...fi.files]);
  dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('on'); });
  dz.addEventListener('dragleave', () => dz.classList.remove('on'));
  dz.addEventListener('drop', e => { e.preventDefault(); dz.classList.remove('on'); add([...e.dataTransfer.files]); });
};
/* nút chọn file dùng cho từng bảng */
A.pickFile = (accept, cb, multiple) => { const i = document.createElement('input'); i.type = 'file'; if(accept) i.accept = accept; if(multiple) i.multiple = true; i.onchange = () => { if(i.files.length) cb(multiple ? [...i.files] : i.files[0]); }; i.click(); };
}
