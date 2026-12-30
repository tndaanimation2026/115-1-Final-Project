import { ready, admin, explain } from './store.js?v=13';
import { preview, fontsReady, shrink } from './shared.js?v=13';
const $ = id => document.getElementById(id), el = (t, x, c) => { const e = document.createElement(t); if (x != null) e.textContent = x; if (c) e.className = c; return e; };
let all = [], tab = 'pub', cur = null, img = null, busy = false;      // img = { blob, w, h, fresh }
let queue = [], total = 0, added = 0;                                    // 這次選了、還沒處理完的圖
const book = () => all.filter(p => p.pub).sort((a, b) => a.pub.order - b.pub.order), say = t => { $('note').textContent = t; };
async function act(b, fn, err) { if (busy) return; busy = true; b.disabled = true; err.textContent = ''; try { await fn(); } catch (e) { console.error(e); err.textContent = explain(e); } b.disabled = false; busy = false; }

async function load() { all = await admin.all(); draw(); }
function draw() {
  const order = book(), outs = all.filter(p => p.out), list = tab === 'pub' ? order : outs;
  $('tabs').replaceChildren(...[['pub', '在書裡', order], ['out', '已拿下', outs]].map(([k, t, l]) => { const b = el('button', t); b.type = 'button'; b.append(el('b', l.length)); b.setAttribute('aria-pressed', tab === k); b.onclick = () => { tab = k; draw(); }; return b; }));
  $('list').replaceChildren(...list.map((p, i) => {
    const d = p.pub || p.out, r = el('div', null, 'p'), acts = el('div', null, 'row'), btn = (t, label, fn, off) => { const b = el('button', t, 'btn small'); b.type = 'button'; b.setAttribute('aria-label', label); b.disabled = !!off; b.onclick = () => fn(b); acts.append(b); };
    if (p.pub) { btn('↑', d.author + ' 往前移', b => move(b, i, -1), i === 0); btn('↓', d.author + ' 往後移', b => move(b, i, 1), i === order.length - 1); }
    btn(p.pub ? '修改' : '查看', '打開 ' + d.author + ' 的作品', () => open(p));
    r.append(el('span', p.pub ? i + 1 : '', 'n'), el('div', d.author), el('div', d.title, 't'), el('div', d.layout === 'wide' ? '跨兩頁' : '', 'soft'), acts); return r;
  }));
  if (!list.length) $('list').append(el('p', tab === 'pub' ? '書裡還沒有作品。按「上傳作品」選圖檔。' : '沒有拿下的作品。', 'soft'));
}
const move = (b, i, d) => act(b, async () => { const l = book(), [p] = l.splice(i, 1); l.splice(i + d, 0, p); await admin.reorder(l); l.forEach((q, k) => { q.pub.order = k + 1; }); draw(); }, $('note'));

