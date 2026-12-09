import { useState } from 'react';
import {
  ArrowLeft,
  BookOpenText,
  FileText,
  Lightbulb,
  Loader2,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type { AppSettings, Deck, Difficulty } from '../types';
import { CARD_COUNT_OPTIONS, DIFFICULTIES, uid } from '../types';
import { generateFlashcards, toFlashcard } from '../lib/llm';
import { btnGhost, btnPrimary, btnSecondary, inputClass, labelClass } from './ui';

interface Props {
  settings: AppSettings;
  onBack: () => void;
  onCreate: (deck: Deck) => void;
  onNeedSettings: () => void;
}

const difficultyCopy: Record<Difficulty, string> = {
  Beginner: 'Plain-language basics and core definitions.',
  Intermediate: 'Connections, causes and applied understanding.',
  Advanced: 'Nuance, edge cases and exam-level depth.',
};

export function DeckCreator({ settings, onBack, onCreate, onNeedSettings }: Props) {
  const [mode, setMode] = useState<'topic' | 'notes'>('topic');
  const [deckName, setDeckName] = useState('');
  const [topic, setTopic] = useState('');
  const [notes, setNotes] = useState('');
  const [count, setCount] = useState<number>(10);
  const [difficulty, setDifficulty] = useState<Difficulty>('Beginner');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasKey = Boolean(settings.apiKey.trim());
  const source = mode === 'topic' ? topic : notes;
  const canGenerate = source.trim().length > 0 && !busy;

  const derivedName = () => {
    if (deckName.trim()) return deckName.trim();
    if (mode === 'topic' && topic.trim()) return topic.trim().slice(0, 60);
    if (notes.trim()) {
      const firstLine = notes.trim().split('\n')[0].replace(/^#+\s*/, '').trim();
      return firstLine ? firstLine.slice(0, 60) : 'My notes deck';
    }
    return 'Untitled deck';
  };

  const buildDeck = (cards: Deck['cards']): Deck => ({
    id: uid('d_'),
    name: derivedName(),
    topic:
      mode === 'topic' ? topic.trim() : notes.trim().slice(0, 120) || 'From study notes',
    difficulty,
    cards,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  });

  const handleGenerate = async () => {
    setError(null);
    if (!source.trim()) {
      setError(
        mode === 'topic'
          ? 'Enter a topic to generate cards from.'
          : 'Paste some study notes first.',
      );
      return;
    }
    if (!hasKey) {
      setError('Add your API key in Settings first — or create a blank deck below.');
      return;
    }

    setBusy(true);
    try {
      const generated = await generateFlashcards(settings, {
        topic: topic.trim(),
        notes: mode === 'notes' ? notes : '',
        count,
        difficulty,
        deckName: derivedName(),
      });
      const deck = buildDeck(generated.map(toFlashcard));
      onCreate(deck);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate cards.');
    } finally {
      setBusy(false);
    }
  };

  const handleBlank = () => {
    onCreate(buildDeck([]));
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <button
          type="button"
          onClick={onBack}
          className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 transition hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Back to decks
        </button>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
          Create a new deck
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Generate structured flashcards from a topic or your own notes.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
          {/* Source tabs */}
          <div>
            <span className={labelClass}>Source</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode('topic')}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                  mode === 'topic'
                    ? 'border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-500 dark:bg-brand-950/40 dark:text-brand-200'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Lightbulb className="h-4 w-4" /> Topic
              </button>
              <button
                type="button"
                onClick={() => setMode('notes')}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                  mode === 'notes'
                    ? 'border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-500 dark:bg-brand-950/40 dark:text-brand-200'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <FileText className="h-4 w-4" /> Study notes
              </button>
            </div>
          </div>

          {mode === 'topic' ? (
            <div>
              <label htmlFor="topic" className={labelClass}>
                Topic
              </label>
              <input
                id="topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. Photosynthesis, World War II, React hooks"
                className={inputClass}
              />
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Be specific — “Causes of World War I” beats “history”.
              </p>
            </div>
          ) : (
            <div>
              <label htmlFor="notes" className={labelClass}>
                Paste your notes
              </label>
              <textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Paste lecture notes, a textbook section, or an article…"
                className={`${inputClass} min-h-[180px] resize-y leading-relaxed`}
              />
              <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Best results with 200–8,000 characters.</span>
                <span>{notes.length.toLocaleString()} chars</span>
              </div>
            </div>
          )}

          <div>
            <label htmlFor="deck-name" className={labelClass}>
              Deck name <span className="normal-case">(optional)</span>
            </label>
            <input
              id="deck-name"
              value={deckName}
              onChange={(e) => setDeckName(e.target.value)}
              placeholder={derivedName()}
              className={inputClass}
            />
          </div>

          <div>
            <span className={labelClass}>Number of cards</span>
            <div className="grid grid-cols-4 gap-2">
              {CARD_COUNT_OPTIONS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setCount(n)}
                  className={`rounded-xl border py-2.5 text-sm font-bold transition ${
                    count === n
                      ? 'border-brand-500 bg-brand-600 text-white shadow-sm shadow-brand-600/25'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className={labelClass}>Difficulty</span>
            <div className="grid gap-2 sm:grid-cols-3">
              {DIFFICULTIES.map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setDifficulty(level)}
                  className={`rounded-xl border p-3 text-left transition ${
                    difficulty === level
                      ? 'border-brand-500 bg-brand-50 dark:border-brand-500 dark:bg-brand-950/40'
                      : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
                  }`}
                >
                  <span
                    className={`block text-sm font-semibold ${
                      difficulty === level
                        ? 'text-brand-700 dark:text-brand-200'
                        : 'text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    {level}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                    {difficultyCopy[level]}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200">
              <p>{error}</p>
              {!hasKey && (
                <button
                  type="button"
                  onClick={onNeedSettings}
                  className="mt-2 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  Open settings
                </button>
              )}
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-5 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <button type="button" onClick={handleBlank} disabled={busy} className={btnGhost}>
              <BookOpenText className="h-4 w-4" /> Create blank deck
            </button>
            <button
              type="button"
              onClick={() => void handleGenerate()}
              disabled={!canGenerate}
              className={btnPrimary}
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
              {busy ? 'Generating cards…' : `Generate ${count} cards`}
            </button>
          </div>
        </div>

        {/* Side card */}
        <aside className="space-y-4">
          <div className="rounded-3xl border border-brand-100 bg-gradient-to-b from-brand-50 to-white p-5 dark:border-brand-900/60 dark:from-brand-950/50 dark:to-slate-900">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
              <Sparkles className="h-5 w-5" />
            </div>
            <h2 className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
              Better prompts, better cards
            </h2>
            <ul className="mt-2 space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              <li>• Use a narrow topic — one chapter, one concept.</li>
              <li>• Paste clean notes with headings and key terms.</li>
              <li>• Start with 10 cards, then add more manually.</li>
              <li>• Advanced decks work well for exam revision.</li>
            </ul>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-white p-5 text-xs leading-relaxed text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
            <p className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-slate-100">
              <FileText className="h-4 w-4" /> Strict JSON output
            </p>
            The model is instructed to return a JSON array of{' '}
            <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">
              {'{front, back, hint}'}
            </code>{' '}
            objects. Markdown fences and stray commentary are stripped automatically before parsing.
          </div>
        </aside>
      </div>
    </div>
  );
}
