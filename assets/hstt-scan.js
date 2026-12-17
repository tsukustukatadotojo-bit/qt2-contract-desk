/* HSTT NTP – read a subcontractor's payment dossier (scan / PDF / image) in the browser, take the figures,
   then drop the file. Nothing is uploaded: no Drive, no shared store, no server. OCR runs locally (Tesseract). */
{
const A = App, esc = A.esc, H = A.hstt, X = () => window.XCalc;
const noAcc = s => X().noAcc(String(s || '')).toLowerCase();
const alnum = s => X().noAcc(String(s || '')).toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');

/* ---------------- OCR engine (local) ---------------- */
let worker = null;
async function ocrWorker(onLog){
  if(worker) return worker;
  const local = !!(window.QT2_CONFIG || window.QT2_TESS_LOCAL);
  if(local){   // the site's own copy of Tesseract 5.1.1 (Vietnamese) – nothing leaves the browser
    const base = new URL('assets/vendor/tess/', location.href).href;
    await A.script('assets/vendor/tess/tesseract.min.js?v=5.1.1');
    worker = await window.Tesseract.createWorker('vie', 1, {workerPath:base + 'worker.min.js', corePath:base, langPath:base, gzip:true, workerBlobURL:false, cacheMethod:'none', logger:m => onLog && onLog(m)});
  } else {
    await A.script('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js');
    worker = await window.Tesseract.createWorker(['vie', 'eng'], 1, {cacheMethod:'none', logger:m => onLog && onLog(m)});
  }
  await worker.setParameters({preserve_interword_spaces:'1'});
  return worker;
}
async function dropWorker(){ if(worker){ try{ await worker.terminate(); }catch(e){} worker = null; } }
/* red seals and red signatures fade away when only the red channel is kept; black/blue text stays dark */
function prep(canvas){
  const c = canvas.getContext('2d', {willReadFrequently:true}); const im = c.getImageData(0, 0, canvas.width, canvas.height), d = im.data;
  const W = canvas.width, Hh = canvas.height, gray = new Uint8Array(W * Hh), hist = new Uint32Array(256);
  for(let i = 0, p = 0; i < d.length; i += 4, p++){ const r = d[i], g = d[i + 1], b = d[i + 2]; const v = (r > 150 && r > g + 50 && r > b + 50) ? 255 : Math.min(255, Math.round(r * 0.5 + g * 0.3 + b * 0.2)); gray[p] = v; hist[v]++; }
  // Otsu threshold, then drop isolated dark specks (dust, scanner noise)
  let sum = 0, sumB = 0, wB = 0, best = 0, th = 160; const tot = W * Hh; for(let t = 0; t < 256; t++) sum += t * hist[t];
  for(let t = 0; t < 256; t++){ wB += hist[t]; if(!wB) continue; const wF = tot - wB; if(!wF) break; sumB += t * hist[t]; const mB = sumB / wB, mF = (sum - sumB) / wF, v = wB * wF * (mB - mF) * (mB - mF); if(v > best){ best = v; th = t; } }
  const bin = new Uint8Array(W * Hh); for(let p = 0; p < tot; p++) bin[p] = gray[p] <= th ? 1 : 0;
  for(let y = 1; y < Hh - 1; y++) for(let x = 1; x < W - 1; x++){ const p = y * W + x; if(!bin[p]) continue; const n = bin[p - 1] + bin[p + 1] + bin[p - W] + bin[p + W] + bin[p - W - 1] + bin[p - W + 1] + bin[p + W - 1] + bin[p + W + 1]; if(n === 0) bin[p] = 2; }
  for(let p = 0, i = 0; p < tot; p++, i += 4){ const v = bin[p] === 1 ? 0 : 255; d[i] = d[i + 1] = d[i + 2] = v; }
  c.putImageData(im, 0, 0); return canvas;
}
async function ocrCanvas(canvas, onLog){
  const w = await ocrWorker(onLog);
  const r = await w.recognize(prep(canvas));
  canvas.width = canvas.height = 1;
  return r.data.text || '';
}
async function imageCanvas(file){
  const bmp = await createImageBitmap(file); const k = Math.min(1, 2600 / Math.max(bmp.width, bmp.height) * (bmp.width > bmp.height ? 1 : 1.3));
  const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
  cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height); bmp.close && bmp.close(); return cv;
}
/* every page → text (text layer when the PDF has one, otherwise OCR) */
async function readFiles(files, say){
  const out = [];
  for(const f of files){
    const name = (f.name || '').toLowerCase();
    if(name.endsWith('.pdf')){
      await A.script('assets/vendor/pdf.min.js'); const lib = window.pdfjsLib; lib.GlobalWorkerOptions.workerSrc = 'assets/vendor/pdf.worker.min.js';
      let buf = new Uint8Array(await f.arrayBuffer());
      const pdf = await lib.getDocument({data:buf}).promise; buf = null;
      const n = Math.min(pdf.numPages, 40);
      for(let i = 1; i <= n; i++){
        const pg = await pdf.getPage(i); const tc = await pg.getTextContent();
        let t = tc.items.map(it => it.str + (it.hasEOL ? '\n' : ' ')).join('');
        if(t.replace(/\s/g, '').length < 120){
          say(`${f.name}: nhận dạng chữ trang ${i}/${n} (bản scan)…`);
          const vp = pg.getViewport({scale:1}); const k = Math.min(3.2, 2500 / vp.width); const v2 = pg.getViewport({scale:k});
          const cv = document.createElement('canvas'); cv.width = Math.round(v2.width); cv.height = Math.round(v2.height);
          const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
          await pg.render({canvasContext:cx, viewport:v2}).promise;
          t = await ocrCanvas(cv, m => { if(m.status === 'recognizing text') say(`${f.name}: trang ${i}/${n} – ${Math.round(m.progress * 100)}%`); else if(/loading|initializ/.test(m.status)) say('Đang chuẩn bị bộ nhận dạng chữ (lần đầu mất ~10–20 giây)…'); });
          out.push({file:f.name, page:i, text:t, ocr:true});
        } else { say(`${f.name}: đọc chữ trang ${i}/${n}…`); out.push({file:f.name, page:i, text:t, ocr:false}); }
        pg.cleanup();
      }
      await pdf.destroy();
    } else if(/\.(jpe?g|png|webp|bmp|gif|tiff?)$/.test(name) || /^image\//.test(f.type || '')){
      say(`${f.name}: nhận dạng chữ…`);
      out.push({file:f.name, page:1, text:await ocrCanvas(await imageCanvas(f), m => { if(m.status === 'recognizing text') say(`${f.name}: ${Math.round(m.progress * 100)}%`); else if(/loading|initializ/.test(m.status)) say('Đang chuẩn bị bộ nhận dạng chữ (lần đầu mất ~10–20 giây)…'); }), ocr:true});
    } else {
      await A.script(A.V ? 'assets/extract.js?v=' + A.V : 'assets/extract.js'); say(`${f.name}: đọc nội dung…`);
      const r = await A.extractText(f); out.push({file:f.name, page:1, text:r.text || '', ocr:false});
    }
  }
  return out;
}

