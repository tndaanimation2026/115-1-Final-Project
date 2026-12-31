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
    const w = Pages.works[Book.pos - 1]; if (!w) return; const box = $('v-art'); box.replaceChildren(); $('v-title').textContent = w.title; $('v-by').textContent = w.author; $('v-note').textContent = w.note; $('d-view').showModal();
    if (w.demo != null) { if (Pages.isWide(w)) return box.replaceChildren(Pages.flat(w)); const m = Art.canvas(1040, 1200); m.getContext('2d').drawImage(Pages.load(w).el, 0, 0); return box.replaceChildren(m); }
    try { const u = URL.createObjectURL(await Pages.getBlob(w.asset)), m = new Image(); m.src = shown = u; m.alt = w.title + '，' + w.author; box.replaceChildren(m); } catch (e) { box.textContent = '圖片暫時打不開，請檢查網路後再試。'; }
  };
  /* 放大鏡：滑鼠移到畫上就跟著走，滾輪調倍率；手機按住畫面，鏡片出現在手指上方 */
  const lens = $('v-lens'), art = $('v-art'); let power = 2.5, last = null;
  const glass = e => {
    const im = e.target; if (!im || im.tagName !== 'IMG' || !im.naturalWidth) return; last = e; const b = im.getBoundingClientRect(), D = Math.round(Math.min(e.pointerType === 'touch' ? 190 : 250, innerWidth * .5, innerHeight * .5)), R = D / 2;
    const x = Math.max(0, Math.min(b.width, e.clientX - b.left)), y = Math.max(0, Math.min(b.height, e.clientY - b.top)); let cx = e.clientX, cy = e.clientY;
    if (e.pointerType === 'touch') { cy -= R + 46; if (cy < R + 6) { cy = R + 6; cx += (cx < innerWidth / 2 ? 1 : -1) * (R + 46); } cx = Math.max(R + 6, Math.min(innerWidth - R - 6, cx)); }
    lens.style.setProperty('--d', D + 'px'); if (lens.dataset.src !== im.src) { lens.dataset.src = im.src; lens.style.backgroundImage = `url("${im.src}")`; }
    lens.style.backgroundOrigin = 'border-box'; lens.style.backgroundSize = `${b.width * power}px ${b.height * power}px`; lens.style.backgroundPosition = `${R - x * power}px ${R - y * power}px`; lens.style.transform = `translate(${cx - R}px,${cy - R}px)`; lens.hidden = false;
  }, noGlass = () => { lens.hidden = true; last = null; };
  art.onpointermove = e => { if (e.pointerType === 'mouse' || last) glass(e); }; art.onpointerdown = glass; art.onpointerup = art.onpointercancel = e => { if (e.pointerType !== 'mouse') noGlass(); };
  art.addEventListener('pointerout', e => { if (e.pointerType === 'mouse') noGlass(); }); art.oncontextmenu = e => { if (last && last.pointerType === 'touch') e.preventDefault(); };
  art.addEventListener('wheel', e => { if (!last || e.ctrlKey) return; e.preventDefault(); power = Math.max(1.5, Math.min(6, power * Math.exp(-Math.sign(e.deltaY) * Math.min(100, Math.abs(e.deltaY)) * .0018))); glass(last); }, { passive: false });
  $('d-view').onclose = () => { noGlass(); lens.style.backgroundImage = ''; delete lens.dataset.src; $('v-art').replaceChildren(); URL.revokeObjectURL(shown); }; $('v-close').onclick = () => $('d-view').close(); $('d-view').onclick = e => { if (e.target.id === 'd-view') e.target.close(); };

  /* 作品來源：works.json 有內容就用它（展出版，不需要資料庫）；沒有就讀 Firebase；都沒有就顯示示範頁 */
  async function source() {
    const fixed = await fetch('works.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : []).catch(() => []);
    if (Array.isArray(fixed) && fixed.length) { const l = fixed.map(clean), path = Object.fromEntries(l.map(w => [w.id, w.image])); Pages.getBlob = id => fetch(path[id]).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); }); return l; }
    if (!window.BOOK.firebase.apiKey) return [];
    const store = await import('./store.js?v=17'), cache = new Map();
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
