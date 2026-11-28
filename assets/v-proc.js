{
const A = App, esc = A.esc;
let sel = A.ls.get('proc.sel', 'gt1');
A.register('mua-sam', {async render(el){
  const P = A.data.plan, C = A.data.contract;
  el.innerHTML = `<div class="vhead"><div><h1>Mua sắm vật tư – thiết bị</h1><p>Gói thiết bị lấy từ PL5A/PL8, ngày giao từ PL3; các bước mua sắm được tính ngược theo PCC 4.4, 5.9.2, 7.4, 7.9 và PL9. Ngày sản xuất/vận chuyển là giả định – bấm “Sửa giả định” để chỉnh theo tiến độ thật.</p></div></div>
  <div class="grid"><section class="panel c7"><header><h2>Gói thiết bị & mốc giao</h2><span class="sp"></span><span class="mut">Chọn một dòng để xem lịch mua sắm</span></header><div class="tbox" style="max-height:440px"><table class="stack" id="pk"></table></div></section>
  <section class="panel c5" id="steps"></section>
  <section class="panel c6"><header><h2>Điều kiện kỹ thuật phòng HĐ phải nắm</h2></header><table><tbody>${P.techCond.map(t => `<tr><td style="width:34%"><b>${esc(t[0])}</b><br><small>${esc(t[2])}</small></td><td>${esc(t[1])}</td></tr>`).join('')}</tbody></table></section>
  <section class="panel c6"><header><h2>Báo / nộp cho Chủ đầu tư như thế nào</h2></header><table><tbody>${P.report.map(t => `<tr><td style="width:30%"><b>${esc(t[0])}</b><br><small>${esc(t[2])}</small></td><td>${esc(t[1])}</td></tr>`).join('')}</tbody></table>
  <h3>Chứng từ để được thanh toán hàng hóa</h3><table class="stack"><thead><tr><th>Loại</th><th>Giá trị</th><th>Chứng từ</th></tr></thead><tbody>${C.payments.filter(p => /Tạm thanh toán/.test(p.grp)).map(p => `<tr><td data-l="Loại"><b>${esc(p.op)}</b><br><small>${esc(p.src)}</small></td><td data-l="Giá trị"><small>${esc(p.val)}</small></td><td data-l="Chứng từ"><small>${esc(p.docs)}</small></td></tr>`).join('')}</tbody></table></section>
  <section class="panel c12"><header><h2>Hạng mục theo Biểu giá (PL8) – tổng liên danh</h2><span class="sp"></span><span class="mut">Chi tiết từng hạng mục: trang Phụ lục → PL8</span></header><div class="scroll"><table><thead><tr><th>Mã</th><th>Hạng mục</th><th>Biểu</th><th class="num">USD</th><th class="num">VND</th></tr></thead><tbody>${C.price.filter(r => /^\d+$/.test(r.code)).map(r => `<tr><td>${esc(r.code)}</td><td>${esc(r.name)}</td><td>${esc(r.ps)}</td><td class="num">${A.num(r.jvU)}</td><td class="num">${A.num(r.jvV)}</td></tr>`).join('')}</tbody></table></div></section></div>`;
  const pk = A.$('#pk', el), stepsBox = A.$('#steps', el);
  const paint = () => {
    const S = A.pkgSchedule(), today = A.today();
    pk.innerHTML = `<thead><tr><th>Gói</th><th>Nhà cung cấp (PL5A)</th><th>Cần tại công trường</th><th>Bước kế tiếp</th></tr></thead><tbody>${P.packages.map(p => {
      const st = A.byId('pkgstate', p.id) || {}; const mine = S.filter(s => s.pkgId === p.id && !s.done).sort((a, b) => a.due.localeCompare(b.due)); const nx = mine[0]; const ov = mine.filter(s => s.due < today).length;
      return `<tr data-p="${p.id}" style="cursor:pointer" class="${p.id === sel ? 'soon' : ''}"><td data-l="Gói"><b>${esc(p.name)}</b><br><small>${esc(p.ps)} · ${esc(p.ref)}</small></td><td data-l="NCC"><small>${esc(p.vendor)}</small> ${p.special ? '<span class="tag teal">NTP đặc biệt</span>' : ''}</td><td class="dt" data-l="Cần tại CT">${A.fmt(st.site || p.site)}${p.fob ? `<br><small>FOB ${A.fmt(p.fob)}</small>` : ''}</td><td data-l="Bước kế">${nx ? `<span class="tag ${nx.due < today ? 'red' : A.status(nx.due, false, 30) === 'soon' ? 'och' : ''}">${A.fmt(nx.due)}</span> <small>${esc(nx.t)}</small>` : '<span class="tag ok">Hoàn tất</span>'}${ov ? `<br><small style="color:var(--red)">${ov} bước quá hạn</small>` : ''}</td></tr>`; }).join('')}</tbody>`;
    pk.querySelectorAll('[data-p]').forEach(r => r.onclick = () => { sel = r.dataset.p; A.ls.set('proc.sel', sel); paint(); });
    const p = P.packages.find(x => x.id === sel) || P.packages[0]; const st = A.byId('pkgstate', p.id) || {};
    const mine = S.filter(s => s.pkgId === p.id).sort((a, b) => a.due.localeCompare(b.due));
    stepsBox.innerHTML = `<header><h2>${esc(p.name)}</h2><span class="sp"></span><button class="btn sm" id="edp">Sửa giả định</button></header>
    ${p.note ? `<p class="note">${esc(p.note)}</p>` : ''}
    <div class="row mut"><span>${p.kind === 'cons' ? 'Thi công tại công trường' : 'Sản xuất: ' + esc(st.mfgMonths ?? p.mfg ?? 10) + ' tháng'}</span>·<span>Vận chuyển: ${esc(st.transit ?? (p.fob ? 2 : 1.5))} tháng</span>·<span>Bắt đầu lắp/thi công: ${A.fmt(st.work || p.install || st.site || p.site)}</span></div>
    <ul class="ledger">${mine.map(s => { const stt = A.status(s.due, s.done, 30); return `<li class="${stt}"><span class="d">${A.fmt(s.due)}<small>${s.done ? 'xong' : esc(A.rel(s.due))}</small></span><span class="t">${esc(s.t)}<small>${esc(s.ref)} · ${esc(s.how)}</small></span><input type="checkbox" data-k="${s.k}" ${s.done ? 'checked' : ''} aria-label="Xong"></li>`; }).join('')}</ul>`;
    stepsBox.querySelectorAll('[data-k]').forEach(c => c.onchange = async () => { const cur = A.byId('pkgstate', p.id) || {}; const done = {...(cur.done || {}), [c.dataset.k]:c.checked}; try{ await A.save('pkgstate', p.id, {...A.strip(cur), done}); }catch(e){ c.checked = !c.checked; } });
    A.$('#edp', stepsBox).onclick = () => {
      const m = A.modal({title:'Giả định tiến độ – ' + p.name, body:`<div class="form">
        <label class="fl"><span>Ngày cần tại công trường</span><input class="f" type="date" name="site" value="${esc(st.site || p.site)}"></label>
        <label class="fl"><span>Ngày xếp hàng (ship)</span><input class="f" type="date" name="ship" value="${esc(st.ship || '')}"><small>Trống = ${p.fob ? 'ngày FOB PL3' : 'ngày cần − vận chuyển'}</small></label>
        <label class="fl"><span>Bắt đầu chế tạo</span><input class="f" type="date" name="mfgStart" value="${esc(st.mfgStart || '')}"><small>Trống = ship − thời gian sản xuất</small></label>
        <label class="fl"><span>Thời gian sản xuất (tháng)</span><input class="f" type="number" step="0.5" name="mfgMonths" value="${esc(st.mfgMonths ?? p.mfg ?? 10)}"></label>
        <label class="fl"><span>Thời gian vận chuyển (tháng)</span><input class="f" type="number" step="0.5" name="transit" value="${esc(st.transit ?? (p.fob ? 2 : 1.5))}"></label>
        <label class="fl"><span>Bắt đầu lắp đặt / thi công</span><input class="f" type="date" name="work" value="${esc(st.work || p.install || '')}"></label></div>`,
        foot:`<button class="btn" data-x>Hủy</button><button class="btn pri" data-ok>Lưu</button>`});
      A.$('[data-ok]', m.el).onclick = async () => { const f = A.formData(m.el); const o = {done:st.done || {}}; Object.entries(f).forEach(([k, v]) => { if(v !== '') o[k] = /Months|transit/.test(k) ? +v : v; }); try{ await A.save('pkgstate', p.id, o); m.close(); }catch(e){} };
    };
  };
  paint();
  return A.onChange(() => { if(A.idle()) paint(); });
}});
}
