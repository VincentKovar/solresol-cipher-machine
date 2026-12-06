import {
  DecodedWordResult,
  DictionaryCategory,
  DictionaryEntry,
  NoteEvent,
  RootNote,
  SolresolSyllable,
  SyllableMeta,
} from '../types/solresol';

export const SOLRESOL_SYLLABLES: SolresolSyllable[] = [
  'Do',
  'Re',
  'Mi',
  'Fa',
  'Sol',
  'La',
  'Si',
];

export const ROOT_NOTES: RootNote[] = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
];

export const SYLLABLE_META: Record<SolresolSyllable, SyllableMeta> = {
  Do: {
    syllable: 'Do',
    digit: '1',
    semitoneOffset: 0,
    solfegeIndex: 0,
    colorHex: '#EF4444',
    colorName: 'Red',
    ringClass: 'ring-red-500/40',
    textClass: 'text-red-500 dark:text-red-400',
    bgTintClass: 'bg-red-500/12 border-red-500/30',
    staffStep: 0,
    glyphDescription: 'Closed circle',
  },
  Re: {
    syllable: 'Re',
    digit: '2',
    semitoneOffset: 2,
    solfegeIndex: 1,
    colorHex: '#F97316',
    colorName: 'Orange',
    ringClass: 'ring-orange-500/40',
    textClass: 'text-orange-500 dark:text-orange-400',
    bgTintClass: 'bg-orange-500/12 border-orange-500/30',
    staffStep: 1,
    glyphDescription: 'Vertical stroke',
  },
  Mi: {
    syllable: 'Mi',
    digit: '3',
    semitoneOffset: 4,
    solfegeIndex: 2,
    colorHex: '#EAB308',
    colorName: 'Yellow',
    ringClass: 'ring-amber-500/40',
    textClass: 'text-amber-500 dark:text-amber-400',
    bgTintClass: 'bg-amber-500/12 border-amber-500/30',
    staffStep: 2,
    glyphDescription: 'Upper arc',
  },
  Fa: {
    syllable: 'Fa',
    digit: '4',
    semitoneOffset: 5,
    solfegeIndex: 3,
    colorHex: '#10B981',
    colorName: 'Green',
    ringClass: 'ring-emerald-500/40',
    textClass: 'text-emerald-600 dark:text-emerald-400',
    bgTintClass: 'bg-emerald-500/12 border-emerald-500/30',
    staffStep: 3,
    glyphDescription: 'Rising diagonal',
  },
  Sol: {
    syllable: 'Sol',
    digit: '5',
    semitoneOffset: 7,
    solfegeIndex: 4,
    colorHex: '#06B6D4',
    colorName: 'Cyan',
    ringClass: 'ring-cyan-500/40',
    textClass: 'text-cyan-600 dark:text-cyan-400',
    bgTintClass: 'bg-cyan-500/12 border-cyan-500/30',
    staffStep: 4,
    glyphDescription: 'Horizontal bar',
  },
  La: {
    syllable: 'La',
    digit: '6',
    semitoneOffset: 9,
    solfegeIndex: 5,
    colorHex: '#3B82F6',
    colorName: 'Blue',
    ringClass: 'ring-blue-500/40',
    textClass: 'text-blue-600 dark:text-blue-400',
    bgTintClass: 'bg-blue-500/12 border-blue-500/30',
    staffStep: 5,
    glyphDescription: 'Falling diagonal',
  },
  Si: {
    syllable: 'Si',
    digit: '7',
    semitoneOffset: 11,
    solfegeIndex: 6,
    colorHex: '#8B5CF6',
    colorName: 'Violet',
    ringClass: 'ring-violet-500/40',
    textClass: 'text-violet-600 dark:text-violet-400',
    bgTintClass: 'bg-violet-500/12 border-violet-500/30',
    staffStep: 6,
    glyphDescription: 'Lower arc',
  },
};

type RawDictTuple = [string, string, DictionaryCategory, string, string[]?];

