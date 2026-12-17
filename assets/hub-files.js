/* Thêm mới bằng file: kéo thả hợp đồng / thư / bảo lãnh / biên bản (PDF, Word, Excel, ảnh) –
   web tự đọc, điền sẵn mọi thông tin đọc được, lưu file gốc vào Thư viện để mở xem lại bất cứ lúc nào. */
{
const A = App, esc = A.esc, $ = A.$, N = A.normText;
const S = v => v === null || v === undefined ? '' : String(v).replace(/\s+/g, ' ').trim();
const vnd = v => typeof v === 'number' && isFinite(v) ? Math.round(v).toLocaleString('vi-VN') : '';
const dotted = s => /[…]|\.{3,}/.test(s);
const LN = t => String(t || '').split(/\n+/).map(S).filter(Boolean);
/* giá trị sau nhãn: “Nhãn: giá trị” trên cùng dòng hoặc nhãn một dòng, “: giá trị” dòng sau (bảng trong Word) */
const after = (L, re, from = 0) => { for(let i = from; i < L.length; i++){ const m = re.exec(L[i]); if(m){ let r = L[i].slice(m.index + m[0].length).replace(/^\s*[:：\-–]\s*/, '').trim(); if(!r && L[i + 1]) r = L[i + 1].replace(/^\s*[:：]\s*/, '').trim(); if(r) return {v:r, i}; } } return {v:'', i:-1}; };
const amount = s => { const m = String(s || '').match(/\d{1,3}(?:[.,]\d{3}){2,}(?:,\d+)?|\d{7,}/); return m ? A.toNum(m[0]) : null; };
const dateOf = s => { s = String(s || ''); let m = /ngày\s*(\d{1,2})\s*tháng\s*(\d{1,2})\s*năm\s*(\d{4})/i.exec(s); if(m) return A.toISO(`${m[1]}/${m[2]}/${m[3]}`); m = /(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/.exec(s); if(m) return A.toISO(m[0]); m = /(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3})[a-z]*,?\s+(\d{4})/.exec(s); if(m) return A.toISO(`${m[1]} ${m[2]} ${m[3]}`); m = /([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/.exec(s); return m ? A.toISO(m[0]) : ''; };
const pct = (t, re) => { const m = re.exec(t); return m ? +(m[1].replace(',', '.')) / 100 : null; };
/* chữ in hoa → tìm cách viết thường có trong văn bản */
const niceCase = (name, text) => { if(!name || name !== name.toUpperCase()) return name; const n = N(name); const L = LN(text); for(const l of L){ const i = N(l).indexOf(n); if(i >= 0 && l !== l.toUpperCase()){ const w = name.split(/\s+/).length; const parts = l.split(/\s+/); for(let s = 0; s + w <= parts.length; s++){ const c = parts.slice(s, s + w).join(' '); if(N(c) === n) return c; } } } return name.toLowerCase().replace(/(^|\s)(\S)/g, (a, b, c) => b + c.toUpperCase()).replace(/\b(Tnhh|Cp|Ctcp|Mtv|Jsc)\b/g, x => x.toUpperCase()); };
const noFromName = name => { const m = /(\d{6}[._\-\/]?(?:QTII|PMB|LLM|HĐ|HD)[A-Za-z0-9._\-&Đđ]*)/.exec(name || ''); return m ? m[1].replace(/_/g, '/').replace(/\/(?=[^\/]*$)/, s => s) : ''; };

/* ================= HỢP ĐỒNG ================= */
function readContract(text, fname){
  const L = LN(text), T = L.join('\n'), top = L.slice(0, 40).join('\n'), f = {}, notes = [];
  /* số hợp đồng */
  let m = /(?:hợp đồng\s*)?(?:số|no\.?)\s*(?:hiệu)?\s*[:：.]?\s*([^\s,;:()]*\/[^\s,;:()]+)/i.exec(top) || /hợp đồng số\s*[:：]?\s*([^\s,;]+)/i.exec(T);
  if(m) f.no = m[1].replace(/[.;,]$/, ''); if(!f.no || dotted(f.no)){ const fn = noFromName(fname); if(fn) f.no = fn; }
  if(f.no && dotted(f.no)) notes.push('Số hợp đồng còn để trống trong file (bản dự thảo)');
  /* tên công việc */
  const q = /(?:thực hiện|cung cấp|nhận thực hiện)[^“"]{0,40}[“"]([^”"]{8,240})[”"]/i.exec(T);
  const hm = after(L, /^(hạng mục|gói thầu|công việc|v\/v|về việc|tên hợp đồng)\b/i).v;
  f.name = S(q ? q[1] : hm ? niceCase(hm, T) : '');
  /* các bên */
  const iA = L.findIndex(l => /^BÊN A\b/i.test(l)), iB = L.findIndex(l => /^BÊN B\b/i.test(l));
  const nameOf = i => { if(i < 0) return ''; const v = L[i].replace(/^BÊN [AB]\b[^:]*:?\s*/i, '').replace(/\(.*?\)\s*$/, '').trim(); return v || (L[i + 1] || ''); };
  const A_ = nameOf(iA), B_ = nameOf(iB);
  if(B_){ const mstB = after(L, /^mã số thuế/i, iB).v.replace(/\D/g, '').slice(0, 13); f.party = niceCase(B_, T).replace(/[;,.:\s]+$/, '') + (mstB ? ` (MST ${mstB})` : ''); }
  const lilamaA = /lắp máy|lilama/i.test(A_), lilamaB = /lắp máy|lilama/i.test(B_);
  if(/điện lực|evn|ban quản lý dự án điện/i.test(A_)) f.type = 'HĐ EPC chính (với CĐT)';
  else if(/power\s*china|powerchina/i.test(A_ + ' ' + B_) && !/thầu phụ/i.test(top)) f.type = 'HĐ / thỏa thuận với PC (liên danh)';
  else if(/mua bán|cung cấp (vật tư|thiết bị|hàng)/i.test(top + ' ' + f.name)) f.type = 'HĐ mua sắm thiết bị/vật tư';
  else if(/dịch vụ|tư vấn|khảo sát|thuê/i.test(top + ' ' + f.name) && !/thi công/i.test(top)) f.type = 'HĐ dịch vụ';
  else f.type = 'HĐ thầu phụ';
  if(lilamaB && !lilamaA && f.type !== 'HĐ EPC chính (với CĐT)') notes.push('LILAMA là Bên B – kiểm tra lại loại hợp đồng');
  /* bên mình ký */
  const repA = iA >= 0 ? L.slice(iA, iA + 8).join(' ') : '';
  f.signer = /ban dự án|giám đốc bda|giám đốc ban/i.test(repA) || /PMB|BDA/.test(f.no || '') ? 'Ban dự án ký (≤ 5 tỷ)' : /tổng giám đốc|phó tổng giám đốc/i.test(repA) ? 'Tổng công ty ký' : '';
  /* giá trị */
  const J = L.join(' ');
  const v0 = (m = /(?:giá trị|giá)\s*(?:hợp đồng)?[^.]{0,60}?chưa (?:bao )?gồm (?:cả )?thuế[^0-9]{0,40}?(\d{1,3}(?:[.,]\d{3}){2,}|\d{7,})/i.exec(J)) ? A.toNum(m[1]) : null;
  const v1 = (m = /(?:giá trị|giá|tổng)(?:(?!chưa)[^.]){0,60}?(?:đã )?(?:bao )?gồm (?:cả )?thuế[^0-9]{0,40}?(\d{1,3}(?:[.,]\d{3}){2,}|\d{7,})/i.exec(J)) ? A.toNum(m[1]) : null;
  const vat = (m = /thuế GTGT\s*(\d{1,2})\s*%/i.exec(J)) ? m[1] : '';
  const g = !v0 && !v1 && (m = /giá (?:trị )?hợp đồng[^0-9]{0,40}?(\d{1,3}(?:[.,]\d{3}){2,}|\d{7,})/i.exec(J)) ? A.toNum(m[1]) : null;
  const cur = /\bUSD\b/.test(J.slice(J.search(/giá trị hợp đồng|giá hợp đồng/i), J.search(/giá trị hợp đồng|giá hợp đồng/i) + 400)) && !/đồng\b/.test(J.slice(J.search(/giá trị hợp đồng/i), J.search(/giá trị hợp đồng/i) + 200)) ? 'USD' : 'VND';
  if(v0 || v1 || g) f.value = v0 ? `${vnd(v0)} ${cur} chưa VAT${v1 ? `; gồm VAT ${vnd(v1)}` : ''}` : v1 ? `${vnd(v1)} ${cur} gồm VAT` : `${vnd(g)} ${cur}`;
  if(vat) f.vatRate = +vat / 100;
  const form = after(L, /^hình thức (?:hợp đồng|giá hợp đồng)/i).v.split(/\.\s/)[0]; if(form) f.form = form.replace(/\.$/, '');
  /* ngày ký */
  m = /hôm nay[^,]*,?\s*ngày\s*(\d{1,2})\s*tháng\s*(\d{1,2})\s*năm\s*(\d{4})/i.exec(J); if(m) f.signDate = A.toISO(`${m[1]}/${m[2]}/${m[3]}`);
  if(!f.signDate && f.no){ const d = /^(\d{2})(\d{2})(\d{2})\b/.exec(f.no.replace(/\./g, '')); if(d){ const iso = A.toISO(`${d[1]}/${d[2]}/20${d[3]}`); if(iso){ f.signDate = iso; notes.push('Ngày ký suy ra từ số hợp đồng (ddmmyy)'); } } }
  /* thanh toán */
  m = /thanh toán[^.]{0,80}?trong (?:vòng|thời hạn)?\s*(\d{1,3})\s*(?:\([^)]*\))?\s*ngày\s*(làm việc)?/i.exec(J); if(m){ f.payDays = +m[1]; f.dayType = m[2] ? 'Ngày làm việc' : 'Ngày lịch'; }
  if(/tạm ứng\s*[:：]?\s*không áp dụng|không tạm ứng/i.test(J)) f.advance = 0; else { const a = pct(J, /tạm ứng[^.;%]{0,80}?(\d{1,2}(?:[.,]\d+)?)\s*%/i); if(a !== null) f.advance = a; }
  if(/không giữ lại|giữ lại[^.]{0,30}không áp dụng/i.test(J)) f.retention = 0; else { const r = pct(J, /giữ lại[^.;%]{0,80}?(\d{1,2}(?:[.,]\d+)?)\s*%/i); if(r !== null) f.retention = r; }
  const rc = pct(J, /thu hồi[^.;%]{0,100}?(\d{1,2}(?:[.,]\d+)?)\s*%/i); if(rc !== null) f.recover = String(rc);
  /* thời gian, phạt, bảo hành */
  const dur = after(L, /^thời gian thực hiện/i).v.split(/\.\s/)[0]; const pen = /phạt\s*(\d+(?:[.,]\d+)?)\s*%[^.]{0,120}?(?:không vượt quá|tối đa)\s*(\d+(?:[.,]\d+)?)\s*%/i.exec(J); const war = /bảo hành\s*(?:là|trong)?\s*(\d{1,3})\s*(?:\([^)]*\))?\s*tháng/i.exec(J);
  /* bảo lãnh */
  const secs = []; const noSec = /bảo lãnh\s*[:：]?\s*không áp dụng/i.test(J);
  if(!noSec){ const add = (type, re, base) => { const x = re.exec(J); if(!x) return; const p = +(x[1] || '0').replace(',', '.'); const dd = /trong (?:vòng )?(\d{1,3})\s*(?:\([^)]*\))?\s*ngày/i.exec(J.slice(x.index, x.index + 300)); const amt = base && p ? Math.round(base * p / 100) : null;
      secs.push({type, amount:amt ? vnd(amt) : '', status:'Chưa phát hành', dueSubmit:dd && f.signDate ? A.addDays(f.signDate, +dd[1]) : '', ref:S(J.slice(x.index, x.index + 220)).slice(0, 200)}); };
    add('Bảo lãnh thực hiện HĐ (BLHĐ)', /bảo lãnh thực hiện hợp đồng[^.]{0,120}?(\d{1,2}(?:[.,]\d+)?)\s*%/i, v1 || v0);
    if(f.advance) add('Bảo lãnh tạm ứng 10% (BLTU)', /bảo lãnh (?:hoàn trả )?tạm ứng[^.]{0,80}?()/i, null);
    add('Bảo lãnh bảo hành (BLBH)', /bảo lãnh bảo hành[^.]{0,120}?(\d{1,2}(?:[.,]\d+)?)\s*%/i, v1 || v0); }
  /* tờ trình, căn cứ */
  m = /tờ trình số\s*([^\s,;]+)\s*(?:ngày\s*([\d…./]+))?/i.exec(J); if(m && !dotted(m[1])){ f.ttNo = m[1]; const d = dateOf(m[2] || ''); if(d) f.ttDate = d; }
  const terms = [f.advance !== undefined ? (f.advance ? `Tạm ứng ${Math.round(f.advance * 100)}%` : 'Không tạm ứng') : '', f.recover ? `thu hồi ${(+f.recover * 100).toFixed(1).replace('.0', '').replace('.', ',')}%/đợt` : '', f.retention !== undefined ? (f.retention ? `giữ lại ${Math.round(f.retention * 100)}%` : 'không giữ lại') : '', f.payDays ? `thanh toán trong ${f.payDays} ${f.dayType === 'Ngày làm việc' ? 'ngày làm việc' : 'ngày'} từ khi nhận đủ hồ sơ hợp lệ` : ''].filter(Boolean);
  if(terms.length) f.terms = terms.join('; ') + '.';
  f.scope = [f.form ? 'Hình thức: ' + f.form : '', dur ? 'Thời gian thực hiện: ' + dur.replace(/\.$/, '') : '', pen ? `Phạt chậm ${pen[1]}%/ngày, tối đa ${pen[2]}%` : '', war ? `Bảo hành ${war[1]} tháng` : '', noSec ? 'Bảo lãnh: không áp dụng' : ''].filter(Boolean).join('. ');
  if(secs.length) f.securities = secs;
  if(f.advance && (v0 || v1)) f.payments = [{name:`Tạm ứng – ${Math.round(f.advance * 100)}% giá HĐ = ${vnd((v0 || v1) * f.advance)}`, amount:vnd((v0 || v1) * f.advance) + ' VND', status:'Chưa nộp', ref:'Đọc từ file hợp đồng'}];
  delete f.form; delete f.vatRate;
  return {f, notes};
}

/* ================= BẢO LÃNH ================= */
function readGuarantee(text){
  const L = LN(text), J = L.join(' '), f = {};
  const n = N(J);
  f.type = /bao hanh|warranty/.test(n) ? 'Bảo lãnh bảo hành' : /tam ung|advance payment/.test(n) ? 'Bảo lãnh tạm ứng' : /giu lai|retention/.test(n) ? 'Bảo lãnh tiền giữ lại' : /thuc hien hop dong|performance/.test(n) ? 'Bảo lãnh thực hiện hợp đồng' : 'Khác';
  let m = /(?:thư bảo lãnh|bảo lãnh|guarantee)\s*(?:số|no\.?)\s*[:：.]?\s*([A-Z0-9][A-Z0-9\-\/.]{4,})/i.exec(J) || /\b(?:số|no\.?|ref\.?)\s*[:：.]?\s*([A-Z]{1,4}\d[A-Z0-9\-\/.]{4,})/i.exec(J); if(m) f.no = m[1].replace(/[.,]$/, '');
  m = /(ngân hàng [^,.;:\n]{3,90}|[A-Z][A-Za-z ]{2,40} bank[^,.;\n]{0,40})/i.exec(J); if(m) f.bank = S(m[1]).replace(/\s*\((?:“|")?ngân hàng.*$/i, '').replace(/\s+(trân trọng|xin|cam kết|xác nhận|hereby).*$/i, '').trim();
  const amts = [...J.matchAll(/(\d{1,3}(?:[.,]\d{3}){2,}(?:,\d+)?)\s*(VND|VNĐ|đồng|USD)?/gi)].map(x => ({v:A.toNum(x[1]), c:x[2] && /usd/i.test(x[2]) ? 'USD' : 'VND'})).filter(x => x.v);
  if(amts.length){ const b = amts.sort((a, b) => b.v - a.v)[0]; f.amount = b.v; f.cur = b.c; }
  m = /(?:có hiệu lực (?:đến|tới)|hết hiệu lực vào|hết hạn|valid until|expiry date|expire[sd]? on)[^0-9a-z]{0,20}(.{0,40})/i.exec(J); if(m) f.expiry = dateOf(m[1]);
  m = /(?:ngày phát hành|ngày|date(?: of issue)?)\s*[:：]?\s*(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{4}|\d{1,2}\s*tháng\s*\d{1,2}\s*năm\s*\d{4})/i.exec(J); f.issue = m ? dateOf('ngày ' + m[1].replace(/^(\d+)\s*tháng/, '$1 tháng')) || dateOf(m[1]) : dateOf(L.slice(0, 8).join(' '));
  if(f.expiry && f.issue && f.expiry < f.issue) delete f.expiry;
  m = /hợp đồng (?:số)?\s*[:：]?\s*([^\s,;]*\/[^\s,;]+)/i.exec(J); if(m) f.contractNo = m[1];
  f.member = /power\s*china/i.test(J) && !/lắp máy|lilama/i.test(J.slice(0, 600)) ? 'PC' : 'LILAMA';
  f.status = f.no ? 'Còn hiệu lực' : 'Chưa phát hành';
  return {f, notes:[]};
}
/* ================= THƯ / CÔNG VĂN ================= */
function readLetter(text, fname){
  const L = LN(text), J = L.join(' '), head = L.slice(0, 14).join(' '), f = {}, notes = [];
  let m = /(?:số|no\.?|ref\.?(?: no\.?)?)\s*[:：.]?\s*([0-9A-Z][^\s,;]*\/[^\s,;]+)/i.exec(head) || /\b(QTII-[A-Z0-9\-]+)/.exec(head); if(m) f.no = m[1].replace(/[.,]$/, '');
  if(!f.no){ const x = /(\d{2,5}[\/_][A-Z0-9][A-Z0-9\-+]+)/.exec(fname || ''); if(x) f.no = x[1].replace('_', '/'); }
  f.date = dateOf(head);
  const sub = after(L, /^(v\/v|về việc|subject|re)\b/i).v; if(sub) f.subject = sub;
  const kg = after(L, /^(kính gửi|to|gửi)\b/i).v; if(kg) f.receiver = kg;
  const org = L.slice(0, 4).filter(l => l === l.toUpperCase() && l.length > 6 && !/cộng hòa|độc lập/i.test(l)).join(' – '); if(org) f.sender = niceCase(org, text);
  const own = /lắp máy|lilama|pc\s*[-–]?\s*llm|powerchina\s*[-–]\s*lilama/i.test(f.sender || '');
  f.dir = own ? 'Thư đi' : 'Thư đến';
  m = /(?:tham chiếu|ref(?:erence)?|căn cứ (?:công văn|thư) số)\s*[:：]?\s*([^\s,;]*\/[^\s,;]+)/i.exec(J); if(m && m[1] !== f.no) f.refs = m[1];
  const nn = /nơi nhận\s*[:：]?(.{0,300})/i.exec(J); if(nn && !f.receiver) f.receiver = S(nn[1]).split(/[-–;]\s*/).filter(x => x && !/^lưu/i.test(x)).slice(0, 3).join('; ');
  if(!f.subject){ const t = L.slice(0, 20).find(l => /^(thư|công văn|thông báo|đề nghị|letter|notice)/i.test(l) && l.length < 160); if(t) f.subject = t; }
  return {f, notes};
}
/* ================= THƯ MỜI CHÀO GIÁ ================= */
function readRfq(text){
  const L = LN(text), J = L.join(' '), f = {};
  let m = /số\s*[:：]?\s*(QTII-[^\s]+)/i.exec(J); if(m) f.no = m[1];
  f.issued = dateOf(L.slice(0, 6).join(' '));
  m = /gói thầu\s*[“"]([^”"]{5,240})[”"]/i.exec(J); if(m) f.name = m[1];
  m = /trước\s*([\d…h:]+)\s*giờ\s*([\d…]*)\s*(?:phút)?\s*,?\s*ngày\s*([\d…\/.]+)/i.exec(J); if(m){ const d = dateOf(m[3]); if(d) f.deadline = d; if(/\d/.test(m[1])) f.deadlineTime = `${m[1].replace(/\D/g, '').padStart(2, '0')}:${(m[2] || '00').replace(/\D/g, '').padStart(2, '0') || '00'}`; }
  const nn = /nơi nhận\s*[:：]?(.*?)(?:ban dự án|giám đốc|$)/i.exec(J); if(nn) f.invited = S(nn[1]).split(/[;]\s*|-\s+/).map(S).filter(x => x && !/^lưu/i.test(x)).map((x, i) => `${i + 1}. ${x.replace(/^-\s*/, '')}`).join(' ');
  m = /hình thức hợp đồng\s*[:：]\s*([^.\-]+)/i.exec(J); if(m) f.form = S(m[1]);
  m = /người nhận\s*[:：]\s*(?:ông|bà)?\s*([^–\-,]+)/i.exec(J); if(m) f.owner = S(m[1]);
  f.status = f.no && !dotted(f.no) ? 'Đang mời chào giá' : 'Đang mời chào giá';
  return {f, notes:f.no && dotted(f.no) ? ['Số thư mời còn để trống (bản dự thảo)'] : []};
}
/* ================= BẢO HIỂM ================= */
function readInsurance(text){
  const L = LN(text), J = L.join(' '), f = {};
  let m = /(?:số đơn|policy no\.?|hợp đồng bảo hiểm số|giấy chứng nhận bảo hiểm số)\s*[:：.]?\s*([A-Z0-9][^\s,;]{3,})/i.exec(J); if(m) f.no = m[1];
  m = /(tổng công ty bảo hiểm [^,.;]{2,60}|công ty bảo hiểm [^,.;]{2,60}|bảo hiểm (?:bảo việt|pvi|bảo minh|pjico|mic|bidv)[^,.;]{0,40})/i.exec(J); if(m) f.insurer = S(m[1]);
  const amts = [...J.matchAll(/(\d{1,3}(?:[.,]\d{3}){2,})/g)].map(x => A.toNum(x[1])).filter(Boolean).sort((a, b) => b - a); if(amts[0]) f.sum = amts[0];
  m = /(?:từ|from)\s*(?:ngày)?\s*(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{4})\s*(?:đến|to|until)\s*(?:ngày)?\s*(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{4})/i.exec(J); if(m){ f.from = dateOf(m[1]); f.to = dateOf(m[2]); }
  return {f, notes:[]};
}

/* đọc chung cho mọi bảng: theo nhãn của từng cột */
function readGeneric(text, def){
  const L = LN(text), J = L.join(' '), f = {};
  (def.fields || []).forEach(fd => {
    if(['file', 'items', 'checklist', 'chk', 'contract'].includes(fd.t)) return;
    const lab = N(fd.l).replace(/\(.*?\)/g, '').trim(); if(lab.length < 2) return;
    const words = lab.split(' ').filter(w => w.length > 2).slice(0, 3); if(!words.length) return;
    const re = new RegExp('^\\s*' + words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+'), 'i');
    let hit = ''; for(let i = 0; i < L.length; i++){ const nl = N(L[i]); if(nl.startsWith(words.join(' '))){ const raw = L[i].replace(/^[^:：]*[:：]\s*/, ''); hit = raw !== L[i] ? raw : (L[i + 1] || '').replace(/^[:：]\s*/, ''); break; } }
    if(fd.t === 'date'){ const v = dateOf(hit) || (/ngay|date/.test(lab) && !f._d ? (f._d = dateOf(L.slice(0, 12).join(' '))) : ''); if(v) f[fd.k] = v; }
    else if(fd.t === 'money' || fd.t === 'num'){ const v = amount(hit); if(v) f[fd.k] = v; }
    else if(fd.t === 'sel'){ const o = (fd.opts || []).map(x => Array.isArray(x) ? x[1] : x).find(o => o && N(J).includes(N(o))); if(o) f[fd.k] = (fd.opts.find(x => (Array.isArray(x) ? x[1] : x) === o) || [o])[0] === o ? o : o; }
    else if(hit) f[fd.k] = S(hit).slice(0, fd.t === 'area' ? 600 : 200);
  });
  delete f._d;
  /* tên / nội dung: tiêu đề văn bản */
  const tf = (def.fields || []).find(x => x.req && x.t === 'text'); if(tf && !f[tf.k]){ const t = L.slice(0, 20).find(l => l.length > 12 && l.length < 180 && !/cộng hòa|độc lập|^số|kính gửi/i.test(l)); if(t) f[tf.k] = niceCase(t, text); }
  return {f, notes:[]};
}
A.READERS = {contract:readContract, guarantee:readGuarantee, letter:readLetter, rfq:readRfq, insurance:readInsurance};
const COL_READER = {jvsec:'guarantee', insur:'insurance', letters:'letter', rfq:'rfq'};
const MAP = {
  jvsec:x => ({member:x.member, type:x.type, no:x.no, bank:x.bank, amount:x.amount, cur:x.cur, issue:x.issue, expiry:x.expiry, status:x.status, note:x.contractNo ? 'Theo hợp đồng ' + x.contractNo : ''}),
  insur:(x, def) => { const o = {}; const set = (keys, v) => { if(v === undefined || v === '') return; const fd = def.fields.find(f => keys.some(k => f.k === k || N(f.l).includes(k))); if(fd && o[fd.k] === undefined) o[fd.k] = v; }; set(['no', 'so don'], x.no); set(['insurer', 'cong ty bao hiem', 'nha bao hiem'], x.insurer); set(['sum', 'so tien bao hiem'], x.sum); set(['from', 'tu ngay', 'hieu luc tu'], x.from); set(['to', 'den ngay', 'het han'], x.to); return o; }};

/* nhận dạng chữ (OCR) cho bản scan / ảnh – chạy ngay trong trình duyệt, không gửi file ra ngoài */
const OCRC = new WeakMap();
A.ocrFile = async (file, maxPages = 3, prog = () => {}) => {
  if(OCRC.has(file)) return OCRC.get(file);
  const base = new URL('assets/vendor/tess/', location.href).href;
  await A.script('assets/vendor/tess/tesseract.min.js?v=5.1.1');
  prog('Đang chuẩn bị bộ nhận dạng chữ tiếng Việt…');
  const worker = await Tesseract.createWorker('vie', 1, {workerPath:base + 'worker.min.js', corePath:base, langPath:base, gzip:true, workerBlobURL:false});
  const imgs = [], name = (file.name || '').toLowerCase();
  try{
    if(name.endsWith('.pdf')){
      await A.script('assets/vendor/pdf.min.js'); const lib = window.pdfjsLib; lib.GlobalWorkerOptions.workerSrc = 'assets/vendor/pdf.worker.min.js';
      const pdf = await lib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise; const n = Math.min(pdf.numPages, maxPages);
      for(let i = 1; i <= n; i++){ const pg = await pdf.getPage(i); const vp0 = pg.getViewport({scale:1}); const sc = Math.min(2.4, 2200 / Math.max(vp0.width, vp0.height)); const vp = pg.getViewport({scale:sc}); const cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height; await pg.render({canvasContext:cv.getContext('2d'), viewport:vp}).promise; imgs.push(cv); }
    } else imgs.push(file);
    let text = '';
    for(let i = 0; i < imgs.length; i++){ prog(`Đang nhận dạng chữ trang ${i + 1}/${imgs.length}…`); const r = await worker.recognize(imgs[i]); text += (r.data.text || '') + '\n'; }
    OCRC.set(file, text); return text;
  } finally { try{ await worker.terminate(); }catch(e){} }
};
/* đọc một file → các trường đã điền */
A.readDocFields = async (file, kind, def, prog) => {
  let data; try{ data = await A.readFile(file); }catch(e){ return {f:{}, notes:['Không đọc được file: ' + (e.message || e)], unread:true}; }
  let text = data.kind === 'text' ? data.text : data.kind === 'sheet' ? data.sheets.map(s => s.rows.map(r => r.join(' ')).join('\n')).join('\n') : '';
  let unread = data.kind === 'text' && (data.scanned || text.replace(/\s/g, '').length < 80), ocr = false;
  if(unread && /\.(pdf|jpe?g|png|webp|bmp|tiff?)$/i.test(file.name || '')){
    try{ const t = await A.ocrFile(file, kind === 'contract' ? 4 : 2, prog || (() => {})); if(t.replace(/\s/g, '').length > 80){ text = t; unread = false; ocr = true; } }catch(e){ console.warn('ocr', e); } }
  const rd = A.READERS[kind] || (def ? (t => readGeneric(t, def)) : null);
  let r = rd ? rd(text, file.name) : {f:{}, notes:[]};
  if(def && MAP[def.col]) r = {f:Object.fromEntries(Object.entries(MAP[def.col](r.f, def)).filter(([, v]) => v !== '' && v !== undefined && v !== null)), notes:r.notes};
  if(ocr) r.notes.unshift('File là bản scan – web đã nhận dạng chữ (OCR) các trang đầu; chữ scan có thể sai, kiểm tra kỹ số và ngày.');
  if(unread){ r.notes.unshift('File là bản scan / ảnh – web không đọc được chữ, chỉ điền được từ tên file. File gốc vẫn được lưu để mở xem.'); if(kind === 'contract'){ const no = noFromName(file.name); if(no) r.f.no = r.f.no || no; } }
  return {...r, unread, text};
};

/* ================= hộp “Thêm bằng file” ================= */
A.addFromFile = ({title, kind, def, folder, onFields, manual, accept, existing}) => {
  const m = A.modal({title, wide:true, body:`<div class="dz up-dz" data-dz><b>Kéo thả file vào đây</b><span class="mut">Hợp đồng, thư, bảo lãnh, biên bản… (PDF, Word, Excel, ảnh) – không giới hạn dung lượng. Web tự đọc và điền sẵn; file gốc được lưu để mở xem lại; file trùng nội dung không tải lại.</span><input type="file" multiple data-f hidden ${accept ? `accept="${accept}"` : ''}><button class="btn pri" data-pick>Chọn file</button></div>
    <div data-st class="mut" style="margin-top:10px"></div>`, foot:`<button class="btn" data-x>Hủy</button>${manual ? '<button class="btn" data-man>Nhập tay (không có file)</button>' : ''}`});
  const st = $('[data-st]', m.el), fi = $('[data-f]', m.el), dz = $('[data-dz]', m.el);
  const go = async files => {
    if(!files.length) return; st.innerHTML = `Đang đọc <b>${esc(files[0].name)}</b>…`; dz.style.opacity = .5;
    const r = await A.readDocFields(files[0], kind, def, t => { st.textContent = t; });
    st.innerHTML = `Đang lưu file gốc vào Thư viện…`;
    let up = []; try{ up = await A.uploadFiles(files, folder || 'Tải lên'); }catch(e){}
    const okN = new Set(up.map(x => x.name));
    const saved = up.length ? up : files.map(f => ({name:f.name, url:''}));
    m.close();
    if(up.failed && up.failed.length) r.notes.unshift(`${up.failed.length} file chưa tải lên được Thư viện (xem thông báo góc dưới, bấm Thử lại).`);
    if(up.dups && up.dups.length) r.notes.unshift('File trùng nội dung với file đã có trên web – dùng lại bản đã lưu, không tải thêm bản mới.');
    /* đã có dòng dùng đúng file này (cùng nội dung) hoặc cùng số hiệu → mở dòng đó để cập nhật */
    if(existing){ const ex = existing(r.f, saved); if(ex){ r.notes.unshift('Đã có dòng trùng nội dung trên web – web mở dòng đó để cập nhật, không thêm dòng mới.'); onFields(r.f, saved, {notes:r.notes, unread:r.unread, found:Object.keys(r.f), existing:ex}); return; } }
    await A.logUpload({name:files.map(f => f.name).join(', '), url:up[0] ? up[0].url : '', table:def ? def.col : kind, label:title, rows:1, note:Object.keys(r.f).length + ' mục đọc được'});
    onFields(r.f, saved, {notes:r.notes, unread:r.unread, found:Object.keys(r.f)});
  };
  $('[data-pick]', m.el).onclick = () => fi.click(); fi.onchange = () => go([...fi.files]);
  dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('on'); }); dz.addEventListener('dragleave', () => dz.classList.remove('on'));
  dz.addEventListener('drop', e => { e.preventDefault(); dz.classList.remove('on'); go([...e.dataTransfer.files]); });
  const mb = $('[data-man]', m.el); if(mb) mb.onclick = () => { m.close(); manual(); };
};
/* thông báo trong form: đã điền gì, cần kiểm tra gì */
A.markFilled = (box, found, info) => {
  if(!box) return; (found || []).forEach(k => { const el = box.querySelector(`[name="${k}"]`); if(el) el.classList.add('auto'); });
  const f = box.querySelector('.form') || box; const n = (found || []).length;
  f.insertAdjacentHTML('afterbegin', `<div class="alert soon w3 autoinfo" style="background:var(--teal2);border-color:var(--teal)"><div>${n ? `Web đã đọc file và điền sẵn <b>${n}</b> mục (ô tô xanh). Kiểm tra lại rồi bấm Lưu.` : 'Web chưa đọc được thông tin nào từ file – hãy điền tay.'}${(info.notes || []).length ? '<br><small>' + info.notes.map(esc).join('<br>') + '</small>' : ''}${n ? '<label class="ack" style="margin-top:8px"><input type="checkbox" data-vck> Tôi đã đối chiếu từng ô tô xanh với file gốc (số, ngày, tên, giá trị) và sửa chỗ sai</label>' : ''}</div></div>`);
  /* data read from a file is not saved until a person confirms they compared it with the original */
  const md = box.closest('.modal') || box, ok = md.querySelector('[data-ok]'), ck = f.querySelector('[data-vck]');
  if(ok && ck){ ok.disabled = true; ok.title = 'Đánh dấu đã đối chiếu với file gốc trước khi lưu'; ck.onchange = () => { ok.disabled = !ck.checked; }; }
};
/* nút “Thêm” của mọi bảng đăng ký: mở hộp thêm bằng file trước */
A.regAdd = (col, fixed) => {
  const d = A.DEFS[col]; if(!d) return;
  const ff = d.fields.find(f => f.t === 'file');
  A.addFromFile({title:'Thêm ' + (d.one || '') + ' từ file', kind:COL_READER[col], def:d, folder:d.short || d.title, manual:() => A.regEdit(col, null, fixed),
    existing:(f, files) => A.findDup(col, {...f, ...(ff ? {[ff.k]:files} : {})}, d),
    onFields:(f, files, info) => { const preset = {...f}; if(ff) preset[ff.k] = files; else preset.note = [preset.note, 'Tệp: ' + files.map(x => x.name).join(', ')].filter(Boolean).join('\n');
      if(info.existing){ const ex = info.existing, rec = {...ex}; Object.entries(preset).forEach(([k, v]) => { if(ff && k === ff.k){ const L = (ex[k] || []).slice(); v.forEach(x => { if(!L.some(y => (x.url && y.url === x.url) || (x.hash && y.hash === x.hash))) L.push(x); }); rec[k] = L; } else if(v !== '' && v !== undefined && (ex[k] === undefined || ex[k] === '')) rec[k] = v; }); A.regEdit(col, rec, fixed); }
      else A.regEdit(col, null, fixed, preset);
      setTimeout(() => A.markFilled(document.querySelector('.modal'), Object.keys(f), info), 30); }});
};

/* ================= Danh sách hợp đồng NTP (bố cục như trang “Danh sách NTP” của file theo dõi) ================= */
const pctTxt = v => v === undefined || v === null || v === '' ? '' : +v === 0 ? 'Không' : (typeof v === 'number' || /^0?\.\d+$/.test(String(v))) && +v <= 1 ? (Math.round(+v * 1000) / 10).toString().replace('.', ',') + '%' : String(v);
const valParts = c => { const v = String(c.value || ''); const nums = (v.match(/\d{1,3}(?:\.\d{3})+|\d{7,}/g) || []).map(x => A.toNum(x)); const unit = /\/\s*(vị trí|tháng|ngày)|đơn giá/i.test(v); return {v0:unit ? null : nums[0] || null, v1:unit ? null : nums[1] || null, raw:v, unit}; };
A.addContractFile = async (fixedType) => { await A.loadView('hop-dong'); A.addFromFile({title:'Thêm hợp đồng từ file', kind:'contract', folder:'Hợp đồng', accept:'.pdf,.doc,.docx,.jpg,.jpeg,.png', existing:(f, files) => A.list('contracts').find(c => (c.files || []).some(y => files.some(x => (x.hash && y.hash === x.hash) || (x.url && y.url === x.url)))), manual:() => A.openContractFromFile({f:{type:fixedType || 'HĐ thầu phụ'}, notes:[]}, []),
  onFields:(f, files, info) => A.openContractFromFile({f, notes:info.notes}, files, info.existing || null, fixedType && !/EPC|liên danh/.test(f.type || '') ? '' : '')}); };
A.CUSTOM.ntplist = el => {
  let q = '';
  el.innerHTML = `<div class="vhead"><div><h2>Danh sách hợp đồng nhà thầu phụ</h2></div><span class="sp"></span><div class="btns"><button class="btn pri" data-add>+ Thêm hợp đồng từ file</button><button class="btn" data-up>⬆ Tải sổ theo dõi HĐ (Excel)</button><button class="btn" data-xl>Tải Excel</button></div></div>
    <section class="panel"><input class="f" data-q placeholder="Tìm số HĐ, nhà thầu, nội dung…"><div class="tbox" style="max-height:76vh;margin-top:10px"><table class="stack" data-t></table></div></section>`;
  const C = () => A.list('contracts').filter(c => A.contractSide(c) === 'ntp' && (c.no || c.name) && !/^tổng cộng/i.test(c.no || ''));
  const paint = () => {
    const L = C().filter(c => !q || JSON.stringify([c.no, c.party, c.abbr, c.name, c.ttNo]).toLowerCase().includes(q)).sort((a, b) => (a.group || '9').localeCompare(b.group || '9') || (a.signDate || '').localeCompare(b.signDate || ''));
    let i = 0;
    $('[data-t]', el).innerHTML = `<thead><tr><th>Stt</th><th>Số hợp đồng</th><th>Nhà thầu</th><th>Phạm vi công việc</th><th>Loại</th><th>Tính 60%</th><th>GTHĐ chưa thuế</th><th>GTHĐ gồm thuế</th><th>Ngày ký</th><th>EVN chấp thuận</th><th>Tạm ứng</th><th>Thu hồi TU</th><th>Giữ lại</th><th>Hạn TT</th><th>Bên ký · tờ trình</th><th>File hợp đồng</th></tr></thead><tbody>${L.map(c => { const v = valParts(c);
      return `<tr class="ed" data-id="${esc(c.id)}"><td data-l="Stt">${++i}</td><td data-l="Số hợp đồng"><b>${esc(c.no || '')}</b></td><td data-l="Nhà thầu"><b>${esc(c.abbr || '')}</b>${c.abbr ? '<br>' : ''}<small>${esc((c.party || '').replace(/\s*\(MST.*$/i, ''))}</small></td><td data-l="Phạm vi"><small>${esc((c.name || '').slice(0, 140))}</small></td><td data-l="Loại"><small>${esc(c.ntpType || c.type || '')}</small></td><td data-l="Tính 60%">${esc(c.in60 || '')}</td>
        <td data-l="GTHĐ chưa thuế" class="num">${v.v0 ? A.num(v.v0) : `<small>${esc(v.raw.split(';')[0])}</small>`}</td><td data-l="GTHĐ gồm thuế" class="num">${v.v1 ? A.num(v.v1) : ''}</td><td data-l="Ngày ký">${c.signDate ? A.fmt(c.signDate) : ''}</td><td data-l="EVN chấp thuận">${c.approveDate ? A.fmt(c.approveDate) : ''}</td>
        <td data-l="Tạm ứng">${esc(pctTxt(c.advance))}</td><td data-l="Thu hồi TU">${esc(pctTxt(c.recover))}</td><td data-l="Giữ lại">${esc(pctTxt(c.retention))}</td><td data-l="Hạn TT">${c.payDays ? `${esc(c.payDays)} ${/làm việc/i.test(c.dayType || '') ? 'ngày làm việc' : 'ngày'}` : ''}</td>
        <td data-l="Bên ký · tờ trình"><small>${esc(A.signerOf(c))}${c.ttNo ? '<br>TTr ' + esc(c.ttNo) : ''}</small></td><td data-l="File hợp đồng">${(c.files || []).length ? c.files.map(x => x.url ? `<a class="flink" href="${esc(x.url)}" target="_blank" rel="noopener" title="Mở xem ${esc(x.name)}">📄 ${esc(String(x.name).slice(0, 24))}</a>` : `<span class="flink mut">📄 ${esc(String(x.name).slice(0, 24))}</span>`).join('<br>') : `<button class="btn sm" data-uf="${esc(c.id)}">⬆ Tải file</button>`}</td></tr>`; }).join('') || '<tr class="emptyrow"><td data-l="" colspan="16"><div class="empty">Chưa có hợp đồng. Bấm “+ Thêm hợp đồng từ file” và đưa file PDF/Word hợp đồng lên.</div></td></tr>'}</tbody>`;
  };
  el.addEventListener('click', async e => {
    if(e.target.closest('a')) return;
    const uf = e.target.closest('[data-uf]'); if(uf){ e.stopPropagation(); const c = A.byId('contracts', uf.dataset.uf); await A.loadView('hop-dong'); A.addFromFile({title:'Tải file hợp đồng ' + (c.no || ''), kind:'contract', folder:'Hợp đồng/' + (c.no || c.name || '').replace(/[\\/:*?"<>|]/g, '-'), onFields:(f, files, info) => A.openContractFromFile({f, notes:info.notes}, files, c)}); return; }
    const tr = e.target.closest('tr.ed[data-id]'); if(tr){ A.nextCtx = {sel:tr.dataset.id}; A.ls.set('ct.sel', tr.dataset.id); A.go('ntp/hop-dong/chi-tiet'); }
  });
  $('[data-add]', el).onclick = () => A.addContractFile('HĐ thầu phụ');
  $('[data-up]', el).onclick = () => A.pickFile('.xlsx,.xls,.xlsm', f => A.openImport(f));
  $('[data-q]', el).oninput = e => { q = e.target.value.toLowerCase(); paint(); };
  $('[data-xl]', el).onclick = async () => { await A.script(A.xlsxSrc()); const rows = [['STT', 'Số hợp đồng', 'NTP (viết tắt)', 'Tên đầy đủ NTP', 'Phạm vi công việc', 'Loại', 'Tính vào giới hạn 60%?', 'GTHĐ chưa thuế', 'GTHĐ gồm thuế', 'Ngày ký', 'Ngày EVN chấp thuận', 'Tạm ứng', 'Thu hồi tạm ứng', 'Giữ lại', 'Hạn TT (ngày)', 'Loại ngày', 'Bên ký', 'Tờ trình', 'File']]; let i = 0;
    C().forEach(c => { const v = valParts(c); rows.push([++i, c.no, c.abbr, c.party, c.name, c.ntpType || c.type, c.in60, v.v0 || v.raw, v.v1 || '', A.fmt(c.signDate), A.fmt(c.approveDate), pctTxt(c.advance), pctTxt(c.recover), pctTxt(c.retention), c.payDays, c.dayType, A.signerOf(c), c.ttNo, (c.files || []).map(x => x.url || x.name).join(' ')]); });
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'Danh sach NTP'); XLSX.writeFile(wb, `Danh sach hop dong NTP ${A.today()}.xlsx`); };
  paint(); return A.onChange(() => { if(A.idle()) paint(); });
};

/* ================= file văn bản tải bằng nút ⬆: hợp đồng, thư, bảo lãnh, thư mời ================= */
const has = (t, arr) => arr.filter(k => t.includes(k)).length;
const ready = async (fn, route) => { if(!A[fn]){ A.go(route); for(let i = 0; i < 40 && !A[fn]; i++) await new Promise(r => setTimeout(r, 100)); } return A[fn]; };
A.DOC_HANDLERS.push({id:'contract', label:'Hợp đồng', action:'Tạo / cập nhật hợp đồng trong Sổ hợp đồng (tự điền số, giá trị, ngày ký, hạn thanh toán, tạm ứng, giữ lại, bảo lãnh)',
  test:t => (/^hop dong\b|\bhop dong so\b/.test(t.slice(0, 600)) ? 3 : 0) + has(t, ['ben a', 'ben b', 'gia tri hop dong', 'dieu khoan', 'dieu kien thanh toan']) * 0.6,
  run:async file => { const r = await A.readDocFields(file, 'contract'); let up = []; try{ up = await A.uploadFiles([file], 'Hợp đồng'); }catch(e){} (await A.loadView('hop-dong'), A.openContractFromFile)(r, up.length ? up : [{name:file.name, url:''}]); }});
A.DOC_HANDLERS.push({id:'letter', label:'Thư / công văn', action:'Thêm vào Sổ thư đến – đi (tự điền số, ngày, trích yếu, người gửi)',
  test:t => has(t.slice(0, 900), ['kinh gui', 'v v', 've viec', 'subject', 'dear', 'noi nhan']) * 0.9,
  run:async file => { const r = await A.readDocFields(file, 'letter'); let up = []; try{ up = await A.uploadFiles([file], 'Thư đến – đi'); }catch(e){} (await ready('openLetterFromFile', 'evn/hop-cdt/thu'))('letters', r, up.length ? up : [{name:file.name, url:''}]); }});
A.DOC_HANDLERS.push({id:'rfq', label:'Thư mời chào giá', action:'Thêm vào Sổ thư mời chào giá',
  test:t => /thu moi chao gia/.test(t.slice(0, 800)) ? 3 : 0,
  run:async file => { const r = await A.readDocFields(file, 'rfq'); let up = []; try{ up = await A.uploadFiles([file], 'Thư mời chào giá'); }catch(e){} (await ready('openLetterFromFile', 'ntp/soan-thao/chao-gia'))('rfq', r, up.length ? up : [{name:file.name, url:''}]); }});
A.DOC_HANDLERS.push({id:'nego', label:'Biên bản thương thảo / thư mời đàm phán', action:'Lưu vào Bộ hồ sơ của gói (Bộ soạn thảo & đàm phán)',
  test:t => /bien ban thuong thao|thu moi dam phan|bien ban dam phan/.test(t.slice(0, 900)) ? 4 : 0,
  run:async (file, data) => { const t = data.text || ''; const nm = S(readContract(t, file.name).f.name || file.name.replace(/\.[^.]+$/, '')).replace(/\s*[–-]\s*Dự án.*$/i, '');
    const kind = /bien ban/.test(N(t.slice(0, 900))) ? 'Biên bản thương thảo' : 'Thư mời đàm phán'; const nt = N(t);
    const toks = r => N(r.name).split(' ').filter(w => w.length >= 3 && !/^(chon|goi|bo|ho|so|thau|cong|viec)$/.test(w));
const ex = A.list('draftsets').find(r => { const k = toks(r); return k.length && k.every(w => nt.includes(w)); }) || A.list('draftsets').find(r => N(r.name).includes(N(nm).slice(0, 30)) || N(nm).includes(N(r.name).slice(0, 30)));
    let up = []; try{ up = await A.uploadFiles([file], 'Bộ soạn thảo/' + (ex ? ex.name : nm)); }catch(e){}
    const files = (ex && ex.files || []).concat(up.length ? up : [{name:file.name, url:''}]);
    await A.save('draftsets', ex ? ex.id : null, {...(ex ? A.strip(ex) : {kind:'Bộ hồ sơ gói', name:nm}), docs:[...new Set(((ex && ex.docs) || []).concat([kind]))], files});
    A.toast(`Đã lưu ${kind.toLowerCase()} vào bộ hồ sơ “${ex ? ex.name : nm}”`, 4000); A.refresh(); A.go('ntp/soan-thao/bo-ho-so'); }});
A.DOC_HANDLERS.push({id:'guarantee', label:'Thư bảo lãnh', action:'Thêm vào bảng bảo lãnh (tự điền số, ngân hàng, số tiền, hiệu lực)',
  test:t => (/thu bao lanh|bank guarantee|performance bond|bao lanh thuc hien|bao lanh tam ung|bao lanh bao hanh/.test(t.slice(0, 1500)) ? 2.5 : 0),
  run:async file => { const d = A.DEFS.jvsec; const r = await A.readDocFields(file, 'guarantee', d); let up = []; try{ up = await A.uploadFiles([file], 'Bảo lãnh'); }catch(e){} A.regEdit('jvsec', null, null, {...r.f, files:up.length ? up : [{name:file.name, url:''}]}); setTimeout(() => A.markFilled(document.querySelector('.modal'), Object.keys(r.f), r), 30); }});
}
