import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Mic, Play, Plus, Save, Square, Trash2 } from 'lucide-react';
import { analyzeAudioFrame } from '../audio/pitchEngine';
import { playRecordedEvents, playToneHz } from '../audio/toneSynth';
import {
  decodePhrase,
  segmentNoteEventsIntoWords,
  serializePatternEvents,
  SOLRESOL_SYLLABLES,
  syllableToFrequency,
  syllablesToDisplay,
  SYLLABLE_META,
} from '../data/solresolDictionary';
import { CalibrationConfig, NoteEvent, SolresolSyllable } from '../types/solresol';

interface PatternRecorderLabProps {
  config: CalibrationConfig;
  onUpdateConfig: (partial: Partial<CalibrationConfig>) => void;
  events: NoteEvent[];
  onEventsChange: (events: NoteEvent[]) => void;
  onSendPhraseToListener: (phrase: string) => void;
  onSaveSession: (payload: {
    title: string;
    puzzleContext: string;
    syllableSequence: string;
    englishTranslation: string;
    notes: string;
    patternEvents: string[];
  }) => Promise<void>;
}

export const PatternRecorderLab: React.FC<PatternRecorderLabProps> = ({
  config,
  onUpdateConfig,
  events,
  onEventsChange,
  onSendPhraseToListener,
  onSaveSession,
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [recordMs, setRecordMs] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [playbackSpeed, setPlaybackSpeed] = useState<0.5 | 0.75 | 1>(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeEventId, setActiveEventId] = useState<string | null>(null);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [saveTitle, setSaveTitle] = useState('');
  const [saveContext, setSaveContext] = useState('');
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const recordingFlagRef = useRef(false);
  const eventsRef = useRef<NoteEvent[]>(events);
  eventsRef.current = events;
  const configRef = useRef(config);
  configRef.current = config;
  const stopPlayRef = useRef<(() => void) | null>(null);

  const stopRecording = () => {
    recordingFlagRef.current = false;
    setIsRecording(false);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    if (audioCtxRef.current) void audioCtxRef.current.close();
    streamRef.current = null;
    audioCtxRef.current = null;
    analyserRef.current = null;
  };

  useEffect(() => {
    return () => {
      stopRecording();
      stopPlayRef.current?.();
    };
  }, []);

  const startRecording = async () => {
    setMicError(null);
    try {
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
      if (ctx.state === 'suspended') await ctx.resume();

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0;
      source.connect(analyser);

      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      streamRef.current = stream;
      recordingFlagRef.current = true;
      setIsRecording(true);
      onEventsChange([]);
      setSelectedEventId(null);

      const startAt = performance.now();
      const buf = new Float32Array(analyser.fftSize);
      let currentCandidate: {
        syllable: SolresolSyllable;
        noteName: string;
        hz: number;
        firstSeen: number;
        lastSeen: number;
        eventId: string | null;
      } | null = null;

      const loop = () => {
        if (!recordingFlagRef.current || !analyserRef.current || !audioCtxRef.current) return;
        analyserRef.current.getFloatTimeDomainData(buf);
        const now = performance.now();
        setRecordMs(Math.round(now - startAt));

        const cfg = configRef.current;
        const sample = analyzeAudioFrame(
          buf,
          audioCtxRef.current.sampleRate,
          cfg.rootNote,
          cfg.a4Freq,
          cfg.noiseGateDb,
          now
        );

        if (sample.syllable && sample.hz && sample.noteName) {
          if (!currentCandidate || currentCandidate.syllable !== sample.syllable) {
            currentCandidate = {
              syllable: sample.syllable,
              noteName: sample.noteName,
              hz: sample.hz,
              firstSeen: now,
              lastSeen: now,
              eventId: null,
            };
          } else {
            currentCandidate.lastSeen = now;
            currentCandidate.hz = currentCandidate.hz * 0.75 + sample.hz * 0.25;
            if (!currentCandidate.eventId && now - currentCandidate.firstSeen >= cfg.minNoteMs) {
              const id = `pat_${Math.round(now)}_${Math.random().toString(36).slice(2, 6)}`;
              currentCandidate.eventId = id;
              const newEvent: NoteEvent = {
                id,
                syllable: currentCandidate.syllable,
                noteName: currentCandidate.noteName,
                hz: currentCandidate.hz,
                startMs: Math.max(0, currentCandidate.firstSeen - startAt),
                durationMs: cfg.minNoteMs,
                confidence: sample.confidence,
              };
              onEventsChange([...eventsRef.current, newEvent]);
            } else if (currentCandidate.eventId) {
              const dur = Math.max(cfg.minNoteMs, now - currentCandidate.firstSeen);
              const prev = eventsRef.current;
              const idx = prev.findIndex((x) => x.id === currentCandidate?.eventId);
              if (idx >= 0) {
                const next = [...prev];
                next[idx] = { ...next[idx], durationMs: dur };
                onEventsChange(next);
              }
            }
          }
        } else if (currentCandidate && now - currentCandidate.lastSeen > 45) {
          currentCandidate = null;
        }

        rafRef.current = requestAnimationFrame(loop);
      };

      rafRef.current = requestAnimationFrame(loop);
    } catch (err) {
      setMicError(
        err instanceof Error ? err.message : 'Microphone permission is required to record patterns.'
      );
      stopRecording();
    }
  };

  const wordGroups = useMemo(
    () => segmentNoteEventsIntoWords(events, config.wordPauseMs),
    [events, config.wordPauseMs]
  );

  const decoded = useMemo(() => decodePhrase(wordGroups), [wordGroups]);

  const phraseString = useMemo(
    () => wordGroups.map((g) => g.map((s) => s.toLowerCase()).join('-')).join(' '),
    [wordGroups]
  );

  const totalDurationMs = useMemo(() => {
    if (events.length === 0) return 2000;
    const last = events[events.length - 1];
    return Math.max(1500, last.startMs + last.durationMs + 250);
  }, [events]);

  // Compute silence gaps that exceed wordPauseMs to draw word boundary dividers
  const wordBreakPositionsMs = useMemo(() => {
    const breaks: number[] = [];
    const sorted = [...events].sort((a, b) => a.startMs - b.startMs);
    for (let i = 1; i < sorted.length; i++) {
      const prevEnd = sorted[i - 1].startMs + sorted[i - 1].durationMs;
      const currStart = sorted[i].startMs;
      if (currStart - prevEnd >= config.wordPauseMs) {
        breaks.push(prevEnd + (currStart - prevEnd) / 2);
      }
    }
    return breaks;
  }, [events, config.wordPauseMs]);

  const handlePlayPattern = () => {
    if (isPlaying) {
      stopPlayRef.current?.();
      setIsPlaying(false);
      setActiveEventId(null);
      return;
    }
    if (events.length === 0) return;
    setIsPlaying(true);
    stopPlayRef.current = playRecordedEvents(
      events,
      playbackSpeed,
      (id) => setActiveEventId(id),
      () => {
        setIsPlaying(false);
        setActiveEventId(null);
      }
    );
  };

  const handleLoadSamplePattern = () => {
    // Fast arpeggiated complex puzzle pattern: "mifado" (gap) "solfamisol" (gap) "sidosol"
    const sample: Array<[SolresolSyllable, number, number]> = [
      ['Mi', 0, 140],
      ['Fa', 170, 140],
      ['Do', 340, 160],
      // 460ms gap
      ['Sol', 960, 120],
      ['Fa', 1110, 120],
      ['Mi', 1260, 120],
      ['Sol', 1410, 160],
      // 480ms gap
      ['Si', 2050, 130],
      ['Do', 2210, 130],
      ['Sol', 2370, 220],
    ];
    const generated: NoteEvent[] = sample.map(([syl, startMs, durationMs], idx) => ({
      id: `demo_${idx}`,
      syllable: syl,
      noteName: `${syl}`,
      hz: syllableToFrequency(syl, config.rootNote, config.a4Freq, 4),
      startMs,
      durationMs,
      confidence: 0.99,
    }));
    onEventsChange(generated);
    setSelectedEventId(null);
  };

  const handleAddManualNote = (syl: SolresolSyllable) => {
    const hz = syllableToFrequency(syl, config.rootNote, config.a4Freq, 4);
    playToneHz(hz, 0.2);
    const last = events[events.length - 1];
    const startMs = last ? last.startMs + last.durationMs + 80 : 0;
    const nextEv: NoteEvent = {
      id: `man_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      syllable: syl,
      noteName: syl,
      hz,
      startMs,
      durationMs: 180,
      confidence: 1,
    };
    onEventsChange([...events, nextEv]);
  };

  const selectedEvent = events.find((e) => e.id === selectedEventId) ?? null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (events.length === 0) return;
    await onSaveSession({
      title: saveTitle.trim() || `Melodic Pattern (${events.length} notes)`,
      puzzleContext: saveContext.trim() || 'Pattern Lab Capture',
      syllableSequence: phraseString,
      englishTranslation: decoded.englishSummary,
      notes: `Recorded ${events.length} notes at ${config.wordPauseMs}ms word pause threshold.`,
      patternEvents: serializePatternEvents(events),
    });
    setSaveTitle('');
    setSaveContext('');
    setSaveNotice('Melodic pattern saved to your vault.');
    window.setTimeout(() => setSaveNotice(null), 3000);
  };

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-[#0F1420] border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-white tracking-tight">
              Melodic Pattern Recorder &amp; Decoder
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Capture rapid sequences, adjust word pause timing, and inspect individual notes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => (isRecording ? stopRecording() : void startRecording())}
              className={`inline-flex items-center gap-2 min-h-[44px] px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                isRecording
                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
              }`}
            >
              {isRecording ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  <span className="font-mono tabular-nums">
                    Stop ({(recordMs / 1000).toFixed(1)}s)
                  </span>
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4" aria-hidden="true" />
                  Record Pattern
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleLoadSamplePattern}
              className="min-h-[44px] px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              Load Sample Pattern
            </button>
          </div>
        </div>

        {micError && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
            {micError}
          </div>
        )}

        {/* Playback & Segmentation Controls */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D16] p-3.5">
          <div className="md:col-span-5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePlayPattern}
              disabled={events.length === 0}
              className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-1.5 text-xs font-medium rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              {isPlaying ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  Stop
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  Replay Pattern
                </>
              )}
            </button>

            <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-white dark:bg-slate-900">
              {([0.5, 0.75, 1] as const).map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => setPlaybackSpeed(spd)}
                  className={`px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-md transition-colors ${
                    playbackSpeed === spd
                      ? 'bg-slate-900 dark:bg-cyan-500 text-white dark:text-slate-950 font-semibold'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-7 flex flex-col sm:flex-row sm:items-center gap-3">
            <label className="flex-1 flex items-center gap-3">
              <span className="text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0 tabular-nums">
                Word Pause: <strong className="font-mono">{config.wordPauseMs} ms</strong>
              </span>
              <input
                type="range"
                min={100}
                max={1500}
                step={20}
                value={config.wordPauseMs}
                onChange={(e) => onUpdateConfig({ wordPauseMs: Number(e.target.value) })}
                className="flex-1 accent-cyan-500"
              />
            </label>
          </div>
        </div>

        {/* Melodic Piano-Roll Contour Timeline */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D16] p-3 overflow-x-auto">
          {events.length === 0 ? (
            <div className="h-52 flex flex-col items-center justify-center text-center px-4">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                No melodic events recorded yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Press Record Pattern to capture microphone audio, load a sample pattern, or append notes below.
              </p>
            </div>
          ) : (
            <div className="min-w-[600px]">
              <div className="grid grid-cols-12 gap-2">
                {/* Y-axis Solresol Syllable Lanes */}
                <div className="col-span-1 flex flex-col justify-between py-2 text-right pr-2">
                  {[...SOLRESOL_SYLLABLES].reverse().map((syl) => (
                    <div
                      key={syl}
                      className={`text-xs font-mono font-semibold h-6 flex items-center justify-end ${SYLLABLE_META[syl].textClass}`}
                    >
                      {syl}
                    </div>
                  ))}
                </div>

                {/* Piano-Roll Canvas Area */}
                <div className="col-span-11 relative h-52 border-l border-b border-slate-200 dark:border-slate-800">
                  {/* Horizontal Lane Guides */}
                  {[...SOLRESOL_SYLLABLES].reverse().map((syl, rowIdx) => (
                    <div
                      key={syl}
                      className="absolute left-0 right-0 border-t border-slate-200/70 dark:border-slate-800/70"
                      style={{ top: `${(rowIdx / 7) * 100}%`, height: `${100 / 7}%` }}
                    />
                  ))}

                  {/* Automatic Word Pause Dividers */}
                  {wordBreakPositionsMs.map((ms, idx) => (
                    <div
                      key={`brk-${idx}`}
                      className="absolute top-0 bottom-0 border-l-2 border-dashed border-amber-500/60 pointer-events-none"
                      style={{ left: `${(ms / totalDurationMs) * 100}%` }}
                      title="Word boundary pause"
                    />
                  ))}

                  {/* Note Blocks */}
                  {events.map((ev) => {
                    const rowFromBottom = SYLLABLE_META[ev.syllable].solfegeIndex;
                    const topPct = ((6 - rowFromBottom) / 7) * 100 + 2;
                    const leftPct = (ev.startMs / totalDurationMs) * 100;
                    const widthPct = Math.max(2.4, (ev.durationMs / totalDurationMs) * 100);
                    const meta = SYLLABLE_META[ev.syllable];
                    const isActive = activeEventId === ev.id;
                    const isSelected = selectedEventId === ev.id;

                    return (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => {
                          setSelectedEventId(ev.id);
                          playToneHz(ev.hz, 0.22);
                        }}
                        style={{
                          top: `${topPct}%`,
                          left: `${leftPct}%`,
                          width: `${widthPct}%`,
                          height: '10%',
                          backgroundColor: meta.colorHex,
                        }}
                        className={`absolute rounded text-[10px] font-mono font-bold text-white flex items-center justify-center px-1 transition-transform ${
                          isActive ? 'scale-110 ring-2 ring-white z-20' : 'opacity-90 hover:opacity-100'
                        } ${isSelected ? 'ring-2 ring-cyan-300 z-10' : ''}`}
                        title={`${ev.syllable} (${ev.hz.toFixed(1)} Hz · ${Math.round(ev.durationMs)} ms)`}
                      >
                        <span className="truncate">{ev.syllable}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400 mt-1.5 pl-12">
                <span>0.0s</span>
                <span>{(totalDurationMs / 2000).toFixed(1)}s</span>
                <span>{(totalDurationMs / 1000).toFixed(1)}s</span>
              </div>
            </div>
          )}
        </div>

        {/* Selected Note Inspector & Quick Append Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-500 dark:text-slate-400 mr-1">Append note:</span>
            {SOLRESOL_SYLLABLES.map((syl) => (
              <button
                key={syl}
                type="button"
                onClick={() => handleAddManualNote(syl)}
                className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-cyan-500 transition-colors"
              >
                <Plus className="w-3 h-3" aria-hidden="true" />
                {syl}
              </button>
            ))}
          </div>

          {selectedEvent && (
            <div className="flex items-center gap-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs">
              <span className="font-mono font-semibold text-slate-900 dark:text-white">
                {selectedEvent.syllable} · {selectedEvent.hz.toFixed(1)} Hz ·{' '}
                {Math.round(selectedEvent.durationMs)} ms
              </span>
              <button
                type="button"
                onClick={() => {
                  onEventsChange(events.filter((e) => e.id !== selectedEvent.id));
                  setSelectedEventId(null);
                }}
                className="inline-flex items-center gap-1 text-rose-500 hover:text-rose-400 font-medium"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Remove Glitch
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Live Re-Segmented Translation & Save Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white dark:bg-[#0F1420] border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Segmented Phrase Output
            </h2>
            {phraseString && (
              <button
                type="button"
                onClick={() => onSendPhraseToListener(phraseString)}
                className="text-xs font-medium text-cyan-600 dark:text-cyan-400 hover:underline"
              >
                Open in Live Listener
              </button>
            )}
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D16] p-4 space-y-2">
            <div className="font-mono text-sm text-cyan-600 dark:text-cyan-400 break-words">
              {phraseString || '—'}
            </div>
            <div className="text-base font-semibold text-slate-900 dark:text-white">
              {decoded.tokens.length > 0 ? decoded.englishSummary : 'Record or load notes to decode.'}
            </div>
          </div>

          {decoded.tokens.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {decoded.tokens.map((tok, i) => (
                <div
                  key={`${tok.canonical}-${i}`}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 bg-slate-50 dark:bg-slate-900/60"
                >
                  <div className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                    {syllablesToDisplay(tok.syllables)}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {tok.exactMatch
                      ? tok.exactMatch.meaning
                      : tok.suggestions[0]
                        ? `~${tok.suggestions[0].entry.meaning}`
                        : 'Unlisted'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 bg-white dark:bg-[#0F1420] border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-6">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-3">
            Save Pattern to Cloud Vault
          </h2>
          <form onSubmit={(e) => void handleSave(e)} className="space-y-3">
            <input
              type="text"
              required
              maxLength={120}
              value={saveTitle}
              onChange={(e) => setSaveTitle(e.target.value)}
              placeholder="Pattern title (e.g. Boss Gate Arpeggio)"
              className="w-full min-h-[42px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white"
            />
            <input
              type="text"
              maxLength={120}
              value={saveContext}
              onChange={(e) => setSaveContext(e.target.value)}
              placeholder="Game or puzzle area (optional)"
              className="w-full min-h-[42px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              disabled={events.length === 0}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] rounded-lg bg-slate-900 dark:bg-cyan-500 text-white dark:text-slate-950 text-sm font-medium hover:opacity-90 disabled:opacity-40 transition-opacity"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              Save Recorded Pattern
            </button>
            {saveNotice && (
              <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                {saveNotice}
              </p>
            )}
          </form>
        </section>
      </div>
    </div>
  );
};
