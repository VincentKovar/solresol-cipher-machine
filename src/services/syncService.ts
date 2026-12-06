import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase/firebaseClient';
import { ROOT_NOTES } from '../data/solresolDictionary';
import {
  CalibrationConfig,
  DictionaryBookmarkRecord,
  PuzzleSessionRecord,
  RootNote,
} from '../types/solresol';

const LOCAL_SESSIONS_KEY = 'solresol_local_sessions_v1';
const LOCAL_BOOKMARKS_KEY = 'solresol_local_bookmarks_v1';
const LOCAL_CONFIG_KEY = 'solresol_local_config_v1';

export interface LocalSettings extends CalibrationConfig {
  theme: 'dark' | 'light';
}

export const DEFAULT_LOCAL_SETTINGS: LocalSettings = {
  rootNote: 'C',
  a4Freq: 440,
  noiseGateDb: -48,
  minNoteMs: 55,
  wordPauseMs: 420,
  theme: 'dark',
};

function sanitizeId(raw: string, maxLen = 128): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, maxLen);
  return cleaned || `item_${Date.now()}`;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function safeRootNote(note: string): RootNote {
  return ROOT_NOTES.includes(note as RootNote) ? (note as RootNote) : 'C';
}

function toMillis(val: unknown, fallback: number): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return fallback;
}

// ---------- Local Storage Offline Store ----------

export function loadLocalSettings(): LocalSettings {
  try {
    const raw = localStorage.getItem(LOCAL_CONFIG_KEY);
    if (!raw) return DEFAULT_LOCAL_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<LocalSettings>;
    return {
      rootNote: safeRootNote(parsed.rootNote ?? 'C'),
      a4Freq: clamp(Number(parsed.a4Freq ?? 440), 415, 466),
      noiseGateDb: clamp(Number(parsed.noiseGateDb ?? -48), -80, -10),
      minNoteMs: clamp(Number(parsed.minNoteMs ?? 55), 30, 500),
      wordPauseMs: clamp(Number(parsed.wordPauseMs ?? 420), 100, 2500),
      theme: parsed.theme === 'light' ? 'light' : 'dark',
    };
  } catch {
    return DEFAULT_LOCAL_SETTINGS;
  }
}

export function saveLocalSettings(settings: LocalSettings): void {
  try {
    localStorage.setItem(LOCAL_CONFIG_KEY, JSON.stringify(settings));
  } catch {
    // Ignore quota issues in restricted environments
  }
}

export function loadLocalSessions(): PuzzleSessionRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PuzzleSessionRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalSessions(sessions: PuzzleSessionRecord[]): void {
  try {
    localStorage.setItem(LOCAL_SESSIONS_KEY, JSON.stringify(sessions.slice(0, 50)));
  } catch {
    // Ignore storage limit errors
  }
}

export function loadLocalBookmarks(): DictionaryBookmarkRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as DictionaryBookmarkRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalBookmarks(bookmarks: DictionaryBookmarkRecord[]): void {
  try {
    localStorage.setItem(LOCAL_BOOKMARKS_KEY, JSON.stringify(bookmarks.slice(0, 100)));
  } catch {
    // Ignore
  }
}

// ---------- Cloud Firestore Sync Operations ----------