const RAW_DICTIONARY: RawDictTuple[] = [
  // 1-Syllable Particles (7)
  ['do', 'No / Not / Negative', 'Particles & Grammar', 'Particle', ['negation', 'gate']],
  ['re', 'And / Also', 'Particles & Grammar', 'Conjunction'],
  ['mi', 'Or / Either', 'Particles & Grammar', 'Conjunction'],
  ['fa', 'At / To / Toward', 'Particles & Grammar', 'Preposition', ['direction']],
  ['sol', 'If / Provided that', 'Particles & Grammar', 'Conjunction', ['logic']],
  ['la', 'The (definite article)', 'Particles & Grammar', 'Article'],
  ['si', 'Yes / Affirmative', 'Particles & Grammar', 'Particle', ['confirm', 'gate']],

  // 2-Syllable Core Words (49 authentic Solresol 2-syllable vocabulary)
  ['dore', 'I / Me / Myself', 'Particles & Grammar', 'Pronoun'],
  ['domi', 'You (singular)', 'Particles & Grammar', 'Pronoun'],
  ['dofa', 'He / She / It', 'Particles & Grammar', 'Pronoun'],
  ['dosol', 'Self / Own', 'Particles & Grammar', 'Pronoun'],
  ['dola', 'One / Someone', 'Particles & Grammar', 'Pronoun'],
  ['dosi', 'Other / Another', 'Particles & Grammar', 'Pronoun'],
  ['redo', 'My / Mine', 'Particles & Grammar', 'Possessive'],
  ['remi', 'Your / Yours', 'Particles & Grammar', 'Possessive'],
  ['refa', 'His / Her / Its', 'Particles & Grammar', 'Possessive'],
  ['resol', 'Our / Ours', 'Particles & Grammar', 'Possessive'],
  ['rela', 'Your (plural)', 'Particles & Grammar', 'Possessive'],
  ['resi', 'Their / Theirs', 'Particles & Grammar', 'Possessive'],
  ['mido', 'For / In order to', 'Particles & Grammar', 'Preposition'],
  ['mire', 'Who / Which / That', 'Particles & Grammar', 'Pronoun'],
  ['mifa', 'Whose / Of whom', 'Particles & Grammar', 'Pronoun'],
  ['misol', 'Well / Goodly / High', 'Qualities & States', 'Adverb'],
  ['mila', 'Behold / Here is', 'Particles & Grammar', 'Interjection'],
  ['misi', 'Good evening / Farewell', 'Mind & Communication', 'Greeting'],
  ['fado', 'What / Which thing', 'Particles & Grammar', 'Interrogative', ['clue']],
  ['fare', 'That / Those', 'Particles & Grammar', 'Demonstrative'],
  ['fami', 'This / These', 'Particles & Grammar', 'Demonstrative'],
  ['fasol', 'Much / Very / Upward', 'Numbers & Quantity', 'Adverb', ['direction']],
  ['fala', 'Good / Tasty / Benevolent', 'Qualities & States', 'Adjective', ['truth']],
  ['fasi', 'Much / Greatly', 'Numbers & Quantity', 'Adverb'],
  ['soldo', 'Nothing / Zero', 'Numbers & Quantity', 'Noun', ['number']],
  ['solre', 'Why / Because', 'Particles & Grammar', 'Conjunction', ['logic']],
  ['solmi', 'Evil / Bad / Low', 'Qualities & States', 'Adjective'],
  ['solfa', 'Because / Downward', 'Particles & Grammar', 'Conjunction', ['direction']],
  ['solla', 'Always / Forever', 'Time & Space', 'Adverb', ['time']],
  ['solsi', 'Thanks / Gratitude', 'Mind & Communication', 'Interjection'],
  ['lado', 'Nothing / None', 'Numbers & Quantity', 'Pronoun'],
  ['lare', 'With / Together', 'Particles & Grammar', 'Preposition'],
  ['lami', 'In / Inside / Within', 'Time & Space', 'Preposition', ['location']],
  ['lafa', 'Bad / Wicked / Poor', 'Qualities & States', 'Adjective'],
  ['lasol', 'Never / At no time', 'Time & Space', 'Adverb', ['time']],
  ['lasi', 'Of / From / Out of', 'Particles & Grammar', 'Preposition'],
  ['sido', 'How / In what way', 'Particles & Grammar', 'Interrogative'],
  ['sire', 'Each / Every', 'Numbers & Quantity', 'Determiner'],
  ['simi', 'Good morning / Hello', 'Mind & Communication', 'Greeting'],
  ['sifa', 'Little / Few / Scarce', 'Numbers & Quantity', 'Adverb'],
  ['sisol', 'Sir / Master / Lord', 'Mind & Communication', 'Noun'],
  ['sila', 'Madam / Lady', 'Mind & Communication', 'Noun'],

  // Repeated 2-syllable words (Dodo, Rere...)
  ['dodo', 'Receive / Accept', 'Actions & Motion', 'Verb'],
  ['rere', 'Give / Bestow', 'Actions & Motion', 'Verb'],
  ['mimi', 'Take / Seize', 'Actions & Motion', 'Verb'],
  ['fafa', 'Make / Do / Create', 'Actions & Motion', 'Verb'],
  ['solsol', 'Be / Exist', 'Qualities & States', 'Verb'],
  ['lala', 'Have / Possess', 'Qualities & States', 'Verb'],
  ['sisi', 'Do not / Cease', 'Actions & Motion', 'Verb'],

  // 3-Syllable Time, Space, Directions & Numbers
  ['doredo', 'Time / Duration', 'Time & Space', 'Noun', ['time']],
  ['doremi', 'Day / Daylight', 'Time & Space', 'Noun', ['time', 'sun']],
  ['dorefa', 'Week', 'Time & Space', 'Noun', ['time']],
  ['doresol', 'Month', 'Time & Space', 'Noun', ['time']],
  ['dorela', 'Year', 'Time & Space', 'Noun', ['time']],
  ['doresi', 'Century / Era', 'Time & Space', 'Noun', ['time']],
  ['miredo', 'Night / Darkness', 'Time & Space', 'Noun', ['time', 'shadow']],
  ['domido', 'Man / Human / Person', 'Mind & Communication', 'Noun'],
  ['domire', 'Woman / Female', 'Mind & Communication', 'Noun'],
  ['domifa', 'Child / Youth', 'Mind & Communication', 'Noun'],
  ['domisol', 'Father / Elder', 'Mind & Communication', 'Noun'],
  ['domila', 'Mother', 'Mind & Communication', 'Noun'],
  ['domisi', 'Friend / Companion', 'Mind & Communication', 'Noun'],
  ['simido', 'Enemy / Adversary', 'Mind & Communication', 'Noun'],

  // Numbers (1-10, 100, 1000 in Solresol Redo-/Rere- family)
  ['redodo', 'One (1)', 'Numbers & Quantity', 'Numeral', ['number', 'code']],
  ['redore', 'Two (2)', 'Numbers & Quantity', 'Numeral', ['number', 'code']],
  ['redomi', 'Three (3)', 'Numbers & Quantity', 'Numeral', ['number', 'code']],
  ['redofa', 'Four (4)', 'Numbers & Quantity', 'Numeral', ['number', 'code']],
  ['redosol', 'Five (5)', 'Numbers & Quantity', 'Numeral', ['number', 'code']],
  ['redola', 'Six (6)', 'Numbers & Quantity', 'Numeral', ['number', 'code']],
  ['redosi', 'Seven (7)', 'Numbers & Quantity', 'Numeral', ['number', 'code']],
  ['remido', 'Eight (8)', 'Numbers & Quantity', 'Numeral', ['number', 'code']],
  ['remire', 'Nine (9)', 'Numbers & Quantity', 'Numeral', ['number', 'code']],
  ['remifa', 'Ten (10)', 'Numbers & Quantity', 'Numeral', ['number', 'code']],
  ['remisol', 'Hundred (100)', 'Numbers & Quantity', 'Numeral', ['number', 'code']],
  ['remila', 'Thousand (1000)', 'Numbers & Quantity', 'Numeral', ['number', 'code']],

  // Spatial Directions & Positions (Crucial for gameplay puzzles!)
  ['dofado', 'North', 'Time & Space', 'Direction', ['compass', 'direction']],
  ['dofare', 'South', 'Time & Space', 'Direction', ['compass', 'direction']],
  ['dofami', 'East', 'Time & Space', 'Direction', ['compass', 'direction']],
  ['dofasol', 'West', 'Time & Space', 'Direction', ['compass', 'direction']],
  ['dofala', 'Left', 'Time & Space', 'Direction', ['direction']],
  ['dofasi', 'Right', 'Time & Space', 'Direction', ['direction']],
  ['dosoldo', 'Above / Up / Top', 'Time & Space', 'Direction', ['direction']],
  ['dosolre', 'Below / Down / Bottom', 'Time & Space', 'Direction', ['direction']],
  ['dosolmi', 'Front / Ahead / Forward', 'Time & Space', 'Direction', ['direction']],
  ['dosolfa', 'Behind / Back / Rear', 'Time & Space', 'Direction', ['direction']],
  ['dosolla', 'Center / Middle', 'Time & Space', 'Direction', ['location']],
  ['dosolsi', 'Edge / Border / Outside', 'Time & Space', 'Direction', ['location']],

  // Nature, Elements & Alchemy (Fa- family)
  ['faredo', 'Earth / Ground / Land', 'Nature & Elements', 'Noun', ['element']],
  ['faremi', 'Water / Liquid', 'Nature & Elements', 'Noun', ['element']],
  ['farefa', 'Fire / Flame', 'Nature & Elements', 'Noun', ['element']],
  ['faresol', 'Air / Wind', 'Nature & Elements', 'Noun', ['element']],
  ['farela', 'Stone / Rock', 'Nature & Elements', 'Noun', ['element']],
  ['faresi', 'Metal / Iron', 'Nature & Elements', 'Noun', ['element']],
  ['famido', 'Tree / Wood', 'Nature & Elements', 'Noun'],
  ['famire', 'Flower / Blossom', 'Nature & Elements', 'Noun'],
  ['famifa', 'Mountain / Peak', 'Nature & Elements', 'Noun'],
  ['famisol', 'River / Stream', 'Nature & Elements', 'Noun'],
  ['famila', 'Sea / Ocean', 'Nature & Elements', 'Noun'],
  ['famisi', 'Sky / Heaven', 'Nature & Elements', 'Noun'],
  ['fasoldo', 'Sun / Solar', 'Nature & Elements', 'Noun', ['light', 'sky']],
  ['fasolre', 'Moon / Lunar', 'Nature & Elements', 'Noun', ['night', 'sky']],
  ['fasolmi', 'Light / Brightness', 'Nature & Elements', 'Noun', ['light', 'signal']],
  ['misolfa', 'Shadow / Darkness / Hidden', 'Nature & Elements', 'Noun', ['shadow', 'secret']],
  ['fasolla', 'Star / Constellation', 'Nature & Elements', 'Noun', ['sky']],
  ['fasolsi', 'Cloud / Mist', 'Nature & Elements', 'Noun'],
  ['falado', 'Gold', 'Nature & Elements', 'Noun', ['treasure']],
  ['falare', 'Silver', 'Nature & Elements', 'Noun', ['treasure']],
  ['falami', 'Crystal / Glass', 'Nature & Elements', 'Noun', ['lens']],
  ['falafa', 'Rain / Storm', 'Nature & Elements', 'Noun'],
  ['falasol', 'Snow / Ice', 'Nature & Elements', 'Noun', ['element']],
  ['falasi', 'Lightning / Spark', 'Nature & Elements', 'Noun', ['energy']],

  // Actions, Movement & Puzzle Verbs (Mi- and Re- families)
  ['midedo', 'Go / Move / Travel', 'Actions & Motion', 'Verb', ['motion']],
  ['midore', 'Come / Arrive', 'Actions & Motion', 'Verb', ['motion']],
  ['midomi', 'Return / Turn back', 'Actions & Motion', 'Verb', ['motion']],
  ['midofa', 'Enter / Step inside', 'Actions & Motion', 'Verb', ['door']],
  ['midosol', 'Exit / Leave / Escape', 'Actions & Motion', 'Verb', ['door']],
  ['midola', 'Climb / Ascend', 'Actions & Motion', 'Verb', ['direction']],
  ['midosi', 'Descend / Drop', 'Actions & Motion', 'Verb', ['direction']],
  ['mifado', 'Open / Unlock', 'Actions & Motion', 'Verb', ['lock', 'door']],
  ['mifare', 'Push / Press', 'Actions & Motion', 'Verb', ['switch']],
  ['mifami', 'Pull / Draw', 'Actions & Motion', 'Verb', ['switch']],
  ['mifasol', 'Turn / Rotate', 'Actions & Motion', 'Verb', ['mechanism']],
  ['mifala', 'Lift / Raise', 'Actions & Motion', 'Verb'],
  ['mifasi', 'Drop / Lower', 'Actions & Motion', 'Verb'],
  ['misoldo', 'Find / Discover', 'Actions & Motion', 'Verb', ['clue']],
  ['misolre', 'Seek / Search', 'Actions & Motion', 'Verb', ['clue']],
  ['misolmi', 'Hide / Conceal', 'Actions & Motion', 'Verb', ['secret']],
  ['misolla', 'Wait / Pause', 'Actions & Motion', 'Verb', ['timing']],
  ['misolsi', 'Stop / Halt', 'Actions & Motion', 'Verb', ['timing']],
  ['milado', 'Strike / Hit / Ring', 'Actions & Motion', 'Verb', ['sound']],
  ['milare', 'Touch / Feel', 'Actions & Motion', 'Verb'],
  ['milami', 'Hold / Keep', 'Actions & Motion', 'Verb'],
  ['milafa', 'Break / Shatter', 'Actions & Motion', 'Verb'],
  ['milasol', 'Repair / Restore', 'Actions & Motion', 'Verb'],
  ['milasi', 'Follow / Trace', 'Actions & Motion', 'Verb'],

  // Mind, Language, Music & Signals (Sol- and Si- families)
  ['solfado', 'Music / Melody', 'Puzzle & Signals', 'Noun', ['sound', 'music']],
  ['solfare', 'Note / Tone / Pitch', 'Puzzle & Signals', 'Noun', ['sound']],
  ['solfami', 'Song / Hymn / Chant', 'Puzzle & Signals', 'Noun', ['sound']],
  ['solfasol', 'Instrument / Organ', 'Puzzle & Signals', 'Noun', ['sound']],
  ['solfala', 'Harmony / Chord', 'Puzzle & Signals', 'Noun', ['music']],
  ['solfasi', 'Rhythm / Beat / Tempo', 'Puzzle & Signals', 'Noun', ['timing']],
  ['sollado', 'Word / Phrase / Message', 'Mind & Communication', 'Noun', ['cipher']],
  ['sollare', 'Language / Speech', 'Mind & Communication', 'Noun'],
  ['sollami', 'Speak / Say / Tell', 'Mind & Communication', 'Verb'],
  ['sollafa', 'Listen / Hear', 'Mind & Communication', 'Verb', ['audio']],
  ['sollasol', 'Read / Decode', 'Mind & Communication', 'Verb', ['cipher']],
  ['sollasi', 'Write / Inscribe', 'Mind & Communication', 'Verb', ['cipher']],
  ['solsido', 'Think / Reason', 'Mind & Communication', 'Verb'],
  ['solsire', 'Know / Understand', 'Mind & Communication', 'Verb', ['knowledge']],
  ['solsimi', 'Remember / Recall', 'Mind & Communication', 'Verb', ['memory']],
  ['solsifa', 'Forget / Lose', 'Mind & Communication', 'Verb'],
  ['solsisol', 'Learn / Study', 'Mind & Communication', 'Verb'],
  ['solsila', 'Teach / Guide', 'Mind & Communication', 'Verb'],

  // Puzzle Objects, Mechanisms & Architecture (Re- and La- families)
  ['refado', 'Door / Gate / Portal', 'Puzzle & Signals', 'Noun', ['door']],
  ['refare', 'Window / Aperture', 'Puzzle & Signals', 'Noun'],
  ['refami', 'Wall / Barrier', 'Puzzle & Signals', 'Noun'],
  ['refasol', 'Bridge / Path', 'Puzzle & Signals', 'Noun'],
  ['refala', 'Stairs / Steps', 'Puzzle & Signals', 'Noun'],
  ['refasi', 'Tower / Spire', 'Puzzle & Signals', 'Noun'],
  ['relado', 'Key / Cipher Key', 'Puzzle & Signals', 'Noun', ['lock', 'key']],
  ['relare', 'Lock / Mechanism', 'Puzzle & Signals', 'Noun', ['lock']],
  ['relami', 'Switch / Lever', 'Puzzle & Signals', 'Noun', ['switch']],
  ['relafa', 'Bell / Chime', 'Puzzle & Signals', 'Noun', ['sound']],
  ['relasol', 'Mirror / Reflection', 'Puzzle & Signals', 'Noun', ['light']],
  ['relasi', 'Book / Tome / Scroll', 'Puzzle & Signals', 'Noun', ['clue']],
  ['resoldo', 'House / Chamber / Room', 'Time & Space', 'Noun', ['location']],
  ['resolre', 'Temple / Sanctuary', 'Time & Space', 'Noun', ['location']],
  ['resolmi', 'Labyrinth / Maze', 'Puzzle & Signals', 'Noun', ['puzzle']],
  ['resolfa', 'Map / Chart', 'Puzzle & Signals', 'Noun', ['clue']],
  ['resolla', 'Compass / Beacon', 'Puzzle & Signals', 'Noun', ['direction']],
  ['resolsi', 'Clock / Sundial', 'Puzzle & Signals', 'Noun', ['time']],

  // Puzzle Logic, Truth, Danger & States (Si- and Do- families)
  ['sidore', 'Truth / Correct', 'Qualities & States', 'Noun', ['truth']],
  ['siredo', 'Falsehood / Error', 'Qualities & States', 'Noun', ['error']],
  ['sidomi', 'Secret / Mystery / Puzzle', 'Puzzle & Signals', 'Noun', ['puzzle', 'secret']],
  ['sidofa', 'Clue / Sign / Signal', 'Puzzle & Signals', 'Noun', ['clue', 'signal']],
  ['sidosol', 'Answer / Solution', 'Puzzle & Signals', 'Noun', ['solution']],
  ['sidola', 'Question / Riddle', 'Puzzle & Signals', 'Noun', ['puzzle']],
  ['sidosi', 'Danger / Trap', 'Puzzle & Signals', 'Noun', ['warning']],
  ['sifado', 'Peace / Calm / Safe', 'Qualities & States', 'Noun'],
  ['sifare', 'Power / Strength / Energy', 'Qualities & States', 'Noun'],
  ['sifami', 'Speed / Fast / Quick', 'Qualities & States', 'Adjective'],
  ['sifasol', 'Slow / Steady', 'Qualities & States', 'Adjective'],
  ['sifala', 'Order / Sequence', 'Puzzle & Signals', 'Noun', ['sequence']],
  ['sifasi', 'Chaos / Discord', 'Qualities & States', 'Noun'],
  ['silado', 'New / Beginning / First', 'Time & Space', 'Adjective', ['order']],
  ['silare', 'Old / Ancient / Last', 'Time & Space', 'Adjective', ['order']],
  ['silami', 'Same / Equal / Match', 'Qualities & States', 'Adjective', ['logic']],
  ['silafa', 'Different / Opposite', 'Qualities & States', 'Adjective', ['logic']],
  ['silasol', 'All / Complete / Whole', 'Numbers & Quantity', 'Determiner'],
  ['silasi', 'Part / Fragment / Half', 'Numbers & Quantity', 'Noun'],

  // 4-Syllable Colors & Sensory Cues (Solfami- & Doresol- families)
  ['solfamido', 'Red (Crimson)', 'Qualities & States', 'Color', ['color']],
  ['solfamire', 'Orange (Amber)', 'Qualities & States', 'Color', ['color']],
  ['solfamifa', 'Yellow (Gold)', 'Qualities & States', 'Color', ['color']],
  ['solfamisol', 'Green (Emerald)', 'Qualities & States', 'Color', ['color']],
  ['solfamila', 'Blue (Azure)', 'Qualities & States', 'Color', ['color']],
  ['solfamisi', 'Violet (Indigo)', 'Qualities & States', 'Color', ['color']],
  ['doredore', 'Sunrise / Dawn', 'Time & Space', 'Noun', ['time']],
  ['doredomi', 'Noon / Midday', 'Time & Space', 'Noun', ['time']],
  ['doredofa', 'Sunset / Dusk', 'Time & Space', 'Noun', ['time']],
  ['doredosol', 'Midnight', 'Time & Space', 'Noun', ['time']],
  ['solladore', 'Activate / Awaken', 'Actions & Motion', 'Verb', ['mechanism']],
  ['solladomi', 'Deactivate / Sleep', 'Actions & Motion', 'Verb', ['mechanism']],
  ['solladofa', 'Connect / Link / Bridge', 'Actions & Motion', 'Verb', ['mechanism']],
  ['solladosol', 'Separate / Divide', 'Actions & Motion', 'Verb', ['mechanism']],
  ['solladola', 'Combine / Merge', 'Actions & Motion', 'Verb', ['mechanism']],
  ['solladosi', 'Repeat / Echo', 'Actions & Motion', 'Verb', ['sequence']],
];

