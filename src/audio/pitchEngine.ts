import { ROOT_NOTES, SOLRESOL_SYLLABLES, SYLLABLE_META } from '../data/solresolDictionary';
import { PitchSample, RootNote, SolresolSyllable } from '../types/solresol';

const MAJOR_SCALE_OFFSETS = SOLRESOL_SYLLABLES.map((s) => SYLLABLE_META[s].semitoneOffset);

/**
 * Low-latency YIN fundamental frequency estimator with parabolic interpolation.
 * Designed to execute in ~1-2ms per audio frame for real-time puzzle decoding.
 */
export function detectPitchYIN(
  buffer: Float32Array,
  sampleRate: number,
  noiseGateDb: number
): { hz: number | null; rmsDb: number; confidence: number } {
  const size = buffer.length;
  let sumSq = 0;
  for (let i = 0; i < size; i++) {
    const v = buffer[i];
    sumSq += v * v;
  }
  const rms = Math.sqrt(sumSq / size);
  const rmsDb = rms > 1e-9 ? 20 * Math.log10(rms) : -100;

  if (rmsDb < noiseGateDb) {
    return { hz: null, rmsDb, confidence: 0 };
  }

  const halfSize = Math.floor(size / 2);
  const yinBuffer = new Float32Array(halfSize);

  // Min frequency ~65 Hz (C2), Max frequency ~1600 Hz (G6)
  const minTau = Math.max(2, Math.floor(sampleRate / 1600));
  const maxTau = Math.min(halfSize - 1, Math.floor(sampleRate / 65));

  // Step 1 & 2: Difference function + Cumulative Mean Normalized Difference Function
  yinBuffer[0] = 1;
  let runningSum = 0;
  for (let tau = 1; tau <= maxTau; tau++) {
    let diff = 0;
    for (let i = 0; i < halfSize; i++) {
      const delta = buffer[i] - buffer[i + tau];
      diff += delta * delta;
    }
    runningSum += diff;
    yinBuffer[tau] = runningSum > 0 ? (diff * tau) / runningSum : 1;
  }

  // Step 3: Absolute threshold (0.16 handles pure synth tones and acoustic instruments)
  const threshold = 0.16;
  let tauEstimate = -1;
  for (let tau = minTau; tau < maxTau; tau++) {
    if (yinBuffer[tau] < threshold) {
      while (tau + 1 < maxTau && yinBuffer[tau + 1] < yinBuffer[tau]) {
        tau++;
      }
      tauEstimate = tau;
      break;
    }
  }

  // Fallback to global minimum if no dip strictly crossed threshold
  if (tauEstimate === -1) {
    let bestTau = minTau;
    let bestVal = yinBuffer[minTau];
    for (let tau = minTau + 1; tau < maxTau; tau++) {
      if (yinBuffer[tau] < bestVal) {
        bestVal = yinBuffer[tau];
        bestTau = tau;
      }
    }
    if (bestVal > 0.35) {
      return { hz: null, rmsDb, confidence: Math.max(0, 1 - bestVal) };
    }
    tauEstimate = bestTau;
  }

  // Step 4: Parabolic interpolation for sub-sample precision
  let betterTau = tauEstimate;
  if (tauEstimate > 1 && tauEstimate < maxTau - 1) {
    const s0 = yinBuffer[tauEstimate - 1];
    const s1 = yinBuffer[tauEstimate];
    const s2 = yinBuffer[tauEstimate + 1];
    const denom = 2 * (2 * s1 - s2 - s0);
    if (Math.abs(denom) > 1e-9) {
      betterTau = tauEstimate + (s2 - s0) / denom;
    }
  }

  const hz = sampleRate / betterTau;
  const confidence = Math.max(0, Math.min(1, 1 - yinBuffer[tauEstimate]));
  if (hz < 60 || hz > 2000 || !Number.isFinite(hz)) {
    return { hz: null, rmsDb, confidence: 0 };
  }

  return { hz, rmsDb, confidence };
}

export function mapFrequencyToSolresol(
  hz: number,
  rootNote: RootNote,
  a4Freq: number
): {
  noteName: string;
  midi: number;
  cents: number;
  syllable: SolresolSyllable;
} {
  const midiFloat = 69 + 12 * Math.log2(hz / a4Freq);
  const midi = Math.round(midiFloat);
  const cents = Math.round((midiFloat - midi) * 100);
  const noteClass = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  const noteName = `${ROOT_NOTES[noteClass]}${octave}`;

  // Relative semitone from selected Do root (Movable Do)
  const rootClass = ROOT_NOTES.indexOf(rootNote);
  const relSemitone = ((noteClass - rootClass) % 12 + 12) % 12;

  // Map exact diatonic degree, or snap accidentals to nearest diatonic degree
  let bestSyllableIndex = 0;
  let minDistance = 99;
  for (let i = 0; i < MAJOR_SCALE_OFFSETS.length; i++) {
    const offset = MAJOR_SCALE_OFFSETS[i];
    const rawDiff = Math.abs(relSemitone - offset);
    const circularDiff = Math.min(rawDiff, 12 - rawDiff);
    if (circularDiff < minDistance) {
      minDistance = circularDiff;
      bestSyllableIndex = i;
    }
  }

  return {
    noteName,
    midi,
    cents,
    syllable: SOLRESOL_SYLLABLES[bestSyllableIndex],
  };
}

export function analyzeAudioFrame(
  buffer: Float32Array,
  sampleRate: number,
  rootNote: RootNote,
  a4Freq: number,
  noiseGateDb: number,
  timestamp: number
): PitchSample {
  const { hz, rmsDb, confidence } = detectPitchYIN(buffer, sampleRate, noiseGateDb);
  if (hz === null || confidence < 0.55) {
    return {
      timestamp,
      hz: null,
      rmsDb,
      noteName: null,
      midi: null,
      cents: 0,
      syllable: null,
      confidence,
    };
  }

  const mapped = mapFrequencyToSolresol(hz, rootNote, a4Freq);
  return {
    timestamp,
    hz,
    rmsDb,
    noteName: mapped.noteName,
    midi: mapped.midi,
    cents: mapped.cents,
    syllable: mapped.syllable,
    confidence,
  };
}
