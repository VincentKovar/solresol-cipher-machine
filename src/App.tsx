/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { BookOpen, Cloud, FolderKanban, LogIn, LogOut, Mic, Moon, Sun, Waves } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ListenerWorkspace } from './components/ListenerWorkspace';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PatternRecorderLab } from './components/PatternRecorderLab';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SessionsVault } from './components/SessionsVault';
import { VisualDictionary } from './components/VisualDictionary';
import { deserializePatternEvents } from './data/solresolDictionary';
import { auth, googleProvider } from './firebase/firebaseClient';
import {
  addCloudBookmark,
  deleteCloudSession,
  loadLocalBookmarks,
  loadLocalSessions,
  loadLocalSettings,
  loadUserProfileFromCloud,
  LocalSettings,
  removeCloudBookmark,
  saveCloudSession,
  saveLocalBookmarks,
  saveLocalSessions,
  saveLocalSettings,
  subscribeToCloudBookmarks,
  subscribeToCloudSessions,
  syncUserProfileToCloud,
  toggleCloudSessionSolved,
} from './services/syncService';
import {
  CalibrationConfig,
  DictionaryBookmarkRecord,
  DictionaryEntry,
  NoteEvent,
  PuzzleSessionRecord,
} from './types/solresol';

type ActiveTab = 'listener' | 'pattern' | 'dictionary' | 'sessions';