const VALID_TOKEN_REGEX = /^(do|re|mi|fa|sol|la|si)+$/i;

export function parseSyllables(input: string): SolresolSyllable[] {
  const cleaned = input.trim().toLowerCase();
  if (!cleaned) return [];

  // Digit notation support (e.g. "123", "1-2-3", "1 2 3")
  if (/^[1-7\s\-.,|/]+$/.test(cleaned)) {
    const out: SolresolSyllable[] = [];
    for (const ch of cleaned) {
      const idx = parseInt(ch, 10) - 1;
      if (idx >= 0 && idx < 7) {
        out.push(SOLRESOL_SYLLABLES[idx]);
      }
    }
    return out;
  }

  // Strip separators if user typed "do-re-mi" or "do re mi"
  const compact = cleaned.replace(/[\s\-.,|/]+/g, '');
  const result: SolresolSyllable[] = [];
  let i = 0;
  while (i < compact.length) {
    if (compact.startsWith('sol', i)) {
      result.push('Sol');
      i += 3;
    } else if (compact.startsWith('do', i)) {
      result.push('Do');
      i += 2;
    } else if (compact.startsWith('re', i)) {
      result.push('Re');
      i += 2;
    } else if (compact.startsWith('mi', i)) {
      result.push('Mi');
      i += 2;
    } else if (compact.startsWith('fa', i)) {
      result.push('Fa');
      i += 2;
    } else if (compact.startsWith('la', i)) {
      result.push('La');
      i += 2;
    } else if (compact.startsWith('si', i) || compact.startsWith('ti', i)) {
      result.push('Si');
      i += 2;
    } else {
      i += 1;
    }
  }
  return result;
}

