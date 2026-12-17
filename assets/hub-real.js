/* Nhận dạng các file theo dõi thật của phòng (sổ Excel nhiều trang tính, bộ hồ sơ nén .zip)
   và cập nhật nhiều bảng của web cùng lúc. Chỉ thêm / sửa – không xóa dữ liệu đã có. */
{
const A = App, esc = A.esc, $ = A.$, N = A.normText;
const F = (k, l, t = 'text', o = {}) => ({k, l, t, ...o});
['hsttchk', 'epcrev', 'epcdocs'].forEach(c => { if(!A.COLS.includes(c)) A.COLS.push(c); });

/* ---------------- tiện ích chung ---------------- */
const S = v => v === null || v === undefined ? '' : String(v).replace(/\s+/g, ' ').trim();
const num = v => A.toNum(v);
const iso = v => A.toISO(v);
const isNum = v => typeof v === 'number' && isFinite(v);
const nz = v => isNum(v) && Math.abs(v) > 0.0001;
const vnd = v => isNum(v) ? Math.round(v).toLocaleString('vi-VN') : S(v);
const clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== null && v !== undefined && !(typeof v === 'number' && !isFinite(v)) && !(Array.isArray(v) && !v.length)));
const merge = (old, nu) => ({...(old ? A.strip(old) : {}), ...clean(nu)});
const dmy = (d, m, y) => { d = num(d); m = num(m); y = num(y); return d && m && y ? iso(`${d}/${m}/${y}`) : ''; };
const firstDate = s => { const m = /(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})/.exec(S(s)); return m ? iso(m[0]) : ''; };
const timeOf = v => { if(!isNum(v)) return ''; const f = v - Math.floor(v); if(f < 0.0001) return ''; const mm = Math.round(f * 1440); return `${String(Math.floor(mm / 60)).padStart(2, '0')}:${String(mm % 60).padStart(2, '0')}`; };
const sheetBy = (data, ...names) => data.sheets.find(s => names.some(n => N(s.name) === n)) || data.sheets.find(s => names.some(n => N(s.name).includes(n)));
/* tiêu đề nhiều dòng: dòng trên được kéo sang các ô gộp bên phải, nối với dòng dưới */
function labels(rows, h, depth = 2){
  const W = Math.max(...rows.slice(Math.max(0, h - 1), h + depth).map(r => r.length), 0), out = Array(W).fill('');
  for(let d = 0; d < depth; d++){ const r = rows[h + d] || []; let last = ''; for(let j = 0; j < W; j++){ const v = N(r[j]); if(d < depth - 1){ if(v) last = v; else if(j && !v && (rows[h + d + 1] || [])[j] !== '' && (rows[h + d + 1] || [])[j] !== undefined) {} else last = v; out[j] = (out[j] + ' ' + (v || (d < depth - 1 ? last : ''))).trim(); } else out[j] = (out[j] + ' ' + v).trim(); } }
  return out;
}
/* tìm cột: mỗi lựa chọn là "a&b&!c" (phải có a và b, không có c) */
const col = (L, ...alts) => { for(const a of alts){ const p = a.split('&'); const i = L.findIndex(l => p.every(t => t[0] === '!' ? !l.includes(t.slice(1)) : l.includes(t))); if(i >= 0) return i; } return -1; };
const at = (r, i) => i >= 0 ? r[i] : '';
const findRow = (rows, tests, max = 25) => rows.slice(0, max).findIndex(r => tests.every(t => r.some(c => N(c).includes(t))));
const rowsText = s => s.rows.slice(0, 12).map(r => r.map(N).join(' ')).join(' ');

/* ---------------- khung: hồ sơ nhận dạng ---------------- */
A.PROFILES = [];
A.profile = p => A.PROFILES.push(p);
A.matchProfile = data => { if(!data || data.kind !== 'sheet') return null; const x = A.PROFILES.map(p => ({p, s:p.test(data)})).filter(x => x.s > 0).sort((a, b) => b.s - a.s)[0]; return x ? x.p : null; };

A.openProfile = async (file, data, p) => {
  let R; try{ R = await p.parse(data, file); }catch(e){ console.error(e); return A.toast('Không đọc được nội dung: ' + (e.message || e), 4500); }
  const parts = R.parts.filter(x => x.n > 0 || x.always);
  const m = A.modal({title:`Cập nhật từ file: ${file.name}`, wide:true, body:`<div class="imp">
    <div class="alert soon" style="background:var(--teal2);border-color:var(--teal)"><div>Web nhận ra đây là <b>${esc(p.label)}</b>.${parts.length ? ' Chọn các phần muốn cập nhật:' : ''}</div></div>
    ${parts.length ? `<div class="prof">${parts.map((x, i) => `<label class="pfrow"><input type="checkbox" data-p="${i}" ${x.off ? '' : 'checked'}><span><b>${esc(x.label)}</b> <span class="chip on">${x.n}</span><small>${x.note || ''}</small></span></label>`).join('')}</div>` : `<div class="empty">File chưa có dòng số liệu nào để cập nhật${R.empty ? ' – ' + esc(R.empty) : ''}.</div>`}
    <div data-ui></div>
    ${R.changes && R.changes.length ? `<details class="mut" open><summary><b>${R.changes.length} thông tin khác với số liệu đang có trên web</b> – sẽ được thay bằng số trong file</summary><small>${R.changes.slice(0, 40).map(esc).join('<br>')}</small></details>` : ''}
    ${R.skipped && R.skipped.length ? `<details class="mut"><summary>${R.skipped.length} dòng bỏ qua</summary><small>${R.skipped.slice(0, 40).map(esc).join('<br>')}</small></details>` : ''}
    <label class="row"><input type="checkbox" data-keep checked> Lưu file gốc vào Thư viện (thư mục “Trang web/Tải lên”)</label></div>`,
    foot:`<button class="btn" data-x>Hủy</button>${p.generic === false ? '' : '<button class="btn" data-gen>Chọn bảng thủ công</button>'}<button class="btn pri" data-ok ${parts.length ? '' : 'disabled'}>Cập nhật</button>`});
  const st = {};
  if(R.ui) R.ui($('[data-ui]', m.el), st);
  const g = $('[data-gen]', m.el); if(g) g.onclick = () => { m.close(); A.openImport(file, {generic:true}); };
  $('[data-ok]', m.el).onclick = async () => {
    const btn = $('[data-ok]', m.el); btn.disabled = true; btn.textContent = 'Đang cập nhật…';
    const pick = A.$$('[data-p]', m.el).filter(x => x.checked).map(x => parts[+x.dataset.p]);
    const done = [];
    try{
      const orig = $('[data-keep]', m.el).checked ? await A.saveOriginal(file, 'Tải lên/' + p.label) : null;
      if(R.commit) await R.commit(pick, st, orig);
      for(const x of pick){ const r = x.apply ? await x.apply(st, orig) : null; done.push(`${x.label}: ${r && r.n !== undefined ? r.n : x.n}`); }
      await A.logUpload({name:file.name, url:orig ? orig.url : '', table:p.id, label:p.label, rows:pick.reduce((s, x) => s + x.n, 0), note:done.join('; ')});
      m.close(); A.toast('Đã cập nhật – ' + done.join(' · '), 5200); A.refresh();
      const go = (pick[0] && pick[0].route) || p.route; if(go) A.go(go);
    }catch(e){ console.error(e); btn.disabled = false; btn.textContent = 'Thử lại'; A.toast('Không cập nhật được: ' + (e.message || e), 5000); }
  };
};

/* ---------------- hợp đồng: tìm theo số ---------------- */
const keyNo = s => N(s).replace(/\s+/g, '');
const findContract = (no, name) => {
  const k = keyNo(no), C = A.list('contracts');
  if(k) { const c = C.find(x => keyNo(x.no) === k) || C.find(x => x.no && k.length > 8 && (keyNo(x.no).startsWith(k) || k.startsWith(keyNo(x.no)))); if(c) return c; }
  const n = N(name); if(n.length > 3) return C.find(x => [x.abbr, x.party].some(v => v && (N(v) === n || N(v).includes(n))));
  return null;
};
const payKey = s => { const m = /^(tam ung(?: (?:dot|lan) \d+)?|dot \d+|lan \d+|quyet toan|giu lai)/.exec(N(s)); return m ? m[1] : N(s).slice(0, 24); };
const secKind = s => { s = N(s); return /bao hanh|blbh/.test(s) ? 'bh' : /tam ung|bltu/.test(s) ? 'tu' : /thuc hien|blthhd|blhd|bao dam thuc hien/.test(s) ? 'thhd' : /giu lai/.test(s) ? 'gl' : s.slice(0, 12); };
const SEC_T = {tu:'Bảo lãnh tạm ứng (BLTU)', thhd:'Bảo lãnh thực hiện HĐ (BLHĐ)', bh:'Bảo lãnh bảo hành (BLBH)', gl:'Bảo lãnh tiền giữ lại'};
const secStatus = s => { const n = N(s); if(!n) return ''; if(/khong ap dung/.test(n)) return 'NA'; if(/het hieu luc|da thu hoi het|giai toa|da tra/.test(n)) return 'Đã giải tỏa'; if(/con hieu luc/.test(n)) return 'Còn hiệu lực'; if(/chua co|chua nhan|chua den han|chua phat hanh/.test(n)) return 'Chưa phát hành'; if(/da gia han/.test(n)) return 'Đã gia hạn'; return ''; };
const zeroish = v => isNum(v) ? v : /^khong$|^0$/.test(N(v)) ? 0 : S(v);
const splitNoBank = s => { s = S(s); const i = s.search(/\s[–-]\s/); return i > 0 ? {no:s.slice(0, i).trim(), bank:s.slice(i + 3).trim()} : {no:s, bank:''}; };