function MainApp() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('listener');
  const [settings, setSettings] = useState<LocalSettings>(() => loadLocalSettings());

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [localSessions, setLocalSessions] = useState<PuzzleSessionRecord[]>(() =>
    loadLocalSessions()
  );
  const [cloudSessions, setCloudSessions] = useState<PuzzleSessionRecord[]>([]);

  const [localBookmarks, setLocalBookmarks] = useState<DictionaryBookmarkRecord[]>(() =>
    loadLocalBookmarks()
  );
  const [cloudBookmarks, setCloudBookmarks] = useState<DictionaryBookmarkRecord[]>([]);

  const [phraseText, setPhraseText] = useState('mifado refado dofado');
  const [recordedEvents, setRecordedEvents] = useState<NoteEvent[]>([]);

  // Apply light/dark theme class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', settings.theme === 'dark' ? '#07090E' : '#F8FAFC');
    }
    saveLocalSettings(settings);
  }, [settings]);

  // Firebase Auth Listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        try {
          const cloudProfile = await loadUserProfileFromCloud(nextUser.uid);
          if (cloudProfile) {
            setSettings(cloudProfile);
          } else {
            await syncUserProfileToCloud(
              nextUser.uid,
              nextUser.displayName || nextUser.email || 'Decoder User',
              settings
            );
          }
        } catch {
          // Offline or profile initialization deferred until online
        }
      }
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Firestore Real-Time Subscriptions (only when authReady && user)
  useEffect(() => {
    if (!authReady || !user) {
      setCloudSessions([]);
      setCloudBookmarks([]);
      return;
    }

    const unsubSessions = subscribeToCloudSessions(user.uid, (list) => {
      setCloudSessions(list);
    });
    const unsubBookmarks = subscribeToCloudBookmarks(user.uid, (items) => {
      setCloudBookmarks(items);
    });

    return () => {
      unsubSessions();
      unsubBookmarks();
    };
  }, [authReady, user]);

  const handleUpdateConfig = useCallback(
    (partial: Partial<CalibrationConfig>) => {
      setSettings((prev) => {
        const next = { ...prev, ...partial };
        if (user) {
          void syncUserProfileToCloud(
            user.uid,
            user.displayName || user.email || 'Decoder User',
            next
          ).catch(() => {});
        }
        return next;
      });
    },
    [user]
  );

  const handleToggleTheme = () => {
    setSettings((prev) => {
      const next: LocalSettings = {
        ...prev,
        theme: prev.theme === 'dark' ? 'light' : 'dark',
      };
      if (user) {
        void syncUserProfileToCloud(
          user.uid,
          user.displayName || user.email || 'Decoder User',
          next
        ).catch(() => {});
      }
      return next;
    });
  };

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    await signOut(auth);
  };

  const activeSessions = user ? cloudSessions : localSessions;
  const activeBookmarks = user ? cloudBookmarks : localBookmarks;

  const localUnsyncedCount = useMemo(() => {
    if (!user) return 0;
    const cloudIds = new Set(cloudSessions.map((s) => s.id));
    return localSessions.filter((s) => !cloudIds.has(s.id)).length;
  }, [user, cloudSessions, localSessions]);

  const handleSaveSession = async (payload: {
    title: string;
    puzzleContext: string;
    syllableSequence: string;
    englishTranslation: string;
    notes: string;
    patternEvents: string[];
  }) => {
    const id = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const now = Date.now();
    const record: PuzzleSessionRecord = {
      id,
      ownerId: user?.uid ?? 'local',
      title: payload.title,
      puzzleContext: payload.puzzleContext,
      isSolved: false,
      rootNote: settings.rootNote,
      wordPauseMs: settings.wordPauseMs,
      syllableSequence: payload.syllableSequence,
      englishTranslation: payload.englishTranslation,
      notes: payload.notes,
      patternEvents: payload.patternEvents,
      createdAtMs: now,
      updatedAtMs: now,
    };

    if (user) {
      await saveCloudSession(user.uid, record, false);
    } else {
      const next = [record, ...localSessions].slice(0, 50);
      setLocalSessions(next);
      saveLocalSessions(next);
    }
  };

  const handleToggleSolved = async (session: PuzzleSessionRecord) => {
    if (user) {
      await toggleCloudSessionSolved(user.uid, session.id, !session.isSolved);
    } else {
      const next = localSessions.map((s) =>
        s.id === session.id ? { ...s, isSolved: !s.isSolved, updatedAtMs: Date.now() } : s
      );
      setLocalSessions(next);
      saveLocalSessions(next);
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    if (user) {
      await deleteCloudSession(user.uid, sessionId);
    } else {
      const next = localSessions.filter((s) => s.id !== sessionId);
      setLocalSessions(next);
      saveLocalSessions(next);
    }
  };

  const handleSyncLocalToCloud = async () => {
    if (!user) return;
    const cloudIds = new Set(cloudSessions.map((s) => s.id));
    const pending = localSessions.filter((s) => !cloudIds.has(s.id));
    for (const s of pending) {
      await saveCloudSession(user.uid, s, false);
    }
    saveLocalSessions([]);
    setLocalSessions([]);
  };

  const handleToggleBookmark = async (entry: DictionaryEntry) => {
    const existing = activeBookmarks.find((b) => b.word.toLowerCase() === entry.word);
    if (user) {
      if (existing) {
        await removeCloudBookmark(user.uid, existing.id);
      } else {
        await addCloudBookmark(user.uid, entry.word, entry.meaning);
      }
    } else {
      let next: DictionaryBookmarkRecord[];
      if (existing) {
        next = localBookmarks.filter((b) => b.id !== existing.id);
      } else {
        next = [
          {
            id: `bm_${entry.word}`,
            ownerId: 'local',
            word: entry.word,
            meaning: entry.meaning,
            note: '',
            createdAtMs: Date.now(),
          },
          ...localBookmarks,
        ];
      }
      setLocalBookmarks(next);
      saveLocalBookmarks(next);
    }
  };

  const calibrationConfig: CalibrationConfig = {
    rootNote: settings.rootNote,
    a4Freq: settings.a4Freq,
    noiseGateDb: settings.noiseGateDb,
    minNoteMs: settings.minNoteMs,
    wordPauseMs: settings.wordPauseMs,
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#07090E] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 h-14 bg-white/90 dark:bg-[#07090E]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('listener')}
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            Solresol
          </button>

          {/* Zone 2: 4 Clean Single-Line Nav Links (Desktop) */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {(
              [
                ['listener', 'Listener'],
                ['pattern', 'Pattern Lab'],
                ['dictionary', 'Dictionary'],
                ['sessions', 'Sessions'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  activeTab === id
                    ? 'border-cyan-500 text-slate-900 dark:text-white'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 Primary Action (Cloud Sync Account) */}
          <div className="shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex items-center gap-2 min-h-[38px] px-3.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                title={`Signed in as ${user.email ?? user.displayName ?? 'User'}`}
              >
                <Cloud className="w-3.5 h-3.5 text-cyan-500" aria-hidden="true" />
                <span className="max-w-[110px] truncate">
                  {user.displayName?.split(' ')[0] ?? 'Synced'}
                </span>
                <LogOut className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="inline-flex items-center gap-2 min-h-[38px] px-4 py-1.5 text-xs font-medium rounded-lg bg-slate-900 dark:bg-cyan-500 text-white dark:text-slate-950 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                Cloud Sync Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-4 pb-24 md:pb-12 space-y-5">
        {/* Workspace Utility Ribbon (Theme, A4 Calibration, PWA Install) */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800/80">
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
            <span>
              Sync: <strong className="font-medium text-slate-700 dark:text-slate-200">{user ? 'Cloud Active' : 'Local Offline'}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <label className="inline-flex items-center gap-1.5">
              <span>Tuning</span>
              <select
                value={settings.a4Freq}
                onChange={(e) => handleUpdateConfig({ a4Freq: Number(e.target.value) })}
                className="bg-transparent font-mono font-medium text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer"
                aria-label="A4 Reference Pitch"
              >
                <option value={432} className="dark:bg-slate-900">432 Hz</option>
                <option value={440} className="dark:bg-slate-900">440 Hz</option>
                <option value={442} className="dark:bg-slate-900">442 Hz</option>
                <option value={444} className="dark:bg-slate-900">444 Hz</option>
              </select>
            </label>
          </div>

          <div className="flex items-center gap-2">
            <PWAInstallButton />

            <button
              type="button"
              onClick={handleToggleTheme}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1420] text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700 transition-colors whitespace-nowrap shrink-0"
              aria-label={`Switch to ${settings.theme === 'dark' ? 'light' : 'dark'} theme`}
            >
              {settings.theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                  Light Mode
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                  Dark Mode
                </>
              )}
            </button>
          </div>
        </div>

        {authError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-300"
          >
            {authError}
          </div>
        )}

        {activeTab === 'listener' && (
          <ListenerWorkspace
            config={calibrationConfig}
            onUpdateConfig={handleUpdateConfig}
            recordedEvents={recordedEvents}
            onRecordedEventsChange={setRecordedEvents}
            phraseText={phraseText}
            onPhraseTextChange={setPhraseText}
            onSaveSession={handleSaveSession}
            onOpenPatternLab={() => setActiveTab('pattern')}
          />
        )}

        {activeTab === 'pattern' && (
          <PatternRecorderLab
            config={calibrationConfig}
            onUpdateConfig={handleUpdateConfig}
            events={recordedEvents}
            onEventsChange={setRecordedEvents}
            onSendPhraseToListener={(phrase) => {
              setPhraseText(phrase);
              setActiveTab('listener');
            }}
            onSaveSession={handleSaveSession}
          />
        )}

        {activeTab === 'dictionary' && (
          <VisualDictionary
            config={calibrationConfig}
            bookmarks={activeBookmarks}
            onToggleBookmark={handleToggleBookmark}
            onInsertWordToDecoder={(word) => {
              setPhraseText((prev) => (prev.trim() ? `${prev.trim()} ${word}` : word));
              setActiveTab('listener');
            }}
          />
        )}

        {activeTab === 'sessions' && (
          <SessionsVault
            sessions={activeSessions}
            config={calibrationConfig}
            isSignedIn={!!user}
            localUnsyncedCount={localUnsyncedCount}
            onSyncLocalToCloud={handleSyncLocalToCloud}
            onToggleSolved={handleToggleSolved}
            onDeleteSession={handleDeleteSession}
            onLoadIntoLab={(session) => {
              const evs = deserializePatternEvents(session.patternEvents);
              setRecordedEvents(evs);
              handleUpdateConfig({
                rootNote: session.rootNote,
                wordPauseMs: session.wordPauseMs,
              });
              setActiveTab('pattern');
            }}
            onLoadIntoListener={(session) => {
              setPhraseText(session.syllableSequence);
              setRecordedEvents(deserializePatternEvents(session.patternEvents));
              handleUpdateConfig({
                rootNote: session.rootNote,
                wordPauseMs: session.wordPauseMs,
              });
              setActiveTab('listener');
            }}
          />
        )}
      </main>

      {/* Mobile Bottom Thumb-Zone Navigation Bar (<= 15% viewport height) */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#07090E]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
      >
        <div className="grid grid-cols-4 h-16 items-center">
          {(
            [
              ['listener', 'Listener', Mic],
              ['pattern', 'Patterns', Waves],
              ['dictionary', 'Dictionary', BookOpen],
              ['sessions', 'Vault', FolderKanban],
            ] as const
          ).map(([id, label, Icon]) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors ${
                  isActive
                    ? 'text-cyan-600 dark:text-cyan-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
                <span className="text-[10px] font-medium tracking-tight">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
