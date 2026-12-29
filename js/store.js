/* 所有跟 Firebase 有關的動作都在這裡。
   roster/{uid} 名單　secrets/{uid} 初始密碼（只有管理者讀得到）
   works、workImages/{uid} 書裡的作品，同學送出就直接寫進來　removed、removedImages/{uid} 被老師拿下的作品（只有本人和管理者看得到） */
const V = '13.5.1', CDN = `https://www.gstatic.com/firebasejs/${V}/`, cfg = window.BOOK;
export const ready = !!(cfg.firebase.apiKey && cfg.firebase.projectId);
let A, F, U; const apps = {};
async function use(name) {
  if (!A) [A, F] = await Promise.all([import(CDN + 'firebase-app.js'), import(CDN + 'firebase-firestore-lite.js')]);
  return apps[name] || (apps[name] = (() => { const app = A.initializeApp(cfg.firebase, name); return { app, db: F.getFirestore(app) }; })());
}
async function auth(name) { const a = await use(name); if (!U) U = await import(CDN + 'firebase-auth.js'); if (!a.auth) { a.auth = U.getAuth(a.app); await U.setPersistence(a.auth, U.browserSessionPersistence); } return a; }
// 同學用姓名登入。Firebase 的帳號只能是英文 Email，所以把姓名換算成固定的一串英數字；密碼至少要 6 碼，所以電話後四碼前面補固定字
export const cleanName = n => n.normalize('NFKC').replace(/\s+/g, '');
const email = async name => 's' + Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(cleanName(name).toLowerCase()))), b => b.toString(16).padStart(2, '0')).join('').slice(0, 40) + '@' + cfg.accountDomain;
const secret = pw => /^\d{4}$/.test(pw) ? 'tnda-' + pw : pw;
const emailOf = p => p.acct ? p.acct + '@' + cfg.accountDomain : email(p.name);   // acct 是最早測試時建的帳號
const blobOf = d => new Blob([d.data.toUint8Array()], { type: d.type });
const image = async (db, col, id) => { const s = await F.getDoc(F.doc(db, col, id)); if (!s.exists()) throw new Error('no image'); return blobOf(s.data()); };

/* 觀眾 */
export async function publicWorks() { const { db } = await use('book'); return (await F.getDocs(F.collection(db, 'works'))).docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => a.order - b.order); }
export async function publicImage(id) { const { db } = await use('book'); return image(db, 'workImages', id); }

/* 同學 */
export const student = {
  async watch(fn) { const a = await auth('student'); U.onAuthStateChanged(a.auth, fn); },
  async login(name, pw) { const a = await auth('student'); return (await U.signInWithEmailAndPassword(a.auth, await email(name), secret(pw))).user; },
  async logout() { await U.signOut((await auth('student')).auth); },
  async load(uid) {
    const { db } = await auth('student'), one = async (c, i = uid) => { const s = await F.getDoc(F.doc(db, c, i)); return s.exists() ? s.data() : null; };
    const [me, out, pub, gate] = await Promise.all([one('roster'), one('removed'), one('works'), one('settings', 'gate')]);
    return { me, out, pub, open: !gate || gate.open !== false, image: pub || out ? await image(db, pub ? 'workImages' : 'removedImages', uid).catch(() => null) : null };
  },
  // now 是剛讀到的狀態。姓名和順序由老師決定，同學改不到
  async submit(uid, d, img, now) {
    const { db } = await auth('student'), b = F.writeBatch(db), text = { title: d.title, note: d.note, layout: d.layout, w: d.w, h: d.h };
    if (now.pub) b.update(F.doc(db, 'works', uid), text); else b.set(F.doc(db, 'works', uid), { ...text, author: now.me.name, order: Date.now() });
    if (img) b.set(F.doc(db, 'workImages', uid), { data: F.Bytes.fromUint8Array(new Uint8Array(await img.arrayBuffer())), type: 'image/jpeg' });
    if (now.out) { b.delete(F.doc(db, 'removed', uid)); b.delete(F.doc(db, 'removedImages', uid)); }
    await b.commit();
  }
};