/* ---------------- parsing ---------------- */
const NUM = /(?<![\d.,\/A-Za-z-])\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?(?![\d\/])|(?<![\d.,\/A-Za-z-])\d{4,}(?:[.,]\d{1,2})?(?![\d.,]*\d|\/|[A-Za-z])/g;
function numsIn(line){
  const out = []; let m; NUM.lastIndex = 0;
  line = line.replace(/[.,:;]{2,}/g, ' ').replace(/(\d)\s?-\s?(?=\d{3}[.,]\d{3})/g, '$1.').replace(/(\d)[\s]*-[\s]*(?=\d)/g, '$1 ').replace(/(^|\s)-(?=\d)/g, '$1');   // OCR: “..” runs, stray dashes are not minus signs
  while((m = NUM.exec(line))){ const v = X().parseNum(m[0]); if(v === null) continue; if(Math.abs(v) < 1000) continue; if(/^(19|20)\d{2}$/.test(m[0])) continue; out.push(Math.round(v)); }
  return out;
}
const L = {
  lk:/luy ke|lu ke|accumulat|ky truoc|dot truoc|previous|truoc do/,
  excl:/chua (bao gom|gom|co|tinh)?\s*thue|chua vat|truoc thue|exclud|excl\.?|w\/o vat|without vat/,
  incl:/(da |)(bao gom|gom|co|tinh ca)\s*(ca\s*)?thue|sau thue|includ|incl\.?\s*vat|with vat/,
  G:/(gia tri|gt)\s*(khoi luong\s*|cong viec\s*|dich vu\s*)?(hoan thanh|nghiem thu|thuc hien|chap nhan|duoc nghiem thu)|certified value|completed value|value of (the )?(completed )?work|gtht|gia tri (ky nay|dot nay|thang)/,
  H:/thue\s*(gt[a-z]{1,3}|vat|suat)|value[\s-]*added[\s-]*tax|\bvat\b|tien thue/,
  J:/giu lai|retention|retain/,
  K:/(thu hoi|hoan tra|hoan ung|khau tru|tru)\s*(tien\s*)?tam ung|advance.{0,25}(recover|repay|deduct|refund)|(recover|repay|deduct)\w*.{0,25}advance/,
  Lx:/khau tru|deduction|giam tru|phat|penalt/,
  N:/(gia tri|so tien|tong (so )?tien)\s*(de\s*ngh\S{0,2}|duoc|con duoc|chap nhan|con lai)?\s*(duoc\s*)?thanh toan|de nghi thanh toan (ky nay|dot nay|lan nay)|amount (to be |)(claim|request|payable|due)|payment amount|net amount|amount claimed|(gia tri|so tien) de nghi|thuc nhan|thuc thanh toan/,
  F:/(gia tri|so tien)\s*(de nghi\s*)?tam ung|advance (payment )?(amount|value)|so tien tam ung/,
  E:/gia tri hop dong|gia hop dong|contract (value|price|amount)|gthd/,
  bad:/tai khoan|account|\bmst\b|ma so thue|tax code|\bstk\b|so tk|dien thoai|\btel\b|\bfax\b|cccd|cmnd|hotline|so hieu|\bso:?\s*\d|giay phep/
};
const NS = {}; Object.entries(L).forEach(([k, re]) => NS[k] = new RegExp(re.source.replace(/\\s\*|\\s\+|\\s| /g, '').replace(/\\b/g, ''), re.flags));
const has = (k, ln) => L[k].test(ln.lab) || NS[k].test(ln.ns);
function lines(text){
  const raw = text.split(/\n+/).map(s => s.trim()).filter(Boolean); const out = [];
  raw.forEach((s, i) => { const lab = noAcc(s); out.push({s, lab, ns:lab.replace(/[^a-z0-9%]/g, ''), nums:numsIn(s), i}); });
  return out;
}
function candidates(Ls){
  const C = {G:[], H:[], I:[], J:[], K:[], L:[], N:[], F:[], E:[], lk:[]};
  const add = (k, v, w, lk) => { if(!C[k].some(x => x.v === v)) C[k].push({v, w, lk}); };
  Ls.forEach((ln, idx) => {
    const lab = ln.lab; if(has('bad', ln) && !/thanh\s*toan|gia\s*tri/.test(lab)) return;
    let nums = ln.nums;
    if(!nums.length){ for(let j = 1; j <= 2 && Ls[idx + j]; j++){ const nx = Ls[idx + j]; if(nx.nums.length && nx.lab.replace(/[^a-z]/g, '').length < 6){ nums = nx.nums; break; } if(/[a-z]{4}/.test(nx.lab)) break; } }
    if(!nums.length) return;
    const lk = has('lk', ln);
    if(has('E', ln)) nums.forEach(v => add('E', v, 1));
    if(has('F', ln)) nums.forEach(v => add('F', v, 2, lk));
    if(has('K', ln)) nums.forEach(v => add('K', v, 3, lk));
    else if(has('J', ln)) nums.forEach(v => add('J', v, 3, lk));
    else if(has('N', ln)) nums.forEach(v => add('N', v, 3, lk));
    else if(has('H', ln) && !has('incl', ln) && !L.excl.test(lab.replace(/thue\s*(gtgt|vat)\s*\d*\s*%?/, ''))) nums.forEach(v => add('H', v, 3, lk));
    else if(has('incl', ln) && !has('excl', ln)) nums.forEach(v => add('I', v, 2, lk));
    else if(has('G', ln) || has('excl', ln)) nums.forEach(v => add('G', v, 2, lk));
    else if(has('Lx', ln)) nums.forEach(v => add('L', v, 2, lk));
    if(lk || nums.length >= 3) nums.forEach(v => add('lk', v, 1));
  });
  return C;
}
const near = (a, b) => Math.abs(a - b) <= Math.max(2, Math.abs(b) * 1e-9);
function solve(C, all, ctx){
  const cap = (a, n) => a.slice(0, n);
  const G = cap(C.G, 8), Hc = cap(C.H, 6), I = cap(C.I, 6), N = cap(C.N, 6);
  const J = [{v:0, w:0}].concat(cap(C.J, 5)), K = [{v:0, w:0}].concat(cap(C.K, 5)), Lc = [{v:0, w:0}].concat(cap(C.L, 3));
  const rates = [0.08, 0.1, 0.05, 0];
  const cv = ctx.contractValue;
  let best = null;
  const tryCombo = (g, h, i, j, k, l, n) => {
    let s = 0, w = null;
    s += (g.w || 0) * 0.3 + (h && h.w ? 0.3 : 0) + (i && i.w ? 0.3 : 0) + (n && n.w ? 0.3 : 0);
    const hv = h ? h.v : null, iv = i ? i.v : null;
    if(hv !== null){ for(const r of rates) if(near(hv, Math.round(g.v * r)) || Math.abs(hv - g.v * r) <= 1){ s += 6; w = r; break; } }
    if(iv !== null && hv !== null && near(iv, g.v + hv)) s += 6;
    else if(iv !== null && hv === null){ for(const r of rates) if(Math.abs(iv - g.v * (1 + r)) <= 1){ s += 5; w = r; break; } }
    const base = iv !== null ? iv : hv !== null ? g.v + hv : null;
    if(n && base !== null && near(n.v, base - j.v - k.v - l.v)) s += 9;
    const words = ctx.words || [];
    if(n && words.some(w => near(w, n.v))) s += 4;                                   // the amount in words confirms N
    if(base !== null && words.some(w => near(w, base - j.v - k.v - l.v))) s += 5;    // …or the computed N
    if(ctx.rJ && j.v && (Math.abs(j.v - g.v * ctx.rJ) <= 2 || (base && Math.abs(j.v - base * ctx.rJ) <= 2))) s += 2;
    if(ctx.rK && k.v && (Math.abs(k.v - g.v * ctx.rK) <= 2 || (base && Math.abs(k.v - base * ctx.rK) <= 2) || Math.abs(k.v - ctx.advLeft) <= 2)) s += 2;
    if(cv && near(g.v, cv) && !ctx.unitPrice) s -= 4;
    if(g.lk) s -= 2; if(n && n.lk) s -= 2; if(i && i.lk) s -= 1;
    if(j.v && j.v >= g.v) s -= 5; if(k.v && k.v >= (base || g.v)) s -= 5;
    if(!best || s > best.s) best = {s, G:g.v, H:hv, I:iv, J:j.v, K:k.v, L:l.v, N:n ? n.v : null, w};
  };
  for(const g of G) for(const h of (Hc.length ? Hc.concat([null]) : [null])) for(const i of (I.length ? I.concat([null]) : [null])) for(const j of J) for(const k of K) for(const l of Lc) for(const n of (N.length ? N.concat([null]) : [null])) tryCombo(g, h, i, j, k, l, n);
  // fallback: any G/H/I triple among all numbers
  if(!best || best.s < 6){
    const uniq = [...new Set(all)].filter(v => v > 1000).sort((a, b) => b - a).slice(0, 60);
    for(const g of uniq) for(const r of [0.08, 0.1, 0.05]){ const h = Math.round(g * r); if(uniq.includes(h) && uniq.includes(g + h) && !(cv && g === cv && !ctx.unitPrice)){ const s = 12; if(!best || s > best.s){ best = {s, G:g, H:h, I:g + h, J:0, K:0, L:0, N:null, w:r}; } break; } }
    if(best && best.N === null){ const n = (best.I || 0) - best.J - best.K - best.L; if(uniq.includes(n)) best.N = n; }
  }
  return best;
}
function findContract(text, groups, ds){
  const A0 = alnum(text), na = noAcc(text), digits = text.replace(/\D/g, '');
  let best = null;
  groups.forEach(g => {
    let s = 0; const key = alnum(g.C);
    if(key.length > 5 && A0.includes(key)) s += 10;
    else { const head = String(g.C || '').split('/')[0].replace(/\D/g, ''); if(head.length >= 6 && new RegExp('(^|\\D)' + head + '(\\D|$)').test(text)) s += 4; const tail = alnum(String(g.C || '').split(/[-/]/).pop()); if(tail.length >= 3 && A0.includes(tail)) s += 1; }
    const row = ds.find(r => String(r.D || '').trim() === String(g.C || '').trim()) || {};
    const mst = (String(row.C || '').match(/MST\s*([\d-]{10,14})/) || [])[1];
    if(mst && digits.includes(mst.replace(/\D/g, ''))) s += 8;
    const full = noAcc(String(row.C || '').replace(/\(.*$/, '')).replace(/cong ty|co phan|tnhh|mot thanh vien|cp\b/g, '').trim();
    if(full.length > 4 && na.includes(full)) s += 5;
    if(g.B && noAcc(g.B).length > 2 && na.includes(noAcc(g.B))) s += 3;
    if(!best || s > best.s) best = {g, s, row, mst};
  });
  return best && best.s >= 4 ? best : null;
}
function findDot(text){
  const t = noAcc(text); const c = {}; let m;
  const res = [/\bdot\s*(?:thanh\s*toan\s*)?(?:so\s*|thu\s*)?[:.]?\s*0?(\d{1,2})\b/g, /\bperiod\s*(?:no\.?\s*)?[:.]?\s*0?(\d{1,2})\b/g, /payment\s+documents?\s+(?:for\s+period\s+)?no\.?\s*0?(\d{1,2})\b/g, /\blan\s*(?:thanh\s*toan\s*)?(?:thu\s*)?0?(\d{1,2})\b/g, /\bky\s*(?:thanh\s*toan\s*)?(?:so\s*)?0?(\d{1,2})\b(?!\s*[\/.-])/g];
  res.forEach(re => { while((m = re.exec(t))){ const n = +m[1]; if(n > 0 && n < 61) c[n] = (c[n] || 0) + 1; } });
  const best = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
  const kind = /de nghi tam ung|request for advance|advance payment request|giay de nghi tam ung/.test(t) && !/gia tri hoan thanh|certified value/.test(t) ? 'tu' : /(hoan tra|thanh toan|tra) tien giu lai|release of retention/.test(t) ? 'gl' : 'dot';
  const notDate = m => m && !/ngay/.test(t.slice(Math.max(0, m.index - 14), m.index));   // “ngày 10 tháng 12 năm 2026” is a signature date, not the period
  const find = re => { let x; re.lastIndex = 0; while((x = re.exec(t))) if(notDate(x)) return x; return null; };
  const mo = find(/thang\s*0?(\d{1,2})\s*[\/.-]\s*(20\d{2})/g) || find(/thang\s*0?(\d{1,2})\s*nam\s*(20\d{2})/g);
  const ky = /(\d{1,2}\/\d{1,2})\s*(?:-|–|den)\s*(\d{1,2}\/\d{1,2}\/20\d{2})/.exec(t);
  return {n:best ? +best[0] : null, kind, period:ky ? `kỳ ${ky[1]}–${ky[2]}` : mo ? `tháng ${String(mo[1]).padStart(2, '0')}/${mo[2]}` : ''};
}
function findInvoice(text){
  const U = X().noAcc(text).toUpperCase(); let serial = null, no = null, date = '';
  const m = /\b([12]\s?C\s?\d{2}\s?[A-Z]{2,4})\b/.exec(U);
  if(m){ serial = m[1].replace(/\s/g, ''); const after = U.slice(m.index, m.index + 260); const n = /(?:SO|NO)\.?\)?\s*(?:\(NO\.?\))?\s*[:.]?\s*(\d{1,8})\b/.exec(after.slice(m[0].length)); if(n) no = n[1].replace(/^0+(?=\d)/, '');
    const tx = text.normalize('NFC'); const after2 = A.findDates ? A.findDates(tx.slice(m.index, m.index + 400)) : []; const before = A.findDates ? A.findDates(tx.slice(Math.max(0, m.index - 160), m.index)) : [];
    date = after2.length ? after2[0].v : before.length ? before[before.length - 1].v : ''; }
  return {serial, no, date};
}
function findDntt(text){
  const U = X().noAcc(text).toUpperCase();
  const m = /\b(\d{1,4}[0-9A-Z.\/-]{0,14}(?:DNTT|VS\d*TT)[0-9A-Z.\/-]{0,10})\b/.exec(U) || /(?:SO|NO)\.?\s*[:\/]?\s*(\d{1,4}\/\s?DNTT\/?[A-Z0-9-]*)/.exec(U);
  return m ? m[1].replace(/\s/g, '') : '';
}
function wordsAmounts(text){
  const t = noAcc(text), out = []; const re = /bang chu|in words|viet bang chu/g; let m;
  while((m = re.exec(t))){ let seg = t.slice(m.index + m[0].length, m.index + m[0].length + 260); const nl = seg.search(/\n/); if(nl > 0) seg = seg.slice(0, nl);
    seg = seg.replace(/(nghin|ngan|trieu|tram|muoi|dong|deng|dang)/g, ' $1 ');
    const end = seg.search(/\b(d[oea]ng|vnd|chan)\b|\)/); const s = (end > 0 ? seg.slice(0, end) : seg.slice(0, 200)).replace(/^[^a-z]*/, '').replace(/\s+/g, ' ').trim();
    const v = X().wordsToNum(s); if(v && s.split(' ').length >= 2) out.push({v, s:s.slice(0, 90)}); }
  return out;
}
function findAccounts(text){
  const t = noAcc(text), out = []; const re = /(tai khoan|account|\bstk\b|so tk|tk so|\btk\b)[^\d\n]{0,40}([\d][\d .-]{6,24}\d)/g; let m;
  while((m = re.exec(t))){ const d = m[2].replace(/\D/g, ''); if(d.length >= 8 && d.length <= 19) out.push(d); }
  return [...new Set(out)];
}
/* text → proposal + checks */
A.hsttParse = (pages, sheet) => {
  const text = pages.map(p => p.text).join('\n');
  const groups = H.groups(sheet), ds = A.list('hsttx').filter(r => r.sheet === 'ds');
  const hit = findContract(text, groups, ds); const g = hit && hit.g;
  const dot = findDot(text), inv = findInvoice(text), dntt = findDntt(text);
  const rows = g ? H.rows(g.id) : [];
  const adv = rows.filter(r => r.kind === 'tu').reduce((s, r) => s + H.N(r.F), 0), rec = rows.reduce((s, r) => s + H.N(r.K), 0);
  const ctx = {contractValue:g && typeof g.E === 'number' ? g.E : (g && typeof g.rG === 'number' ? g.rG : null), unitPrice:g && /đơn giá/i.test(String(g.E || '')), rJ:g && typeof g.rJ === 'number' && g.rJ < 1 ? g.rJ : 0, rK:g && typeof g.rK === 'number' && g.rK < 1 ? g.rK : 0, advLeft:adv - rec};
  const Ls = lines(text), C = candidates(Ls), all = Ls.flatMap(l => l.nums);
  ctx.words = wordsAmounts(text).map(w => w.v);
  let sol = dot.kind === 'tu' ? null : solve(C, all, ctx);
  const tuAmt = dot.kind === 'tu' ? ((C.F[0] || C.N[0] || {}).v || null) : null;
  const P = {g:g ? g.id : '', kind:dot.kind, label:dot.kind === 'tu' ? 'Tạm ứng' : dot.kind === 'gl' ? 'Giữ lại' : (dot.n ? `Đợt ${dot.n}` : ''), D:dot.period ? (g && /vệ sinh/i.test(g.D || '') ? 'Dịch vụ vệ sinh ' : g && /bảo vệ/i.test(g.D || '') ? 'Dịch vụ bảo vệ ' : '') + dot.period : '',
    G:sol ? sol.G : '', W:sol && sol.w !== null ? sol.w : '', J:sol ? sol.J || '' : '', K:sol ? sol.K || '' : '', L:sol ? sol.L || '' : '', F:tuAmt || '', Nseen:sol ? sol.N : tuAmt, Hseen:sol ? sol.H : null, Iseen:sol ? sol.I : null,
    S:inv.serial ? `${inv.serial}${inv.no ? ' – ' + inv.no : ''}` : '', invDate:inv.date, AA:dntt, O:A.today(), conf:sol ? sol.s : 0, pages:pages.length, ocr:pages.filter(p => p.ocr).length};
  P.auto = new Set(Object.entries({g:hit, label:dot.n || dot.kind !== 'dot', D:dot.period, G:sol && sol.G, W:sol && sol.w !== null, J:sol && sol.J, K:sol && sol.K, L:sol && sol.L, F:tuAmt, S:inv.serial, AA:dntt}).filter(([, v]) => v).map(([k]) => k));
  P.ctx = {hit, ctx, words:wordsAmounts(text), accounts:findAccounts(text), lk:C.lk.map(x => x.v), dates:(A.findDates ? A.findDates(text) : []).map(d => d.v).filter((v, i, a) => a.indexOf(v) === i).slice(0, 8)};
  return P;
};
/* checks for the reviewed figures */
function checks(P, g){
  const out = [], N = H.N, f = v => X().fmtNum(v);
  const G = N(P.G), W = N(P.W), Hh = Math.round(G * W), I = G + Hh, n = P.kind === 'tu' ? N(P.F) : I - N(P.J) - N(P.K) - N(P.L);
  if(!g) out.push({k:'bad', t:'Chưa xác định được hợp đồng – chọn hợp đồng ở trên.'});
  else if(P.ctx.hit) out.push({k:'ok', t:`Khớp HĐ ${g.C} (${g.B})${P.ctx.hit.mst && P.ctx.hit.s >= 8 ? ' – đúng MST ' + P.ctx.hit.mst : ''}`});
  if(P.kind !== 'tu'){
    if(P.Hseen !== null && P.Hseen !== undefined && G) out.push(Math.abs(P.Hseen - Hh) <= 1 ? {k:'ok', t:`Thuế GTGT ${f(P.Hseen)} = ${Math.round(W * 100)}% × GTHT`} : {k:'bad', t:`Thuế GTGT trên hồ sơ ${f(P.Hseen)} ≠ ${Math.round(W * 100)}% × ${f(G)} = ${f(Hh)}`});
    if(P.Iseen && G) out.push(Math.abs(P.Iseen - I) <= 1 ? {k:'ok', t:`Giá trị gồm VAT ${f(P.Iseen)} = GTHT + thuế`} : {k:'bad', t:`Giá trị gồm VAT trên hồ sơ ${f(P.Iseen)} ≠ ${f(I)}`});
    if(P.Nseen) out.push(Math.abs(P.Nseen - n) <= 1 ? {k:'ok', t:`Đề nghị thanh toán ${f(P.Nseen)} = gồm VAT − giữ lại − thu hồi TU − khấu trừ`} : {k:'bad', t:`Đề nghị TT trên hồ sơ ${f(P.Nseen)} ≠ tính lại ${f(n)} – kiểm tra giữ lại / thu hồi / khấu trừ`});
    else if(G) out.push({k:'info', t:'Không đọc được dòng “đề nghị thanh toán” – đã tính theo công thức của bảng.'});
    if(g){
      const rJ = typeof g.rJ === 'number' && g.rJ < 1 ? g.rJ : 0, rK = typeof g.rK === 'number' && g.rK < 1 ? g.rK : 0;
      if(rJ && G && P.kind === 'dot'){ const J = N(P.J); if(!J) out.push({k:'bad', t:`HĐ giữ lại ${Math.round(rJ * 1000) / 10}% nhưng hồ sơ không trừ giữ lại (dự kiến ${f(Math.round(G * rJ))})`}); else if(Math.abs(J - G * rJ) <= 2 || Math.abs(J - I * rJ) <= 2) out.push({k:'ok', t:`Giữ lại ${f(J)} đúng ${Math.round(rJ * 1000) / 10}%`}); else out.push({k:'info', t:`Giữ lại ${f(J)} = ${(J / G * 100).toFixed(2)}% GTHT (HĐ ${Math.round(rJ * 1000) / 10}%) – đối chiếu điều khoản`}); }
      if(!rJ && N(P.J)) out.push({k:'info', t:'HĐ không quy định giữ lại nhưng hồ sơ có trừ giữ lại.'});
      const rows = H.rows(g.id), adv = rows.filter(r => r.kind === 'tu').reduce((s, r) => s + N(r.F), 0), rec = rows.reduce((s, r) => s + N(r.K), 0);
      if(adv > 0 && P.kind === 'dot'){ const K = N(P.K); if(!K && rec < adv) out.push({k:'bad', t:`Còn ${f(adv - rec)} tạm ứng chưa thu hồi nhưng hồ sơ không trừ (HĐ ${rK ? Math.round(rK * 1000) / 10 + '%' : 'theo điều khoản'})`}); else if(K && rec + K > adv + 2) out.push({k:'bad', t:`Thu hồi ${f(K)} vượt số tạm ứng còn lại ${f(adv - rec)}`}); else if(K) out.push({k:'ok', t:`Thu hồi tạm ứng ${f(K)} (còn lại sau đợt này ${f(adv - rec - K)})`}); }
      const prevG = rows.filter(r => r.kind === 'dot').reduce((s, r) => s + N(r.G), 0);
      if(P.ctx.lk.length && prevG){ out.push(P.ctx.lk.some(v => Math.abs(v - prevG) <= 2) ? {k:'ok', t:`Lũy kế đến kỳ trước khớp bảng theo dõi (${f(prevG)})`} : {k:'info', t:`Lũy kế trên hồ sơ (${P.ctx.lk.slice(0, 3).map(f).join('; ')}) không thấy số ${f(prevG)} của bảng theo dõi – đối chiếu lại`}); }
      const cv = typeof g.E === 'number' ? g.E : null; if(cv && prevG + G > cv + 1) out.push({k:'bad', t:`Lũy kế GTHT sau đợt này ${f(prevG + G)} vượt giá HĐ ${f(cv)} – cần phụ lục / văn bản chấp thuận`});
      if(W && typeof g.rW === 'number' && Math.abs(W - g.rW) > 0.001) out.push({k:'info', t:`Thuế suất ${Math.round(W * 100)}% khác thuế suất ghi ở HĐ (${Math.round(g.rW * 100)}%) – kiểm tra hóa đơn`});
    }
  }
  P.ctx.words.forEach(w => { const ok = [n, I, N(P.F), P.Nseen, P.Iseen].some(v => v && Math.abs(v - w.v) <= 1); out.push(ok ? {k:'ok', t:`Số tiền bằng chữ khớp (${f(w.v)})`} : {k:'bad', t:`Bằng chữ “${w.s}” = ${f(w.v)} – không khớp số tiền`}); });
  if(g && P.ctx.hit && P.ctx.hit.row){ const want = ((String(P.ctx.hit.row.R || '').match(/TK[^:]{0,40}:\s*([\d][\d .]{6,22}\d)/) || [])[1] || '').replace(/\D/g, '');
    if(want && P.ctx.accounts.length) out.push(P.ctx.accounts.includes(want) ? {k:'ok', t:`Số tài khoản thụ hưởng khớp HĐ (${want})`} : {k:'bad', t:`Số tài khoản trên hồ sơ (${P.ctx.accounts.join(', ')}) khác tài khoản trong HĐ (${want})`}); }
  return out;
}

