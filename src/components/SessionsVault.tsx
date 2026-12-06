import React, { useMemo, useState } from 'react';
import { CheckCircle2, Circle, CloudUpload, Play, Search, Trash2 } from 'lucide-react';
import { playRecordedEvents, playSyllableSequence } from '../audio/toneSynth';
import { deserializePatternEvents, parsePhraseToWordGroups } from '../data/solresolDictionary';
import { CalibrationConfig, PuzzleSessionRecord } from '../types/solresol';

interface SessionsVaultProps {
  sessions: PuzzleSessionRecord[];
  config: CalibrationConfig;
  isSignedIn: boolean;
  localUnsyncedCount: number;
  onSyncLocalToCloud: () => Promise<void>;
  onToggleSolved: (session: PuzzleSessionRecord) => Promise<void>;
  onDeleteSession: (sessionId: string) => Promise<void>;
  onLoadIntoLab: (session: PuzzleSessionRecord) => void;
  onLoadIntoListener: (session: PuzzleSessionRecord) => void;
}

export const SessionsVault: React.FC<SessionsVaultProps> = ({
  sessions,
  config,
  isSignedIn,
  localUnsyncedCount,
  onSyncLocalToCloud,
  onToggleSolved,
  onDeleteSession,
  onLoadIntoLab,
  onLoadIntoListener,
}) => {
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'solved'>('all');
  const [search, setSearch] = useState('');
  const [syncingLocal, setSyncingLocal] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sessions.filter((s) => {
      if (filterStatus === 'active' && s.isSolved) return false;
      if (filterStatus === 'solved' && !s.isSolved) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.puzzleContext.toLowerCase().includes(q) ||
        s.syllableSequence.toLowerCase().includes(q) ||
        s.englishTranslation.toLowerCase().includes(q)
      );
    });
  }, [sessions, filterStatus, search]);

  const handlePlaySession = (session: PuzzleSessionRecord) => {
    const events = deserializePatternEvents(session.patternEvents);
    if (events.length > 0) {
      playRecordedEvents(events, 1);
    } else {
      const groups = parsePhraseToWordGroups(session.syllableSequence);
      playSyllableSequence(groups, session.rootNote || config.rootNote, config.a4Freq, 220, 340);
    }
  };

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-[#0F1420] border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-white">
              Puzzle Sessions Vault
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              {isSignedIn
                ? 'Synced across desktop and mobile with offline Firestore caching.'
                : 'Stored offline on this device. Sign in to sync sessions across devices.'}
            </p>
          </div>

          {isSignedIn && localUnsyncedCount > 0 && (
            <button
              type="button"
              disabled={syncingLocal}
              onClick={async () => {
                setSyncingLocal(true);
                try {
                  await onSyncLocalToCloud();
                } finally {
                  setSyncingLocal(false);
                }
              }}
              className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 text-xs font-medium rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              <CloudUpload className="w-4 h-4" aria-hidden="true" />
              {syncingLocal
                ? 'Syncing...'
                : `Upload ${localUnsyncedCount} Local Session${localUnsyncedCount > 1 ? 's' : ''}`}
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter saved puzzles by title, location, or decoded phrase..."
              className="w-full min-h-[42px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 pl-10 pr-3 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 p-1 bg-slate-50 dark:bg-slate-900 self-start">
            {(['all', 'active', 'solved'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilterStatus(tab)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md capitalize transition-colors ${
                  filterStatus === tab
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
      </section>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1420] p-10 text-center space-y-2">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
            No saved puzzle sessions found
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Decode a phrase in the Live Listener or Pattern Lab and save it to build your cross-device puzzle log.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((session) => (
            <article
              key={session.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1420] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {session.puzzleContext || 'Field Session'} · Key {session.rootNote} ·{' '}
                      {new Date(session.updatedAtMs).toLocaleDateString()}
                    </div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-white mt-0.5">
                      {session.title}
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => void onToggleSolved(session)}
                    className={`inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors shrink-0 ${
                      session.isSolved
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-cyan-500'
                    }`}
                  >
                    {session.isSolved ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Solved
                      </>
                    ) : (
                      <>
                        <Circle className="w-3.5 h-3.5" aria-hidden="true" />
                        Active
                      </>
                    )}
                  </button>
                </div>

                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D16] p-3 space-y-1">
                  <div className="font-mono text-xs text-cyan-600 dark:text-cyan-400 break-words">
                    {session.syllableSequence || '—'}
                  </div>
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {session.englishTranslation || 'No translation recorded'}
                  </div>
                </div>

                {session.notes && (
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {session.notes}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handlePlaySession(session)}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    Play
                  </button>
                  <button
                    type="button"
                    onClick={() => onLoadIntoListener(session)}
                    className="min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Decode
                  </button>
                  {session.patternEvents.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onLoadIntoLab(session)}
                      className="min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/10"
                    >
                      Pattern Lab
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => void onDeleteSession(session.id)}
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-500 transition-colors"
                  title="Delete session"
                  aria-label="Delete session"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
