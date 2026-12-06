import React, { useMemo, useState } from 'react';
import { ArrowRight, Bookmark, Search, Volume2 } from 'lucide-react';
import { playSyllableSequence, playSyllableTone } from '../audio/toneSynth';
import {
  getScaleNoteNames,
  SOLRESOL_DICTIONARY,
  SOLRESOL_SYLLABLES,
  syllablesToDisplay,
  SYLLABLE_META,
} from '../data/solresolDictionary';
import {
  CalibrationConfig,
  DictionaryBookmarkRecord,
  DictionaryCategory,
  DictionaryEntry,
} from '../types/solresol';
import { SolresolGlyph } from './SolresolGlyph';

interface VisualDictionaryProps {
  config: CalibrationConfig;
  bookmarks: DictionaryBookmarkRecord[];
  onToggleBookmark: (entry: DictionaryEntry) => Promise<void>;
  onInsertWordToDecoder: (word: string) => void;
}

const CATEGORIES: Array<'All' | 'Saved' | DictionaryCategory> = [
  'All',
  'Saved',
  'Puzzle & Signals',
  'Time & Space',
  'Nature & Elements',
  'Actions & Motion',
  'Particles & Grammar',
  'Numbers & Quantity',
  'Qualities & States',
  'Mind & Communication',
];