/* ---------------- dialog ---------------- */
A.hsttScan = ({sheet = 'vnd'} = {}) => {
  let files = [], pages = null, P = null;
  const m = A.modal({title:'Nạp HSTT nhà thầu phụ từ bản scan', wide:true, body:`
    <div class="priv">🔒 <div><b>Bản scan không được lưu ở bất kỳ đâu.</b> Tệp được đọc ngay trong trình duyệt này (nhận dạng chữ chạy trên máy bạn), không tải lên Drive, Google Sheet hay máy chủ. Trang chỉ ghi các số liệu bạn xác nhận vào bảng; tệp bị xóa khỏi bộ nhớ ngay khi đọc xong.</div></div>
    <div class="scanbox" id="sb" style="margin-top:10px"><p style="margin:0 0 8px"><b>Kéo thả bộ HSTT vào đây</b> (ĐNTT, bảng tính giá trị, biên bản nghiệm thu, hóa đơn – PDF hoặc ảnh, nhiều tệp cùng lúc)</p>
      <label class="btn pri">Chọn tệp…<input type="file" id="sf" multiple accept=".pdf,image/*,.xlsx,.xls,.docx" hidden></label></div>
    <p class="mut" id="ss" style="min-height:1.4em;margin:8px 0 0"></p><div id="sr"></div>`, foot:`<span class="mut" id="sfoot"></span><span style="flex:1"></span><button class="btn" data-x>Đóng</button><button class="btn pri" id="sok" disabled>Ghi vào bảng</button>`});
  const say = t => { const s = A.$('#ss', m.el); if(s) s.textContent = t; };
  const wipe = () => { files = []; pages = null; const i = A.$('#sf', m.el); if(i) i.value = ''; dropWorker(); };
  const origClose = m.close; m.close = () => { wipe(); P = null; origClose(); };
  const watch = setInterval(() => { if(!document.body.contains(m.el)){ clearInterval(watch); wipe(); P = null; } }, 500);
  m.el.addEventListener('click', e => { if(e.target === m.el || e.target.closest('[data-x]')){ wipe(); P = null; } });
  const go = async list => {
    files = [...list]; if(!files.length) return;
    A.$('#sb', m.el).hidden = true; A.$('#sr', m.el).innerHTML = '';
    try{
      await A.script(A.V ? 'assets/extract.js?v=' + A.V : 'assets/extract.js'); await A.script(A.V ? 'assets/xcalc.js?v=' + A.V : 'assets/xcalc.js');
      pages = await readFiles(files, say);
      say('Đang đối chiếu số liệu…');
      P = A.hsttParse(pages, sheet);
    }catch(e){ console.error(e); say('Không đọc được tệp: ' + (e.message || e)); A.$('#sb', m.el).hidden = false; wipe(); return; }
    const txt = pages.map(p => `— ${p.file} · trang ${p.page}${p.ocr ? ' (OCR)' : ''} —\n${p.text}`).join('\n\n');
    wipe();   // the files and page images are released here; only the recognised text stays until the dialog closes
    say(`Đã đọc ${P.pages} trang${P.ocr ? ` (${P.ocr} trang nhận dạng từ ảnh)` : ''}. Bản scan đã được xóa khỏi bộ nhớ. Kiểm tra lại số liệu trước khi ghi.`);
    review(txt);
  };
  const sb = A.$('#sb', m.el);
  A.$('#sf', m.el).onchange = e => go(e.target.files);
  sb.addEventListener('dragover', e => { e.preventDefault(); sb.classList.add('drag'); });
  sb.addEventListener('dragleave', () => sb.classList.remove('drag'));
  sb.addEventListener('drop', e => { e.preventDefault(); sb.classList.remove('drag'); go(e.dataTransfer.files); });

  function review(txt){
    const G = H.groups(sheet);
    const g0 = A.byId('hsttg', P.g);
    const rowsOf = gid => H.rows(gid);
    const au = k => P.auto.has(k) ? 'auto' : '';
    const vnd = sheet === 'vnd';
    A.$('#sr', m.el).innerHTML = `<div class="form" style="margin-top:6px">
      <label class="fl w2 ${au('g')}"><span>Hợp đồng</span><select class="f" name="g"><option value="">— chọn —</option>${G.map(g => `<option value="${esc(g.id)}" ${g.id === P.g ? 'selected' : ''}>${esc((g.B || '') + ' – ' + (g.C || ''))}</option>`).join('')}</select></label>
      <label class="fl ${au('label')}"><span>Ghi vào dòng</span><select class="f" name="tgt"></select></label>
      <label class="fl ${au('label')}"><span>Tên đợt (cột C)</span><input class="f" name="label" value="${esc(P.label)}"></label>
      <label class="fl w2 ${au('D')}"><span>Nội dung thanh toán (cột D)</span><input class="f" name="D" value="${esc(P.D)}"></label>
      ${P.kind === 'tu' ? `<label class="fl ${au('F')}"><span>Giá trị tạm ứng (F)</span><input class="f" name="F" value="${esc(show(P.F))}"></label>` : `
      <label class="fl ${au('G')}"><span>GTHT chưa thuế (G)</span><input class="f" name="G" value="${esc(show(P.G))}"></label>
      ${vnd ? `<label class="fl ${au('W')}"><span>Thuế suất (W)</span><input class="f" name="W" value="${esc(P.W !== '' ? Math.round(P.W * 100) + '%' : (g0 && typeof g0.rW === 'number' ? Math.round(g0.rW * 100) + '%' : '8%'))}"></label>` : ''}
      <label class="fl ${au('J')}"><span>Giữ lại (J)</span><input class="f" name="J" value="${esc(show(P.J))}"></label>
      <label class="fl ${au('K')}"><span>Thu hồi tạm ứng (K)</span><input class="f" name="K" value="${esc(show(P.K))}"></label>
      <label class="fl ${au('L')}"><span>Khấu trừ (L)</span><input class="f" name="L" value="${esc(show(P.L))}"></label>`}
      <label class="fl"><span>Ngày nhận / xác nhận HSTT (O)</span><input class="f" name="O" value="${esc(X().fmtDate(P.O))}"><small>${P.ctx.dates.length ? 'Ngày thấy trên hồ sơ: ' + P.ctx.dates.map(d => `<a href="#" data-d="${d}">${X().fmtDate(d)}</a>`).join(', ') : ''}</small></label>
      ${vnd ? `<label class="fl ${au('S')}"><span>Hóa đơn – ký hiệu, số (S)</span><input class="f" name="S" value="${esc(P.S)}"></label>
      <label class="fl ${au('S')}"><span>Ngày hóa đơn</span><input class="f" name="inv" value="${esc(P.invDate ? X().fmtDate(P.invDate) : '')}"></label>` : ''}
      <label class="fl ${au('AA')}"><span>Số ĐNTT</span><input class="f" name="AA" value="${esc(P.AA)}"></label>
      <label class="fl"><span>Bước xử lý</span><select class="f" name="Z">${['Đã nhận bản scan', 'Đang kiểm tra', 'Trả lại NTP sửa', 'Đủ hồ sơ – chờ trình', 'Đã trình duyệt'].map(o => `<option>${o}</option>`).join('')}</select></label>
    </div>
    <div class="row" style="gap:12px;margin-top:10px;flex-wrap:wrap"><div style="flex:1;min-width:280px"><h3>Tính theo công thức của bảng</h3><div id="calc" class="kv" style="margin-top:6px"></div></div>
      <div style="flex:1.4;min-width:300px"><h3>Kiểm tra tự động</h3><ul class="ckl" id="ck"></ul></div></div>
    <details style="margin-top:8px"><summary>Văn bản nhận dạng được (chỉ hiện trong hộp này, không lưu)</summary><textarea class="f" readonly style="min-height:180px;font:12px/1.4 ui-monospace,monospace">${esc(txt)}</textarea></details>
    <p class="note">Ô viền xanh là số liệu trang tự đọc được. Độ tin cậy nhận dạng: ${P.conf >= 20 ? 'cao (các số khớp nhau theo công thức)' : P.conf >= 10 ? 'trung bình' : 'thấp – kiểm tra kỹ từng ô'}.</p>`;
    const el = A.$('#sr', m.el);
    const fillTargets = () => {
      const gid = A.$('[name=g]', el).value, sel = A.$('[name=tgt]', el);
      const R = gid ? rowsOf(gid) : []; const lab = A.$('[name=label]', el).value.trim().toLowerCase();
      const match = R.find(r => (r.C || '').trim().toLowerCase() === lab && !H.N(r.G) && !H.N(r.F));
      sel.innerHTML = `<option value="">+ Thêm dòng mới</option>` + R.map(r => `<option value="${esc(r.id)}" ${match && match.id === r.id ? 'selected' : ''}>${esc((r.C || '') + (H.N(r.G) || H.N(r.F) ? ' (đã có số liệu – ghi đè)' : ' (trống)'))}</option>`).join('');
    };
    const read = () => { const f = A.formData(el); const n = s => { const v = X().parseNum(s); return v === null ? '' : v; };
      return {g:f.g, tgt:f.tgt, label:f.label, D:f.D, kind:P.kind, F:n(f.F || ''), G:n(f.G || ''), W:f.W !== undefined ? (parseFloat(String(f.W).replace(',', '.')) || 0) / (/%/.test(f.W) || parseFloat(f.W) >= 1 ? 100 : 1) : '', J:n(f.J || ''), K:n(f.K || ''), L:n(f.L || ''),
        O:X().parseInput(f.O, 'date'), S:f.S, inv:f.inv ? X().parseInput(f.inv, 'date') : '', AA:f.AA, Z:f.Z}; };
    const recalc = () => {
      const v = read(), g = A.byId('hsttg', v.g), N = H.N, fm = x => X().fmtNum(x);
      const Hh = Math.round(N(v.G) * N(v.W)), I = N(v.G) + Hh, n = v.kind === 'tu' ? N(v.F) : I - N(v.J) - N(v.K) - N(v.L);
      const due = g && isIso(v.O) ? H.due({}, g, v.O) : '';
      A.$('#calc', el).innerHTML = v.kind === 'tu' ? `<div>Đề nghị tạm ứng (N)</div><div><b>${fm(n)}</b></div>` : `<div>Thuế GTGT (H)</div><div>${fm(Hh)}</div><div>Gồm thuế (I)</div><div>${fm(I)}</div><div>Đề nghị TT (N)</div><div><b>${fm(n)}</b></div><div>Bằng chữ</div><div><small>${esc(X().words(n))}</small></div>`;
      A.$('#calc', el).innerHTML += `<div>Hạn thanh toán (P)</div><div>${due ? `<b>${X().fmtDate(due)}</b> <small>(${esc(H.ruleText(H.rule({}, g).t, H.rule({}, g).n))})</small>` : '—'}</div>`;
      const Pc = {...P, ...v, Hseen:P.Hseen, Iseen:P.Iseen, Nseen:P.Nseen};
      A.$('#ck', el).innerHTML = checks(Pc, g).map(c => `<li class="${c.k}">${c.k === 'ok' ? '✓' : c.k === 'bad' ? '⚠' : 'ℹ'} ${esc(c.t)}</li>`).join('') || '<li>—</li>';
      A.$('#sok', m.el).disabled = !v.g;
      A.$('#sfoot', m.el).textContent = v.g ? '' : 'Chọn hợp đồng để ghi.';
    };
    fillTargets(); recalc();
    el.addEventListener('input', recalc); el.addEventListener('change', e => { if(e.target.name === 'g' || e.target.name === 'label') fillTargets(); recalc(); });
    el.addEventListener('click', e => { const d = e.target.closest('[data-d]'); if(d){ e.preventDefault(); A.$('[name=O]', el).value = X().fmtDate(d.dataset.d); recalc(); } });
    A.$('#sok', m.el).onclick = async () => {
      const v = read(), g = A.byId('hsttg', v.g); if(!g) return;
      const ck = checks({...P, ...v}, g).filter(c => c.k !== 'ok').map(c => (c.k === 'bad' ? '⚠ ' : 'ℹ ') + c.t);
      const data = {C:v.label || (v.kind === 'tu' ? 'Tạm ứng' : 'Đợt'), D:v.D, O:isIso(v.O) ? v.O : '', AA:v.AA, Z:v.Z, chk:ck.slice(0, 6)};
      if(v.kind === 'tu') data.F = v.F; else { data.G = v.G; data.J = v.J; data.K = v.K; data.L = v.L; if(sheet === 'vnd') data.W = v.W; }
      if(sheet === 'vnd'){ data.S = v.S; if(isIso(v.inv)){ const [y, mo, d] = v.inv.split('-').map(Number); data.T = d; data.U = mo; data.V = y; } }
      Object.keys(data).forEach(k => { if(data[k] === '' && k !== 'O') delete data[k]; });
      const w = await A.hsttWho(); const at = new Date().toISOString();
      try{
        let id = v.tgt, old = id ? A.byId('hsttr', id) : null;
        if(id){ await A.patch('hsttr', id, data); }
        else { const R = rowsOf(g.id); const ord = (R.length ? Math.max(...R.map(r => r.ord || 0)) : 0) + 10; const tuR = R.find(r => r.kind === v.kind && r.pt);
          id = await A.save('hsttr', null, {...data, sheet, g:g.id, kind:v.kind, ord, ...(tuR ? {pt:tuR.pt, pn:tuR.pn} : {})}); }
        const label = `${g.B || g.C} – ${data.C}`;
        const logs = Object.entries(data).filter(([k]) => k !== 'chk').map(([k, val]) => ({at, who:w, sheet, path:'hsttr/' + id, field:k, cell:k, label, old:old ? (old[k] ?? '') : '', new:val, src:'scan'}));
        if(A.db.setMany) await A.db.setMany(logs.map(l => ({path:'hsttlog/' + A.uid(), data:{...l, updatedAt:at}}))); else for(const l of logs) await A.save('hsttlog', null, l);
        P = null; const box = A.$('#sr', m.el); if(box) box.innerHTML = '';
        origClose(); wipe();
        A.toast(`Đã ghi ${label} vào bảng. Bản scan không được lưu – đã xóa khỏi bộ nhớ.`, 4500);
        setTimeout(() => A.hsttFocus && A.hsttFocus(sheet, g.id, id), 400);
      }catch(e){ console.error(e); A.toast('Không ghi được: ' + (e.message || e)); }
    };
  }
};
const isIso = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const show = v => v === '' || v == null ? '' : typeof v === 'number' ? X().fmtNum(v) : String(v);
A.hsttScanInternals = {candidates, lines, solve, findContract, findDot, findInvoice, findDntt, wordsAmounts, findAccounts, numsIn};
}
