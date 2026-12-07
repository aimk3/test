"use client";

import { getApp, getApps, initializeApp } from "firebase/app";
import { browserLocalPersistence, getAuth, onAuthStateChanged, setPersistence, signInAnonymously, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { get, getDatabase, limitToLast, onValue, push, query, ref, remove, runTransaction, serverTimestamp, set } from "firebase/database";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "AIzaSyAGDz0qe_wuJWWCwPw_-8nrIomW7gQqS9k",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "test-57cd0.firebaseapp.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "test-57cd0",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? "test-57cd0.firebasestorage.app",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? "845885438319",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "1:845885438319:web:18c5572c0b39f0442c909a",
  databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL ?? "https://test-57cd0-default-rtdb.firebaseio.com",
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);
export const ADMIN_EMAIL = process.env.NEXT_PUBLIC_FIREBASE_ADMIN_EMAIL ?? "admin@test-57cd0.firebaseapp.com";

export type AnonymousSuggestion = {
  category: string;
  grade?: string;
  classNumber?: string;
  content: string;
};

export type StoredSuggestion = AnonymousSuggestion & {
  id: string;
  status: string;
  createdAt: number;
};

export async function submitAnonymousSuggestion(input: AnonymousSuggestion) {
  if (!auth.currentUser) {
    await setPersistence(auth, browserLocalPersistence);
    await signInAnonymously(auth);
  }

  const reference = await push(ref(db, "suggestions"), {
    category: input.category,
    grade: input.grade ? Number(input.grade) : null,
    classNumber: input.classNumber ? Number(input.classNumber) : null,
    content: input.content.trim(),
    status: "received",
    createdAt: serverTimestamp(),
  });

  return (reference.key ?? "received").slice(-8).toUpperCase();
}

export function watchAdmin(callback: (isAdmin: boolean) => void) {
  return onAuthStateChanged(auth, (user) => callback(user?.email === ADMIN_EMAIL));
}

export async function loginAdmin(password: string) {
  await setPersistence(auth, browserLocalPersistence);
  const credential = await signInWithEmailAndPassword(auth, ADMIN_EMAIL, password);
  if (credential.user.email !== ADMIN_EMAIL) {
    await signOut(auth);
    throw new Error("관리자 계정이 아닙니다.");
  }
}

export async function logoutAdmin() {
  await signOut(auth);
}

export async function loadSuggestions(): Promise<StoredSuggestion[]> {
  if (auth.currentUser?.email !== ADMIN_EMAIL) throw new Error("관리자 로그인이 필요합니다.");
  const snapshot = await get(ref(db, "suggestions"));
  if (!snapshot.exists()) return [];
  const data = snapshot.val() as Record<string, Omit<StoredSuggestion, "id">>;
  return Object.entries(data)
    .map(([id, value]) => ({ id, ...value }))
    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
}

// ───────── 끝말잇기 ─────────
export type ChainWord = { id: string; word: string; nick: string; uid: string; ipMasked: string; createdAt: number };
export type ChainLock = { uid: string; nick: string; until: number } | null;

export async function ensureUser() {
  await auth.authStateReady();
  if (!auth.currentUser) {
    await setPersistence(auth, browserLocalPersistence);
    await signInAnonymously(auth);
  }
  return auth.currentUser!;
}

export function watchWordchain(cb: (data: { lastWord: string | null; lock: ChainLock; words: ChainWord[]; offset: number }) => void) {
  let lastWord: string | null = null, lock: ChainLock = null, words: ChainWord[] = [], offset = 0;
  const emit = () => cb({ lastWord, lock, words, offset });
  const unsubs = [
    onValue(ref(db, "wordchain/state/lastWord"), (s) => { lastWord = s.val(); emit(); }),
    onValue(ref(db, "wordchain/lock"), (s) => { lock = s.val(); emit(); }),
    onValue(query(ref(db, "wordchain/words"), limitToLast(60)), (s) => {
      const val = (s.val() ?? {}) as Record<string, Omit<ChainWord, "id">>;
      words = Object.entries(val).map(([id, w]) => ({ id, ...w })).sort((a, b) => a.createdAt - b.createdAt);
      emit();
    }),
    onValue(ref(db, ".info/serverTimeOffset"), (s) => { offset = s.val() ?? 0; emit(); }),
  ];
  return () => unsubs.forEach((u) => u());
}

/** 20초 입력 차례를 잡습니다. 다른 사람이 입력 중이면 false. */
export async function claimTurn(nick: string, offset: number, turnMs: number) {
  const user = await ensureUser();
  const result = await runTransaction(ref(db, "wordchain/lock"), (current: ChainLock) => {
    const now = Date.now() + offset;
    if (current && current.until > now && current.uid !== user.uid) return; // 다른 사람이 입력 중
    return { uid: user.uid, nick, until: now + turnMs };
  }, { applyLocally: false });
  return result.committed && (result.snapshot.val() as ChainLock)?.uid === user.uid;
}

export async function releaseTurn() {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const snap = await get(ref(db, "wordchain/lock"));
  if ((snap.val() as ChainLock)?.uid === uid) await remove(ref(db, "wordchain/lock")).catch(() => {});
}

export async function submitWord(nick: string, word: string) {
  const user = await ensureUser();
  const token = await user.getIdToken();
  const res = await fetch("/api/wordchain", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, nick, word }) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "저장하지 못했습니다.");
}

export function currentUid() { return auth.currentUser?.uid ?? null; }

/** 관리자 전용: 단어의 전체 IP 기록 */
export async function loadWordLog(id: string) {
  const snap = await get(ref(db, `wordchainLogs/${id}`));
  return snap.val() as { ip: string; userAgent: string; createdAt: number } | null;
}

/** 관리자 전용: 새 게임 시작 (기록 로그는 보존) */
export async function resetWordchain() {
  await set(ref(db, "wordchain"), null);
}
