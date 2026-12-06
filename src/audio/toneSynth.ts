import { syllableToFrequency } from '../data/solresolDictionary';
import { NoteEvent, RootNote, SolresolSyllable } from '../types/solresol';

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext {
  if (!sharedCtx) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    sharedCtx = new AudioCtx({ latencyHint: 'interactive' });
  }
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume();
  }
  return sharedCtx;
}

export function playToneHz(hz: number, durationSec = 0.28, delaySec = 0): void {
  const ctx = getAudioContext();
  const start = ctx.currentTime + delaySec;

  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0.0001, start);
  masterGain.gain.exponentialRampToValueAtTime(0.22, start + 0.015);
  masterGain.gain.exponentialRampToValueAtTime(0.12, start + durationSec * 0.45);
  masterGain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

  const osc1 = ctx.createOscillator();
  osc1.type = 'triangle';
  osc1.frequency.setValueAtTime(hz, start);

  const osc2 = ctx.createOscillator();
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(hz * 2, start);

  const harmGain = ctx.createGain();
  harmGain.gain.setValueAtTime(0.18, start);

  osc1.connect(masterGain);
  osc2.connect(harmGain);
  harmGain.connect(masterGain);
  masterGain.connect(ctx.destination);

  osc1.start(start);
  osc2.start(start);
  osc1.stop(start + durationSec + 0.02);
  osc2.stop(start + durationSec + 0.02);
}

export function playSyllableTone(
  syllable: SolresolSyllable,
  rootNote: RootNote,
  a4Freq: number,
  durationSec = 0.26,
  octave = 4
): void {
  const hz = syllableToFrequency(syllable, rootNote, a4Freq, octave);
  playToneHz(hz, durationSec);
}

export function playSyllableSequence(
  wordGroups: SolresolSyllable[][],
  rootNote: RootNote,
  a4Freq: number,
  noteIntervalMs = 240,
  wordGapMs = 380,
  onStep?: (groupIndex: number, syllableIndex: number) => void,
  onComplete?: () => void
): () => void {
  let cancelled = false;
  const timers: number[] = [];
  let cursorMs = 0;

  wordGroups.forEach((group, gIdx) => {
    group.forEach((syl, sIdx) => {
      const triggerAt = cursorMs;
      const t = window.setTimeout(() => {
        if (cancelled) return;
        playSyllableTone(syl, rootNote, a4Freq, Math.max(0.14, (noteIntervalMs * 0.85) / 1000));
        onStep?.(gIdx, sIdx);
      }, triggerAt);
      timers.push(t);
      cursorMs += noteIntervalMs;
    });
    cursorMs += wordGapMs;
  });

  const endTimer = window.setTimeout(() => {
    if (!cancelled) onComplete?.();
  }, cursorMs + 40);
  timers.push(endTimer);

  return () => {
    cancelled = true;
    timers.forEach((id) => window.clearTimeout(id));
  };
}

export function playRecordedEvents(
  events: NoteEvent[],
  speedMultiplier = 1,
  onEventActive?: (eventId: string | null) => void,
  onComplete?: () => void
): () => void {
  if (events.length === 0) {
    onComplete?.();
    return () => {};
  }
  let cancelled = false;
  const timers: number[] = [];
  const baseStart = events[0].startMs;

  events.forEach((ev) => {
    const relStart = (ev.startMs - baseStart) / speedMultiplier;
    const durSec = Math.max(0.09, Math.min(1.2, ev.durationMs / 1000 / speedMultiplier));
    const t = window.setTimeout(() => {
      if (cancelled) return;
      playToneHz(ev.hz, durSec);
      onEventActive?.(ev.id);
    }, relStart);
    timers.push(t);
  });

  const last = events[events.length - 1];
  const totalMs = (last.startMs - baseStart + last.durationMs) / speedMultiplier;
  const endTimer = window.setTimeout(() => {
    if (!cancelled) {
      onEventActive?.(null);
      onComplete?.();
    }
  }, totalMs + 60);
  timers.push(endTimer);

  return () => {
    cancelled = true;
    timers.forEach((id) => window.clearTimeout(id));
  };
}
