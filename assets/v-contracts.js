{
const A = App, esc = A.esc;
const SEC_TYPES = ['Bảo lãnh thực hiện HĐ (BLHĐ)', 'Bảo lãnh tạm ứng 10% (BLTU)', 'BLTU bổ sung GT đợt 1', 'BLTU bổ sung GT đợt 2', 'BLTU bổ sung GT đợt 3', 'Bảo lãnh bảo hành (BLBH)', 'Bảo lãnh tiền giữ lại – Tổ 1', 'Bảo lãnh tiền giữ lại – Tổ 2', 'Bảo lãnh khác'];
const PAY_ST = ['Chưa nộp', 'Đã nộp hồ sơ', 'Đã thanh toán'];
let sel = A.ls.get('ct.sel', null), q = '';
function tmplRows(){ return A.data.contract.payments.filter(p => !/Dự thầu/.test(p.grp)); }
const pctIn = v => v === undefined || v === null || v === '' ? '' : (typeof v === 'number' || /^0?\.\d+$/.test(String(v))) && +v <= 1 ? String(Math.round(+v * 1000) / 10).replace('.', ',') : String(v);
const pctOut = v => { const n = parseFloat(String(v || '').replace(',', '.')); return isFinite(n) ? n / 100 : (v ? v : ''); };
function editContract(c = {}, info){
  const files = (c.files || []).slice();
  const m = A.modal({title:c.id ? 'Sửa thông tin hợp đồng' : 'Thêm hợp đồng', wide:true, body:`<div class="form">
    <label class="fl"><span>Số hợp đồng</span><input class="f" name="no" value="${esc(c.no || '')}"></label>
    <label class="fl w2"><span>Tên / nội dung</span><input class="f" name="name" value="${esc(c.name || '')}"></label>
    <label class="fl"><span>Đối tác</span><input class="f" name="party" value="${esc(c.party || '')}"></label>
    <label class="fl"><span>Loại</span><select class="f" name="type">${['HĐ EPC chính (với CĐT)','HĐ / thỏa thuận với PC (liên danh)','HĐ thầu phụ','HĐ mua sắm thiết bị/vật tư','HĐ dịch vụ','Khác'].map(o => `<option ${c.type === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
    <label class="fl"><span>Bên mình ký</span><select class="f" name="signer">${['','Tổng công ty ký','Ban dự án ký (≤ 5 tỷ)','Ký theo ủy quyền riêng của TGĐ'].map(o => `<option value="${o}" ${(c.signer || (c.no ? A.signerOf(c) : '')) === o ? 'selected' : ''}>${o || '—'}</option>`).join('')}</select></label>
    <label class="fl"><span>Giá trị</span><input class="f" name="value" value="${esc(c.value || '')}" placeholder="VD: 1.695.120.750 VND chưa VAT; gồm VAT 1.830.730.410"></label>
    <label class="fl"><span>Ngày ký</span><input class="f" type="date" name="signDate" value="${esc(c.signDate || '')}"></label>
    <label class="fl"><span>Hạn thanh toán (ngày từ khi nhận đủ hồ sơ)</span><input class="f" type="number" name="payDays" value="${esc(c.payDays || 42)}"></label>
    <label class="fl"><span>Loại ngày</span><select class="f" name="dayType">${['Ngày lịch','Ngày làm việc','Ngày lịch (lùi nếu ngày nghỉ)'].map(o => `<option ${(c.dayType || 'Ngày lịch') === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
    <label class="fl"><span>Tạm ứng (%)</span><input class="f" name="advance" inputmode="decimal" value="${esc(pctIn(c.advance))}" placeholder="0 nếu không tạm ứng"></label>
    <label class="fl"><span>Thu hồi tạm ứng mỗi đợt (%)</span><input class="f" name="recover" inputmode="decimal" value="${esc(pctIn(c.recover))}"></label>
    <label class="fl"><span>Giữ lại (%)</span><input class="f" name="retention" inputmode="decimal" value="${esc(pctIn(c.retention))}"></label>
    <label class="fl"><span>Số tờ trình</span><input class="f" name="ttNo" value="${esc(c.ttNo || '')}"></label>
    <label class="fl"><span>Ngày tờ trình</span><input class="f" type="date" name="ttDate" value="${esc(c.ttDate || '')}"></label>
    <label class="fl w3"><span>Điều kiện thanh toán</span><textarea class="f" name="terms" rows="2">${esc(c.terms || '')}</textarea></label>
    <label class="fl w3"><span>Phạm vi / ghi chú (thời gian thực hiện, phạt, bảo hành…)</span><textarea class="f" name="scope">${esc(c.scope || '')}</textarea></label>
    <div class="fl w3"><span>File hợp đồng, phụ lục (mở để xem bản gốc)</span><div class="files" data-cf></div><input type="file" multiple data-cu accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png"></div>
    ${(c.securities || []).length && !c.id ? `<div class="fl w3"><span>Bảo lãnh đọc được từ file (sẽ lưu cùng hợp đồng)</span><small>${c.securities.map(x => esc(x.type + (x.amount ? ' – ' + x.amount : '') + (x.dueSubmit ? ' – hạn nộp ' + A.fmt(x.dueSubmit) : ''))).join('<br>')}</small></div>` : ''}</div>`,
    foot:`${c.id ? '<button class="btn danger" data-del>Xóa HĐ</button>' : ''}<span style="flex:1"></span><button class="btn" data-x>Hủy</button><button class="btn pri" data-ok>Lưu</button>`});
  const pf = () => { A.$('[data-cf]', m.el).innerHTML = files.map((x, i) => `<div class="row fi">${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">📄 ${esc(x.name)}</a>` : `📄 ${esc(x.name)} <small class="mut">(chưa lưu được lên Thư viện)</small>`}<button type="button" class="btn sm ghost" data-rm="${i}">✕</button></div>`).join('') || '<small class="mut">Chưa có file</small>'; };
  pf(); m.el.addEventListener('click', e => { const r = e.target.closest('[data-rm]'); if(r){ files.splice(+r.dataset.rm, 1); pf(); } });
  if(info) A.markFilled(m.el, info.found, info);
  A.$('[data-ok]', m.el).onclick = async () => { const f = A.formData(m.el); if(!f.no && !f.name) return A.toast('Nhập số hoặc tên HĐ');
    if(!c.id && f.no && !/…|\.{3}/.test(f.no)){ const dup = A.list('contracts').find(x => A.normText(x.no).replace(/\s+/g, '') === A.normText(f.no).replace(/\s+/g, '')); if(dup){ c = {...dup, ...Object.fromEntries(Object.entries(c).filter(([k, v]) => v !== '' && v !== undefined && k !== 'files'))}; files.splice(0, files.length, ...(dup.files || []).concat(files.filter(x => !(dup.files || []).some(y => (x.url && y.url === x.url) || (x.hash && y.hash === x.hash))))); A.toast('Đã có hợp đồng cùng số – gộp vào hợp đồng đó, không thêm mới', 4500); } } f.payDays = +f.payDays || 42; ['advance', 'retention'].forEach(k => f[k] = pctOut(f[k])); f.recover = f.recover === '' ? '' : String(pctOut(f.recover));
    const nf = [...(A.$('[data-cu]', m.el).files || [])]; if(nf.length){ try{ files.push(...await A.uploadFiles(nf, 'Hợp đồng/' + (f.no || f.name).replace(/[\\/:*?"<>|]/g, '-'))); }catch(e){} }
    try{ const id = await A.save('contracts', c.id || null, {...A.strip(c), ...f, files, payments:c.payments || [], securities:c.securities || []}); sel = id; A.ls.set('ct.sel', id); m.close(); A.toast('Đã lưu hợp đồng'); }catch(e){} };
  const d = A.$('[data-del]', m.el); if(d) d.onclick = async () => { if(await A.confirm('Xóa hợp đồng này và toàn bộ mốc thanh toán/bảo lãnh?')){ await A.del('contracts', c.id); sel = null; m.close(); } };
}
/* hợp đồng đọc từ file: thêm mới hoặc cập nhật hợp đồng có cùng số */
const kn = s => A.normText(s).replace(/\s+/g, '');
A.openContractFromFile = (r, files, base, fixedType) => {
  const f = {...r.f}; const notes = (r.notes || []).slice();
  const ex = base || (f.no && !/…|\.{3}/.test(f.no) ? A.list('contracts').find(c => kn(c.no) === kn(f.no)) : null);
  if(fixedType && !ex) f.type = fixedType;
  let c;
  if(ex){ c = {...ex}; const lab = {value:'Giá trị', signDate:'Ngày ký', payDays:'Hạn thanh toán', party:'Đối tác', name:'Tên'};
    Object.entries(f).forEach(([k, v]) => { if(k === 'securities' || k === 'payments' || v === '' || v === undefined) return; if(lab[k] && ex[k] && String(ex[k]) !== String(v)) notes.push(`${lab[k]} trên web: ${k === 'signDate' ? A.fmt(ex[k]) : ex[k]} → theo file: ${k === 'signDate' ? A.fmt(v) : v}`); c[k] = v; });
    if(f.securities && !(ex.securities || []).length) c.securities = f.securities; if(f.payments && !(ex.payments || []).length) c.payments = f.payments;
    notes.unshift('Đã có hợp đồng này trên web – thông tin trong file sẽ cập nhật vào hợp đồng.');
  } else c = f;
  c.files = (ex && ex.files || []).concat(files.filter(x => !(ex && (ex.files || []).some(y => y.name === x.name))));
  const side = A.contractSide(c);
  if(!/hop-dong/.test(location.hash)) A.go(side === 'epc' ? 'evn/thanh-toan/hop-dong' : side === 'pc' ? 'pc/lien-danh/hop-dong' : 'ntp/hop-dong/danh-sach');
  setTimeout(() => editContract(c, {found:Object.keys(f).filter(k => !['securities', 'payments', 'type'].includes(k) || r.f[k] !== undefined), notes}), 450);
};
function editPay(c, i){
  const p = i == null ? {status:'Chưa nộp'} : c.payments[i]; const T = tmplRows();
  const m = A.modal({title:i == null ? 'Thêm mốc thanh toán' : 'Sửa mốc thanh toán', wide:true, body:`<div class="form">
    <label class="fl w3"><span>Mẫu theo HĐ (tự điền chứng từ)</span><select class="f" id="tp"><option value="">— Không dùng mẫu —</option>${T.map((t, j) => `<option value="${j}">${esc(t.grp + ' · ' + t.op)}</option>`).join('')}</select></label>
    <label class="fl w2"><span>Tên mốc / đợt</span><input class="f" name="name" value="${esc(p.name || '')}"></label>
    <label class="fl"><span>Giá trị</span><input class="f" name="amount" value="${esc(p.amount || '')}"></label>
    <label class="fl"><span>Ngày dự kiến nộp hồ sơ</span><input class="f" type="date" name="plan" value="${esc(p.plan || '')}"></label>
    <label class="fl"><span>Trạng thái</span><select class="f" name="status">${PAY_ST.map(o => `<option ${p.status === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
    <label class="fl"><span>Ngày bên kia nhận đủ hồ sơ</span><input class="f" type="date" name="submitDate" value="${esc(p.submitDate || '')}"></label>
    <label class="fl"><span>Ngày được thanh toán</span><input class="f" type="date" name="paidDate" value="${esc(p.paidDate || '')}"></label>
    <label class="fl"><span>Căn cứ</span><input class="f" name="ref" value="${esc(p.ref || '')}"></label>
    <label class="fl w3"><span>Hồ sơ thanh toán yêu cầu</span><textarea class="f" name="docs">${esc(p.docs || '')}</textarea></label>
    <label class="fl w3"><span>Điều kiện / mốc theo HĐ</span><input class="f" name="cond" value="${esc(p.cond || '')}"></label></div>`,
    foot:`${i != null ? '<button class="btn danger" data-del>Xóa</button>' : ''}<span style="flex:1"></span><button class="btn" data-x>Hủy</button><button class="btn pri" data-ok>Lưu</button>`});
  A.$('#tp', m.el).onchange = e => { const t = T[e.target.value]; if(!t) return; const set = (n, v) => { const x = A.$(`[name=${n}]`, m.el); if(x && !x.value) x.value = v; }; set('name', t.op); set('amount', t.val); set('ref', t.src); A.$('[name=docs]', m.el).value = t.docs; A.$('[name=cond]', m.el).value = t.due; };
  A.$('[data-ok]', m.el).onclick = async () => { const f = A.formData(m.el); if(!f.name) return A.toast('Nhập tên mốc'); const pays = (c.payments || []).slice(); if(i == null) pays.push(f); else pays[i] = f; try{ await A.patch('contracts', c.id, {payments:pays}); m.close(); }catch(e){} };
  const d = A.$('[data-del]', m.el); if(d) d.onclick = async () => { const pays = c.payments.slice(); pays.splice(i, 1); await A.patch('contracts', c.id, {payments:pays}); m.close(); };
}
function editSec(c, i){
  const s = i == null ? {status:'Còn hiệu lực'} : c.securities[i];
  const m = A.modal({title:i == null ? 'Thêm bảo lãnh' : 'Sửa bảo lãnh', body:`<div class="form">
    <label class="fl w2"><span>Loại</span><select class="f" name="type">${SEC_TYPES.map(o => `<option ${s.type === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
    <label class="fl"><span>Số bảo lãnh</span><input class="f" name="no" value="${esc(s.no || '')}"></label>
    <label class="fl"><span>Ngân hàng</span><input class="f" name="bank" value="${esc(s.bank || '')}"></label>
    <label class="fl"><span>Giá trị</span><input class="f" name="amount" value="${esc(s.amount || '')}"></label>
    <label class="fl"><span>Ngày phát hành</span><input class="f" type="date" name="issue" value="${esc(s.issue || '')}"></label>
    <label class="fl"><span>Ngày hết hạn</span><input class="f" type="date" name="expiry" value="${esc(s.expiry || '')}"></label>
    <label class="fl"><span>Hạn phải nộp (nếu chưa phát hành)</span><input class="f" type="date" name="dueSubmit" value="${esc(s.dueSubmit || '')}"></label>
    <label class="fl"><span>Tình trạng</span><select class="f" name="status">${['Chưa phát hành','Còn hiệu lực','Đã gia hạn','Đã giải tỏa','Đã trả'].map(o => `<option ${s.status === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
    <label class="fl w3"><span>Căn cứ / ghi chú</span><input class="f" name="ref" value="${esc(s.ref || '')}"></label></div>`,
    foot:`${i != null ? '<button class="btn danger" data-del>Xóa</button>' : ''}<span style="flex:1"></span><button class="btn" data-x>Hủy</button><button class="btn pri" data-ok>Lưu</button>`});
  A.$('[data-ok]', m.el).onclick = async () => { const f = A.formData(m.el); const L = (c.securities || []).slice(); if(i == null) L.push(f); else L[i] = f; try{ await A.patch('contracts', c.id, {securities:L}); m.close(); }catch(e){} };
  const d = A.$('[data-del]', m.el); if(d) d.onclick = async () => { const L = c.securities.slice(); L.splice(i, 1); await A.patch('contracts', c.id, {securities:L}); m.close(); };
}
/* đợt thanh toán của một HĐ thầu phụ – lấy thẳng từ Bảng theo dõi HSTT (một nguồn duy nhất) */
function hsttPanel(c){
  const g = A.hsttGroupOf && A.hsttGroupOf(c); if(!g) return '';
  const H = A.hstt, R = H.rows(g.id), t = H.sum(g.id), f = v => v ? A.num(v) : '';
  const st = {paid:'ok', over:'red', appr:'teal', unconf:'och', ok:''};
  return `<section class="panel"><header><h2>Thanh toán các đợt</h2><span class="sp"></span><button class="btn sm pri" id="gohstt">Mở Bảng theo dõi HSTT</button></header>
    <div class="kv" style="margin-bottom:8px"><div>Lũy kế GTHT chưa thuế</div><div><b>${A.num(t.G)}</b></div><div>Lũy kế đề nghị / chấp nhận TT</div><div><b>${A.num(t.N)}</b> · đã trả ${A.num(t.paid)}</div>${t.adv ? `<div>Tạm ứng · đã thu hồi</div><div>${A.num(t.adv)} · ${A.num(t.rec)}</div>` : ''}${t.J ? `<div>Giữ lại lũy kế</div><div>${A.num(t.J)}</div>` : ''}<div>Hạn thanh toán</div><div>${esc(H.ruleText(g.pt || 'cal', g.pn || 42))}</div></div>
    <div class="scroll"><table class="stack hsum"><thead><tr><th>Đợt</th><th>GTHT chưa thuế</th><th>Đề nghị TT</th><th>Nhận HSTT</th><th>Hạn TT</th><th>Hóa đơn</th><th>Tình trạng</th></tr></thead><tbody>${R.map(r => { const x = H.calc(r, g);
      return `<tr><td data-l="Đợt"><b>${esc(r.C || '')}</b><br><small class="mut">${esc(r.D || '')}</small></td><td data-l="GTHT" class="num">${f(H.N(r.G))}</td><td data-l="Đề nghị TT" class="num"><b>${f(H.N(x.N))}</b></td><td data-l="Nhận HSTT">${A.fmt(r.O)}</td><td data-l="Hạn TT">${A.fmt(x.P)}</td><td data-l="Hóa đơn"><small>${esc(r.S || '')}</small></td><td data-l="Tình trạng">${x.X ? `<span class="tag ${st[x.st] || ''}">${esc(x.X)}</span>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="7"><div class="empty">Chưa có đợt thanh toán – thêm ở Bảng theo dõi HSTT.</div></td></tr>'}</tbody></table></div></section>`;
}
/* EPC contract: the đợt are the ones in "Bảng theo dõi thanh toán EPC" (epcpay) – one source, no second list of milestones */
function epcPanel(c){
  const L = A.list('epcpay').slice().sort((a, b) => (a.dPlan || a.dSubmit || '9').localeCompare(b.dPlan || b.dSubmit || '9')), t = A.today();
  const m = (u, v) => [u ? A.num(u, 2) + ' USD' : '', v ? A.num(v) + ' VND' : ''].filter(Boolean).join('<br>') || '<span class="mut">—</span>';
  const step = r => r.dL || r.dPC ? ['Đã chia LILAMA/PC', 'ok'] : r.dPaid ? ['Tiền đã về', 'ok'] : r.dInvoice ? ['Chờ tiền về', 'teal'] : r.dComplete ? (A.addDays(r.dComplete, 42) < t ? ['Quá hạn CĐT trả', 'red'] : ['CĐT đã nhận đủ HS', 'teal']) : r.dSubmit ? ['Đã nộp CĐT', 'och'] : ['Đang lập hồ sơ', ''];
  return `<section class="panel"><header><h2>Thanh toán các đợt</h2><span class="sp"></span><button class="btn sm pri" id="goepc">Mở Bảng theo dõi thanh toán EPC</button></header>
    ${L.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Đợt</th><th>Đề nghị</th><th>Được duyệt</th><th>Nộp CĐT</th><th>CĐT nhận đủ</th><th>Hạn CĐT trả</th><th>Tiền về</th><th>Tình trạng</th></tr></thead><tbody>${L.map(r => { const [sl, sc] = step(r);
      return `<tr><td data-l="Đợt"><b>${esc(r.no || '')}</b><br><small class="mut">${esc(r.kind || '')}</small></td><td data-l="Đề nghị" class="num"><small>${m(r.usd, r.vnd)}</small></td><td data-l="Được duyệt" class="num"><small>${m(r.apUsd, r.apVnd)}</small></td><td class="dt" data-l="Nộp CĐT">${A.fmt(r.dSubmit)}</td><td class="dt" data-l="CĐT nhận đủ">${A.fmt(r.dComplete)}</td><td class="dt" data-l="Hạn CĐT trả">${r.dComplete ? A.fmt(A.addDays(r.dComplete, 42)) : ''}</td><td class="dt" data-l="Tiền về">${A.fmt(r.dPaid)}</td><td data-l="Tình trạng"><span class="tag ${sc}">${sl}</span></td></tr>`; }).join('')}</tbody></table></div>` : '<div class="empty">Chưa có đợt thanh toán EPC nào.</div>'}
    <p class="note">Điều kiện, hồ sơ và mốc của từng loại thanh toán theo HĐ: xem “Quy định thanh toán & bảo lãnh trong HĐ EPC” bên trái. Quá hạn thanh toán: CĐT chịu chi phí tài chính theo lãi suất tiết kiệm Vietcombank (Dữ liệu HĐ 14.8); quá 42 ngày sau hạn có thể là căn cứ chấm dứt (GCC 16.2.1(b)).</p></section>`;
}
function detail(box, c){
  if(!c){ box.innerHTML = `<div class="empty">${A.dbState === 'off' ? 'Cần đăng nhập để xem dữ liệu dùng chung.' : 'Chọn một hợp đồng bên trái hoặc thêm hợp đồng mới.'}</div>`; return; }
  const today = A.today();
  const pays = c.payments || [], secs = c.securities || [];
  box.innerHTML = `<section class="panel"><header><div><h2>${esc(c.no || c.name)}</h2><div class="mut">${esc(c.name || '')}</div></div><span class="sp"></span><button class="btn sm" id="uf">⬆ Cập nhật từ file</button><button class="btn sm" id="ec">Sửa thông tin</button></header>
    <div class="cfiles">${(c.files || []).length ? (c.files || []).map(x => x.url ? `<a class="btn sm" href="${esc(x.url)}" target="_blank" rel="noopener">📄 ${esc(x.name)}</a>` : `<span class="btn sm ghost" title="Chưa lưu lên Thư viện">📄 ${esc(x.name)}</span>`).join('') : ''}</div>
    <div class="kv"><div>Đối tác</div><div>${esc(c.party || '—')}</div><div>Loại</div><div>${esc(c.type || '—')}</div><div>Giá trị</div><div>${esc(c.value || '—')}</div><div>Ngày ký</div><div>${A.fmt(c.signDate)}</div><div>Hạn thanh toán</div><div>${esc(c.payDays || 42)} ${esc(c.dayType || 'ngày')} từ khi nhận đủ hồ sơ hợp lệ</div>${c.ttNo ? `<div>Tờ trình</div><div>${esc(c.ttNo)}${c.ttDate ? ' ngày ' + A.fmt(c.ttDate) : ''}${c.ttContent ? `<br><small>${esc(c.ttContent)}</small>` : ''}</div>` : ''}${c.approveDate ? `<div>EVN chấp thuận NTP</div><div>${A.fmt(c.approveDate)}</div>` : ''}${c.advance !== undefined && c.advance !== '' ? `<div>Tạm ứng / thu hồi / giữ lại</div><div>${typeof c.advance === 'number' ? Math.round(c.advance * 100) + '%' : esc(c.advance)} · ${esc(c.recover === 0 || c.recover === '0' ? '0' : (+c.recover ? Math.round(c.recover * 100) + '%' : c.recover || '—'))} · ${typeof c.retention === 'number' ? Math.round(c.retention * 100) + '%' : esc(c.retention || '—')}</div>` : ''}${c.terms ? `<div>Căn cứ</div><div><small>${esc(c.terms)}</small></div>` : ''}${c.secRule ? `<div>Quy định bảo lãnh</div><div><small>${esc(c.secRule)}</small></div>` : ''}${c.docStatus ? `<div>Bản gốc / scan</div><div>${esc(c.docStatus)}</div>` : ''}${c.scope ? `<div>Ghi chú</div><div>${esc(c.scope)}</div>` : ''}${(c.files || []).length ? `<div>Tệp</div><div>${c.files.map(f => `<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.name)}</a>`).join('<br>')}</div>` : ''}</div></section>
  ${A.isEpc && A.isEpc(c) ? epcPanel(c) : A.isEpc && !A.isEpc(c) && A.hsttGroupOf && A.hsttGroupOf(c) ? hsttPanel(c) : !pays.length ? `<section class="panel cline"><b>Mốc thanh toán</b><span class="mut">Chưa có mốc thanh toán nào được ghi nhận.</span><span class="sp" style="flex:1"></span><button class="btn sm" id="ap">+ Mốc thanh toán</button></section>` : `<section class="panel"><header><h2>Mốc thanh toán & hồ sơ yêu cầu</h2><span class="sp"></span><button class="btn sm pri" id="ap">+ Mốc thanh toán</button></header>
    <div class="scroll"><table class="stack"><thead><tr><th>Đợt</th><th>Giá trị</th><th>Nộp hồ sơ</th><th>Hạn được trả</th><th>Trạng thái</th><th>Hồ sơ yêu cầu</th><th></th></tr></thead><tbody>${pays.map((p, i) => {
      const due = p.submitDate ? A.addDays(p.submitDate, +(c.payDays || 42)) : null; const st = p.status === 'Đã thanh toán' ? 'done' : due ? A.status(due, false, 7) : p.plan ? A.status(p.plan, false, 14) : 'na';
      return `<tr class="${st}"><td data-l="Đợt"><b>${esc(p.name)}</b><br><small>${esc(p.ref || '')}</small></td><td data-l="Giá trị"><small>${esc(p.amount || '')}</small></td><td class="dt" data-l="Nộp hồ sơ">${p.submitDate ? A.fmt(p.submitDate) : (p.plan ? 'DK ' + A.fmt(p.plan) : '—')}</td><td class="dt" data-l="Hạn trả">${due ? A.fmt(due) + '<br><small>' + esc(p.status === 'Đã thanh toán' ? 'đã trả ' + A.fmt(p.paidDate) : A.rel(due)) + '</small>' : '—'}</td><td data-l="Trạng thái"><span class="tag ${p.status === 'Đã thanh toán' ? 'ok' : st === 'over' ? 'red' : st === 'soon' ? 'och' : ''}">${esc(p.status)}</span></td><td data-l="Hồ sơ"><small>${esc(p.docs || '')}</small>${p.cond ? `<br><small class="mut">${esc(p.cond)}</small>` : ''}</td><td><button class="btn sm" data-p="${i}">Sửa</button></td></tr>`; }).join('') || '<tr><td colspan="7"><div class="empty">Chưa có mốc thanh toán.</div></td></tr>'}</tbody></table></div>
    <p class="note">Quá hạn thanh toán: CĐT chịu chi phí tài chính theo lãi suất tiết kiệm Vietcombank (Dữ liệu HĐ 14.8) – không cần Notice 20.2 riêng; quá 42 ngày sau hạn có thể là căn cứ chấm dứt (GCC 16.2.1(b)), phải theo đúng thủ tục.</p></section>`}
  ${!secs.length ? `<section class="panel cline"><b>Bảo lãnh</b><span class="mut">Hợp đồng không có bảo lãnh nào được ghi nhận.</span><span class="sp" style="flex:1"></span><button class="btn sm" id="as">+ Bảo lãnh</button></section>` : `<section class="panel"><header><h2>Bảo lãnh (BLTU, BLHĐ, BLBH, giữ lại)</h2><span class="sp"></span><button class="btn sm pri" id="as">+ Bảo lãnh</button></header>
    <div class="scroll"><table class="stack"><thead><tr><th>Loại</th><th>Số / NH</th><th>Giá trị</th><th>Hết hạn</th><th>Quyết định gia hạn</th><th>Nộp bản gia hạn</th><th>Tình trạng</th><th></th></tr></thead><tbody>${secs.map((s, i) => { const d = A.secDue(s);
      const cls = !d ? '' : d.expiry < today ? 'over' : d.submit <= today ? 'over' : d.decide <= today ? 'soon' : '';
      return `<tr class="${cls}"><td data-l="Loại"><b>${esc(s.type)}</b><br><small>${esc(s.ref || '')}</small></td><td data-l="Số/NH">${esc(s.no || '—')}<br><small>${esc(s.bank || '')}</small></td><td data-l="Giá trị"><small>${esc(s.amount || '')}</small></td><td class="dt" data-l="Hết hạn">${s.expiry ? A.fmt(s.expiry) + '<br><small>' + esc(A.rel(s.expiry)) + '</small>' : (s.dueSubmit ? 'Phải nộp ' + A.fmt(s.dueSubmit) : '—')}</td><td class="dt" data-l="Quyết định">${d ? A.fmt(d.decide) : '—'}</td><td class="dt" data-l="Nộp gia hạn">${d ? A.fmt(d.submit) : '—'}</td><td data-l="Tình trạng"><span class="tag ${/giải tỏa|trả/i.test(s.status) ? 'ok' : cls === 'over' ? 'red' : cls === 'soon' ? 'och' : 'teal'}">${esc(s.status || '')}</span></td><td><button class="btn sm" data-s="${i}">Sửa</button></td></tr>`; }).join('') || '<tr><td colspan="8"><div class="empty">Chưa có bảo lãnh.</div></td></tr>'}</tbody></table></div>
    <p class="note">BLHĐ & BLTU: nếu đến ngày trước hết hạn 28 ngày chưa đủ điều kiện giải tỏa → phải gia hạn, nộp bản sửa chậm nhất 14 ngày trước hết hạn (PCC 4.2; PL7). BLBH: nộp bản gia hạn ≥ 21 ngày trước hết hạn (PCC 4.24). Không gia hạn = bị tịch thu; liên danh: một thành viên vi phạm thì tịch thu bảo lãnh của tất cả.</p></section>`}`;
  A.$('#ec', box).onclick = () => editContract(c);
  const ge = A.$('#goepc', box); if(ge) ge.onclick = () => A.go('evn/thanh-toan/theo-doi');
  const gh = A.$('#gohstt', box); if(gh) gh.onclick = () => { const g = A.list('hsttg').find(x => String(x.C || '').trim() === String(c.no || '').trim()); A.ls.set('hstt.sheet', g ? g.sheet : 'vnd'); A.go(A.hsttRoute ? A.hsttRoute() : 'hstt'); };
  A.$('#uf', box).onclick = () => A.addFromFile({title:'Cập nhật hợp đồng từ file', kind:'contract', folder:'Hợp đồng/' + (c.no || c.name || '').replace(/[\\/:*?"<>|]/g, '-'), onFields:(f, files, info) => A.openContractFromFile({f, notes:info.notes}, files, c)});
  const ap = A.$('#ap', box); if(ap) ap.onclick = () => editPay(c, null);
  A.$('#as', box).onclick = () => secs.some(s => s.jvsecId) ? A.go('evn/bao-lanh/lilama') : editSec(c, null);   // EPC guarantees live in the LILAMA register
  box.querySelectorAll('[data-p]').forEach(b => b.onclick = () => editPay(c, +b.dataset.p));
  box.querySelectorAll('[data-s]').forEach(b => b.onclick = () => secs[+b.dataset.s] && secs[+b.dataset.s].jvsecId ? A.go('evn/bao-lanh/lilama') : editSec(c, +b.dataset.s));
}
A.register('hop-dong', {render(el){
  const CT = A.ctx || {}; if(CT.sel) sel = CT.sel;
  el.innerHTML = `<div class="vhead"><div><h1>${esc(CT.title || 'Hợp đồng, mốc thanh toán & bảo lãnh')}</h1><p>HĐ EPC chính và các HĐ thầu phụ/mua sắm: số HĐ, đợt thanh toán, hồ sơ phải nộp, hạn BLTU – BLHĐ – BLBH. Hệ thống nhắc mốc 28 ngày và hạn nộp bản gia hạn.</p></div><span class="sp"></span><button class="btn pri" id="add">+ Thêm hợp đồng từ file</button></div>
  <div class="split"><div><input class="f" id="q" placeholder="Tìm số HĐ, đối tác…" style="margin-bottom:8px"><div class="list" id="l"></div>
  <details class="panel" style="margin-top:12px" ${CT.filter === 'ntp' || CT.filter === 'pc' ? 'hidden' : ''}><summary>Quy định thanh toán & bảo lãnh trong HĐ EPC</summary><div class="tbox" style="max-height:420px;margin-top:8px"><table class="stack"><thead><tr><th>Nghiệp vụ</th><th>Giá trị</th><th>Mốc / hạn</th></tr></thead><tbody>${A.data.contract.payments.map(p => `<tr><td data-l="Nghiệp vụ"><b>${esc(p.op)}</b><br><small>${esc(p.grp)} · ${esc(p.src)}</small></td><td data-l="Giá trị"><small>${esc(p.val)}</small></td><td data-l="Mốc"><small>${esc(p.due)}</small></td></tr>`).join('')}</tbody></table></div></details></div>
  <div class="stack2" id="d"></div></div>`;
  const defType = CT.filter === 'epc' ? 'HĐ EPC chính (với CĐT)' : CT.filter === 'pc' ? 'HĐ / thỏa thuận với PC (liên danh)' : CT.filter === 'ntp' ? 'HĐ thầu phụ' : '';
  A.$('#add', el).onclick = () => A.addFromFile({title:'Thêm hợp đồng từ file', kind:'contract', folder:'Hợp đồng', accept:'.pdf,.doc,.docx,.jpg,.jpeg,.png', existing:(f, files) => A.list('contracts').find(c => (c.files || []).some(y => files.some(x => (x.hash && y.hash === x.hash) || (x.url && y.url === x.url)))), manual:() => editContract(defType ? {type:defType} : {}),
    onFields:(f, files, info) => A.openContractFromFile({f, notes:info.notes}, files, info.existing || null, CT.filter === 'ntp' && /EPC|liên danh/.test(f.type || '') ? '' : (CT.filter === 'ntp' && !f.type ? defType : ''))});
  A.$('#q', el).oninput = e => { q = e.target.value.toLowerCase(); paint(); };
  const paint = () => {
    const L = A.list('contracts').filter(c => !CT.filter || A.contractSide(c) === CT.filter).filter(c => !q || JSON.stringify([c.no, c.name, c.party]).toLowerCase().includes(q)).sort((a, b) => (a.type || '').localeCompare(b.type || '') || (a.no || '').localeCompare(b.no || ''));
    if((!sel || !L.some(c => c.id === sel)) && L[0]) sel = L[0].id;
    const al = A.alerts();
    A.$('#l', el).innerHTML = L.map(c => { const n = al.filter(a => a.view === 'hop-dong' && a.title.includes(c.no || c.name)).length; return `<div class="it ${c.id === sel ? 'on' : ''}" data-id="${esc(c.id)}"><div style="flex:1"><b>${esc(c.no || '(chưa có số)')}</b><div class="mut">${esc(c.name || '')}</div><small>${esc(c.party || '')} · ${esc(c.type || '')}${(c.files || []).length ? ` · 📄 ${c.files.length} file` : ''}${A.contractSide(c) === 'ntp' ? ' · <b>' + esc(c.signer || A.signerOf(c)) + '</b>' : ''}</small></div>${n ? `<span class="tag red">${n}</span>` : ''}</div>`; }).join('') || '<div class="empty" style="margin:10px">Chưa có hợp đồng.</div>';
    el.querySelectorAll('.it').forEach(i => i.onclick = () => { sel = i.dataset.id; A.ls.set('ct.sel', sel); paint(); });
    detail(A.$('#d', el), A.byId('contracts', sel));
  };
  paint();
  return A.onChange(() => { if(A.idle()) paint(); });
}});
}
