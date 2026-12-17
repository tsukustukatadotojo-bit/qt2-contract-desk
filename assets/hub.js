/* QT2 Contract Desk – trang EVN / PC / NTP: cấu trúc trang, menu con, bảng theo dõi dùng chung, thông báo hằng ngày & báo cáo */
{
const A = App, esc = A.esc, $ = A.$;

/* ---------- phân loại hợp đồng ---------- */
A.isEpc = c => !!c && (c.id === 'epc-qt2' || /EPC chính|với CĐT/i.test(c.type || ''));
A.contractSide = c => A.isEpc(c) ? 'epc' : (/với PC|liên danh/i.test(c.type || '') ? 'pc' : 'ntp');
A.signerOf = c => c.signer || (/BDA|PMB/i.test(c.no || '') ? 'Ban dự án ký (≤ 5 tỷ)' : 'Tổng công ty ký');
/* số đầu tiên trong một chuỗi kiểu "24.609.652.304 VND chưa VAT" → 24609652304 */
A.moneyOf = v => {
  if(typeof v === 'number') return v;
  const m = /\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?/.exec(String(v || '').replace(/\s/g, ''));
  if(!m) return 0;
  return parseFloat(m[0].replace(/\./g, '').replace(',', '.')) || 0;
};
/* giá trị hợp đồng gồm VAT nếu có ghi ("… gồm VAT 27.070.617.534"); đơn giá kiểu "/vị trí/tháng" thì không tính */
A.contractValue = v => { const s = String(v || ''); if(/\d\s*\/\s*(vị trí|tháng|ngày|người|m2|m²|m3|tấn)/i.test(s)) return 0; const m = /gồm\s*VAT[^\d]{0,12}([\d.,]+)/i.exec(s); return m ? A.moneyOf(m[1]) : A.moneyOf(s); };
A.compact = n => { n = +n || 0; const a = Math.abs(n); const f = (x, u) => (Math.round(x * 10) / 10).toLocaleString('vi-VN') + ' ' + u; return a >= 1e9 ? f(n / 1e9, 'tỷ') : a >= 1e6 ? f(n / 1e6, 'triệu') : A.num(n); };
A.curOf = v => /USD/i.test(String(v || '')) && !/VND/i.test(String(v || '').split(/USD/i)[0]) ? 'USD' : 'VND';

/* ---------- cấu trúc trang ---------- */
const PAGES = {
  evn:{short:'EVN', label:'Chủ đầu tư', name:'Chủ đầu tư – EVN (Ban QLDA Điện 2)', secs:[
    {k:'thong-bao', l:'Thông báo & báo cáo', custom:'notices'},
    {k:'tien-do', l:'Tiến độ', subs:[
      {k:'tong-the', l:'Tiến độ tổng thể', custom:'sched'},
      {k:'3-tuan', l:'Kế hoạch 3 tuần', custom:'lookahead'},
      {k:'phien-ban', l:'Các lần cập nhật', custom:'schedlog'}]},
    {k:'thi-cong', l:'Tiến độ thi công', subs:[
      {k:'ngay', l:'Báo cáo ngày', custom:'dailyDay'},
      {k:'luy-ke', l:'Lũy kế khối lượng', custom:'dailyCumView'},
      {k:'nhan-luc', l:'Nhân lực & thiết bị', custom:'dailyRes'}]},
    {k:'thanh-toan', l:'Theo dõi thanh toán', subs:[
      {k:'theo-doi', l:'Bảng theo dõi thanh toán EPC', custom:'epctrack'},
      {k:'doanh-thu', l:'Doanh thu theo hạng mục', custom:'epcrev'},
      {k:'ho-so', l:'Bảng kiểm hồ sơ thanh toán', custom:'epcdocs'},
      {k:'hop-dong', l:'Mốc thanh toán & bảo lãnh trong HĐ EPC', view:'hop-dong', ctx:{filter:'epc', title:'Hợp đồng EPC – mốc thanh toán & bảo lãnh'}},
      {k:'pl7', l:'Điều kiện thanh toán Phụ lục 7', view:'phu-luc', ctx:{tab:'p7'}}]},
    {k:'hop-dong', l:'Hợp đồng EPC', subs:[
      {k:'viec', l:'Việc & mốc hợp đồng', view:'ke-hoach', ctx:{tabs:['todo','obl','ms','pl4','p369']}},
      {k:'phu-luc', l:'Phụ lục 1–14', view:'phu-luc'},
      {k:'ma-tran', l:'Ma trận & bẫy hợp đồng', view:'ma-tran'},
      {k:'thuong-thao', l:'Thương thảo với CĐT', view:'thuong-thao'}]},
    {k:'kiem-soat', l:'Kiểm soát kế hoạch', subs:[
      {k:'thiet-bi', l:'Việc phải trình theo gói thiết bị', view:'mua-sam'},
      {k:'pl4', l:'Hồ sơ trình Phụ lục 4', view:'ke-hoach', ctx:{tabs:['pl4']}},
      {k:'van-chuyen', l:'Vận chuyển & huy động', reg:'mobplan'},
      {k:'bao-cao', l:'Báo cáo ngày / 3 tuần / tháng', reg:'progrep'}]},
    {k:'bao-lanh', l:'Bảo lãnh & bảo hiểm', subs:[
      {k:'lilama', l:'Bảo lãnh LILAMA nộp CĐT', reg:'jvsec'},
      {k:'bao-hiem', l:'Bảo hiểm', reg:'insur'},
      {k:'pl6', l:'Yêu cầu bảo hiểm Phụ lục 6', view:'phu-luc', ctx:{tab:'p6'}}]},
    {k:'khieu-nai', l:'Phát sinh, khiếu nại, EOT', subs:[
      {k:'su-kien', l:'Sổ thông báo / khiếu nại / EOT', view:'ke-hoach', ctx:{tabs:['claim','eot']}},
      {k:'phat-sinh', l:'Phát sinh (thay đổi)', reg:'variations'},
      {k:'mau', l:'Thời hạn & mẫu thông báo', view:'ma-tran', ctx:{tab:'dl'}}]},
    {k:'hop-cdt', l:'Họp & thư với CĐT', subs:[
      {k:'hop', l:'Cuộc họp & việc CĐT yêu cầu', reg:'meetings', fixed:{party:'EVN'}},
      {k:'thu', l:'Thư đến – đi', view:'so-theo-doi', ctx:{tabs:['letters'], party:r => !/power\s*china|\bPC\b/i.test([r.sender, r.receiver].join(' '))}}]},
    {k:'nhap-khau', l:'Hàng nhập khẩu', subs:[
      {k:'lo-hang', l:'Lô hàng & chứng từ', reg:'imports'},
      {k:'mien-thue', l:'Danh mục miễn thuế', reg:'dutyfree'},
      {k:'sai-khac', l:'Hàng sai, thiếu, hỏng', reg:'discrep'},
      {k:'hoan-thue', l:'Hoàn thuế', reg:'refunds'},
      {k:'pl9', l:'Thuế & phí Phụ lục 9', view:'phu-luc', ctx:{tab:'p9'}}]}]},
  pc:{short:'PC', label:'Liên danh POWERCHINA', ls:'Liên danh', name:'Liên danh – POWERCHINA', secs:[
    {k:'thong-bao', l:'Thông báo & báo cáo', custom:'notices'},
    {k:'lien-danh', l:'Liên danh & phân chia', subs:[
      {k:'phan-chia', l:'Phân chia công việc', custom:'jv'},
      {k:'uy-quyen', l:'Ủy quyền đại diện', reg:'poa'},
      {k:'hop-dong', l:'Hợp đồng / thỏa thuận với PC', view:'hop-dong', ctx:{filter:'pc', title:'Hợp đồng / thỏa thuận với PC'}},
      {k:'pl14', l:'Phụ lục 14 – Thỏa thuận liên danh', view:'phu-luc', ctx:{tab:'all'}}]},
    {k:'thuong-thao', l:'Việc đã thương thảo với PC', reg:'pcnego'},
    {k:'giao-nhan', l:'Giao nhận PC ↔ LILAMA', reg:'pchand'},
    {k:'bao-lanh', l:'Bảo lãnh & bảo hiểm', subs:[
      {k:'bao-lanh', l:'Bảo lãnh của liên danh', reg:'jvsec'},
      {k:'bao-hiem', l:'Bảo hiểm', reg:'insur'}]},
    {k:'nhap-khau', l:'Hàng nhập khẩu của PC', reg:'imports', fixed:{importer:'PC'}},
    {k:'hop', l:'Họp tuần & thư với PC', subs:[
      {k:'hop', l:'Biên bản họp tuần', reg:'meetings', fixed:{party:'PC'}},
      {k:'thu', l:'Thư đến – đi với PC', view:'so-theo-doi', ctx:{tabs:['letters'], party:r => /power\s*china|\bPC\b/i.test([r.sender, r.receiver].join(' '))}}]}]},
  ntp:{short:'NTP', label:'Nhà thầu phụ', name:'Các nhà thầu phụ', secs:[
    {k:'thong-bao', l:'Thông báo & báo cáo', custom:'notices'},
    {k:'mua-sam', l:'Mua sắm & lựa chọn NTP', subs:[
      {k:'quy-trinh', l:'Quy trình theo gói', reg:'ntpflow'},
      {k:'danh-gia', l:'Bảng đánh giá hồ sơ năng lực', custom:'evalhsnl'},
      {k:'hsnl', l:'Hồ sơ năng lực trình CĐT', view:'hsnl'},
      {k:'yeu-cau', l:'Yêu cầu của CĐT', reg:'cdtreq'},
      {k:'pl5', l:'Danh sách NTP Phụ lục 5', view:'phu-luc', ctx:{tab:'p5'}}]},
    {k:'hop-dong', l:'Sổ hợp đồng', subs:[
      {k:'danh-sach', l:'Danh sách hợp đồng NTP', custom:'ntplist'},
      {k:'chi-tiet', l:'Chi tiết từng hợp đồng', view:'hop-dong', ctx:{filter:'ntp', title:'Chi tiết hợp đồng nhà thầu phụ'}}]},
    {k:'thanh-toan', l:'Theo dõi thanh toán', subs:[
      {k:'hstt', l:'Bảng theo dõi HSTT', view:'hstt'},
      {k:'theo-doi', l:'Quy trình & công nợ', custom:'ntppay'},
      {k:'kiem-tra', l:'Kiểm tra hồ sơ thanh toán', reg:'hsttchk'}]},
    {k:'dong-tien', l:'Kế hoạch dòng tiền', custom:'cashflow'},
    {k:'bao-lanh', l:'Bảo lãnh', custom:'ntpsec'},
    {k:'phat-sinh', l:'Phát sinh, khiếu nại, bảo hiểm', reg:'ntpclaims'},
    {k:'soan-thao', l:'Bộ soạn thảo & đàm phán', subs:[
      {k:'bo-ho-so', l:'Bộ hồ sơ từng gói', reg:'draftsets'},
      {k:'chao-gia', l:'Sổ thư mời chào giá', view:'so-theo-doi', ctx:{tabs:['rfq']}}]},
    {k:'thanh-ly', l:'Nghiệm thu, quyết toán, thanh lý', reg:'closeout'}]}
};
A.PAGES = PAGES;
A.TOP = [['evn','EVN'],['pc','PC'],['ntp','NTP'],['tong-quan','Tổng quan'],['tra-cuu','Tra cứu'],['tai-lieu','Tài liệu']];
const GLOB = {
  'tong-quan':{l:'Tổng quan 3 bên', ls:'Tổng quan', ic:'⌂', view:'tong-quan'},
  'tra-cuu':{l:'Tra cứu', ic:'⌕', view:'tra-cuu'},
  'tai-lieu':{l:'Tài liệu', ic:'▤', subs:[{k:'thu-vien', l:'Thư viện hồ sơ gốc', view:'thu-vien'}, {k:'nhap', l:'Nhập dữ liệu từ tài liệu', view:'tai-lieu'}]}};
A.GLOB = GLOB;
/* đường dẫn cũ → vị trí mới (giữ mọi liên kết, cảnh báo cũ còn chạy) */
const LEG = {'ke-hoach':'evn/hop-dong/viec', 'mua-sam':'evn/kiem-soat/thiet-bi', 'hsnl':'ntp/mua-sam/hsnl', 'hstt':'ntp/thanh-toan/hstt', 'ntp/thanh-toan/so':'ntp/thanh-toan/hstt',
  'evn/mua-sam':'ntp/mua-sam', 'evn/bao-lanh/bao-lanh':'evn/bao-lanh/lilama', 'evn/mua-sam/quy-trinh':'ntp/mua-sam/quy-trinh', 'evn/mua-sam/danh-gia':'ntp/mua-sam/danh-gia', 'evn/mua-sam/hsnl':'ntp/mua-sam/hsnl', 'evn/mua-sam/yeu-cau':'ntp/mua-sam/yeu-cau', 'evn/mua-sam/pl5':'ntp/mua-sam/pl5', 'hop-dong':'ntp/hop-dong',
  'phu-luc':'evn/hop-dong/phu-luc', 'ma-tran':'evn/hop-dong/ma-tran', 'thuong-thao':'evn/hop-dong/thuong-thao', 'so-theo-doi':'ntp/soan-thao/chao-gia', 'thu-vien':'tai-lieu/thu-vien', 'evn/dong-tien':'ntp/dong-tien', 'evn/hop-dong/tien-do':'evn/tien-do', 'evn/thanh-toan/dot':'evn/thanh-toan/theo-doi'};
A.normView = v => LEG[v] || v || '';
A.pagesOf = a => {
  if(a.pages) return a.pages;
  const p = A.normView(a.view).split('/')[0];
  const out = PAGES[p] ? [p] : [];
  if(a.party === 'POWERCHINA' && !out.includes('pc')) out.push('pc');
  return out;
};
A.secOf = a => A.normView(a.view).split('/').slice(0, 2).join('/');

A.resolve = raw => {
  if(LEG[raw]) return {redirect:LEG[raw]};
  const parts = raw.split('/');
  if(GLOB[parts[0]]){
    const g = GLOB[parts[0]];
    if(!g.subs) return {top:parts[0], view:g.view, title:g.l};
    const sub = g.subs.find(x => x.k === parts[1]) || g.subs[0];
    const R = {top:parts[0], glob:parts[0], sub, title:`${sub.l} – ${g.l}`, view:sub.view, ctx:{embed:true}};
    R.frame = box => { R.root = frame(parts[0], g, sub, box); return box; };
    return R;
  }
  const page = PAGES[parts[0]];
  if(!page) return {redirect:'evn'};
  const sec = page.secs.find(s => s.k === parts[1]) || page.secs[0];
  const sub = sec.subs ? (sec.subs.find(s => s.k === parts[2]) || sec.subs[0]) : null;
  const leaf = sub || sec;
  const path = [parts[0], sec.k].concat(sub ? [sub.k] : []).join('/');
  if(parts.length > 1 && (parts[1] !== sec.k || (sub && parts[2] && parts[2] !== sub.k))) return {redirect:path};
  const R = {top:parts[0], page:parts[0], sec, sub, path, title:`${leaf.l} – ${page.short}`, ctx:{...(leaf.ctx || {}), embed:true}};
  if(A.nextCtx){ Object.assign(R.ctx, A.nextCtx); A.nextCtx = null; }
  R.frame = box => { R.root = frame(`${parts[0]}/${sec.k}`, sec, sub, box); return box; };
  if(leaf.view) R.view = leaf.view;
  else if(leaf.reg) R.custom = el => A.reg(el, leaf.reg, {fixed:leaf.fixed, page:parts[0], route:path});
  else R.custom = el => A.CUSTOM[leaf.custom](el, {page:parts[0], route:path});
  return R;
};

/* ---------- thanh trên cùng: chọn trang (EVN / PC / NTP…) + các mục của trang ---------- */
let curR = null;
const overCount = () => { const per = {}, pg = {}; (A.lastAlerts || []).forEach(a => { if(a.lvl !== 'over') return; A.pagesOf(a).forEach(p => { pg[p] = (pg[p] || 0) + 1; if(A.normView(a.view).split('/')[0] === p){ const s = A.secOf(a); per[s] = (per[s] || 0) + 1; } }); }); return {per, pg}; };
A.renderHeader = R => {
  curR = R;
  const B = $('#pbB'), T = $('#pbT'), nav = $('#snav'); if(!B || !nav) return;
  if(R.page){ const P = PAGES[R.page]; B.textContent = P.short; B.className = 'pbadge ' + R.page; T.innerHTML = `<span class="lf">${esc(P.label)}</span><span class="ls">${esc(P.ls || P.label)}</span>`; }
  else { const g = GLOB[R.top] || {l:R.title, ic:'•'}; B.textContent = g.ic; B.className = 'pbadge gl'; T.innerHTML = `<span class="lf">${esc(g.l)}</span><span class="ls">${esc(g.ls || g.l)}</span>`; }
  if(R.page){
    const P = PAGES[R.page];
    nav.innerHTML = P.secs.map(s => `<a href="#${R.page}/${s.k}" data-s="${R.page}/${s.k}" class="${s === R.sec ? 'on' : ''}">${esc(s.l)}<span class="n" hidden></span></a>`).join('');
  } else {
    nav.innerHTML = A.TOP.map(t => `<a href="#${t[0]}" data-p="${t[0]}" class="${t[0] === R.top ? 'on' : ''}">${t[0] in PAGES ? `<b class="nb ${t[0]}">${t[1]}</b> ${esc(PAGES[t[0]].label)}` : esc(GLOB[t[0]].l)}<span class="n" hidden></span></a>`).join('');
  }
  A.paintBadges(A.lastAlerts || []);
};
A.paintBadges = () => {
  const {per, pg} = overCount();
  A.$$('#snav a').forEach(a => { const n = $('.n', a); const v = a.dataset.s ? (a.dataset.s.endsWith('/thong-bao') ? pg[a.dataset.s.split('/')[0]] : per[a.dataset.s]) : pg[a.dataset.p]; n.hidden = !v; n.textContent = v || ''; });
  const pn = $('#pbN'); if(pn){ const cur = curR && curR.page; const v = Object.entries(pg).filter(([k]) => k !== cur).reduce((x, [, n]) => x + n, 0); pn.hidden = !v; pn.textContent = v; pn.title = 'Việc trễ hạn ở các trang khác'; }
  const pm = $('#pmenu'); if(pm && !pm.hidden) A.paintMenu(pm);
};
A.paintMenu = pm => {
  const {pg} = overCount(), cur = curR ? (curR.page || curR.top) : '';
  pm.innerHTML = ['evn','pc','ntp'].map(k => `<a role="menuitem" href="#${k}" class="${cur === k ? 'on' : ''}"><span class="pbadge ${k}">${PAGES[k].short}</span><span>${esc(PAGES[k].label)}</span>${pg[k] ? `<span class="n">${pg[k]}</span>` : ''}</a>`).join('')
    + '<hr>' + Object.entries(GLOB).map(([k, g]) => `<a role="menuitem" href="#${k}" class="${cur === k ? 'on' : ''}"><span class="pbadge gl">${g.ic}</span><span>${esc(g.l)}</span></a>`).join('')
    + `<a role="menuitem" href="#" class="mo" data-theme><span class="pbadge gl">${document.documentElement.dataset.theme === 'dark' ? '☀' : '☾'}</span><span>Giao diện ${document.documentElement.dataset.theme === 'dark' ? 'sáng' : 'tối'}</span></a>`;
  const t = pm.querySelector('[data-theme]'); if(t) t.onclick = e => { e.preventDefault(); const th = $('#theme'); if(th) th.click(); };
};
function frame(base, sec, sub, box){
  const root = document.createElement('div'); root.className = 'hub';
  root.innerHTML = sec.subs ? `<div class="tabs subtabs" role="tablist">${sec.subs.map(s => `<a class="tab ${s === sub ? 'on' : ''}" href="#${base}/${s.k}">${esc(s.l)}</a>`).join('')}</div>` : '';
  box.classList.add('pbody');
  root.appendChild(box);
  return root;
}

/* ---------- bảng theo dõi dùng chung (cấu hình bằng khai báo) ---------- */
A.DEFS = {};
A.refresh = () => setTimeout(() => { A.listeners.forEach(f => { try{ f(); }catch(e){ console.error(e); } }); A.updateBadges && A.updateBadges(); }, 0);
A.CUSTOM = {};
A.def = (col, d) => { A.DEFS[col] = {col, ...d}; if(!A.COLS.includes(col)) A.COLS.push(col); };
const regState = {};
const fmtCell = (f, v, r) => {
  if(f.fmt) return f.fmt(v, r);
  if(v === undefined || v === null || v === '') return '<span class="mut">—</span>';
  switch(f.t){
    case 'date': return `${A.fmt(v)}`;
    case 'money': case 'num': return `<span class="num">${A.num(v, 2)}</span>`;
    case 'chk': return v ? '✓' : '';
    case 'sel': return `<span class="tag ${(f.cls && f.cls[v]) || ''}">${esc(v)}</span>`;
    case 'checklist': { const n = (f.opts || []).length, m = (v || []).length; return `<span class="tag ${m >= n ? 'ok' : m ? 'och' : ''}">${m}/${n}</span>`; }
    case 'file': return (v || []).map(x => x.url ? `<a class="flink" href="${esc(x.url)}" target="_blank" rel="noopener" title="Mở xem: ${esc(x.name)}">📄 ${esc(String(x.name || 'Xem file').slice(0, 28))}</a>` : `<span class="flink mut" title="${esc(x.name)}">📄 ${esc(String(x.name || '').slice(0, 28))}</span>`).join(' ');
    case 'items': { const L = v || [], open = L.filter(x => !x.done).length; return L.length ? `${L.length} việc${open ? ` · <b class="red">${open} chưa xong</b>` : ''}` : '<span class="mut">—</span>'; }
    case 'contract': { const c = A.byId('contracts', v); return c ? `<b>${esc(c.no || c.name)}</b><br><small>${esc(c.party || '')}</small>` : esc(v); }
    default: return esc(String(v)).replace(/\n/g, '<br>');
  }
};
const plainCell = (f, v) => {
  if(v === undefined || v === null) return '';
  if(f.t === 'date') return A.fmt(v) === '—' ? '' : A.fmt(v);
  if(f.t === 'checklist') return (v || []).join('; ');
  if(f.t === 'file') return (v || []).map(x => x.url).join(' ');
  if(f.t === 'items') return (v || []).map(x => `${x.done ? '[x]' : '[ ]'} ${x.t || ''}${x.who ? ' – ' + x.who : ''}${x.due ? ' (' + A.fmt(x.due) + ')' : ''}`).join('\n');
  if(f.t === 'contract'){ const c = A.byId('contracts', v); return c ? (c.no || c.name) : v; }
  if(f.t === 'chk') return v ? 'Có' : '';
  return v;
};
A.contractOpts = side => A.list('contracts').filter(c => !side || A.contractSide(c) === side).sort((a, b) => (a.no || '').localeCompare(b.no || '')).map(c => [c.id, `${c.no || '(chưa số)'} – ${(c.party || c.name || '').slice(0, 50)}`]);
A.recAlerts = (d, r) => { try{ return (d.alerts ? d.alerts(r) : []).filter(Boolean); }catch(e){ console.warn(d.col, e); return []; } };
A.regRecords = (col, fixed) => A.list(col).filter(r => !fixed || Object.entries(fixed).every(([k, v]) => r[k] === v));

A.reg = (el, col, opt = {}) => {
  const d = A.DEFS[col]; if(!d) throw new Error('Thiếu cấu hình ' + col);
  const fixed = opt.fixed || null, sk = col + JSON.stringify(fixed || {});
  const st = regState[sk] || (regState[sk] = {q:'', chip:''});
  const title = (fixed && d.titleFor && d.titleFor(fixed)) || d.title;
  el.innerHTML = `<div class="vhead"><div><h2>${esc(title)}</h2></div><span class="sp"></span><div class="btns">${(d.buttons || []).map((b, i) => `<button class="btn" data-xb="${i}">${esc(b.l)}</button>`).join('')}<button class="btn" data-xl>Tải Excel</button><button class="btn pri" data-add>+ Thêm từ file</button></div></div>
    <div data-top></div>
    <section class="panel"><div class="row"><div class="chips" data-chips></div><span style="flex:1"></span><input class="f" data-q placeholder="Tìm…" style="width:240px" value="${esc(st.q)}"></div><div class="tbox"><table class="stack" data-t></table></div></section>
    ${d.after ? `<div data-after></div>` : ''}`;
  const chipField = d.chips ? d.fields.find(f => f.k === d.chips) : null;
  const paint = () => {
    let L = A.regRecords(col, fixed);
    if(d.top) $('[data-top]', el).innerHTML = d.top(L, fixed) || '';
    if(chipField){
      const opts = typeof chipField.opts === 'function' ? chipField.opts() : chipField.opts;
      $('[data-chips]', el).innerHTML = [['', `Tất cả (${L.length})`]].concat(opts.map(o => { const v = Array.isArray(o) ? o[0] : o; return [v, `${Array.isArray(o) ? o[1] : o} (${L.filter(r => r[chipField.k] === v).length})`]; })).map(c => `<button class="chip ${st.chip === c[0] ? 'on' : ''}" data-c="${esc(c[0])}">${esc(c[1])}</button>`).join('');
      if(st.chip) L = L.filter(r => r[chipField.k] === st.chip);
    }
    if(st.q){ const q = st.q.toLowerCase(); L = L.filter(r => JSON.stringify(r).toLowerCase().includes(q)); }
    L = L.slice().sort(d.sort || ((a, b) => (b.createdAt || b.updatedAt || '').localeCompare(a.createdAt || a.updatedAt || '')));
    const cols = d.fields.filter(f => (f.list || f.t === 'file') && !(fixed && fixed[f.k] !== undefined));
    const today = A.today();
    $('[data-t]', el).innerHTML = `<thead><tr>${cols.map(f => `<th>${esc(f.l)}</th>`).join('')}${(d.extra || []).map(x => `<th>${esc(x.l)}</th>`).join('')}${d.status ? '<th>Tình trạng</th>' : ''}<th>Hạn / nhắc</th><th></th></tr></thead><tbody>${L.map(r => {
      const al = A.recAlerts(d, r).filter(a => a.due).sort((a, b) => a.due.localeCompare(b.due));
      const nx = al[0]; const s = d.status ? d.status(r) : null;
      return `<tr data-id="${esc(r.id)}">${cols.map(f => { const v = r[f.k], nil = v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length && f.t !== 'checklist'); return `<td data-l="${esc(f.l)}"${nil ? ' class="nil"' : ''}>${fmtCell(f, v, r)}</td>`; }).join('')}${(d.extra || []).map(x => `<td data-l="${esc(x.l)}">${x.v(r)}</td>`).join('')}${s ? `<td data-l="Tình trạng"><span class="tag ${s.cls || ''}">${esc(s.label)}</span></td>` : ''}<td data-l="Hạn / nhắc">${nx ? `<span class="${nx.due < today ? 'red' : A.diff(today, nx.due) <= 7 ? 'och' : ''}"><b>${A.fmt(nx.due)}</b> · ${esc(A.rel(nx.due))}</span><br><small>${esc(nx.title)}</small>${al.length > 1 ? `<br><small class="mut">+${al.length - 1} nhắc khác</small>` : ''}` : '<span class="mut">—</span>'}</td><td><button class="btn sm" data-e="${esc(r.id)}">Sửa</button>${(d.rowActions || []).map((x, i) => ` <button class="btn sm" data-ra="${i}" data-id="${esc(r.id)}">${esc(x.l)}</button>`).join('')}</td></tr>`;
    }).join('') || `<tr class="emptyrow"><td data-l="" colspan="${cols.length + (d.extra || []).length + 3}"><div class="empty">${A.dbState === 'off' ? 'Chưa kết nối kho dữ liệu chung (Google Sheet) – chưa lưu được dữ liệu.' : 'Chưa có dòng nào. Bấm “+ Thêm”.'}</div></td></tr>`}</tbody>`;
    A.$$('[data-c]', el).forEach(b => b.onclick = () => { st.chip = b.dataset.c; paint(); });
    if(d.after) d.after($('[data-after]', el), A.regRecords(col, fixed), fixed);
  };
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-e]'); if(b){ A.regEdit(col, A.byId(col, b.dataset.e), fixed); return; }
    const ra = e.target.closest('[data-ra]'); if(ra){ d.rowActions[+ra.dataset.ra].fn(A.byId(col, ra.dataset.id)); return; }
    const xb = e.target.closest('[data-xb]'); if(xb){ d.buttons[+xb.dataset.xb].fn(fixed); return; }
    if(e.target.closest('[data-add]')) (A.regAdd ? A.regAdd(col, fixed) : A.regEdit(col, null, fixed));
    if(e.target.closest('[data-xl]')) A.regExport(col, fixed, title);
  });
  $('[data-q]', el).oninput = e => { st.q = e.target.value; paint(); };
  paint();
  return A.onChange(() => { if(A.idle()) paint(); });
};

