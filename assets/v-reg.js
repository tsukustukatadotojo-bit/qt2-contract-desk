{
const A = App, esc = A.esc;
let tab = A.ls.get('reg.tab', 'rfq'), q = '', fdir = '';
const RST = ['Đang mời chào giá', 'Đang đánh giá', 'Đang thương thảo', 'Đang trình duyệt/ký HĐ', 'Hoàn thành', 'Hủy'];
const FIELDS = {
  rfq:[['no','Số thư mời chào giá'],['issued','Ngày phát hành','date'],['pkg','Mã gói thầu'],['name','Tên gói thầu','w2'],['deadline','Hạn nộp HSCG','date'],['deadlineTime','Giờ'],['invited','Nhà thầu được mời','ta'],['nReceived','Số HSCG nhận'],['offers','Bản chào giá nhận được (giá chưa VAT – xếp hạng)','ta'],['winner','Nhà thầu được chọn','w2'],['form','Hình thức HĐ'],['duration','Thời gian thực hiện'],['owner','Người phụ trách'],['status','Trạng thái','sel'],['note','Ghi chú','ta']],
  letters:[['no','Số thư'],['date','Ngày thư','date'],['dir','Thư đến/đi','dir'],['cat','Phân loại'],['subject','Nội dung tóm tắt','ta'],['sender','Người gửi','w2'],['receiver','Người nhận','w2'],['refs','Thư tham chiếu','w2'],['note','Ghi chú / việc cần làm','ta']]};
function edit(col, r = {}, info){
  const m = A.modal({title:(r.id ? 'Sửa ' : 'Thêm ') + (col === 'rfq' ? 'thư mời chào giá' : 'thư đến / đi'), wide:true, body:`<div class="form">${FIELDS[col].map(([k, l, t]) => {
    const v = esc(r[k] || '');
    if(t === 'ta') return `<label class="fl w3"><span>${l}</span><textarea class="f" name="${k}">${v}</textarea></label>`;
    if(t === 'sel') return `<label class="fl"><span>${l}</span><select class="f" name="${k}">${RST.map(o => `<option ${r[k] === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>`;
    if(t === 'dir') return `<label class="fl"><span>${l}</span><select class="f" name="${k}">${['Thư đến','Thư đi'].map(o => `<option ${r[k] === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>`;
    return `<label class="fl ${t === 'w2' ? 'w2' : ''}"><span>${l}</span><input class="f" ${t === 'date' ? 'type="date"' : ''} name="${k}" value="${v}"></label>`; }).join('')}
    <div class="fl w3"><span>File gốc</span><div class="files">${(r.files || []).map(x => `<div class="row fi">${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">📄 ${esc(x.name)}</a>` : `📄 ${esc(x.name)}`}</div>`).join('') || '<small class="mut">Chưa có file – đóng lại và dùng “+ Thêm từ file” để web tự đọc.</small>'}</div></div></div>`,
    foot:`${r.id ? '<button class="btn danger" data-del>Xóa</button>' : ''}<span style="flex:1"></span><button class="btn" data-x>Hủy</button><button class="btn pri" data-ok>Lưu</button>`});
  if(info) A.markFilled(m.el, info.found, info);
  A.$('[data-ok]', m.el).onclick = async () => { const v = A.formData(m.el); let id = r.id || null, data = {...A.strip(r), ...v}; if(!id){ const dup = A.findDup(col, data); if(dup){ id = dup.id; data = {...A.strip(dup), ...Object.fromEntries(Object.entries(data).filter(([, x]) => x !== '' && x !== undefined))}; data.files = (dup.files || []).concat((r.files || []).filter(x => !(dup.files || []).some(y => y.url === x.url))); A.toast('Trùng nội dung với dòng đã có – đã gộp, không thêm dòng mới', 4500); } } try{ await A.save(col, id, data); m.close(); A.toast('Đã lưu'); }catch(e){} };
  const d = A.$('[data-del]', m.el); if(d) d.onclick = async () => { if(await A.confirm('Xóa dòng này?')){ await A.del(col, r.id); m.close(); } };
}
A.openLetterFromFile = (col, r, files) => { A.nextCtx = null; A.go(col === 'rfq' ? 'ntp/soan-thao/chao-gia' : 'evn/hop-cdt/thu'); setTimeout(() => edit(col, {...r.f, files}, {found:Object.keys(r.f), notes:r.notes}), 600); };
A.register('so-theo-doi', {render(el){
  const CT = A.ctx || {}; if(CT.tabs && !CT.tabs.includes(tab)) tab = CT.tabs[0];
  el.innerHTML = `<div class="vhead"><div><h1>Thư mời chào giá & thư đến – đi</h1><p>Sổ theo dõi thư mời chào giá (QTII-LLM-TMCG-xxxx/2026) và công văn đến/đi với EVNPMB2. Hạn nộp chào giá sắp tới hiện trong chuông cảnh báo.</p></div><span class="sp"></span><button class="btn pri" id="add">+ Thêm từ file</button></div>
   <div class="grid"><section class="panel c12"><div class="row"><div class="tabs" id="tb"></div><span style="flex:1"></span><div class="chips" id="fd"></div><input class="f" id="q" placeholder="Tìm số thư, nội dung, nhà thầu…" style="width:260px"></div><div class="tbox" style="max-height:70vh"><table class="stack" id="t"></table></div></section></div>`;
  A.$('#add', el).onclick = () => A.addFromFile({title:tab === 'rfq' ? 'Thêm thư mời chào giá từ file' : 'Thêm thư đến / đi từ file', kind:tab === 'rfq' ? 'rfq' : 'letter', folder:tab === 'rfq' ? 'Thư mời chào giá' : 'Thư đến – đi', manual:() => edit(tab), existing:(f, files) => A.findDup(tab, {...f, files}), onFields:(f, files, info) => { if(info.existing){ const ex = info.existing, rec = {...ex}; Object.entries(f).forEach(([k, v]) => { if(v !== '' && v !== undefined && !ex[k]) rec[k] = v; }); rec.files = (ex.files || []).concat(files.filter(x => !(ex.files || []).some(y => (x.url && y.url === x.url) || (x.hash && y.hash === x.hash)))); edit(tab, rec, info); } else edit(tab, {...f, files}, info); }});
  A.$('#q', el).oninput = e => { q = e.target.value.toLowerCase(); paint(); };
  const paint = () => {
    A.$('#tb', el).innerHTML = [['rfq', `Thư mời chào giá (${A.list('rfq').length})`], ['letters', `Thư đến – đi (${A.list('letters').filter(r => !CT.party || CT.party(r)).length})`]].filter(t => !CT.tabs || CT.tabs.includes(t[0])).map(t => `<button class="tab ${tab === t[0] ? 'on' : ''}" data-t="${t[0]}">${t[1]}</button>`).join('');
    A.$$('#tb [data-t]', el).forEach(b => b.onclick = () => { tab = b.dataset.t; A.ls.set('reg.tab', tab); paint(); });
    A.$('#fd', el).innerHTML = tab === 'letters' ? [['', 'Tất cả'], ['Thư đến', 'Đến'], ['Thư đi', 'Đi']].map(c => `<button class="chip ${fdir === c[0] ? 'on' : ''}" data-d="${c[0]}">${c[1]}</button>`).join('') : '';
    A.$$('#fd [data-d]', el).forEach(b => b.onclick = () => { fdir = b.dataset.d; paint(); });
    const L = A.list(tab).filter(r => tab !== 'letters' || !CT.party || CT.party(r)).filter(r => (!q || JSON.stringify(r).toLowerCase().includes(q)) && (tab !== 'letters' || !fdir || r.dir === fdir));
    const today = A.today();
    if(tab === 'rfq'){
      L.sort((a, b) => (b.issued || '9').localeCompare(a.issued || '9'));
      A.$('#t', el).innerHTML = `<thead><tr><th>Số TMCG / gói</th><th>Phát hành</th><th>Hạn nộp</th><th>Nhà thầu mời · chào giá</th><th>Được chọn</th><th>Trạng thái</th><th></th></tr></thead><tbody>${L.map(r => { const open = r.deadline && !/hoàn thành|hủy/i.test(r.status || '') && !r.nReceived; const st = open ? A.status(r.deadline, false, 5) : 'na';
        return `<tr class="${st === 'over' ? 'over' : ''}"><td data-l="Số TMCG"><b>${esc(r.no || '(chưa có số)')}</b><br><small>${esc(r.name || '')}</small></td><td class="dt" data-l="Phát hành">${A.fmt(r.issued)}</td>
        <td class="dt" data-l="Hạn nộp">${r.deadline ? `<span class="tag ${st === 'over' ? 'red' : st === 'soon' ? 'och' : ''}">${A.fmt(r.deadline)} ${esc(r.deadlineTime || '')}</span>${open ? `<br><small>${esc(A.rel(r.deadline))}</small>` : ''}` : '—'}</td>
        <td data-l="Mời · chào"><small>${esc(r.invited || '')}</small>${r.offers ? `<details><summary><small>${esc(r.nReceived || '')} HSCG – xem giá chào</small></summary><small>${esc(r.offers)}</small></details>` : ''}</td>
        <td data-l="Được chọn"><small><b>${esc(r.winner || '—')}</b><br>${esc(r.form || '')}${r.duration ? ' · ' + esc(r.duration) : ''}</small></td>
        <td data-l="Trạng thái"><span class="tag ${/hoàn thành/i.test(r.status || '') ? 'ok' : 'teal'}">${esc(r.status || '—')}</span><br><small>${esc(r.owner || '')}</small>${r.note ? `<br><small class="mut" title="${esc(r.note)}">${esc(r.note.slice(0, 110))}${r.note.length > 110 ? '…' : ''}</small>` : ''}</td>
        <td><button class="btn sm" data-e="${esc(r.id)}">Sửa</button></td></tr>`; }).join('') || '<tr><td colspan="7"><div class="empty">Chưa có thư mời chào giá.</div></td></tr>'}</tbody>`;
    } else {
      L.sort((a, b) => (b.date || '0').localeCompare(a.date || '0'));
      A.$('#t', el).innerHTML = `<thead><tr><th>Số thư</th><th>Ngày</th><th>Đến/đi</th><th>Nội dung</th><th>Phân loại · tham chiếu</th><th>Việc cần làm / ghi chú</th><th></th></tr></thead><tbody>${L.map(r => `<tr><td data-l="Số thư"><b>${esc(r.no || '—')}</b></td><td class="dt" data-l="Ngày">${A.fmt(r.date)}</td><td data-l="Đến/đi"><span class="tag ${r.dir === 'Thư đi' ? 'och' : 'teal'}">${esc(r.dir || '')}</span></td>
        <td data-l="Nội dung">${esc(r.subject || '')}<br><small class="mut">${esc(r.sender || '')}</small></td><td data-l="Phân loại"><small><b>${esc(r.cat || '')}</b><br>${esc(r.refs || '')}</small></td>
        <td data-l="Ghi chú"><small>${esc(r.note || '')}</small></td><td><button class="btn sm" data-e="${esc(r.id)}">Sửa</button></td></tr>`).join('') || '<tr><td colspan="7"><div class="empty">Chưa có thư.</div></td></tr>'}</tbody>`;
    }
    A.$$('[data-e]', el).forEach(b => b.onclick = () => edit(tab, A.byId(tab, b.dataset.e)));
  };
  paint();
  return A.onChange(() => { if(A.idle()) paint(); });
}});
}
