/* Bảng danh sách: cột trống ở mọi dòng thì ẩn đi, để không thấy cả cột “—”. Bảng nhập liệu kiểu Excel (HSTT) và hộp thoại giữ nguyên. */
{
const A = window.App;
const blank = c => !c.querySelector('button,input,select,a,img,svg,.tag,.chip,.steps') && /^[\s—–\-]*$/.test(c.textContent);
function tidyTables(root){
  root.querySelectorAll('table').forEach(t => {
    if(t.classList.contains('xl') || t.closest('.scrim,.cmenu') || t.dataset.keepcols !== undefined) return;
    const head = t.tHead && t.tHead.rows.length === 1 ? t.tHead.rows[0] : null; if(!head) return;
    const n = head.cells.length; if(n < 3 || [...head.cells].some(c => c.colSpan > 1)) return;
    const body = [...t.tBodies].flatMap(b => [...b.rows]).filter(r => r.cells.length > 1 && !r.querySelector('.empty'));
    if(body.length < 2 || body.some(r => r.cells.length !== n || [...r.cells].some(c => c.colSpan > 1))) return;
    for(let i = 0; i < n; i++){
      const hide = body.every(r => blank(r.cells[i]));
      if(head.cells[i].classList.contains('colhide') !== hide){ head.cells[i].classList.toggle('colhide', hide); body.forEach(r => r.cells[i].classList.toggle('colhide', hide)); }
      else if(hide) body.forEach(r => r.cells[i].classList.add('colhide'));
    }
  });
}
let t = null;
const run = () => { clearTimeout(t); t = setTimeout(() => { const m = document.querySelector('main'); if(m) tidyTables(m); }, 120); };
new MutationObserver(muts => { if(muts.some(m => !(m.target.closest && m.target.closest('table.xl')))) run(); }).observe(document.body, {childList:true, subtree:true});
A.tidyTables = tidyTables;
}