export function syllablesToCanonical(syllables: SolresolSyllable[]): string {
  return syllables.map((s) => s.toLowerCase()).join('');
}

export function syllablesToDigits(syllables: SolresolSyllable[]): string {
  return syllables.map((s) => SYLLABLE_META[s].digit).join('');
}

export function syllablesToDisplay(syllables: SolresolSyllable[]): string {
  return syllables.join('-');
}

// Build indexed dictionary with automatic antonym reversal cross-references
const buildDictionary = (): DictionaryEntry[] => {
  const seen = new Set<string>();
  const entries: DictionaryEntry[] = [];

  for (const [rawWord, meaning, category, partOfSpeech, puzzleTags] of RAW_DICTIONARY) {
    if (!VALID_TOKEN_REGEX.test(rawWord)) continue;
    const syllables = parseSyllables(rawWord);
    const canonical = syllablesToCanonical(syllables);
    if (!canonical || seen.has(canonical)) continue;
    seen.add(canonical);
    entries.push({
      word: canonical,
      syllables,
      digits: syllablesToDigits(syllables),
      meaning,
      category,
      partOfSpeech,
      puzzleTags,
    });
  }

  const byWord = new Map(entries.map((e) => [e.word, e]));
  for (const entry of entries) {
    if (entry.syllables.length >= 2) {
      const reversed = [...entry.syllables].reverse();
      const revWord = syllablesToCanonical(reversed);
      if (revWord !== entry.word) {
        const revEntry = byWord.get(revWord);
        if (revEntry) {
          entry.antonymWord = revEntry.word;
          entry.antonymMeaning = revEntry.meaning;
        }
      }
    }
  }

  return entries;
};

