{
const A = App, esc = A.esc;
const TABS = [['key','Điểm chốt quan trọng'],['all','Toàn bộ mục thương thảo'],['bid','Hồ sơ kỹ thuật liên danh'],['req','Yêu cầu & làm rõ của CĐT'],['p5','Làm rõ HSDT (Part V)'],['ctl','Điểm kiểm soát HĐ ký']];
let P5 = null, p5f = '';
const KIND = {accepted:['CĐT chấp nhận đề xuất','teal'], agreed:['Hai bên thống nhất','teal'], withdrawn:['Nhà thầu rút – theo HSMT',''], comply:['Cam kết tuân thủ HSMT',''], detail:['Chốt ở thiết kế chi tiết','och'], pcgev:['Rút – PC tự xử lý với GEV','red'], superseded:['Đã chốt ở biên bản sau',''], closed:['Đóng','']};
const FLAG = {'Bẫy':'red', 'Rủi ro':'red', 'Lá chắn':'ok', 'Khác PL7':'och', 'Khác PCC':'och', 'Việc phải làm':'teal'};
let tab = A.ls.get('ng.tab2', 'key'), q = '', fArea = '', fKind = '', fMom = '', fFlag = '';
const cls = r => /^LR/.test(r.src) ? 'clar' : /^HSMT/.test(r.src) ? 'req' : /^(Section|Commercial Proposal|LETTER OF DISCOUNT)/.test(r.src) ? 'bid' : 'ctl';
const party = r => { const t = (r.content + ' ' + r.point + ' ' + r.src); return /GE\b|GE |POWERCHINA|SEPCO|Fujian/i.test(t) && !/LILAMA/.test(t) ? 'POWERCHINA' : /LILAMA/.test(t) && !/POWERCHINA/.test(t) ? 'LILAMA' : 'Liên danh'; };
const SPK = /\[(Bidder(?:’s|'s)? clarification|Bidder|Owner(?:’s|'s) Representative|Owner|Conclusion|Both Parties|Consultant)\]\s*:?/gi;
const fmtDisc = d => esc(d).replace(SPK, (m, w) => `\n<b>${/^bidder/i.test(w) ? 'Nhà thầu' : /^conclusion/i.test(w) ? 'Kết luận' : /^both/i.test(w) ? 'Hai bên' : 'CĐT'}:</b> `).replace(/^\n/, '');
let N = null;
async function openItem(it){
  const m = A.modal({title:`${it.mom} · mục ${it.no}`, wide:true, body:`<div class="row"><span class="tag">${esc(it.area)}</span><span class="tag ${KIND[it.kind][1]}">${esc(KIND[it.kind][0])}</span><small>${A.fmt(it.date)}${it.finalMom !== it.mom ? ' · kết luận cập nhật ' + esc(it.finalMom) : ''} · ${esc(it.file)}</small></div>
    <div class="kv" style="margin-top:8px"><div>Tham chiếu HSMT</div><div>${esc(it.ref)}</div><div>Nhà thầu đề xuất / sai khác</div><div>${esc(it.req || '—')}</div><div>Kết quả chốt</div><div><b>${esc(it.out)}</b></div><div>Trạng thái biên bản</div><div>${esc(it.concl)}</div></div>
    <h3 style="margin-top:12px">Tóm tắt tiếng Việt</h3><div class="ans" id="sum">${esc((A.byId('negosum', it.id) || {}).text || '')}</div>
    <details style="margin-top:10px"><summary>Toàn văn thảo luận (tiếng Anh)</summary><div class="src">${fmtDisc(it.disc)}</div></details>`,
    foot:`<button class="btn" data-ai id="aisum">Tóm tắt bằng AI</button><button class="btn" data-ai id="ask">Hỏi AI về mục này</button><span style="flex:1"></span><button class="btn pri" data-x>Đóng</button>`});
  A.$('#ask', m.el).onclick = () => { m.close(); A.pendingQuery = `Biên bản thương thảo ${it.mom} mục ${it.no} (${it.ref.slice(0, 80)}): đã chốt gì, ảnh hưởng gì tới LILAMA, có khác Phụ lục/PCC không?`; A.pendingAsk = true; A.go('tra-cuu'); };
  A.$('#aisum', m.el).onclick = async () => {
    const sample = await claude.use('sample').catch(() => null); if(!sample) return A.toast('AI chưa khả dụng trong chế độ xem này.');
    const out = A.$('#sum', m.el); out.textContent = 'Đang tóm tắt…';
    try{
      const r = await sample(`Tóm tắt bằng tiếng Việt, tối đa 4 gạch đầu dòng ngắn, mục biên bản thương thảo HĐ EPC Quảng Trạch II (bên Nhà thầu là Liên danh POWERCHINA–LILAMA, CĐT là EVN/EVNPMB2): (1) nhà thầu đề xuất gì; (2) kết quả chốt cuối cùng (chấp nhận/rút/tuân thủ HSMT/để thiết kế chi tiết); (3) việc nhà thầu phải làm hoặc rủi ro. Giữ nguyên số liệu, mã tiêu chuẩn. Không thêm thông tin ngoài văn bản.\n\nTham chiếu: ${it.ref}\nĐề xuất: ${it.req}\nThảo luận: ${it.disc}\nKết luận: ${it.concl}`, {onText:({text}) => { out.textContent = text; }});
      out.textContent = r.text;
      if(A.db) await A.save('negosum', it.id.replace(/[^A-Za-z0-9_\-.~:@+]/g, '_'), {text:r.text});
    }catch(e){ out.textContent = 'Không tóm tắt được: ' + (e.message || e.code); }
  };
}
function editDec(d = {}){
  const m = A.modal({title:d.id ? 'Sửa quyết định' : 'Thêm quyết định bổ sung với CĐT', body:`<div class="form">
    <label class="fl w2"><span>Chủ đề</span><input class="f" name="topic" value="${esc(d.topic || '')}"></label>
    <label class="fl"><span>Loại</span><select class="f" name="category">${['Hợp đồng','Kỹ thuật'].map(o => `<option ${d.category === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
    <label class="fl w3"><span>Nội dung đã chốt</span><textarea class="f" name="decision">${esc(d.decision || '')}</textarea></label>
    <label class="fl"><span>Điều khoản</span><input class="f" name="clause" value="${esc(d.clause || '')}"></label>
    <label class="fl"><span>Nguồn (biên bản, công văn)</span><input class="f" name="source" value="${esc(d.source || '')}"></label>
    <label class="fl"><span>Ngày</span><input class="f" type="date" name="date" value="${esc(d.date || '')}"></label>
    <label class="fl w3"><span>Ảnh hưởng / việc phải làm</span><input class="f" name="impact" value="${esc(d.impact || '')}"></label></div>`,
    foot:`${d.id ? '<button class="btn danger" data-del>Xóa</button>' : ''}<span style="flex:1"></span><button class="btn" data-x>Hủy</button><button class="btn pri" data-ok>Lưu</button>`});
  A.$('[data-ok]', m.el).onclick = async () => { const f = A.formData(m.el); if(!f.topic || !f.decision) return A.toast('Nhập chủ đề và nội dung'); try{ await A.save('decisions', d.id || null, {...A.strip(d), ...f}); m.close(); }catch(e){} };
  const x = A.$('[data-del]', m.el); if(x) x.onclick = async () => { if(await A.confirm('Xóa quyết định này?')){ await A.del('decisions', d.id); m.close(); } };
}
const rowsTable = (rows, showParty) => `<div class="tbox" style="max-height:640px"><table class="stack"><thead><tr><th>Nhóm</th><th>Nội dung</th>${showParty ? '<th>Bên</th>' : ''}<th>Nguồn</th><th>Điều</th></tr></thead><tbody>${rows.map(r => `<tr><td data-l="Nhóm"><span class="tag teal">${esc(r.grp)}</span></td><td data-l="Nội dung"><b>${esc(r.point)}</b><br>${esc(r.content)}</td>${showParty ? `<td data-l="Bên"><span class="tag">${esc(party(r))}</span></td>` : ''}<td data-l="Nguồn"><small>${esc(r.src)}</small></td><td data-l="Điều"><small>${esc(r.clause)}</small></td></tr>`).join('') || '<tr><td colspan="5"><div class="empty">Không có mục phù hợp.</div></td></tr>'}</tbody></table></div>`;
async function paint(box){
  const C = A.data.contract, ctl = C.control.filter(r => r.point), f = r => !q || JSON.stringify(r).toLowerCase().includes(q);
  if(!N) N = await A.json('nego.json');
  if(tab === 'key'){
    const K = N.key.filter(k => (!fArea || k.area === fArea) && (!fFlag || k.flag === fFlag) && f(k));
    const D = A.list('decisions').filter(f);
    box.innerHTML = `<div class="grid"><section class="panel c12"><div class="row" style="gap:12px;align-items:flex-start">
      <div class="ladder" style="flex:2;min-width:300px"><div class="l1"><b>1 · Phụ lục</b>PL 1–14 đã ký</div><div class="l2"><b>2 · Thương thảo</b>${N.moms.length} biên bản · ${N.items.length} mục</div><div class="l3"><b>3 · ĐKHĐ</b>PCC → GCC</div><div class="l4"><b>4 · HSMT</b>+ 7 đợt làm rõ</div></div>
      <p class="note" style="flex:1;min-width:240px;margin:0">Biên bản thương thảo đứng ngay sau Phụ lục: nếu biên bản đã chốt khác PCC/GCC thì biên bản thắng; nếu khác Phụ lục thì Phụ lục thắng (HĐ ký Điều 1.2). Thẻ <span class="tag ok">Lá chắn</span> là điểm bảo vệ LILAMA, <span class="tag red">Bẫy/Rủi ro</span> là điểm phải đề phòng.</p></div></section>
    <section class="panel c8"><header><h2>Điểm chốt quan trọng (${K.length})</h2><span class="sp"></span>
      <select class="f" id="fa" style="width:auto"><option value="">Mọi nhóm</option>${['Chốt HĐ','Thương mại','Kỹ thuật'].map(a => `<option ${a === fArea ? 'selected' : ''}>${a}</option>`).join('')}</select>
      <div class="chips">${['','Lá chắn','Bẫy','Rủi ro','Khác PL7','Khác PCC','Việc phải làm'].map(x => `<button class="chip ${fFlag === x ? 'on' : ''}" data-fl="${x}">${x || 'Tất cả'}</button>`).join('')}</div></header>
      <div class="stack2">${K.map(k => `<div style="border:1px solid var(--line);border-left:4px solid ${k.flag ? `var(--${FLAG[k.flag] === 'ok' ? 'ok' : FLAG[k.flag] === 'och' ? 'ochre' : FLAG[k.flag] === 'teal' ? 'teal' : 'red'})` : 'var(--line)'};border-radius:8px;padding:10px 12px">
        <div class="row"><span class="tag">${esc(k.area)}</span><b style="flex:1">${esc(k.title)}</b>${k.flag ? `<span class="tag ${FLAG[k.flag]}">${esc(k.flag)}</span>` : ''}<small class="mut">${esc(k.ref)}</small></div>
        <div style="margin-top:4px">${esc(k.dec)}</div>${k.act && k.act !== '—' ? `<div style="margin-top:4px;font-size:13.5px"><b>→</b> ${esc(k.act)}</div>` : ''}<small class="mut">Nguồn: ${esc(k.src)}</small></div>`).join('') || '<div class="empty">Không có mục phù hợp.</div>'}</div></section>
    <div class="c4 stack2"><section class="panel"><header><h2>Biên bản hoàn thiện HĐ 31/01/2026</h2></header><ul class="ledger">${N.fin.map(x => `<li><span class="d" style="font-weight:600;font-size:12.5px">${esc(x[0])}</span><span class="t" style="font-weight:400;font-size:13.5px">${esc(x[1])}</span><span></span></li>`).join('')}</ul><p class="note">QĐ 168/QĐ-EVN 29/01/2026; LOA 474/EVNPMB2-KTKH 30/01/2026.</p></section>
    <section class="panel"><header><h2>Các biên bản đã nạp</h2></header><ul class="ledger">${N.moms.map(x => `<li><span class="d">${A.fmt(x.date)}<small>${esc(x.area)}</small></span><span class="t" style="font-size:13.5px">${esc(x.mom)}<small>${esc(x.desc)}</small></span><span class="tag">${N.items.filter(i => i.mom === x.mom || i.finalMom === x.mom).length || ''}</span></li>`).join('')}</ul></section>
    <section class="panel"><header><h2>Quyết định bổ sung</h2><span class="sp"></span><button class="btn sm" id="add">+ Thêm</button></header>${D.length ? `<ul class="ledger">${D.map(d => `<li><span class="d"><span class="tag">${esc(d.category || '')}</span></span><span class="t">${esc(d.topic)}<small>${esc(d.decision)}${d.source ? ' · ' + esc(d.source) : ''}</small></span><button class="btn sm" data-e="${esc(d.id)}">Sửa</button></li>`).join('')}</ul>` : '<p class="mut" style="margin:0">Phụ lục HĐ, biên bản họp, công văn chốt sau khi ký HĐ – nhập tay hoặc tải lên Kho tài liệu.</p>'}</section></div></div>`;
    A.$('#fa', box).onchange = e => { fArea = e.target.value; paint(box); };
    box.querySelectorAll('[data-fl]').forEach(b => b.onclick = () => { fFlag = b.dataset.fl; paint(box); });
    A.$('#add', box).onclick = () => editDec();
    box.querySelectorAll('[data-e]').forEach(b => b.onclick = () => editDec(A.byId('decisions', b.dataset.e)));
    return;
  }
  if(tab === 'all'){
    const areas = [...new Set(N.items.map(i => i.area))];
    const L = N.items.filter(i => (!fArea || i.area === fArea) && (!fKind || i.kind === fKind) && (!fMom || i.mom === fMom) && (!q || (i.ref + ' ' + i.req + ' ' + i.out + ' ' + i.no).toLowerCase().includes(q)));
    const cnt = k => N.items.filter(i => (!fArea || i.area === fArea) && i.kind === k).length;
    box.innerHTML = `<div class="row" style="margin-bottom:10px"><select class="f" id="fa" style="width:auto"><option value="">Mọi lĩnh vực</option>${areas.map(a => `<option ${a === fArea ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select>
      <select class="f" id="fm" style="width:auto"><option value="">Mọi biên bản</option>${N.moms.filter(m => m.mom !== 'MOM-FIN-310126').map(m => `<option ${m.mom === fMom ? 'selected' : ''}>${m.mom}</option>`).join('')}</select>
      <div class="chips">${[['',`Tất cả`]].concat(Object.keys(KIND).map(k => [k, `${KIND[k][0]} (${cnt(k)})`])).map(([k, l]) => `<button class="chip ${fKind === k ? 'on' : ''}" data-k="${k}">${esc(l)}</button>`).join('')}</div><span class="mut">${L.length} mục</span></div>
    <div class="tbox" style="max-height:680px"><table class="stack"><thead><tr><th>Biên bản · mục</th><th>Tham chiếu</th><th>Nhà thầu đề xuất</th><th>Kết quả chốt</th><th>Trạng thái</th></tr></thead><tbody>${L.slice(0, 400).map(i => `<tr data-i="${esc(i.id)}" style="cursor:pointer"><td data-l="Biên bản"><b>${esc(i.no)}</b><br><small>${esc(i.mom)}</small></td><td data-l="Tham chiếu"><small>${esc(i.ref.slice(0, 120))}</small></td><td data-l="Đề xuất"><small>${esc(i.req.slice(0, 220))}${i.req.length > 220 ? '…' : ''}</small></td><td data-l="Kết quả">${esc(i.out.slice(0, 260))}${i.out.length > 260 ? '…' : ''}</td><td data-l="Trạng thái"><span class="tag ${KIND[i.kind][1]}">${esc(KIND[i.kind][0])}</span></td></tr>`).join('') || '<tr><td colspan="5"><div class="empty">Không có mục phù hợp.</div></td></tr>'}</tbody></table></div>
    <p class="note howto">Bấm một dòng để xem toàn văn thảo luận, tóm tắt tiếng Việt bằng AI (lưu dùng chung) hoặc hỏi AI. Biên bản GT 21/01 đã được thay bằng bản 27/01 và cập nhật 31/01; biên bản xây dựng 20/01 thay bằng 31/01.</p>`;
    A.$('#fa', box).onchange = e => { fArea = e.target.value; paint(box); };
    A.$('#fm', box).onchange = e => { fMom = e.target.value; paint(box); };
    box.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { fKind = b.dataset.k; paint(box); });
    box.querySelectorAll('[data-i]').forEach(r => r.onclick = () => openItem(N.items.find(i => i.id === r.dataset.i)));
    return;
  }
  if(tab === 'bid'){
    const R = ctl.filter(r => cls(r) === 'bid' && f(r)); const TP = A.list('techpoints').filter(f);
    box.innerHTML = `<div class="grid"><section class="panel c4"><header><h2>Phân chia trong liên danh (PL14)</h2></header>
      <div class="kv"><div>POWERCHINA (đứng đầu) · 74,35%</div><div>Thiết kế, mua sắm Power Island và một phần BOP; chạy thử.</div><div>LILAMA · 25,65%</div><div>Thiết kế/mua sắm một phần BOP (HSDT: nước tuần hoàn, xử lý nước/nước thải, khí nén, AIS…); xây dựng & lắp đặt.</div><div>Trách nhiệm</div><div>Liên đới với CĐT; một thành viên vi phạm → tịch thu bảo lãnh của tất cả.</div><div>Lưu ý</div><div>Tỷ lệ 70/30 trong thỏa thuận dự thầu đã được thay bằng PL14 (74,35/25,65) theo yêu cầu CĐT (NEG-Co-270126 #1).</div></div>
      <h3>Biên bản thương thảo kỹ thuật</h3><ul class="ledger">${N.moms.filter(m => !['Thương mại','Chốt HĐ'].includes(m.area)).map(m => `<li><span class="d">${A.fmt(m.date)}</span><span class="t" style="font-size:13.5px">${esc(m.area)}<small>${esc(m.desc)}</small></span><button class="btn sm" data-mom="${m.mom}">Xem</button></li>`).join('')}</ul>
      <h3>Hồ sơ kỹ thuật đã tải lên</h3>${TP.length ? `<ul class="ledger">${TP.map(t => `<li><span class="d"><span class="tag">${esc(t.party || '')}</span></span><span class="t">${esc(t.topic)}<small>${esc(t.content)}</small></span><span></span></li>`).join('')}</ul>` : '<p class="mut">Chưa có mục do AI rút ra. Part V (HSDT) xem tại Thư viện HĐ và tab “Làm rõ HSDT (Part V)”.</p>'}</section>
      <section class="panel c8"><header><h2>Nội dung HSDT kỹ thuật – thương mại đã đối chiếu (${R.length})</h2><span class="sp"></span><span class="mut">Từ ma trận – Section II, IV–IX & đề xuất thương mại</span></header>${rowsTable(R, true)}<p class="note">Đề xuất trong HSDT không thay thế điều khoản HĐ có ưu tiên cao hơn (tạm ứng 20% → HĐ 10%; Reliability Run 7 ngày → 15 ngày; review 7 ngày → 21 ngày).</p></section></div>`;
    box.querySelectorAll('[data-mom]').forEach(b => b.onclick = () => { fMom = b.dataset.mom; fArea = ''; fKind = ''; setTab('all'); });
    return;
  }
  if(tab === 'p5'){
    if(!P5) P5 = await A.json('p5.json');
    const FL = {'Bẫy':'red', 'Rủi ro':'och', 'Việc phải làm':'teal'};
    const all = P5.rounds.flatMap(r => r.items.map(it => ({...it, r})));
    const cnt = k => all.filter(x => x.flag === k).length;
    const rows = all.filter(x => (!p5f || x.flag === p5f) && f(x));
    box.innerHTML = `<div class="grid"><section class="panel c12"><div class="row" style="align-items:flex-start;gap:14px"><div style="flex:1;min-width:280px"><h2 style="margin-bottom:4px">Part V – 10 đợt CĐT yêu cầu làm rõ HSDT của liên danh (11–12/2025)</h2><p class="mut" style="margin:0">${esc(P5.source)}. Part V (HSDT và các văn bản làm rõ) là một phần bộ hồ sơ hợp đồng – thứ tự ưu tiên theo PCC 1.5. Cột “Lưu ý cho HĐ” là phân tích nội bộ.</p><p class="note" style="margin:8px 0 0">${esc(P5.pending)}</p></div>
      <div class="chips">${[['', `Tất cả (${all.length})`], ['Bẫy', `Bẫy (${cnt('Bẫy')})`], ['Rủi ro', `Rủi ro (${cnt('Rủi ro')})`], ['Việc phải làm', `Việc phải làm (${cnt('Việc phải làm')})`]].map(([k, l]) => `<button class="chip ${p5f === k ? 'on' : ''}" data-p5f="${k}">${l}</button>`).join('')}</div></div></section>
      <section class="panel c3"><header><h2>Các đợt làm rõ</h2></header><ul class="ledger">${P5.rounds.map(r => `<li><span class="d">${A.fmt(r.deadline)}<small>lần ${r.n}</small></span><span class="t" style="font-size:13.5px">${esc(r.title)}<small>${r.items.length} mục</small></span><button class="btn sm" data-pv="${esc(r.fileId)}" data-n="${esc(r.file)}" data-u="${esc(r.url)}">Xem</button></li>`).join('')}</ul></section>
      <section class="panel c9" style="padding:0"><div class="tbox" style="max-height:72vh"><table class="stack"><thead><tr><th>Mã</th><th>Căn cứ HSMT · HSDT</th><th>CĐT yêu cầu</th><th>Lưu ý cho HĐ / LILAMA</th></tr></thead><tbody>${rows.map(x => `<tr><td data-l="Mã"><b>${esc(x.code)}</b><br><small class="mut">lần ${x.r.n} · ${esc(x.area)}</small>${x.flag ? `<br><span class="tag ${FL[x.flag]}">${esc(x.flag)}</span>` : ''}</td><td data-l="Căn cứ"><small><b>${esc(x.ref)}</b><br>${esc(x.bid)}</small></td><td data-l="CĐT yêu cầu" style="font-size:13.5px">${esc(x.req)}</td><td data-l="Lưu ý" style="font-size:13.5px">${esc(x.note || '—')}</td></tr>`).join('') || '<tr><td colspan="4"><div class="empty">Không có mục phù hợp.</div></td></tr>'}</tbody></table></div></section></div>`;
    box.querySelectorAll('[data-p5f]').forEach(b => b.onclick = () => { p5f = b.dataset.p5f; paint(box); });
    box.querySelectorAll('[data-pv]').forEach(b => b.onclick = async () => { if(window.QT2_LIB){ await A.script('assets/v-lib.js'); A.preview({id:b.dataset.pv, name:b.dataset.n, url:b.dataset.u}); } else window.open(b.dataset.u, '_blank', 'noopener'); });
    return;
  }
  if(tab === 'req'){
    const R = ctl.filter(r => ['req','clar'].includes(cls(r)) && f(r));
    box.innerHTML = `<div class="grid"><section class="panel c4"><header><h2>Các đợt làm rõ & sửa đổi HSMT</h2></header><ul class="ledger">${N.lr.map(x => `<li><span class="d">${x.date ? A.fmt(x.date) : '—'}<small>${esc(x.n)}</small></span><span class="t" style="font-size:13.5px">${esc(x.ref)}<small>${esc(x.desc)}</small></span><button class="btn sm" data-lr="${esc(x.n === 'Sửa đổi HSMT' ? 'Updated items Bidding Document' : 'Làm rõ HSMT ' + x.n.toLowerCase())}">Tra</button></li>`).join('')}</ul><p class="note howto">Toàn văn các đợt làm rõ, sửa đổi và yêu cầu kỹ thuật P2CVII đã nạp vào Tra cứu (nguồn “HSMT & làm rõ”).</p></section>
    <section class="panel c8"><header><h2>Yêu cầu CĐT (HSMT) & làm rõ đã đối chiếu</h2><span class="sp"></span><span class="mut">${R.length} điểm</span></header>${rowsTable(R, false)}<p class="note">Khi làm rõ khác biên bản thương thảo hoặc HĐ đã ký: biên bản (ưu tiên 2) và HĐ thắng HSMT (ưu tiên 4).</p></section></div>`;
    box.querySelectorAll('[data-lr]').forEach(b => b.onclick = () => { A.pendingQuery = b.dataset.lr; A.go('tra-cuu'); });
    return;
  }
  const R = ctl.filter(r => cls(r) === 'ctl' && f(r));
  box.innerHTML = `<section class="panel"><header><h2>Điểm kiểm soát từ HĐ ký, PCC & Phụ lục</h2></header>${rowsTable(R, false)}</section>`;
}
let setTab;
A.register('thuong-thao', {render(el){
  if(A.ctx && A.ctx.tab) tab = A.ctx.tab;
  el.innerHTML = `<div class="vhead"><div><h1>Thương thảo & hồ sơ kỹ thuật</h1><p>Part II – biên bản thương thảo hợp đồng & kỹ thuật (ưu tiên 2), biên bản hoàn thiện HĐ, hồ sơ kỹ thuật liên danh, yêu cầu và các đợt làm rõ của CĐT (Part IV).</p></div><span class="sp"></span><input class="f" id="q" placeholder="Lọc nội dung…" style="width:240px"></div>
  <div class="tabs">${TABS.map(t => `<button class="tab ${tab === t[0] ? 'on' : ''}" data-t="${t[0]}">${t[1]}</button>`).join('')}</div><div id="tb"><div class="loading">Đang tải biên bản…</div></div>`;
  const box = A.$('#tb', el);
  setTab = t => { tab = t; A.ls.set('ng.tab2', t); el.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('on', x.dataset.t === t)); paint(box); };
  el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => setTab(b.dataset.t));
  A.$('#q', el).oninput = e => { q = e.target.value.toLowerCase(); clearTimeout(box._t); box._t = setTimeout(() => paint(box), 250); };
  paint(box);
  return A.onChange(() => { if(A.idle() && ['key','bid'].includes(tab)) paint(box); });
}});
}
