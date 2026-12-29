/* 交件頁與管理頁共用：書頁預覽 */
document.querySelectorAll('.logo path').forEach(p => p.setAttribute('d', Art.LOGO));
let serial = 0; const files = new Map(); Pages.getBlob = async id => files.get(id);
export function preview(L, R, d, blob) { // 用跟故事書一樣的程式畫出這件作品的左右頁
  const id = 'p' + (blob ? (blob.__id = blob.__id || ++serial) : 0); if (blob) files.set(id, blob);
  const w = { id: id + '-' + ++serial, title: d.title || '作品名稱', author: d.author || '', note: d.note || '', asset: id, ctype: 'image/jpeg', layout: d.layout || 'page', layers: [] };
  Pages.set([w]); L.width = R.width = Pages.W; L.height = R.height = Pages.H;
  const draw = again => { Pages.draw(L, 'L', 1, again); Pages.draw(R, 'R', 1, again); };
  if (!blob) { Pages.draw(R, 'R', 1); const c = L.getContext('2d'); c.fillStyle = '#d8caa9'; c.fillRect(0, 0, L.width, L.height); c.fillStyle = '#73501a'; c.font = '500 44px "Noto Serif TC",serif'; c.textAlign = 'center'; c.fillText('你的畫會放在這裡', L.width / 2, L.height / 2); return; }
  draw(() => { if (Pages.works[0] === w) draw(null); });
}
export const fontsReady = Promise.race([Promise.all(['500 40px "Noto Serif TC"', '900 40px "Noto Serif TC"', '600 40px "Cinzel"'].map(k => document.fonts.load(k, Pages.words()))).catch(() => { }), new Promise(r => setTimeout(r, 5000))]);