export const SOLRESOL_DICTIONARY: DictionaryEntry[] = buildDictionary();
const DICT_MAP = new Map<string, DictionaryEntry>(
  SOLRESOL_DICTIONARY.map((entry) => [entry.word, entry])
);

function syllableEditDistance(a: SolresolSyllable[], b: SolresolSyllable[]): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

export function lookupSolresolWord(syllables: SolresolSyllable[], index = 0): DecodedWordResult {
  const canonical = syllablesToCanonical(syllables);
  const digits = syllablesToDigits(syllables);
  const exactMatch = DICT_MAP.get(canonical) ?? null;

  let antonymMatch: DictionaryEntry | null = null;
  if (syllables.length >= 2) {
    const revCanonical = syllablesToCanonical([...syllables].reverse());
    if (revCanonical !== canonical) {
      antonymMatch = DICT_MAP.get(revCanonical) ?? null;
    }
  }

  const suggestions: Array<{ entry: DictionaryEntry; distance: number }> = [];
  if (!exactMatch && syllables.length > 0) {
    for (const entry of SOLRESOL_DICTIONARY) {
      if (Math.abs(entry.syllables.length - syllables.length) > 1) continue;
      const dist = syllableEditDistance(syllables, entry.syllables);
      if (dist <= 1 || (syllables.length >= 3 && dist <= 2)) {
        suggestions.push({ entry, distance: dist });
      }
    }
    suggestions.sort((a, b) => a.distance - b.distance || a.entry.syllables.length - b.entry.syllables.length);
  }

  return {
    index,
    syllables,
    canonical,
    digits,
    exactMatch,
    antonymMatch,
    suggestions: suggestions.slice(0, 4),
  };
}

