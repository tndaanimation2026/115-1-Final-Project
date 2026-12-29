/* 紙雕風格的繪圖工具：樹、小紅帽、大野狼、房子，以及五張示範插圖。
   全部畫在 canvas 上，書頁和封面共用。 */
const Art = (() => {
  const TAU = Math.PI * 2;
  const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const dot = (c, x, y, rx, ry = rx, a = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, TAU); c.fill(); };
  const shape = (c, d, fill) => { c.fillStyle = fill; c.fill(new Path2D(d)); };
  const at = (c, x, y, s, flip, fn) => { c.save(); c.translate(x, y); c.scale(flip ? -s : s, s); fn(); c.restore(); };
  // 紙片的投影，讓每一層看起來是疊上去的
  const paper = (c, blur, fn) => { c.save(); c.shadowColor = 'rgba(5,20,22,.38)'; c.shadowBlur = blur; c.shadowOffsetY = blur * .35; fn(); c.restore(); };

  function sprig(c, x, y, len, ang, col, n = 5, leaf = 1) {
    c.save(); c.translate(x, y); c.rotate(ang); c.strokeStyle = c.fillStyle = col; c.lineWidth = Math.max(1.5, len * .025); c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(len * .5, -len * .16, len, 0); c.stroke();
    for (let i = 1; i <= n; i++) {
      const t = i / n, px = len * t, py = -len * .32 * t * (1 - t), r = len * .13 * leaf * (1.15 - t * .4);
      dot(c, px, py - r * .9, r, r * .46, -.9); dot(c, px - r * .3, py + r * .9, r, r * .46, .9);
    }
    c.restore();
  }
  function branch(c, x, y, l, a, w, n, r) { // 枯枝，一路分岔到細梢
    const m = a + (r() - .5) * .5, ex = x + Math.cos(a) * l * .5 + Math.cos(m) * l * .5, ey = y + Math.sin(a) * l * .5 + Math.sin(m) * l * .5;
    c.lineWidth = Math.max(1, w); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l * .5, y + Math.sin(a) * l * .5, ex, ey); c.stroke();
    if (n > 0) { branch(c, ex, ey, l * (.6 + r() * .2), m - .25 - r() * .5, w * .62, n - 1, r); branch(c, ex, ey, l * (.5 + r() * .25), m + .3 + r() * .5, w * .55, n - 1, r); }
  }
  function tree(c, x, base, h, w, col, r) {
    c.fillStyle = c.strokeStyle = col; c.lineCap = 'round'; const lean = (r() - .5) * w * 2.4; c.beginPath(); c.moveTo(x - w * 2.2, base + 4);
    c.bezierCurveTo(x - w * .7, base - h * .02, x - w * .7, base - h * .12, x - w * .5, base - h * .25); c.quadraticCurveTo(x - w * .5 + lean, base - h * .6, x - w * .26, base - h); c.lineTo(x + w * .26, base - h);
    c.quadraticCurveTo(x + w * .45 + lean, base - h * .6, x + w * .5, base - h * .25); c.bezierCurveTo(x + w * .7, base - h * .12, x + w * .8, base - h * .02, x + w * 2.4, base + 4); c.fill();
    const n = 5 + (r() * 3 | 0); for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, t = .34 + .6 * i / n + r() * .04; branch(c, x + lean * .4 * Math.sin(t * Math.PI), base - h * t, h * (.09 + r() * .08), s > 0 ? -.55 - r() * .4 : Math.PI + .55 + r() * .4, w * .3, 3, r); }
  }
  function pine(c, x, base, h, col) {
    c.fillStyle = col; c.fillRect(x - h * .03, base - h * .15, h * .06, h * .17);
    for (let i = 0; i < 4; i++) {
      const y = base - h * (.1 + i * .2), w = h * (.3 - i * .055), t = y - h * .36;
      c.beginPath(); c.moveTo(x, t); c.quadraticCurveTo(x + w * .35, y - h * .1, x + w, y); c.quadraticCurveTo(x, y - h * .07, x - w, y); c.quadraticCurveTo(x - w * .35, y - h * .1, x, t); c.fill();
    }
  }
  const hill = (c, w, h, y, amp, ph, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 12) c.lineTo(x, y + Math.sin(x / w * 5 + ph) * amp + Math.sin(x / w * 11 + ph * 2) * amp * .3); c.lineTo(w, h); c.fill(); };
  function flower(c, x, y, s, col, stem = '#2f6b52') {
    at(c, x, y, s, 0, () => {
      c.strokeStyle = stem; c.lineWidth = 2.6; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(4, -18, 0, -36); c.stroke();
      c.fillStyle = stem; dot(c, 7, -13, 8, 3.4, -.6); c.fillStyle = col;
      for (let i = 0; i < 6; i++) dot(c, Math.cos(i * TAU / 6) * 9, -38 + Math.sin(i * TAU / 6) * 9, 8.5, 3.6, i * TAU / 6);
      c.fillStyle = '#1a0509'; dot(c, 0, -38, 4.5);
    });
  }
  const CLOAK = 'M3,-103 C-13,-102 -20,-88 -17,-73 C-27,-58 -34,-30 -40,-3 Q-20,3 0,-1 Q24,4 47,-7 C36,-30 27,-57 17,-73 C20,-88 17,-100 3,-103Z';
  function girl(c, x, y, s, flip = 0) {           // 提燈的斗篷人，臉藏在兜帽的陰影裡。100 單位高，腳底在 y
    at(c, x, y, s, flip, () => {
      shape(c, CLOAK, '#9c1424'); c.shadowColor = 'transparent';
      shape(c, 'M-17,-73 C-27,-58 -34,-30 -40,-3 Q-28,1 -18,0 C-22,-24 -18,-50 -9,-62Z M17,-73 C27,-57 36,-30 47,-7 Q36,-1 27,0 C26,-26 20,-50 10,-62Z', '#650a18');
      shape(c, 'M-2,-63 L-11,0 Q0,-2 13,0 L4,-63Z', '#170a10'); shape(c, 'M1,-97 C-13,-94 -14,-68 0,-59 C14,-68 15,-94 1,-97Z', '#12060b');
      shape(c, 'M-7.5,-75 Q0,-79 8,-75 Q7,-66 0,-62.5 Q-6.5,-66 -7.5,-75Z', '#cdb4a2'); shape(c, 'M-3,-68.6 Q0,-70.4 3,-68.6 Q0,-66 -3,-68.6Z', '#8c1f2a'); shape(c, 'M-9,-80 Q-12,-60 -7,-46 Q-6,-60 -5.5,-74Z M9,-80 Q12,-62 8,-44 Q6,-60 6,-74Z', '#0d0508');
      lantern(c, 37, -38, '#ffcf73');
    });
  }
  function lantern(c, x, y, glow) {
    const g = c.createRadialGradient(x, y + 9, 1, x, y + 9, 34); g.addColorStop(0, 'rgba(255,200,100,.85)'); g.addColorStop(.35, 'rgba(255,160,60,.28)'); g.addColorStop(1, 'rgba(255,140,40,0)'); c.fillStyle = g; dot(c, x, y + 9, 34);
    c.strokeStyle = '#1b1210'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(20, -42); c.quadraticCurveTo(30, -48, x, y - 4); c.stroke(); c.beginPath(); c.arc(x, y, 4, Math.PI, 0); c.stroke();
    shape(c, `M${x - 6},${y} h12 l2,4 h-16Z M${x - 8},${y + 18} h16 v3 h-16Z`, '#1b1210'); c.fillStyle = glow; c.fillRect(x - 6, y + 4, 12, 14); c.strokeStyle = '#1b1210'; c.lineWidth = 1.3; c.strokeRect(x - 6, y + 4, 12, 14); c.beginPath(); c.moveTo(x, y + 4); c.lineTo(x, y + 18); c.stroke();
  }
  function wolf(c, x, y, s, flip = 0, col = '#26343a', eye = '#f7d354') {   // 面向左
    at(c, x, y, s, flip, () => {
      shape(c, 'M-84,-68 L-60,-82 L-54,-90 L-52,-114 L-41,-96 L-33,-112 L-26,-90 Q-10,-82 10,-77 Q40,-76 54,-68 Q84,-72 101,-44 Q108,-22 97,-8 Q88,-32 60,-42 Q58,-32 67,-20 L64,0 H48 L53,-15 Q42,-20 38,-32 Q18,-28 -4,-33 L-2,0 H-19 L-20,-34 Q-36,-44 -38,-60 L-58,-55 L-80,-60Z', col);
      shape(c, 'M-38,-60 Q-30,-52 -20,-34 L-12,-33 Q-16,-58 -28,-72Z', 'rgba(255,255,255,.13)');
      shape(c, 'M-78,-61 l3,6 l3,-5 l3,7 l3,-6 l3,5 l3,-5Z', '#f7f0e0');
      c.fillStyle = eye; dot(c, -53, -80, 3.6, 2.6, -.4); c.fillStyle = '#16110f'; dot(c, -54, -80, 1.2, 2); dot(c, -83, -67, 3.4, 2.6);
    });
  }
  function house(c, x, y, s, roof = '#17141b', wall = '#3b3436') {
    at(c, x, y, s, 0, () => {
      shape(c, 'M24,-104 h16 v34 h-16Z', '#2a2328'); shape(c, 'M-44,0 L-47,-58 L47,-58 L44,0Z', wall);
      shape(c, 'M-62,-52 Q-26,-76 -6,-122 Q28,-78 62,-52 Q30,-60 0,-58 Q-30,-60 -62,-52Z', roof);
      shape(c, 'M-12,0 V-26 Q-12,-40 1,-40 Q14,-40 14,-26 V0Z', '#140e11');
      shape(c, 'M-37,-22 v-14 q8,-10 16,0 v14Z M23,-22 v-14 q8,-10 16,0 v14Z', '#f3b04e');
      c.fillStyle = '#f3b04e'; dot(c, -4, -80, 7);
      c.strokeStyle = '#1b1518'; c.lineWidth = 1.6; c.stroke(new Path2D('M-29,-41 v19 M-37,-31 h16 M31,-41 v19 M23,-31 h16 M-4,-87 v14 M-11,-80 h14'));
    });
  }
  const sky = (c, w, h, a, b) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, w, h); };

  /* 五張示範插圖，1040 x 1200 */
  const moon = (c, x, y, r, col, halo) => { const g = c.createRadialGradient(x, y, r * .8, x, y, r * 2.6); g.addColorStop(0, halo); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 2600, 1500); c.fillStyle = col; dot(c, x, y, r); c.globalAlpha = .1; c.fillStyle = '#000'; [[-.3, -.2, .28], [.25, .1, .2], [-.05, .45, .16], [.35, -.42, .12]].forEach(([a, b, k]) => dot(c, x + a * r, y + b * r, k * r)); c.globalAlpha = 1; };
  const mist = (c, w, y, h, col) => { const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.6, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, y, w, h); };
  const eyes = (c, x, y, s, col = '#ffb53d') => { c.save(); c.shadowColor = col; c.shadowBlur = 24 * s; c.fillStyle = col; dot(c, x - 15 * s, y, 9 * s, 4.5 * s, .35); dot(c, x + 15 * s, y, 9 * s, 4.5 * s, -.35); c.restore(); c.fillStyle = '#0a0606'; dot(c, x - 14 * s, y, 1.7 * s, 4 * s); dot(c, x + 14 * s, y, 1.7 * s, 4 * s); };
  const scenes = [
    (c, w, h) => { // 離家
      const r = rng(14); sky(c, w, h, '#070b14', '#3a4a5c'); moon(c, 730, 300, 120, '#d8dccb', 'rgba(170,190,200,.35)');
      paper(c, 24, () => { for (let i = 0; i < 12; i++) pine(c, i * 95, 800, 300 + r() * 220, '#1d2834'); hill(c, w, h, 780, 40, 2, '#1d2834'); }); mist(c, w, 600, 300, 'rgba(120,145,160,.3)');
      paper(c, 24, () => { hill(c, w, h, 920, 30, 4, '#0e151c'); house(c, 270, 955, 3.2); }); shape(c, 'M285,955 Q420,1040 700,1070 Q860,1100 800,1200 L560,1200 Q600,1110 255,955Z', '#28333c');
      paper(c, 20, () => { tree(c, 960, 1180, 1250, 54, '#05080b', r); }); paper(c, 18, () => girl(c, 640, 1110, 3.1)); for (let i = 0; i < 26; i++) sprig(c, r() * w, 1212, 60 + r() * 70, -1.57 + (r() - .5), '#05080b', 5);
    },
    (c, w, h) => { // 森林深處
      const r = rng(8); sky(c, w, h, '#050c0e', '#7d968c'); moon(c, 520, 400, 150, '#cfd8c4', 'rgba(180,205,190,.4)');
      [['#4a605b', 760, 11, 18], ['#263735', 850, 8, 32], ['#0a1213', 990, 5, 62]].forEach(([k, b, n, tw], j) => { paper(c, 20, () => { for (let i = 0; i < n; i++) { const x = (i + .5) / n * w; if (Math.abs(x - 520) < 60 + j * 90) continue; tree(c, x, b + 20, b + 80, tw * (.7 + r() * .6), k, r); } hill(c, w, h, b, 22, j * 2, k); }); mist(c, w, b - 260, 380, 'rgba(150,180,168,.22)'); });
      eyes(c, 150, 760, .9); eyes(c, 905, 640, .7); eyes(c, 260, 610, .5); paper(c, 18, () => girl(c, 540, 1110, 2.7));
    },
    (c, w, h) => { // 遇見大野狼
      const r = rng(21); sky(c, w, h, '#1a0308', '#a3231f'); moon(c, 690, 390, 220, '#e8794a', 'rgba(255,90,40,.4)');
      paper(c, 22, () => { for (let i = 0; i < 7; i++) tree(c, i * 175, 900, 960, 30, '#4a0a14', r); hill(c, w, h, 880, 20, 1, '#4a0a14'); });
      paper(c, 26, () => { hill(c, w, h, 1010, 20, 3, '#0d0307'); wolf(c, 690, 1030, 5, 0, '#0d0307', '#ffb53d'); }); paper(c, 14, () => girl(c, 180, 1050, 2.1)); for (let i = 0; i < 30; i++) sprig(c, r() * w, 1215, 70 + r() * 110, -1.57 + (r() - .5) * .8, '#050103', 6);
    },
    (c, w, h) => { // 花與眼睛
      const r = rng(5); sky(c, w, h, '#06070f', '#28314c'); moon(c, 240, 230, 80, '#cfd3dc', 'rgba(150,165,200,.3)');
      paper(c, 20, () => { for (let i = 0; i < 8; i++) tree(c, 30 + i * 145, 720, 800, 34, '#0b0e18', r); hill(c, w, h, 700, 30, 1, '#0b0e18'); }); eyes(c, 760, 560, 2.3); eyes(c, 180, 610, .8); mist(c, w, 560, 260, 'rgba(110,125,165,.28)'); paper(c, 18, () => hill(c, w, h, 800, 36, 3, '#141a2b'));
      paper(c, 16, () => girl(c, 440, 1040, 3.5)); for (let i = 0; i < 80; i++) { const y = 850 + i * 4.5, x = r() * w; if (y < 1050 && x > 250 && x < 640) continue; flower(c, x, y, 1.1 + i * .02, ['#a81a2b', '#7d1020', '#c9c6d6', '#5b0b18'][i % 4], '#0a1016'); }
    },
    (c, w, h) => { // 外婆的耳朵
      sky(c, w, h, '#0b0a10', '#1d1720'); const g = c.createRadialGradient(880, 960, 40, 880, 960, 900); g.addColorStop(0, 'rgba(255,165,70,.6)'); g.addColorStop(1, 'rgba(255,140,40,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      paper(c, 20, () => { c.fillStyle = '#17121a'; c.fillRect(90, 110, 270, 330); }); c.fillStyle = '#26344a'; c.fillRect(112, 132, 226, 286); c.fillStyle = '#d5dad2'; dot(c, 250, 230, 46); c.fillStyle = '#17121a'; c.fillRect(218, 132, 12, 286); c.fillRect(112, 270, 226, 12);
      paper(c, 26, () => shape(c, 'M170,1080 V560 Q200,410 340,440 Q420,350 520,380 Q620,350 700,440 Q840,410 870,560 V1080Z', '#1c1013')); paper(c, 16, () => { c.fillStyle = '#7d7270'; dot(c, 520, 710, 270, 120); });
      paper(c, 16, () => { shape(c, 'M385,560 L340,350 L465,480Z M655,560 L700,350 L575,480Z', '#100c10'); c.fillStyle = '#171217'; dot(c, 520, 640, 165, 155); });
      paper(c, 12, () => { c.fillStyle = '#8d7f7b'; c.beginPath(); c.ellipse(520, 545, 178, 100, 0, Math.PI, 0); c.fill(); c.fillStyle = '#a99b94'; for (let i = 0; i < 9; i++) dot(c, 350 + i * 42.5, 552, 25); });
      eyes(c, 520, 635, 4.2); c.fillStyle = '#0a070a'; dot(c, 520, 700, 24, 15); shape(c, 'M425,738 Q520,800 615,738 L600,768 L584,756 L570,784 L552,768 L536,794 L520,776 L504,794 L488,768 L470,784 L456,756 L440,768Z', '#d9cdb8');
      paper(c, 24, () => shape(c, 'M130,1200 V850 Q300,800 520,815 Q740,800 910,850 V1200Z', '#5a0d1a')); c.save(); c.beginPath(); c.rect(130, 850, 780, 350); c.clip(); c.translate(130, 850); damask(c, 780, 350, '#7a1a28', 1); c.restore(); paper(c, 14, () => girl(c, 900, 1190, 3, 1));
    }
  ];

  /* 滿版跨頁的示範插圖，2200 x 1261，各拆成遠、中、近三層 */
  const grass = (c, w, h, r, col, n, tall) => { for (let i = 0; i < n; i++) sprig(c, r() * w, h + 14, tall * (.4 + r() * .8), -1.57 + (r() - .5) * .8, col, 6); };
  const wides = {
    forest: [
      (c, w, h) => { const r = rng(8); sky(c, w, h, '#050c0e', '#7d968c'); moon(c, 980, 380, 190, '#cfd8c4', 'rgba(180,205,190,.4)'); [['#4a605b', 800, 20, 20], ['#2b3e3b', 900, 13, 34]].forEach(([k, b, n, tw], j) => { paper(c, 20, () => { for (let i = 0; i < n; i++) { const x = (i + .5) / n * w; if (Math.abs(x - 980) < 80 + j * 120) continue; tree(c, x, b + 20, b + 80, tw * (.7 + r() * .6), k, r); } hill(c, w, h, b, 24, j * 2, k); }); mist(c, w, b - 280, 420, 'rgba(150,180,168,.24)'); }); eyes(c, 1640, 640, 1.1); eyes(c, 330, 700, .8); eyes(c, 1290, 720, .55); },
      (c, w, h) => { const r = rng(31); paper(c, 26, () => { for (const x of [250, 560, 1500, 1830]) tree(c, x, 1050, 1120, 56 + r() * 26, '#101c1d', r); hill(c, w, h, 1020, 26, 4, '#101c1d'); }); paper(c, 18, () => girl(c, 930, 1130, 3.7)); },
      (c, w, h) => { const r = rng(77); paper(c, 34, () => { tree(c, 60, 1290, 1400, 120, '#030708', r); tree(c, 2150, 1290, 1400, 130, '#030708', r); hill(c, w, h, 1205, 18, 2, '#030708'); grass(c, w, h, r, '#030708', 46, 190); }); }
    ],
    wolf: [
      (c, w, h) => { const r = rng(21); sky(c, w, h, '#1a0308', '#a3231f'); moon(c, 1330, 420, 290, '#e8794a', 'rgba(255,90,40,.4)'); paper(c, 22, () => { for (let i = 0; i < 13; i++) tree(c, i * 180, 900, 980, 34, '#4a0a14', r); hill(c, w, h, 880, 24, 1, '#4a0a14'); }); },
      (c, w, h) => { paper(c, 30, () => { hill(c, w, h, 1040, 24, 3, '#0d0307'); wolf(c, 1370, 1070, 7.4, 0, '#0d0307', '#ffb53d'); }); },
      (c, w, h) => { const r = rng(9); paper(c, 18, () => girl(c, 430, 1140, 3.4)); paper(c, 28, () => { hill(c, w, h, 1190, 16, 1, '#050103'); grass(c, w, h, r, '#050103', 50, 200); }); }
    ],
    flower: [
      (c, w, h) => { const r = rng(5); sky(c, w, h, '#06070f', '#28314c'); moon(c, 420, 260, 110, '#cfd3dc', 'rgba(150,165,200,.3)'); paper(c, 20, () => { for (let i = 0; i < 15; i++) tree(c, 30 + i * 152, 740, 840, 38, '#0b0e18', r); hill(c, w, h, 720, 34, 1, '#0b0e18'); }); eyes(c, 1480, 540, 4); eyes(c, 260, 640, .9); mist(c, w, 560, 300, 'rgba(110,125,165,.28)'); },
      (c, w, h) => { const r = rng(15); paper(c, 18, () => hill(c, w, h, 850, 36, 3, '#141a2b')); for (let i = 0; i < 46; i++) flower(c, r() * w, 880 + i * 4, 1 + i * .012, ['#a81a2b', '#7d1020', '#c9c6d6', '#5b0b18'][i % 4], '#0a1016'); paper(c, 16, () => girl(c, 800, 1090, 3.9)); },
      (c, w, h) => { const r = rng(3); paper(c, 20, () => { for (let i = 0; i < 54; i++) flower(c, r() * w, 1180 + i * 2.6, 2.6 + i * .035, ['#8d1424', '#5b0b18', '#b9b6c6', '#a81a2b', '#40060f'][i % 5], '#05070b'); }); }
    ]
  };

  /* ---------- 燙金古書的花飾 ---------- */
  // 由粗到細的捲草，尾端收成圓珠；k 是順逆時針
  function scroll(c, x, y, r, a, k, col, w = r * .15, turns = 1.35) {
    c.fillStyle = col; const N = 60, L = [], R = [];
    for (let i = 0; i <= N; i++) { const t = i / N, q = r * Math.pow(1 - t, 1.15) + r * .16, g = a + k * t * TAU * turns, h = w * (.35 + Math.sin(Math.min(1, t * 1.5) * Math.PI) * .65) / 2; L.push([x + Math.cos(g) * (q + h), y + Math.sin(g) * (q + h)]); R.unshift([x + Math.cos(g) * (q - h), y + Math.sin(g) * (q - h)]); }
    c.beginPath(); [...L, ...R].forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.fill(); const e = a + k * TAU * turns; dot(c, x + Math.cos(e) * r * .16, y + Math.sin(e) * r * .16, w * .62);
    for (const t of [.1, .27]) { const q = r * Math.pow(1 - t, 1.15) + r * .16, g = a + k * t * TAU * turns; leaf(c, x + Math.cos(g) * q, y + Math.sin(g) * q, r * .42, g - k * .5, col); }
  }
  function leaf(c, x, y, l, a, col) { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = col; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(l * .3, -l * .42, l * .75, -l * .3, l, 0); c.bezierCurveTo(l * .7, l * .02, l * .3, l * .22, 0, 0); c.fill(); c.restore(); }
  function corner(c, s, col) { // 左上角的花飾，其他角用鏡射
    c.save(); c.scale(s, s); for (const m of [0, 1]) { if (m) c.transform(0, 1, 1, 0, 0, 0); scroll(c, 92, 40, 38, Math.PI, 1, col); scroll(c, 184, 34, 27, Math.PI * .9, -1, col); scroll(c, 256, 26, 19, Math.PI, 1, col); c.strokeStyle = col; c.lineWidth = 4; c.beginPath(); c.moveTo(8, 8); c.bezierCurveTo(70, -14, 130, 92, 196, 60); c.bezierCurveTo(240, 40, 260, 4, 330, 4); c.stroke(); leaf(c, 300, 7, 40, .35, col); leaf(c, 134, 66, 34, 1.2, col); }
    dot(c, 34, 34, 11); for (let i = 0; i < 5; i++) leaf(c, 40, 40, 44, Math.PI / 4 + (i - 2) * .42, col); c.restore();
  }
  const four = (c, w, h, m, s, col) => [[m, m, 1, 1], [w - m, m, -1, 1], [m, h - m, 1, -1], [w - m, h - m, -1, -1]].forEach(([x, y, a, b]) => { c.save(); c.translate(x, y); c.scale(a, b); corner(c, s, col); c.restore(); });
  function flourish(c, x, y, s, col) { c.save(); c.translate(x, y); c.scale(s, s); for (const k of [1, -1]) { c.save(); c.scale(k, 1); scroll(c, 48, 0, 26, Math.PI, 1, col); scroll(c, 104, 5, 17, Math.PI, -1, col); leaf(c, 124, 4, 62, -.1, col); leaf(c, 6, 0, 26, -.9, col); c.restore(); } c.fillStyle = col; c.beginPath(); c.moveTo(0, -18); c.lineTo(11, 0); c.lineTo(0, 18); c.lineTo(-11, 0); c.fill(); c.restore(); }
  function beads(c, x, y0, y1, col) { c.fillStyle = col; const n = Math.round((y1 - y0) / 46); for (let i = 0; i <= n; i++) { const y = y0 + (y1 - y0) * i / n; if (i % 2) dot(c, x, y, 5); else { c.beginPath(); c.moveTo(x, y - 17); c.quadraticCurveTo(x + 10, y, x, y + 17); c.quadraticCurveTo(x - 10, y, x, y - 17); c.fill(); } } }
  function damask(c, w, h, col, s = 1) { // 錦緞底紋
    c.save(); c.scale(s, s); const W = 150, H = 190; for (let j = -1; j < h / s / H * 2 + 1; j++) for (let i = -1; i < w / s / W + 1; i++) { c.save(); c.translate(i * W + (j % 2 ? W / 2 : 0), j * H / 2); for (const k of [1, -1]) { c.save(); c.scale(k, 1); scroll(c, 22, -8, 15, Math.PI, 1, col, 4); scroll(c, 20, 26, 11, Math.PI, -1, col, 3); leaf(c, 0, -22, 30, -1.05, col); leaf(c, 0, 44, 26, .9, col); c.restore(); } leaf(c, -5, -22, 42, -1.45, col); c.fillStyle = col; dot(c, 0, 10, 6, 9); c.restore(); } c.restore();
  }
  function girlFoil(c, x, y, s, col, cut, flip) { // 單色剪影版，cut 是挖空的線
    at(c, x, y, s, flip, () => {
      shape(c, CLOAK, col); shape(c, 'M1,-97 C-13,-94 -14,-68 0,-59 C14,-68 15,-94 1,-97Z', cut); shape(c, 'M-6.5,-74 Q0,-78 7,-74 Q6,-66 0,-63 Q-5.5,-66 -6.5,-74Z', col);
      c.strokeStyle = cut; c.lineWidth = 1.8; c.stroke(new Path2D('M-1,-58 L-9,-2 M2,-58 L12,-2 M-14,-62 Q-24,-34 -26,-2 M13,-62 Q24,-36 30,-3')); dot(c, 0, 0, 0);
      shape(c, 'M27,-44 H47 V-14 H27Z', cut); shape(c, 'M31,-38 h12 l2,4 h-16Z M29,-20 h16 v3 h-16Z M31,-32 h5 v10 h-5Z M38,-32 h5 v10 h-5Z', col);
    });
  }
  // TNDA 的標誌，依提供的圖檔描成向量（原圖 320 x 320）
  const LOGO = 'M62,96H260V114.5H62Z M60,160L143,130L153,140L126.5,243L108,238.3L130.5,155L66,177.5Z M260.5,160L177,130L166,140L189,243L207,238.3L189,155L255,177.5Z';
  const logo = (c, x, y, s, col) => { c.save(); c.translate(x, y); c.scale(s / 200, s / 200); c.translate(-160.5, -169.5); shape(c, LOGO, col); c.restore(); };
  // 金色圓章：放射光芒、森林、狼與小紅帽
  function medal(c, x, y, r, gold, cut) {
    c.save(); c.translate(x, y); c.strokeStyle = gold; c.lineCap = 'round'; const q = rng(6);
    for (let i = 0; i < 72; i++) { const a = i / 72 * TAU, l = i % 6 === 0 ? 1.5 : i % 3 === 0 ? 1.38 : 1.2 + q() * .08; c.lineWidth = i % 6 === 0 ? r * .02 : r * .011; c.beginPath(); c.moveTo(Math.cos(a) * r * 1.09, Math.sin(a) * r * 1.09); c.lineTo(Math.cos(a) * r * l, Math.sin(a) * r * l); c.stroke(); if (i % 6 === 0) { c.fillStyle = gold; dot(c, Math.cos(a) * r * (l + .045), Math.sin(a) * r * (l + .045), r * .018); } }
    c.fillStyle = gold; dot(c, 0, 0, r); c.strokeStyle = cut; c.lineWidth = r * .014; for (const k of [.955, .9]) { c.beginPath(); c.arc(0, 0, r * k, 0, TAU); c.stroke(); } for (let i = 0; i < 90; i++) { const a = i / 90 * TAU; c.fillStyle = cut; dot(c, Math.cos(a) * r * .927, Math.sin(a) * r * .927, r * .008); }
    c.beginPath(); c.arc(0, 0, r * .885, 0, TAU); c.clip(); c.strokeStyle = cut; c.lineWidth = r * .006; for (let i = 0; i < 34; i++) { const v = -r * .86 + i * r * .034; c.beginPath(); for (let u = -r; u <= r; u += r * .05) { const yy = v + Math.sin(u / r * 5 + i * .4) * r * .008; if (Math.hypot(u - r * .2, v + r * .42) < r * .23) c.moveTo(u, yy); else c.lineTo(u, yy); } c.stroke(); }
    const t = rng(17); c.save(); c.translate(-r, -r); for (const [p, w] of [[.13, .05], [.36, .03], [.68, .026], [.84, .045]]) tree(c, p * 2 * r, r * 1.5, r * 1.6, w * r * 1.5, cut, t); hill(c, r * 2, r * 2, r * 1.5, r * .03, 1, cut); c.restore();
    wolf(c, r * .4, r * .53, r * .0062, 0, cut, gold); girlFoil(c, -r * .36, r * .6, r * .0077, gold, cut); c.strokeStyle = gold; for (let i = 0; i < 26; i++) sprig(c, -r + i * r * .08, r * (.72 + t() * .2), r * (.08 + t() * .07), -1.57 + (t() - .5), gold, 4); c.restore();
  }
  return { logo, LOGO, scroll, leaf, four, flourish, beads, damask, girlFoil, medal, rng, canvas, dot, shape, paper, sprig, tree, pine, hill, flower, girl, wolf, house, scenes, wides, sky };
})();
