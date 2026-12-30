/* 書頁是畫在畫布上的，字型沒到齊就會混到系統字。這裡負責確認每個字都到齊，失敗或太久就重抓。 */
const Fonts = (() => {
  const FACES = ['500 40px "Noto Serif TC"', '900 40px "Noto Serif TC"', '600 40px "Cinzel"'], sleep = t => new Promise(r => setTimeout(r, t));
  const attempt = text => Promise.race([Promise.all(FACES.map(k => document.fonts.load(k, text).then(l => l.length > 0).catch(() => false))).then(l => l.every(Boolean)), sleep(12000).then(() => false)]);
  let linking = null;
  const relink = () => linking || (linking = new Promise(done => { // 重新掛一次字型樣式表，瀏覽器才會重抓失敗的檔案
    const old = document.querySelector('link[href*="fonts.googleapis.com/css2"]'), n = old.cloneNode(), end = () => { linking = null; done(); };
    n.onload = () => { old.remove(); end(); }; n.onerror = () => { n.remove(); end(); }; old.after(n);
  }));
  // 全部到齊回傳 true；試了幾次還是不行回傳 false
  return { async ready(text) { for (let i = 0; ; i++) { if (await attempt(text)) return true; if (i > 4) return false; await sleep(600 * 2 ** i); await relink(); } }, sleep };
})();