export const VisualDictionary: React.FC<VisualDictionaryProps> = ({
  config,
  bookmarks,
  onToggleBookmark,
  onInsertWordToDecoder,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | 'Saved' | DictionaryCategory>('All');
  const [selectedEntry, setSelectedEntry] = useState<DictionaryEntry | null>(
    SOLRESOL_DICTIONARY.find((e) => e.word === 'mifado') ?? SOLRESOL_DICTIONARY[0]
  );

  const scaleNotes = useMemo(() => getScaleNoteNames(config.rootNote), [config.rootNote]);
  const bookmarkedWords = useMemo(
    () => new Set(bookmarks.map((b) => b.word.toLowerCase())),
    [bookmarks]
  );

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SOLRESOL_DICTIONARY.filter((entry) => {
      if (selectedCategory === 'Saved' && !bookmarkedWords.has(entry.word)) {
        return false;
      }
      if (
        selectedCategory !== 'All' &&
        selectedCategory !== 'Saved' &&
        entry.category !== selectedCategory
      ) {
        return false;
      }
      if (!q) return true;
      return (
        entry.word.includes(q) ||
        syllablesToDisplay(entry.syllables).toLowerCase().includes(q) ||
        entry.digits.includes(q) ||
        entry.meaning.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, selectedCategory, bookmarkedWords]);

  return (
    <div className="space-y-6">
      {/* 7-Tone Visual Reference Strip */}
      <section className="bg-white dark:bg-[#0F1420] border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-lg font-semibold text-slate-900 dark:text-white">
            Solresol Visual Dictionary &amp; Cipher Reference
          </h1>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {SOLRESOL_DICTIONARY.length} indexed terms · Key of {config.rootNote}
          </span>
        </div>

        <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5">
          {SOLRESOL_SYLLABLES.map((syl) => {
            const meta = SYLLABLE_META[syl];
            return (
              <button
                key={syl}
                type="button"
                onClick={() => playSyllableTone(syl, config.rootNote, config.a4Freq, 0.28)}
                className="flex flex-col items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 hover:border-cyan-500/60 p-2 sm:p-3 transition-colors"
              >
                <span
                  className="w-3 h-3 rounded-full mb-1"
                  style={{ backgroundColor: meta.colorHex }}
                  aria-hidden="true"
                />
                <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                  {syl}
                </span>
                <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {scaleNotes[syl]} · {meta.digit}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Search + Category Filter Bar */}
      <section className="space-y-3">
        <div className="relative">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by English meaning, syllables (doremi), or cipher digits (123)..."
            className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1420] pl-10 pr-4 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                selectedCategory === cat
                  ? 'bg-slate-900 dark:bg-cyan-500 text-white dark:text-slate-950'
                  : 'bg-white dark:bg-[#0F1420] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {cat}
              {cat === 'Saved' && bookmarks.length > 0 ? ` (${bookmarks.length})` : ''}
            </button>
          ))}
        </div>
      </section>

      {/* Split Dictionary Grid + Visual Glyph Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[620px] overflow-y-auto pr-1">
          {filteredEntries.length === 0 ? (
            <div className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1420] p-8 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No Solresol entries match &ldquo;{searchQuery}&rdquo;.
              </p>
            </div>
          ) : (
            filteredEntries.map((entry) => {
              const isSelected = selectedEntry?.word === entry.word;
              const isSaved = bookmarkedWords.has(entry.word);
              return (
                <div
                  key={entry.word}
                  onClick={() => setSelectedEntry(entry)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedEntry(entry);
                    }
                  }}
                  className={`rounded-xl border p-4 cursor-pointer transition-colors ${
                    isSelected
                      ? 'border-cyan-500 bg-cyan-500/8 dark:bg-cyan-500/10'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1420] hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono text-base font-semibold text-slate-900 dark:text-white">
                        {syllablesToDisplay(entry.syllables)}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {entry.partOfSpeech} · Cipher{' '}
                        <span className="font-mono tabular-nums">{entry.digits}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          playSyllableSequence(
                            [entry.syllables],
                            config.rootNote,
                            config.a4Freq,
                            210,
                            0
                          );
                        }}
                        className="p-2 rounded-lg text-slate-500 hover:text-cyan-500"
                        title={`Play ${entry.word}`}
                        aria-label={`Play ${entry.word}`}
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void onToggleBookmark(entry);
                        }}
                        className={`p-2 rounded-lg transition-colors ${
                          isSaved ? 'text-amber-500' : 'text-slate-400 hover:text-slate-600'
                        }`}
                        title={isSaved ? 'Remove bookmark' : 'Bookmark word'}
                        aria-label={isSaved ? 'Remove bookmark' : 'Bookmark word'}
                      >
                        <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                  </div>

                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200 mt-2">
                    {entry.meaning}
                  </p>

                  {/* Mini color spectrum bar */}
                  <div className="mt-3 flex items-center gap-1">
                    {entry.syllables.map((s, i) => (
                      <span
                        key={`${entry.word}-${i}`}
                        className="h-1.5 flex-1 rounded-full"
                        style={{ backgroundColor: SYLLABLE_META[s].colorHex }}
                      />
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right Sticky Inspector Card */}
        <aside className="lg:col-span-5 lg:sticky lg:top-20 bg-white dark:bg-[#0F1420] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
          {selectedEntry ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {selectedEntry.category} · {selectedEntry.partOfSpeech}
                  </div>
                  <h2 className="text-xl font-bold font-mono text-slate-900 dark:text-white mt-0.5">
                    {syllablesToDisplay(selectedEntry.syllables)}
                  </h2>
                  <p className="text-base font-medium text-cyan-700 dark:text-cyan-300 mt-1">
                    {selectedEntry.meaning}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    playSyllableSequence(
                      [selectedEntry.syllables],
                      config.rootNote,
                      config.a4Freq,
                      220,
                      0
                    )
                  }
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-medium rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 shrink-0"
                >
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                  Hear Word
                </button>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Visual Stenography, Spectrum &amp; Musical Staff
                </div>
                <SolresolGlyph syllables={selectedEntry.syllables} showStaff={true} />
              </div>

              {selectedEntry.antonymWord && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3.5 space-y-1">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Syllable Reversal Antonym
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-semibold text-amber-600 dark:text-amber-300">
                      {[...selectedEntry.syllables].reverse().join('-')}
                    </span>
                    <span className="text-sm text-slate-800 dark:text-slate-200">
                      {selectedEntry.antonymMeaning}
                    </span>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onInsertWordToDecoder(selectedEntry.syllables.map((s) => s.toLowerCase()).join('-'))}
                  className="flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-xs font-medium hover:opacity-90 transition-opacity"
                >
                  Send to Phrase Decoder
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => void onToggleBookmark(selectedEntry)}
                  className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {bookmarkedWords.has(selectedEntry.word) ? 'Saved' : 'Bookmark'}
                </button>
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-500">Select an entry to inspect its visual glyphs.</p>
          )}
        </aside>
      </div>
    </div>
  );
};
