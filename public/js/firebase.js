// Firebase: anonymous auth + shared leaderboard in Cloud Firestore.
// This module is loaded with a dynamic import() from main.js, so if the CDN or the network
// fails the game keeps working offline.
//
// Data: scores/{uid} = { nickname: string, score: int, updatedAt: serverTimestamp() }
// (validated by firestore.rules)

import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {
  initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, inMemoryPersistence,
  signInAnonymously, connectAuthEmulator,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {
  getFirestore, connectFirestoreEmulator, doc, getDocFromServer, setDoc, collection, query, orderBy, limit,
  getDocsFromServer, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import { firebaseConfig } from './firebase-config.js';

const TIMEOUT_MS = 10000;
const SCORES = 'scores';

let auth = null;
let db = null;
let userPromise = null;

function withTimeout(promise, ms = TIMEOUT_MS) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export function isConfigured() {
  return typeof firebaseConfig.apiKey === 'string' && firebaseConfig.apiKey.length > 0
    && !firebaseConfig.apiKey.startsWith('PASTE');
}

// Local development against the Firebase emulators: http://localhost:<port>/?emulator=1
function wantsEmulator() {
  const local = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  return local && new URLSearchParams(location.search).has('emulator');
}

export function initFirebase() {
  const emulator = wantsEmulator();
  if (!isConfigured() && !emulator) throw new Error('firebase-not-configured');
  const config = isConfigured() ? firebaseConfig : { ...firebaseConfig, apiKey: 'demo-key', appId: 'demo-app' };
  const app = initializeApp(config);
  // initializeAuth (instead of getAuth) skips the popup/redirect helper iframe from
  // apis.google.com: anonymous sign-in never needs it, so mobile players download less.
  auth = initializeAuth(app, {
    persistence: [indexedDBLocalPersistence, browserLocalPersistence, inMemoryPersistence],
  });
  db = getFirestore(app);
  if (emulator) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
  // Sign in anonymously in the background (never blocks play). The uid is persisted,
  // so a returning player keeps the same score document.
  userPromise = (async () => {
    await auth.authStateReady();
    if (auth.currentUser) return auth.currentUser;
    const cred = await signInAnonymously(auth);
    return cred.user;
  })();
  userPromise.catch(() => {}); // errors are reported by the callers
}

export function currentUid() {
  return auth && auth.currentUser ? auth.currentUser.uid : null;
}

async function getUser() {
  if (!userPromise) throw new Error('firebase-not-initialized');
  return withTimeout(userPromise);
}

// Returns { nickname, score } for this player, or null if they have no score yet.
export async function loadMyScore() {
  const user = await getUser();
  // FromServer: when offline, getDoc() would answer from the (empty) local cache.
  const snap = await withTimeout(getDocFromServer(doc(db, SCORES, user.uid)));
  if (!snap.exists()) return null;
  const d = snap.data();
  return { nickname: String(d.nickname ?? ''), score: Number.isInteger(d.score) ? d.score : 0 };
}

// Writes this player's best score (the rules reject a lower score than the stored one).
export async function saveMyScore(nickname, score) {
  const user = await getUser();
  await withTimeout(setDoc(doc(db, SCORES, user.uid), {
    nickname,
    score: Math.floor(score),
    updatedAt: serverTimestamp(),
  }));
}

// Top 10 scores, highest first: [{ uid, nickname, score }]
export async function loadTop10() {
  if (!db) throw new Error('firebase-not-initialized');
  const q = query(collection(db, SCORES), orderBy('score', 'desc'), limit(10));
  // FromServer: when offline, getDocs() would answer from the (empty) local cache and the
  // board would wrongly say "no scores yet". This fails instead, so the UI shows an error.
  const snap = await withTimeout(getDocsFromServer(q));
  return snap.docs.map((d) => {
    const data = d.data();
    return {
      uid: d.id,
      nickname: String(data.nickname ?? ''),
      score: Number.isFinite(data.score) ? Math.floor(data.score) : 0,
    };
  });
}
