{
const A = App, esc = A.esc;
const LANES = [
  ['Ký / CD / mặt bằng', c => [1,2,3,4].includes(c)],
  ['Thiết kế & duyệt', c => (c >= 5 && c < 7) || c === 47 || c === 48],
  ['Giao thiết bị', c => [7,8,11,12,13,14,17,18].includes(c)],
  ['Bắt đầu lắp đặt', c => [9,10,15,16,19,20].includes(c)],
  ['Đấu nối / CĐT cấp', c => (c >= 21 && c <= 25) || (c >= 36 && c <= 46) || (c >= 49 && c <= 52)],
  ['Chạy thử → COD', c => c >= 26 && c <= 35],
];
function msList(){
  return A.data.contract.milestones.filter(m => /^\d/.test(m.code)).map(m => ({code:parseFloat(m.code), label:m.code, name:m.name.replace(/\*+/g,'').trim(), date:m.end || m.start, rel:m.rel.replace(/\n/g,' ')})).filter(m => m.date);
}
function drawTimeline(fig){
  const s = fig.querySelector('svg');
  const draw = () => {
    const W = s.clientWidth, H = s.clientHeight; if(!W) return;
    const ms = msList(), lw = W < 520 ? 0 : 128, x0 = lw + 8, x1 = W - 10;
    const t0 = new Date(2026, 0, 1).getTime(), t1 = new Date(2030, 7, 1).getTime();
    const X = d => x0 + (A.parse(d).getTime() - t0) / (t1 - t0) * (x1 - x0);
    const lh = (H - 26) / LANES.length;
    let g = '';
    LANES.forEach((L, i) => { const y = 6 + i * lh; g += `<rect x="0" y="${y}" width="${W}" height="${lh}" fill="${i % 2 ? 'transparent' : 'var(--soft)'}"/>`; if(lw) g += `<text x="6" y="${y + lh / 2 + 4}">${esc(L[0])}</text>`; });
    for(let yr = 2026; yr <= 2030; yr++){ const x = X(`${yr}-01-01`); g += `<line x1="${x}" x2="${x}" y1="6" y2="${H - 20}" stroke="var(--line)"/><text x="${x + 3}" y="${H - 6}">${yr}</text>`; }
    const today = A.today(), xt = X(today);
    g += `<line x1="${xt}" x2="${xt}" y1="2" y2="${H - 20}" stroke="var(--red)" stroke-width="2"/><text x="${Math.min(xt + 4, W - 60)}" y="14" style="fill:var(--red);font-weight:700">Hôm nay</text>`;
    ms.forEach(m => {
      const li = LANES.findIndex(L => L[1](Math.floor(m.code))); if(li < 0) return;
      const x = X(m.date), y = 6 + li * lh + lh / 2, past = m.date < today;
      g += `<circle cx="${x}" cy="${y}" r="5" fill="${past ? 'var(--paper)' : 'var(--teal)'}" stroke="var(--teal)" stroke-width="2"><title>${esc(m.label + '. ' + m.name + ' – ' + A.fmt(m.date))}</title></circle>`;
    });
    s.innerHTML = g;
  };
  const ro = new ResizeObserver(draw); ro.observe(s); return ro;
}
const FACTS = [
  ['Giá HĐ (gồm thuế)', '639.835.870 USD + 8.341.164.983.194 VND', 'HĐ ký Đ2.1; PL8'],
  ['Phạt chậm', '0,055%/ngày/Tổ · 0,11%/ngày Công trình · trần 12%', 'PCC 8.8'],
  ['Trách nhiệm tối đa', '100% Giá HĐ', 'Dữ liệu HĐ 1.14'],
  ['BLHĐ / BLBH / BL giữ lại', '10% · 5% · 2,5%/tổ', 'PCC 4.2, 4.24; PL7'],
  ['Tạm ứng', '10% (không thuế NK, VAT) + GT 111,737 tr USD', 'PL7; PCC 14.2'],
  ['CĐT thanh toán', '42 ngày từ khi nhận đủ hồ sơ hợp lệ', 'PCC 14.7'],
  ['CĐT duyệt hồ sơ', '21 ngày; nộp lại hồ sơ sửa trong 21 ngày', 'PCC 5.10.2'],
  ['Giao thầu phụ', '≤ 60% (trừ NTP đặc biệt, vật tư mua trực tiếp)', 'PCC 4.4'],
  ['HSNL NTP thường', 'Trình chậm nhất 4 tháng trước khi bắt đầu việc', 'PCC 4.4'],
  ['Bảo hành (DLP)', '24 tháng / 730 ngày từ PAC', 'PCC 11.1'],
  ['Hoàn thành', 'Tổ 1: CD+34 tháng · Tổ 2: CD+36 tháng', 'PCC 8.2'],
  ['Tranh chấp', 'Thương lượng 30 ngày → VIAC Hà Nội, tiếng Anh', 'PCC 21'],
];
const LIMITS = [
  ['14 ngày', 'Notice sự kiện bất thường', 'GCC 18.2'], ['28 ngày', 'Notice khiếu nại tiền/EOT', 'GCC 20.2.1'],
  ['84 ngày', 'Hồ sơ khiếu nại chi tiết', 'GCC 20.2.4'], ['21 ngày', 'CĐT phản hồi / nhà thầu nộp lại hồ sơ', 'PCC 5.10.2'],
  ['42 ngày', 'CĐT thanh toán từ khi nhận hồ sơ', 'PCC 14.7'], ['28 / 14 ngày', 'Gia hạn bảo lãnh: quyết định / nộp bản sửa', 'PCC 4.2; PL7'],
  ['≥ 21 ngày', 'Notice tạm dừng do CĐT vi phạm', 'GCC 16.1'], ['30 ngày', 'Hòa giải trước khi kiện VIAC', 'PCC 21'],
];
A.register('tong-quan', {render(el){
  el.innerHTML = `<div class="vhead"><div><h1>Tổng quan</h1><p>Toàn bộ việc phải làm, thời hạn và cảnh báo của HĐ EPC Quảng Trạch II – tổng hợp tự động từ Phụ lục, ĐKHĐ và dữ liệu phòng đã nhập.</p></div><span class="sp"></span><span class="mut" id="dbst"></span></div>
  <div id="cfgwarn"></div><div id="hubsum"></div>
  <div class="grid">
    <section class="panel c12"><div id="kpis" class="kpis"></div></section>
    <section class="panel c7"><header><h2>Cảnh báo & việc cần làm</h2><span class="sp"></span><button class="btn sm" data-go="ke-hoach">Mở kế hoạch</button></header><ul class="ledger" id="todo"></ul></section>
    <section class="panel c5"><header><h2>Mốc hợp đồng – Phụ lục 3</h2><span class="sp"></span><span class="mut">52 mốc · ● sắp tới ○ đã qua</span></header><div class="fig" id="tl"><svg role="img" aria-label="Dòng thời gian các mốc PL3"></svg></div><ul class="ledger" id="next"></ul></section>
    <section class="panel c4"><header><h2>Con số phải nhớ</h2></header><table><tbody>${FACTS.map(f => `<tr><td style="width:38%"><b>${esc(f[0])}</b></td><td>${esc(f[1])}<br><small>${esc(f[2])}</small></td></tr>`).join('')}</tbody></table></section>
    <section class="panel c4"><header><h2>Khi có vấn đề – đọc theo thứ tự</h2></header>
      <div class="ladder"><div class="l1"><b>1 · Phụ lục</b>Thỏa thuận HĐ + PL 1–14</div><div class="l2"><b>2 · Thương thảo</b>13 biên bản · 361 mục đã nạp</div><div class="l3"><b>3 · ĐKHĐ</b>Dữ liệu HĐ → PCC → GCC</div><div class="l4"><b>4 · HSMT / HSDT</b>và các làm rõ</div></div>
      <p class="note">PCC 1.5 & HĐ ký Điều 1.2. Biên bản thương thảo thắng PCC; Phụ lục thắng biên bản. Vấn đề không thương thảo: áp HSMT/HSDT – bên nào có lợi cho CĐT (biên bản hoàn thiện HĐ 31/01/2026).</p>
      <h3>Thời hạn sống còn</h3><table><tbody>${LIMITS.map(l => `<tr><td class="num" style="width:90px"><b>${esc(l[0])}</b></td><td>${esc(l[1])}<br><small>${esc(l[2])}</small></td></tr>`).join('')}</tbody></table></section>
    <section class="panel c4"><header><h2>Tiến độ việc theo nhóm</h2></header><div id="prog" class="stack2"></div><h3>Cập nhật gần đây</h3><ul class="ledger" id="recent"></ul></section>
  </div>`;
  el.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if(g) A.go(g.dataset.go); });
  const ro = drawTimeline(A.$('#tl', el));
  const paint = () => {
    const st = {ok:'', loading:'Đang kết nối kho dữ liệu…', slow:'Kho dữ liệu chưa phản hồi – số liệu có thể chưa đầy đủ', off:'Chưa kết nối kho dữ liệu chung – chỉ xem dữ liệu hợp đồng, chưa lưu được dữ liệu nhập'}[A.dbState];
    A.$('#dbst', el).textContent = st || '';
    const B = A.base();
    A.$('#cfgwarn', el).innerHTML = (!B.ED || !B.KOM) && A.dbState === 'ok' ? `<div class="alert soon" style="margin-bottom:12px"><div><b>Chưa nhập ${!B.ED ? 'ngày hiệu lực (ED)' : ''}${!B.ED && !B.KOM ? ' và ' : ''}${!B.KOM ? 'ngày KOM' : ''}.</b> Các hồ sơ tính theo ED/KOM (QAP, Codes & Standards, Working Plan, kế hoạch thanh toán…) chưa có hạn.</div><button class="btn sm x" id="setcfg">Nhập ngay</button></div>` : '';
    const sc = A.$('#setcfg', el); if(sc) sc.onclick = () => A.$('#gear').click();
    if(A.homeSummary) A.homeSummary(A.$('#hubsum', el));
    const AL = A.alerts(); const over = AL.filter(a => a.lvl === 'over'), soon = AL.filter(a => a.lvl === 'soon');
    const hs = A.list('hsnl').map(h => A.hsnlState(h)); const wait = hs.filter(s => s.k === 'wait').length, waitOver = hs.filter(s => s.k === 'wait' && s.due < A.today()).length;
    const secs = AL.filter(a => a.sub === 'Bảo lãnh').length;
    const toCD = A.diff(A.today(), B.CD);
    const nextMs = msList().filter(m => m.date >= A.today()).sort((a, b) => a.date.localeCompare(b.date));
    A.$('#kpis', el).innerHTML = [
      ['red', over.length, 'mục quá hạn'], ['och', soon.length, `sắp đến hạn (≤${A.cfg.window || 14} ngày)`],
      [waitOver ? 'red' : 'teal', `${wait}${waitOver ? ' / ' + waitOver : ''}`, waitOver ? 'HSNL chờ CĐT / quá 21 ngày' : 'HSNL đang chờ CĐT'],
      [secs ? 'och' : 'teal', secs, 'bảo lãnh cần xử lý'], ['teal', toCD, 'ngày đến khởi công (CD 30/04/2027)'],
      ['', nextMs[0] ? A.fmt(nextMs[0].date) : '—', nextMs[0] ? 'Mốc tới: ' + nextMs[0].name : '']
    ].map((k, i) => `<div class="kpi ${k[0]} ${i === 5 ? 'wide' : ''}"><span class="v">${esc(k[1])}</span><span class="l">${esc(k[2])}</span></div>`).join('');
    A.$('#todo', el).innerHTML = AL.slice(0, 14).map(a => `<li class="${a.lvl}"><span class="d">${A.fmt(a.due)}<small>${esc(A.rel(a.due))}</small></span><span class="t">${esc(a.title)}<small>${esc([a.sub, a.ref].filter(Boolean).join(' · '))}</small></span><button class="btn sm" data-go="${a.view}">Xem</button></li>`).join('') || '<li><span></span><span class="empty">Không có mục quá hạn/sắp đến hạn.</span></li>';
    A.$('#next', el).innerHTML = nextMs.slice(0, 5).map(m => `<li class="${A.status(m.date, false, 30)}"><span class="d">${A.fmt(m.date)}<small>${esc(A.rel(m.date))}</small></span><span class="t">${esc(m.label + '. ' + m.name)}<small>${esc(m.rel)}</small></span><span class="tag">PL3</span></li>`).join('');
    const T = A.tasks(); const cats = {};
    T.forEach(t => { if(t.recur || t.event && !t.due) return; const c = cats[t.cat] || (cats[t.cat] = {n:0, d:0, o:0}); c.n++; if(t.done) c.d++; else if(t.due && t.due < A.today()) c.o++; });
    A.$('#prog', el).innerHTML = Object.entries(cats).sort((a, b) => b[1].o - a[1].o || b[1].n - a[1].n).slice(0, 9).map(([k, v]) => `<div><div class="row" style="justify-content:space-between"><span>${esc(k)}</span><small>${v.d}/${v.n} xong${v.o ? ` · <b style="color:var(--red)">${v.o} quá hạn</b>` : ''}</small></div><div class="bar"><i style="width:${Math.round(v.d / v.n * 100)}%"></i></div></div>`).join('');
    const rec = []; ['hsnl','contracts','claims','docs','decisions','tasks'].forEach(c => A.list(c).forEach(x => x.updatedAt && rec.push({c, x})));
    rec.sort((a, b) => b.x.updatedAt.localeCompare(a.x.updatedAt));
    const L = {hsnl:'HSNL', contracts:'Hợp đồng', claims:'Claim/EOT', docs:'Tài liệu', decisions:'Thương thảo', tasks:'Việc'};
    const V = {hsnl:'hsnl', contracts:'hop-dong', claims:'ke-hoach', docs:'tai-lieu', decisions:'thuong-thao', tasks:'ke-hoach'};
    A.$('#recent', el).innerHTML = rec.slice(0, 6).map(r => `<li><span class="d">${A.fmt(r.x.updatedAt.slice(0, 10))}</span><span class="t">${esc(r.x.ntp || r.x.no || r.x.name || r.x.title || r.x.topic || '')}<small>${L[r.c]}</small></span><button class="btn sm" data-go="${V[r.c]}">Mở</button></li>`).join('') || '<li><span></span><span class="mut">Chưa có dữ liệu nhập.</span></li>';
  };
  paint();
  const off = A.onChange(paint);
  return () => { off(); ro.disconnect(); };
}});
}
