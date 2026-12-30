// The public circuit gallery: published circuits anyone can look at, and the
// likes and copies that need an account.
import { fb, toMillis } from './firebase.js';
import { getCircuit, updateCircuitMeta } from './cloud.js';
import { GALLERY_CATEGORIES } from './config.js';

export { GALLERY_CATEGORIES };

async function need() {
  const m = await fb();
  if (!m) throw new Error('The cloud is not available right now.');
  return m;
}

const metaOf = snap => {
  const d = snap.data() ?? {};
  return {
    ...d, id: snap.id,
    createdAt: toMillis(d.createdAt), updatedAt: toMillis(d.updatedAt),
    publishedAt: toMillis(d.publishedAt), lastLikedAt: toMillis(d.lastLikedAt),
  };
};

/** every published circuit, newest first; searching, filtering and sorting happen in the page */
export async function listPublished(max = 200) {
  const m = await need();
  const q = m.query(m.collection(m.db, 'circuits'), m.where('published', '==', true), m.orderBy('publishedAt', 'desc'), m.limit(max));
  return (await m.getDocs(q)).docs.map(metaOf);
}

/** what one person has published, newest first */
export async function listPublishedBy(uid) {
  const m = await need();
  const q = m.query(m.collection(m.db, 'circuits'), m.where('published', '==', true), m.where('ownerId', '==', uid), m.limit(200));
  return (await m.getDocs(q)).docs.map(metaOf).sort((a, b) => b.publishedAt - a.publishedAt);
}

export async function publishCircuit(cid, { category, description }) {
  const m = await need();
  await updateCircuitMeta(cid, {
    published: true, publishedAt: m.serverTimestamp(),
    category: GALLERY_CATEGORIES.includes(category) ? category : GALLERY_CATEGORIES[0],
    description: String(description ?? '').slice(0, 600),
  });
}

export async function unpublishCircuit(cid) {
  await updateCircuitMeta(cid, { published: false });
}

/** read a published circuit (or one the signed-in user may see) */
export async function openPublished(cid) {
  return getCircuit(cid);
}

/** where the likes of a project are: a published circuit counts its own, a built-in one has a document in 'gallery' */
const placeOf = builtin => (builtin ? 'gallery' : 'circuits');

/** how many people like one built-in project, or without an id a Map of all of them */
export async function builtinLikes(id) {
  const m = await need();
  if (id) return (await m.getDoc(m.doc(m.db, 'gallery', id))).data()?.likeCount ?? 0;
  return new Map((await m.getDocs(m.collection(m.db, 'gallery'))).docs.map(d => [d.id, d.data().likeCount ?? 0]));
}

export async function likedBy(cid, uid, builtin = false) {
  const m = await need();
  return (await m.getDoc(m.doc(m.db, placeOf(builtin), cid, 'likes', uid))).exists();
}

/** the ids of every circuit this user has liked, in one query */
export async function myLikes(uid) {
  const m = await need();
  const q = m.query(m.collectionGroup(m.db, 'likes'), m.where('uid', '==', uid), m.limit(500));
  return new Set((await m.getDocs(q)).docs.map(d => d.ref.parent.parent?.id).filter(Boolean));
}

export async function likeCircuit(cid, uid, builtin = false) {
  const m = await need();
  const ref = m.doc(m.db, placeOf(builtin), cid), my = m.doc(m.db, placeOf(builtin), cid, 'likes', uid);
  await m.runTransaction(m.db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists() && !builtin) throw new Error('That circuit is gone.');
    if ((await tx.get(my)).exists()) return;
    tx.set(my, { uid, at: m.serverTimestamp() });
    if (builtin) { tx.set(ref, { likeCount: (snap.data()?.likeCount ?? 0) + 1 }); return; }
    tx.update(ref, { likeCount: (snap.data().likeCount ?? 0) + 1, lastLikedAt: m.serverTimestamp() });
  });
}

export async function unlikeCircuit(cid, uid, builtin = false) {
  const m = await need();
  const ref = m.doc(m.db, placeOf(builtin), cid), my = m.doc(m.db, placeOf(builtin), cid, 'likes', uid);
  await m.runTransaction(m.db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('That circuit is gone.');
    if (!(await tx.get(my)).exists()) return;
    tx.delete(my);
    tx.update(ref, { likeCount: Math.max(0, (snap.data().likeCount ?? 0) - 1) });
  });
}

// ---- comments on a project, for everyone who opens it
const talkOf = (m, pid) => m.collection(m.db, 'gallery', pid, 'comments');
export async function sendTalk(pid, { uid, name, text }) {
  const m = await need();
  await m.addDoc(talkOf(m, pid), { uid, name: String(name || 'Someone').slice(0, 60), text: text.slice(0, 1000), at: m.serverTimestamp() });
}
export async function deleteTalk(pid, id) {
  const m = await need();
  await m.deleteDoc(m.doc(m.db, 'gallery', pid, 'comments', id));
}
/** the last 200 comments, newest first */
export async function subscribeTalk(pid, onList, onError) {
  const m = await need();
  const q = m.query(talkOf(m, pid), m.orderBy('at', 'desc'), m.limit(200));
  return m.onSnapshot(q, snap => onList(snap.docs.map(d => {
    const v = d.data({ serverTimestamps: 'estimate' });
    return { ...v, id: d.id, at: toMillis(v.at) };
  })), onError);
}
