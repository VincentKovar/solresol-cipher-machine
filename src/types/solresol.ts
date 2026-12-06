export type SolresolSyllable = 'Do' | 'Re' | 'Mi' | 'Fa' | 'Sol' | 'La' | 'Si';

export type RootNote =
  | 'C'
  | 'C#'
  | 'D'
  | 'D#'
  | 'E'
  | 'F'
  | 'F#'
  | 'G'
  | 'G#'
  | 'A'
  | 'A#'
  | 'B';

export interface SyllableMeta {
  syllable: SolresolSyllable;
  digit: string;
  semitoneOffset: number;
  solfegeIndex: number; // 0..6
  colorHex: string;
  colorName: string;
  ringClass: string;
  textClass: string;
  bgTintClass: string;
  staffStep: number; // 0 = C4 line/space offset
  glyphDescription: string;
}

export interface PitchSample {
  timestamp: number;
  hz: number | null;
  rmsDb: number;
  noteName: string | null;
  midi: number | null;
  cents: number;
  syllable: SolresolSyllable | null;
  confidence: number;
}

export interface NoteEvent {
  id: string;
  syllable: SolresolSyllable;
  noteName: string;
  hz: number;
  startMs: number;
  durationMs: number;
  confidence: number;
}

export interface CalibrationConfig {
  rootNote: RootNote;
  a4Freq: number;
  noiseGateDb: number;
  minNoteMs: number;
  wordPauseMs: number;
}

export type DictionaryCategory =
  | 'Particles & Grammar'
  | 'Time & Space'
  | 'Nature & Elements'
  | 'Actions & Motion'
  | 'Mind & Communication'
  | 'Puzzle & Signals'
  | 'Numbers & Quantity'
  | 'Qualities & States';

export interface DictionaryEntry {
  word: string; // e.g. "doremi"
  syllables: SolresolSyllable[];
  digits: string; // e.g. "123"
  meaning: string;
  category: DictionaryCategory;
  partOfSpeech: string;
  antonymWord?: string;
  antonymMeaning?: string;
  puzzleTags?: string[];
}

export interface DecodedWordResult {
  index: number;
  syllables: SolresolSyllable[];
  canonical: string;
  digits: string;
  exactMatch: DictionaryEntry | null;
  antonymMatch: DictionaryEntry | null;
  suggestions: Array<{ entry: DictionaryEntry; distance: number }>;
}

export interface PuzzleSessionRecord {
  id: string;
  ownerId: string;
  title: string;
  puzzleContext: string;
  isSolved: boolean;
  rootNote: RootNote;
  wordPauseMs: number;
  syllableSequence: string;
  englishTranslation: string;
  notes: string;
  patternEvents: string[]; // "Do|C4|261.6|0|180"
  createdAtMs: number;
  updatedAtMs: number;
}

export interface DictionaryBookmarkRecord {
  id: string;
  ownerId: string;
  word: string;
  meaning: string;
  note: string;
  createdAtMs: number;
}
