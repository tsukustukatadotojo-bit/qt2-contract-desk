/* Small Excel-compatible formula engine for the grid sheets of the HSTT workbook, plus number/date/words helpers.
   Supports + - * / & comparisons, cell refs (A1, $A$1, Sheet!A1, ranges), and the functions used in the
   department's files: IF IFERROR AND OR NOT ISNUMBER ISBLANK SEARCH FIND LEN TODAY ROW ROUND ROUNDUP ROUNDDOWN
   ABS SUM SUBTOTAL MIN MAX COUNT COUNTA COUNTIF COUNTIFS WORKDAY EDATE DATE YEAR MONTH DAY TEXT CONCAT UPPER LOWER
   TRIM LEFT RIGHT MID VALUE HSTT(col, contract no). Dates are Excel serial numbers inside formulas. */
{
const X = window.XCalc = {};
const EPOCH = Date.UTC(1899, 11, 30);
X.serial = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? Math.round((Date.UTC(+m[1], +m[2] - 1, +m[3]) - EPOCH) / 864e5) : null; };
X.iso = n => { const d = new Date(EPOCH + Math.round(n) * 864e5); return d.toISOString().slice(0, 10); };
X.colNum = L => { let n = 0; for(const ch of L) n = n * 26 + ch.charCodeAt(0) - 64; return n; };
X.colLet = n => { let s = ''; while(n > 0){ const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };

/* ---------- tokenizer ---------- */
function lex(s){
  const T = []; let i = 0;
  while(i < s.length){
    const c = s[i];
    if(/\s/.test(c)){ i++; continue; }
    if(c === '"'){ let j = i + 1, v = ''; while(j < s.length){ if(s[j] === '"'){ if(s[j + 1] === '"'){ v += '"'; j += 2; continue; } break; } v += s[j++]; } T.push({t:'str', v}); i = j + 1; continue; }
    if(/[0-9.]/.test(c)){ const m = /^\d*\.?\d+(?:[eE][+-]?\d+)?%?/.exec(s.slice(i)); let v = parseFloat(m[0]); if(m[0].endsWith('%')) v /= 100; T.push({t:'num', v}); i += m[0].length; continue; }
    if(c === "'"){ const j = s.indexOf("'!", i + 1); if(j > 0){ const sh = s.slice(i + 1, j); i = j + 2; const m = /^\$?([A-Z]{1,3})\$?(\d+)(?::\$?([A-Z]{1,3})\$?(\d+))?/.exec(s.slice(i)); if(m){ T.push({t:'ref', sh, c1:m[1], r1:+m[2], c2:m[3] || m[1], r2:+(m[4] || m[2])}); i += m[0].length; continue; } } }
    const id = /^([A-Za-z_][A-Za-z0-9_.]*)(!)?/.exec(s.slice(i));
    if(id){
      let sh = null, rest = s.slice(i);
      if(id[2]){ sh = id[1]; i += id[0].length; rest = s.slice(i); }
      const m = /^\$?([A-Z]{1,3})\$?(\d+)(?::\$?([A-Z]{1,3})\$?(\d+))?(?![A-Za-z0-9_(])/.exec(rest);
      if(m){ T.push({t:'ref', sh, c1:m[1], r1:+m[2], c2:m[3] || m[1], r2:+(m[4] || m[2])}); i += m[0].length; continue; }
      if(sh){ throw new Error('#REF!'); }
      const name = id[1].toUpperCase(); i += id[1].length;
      if(name === 'TRUE' || name === 'FALSE'){ T.push({t:'bool', v:name === 'TRUE'}); continue; }
      T.push({t:'name', v:name}); continue;
    }
    const two = s.slice(i, i + 2);
    if(['<>', '<=', '>='].includes(two)){ T.push({t:'op', v:two}); i += 2; continue; }
    if('+-*/^&=<>(),:;'.includes(c)){ T.push({t:c === ';' ? 'op' : 'op', v:c === ';' ? ',' : c}); i++; continue; }
    throw new Error('#NAME?');
  }
  return T;
}
/* ---------- parser → AST ---------- */
function parse(src){
  const T = lex(src); let p = 0;
  const peek = () => T[p], eat = v => { const t = T[p]; if(!t || (v && t.v !== v)) throw new Error('#ERR'); p++; return t; };
  const cmp = () => { let a = cat(); while(peek() && ['=', '<>', '<', '>', '<=', '>='].includes(peek().v) && peek().t === 'op'){ const o = eat().v; a = {k:'bin', o, a, b:cat()}; } return a; };
  const cat = () => { let a = add(); while(peek() && peek().v === '&' && peek().t === 'op'){ eat(); a = {k:'bin', o:'&', a, b:add()}; } return a; };
  const add = () => { let a = mul(); while(peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '-')){ const o = eat().v; a = {k:'bin', o, a, b:mul()}; } return a; };
  const mul = () => { let a = pow(); while(peek() && peek().t === 'op' && (peek().v === '*' || peek().v === '/')){ const o = eat().v; a = {k:'bin', o, a, b:pow()}; } return a; };
  const pow = () => { let a = un(); while(peek() && peek().t === 'op' && peek().v === '^'){ eat(); a = {k:'bin', o:'^', a, b:un()}; } return a; };
  const un = () => { const t = peek(); if(t && t.t === 'op' && (t.v === '-' || t.v === '+')){ eat(); const x = un(); return t.v === '-' ? {k:'neg', x} : x; } return prim(); };
  const prim = () => {
    const t = eat();
    if(t.t === 'num' || t.t === 'str' || t.t === 'bool') return {k:'lit', v:t.v};
    if(t.t === 'ref') return {k:'ref', ...t};
    if(t.t === 'name'){ eat('('); const args = []; if(peek() && peek().v !== ')'){ args.push(cmp()); while(peek() && peek().v === ','){ eat(); args.push(cmp()); } } eat(')'); return {k:'fn', n:t.v, args}; }
    if(t.v === '('){ const e = cmp(); eat(')'); return e; }
    throw new Error('#ERR');
  };
  const e = cmp(); if(p < T.length) throw new Error('#ERR'); return e;
}
const cache = new Map();
X.compile = src => { let a = cache.get(src); if(!a){ a = parse(src); if(cache.size > 2000) cache.clear(); cache.set(src, a); } return a; };

/* ---------- evaluation ---------- */
class XErr { constructor(c){ this.code = c; } toString(){ return this.code; } }
X.Err = XErr;
const num = v => { if(v instanceof XErr) throw v; if(typeof v === 'number') return v; if(v === '' || v == null) return 0; if(typeof v === 'boolean') return v ? 1 : 0; const d = X.serial(v); if(d !== null) return d; const n = parseFloat(String(v).replace(/,/g, '')); if(isFinite(n) && /^\s*-?[\d.,]+\s*$/.test(String(v))) return n; throw new XErr('#VALUE!'); };
const str = v => { if(v instanceof XErr) throw v; if(v == null) return ''; if(typeof v === 'boolean') return v ? 'TRUE' : 'FALSE'; if(typeof v === 'number') return String(Math.round(v * 1e9) / 1e9); return String(v); };
const truthy = v => typeof v === 'string' ? (v.toUpperCase() === 'TRUE' ? true : v === '' ? false : (() => { throw new XErr('#VALUE!'); })()) : !!num(v);
const flat = a => Array.isArray(a) ? a.flat(Infinity) : [a];
const crit = (c) => { const s = str(c); const m = /^(<>|>=|<=|=|<|>)?(.*)$/.exec(s); const op = m[1] || '=', rhs = m[2]; const rn = parseFloat(rhs);
  return v => { if(isFinite(rn) && rhs.trim() !== '' && typeof v === 'number'){ return op === '=' ? v === rn : op === '<>' ? v !== rn : op === '<' ? v < rn : op === '>' ? v > rn : op === '<=' ? v <= rn : v >= rn; }
    const a = str(v).toLowerCase(), b = rhs.toLowerCase(); if(op === '<>') return a !== b; if(op === '=') return b.includes('*') ? new RegExp('^' + b.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$').test(a) : a === b; return false; }; };
X.workday = (start, n, hol) => { let d = start; const H = hol || new Set(); const step = n >= 0 ? 1 : -1; let k = Math.abs(n);
  while(k > 0){ d += step; const w = new Date(EPOCH + d * 864e5).getUTCDay(); if(w !== 0 && w !== 6 && !H.has(d)) k--; } return d; };
const today = () => { const t = new Date(); return Math.round((Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) - EPOCH) / 864e5); };
X.today = today;
const FN = {
  IF:(c, a, b) => truthy(c()) ? (a ? a() : true) : (b ? b() : false),
  IFERROR:(a, b) => { try{ const v = a(); if(v instanceof XErr) return b(); return v; }catch(e){ return b(); } },
  AND:(...a) => a.every(f => flat(f()).every(truthy)), OR:(...a) => a.some(f => flat(f()).some(truthy)), NOT:a => !truthy(a()),
  ISNUMBER:a => { try{ const v = a(); return typeof v === 'number'; }catch(e){ return false; } },
  ISBLANK:a => { const v = a(); return v === '' || v == null; },
  SEARCH:(f, t, s) => { const i = str(t()).toLowerCase().indexOf(str(f()).toLowerCase(), s ? num(s()) - 1 : 0); if(i < 0) throw new XErr('#VALUE!'); return i + 1; },
  FIND:(f, t, s) => { const i = str(t()).indexOf(str(f()), s ? num(s()) - 1 : 0); if(i < 0) throw new XErr('#VALUE!'); return i + 1; },
  LEN:a => str(a()).length, UPPER:a => str(a()).toUpperCase(), LOWER:a => str(a()).toLowerCase(), TRIM:a => str(a()).trim().replace(/\s+/g, ' '),
  LEFT:(a, n) => str(a()).slice(0, n ? num(n()) : 1), RIGHT:(a, n) => { const s = str(a()); return s.slice(s.length - (n ? num(n()) : 1)); }, MID:(a, s, n) => str(a()).substr(num(s()) - 1, num(n())),
  VALUE:a => num(a()), CONCAT:(...a) => a.map(f => flat(f()).map(str).join('')).join(''), CONCATENATE:(...a) => a.map(f => str(f())).join(''),
  TODAY:() => today(), ROW:(a) => a ? a.row : FN._row,
  ROUND:(a, d) => { const k = Math.pow(10, d ? num(d()) : 0); const v = num(a()); return Math.sign(v) * Math.round(Math.abs(v) * k + 1e-9) / k; },
  ROUNDUP:(a, d) => { const k = Math.pow(10, d ? num(d()) : 0); const v = num(a()); return Math.sign(v) * Math.ceil(Math.abs(v) * k - 1e-9) / k; },
  ROUNDDOWN:(a, d) => { const k = Math.pow(10, d ? num(d()) : 0); const v = num(a()); return Math.sign(v) * Math.floor(Math.abs(v) * k + 1e-9) / k; },
  ABS:a => Math.abs(num(a())),
  SUM:(...a) => a.reduce((s, f) => s + flat(f()).reduce((t, v) => t + (typeof v === 'number' ? v : 0), 0), 0),
  SUBTOTAL:(k, ...a) => { const n = num(k()) % 100; const vs = a.flatMap(f => flat(f())).filter(v => typeof v === 'number'); if(n === 9) return vs.reduce((s, v) => s + v, 0); if(n === 1) return vs.length ? vs.reduce((s, v) => s + v, 0) / vs.length : 0; if(n === 2) return vs.length; if(n === 4) return Math.max(...vs); if(n === 5) return Math.min(...vs); throw new XErr('#VALUE!'); },
  MIN:(...a) => { const v = a.flatMap(f => flat(f())).filter(x => typeof x === 'number'); return v.length ? Math.min(...v) : 0; },
  MAX:(...a) => { const v = a.flatMap(f => flat(f())).filter(x => typeof x === 'number'); return v.length ? Math.max(...v) : 0; },
  COUNT:(...a) => a.flatMap(f => flat(f())).filter(x => typeof x === 'number').length,
  COUNTA:(...a) => a.flatMap(f => flat(f())).filter(x => x !== '' && x != null).length,
  COUNTIF:(r, c) => { const t = crit(c()); return flat(r()).filter(t).length; },
  COUNTIFS:(...a) => { const prs = []; for(let i = 0; i < a.length; i += 2) prs.push([flat(a[i]()), crit(a[i + 1]())]); const n = prs[0][0].length; let k = 0; for(let i = 0; i < n; i++) if(prs.every(([r, t]) => t(r[i]))) k++; return k; },
  WORKDAY:(s, n, h) => { const H = new Set(h ? flat(h()).filter(v => typeof v === 'number') : X.holidays()); return X.workday(num(s()), num(n()), H); },
  EDATE:(s, m) => { const d = new Date(EPOCH + num(s()) * 864e5); const k = num(m()); const y = d.getUTCFullYear(), mo = d.getUTCMonth() + k, day = d.getUTCDate(); const last = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate(); return Math.round((Date.UTC(y, mo, Math.min(day, last)) - EPOCH) / 864e5); },
  DATE:(y, m, d) => Math.round((Date.UTC(num(y()), num(m()) - 1, num(d())) - EPOCH) / 864e5),
  YEAR:a => new Date(EPOCH + num(a()) * 864e5).getUTCFullYear(), MONTH:a => new Date(EPOCH + num(a()) * 864e5).getUTCMonth() + 1, DAY:a => new Date(EPOCH + num(a()) * 864e5).getUTCDate(),
  TEXT:(a, f) => { const v = a(), fm = str(f()).toLowerCase(); if(/[dmy]/.test(fm) && typeof v === 'number'){ const d = new Date(EPOCH + v * 864e5); return fm.replace('dd', String(d.getUTCDate()).padStart(2, '0')).replace('mm', String(d.getUTCMonth() + 1).padStart(2, '0')).replace('yyyy', d.getUTCFullYear()); } return X.fmtNum(num(v)); },
  HSTT:(c, k) => X.hsttAgg ? X.hsttAgg(str(c()), str(k())) : 0,
  NA:() => { throw new XErr('#N/A'); }
};
FN.ISERROR = a => { try{ const v = a(); return v instanceof XErr; }catch(e){ return true; } };
X.holidays = () => [];
/* ctx: {row (excel-style row number of the evaluated cell), get(sheet, col, row) -> value, sheet} */
X.evaluate = (src, ctx) => {
  let ast;
  try{ ast = X.compile(src.replace(/^=/, '').replace(/\{r\}/g, ctx.row)); }catch(e){ return new XErr(e instanceof XErr ? e.code : (e.message && e.message[0] === '#' ? e.message : '#NAME?')); }
  const ev = n => {
    switch(n.k){
      case 'lit': return n.v;
      case 'neg': return -num(ev(n.x));
      case 'ref': {
        if(n.c1 === n.c2 && n.r1 === n.r2){ const v = ctx.get(n.sh, n.c1, n.r1); if(v instanceof XErr) throw v; return v === undefined ? '' : v; }
        const out = []; for(let r = n.r1; r <= n.r2; r++){ const row = []; for(let c = X.colNum(n.c1); c <= X.colNum(n.c2); c++){ const v = ctx.get(n.sh, X.colLet(c), r); row.push(v === undefined ? '' : v); } out.push(row); } return out;
      }
      case 'bin': {
        const a = ev(n.a), b = ev(n.b);
        switch(n.o){
          case '+': return num(a) + num(b); case '-': return num(a) - num(b); case '*': return num(a) * num(b);
          case '/': { const d = num(b); if(d === 0) throw new XErr('#DIV/0!'); return num(a) / d; }
          case '^': return Math.pow(num(a), num(b)); case '&': return str(a) + str(b);
          default: {
            let x = a, y = b; if(x === '' && typeof y === 'number') x = 0; if(y === '' && typeof x === 'number') y = 0;
            const c = (typeof x === 'number' && typeof y === 'number') ? x - y : str(x).toLowerCase().localeCompare(str(y).toLowerCase());
            return n.o === '=' ? c === 0 : n.o === '<>' ? c !== 0 : n.o === '<' ? c < 0 : n.o === '>' ? c > 0 : n.o === '<=' ? c <= 0 : c >= 0;
          }
        }
      }
      case 'fn': {
        const f = FN[n.n]; if(!f) throw new XErr('#NAME?');
        if(n.n === 'ROW'){ if(n.args[0] && n.args[0].k === 'ref') return n.args[0].r1; return ctx.row; }
        return f(...n.args.map(a => () => ev(a)));
      }
    }
  };
  try{ const v = ev(ast); return Array.isArray(v) ? (v[0] ? v[0][0] : '') : v; }catch(e){ return e instanceof XErr ? e : new XErr('#VALUE!'); }
};

/* ---------- formatting & parsing ---------- */
X.fmtNum = (v, dec = 0) => { if(typeof v !== 'number' || !isFinite(v)) return String(v ?? ''); const neg = v < 0; const r = Math.abs(v).toFixed(dec); let [i, f] = r.split('.'); i = i.replace(/\B(?=(\d{3})+(?!\d))/g, '.'); return (neg ? '-' : '') + i + (f && +f ? ',' + f.replace(/0+$/, '') : ''); };
X.fmtDate = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : iso; };
/* user input → value. Accepts 1.234.567 / 1,234,567 / 12,5% / 05/10/2026 / 2026-10-05 / =formula */
X.parseInput = (s, kind) => {
  s = String(s ?? '').trim(); if(s === '') return '';
  if(s[0] === '=') return s;
  const d = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})$/.exec(s);
  if(d && (kind === 'date' || kind === undefined || kind === 'any')){ let y = +d[3]; if(y < 100) y += 2000; const iso = `${y}-${String(+d[2]).padStart(2, '0')}-${String(+d[1]).padStart(2, '0')}`; if(X.serial(iso) !== null) return iso; }
  if(/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  if(kind === 'text') return s;
  const pct = /^(-?[\d.,]+)\s*%$/.exec(s);
  if(pct){ const n = X.parseNum(pct[1]); if(n !== null) return Math.round(n * 1e6) / 1e8; }
  const n = X.parseNum(s); if(n !== null) return n;
  return s;
};
X.parseNum = s => {
  s = String(s).replace(/\s/g, '').replace(/đ$|vnd$|vnđ$/i, ''); if(!/^-?[\d.,]+$/.test(s)) return null;
  const neg = s[0] === '-'; if(neg) s = s.slice(1);
  const seps = s.replace(/\d/g, ''); let v;
  const grp = s.split(/[.,]/);
  if(!seps) v = +s;
  else if(grp.length > 2 && grp.slice(1).every(x => x.length === 3) && grp[0].length <= 3) v = +grp.join('');   // 20,000.000 (OCR mixes separators)
  else {
    const last = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
    const tail = s.slice(last + 1), lastSep = s[last];
    const mixed = s.includes('.') && s.includes(',');
    if(mixed){ v = +(s.slice(0, last).replace(/[.,]/g, '') + '.' + tail); }
    else if(tail.length === 3 && (seps.length > 1 || lastSep === '.' || s.slice(0, last).length <= 3)) v = +s.replace(/[.,]/g, '');
    else v = +(s.slice(0, last).replace(/[.,]/g, '') + '.' + tail);
  }
  return isFinite(v) ? (neg ? -v : v) : null;
};

/* ---------- Vietnamese amounts in words ---------- */
const DIG = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
function tri(n, full){
  const h = Math.floor(n / 100), t = Math.floor(n % 100 / 10), u = n % 10, w = [];
  if(full || h) w.push(DIG[h], 'trăm');
  if(t > 1){ w.push(DIG[t], 'mươi'); if(u === 1) w.push('mốt'); else if(u === 5) w.push('lăm'); else if(u === 4) w.push('tư'); else if(u) w.push(DIG[u]); }
  else if(t === 1){ w.push('mười'); if(u === 5) w.push('lăm'); else if(u) w.push(DIG[u]); }
  else if(u){ if(full || h) w.push('lẻ'); w.push(DIG[u]); }
  return w;
}
X.words = n => {
  n = Math.round(Math.abs(n)); if(!n) return 'Không đồng';
  const units = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ', 'triệu tỷ']; const parts = []; let i = 0;
  while(n > 0){ parts.push([n % 1000, i]); n = Math.floor(n / 1000); i++; }
  const w = []; parts.reverse().forEach(([g, k], idx) => { if(!g) return; w.push(...tri(g, idx > 0), units[k]); });
  const s = w.filter(Boolean).join(' ') + ' đồng'; return s[0].toUpperCase() + s.slice(1);
};
const noAcc = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
X.noAcc = noAcc;
/* Vietnamese number words (also without accents, as OCR often loses them) → number */
X.wordsToNum = text => {
  const t = noAcc(text).toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean);
  const D = {khong:0, mot:1, mots:1, hai:2, ba:3, bon:4, tu:4, nam:5, lam:5, sau:6, bay:7, tam:8, chin:9};
  let total = 0, group = 0, cur = 0, seen = false, lastDigit = null;
  for(const w of t){
    if(w in D){ cur += D[w]; lastDigit = D[w]; seen = true; continue; }
    if(w === 'muoi'){ seen = true; if(lastDigit !== null && cur % 10 === lastDigit && lastDigit > 0){ cur = cur - lastDigit + lastDigit * 10; } else cur += 10; lastDigit = null; continue; }
    if(w === 'tram'){ cur = cur * 100; lastDigit = null; continue; }
    if(w === 'le' || w === 'linh' || w === 'va') continue;
    if(w === 'nghin' || w === 'ngan'){ group += (cur || 1) * 1000; cur = 0; lastDigit = null; continue; }
    if(w === 'trieu'){ total += (group + cur) * 1e6; group = 0; cur = 0; lastDigit = null; continue; }
    if(w === 'ty' || w === 'ti'){ total = (total + group + cur) * 1e9; group = 0; cur = 0; lastDigit = null; continue; }
    if(w === 'dong' || w === 'chan') break;
  }
  return seen ? total + group + cur : null;
};
}
