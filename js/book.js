/* 3D 書：會彎曲的書頁、硬殼封面，放在純黑的空間裡。
   Book.go(n) 翻到第 n 個跨頁；-1 是闔上的封面，最後一個跨頁再往後是封底。 */
const Book = (() => {
  const PW = 3.4, PH = PW * Pages.H / Pages.W, SU = 40, SV = 8, T = .07, COVER_W = PW + .13, COVER_H = PH + .24;
  const stage = document.getElementById('stage');
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  let pos = -1, open = 0, shut = 0, turn = null, want = null, side = 1, onChange = () => { };
  const last = () => Pages.works.length + 1, rear = () => last() + 1;   // rear：闔上後的封底

  let renderer; try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch (e) { }
  if (!renderer) { // 沒有 WebGL 時改成平面的左右兩頁
    stage.classList.add('flat'); const a = Art.canvas(Pages.W, Pages.H), b = Art.canvas(Pages.W, Pages.H); stage.append(a, b);
    const show = () => { const p = Math.max(0, pos); Pages.draw(a, 'L', p, show); Pages.draw(b, 'R', p, null); };
    return { go: n => { pos = clamp(n, 0, last()); show(); onChange(pos); }, step: d => Book.go(pos + d), start: () => Book.go(0), dress() { }, refresh: () => Book.go(pos), get pos() { return pos; }, set onChange(f) { onChange = f; } };
  }

  /* ---------- 場景 ---------- */
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; stage.append(renderer.domElement);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, 2, 60), rig = new THREE.Group(), book = new THREE.Group(), yaw = new THREE.Group(); rig.add(book); yaw.add(rig); scene.add(yaw);
  const tex = cv => { const t = new THREE.CanvasTexture(cv); t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t; };
  scene.background = new THREE.Color(0x000000);

  { // 給金箔反射用的環境：暗房裡幾片暖色燈光
    const c = Art.canvas(512, 256), x = c.getContext('2d'); Art.sky(x, 512, 256, '#b08c4c', '#3a2c18'); x.filter = 'blur(9px)'; x.fillStyle = '#fff3cf'; x.fillRect(40, 18, 120, 70); x.fillRect(250, 40, 60, 90); x.fillStyle = '#ffd98a'; x.fillRect(370, 10, 110, 56); x.fillRect(180, 120, 60, 70); x.fillRect(90, 110, 60, 60); x.fillRect(330, 120, 70, 50); x.filter = 'none';
    const t = tex(c); t.mapping = THREE.EquirectangularReflectionMapping; const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromEquirectangular(t).texture; p.dispose(); t.dispose();
  }
  scene.add(new THREE.AmbientLight(0xe9eef0, .5));
  const sun = new THREE.DirectionalLight(0xfff4dc, .42); sun.position.set(-3.5, 8, 7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 24 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; sun.shadow.radius = 5; scene.add(sun);
  const candle = new THREE.PointLight(0xffa85a, .5, 6.5); candle.position.set(3.4, 1.6, 4); scene.add(candle);

  /* ---------- 書頁幾何 ---------- */
  // 每一小段書頁有自己的角度，沿著書脊往外累加，紙的長度不變
  const aR = u => .72 * Math.exp(-u * 14);
  const fits = new Map(), fit = k => { const key = Math.round(k * 200); if (!fits.has(key)) { const w = q => { let x = 0; for (let i = 0; i < SU; i++) x += Math.cos(aR((i + .5) / SU) * q); return x; }; fits.set(key, w(1) / w(k)); } return fits.get(key); };
  function profile(t, curl, v, kR = 1, kL = 1) {   // kR、kL：靠書脊處隆起的程度，讓左右兩疊紙在中縫等高
    const xs = [0], ys = [0], d = PW / SU;
    for (let i = 0; i < SU; i++) { const u = (i + .5) / SU, s = clamp(t + curl * Math.sin(t * Math.PI * 2) * (u - .25) * .3 + curl * Math.sin(t * Math.PI) * (v - .5) * .07 * u), a = lerp(aR(u) * kR, Math.PI - aR(u) * kL, s); xs.push(xs[i] + Math.cos(a) * d); ys.push(ys[i] + Math.sin(a) * d); }
    if (kR !== 1 || kL !== 1) { const f = lerp(fit(kR), fit(kL), t); for (let i = 0; i <= SU; i++) xs[i] *= f; }   // 隆起會讓紙變窄，補回同樣的寬度
    return [xs, ys];
  }
  const riseOf = k => profile(0, 0, .5, k)[1][SU];
  function sheetGeo() {
    const g = new THREE.BufferGeometry(), uv = [], ix = [], n = SV + 1;
    for (let i = 0; i <= SU; i++) for (let j = 0; j <= SV; j++) { uv.push(i / SU, 1 - j / SV); if (i < SU && j < SV) { const a = i * n + j; ix.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); } }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(uv.length / 2 * 3), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
  }
  function bend(g, t, kR, kL, curl = 0, y0 = SEAM) {
    const p = g.attributes.position; for (let j = 0; j <= SV; j++) { const [x, y] = profile(t, curl, j / SV, kR, kL); for (let i = 0; i <= SU; i++) p.setXYZ(i * (SV + 1) + j, x[i], y0 + y[i], (j / SV - .5) * PH); }
    p.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
  }
  const thick = n => .2 + .26 * clamp(n / Math.max(1, last()));
  const SEAM = .185, kFor = (() => { const memo = new Map(); return h => { const key = h.toFixed(3); if (!memo.has(key)) { let a = 0, b = 2.1; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; riseOf(m) < h - SEAM ? a = m : b = m; } memo.set(key, (a + b) / 2); } return memo.get(key); }; })();
  const kR = p => kFor(thick(last() - p)), kL = p => kFor(thick(p));   // 中縫固定在 SEAM 的高度，紙疊厚度由隆起補足
  const edge = (() => { const c = Art.canvas(16, 128), x = c.getContext('2d'), r = Art.rng(2); for (let i = 0; i < 128; i++) { const k = 150 + r() * 100 | 0; x.fillStyle = `rgb(${k},${k * .72 | 0},${k * .3 | 0})`; x.fillRect(0, i, 16, 1); } const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, metalness: .75, roughness: .42 }); })(); // 燙金書口
  function skirt() { // 書口：疊起來的紙邊
    const g = new THREE.BufferGeometry(), n = (SU + 1) * 2 + 4, ix = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    for (let i = 0; i < SU; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); const k = (SU + 1) * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); g.setIndex(ix); const m = new THREE.Mesh(g, edge); m.receiveShadow = true; m.frustumCulled = false; book.add(m);
    m.fit = (t, hump) => { const y0 = SEAM, [x, y] = profile(t, 0, .5, hump, hump), p = g.attributes.position, q = g.attributes.uv, z = PH / 2; const put = (i, a, b, c, s) => { p.setXYZ(i, a, b, c); q.setXY(i, s, b * 3.2); }; for (let i = 0; i <= SU; i++) { put(i * 2, x[i], Math.max(0, y0 + y[i]) - .002, z, x[i]); put(i * 2 + 1, x[i], 0, z, x[i]); } const X = x[SU], Y = y0 + y[SU] - .002; put(k, X, Y, z, 0); put(k + 1, X, 0, z, 0); put(k + 2, X, Y, -z, 4); put(k + 3, X, 0, -z, 4); p.needsUpdate = q.needsUpdate = true; g.computeVertexNormals(); };
    return m;
  }
  const mesh = (g, s) => { const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ side: s, shadowSide: THREE.DoubleSide })); m.receiveShadow = true; m.frustumCulled = false; book.add(m); return m; };
  const gR = sheetGeo(), gL = sheetGeo(), gT = sheetGeo(), mR = mesh(gR, THREE.FrontSide), mL = mesh(gL, THREE.BackSide), tF = mesh(gT, THREE.FrontSide), tB = mesh(gT, THREE.BackSide), sR = skirt(), sL = skirt(); tF.castShadow = true;

  const cloth = new THREE.MeshLambertMaterial({ color: 0x4a0a15 }), lining = new THREE.MeshLambertMaterial({ color: 0x14090c });
  const backMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 1, bumpScale: .012 });
  let coverMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 1, bumpScale: .012 });
  const board = mats => { const g = new THREE.BoxGeometry(COVER_W, T, COVER_H); g.translate(COVER_W / 2, 0, 0); const m = new THREE.Mesh(g, mats); m.castShadow = m.receiveShadow = true; book.add(m); return m; };
  const back = board([cloth, cloth, lining, backMat, cloth, cloth]); back.position.y = -T / 2;
  const front = new THREE.Group(), fm = board([cloth, cloth, coverMat, lining, cloth, cloth]); book.remove(fm); fm.position.y = T / 2; front.add(fm); book.add(front);
  const spine = new THREE.Mesh(new THREE.BoxGeometry(T * .9, 1, COVER_H - .01), cloth); book.add(spine);

  /* ---------- 書頁貼圖 ---------- */
  const cache = new Map();
  function page(s, n) {
    const k = s + n; let e = cache.get(k); if (e) return e.t;
    const cv = Art.canvas(Pages.W, Pages.H); e = { t: tex(cv), cv, n, s }; if (s === 'L') { e.t.repeat.x = -1; e.t.offset.x = 1; }
    cache.set(k, e); Pages.draw(cv, s, n, () => { if (cache.get(k) === e) { Pages.draw(cv, s, n, null); e.t.needsUpdate = true; } }); return e.t;
  }
  function trim() { for (const [k, e] of cache) if (Math.abs(e.n - Math.max(0, pos)) > 1) { e.t.dispose(); cache.delete(k); } }
  const setMap = (m, t) => { if (m.material.map !== t) { const first = !m.material.map; m.material.map = t; if (first) m.material.needsUpdate = true; } };

  /* 滿版跨頁的圖層：共用書頁的彎曲形狀，只移動貼圖座標 */
  const plates = []; let shift = { x: 0, y: 0 }, live = null;
  { const half = (g, L) => { const q = new THREE.BufferGeometry(), uv = []; for (let i = 0; i <= SU; i++) for (let j = 0; j <= SV; j++) uv.push(.5 + (L ? -.5 : .5) * i / SU, 1 - j / SV); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(g.index); q.src = g; return q; }, hL = half(gL, true), hR = half(gR, false);
    for (let i = 0; i < 4; i++) { const m = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false }), n = m.clone(); n.side = THREE.BackSide; const p = [new THREE.Mesh(hR, m), new THREE.Mesh(hL, n)]; p.forEach(x => { x.visible = false; x.receiveShadow = true; x.frustumCulled = false; x.renderOrder = 60 + i; book.add(x); }); plates.push(p); } }
  function dropPlates(keep) { // 收起圖層；翻頁前把目前的位移畫回書頁，畫面才不會跳
    if (!live) return; if (keep) for (const s of ['L', 'R']) { const e = cache.get(s + live.n); if (e) { Pages.compose(e.cv.getContext('2d'), live.e, s, shift.x, shift.y); e.sh = { ...shift }; e.t.needsUpdate = true; } }
    live.t.forEach(t => t.dispose()); plates.forEach(p => p.forEach(x => { x.visible = false; })); live = null;
  }
  function raisePlates() {
    dropPlates(); const n = pos, w = Pages.works[n - 1]; if (calm || turn || n < 1 || !Pages.isWide(w)) return; const e = Pages.spread(w, n, () => { if (pos === n && !turn) raisePlates(); }); if (!e.ready) return;
    const t = [...e.art, e.top].map(tex); live = { n, e, t, w, a: 0 }; shift = { ...((cache.get('L' + n) || {}).sh || { x: 0, y: 0 }) };
    t.forEach((x, i) => { const p = plates[i === t.length - 1 ? 3 : i]; if (i < t.length - 1) x.repeat.set(1 - 2 * Pages.CROP, 1 - 2 * Pages.CROP); p.forEach(m => { const g = m.geometry; g.setAttribute('position', g.src.attributes.position); g.setAttribute('normal', g.src.attributes.normal); setMap(m, x); m.material.opacity = 0; m.visible = true; }); }); slide();
  }
  function slide() { live.t.slice(0, -1).forEach((x, i) => { const d = Pages.DEPTH[i]; x.offset.set(Pages.CROP + shift.x * d, Pages.CROP - shift.y * d); }); }

  let warm = 0;
  function rest() { // 靜止狀態
    const p = clamp(pos, 0, last()); setMap(mL, page('L', p)); setMap(mR, page('R', p)); bend(gR, 0, kR(p), 1); bend(gL, 1, 1, kL(p)); sR.fit(0, kR(p)); sL.fit(1, kL(p)); tF.visible = tB.visible = false; mL.visible = sL.visible = pos >= 0; mR.visible = sR.visible = pos <= last(); raisePlates();
    clearTimeout(warm); warm = setTimeout(() => { trim(); if (turn) return; for (const n of [p + 1, p - 1]) if (n >= 0 && n <= last()) { page('L', n); page('R', n); } }, 60);
    Pages.works.forEach((w, i) => { const m = w.demo == null && /^video/.test(w.ctype) && Pages.load(w); if (m && m.ready) i + 1 === pos ? m.el.play().catch(() => { }) : m.el.pause(); });
  }
  function pose() { // 把翻動中的那一頁擺到目前的角度
    const e = turn.manual || turn.free ? turn.t : turn.cover || turn.rear ? .5 - Math.cos(turn.t * Math.PI) / 2 : ease(turn.t), L = Math.max(0, turn.lo); if (turn.cover) open = e; if (turn.rear) shut = e;
    const stiff = turn.cover || turn.rear, a = kR(L), b = kL(Math.min(turn.hi, last())), m = lerp(a, b, e); bend(gT, e, stiff ? m : a, stiff ? m : b, stiff ? 0 : 1, SEAM + .004);   // 跟著硬封面走的那頁要貼著封面
  }
  function begin(to, manual) {
    if (pos === to) return; dropPlates(true); const lo = Math.min(pos, to), hi = Math.max(pos, to), fwd = to > pos;
    turn = { lo, hi, t: fwd ? 0 : 1, goal: fwd ? 1 : 0, manual, cover: lo === -1, rear: hi === rear() }; const H2 = Math.min(hi, last());
    const L = Math.max(0, lo); setMap(mR, page('R', H2)); setMap(mL, page('L', L)); setMap(tF, page('R', L)); setMap(tB, page('L', H2));
    bend(gR, 0, kR(H2), 1); sR.fit(0, kR(H2)); mR.visible = sR.visible = !turn.rear; bend(gL, 1, 1, kL(L)); sL.fit(1, kL(L)); mL.visible = sL.visible = !turn.cover; tF.visible = tB.visible = true;
    pose();   // 換上新的一頁時立刻就位，否則會在舊位置閃一格
    if (!manual) onChange(to);
  }
  function finish() { const old = pos; pos = turn.goal ? turn.hi : turn.lo; turn = null; open = pos < 0 ? 0 : 1; shut = pos > last() ? 1 : 0; rest(); if (want != null && want !== pos) { const w = want; want = null; begin(w); } else { want = null; if (old === pos) onChange(pos); } }
  function go(n) {
    n = clamp(n, -1, rear()); if (n >= 0) side = n === 0 || n > last() ? 1 : n >= pos ? 0 : 1;
    if (calm) { turn = null; pos = n; open = n < 0 ? 0 : 1; shut = n > last() ? 1 : 0; rest(); onChange(pos); return; }
    if (turn) {
      if (turn.manual) { drag = null; stage.classList.remove('drag'); turn.manual = false; turn.free = true; }
      const back = turn.goal ? turn.lo : turn.hi; if (n === back) { turn.goal = turn.goal ? 0 : 1; want = null; } else want = n === aimed() ? null : n;   // 往回按就立刻反向，不必等翻完
      onChange(n); return;
    } begin(n);
  }
  const aimed = () => turn ? (turn.goal ? turn.hi : turn.lo) : pos, aim = () => want != null ? want : aimed();
  const step = d => { // 直式手機一次看一頁：先圖、再文、再翻頁
    const p = aim(); if (narrow && p > 0 && p <= last() && ((d > 0 && side === 0) || (d < 0 && side === 1))) { side = d > 0 ? 1 : 0; return; } go(p + d);
  };

  /* ---------- 鏡頭 ---------- */
  let drag = null, narrow = false, vw = 1, vh = 1, dist = 12, lift = 0, mx = 0, my = 0;
  function size() {
    vw = stage.clientWidth || innerWidth; vh = stage.clientHeight || innerHeight; { const n = vw / vh < .95; if (n !== narrow) { narrow = n; Pages.big = n; if (cache.size) { for (const [k, e] of cache) { e.t.dispose(); cache.delete(k); } if (!turn) rest(); } } } renderer.setSize(vw, vh); cam.aspect = vw / vh;
    const top = 70, bot = 122, tan = Math.tan(cam.fov * Math.PI / 360), free = Math.max(.35, (vh - top - bot) / vh);
    dist = Math.max((narrow ? PW * 1.12 : PW * 2 * 1.12) / (2 * tan * cam.aspect), PH * 1.03 / (2 * tan * free)) + .9; lift = (bot - top) / 2 / vh * 2 * tan * dist; cam.updateProjectionMatrix();
  }
  new ResizeObserver(size).observe(stage); size();

  let was = performance.now(), sx = 0, sy = 0, o = 0;
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(.1, (now - was) / 1000), t = now / 1000; was = now;
    if (turn) {
      if (!turn.manual) { const sp = want != null ? 2 : turn.cover || turn.rear ? .62 : .85; turn.t = clamp(turn.t + (turn.goal ? dt : -dt) * sp); }
      pose();
      if (!turn.manual && turn.t === turn.goal) finish();
    }
    const h = thick(last()) + .02, up = 1 - open + shut; front.position.y = lerp(h, 0, open); front.rotation.z = Math.PI * open; front.position.x = -Math.sin(Math.PI * open) * .05;
    back.rotation.z = Math.PI * shut; { const b = lerp(0, h, shut), a = back.rotation.z; back.position.set(Math.sin(a) * (T / 2 + .05), b - Math.cos(a) * T / 2, 0); }
    { // 書背永遠接在兩片封面的鉸鏈之間，掀到一半也不會落單
      const rise = lerp(0, h, up), d = shut ? 1 : -1; spine.visible = up > .01; const top = rise + T * up - Math.sin(Math.PI * up) * .13; spine.scale.y = top + T; spine.scale.z = lerp((PH - .04) / COVER_H, 1, clamp((up - .6) / .3)); spine.position.set(d * T * .45, (top - T) / 2, 0);
    }
    const k = 1 - Math.exp(-dt * 6); o += ((narrow && pos >= 0 ? (side ? -PW / 2 : PW / 2) : 0) - o) * k; sx += (mx - sx) * k * .4;
    book.position.x = PW / 2 * (open - 1 + shut) + (narrow ? o * open * (1 - shut) : 0);
    const f = calm ? 0 : Math.sin(t * .7) * .03; yaw.position.y = f; sy += (my - sy) * k * .4; rig.rotation.x = 1.4 - up * .08 + sy * .045; yaw.rotation.y = (shut - 1 + open) * .5 + sx * (.06 + up * .2);
    if (live && live.a < 1) { live.a = Math.min(1, live.a + dt * 4); plates.forEach(p => p.forEach(m => { m.material.opacity = live.a; })); }   // 圖層淡入，不會突然變清晰
    if (live) { shift.x += (-sx * .024 - shift.x) * k * .5; shift.y += (-sy * .016 - shift.y) * k * .5; slide(); if (/^video/.test(live.w.ctype)) { const m = Pages.load(live.w); if (m.ready && !m.el.paused) { Pages.cover2(live.e.art[0].getContext('2d'), m.el, m.w, m.h); live.t[0].needsUpdate = true; } } }
    candle.position.set(lerp(shut ? -3 : 3, sx * 3.6, 1 - up), lerp(1.6, -sy * 2.1 - lift * .3, 1 - up), 2.7); // 游標就是提燈
    yaw.scale.setScalar(1 - up * (narrow ? .12 : .14) - Math.sin(Math.PI * up) * .13);
    cam.position.set(sx * .5, 1 - lift, dist); cam.lookAt(0, -lift, 0);
    candle.intensity = calm ? .4 : .5 + Math.sin(t * 2.3) * .03;
    const v = pos > 0 && !turn && cache.get('L' + pos), w = v && Pages.works[pos - 1]; if (w && !live && w.demo == null && /^video/.test(w.ctype)) { const m = Pages.load(w); if (m.ready && m.rect && !m.el.paused) { v.cv.getContext('2d').drawImage(m.el, ...m.rect); v.t.needsUpdate = true; } }
    renderer.render(scene, cam);
  }

  /* ---------- 拖曳翻頁 ---------- */
  const span = () => vw * (narrow ? .8 : .55);
  stage.addEventListener('pointerdown', e => { if (e.button) return; drag = { x: e.clientX, id: e.pointerId, moved: false, at: performance.now() }; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', e => {
    if (drag && drag.id === e.pointerId && !e.buttons) return up(e); if (e.pointerType === 'mouse') { mx = e.clientX / vw * 2 - 1; my = e.clientY / vh * 2 - 1; } if (!drag) return; const dx = e.clientX - drag.x; if (!drag.moved && Math.abs(dx) < 8) return;
    if (!drag.moved) { drag.moved = true; stage.classList.add('drag'); const to = pos + (dx < 0 ? 1 : -1); if (!turn && !narrow && !calm && to >= -1 && to <= rear()) { begin(to, true); drag.turn = turn; drag.fwd = dx < 0; } }
    if (drag.turn && turn === drag.turn) turn.t = drag.fwd ? clamp(-dx / span()) : 1 - clamp(dx / span());
  });
  const up = e => {
    if (!drag) return; const d = drag, dx = e.clientX - d.x; drag = null; stage.classList.remove('drag');
    if (d.turn && turn === d.turn) { const gone = d.fwd ? turn.t : 1 - turn.t, yes = (e.type === 'pointerup' || e.type === 'pointermove') && (gone > .28 || (gone > .04 && performance.now() - d.at < 320)); turn.goal = yes === d.fwd ? 1 : 0; turn.manual = false; turn.free = true; if (yes) onChange(turn.goal ? turn.hi : turn.lo); }
    else if (e.type === 'pointerup') { if (d.moved) { if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1); } else step(pos > last() ? -1 : pos < 0 || e.clientX > vw / 2 ? 1 : -1); }
  };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up); stage.addEventListener('lostpointercapture', up); addEventListener('blur', () => { if (drag) up({ type: 'blur', clientX: drag.x }); });

  return {
    dress() { const k = Pages.cover(); coverMat.map = tex(k.col); coverMat.metalnessMap = coverMat.roughnessMap = tex(k.mr); coverMat.bumpMap = tex(k.bp); coverMat.needsUpdate = true;
      const q = Pages.cover(true), up = v => { const t = tex(v); t.center.set(.5, .5); t.rotation = Math.PI; return t; }; backMat.map = up(q.col); backMat.metalnessMap = backMat.roughnessMap = up(q.mr); backMat.bumpMap = up(q.bp); backMat.needsUpdate = true; },
    start(n = 0) { this.dress(); page('L', 0); page('R', 0); rest(); renderer.compile(scene, cam); requestAnimationFrame(frame); setTimeout(() => go(n), calm ? 0 : 2000); },
    go, step, refresh() { dropPlates(); turn = null; want = null; pos = clamp(pos, -1, rear()); shut = pos > last() ? 1 : 0; for (const e of cache.values()) e.t.dispose(); cache.clear(); rest(); onChange(pos); },
    get state() { return { turn: !!turn, shut, open }; }, get pos() { return aim(); }, set onChange(f) { onChange = f; }
  };
})();
