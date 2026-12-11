{
const A = App, esc = A.esc;
const TABS = [['all','14 phụ lục'],['p5','PL5 Nhà thầu phụ'],['p6','PL6 Bảo hiểm'],['p7','PL7 Thanh toán'],['p8','PL8 Biểu giá'],['p9','PL9 Thuế'],['tech','PL2 · 10 · 11 · 12 Kỹ thuật']];
let tab = A.ls.get('appx.tab', 'all'), q5 = '', qt = '', tapp = 'PL2';
const SUM = [['Gas turbine plant','398.793.780','152.492.967.000'],['Heat recovery steam generator','116.681.848','458.372.623.500'],['Steam turbine plant','80.663.293','82.738.210.500'],['Plant mechanical','32.079.446','964.431.319.500'],['Plant electrical','70.749.806','1.365.914.236.500'],['Plant DCS & information system','9.087.507','161.775.157.500'],['Civil and architectural','—','3.085.172.873.428'],['Other services','13.688.618','371.824.520.935'],['Miscellaneous facilities','3.085.335','4.976.383.500'],['Mandatory spare parts & special tools','10.981.617','9.833.702.670'],['Owner-supplied items (ống CW) (*)','—','376.074.162.601'],['Import tax','—','260.904.924.861'],['TỔNG SỐ TIỀN BẢO HIỂM','735.811.250','7.294.511.082.495']];
function checklist(key){
  const L = A.data.plan.checks[key];
  return `<ul class="ledger">${L.map(([k, t, r]) => { const s = A.byId('checks', k) || {}; return `<li class="${s.done ? 'done' : ''}"><span class="d"><input type="checkbox" data-ck="${k}" ${s.done ? 'checked' : ''} aria-label="Xong"> ${s.done ? '<small>' + A.fmt(s.date) + '</small>' : ''}</span><span class="t">${esc(t)}<small>${esc(r)}</small></span><span></span></li>`; }).join('')}</ul>`;
}
function bindChecks(box){ box.querySelectorAll('[data-ck]').forEach(c => c.onchange = async () => { try{ await A.save('checks', c.dataset.ck, {done:c.checked, date:c.checked ? A.today() : null}); }catch(e){ c.checked = !c.checked; } }); }
async function fullText(code){
  const pl = await A.json('corpus-pl.json'); const ch = pl.filter(c => c.doc === code || (code === 'PL5' && /^PL5/.test(c.doc)));
  A.modal({title:`${code} – toàn văn trích từ hồ sơ`, wide:true, body:ch.length ? ch.map(c => `<h3 style="margin:10px 0 4px">${esc(c.title)}</h3><small>${esc(c.file)}</small><div class="src">${esc(c.text)}</div>`).join('') : '<div class="empty">Phụ lục này là bản scan/bảng tính – xem tóm tắt trong thẻ.</div>'});
}
async function paintTab(box){
  const P = A.data.plan, C = A.data.contract;
  if(tab === 'all'){
    box.innerHTML = `<div class="grid">${P.appx.map(a => `<section class="panel c4"><header><span class="tag p1">${a.code}</span><h2>${esc(a.name)}</h2></header><ul style="margin:0;padding-left:18px;font-size:13.5px">${a.key.map(k => `<li>${esc(k)}</li>`).join('')}</ul><div class="alert soon" style="font-size:13px"><div>${esc(a.watch)}</div></div><div class="row"><button class="btn sm" data-ft="${a.code}">Toàn văn</button>${['PL5','PL6','PL7','PL8','PL9'].includes(a.code) ? `<button class="btn sm" data-tab="p${a.code.slice(2)}">Theo dõi</button>` : ''}</div></section>`).join('')}</div>`;
    box.querySelectorAll('[data-ft]').forEach(b => b.onclick = () => fullText(b.dataset.ft));
    box.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => setTab(b.dataset.tab));
    return;
  }
  if(tab === 'p5'){
    const S = await A.json('subs.json'); const H = A.list('hsnl');
    const match = name => H.filter(h => h.ntp && name.toLowerCase().includes(h.ntp.toLowerCase().slice(0, 12))).map(h => h.ntp + ' (' + A.hsnlState(h).label + ')');
    const f = r => !q5 || JSON.stringify(r).toLowerCase().includes(q5);
    const a = S.a.filter(r => r.item && f(r)), b = S.b.filter(r => r.item && f(r));
    box.innerHTML = `<div class="grid"><section class="panel c4"><header><h2>Việc phải làm với PL5</h2></header>${checklist('pl5')}<p class="note">Ngoài PL5 hoặc thay thế: CĐT duyệt; thời gian duyệt không là căn cứ EOT; đổi xuất xứ/giá phải trình đề xuất điều chỉnh giá (PCC 4.4).</p></section>
    <section class="panel c8"><header><h2>PL5A – Danh sách nhà thầu phụ</h2><span class="sp"></span><input class="f" id="q5" placeholder="Tìm hạng mục, tên NTP…" style="width:240px" value="${esc(q5)}"></header>
    <div class="tbox" style="max-height:420px"><table class="stack"><thead><tr><th>Nhóm</th><th>#</th><th>Hạng mục</th><th>NTP / nhà sản xuất</th><th>Xuất xứ / ghi chú</th><th>HSNL đã ghi</th></tr></thead><tbody>${a.map(r => `<tr><td data-l="Nhóm"><small>${esc(r.grp)}</small></td><td data-l="#">${esc(r.no)}</td><td data-l="Hạng mục">${esc(r.item)}</td><td data-l="NTP">${esc(r.name)}</td><td data-l="Xuất xứ"><small>${esc(r.origin)}</small></td><td data-l="HSNL"><small>${esc(match(r.name).join('; '))}</small></td></tr>`).join('')}</tbody></table></div>
    <h3>PL5B – Nhà sản xuất & xuất xứ (${b.length} dòng${q5 ? ' khớp' : ''})</h3><div class="tbox" style="max-height:380px"><table class="stack"><thead><tr><th>Nhóm</th><th>#</th><th>Thiết bị</th><th>Nhà sản xuất</th><th>Xuất xứ</th></tr></thead><tbody>${b.slice(0, 400).map(r => `<tr><td data-l="Nhóm"><small>${esc(r.grp)}</small></td><td data-l="#">${esc(r.no)}</td><td data-l="Thiết bị">${esc(r.item)}</td><td data-l="NSX">${esc(r.name)}</td><td data-l="Xuất xứ">${esc(r.origin)}</td></tr>`).join('')}</tbody></table></div>${b.length > 400 ? '<p class="note">Hiển thị 400 dòng đầu – dùng ô tìm để lọc.</p>' : ''}</section></div>`;
    const i = A.$('#q5', box); i.oninput = e => { q5 = e.target.value.toLowerCase(); clearTimeout(box._t); box._t = setTimeout(async () => { await paintTab(box); const j = A.$('#q5', box); j.focus(); j.setSelectionRange(j.value.length, j.value.length); }, 300); };
    bindChecks(box); return;
  }
  if(tab === 'p6'){
    box.innerHTML = `<div class="grid"><section class="panel c5"><header><h2>Theo dõi bảo hiểm</h2></header>${checklist('pl6')}</section>
    <section class="panel c7"><header><h2>CAR/EAR – số tiền bảo hiểm</h2><span class="sp"></span><span class="mut">Không gồm VAT, gồm thuế NK & CIT</span></header><table><thead><tr><th>Hạng mục</th><th class="num">USD</th><th class="num">VND</th></tr></thead><tbody>${SUM.map((r, i) => `<tr ${i === SUM.length - 1 ? 'style="font-weight:700"' : ''}><td>${esc(r[0])}</td><td class="num">${r[1]}</td><td class="num">${r[2]}</td></tr>`).join('')}</tbody></table>
    <div class="kv"><div>Người yêu cầu BH</div><div>Liên danh POWERCHINA–LILAMA</div><div>Thụ hưởng</div><div>EVN (EVNPMB2 đại diện)</div><div>Thời hạn</div><div>Từ ED đến tiếp nhận + 24 tháng bảo hành (MR004); điều chỉnh theo tiến độ</div><div>Mức khấu trừ thiên tai</div><div>GT, ST, HRSG, MBA chính: 500.000 USD/vụ</div><div>Chạy thử, LEG2</div><div>GT 3.000.000 · ST 600.000 · HRSG/MBA 500.000 USD</div><div>Cháy, nổ, trộm</div><div>GT 700.000 · khác 500.000 USD; còn lại 250.000 USD</div><div>Điều khoản</div><div>NĐ 67/2023/NĐ-CP + Munich Re (52 điều khoản bổ sung: MR001, MR004, LEG 2/96, thông báo tổn thất 30 ngày, hoàn trả nợ 50%…)</div><div>Phí</div><div>Tỷ lệ & tổng phí còn để trống – thanh toán theo PCC 14</div></div></section></div>`;
    bindChecks(box); return;
  }
  if(tab === 'p7'){
    box.innerHTML = `<section class="panel"><header><h2>PL7 – Điều kiện thanh toán, giữ lại và bảo lãnh</h2><span class="sp"></span><button class="btn sm pri" id="goct">Theo dõi trong Hợp đồng & thanh toán</button></header><div class="scroll"><table class="stack"><thead><tr><th>Nhóm</th><th>Nghiệp vụ</th><th>Giá trị / cơ sở</th><th>Mốc / hạn</th><th>Điều kiện / chứng từ</th><th>Nguồn</th></tr></thead><tbody>${C.payments.map(p => `<tr><td data-l="Nhóm"><span class="tag teal">${esc(p.grp)}</span></td><td data-l="Nghiệp vụ"><b>${esc(p.op)}</b></td><td data-l="Giá trị"><small>${esc(p.val)}</small></td><td data-l="Mốc"><small>${esc(p.due)}</small></td><td data-l="Chứng từ"><small>${esc(p.docs)}</small></td><td data-l="Nguồn"><small>${esc(p.src)}</small></td></tr>`).join('')}</tbody></table></div>
    <p class="note">Tỷ lệ chi phí ngoại/nội thay đổi so với biểu giá: nhà thầu phải tính và đàm phán điều chỉnh HĐ trước khi cung cấp; quy đổi theo tỷ giá bán Vietcombank ngày mở thầu; CĐT chỉ trả theo chứng từ thực chi, không vượt HĐ (PL7).</p></section>`;
    A.$('#goct', box).onclick = () => A.go('hop-dong'); return;
  }
  if(tab === 'p8'){
    box.innerHTML = `<section class="panel"><header><h2>PL8 – Biểu giá hợp đồng (bảng 0 Grand Total)</h2></header><div class="scroll"><table><thead><tr><th>Mã</th><th>Nội dung</th><th>Biểu</th><th class="num">PC · USD</th><th class="num">PC · VND</th><th class="num">LLM · USD</th><th class="num">LLM · VND</th><th class="num">Liên danh · USD</th><th class="num">Liên danh · VND</th></tr></thead><tbody>${C.price.map(r => `<tr ${/^[A-C]\.|^$/.test(r.code) || !r.code ? 'style="font-weight:650"' : ''}><td>${esc(r.code)}</td><td>${esc(r.name.length > 160 ? r.name.slice(0, 160) + '…' : r.name)}<br><small>${esc(r.src)}</small></td><td>${esc(r.ps)}</td>${['pcU','pcV','llmU','llmV','jvU','jvV'].map(k => `<td class="num">${/^[\d.]+$/.test(r[k]) ? A.num(r[k], 2) : esc(r[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="note">PC = POWERCHINA, LLM = LILAMA. Giá ký đã phản ánh thư giảm giá 21/11/2025 – không khấu trừ lần hai.</p></section>`; return;
  }
  if(tab === 'p9'){
    box.innerHTML = `<div class="grid"><section class="panel c6"><header><h2>Theo dõi thuế & phí</h2></header>${checklist('pl9')}</section><section class="panel c6"><header><h2>Quy định PL9 (theo PCC 14.16)</h2></header><ul style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:6px"><li>Vật tư xây dựng trong nước sản xuất được mà nhập khẩu: trình danh sách cho CĐT <b>trước 6 tháng</b>; nhà thầu chịu toàn bộ thuế NK phần này.</li><li>Nhà thầu tự làm thủ tục NK, khai hải quan theo mã số thuế của mình, nộp thuế/phí khâu NK.</li><li>CĐT trả thuế NK + VAT theo hóa đơn và chứng từ thực nộp, <b>không vượt</b> số thuế trong HĐ; thuế/phí khác đã gồm trong giá.</li><li>Thuế thực tế lớn hơn HĐ: nhà thầu tự chịu. Tiền phạt do kê khai/nộp/quyết toán sai: nhà thầu chịu và hoàn trả nếu CĐT bị truy thu.</li><li>NK theo danh mục miễn thuế của CĐT: phối hợp đối chiếu, quyết toán trong <b>10 ngày làm việc</b> sau khi nhập xong.</li></ul></section></div>`;
    bindChecks(box); return;
  }
  if(tab === 'tech'){
    const T = await A.json('tech.json');
    const rows = T.filter(r => r.app === tapp && (!qt || JSON.stringify(r).toLowerCase().includes(qt)));
    box.innerHTML = `<section class="panel"><header><div class="chips">${['PL2','PL10','PL11','PL12'].map(a => `<button class="chip ${a === tapp ? 'on' : ''}" data-a="${a}">${a}</button>`).join('')}</div><span class="sp"></span><input class="f" id="qt" placeholder="Tìm thông số…" style="width:240px" value="${esc(qt)}"></header>
    <div class="tbox" style="max-height:640px"><table><tbody>${rows.slice(0, 600).map(r => { const cells = [r.c1, r.c2, r.c3, r.c4, r.c5, r.c6].filter(x => x !== ''); return `<tr>${r.tbl === 'Đoạn văn' ? `<td colspan="6"><b>${esc(r.c1)}</b></td>` : cells.map((c, i) => `<td${i ? ' class="num" style="white-space:normal"' : ''}>${esc(c)}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div></section>`;
    box.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { tapp = b.dataset.a; paintTab(box); });
    A.$('#qt', box).oninput = e => { qt = e.target.value.toLowerCase(); clearTimeout(box._t); box._t = setTimeout(async () => { await paintTab(box); const j = A.$('#qt', box); j.focus(); j.setSelectionRange(j.value.length, j.value.length); }, 300); };
  }
}
let setTab;
A.register('phu-luc', {render(el){
  if(A.ctx && A.ctx.tab) tab = A.ctx.tab;
  el.innerHTML = `<div class="vhead"><div><h1>Phụ lục hợp đồng 1–14</h1><p>Phụ lục có thứ tự ưu tiên cao nhất (PCC 1.5). PL5, 6, 7, 8, 9 là các mục phòng HĐ theo dõi liên tục.</p></div></div><div class="tabs">${TABS.map(t => `<button class="tab ${tab === t[0] ? 'on' : ''}" data-t="${t[0]}">${t[1]}</button>`).join('')}</div><div id="tb"></div>`;
  const box = A.$('#tb', el);
  setTab = t => { tab = t; A.ls.set('appx.tab', t); el.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('on', x.dataset.t === t)); paintTab(box); };
  el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => setTab(b.dataset.t));
  paintTab(box);
  return A.onChange(() => { if(A.idle() && ['p5','p6','p9'].includes(tab)) paintTab(box); });
}});
}
