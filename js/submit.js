import { ready, student, explain } from './store.js?v=9';
import { preview, fontsReady } from './shared.js?v=9';
const $ = id => document.getElementById(id);
let uid = '', data = null, image = null, fresh = null, busy = false;

const LIMIT = 960000;   // 資料庫一筆最多 1 MiB，留一點空間
async function shrink(file) {
  let bmp; try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { throw new Error('這張圖打不開。請換成 JPG 或 PNG；iPhone 拍的 HEIC 照片要先轉檔。'); }
  const c = document.createElement('canvas'), x = c.getContext('2d');
  for (const side of [2000, 1800, 1600, 1400, 1200]) {
    const k = Math.min(1, side / Math.max(bmp.width, bmp.height)); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, c.width, c.height);
    for (const q of [.92, .86, .8, .72]) { const b = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); if (b && b.size <= LIMIT) return { blob: b, w: c.width, h: c.height }; }
  }
  throw new Error('這張圖縮不到可以上傳的大小，請先另存成 JPG 再試。');
}
const values = () => ({ title: $('title').value.trim(), note: $('note').value.trim(), layout: $('layout').value });
let timer = 0; const paint = () => { $('l-tip').hidden = $('layout').value !== 'wide'; $('count').textContent = `${$('note').value.length} / 300 字，建議 200 字以內`; clearTimeout(timer); timer = setTimeout(async () => { await fontsReady; preview($('L'), $('R'), { ...values(), author: data.me.name }, image); }, 200); };

function show(line, more) { const s = document.createElement('strong'); s.textContent = line; $('state').replaceChildren(s, more || ''); }
function status() {
  const { out, pub, open } = data;
  if (!open) show('收件已截止', pub ? '你的作品已經在書裡了。' : '有問題請直接聯絡老師。');
  else if (pub) show('你的作品已經在書裡了', '想改的話，修改後再送出一次，書裡會直接更新。');
  else if (out) show('老師把作品先拿下了', (out.feedback ? '老師的說明：' + out.feedback + '。' : '') + '修改後再送出，就會回到書裡。');
  else show('還沒交件', '填好下面的資料、選一張圖。送出後會直接出現在書裡。');
  for (const id of ['title', 'note', 'file', 'layout', 'send']) $(id).disabled = !open; $('send').textContent = pub || out ? '送出修改' : '送出作品';
}
async function enter(user) {
  $('login').hidden = !!user; $('work').hidden = true; $('out').hidden = !user; $('msg').hidden = !user; if (!user) { uid = ''; return $('acct').focus(); }
  $('msg').textContent = '讀取中…'; uid = user.uid;
  try { data = await student.load(uid); } catch (e) { $('msg').textContent = explain(e); return; }
  if (!data.me) { $('msg').textContent = '這個帳號不在名單上，請聯絡老師。'; return; }
  image = data.image; fresh = null; const d = data.pub || data.out || {}; $('hello').textContent = data.me.name + '，你好'; $('title').value = d.title || ''; $('note').value = d.note || ''; $('layout').value = d.layout || 'page'; $('file').value = '';
  $('msg').hidden = true; $('work').hidden = false; status(); paint();
}
$('login').onsubmit = async e => { e.preventDefault(); if (busy) return; const a = $('acct').value.trim(), p = $('pw').value; if (!a || !/^\d{4}$/.test(p)) { $('l-err').textContent = '請輸入姓名和電話後四碼（4 個數字）。'; return; } busy = true; $('l-err').textContent = ''; try { await student.login(a, p); $('pw').value = ''; } catch (x) { $('l-err').textContent = explain(x); } busy = false; };
$('out').onclick = () => student.logout();
$('title').oninput = $('note').oninput = $('layout').onchange = paint;
$('file').onchange = async () => {
  const f = $('file').files[0]; if (!f) return; $('err').textContent = ''; $('send').disabled = true; $('send').textContent = '處理圖片中…';
  try { fresh = await shrink(f); image = fresh.blob; } catch (e) { $('err').textContent = e.message; $('file').value = ''; } status(); paint();
};
$('form').onsubmit = async e => {
  e.preventDefault(); if (busy) return; const d = values(), bad = (m, id) => { $('err').textContent = m; if (id) $(id).focus(); };
  if (!d.title) return bad('請填作品名稱。', 'title'); if (!d.note) return bad('請寫作品介紹，一兩句也可以。', 'note'); if (!image) return bad('請選擇畫作圖檔。', 'file');
  busy = true; $('err').textContent = ''; $('send').disabled = true; $('send').textContent = '送出中…';
  try { await student.submit(uid, { ...d, w: fresh ? fresh.w : (data.pub || data.out).w, h: fresh ? fresh.h : (data.pub || data.out).h }, fresh ? fresh.blob : data.pub ? null : image, data); data = await student.load(uid); image = data.image || image; fresh = null; $('file').value = ''; status(); $('state').scrollIntoView({ block: 'center' }); }
  catch (x) { bad(explain(x)); $('send').disabled = false; $('send').textContent = data.pub || data.out ? '送出修改' : '送出作品'; } busy = false;
};
if (!ready) $('msg').textContent = '交件功能還沒設定好，請聯絡老師。'; else student.watch(enter).catch(e => { $('msg').textContent = explain(e); });