/* 管理者 */
// 老師打開後，同學如果又更新了，就不要用舊內容蓋掉
const fresh = async (db, p) => { const s = await F.getDoc(F.doc(db, 'works', p.id)), d = s.exists() && s.data(); if (!d || ['title', 'note', 'layout', 'w', 'h'].some(k => d[k] !== p.pub[k])) throw Object.assign(new Error('changed'), { code: 'changed' }); return d; };
const text = k => k === 'work' ? 'works' : k;
const move = async (db, id, from, to, data) => { const img = await F.getDoc(F.doc(db, from + 'Images', id)), b = F.writeBatch(db); if (!img.exists()) throw Object.assign(new Error('changed'), { code: 'changed' }); b.set(F.doc(db, text(to), id), data); b.set(F.doc(db, to + 'Images', id), img.data()); b.delete(F.doc(db, text(from), id)); b.delete(F.doc(db, from + 'Images', id)); await b.commit(); };
export const admin = {
  async watch(fn) { const a = await auth('admin'); U.onAuthStateChanged(a.auth, fn); },
  async login() { const a = await auth('admin'); await U.signInWithPopup(a.auth, new U.GoogleAuthProvider()); },
  async logout() { await U.signOut((await auth('admin')).auth); },
  async all() {
    const { db } = await auth('admin'), list = async c => (await F.getDocs(F.collection(db, c))).docs.map(d => ({ id: d.id, ...d.data() }));
    const [roster, outs, works, gate] = await Promise.all([list('roster'), list('removed'), list('works'), F.getDoc(F.doc(db, 'settings', 'gate'))]), by = l => Object.fromEntries(l.map(x => [x.id, x])), O = by(outs), W = by(works);
    return { open: !gate.exists() || gate.data().open !== false, people: roster.map(r => ({ ...r, out: O[r.id] || null, pub: W[r.id] || null })) };
  },
  async image(id, pub) { return image((await auth('admin')).db, pub ? 'workImages' : 'removedImages', id); },
  async gate(open) { const { db } = await auth('admin'); await F.setDoc(F.doc(db, 'settings', 'gate'), { open }); },
  // 用另一個連線建立帳號，才不會把管理者自己登出
  async create(name, pw) {
    const { db } = await auth('admin'), m = await auth('maker'), { user } = await U.createUserWithEmailAndPassword(m.auth, await email(name), secret(pw));
    try { const b = F.writeBatch(db); b.set(F.doc(db, 'roster', user.uid), { name }); b.set(F.doc(db, 'secrets', user.uid), { pw }); await b.commit(); }
    catch (e) { await U.deleteUser(user).catch(() => { }); throw e; } finally { await U.signOut(m.auth).catch(() => { }); }
  },
  async password(id) { const { db } = await auth('admin'), s = await F.getDoc(F.doc(db, 'secrets', id)); return s.exists() ? s.data().pw : ''; },
  async setPassword(p, pw) {
    const { db } = await auth('admin'), m = await auth('maker'), { user } = await U.signInWithEmailAndPassword(m.auth, await emailOf(p), secret(await this.password(p.id)));
    try { await U.updatePassword(user, secret(pw)); await F.setDoc(F.doc(db, 'secrets', p.id), { pw }); } finally { await U.signOut(m.auth).catch(() => { }); }
  },
  async remove(p) { // 連同作品一起刪除，不能復原
    const { db } = await auth('admin'), m = await auth('maker'), { user } = await U.signInWithEmailAndPassword(m.auth, await emailOf(p), secret(await this.password(p.id)));
    await U.deleteUser(user); const b = F.writeBatch(db); for (const c of ['works', 'workImages', 'removed', 'removedImages', 'roster', 'secrets']) b.delete(F.doc(db, c, p.id)); await b.commit();
  },
  async edit(p, d) { const { db } = await auth('admin'); await fresh(db, p); await F.updateDoc(F.doc(db, 'works', p.id), { title: d.title, note: d.note, author: d.author, layout: d.layout }); },
  async takeDown(p, feedback) { const { db } = await auth('admin'), { title, note, author, layout, w, h } = await fresh(db, p); await move(db, p.id, 'work', 'removed', { title, note, author, layout, w, h, feedback }); },
  async putBack(p, d) { const { db } = await auth('admin'); await move(db, p.id, 'removed', 'work', { title: d.title, note: d.note, author: d.author, layout: d.layout, order: Date.now(), w: p.out.w, h: p.out.h }); },
  async reorder(list) { const { db } = await auth('admin'), b = F.writeBatch(db); list.forEach((p, i) => b.update(F.doc(db, 'works', p.id), { order: i + 1 })); await b.commit(); }
};

export const explain = e => ({ 'auth/invalid-credential': '姓名或電話後四碼不對。', 'auth/user-not-found': '姓名或電話後四碼不對。', 'auth/wrong-password': '姓名或電話後四碼不對。', 'auth/too-many-requests': '嘗試太多次，請過幾分鐘再試。', 'auth/network-request-failed': '網路連不上，請檢查連線後再試。', 'auth/popup-blocked': '瀏覽器擋住了登入視窗，請允許彈出視窗後再試。', 'auth/popup-closed-by-user': '登入視窗已關閉，請再按一次登入。', 'auth/unauthorized-domain': '這個網址還沒加進 Firebase 的「授權網域」，請看設定說明第 6 步。', 'auth/operation-not-allowed': 'Firebase 還沒開啟這種登入方式，請看設定說明第 3 步。', 'auth/email-already-in-use': '這個姓名已經有帳號了。', 'permission-denied': '沒有權限。可能是收件已截止，或安全規則還沒設定。', 'resource-exhausted': '今天的免費額度用完了，明天會恢復。', changed: '這件作品剛剛有更新，請重新整理後再試一次。', 'not-found': '這件作品剛剛有更新，請重新整理後再試一次。' })[e && e.code] || '沒有成功，請檢查網路後再試一次。';