/* ================= 1. SỔ THEO DÕI HỢP ĐỒNG & THANH TOÁN NHÀ THẦU PHỤ ================= */
A.profile({id:'ntpbook', label:'Sổ theo dõi hợp đồng & thanh toán nhà thầu phụ', route:'ntp/thanh-toan/so',
  test:d => (sheetBy(d, 'danh sach ntp') ? 3 : 0) + (d.sheets.some(s => /^llm ntp/.test(N(s.name))) ? 3 : 0) + (sheetBy(d, 'bl thhd bltu blbh', 'blthhd bltu blbh', 'han hieu luc bl') ? 1 : 0),
  parse:d => {
    const skipped = [], C = new Map(); // key -> {no, data, pays:[], secs:[]}
    const alias = {};
    const get = (no, name) => { const k = keyNo(no) || 'n:' + N(name); if(!C.has(k)) C.set(k, {no, name, data:{}, pays:[], secs:[]}); return C.get(k); };
    /* a) danh sách hợp đồng */
    const ds = sheetBy(d, 'danh sach ntp'); let epcVnd = null;
    if(ds){ ds.rows.slice(0, 8).forEach(r => { const i = r.findIndex(c => /gia hd epc quy doi/.test(N(c))); if(i >= 0){ const v = r.slice(i + 1).find(isNum); if(v) epcVnd = v; } });
      const h = findRow(ds.rows, ['hop dong']) >= 0 ? ds.rows.slice(0, 25).findIndex(r => r.some(c => /^so (hop dong|hd)$/.test(N(c)))) : -1;
      if(h >= 0){
        const L = labels(ds.rows, h, 1);
        const c = {no:col(L, 'so hop dong', 'so hd'), abbr:col(L, 'viet tat'), party:col(L, 'ten day du', 'nha thau&!viet tat'), name:col(L, 'pham vi', 'noi dung'), ntpType:col(L, 'loai ntp', 'loai'), group:col(L, 'nhom theo doi', 'nhom'), cur:col(L, 'dong tien'),
          in60:col(L, 'gioi han 60'), v0:col(L, 'gthd chua thue&!quy doi'), vat:col(L, 'thue gtgt'), v1:col(L, 'gom thue'), sign:col(L, 'ngay ky'), appr:col(L, 'chap thuan'), adv:col(L, 'tam ung&!luy ke&!thu hoi'), rec:col(L, 'thu hoi'), ret:col(L, 'giu lai'), days:col(L, 'han tt'), dayType:col(L, 'loai ngay'), basis:col(L, 'can cu'), note:col(L, 'ghi chu', 'thong tin khac')};
        ds.rows.slice(h + 1).forEach(r => {
          const no = S(at(r, c.no)); if(!no || /^tong/i.test(no)) return;
          const party = S(at(r, c.party)); if(!party && !S(at(r, c.abbr))){ skipped.push('Danh sách NTP: ' + no); return; }
          const v0 = at(r, c.v0), v1 = at(r, c.v1), cur = S(at(r, c.cur)) || 'VND';
          const value = isNum(v0) && v0 ? `${vnd(v0)} ${cur} chưa VAT${isNum(v1) && v1 ? `; gồm VAT ${vnd(v1)}` : ''}` : S(v0) ? `${S(v0)} (chưa VAT)${S(v1) ? `; gồm VAT ${S(v1)}` : ''}` : '';
          const pd = num(at(r, c.days)), rawDays = S(at(r, c.days));
          const x = get(no, party); if(S(at(r, c.abbr))) alias[N(at(r, c.abbr))] = no;
          Object.assign(x.data, clean({no, party, abbr:S(at(r, c.abbr)), name:S(at(r, c.name)), ntpType:S(at(r, c.ntpType)), group:S(at(r, c.group)), value, signDate:iso(at(r, c.sign)), approveDate:iso(at(r, c.appr)),
            advance:zeroish(at(r, c.adv)), recover:String(zeroish(at(r, c.rec))), retention:zeroish(at(r, c.ret)), in60:/khong/.test(N(at(r, c.in60))) ? 'Không' : S(at(r, c.in60)) ? 'Có' : '', payDays:pd || '', dayType:S(at(r, c.dayType)) || (/lam viec/.test(N(rawDays)) ? 'Ngày làm việc' : ''), terms:S(at(r, c.basis))}));
          if(!x.data.terms && S(at(r, c.note))) x.data.payNote = S(at(r, c.note));
        });
      }
    }
    /* b) thanh toán từng đợt (LLM-NTP VND / USD) */
    d.sheets.filter(s => /^llm ntp/.test(N(s.name))).forEach(s => {
      const h = findRow(s.rows, ['hop dong so']); if(h < 0) return;
      const usd = /usd/.test(N(s.name)), cur = usd ? ' USD' : ' VND';
      const L = labels(s.rows, h, 2);
      const c = {stt:0, ntp:col(L, 'nha thau'), no:col(L, 'hop dong so'), desc:col(L, 'noi dung'), gv:col(L, 'gia hd chua thue', 'gthd chua thue'), g0:col(L, 'gtht chua thue', 'hoan thanh&chua thue'), tax:col(L, 'gtht&thue gtgt&!gom', 'thue gtgt&!gom&!suat'), g1:col(L, 'gom thue'), ret:col(L, 'giu lai'), rec:col(L, 'thu hoi tam ung'),
        ded:col(L, 'khau tru'), req:col(L, 'de nghi va chap'), recv:col(L, 'ngay nhan', 'xac nhan hstt'), due:col(L, 'han thanh toan'), appr:col(L, 'phe duyet tt'), paid:col(L, 'chuyen tien'), inv:col(L, 'ky hieu', 'hoa don'), rate:col(L, 'thue suat'), st:col(L, 'tinh trang'), note:col(L, 'ghi chu')};
      const invD = c.inv >= 0 && /^ngay/.test(N((s.rows[h + 1] || [])[c.inv + 1])) ? c.inv + 1 : -1;
      let cur0 = null;
      s.rows.slice(h + 2).forEach(r => {
        const a = S(at(r, c.no)), stt = r[0];
        if((isNum(stt) || /^\d+$/.test(S(stt))) && a && !/^(dot|tam ung|lan)\b/.test(N(a))){ if(/^\[/.test(a) || /^\[/.test(S(at(r, c.ntp)))){ cur0 = null; return; } cur0 = get(a, S(at(r, c.ntp))); cur0.cur = cur; if(/don gia/.test(N(at(r, c.gv)))) cur0.unit = true; return; }
        if(!cur0 || !a || /gthd|ty le/.test(N(a))) return;
        if(!/^(dot|tam ung|lan|quyet toan|giu lai)/.test(N(a))) return;
        const req = at(r, c.req), g1 = at(r, c.g1), stT = S(at(r, c.st)), paidV = at(r, c.paid);
        if(!nz(req) && !nz(g1) && !nz(at(r, c.g0)) && !stT && !iso(at(r, c.recv))) return;
        const paidISO = iso(paidV), paid = paidISO || /da tt|da thanh toan/.test(N(paidV)) || /da thanh toan/.test(N(stT));
        const inv = S(at(r, c.inv)), invDate = invD >= 0 ? dmy(r[invD], r[invD + 1], r[invD + 2]) : '';
        const desc = S(at(r, c.desc));
        cur0.pays.push(clean({name:desc ? `${a} – ${desc}` : a, amount:nz(req) ? vnd(req) + cur : '', gtht:nz(at(r, c.g0)) ? at(r, c.g0) : '', gthtVat:nz(g1) ? g1 : '', ret:nz(at(r, c.ret)) ? at(r, c.ret) : '', rec:nz(at(r, c.rec)) ? at(r, c.rec) : '', ap:nz(req) ? req : '',
          submitDate:iso(at(r, c.recv)), dueDate:iso(at(r, c.due)), approveDate:iso(at(r, c.appr)), paidDate:paidISO || (paid ? (iso(at(r, c.appr)) || '') : ''), paidNote:paid && !paidISO ? 'Đã TT (file không ghi ngày chuyển tiền)' : '',
          cond:inv ? `Hóa đơn ${inv}${invDate ? ' ngày ' + A.fmt(invDate) : ''}` : '', vatRate:isNum(at(r, c.rate)) ? at(r, c.rate) : '', stepNote:S(at(r, c.note)),
          status:paid ? 'Đã thanh toán' : iso(at(r, c.recv)) ? 'Đã nộp hồ sơ' : 'Chưa nộp', ref:'Excel ' + s.name}));
      });
    });
    /* c) bảo lãnh */
    const bl = sheetBy(d, 'blthhd bltu blbh', 'bl thhd bltu blbh');
    if(bl){
      const h = findRow(bl.rows, ['so hop dong', 'nha thau']);
      if(h >= 0){ const L = labels(bl.rows, h, 1);
        const c = {no:col(L, 'so hop dong'), ntp:col(L, 'nha thau'), tuNo:col(L, 'bao lanh tam ung'), thNo:col(L, 'bao lanh thhd', 'so bao lanh thhd'), rule:col(L, 'quy dinh'), prog:col(L, 'tinh trang thuc hien'), tuExp:col(L, 'het han bl tam ung'), thExp:col(L, 'het han bl thhd'), tuSt:col(L, 'tinh trang bltu'), thSt:col(L, 'tinh trang blthhd'), bhExp:col(L, 'bl bao hanh&het han', 'het han bl bao hanh'), tuV:col(L, 'gia tri bltu'), thV:col(L, 'gia tri blthhd'), bhNo:col(L, 'so bl bao hanh'), bhV:col(L, 'gia tri bl bao hanh'), note:col(L, 'ghi chu')};
        bl.rows.slice(h + 1).forEach(r => {
          const no = S(at(r, c.no)); if(!no) return; const x = get(no, S(at(r, c.ntp))); if(S(at(r, c.ntp))) alias[N(at(r, c.ntp))] = no;
          if(S(at(r, c.prog))) x.data.progress = S(at(r, c.prog));
          if(S(at(r, c.rule))) x.data.secRule = S(at(r, c.rule));
          [['tu', c.tuNo, c.tuExp, c.tuSt, c.tuV], ['thhd', c.thNo, c.thExp, c.thSt, c.thV], ['bh', c.bhNo, c.bhExp, -1, c.bhV]].forEach(([k, ni, ei, si, vi]) => {
            const raw = S(at(r, ni)), stt = secStatus(S(at(r, si)) || raw); if(!raw && !nz(at(r, vi))) return; if(stt === 'NA' || /khong ap dung/.test(N(raw))) return;
            const nb = /^(chua|khong)/.test(N(raw)) ? {no:raw, bank:''} : splitNoBank(raw);
            const st2 = stt || (nb.no && !/^chua/.test(N(nb.no)) ? 'Còn hiệu lực' : 'Chưa phát hành');
            x.secs.push(clean({type:SEC_T[k], no:nb.no, bank:nb.bank, amount:nz(at(r, vi)) ? vnd(at(r, vi)) : '', expiry:iso(at(r, ei)), expiryNote:iso(at(r, ei)) ? '' : S(at(r, ei)), dueSubmit:st2 === 'Chưa phát hành' ? firstDate(raw + ' ' + S(at(r, si))) : '', status:st2, ref:S(at(r, c.note)) || S(at(r, si))}));
          });
        });
      }
    }
    const hl = sheetBy(d, 'han hieu luc bl');
    if(hl){
      const h = findRow(hl.rows, ['loai bl']);
      if(h >= 0){ const L = labels(hl.rows, h, 1);
        const c = {ntp:col(L, 'nha thau'), type:col(L, 'loai bl'), no:col(L, 'so bl'), issue:col(L, 'ngay phat hanh'), amt:col(L, 'so tien'), req:col(L, 'yeu cau'), chk:col(L, 'doi chieu'), eff:col(L, 'hieu luc ghi'), exp:col(L, 'het han co dinh'), end:col(L, 'moc het'), st:col(L, 'tinh trang'), todo:col(L, 'viec can lam'), sign:col(L, 'nguoi ky')};
        hl.rows.slice(h + 1).forEach(r => {
          const ntp = S(at(r, c.ntp)), type = S(at(r, c.type)); if(!ntp || !type) return;
          const an = alias[N(ntp)] || (Object.entries(alias).find(([k]) => k.includes(N(ntp)) || N(ntp).includes(k)) || [])[1];
          const ct = an ? null : findContract('', ntp);
          const x = an ? get(an, ntp) : ct ? get(ct.no, ct.party) : null; if(!x){ skipped.push('Hạn hiệu lực BL: ' + ntp); return; }
          const raw = S(at(r, c.no)), nb = /^(chua|khong)/.test(N(raw)) ? {no:raw, bank:''} : splitNoBank(raw), stt = secStatus(S(at(r, c.st)));
          x.secs.push(clean({type:SEC_T[secKind(type)] || type, no:nb.no, bank:nb.bank, amount:nz(at(r, c.amt)) ? vnd(at(r, c.amt)) : '', issue:iso(at(r, c.issue)), expiry:iso(at(r, c.exp)), expiryNote:[S(at(r, c.eff)), S(at(r, c.end))].filter(Boolean).join(' – '), dueSubmit:stt === 'Chưa phát hành' ? firstDate(S(at(r, c.st)) + ' ' + S(at(r, c.todo))) : '', status:stt && stt !== 'NA' ? stt : '', ref:[S(at(r, c.st)), S(at(r, c.todo))].filter(Boolean).join(' · '), check:S(at(r, c.chk)), signer:S(at(r, c.sign))}));
        });
      }
    }
    /* d) sổ hợp đồng có tờ trình (Thau phu / HĐ BDA) */
    d.sheets.filter(s => /^(thau phu|hd bda)$/.test(N(s.name))).forEach(s => {
      const h = s.rows.slice(0, 12).findIndex(r => r.some(c => N(c) === 'so hieu hd')); if(h < 0) return;
      const L = labels(s.rows, h, 2);
      const c = {party:col(L, 'chu the'), no:col(L, 'so hieu hd'), kind:col(L, 'ten'), st:col(L, 'tinh trang nhan'), date:col(L, 'ngay&!tt'), obj:col(L, 'doi tuong'), v:col(L, 'vnd'), usd:col(L, 'usd'), tt:col(L, 'ho so phap ly'), ttDate:col(L, 'ngay tt'), ttC:col(L, 'noi dung')};
      const bda = N(s.name) === 'hd bda';
      s.rows.slice(h + 2).forEach(r => {
        const no = S(at(r, c.no)); if(!no || !S(at(r, c.party))) return;
        const x = get(no, S(at(r, c.party)));
        const add = clean({kindDoc:S(at(r, c.kind)), docStatus:[S(at(r, c.st)), S(r[c.st + 1])].filter(Boolean).join('; '), ttNo:S(at(r, c.tt)), ttDate:iso(at(r, c.ttDate)), ttContent:S(at(r, c.ttC))});
        if(!x.data.party) Object.assign(add, clean({party:S(at(r, c.party)), name:S(at(r, c.obj)), signDate:iso(at(r, c.date)), value:nz(at(r, c.v)) ? `${vnd(at(r, c.v))} VND (chưa VAT)` : nz(at(r, c.usd)) ? `${vnd(at(r, c.usd))} USD` : '', signer:bda ? 'Ban dự án ký (≤ 5 tỷ)' : ''}));
        Object.keys(add).forEach(k => { if(!x.data[k]) x.data[k] = add[k]; });
      });
    });
    /* e) nhật ký kiểm tra hồ sơ thanh toán */
    const kt = sheetBy(d, 'kiem tra hstt'); const chk = [];
    if(kt){ const h = findRow(kt.rows, ['ntp', 'dot']); if(h >= 0){ const L = labels(kt.rows, h, 1);
      const c = {stt:col(L, 'stt'), ntp:col(L, 'ntp'), dot:col(L, 'dot'), doc:col(L, 'tai lieu'), kind:col(L, 'loai'), lv:col(L, 'muc do'), ct:col(L, 'noi dung'), fix:col(L, 'de nghi'), basis:col(L, 'can cu'), st:col(L, 'tinh trang')};
      kt.rows.slice(h + 1).forEach(r => { const ntp = S(at(r, c.ntp)), ct = S(at(r, c.ct)); if(!ntp || !ct) return; chk.push(clean({ntp, batch:S(at(r, c.dot)), doc:S(at(r, c.doc)), kind:S(at(r, c.kind)), level:S(at(r, c.lv)), content:ct, fix:S(at(r, c.fix)), basis:S(at(r, c.basis)), status:S(at(r, c.st)).replace(/^—$/, '') || (/bat buoc/.test(N(at(r, c.lv))) ? 'Chưa sửa' : ''), stt:S(at(r, c.stt))})); }); } }

    const list = [...C.values()].filter(x => !/^t[oổ]ng c[oộ]ng/i.test(String(x.no || '').trim()));   // the Excel total row is not a contract
    const known = list.filter(x => findContract(x.no, x.data.party || x.name) || x.data.party);
    list.filter(x => !known.includes(x)).forEach(x => skipped.push('Không rõ nhà thầu: ' + x.no));
    const nPay = known.reduce((s, x) => s + x.pays.length, 0), nSec = known.reduce((s, x) => s + x.secs.length, 0), nNew = known.filter(x => !findContract(x.no, x.data.party)).length;
    const writeContracts = async what => {
      const ops = known.map(x => {
        const ex = findContract(x.no, x.data.party || x.name);
        const base = ex ? A.strip(ex) : {type:'HĐ thầu phụ', src:'Excel theo dõi HĐ NTP'};
        const dat = {...x.data}; if(x.unit && ex && ex.value && isNum(num(dat.value && dat.value.split(' ')[0]))) delete dat.value;
        const out = what.c ? merge(base, dat) : {...base};
        if(!out.no) out.no = x.no;
        if(what.p && x.pays.length){ const P = (base.payments || []).slice(); x.pays.forEach(p => { const k = payKey(p.name); const i = P.findIndex(q => payKey(q.name) === k); if(i >= 0) P[i] = {...P[i], ...clean(p), name:P[i].name && P[i].name.length > p.name.length ? P[i].name : p.name}; else P.push(p); }); P.forEach(q => { if(q.paidDate) delete q.paidNote; }); out.payments = P; }
        if(what.s && x.secs.length){ const Q = (base.securities || []).slice(); x.secs.forEach(s => { const k = secKind(s.type); const i = Q.findIndex(q => secKind(q.type) === k); if(i >= 0) Q[i] = {...Q[i], ...clean(s), ref:s.ref || Q[i].ref}; else Q.push(s); }); out.securities = Q; }
        return {path:`contracts/${ex ? ex.id : 'x-' + (x.no || x.name).replace(/[^A-Za-z0-9.\-]/g, '_')}`, data:out};
      });
      await A.batchWrite(ops, 'Đang lưu hợp đồng'); return {n:ops.length};
    };
    /* thông tin khác với web */
    const changes = [];
    known.forEach(x => { const ex = findContract(x.no, x.data.party || x.name); if(!ex) return; [['value', 'Giá trị'], ['signDate', 'Ngày ký'], ['payDays', 'Hạn thanh toán']].forEach(([k, l]) => { const a = S(ex[k]), b = S(x.data[k]); if(k === 'value' && x.unit) return; const fn = v => (String(v).match(/[\d.,]+/) || [''])[0].replace(/[.,]/g, ''); if(k === 'value' && fn(a) === fn(b)) return; if(a && b && N(a) !== N(b)) changes.push(`${ex.no}: ${l} ${k === 'signDate' ? A.fmt(a) : a} → ${k === 'signDate' ? A.fmt(b) : b}`); }); });
    const commit = async pick => {
      const want = {c:pick.some(x => x.key === 'c'), p:pick.some(x => x.key === 'p'), s:pick.some(x => x.key === 's')};
      if(want.c || want.p || want.s) await writeContracts(want);
      if(want.c && epcVnd && (A.cfg || {}).epcVnd !== epcVnd) await A.setCfg({epcVnd});
    };
    return {skipped, changes, commit, parts:[
      {key:'c', label:'Sổ hợp đồng nhà thầu phụ', n:known.filter(x => Object.keys(x.data).length > 2).length, note:nNew ? ` – ${nNew} hợp đồng mới` : ' – giá trị, ngày ký, điều kiện thanh toán, tờ trình', route:'ntp/hop-dong/danh-sach'},
      {key:'p', label:'Theo dõi thanh toán (các đợt)', n:nPay, note:' – giá trị, ngày nhận hồ sơ, hạn trả, hóa đơn, tình trạng', route:'ntp/thanh-toan/so'},
      {key:'s', label:'Bảo lãnh của nhà thầu phụ', n:nSec, note:' – số, ngân hàng, giá trị, hiệu lực, việc cần làm', route:'ntp/bao-lanh'},
      {key:'k', label:'Nhật ký kiểm tra hồ sơ thanh toán', n:chk.length, note:` – ${chk.filter(x => /bat buoc/.test(N(x.level)) && !/da sua/.test(N(x.status))).length} lỗi bắt buộc sửa chưa xử lý`, route:'ntp/thanh-toan/kiem-tra', apply:async () => {
        const E = A.list('hsttchk'); const ops = chk.map(r => { const ex = E.find(x => N(x.ntp) === N(r.ntp) && N(x.batch) === N(r.batch) && N(x.content).slice(0, 60) === N(r.content).slice(0, 60)); return {path:`hsttchk/${ex ? ex.id : A.uid()}`, data:merge(ex, r)}; });
        await A.batchWrite(ops); return {n:ops.length}; }}]};
  }});

/* ================= 2. SỔ THEO DÕI THANH TOÁN HỢP ĐỒNG EPC ================= */
A.profile({id:'epcbook', label:'Sổ theo dõi thanh toán hợp đồng EPC', route:'evn/thanh-toan/theo-doi',
  test:d => (sheetBy(d, 'th payment') ? 3 : 0) + (sheetBy(d, 'bao lanh hd epc') ? 2 : 0) + (sheetBy(d, 'th dt theo hd') ? 2 : 0),
  parse:d => {
    const parts = [], skipped = [];
    /* a) đợt thanh toán */
    const tp = sheetBy(d, 'th payment'), pays = [];
    if(tp){ const h = findRow(tp.rows, ['so dntt']); if(h >= 0){
      const L = labels(tp.rows, h, 3);
      const c = {no:col(L, 'so dntt'), kind:col(L, 'noi dung'), g0u:col(L, 'gtht truoc vat&usd'), g0v:col(L, 'gtht truoc vat&vnd'), ru:col(L, 'khau tru tam ung&usd'), rv:col(L, 'khau tru tam ung&vnd'), tu:col(L, 'giu lai&usd'), tv:col(L, 'giu lai&vnd'), du:col(L, 'de nghi tt&usd'), dv:col(L, 'de nghi tt&vnd'),
        lt:col(L, 'thu de trinh&so thu'), ld:col(L, 'thu de trinh&ngay'), inv:col(L, 'hoa don&so hd'), ps:col(L, 'bang gia'), code:col(L, 'ma hieu'), dot:col(L, 'dot'), h28:col(L, 'han cdt thong bao'), rl:col(L, 'thu phan hoi&so thu'), rd:col(L, 'thu phan hoi&ngay'), h42:col(L, 'han cdt thanh toan'), pu:col(L, 'thuc nhan&usd'), pv:col(L, 'thuc nhan&vn'), pd:col(L, 'ngay nhan&ngay'), st:col(L, 'tinh trang thanh'), note:col(L, 'ghi chu')};
      tp.rows.slice(h + 3).forEach(r => { const no = S(at(r, c.no)); if(!no || /^tong/i.test(no)) return;
        pays.push(clean({no, kind:S(at(r, c.kind)), usd:num(at(r, c.du)), vnd:num(at(r, c.dv)), recUsd:num(at(r, c.ru)), recVnd:num(at(r, c.rv)), retUsd:num(at(r, c.tu)), retVnd:num(at(r, c.tv)), gthtUsd:num(at(r, c.g0u)), gthtVnd:num(at(r, c.g0v)),
          letter:S(at(r, c.lt)), dComplete:c.ld >= 0 ? dmy(r[c.ld], r[c.ld + 1], r[c.ld + 2]) : '', invoice:S(at(r, c.inv)), ps:S(at(r, c.ps)), code:S(at(r, c.code)), dot:S(at(r, c.dot)), replyRef:S(at(r, c.rl)), dReply:c.rd >= 0 ? dmy(r[c.rd], r[c.rd + 1], r[c.rd + 2]) : '',
          lUsd:num(at(r, c.pu)), lVnd:num(at(r, c.pv)), dPaid:c.pd >= 0 ? dmy(r[c.pd], r[c.pd + 1], r[c.pd + 2]) : '', payStatus:S(at(r, c.st)), note:S(at(r, c.note))})); }); } }
    parts.push({label:'Bảng theo dõi thanh toán EPC (các đợt)', n:pays.length, always:true, note:pays.length ? '' : ' – trang “TH Payment” chưa nhập số ĐNTT nào', route:'evn/thanh-toan/theo-doi', off:!pays.length, apply:async () => {
      const E = A.list('epcpay'); const ops = pays.map(p => { const ex = E.find(x => N(x.no) === N(p.no)); return {path:`epcpay/${ex ? ex.id : A.uid()}`, data:merge(ex, p)}; }); await A.batchWrite(ops); return {n:ops.length}; }});
    /* b) doanh thu theo hạng mục */
    const dt = sheetBy(d, 'th dt theo hd'), rev = [];
    if(dt){ const h = findRow(dt.rows, ['noi dung cong viec', 'ma hieu']); if(h >= 0){ const L = labels(dt.rows, h, 2);
      const c = {code:col(L, 'ma hieu'), name:col(L, 'noi dung'), cu:col(L, 'gia tri hop dong&usd'), cv:col(L, 'gia tri hop dong&vnd'), ru:col(L, 'doanh thu chua vat&usd', 'doanh thu (chua&usd'), rv:col(L, 'doanh thu chua vat&vnd'), pu:col(L, 'dntt&usd'), pv:col(L, 'dntt&vnd'), tu:col(L, 'chuyen tra&usd'), tv:col(L, 'chuyen tra&vnd'), lu:col(L, 'con lai&usd'), lv:col(L, 'con lai&vnd'), note:col(L, 'ghi chu')};
      let part = '', stop = false; dt.rows.slice(h + 2).forEach((r, i) => { const code = S(at(r, c.code)), name = S(at(r, c.name));
        if(stop || /doi chieu/.test(N(name))){ stop = true; return; }
        if(!code && /^phan /i.test(name)){ part = name; return; } if(!code || /tong/i.test(name)) return;
        rev.push(clean({code, name, part, ord:i, cUsd:num(at(r, c.cu)), cVnd:num(at(r, c.cv)), rUsd:num(at(r, c.ru)), rVnd:num(at(r, c.rv)), pUsd:num(at(r, c.pu)), pVnd:num(at(r, c.pv)), tUsd:num(at(r, c.tu)), tVnd:num(at(r, c.tv)), lUsd:num(at(r, c.lu)), lVnd:num(at(r, c.lv)), note:S(at(r, c.note))})); }); } }
    parts.push({label:'Doanh thu theo hạng mục hợp đồng', n:rev.length, note:' – giá trị HĐ, doanh thu, đã đề nghị, đã chuyển trả, còn lại', route:'evn/thanh-toan/doanh-thu', apply:async () => {
      const E = A.list('epcrev'); const ops = rev.map(p => { const ex = E.find(x => N(x.code) === N(p.code)); return {path:`epcrev/${ex ? ex.id : 'c-' + p.code.replace(/[^A-Za-z0-9]/g, '_')}`, data:merge(ex, p)}; }); await A.batchWrite(ops); return {n:ops.length}; }});
    /* c) bảo lãnh LILAMA cấp cho CĐT */
    const bl = sheetBy(d, 'bao lanh hd epc'), bonds = [];
    if(bl){ const h = findRow(bl.rows, ['loai bao lanh']); if(h >= 0){ const L = labels(bl.rows, h, 1);
      const c = {type:col(L, 'loai bao lanh'), basis:col(L, 'can cu'), rate:col(L, 'ty le'), usd:col(L, 'usd'), vnd:col(L, 'vnd'), rule:col(L, 'han nop&hieu luc'), bank:col(L, 'ngan hang'), no:col(L, 'so bao lanh'), issue:col(L, 'ngay phat hanh'), exp:col(L, 'ngay het han'), st:col(L, 'tinh trang'), note:col(L, 'ghi chu'), first:col(L, 'lan dau')};
      bl.rows.slice(h + 1).forEach(r => { const t = S(at(r, c.type)); if(!t) return; const u = num(at(r, c.usd)), v = num(at(r, c.vnd));
        const tn = N(t), type = /bao hanh/.test(tn) ? 'Bảo lãnh bảo hành' : /giu lai/.test(tn) ? 'Bảo lãnh tiền giữ lại' : /bo sung/.test(tn) ? 'Bảo lãnh tạm ứng bổ sung tuabin khí' : /tam ung/.test(tn) ? 'Bảo lãnh tạm ứng' : /thuc hien/.test(tn) ? 'Bảo lãnh thực hiện hợp đồng' : 'Khác';
        bonds.push(clean({member:'LILAMA', type, title:t, no:S(at(r, c.no)), bank:S(at(r, c.bank)), amount:v || u || '', cur:v ? 'VND' : u ? 'USD' : '', usd:u || '', vnd:v || '', rate:num(at(r, c.rate)), issue:iso(at(r, c.issue)), expiry:iso(at(r, c.exp)), dueFirst:iso(at(r, c.first)), status:S(at(r, c.st)) || (S(at(r, c.no)) ? 'Còn hiệu lực' : iso(at(r, c.first)) && iso(at(r, c.first)) >= A.today() ? 'Chưa phát hành' : 'Chưa cập nhật'),
          note:[S(at(r, c.basis)) && 'Căn cứ ' + S(at(r, c.basis)), S(at(r, c.rule)), u && v ? `Dự kiến ${vnd(u)} USD + ${vnd(v)} VND` : '', S(at(r, c.note))].filter(Boolean).join('. ')})); }); } }
    parts.push({label:'Bảo lãnh LILAMA nộp CĐT', n:bonds.length, note:' – hạn nộp lần đầu, giá trị dự kiến, số BL khi có', route:'evn/bao-lanh/lilama', apply:async () => {
      const E = A.list('jvsec'); const ops = bonds.map(b => { const ex = E.find(x => x.member === 'LILAMA' && (N(x.title || '') === N(b.title) || (b.no && N(x.no) === N(b.no)))) || (!/bo sung|giu lai/.test(N(b.type)) ? E.find(x => x.member === 'LILAMA' && !x.title && x.type === b.type) : null); return {path:`jvsec/${ex ? ex.id : A.uid()}`, data:merge(ex, b)}; }); await A.batchWrite(ops); return {n:ops.length}; }});
    /* d) bảng kiểm hồ sơ thanh toán theo loại khoản */
    const hs = sheetBy(d, 'ho so thanh toan'), mx = {cols:[], rows:[], notes:[]};
    if(hs){ const h = findRow(hs.rows, ['ho so', 'tam ung']); if(h >= 0){ const H = hs.rows[h]; const cw = H.findIndex(c => /ai lap|cap/.test(N(c)) && /dieu kien|lap/.test(N(c)));
      mx.cols = H.slice(2, cw > 2 ? cw : undefined).map(S).filter(Boolean); let grp = '';
      hs.rows.slice(h + 1).forEach(r => { const a = S(r[0]), b = S(r[1]); if(a && !b && /^[A-Z]\./.test(a)){ grp = a; return; } if(!b){ if(a && a.length > 20) mx.notes.push(a); return; }
        mx.rows.push({grp, no:a, name:b, cells:mx.cols.map((_, i) => S(r[2 + i]).replace(/^✓$/, '✓')), who:cw > 0 ? S(r[cw]) : ''}); });
      hs.rows.slice(0, h).forEach(r => { const a = S(r[0]); if(a && a.length > 30) mx.notes.push(a); }); } }
    if(mx.rows.length) parts.push({label:'Bảng kiểm hồ sơ thanh toán EPC', n:mx.rows.length, note:` loại hồ sơ × ${mx.cols.length} loại khoản thanh toán`, route:'evn/thanh-toan/ho-so', apply:async () => { await A.batchWrite([{path:'epcdocs/matrix', data:{...mx, src:'Theo dõi thanh toán HĐ EPC – trang Hồ sơ thanh toán'}}]); return {n:mx.rows.length}; }});
    return {parts, skipped};
  }});

/* ================= 3. TIÊU CHÍ CĐT ↔ mã mục trong phiếu / thư mục ================= */
const CODE = {'1':'c1', '2':'c2', '3.1':'brc', '3.2':'dkkd', '3.3':'iso', '3.4':'bctc', '3.5':'phep', '4':'htt', '5':'tyd', '6':'ck20', '7':'bcdg', '8':'ts', '9':'uq', '10':'cic'};
const KEYS3 = ['brc', 'dkkd', 'iso', 'bctc'];
const STOPW = /^(cong|ty|company|group|engineering|vietnam|viet|nam|limited|works|corp|tnhh|thiet|dich|jiangsu|shanghai|beijing|henan|shandong|hangzhou|zhejiang|guangdong|tianjin|nanjing|shenzhen|china|korea|japan|asia|pacific|industrial|industry|technology|environmental|equipment|machinery|electric|electrical|heavy|international)$/;
const keysOf = code => { code = S(code).replace(/\.$/, ''); if(code === '3') return KEYS3; if(CODE[code]) return [CODE[code]]; const p = code.split('.')[0]; return p !== '3' && CODE[p] && code.includes('.') ? [CODE[p]] : []; };
const critByText = t => { t = N(t); const C = A.HSNL_CRIT || []; const c = C.find(c => (c.kw || []).some(k => t.includes(k))); return c ? c.k : ''; };
const stOfText = t => { const n = N(t); if(!n) return ''; if(/^(n a|khong ap dung)/.test(n)) return 'na'; if(/\bthieu\b|khong dat|khong phu hop|het han/.test(n)) return 'miss'; if(/yeu cau bo sung|can bo sung|lam ro|chua thay|can kiem tra/.test(n)) return 'warn'; if(/^(dat|chap nhan|da co|co\b)/.test(n)) return 'ok'; return 'warn'; };
const shortName = s => S(s).replace(/\(.*?\)/g, '').replace(/\b(cong ty|co\.?|ltd\.?|jsc|inc\.?)\b/gi, '').trim();
/* ---------------- PHỤ LỤC 5: gói (mục La Mã của PL5B), hạng mục, nhà sản xuất ---------------- */
let P5 = null;
const sing = w => w.length > 4 && w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w;
const P5STOP = /^(and|of|the|for|to|in|with|on|by|a|an|system|systems|plant|equipment|including|accessories|associated|other|others|if|any|specify|cung|cap|goi|thau|hang|muc|va|cac|thiet|bi|he|thong|nha|ho|so|nang|luc)$/;
const ptoks = s => [...new Set(N(s).split(' ').filter(w => w.length > 1 && !/^\d+$/.test(w) && !P5STOP.test(w)).map(sing))];
A.pl5Index = async () => {
  if(P5) return P5;
  let D; try{ D = await A.json('subs.json'); }catch(e){ D = {a:[], b:[]}; }
  const sys = []; let cur = null; const roman = x => /^[IVXLC]+$/.test(x);
  (D.b || []).forEach(r => { const no = S(r.no), item = S(r.item), name = S(r.name), grp = S(r.grp); if(!item || /ghi chu/.test(N(grp))) return;
    const head = !name && (roman(no) || (/^\d+(\.\d+)?$/.test(no) && !/^\(\d+\)|^others?\b|^other,/i.test(item)));
    if(head){ const key = `PL5B|${N(grp)}|${no}|${N(item)}`; cur = sys.find(x => x.key === key); if(!cur){ cur = {key, src:'PL5B', grp, no, name:item, items:[]}; sys.push(cur); } return; }
    if(!cur || cur.grp !== grp){ cur = {key:`PL5B|${N(grp)}|`, src:'PL5B', grp, no:'', name:grp, items:[]}; sys.push(cur); }
    let it = cur.items.find(i => N(i.name) === N(item)); if(!it){ it = {name:item, no, makers:[]}; cur.items.push(it); }
    if(name) it.makers.push({name, origin:S(r.origin), loc:S(r.loc)}); });
  (D.a || []).forEach(r => { const item = S(r.item), name = S(r.name); if(!item || /ghi chu/.test(N(r.grp))) return; const key = `PL5A|${N(item)}`; let x = sys.find(y => y.key === key); if(!x){ x = {key, src:'PL5A', grp:S(r.grp), no:S(r.no), name:item, items:[{name:item, makers:[]}]}; sys.push(x); } if(name) x.items[0].makers.push({name, origin:S(r.origin), loc:S(r.loc)}); });
  sys.forEach(x => { x.t = ptoks(x.name); x.items.forEach(i => i.t = ptoks(i.name)); });
  return P5 = sys;
};
A.pl5Ref = x => x ? `${x.src}${x.grp ? ' · ' + x.grp : ''}${x.no ? ' · mục ' + x.no : ''} · ${x.name}` : '';
/* tên gói / tên file → mục PL5 */
A.pl5Find = async text => {
  const T = new Set(ptoks(text)); if(!T.size) return null; const sys = await A.pl5Index(); let best = null;
  sys.forEach(x => { const sh = x.t.length && x.t.every(t => T.has(t)); const ih = x.items.filter(i => i.t.length && i.t.every(t => T.has(t)));
    const score = (sh ? 10 + x.t.length * 2 : 0) + ih.reduce((a, i) => a + 3 + i.t.length, 0) + (x.src === 'PL5B' ? 0.5 : 0);
    if(score > 1 && (!best || score > best.score)) best = {sys:x, items:sh && !ih.length ? x.items : ih, score, whole:sh}; });
  return best;
};
/* nhà thầu → các hạng mục PL5 có ghi tên nhà thầu đó */
const mkTok = n => N(n).split(' ').filter(w => w.length >= 3 && !STOPW.test(w) && !/^(co|ltd|jsc|inc|corp|cty|tnhh|cp)$/.test(w));
const makerHit = (maker, bidder) => { const b = N(bidder), m = N(maker); if(!b || !m) return false; if(b === m) return true;
  const bt = mkTok(bidder), mt = mkTok(maker); if(!bt.length) return false; const need = bt.length >= 2 && bt[0].length < 6 ? bt.slice(0, 2) : bt.slice(0, 1);
  return need.every(w => mt.includes(w)) && (need[0].length >= 4 || need.length >= 2 || mt[0] === need[0]); };
A.pl5Maker = async (bidder, full) => { const sys = await A.pl5Index(); const out = []; sys.forEach(x => x.items.forEach(i => { if(i.makers.some(m => makerHit(m.name, bidder) || (full && makerHit(m.name, full)))) out.push({sys:x, item:i}); })); return out; };
const pl5Tag = (hits, x) => { const inS = x ? hits.filter(h => h.sys === x) : []; if(inS.length) return {ok:true, short:'có trong PL5', text:`Có trong ${x.src}: ${[...new Set(inS.map(h => h.item.name))].join(', ')}`};
  if(hits.length) return {ok:false, short:'ngoài mục này', text:`Không có ở mục này – PL5 ghi cho: ${[...new Set(hits.map(h => h.item.name))].slice(0, 3).join(', ')}`};
  return {ok:false, short:'ngoài PL5', text:'Không có trong Phụ lục 5 – phải trình CĐT chấp thuận nhà thầu phụ mới (PCC 4.4)'}; };
/* gói trên web ứng với mục PL5 */
const pkgId5 = (x, items) => x ? {key:x.key, name:x.name, items:items && items.length ? items : x.items} : null;
const pkgForSys = (x, items) => { if(!x) return null; const id = pkgId5(x, items), P = A.list('ntpflow');
  return P.find(r => r.pl5Key === id.key) || P.find(r => N(r.name) === N(id.name)) || (id.key === x.key ? P.find(r => r.pl5Key && r.pl5Key.split('|').slice(0, 4).join('|') === x.key && !r.pl5Key.split('|')[4]) : null); };
const sysCreate = (x, items, extra = {}) => { if(!x) return null; const id = pkgId5(x, items); return {name:id.name, pl5Key:id.key, pl5Ref:A.pl5Ref(x) + (id.key !== x.key ? ' – ' + id.items.map(i => i.name).join(', ') : ''), scope:'Theo Phụ lục 5: ' + id.items.map(i => i.name).slice(0, 12).join('; '), kind:'Thiết bị – vật tư', ...extra}; };
/* gói theo PL5 cho một nhóm nhà thầu: ưu tiên tên (file, thư mục, hạng mục ghi trong phiếu), sau đó tên nhà sản xuất */
async function resolve5(hint, bidders){
  const f = hint ? await A.pl5Find(hint) : null;
  const hits = []; for(const b of bidders) hits.push(await A.pl5Maker(b.name, b.full));
  let sys = f && f.score >= 4 ? f.sys : null, items = f && f.score >= 4 && !f.whole ? f.items : null;
  if(!sys){ const cnt = {}; hits.forEach(h => [...new Set(h.map(x => x.sys.key))].forEach(k => cnt[k] = (cnt[k] || 0) + 1)); const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
    if(top && top[1] >= Math.max(1, Math.ceil(bidders.length / 2))){ sys = (await A.pl5Index()).find(x => x.key === top[0]); const ic = {}; hits.forEach(h => h.filter(x => x.sys === sys).forEach(x => ic[x.item.name] = (ic[x.item.name] || 0) + 1)); const it = sys.items.filter(i => (ic[i.name] || 0) >= Math.max(1, Math.ceil(bidders.length / 2))); items = it.length ? it : null; } }
  if(sys && f && f.whole) items = null;
  bidders.forEach((b, i) => { b.pl5 = pl5Tag(hits[i], sys); });
  const id = sys ? pkgId5(sys, items) : null;
  return {sys, items, id, ex:sys ? pkgForSys(sys, items) : null, why:sys ? `${bidders.filter(b => b.pl5.ok).length}/${bidders.length} nhà thầu có tên ở mục này${f && f.score >= 4 ? ' · khớp theo tên “' + S(hint).slice(0, 50) + '”' : ''}` : ''};
}
/* đối chiếu PL5 cho một gói đang có trên web (dùng ở Bảng đánh giá) */
A.pl5Check = async r => {
  const sys = await A.pl5Index(); const x = (r.pl5Key && sys.find(y => y.key === r.pl5Key)) || ((await A.pl5Find(r.name)) || {}).sys; if(!x) return null;
  const tags = {}; for(const b of (r.bidders || [])) tags[b.name] = pl5Tag(await A.pl5Maker(b.name, b.note), x);
  return {ref:A.pl5Ref(x), items:x.items.map(i => `${i.name} (${i.makers.length} NSX)`), tags};
};
const pkgOptions = sel => { const P = A.list('ntpflow').slice().sort((a, b) => (a.name || '').localeCompare(b.name || '')); return P.map(r => `<option value="${esc(r.id)}" ${r.id === sel ? 'selected' : ''}>${esc(r.name)}</option>`).join(''); };
const findPkg = name => { const n = N(name); if(!n) return null; return A.list('ntpflow').find(r => N(r.name) === n) || A.list('ntpflow').find(r => N(r.name).includes(n) || n.includes(N(r.name))); };
/* ghi kết quả đánh giá vào gói: không ghi đè ô đã sửa tay trên web */
async function applyEval(groups, src){
  let n = 0;
  for(const g of groups){
    let r = g.pkgId ? A.byId('ntpflow', g.pkgId) : (g.create ? null : findPkg(g.pkgName));
    if(!r){ const data = {name:g.pkgName || 'Gói chưa đặt tên', kind:g.kind || 'Thiết bị – vật tư', stage:'0', bidders:[], note:'Tạo khi tải file ' + src, ...(g.create || {})}; const id = await A.save('ntpflow', null, clean(data)); r = {id, ...data}; }
    else if(g.create && !r.pl5Key && (!g.pkgId || pkgForSys(g.sys) === r)) await A.patch('ntpflow', r.id, clean({pl5Key:g.create.pl5Key, pl5Ref:g.create.pl5Ref}));
    const E = {...(r.eval2 || {})}, V = {...(r.verdict || {})}, B = (r.bidders || []).slice();
    g.bidders.forEach(b => {
      const t1 = n => N(n).split(' ')[0];
      let bi = B.findIndex(x => N(x.name) === N(b.name) || (b.full && N(x.name) === N(b.full))); if(bi < 0) bi = B.findIndex(x => t1(x.name).length >= 3 && t1(x.name) === t1(b.name)); if(bi < 0){ B.push({name:b.name, hsnl:b.hsnl || 'Đã nộp'}); bi = B.length - 1; } else if(b.hsnl && (!B[bi].hsnl || B[bi].hsnl === 'Chưa nộp')) B[bi] = {...B[bi], hsnl:b.hsnl};
      if(b.full && !B[bi].note) B[bi] = {...B[bi], note:b.full};
      if(b.pl5) B[bi] = {...B[bi], pl5:b.pl5.text, pl5ok:b.pl5.ok};
      const nm = B[bi].name;
      Object.entries(b.cells || {}).forEach(([k, cell]) => { const cur = (E[k] || {})[nm]; if(cur && cur.manual && !cur.fromFile) return; if(cell.coarse && cur && cur.st && !cur.coarse && !cur.weak) return; if(cell.weak && cur && cur.st && !cur.weak) return; E[k] = {...(E[k] || {}), [nm]:{...cell, fromFile:true, manual:true, src:cell.src || src}}; n++; });
      if(!(V[nm] && V[nm].manual && !V[nm].fromFile) && Object.keys(b.cells || {}).length){
        const C = A.HSNL_CRIT || [], all = C.map(c => [c, (E[c.k] || {})[nm]]).filter(([, x]) => x && x.st);
        const bad = all.filter(([, x]) => /khong dat|khong phu hop/.test(N(x.note))), open = all.filter(([, x]) => x.st === 'miss' || x.st === 'warn');
        const lab = L => [...new Set(L.map(([c]) => c.code || c.l.split(' ')[0]))].join(', ');
        V[nm] = bad.length ? {v:'Không đạt', note:'Không phù hợp: mục ' + lab(bad), fromFile:true} : open.length ? {v:'Cần làm rõ', note:'Thiếu / bổ sung: mục ' + lab(open), fromFile:true} : {v:'Đạt', note:'', fromFile:true}; }
      if(b.chosen) B[bi] = {...B[bi], chosen:true};
      if(b.efiles && b.efiles.length){ const ef = {...(r.efiles || {})}; const cur = ef[nm] || []; ef[nm] = cur.concat(b.efiles.filter(f => !cur.some(c => c.name === f.name))); r.efiles = ef; }
    });
    await A.patch('ntpflow', r.id, clean({eval2:E, verdict:V, bidders:B, efiles:r.efiles}));
    if(g === groups[0]) A.ls.set('ev.pkg', r.id);
  }
  return {n};
}
/* giao diện chọn gói cho từng nhóm nhà thầu */
function groupUI(groups){
  return (box, st) => {
    st.groups = groups;
    const tag = b => b.pl5 ? ` <span class="p5t ${b.pl5.ok ? 'ok' : 'no'}" title="${esc(b.pl5.text)}">${b.pl5.ok ? '✓' : '✗'} ${esc(b.pl5.short)}</span>` : '';
    box.innerHTML = `<h3>Đối chiếu Phụ lục 5 – đưa vào gói nào?</h3><div class="tbox"><table class="stack"><thead><tr><th>Nhà thầu</th><th>Gói thầu trên web</th></tr></thead><tbody>${groups.map((g, i) => `<tr><td data-l="Nhà thầu"><div class="p5b">${g.bidders.map(b => `<span><b>${esc(b.name)}</b>${tag(b)}</span>`).join('')}</div><small class="mut">${g.bidders.reduce((s, b) => s + Object.keys(b.cells || {}).length, 0)} ô đánh giá</small></td>
      <td data-l="Gói">${g.sys ? `<div class="p5ref">Theo PL5: <b>${esc(A.pl5Ref(g.sys))}</b>${g.why ? `<small class="mut"> (${esc(g.why)})</small>` : ''}</div>` : `<div class="p5ref mut">Không tìm thấy mục tương ứng trong Phụ lục 5 – chọn gói</div>`}<select class="f" data-g="${i}"><option value="">+ Tạo gói mới: ${esc(g.pkgName)}</option>${pkgOptions(g.pkgId)}</select>${g.owner ? `<small class="mut">Người phụ trách (theo tên file): ${esc(g.owner)}</small>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
    box.addEventListener('change', e => { const s = e.target.closest('[data-g]'); if(s) groups[+s.dataset.g].pkgId = s.value; });
  };
}

/* ================= 4. BẢNG ĐÁNH GIÁ NHIỀU NHÀ THẦU (tiêu chí × nhà thầu) ================= */
A.profile({id:'evalmatrix', label:'Bảng đánh giá hồ sơ năng lực nhiều nhà thầu', route:'ntp/mua-sam/danh-gia',
  test:d => d.sheets.some(s => { const h = findRow(s.rows, ['tieu chi danh gia'], 8); return h >= 0 && s.rows[h].filter(c => S(c)).length >= 4 && !/phieu danh gia/.test(N(s.rows[0] && s.rows[0][0])); }) ? 4 : 0,
  parse:async d => {
    const s = d.sheets.find(s => findRow(s.rows, ['tieu chi danh gia'], 8) >= 0); const h = findRow(s.rows, ['tieu chi danh gia'], 8);
    const H = s.rows[h], ci = H.findIndex(c => /tieu chi/.test(N(c))), bcols = H.map((c, j) => j).filter(j => j > ci && S(H[j]));
    const bidders = bcols.map(j => ({name:shortName(S(H[j]).split(/\s[–-]\s|\(/)[0]) || S(H[j]), full:S(H[j]), cells:{}}));
    let n = 0;
    s.rows.slice(h + 1).forEach(r => { const code = S(r[0]), text = S(r[ci]); let ks = keysOf(code); if(!ks.length){ const k = critByText(text); if(k) ks = [k]; } if(!ks.length) return;
      bcols.forEach((j, bi) => { const v = S(r[j]); if(!v) return; const st = stOfText(v); ks.forEach(k => { bidders[bi].cells[k] = {st, note:v.slice(0, 220)}; n++; }); }); });
    const title = S(s.rows[0] && s.rows[0][0]);
    const R5 = await resolve5(/bang danh gia/i.test(N(title)) ? '' : title, bidders);
    const pkgName = R5.id ? R5.id.name : title.replace(/^bang danh gia/i, '').trim() || 'Gói thiết bị';
    const ex = R5.ex || (R5.sys ? null : findPkg(pkgName));
    const groups = [{pkgName, pkgId:ex ? ex.id : '', sys:R5.sys, why:R5.why, create:sysCreate(R5.sys, R5.items), kind:'Thiết bị – vật tư', bidders}];
    return {groups, ui:groupUI(groups), parts:[{label:`Bảng đánh giá: ${bidders.length} nhà thầu`, n, note:` ô đánh giá – theo Phụ lục 5: ${esc(pkgName)}`, route:'ntp/mua-sam/danh-gia', apply:st => applyEval(st.groups, 'Bảng đánh giá ' + s.name)}]};
  }});

/* ================= 5. SỔ HỒ SƠ NĂNG LỰC NTP THIẾT BỊ (phiếu từng nhà thầu, danh sách 5B, vòng phê duyệt) ================= */
const RES = {rfc:'Trả lại để sửa', awc:'Chấp thuận có ý kiến', acw:'Chấp thuận có ý kiến', app:'Đã chấp thuận', apr:'Đã chấp thuận', rej:'Từ chối', rjt:'Từ chối'};
const resOf = (code, st) => { const c = N(code).replace(/\s/g, ''); if(RES[c]) return RES[c]; if(/withdraw|witthdraw|rut/.test(N(code) + ' ' + N(st))) return 'Rút hồ sơ'; return ''; };
const hsnlId = (abbr, scope, n) => `x-${S(abbr).replace(/[^A-Za-z0-9.\-]/g, '_')}-${S(scope).slice(0, 30).replace(/[^A-Za-z0-9.\-]/g, '_')}-r${n}`;
const findHsnl = (abbr, scope, n) => A.list('hsnl').find(h => h.id === hsnlId(abbr, scope, n)) || A.list('hsnl').find(h => +h.round === +n && N(h.abbr || h.ntp) === N(abbr) && N(h.scope).slice(0, 20) === N(scope).slice(0, 20));
A.profile({id:'hsnlbook', label:'Sổ hồ sơ năng lực nhà thầu phụ (phiếu đánh giá, danh sách 5B, vòng trình CĐT)', route:'ntp/mua-sam/danh-gia',
  test:d => (d.sheets.filter(s => /^phieu danh gia nha thau/.test(N(s.rows[0] && s.rows[0][0]))).length ? 4 : 0) + (sheetBy(d, '01 register 5b', 'register 5b') ? 2 : 0) + (d.sheets.some(s => /theo doi phe duyet nha thau/.test(rowsText(s))) ? 2 : 0),
  parse:async d => {
    const parts = [], skipped = [];
    /* a) phiếu đánh giá từng nhà thầu */
    const P = d.sheets.filter(s => /^phieu danh gia nha thau/.test(N(s.rows[0] && s.rows[0][0])));
    const bidders = [];
    P.forEach(s => {
      const R = s.rows, info = {};
      R.slice(1, 14).forEach(r => { const k = N(r[0]); const v = S(r.slice(1).find(x => S(x)) || ''); if(/^ten cong ty/.test(k)) info.full = v; if(/^nguoi dai dien/.test(k)) info.rep = v; if(/^hang muc/.test(k)) info.item = v; if(/^quoc tich/.test(k)) info.nat = v; if(/^ngay nop/.test(k)) info.dSub = iso(r[2]); if(/^ngay danh gia/.test(k)) info.dEval = iso(r[2]); if(/^nguoi danh gia/.test(k)) info.by = v; });
      const h = R.findIndex(r => /tieu chi danh gia/.test(N(r[1]))); if(h < 0) return;
      const L = labels(R, h, 1), cD = col(L, 'day du'), cT = col(L, 'thieu'), cK = col(L, 'khong phu hop'), cN = col(L, 'ghi chu'), cR = col(L, 'ket qua');
      const cells = {}; let pos = 0;
      R.slice(h + 1, h + 16).forEach(r => { if(!S(r[1])) return; pos++; const ks = keysOf(String(pos)); const note = [S(at(r, cN)), S(at(r, cR))].filter(Boolean).join(' – ');
        const st = S(at(r, cT)) ? 'miss' : S(at(r, cK)) ? 'miss' : S(at(r, cD)) ? (/bo sung|lam ro|chua|(^| )thieu( |$)|het han/.test(N(note)) ? 'warn' : 'ok') : note ? stOfText(note) : '';
        if(!st) return; ks.forEach((k, i) => cells[k] = {st, note:i && note ? 'Phiếu chấm chung mục 3 – xem ghi chú ở 3.1' : (S(at(r, cK)) ? 'Không phù hợp. ' : '') + note.slice(0, 220), coarse:ks.length > 1}); });
      if(!Object.keys(cells).length && !info.full){ skipped.push('Phiếu trống: ' + s.name); return; }
      bidders.push({name:s.name.trim(), full:info.full || '', item:info.item || '', cells, hsnl:'Đã nộp', info});
    });
    /* b) danh sách 5B: hạng mục có ít nhất một hồ sơ đã nhận */
    const rg = sheetBy(d, '01 register 5b', 'register 5b'), cand = {};
    if(rg){ const hs = rg.rows.map((r, i) => N(r[0]) === 'ma hm' && r.some(c => /manufacturer/.test(N(c))) && r.some(c => /^(ho so|trang thai)$/.test(N(c))) ? i : -1).filter(i => i >= 0); const h = hs.length ? hs[hs.length - 1] : -1;
      if(h >= 0){ const L = labels(rg.rows, h, 1); const c = {code:0, item:L.indexOf('item'), man:col(L, 'manufacturer'), full:col(L, 'ten phap ly'), st:L.findIndex(x => x === 'ho so' || x === 'trang thai')};
        rg.rows.slice(h + 1).forEach(r => { const code = S(r[0]); if(!/^HM\d+/.test(code) || !S(at(r, c.man))) return; (cand[code] = cand[code] || {code, item:S(at(r, c.item)), rows:[]}).rows.push({man:S(at(r, c.man)), full:S(at(r, c.full)), got:/da nhan/.test(N(at(r, c.st)))}); }); } }
    const live = Object.values(cand).filter(x => x.rows.some(r => r.got));
    /* gom nhà thầu theo gói */
    const tk = n => N(n).split(' ').filter(w => w.length >= 3 && !STOPW.test(w))[0] || '';
    const sameCo = (man, b) => { const t = tk(b.name); const m = N(man).split(' '); return (t.length >= 4 || N(b.name) === N(man)) && (m.includes(t) || N(man) === N(b.name)); };
    const g5 = bidders.map(b => { const n2 = N(b.full); const hit = live.find(x => x.rows.some(r => sameCo(r.man, b) || (r.full && n2 && N(r.full) === n2))); return hit ? `${hit.item} (${hit.code})` : ''; });
    /* mỗi nhà thầu: hạng mục ghi trong phiếu → mục PL5; không có thì theo danh sách 5B / tên nhà sản xuất trong PL5 */
    const per = [], idx = await A.pl5Index(), hitsAll = [];
    for(const b of bidders) hitsAll.push(await A.pl5Maker(b.name, b.full));
    /* 1) hạng mục ghi trong phiếu / danh sách 5B */
    for(let i = 0; i < bidders.length; i++){ const b = bidders[i]; const hint = b.item || (g5[i] ? g5[i].replace(/\s*\(HM\d+\)$/, '') : ''); const f = hint ? await A.pl5Find(hint) : null; per[i] = f && f.score >= 4 ? f.sys : null; }
    /* 2) nhà thầu đã nằm trong một gói đã đối chiếu PL5 */
    const t1 = n => N(n).split(' ')[0];
    bidders.forEach((b, i) => { if(per[i]) return; const r = A.list('ntpflow').find(r => r.pl5Key && (r.bidders || []).some(x => (t1(x.name).length >= 3 && t1(x.name) === t1(b.name)) || makerHit(x.name, b.name))); if(r) per[i] = idx.find(x => x.key === r.pl5Key.split('|').slice(0, 4).join('|')) || null; });
    /* 3) còn lại: chọn mục PL5 có tên nhiều nhà thầu nhất (ít nhất 2) */
    let left = bidders.map((b, i) => i).filter(i => !per[i]);
    while(left.length){ const cnt = new Map(); left.forEach(i => [...new Set(hitsAll[i].map(h => h.sys))].forEach(x => cnt.set(x, (cnt.get(x) || 0) + 1))); const best = [...cnt.entries()].sort((a, b) => b[1] - a[1])[0]; if(!best || best[1] < 2) break; left.forEach(i => { if(hitsAll[i].some(h => h.sys === best[0])) per[i] = best[0]; }); left = left.filter(i => !per[i]); }
    bidders.forEach((b, i) => { b.pl5 = pl5Tag(hitsAll[i], per[i]); });
    const bySys = new Map();
    bidders.forEach((b, i) => { const x = per[i]; const k = x ? x.key : '?'; if(!bySys.has(k)) bySys.set(k, {r:x ? {sys:x, items:null, id:pkgId5(x), ex:pkgForSys(x)} : {}, B:[]}); bySys.get(k).B.push(b); });
    /* nhà thầu trong danh sách 5B (đã / chưa nộp hồ sơ) của cùng hạng mục */
    for(const x of live){ const f = await A.pl5Find(x.item); if(!f) continue; const k = pkgId5(f.sys, f.whole ? null : f.items).key, kk = [...bySys.keys()].find(y => y === k || y === f.sys.key || y.startsWith(f.sys.key + '|')); if(!kk) continue; const L = bySys.get(kk).B;
      x.rows.forEach(r => { if(/^(technology|co\b|ltd|company)/i.test(r.man)) return; if(!L.some(b => sameCo(r.man, b) || makerHit(r.man, b.name) || (r.full && N(b.full) === N(r.full)))) L.push({name:r.man, full:r.full, cells:{}, hsnl:r.got ? 'Đã nộp' : 'Chưa nộp', pl5:{ok:true, short:'có trong PL5', text:'Có trong danh sách 5B'}}); }); }
    const groups = [...bySys.entries()].map(([k, {r, B}]) => k === '?' ? {pkgName:'Chưa rõ hạng mục (không thấy trong PL5)', pkgId:'', kind:'Thiết bị – vật tư', bidders:B}
      : {pkgName:r.id.name, pkgId:r.ex ? r.ex.id : '', sys:r.sys, why:`${B.filter(b => b.pl5 && b.pl5.ok).length}/${B.length} nhà thầu có tên ở mục này`, create:sysCreate(r.sys, r.items), kind:'Thiết bị – vật tư', bidders:B});
    const nCells = bidders.reduce((s, b) => s + Object.keys(b.cells).length, 0);
    parts.push({label:`Phiếu đánh giá: ${bidders.length} nhà thầu, ${groups.length} gói`, n:nCells + live.reduce((s, x) => s + x.rows.length, 0), note:` ô đánh giá / nhà thầu trong danh sách 5B`, route:'ntp/mua-sam/danh-gia', apply:st => applyEval(st.groups, 'Sổ HSNL thiết bị')});
    /* c) vòng trình CĐT (Round 1, 2, 3) */
    const rs = d.sheets.find(s => /theo doi phe duyet nha thau/.test(rowsText(s))), rounds = [];
    if(rs){ const h = findRow(rs.rows, ['name company']); if(h >= 0){ const R = rs.rows, top = R[h];
      const starts = top.map((c, j) => /^round\s*\d/.test(N(c)) ? j : -1).filter(j => j >= 0), nameC = top.findIndex(c => /name company/.test(N(c))), abC = top.findIndex(c => /abbreviation/.test(N(c))), scC = top.findIndex(c => /scope/.test(N(c))), noteC = top.findIndex(c => /ghi chu/.test(N(c)));
      R.slice(h + 3).forEach(r => { const ntp = S(r[nameC]); if(!ntp) return; const abbr = S(r[abC]) || shortName(ntp), scope = S(r[scC]);
        starts.forEach((j, k) => { const sent = iso(r[j]), cover = S(r[j + 1]); if(!sent && !cover) return; const code = S(r[j + 4]);
          rounds.push(clean({ntp, abbr, scope, round:k + 1, sentDate:sent, coverNo:cover, replyDate:iso(r[j + 2]), replyRef:S(r[j + 3]), statusCode:code.toUpperCase().replace('ACW', 'AWC'), result:resOf(code, '') || (iso(r[j + 2]) ? '' : 'Chờ CĐT phản hồi'), nextAction:noteC >= 0 ? S(r[noteC]) : '', src:'Excel sổ HSNL – ' + rs.name})); }); }); } }
    if(rounds.length) parts.push({label:'Hồ sơ năng lực trình CĐT (các vòng)', n:rounds.length, note:' – ngày trình, số thư, phản hồi RFC/AWC/APP', route:'ntp/mua-sam/hsnl', apply:async () => {
      const ops = rounds.map(x => { const ex = findHsnl(x.abbr, x.scope, x.round); return {path:`hsnl/${ex ? ex.id : hsnlId(x.abbr, x.scope, x.round)}`, data:merge(ex, x)}; }); await A.batchWrite(ops); return {n:ops.length}; }});
    return {parts, skipped, ui:groupUI(groups), groups};
  }});

/* ================= 6. BÌA TRÌNH HỒ SƠ NTP (LILAMA → PC → EVNPMB2) ================= */
A.profile({id:'bia', label:'Sổ bìa trình hồ sơ nhà thầu phụ (LILAMA → PC → CĐT)', route:'ntp/mua-sam/hsnl',
  test:d => d.sheets.some(s => findRow(s.rows, ['document no', 'transmittal no'], 6) >= 0 && /pmb2/.test(rowsText(s))) ? 4 : 0,
  parse:d => {
    const s = d.sheets.find(s => findRow(s.rows, ['document no', 'transmittal no'], 6) >= 0), R = s.rows, h = findRow(R, ['document no', 'transmittal no'], 6);
    const L = labels(R, h - 1, 3);
    const c = {doc:col(L, 'document no rev'), title:col(L, 'document title'), tpc:col(L, 'lilama pc&transmittal', 'transmittal no to pc'), tpcD:col(L, 'lilama pc&date of tran issue', 'to pc&issue'), cover:col(L, 'pc to pmb2&transmittal', 'transmittal no to pmb2'), sent:col(L, 'pc to pmb2&date of tran sent', 'to pmb2&sent'), target:col(L, 'pc to pmb2&target'), rD:col(L, 'pmb2 to pc&reply', 'pmb2 reply'), rRef:col(L, 'pmb2 to pc&transmittal'), st1:col(L, 'document status 1st'), st2:col(L, 'document status 2nd'), dst:col(L, 'document status&!1st&!2nd&!pmb2 to pc&!to contractor'), rem:col(L, 'remark')};
    const docs = [];
    R.slice(h + 2).forEach(r => { const docNo = S(at(r, c.doc)); if(!/^QTII/i.test(docNo)) return; const title = S(at(r, c.title)).replace(/\s+/g, ' ');
      const rev = (docNo.match(/\.([A-Z])$/) || [])[1] || '', code = S(at(r, c.st2)) || S(at(r, c.st1)), ds = S(at(r, c.dst));
      const who = (title.match(/\(([^)]+)\)\s*$/) || [])[1] || '';
      docs.push(clean({docNo, rev, round:rev ? rev.charCodeAt(0) - 64 : '', title, abbrHint:who, trToPc:S(at(r, c.tpc)), trToPcDate:iso(at(r, c.tpcD)), coverNo:S(at(r, c.cover)), sentDate:iso(at(r, c.sent)), targetReply:iso(at(r, c.target)), replyDate:iso(at(r, c.rD)), replyRef:S(at(r, c.rRef)).replace(/\n.*/, ''), statusCode:code.toUpperCase(), docStatus:ds, result:resOf(code, ds) || (iso(at(r, c.rD)) ? '' : 'Chờ CĐT phản hồi'), remark:S(at(r, c.rem))})); });
    const H = A.list('hsnl');
    const baseOf = d => N(d).replace(/ [a-z]$/, '');
    const match = x => H.find(h => h.docNo && N(h.docNo) === N(x.docNo))
      || (() => { const b = H.find(h => h.docNo && baseOf(h.docNo) === baseOf(x.docNo)); return b ? H.find(h => +h.round === +x.round && N(h.abbr || h.ntp) === N(b.abbr || b.ntp) && N(h.scope).slice(0, 20) === N(b.scope).slice(0, 20)) : null; })()
      || (x.abbrHint ? H.find(h => x.coverNo && N(h.coverNo) === N(x.coverNo) && N(h.abbr || h.ntp).includes(N(x.abbrHint).split(' ')[0])) : null);
    const nEx = docs.filter(match).length;
    return {parts:[{label:'Hồ sơ năng lực trình CĐT', n:docs.length, note:` – ${nEx} hồ sơ đã có trên web được cập nhật, ${docs.length - nEx} hồ sơ mới`, route:'ntp/mua-sam/hsnl', apply:async () => {
      const ops = docs.map(x => { const ex = match(x); const {abbrHint, title, ...rest} = x; const data = merge(ex, {...rest, docTitle:title});
        const base = !ex && H.find(h => h.docNo && N(h.docNo).replace(/ [a-z]$/, '') === N(x.docNo).replace(/ [a-z]$/, ''));
        if(!ex && base){ Object.assign(data, clean({ntp:base.ntp, abbr:base.abbr, scope:base.scope, kind:base.kind, pl5:base.pl5}), {src:'Excel bìa trình hồ sơ NTP'}); }
        else if(!ex){ data.ntp = abbrHint || title.replace(/^.*?(submission|document)s?\s+(for|of)\s+/i, '').slice(0, 80); data.abbr = abbrHint || ''; data.scope = title.replace(/^.*?(submission|documents?)\s+(for|of)\s+/i, '').replace(/\(.*\)\s*$/, '').trim(); data.kind = /supply|procurement|equipment/i.test(title) ? 'sup' : 'cons'; data.src = 'Excel bìa trình hồ sơ NTP'; }
        if(x.docStatus && /withdraw|witthdraw/i.test(x.docStatus)) data.result = 'Rút hồ sơ';
        return {path:`hsnl/${ex ? ex.id : 'b-' + x.docNo.replace(/[^A-Za-z0-9.\-]/g, '_')}`, data}; });
      await A.batchWrite(ops); return {n:ops.length}; }}]};
  }});

/* ================= 7. SỔ THƯ MỜI CHÀO GIÁ & THƯ ĐẾN – ĐI ================= */
A.profile({id:'rfqbook', label:'Sổ thư mời chào giá và thư đến – đi', route:'ntp/soan-thao/chao-gia',
  test:d => (d.sheets.some(s => findRow(s.rows, ['so thu moi chao gia'], 8) >= 0) ? 3 : 0) + (d.sheets.some(s => findRow(s.rows, ['so thu', 'thu den di'], 8) >= 0) ? 3 : 0),
  parse:d => {
    const parts = [];
    const sr = d.sheets.find(s => findRow(s.rows, ['so thu moi chao gia', 'ten goi thau'], 8) >= 0), rfq = [];
    if(sr){ const h = findRow(sr.rows, ['so thu moi chao gia', 'ten goi thau'], 8), L = labels(sr.rows, h, 1);
      const c = {no:col(L, 'so thu moi'), issued:col(L, 'ngay phat hanh'), pkg:col(L, 'ma goi'), name:col(L, 'ten goi'), dl:col(L, 'han nop'), inv:col(L, 'duoc moi'), nR:col(L, 'so hscg'), off:col(L, 'ban chao gia'), win:col(L, 'duoc chon'), form:col(L, 'hinh thuc'), dur:col(L, 'thoi gian'), own:col(L, 'phu trach'), st:col(L, 'trang thai'), note:col(L, 'ghi chu')};
      sr.rows.slice(h + 1).forEach(r => { const name = S(at(r, c.name)); if(!name) return; const dl = at(r, c.dl);
        rfq.push(clean({no:S(at(r, c.no)), issued:iso(at(r, c.issued)), pkg:S(at(r, c.pkg)), name, deadline:iso(dl), deadlineTime:timeOf(dl), invited:S(at(r, c.inv)), nReceived:S(at(r, c.nR)), offers:S(at(r, c.off)), winner:S(at(r, c.win)), form:S(at(r, c.form)), duration:S(at(r, c.dur)), owner:S(at(r, c.own)), status:S(at(r, c.st)), note:S(at(r, c.note))})); }); }
    if(rfq.length) parts.push({label:'Sổ thư mời chào giá', n:rfq.length, route:'ntp/soan-thao/chao-gia', apply:async () => {
      const E = A.list('rfq'); const ops = rfq.map(x => { const ex = E.find(y => x.no && !/…|\.\.\./.test(x.no) && N(y.no) === N(x.no)) || E.find(y => N(y.name) === N(x.name)); return {path:`rfq/${ex ? ex.id : A.uid()}`, data:merge(ex, x)}; }); await A.batchWrite(ops); return {n:ops.length}; }});
    const sl = d.sheets.find(s => findRow(s.rows, ['so thu', 'thu den di'], 8) >= 0), let_ = [];
    if(sl){ const h = findRow(sl.rows, ['so thu', 'thu den di'], 8), L = labels(sl.rows, h, 1);
      const c = {no:col(L, 'so thu'), date:col(L, 'ngay thu'), dir:col(L, 'thu den di'), sub:col(L, 'noi dung'), snd:col(L, 'nguoi gui'), rcv:col(L, 'nguoi nhan'), cat:col(L, 'phan loai'), ref:col(L, 'tham chieu'), note:col(L, 'ghi chu')};
      sl.rows.slice(h + 1).forEach(r => { const no = S(at(r, c.no)), sub = S(at(r, c.sub)); if(!no && !sub) return;
        let_.push(clean({no, date:iso(at(r, c.date)), dir:/di/.test(N(at(r, c.dir))) ? 'Thư đi' : 'Thư đến', subject:sub, sender:S(at(r, c.snd)), receiver:S(at(r, c.rcv)), cat:S(at(r, c.cat)), refs:S(at(r, c.ref)), note:S(at(r, c.note))})); }); }
    if(let_.length) parts.push({label:'Sổ thư đến – đi', n:let_.length, route:'evn/hop-cdt/thu', apply:async () => {
      const E = A.list('letters'); const ops = let_.map(x => { const ex = E.find(y => x.no && N(y.no) === N(x.no) && (!x.date || !y.date || y.date === x.date)); return {path:`letters/${ex ? ex.id : A.uid()}`, data:merge(ex, x)}; }); await A.batchWrite(ops); return {n:ops.length}; }});
    return {parts};
  }});

/* ================= 8. BẢNG NHÂN LỰC / THIẾT BỊ THEO NGÀY (ma trận nhà thầu × ngày) ================= */
function matrixDays(R, hr, dayStart){
  const mrow = R[hr - 1] || [], drow = R[hr] || [], out = [];
  let mm = null;
  for(let j = dayStart; j < drow.length; j++){ if(isNum(drow[j]) && drow[j] > 20000 && drow[j] < 80000){ out.push([j, A.toISO(drow[j])]); continue; } const mv = A.toISO(mrow[j]); if(mv) mm = mv; const dv = num(drow[j]); if(!mm || !dv || dv > 31 || /total/i.test(S(drow[j]))) continue; out.push([j, `${mm.slice(0, 8)}${String(dv).padStart(2, '0')}`]); }
  for(let i = 1; i < out.length; i++) if(out[i][1] < out[i - 1][1]) out[i][1] = A.addMonths(out[i][1], 1);
  for(let i = out.length - 2; i >= 0; i--) if(out[i][1] > out[i + 1][1]) out[i][1] = A.addMonths(out[i][1], -1);
  return out;
}
function resMatrix(d){
  const res = {men:{}, eq:{}}; // date -> ntp -> n
  d.sheets.forEach(s => { const R = s.rows; const loc = {men:{}, eq:{}}; const put = () => ['men', 'eq'].forEach(k => Object.entries(loc[k]).forEach(([dt, o]) => { res[k][dt] = {...(res[k][dt] || {}), ...o}; }));
    const hm = R.slice(0, 12).findIndex(r => r.some(c => N(c) === 'subcontractor') && r.some(c => /direct/.test(N(c))));
    if(hm >= 0){ const L = R[hm].map(N), cN = L.indexOf('subcontractor'), cD = L.findIndex(c => /direct/.test(c)), cP = L.indexOf('peak'), days = matrixDays(R, hm, (cP >= 0 ? cP : cD) + 1);
      let who = ''; R.slice(hm + 1).forEach(r => { if(S(r[cN])) who = S(r[cN]).replace(/\s*\(.*$/, ''); const t = N(r[cD]); if(!who || !/sub ?total/.test(t)) return; days.forEach(([j, dt]) => { const v = num(r[j]); if(v === null) return; const D = (loc.men[dt] = loc.men[dt] || {}); D[who] = (D[who] || 0) + v; }); }); put();
      return; }
    const he = R.slice(0, 12).findIndex(r => r.some(c => N(c) === 'peak') && r.some(c => N(c) === 'no'));
    if(he >= 0 && /equipment|thiet bi/.test(N(s.name) + ' ' + rowsText(s))){ const L = R[he].map(N), cP = L.indexOf('peak'), days = matrixDays(R, he, cP + 1);
      R.slice(he + 1).forEach(r => { const who = S(r[1]).replace(/\s*\(.*$/, ''); if(!who || /total/i.test(who)) return; days.forEach(([j, dt]) => { const v = num(r[j]); if(v === null) return; const D = (loc.eq[dt] = loc.eq[dt] || {}); D[who] = (D[who] || 0) + v; }); }); put(); }
  });
  return res;
}
A.profile({id:'resmatrix', label:'Bảng nhân lực / thiết bị theo ngày của các nhà thầu', route:'evn/thi-cong/nhan-luc',
  test:d => d.sheets.some(s => s.rows.slice(0, 12).some(r => r.some(c => N(c) === 'subcontractor') && r.some(c => /direct/.test(N(c))))) ? 3 : d.sheets.some(s => /equipment/.test(rowsText(s)) && s.rows.slice(0, 12).some(r => r.some(c => N(c) === 'peak'))) ? 3 : 0,
  parse:d => {
    const res = resMatrix(d), dates = [...new Set(Object.keys(res.men).concat(Object.keys(res.eq)))].sort();
    const cnt = dates.reduce((s, dt) => s + Object.keys(res.men[dt] || {}).length + Object.keys(res.eq[dt] || {}).length, 0);
    return {parts:[{label:`Nhân lực, thiết bị ${dates.length ? A.fmt(dates[0]) + ' – ' + A.fmt(dates[dates.length - 1]) : ''}`, n:cnt, note:` số liệu (${dates.length} ngày) – ghi vào báo cáo thi công từng ngày`, route:'evn/thi-cong/nhan-luc', apply:async () => {
      const ops = dates.map(dt => { const cur = A.byId('dailyrep', dt) || {date:dt, rows:[]}; const rows = (cur.rows || []).slice(); const who = new Set(Object.keys(res.men[dt] || {}).concat(Object.keys(res.eq[dt] || {})));
        who.forEach(w => { let i = rows.findIndex(x => x.res && N(x.ntp) === N(w)); const base = i >= 0 ? rows[i] : {id:A.uid(), ntp:w, area:'', item:'Nhân lực, thiết bị huy động', unit:'', res:true, qc:0, qd:0, qcum:0, men:0, eq:0, note:''};
          const nx = {...base}; if(res.men[dt] && res.men[dt][w] !== undefined) nx.men = res.men[dt][w]; if(res.eq[dt] && res.eq[dt][w] !== undefined) nx.eq = res.eq[dt][w]; if(i >= 0) rows[i] = nx; else rows.push(nx); });
        return {path:`dailyrep/${dt}`, data:{...A.strip(cur), date:dt, rows}}; });
      await A.batchWrite(ops, 'Đang lưu nhân lực'); A.dailyDate = dates[dates.length - 1]; return {n:cnt}; }}]};
  }});

/* ================= 9. FILE NÉN .ZIP: bộ hồ sơ năng lực nhiều nhà thầu, bộ hồ sơ chọn thầu ================= */
const lead = s => { const m = /^\s*(\d{1,2}(?:\.\d{1,2})?)(?:\.\d+)*[.\s_)-]/.exec(s); return m ? m[1] : ''; };
function dossier(entries){
  const files = entries.filter(e => !e.dir && !/(^|\/)(~|\.ds_store|thumbs\.db)/i.test(e.path) && !/\.tmp$/i.test(e.path));
  /* lọc tệp trùng nội dung trong file nén (CRC32 + dung lượng) */
  const seenC = new Set(); const F2 = files.filter(e => { if(e.crc === undefined) return true; const k = e.crc + ':' + e.size; if(seenC.has(k)) return false; seenC.add(k); return true; }); files.length = 0; files.push(...F2);
  const segs = files.map(e => e.path.split('/'));
  let root = 0; while(segs.length && segs.every(s => s.length > root + 1 && s[root] === segs[0][root])) root++;
  const by = {};
  segs.forEach((s, i) => { if(s.length < root + 2) return; const b = s[root]; (by[b] = by[b] || []).push({e:files[i], rest:s.slice(root + 1)}); });
  const bidders = Object.entries(by).map(([folder, F]) => { const codes = {}, flags = {}; F.forEach(({e, rest}) => { let code = '';
      rest.forEach(p => { const c = lead(p); if(!c) return; if(!code) code = c; else if(!code.includes('.')){ if(!c.includes('.')) code = code + '.' + c; else if(c.startsWith(code + '.')) code = c; } });
      if(code){ (codes[code] = codes[code] || []).push(e); rest.slice(0, -1).forEach(p => { if(/dinh chi|het han|het hieu luc|chua kiem toan/.test(N(p))) flags[code] = p.replace(/^\s*[\d.]+\s*/, '').trim(); }); if(/chua kiem toan|het han|dinh chi/.test(N(e.name))) flags[code] = flags[code] || e.name; } });
    return {folder, name:folder.replace(/^\s*\d+[.\s_)-]+/, '').trim() || folder, codes, flags, files:F.map(x => x.e)}; }).filter(b => Object.keys(b.codes).filter(c => keysOf(c).length).length >= 2);
  return {root:segs[0] ? segs[0].slice(0, root).join('/') : '', bidders};
}
async function zipEvidence(b){
  const cells = {};
  for(const [code, F] of Object.entries(b.codes)){ const ks = keysOf(code); if(!ks.length) continue;
    ks.forEach(k => { if(!cells[k] || code.includes('.')) cells[k] = {st:'warn', note:`Có ${F.length} tệp – cần mở kiểm tra`, src:F.slice(0, 2).map(e => e.name).join(', '), weak:true}; });
    if(CODE[code] === 'bctc'){ const yrs = [...new Set(F.map(e => (e.name.match(/\b20[12]\d\b/g) || [])).flat())].sort(); if(yrs.length >= 3) cells.bctc = {st:'ok', note:'BCTC các năm ' + yrs.slice(-3).join(', '), src:F[0].name, weak:true}; else if(yrs.length) cells.bctc = {st:'warn', note:'Mới thấy BCTC năm ' + yrs.join(', '), src:F[0].name, weak:true}; }
    if(CODE[code] === 'iso'){ const t = A.today(); const small = F.filter(e => /\.pdf$/i.test(e.name) && e.size < 4e6).slice(0, 4); let exp = []; for(const e of small){ try{ const f = new File([await e.blob()], e.name); const dd = await A.readFile(f); const raw = dd.text || ''; (A.findDates ? A.findDates(raw) : []).forEach(x => exp.push(x.v || x)); }catch(er){} }
      exp = exp.filter(Boolean).filter(x => x > A.addMonths(t, -60)).sort(); const last = exp.pop(); if(last) cells.iso = last >= t ? {st:'ok', note:`ISO – hiệu lực đến ${A.fmt(last)} (${F.length} chứng chỉ)`, src:F[0].name, weak:true} : {st:'miss', note:`ISO hết hạn ${A.fmt(last)}`, src:F[0].name, weak:true}; }
  }
  Object.entries(b.flags || {}).forEach(([code, txt]) => keysOf(code).forEach(k => { cells[k] = {st:/dinh chi|het han|het hieu luc/.test(N(txt)) ? 'miss' : 'warn', note:'Theo tên thư mục/tệp: ' + txt, src:'', weak:true}; }));
  Object.values(CODE).forEach(k => { if(!cells[k] && !['c1', 'c2', 'bcdg', 'ts', 'uq', 'phep'].includes(k)) cells[k] = {st:'miss', note:'Không có thư mục / tệp cho mục này', src:'', weak:true}; });
  return cells;
}
/* gói của bộ hồ sơ nén: đối chiếu tên thư mục gốc (VD “Crane - hoist”) và tên nhà thầu với Phụ lục 5 */
async function zipGroups(D, rootRaw, rootName){
  return groupFor(D.bidders.map(b => ({name:b.name, cells:{}, hsnl:'Đã nộp', _b:b, efiles:b.files.map(e => ({name:e.name, url:''}))})), rootRaw, rootName);
}
async function groupFor(B, rootRaw, rootName){
  const r5 = await resolve5(rootRaw, B);
  const t1 = n => N(n).split(' ')[0];
  const byB = A.list('ntpflow').map(r => ({r, n:B.filter(b => (r.bidders || []).some(x => t1(x.name) === t1(b.name) || makerHit(x.name, b.name))).length})).filter(x => x.n >= 2).sort((a, b) => b.n - a.n).map(x => x.r)[0];
  const ex = r5.ex || byB || null;
  return [{pkgName:r5.id ? r5.id.name : rootName, pkgId:ex ? ex.id : '', sys:r5.sys, why:r5.why, create:sysCreate(r5.sys, r5.items), kind:'Thiết bị – vật tư', bidders:B}];
}
/* dùng khi web tự nạp dữ liệu: rà soát bộ hồ sơ, trả về nhóm đã chấm */
A.dossierEval = async (data, name) => {
  const D = dossier(data.entries); if(!D.bidders.length) return null;
  const rootRaw = (D.root.split('/').pop() || name.replace(/\.zip$/i, '')).replace(/^\s*\d+[.\s_)-]+/, '').trim();
  const groups = await zipGroups(D, rootRaw, rootRaw);
  for(const g of groups) for(const b of g.bidders){ b.cells = await zipEvidence(b._b); delete b._b; }
  return {rootRaw, groups};
};
A.openZip = async (file, data) => {
  const D = dossier(data.entries);
  if(D.bidders.length){
    const rootRaw = (D.root.split('/').pop() || file.name.replace(/\.zip$/i, '')).replace(/^\s*\d+[.\s_)-]+/, '').trim();
    const rootName = rootRaw.replace(/\s*[-–_]+\s*/g, ' – ').trim();
    const groups = await zipGroups(D, rootRaw, rootName);
    const big = file.size > 60e6;
    const m = A.modal({title:`Bộ hồ sơ năng lực: ${file.name}`, wide:true, body:`<div class="imp"><div class="alert soon" style="background:var(--teal2);border-color:var(--teal)"><div>Web nhận ra <b>${D.bidders.length} bộ hồ sơ năng lực</b> sắp theo mục của phiếu đánh giá CĐT (3.1 … 10). Web sẽ đánh dấu mục nào có hồ sơ, mục nào thiếu, đọc hạn ISO và số năm BCTC.</div></div>
      <div class="tbox"><table class="stack"><thead><tr><th>Nhà thầu</th><th>Số tệp</th><th>Mục có hồ sơ</th></tr></thead><tbody>${D.bidders.map(b => `<tr><td data-l="Nhà thầu"><b>${esc(b.name)}</b></td><td data-l="Số tệp">${b.files.length}</td><td data-l="Mục có hồ sơ"><small>${Object.keys(b.codes).filter(c => keysOf(c).length).sort((a, b) => parseFloat(a) - parseFloat(b)).join(' · ')}</small></td></tr>`).join('')}</tbody></table></div>
      <div data-ui></div><label class="row"><input type="checkbox" data-keep checked> Lưu file gốc vào Thư viện${big ? ` <small class="mut">(${Math.round(file.size / 1e6)} MB – web tải lên từng phần 8 MB, đừng đóng trang khi đang tải)</small>` : ''}</label></div>`,
      foot:`<button class="btn" data-x>Hủy</button><button class="btn pri" data-ok>Rà soát và đưa vào bảng đánh giá</button>`});
    const st = {}; groupUI(groups)($('[data-ui]', m.el), st);
    $('[data-ok]', m.el).onclick = async () => {
      const btn = $('[data-ok]', m.el); btn.disabled = true;
      try{
        for(const g of groups) for(const b of g.bidders){ btn.textContent = `Đang rà soát ${b.name}…`; b.cells = await zipEvidence(b._b); }
        if($('[data-keep]', m.el).checked){ btn.textContent = 'Đang lưu file gốc…'; await A.saveOriginal(file, 'Đánh giá HSNL/' + rootName); }
        const r = await applyEval(groups.map(g => ({...g, bidders:g.bidders.map(({_b, ...b}) => b)})), file.name);
        await A.logUpload({name:file.name, table:'ntpflow', label:'Bộ hồ sơ năng lực (.zip)', rows:r.n});
        m.close(); A.toast(`Đã rà soát ${D.bidders.length} bộ hồ sơ – ${r.n} ô đánh giá`, 4500); A.refresh(); A.go('ntp/mua-sam/danh-gia');
      }catch(e){ console.error(e); btn.disabled = false; btn.textContent = 'Thử lại'; A.toast('Lỗi: ' + (e.message || e), 4500); }
    };
    return;
  }
  /* bộ hồ sơ khác: mở từng tệp, nhận ra bộ chọn thầu */
  const F0 = data.entries.filter(e => !e.dir && !/(^|\/)(~\$|\.ds_store|thumbs\.db)/i.test(e.path) && !/\.(zip|rar|7z)$/i.test(e.name));
  const seenZ = new Set(); const F = F0.filter(e => { if(e.crc === undefined) return true; const k = e.crc + ':' + e.size; if(seenZ.has(k)) return false; seenZ.add(k); return true; }); const zDup = F0.length - F.length;
  const kinds = SET_KINDS;
  const got = kinds.filter(([, re]) => F.some(e => re.test(N(e.name)))).map(k => k[0]);
  const isSet = got.length >= 3;
  const name = (data.entries.find(e => e.dir) ? data.entries.find(e => e.dir).path.split('/')[0] : file.name.replace(/\.zip$/i, '')).trim();
  const m = A.modal({title:`File nén: ${file.name}`, wide:true, body:`${isSet ? `<div class="alert soon" style="background:var(--teal2);border-color:var(--teal)"><div>Đây là <b>bộ hồ sơ lựa chọn nhà thầu</b> (${got.map(esc).join(', ')}). Có thể lưu thành một bộ trong <b>Bộ soạn thảo & đàm phán</b>.</div></div>
    <label class="fl"><span>Tên gói / bộ hồ sơ</span><input class="f" data-n value="${esc(name)}"></label><div class="row" style="margin:8px 0 14px"><button class="btn pri" data-set>Lưu thành bộ hồ sơ gói (${F.length} tệp)</button></div>` : ''}
    <h3>Các tệp trong file nén (${F.length}${zDup ? ` – đã bỏ ${zDup} tệp trùng nội dung` : ''})</h3><div class="up-list" data-l></div>`, foot:`<button class="btn" data-x>Đóng</button>`});
  const L = $('[data-l]', m.el);
  F.slice(0, 60).forEach(e => { const row = document.createElement('div'); row.className = 'uprow'; row.innerHTML = `<div><b>${esc(e.name)}</b><small class="mut">${esc(e.path.split('/').slice(0, -1).join(' / '))}</small></div><button class="btn sm">Mở</button>`; L.appendChild(row);
    row.querySelector('button').onclick = async () => { const f = new File([await e.blob()], e.name); m.close(); A.openImport(f); }; });
  const bs = $('[data-set]', m.el); if(bs) bs.onclick = async () => {
    bs.disabled = true; bs.textContent = 'Đang lưu…';
    try{ const nm = $('[data-n]', m.el).value.trim() || name; await saveSet(nm, F, got, file.name); m.close(); A.toast('Đã lưu bộ hồ sơ ' + nm, 3600); A.refresh(); A.go('ntp/soan-thao/bo-ho-so'); }
    catch(er){ bs.disabled = false; bs.textContent = 'Thử lại'; A.toast('Lỗi: ' + (er.message || er), 4500); }
  };
};

const SET_KINDS = [['Thư mời chào giá', /thu moi chao gia|tmcg/], ['Báo giá các nhà thầu', /bao gia|chao gia/], ['Báo cáo kết quả lựa chọn nhà thầu', /ket qua lua chon|bao cao danh gia/], ['Thư mời đàm phán', /moi dam phan|moi thuong thao/], ['Biên bản thương thảo', /bien ban thuong thao|bb thuong thao/], ['Dự thảo hợp đồng', /du thao|^ct\b|hop dong|^hd\b/], ['Tờ trình', /to trinh|ttr/], ['Hợp đồng đã ký', /hop dong da ky|hd da ky/]];
async function saveSet(nm, F, got, src){
  const ex = A.list('draftsets').find(r => N(r.name) === N(nm));
  const files = []; for(const e of F) files.push(new File([await e.blob()], e.name));
  let up = []; try{ up = await A.uploadFiles(files, 'Bộ soạn thảo/' + nm); }catch(er){}
  const data = merge(ex, {kind:'Bộ hồ sơ gói', name:nm, docs:[...new Set(((ex && ex.docs) || []).concat(got))], files:up.length ? up : files.map(f => ({name:f.name, url:''})), note:(ex && ex.note) || 'Tạo từ file nén ' + src});
  await A.save('draftsets', ex ? ex.id : null, data);
  await A.logUpload({name:src, table:'draftsets', label:'Bộ hồ sơ gói', rows:F.length});
}

/* ================= web tự nạp các file theo dõi do phòng gửi (data/autoload.bin, mã hóa) =================
   Chạy một lần cho mỗi gói dữ liệu, trên máy người đầu tiên mở web; cùng cách ghép như khi tải file bằng tay. */
let autoBusy = false;
A.autoload = async () => {
  if(autoBusy || !A.db || A.canWrite === false) return;
  let meta; try{ meta = await A.json('autoload-meta.json'); }catch(e){ return; }
  if(!meta || !meta.flag || (A.cfg || {}).autoload === meta.flag) return;
  const cl = (A.cfg || {}).autoloadClaim; if(cl && cl.flag === meta.flag && Date.now() - Date.parse(cl.at) < 20 * 60e3) return;
  autoBusy = true;
  let pack; try{ pack = await A.json('autoload.json'); }catch(e){ autoBusy = false; return; }
  if(!pack || pack.flag !== meta.flag){ autoBusy = false; return; }
  const log = [], b64 = x => Uint8Array.from(atob(x), c => c.charCodeAt(0));
  try{
    await A.setCfg({autoloadClaim:{flag:pack.flag, at:new Date().toISOString()}});
    A.toast(`Đang cập nhật dữ liệu từ ${(pack.files || []).length} file theo dõi của phòng…`, 6000);
    for(const it of pack.files || []){
      const f = new File([b64(it.b64)], it.name);
      try{
        const data = await A.readFile(f);
        if(data.kind === 'zip'){ const F = data.entries.filter(e => !e.dir && !/(^|\/)~/.test(e.path) && !/\.(zip|rar|7z)$/i.test(e.name)); const got = SET_KINDS.filter(([, re]) => F.some(e => re.test(N(e.name)))).map(k => k[0]);
          const nm = it.set || (data.entries.find(e => e.dir) || {path:it.name}).path.split('/')[0].replace(/\.zip$/i, ''); await saveSet(nm, F, got, it.name); log.push(`${it.name}: bộ hồ sơ “${nm}” (${F.length} tệp)`); continue; }
        const p = A.matchProfile(data); if(!p){ log.push(`${it.name}: không nhận ra`); continue; }
        const R = await p.parse(data, f); const parts = R.parts.filter(x => x.n > 0);
        let orig = null; try{ orig = await A.saveOriginal(f, 'Tải lên/' + p.label); }catch(er){}
        if(R.commit) await R.commit(parts);
        const st = {groups:R.groups}, done = [];
        for(const x of parts){ const r = x.apply ? await x.apply(st, orig) : null; done.push(`${x.label}: ${r && r.n !== undefined ? r.n : x.n}`); }
        await A.logUpload({name:it.name, url:orig ? orig.url : '', table:p.id, label:p.label + ' (web tự nạp)', rows:parts.reduce((a, x) => a + x.n, 0), note:done.join('; ')});
        log.push(`${it.name}: ${done.join(' · ')}`);
      }catch(e){ console.warn('autoload', it.name, e); log.push(`${it.name}: lỗi – ${e.message || e}`); }
    }
    for(const ev of pack.evals || []){
      try{ const groups = await groupFor(ev.bidders.map(b => ({...b})), ev.rootRaw, ev.rootRaw); const r = await applyEval(groups, ev.src || ev.rootRaw);
        await A.logUpload({name:ev.src || ev.rootRaw, table:'ntpflow', label:'Bộ hồ sơ năng lực (web tự nạp)', rows:r.n}); log.push(`${ev.src}: ${ev.bidders.length} bộ hồ sơ → gói “${groups[0].pkgName}”`); }
      catch(e){ console.warn('autoload eval', e); log.push(`${ev.src}: lỗi – ${e.message || e}`); }
    }
    await A.setCfg({autoload:pack.flag, autoloadAt:new Date().toISOString(), autoloadLog:log});
    A.toast('Đã cập nhật dữ liệu từ các file theo dõi của phòng (xem Tài liệu › Nhập dữ liệu › nhật ký tải lên).', 6500); A.refresh();
  }catch(e){ console.warn('autoload', e); }
  autoBusy = false;
};

/* ================= các bảng mới ================= */
A.def('hsttchk', {title:'Nhật ký kiểm tra hồ sơ thanh toán nhà thầu phụ', one:'điểm kiểm tra', short:'Kiểm tra HSTT', route:'ntp/thanh-toan/kiem-tra', chips:'level',
  fields:[F('ntp', 'Nhà thầu', 'text', {req:true, list:true}), F('batch', 'Đợt', 'text', {list:true}), F('doc', 'Tài liệu', 'text', {list:true}), F('kind', 'Loại', 'sel', {opts:['Số liệu', 'Đối chiếu HĐ', 'Thủ tục', 'Khác']}),
    F('level', 'Mức độ', 'sel', {opts:['Đạt', 'Lưu ý', 'Bắt buộc sửa'], cls:{'Bắt buộc sửa':'red', 'Đạt':'ok', 'Lưu ý':'och'}, list:true}), F('content', 'Nội dung kiểm tra / đang ghi', 'area', {list:true}), F('fix', 'Đề nghị sửa', 'area', {list:true}), F('basis', 'Căn cứ', 'text'),
    F('status', 'Tình trạng', 'sel', {opts:['', 'Chưa sửa', 'Đã sửa'], cls:{'Chưa sửa':'red', 'Đã sửa':'ok'}, list:true}), F('note', 'Ghi chú', 'area')],
  sort:(a, b) => (a.ntp || '').localeCompare(b.ntp || '') || (a.batch || '').localeCompare(b.batch || '') || (+a.stt || 0) - (+b.stt || 0),
  alerts:r => /Bắt buộc/.test(r.level || '') && r.status !== 'Đã sửa' ? [{title:`Hồ sơ thanh toán ${r.ntp} ${r.batch || ''}: chưa sửa – ${(r.fix || r.content || '').slice(0, 70)}`, due:A.today(), view:'ntp/thanh-toan/kiem-tra', pages:['ntp']}] : []});

/* bảng kiểm hồ sơ thanh toán EPC */
A.CUSTOM.epcdocs = el => {
  const paint = () => { const M = A.byId('epcdocs', 'matrix');
    el.innerHTML = `<div class="vhead"><div><h2>Bảng kiểm hồ sơ thanh toán theo từng loại khoản</h2></div><span class="sp"></span><div class="btns"><button class="btn" data-up>⬆ Tải file</button></div></div>
    ${M ? `<section class="panel"><div class="tbox" style="max-height:76vh"><table class="evm hsx"><thead><tr><th class="sk">Hồ sơ</th>${M.cols.map(c => `<th>${esc(c)}</th>`).join('')}<th>Ai lập / cấp – điều kiện</th></tr></thead><tbody>${(() => { let g = ''; return M.rows.map(r => { const h = r.grp && r.grp !== g ? `<tr class="eg"><td class="sk" colspan="${M.cols.length + 2}">${esc(r.grp)}</td></tr>` : ''; g = r.grp;
      return h + `<tr><td class="sk"><b>${esc(r.no)}</b> ${esc(r.name)}</td>${r.cells.map(c => `<td class="${c ? 'on' : ''}">${esc(c)}</td>`).join('')}<td><small>${esc(r.who)}</small></td></tr>`; }).join(''); })()}</tbody></table></div>${(M.notes || []).length ? `<p class="note">${M.notes.map(esc).join('<br>')}</p>` : ''}</section>`
      : `<section class="panel"><div class="empty">Chưa có bảng kiểm. Tải file “Theo dõi thanh toán HĐ EPC” (trang Hồ sơ thanh toán) – web tự điền.</div></section>`}`;
    $('[data-up]', el).onclick = () => A.pickFile('.xlsx,.xls,.xlsm', f => A.openImport(f)); };
  paint(); return A.onChange(() => { if(A.idle()) paint(); });
};
/* doanh thu theo hạng mục HĐ EPC */
A.CUSTOM.epcrev = el => {
  el.innerHTML = `<div class="vhead"><div><h2>Doanh thu theo hạng mục hợp đồng EPC</h2></div><span class="sp"></span><div class="btns"><button class="btn" data-up>⬆ Tải file</button><button class="btn" data-xl>Tải Excel</button></div></div>
    <section class="panel"><div class="kpis" data-k></div></section><section class="panel" style="margin-top:12px"><div class="tbox" style="max-height:72vh"><table class="stack" data-t></table></div></section>`;
  const m2 = (u, v) => [u ? `${A.num(u, 2)} USD` : '', v ? `${A.num(v)} VND` : ''].filter(Boolean).join('<br>') || '<span class="mut">—</span>';
  const sum = (L, k) => L.reduce((s, r) => s + (+r[k] || 0), 0);
  const paint = () => {
    const L = A.list('epcrev').slice().sort((a, b) => (+a.ord || 0) - (+b.ord || 0));
    const T = k => sum(L, k), pct = (a, b) => b ? (a / b * 100).toFixed(1).replace('.', ',') + '%' : '—';
    $('[data-k]', el).innerHTML = [[`${A.compact(T('cUsd'))} USD<br>${A.compact(T('cVnd'))} VND`, 'Giá trị hợp đồng (phần LILAMA)'], [`${A.compact(T('rUsd'))} USD<br>${A.compact(T('rVnd'))} VND`, `Doanh thu chưa VAT (${pct(T('rVnd'), T('cVnd'))} VND)`], [`${A.compact(T('pUsd'))} USD<br>${A.compact(T('pVnd'))} VND`, 'Đã đề nghị thanh toán'], [`${A.compact(T('tUsd'))} USD<br>${A.compact(T('tVnd'))} VND`, 'CĐT đã chuyển trả']].map(([v, l], i) => `<div class="kpi ${i === 3 ? 'teal' : ''}"><span class="v">${v}</span><span class="l">${l}</span></div>`).join('');
    let part = '';
    $('[data-t]', el).innerHTML = `<thead><tr><th>Mã</th><th>Hạng mục</th><th>Giá trị HĐ</th><th>Doanh thu (chưa VAT)</th><th>Đã đề nghị TT</th><th>CĐT đã chuyển trả</th><th>Còn lại</th><th>Ghi chú</th></tr></thead><tbody>${L.length ? L.map(r => { const h = r.part && r.part !== part ? `<tr class="eg"><td colspan="8"><b>${esc(r.part)}</b></td></tr>` : ''; part = r.part;
      return h + `<tr><td data-l="Mã"><b>${esc(r.code)}</b></td><td data-l="Hạng mục">${esc(r.name)}</td><td data-l="Giá trị HĐ" class="num">${m2(r.cUsd, r.cVnd)}</td><td data-l="Doanh thu" class="num">${m2(r.rUsd, r.rVnd)}</td><td data-l="Đã đề nghị" class="num">${m2(r.pUsd, r.pVnd)}</td><td data-l="Đã chuyển trả" class="num">${m2(r.tUsd, r.tVnd)}</td><td data-l="Còn lại" class="num">${m2(r.lUsd, r.lVnd)}</td><td data-l="Ghi chú"><small>${esc((r.note || '').slice(0, 160))}</small></td></tr>`; }).join('') + `<tr class="tot"><td data-l=""></td><td data-l=""><b>Tổng cộng</b></td><td data-l="Giá trị HĐ" class="num"><b>${m2(T('cUsd'), T('cVnd'))}</b></td><td data-l="Doanh thu" class="num"><b>${m2(T('rUsd'), T('rVnd'))}</b></td><td data-l="Đã đề nghị" class="num"><b>${m2(T('pUsd'), T('pVnd'))}</b></td><td data-l="Đã chuyển trả" class="num"><b>${m2(T('tUsd'), T('tVnd'))}</b></td><td data-l="Còn lại" class="num"><b>${m2(T('lUsd'), T('lVnd'))}</b></td><td data-l=""></td></tr>` : `<tr class="emptyrow"><td colspan="8" data-l=""><div class="empty">Chưa có số liệu. Tải file “Theo dõi thanh toán HĐ EPC” (trang TH DT theo HĐ) – web tự điền.</div></td></tr>`}</tbody>`;
  };
  $('[data-up]', el).onclick = () => A.pickFile('.xlsx,.xls,.xlsm', f => A.openImport(f));
  $('[data-xl]', el).onclick = async () => { await A.script(A.xlsxSrc()); const L = A.list('epcrev').slice().sort((a, b) => (+a.ord || 0) - (+b.ord || 0)); const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Mã', 'Hạng mục', 'Giá trị HĐ USD', 'Giá trị HĐ VND', 'Doanh thu USD', 'Doanh thu VND', 'Đề nghị USD', 'Đề nghị VND', 'Chuyển trả USD', 'Chuyển trả VND', 'Còn lại USD', 'Còn lại VND', 'Ghi chú']].concat(L.map(r => [r.code, r.name, r.cUsd || 0, r.cVnd || 0, r.rUsd || 0, r.rVnd || 0, r.pUsd || 0, r.pVnd || 0, r.tUsd || 0, r.tVnd || 0, r.lUsd || 0, r.lVnd || 0, r.note || '']))), 'Doanh thu');
    XLSX.writeFile(wb, `Doanh thu theo hang muc ${A.today()}.xlsx`); };
  paint(); return A.onChange(() => { if(A.idle()) paint(); });
};
}
