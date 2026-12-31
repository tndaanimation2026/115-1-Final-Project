/* 故事書的介面：翻頁導覽、目錄、放大檢視、讀取作品 */
{
  const $ = id => document.getElementById(id);
  let started = false;
  const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
  const clean = d => ({ id: String(d.id), title: str(d.title, 40) || '未命名', author: str(d.author, 40) || '未署名', note: str(d.note, 300), asset: String(d.id), ctype: 'image/jpeg', layout: d.layout === 'wide' ? 'wide' : 'page', layers: [], image: str(d.image, 200) });

  document.querySelectorAll('.logo path').forEach(p => p.setAttribute('d', Art.LOGO));

  /* 下方的作品標示與翻頁鈕 */
  const tip = matchMedia('(hover:none)').matches ? '左右滑動翻頁' : '拖曳書頁翻頁', two = n => String(n).padStart(2, '0');
  function paint(p) {
    const N = Pages.works.length, q = Math.max(0, p), w = Pages.works[q - 1], end = q === N + 1, rear = q > N + 1;
    $('count').textContent = N; $('c-title').textContent = w ? w.title : 'Little Red Riding Hood'; $('c-by').textContent = w ? w.author : end ? 'TNDA 影視動畫' : rear ? '封底' : tip;
    $('live').textContent = w ? `第 ${q} 件，共 ${N} 件：${w.title}，${w.author}。${w.note}` : p < 0 ? '封面' : end ? '說故事的人' : rear ? '封底' : '扉頁';
    $('b-zoom').disabled = !w; $('b-prev').disabled = p < 0; $('b-next').disabled = p > N + 1;
  }
  Book.onChange = paint;
  $('b-prev').onclick = () => Book.step(-1); $('b-next').onclick = () => Book.step(1);
  addEventListener('keydown', e => { if (document.querySelector('dialog[open]')) return; if (e.key === 'Escape') { if (started && !e.repeat) Book.go(-1); } else if (e.key === 'ArrowRight' || e.key === 'PageDown') Book.step(1); else if (e.key === 'ArrowLeft' || e.key === 'PageUp') Book.step(-1); });

  /* 目錄 */
  $('b-index').onclick = () => {
    $('l-items').replaceChildren(...Pages.works.map((w, i) => { const li = document.createElement('li'), b = document.createElement('button'), t = document.createElement('b'), s = document.createElement('span'); t.textContent = w.title; s.textContent = w.author; b.append(t, s); if (i + 1 === Book.pos) b.setAttribute('aria-current', 'page'); b.onclick = () => { $('d-list').close(); Book.go(i + 1); }; li.append(b); return li; }));
    $('l-find').value = ''; find(); $('d-list').showModal(); $('l-items').scrollTop = 0;
    if (matchMedia('(hover: none)').matches) $('l-items').focus(); else $('l-find').focus();   // 手機不要一打開就跳出鍵盤
  };
  const plain = t => t.normalize('NFKC').toLowerCase().replace(/\s+/g, '');
  function find() { // 用空格隔開的每個詞，都要出現在姓名或作品名稱裡
    const q = $('l-find').value.normalize('NFKC').split(/\s+/).map(plain).filter(Boolean), li = [...$('l-items').children]; let n = 0;
    li.forEach((e, i) => { const w = Pages.works[i], hit = q.every(k => plain(w.author).includes(k) || plain(w.title).includes(k)) || plain(w.author + w.title).includes(q.join('')); e.hidden = !hit; n += hit; });
    $('l-none').hidden = n > 0; $('l-none').textContent = n ? '' : '找不到，換個字試試看。';
  }
  $('l-find').oninput = () => { find(); $('l-items').scrollTop = 0; };
  $('l-find').onkeydown = e => { if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229 || !$('l-find').value.trim()) return; e.preventDefault(); const f = $('l-items').querySelector('li:not([hidden]) button'); if (f) f.click(); };
  $('l-close').onclick = () => $('d-list').close();

  /* 放大看 */
  let shown = '';
  $('b-zoom').onclick = async () => {
    const w = Pages.works[Book.pos - 1]; if (!w) return; const box = $('v-art'); box.replaceChildren(); $('v-title').textContent = w.title; $('v-by').textContent = w.author; $('v-note').textContent = w.note; $('d-view').showModal(); reset(); $('v-pct').textContent = '100%'; $('v-out').disabled = true; $('v-in').disabled = false;
    if (w.demo != null) { if (Pages.isWide(w)) return box.replaceChildren(Pages.flat(w)); const m = Art.canvas(1040, 1200); m.getContext('2d').drawImage(Pages.load(w).el, 0, 0); return box.replaceChildren(m); }
    try { const u = URL.createObjectURL(await Pages.getBlob(w.asset)), m = new Image(); m.src = shown = u; m.alt = w.title + '，' + w.author; box.replaceChildren(m); } catch (e) { box.textContent = '圖片暫時打不開，請檢查網路後再試。'; }
  };
  /* 整張圖放大：滾輪、兩指、點一下、＋ − 按鈕；放大後拖曳移動。z 倍率，x y 位移（以畫面中央為準） */
  const art = $('v-art'), MAX = 6, fingers = new Map(); let z = 1, x = 0, y = 0, moved = false, pressed = null;
  const pic = () => art.firstElementChild, at = e => { const b = art.getBoundingClientRect(); return [e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2]; };
  function place(ease) {
    const m = pic(); if (!m) return; const mx = Math.max(0, (m.offsetWidth * z - art.clientWidth) / 2), my = Math.max(0, (m.offsetHeight * z - art.clientHeight) / 2); x = Math.max(-mx, Math.min(mx, x)); y = Math.max(-my, Math.min(my, y));
    art.classList.toggle('ease', !!ease); art.classList.toggle('big', z > 1); m.style.transform = z > 1 ? `translate(${x}px,${y}px) scale(${z})` : ''; $('v-pct').textContent = Math.round(z * 100) + '%'; $('v-out').disabled = z <= 1; $('v-in').disabled = z >= MAX;
  }
  function zoom(to, [px, py] = [0, 0], ease) { to = Math.max(1, Math.min(MAX, to)); if (to < 1.02) to = 1; const k = to / z; x = px - (px - x) * k; y = py - (py - y) * k; z = to; place(ease); } // 游標下的那一點不動
  const reset = () => { z = 1; x = y = 0; fingers.clear(); art.classList.remove('drag'); place(); };
  art.onpointerdown = e => { if (e.button) return; if (!fingers.size) { moved = false; pressed = e.target; } else moved = true; fingers.set(e.pointerId, at(e)); art.setPointerCapture(e.pointerId); e.preventDefault(); };
  art.onpointermove = e => {
    const a = fingers.get(e.pointerId); if (!a) return; const b = at(e), other = [...fingers].find(([id]) => id !== e.pointerId);
    if (other) { const o = other[1], d0 = Math.hypot(a[0] - o[0], a[1] - o[1]), d1 = Math.hypot(b[0] - o[0], b[1] - o[1]); x += (b[0] - a[0]) / 2; y += (b[1] - a[1]) / 2; zoom(z * d1 / Math.max(1, d0), [(b[0] + o[0]) / 2, (b[1] + o[1]) / 2]); }
    else { if (!moved && Math.hypot(b[0] - a[0], b[1] - a[1]) < 5) return; moved = true; if (z > 1) { art.classList.add('drag'); x += b[0] - a[0]; y += b[1] - a[1]; place(); } }
    fingers.set(e.pointerId, b);
  };
  art.onpointerup = art.onpointercancel = e => {
    if (!fingers.delete(e.pointerId) || fingers.size) return; art.classList.remove('drag'); if (moved || e.type === 'pointercancel') return;
    if (pressed !== art) z > 1 ? zoom(1, [0, 0], true) : zoom(2.5, at(e), true); else if (z === 1) $('d-view').close();   // 點旁邊的黑色空白處：退出
  };
  art.addEventListener('wheel', e => { e.preventDefault(); if (pic()) zoom(z * Math.exp(-(e.deltaMode ? e.deltaY * 30 : e.deltaY) * (e.ctrlKey ? .01 : .0018)), at(e)); }, { passive: false });
  $('v-in').onclick = () => zoom(z * 1.5, [0, 0], true); $('v-out').onclick = () => zoom(z / 1.5, [0, 0], true); $('v-pct').onclick = () => zoom(1, [0, 0], true);
  $('d-view').addEventListener('keydown', e => { if (e.key === '+' || e.key === '=') zoom(z * 1.5, [0, 0], true); else if (e.key === '-') zoom(z / 1.5, [0, 0], true); else if (e.key === '0') zoom(1, [0, 0], true); });
  addEventListener('resize', () => { if ($('d-view').open) place(); });
  $('d-view').onclose = () => { reset(); $('v-art').replaceChildren(); URL.revokeObjectURL(shown); }; $('v-close').onclick = () => $('d-view').close(); $('d-view').onclick = e => { if (e.target.id === 'd-view') e.target.close(); };

  /* 作品來源：works.json 有內容就用它（展出版，不需要資料庫）；沒有就讀 Firebase；都沒有就顯示示範頁 */
  async function source() {
    const fixed = await fetch('works.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : []).catch(() => []);
    if (Array.isArray(fixed) && fixed.length) { const l = fixed.map(clean), path = Object.fromEntries(l.map(w => [w.id, w.image])); Pages.getBlob = id => fetch(path[id]).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); }); return l; }
    if (!window.BOOK.firebase.apiKey) return [];
    const store = await import('./store.js?v=18'), cache = new Map();
    Pages.getBlob = id => { if (!cache.has(id)) cache.set(id, store.publicImage(id).catch(e => { cache.delete(id); throw e; })); return cache.get(id); };
    return (await store.publicWorks()).map(clean);
  }
  async function fonts() { // 字型太慢就先開書，到齊後等翻頁停下來再重畫一次
    let late = false; const all = Fonts.ready(Pages.words()).then(async () => { if (!late) return; while (!started || (Book.state && Book.state.turn)) await Fonts.sleep(200); Pages.set(Pages.works); Book.dress(); Book.refresh(); });
    await Promise.race([all, Fonts.sleep(8000).then(() => { late = true; })]);
  }
  (async () => {
    let list = []; try { list = await source(); } catch (e) { $('wait').lastChild.textContent = '作品讀不到，請檢查網路後重新整理'; return; }
    Pages.set(list); await fonts(); started = true; Book.start(0); $('wait').classList.add('done'); paint(-1);
  })();
}
