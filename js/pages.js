/* 把每一頁畫成 canvas，再貼到 3D 書頁上。
   跨頁 0 是扉頁，1..N 是作品（左圖右文），N+1 是結尾。 */
const Pages = (() => {
  const W = 1200, H = 1376, INK = '#2c2320', RED = '#6b0f1c', GREEN = '#73501a', PAPER = '#d8caa9', GOLD = '#cf9f43';
  /* 字型分工：思源宋體是書的本體（標題 900、內文與旁白 500），中文只用這一套，
     Cinzel 只用在 TNDA 與頁碼。內文的英文沿用思源宋體。 */
  const SONG = '"Noto Serif TC","Songti TC","PMingLiU",serif';
  const S = px => `900 ${px}px ${SONG}`, f = px => `500 ${px}px ${SONG}`, L = px => `600 ${px}px "Cinzel",${SONG}`;
  let big = false;                 // 手機一次看一頁，字要放大
  let works = [];
  const media = new Map();         // asset id -> {el, video, ready}

  const DEMO = [
    ['離家的那一夜', '門在身後關上，窗裡還亮著燈。母親只交代了一句：不要離開大路。我把家放在畫面最左邊，其餘全部留給夜色，讓她一出門就已經離家很遠。'],
    ['森林深處', '霧把樹一層一層吃掉，越遠越淡，只有她手上的燈是暖的。樹幹之間藏了三雙眼睛，觀眾通常會比她先發現。'],
    ['牠先開口', '「妳要去哪裡？」狼的身體占滿整個畫面，頭卻壓低到她的高度。整張只用紅與黑，斗篷幾乎融進背景，危險和主角共用同一個顏色。'],
    ['花開在暗處', '她離開大路去採花。花只有紅與灰白，越靠近鏡頭越密，像是在把路蓋掉。後方那雙眼睛一直沒有移動。'],
    ['外婆的耳朵', '「外婆，妳的耳朵怎麼這麼大？」房間裡唯一的光來自她提的燈。我讓光只照到牙齒和帽沿，其他的留給觀眾自己想像。']
  ].map(([title, note], i) => ({ id: 'demo' + i, title, note, author: '示範作品', demo: i, layout: i === 2 ? 'wide' : 'page', wide: [0, 'forest', 'wolf', 'flower'][i] }));

  /* 滿版跨頁：作品橫跨左右兩頁，最多三個圖層，滑鼠移動時各層位移不同 */
  const SW = 2200, SH = Math.round(SW * H / W / 2), CROP = .03, spreads = new Map(), isWide = w => !!w && w.layout === 'wide';
  const cover2 = (c, el, iw, ih) => { const w = c.canvas.width, h = c.canvas.height, k = Math.max(w / iw, h / ih); c.drawImage(el, (w - iw * k) / 2, (h - ih * k) / 2, iw * k, ih * k); };
  function spread(w, n, redraw) {
    let e = spreads.get(w.id); if (e && e.ready) { spreads.delete(w.id); spreads.set(w.id, e); return e; }
    let art; if (w.demo != null) { const one = Art.canvas(SW, SH); Art.wides[w.wide].forEach(fn => { const c = Art.canvas(SW, SH); fn(c.getContext('2d'), SW, SH); one.getContext('2d').drawImage(c, 0, 0); }); art = [one]; }
    else {
      const m = [w.asset, ...w.layers].map((id, i) => load({ asset: id, ctype: i ? 'image/png' : w.ctype }, redraw)); if (m[0].bad) return { bad: true }; if (m.some(x => !x.ready && !x.bad)) return {};
      art = m.filter(x => x.ready).map(x => { const c = x.video ? Art.canvas(1280, Math.round(1280 * SH / SW)) : Art.canvas(SW, SH); cover2(c.getContext('2d'), x.el, x.w, x.h); return c; });
    }
    e = { ready: true, art, top: overlay(w, bright(art)) }; spreads.set(w.id, e); if (spreads.size > 3) spreads.delete(spreads.keys().next().value); return e;
  }
  const DEPTH = [-.35, .4, 1.1]; // 遠、中、近各層的位移比例
  function compose(c, e, side, sx = 0, sy = 0) {
    e.art.forEach((a, i) => { const k = 1 - 2 * CROP, w = a.width, h = a.height, d = DEPTH[i]; c.drawImage(a, w * (CROP + sx * d + (side === 'R' ? k / 2 : 0)), h * (CROP + sy * d), w * k / 2, h * k, 0, 0, W, H); });
    c.drawImage(e.top, side === 'R' ? SW / 2 : 0, 0, SW / 2, SH, 0, 0, W, H);
  }
  function flat2(w) { const e = spread(w, 1, null), o = Art.canvas(SW, SH), c = o.getContext('2d'); if (e.ready) e.art.forEach(a => c.drawImage(a, 0, 0, SW, SH)); return o; }
  function bright(art) { // 右下角放字的地方亮不亮，決定用深色字還是淺色字
    const c = Art.canvas(24, 12).getContext('2d', { willReadFrequently: true }); art.forEach(a => c.drawImage(a, a.width * .56, a.height * .66, a.width * .36, a.height * .28, 0, 0, 24, 12));
    const d = c.getImageData(0, 0, 24, 12).data; let t = 0; for (let i = 0; i < d.length; i += 4) t += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; return t / (d.length / 4) > 135;
  }
  function overlay(w, light) { // 書溝陰影、標題與介紹
    const o = Art.canvas(SW, SH), mid = SW / 2; let c = o.getContext('2d'); const g = c.createLinearGradient(mid - 120, 0, mid + 120, 0); [[0, 0], [.42, .32], [.5, .6], [.58, .32], [1, 0]].forEach(([p, a]) => g.addColorStop(p, `rgba(8,3,3,${a})`)); c.fillStyle = g; c.fillRect(mid - 120, 0, 240, SH);
    const v = c.createRadialGradient(mid, SH / 2, SH * .6, mid, SH / 2, SW * .62); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.15)'); c.fillStyle = v; c.fillRect(0, 0, SW, SH);
    c.strokeStyle = GOLD; c.lineWidth = 3; c.globalAlpha = .8; c.strokeRect(36, 36, SW - 72, SH - 72); Art.four(c, SW, SH, 46, .62, GOLD); c.globalAlpha = 1;
    const ink = Art.canvas(SW, SH), edge = c; c = ink.getContext('2d'); const x = mid + 150, max = SW - x - 150; c.textAlign = 'left'; let tp = big ? 84 : 66, T; do { tp -= 4; c.font = S(tp); T = wrap(c, w.title, max); } while (T.length > 1 && tp > 44); T = T.slice(0, 2);
    const bp = big ? 50 : 34, bl = Math.round(bp * 1.7); c.font = f(bp); const all = wrap(c, w.note || '', max), L = all.slice(0, 4); if (all.length > 4) L[3] = L[3].slice(0, -2) + '…'; let y = SH - 118 - L.length * bl; c.fillStyle = light ? '#241012' : '#fff6e0'; L.forEach((l, i) => i === L.length - 1 ? c.fillText(l, x, y + bp + i * bl) : justify(c, l, x, y + bp + i * bl, max));
    c.fillStyle = light ? '#5c3d10' : '#f0c568'; c.font = f(big ? 48 : 34); c.fillText(w.author, x, y - 22); c.fillStyle = light ? RED : '#f6e7c1'; c.font = S(tp); T.forEach((l, i) => c.fillText(l, x, y - (big ? 104 : 80) - (T.length - 1 - i) * tp * 1.2)); 
    // 不蓋底色，只在筆畫周圍加一圈對比色
    edge.shadowColor = light ? 'rgba(255,248,232,.95)' : 'rgba(0,0,0,.9)'; for (const b of [22, 10, 4, 4]) { edge.shadowBlur = b; edge.drawImage(ink, 0, 0); } edge.shadowColor = 'transparent'; edge.drawImage(ink, 0, 0); return o;
  }

  let getBlob = async () => { throw new Error('no source'); };   // 由各頁面指定圖片從哪裡來
  function load(w, done) {
    if (w.demo != null) { if (!w.art) { w.art = Art.canvas(1040, 1200); Art.scenes[w.demo](w.art.getContext('2d'), 1040, 1200); } return { el: w.art, w: 1040, h: 1200, ready: true }; }
    let m = media.get(w.asset);
    if (m) { if (!m.ready && !m.bad) m.wait.push(done); return m; }
    m = { ready: false, wait: [done], video: /^video\//.test(w.ctype) }; media.set(w.asset, m);
    const fin = bad => { m.bad = bad; m.ready = !bad; m.wait.forEach(g => g && g()); m.wait = []; };
    getBlob(w.asset).then(b => {
      const url = URL.createObjectURL(b);
      if (m.video) {
        const v = m.el = document.createElement('video'); v.muted = v.loop = v.playsInline = true; v.preload = 'auto';
        v.onloadeddata = () => { m.w = v.videoWidth; m.h = v.videoHeight; fin(false); }; v.onerror = () => fin(true); v.src = url;
      } else {
        const i = new Image(); i.onload = () => {     // 縮到書頁需要的大小，節省記憶體
          const k = Math.min(1, 2200 / Math.max(i.naturalWidth, i.naturalHeight)), c = Art.canvas(Math.max(1, i.naturalWidth * k | 0), Math.max(1, i.naturalHeight * k | 0));
          c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); m.el = c; m.w = c.width; m.h = c.height; URL.revokeObjectURL(url); fin(false);
        }; i.onerror = () => fin(true); i.src = url;
      }
    }).catch(() => fin(true));
    return m;
  }

  let grain;
  function sheet(c, left) {
    c.fillStyle = PAPER; c.fillRect(0, 0, W, H);
    if (!grain) { grain = Art.canvas(256, 256); const g = grain.getContext('2d'), r = Art.rng(3); for (let i = 0; i < 1500; i++) { g.fillStyle = r() < .5 ? 'rgba(120,90,50,.06)' : 'rgba(255,255,255,.25)'; g.fillRect(r() * 256, r() * 256, 1 + r() * 3, 1 + r() * 2); } }
    c.fillStyle = c.createPattern(grain, 'repeat'); c.fillRect(0, 0, W, H);
    const o = c.createRadialGradient(W / 2, H / 2, H * .38, W / 2, H / 2, H * .82); o.addColorStop(0, 'rgba(150,100,35,0)'); o.addColorStop(1, 'rgba(66,34,12,.62)'); c.fillStyle = o; c.fillRect(0, 0, W, H); // 舊紙泛黃的邊
    const g = c.createLinearGradient(left ? W : 0, 0, left ? W - 170 : 170, 0); g.addColorStop(0, 'rgba(70,45,25,.34)'); g.addColorStop(1, 'rgba(70,45,25,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  }
  function corners(c) {
    c.strokeStyle = GREEN; c.lineWidth = 3; c.strokeRect(56, 56, W - 112, H - 112); c.lineWidth = 1.5; c.strokeRect(66, 66, W - 132, H - 132); c.fillStyle = PAPER;
    Art.four(c, W, H, 66, .72, GREEN);
  }
  // 中文逐字斷行，英數字整個詞一起走，標點不放在行首
  function wrap(c, text, max, first = max, firstN = 0) {
    const out = []; let line = '';
    for (const tk of String(text).match(/\n|[A-Za-z0-9'’.-]+|[^\n]/gu) || []) {
      const lim = out.length < firstN ? first : max;
      if (tk === '\n') { out.push(line); line = ''; continue; }
      if (line && c.measureText(line + tk).width > lim && !/^[，。、；：！？」』）…]$/.test(tk)) { const q = line.length > 1 && /[「『《（]$/.test(line) ? line.slice(-1) : ''; out.push(q ? line.slice(0, -1) : line); line = q + tk.trim(); } else line += tk;
    }
    if (line) out.push(line); return out;
  }

  // 齊行：把多餘的寬度平均分到字距，右緣對齊；行尾的句讀掛在邊界外。段落最後一行維持原樣
  function justify(c, l, x, y, max) {
    const ch = Array.from(l), tail = /[，。、；：！？]/.test(ch[ch.length - 1]) ? ch.pop() : '', w = c.measureText(ch.join('')).width, em = c.measureText('國').width, gap = (max - w) / Math.max(1, ch.length - 1);
    if (ch.length < 2 || max - w > em * 2.2 || gap < -em * .12) return c.fillText(l, x, y);
    for (const k of ch) { c.fillText(k, x, y); x += c.measureText(k).width + gap; } if (tail) c.fillText(tail, x - gap, y);
  }
  function artPage(c, w, n, redraw) {
    sheet(c, true); const m = load(w, redraw), by = 56, bw = W - 112, bh = H - 112;   // 不裁切、不加框，放到最大；直幅的上下緣與右頁邊框對齊，橫幅左右對齊
    if (m.ready) {
      const k = Math.min(bw / m.w, bh / m.h), iw = m.w * k, ih = m.h * k, x = (W - iw) / 2, y = by + (bh - ih) / 2;
      c.save(); c.shadowColor = 'rgba(60,40,20,.45)'; c.shadowBlur = 22; c.shadowOffsetY = 8; c.fillStyle = INK; c.fillRect(x, y, iw, ih); c.restore();
      c.drawImage(m.el, x, y, iw, ih); m.rect = [x, y, iw, ih];
    } else { c.fillStyle = INK; c.font = f(40); c.textAlign = 'center'; c.fillText(m.bad ? '這件作品的檔案打不開' : '作品載入中…', W / 2, H / 2); }
  }
  function textPage(c, w, n) {
    sheet(c); corners(c); c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    const M = big ? 160 : 190; let tp = big ? 84 : 72, lines; for (let q = tp; q >= tp * .76; q -= 2) { c.font = S(q); if (c.measureText(w.title).width <= W - 2 * M) { tp = q; break; } } do { c.font = S(tp); lines = wrap(c, w.title, W - 2 * M); tp -= 8; } while (lines.length > 2 && tp > 40);
    let y = 316; c.fillStyle = RED; lines.slice(0, 3).forEach(l => { c.fillText(l, M, y); y += tp * 1.25; });
    c.fillStyle = INK; c.font = f(big ? 46 : 36); c.fillText(w.author, M, y); y += 40;
    c.fillStyle = GREEN; c.fillRect(M, y, W - 2 * M, 3); c.fillRect(M, y + 8, W - 2 * M, 1.5); y += 50;
    let plain = false; const note = (w.note || '').trim(); if (note) {
      const quote = /^[「『《（]/.test(note), head = Array.from(note)[quote ? 1 : 0] || '', rest = Array.from(note).slice(quote ? 2 : 1).join('');
      let px = big ? 54 : 40, L, cap, lh, room = H - 320 - y; const min = big ? 46 : 34, fit = () => { do { px -= 2; lh = px * 1.85; cap = lh + px; c.font = f(px); L = wrap(c, rest, W - 2 * M, W - 2 * M - cap - 28, 2); } while (L.length * lh > room && px > min); };
      fit(); if (L.length * lh > room) { px = big ? 48 : 38; room = H - 170 - y; plain = true; fit(); } // 長文就拿掉頁尾花飾，讓出空間
      Art.paper(c, 12, () => { c.fillStyle = RED; c.fillRect(M, y, cap, cap); }); // 花飾首字
      c.save(); c.beginPath(); c.rect(M, y, cap, cap); c.clip(); c.globalAlpha = .55; for (const [i, j, k] of [[.2, .2, 1], [.8, .2, -1], [.2, .8, -1], [.8, .8, 1]]) Art.scroll(c, M + cap * i, y + cap * j, cap * .2, 0, k, GOLD); c.globalAlpha = 1; c.strokeStyle = GOLD; c.lineWidth = 4; c.strokeRect(M + 7, y + 7, cap - 14, cap - 14); c.restore(); if (quote) { c.fillStyle = INK; c.textAlign = 'right'; c.font = f(px); c.fillText(note[0], M - 4, y + px * .88); }
      c.fillStyle = '#ecc671'; c.textAlign = 'center'; c.font = S(cap * .66); c.fillText(head, M + cap / 2, y + cap * .76);
      c.textAlign = 'left'; c.fillStyle = INK; c.font = f(px); const max = Math.floor(room / lh);
      const shown = L.slice(0, max); shown.forEach((l, i) => { const x = M + (i < 2 ? cap + 28 : 0), end = i === L.length - 1, cutOff = i === max - 1 && L.length > max, by = y + px * .88 + i * lh; end || cutOff ? c.fillText(cutOff ? l.slice(0, -1) + '…' : l, x, by) : justify(c, l, x, by, W - M - x); });
    }
    if (!plain) Art.flourish(c, W / 2, H - 140, .8, GREEN);
  }
  function endpaper(c) { // 環襯：黑底暗紅錦緞
    c.fillStyle = '#12080b'; c.fillRect(0, 0, W, H); Art.damask(c, W, H, '#3d0d17', 1.25);
    const o = c.createRadialGradient(W / 2, H / 2, H * .25, W / 2, H / 2, H * .8); o.addColorStop(0, 'rgba(0,0,0,0)'); o.addColorStop(1, 'rgba(0,0,0,.8)'); c.fillStyle = o; c.fillRect(0, 0, W, H);
    c.strokeStyle = GOLD; c.lineWidth = 4; c.strokeRect(60, 60, W - 120, H - 120); Art.four(c, W, H, 74, .8, GOLD); Art.logo(c, W / 2, H / 2 - 40, 230, GOLD);
    c.textAlign = 'center'; c.fillStyle = GOLD; c.font = L(48); c.fillText('TNDA 影視動畫', W / 2, H / 2 + 150);
    const g = c.createLinearGradient(W, 0, W - 170, 0); g.addColorStop(0, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  }
  function titlePage(c) {
    sheet(c); corners(c); c.textAlign = 'center'; c.fillStyle = RED; c.font = L(108); c.fillText('Little Red', W / 2, 252); c.fillText('Riding Hood', W / 2, 368);
    c.fillStyle = INK; c.font = f(big ? 44 : 38); c.fillText('很久很久以前，有人提著燈走進森林。', W / 2, 456); c.fillText('這一次，故事由我們來說。', W / 2, 518);
    Art.medal(c, W / 2, 820, 178, RED, PAPER);
    c.fillStyle = INK; c.font = L(36); c.fillText('115-1 影視動畫　期末展演', W / 2, 1176); Art.flourish(c, W / 2, 1225, .8, GREEN);
    if (works[0] && works[0].demo != null) { c.font = f(30); c.fillStyle = INK; c.fillText('示範頁，作品公開後會自動換掉', W / 2, 1288); }
  }
  function endArt(c) {
    sheet(c, true); const r = Art.rng(4); c.save(); c.beginPath(); c.rect(56, 56, W - 112, H - 112); c.clip(); const w = W - 168, h = H - 210, bw = W - 112, bh = H - 112, z = Math.max(bw / w, bh / h); c.translate(56 + (bw - w * z) / 2, 56 + bh - h * z); c.scale(z, z);
    Art.sky(c, w, h, '#120307', '#7a1a1c'); c.fillStyle = '#c8452f'; Art.dot(c, 520, 400, 190); Art.paper(c, 18, () => { for (let i = 0; i < 9; i++) Art.tree(c, i * 130, 840, 880, 24, '#350810', r); Art.hill(c, w, h, 820, 26, 1, '#350810'); });
    Art.paper(c, 22, () => { Art.hill(c, w, h, 950, 24, 3, '#0a0305'); Art.house(c, 800, 975, 2.6); Art.wolf(c, 330, 1000, 2.6, 1, '#0a0305', '#ffb53d'); }); Art.paper(c, 16, () => Art.girl(c, 560, 1090, 2.6)); for (let i = 0; i < 40; i++) Art.sprig(c, r() * w, h + 12, 50 + r() * 90, -1.57 + (r() - .5) * .8, '#040102', 5);
    c.restore();
  }
  function endText(c) {
    sheet(c); corners(c); c.textAlign = 'center';
    const names = [...new Set(works.filter(w => w.demo == null).map(w => w.author))];
    if (names.length) { c.fillStyle = GREEN; c.font = S(38); c.fillText('說故事的人', W / 2, 340); c.fillStyle = INK; let px = big ? 46 : 38, L; do { px -= 2; c.font = f(px); L = wrap(c, names.join('　'), W - 320); } while (L.length * px * 1.7 > 700 && px > 22); L.forEach((l, i) => c.fillText(l.trim(), W / 2, 425 + i * px * 1.7)); }
    else Art.medal(c, W / 2, H / 2 - 30, 190, RED, PAPER); Art.flourish(c, W / 2, H - 170, .9, GREEN);
  }
  // 封面分成三層：布面顏色、金屬與粗糙度、壓凹。金箔會隨角度反光。
  function cover(back) {     // back：封底，邊框左右相反（書脊在右），中央只留標誌
    const foil = Art.canvas(W, H), g = foil.getContext('2d'), G = '#f3c65c', r = Art.rng(12), cut = '#701522'; const mx = back ? W - 626 : 626;
    if (back) { g.save(); g.translate(W, 0); g.scale(-1, 1); }
    g.strokeStyle = G; g.lineWidth = 7; g.strokeRect(88, 46, W - 134, H - 92); g.lineWidth = 2.5; g.strokeRect(102, 60, W - 162, H - 120); g.fillStyle = G;
    g.save(); g.translate(42, 0); Art.four(g, W - 42, H, 76, 1.12, G); g.restore();
    Art.beads(g, 150, 490, H - 490, G); Art.beads(g, W - 108, 490, H - 490, G); if (back) g.restore();
    g.textAlign = 'center'; g.fillStyle = G;
    if (back) { Art.flourish(g, mx, 470, 1.15, G); Art.logo(g, mx, 640, 230, G); g.font = L(50); g.fillText('TNDA 影視動畫', mx, 850); g.font = L(42); g.fillText('115-1', mx, 926); g.save(); g.translate(mx, 1010); g.scale(1, -1); Art.flourish(g, 0, 0, 1.15, G); g.restore(); }
    else {
    g.font = L(104); g.fillText('Little Red', mx, 262); g.fillText('Riding Hood', mx, 376); 
    Art.medal(g, mx, 738, 208, G, cut); Art.logo(g, mx, 1130, 100, G); g.fillStyle = G; g.font = S(35); g.fillText('115-1 影視動畫　期末展演', mx, 1232); }
    g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(0,0,0,${r() * .7})`; g.fillRect(r() * W, r() * H, 1 + r() * 3, 1 + r() * 2); } g.globalCompositeOperation = 'source-over'; // 金箔磨損
    const col = Art.canvas(W, H), c = col.getContext('2d'), mr = Art.canvas(W, H), m = mr.getContext('2d'), bp = Art.canvas(W, H), b = bp.getContext('2d');
    c.fillStyle = '#4a0a15'; c.fillRect(0, 0, W, H); b.fillStyle = '#999'; b.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 4) { c.fillStyle = `rgba(0,0,0,${.05 + r() * .09})`; c.fillRect(0, y, W, 1.6); b.fillStyle = `rgba(0,0,0,${.1 + r() * .2})`; b.fillRect(0, y, W, 1.6); } for (let x = 0; x < W; x += 4) { c.fillStyle = `rgba(255,190,170,${r() * .07})`; c.fillRect(x, 0, 1.6, H); b.fillStyle = `rgba(255,255,255,${r() * .25})`; b.fillRect(x, 0, 1.6, H); }
    const o = c.createRadialGradient(W / 2, H / 2, H * .3, W / 2, H / 2, H * .8); o.addColorStop(0, 'rgba(20,0,4,0)'); o.addColorStop(1, 'rgba(20,0,4,.6)'); c.fillStyle = o; c.fillRect(0, 0, W, H); const cr = back ? W - 54 : 40; c.fillStyle = 'rgba(25,0,6,.5)'; c.fillRect(cr, 0, 14, H); b.fillStyle = '#222'; b.fillRect(cr, 0, 14, H);
    for (let i = 0; i < 260; i++) { const k = r() * 4 | 0, d = r() * r() * 26, x = k === 0 ? d : k === 1 ? W - d : r() * W, y = k === 2 ? d : k === 3 ? H - d : r() * H; c.fillStyle = `rgba(214,160,130,${r() * .3})`; c.fillRect(x, y, 2 + r() * 14, 1 + r() * 3); } // 磨白的邊角
    m.fillStyle = 'rgb(0,238,0)'; m.fillRect(0, 0, W, H); const mask = (src, k) => { const t = Art.canvas(W, H), x = t.getContext('2d'); x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = k; x.fillRect(0, 0, W, H); return t; };
    // 圓章裡挖空的線仍是布面
    const gd = g.getImageData(0, 0, W, H), px = gd.data; for (let i = 0; i < px.length; i += 4) if (px[i + 1] < 95) px[i + 3] = 0; g.putImageData(gd, 0, 0);
    c.drawImage(foil, 0, 0); m.drawImage(mask(foil, 'rgb(0,96,205)'), 0, 0); b.drawImage(mask(foil, '#3a3a3a'), 0, 0); return { col, mr, bp };
  }
  function widePage(c, w, n, side, redraw) {
    const e = spread(w, n, redraw); if (e.ready) return compose(c, e, side);
    sheet(c, side === 'L'); if (side === 'L') { c.fillStyle = INK; c.font = f(40); c.textAlign = 'center'; c.fillText(e.bad ? '這件作品的檔案打不開' : '作品載入中…', W / 2, H / 2); }
  }
  function draw(cv, side, n, redraw) {
    const c = cv.getContext('2d'), N = works.length; c.save(); c.clearRect(0, 0, W, H);
    if (n <= 0) side === 'L' ? endpaper(c) : titlePage(c); else if (n > N) side === 'L' ? endArt(c) : endText(c); else isWide(works[n - 1]) ? widePage(c, works[n - 1], n, side, redraw) : side === 'L' ? artPage(c, works[n - 1], n, redraw) : textPage(c, works[n - 1], n);
    c.restore();
  }
  const words = () => 'Little Red Riding Hood小紅帽故事書影視動畫期末展演TNDA很久以前，有人提著燈走進森林。這一次，故事由我們來說。熄還在目錄了謝你陪本書屬於是示範上傳第一件後會自動換掉走到外婆家人作品載入中0123456789' + works.map(w => w.title + w.author + w.note).join('');
  return { get big() { return big; }, set big(v) { big = v; spreads.clear(); }, W, H, draw, cover, serif: S, load, get getBlob() { return getBlob; }, set getBlob(f) { getBlob = f; }, words, isWide, spread, compose, cover2, flat: flat2, CROP, DEPTH, set: list => { spreads.clear(); works = list.length ? list : DEMO; }, get works() { return works; }, get demo() { return works === DEMO; } };
})();
