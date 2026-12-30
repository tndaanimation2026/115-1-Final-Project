/* 管理頁用：書頁預覽、圖片縮小 */
document.querySelectorAll('.logo path').forEach(p => p.setAttribute('d', Art.LOGO));
let serial = 0; const files = new Map(); Pages.getBlob = async id => files.get(id);
export function preview(L, R, d, blob) { // 用跟故事書一樣的程式畫出這件作品的左右頁
  const id = 'p' + (blob ? (blob.__id = blob.__id || ++serial) : 0); if (blob) files.set(id, blob);
  const w = { id: id + '-' + ++serial, title: d.title || '作品名稱', author: d.author || '', note: d.note || '', asset: id, ctype: 'image/jpeg', layout: d.layout || 'page', layers: [] };
  Pages.set([w]); L.width = R.width = Pages.W; L.height = R.height = Pages.H;
  const draw = again => { Pages.draw(L, 'L', 1, again); Pages.draw(R, 'R', 1, again); };
  if (!blob) { Pages.draw(R, 'R', 1); const c = L.getContext('2d'); c.fillStyle = '#d8caa9'; c.fillRect(0, 0, L.width, L.height); c.fillStyle = '#73501a'; c.font = '500 44px "Noto Serif TC",serif'; c.textAlign = 'center'; c.fillText('畫會放在這裡', L.width / 2, L.height / 2); return; }
  draw(() => { if (Pages.works[0] === w) draw(null); });
}
// 先等這件作品用到的字型；超過 4 秒就先畫，到齊後再叫 again 重畫
export async function fontsReady(text, again) { let late = false; const all = Fonts.ready(Pages.words() + text).then(() => { if (late) again(); }); await Promise.race([all, Fonts.sleep(4000).then(() => { late = true; })]); }

const LIMIT = 960000;   // 資料庫一筆最多 1 MiB，留一點空間
export async function shrink(file) {
  let bmp; try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { throw new Error('這張圖打不開。請換成 JPG 或 PNG；iPhone 拍的 HEIC 照片要先轉檔。'); }
  const c = document.createElement('canvas'), x = c.getContext('2d');
  for (const side of [2000, 1800, 1600, 1400, 1200]) {
    const k = Math.min(1, side / Math.max(bmp.width, bmp.height)); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, c.width, c.height);
    for (const q of [.92, .86, .8, .72]) { const b = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); if (b && b.size <= LIMIT) return { blob: b, w: c.width, h: c.height }; }
  }
  throw new Error('這張圖縮不到可以上傳的大小，請先另存成 JPG 再試。');
}
