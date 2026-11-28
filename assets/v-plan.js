{
const A = App, esc = A.esc;
const TABS = [['todo','Việc cần làm'],['ms','Mốc PL3'],['pl4','Hồ sơ trình PL4'],['claim','Sổ Notice / Claim / EOT'],['eot','Căn cứ xin EOT'],['p369','Kế hoạch 30/60/90']];
const ownerSide = n => /Owner|TP\.|Site handover|To get Approval|Approval of|SELF-USE|Power Receiving|Receiving main fuel/i.test(n) ? 'CĐT' : 'Nhà thầu';
let tab = A.ls.get('plan.tab', 'todo'), filt = 'open', cat = '', q = '';

function todoView(box){
  const T = A.tasks().filter(t => !t.recur || true);
  const cats = [...new Set(T.map(t => t.cat))].sort();
  const today = A.today();
  const rows = T.filter(t => {
    const st = A.status(t.due, t.done, 14);
    if(cat && t.cat !== cat) return false;
    if(q && !(t.title + ' ' + (t.ref || '') + ' ' + (t.note || '')).toLowerCase().includes(q)) return false;
    if(filt === 'open') return !t.done && (t.due || t.need);
    if(filt === 'over') return st === 'over';
    if(filt === 'd30') return !t.done && t.due && A.diff(today, t.due) <= 30;
    if(filt === 'd90') return !t.done && t.due && A.diff(today, t.due) <= 90;
    if(filt === 'need') return !t.done && !t.due;
    if(filt === 'done') return t.done;
    return true;
  }).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
  const cnt = k => T.filter(t => { const st = A.status(t.due, t.done, 14); return k === 'over' ? st === 'over' : k === 'need' ? (!t.done && !t.due) : k === 'done' ? t.done : false; }).length;
  box.innerHTML = `<div class="row" style="margin-bottom:10px">
    <div class="chips">${[['open','Đang mở'],['over',`Quá hạn (${cnt('over')})`],['d30','30 ngày tới'],['d90','90 ngày tới'],['need',`Thiếu ngày gốc (${cnt('need')})`],['done',`Đã xong (${cnt('done')})`],['all','Tất cả']].map(f => `<button class="chip ${filt === f[0] ? 'on' : ''}" data-f="${f[0]}">${f[1]}</button>`).join('')}</div>
    <span style="flex:1"></span><select class="f" id="cat" style="width:auto"><option value="">Mọi nhóm</option>${cats.map(c => `<option ${c === cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
    <input class="f" id="tq" placeholder="Lọc việc…" style="width:200px" value="${esc(q)}"><button class="btn" id="bulk" title="Dùng khi bắt đầu dùng hệ thống: đánh dấu các việc đã làm trong quá khứ">✓ Đánh dấu xong hàng loạt</button><button class="btn pri" id="addt">+ Thêm việc</button></div>
  <div class="tbox"><table class="stack"><thead><tr><th style="width:30px">✓</th><th>Hạn</th><th>Việc phải làm</th><th>Nhóm</th><th>Căn cứ</th><th>Cách báo / nộp CĐT</th></tr></thead><tbody>
  ${rows.map(t => { const st = A.status(t.due, t.done, 14); return `<tr class="${st}">
    <td><input type="checkbox" data-k="${esc(t.src === 'user' ? 'u:' + t.id : A.stateKey(t.key))}" ${t.done ? 'checked' : ''} aria-label="Đánh dấu xong"></td>
    <td class="dt" data-l="Hạn"><b>${t.due ? A.fmt(t.due) : (t.need ? 'Cần ' + t.need : (t.timing || '—'))}</b><br><small>${t.due ? esc(A.rel(t.due)) : ''}${t.recurLabel ? ' · ' + t.recurLabel : ''}</small></td>
    <td data-l="Việc">${esc(t.title)}${t.note ? `<br><small>${esc(t.note)}</small>` : ''}${t.src === 'user' ? ` <button class="btn sm ghost danger" data-del="${esc(t.id)}" aria-label="Xóa">✕</button>` : ''}</td>
    <td data-l="Nhóm"><span class="tag ${st === 'over' ? 'red' : st === 'soon' ? 'och' : ''}">${esc(t.cat || '')}</span></td>
    <td data-l="Căn cứ"><small>${esc(t.ref || '')}</small></td><td data-l="Báo CĐT"><small>${esc(t.how || '')}</small></td></tr>`; }).join('') || '<tr><td colspan="6"><div class="empty">Không có việc phù hợp bộ lọc.</div></td></tr>'}
  </tbody></table></div>
  <p class="note">Nguồn việc: mốc PL3, danh mục hồ sơ PL4, các thời hạn trong PCC (4.4, 4.9, 5.9, 7.4, 7.9, 8.3, 14.4…), PL6, PL7 và việc phòng tự thêm. Việc định kỳ hiển thị kỳ hiện tại – đánh dấu xong để chuyển kỳ sau.</p>`;
  box.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { filt = b.dataset.f; todoView(box); });
  A.$('#cat', box).onchange = e => { cat = e.target.value; todoView(box); };
  A.$('#tq', box).oninput = e => { q = e.target.value.toLowerCase(); clearTimeout(box._t); box._t = setTimeout(() => { todoView(box); const i = A.$('#tq', box); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 300); };
  box.querySelectorAll('[data-k]').forEach(c => c.onchange = async () => {
    const k = c.dataset.k;
    try{ if(k.startsWith('u:')) await A.patch('tasks', k.slice(2), {done:c.checked}); else await A.toggleDone(k, c.checked); }catch(e){ c.checked = !c.checked; }
  });
  box.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if(await A.confirm('Xóa việc này?')) A.del('tasks', b.dataset.del); });
  A.$('#bulk', box).onclick = () => {
    const m = A.modal({title:'Đánh dấu xong hàng loạt', body:`<p>Đánh dấu <b>đã xong</b> mọi việc (từ PL3, PL4, PCC) có hạn <b>trước</b> ngày dưới đây mà chưa tích. Việc định kỳ và việc phòng tự thêm không bị ảnh hưởng.</p><label class="fl"><span>Trước ngày</span><input class="f" type="date" id="bd" value="${A.today()}"></label><p class="mut" id="bn"></p>`, foot:`<button class="btn" data-x>Hủy</button><button class="btn pri" data-ok>Đánh dấu</button>`});
    const pick = () => A.tasks().filter(t => !t.done && !t.recur && t.src !== 'user' && t.due && t.due < A.$('#bd', m.el).value);
    const upd = () => { A.$('#bn', m.el).textContent = pick().length + ' việc sẽ được đánh dấu.'; }; upd(); A.$('#bd', m.el).oninput = upd;
    A.$('[data-ok]', m.el).onclick = async () => { const L = pick(); const b = A.$('[data-ok]', m.el); b.disabled = true; try{ for(let i = 0; i < L.length; i++){ b.textContent = `Đang lưu ${i + 1}/${L.length}…`; await A.toggleDone(A.stateKey(L[i].key), true); await new Promise(r => setTimeout(r, 120)); } m.close(); A.toast(`Đã đánh dấu ${L.length} việc`); }catch(e){ b.disabled = false; b.textContent = 'Thử lại'; } };
  };
  A.$('#addt', box).onclick = () => {
    const m = A.modal({title:'Thêm việc theo dõi', body:`<div class="form"><label class="fl w3"><span>Việc</span><input class="f" name="title" required></label>
      <label class="fl"><span>Hạn</span><input class="f" type="date" name="due"></label><label class="fl"><span>Nhóm</span><input class="f" name="cat" list="cats" value="Khác"><datalist id="cats">${cats.map(c => `<option>${esc(c)}</option>`).join('')}</datalist></label>
      <label class="fl"><span>Căn cứ</span><input class="f" name="ref" placeholder="VD: PCC 4.4, công văn số…"></label><label class="fl w3"><span>Cách báo CĐT / ghi chú</span><input class="f" name="how"></label></div>`,
      foot:`<button class="btn" data-x>Hủy</button><button class="btn pri" data-ok>Lưu</button>`});
    A.$('[data-ok]', m.el).onclick = async () => { const f = A.formData(m.el); if(!f.title) return A.toast('Nhập tên việc'); try{ await A.save('tasks', null, {...f, done:false}); m.close(); }catch(e){} };
  };
}
function msView(box){
  const ms = A.data.contract.milestones; const today = A.today();
  box.innerHTML = `<div class="tbox"><table class="stack"><thead><tr><th>#</th><th>Mốc</th><th>So với CD</th><th>Bắt đầu</th><th>Kết thúc</th><th>Bên chịu</th><th>Tình trạng</th></tr></thead><tbody>
  ${ms.map(m => { const d = m.end || m.start; const own = /^\d/.test(m.code) ? ownerSide(m.name) : ''; const st = d ? (d < today ? 'done' : A.status(d, false, 60)) : '';
    return /^\d/.test(m.code) ? `<tr class="${st === 'soon' ? 'soon' : ''}"><td data-l="#">${esc(m.code)}</td><td data-l="Mốc">${esc(m.name)}</td><td data-l="So với CD"><small>${esc(m.rel.replace(/\n/g, ' '))}</small></td><td class="dt" data-l="Bắt đầu">${A.fmt(m.start)}</td><td class="dt" data-l="Kết thúc">${A.fmt(m.end)}</td>
    <td data-l="Bên chịu"><span class="tag ${own === 'CĐT' ? 'och' : 'teal'}">${own}</span></td><td data-l="Tình trạng"><small>${d ? (d < today ? 'Đã qua' : A.rel(d)) : ''}</small></td></tr>` : `<tr><td></td><td colspan="6"><small>${esc(m.name)}</small></td></tr>`; }).join('')}</tbody></table></div>
  <p class="note">Mốc gắn nhãn “CĐT” là nghĩa vụ/điểm giao của Chủ đầu tư (bàn giao mặt bằng, phê duyệt TKKT, cấp khí, nước thô, ống CW, hơi tự dùng…). Nếu CĐT trễ và ảnh hưởng đường găng: gửi Notice 20.2.1 trong 28 ngày (căn cứ PCC 8.5(c)).</p>`;
}
function pl4View(box){
  const T = A.tasks().filter(t => t.src === 'pl4');
  box.innerHTML = `<div class="tbox"><table class="stack"><thead><tr><th>✓</th><th>Hồ sơ</th><th>Số bản</th><th>Thời điểm (PL4)</th><th>Mục đích</th><th>Hạn tính được</th></tr></thead><tbody>
  ${T.map(t => { const st = A.status(t.due, t.done, 14); return `<tr class="${st}"><td><input type="checkbox" data-k="${t.key}" ${t.done ? 'checked' : ''} aria-label="Đã nộp"></td><td data-l="Hồ sơ">${esc(t.title)}</td><td data-l="Số bản">${esc(t.copies)}</td><td data-l="Thời điểm">${esc(t.timing)}</td><td data-l="Mục đích"><span class="tag ${t.purpose === 'A' ? 'teal' : ''}">${esc(t.purpose || '—')}</span></td><td class="dt" data-l="Hạn">${t.due ? `<b>${A.fmt(t.due)}</b><br><small>${esc(A.rel(t.due))}</small>` : `<small>${t.need ? 'Cần nhập ' + t.need : 'Theo sự kiện/CDSS'}</small>`}</td></tr>`; }).join('')}</tbody></table></div>
  <p class="note">P = bản in, R = bản sao chép, E = bản điện tử. ED = sau ngày hiệu lực; CD = ngày khởi công; CDSS = theo lịch nộp hồ sơ của nhà thầu; PA = trước nghiệm thu tạm. A = phê duyệt, I = thông tin, R = lưu. Chi tiết chốt tại KOM (PL4 ghi chú 4).</p>`;
  box.querySelectorAll('[data-k]').forEach(c => c.onchange = async () => { try{ await A.toggleDone(c.dataset.k, c.checked); }catch(e){ c.checked = !c.checked; } });
}
function claimView(box){
  const C = A.list('claims').slice().sort((a, b) => (b.aware || '').localeCompare(a.aware || ''));
  box.innerHTML = `<div class="row" style="margin-bottom:10px"><p class="mut" style="margin:0;flex:1">Ghi lại mọi sự kiện có thể làm phát sinh tiền/EOT ngay khi biết. Hệ thống tự tính hạn Notice (28 ngày; sự kiện bất thường 14 ngày) và hồ sơ chi tiết (84 ngày) – GCC 20.2, 18.2.</p><button class="btn pri" id="addc">+ Ghi sự kiện</button></div>
  <div class="tbox"><table class="stack"><thead><tr><th>Sự kiện</th><th>Ngày biết</th><th>Hạn Notice</th><th>Notice đã gửi</th><th>Hạn hồ sơ chi tiết</th><th>Căn cứ</th><th></th></tr></thead><tbody>
  ${C.map(c => { const nd = A.addDays(c.aware, c.kind === 'exceptional' ? 14 : 28), fd = A.addDays(c.aware, 84); const sn = c.noticeDate ? 'done' : A.status(nd, false, 7), sf = c.fullDate ? 'done' : A.status(fd, false, 14);
    return `<tr class="${c.closed ? 'done' : ''}"><td data-l="Sự kiện"><b>${esc(c.title)}</b><br><small>${esc(c.desc || '')}</small></td><td class="dt" data-l="Ngày biết">${A.fmt(c.aware)}</td>
    <td class="dt" data-l="Hạn Notice"><span class="tag ${sn === 'over' ? 'red' : sn === 'soon' ? 'och' : sn === 'done' ? 'ok' : ''}">${A.fmt(nd)}</span><br><small>${c.noticeDate ? '' : esc(A.rel(nd))}</small></td>
    <td class="dt" data-l="Đã gửi">${c.noticeDate ? A.fmt(c.noticeDate) + '<br><small>' + esc(c.noticeRef || '') + '</small>' : '—'}</td>
    <td class="dt" data-l="Hồ sơ chi tiết"><span class="tag ${sf === 'over' ? 'red' : sf === 'soon' ? 'och' : sf === 'done' ? 'ok' : ''}">${A.fmt(fd)}</span><br><small>${c.fullDate ? 'Đã nộp ' + A.fmt(c.fullDate) : esc(A.rel(fd))}</small></td>
    <td data-l="Căn cứ"><small>${esc(c.basis || '')}</small></td><td><button class="btn sm" data-ed="${esc(c.id)}">Sửa</button> <button class="btn sm" data-ai data-draft="${esc(c.id)}">Soạn Notice</button></td></tr>`; }).join('') || '<tr><td colspan="7"><div class="empty">Chưa có sự kiện nào. Ví dụ: CĐT chậm phê duyệt TKKT đợt 1 quá 30/11/2026; chậm bàn giao mặt bằng 01/01/2027.</div></td></tr>'}</tbody></table></div>`;
  A.$('#addc', box).onclick = () => editClaim();
  box.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => editClaim(A.byId('claims', b.dataset.ed)));
  box.querySelectorAll('[data-draft]').forEach(b => b.onclick = () => draftNotice(A.byId('claims', b.dataset.draft)));
}
function editClaim(c = {}){
  const P = A.data.plan;
  const m = A.modal({title:c.id ? 'Sửa sự kiện' : 'Ghi sự kiện claim/EOT', body:`<div class="form">
    <label class="fl w3"><span>Sự kiện</span><input class="f" name="title" value="${esc(c.title || '')}"></label>
    <label class="fl"><span>Ngày biết / lẽ ra biết</span><input class="f" type="date" name="aware" value="${esc(c.aware || A.today())}"></label>
    <label class="fl"><span>Loại</span><select class="f" name="kind"><option value="claim">Khiếu nại tiền/EOT (20.2 – 28 ngày)</option><option value="exceptional" ${c.kind === 'exceptional' ? 'selected' : ''}>Sự kiện bất thường (18.2 – 14 ngày)</option></select></label>
    <label class="fl"><span>Căn cứ</span><input class="f" name="basis" list="eotb" value="${esc(c.basis || '')}"><datalist id="eotb">${P.eot.map(e => `<option value="${esc(e[2] + ' – ' + e[1])}">`).join('')}</datalist></label>
    <label class="fl w3"><span>Mô tả & ảnh hưởng (chi phí, đường găng)</span><textarea class="f" name="desc">${esc(c.desc || '')}</textarea></label>
    <label class="fl"><span>Ngày gửi Notice</span><input class="f" type="date" name="noticeDate" value="${esc(c.noticeDate || '')}"></label>
    <label class="fl"><span>Số Notice/công văn</span><input class="f" name="noticeRef" value="${esc(c.noticeRef || '')}"></label>
    <label class="fl"><span>Ngày nộp hồ sơ chi tiết</span><input class="f" type="date" name="fullDate" value="${esc(c.fullDate || '')}"></label>
    <label class="fl"><span>Đã đóng</span><input type="checkbox" name="closed" ${c.closed ? 'checked' : ''}></label></div>`,
    foot:`${c.id ? '<button class="btn danger" data-del>Xóa</button>' : ''}<span style="flex:1"></span><button class="btn" data-x>Hủy</button><button class="btn pri" data-ok>Lưu</button>`});
  A.$('[data-ok]', m.el).onclick = async () => { const f = A.formData(m.el); if(!f.title || !f.aware) return A.toast('Nhập sự kiện và ngày biết'); try{ await A.save('claims', c.id || null, {...c, ...f}); m.close(); }catch(e){} };
  const d = A.$('[data-del]', m.el); if(d) d.onclick = async () => { if(await A.confirm('Xóa sự kiện này?')){ await A.del('claims', c.id); m.close(); } };
}
async function draftNotice(c){
  const sample = await claude.use('sample').catch(() => null);
  if(!sample) return A.toast('Tính năng soạn thảo AI chưa khả dụng trong chế độ xem này.');
  const m = A.modal({title:'Dự thảo Notice (tiếng Anh)', wide:true, body:`<div class="ans" id="out">Đang soạn…</div><p class="note">Bản nháp do AI soạn từ thông tin sự kiện – kiểm tra căn cứ, số liệu, người ký trước khi phát hành (PCC 1.3: email trước, bản ký gửi chính thức).</p>`, foot:`<button class="btn" id="cp">Sao chép</button><button class="btn pri" data-x>Đóng</button>`});
  const out = A.$('#out', m.el), ac = new AbortController();
  const prompt = `You draft formal contract notices for the EPC Contractor (POWERCHINA–LILAMA Consortium) under EPC Contract No. 10/2026/QT2-EVNPMB2-PC-LILAMA for Quang Trach II LNG Thermal Power Plant, Owner: Vietnam Electricity represented by EVNPMB2. Conditions: FIDIC Silver Book 2017 GCC as amended by PCC; PCC 1.3 requires written communication (email first, then official copy by post/hand); English language.
Write a concise Notice letter in English. Heading "NOTICE UNDER SUB-CLAUSE ${c.kind === 'exceptional' ? '18.2 [Notice of an Exceptional Event]' : '20.2.1 [Notice of Claim]'}". Include: reference line, the event/circumstance, the date the Contractor became aware (${c.aware}), contractual basis (${c.basis || 'to be confirmed'}), statement that the Contractor considers itself entitled to Extension of Time and/or additional payment, reservation of rights, commitment to submit the fully detailed Claim within 84 days under Sub-Clause 20.2.4 and to keep contemporary records (20.2.3), request for Owner's acknowledgement. Use placeholders in [brackets] for unknown names, numbers and dates. No commentary outside the letter.
Event: ${c.title}
Details: ${c.desc || '(none)'}`;
  try{ const r = await sample(prompt, {signal:ac.signal, onText:({text}) => { out.textContent = text; }}); out.textContent = r.text; }catch(e){ out.textContent = 'Không soạn được: ' + (e.message || e.code); }
  A.$('#cp', m.el).onclick = () => navigator.clipboard.writeText(out.textContent).then(() => A.toast('Đã sao chép'), () => A.toast('Không sao chép được – hãy bôi đen và copy'));
}
async function eotView(box){
  const P = A.data.plan, an = await A.json('analysis.json');
  box.innerHTML = `<div class="grid"><section class="panel c5"><header><h2>Căn cứ xin gia hạn (EOT)</h2></header><table><tbody>${P.eot.map(e => `<tr><td style="width:84px"><span class="tag teal">${esc(e[0])}</span></td><td>${esc(e[1])}<br><small>${esc(e[2])}</small></td></tr>`).join('')}</tbody></table>
  <div class="note">Mọi EOT phải qua chuỗi: Sự kiện → (8.4 cảnh báo sớm) → Notice 20.2.1 ≤28 ngày → hồ sơ đương thời → hồ sơ chi tiết ≤84 ngày → 3.5 thỏa thuận/xác định → PCC 21 (thương lượng 30 ngày → VIAC). Thời gian CĐT xem xét NTP bổ sung/thay thế KHÔNG là căn cứ EOT (PCC 4.4).</div></section>
  <section class="panel c7"><header><h2>30 tình huống claim/EOT thường gặp</h2><span class="sp"></span><span class="mut">Ma trận – bảng 06</span></header><div class="tbox" style="max-height:620px"><table class="stack"><thead><tr><th>Tình huống</th><th>Căn cứ</th><th>LILAMA phải làm</th><th>Notice/thời hạn</th></tr></thead><tbody>${an.scenarios.map(s => `<tr><td data-l="Tình huống"><b>${esc(s.evt)}</b><br><small>EOT: ${esc(s.eot)} · Tiền: ${esc(s.money)}</small></td><td data-l="Căn cứ"><small>${esc(s.base)}</small></td><td data-l="Phải làm"><small>${esc(s.todo)}</small></td><td data-l="Thời hạn"><small>${esc(s.notice)}</small></td></tr>`).join('')}</tbody></table></div></section></div>`;
}
async function p369View(box){
  const an = await A.json('analysis.json');
  box.innerHTML = `<div class="tbox"><table class="stack"><thead><tr><th>✓</th><th>Giai đoạn</th><th>Hành động</th><th>Điều khoản</th><th>Ưu tiên</th></tr></thead><tbody>${an.plan306090.map((p, i) => { const k = 'p369-' + i, d = A.done(k); return `<tr class="${d ? 'done' : ''}"><td><input type="checkbox" data-k="${k}" ${d ? 'checked' : ''} aria-label="Xong"></td><td data-l="Giai đoạn"><span class="tag teal">${esc(p.phase)}</span></td><td data-l="Hành động">${esc(p.act)}</td><td data-l="Điều khoản"><small>${esc(p.clause)}</small></td><td data-l="Ưu tiên">${esc(p.prio)}</td></tr>`; }).join('')}</tbody></table></div>`;
  box.querySelectorAll('[data-k]').forEach(c => c.onchange = async () => { try{ await A.toggleDone(c.dataset.k, c.checked); }catch(e){ c.checked = !c.checked; } });
}
const VIEWS = {todo:todoView, ms:msView, pl4:pl4View, claim:claimView, eot:eotView, p369:p369View};
A.register('ke-hoach', {render(el){
  el.innerHTML = `<div class="vhead"><div><h1>Kế hoạch & việc tổng thầu phải làm</h1><p>Hạn được tính từ mốc PL3, PL4 và các điều khoản PCC theo ngày gốc trong Cài đặt (⚙). Đánh dấu xong để hệ thống ngừng nhắc.</p></div></div>
  <div class="tabs" role="tablist">${TABS.map(t => `<button class="tab ${tab === t[0] ? 'on' : ''}" data-t="${t[0]}">${t[1]}</button>`).join('')}</div><div id="tb"></div>`;
  const box = A.$('#tb', el);
  const paint = () => VIEWS[tab](box);
  el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tab = b.dataset.t; A.ls.set('plan.tab', tab); el.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('on', x === b)); paint(); });
  paint();
  const off = A.onChange(() => { if(A.idle()) paint(); });
  return off;
}});
}
