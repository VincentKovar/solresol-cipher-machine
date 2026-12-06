import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Mic,
  MicOff,
  Play,
  RotateCcw,
  Save,
  Space,
  Square,
  Volume2,
  Waves,
} from 'lucide-react';
import { analyzeAudioFrame } from '../audio/pitchEngine';
import { playSyllableSequence, playSyllableTone } from '../audio/toneSynth';
import {
  decodePhrase,
  getScaleNoteNames,
  parsePhraseToWordGroups,
  segmentNoteEventsIntoWords,
  serializePatternEvents,
  SOLRESOL_SYLLABLES,
  syllablesToDisplay,
  SYLLABLE_META,
} from '../data/solresolDictionary';
import { CalibrationConfig, NoteEvent, PitchSample, SolresolSyllable } from '../types/solresol';
import { LiveSpectrumCanvas } from './LiveSpectrumCanvas';
import { SolresolGlyph } from './SolresolGlyph';

interface ListenerWorkspaceProps {
  config: CalibrationConfig;
  onUpdateConfig: (partial: Partial<CalibrationConfig>) => void;
  recordedEvents: NoteEvent[];
  onRecordedEventsChange: (events: NoteEvent[]) => void;
  phraseText: string;
  onPhraseTextChange: (text: string) => void;
  onSaveSession: (payload: {
    title: string;
    puzzleContext: string;
    syllableSequence: string;
    englishTranslation: string;
    notes: string;
    patternEvents: string[];
  }) => Promise<void>;
  onOpenPatternLab: () => void;
}

const PUZZLE_PRESETS: Array<{ label: string; context: string; phrase: string }> = [
  {
    label: 'Gate Cipher: Open North Door',
    context: 'Ancient Gate Puzzle',
    phrase: 'mifado refado dofado',
  },
  {
    label: 'Chime Sequence: Sun Light Answer',
    context: 'Observatory Bell',
    phrase: 'fasoldo fasolmi sidosol',
  },
  {
    label: 'Riddle Clue: Seek Hidden Key',
    context: 'Sanctuary Vault',
    phrase: 'misolre misolfa relado',
  },
  {
    label: 'Harmonic Code: 1 · 3 · 5',
    context: 'Numeric Lock',
    phrase: 'redodo redomi redosol',
  },
];