/* 編輯視窗：新上傳、修改、查看拿下的作品共用。cur = null 代表沒開，cur.file 代表新的圖 */
const FIELDS = ['author', 'title', 'note', 'layout'], vals = () => Object.fromEntries(FIELDS.map(k => [k, $('o-' + k).value.trim()]));
let timer = 0; const paint = () => { $('o-count').textContent = `${$('o-note').value.length} / 300 字，建議 200 字以內`; clearTimeout(timer); timer = setTimeout(async () => { const p = cur, d = vals(), draw = () => { if (cur && cur === p) preview($('L'), $('R'), vals(), img && img.blob); }; await fontsReady(d.author + d.title + d.note, draw); draw(); }, 150); };
function show(p, d, head) {
  cur = p; img = null; const isNew = !!p.file, out = !!p.out; $('o-name').textContent = head; for (const k of FIELDS) { $('o-' + k).value = d[k] || (k === 'layout' ? 'page' : ''); $('o-' + k).disabled = out; }
  $('o-err').textContent = $('o-info').textContent = ''; $('o-file').value = ''; $('o-swap').hidden = $('o-skip').hidden = true; $('o-swap').hidden = isNew || out; $('o-skip').hidden = !isNew; $('o-down').hidden = !p.pub; $('o-del').hidden = !out; $('o-del').textContent = '刪除作品'; $('o-ok').disabled = false;
  $('o-ok').textContent = isNew ? '放進書裡' : out ? '放回書裡' : '儲存修改'; if (!$('d-one').open) $('d-one').showModal(); $('d-one').scrollTop = 0; paint();
}
const size = () => { $('o-info').textContent = img ? `圖檔 ${img.w} × ${img.h} 像素` : ''; };
async function open(p) {
  const d = p.pub || p.out; show(p, d, p.pub ? '修改作品' : '已拿下的作品');
  try { const b = await admin.image(p.id, !!p.pub); if (cur === p && !img) { img = { blob: b, w: d.w, h: d.h }; size(); paint(); } } catch (e) { if (cur === p) $('o-err').textContent = '圖片讀不到：' + explain(e); }
}
// 檔名「姓名_作品名稱.jpg」自動帶入；只有一段時，兩到四個中文字當姓名，其他當作品名稱
function guess(name) {
  const a = name.normalize('NFC').replace(/\.[^.]+$/, '').split(/[_\-－—–\s]+/).filter(x => x && !/^\d+$/.test(x)); if (!a.length || /^(IMG|DSC|DSCF|PXL|image|Screenshot|螢幕擷取畫面)/i.test(a[0])) return {};
  return a.length > 1 ? { author: a[0].slice(0, 40), title: a.slice(1).join(' ').slice(0, 40) } : /^[\u4e00-\u9fff]{2,4}$/.test(a[0]) ? { author: a[0] } : { title: a[0].slice(0, 40) };
}
async function next() {
  const f = queue.shift(); if (!f) { $('d-one').close(); return; }
  const p = { file: f }; show(p, guess(f.name), total > 1 ? `第 ${total - queue.length} 張，共 ${total} 張` : '上傳作品'); $('o-ok').disabled = true; $('o-info').textContent = '處理圖片中…';
  try { const r = await shrink(f); if (cur !== p) return; img = { ...r, fresh: true }; size(); $('o-ok').disabled = false; paint(); $(['author', 'title', 'note'].map(k => 'o-' + k).find(i => !$(i).value) || 'o-ok').focus(); }
  catch (e) { if (cur === p) { $('o-info').textContent = f.name; $('o-err').textContent = e.message; } }
}
$('add').onclick = () => $('files').click();
$('files').onchange = () => { queue = [...$('files').files].sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant', { numeric: true })); $('files').value = ''; total = queue.length; added = 0; say(''); if (total) next(); };
$('o-skip').onclick = () => { if (!busy) next(); };
$('o-file').onchange = async () => { const f = $('o-file').files[0], p = cur; if (!f) return; $('o-err').textContent = ''; $('o-ok').disabled = true; try { const r = await shrink(f); if (cur === p) { img = { ...r, fresh: true }; size(); paint(); } } catch (e) { if (cur === p) { $('o-err').textContent = e.message; $('o-file').value = ''; } } if (cur === p) $('o-ok').disabled = false; };
for (const k of FIELDS) $('o-' + k).oninput = paint;
$('o-form').onsubmit = e => {
  e.preventDefault(); const p = cur, d = vals(), i = img; if (!p || $('o-ok').disabled) return;
  if (!p.out) for (const [k, t] of [['author', '姓名'], ['title', '作品名稱']]) if (!d[k]) { $('o-err').textContent = `請填${t}。`; $('o-' + k).focus(); return; }
  act($('o-ok'), async () => {
    if (p.file) { await admin.add(d, i); if (cur !== p) { await load(); say(`《${d.title}》已經放進書裡。`); return; } added++; await next(); return; }
    await (p.out ? admin.putBack(p) : admin.edit(p, d, i && i.fresh ? i : null)); $('d-one').close(); await load(); say(p.out ? `《${p.out.title}》已經放回書裡。` : `《${d.title}》已儲存。`);
  }, $('o-err')).then(() => { if (cur && cur.file && !img) $('o-ok').disabled = true; });
};
$('o-down').onclick = () => { const p = cur; act($('o-down'), async () => { await admin.takeDown(p); $('d-one').close(); await load(); say(`《${p.pub.title}》已從書裡拿下，可以在「已拿下」裡放回去。`); }, $('o-err')); };
$('o-del').onclick = () => { const p = cur; if ($('o-del').textContent !== '確定刪除') { $('o-del').textContent = '確定刪除'; $('o-err').textContent = '刪除後不能復原。'; return; } act($('o-del'), async () => { await admin.remove(p); $('d-one').close(); await load(); say(`《${p.out.title}》已刪除。`); }, $('o-err')); };
$('o-close').onclick = () => $('d-one').close();
$('d-one').onclose = () => {
  cur = null; if (!total) return; const n = total, left = n - added; total = 0; queue = [];
  if (added) load().catch(e => say(explain(e))); say(`已放進書裡 ${added} 件${left ? `，還有 ${left} 張沒有放` : ''}。`);
};

/* 匯出 */
const save = (name, b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
$('pack').onclick = () => act($('pack'), async () => {
  const l = book(); if (!l.length) { say('書裡還沒有作品，上傳後才能匯出。'); return; } const zip = new JSZip(), out = [];
  for (const [i, p] of l.entries()) { say(`打包中 ${i + 1} / ${l.length}`); const f = `images/${String(i + 1).padStart(2, '0')}.jpg`; zip.file(f, await admin.image(p.id, true)); out.push({ id: 'w' + (i + 1), title: p.pub.title, author: p.pub.author, note: p.pub.note, layout: p.pub.layout, image: f }); }
  zip.file('works.json', JSON.stringify(out, null, 1)); save('exhibition.zip', await zip.generateAsync({ type: 'blob' })); say(`已匯出 ${l.length} 件。解壓縮後把 works.json 和 images 放進 GitHub，網站就不再需要資料庫。`);
}, $('note'));
$('again').onclick = () => act($('again'), async () => { await load(); say('已更新。'); }, $('note'));

/* 登入 */
$('google').onclick = () => act($('google'), () => admin.login(), $('i-err')); $('out').onclick = () => admin.logout();
async function enter(u) {
  $('in').hidden = !!u; $('out').hidden = !u; $('desk').hidden = true; $('msg').hidden = !u; if (!u) return; $('msg').textContent = '讀取中…';
  if (!window.BOOK.admins.includes(u.email)) { $('msg').textContent = `${u.email} 不是管理者。請登出後換一個帳號。`; return; }
  try { await load(); $('msg').hidden = true; $('desk').hidden = false; } catch (e) { console.error(e); $('msg').textContent = explain(e); }
}
if (!ready) $('msg').textContent = '還沒填 Firebase 設定。請照 README 的步驟，把設定值貼進 js/config.js。'; else admin.watch(enter).catch(e => { $('msg').textContent = explain(e); });
