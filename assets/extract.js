/* Shared: text extraction in the browser + reference-number detection for submittals (no AI needed). */
{
const A = App;
A.extractText = async (file, opt = {}) => {
  const name = (file.name || '').toLowerCase();
  const maxPages = opt.maxPages || 100000;
  if(name.endsWith('.pdf')){
    await A.script('assets/vendor/pdf.min.js');
    const lib = window.pdfjsLib; lib.GlobalWorkerOptions.workerSrc = 'assets/vendor/pdf.worker.min.js';
    const pdf = await lib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise; let text = '';
    const n = Math.min(pdf.numPages, maxPages);
    for(let i = 1; i <= n; i++){ const pg = await pdf.getPage(i); const tc = await pg.getTextContent(); text += `\n[Trang ${i}]\n` + tc.items.map(it => it.str + (it.hasEOL ? '\n' : ' ')).join(''); if(opt.onPage) opt.onPage(i, n); }
    const clean = text.replace(/\[Trang \d+\]/g, '').replace(/\s+/g, ' ').trim();
    return {text, pages:pdf.numPages, scanned:clean.length < 80 * Math.min(n, 5)};
  }
  if(name.endsWith('.docx')){ await A.script('assets/vendor/mammoth.browser.min.js'); const r = await window.mammoth.extractRawText({arrayBuffer:await file.arrayBuffer()}); return {text:r.value}; }
  if(/\.(xlsx|xlsm|xls)$/.test(name)){ await A.script('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'); const wb = window.XLSX.read(await file.arrayBuffer(), {type:'array'}); return {text:wb.SheetNames.map(s => `# Sheet ${s}\n` + window.XLSX.utils.sheet_to_csv(wb.Sheets[s], {blankrows:false})).join('\n\n')}; }
  if(/\.(txt|csv|md|json|xml|html?)$/.test(name)) return {text:await file.text()};
  return {text:'', unsupported:true, scanned:/\.(jpe?g|png|tiff?|bmp|gif|webp|heic)$/.test(name)};
};
const MON = {jan:1, feb:2, mar:3, apr:4, may:5, jun:6, jul:7, aug:8, sep:9, sept:9, oct:10, nov:11, dec:12, january:1, february:2, march:3, april:4, june:6, july:7, august:8, september:9, october:10, november:11, december:12};
const iso = (y, m, d) => { y = +y; m = +m; d = +d; if(y < 100) y += 2000; if(!(y > 2020 && y < 2040 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return ''; return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; };
A.findDates = t => {
  const out = []; let m;
  const re = /(?:ngày\s+)?(\d{1,2})\s*(?:\/|\.|-|tháng)\s*(\d{1,2})\s*(?:\/|\.|-|năm)\s*(\d{4})|(\d{4})-(\d{2})-(\d{2})|(\d{1,2})(?:st|nd|rd|th)?[\s-]+([A-Za-z]{3,9})\.?,?[\s-]+(\d{4})|([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/g;
  while((m = re.exec(t))){
    let v = '';
    if(m[1]) v = iso(m[3], m[2], m[1]); else if(m[4]) v = iso(m[4], m[5], m[6]);
    else if(m[7] && MON[m[8].toLowerCase()]) v = iso(m[9], MON[m[8].toLowerCase()], m[7]);
    else if(m[10] && MON[m[10].toLowerCase()]) v = iso(m[12], MON[m[10].toLowerCase()], m[11]);
    if(v) out.push({v, at:m.index});
  }
  return out;
};
const uniq = a => [...new Set(a)];
const near = (t, re, dates) => { const m = re.exec(t); if(!m) return ''; const d = dates.filter(x => x.at > m.index - 40 && x.at < m.index + 160); return d.length ? d[0].v : ''; };
/* files: [{name, path, text}] → best guess of the submittal fields */
A.detectSubmittal = (files, known = []) => {
  const all = files.map(f => (f.path || '') + ' ' + f.name + '\n' + (f.text || '')).join('\n');
  const count = re => { const c = {}; (all.match(re) || []).forEach(x => { x = x.replace(/\s+/g, '').replace(/\.$/, ''); c[x] = (c[x] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1]).map(x => x[0]); };
  const r = {};
  const covers = count(/QTII-PCLLM-EVNPMB2-(?:L|DT)-\d{3,4}/g); r.coverNo = covers[0] || '';
  r.trToPc = count(/QTII-LLM-PC-(?:DT|L)-\d{3,4}/g)[0] || '';
  const dn = count(/QTII-L-[A-Z0-9]{5,9}-PRP-PP-\d{4}(?:\.[A-Z])?/g)[0] || ''; r.docNo = dn;
  const rv = dn.match(/\.([A-Z])$/) || all.match(/\bRev(?:ision)?\.?\s*[:\-]?\s*([A-H])\b/);
  r.rev = rv ? rv[1] : '';
  if(r.rev) r.round = r.rev.charCodeAt(0) - 64;
  r.replyRef = (count(/(?:No\.\s*)?\d{3,5}\/EVNPMB2-[A-Z]+(?:\+[A-Z]+)*/g)[0] || '').replace(/^No\./, '');
  r.ttNo = count(/\b\d{1,4}(?:\.\d+)?\/(?:KTKT-TT|TTr\/[A-Z0-9]+\/\d{4}|TTr-[A-Z0-9-]+)/g)[0] || '';
  const code = (all.match(/\b(APP|AWC|ACW|RFC|REJ)\b/) || [])[1];
  r.statusCode = code || '';
  r.result = {APP:'Đã chấp thuận', AWC:'Chấp thuận có ý kiến', ACW:'Chấp thuận có ý kiến', RFC:'Trả lại để sửa', REJ:'Từ chối'}[code] || (r.replyRef ? '' : 'Chờ CĐT phản hồi');
  // date of the cover: the first date in the file that carries the transmittal number
  const coverFile = files.find(f => r.coverNo && (f.text || '').replace(/\s+/g, '').includes(r.coverNo)) || files[0] || {};
  const ct = coverFile.text || '';
  const dates = A.findDates(ct);
  r.sentDate = near(ct, /\bDate\b|Ngày\s*(?:gửi|trình|phát hành)|Issued/i, dates) || (dates[0] || {}).v || '';
  const ttDates = A.findDates(all); r.ttDate = r.ttNo ? near(all, new RegExp(r.ttNo.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')), ttDates) : '';
  // subcontractor: known names first, then labelled lines, then folder name
  const low = all.toLowerCase();
  const hit = known.map(k => ({k, n:k.names.reduce((s, nm) => s + (nm && nm.length > 2 ? low.split(nm.toLowerCase()).length - 1 : 0), 0)})).filter(x => x.n).sort((a, b) => b.n - a.n)[0];
  if(hit){ r.ntp = hit.k.ntp; r.abbr = hit.k.abbr || ''; }
  else {
    const m = ct.match(/(?:Name of (?:the )?(?:Sub-?contractor|Company|Supplier)|Sub-?contractor(?: name)?|Tên nhà thầu(?: phụ)?)\s*[:\-]\s*([^\n]{4,120})/i) || ct.match(/\b((?:CÔNG TY|Công ty|COMPANY|Company|CORPORATION|Corporation|JOINT STOCK|Joint Stock)[^\n]{4,110})/);
    if(m) r.ntp = m[1].trim().replace(/\s{2,}/g, ' ');
    else if(files[0] && files[0].path) r.ntp = files[0].path.split('/').filter(Boolean).pop();
  }
  const sc = all.match(/Qualification Documents?\s+(?:of[^\n]*?\s)?for\s+(?:the\s+)?([^\n]{4,140})/i) || all.match(/(?:Scope of (?:Work|Works)|Hạng mục|Phạm vi công việc)\s*[:\-]\s*([^\n]{4,140})/i);
  if(sc) r.scope = sc[1].replace(/\s{2,}/g, ' ').replace(/[.;,]+$/, '').trim();
  r.kind = /supply|supplier|concrete|material|equipment|cung cấp|vật tư|thiết bị/i.test((r.scope || '') + ' ' + ct.slice(0, 3000)) ? 'equip' : 'cons';
  r.found = Object.entries(r).filter(([k, v]) => v && !['kind', 'result'].includes(k)).map(([k]) => k);
  r.allCovers = covers;
  return r;
};
A.fmtSize = n => n >= 1e9 ? (n / 1e9).toFixed(2) + ' GB' : n >= 1e6 ? (n / 1e6).toFixed(1) + ' MB' : n >= 1e3 ? Math.round(n / 1e3) + ' KB' : (n || 0) + ' B';
/* walk dropped folders */
A.droppedFiles = async dt => {
  const out = [];
  const walk = async (entry, path) => {
    if(entry.isFile) await new Promise(res => entry.file(f => { out.push({file:f, rel:path}); res(); }, res));
    else if(entry.isDirectory){ const rd = entry.createReader(); let batch; do{ batch = await new Promise(res => rd.readEntries(res, () => res([]))); for(const e of batch) await walk(e, path ? path + '/' + entry.name : entry.name); }while(batch.length); }
  };
  const items = [...(dt.items || [])].map(i => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean);
  if(items.length){ for(const e of items) await walk(e, ''); return out; }
  return [...(dt.files || [])].map(f => ({file:f, rel:''}));
};
}