export const ListenerWorkspace: React.FC<ListenerWorkspaceProps> = ({
  config,
  onUpdateConfig,
  recordedEvents,
  onRecordedEventsChange,
  phraseText,
  onPhraseTextChange,
  onSaveSession,
  onOpenPatternLab,
}) => {
  const [isListening, setIsListening] = useState(false);
  const [isRecordingPattern, setIsRecordingPattern] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [latestSample, setLatestSample] = useState<PitchSample | null>(null);
  const [recordingElapsedMs, setRecordingElapsedMs] = useState(0);
  const [isPlayingPhrase, setIsPlayingPhrase] = useState(false);
  const [activePlaybackPos, setActivePlaybackPos] = useState<{ g: number; s: number } | null>(null);

  // Save session form drawer state
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [sessionTitle, setSessionTitle] = useState('');
  const [sessionContext, setSessionContext] = useState('');
  const [sessionNotes, setSessionNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  // Refs for low-latency audio loop
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const configRef = useRef<CalibrationConfig>(config);
  configRef.current = config;

  const isListeningRef = useRef(false);
  const isRecordingRef = useRef(false);
  isRecordingRef.current = isRecordingPattern;

  const phraseTextRef = useRef(phraseText);
  phraseTextRef.current = phraseText;

  const recordedEventsRef = useRef<NoteEvent[]>(recordedEvents);
  recordedEventsRef.current = recordedEvents;

  // Pitch debouncer state for real-time syllable locking
  const candidateRef = useRef<{
    syllable: SolresolSyllable;
    noteName: string;
    hz: number;
    firstSeenMs: number;
    lastSeenMs: number;
    confidence: number;
    committed: boolean;
    eventId: string | null;
  } | null>(null);

  const lastCommittedEndMsRef = useRef<number>(0);
  const recordStartMsRef = useRef<number>(0);
  const stopPlaybackRef = useRef<(() => void) | null>(null);

  const scaleNotes = useMemo(() => getScaleNoteNames(config.rootNote), [config.rootNote]);
  const wordGroups = useMemo(() => parsePhraseToWordGroups(phraseText), [phraseText]);
  const decoded = useMemo(() => decodePhrase(wordGroups), [wordGroups]);

  const stopMicrophone = useCallback(() => {
    isListeningRef.current = false;
    setIsListening(false);
    setIsRecordingPattern(false);
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    candidateRef.current = null;
    setLatestSample(null);
  }, []);

  useEffect(() => {
    return () => {
      stopMicrophone();
      stopPlaybackRef.current?.();
    };
  }, [stopMicrophone]);

  const appendSyllableToPhrase = useCallback(
    (syllable: SolresolSyllable, gapMs: number) => {
      const current = phraseTextRef.current;
      const sep = current.length === 0 ? '' : gapMs >= configRef.current.wordPauseMs ? ' ' : '-';
      const next = `${current}${sep}${syllable.toLowerCase()}`;
      onPhraseTextChange(next);
    },
    [onPhraseTextChange]
  );

  const startMicrophone = useCallback(
    async (startWithRecording = false) => {
      setMicError(null);
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('Microphone access is not supported in this browser.');
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
        });

        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx({ latencyHint: 'interactive' });
        if (ctx.state === 'suspended') {
          await ctx.resume();
        }

        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 2048; // ~42ms buffer at 48kHz for low latency + bass resolution
        analyser.smoothingTimeConstant = 0;
        source.connect(analyser);

        audioCtxRef.current = ctx;
        analyserRef.current = analyser;
        streamRef.current = stream;
        isListeningRef.current = true;
        setIsListening(true);

        if (startWithRecording) {
          recordStartMsRef.current = performance.now();
          setRecordingElapsedMs(0);
          onRecordedEventsChange([]);
          setIsRecordingPattern(true);
        }

        const buf = new Float32Array(analyser.fftSize);
        let lastHudUpdate = 0;

        const tick = () => {
          if (!isListeningRef.current || !analyserRef.current || !audioCtxRef.current) return;

          analyserRef.current.getFloatTimeDomainData(buf);
          const now = performance.now();
          const cfg = configRef.current;
          const sample = analyzeAudioFrame(
            buf,
            audioCtxRef.current.sampleRate,
            cfg.rootNote,
            cfg.a4Freq,
            cfg.noiseGateDb,
            now
          );

          // Update React HUD at ~30fps to prevent main-thread DOM bottlenecks while pitch runs at 60fps
          if (now - lastHudUpdate >= 32) {
            setLatestSample(sample);
            if (isRecordingRef.current) {
              setRecordingElapsedMs(Math.round(now - recordStartMsRef.current));
            }
            lastHudUpdate = now;
          }

          // Note stability & debouncing state machine
          if (sample.syllable && sample.hz && sample.noteName) {
            const cand = candidateRef.current;
            if (!cand || cand.syllable !== sample.syllable) {
              // Finalize previous committed note duration if recording
              if (cand?.committed && cand.eventId && isRecordingRef.current) {
                const updated = recordedEventsRef.current.map((ev) =>
                  ev.id === cand.eventId
                    ? { ...ev, durationMs: Math.max(40, cand.lastSeenMs - cand.firstSeenMs) }
                    : ev
                );
                onRecordedEventsChange(updated);
              }
              candidateRef.current = {
                syllable: sample.syllable,
                noteName: sample.noteName,
                hz: sample.hz,
                firstSeenMs: now,
                lastSeenMs: now,
                confidence: sample.confidence,
                committed: false,
                eventId: null,
              };
            } else {
              cand.lastSeenMs = now;
              cand.hz = (cand.hz * 0.7) + (sample.hz * 0.3);

              if (!cand.committed && now - cand.firstSeenMs >= cfg.minNoteMs) {
                cand.committed = true;
                const gapMs =
                  lastCommittedEndMsRef.current > 0 ? now - lastCommittedEndMsRef.current : 0;
                appendSyllableToPhrase(cand.syllable, gapMs);

                if (isRecordingRef.current) {
                  const evId = `rec_${Math.round(now)}_${Math.random().toString(36).slice(2, 6)}`;
                  cand.eventId = evId;
                  const newEv: NoteEvent = {
                    id: evId,
                    syllable: cand.syllable,
                    noteName: cand.noteName,
                    hz: cand.hz,
                    startMs: Math.max(0, cand.firstSeenMs - recordStartMsRef.current),
                    durationMs: cfg.minNoteMs,
                    confidence: cand.confidence,
                  };
                  onRecordedEventsChange([...recordedEventsRef.current, newEv]);
                }
              } else if (cand.committed) {
                lastCommittedEndMsRef.current = now;
                if (cand.eventId && isRecordingRef.current) {
                  const durationMs = Math.max(cfg.minNoteMs, now - cand.firstSeenMs);
                  const prevList = recordedEventsRef.current;
                  const lastIdx = prevList.length - 1;
                  if (lastIdx >= 0 && prevList[lastIdx].id === cand.eventId) {
                    const copy = [...prevList];
                    copy[lastIdx] = { ...copy[lastIdx], durationMs };
                    onRecordedEventsChange(copy);
                  }
                }
              }
            }
          } else {
            // Silence or noisy frame: close candidate if gap > 45ms
            const cand = candidateRef.current;
            if (cand && now - cand.lastSeenMs > 45) {
              if (cand.committed) {
                lastCommittedEndMsRef.current = cand.lastSeenMs;
              }
              candidateRef.current = null;
            }
          }

          rafRef.current = requestAnimationFrame(tick);
        };

        rafRef.current = requestAnimationFrame(tick);
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to access microphone. Check browser permissions.';
        setMicError(msg);
        stopMicrophone();
      }
    },
    [appendSyllableToPhrase, onRecordedEventsChange, stopMicrophone]
  );

  // Fix minor helper type reference in closure above by tracking startMs cleanly
  const handleToggleRecord = () => {
    if (!isListening) {
      void startMicrophone(true);
      return;
    }
    if (!isRecordingPattern) {
      recordStartMsRef.current = performance.now();
      setRecordingElapsedMs(0);
      onRecordedEventsChange([]);
      setIsRecordingPattern(true);
    } else {
      setIsRecordingPattern(false);
      // Re-segment recorded events cleanly into phraseText
      if (recordedEvents.length > 0) {
        const words = segmentNoteEventsIntoWords(recordedEvents, config.wordPauseMs);
        onPhraseTextChange(words.map((g) => g.map((s) => s.toLowerCase()).join('-')).join(' '));
      }
    }
  };

  const handlePadTap = useCallback(
    (syllable: SolresolSyllable) => {
      playSyllableTone(syllable, config.rootNote, config.a4Freq, 0.25);
      const now = performance.now();
      const gap = lastCommittedEndMsRef.current > 0 ? now - lastCommittedEndMsRef.current : 0;
      appendSyllableToPhrase(syllable, gap);
      lastCommittedEndMsRef.current = now;

      if (isRecordingPattern) {
        const startMs = Math.max(0, now - recordStartMsRef.current);
        const ev: NoteEvent = {
          id: `tap_${Math.round(now)}`,
          syllable,
          noteName: `${scaleNotes[syllable]}4`,
          hz: 261.63,
          startMs,
          durationMs: 200,
          confidence: 1,
        };
        onRecordedEventsChange([...recordedEvents, ev]);
      }
    },
    [
      appendSyllableToPhrase,
      config.a4Freq,
      config.rootNote,
      isRecordingPattern,
      onRecordedEventsChange,
      recordedEvents,
      scaleNotes,
    ]
  );

  // Desktop keyboard shortcuts (1-7 or A S D F G H J, Space for word break)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      const keyMap: Record<string, SolresolSyllable> = {
        '1': 'Do',
        '2': 'Re',
        '3': 'Mi',
        '4': 'Fa',
        '5': 'Sol',
        '6': 'La',
        '7': 'Si',
        a: 'Do',
        s: 'Re',
        d: 'Mi',
        f: 'Fa',
        g: 'Sol',
        h: 'La',
        j: 'Si',
      };
      const syl = keyMap[e.key.toLowerCase()];
      if (syl) {
        e.preventDefault();
        handlePadTap(syl);
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (phraseTextRef.current && !phraseTextRef.current.endsWith(' ')) {
          onPhraseTextChange(`${phraseTextRef.current} `);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePadTap, onPhraseTextChange]);

  const handlePlayPhrase = () => {
    if (isPlayingPhrase) {
      stopPlaybackRef.current?.();
      setIsPlayingPhrase(false);
      setActivePlaybackPos(null);
      return;
    }
    if (wordGroups.length === 0) return;
    setIsPlayingPhrase(true);
    stopPlaybackRef.current = playSyllableSequence(
      wordGroups,
      config.rootNote,
      config.a4Freq,
      240,
      Math.max(240, config.wordPauseMs),
      (g, s) => setActivePlaybackPos({ g, s }),
      () => {
        setIsPlayingPhrase(false);
        setActivePlaybackPos(null);
      }
    );
  };

  const handleSaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phraseText.trim()) return;
    setIsSaving(true);
    try {
      await onSaveSession({
        title: sessionTitle.trim() || `Puzzle Phrase (${wordGroups.length} words)`,
        puzzleContext: sessionContext.trim(),
        syllableSequence: wordGroups.map((g) => g.map((s) => s.toLowerCase()).join('-')).join(' '),
        englishTranslation: decoded.englishSummary,
        notes: sessionNotes.trim(),
        patternEvents: serializePatternEvents(recordedEvents),
      });
      setShowSaveForm(false);
      setSessionTitle('');
      setSessionContext('');
      setSessionNotes('');
      setSaveNotice('Session saved to your vault.');
      window.setTimeout(() => setSaveNotice(null), 3000);
    } finally {
      setIsSaving(false);
    }
  };

  const flatSyllables = useMemo(() => wordGroups.flat(), [wordGroups]);

  return (
    <div className="space-y-6">
      {/* Main Split Workspace: Left Acoustic Stage + Right Phrase Decoder */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Real-Time Audio Analyzer + Touch Pad */}
        <section className="lg:col-span-7 bg-white dark:bg-[#0F1420] border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-white tracking-tight">
                Real-Time Musical Listener
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                Low-latency pitch tracking · Key of {config.rootNote} · A4 {config.a4Freq} Hz
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => (isListening ? stopMicrophone() : void startMicrophone(false))}
                className={`inline-flex items-center gap-2 min-h-[44px] px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  isListening
                    ? 'bg-rose-600 hover:bg-rose-500 text-white'
                    : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
                }`}
              >
                {isListening ? (
                  <>
                    <MicOff className="w-4 h-4" aria-hidden="true" />
                    Stop Mic
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4" aria-hidden="true" />
                    Listen Live
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleToggleRecord}
                className={`inline-flex items-center gap-2 min-h-[44px] px-4 py-2 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  isRecordingPattern
                    ? 'border-amber-500 bg-amber-500/15 text-amber-600 dark:text-amber-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {isRecordingPattern ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    <span className="font-mono tabular-nums">
                      Stop ({(recordingElapsedMs / 1000).toFixed(1)}s)
                    </span>
                  </>
                ) : (
                  <>
                    <Waves className="w-4 h-4" aria-hidden="true" />
                    Record Pattern
                  </>
                )}
              </button>
            </div>
          </div>

          {micError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300"
            >
              {micError}
            </div>
          )}

          {/* Real-Time Oscilloscope & Pitch Telemetry */}
          <LiveSpectrumCanvas
            analyser={analyserRef.current}
            isListening={isListening}
            latestSample={latestSample}
            noiseGateDb={config.noiseGateDb}
          />

          {/* Tactile 7-Syllable Solresol Touch / Keyboard Pad */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Tap Tone Pad or press keys 1–7 (Space for word break)</span>
              <span className="font-mono tabular-nums">Do = {config.rootNote}</span>
            </div>

            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {SOLRESOL_SYLLABLES.map((syl) => {
                const meta = SYLLABLE_META[syl];
                const isLiveDetected = latestSample?.syllable === syl;
                return (
                  <button
                    key={syl}
                    type="button"
                    onClick={() => handlePadTap(syl)}
                    className={`min-h-[58px] sm:min-h-[68px] flex flex-col items-center justify-center rounded-lg border transition-transform active:scale-95 ${
                      isLiveDetected
                        ? 'border-cyan-400 bg-cyan-500/15 ring-2 ring-cyan-400/40'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full mb-1"
                      style={{ backgroundColor: meta.colorHex }}
                      aria-hidden="true"
                    />
                    <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                      {syl}
                    </span>
                    <span className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {scaleNotes[syl]} · {meta.digit}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Acoustic Calibration Controls */}
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="block space-y-1">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">Root (Do)</span>
              <select
                value={config.rootNote}
                onChange={(e) => onUpdateConfig({ rootNote: e.target.value as CalibrationConfig['rootNote'] })}
                className="w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 text-xs font-mono text-slate-900 dark:text-slate-100"
              >
                {(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const).map(
                  (note) => (
                    <option key={note} value={note}>
                      {note} Major
                    </option>
                  )
                )}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                Noise Gate ({config.noiseGateDb} dB)
              </span>
              <input
                type="range"
                min={-75}
                max={-15}
                step={1}
                value={config.noiseGateDb}
                onChange={(e) => onUpdateConfig({ noiseGateDb: Number(e.target.value) })}
                className="w-full h-10 accent-cyan-500"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                Note Lock ({config.minNoteMs} ms)
              </span>
              <input
                type="range"
                min={30}
                max={220}
                step={5}
                value={config.minNoteMs}
                onChange={(e) => onUpdateConfig({ minNoteMs: Number(e.target.value) })}
                className="w-full h-10 accent-cyan-500"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                Word Pause ({config.wordPauseMs} ms)
              </span>
              <input
                type="range"
                min={150}
                max={1200}
                step={25}
                value={config.wordPauseMs}
                onChange={(e) => onUpdateConfig({ wordPauseMs: Number(e.target.value) })}
                className="w-full h-10 accent-cyan-500"
              />
            </label>
          </div>
        </section>

        {/* Right Column: Live Phrase Translation & Puzzle Scratchpad */}
        <section className="lg:col-span-5 bg-white dark:bg-[#0F1420] border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                Decoded Phrase
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {wordGroups.length} {wordGroups.length === 1 ? 'word' : 'words'} ·{' '}
                {flatSyllables.length} syllables
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePlayPhrase}
                disabled={wordGroups.length === 0}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
              >
                {isPlayingPhrase ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    Stop
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    Play Phrase
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  onPhraseTextChange('');
                  onRecordedEventsChange([]);
                }}
                className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                title="Clear sequence"
                aria-label="Clear sequence"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Direct Editable Syllable / Cipher Input */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Syllables or Cipher Digits (spaces separate words)</span>
              <button
                type="button"
                onClick={() => {
                  if (phraseText && !phraseText.endsWith(' ')) {
                    onPhraseTextChange(`${phraseText} `);
                  }
                }}
                className="inline-flex items-center gap-1 text-cyan-600 dark:text-cyan-400 hover:underline"
              >
                <Space className="w-3.5 h-3.5" aria-hidden="true" />
                Insert Word Break
              </button>
            </div>
            <textarea
              rows={2}
              value={phraseText}
              onChange={(e) => onPhraseTextChange(e.target.value)}
              placeholder="Listen live, tap notes, or type e.g. mifado refado dofado or 341 241 141"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2.5 text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
            />
          </div>

          {/* English Translation Banner */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D16] p-4 space-y-2">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              English Translation
            </div>
            {decoded.tokens.length > 0 ? (
              <p className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white leading-snug">
                {decoded.englishSummary}
              </p>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Play a puzzle melody or select a sample sequence below to translate.
              </p>
            )}
          </div>

          {/* Word-by-Word Linguistic Breakdown + Antonym & Fuzzy Matches */}
          {decoded.tokens.length > 0 && (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {decoded.tokens.map((token, idx) => {
                const isWordPlaying = activePlaybackPos?.g === idx;
                return (
                  <div
                    key={`${token.canonical}-${idx}`}
                    className={`rounded-lg border p-3 transition-colors ${
                      isWordPlaying
                        ? 'border-cyan-500 bg-cyan-500/10'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-semibold text-slate-900 dark:text-white">
                            {syllablesToDisplay(token.syllables)}
                          </span>
                          <span className="text-xs font-mono tabular-nums text-slate-400">
                            {token.digits}
                          </span>
                        </div>
                        {token.exactMatch ? (
                          <p className="text-sm text-cyan-700 dark:text-cyan-300 font-medium mt-0.5">
                            {token.exactMatch.meaning}
                          </p>
                        ) : token.antonymMatch ? (
                          <p className="text-sm text-amber-600 dark:text-amber-300 mt-0.5">
                            Reversal antonym of {token.antonymMatch.word} ({token.antonymMatch.meaning})
                          </p>
                        ) : (
                          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                            Unlisted sequence
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          playSyllableSequence(
                            [token.syllables],
                            config.rootNote,
                            config.a4Freq,
                            220,
                            0
                          )
                        }
                        className="p-2 rounded-lg text-slate-500 hover:text-cyan-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        title={`Play ${token.canonical}`}
                        aria-label={`Play ${token.canonical}`}
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    </div>

                    {token.exactMatch?.antonymWord && (
                      <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                        Reverse antonym: <span className="font-mono">{token.antonymMatch?.word ?? token.exactMatch.antonymWord}</span> ·{' '}
                        {token.exactMatch.antonymMeaning}
                      </div>
                    )}

                    {!token.exactMatch && token.suggestions.length > 0 && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <span>Nearest:</span>
                        {token.suggestions.map((sug) => (
                          <button
                            key={sug.entry.word}
                            type="button"
                            onClick={() => {
                              const nextGroups = [...wordGroups];
                              nextGroups[idx] = sug.entry.syllables;
                              onPhraseTextChange(
                                nextGroups.map((g) => g.map((s) => s.toLowerCase()).join('-')).join(' ')
                              );
                            }}
                            className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 hover:border-cyan-500 text-slate-700 dark:text-slate-200 font-mono transition-colors"
                          >
                            {sug.entry.word} ({sug.entry.meaning.split('/')[0].trim()})
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Visual Notation Preview + Save / Pattern Lab Actions */}
          {flatSyllables.length > 0 && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <SolresolGlyph
                syllables={flatSyllables.slice(0, 12)}
                showStaff={true}
                compact={true}
              />

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowSaveForm((prev) => !prev)}
                  className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-cyan-500 text-white dark:text-slate-950 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
                >
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  Save Puzzle Session
                </button>

                {recordedEvents.length > 0 && (
                  <button
                    type="button"
                    onClick={onOpenPatternLab}
                    className="inline-flex items-center gap-2 min-h-[42px] px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                  >
                    Inspect in Pattern Lab ({recordedEvents.length} notes)
                  </button>
                )}
              </div>
            </div>
          )}

          {saveNotice && (
            <div className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              {saveNotice}
            </div>
          )}

          {showSaveForm && (
            <form
              onSubmit={(e) => void handleSaveSubmit(e)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 p-4 space-y-3"
            >
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                Save Decoded Puzzle Session
              </div>
              <input
                type="text"
                required
                maxLength={120}
                value={sessionTitle}
                onChange={(e) => setSessionTitle(e.target.value)}
                placeholder="Puzzle title (e.g. Cathedral Bell Cipher)"
                className="w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white"
              />
              <input
                type="text"
                maxLength={120}
                value={sessionContext}
                onChange={(e) => setSessionContext(e.target.value)}
                placeholder="Game / location (optional)"
                className="w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white"
              />
              <textarea
                rows={2}
                maxLength={2000}
                value={sessionNotes}
                onChange={(e) => setSessionNotes(e.target.value)}
                placeholder="Clue notes or solution steps..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowSaveForm(false)}
                  className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-1.5 text-xs font-medium rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  {isSaving ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          )}
        </section>
      </div>

      {/* Quick Puzzle Test Sequences */}
      <section className="bg-white dark:bg-[#0F1420] border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Sample Puzzle Sequences
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Load &amp; play a melodic cipher to test decoding
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {PUZZLE_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                onPhraseTextChange(preset.phrase);
                const groups = parsePhraseToWordGroups(preset.phrase);
                playSyllableSequence(groups, config.rootNote, config.a4Freq, 210, 340);
              }}
              className="text-left rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 hover:border-cyan-500/60 p-3 transition-colors"
            >
              <div className="text-xs text-slate-500 dark:text-slate-400">{preset.context}</div>
              <div className="text-sm font-medium text-slate-900 dark:text-white mt-0.5">
                {preset.label}
              </div>
              <div className="text-xs font-mono text-cyan-600 dark:text-cyan-400 mt-1">
                {preset.phrase}
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
