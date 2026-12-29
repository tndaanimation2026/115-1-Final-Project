import { ready, admin, explain, cleanName } from './store.js?v=5';
import { preview, fontsReady } from './shared.js?v=5';
const $ = id => document.getElementById(id), el = (t, x, c) => { const e = document.createElement(t); if (x != null) e.textContent = x; if (c) e.className = c; return e; };
let all = { open: true, people: [] }, tab = 'all', cur = null, blob = null, busy = false;
const state = p => p.pub ? 'pub' : p.out ? 'out' : 'none';
const NAME = { pub: '在書裡', out: '已拿下', none: '還沒交' }, book = () => all.people.filter(p => p.pub).sort((a, b) => a.pub.order - b.pub.order);
const say = t => { $('note').textContent = t; };
async function act(b, fn, err) { if (busy) return; busy = true; const l = b.textContent; b.disabled = true; try { await fn(); } catch (e) { console.error(e); err.textContent = explain(e); } b.disabled = false; if (b.textContent === '處理中…') b.textContent = l; busy = false; }

async function load() { all = await admin.all(); draw(); }
function draw() {
  const order = book(), people = [...order, ...all.people.filter(p => !p.pub).sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'))], n = k => k === 'all' ? people.length : people.filter(p => state(p) === k).length;
  $('tabs').replaceChildren(...[['all', '全部'], ['pub', '在書裡'], ['none', '還沒交'], ['out', '已拿下']].map(([k, t]) => { const b = el('button', t); b.type = 'button'; b.append(el('b', n(k))); b.setAttribute('aria-pressed', tab === k); b.onclick = () => { tab = k; draw(); }; return b; }));
  $('gate').textContent = all.open ? '截止收件' : '重新開放收件'; const list = people.filter(p => tab === 'all' || state(p) === tab);
  $('list').replaceChildren(...list.map(p => {
    const d = p.pub || p.out || {}, i = order.indexOf(p), r = el('div', null, 'p'), who = el('div', p.name), s = el('div', NAME[state(p)], state(p) === 'out' ? 'wait' : ''), acts = el('div', null, 'row'), btn = (t, label, fn, off) => { const b = el('button', t, 'btn small'); b.type = 'button'; b.setAttribute('aria-label', label); b.disabled = !!off; b.onclick = () => fn(b); acts.append(b); };
    
    if (i >= 0) { btn('↑', p.name + ' 往前移', b => move(b, i, -1), i === 0); btn('↓', p.name + ' 往後移', b => move(b, i, 1), i === order.length - 1); }
    if (p.pub || p.out) btn('查看', '打開 ' + p.name + ' 的作品', () => open(p)); btn('帳號', p.name + ' 的帳號', () => password(p));
    r.append(el('span', i >= 0 ? i + 1 : '', 'n'), who, el('div', d.title || '', 't'), s, acts); return r;
  }));
  if (!list.length) $('list').append(el('p', all.people.length ? '這一類目前沒有人。' : '還沒有帳號。按「新增帳號」貼上全班名單。', 'soft'));
}
const move = (b, i, d) => act(b, async () => { const l = book(), [p] = l.splice(i, 1); l.splice(i + d, 0, p); await admin.reorder(l); l.forEach((q, k) => { q.pub.order = k + 1; }); draw(); }, $('note'));

/* 查看、修改、拿下 */
const vals = () => ({ title: $('o-title').value.trim(), author: $('o-author').value.trim(), note: $('o-note').value.trim(), layout: $('o-layout').value });
let timer = 0; const paint = () => { clearTimeout(timer); timer = setTimeout(async () => { await fontsReady; if (cur) preview($('L'), $('R'), vals(), blob); }, 150); };
async function open(p) {
  cur = p; blob = null; const d = p.pub || p.out; $('o-name').textContent = p.name; for (const k of ['title', 'note', 'author', 'layout']) $('o-' + k).value = d[k]; $('o-why').value = ''; $('o-err').textContent = '';
  $('o-ok').textContent = p.pub ? '儲存修改' : '放回書裡'; $('o-back').hidden = !p.pub; $('o-info').textContent = `${NAME[state(p)]}　圖檔 ${d.w} × ${d.h} 像素${p.out && !p.pub && p.out.feedback ? '　拿下原因：' + p.out.feedback : ''}`; $('d-one').showModal(); paint();
  try { const b = await admin.image(p.id, !!p.pub); if (cur === p) { blob = b; paint(); } } catch (e) { $('o-err').textContent = '圖片讀不到：' + explain(e); }
}
for (const k of ['title', 'author', 'note', 'layout']) $('o-' + k).oninput = paint;
$('o-form').onsubmit = e => { e.preventDefault(); const p = cur, d = vals(); if (!d.title || !d.author) { $('o-err').textContent = '作品名稱和姓名不能空白。'; return; } act($('o-ok'), async () => { await (p.pub ? admin.edit(p, d) : admin.putBack(p, d)); $('d-one').close(); await load(); say(p.pub ? `《${d.title}》已儲存。` : `《${d.title}》已經放回書裡。`); }, $('o-err')); };
$('o-down').onclick = () => { const p = cur; act($('o-down'), async () => { await admin.takeDown(p, $('o-why').value.trim()); $('d-one').close(); await load(); say(`${p.name} 的作品已從書裡拿下，可以在「已拿下」裡放回去。`); }, $('o-err')); };
$('o-close').onclick = () => $('d-one').close(); $('d-one').onclose = () => { cur = null; };

/* 帳號 */
const save = (name, b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
$('people').onclick = () => { $('n-err').textContent = $('n-msg').textContent = ''; $('d-new').showModal(); };
$('n-form').onsubmit = e => {
  e.preventDefault(); $('n-err').textContent = ''; const have = new Set(all.people.map(p => cleanName(p.name))), rows = [], wrong = [];
  // 一行一位：姓名和電話（整支或後四碼都可以），中間用逗號、空格或 Tab 隔開
  $('n-list').value.split('\n').map(l => l.trim()).filter(Boolean).forEach((l, i) => { const m = l.match(/^(.+?)[\s,，、]+([\d\s()+-]{4,})$/), name = m ? m[1].trim() : '', tel = m ? m[2].replace(/\D/g, '') : '', key = cleanName(name), dup = have.has(key); if (!key || key.length > 40 || tel.length < 4 || dup) wrong.push(`第 ${i + 1} 行「${name || l}」${dup ? '姓名重複，請在其中一位後面加字區別' : '格式不對，電話至少要 4 個數字'}`); else { have.add(key); rows.push([name, tel.slice(-4)]); } });
  if (wrong.length) { $('n-err').textContent = wrong.join('；') + '。請修正後再按一次。'; return; } if (!rows.length) { $('n-err').textContent = '請先貼上名單。'; return; }
  act($('n-go'), async () => { let k = 0; try { for (const [n, t] of rows) { $('n-msg').textContent = `建立中 ${k + 1} / ${rows.length}，請不要關閉`; await admin.create(n, t); $('n-list').value = rows.slice(++k).map(r => r.join(',')).join('\n'); } $('n-msg').textContent = `完成，建立了 ${rows.length} 個帳號。同學可以用姓名和電話後四碼登入了。`; } catch (x) { $('n-msg').textContent = `已建立 ${k} 個，停在「${rows[k][0]}」。剩下的還留在名單裡，處理完可以再按一次。`; throw x; } finally { await load().catch(() => { }); } }, $('n-err'));
};
$('n-close').onclick = () => $('d-new').close();
let who = null, sure = false; const calmDel = () => { sure = false; $('w-del').textContent = '刪除帳號'; };
async function password(p) { who = p; calmDel(); $('w-h').textContent = p.name; $('w-pw').value = ''; $('w-err').textContent = ''; $('d-pw').showModal(); try { const v = await admin.password(p.id); if (who === p) $('w-pw').value = v; } catch (e) { $('w-err').textContent = explain(e); } }
$('w-new').onclick = () => { const v = $('w-pw').value.trim(), p = who; if (!/^\d{4}$/.test(v)) { $('w-err').textContent = '請輸入 4 個數字。'; return; } act($('w-new'), async () => { await admin.setPassword(p, v); $('d-pw').close(); say(`${p.name} 的電話後四碼已更新。`); }, $('w-err')); };
$('w-del').onclick = () => { const p = who; if (!sure) { sure = true; $('w-del').textContent = '確定刪除'; $('w-err').textContent = p.pub || p.out ? '帳號和作品會一起刪除，不能復原。' : '帳號刪除後不能復原。'; return; } act($('w-del'), async () => { await admin.remove(p); $('d-pw').close(); await load(); say(`已刪除 ${p.name} 的帳號。`); }, $('w-err')); };
$('w-close').onclick = () => $('d-pw').close();

/* 收件開關、匯出 */
$('gate').onclick = () => act($('gate'), async () => { await admin.gate(!all.open); all.open = !all.open; draw(); say(all.open ? '開放收件中。' : '已截止，同學不能再送出或修改。'); }, $('note'));
$('pack').onclick = () => act($('pack'), async () => {
  const l = book(); if (!l.length) { say('書裡還沒有作品，有同學交件後才能匯出。'); return; } const zip = new JSZip(), out = [];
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
