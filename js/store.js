/* 所有跟 Firebase 有關的動作都在這裡。只有管理者能寫入。
   works、workImages/{id} 書裡的作品（所有人可看）　removed、removedImages/{id} 拿下的作品（只有管理者看得到） */
const V = '13.5.1', CDN = `https://www.gstatic.com/firebasejs/${V}/`, cfg = window.BOOK;
export const ready = !!(cfg.firebase.apiKey && cfg.firebase.projectId);
let A, F, U; const apps = {};
async function use(name) {
  if (!A) [A, F] = await Promise.all([import(CDN + 'firebase-app.js'), import(CDN + 'firebase-firestore-lite.js')]);
  return apps[name] || (apps[name] = (() => { const app = A.initializeApp(cfg.firebase, name); return { app, db: F.getFirestore(app) }; })());
}
async function auth(name) { const a = await use(name); if (!U) U = await import(CDN + 'firebase-auth.js'); if (!a.auth) { a.auth = U.getAuth(a.app); await U.setPersistence(a.auth, U.browserSessionPersistence); } return a; }
const blobOf = d => new Blob([d.data.toUint8Array()], { type: d.type });
const image = async (db, col, id) => { const s = await F.getDoc(F.doc(db, col, id)); if (!s.exists()) throw new Error('no image'); return blobOf(s.data()); };

/* 觀眾 */
export async function publicWorks() { const { db } = await use('book'); return (await F.getDocs(F.collection(db, 'works'))).docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => a.order - b.order); }
export async function publicImage(id) { const { db } = await use('book'); return image(db, 'workImages', id); }

/* 管理者 */
const fail = () => Object.assign(new Error('changed'), { code: 'changed' }), pick = d => ({ title: d.title, note: d.note, author: d.author, layout: d.layout });
const bytes = async img => ({ data: F.Bytes.fromUint8Array(new Uint8Array(await img.arrayBuffer())), type: 'image/jpeg' });
const text = k => k === 'work' ? 'works' : k;
const move = async (db, id, from, to, data) => { const img = await F.getDoc(F.doc(db, from + 'Images', id)), b = F.writeBatch(db); if (!img.exists()) throw fail(); b.set(F.doc(db, text(to), id), data); b.set(F.doc(db, to + 'Images', id), img.data()); b.delete(F.doc(db, text(from), id)); b.delete(F.doc(db, from + 'Images', id)); await b.commit(); };
export const admin = {
  async watch(fn) { const a = await auth('admin'); U.onAuthStateChanged(a.auth, fn); },
  async login() { const a = await auth('admin'); await U.signInWithPopup(a.auth, new U.GoogleAuthProvider()); },
  async logout() { await U.signOut((await auth('admin')).auth); },
  async all() {
    const { db } = await auth('admin'), list = async c => (await F.getDocs(F.collection(db, c))).docs.map(d => ({ id: d.id, ...d.data() }));
    const [works, outs] = await Promise.all([list('works'), list('removed')]), live = new Set(works.map(w => w.id));
    return [...works.map(w => ({ id: w.id, pub: w, out: null })), ...outs.filter(o => !live.has(o.id)).map(o => ({ id: o.id, pub: null, out: o }))];
  },
  async image(id, pub) { return image((await auth('admin')).db, pub ? 'workImages' : 'removedImages', id); },
  // img = { blob, w, h }
  async add(d, img) { const { db } = await auth('admin'), b = F.writeBatch(db), id = crypto.randomUUID(); b.set(F.doc(db, 'works', id), { ...pick(d), order: Date.now(), w: img.w, h: img.h }); b.set(F.doc(db, 'workImages', id), await bytes(img.blob)); await b.commit(); },
  async edit(p, d, img) { const { db } = await auth('admin'), b = F.writeBatch(db); b.update(F.doc(db, 'works', p.id), img ? { ...pick(d), w: img.w, h: img.h } : pick(d)); if (img) b.set(F.doc(db, 'workImages', p.id), await bytes(img.blob)); await b.commit(); },
  async takeDown(p) { const { db } = await auth('admin'), { w, h } = p.pub; await move(db, p.id, 'work', 'removed', { ...pick(p.pub), w, h }); },
  async putBack(p) { const { db } = await auth('admin'), { w, h } = p.out; await move(db, p.id, 'removed', 'work', { ...pick(p.out), w, h, order: Date.now() }); },
  async remove(p) { const { db } = await auth('admin'), b = F.writeBatch(db); b.delete(F.doc(db, 'removed', p.id)); b.delete(F.doc(db, 'removedImages', p.id)); await b.commit(); },
  async reorder(list) { const { db } = await auth('admin'), b = F.writeBatch(db); list.forEach((p, i) => b.update(F.doc(db, 'works', p.id), { order: i + 1 })); await b.commit(); }
};

export const explain = e => ({ 'auth/network-request-failed': '網路連不上，請檢查連線後再試。', 'auth/popup-blocked': '瀏覽器擋住了登入視窗，請允許彈出視窗後再試。', 'auth/popup-closed-by-user': '登入視窗已關閉，請再按一次登入。', 'auth/unauthorized-domain': '這個網址還沒加進 Firebase 的「授權網域」，請看設定說明第 6 步。', 'auth/operation-not-allowed': 'Firebase 還沒開啟 Google 登入，請看設定說明第 3 步。', 'permission-denied': '沒有權限。請確認用管理者帳號登入，而且安全規則已經發布。', 'resource-exhausted': '今天的免費額度用完了，明天會恢復。', changed: '這件作品剛剛有更新，請重新整理後再試一次。', 'not-found': '這件作品剛剛有更新，請重新整理後再試一次。' })[e && e.code] || '沒有成功，請檢查網路後再試一次。';
