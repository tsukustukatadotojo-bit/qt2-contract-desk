{
const A = App, esc = A.esc;
const TABS = [['todo','Việc cần làm'],['obl','Sổ nghĩa vụ HĐ'],['ms','Mốc PL3'],['pl4','Hồ sơ trình PL4'],['claim','Sổ Notice / Claim / EOT'],['eot','Căn cứ xin EOT'],['p369','Kế hoạch 30/60/90']];
const ownerSide = n => /Owner|TP\.|Site handover|To get Approval|Approval of|SELF-USE|Power Receiving|Receiving main fuel/i.test(n) ? 'CĐT' : 'Nhà thầu';
let tab = A.ls.get('plan.tab', 'todo'), filt = 'open', cat = '', q = '', party = A.ls.get('plan.party', '');
let of = {party:A.ls.get('obl.party', ''), cat:'', st:'', q:''};
const PCLS = {LILAMA:'teal', POWERCHINA:'och', 'Liên danh':''};

function todoView(box){
  const T = A.tasks().filter(t => !t.recur || true);
  const cats = [...new Set(T.map(t => t.cat))].sort();
  const today = A.today();
  const rows = T.filter(t => {
    const st = A.status(t.due, t.done, 14);
    if(cat && t.cat !== cat) return false;
    if(party && t.party && t.party !== party && !(party === 'LILAMA' && t.party === 'Liên danh')) return false;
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
    <span style="flex:1"></span><select class="f" id="pty" style="width:auto" title="Lọc theo bên thực hiện (LILAMA gồm cả việc chung của liên danh)"><option value="">Mọi bên</option>${['LILAMA','POWERCHINA','Liên danh'].map(p => `<option ${p === party ? 'selected' : ''}>${p}</option>`).join('')}</select><select class="f" id="cat" style="width:auto"><option value="">Mọi nhóm</option>${cats.map(c => `<option ${c === cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
    <input class="f" id="tq" placeholder="Lọc việc…" style="width:200px" value="${esc(q)}"><button class="btn" id="bulk" title="Dùng khi bắt đầu dùng hệ thống: đánh dấu các việc đã làm trong quá khứ">✓ Đánh dấu xong hàng loạt</button><button class="btn pri" id="addt">+ Thêm việc</button></div>
  <div class="tbox"><table class="stack"><thead><tr><th style="width:30px">✓</th><th>Hạn</th><th>Việc phải làm</th><th>Nhóm</th><th>Căn cứ</th><th>Cách báo / nộp CĐT</th></tr></thead><tbody>
  ${rows.map(t => { const st = A.status(t.due, t.done, 14); return `<tr class="${st}">
    <td><input type="checkbox" data-k="${esc(t.src === 'user' ? 'u:' + t.id : A.stateKey(t.key))}" ${t.done ? 'checked' : ''} aria-label="Đánh dấu xong"></td>
    <td class="dt" data-l="Hạn"><b>${t.due ? A.fmt(t.due) : (t.need ? 'Cần ' + t.need : (t.timing || '—'))}</b><br><small>${t.due ? esc(A.rel(t.due)) : ''}${t.recurLabel ? ' · ' + t.recurLabel : ''}</small></td>
    <td data-l="Việc">${t.party ? `<span class="tag ${PCLS[t.party] || ''}" style="margin-right:4px">${esc(t.party)}</span>` : ''}${esc(t.title)}${t.note ? `<br><small>${esc(t.note)}</small>` : ''}${t.src === 'user' ? ` <button class="btn sm ghost danger" data-del="${esc(t.id)}" aria-label="Xóa">✕</button>` : ''}</td>
    <td data-l="Nhóm"><span class="tag ${st === 'over' ? 'red' : st === 'soon' ? 'och' : ''}">${esc(t.cat || '')}</span></td>
    <td data-l="Căn cứ"><small>${esc(t.ref || '')}</small></td><td data-l="Báo CĐT"><small>${esc(t.how || '')}</small></td></tr>`; }).join('') || '<tr><td colspan="6"><div class="empty">Không có việc phù hợp bộ lọc.</div></td></tr>'}
  </tbody></table></div>
  <p class="note howto">Nguồn việc: mốc PL3, danh mục hồ sơ PL4, các thời hạn trong PCC (4.4, 4.9, 5.9, 7.4, 7.9, 8.3, 14.4…), PL6, PL7 và việc phòng tự thêm. Việc định kỳ hiển thị kỳ hiện tại – đánh dấu xong để chuyển kỳ sau.</p>`;
  box.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { filt = b.dataset.f; todoView(box); });
  A.$('#cat', box).onchange = e => { cat = e.target.value; todoView(box); };
  A.$('#pty', box).onchange = e => { party = e.target.value; A.ls.set('plan.party', party); todoView(box); };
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
function oblView(box){
  const D = A.data.obl; if(!D){ box.innerHTML = '<div class="empty">Chưa tải được sổ nghĩa vụ.</div>'; return; }
  const B = A.base(), today = A.today();
  const BN = {LOA:'LOA', SIGN:'ký HĐ', ED:'Ngày hiệu lực', KOM:'KOM', SITE:'bàn giao mặt bằng', CD:'Commencement Date', CONSTR:'khởi công xây dựng', SHIP1:'chuyến hàng đầu', COMM:'bắt đầu chạy thử', PT1:'thử nghiệm nghiệm thu tổ 1', TOC1:'Taking-Over tổ 1', TOC2:'Taking-Over tổ 2', DLP1:'hết bảo hành tổ 1', DLP2:'hết bảo hành tổ 2'};
  const keyOf = o => o.dup ? o.dup : 'obl-' + o.id;
  const rows0 = D.items.map(o => {
    const p = A.oblParty(o), st = A.byId('oblstate', o.id) || {};
    const due = o.base && o.base !== 'STAND' && !o.recur ? A.oblDue(o, B) : null;
    const kind = o.recur ? 'recur' : o.base === 'STAND' ? 'stand' : !o.base ? 'event' : due ? 'dated' : 'need';
    const done = kind === 'dated' || kind === 'need' ? A.done(A.stateKey(keyOf(o))) : false;
    return {o, p, due, kind, done, note2:st.note || ''};
  });
  const cats = [...new Set(D.items.map(o => o.cat))];
  const match = r => (!of.party || r.p === of.party || (of.party === 'LILAMA*' && r.p !== 'POWERCHINA')) && (!of.cat || r.o.cat === of.cat) && (!of.q || JSON.stringify(r.o).toLowerCase().includes(of.q) || r.note2.toLowerCase().includes(of.q)) &&
    (!of.st || (of.st === 'over' ? r.kind === 'dated' && !r.done && r.due < today : of.st === 'soon' ? r.kind === 'dated' && !r.done && r.due >= today && A.diff(today, r.due) <= 90 : of.st === 'done' ? r.done : r.kind === of.st));
  const rows = rows0.filter(match).sort((a, b) => ({dated:0, need:1, recur:2, event:3, stand:4}[a.kind] - {dated:0, need:1, recur:2, event:3, stand:4}[b.kind]) || (a.due || '').localeCompare(b.due || '') || a.o.cat.localeCompare(b.o.cat));
  const c = (f) => rows0.filter(f).length;
  const recurL = {monthly:'Hằng tháng', weekly:'Hằng tuần', quarterly:'Hằng quý', semiannual:'6 tháng/lần'};
  box.innerHTML = `<div class="panel" style="margin-bottom:12px"><div class="row" style="align-items:flex-start;gap:16px"><div style="flex:1;min-width:300px"><b>Sổ nghĩa vụ hợp đồng – ${D.items.length} nghĩa vụ của nhà thầu</b><p class="mut" style="margin:4px 0 0;font-size:13.5px">${esc(D.scope)} ${esc(D.partyNote)}</p></div>
    <div class="kpis" style="grid-template-columns:repeat(4,minmax(90px,1fr));min-width:380px"><div class="kpi"><span class="v">${c(r => r.p === 'LILAMA')}</span><span class="l">LILAMA</span></div><div class="kpi"><span class="v">${c(r => r.p === 'Liên danh')}</span><span class="l">Liên danh</span></div><div class="kpi"><span class="v">${c(r => r.p === 'POWERCHINA')}</span><span class="l">POWERCHINA</span></div><div class="kpi ${c(r => r.kind === 'dated' && !r.done && r.due < today) ? 'red' : ''}"><span class="v">${c(r => r.kind === 'dated' && !r.done && r.due < today)}</span><span class="l">Đã qua hạn, chưa tích</span></div></div></div></div>
   <div class="row" style="margin-bottom:10px;flex-wrap:wrap;gap:8px"><div class="chips">${[['', 'Tất cả'], ['over', 'Quá hạn'], ['soon', '90 ngày tới'], ['dated', 'Có ngày'], ['recur', 'Định kỳ'], ['event', 'Theo sự kiện'], ['stand', 'Thường xuyên'], ['done', 'Đã xong']].map(([k, l]) => `<button class="chip ${of.st === k ? 'on' : ''}" data-st="${k}">${l}</button>`).join('')}</div>
    <span style="flex:1"></span><select class="f" id="op" style="width:auto"><option value="">Mọi bên</option><option value="LILAMA*" ${of.party === 'LILAMA*' ? 'selected' : ''}>LILAMA + Liên danh</option>${['LILAMA','POWERCHINA','Liên danh'].map(p => `<option ${p === of.party ? 'selected' : ''}>${p}</option>`).join('')}</select>
    <select class="f" id="oc" style="width:auto"><option value="">Mọi nhóm</option>${cats.map(x => `<option ${x === of.cat ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select><input class="f" id="oq" placeholder="Tìm: xe, bảo lãnh, PCCC, 5.9…" style="width:220px" value="${esc(of.q)}"><button class="btn" id="oxl">⬇ Xuất Excel</button></div>
   <div class="tbox" style="max-height:68vh"><table class="stack"><thead><tr><th style="width:30px">✓</th><th style="width:150px">Hạn / thời điểm</th><th>Nghĩa vụ</th><th style="width:140px">Bên thực hiện</th><th style="width:220px">Căn cứ</th></tr></thead><tbody>
   ${rows.map(r => { const o = r.o, st = r.kind === 'dated' ? A.status(r.due, r.done, 30) : 'na';
     const when = r.kind === 'dated' ? `<b>${A.fmt(r.due)}</b><br><small>${esc(A.rel(r.due))}</small>` : r.kind === 'need' ? `<b>Cần ngày ${esc(BN[o.base] || o.base)}</b>` : r.kind === 'recur' ? `<b>${recurL[o.recur] || 'Định kỳ'}</b>` : r.kind === 'stand' ? '<b>Thường xuyên</b>' : '<b>Theo sự kiện</b>';
     return `<tr class="${st}"><td>${r.kind === 'dated' || r.kind === 'need' ? `<input type="checkbox" data-ok="${esc(A.stateKey(keyOf(o)))}" ${r.done ? 'checked' : ''} aria-label="Đã xong">` : ''}</td>
     <td class="dt" data-l="Hạn">${when}<br><small class="mut">${esc(o.when)}</small></td>
     <td data-l="Nghĩa vụ"><span class="tag" style="margin-right:4px">${esc(o.cat)}</span>${esc(o.title)}${o.note ? `<br><small class="mut">${esc(o.note)}</small>` : ''}${r.note2 ? `<br><small><b>Ghi chú phòng:</b> ${esc(r.note2)}</small>` : ''}</td>
     <td data-l="Bên"><select class="f" data-pp="${esc(o.id)}" style="padding:4px 6px;font-size:13px">${['LILAMA','POWERCHINA','Liên danh'].map(p => `<option ${p === r.p ? 'selected' : ''}>${p}</option>`).join('')}</select><button class="btn sm ghost" data-nt="${esc(o.id)}" title="Ghi chú">✎</button></td>
     <td data-l="Căn cứ"><small><b>${esc(o.ref)}</b></small>${o.quote ? `<details><summary><small>Trích dẫn</small></summary><small><i>“${esc(o.quote)}”</i></small></details>` : ''}<button class="btn sm ghost" data-tq="${esc(o.ref.split(';')[0])}" title="Tra trong toàn văn">🔎</button></td></tr>`; }).join('') || '<tr><td colspan="5"><div class="empty">Không có nghĩa vụ phù hợp bộ lọc.</div></td></tr>'}
   </tbody></table></div>
   <p class="note howto">Nghĩa vụ có ngày được đưa vào “Việc cần làm” và chuông cảnh báo. Ngày tính từ: LOA ${A.fmt(B.LOA)}, ký HĐ ${A.fmt(B.SIGN)}, CD ${A.fmt(B.CD)}, bàn giao mặt bằng ${A.fmt(B.SITE)}, Taking-Over tổ 1 ${A.fmt(B.TOC1)}${B.ED ? '' : ' – chưa nhập Ngày hiệu lực (⚙) nên các việc tính từ ED chưa có ngày'}. Đổi bên thực hiện hoặc ghi chú được lưu chung cho cả phòng.</p>`;
  box.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { of.st = b.dataset.st; oblView(box); });
  A.$('#op', box).onchange = e => { of.party = e.target.value; A.ls.set('obl.party', of.party); oblView(box); };
  A.$('#oc', box).onchange = e => { of.cat = e.target.value; oblView(box); };
  A.$('#oq', box).oninput = e => { of.q = e.target.value.toLowerCase(); clearTimeout(box._t); box._t = setTimeout(() => { oblView(box); const i = A.$('#oq', box); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 300); };
  box.querySelectorAll('[data-ok]').forEach(cb => cb.onchange = async () => { try{ await A.toggleDone(cb.dataset.ok, cb.checked); }catch(e){ cb.checked = !cb.checked; } });
  box.querySelectorAll('[data-pp]').forEach(sel => sel.onchange = async () => { const id = sel.dataset.pp, cur = A.byId('oblstate', id) || {}; try{ await A.save('oblstate', id, {...A.strip(cur), party:sel.value}); A.toast('Đã đổi bên thực hiện'); }catch(e){} });
  box.querySelectorAll('[data-nt]').forEach(b => b.onclick = async () => { const id = b.dataset.nt, cur = A.byId('oblstate', id) || {}; const v = prompt('Ghi chú (người phụ trách, tình trạng, số văn bản…)', cur.note || ''); if(v === null) return; try{ await A.save('oblstate', id, {...A.strip(cur), note:v.trim()}); }catch(e){} });
  box.querySelectorAll('[data-tq]').forEach(b => b.onclick = () => { A.pendingQuery = b.dataset.tq; A.go('tra-cuu'); });
  A.$('#oxl', box).onclick = async () => {
    await A.script(App.xlsxSrc());
    const data = rows.map(r => ({'Nhóm':r.o.cat, 'Nghĩa vụ':r.o.title, 'Thời hạn (HĐ)':r.o.when, 'Hạn tính ra':r.due || (r.kind === 'recur' ? recurL[r.o.recur] : r.kind === 'stand' ? 'Thường xuyên' : r.kind === 'event' ? 'Theo sự kiện' : 'Cần ngày ' + (BN[r.o.base] || r.o.base)), 'Bên thực hiện':r.p, 'Căn cứ':r.o.ref, 'Trích dẫn':r.o.quote, 'Ghi chú':[r.o.note, r.note2].filter(Boolean).join(' | '), 'Đã xong':r.done ? 'x' : ''}));
    const ws = window.XLSX.utils.json_to_sheet(data); ws['!cols'] = [{wch:20}, {wch:70}, {wch:34}, {wch:14}, {wch:13}, {wch:28}, {wch:60}, {wch:50}, {wch:8}];
    const wb = window.XLSX.utils.book_new(); window.XLSX.utils.book_append_sheet(wb, ws, 'So nghia vu');
    window.XLSX.writeFile(wb, `So_nghia_vu_HD_QTII_${A.today()}.xlsx`);
  };
}
const VIEWS = {todo:todoView, obl:oblView, ms:msView, pl4:pl4View, claim:claimView, eot:eotView, p369:p369View};
A.register('ke-hoach', {render(el){
  const CT = A.ctx || {}, SHOW = CT.tabs ? TABS.filter(t => CT.tabs.includes(t[0])) : TABS;
  if(!SHOW.some(t => t[0] === tab)) tab = SHOW[0][0];
  el.innerHTML = `${CT.embed ? '' : `<div class="vhead"><div><h1>Kế hoạch & việc tổng thầu phải làm</h1><p>Hạn được tính từ mốc PL3, PL4 và các điều khoản PCC theo ngày gốc trong Cài đặt (⚙). Đánh dấu xong để hệ thống ngừng nhắc.</p></div></div>`}
  <div class="tabs" role="tablist" ${SHOW.length < 2 ? 'hidden' : ''}>${SHOW.map(t => `<button class="tab ${tab === t[0] ? 'on' : ''}" data-t="${t[0]}">${t[1]}</button>`).join('')}</div><div id="tb"></div>`;
  const box = A.$('#tb', el);
  const paint = () => VIEWS[tab](box);
  el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tab = b.dataset.t; A.ls.set('plan.tab', tab); el.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('on', x === b)); paint(); });
  paint();
  const off = A.onChange(() => { if(A.idle()) paint(); });
  return off;
}});
}
