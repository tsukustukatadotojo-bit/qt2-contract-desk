{
const A = App, esc = A.esc;
const PRESETS = ['Những điểm CĐT đã chấp nhận đề xuất của liên danh trong thương thảo?', 'Biên bản thương thảo khác gì so với PL7 về giải ngân tiền giữ lại?', 'Hạn gia hạn bảo lãnh tạm ứng và hậu quả nếu không gia hạn?', 'Hồ sơ năng lực nhà thầu phụ thiết bị gồm những gì, nộp khi nào?', 'Điều kiện và chứng từ để được thanh toán hàng nhập khẩu khi giao đến công trường?', 'Mức phạt chậm tiến độ và trần phạt?', 'Khi CĐT chậm phê duyệt bản vẽ, LILAMA làm gì để xin EOT?', 'Bảo hiểm CAR/EAR: ai mua, thời hạn, khi nào phải trình dự thảo?', 'Thuế nhập khẩu vật tư trong nước sản xuất được xử lý thế nào?', 'Phân chia công việc giữa POWERCHINA và LILAMA?'];
const GROUPS = [[1,'Phụ lục'],[2,'Thương thảo'],[3,'Điều kiện HĐ'],[6,'HSMT & làm rõ'],[5,'Tài liệu tải lên'],[4,'Ma trận']];
let prios = A.ls.get('ask.prios2', [1,2,3,4,5,6]);
A.register('tra-cuu', {async render(el){
  el.innerHTML = `<div class="vhead"><div><h1>Tra cứu & hỏi đáp hợp đồng</h1><p>Tìm tức thì trong toàn bộ Phụ lục, Điều kiện HĐ (Anh – Việt), ma trận và tài liệu đã tải lên; hoặc hỏi AI – câu trả lời luôn kèm trích dẫn nguồn theo thứ tự ưu tiên Phụ lục → Thương thảo → ĐKHĐ.</p></div></div>
  <form class="panel" id="f" style="margin-bottom:12px"><div class="row"><input class="f" id="q" style="flex:1;min-width:240px" placeholder="Nhập câu hỏi hoặc từ khóa: “hạn BLTU”, “4.4 nhà thầu phụ”, “PL9 thuế”…" autocomplete="off"><button class="btn" type="submit">Tìm</button><button class="btn pri" type="button" data-ai id="ai">Hỏi AI (có trích dẫn)</button></div>
  <div class="row"><span class="mut">Nguồn:</span><div class="chips" id="pr">${GROUPS.map(g => `<button type="button" class="chip ${prios.includes(g[0]) ? 'on' : ''}" data-p="${g[0]}">${g[1]}</button>`).join('')}</div><span class="mut" id="st">Đang nạp chỉ mục…</span><button type="button" class="btn sm" id="hsmt" title="Toàn văn yêu cầu kỹ thuật HSMT – khoảng 4,7 MB">+ Nạp toàn văn HSMT (P2CVII S1–S10)</button></div>
  <div class="chips">${PRESETS.map(p => `<button type="button" class="chip" data-q="${esc(p)}">${esc(p)}</button>`).join('')}</div></form>
  <div class="grid"><div class="c8 stack2"><section class="panel" id="ansP" hidden><header><h2>Trả lời</h2><span class="sp"></span><button class="btn sm" id="stop" hidden>Dừng</button><button class="btn sm" id="save" hidden>Lưu vào sổ hỏi đáp</button></header><div class="ans" id="ans"></div><div id="srcs"></div></section>
  <section class="panel"><header><h2>Kết quả tìm kiếm</h2><span class="sp"></span><span class="mut" id="cnt"></span></header><div id="res" class="stack2"><div class="empty">Nhập từ khóa để tìm. Gõ số điều (vd “14.7”) để nhảy tới điều khoản.</div></div></section></div>
  <section class="panel c4"><header><h2>Sổ hỏi đáp của phòng</h2></header><input class="f" id="hq" placeholder="Lọc câu hỏi đã lưu…"><ul class="ledger" id="hist"></ul></section></div>`;
  await App.script('assets/search.js');
  const S = A.Search;
  const qEl = A.$('#q', el), st = A.$('#st', el);
  const hb = A.$('#hsmt', el); const showSt = () => { st.textContent = `${S.docs.length.toLocaleString('vi-VN')} đoạn văn bản đã lập chỉ mục`; hb.hidden = S.hsmt; };
  hb.onclick = async () => { hb.disabled = true; hb.textContent = 'Đang nạp HSMT…'; try{ await S.loadHsmt(); showSt(); doSearch(); }catch(e){ hb.textContent = 'Lỗi nạp – thử lại'; hb.disabled = false; } };
  S.load().then(() => { showSt(); if(qEl.value) doSearch(); }).catch(e => { st.textContent = 'Lỗi nạp chỉ mục: ' + e.message; });
  const doSearch = async () => {
    const q = qEl.value.trim(); if(!q) return; await S.load();
    const {hits, terms} = S.query(q, {limit:40, prios});
    A.$('#cnt', el).textContent = `${hits.length} đoạn liên quan nhất`;
    const by = {}; hits.forEach(h => (by[h.d.prio] = by[h.d.prio] || []).push(h));
    A.$('#res', el).innerHTML = hits.length ? [1,2,3,6,5,4].filter(p => by[p]).map(p => `<div><h3 style="margin:4px 0 6px"><span class="tag ${S.PRIO[p].cls}">${esc(S.PRIO[p].label)}</span></h3>${by[p].slice(0, p === 4 ? 6 : 10).map(h => `<div style="padding:8px 0;border-bottom:1px solid var(--line)"><div class="row"><b>${esc(h.d.title)}</b><span class="sp" style="flex:1"></span><button class="btn sm" data-o="${esc(h.d.id)}">Mở</button></div><small class="mut">${esc(h.d.file)}</small><div style="font-size:13.5px;margin-top:3px">${S.snippet(h.d.text, terms)}</div></div>`).join('')}</div>`).join('') : '<div class="empty">Không thấy đoạn phù hợp. Thử từ khóa khác hoặc tiếng Anh (vd “advance payment security”).</div>';
    A.$('#res', el).querySelectorAll('[data-o]').forEach(b => b.onclick = () => S.open(S.docs.find(d => d.id === b.dataset.o)));
    /* also search the full text of files in the Drive library (Part V, scans after OCR, uploads…) */
    const L = window.QT2_LIB;
    if(L && L.ok){
      const box = document.createElement('div'); box.innerHTML = `<h3 style="margin:10px 0 6px"><span class="tag teal">Thư viện Drive (Part I–V, tệp đã tải lên)</span></h3><div class="loading">Đang tìm trong thư viện…</div>`;
      A.$('#res', el).appendChild(box);
      try{
        await A.script('assets/v-lib.js');
        const r = await L.search(q); const H = (r && r.hits) || [];
        box.lastElementChild.outerHTML = H.length ? H.slice(0, 15).map(h => `<div style="padding:8px 0;border-bottom:1px solid var(--line)"><div class="row"><b>${esc(h.name)}</b>${h.page ? ` <span class="tag">tr. ${h.page}</span>` : ''}<span class="sp" style="flex:1"></span><button class="btn sm" data-pv="${esc(h.id)}">Xem</button></div><small class="mut">${esc(h.path || '')}</small>${h.snippet ? `<div style="font-size:13.5px;margin-top:3px">${esc(h.snippet.replace(/\[Trang \d+\]/g, ' '))}</div>` : ''}</div>`).join('') : '<p class="mut">Không có tệp nào trong thư viện chứa từ này.</p>';
        box.querySelectorAll('[data-pv]').forEach(b => b.onclick = () => { const h = H.find(x => x.id === b.dataset.pv); A.preview(h); });
      }catch(e){ box.lastElementChild.outerHTML = `<p class="mut">Không tìm được trong thư viện: ${esc(e.message || e.code || '')}</p>`; }
    }
  };
  let ac = null, last = null;
  const doAsk = async () => {
    const q = qEl.value.trim(); if(!q) return A.toast('Nhập câu hỏi');
    doSearch();
    const P = A.$('#ansP', el), out = A.$('#ans', el), srcs = A.$('#srcs', el); P.hidden = false; out.textContent = 'Đang tìm nguồn và soạn trả lời…'; srcs.innerHTML = '';
    A.$('#save', el).hidden = true; const stop = A.$('#stop', el); stop.hidden = false;
    ac && ac.abort(); ac = new AbortController(); stop.onclick = () => ac.abort();
    try{
      const r = await S.ask(q, {signal:ac.signal, onText:({text}) => { out.textContent = text; }});
      last = {q, ...r};
      S.renderAnswer(out, r.text, r.sources, S.open);
      const used = r.sources.map((d, i) => ({d, i})).filter(x => r.text.includes(`[S${x.i + 1}]`));
      srcs.innerHTML = used.length ? `<h3 style="margin-top:10px">Nguồn trích dẫn</h3><ul class="ledger">${used.map(x => `<li><span class="d"><span class="cite" style="cursor:default">S${x.i + 1}</span></span><span class="t">${esc(x.d.title)}<small>${esc(x.d.file)} · ${esc(S.PRIO[x.d.prio] ? S.PRIO[x.d.prio].label : '')}</small></span><button class="btn sm" data-i="${x.i}">Mở</button></li>`).join('')}</ul>` : '';
      srcs.querySelectorAll('[data-i]').forEach(b => b.onclick = () => S.open(r.sources[+b.dataset.i]));
      A.$('#save', el).hidden = !A.db;
    }catch(e){ out.textContent = e.name === 'AbortError' || e.code === 'aborted' ? 'Đã dừng.' : ('Không trả lời được: ' + (e.message || e.code) + (e.code === 'rate_limited' ? ' – thử lại sau ít phút.' : '')); }
    stop.hidden = true;
  };
  A.$('#save', el).onclick = async () => {
    if(!last) return;
    const src = last.sources.map((d, i) => ({n:i + 1, title:d.title, file:d.file, ref:d.ref, prio:d.prio, id:d.id})).filter(s => last.text.includes(`[S${s.n}]`));
    try{ await A.save('qa', null, {q:last.q, a:last.text, src}); A.toast('Đã lưu vào sổ hỏi đáp'); A.$('#save', el).hidden = true; }catch(e){}
  };
  A.$('#f', el).addEventListener('submit', e => { e.preventDefault(); doSearch(); });
  A.$('#ai', el).onclick = doAsk;
  el.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { qEl.value = b.dataset.q; A.noAI ? doSearch() : doAsk(); });
  el.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { const p = +b.dataset.p; prios = prios.includes(p) ? prios.filter(x => x !== p) : prios.concat(p); if(!prios.length) prios = [p]; A.ls.set('ask.prios2', prios); el.querySelectorAll('[data-p]').forEach(x => x.classList.toggle('on', prios.includes(+x.dataset.p))); doSearch(); });
  // history (subscribe while view open)
  let QA = [], hq = '';
  const paintHist = () => {
    const L = QA.filter(x => !hq || (x.q + ' ' + x.a).toLowerCase().includes(hq)).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    A.$('#hist', el).innerHTML = L.slice(0, 60).map(x => `<li><span class="d">${A.fmt((x.updatedAt || '').slice(0, 10))}</span><span class="t">${esc(x.q)}<small>${(x.src || []).length} nguồn</small></span><button class="btn sm" data-h="${esc(x.id)}">Xem</button></li>`).join('') || `<li><span></span><span class="mut">${A.db ? 'Chưa có câu hỏi được lưu.' : 'Đăng nhập để dùng sổ hỏi đáp chung.'}</span></li>`;
    A.$('#hist', el).querySelectorAll('[data-h]').forEach(b => b.onclick = async () => {
      const x = QA.find(y => y.id === b.dataset.h); await S.load();
      const sources = []; (x.src || []).forEach(s => { sources[s.n - 1] = S.docs.find(d => d.id === s.id) || {title:s.title, file:s.file, ref:s.ref, prio:s.prio, text:'(đoạn nguồn không còn trong chỉ mục)'}; });
      const m = A.modal({title:x.q, wide:true, body:`<div class="ans" id="ha"></div>`, foot:`<button class="btn danger" data-del>Xóa</button><span style="flex:1"></span><button class="btn pri" data-x>Đóng</button>`});
      S.renderAnswer(A.$('#ha', m.el), x.a, sources, S.open);
      A.$('[data-del]', m.el).onclick = async () => { if(await A.confirm('Xóa câu hỏi này khỏi sổ?')){ await A.del('qa', x.id); m.close(); } };
    });
  };
  A.$('#hq', el).oninput = e => { hq = e.target.value.toLowerCase(); paintHist(); };
  let unsub = null;
  const sub = () => { if(A.db && !unsub){ unsub = A.db.collection('qa').onSnapshot(s => { QA = s.docs.map(d => ({id:d.id, ...d.data()})); paintHist(); }, () => {}); } };
  sub(); paintHist();
  const off = A.onChange(sub);
  if(A.pendingQuery){ qEl.value = A.pendingQuery; A.pendingQuery = null; if(A.pendingAsk && !A.noAI){ A.pendingAsk = false; doAsk(); } else doSearch(); }
  return () => { off(); unsub && unsub(); ac && ac.abort(); };
}});
}