export function parsePhraseToWordGroups(phraseInput: string): SolresolSyllable[][] {
  const trimmed = phraseInput.trim();
  if (!trimmed) return [];
  // Split words on spaces, commas, slashes, or pipes; hyphens/dots join syllables inside a word
  const rawTokens = trimmed.split(/[\s,;|/]+/).filter(Boolean);
  const groups: SolresolSyllable[][] = [];
  for (const token of rawTokens) {
    const syls = parseSyllables(token);
    if (syls.length > 0) {
      groups.push(syls);
    }
  }
  return groups;
}

export function decodePhrase(wordGroups: SolresolSyllable[][]): {
  tokens: DecodedWordResult[];
  englishSummary: string;
} {
  const tokens = wordGroups.map((group, idx) => lookupSolresolWord(group, idx));
  const glossParts = tokens.map((t) => {
    if (t.exactMatch) {
      return t.exactMatch.meaning.split('/')[0].trim();
    }
    if (t.antonymMatch) {
      return `opposite(${t.antonymMatch.meaning.split('/')[0].trim()})`;
    }
    if (t.suggestions.length > 0) {
      return `~${t.suggestions[0].entry.meaning.split('/')[0].trim()}?`;
    }
    return `[${syllablesToDisplay(t.syllables)}]`;
  });

  return {
    tokens,
    englishSummary: glossParts.join(' · '),
  };
}