export async function syncUserProfileToCloud(
  uid: string,
  displayName: string,
  settings: LocalSettings
): Promise<void> {
  const path = `users/${uid}`;
  const docRef = doc(db, 'users', uid);
  const cleanName = (displayName || 'Decoder User').trim().slice(0, 80) || 'Decoder User';
  const payloadBase = {
    ownerId: uid,
    displayName: cleanName,
    rootNote: safeRootNote(settings.rootNote),
    a4Freq: clamp(Math.round(settings.a4Freq), 415, 466),
    noiseGateDb: clamp(Math.round(settings.noiseGateDb), -80, -10),
    minNoteMs: clamp(Math.round(settings.minNoteMs), 30, 500),
    wordPauseMs: clamp(Math.round(settings.wordPauseMs), 100, 2500),
    theme: settings.theme === 'light' ? 'light' : 'dark',
  };

  try {
    const existing = await getDoc(docRef);
    if (existing.exists()) {
      await updateDoc(docRef, {
        ...payloadBase,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        ...payloadBase,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadUserProfileFromCloud(uid: string): Promise<LocalSettings | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      rootNote: safeRootNote(String(d.rootNote ?? 'C')),
      a4Freq: clamp(Number(d.a4Freq ?? 440), 415, 466),
      noiseGateDb: clamp(Number(d.noiseGateDb ?? -48), -80, -10),
      minNoteMs: clamp(Number(d.minNoteMs ?? 55), 30, 500),
      wordPauseMs: clamp(Number(d.wordPauseMs ?? 420), 100, 2500),
      theme: d.theme === 'light' ? 'light' : 'dark',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeToCloudSessions(
  uid: string,
  onData: (sessions: PuzzleSessionRecord[]) => void
): () => void {
  const path = `users/${uid}/sessions`;
  const q = query(
    collection(db, 'users', uid, 'sessions'),
    where('ownerId', '==', uid),
    orderBy('updatedAt', 'desc'),
    limit(50)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: PuzzleSessionRecord[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        const now = Date.now();
        return {
          id: String(d.id ?? docSnap.id),
          ownerId: String(d.ownerId ?? uid),
          title: String(d.title ?? 'Untitled Sequence'),
          puzzleContext: String(d.puzzleContext ?? ''),
          isSolved: Boolean(d.isSolved),
          rootNote: safeRootNote(String(d.rootNote ?? 'C')),
          wordPauseMs: clamp(Number(d.wordPauseMs ?? 420), 100, 2500),
          syllableSequence: String(d.syllableSequence ?? ''),
          englishTranslation: String(d.englishTranslation ?? ''),
          notes: String(d.notes ?? ''),
          patternEvents: Array.isArray(d.patternEvents)
            ? d.patternEvents.map((e) => String(e).slice(0, 80)).slice(0, 100)
            : [],
          createdAtMs: toMillis(d.createdAt, now),
          updatedAtMs: toMillis(d.updatedAt, now),
        };
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function saveCloudSession(
  uid: string,
  session: Omit<PuzzleSessionRecord, 'ownerId' | 'createdAtMs' | 'updatedAtMs'>,
  isExisting: boolean
): Promise<void> {
  const cleanId = sanitizeId(session.id, 128);
  const path = `users/${uid}/sessions/${cleanId}`;
  const docRef = doc(db, 'users', uid, 'sessions', cleanId);

  const sanitizedEvents = session.patternEvents
    .slice(0, 100)
    .map((ev) => String(ev).slice(0, 80));

  const sharedFields = {
    title: (session.title.trim() || 'Untitled Puzzle').slice(0, 120),
    puzzleContext: session.puzzleContext.trim().slice(0, 120),
    isSolved: Boolean(session.isSolved),
    rootNote: safeRootNote(session.rootNote),
    wordPauseMs: clamp(Math.round(session.wordPauseMs), 100, 2500),
    syllableSequence: session.syllableSequence.slice(0, 1200),
    englishTranslation: session.englishTranslation.slice(0, 1200),
    notes: session.notes.slice(0, 2000),
    patternEvents: sanitizedEvents,
    updatedAt: serverTimestamp(),
  };

  try {
    if (isExisting) {
      await updateDoc(docRef, sharedFields);
    } else {
      await setDoc(docRef, {
        id: cleanId,
        ownerId: uid,
        ...sharedFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function toggleCloudSessionSolved(
  uid: string,
  sessionId: string,
  isSolved: boolean
): Promise<void> {
  const cleanId = sanitizeId(sessionId, 128);
  const path = `users/${uid}/sessions/${cleanId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'sessions', cleanId), {
      isSolved: Boolean(isSolved),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudSession(uid: string, sessionId: string): Promise<void> {
  const cleanId = sanitizeId(sessionId, 128);
  const path = `users/${uid}/sessions/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'sessions', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToCloudBookmarks(
  uid: string,
  onData: (bookmarks: DictionaryBookmarkRecord[]) => void
): () => void {
  const path = `users/${uid}/bookmarks`;
  const q = query(
    collection(db, 'users', uid, 'bookmarks'),
    where('ownerId', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(100)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: DictionaryBookmarkRecord[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: String(d.id ?? docSnap.id),
          ownerId: String(d.ownerId ?? uid),
          word: String(d.word ?? ''),
          meaning: String(d.meaning ?? ''),
          note: String(d.note ?? ''),
          createdAtMs: toMillis(d.createdAt, Date.now()),
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function addCloudBookmark(
  uid: string,
  word: string,
  meaning: string,
  note = ''
): Promise<void> {
  const cleanId = sanitizeId(`bm_${word.toLowerCase()}`, 64);
  const path = `users/${uid}/bookmarks/${cleanId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'bookmarks', cleanId), {
      id: cleanId,
      ownerId: uid,
      word: word.slice(0, 40),
      meaning: meaning.slice(0, 200),
      note: note.slice(0, 300),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeCloudBookmark(uid: string, bookmarkId: string): Promise<void> {
  const cleanId = sanitizeId(bookmarkId, 64);
  const path = `users/${uid}/bookmarks/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'bookmarks', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
