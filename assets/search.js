/* Contract search (BM25 over contract corpus + uploaded docs) and grounded Q&A via Claude */
{
const A = App;
const STOP = new Set('la va cua cac cho khi the nao gi co khong duoc trong theo voi nhung mot nay do thi se da dang ve ra vao tai hay neu bi boi tu den nhu cung moi phai can the the of and to in a an shall be or for by any with as is this that on are from at under its which such'.split(' '));
const SYN = {'bao lanh':'security guarantee','tam ung':'advance payment','thanh toan':'payment','nha thau phu':'subcontractor subcontractors','phat cham':'delay damages penalty','gia han':'extension extend','bao hiem':'insurance','thue':'tax taxes duties','phe duyet':'approval approved','ban ve':'drawings drawing','tien do':'programme schedule progress','nghiem thu':'taking over acceptance','bao hanh':'warranty defects','khieu nai':'claim claims','thong bao':'notice notices','tranh chap':'dispute arbitration','cham dut':'termination terminate','tam dung':'suspension suspend','giu lai':'retention','hieu luc':'effective','chay thu':'commissioning tests','van chuyen':'shipment transport','giao hang':'delivery shipment','thiet ke':'design','mat bang':'site access','khoi cong':'commencement','nang luc':'qualification','chat luong':'quality','dao tao':'training','phu tung':'spare parts','hoan cong':'as-built','van hanh':'operation maintenance','bat kha khang':'exceptional event force majeure','su kien bat thuong':'exceptional event','thay doi':'variation','luat':'law laws','ngon ngu':'language','uu tien':'priority','gia hop dong':'contract price','hieu suat':'performance guarantees','nhien lieu':'fuel gas','trach nhiem':'liability','boi thuong':'indemnity damages','kiem tra':'inspection testing','xuat xu':'origin','lien danh':'consortium'};
const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
const toks = s => norm(s).replace(/[^a-z0-9.]+/g, ' ').split(' ').map(t => t.replace(/^\.+|\.+$/g, '')).filter(t => t && !STOP.has(t) && t.length < 30);
const grams = T => { const out = T.slice(); for(let i = 0; i < T.length - 1; i++) out.push(T[i] + '_' + T[i + 1]); return out; };
const PRIO = {1:{label:'Phụ lục (ưu tiên 1)', cls:'p1', w:1.45}, 2:{label:'Thương thảo (ưu tiên 2)', cls:'p2', w:1.4}, 3:{label:'Điều kiện HĐ (ưu tiên 3)', cls:'p3', w:1.0}, 4:{label:'Ma trận – phân tích nội bộ', cls:'p4', w:0.75}, 5:{label:'Tài liệu tải lên', cls:'p4', w:1.15}, 6:{label:'HSMT & làm rõ (ưu tiên 4)', cls:'p3', w:0.9}};
const S = A.Search = {PRIO, norm, docs:[], ready:null};
async function uploaded(){
  if(!A.db) return [];
  try{
    const snap = await A.db.collection('docchunks').get();
    const out = [];
    snap.docs.forEach(d => { const v = d.data(); (v.chunks || []).forEach((c, i) => out.push({id:`u-${d.id}-${i}`, doc:'UP', file:v.file || '', ref:c.ref || v.kind || 'Tài liệu', title:c.title || v.file, prio:v.prio || 5, lang:'vi', text:c.text, docId:v.docId})); });
    return out;
  }catch(e){ return []; }
}
S.df = new Map(); S.tot = 0; S.hsmt = false;
const indexDocs = L => { L.forEach(d => { const T = grams(toks(d.title + ' ' + d.ref + ' ' + d.text)); d._len = T.length; S.tot += T.length; const tf = new Map(); T.forEach(t => tf.set(t, (tf.get(t) || 0) + 1)); d._tf = tf; tf.forEach((_, t) => S.df.set(t, (S.df.get(t) || 0) + 1)); }); S.avg = S.tot / Math.max(1, S.docs.length); };
S.load = (force) => {
  if(S.ready && !force) return S.ready;
  S.ready = (async () => {
    const [pl, ng, en, vi, lr, mt, up] = await Promise.all(['corpus-pl.json','corpus-nego.json','corpus-en.json','corpus-vi.json','corpus-lr.json','corpus-mt.json'].map(f => A.json(f)).concat([uploaded()]));
    S.df = new Map(); S.tot = 0;
    S.docs = [...pl, ...ng, ...up, ...en, ...vi, ...lr, ...mt];
    if(S.hsmt){ const hs = await A.json('corpus-hsmt.json'); S.docs = S.docs.concat(hs); }
    indexDocs(S.docs);
  })();
  return S.ready;
};
S.loadHsmt = async () => { await S.load(); if(S.hsmt) return; const hs = await A.json('corpus-hsmt.json'); if(S.hsmt) return; S.hsmt = true; S.docs = S.docs.concat(hs); indexDocs(hs); };
S.query = (q, {limit = 30, prios = null} = {}) => {
  const nq = norm(q); let T = toks(q);
  Object.entries(SYN).forEach(([k, v]) => { if(nq.includes(k)) T = T.concat(toks(v)); });
  const G = [...new Set(grams(T))];
  const ref = (/(\d{1,2}\.\d{1,2})(?:\.\d{1,2})?/.exec(q) || [])[1];
  const app = /(?:\bpl|phu luc|appendix)\s*(\d{1,2}[ab]?)\b/.exec(nq);
  const N = S.docs.length, k1 = 1.3, b = 0.7;
  const res = [];
  for(const d of S.docs){
    if(prios && !prios.includes(d.prio)) continue;
    let s = 0;
    for(const t of G){ const f = d._tf.get(t); if(!f) continue; const df = S.df.get(t); const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5)); s += idf * f * (k1 + 1) / (f + k1 * (1 - b + b * d._len / S.avg)) * (t.includes('_') ? 1.6 : 1); }
    if(ref && (d.ref === 'PCC ' + ref || d.ref === 'GCC ' + ref || d.ref === 'Ma trận ' + ref)) s += 12;
    if(app && d.doc && d.doc.toUpperCase().startsWith('PL' + app[1].toUpperCase())) s += 6;
    if(s > 0) res.push({d, s:s * (PRIO[d.prio] ? PRIO[d.prio].w : 1)});
  }
  res.sort((a, b) => b.s - a.s);
  return {hits:res.slice(0, limit), terms:T};
};
S.snippet = (text, terms, n = 260) => {
  const nt = norm(text); let best = 0, bi = 0;
  for(let i = 0; i < nt.length; i += 60){ const w = nt.slice(i, i + n); const sc = terms.reduce((a, t) => a + (w.includes(t) ? 1 : 0), 0); if(sc > best){ best = sc; bi = i; } }
  let s = text.slice(bi, bi + n); s = (bi > 0 ? '…' : '') + s + (bi + n < text.length ? '…' : '');
  let h = A.esc(s);
  terms.filter(t => t.length > 2).slice(0, 12).forEach(t => { const re = new RegExp('(' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi'); h = h.replace(re, '<mark>$1</mark>'); });
  return h;
};
S.label = d => `${d.title}${d.file ? ' — ' + d.file : ''}`;

/* Grounded Q&A */
S.ask = async (question, {onText, signal} = {}) => {
  const sample = await claude.use('sample').catch(() => null);
  if(!sample) throw new Error('Chức năng hỏi AI chưa khả dụng trong chế độ xem này (cần mở trên claude.ai và cho phép).');
  await S.load();
  const reg = []; const add = d => { let i = reg.indexOf(d); if(i < 0){ reg.push(d); i = reg.length - 1; } return i + 1; };
  const fmt = d => `[S${add(d)}] ${PRIO[d.prio] ? PRIO[d.prio].label : ''} | ${d.title} | tệp: ${d.file}\n${d.text.slice(0, 1700)}`;
  const first = S.query(question, {limit:12}).hits.map(h => h.d);
  const ctx = first.map(fmt).join('\n\n---\n\n');
  const B = A.base();
  const prompt = `Bạn là trợ lý của Phòng Kế hoạch – Hợp đồng (Planning, Contract & Project Control) bên LILAMA, thành viên Liên danh POWERCHINA–LILAMA, Hợp đồng EPC số 10/2026/QT2-EVNPMB2-PC-LILAMA (NMNĐ LNG Quảng Trạch II, CĐT: EVN/EVNPMB2). Hôm nay ${A.today()}. CD = ${B.CD}; ED = ${B.ED || 'chưa nhập'}; KOM = ${B.KOM || 'chưa nhập'}.
QUY TẮC:
1. Chỉ trả lời dựa trên các đoạn nguồn [S#] được cung cấp hoặc tìm thêm bằng công cụ search_contract / get_clause. Không bịa số liệu.
2. Thứ tự ưu tiên khi các nguồn khác nhau: Phụ lục (Part I) > Biên bản thương thảo (Part II) > Điều kiện HĐ (Dữ liệu HĐ > PCC > GCC) > HSMT/HSDT. PCC thắng GCC. "Ma trận – phân tích nội bộ" chỉ là diễn giải, phải ưu tiên văn bản gốc.
3. Mọi ý quan trọng phải kèm trích dẫn dạng [S#] ngay sau câu. Nêu rõ số điều/phụ lục.
4. Trả lời bằng tiếng Việt, ngắn gọn, gạch đầu dòng, nêu con số/thời hạn cụ thể. Nếu câu hỏi cần hành động, thêm mục "Việc cần làm" (ai, hạn, cách báo CĐT).
5. Đã nạp: Part I (phụ lục), Part II (biên bản thương thảo HĐ & kỹ thuật, biên bản hoàn thiện HĐ 31/01/2026), Part III (ĐKHĐ Anh–Việt), Part IV (HSMT, sửa đổi, 7 đợt làm rõ). Chưa có Part V (HSDT). Nếu nguồn không đủ, nói rõ \"chưa thấy trong tài liệu đã nạp\".
6. Biên bản thương thảo: lưu ý mục nào nhà thầu RÚT đề xuất (áp dụng HSMT/HĐ) và mục nào CĐT CHẤP NHẬN đề xuất (thay đổi so với HSMT). Nếu biên bản khác PCC/Phụ lục, nêu rõ chênh lệch và văn bản nào ưu tiên.
7. Nếu chưa đủ thông tin, gọi search_contract (có thể bằng tiếng Anh), get_clause, hoặc search_bidding_docs cho yêu cầu kỹ thuật chi tiết trong HSMT. Tối đa 5 lần gọi.

CÂU HỎI: ${question}

NGUỒN BAN ĐẦU:
${ctx}`;
  const tools = [
    {name:'search_contract', description:'Tìm thêm đoạn văn bản trong hợp đồng (phụ lục, điều kiện HĐ tiếng Anh/Việt, ma trận, tài liệu tải lên). Trả về các đoạn có mã [S#] để trích dẫn.', inputSchema:{type:'object', properties:{query:{type:'string', description:'Từ khóa, có thể tiếng Anh hoặc tiếng Việt, có thể kèm số điều như 14.7'}}, required:['query']},
      execute:({query}) => S.query(query, {limit:6}).hits.map(h => fmt(h.d)).join('\n\n---\n\n') || 'Không có kết quả.'},
    {name:'search_bidding_docs', description:'Tìm trong toàn văn Hồ sơ mời thầu (Part IV): yêu cầu kỹ thuật P2CVII Section 1–10, ITB/BDS/EQC, giới thiệu dự án, điểm giao, các đợt làm rõ. Dùng cho câu hỏi về thông số/yêu cầu kỹ thuật chi tiết.', inputSchema:{type:'object', properties:{query:{type:'string', description:'Từ khóa, nên dùng tiếng Anh'}}, required:['query']},
      execute:async ({query}) => { await S.loadHsmt(); return S.query(query, {limit:6, prios:[6]}).hits.map(h => fmt(h.d)).join('\n\n---\n\n') || 'Không có kết quả.'; }},
    {name:'get_clause', description:'Lấy toàn văn PCC và GCC của một điều khoản theo số, ví dụ "4.2" hoặc "20.2".', inputSchema:{type:'object', properties:{ref:{type:'string'}}, required:['ref']},
      execute:({ref}) => { const r = (/(\d{1,2}\.\d{1,2})/.exec(ref) || [])[1]; if(!r) return 'Số điều không hợp lệ.'; const L = S.docs.filter(d => (d.ref === 'PCC ' + r || d.ref === 'GCC ' + r) && d.lang === 'en'); return L.length ? L.map(fmt).join('\n\n---\n\n') : 'Không thấy điều ' + r; }},
  ];
  const r = await sample(prompt, {tools, signal, onText, modelTier:'default', cache:false});
  return {text:r.text, sources:reg};
};
S.renderAnswer = (el, text, sources, onOpen) => {
  const h = A.esc(text).replace(/\[S(\d+)\]/g, (m, n) => { const d = sources[+n - 1]; return d ? `<span class="cite" data-s="${n - 1}" title="${A.esc(S.label(d))}">S${n}</span>` : m; }).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  el.innerHTML = h;
  el.querySelectorAll('[data-s]').forEach(c => c.onclick = () => onOpen(sources[+c.dataset.s]));
};
S.open = d => A.modal({title:d.title, wide:true, body:`<div class="row"><span class="tag ${PRIO[d.prio] ? PRIO[d.prio].cls : ''}">${A.esc(PRIO[d.prio] ? PRIO[d.prio].label : '')}</span><small>${A.esc(d.file)} · ${A.esc(d.ref)}</small></div><div class="src" style="max-height:65vh;margin-top:8px">${A.esc(d.text)}</div>`});
}