A.regExport = async (col, fixed, title) => {
  const d = A.DEFS[col];
  try{ await A.script(A.xlsxSrc()); }catch(e){ return A.toast('Không tải được thư viện Excel'); }
  const L = A.regRecords(col, fixed);
  const rows = L.map(r => { const o = {}; d.fields.forEach(f => { o[f.l] = plainCell(f, r[f.k]); }); (d.extra || []).forEach(x => { o[x.l] = String(x.v(r)).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); }); if(d.status) o['Tình trạng'] = d.status(r).label; return o; });
  const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{}]); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Dữ liệu');
  XLSX.writeFile(wb, `${(title || col).replace(/[^\p{L}\p{N} _-]/gu, '').trim()} ${A.today()}.xlsx`);
};

const inputFor = (f, v, fixed) => {
  const nm = `name="${f.k}"`, dis = fixed && fixed[f.k] !== undefined ? 'disabled' : '';
  const opts = typeof f.opts === 'function' ? f.opts() : (f.opts || []);
  switch(f.t){
    case 'date': return `<input class="f" type="date" ${nm} value="${esc(v || '')}" ${dis}>`;
    case 'num': case 'money': return `<input class="f" inputmode="decimal" ${nm} value="${esc(v ?? '')}" ${dis} placeholder="${f.t === 'money' ? 'VD: 1250000000' : ''}">`;
    case 'area': return `<textarea class="f" rows="3" ${nm} ${dis}>${esc(v || '')}</textarea>`;
    case 'chk': return `<label class="row" style="min-height:36px"><input type="checkbox" ${nm} ${v ? 'checked' : ''} ${dis}> ${esc(f.cl || 'Có')}</label>`;
    case 'sel': return `<select class="f" ${nm} ${dis}><option value=""></option>${opts.map(o => { const val = Array.isArray(o) ? o[0] : o, lab = Array.isArray(o) ? o[1] : o; return `<option value="${esc(val)}" ${String(v ?? '') === String(val) ? 'selected' : ''}>${esc(lab)}</option>`; }).join('')}${v && !opts.some(o => (Array.isArray(o) ? o[0] : o) === v) ? `<option selected value="${esc(v)}">${esc(v)}</option>` : ''}</select>`;
    case 'contract': { const co = A.contractOpts(f.side); return `<select class="f" ${nm} ${dis}><option value=""></option>${co.map(o => `<option value="${esc(o[0])}" ${v === o[0] ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`; }
    case 'checklist': return `<div class="cl" data-cl="${f.k}">${opts.map(o => `<label><input type="checkbox" value="${esc(o)}" ${(v || []).includes(o) ? 'checked' : ''}> ${esc(o)}</label>`).join('')}</div>`;
    case 'file': return `<div class="files" data-files="${f.k}">${(v || []).map((x, i) => `<div class="row fi" data-i="${i}"><a href="${esc(x.url)}" target="_blank" rel="noopener">📎 ${esc(x.name || x.url)}</a><button type="button" class="btn sm ghost" data-rmf>✕</button></div>`).join('')}<div class="row"><input type="file" multiple data-up><input class="f" data-link placeholder="hoặc dán đường link tài liệu" style="flex:1;min-width:180px"></div></div>`;
    case 'items': return `<div class="items" data-items="${f.k}"><table class="mini"><thead><tr>${f.cols.map(c => `<th>${esc(c.l)}</th>`).join('')}<th></th></tr></thead><tbody>${(v || []).map(x => itemRow(f, x)).join('')}</tbody></table><button type="button" class="btn sm" data-addi>+ Thêm dòng</button></div>`;
    default: return `<input class="f" ${nm} value="${esc(v ?? '')}" ${dis} ${f.ph ? `placeholder="${esc(f.ph)}"` : ''}>`;
  }
};
const itemRow = (f, x = {}) => `<tr>${f.cols.map(c => `<td>${c.t === 'chk' ? `<input type="checkbox" data-k="${c.k}" ${x[c.k] ? 'checked' : ''}>` : c.t === 'sel' ? `<select class="f" data-k="${c.k}"><option></option>${c.opts.map(o => `<option ${x[c.k] === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>` : `<input class="f" data-k="${c.k}" type="${c.t === 'date' ? 'date' : 'text'}" value="${esc(x[c.k] || '')}">`}</td>`).join('')}<td><button type="button" class="btn sm ghost" data-rmi>✕</button></td></tr>`;

/* ---------- tải file lên Thư viện: không giới hạn dung lượng (chia 8 MB/lần), lọc trùng theo NỘI DUNG (mã băm SHA-256), báo file lỗi ---------- */
if(!A.COLS.includes('filehash')) A.COLS.push('filehash');
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
A.fileHash = async file => {
  if(!(window.crypto && crypto.subtle) || !file || !file.size) return '';
  if(file.size <= 256e6) return hex(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()));
  const M = 8e6, parts = [file.slice(0, M), file.slice(Math.floor(file.size / 2) - M / 2, Math.floor(file.size / 2) + M / 2), file.slice(file.size - M)];
  const buf = await new Blob([String(file.size), ...parts]).arrayBuffer(); return 'L' + hex(await crypto.subtle.digest('SHA-256', buf)).slice(1);
};
A.hashKey = h => h ? h.slice(0, 40) : '';
A.knownFile = h => h ? A.byId('filehash', A.hashKey(h)) : null;
const FAILS = [];
A.reportFailed = list => {
  list.forEach(x => { if(!FAILS.some(y => y.file === x.file)) FAILS.push(x); A.logUpload && A.logUpload({name:x.name, table:'', label:'Không tải lên được', rows:0, failed:true, note:x.why}); });
  let bar = document.getElementById('failbar'); if(!bar){ bar = document.createElement('div'); bar.id = 'failbar'; document.body.appendChild(bar); }
  const paint = () => { if(!FAILS.length){ bar.remove(); return; }
    bar.innerHTML = `<div class="fb-h"><b>Không tải lên được ${FAILS.length} file</b><span class="sp"></span><button class="btn sm pri" data-rt>Thử lại</button><button class="btn sm" data-cl>Đóng</button></div><div class="fb-l">${FAILS.map(x => `<div><b>${A.esc(x.name)}</b> <small class="mut">${A.fmtSize ? A.fmtSize(x.size) : x.size + ' B'} · ${A.esc(x.folder || '')}</small><br><small class="red">${A.esc(x.why || 'Lỗi không rõ')}</small></div>`).join('')}</div>`;
    bar.querySelector('[data-cl]').onclick = () => { FAILS.length = 0; paint(); };
    bar.querySelector('[data-rt]').onclick = async () => { const L = FAILS.splice(0); paint(); const by = {}; L.forEach(x => (by[x.folder] = by[x.folder] || []).push(x.file)); for(const [f, files] of Object.entries(by)){ const r = await A.uploadFiles(files, f); if(r.length) A.toast(`Đã tải lên lại ${r.length}/${files.length} file`, 3500); } }; };
  paint();
};
A.uploadFiles = async (files, folder, opt = {}) => {
  const out = [], failed = [], dups = [];
  if(!files.length) return out;
  if(!(window.QT2_LIB && window.QT2_LIB.ok)){ A.reportFailed(files.map(f => ({file:f, name:f.name, size:f.size, folder, why:'Kho tệp (Google Drive) chưa sẵn sàng – kiểm tra kết nối rồi bấm Thử lại'}))); return out; }
  const seen = new Map();
  for(const file of files){
    let h = ''; try{ h = await A.fileHash(file); }catch(e){}
    if(h && seen.has(h)){ const o = seen.get(h); out.push({...o, name:file.name, dup:true, dupOf:o.name}); dups.push(`${file.name} = ${o.name}`); continue; }
    const k = A.knownFile(h);
    if(k && k.url){ const o = {name:file.name, url:k.url, id:k.fid, hash:h, size:file.size, dup:true, dupOf:k.name}; out.push(o); seen.set(h, o); dups.push(`${file.name} = ${k.name}${k.folder ? ' (' + k.folder + ')' : ''}`); continue; }
    A.toast(`Đang tải lên ${file.name}${file.size > 8e6 ? ' (' + (A.fmtSize ? A.fmtSize(file.size) : '') + ')' : ''}…`, 2500);
    try{ const r = await window.QT2_LIB.upload(file, '', 'Trang web/' + folder, opt.onProg); const o = {name:file.name, url:r.url, id:r.id, hash:h, size:file.size}; out.push(o); seen.set(h, o);
      if(h) A.save('filehash', A.hashKey(h), {name:file.name, url:r.url, fid:r.id, size:file.size, folder, hash:h, at:new Date().toISOString()}).catch(() => {}); }
    catch(e){ failed.push({file, name:file.name, size:file.size, folder, why:(e && (e.message || e.code)) || String(e)}); }
  }
  if(dups.length && !opt.quiet) A.toast(`${dups.length} file trùng nội dung với file đã có – không tải lại, dùng bản đã lưu: ${dups.slice(0, 3).join('; ')}${dups.length > 3 ? '…' : ''}`, 6000);
  if(failed.length) A.reportFailed(failed);
  out.dups = dups; out.failed = failed;
  return out;
};

/* dòng trùng NỘI DUNG: cùng file gốc (mã băm / đường dẫn) hoặc cùng số hiệu, hoặc các cột chính giống hệt */
A.findDup = (col, data, d) => {
  d = d || A.DEFS[col] || {fields:[]}; const L = A.list(col).filter(r => r.id !== data.id); const n = v => A.normText(v);
  const fk = (d.fields || []).filter(f => f.t === 'file').map(f => f.k).concat(['files']);
  const fs = fk.flatMap(k => data[k] || []).filter(x => x && (x.hash || x.url));
  if(fs.length){ const r = L.find(r => fk.some(k => (r[k] || []).some(y => fs.some(x => (x.hash && y.hash === x.hash) || (x.url && y.url === x.url))))); if(r) return r; }
  const noK = ['no', 'ref', 'code'].find(k => data[k] && n(data[k]).length >= 3 && !/…|\.{3}/.test(data[k]));
  if(noK){ const r = L.find(r => n(r[noK]) === n(data[noK]) && (!data.date || !r.date || r.date === data.date)); if(r) return r; }
  const main = (d.fields || []).filter(f => (f.list || f.req) && !['file', 'items', 'checklist'].includes(f.t)).map(f => f.k);
  if(main.length >= 2){ const sig = o => main.map(k => n(o[k])).join('|'); const s0 = sig(data); if(s0.replace(/\|/g, '').length > 6){ const r = L.find(r => sig(r) === s0); if(r) return r; } }
  return null;
};
A.regEdit = (col, rec, fixed, preset) => {
  const d = A.DEFS[col]; rec = rec || {...(preset || {}), ...(fixed || {})};
  const isNew = !rec.id;
  const grouped = d.fields.filter(f => !f.hide);
  const m = A.modal({title:(isNew ? 'Thêm: ' : 'Sửa: ') + d.one, wide:grouped.some(f => f.t === 'items' || f.t === 'checklist'), body:`<div class="form">${grouped.map(f => `${f.sec ? `<h3 class="w3 fsec">${esc(f.sec)}</h3>` : ''}<label class="fl ${['area','checklist','file','items'].includes(f.t) ? 'w3' : f.w === 2 ? 'w2' : ''}"><span>${esc(f.l)}${f.req ? ' *' : ''}</span>${inputFor(f, rec[f.k], fixed)}${f.hint ? `<small>${esc(f.hint)}</small>` : ''}</label>`).join('')}</div>`,
    foot:`${isNew ? '' : '<button class="btn danger" data-del>Xóa</button><span style="flex:1"></span>'}<button class="btn" data-x>Hủy</button><button class="btn pri" data-ok>Lưu</button>`});
  const files = {};
  grouped.filter(f => f.t === 'file').forEach(f => { files[f.k] = (rec[f.k] || []).slice(); });
  m.el.addEventListener('click', e => {
    const rf = e.target.closest('[data-rmf]'); if(rf){ const box = rf.closest('[data-files]'), i = +rf.closest('.fi').dataset.i; files[box.dataset.files][i] = null; rf.closest('.fi').remove(); }
    const ai = e.target.closest('[data-addi]'); if(ai){ const box = ai.closest('[data-items]'); const f = d.fields.find(x => x.k === box.dataset.items); $('tbody', box).insertAdjacentHTML('beforeend', itemRow(f, f.newItem ? f.newItem() : {})); }
    const ri = e.target.closest('[data-rmi]'); if(ri) ri.closest('tr').remove();
  });
  const del = $('[data-del]', m.el);
  if(del) del.onclick = async () => { if(await A.confirm(`Xóa “${d.label ? d.label(rec) : d.one}”?`, 'Xóa')){ try{ await A.del(col, rec.id); m.close(); A.toast('Đã xóa'); A.refresh(); }catch(e){} } };
  $('[data-ok]', m.el).onclick = async () => {
    const out = {};
    for(const f of grouped){
      if(fixed && fixed[f.k] !== undefined){ out[f.k] = fixed[f.k]; continue; }
      if(f.t === 'checklist'){ out[f.k] = A.$$(`[data-cl="${f.k}"] input:checked`, m.el).map(i => i.value); continue; }
      if(f.t === 'items'){ out[f.k] = A.$$(`[data-items="${f.k}"] tbody tr`, m.el).map(tr => { const o = {}; A.$$('[data-k]', tr).forEach(i => { o[i.dataset.k] = i.type === 'checkbox' ? i.checked : i.value.trim(); }); return o; }).filter(o => Object.values(o).some(v => v)); continue; }
      if(f.t === 'file'){
        const box = $(`[data-files="${f.k}"]`, m.el);
        const keep = files[f.k].filter(Boolean);
        const link = $('[data-link]', box).value.trim(); if(link) keep.push({name:link.split('/').pop().slice(0, 60) || 'Liên kết', url:link});
        const up = await A.uploadFiles([...$('[data-up]', box).files], d.title);
        out[f.k] = keep.concat(up); continue;
      }
      const i = $(`[name="${f.k}"]`, m.el); if(!i) continue;
      out[f.k] = i.type === 'checkbox' ? i.checked : i.value.trim();
      if((f.t === 'money' || f.t === 'num') && out[f.k] !== '') { const n = parseFloat(String(out[f.k]).replace(/\s/g, '').replace(/[.,](?=\d{3}(\D|$))/g, '').replace(',', '.')); out[f.k] = isFinite(n) ? n : out[f.k]; }
    }
    const miss = grouped.find(f => f.req && !out[f.k]); if(miss) return A.toast(`Chưa nhập: ${miss.l}`);
    if(d.beforeSave) d.beforeSave(out, rec);
    let tid = rec.id || null, data = {...A.strip(rec), ...out};
    if(!tid){ const dup = A.findDup(col, data, d); if(dup){ tid = dup.id; const ff = grouped.filter(f => f.t === 'file').map(f => f.k); data = {...A.strip(dup), ...Object.fromEntries(Object.entries(data).filter(([k, v]) => v !== '' && v !== null && v !== undefined && !ff.includes(k)))}; ff.forEach(k => { const L = (dup[k] || []).slice(); (out[k] || []).forEach(x => { if(!L.some(y => (x.url && y.url === x.url) || (x.hash && y.hash === x.hash))) L.push(x); }); data[k] = L; }); A.toast('Trùng nội dung với một dòng đã có – đã gộp vào dòng đó, không thêm dòng mới', 4500); } }
    try{ await A.save(col, tid, data); m.close(); if(!(tid && !rec.id)) A.toast('Đã lưu'); A.refresh(); }catch(e){}
  };
  return m;
};

/* ---------- gieo dữ liệu mẫu một lần (khi bảng còn trống) ---------- */
let seeding = false;
async function seedDefs(){
  if(seeding || A.dbState !== 'ok' || !A.db || A.canWrite === false) return;
  const todo = Object.values(A.DEFS).filter(d => d.seed && !A.cfg['seed_' + d.col] && !A.list(d.col).length);
  if(!todo.length) return;
  seeding = true;
  try{
    for(const d of todo){
      const rows = typeof d.seed === 'function' ? d.seed() : d.seed; if(!rows || !rows.length) continue;
      const now = new Date().toISOString();
      const ops = rows.map((r, i) => ({path:`${d.col}/${r.id || 'seed-' + (i + 1)}`, data:{...r, id:undefined, createdAt:now, updatedAt:now, by:null}}));
      ops.forEach(o => delete o.data.id);
      if(A.db.setMany) await A.db.setMany(ops); else for(const o of ops) await A.db.doc(o.path).set(o.data);
      await A.setCfg({['seed_' + d.col]:A.today()});
    }
  }catch(e){ console.warn('seed', e); }
  seeding = false;
}
A.onChange(() => { seedDefs(); });

/* ---------- cảnh báo từ các bảng mới ---------- */
A.extAlerts = win => {
  const out = [], today = A.today();
  Object.values(A.DEFS).forEach(d => {
    if(!d.alerts) return;
    A.list(d.col).forEach(r => A.recAlerts(d, r).forEach(a => {
      if(!a.due) return;
      const n = A.diff(today, a.due); if(n > (a.win ?? win)) return;
      out.push({lvl:n < 0 ? 'over' : 'soon', title:a.title, due:a.due, view:a.view || d.route, ref:a.ref || '', sub:d.short || d.title, pages:a.pages || d.pages || [A.normView(a.view || d.route).split('/')[0]]});
    }));
  });
  if(A.extAlerts2) A.extAlerts2(win).forEach(a => out.push(a));
  (A.EXTRA_ALERTS || []).forEach(fn => { try{ fn(win).forEach(a => out.push(a)); }catch(e){ console.warn(e); } });
  return out;
};

/* ---------- thông báo hằng ngày ---------- */
const bucket = a => { const n = A.diff(A.today(), a.due); return n < 0 ? 'over' : n === 0 ? 'today' : n <= 7 ? 'week' : 'later'; };
A.pageAlerts = page => (A.lastAlerts || A.alerts()).filter(a => a.due && A.pagesOf(a).includes(page));
const secLabel = (a, page) => {
  const v = A.normView(a.view).split('/'); const p = PAGES[v[0]]; if(!p) return a.sub || '';
  const s = p.secs.find(x => x.k === v[1]); return (page && v[0] !== page ? p.short + ' · ' : '') + (s ? s.l : (a.sub || ''));
};
const alertLi = (a, page) => `<li class="${bucket(a) === 'over' ? 'over' : bucket(a) === 'week' || bucket(a) === 'today' ? 'soon' : ''}"><div class="d">${A.fmt(a.due)}<small>${esc(A.rel(a.due))}</small></div><div class="t">${esc(a.title)}<small>${esc(secLabel(a, page))}${a.ref ? ' · ' + esc(a.ref) : ''}</small></div><button class="btn sm" data-go="${esc(A.normView(a.view))}">Mở</button></li>`;
A.CUSTOM.notices = (el, {page}) => {
  const P = PAGES[page];
  el.innerHTML = `<div class="vhead"><div><h2>Thông báo hằng ngày – ${esc(P.short)}</h2></div><span class="sp"></span>
    <div class="btns"><button class="btn" data-rep="1">Báo cáo ngày</button><button class="btn" data-rep="7">Báo cáo tuần</button><button class="btn" data-rep="30">Báo cáo tháng</button></div></div>
    <div class="grid"><section class="panel c12"><div class="kpis" data-k></div></section>
    <section class="panel c7"><header><h2>Đã trễ hạn</h2></header><ul class="ledger" data-b="over"></ul></section>
    <section class="panel c5"><header><h2>Hôm nay</h2></header><ul class="ledger" data-b="today"></ul><header><h2>7 ngày tới</h2></header><ul class="ledger" data-b="week"></ul>
      <details><summary>Sắp tới (8–${A.cfg.window || 14} ngày)</summary><ul class="ledger" data-b="later"></ul></details></section>
    <div class="c12" data-todo></div></div>`;
  el.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if(g) A.go(g.dataset.go); const r = e.target.closest('[data-rep]'); if(r) A.report(page, +r.dataset.rep); });
  const todoBox = $('[data-todo]', el);
  const offTodo = A.reg(todoBox, 'dailytodo', {fixed:{page}});
  const paint = () => {
    const L = A.pageAlerts(page);
    const B = {over:[], today:[], week:[], later:[]}; L.forEach(a => B[bucket(a)].push(a));
    Object.values(B).forEach(x => x.sort((a, b) => a.due.localeCompare(b.due)));
    $('[data-k]', el).innerHTML = `<div class="kpi red"><span class="v">${B.over.length}</span><span class="l">Đã trễ hạn</span></div><div class="kpi och"><span class="v">${B.today.length}</span><span class="l">Đến hạn hôm nay</span></div><div class="kpi"><span class="v">${B.week.length}</span><span class="l">Đến hạn trong 7 ngày</span></div>${(A.KPI[page] || (() => ''))()}`;
    Object.entries(B).forEach(([k, arr]) => { const ul = $(`[data-b="${k}"]`, el); ul.innerHTML = arr.map(a => alertLi(a, page)).join('') || `<li><div></div><div class="mut">Không có.</div><div></div></li>`; });
  };
  paint();
  const off = A.onChange(() => { if(A.idle()) paint(); });
  return () => { off(); offTodo && offTodo(); };
};
A.KPI = {};

/* ---------- báo cáo ngày / tuần / tháng ---------- */
A.REPORTS = {};
A.report = async (page, days) => {
  const P = PAGES[page], label = days === 1 ? 'ngày' : days === 7 ? 'tuần' : 'tháng';
  const today = A.today(), until = A.addDays(today, days);
  const L = A.pageAlerts(page);
  const secs = [];
  const over = L.filter(a => a.due < today), soon = L.filter(a => a.due >= today && a.due <= until);
  secs.push({h:`Việc đã trễ hạn (${over.length})`, cols:['Hạn', 'Việc', 'Mục', 'Căn cứ'], rows:over.map(a => [A.fmt(a.due), a.title, secLabel(a), a.ref || ''])});
  secs.push({h:`Việc đến hạn trong ${days === 1 ? 'hôm nay' : days + ' ngày tới'} (${soon.length})`, cols:['Hạn', 'Việc', 'Mục', 'Căn cứ'], rows:soon.map(a => [A.fmt(a.due), a.title, secLabel(a), a.ref || ''])});
  (A.REPORTS[page] ? A.REPORTS[page](days) : []).forEach(s => secs.push(s));
  const title = `Báo cáo ${label} – ${P.short} – ${A.fmt(today)}`;
  const html = `<div class="rep">${secs.map(s => `<h3>${esc(s.h)}</h3>${s.text ? `<p>${esc(s.text)}</p>` : ''}${s.rows ? (s.rows.length ? `<div class="tbox"><table class="stack"><thead><tr>${s.cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${s.rows.map(r => `<tr>${r.map((c, i) => `<td data-l="${esc(s.cols[i])}">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<p class="mut">Không có.</p>') : ''}`).join('')}</div>`;
  const m = A.modal({title, wide:true, body:html, foot:`<button class="btn" data-copy>Sao chép</button><button class="btn" data-print>In / lưu PDF</button><button class="btn" data-xls>Tải Excel</button><button class="btn pri" data-x>Đóng</button>`});
  $('[data-copy]', m.el).onclick = async () => {
    const txt = [title].concat(secs.map(s => `\n${s.h}\n` + (s.text || '') + (s.rows || []).map(r => '- ' + r.filter(Boolean).join(' | ')).join('\n'))).join('\n');
    try{ await navigator.clipboard.writeText(txt); A.toast('Đã sao chép báo cáo'); }catch(e){ A.toast('Trình duyệt không cho sao chép'); }
  };
  $('[data-print]', m.el).onclick = () => { const w = window.open('', '_blank'); if(!w) return A.toast('Trình duyệt chặn cửa sổ in'); w.document.write(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{font:13px/1.45 Arial,sans-serif;margin:24px}table{border-collapse:collapse;width:100%;margin:6px 0 14px}td,th{border:1px solid #bbb;padding:4px 6px;text-align:left;vertical-align:top}th{background:#eef}h1{font-size:18px}h3{font-size:14px;margin:14px 0 4px}</style></head><body><h1>${esc(title)}</h1>${html}</body></html>`); w.document.close(); w.focus(); w.print(); };
  $('[data-xls]', m.el).onclick = async () => {
    try{ await A.script(A.xlsxSrc()); }catch(e){ return A.toast('Không tải được thư viện Excel'); }
    const wb = XLSX.utils.book_new();
    secs.filter(s => s.rows).forEach((s, i) => { const ws = XLSX.utils.aoa_to_sheet([s.cols].concat(s.rows)); XLSX.utils.book_append_sheet(wb, ws, (`${i + 1}. ` + s.h.replace(/\(.*\)/, '')).replace(/[\\/?*[\]:]/g, '').slice(0, 30)); });
    XLSX.writeFile(wb, `${title.replace(/[\\/:*?"<>|]/g, '-')}.xlsx`);
  };
};

/* ---------- tóm tắt trên trang Tổng quan ---------- */
A.SUMMARY = {};
A.homeSummary = box => {
  if(!box) return;
  const today = A.today();
  box.innerHTML = `<div class="hsum">${['evn','pc','ntp'].map(pk => {
    const L = A.pageAlerts(pk), o = L.filter(a => a.due < today).length, t = L.filter(a => a.due === today).length, w = L.filter(a => a.due > today && a.due <= A.addDays(today, 7)).length;
    const extra = A.SUMMARY[pk] ? A.SUMMARY[pk]() : [];
    return `<a class="hcard" href="#${pk}/thong-bao"><div class="row"><span class="pbadge ${pk}">${PAGES[pk].short}</span><b>${esc(PAGES[pk].name)}</b></div>
      <div class="hnums"><span class="${o ? 'red' : ''}"><b>${o}</b> trễ hạn</span><span class="${t ? 'och' : ''}"><b>${t}</b> hôm nay</span><span><b>${w}</b> trong 7 ngày</span></div>
      ${extra.length ? `<ul>${extra.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}</a>`;
  }).join('')}</div>`;
};
}
