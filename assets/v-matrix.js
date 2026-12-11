{
const A = App, esc = A.esc;
const TABS = [['cl','Ma trận điều khoản'],['trap','25 bẫy hợp đồng'],['dl','Thời hạn & mẫu Notice'],['shield','Lá chắn & playbook tranh chấp'],['diff','PCC so với FIDIC'],['cd','Dữ liệu HĐ'],['gl','Từ điển']];
let tab = A.ls.get('mx.tab', 'cl'), sel = A.ls.get('mx.sel', '4.4'), q = '', risk = '', pccOnly = false, grp = '';
const RK = {'RẤT CAO':'red', 'CAO':'och', 'TRUNG BÌNH':'teal', 'THẤP':''};
const FIELDS = [['evnR','Chủ đầu tư – quyền'],['evnD','Chủ đầu tư – nghĩa vụ'],['ctrR','LILAMA – quyền'],['ctrM','LILAMA – phải / không được'],['ifCtr','Nếu LILAMA vi phạm – EVN có thể'],['lose','LILAMA có thể mất / chịu'],['ifEvn','Nếu EVN vi phạm – LILAMA có quyền'],['should','LILAMA nên / phải làm'],['claim','Điều khoản dùng để claim'],['notice','Notice / thời hạn'],['eot','EOT'],['money','Tiền / chi phí'],['dispute','Tranh chấp'],['evid','Chứng cứ nên giữ'],['qty','Mốc / định lượng'],['data','Dữ liệu HĐ liên quan'],['pcc','PCC / EVN sửa đổi'],['note','Ghi chú dễ hiểu'],['srcP','Nguồn HĐ dự án']];
const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
async function clauseText(id, lang){
  const ch = await A.json(lang === 'vi' ? 'corpus-vi.json' : 'corpus-en.json');
  const base = id.split('.').slice(0, 2).join('.');
  const pick = ch.filter(c => c.ref === 'PCC ' + base || c.ref === 'GCC ' + base);
  pick.sort((a, b) => (a.ref.startsWith('PCC') ? 0 : 1) - (b.ref.startsWith('PCC') ? 0 : 1));
  A.modal({title:`Điều ${base} – toàn văn ${lang === 'vi' ? 'bản dịch tiếng Việt' : 'tiếng Anh'}`, wide:true, body:pick.length ? pick.map(c => `<h3 style="margin:12px 0 4px">${esc(c.title)} <span class="tag ${c.ref.startsWith('PCC') ? 'p1' : 'p3'}">${c.ref.startsWith('PCC') ? 'PCC – ưu tiên' : 'GCC'}</span></h3><small>${esc(c.file)}</small><div class="src">${esc(c.text)}</div>`).join('') : '<div class="empty">Không tìm thấy đoạn văn bản cho điều này.</div>'});
}
async function paint(box){
  if(tab === 'cl'){
    const M = await A.json('matrix.json');
    const groups = [...new Set(M.map(m => m.grp))];
    const nq = norm(q);
    const L = M.filter(m => (!risk || m.risk === risk) && (!pccOnly || m.hasPcc) && (!grp || m.grp === grp) && (!nq || norm(m.id + ' ' + m.name + ' ' + m.note + ' ' + m.ctrM + ' ' + m.evnR).includes(nq)));
    const cur = M.find(m => m.id === sel) || L[0];
    box.innerHTML = `<div class="row" style="margin-bottom:10px"><input class="f" id="q" placeholder="Tìm số điều, tên, nội dung…" style="width:260px" value="${esc(q)}"><div class="chips">${['','RẤT CAO','CAO','TRUNG BÌNH','THẤP'].map(r => `<button class="chip ${risk === r ? 'on' : ''}" data-r="${r}">${r || 'Mọi mức rủi ro'}</button>`).join('')}<button class="chip ${pccOnly ? 'on' : ''}" id="pcc">Chỉ điều PCC sửa</button></div><select class="f" id="grp" style="width:auto"><option value="">Mọi nhóm</option>${groups.map(g => `<option ${g === grp ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select><span class="mut">${L.length}/${M.length} điều</span></div>
    <div class="split"><div class="list">${L.map(m => `<div class="it ${cur && m.id === cur.id ? 'on' : ''}" data-id="${esc(m.id)}"><b>${esc(m.id)}</b><div style="flex:1">${esc(m.name)}<br><small>${esc(m.grp)}</small></div><span class="tag ${RK[m.risk] || ''}">${esc(m.risk)}</span></div>`).join('')}</div>
    <div class="detail panel">${cur ? `<header><h2>Điều ${esc(cur.id)} – ${esc(cur.name)}</h2><span class="sp"></span><span class="tag ${RK[cur.risk] || ''}">Rủi ro ${esc(cur.risk)}</span>${cur.hasPcc ? '<span class="tag p1">PCC sửa đổi</span>' : ''}</header>
      <div class="row"><button class="btn sm" data-ft="en">Toàn văn EN</button><button class="btn sm" data-ft="vi">Toàn văn VI</button><button class="btn sm pri" data-ai id="ask">Hỏi AI về điều này</button></div>
      <div class="kv">${FIELDS.filter(f => cur[f[0]] && !/^Không có (quyền|nghĩa vụ) riêng nổi bật/.test(cur[f[0]])).map(f => `<div>${f[1]}</div><div>${esc(cur[f[0]])}</div>`).join('')}</div>` : '<div class="empty">Không có điều phù hợp.</div>'}</div></div>`;
    const qi = A.$('#q', box); qi.oninput = e => { q = e.target.value; clearTimeout(box._t); box._t = setTimeout(async () => { await paint(box); const j = A.$('#q', box); j.focus(); j.setSelectionRange(j.value.length, j.value.length); }, 250); };
    box.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { risk = b.dataset.r; paint(box); });
    A.$('#pcc', box).onclick = () => { pccOnly = !pccOnly; paint(box); };
    A.$('#grp', box).onchange = e => { grp = e.target.value; paint(box); };
    box.querySelectorAll('.it').forEach(i => i.onclick = () => { sel = i.dataset.id; A.ls.set('mx.sel', sel); paint(box); });
    box.querySelectorAll('[data-ft]').forEach(b => b.onclick = () => clauseText(cur.id, b.dataset.ft));
    const ask = A.$('#ask', box); if(ask) ask.onclick = () => { A.pendingQuery = `Điều ${cur.id} (${cur.name}): LILAMA cần lưu ý gì, thời hạn nào, PCC thay đổi gì so với GCC?`; A.pendingAsk = true; A.go('tra-cuu'); };
    return;
  }
  const an = await A.json('analysis.json');
  if(tab === 'trap'){
    box.innerHTML = `<div class="grid">${an.traps.map(t => `<section class="panel c6"><header><span class="tag ${/RẤT/.test(t.lvl) ? 'red' : 'och'}">${esc(t.lvl)}</span><h2>${esc(t.n)}. ${esc(t.topic)}</h2></header>
      <div class="kv"><div>EVN thay đổi gì</div><div>${esc(t.change)}</div><div>Rủi ro LILAMA</div><div>${esc(t.risk)}</div><div>Lập luận bảo vệ</div><div>${esc(t.defend)}</div><div>Hành động bắt buộc</div><div><b>${esc(t.act)}</b></div><div>Căn cứ claim/EOT</div><div>${esc(t.base)}</div></div></section>`).join('')}</div>`;
    return;
  }
  if(tab === 'dl'){
    box.innerHTML = `<div class="grid"><section class="panel c7"><header><h2>Lịch mốc Notice / claim / thanh toán</h2></header><div class="tbox"><table class="stack"><thead><tr><th>Điều khoản</th><th>Sự kiện</th><th>Thời hạn</th><th>Phải làm</th><th>Rủi ro nếu lỡ</th></tr></thead><tbody>${an.deadlines.map(d => `<tr><td data-l="Điều"><span class="tag teal">${esc(d.ref)}</span></td><td data-l="Sự kiện">${esc(d.evt)}</td><td data-l="Thời hạn"><b>${esc(d.limit)}</b></td><td data-l="Phải làm"><small>${esc(d.todo)}</small></td><td data-l="Rủi ro"><small>${esc(d.risk)}</small></td></tr>`).join('')}</tbody></table></div></section>
    <section class="panel c5"><header><h2>Thời hạn bắt buộc & mẫu Notice</h2></header>${an.deadlines16.map(d => `<details style="border-bottom:1px solid var(--line);padding:6px 0"><summary><span class="tag och">${esc(d.limit)}</span> ${esc(d.mech)}</summary><p style="margin:6px 0">${esc(d.todo)}</p>${d.tpl && d.tpl.length > 20 ? `<div class="src">${esc(d.tpl)}</div>` : ''}</details>`).join('')}
    <h3>Khung nội dung Notice</h3>${an.noticeFrames.map(n => `<details style="padding:4px 0"><summary>${esc(n.type)}</summary><div class="src">${esc(n.content)}</div></details>`).join('')}</section></div>`;
    return;
  }
  if(tab === 'shield'){
    box.innerHTML = `<div class="grid"><section class="panel c5"><header><h2>Điều khoản bảo vệ LILAMA</h2></header><table class="stack"><tbody>${an.shields.map(s => `<tr><td data-l="Điều"><b>${esc(s.clause)}</b></td><td data-l="Ý nghĩa"><small>${esc(s.meaning)}</small><br><small><b>Dùng:</b> ${esc(s.use)}</small></td></tr>`).join('')}</tbody></table></section>
    <section class="panel c7"><header><h2>Playbook claim/EOT & dự báo tranh chấp</h2></header><div class="tbox"><table class="stack"><thead><tr><th>Tình huống</th><th>Điều khoản</th><th>Relief</th><th>Chứng cứ</th><th>Lập luận</th></tr></thead><tbody>${an.playbook.map(p => `<tr><td data-l="Tình huống"><b>${esc(p.case)}</b></td><td data-l="Điều"><small>${esc(p.clause)}</small></td><td data-l="Relief"><small>${esc(p.relief)}</small></td><td data-l="Chứng cứ"><small>${esc(p.evid)}</small></td><td data-l="Lập luận"><small>${esc(p.argue)}</small></td></tr>`).join('')}</tbody></table></div>
    <h3>Tổng quan bẫy & mức rủi ro (cẩm nang)</h3><div class="tbox" style="max-height:320px"><table><tbody>${an.trapOverview.map(t => `<tr><td>${esc(t.clause)}</td><td><small>${esc(t.risk)}</small></td><td><span class="tag ${/RẤT/.test(t.lvl) ? 'red' : /CAO/.test(t.lvl) ? 'och' : ''}">${esc(t.lvl)}</span></td></tr>`).join('')}</tbody></table></div></section></div>`;
    return;
  }
  if(tab === 'diff'){
    box.innerHTML = `<div class="tbox" style="max-height:720px"><table class="stack"><thead><tr><th>Điều</th><th>Tên PCC</th><th>Loại sửa</th><th>Mức rủi ro</th><th>Ý nghĩa thực tế</th><th>PCC sửa – nội dung</th></tr></thead><tbody>${an.pccdiff.map(d => `<tr><td data-l="Điều"><b>${esc(d.id)}</b></td><td data-l="Tên">${esc(d.name)}</td><td data-l="Loại"><span class="tag teal">${esc(d.type)}</span><br><small>${esc(d.who)}</small></td><td data-l="Rủi ro"><span class="tag ${RK[d.lvl] || ''}">${esc(d.lvl)}</span></td><td data-l="Ý nghĩa"><small>${esc(d.mean)}</small></td><td data-l="PCC"><small>${esc(d.pcc)}</small></td></tr>`).join('')}</tbody></table></div>`;
    return;
  }
  if(tab === 'cd'){
    const C = A.data.contract;
    box.innerHTML = `<section class="panel"><header><h2>Dữ liệu hợp đồng (Contract Data – PCC phần A)</h2></header><div class="tbox"><table class="stack"><thead><tr><th>Điều</th><th>Dữ liệu</th><th>Giá trị</th></tr></thead><tbody>${C.cdata.map(r => `<tr><td data-l="Điều"><b>${esc(r.ref)}</b></td><td data-l="Dữ liệu">${esc(r.item)}</td><td data-l="Giá trị">${esc(r.val || '—')}</td></tr>`).join('')}</tbody></table></div></section>`;
    return;
  }
  if(tab === 'gl'){
    box.innerHTML = `<section class="panel"><div class="tbox"><table class="stack"><thead><tr><th>Thuật ngữ</th><th>Nghĩa</th><th>Giải thích</th></tr></thead><tbody>${an.glossary.map(g => `<tr><td data-l="Thuật ngữ"><b>${esc(g.term)}</b></td><td data-l="Nghĩa">${esc(g.mean)}</td><td data-l="Giải thích"><small>${esc(g.explain)}</small></td></tr>`).join('')}</tbody></table></div></section>`;
  }
}
A.register('ma-tran', {render(el){
  if(A.ctx && A.ctx.tab) tab = A.ctx.tab;
  el.innerHTML = `<div class="vhead"><div><h1>Ma trận hợp đồng</h1><p>230 điều/tiểu khoản: quyền – nghĩa vụ – vi phạm – claim/EOT, 25 bẫy, thời hạn, lá chắn. Mỗi điều mở được toàn văn PCC (ưu tiên) và GCC, tiếng Anh và tiếng Việt.</p></div></div><div class="tabs">${TABS.map(t => `<button class="tab ${tab === t[0] ? 'on' : ''}" data-t="${t[0]}">${t[1]}</button>`).join('')}</div><div id="tb"><div class="loading">Đang tải ma trận…</div></div>`;
  const box = A.$('#tb', el);
  el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tab = b.dataset.t; A.ls.set('mx.tab', tab); el.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('on', x === b)); box.innerHTML = '<div class="loading">Đang tải…</div>'; paint(box); });
  paint(box);
}});
}