export function segmentNoteEventsIntoWords(
  events: NoteEvent[],
  wordPauseMs: number
): SolresolSyllable[][] {
  if (events.length === 0) return [];
  const sorted = [...events].sort((a, b) => a.startMs - b.startMs);
  const groups: SolresolSyllable[][] = [[sorted[0].syllable]];

  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    const prevEnd = prev.startMs + prev.durationMs;
    const gap = curr.startMs - prevEnd;
    if (gap >= wordPauseMs) {
      groups.push([curr.syllable]);
    } else {
      groups[groups.length - 1].push(curr.syllable);
    }
  }

  return groups;
}

export function serializePatternEvents(events: NoteEvent[]): string[] {
  return events.slice(0, 100).map((ev) =>
    `${ev.syllable}|${ev.noteName}|${ev.hz.toFixed(1)}|${Math.round(ev.startMs)}|${Math.round(ev.durationMs)}`
  );
}

export function deserializePatternEvents(raw: string[]): NoteEvent[] {
  const parsed: NoteEvent[] = [];
  for (let i = 0; i < raw.length; i++) {
    const parts = raw[i].split('|');
    if (parts.length < 5) continue;
    const syl = parts[0] as SolresolSyllable;
    if (!SOLRESOL_SYLLABLES.includes(syl)) continue;
    const noteName = parts[1];
    const hz = parseFloat(parts[2]);
    const startMs = parseFloat(parts[3]);
    const durationMs = parseFloat(parts[4]);
    if (Number.isNaN(hz) || Number.isNaN(startMs) || Number.isNaN(durationMs)) continue;
    parsed.push({
      id: `ev-${i}-${Math.round(startMs)}`,
      syllable: syl,
      noteName,
      hz,
      startMs,
      durationMs,
      confidence: 0.95,
    });
  }
  return parsed;
}

export function syllableToFrequency(
  syllable: SolresolSyllable,
  rootNote: RootNote,
  a4Freq: number,
  octave = 4
): number {
  const rootIndex = ROOT_NOTES.indexOf(rootNote);
  const semitoneOffset = SYLLABLE_META[syllable].semitoneOffset;
  // C4 = MIDI 60
  const midi = 12 * (octave + 1) + rootIndex + semitoneOffset;
  return a4Freq * Math.pow(2, (midi - 69) / 12);
}

export function getScaleNoteNames(rootNote: RootNote): Record<SolresolSyllable, string> {
  const rootIdx = ROOT_NOTES.indexOf(rootNote);
  const out = {} as Record<SolresolSyllable, string>;
  for (const syl of SOLRESOL_SYLLABLES) {
    const noteIdx = (rootIdx + SYLLABLE_META[syl].semitoneOffset) % 12;
    out[syl] = ROOT_NOTES[noteIdx];
  }
  return out;
}
