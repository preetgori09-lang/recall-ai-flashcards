import { useMemo, useRef, useState, type ReactNode } from 'react';
import {
  BookOpen,
  CalendarClock,
  Download,
  Flame,
  Layers,
  ListChecks,
  PencilLine,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import type { Deck } from '../types';
import { dueCount } from '../lib/srs';
import { Modal, btnDanger, btnPrimary, btnSecondary, inputClass } from './ui';

interface Props {
  decks: Deck[];
  now: number;
  streak: number;
  onNewDeck: () => void;
  onStudy: (deckId: string) => void;
  onQuiz: (deckId: string) => void;
  onManage: (deckId: string) => void;
  onDelete: (deckId: string) => void;
  onExport: (deck: Deck) => void;
  onExportAll: () => void;
  onImport: (data: unknown) => void;
  notify: (kind: 'success' | 'error' | 'info', message: string) => void;
}

const difficultyStyles: Record<Deck['difficulty'], string> = {
  Beginner:
    'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  Intermediate:
    'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  Advanced: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
};

function StatCard({
  icon,
  label,
  value,
  accent,
}: {
  icon: ReactNode;
  label: string;
  value: string | number;
  accent?: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
          accent ?? 'bg-brand-50 text-brand-600 dark:bg-brand-950/60 dark:text-brand-300'
        }`}
      >
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-2xl font-bold leading-tight text-slate-900 dark:text-white">{value}</p>
        <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
      </div>
    </div>
  );
}

export function Dashboard({
  decks,
  now,
  streak,
  onNewDeck,
  onStudy,
  onQuiz,
  onManage,
  onDelete,
  onExport,
  onExportAll,
  onImport,
  notify,
}: Props) {
  const [query, setQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Deck | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const totalCards = decks.reduce((n, d) => n + d.cards.length, 0);
  const totalDue = decks.reduce((n, d) => n + dueCount(d.cards, now), 0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sorted = [...decks].sort((a, b) => b.updatedAt - a.updatedAt);
    if (!q) return sorted;
    return sorted.filter(
      (d) => d.name.toLowerCase().includes(q) || d.topic.toLowerCase().includes(q),
    );
  }, [decks, query]);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const data: unknown = JSON.parse(text);
      onImport(data);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not read that file.');
    }
  };

  return (
    <div className="space-y-8">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-brand-100 bg-gradient-to-br from-brand-600 via-brand-600 to-violet-600 p-6 text-white shadow-lg shadow-brand-600/20 sm:p-8 dark:border-brand-900">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-24 right-24 h-56 w-56 rounded-full bg-fuchsia-400/20 blur-3xl" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-xl">
            <p className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wide">
              <Sparkles className="h-3.5 w-3.5" /> AI-powered recall
            </p>
            <h1 className="text-2xl font-bold leading-tight sm:text-3xl">
              Turn any topic into a study habit.
            </h1>
            <p className="mt-2 text-sm text-brand-100 sm:text-base">
              Generate decks from a topic or your notes, review with spaced repetition, and let the
              AI tutor fill the gaps.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onNewDeck}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-brand-700 shadow-sm transition hover:bg-brand-50 active:scale-[0.99]"
            >
              <Wand2 className="h-4 w-4" /> Generate a deck
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20"
            >
              <Upload className="h-4 w-4" /> Import JSON
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                void handleFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard icon={<Layers className="h-5 w-5" />} label="Decks" value={decks.length} />
        <StatCard icon={<BookOpen className="h-5 w-5" />} label="Total cards" value={totalCards} />
        <StatCard
          icon={<CalendarClock className="h-5 w-5" />}
          label="Due today"
          value={totalDue}
          accent="bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-300"
        />
        <StatCard
          icon={<Flame className="h-5 w-5" />}
          label={streak === 1 ? 'day streak' : 'day streak'}
          value={streak}
          accent="bg-orange-50 text-orange-500 dark:bg-orange-950/60 dark:text-orange-300"
        />
      </section>

      {/* Decks header */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">Your decks</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {decks.length === 0
                ? 'Nothing here yet — generate your first deck.'
                : `${totalDue} card${totalDue === 1 ? '' : 's'} ready for review.`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64 sm:flex-none">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search decks…"
                aria-label="Search decks"
                className={`${inputClass} pl-9`}
              />
            </div>
            {decks.length > 0 && (
              <button
                type="button"
                onClick={onExportAll}
                title="Export all decks"
                aria-label="Export all decks"
                className={btnSecondary}
              >
                <Download className="h-4 w-4" />
                <span className="hidden md:inline">Export all</span>
              </button>
            )}
          </div>
        </div>

        {decks.length === 0 ? (
          <div className="animate-fade-up rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-violet-500 text-white shadow-lg shadow-brand-500/30">
              <Wand2 className="h-8 w-8" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
              Create your first AI deck
            </h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
              Give it a topic like “Photosynthesis” or paste your study notes. Pick a difficulty and
              card count, and the AI writes the flashcards for you.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <button type="button" onClick={onNewDeck} className={btnPrimary}>
                <Plus className="h-4 w-4" /> New deck
              </button>
              <button type="button" onClick={() => fileRef.current?.click()} className={btnSecondary}>
                <Upload className="h-4 w-4" /> Import a deck
              </button>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
            <Search className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-3 text-sm font-medium text-slate-600 dark:text-slate-300">
              No decks match “{query}”.
            </p>
            <button
              type="button"
              onClick={() => setQuery('')}
              className="mt-2 text-sm font-semibold text-brand-600 hover:underline dark:text-brand-300"
            >
              Clear search
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((deck) => {
              const due = dueCount(deck.cards, now);
              return (
                <article
                  key={deck.id}
                  className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-brand-800"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-bold text-slate-900 dark:text-white">
                        {deck.name}
                      </h3>
                      <p className="mt-0.5 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
                        {deck.topic || 'Custom deck'}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        difficultyStyles[deck.difficulty]
                      }`}
                    >
                      {deck.difficulty}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      <BookOpen className="h-3.5 w-3.5" /> {deck.cards.length} cards
                    </span>
                    {due > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-brand-50 px-2 py-1 font-semibold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
                        <CalendarClock className="h-3.5 w-3.5" /> {due} due
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-1 font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        All caught up
                      </span>
                    )}
                  </div>

                  <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => onStudy(deck.id)}
                      disabled={deck.cards.length === 0}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Play className="h-3.5 w-3.5" /> Study
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuiz(deck.id)}
                      disabled={deck.cards.length === 0}
                      title="Quiz me"
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <ListChecks className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Quiz</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onManage(deck.id)}
                      title="Manage cards"
                      aria-label={`Manage cards in ${deck.name}`}
                      className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                    >
                      <PencilLine className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onExport(deck)}
                      title="Export deck"
                      aria-label={`Export ${deck.name}`}
                      className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                    >
                      <Download className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(deck)}
                      title="Delete deck"
                      aria-label={`Delete ${deck.name}`}
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete deck?"
        size="sm"
        footer={
          <>
            <button type="button" className={btnSecondary} onClick={() => setDeleteTarget(null)}>
              Cancel
            </button>
            <button
              type="button"
              className={btnDanger}
              onClick={() => {
                if (deleteTarget) onDelete(deleteTarget.id);
                setDeleteTarget(null);
              }}
            >
              <Trash2 className="h-4 w-4" /> Delete deck
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">
          <span className="font-semibold text-slate-900 dark:text-white">
            {deleteTarget?.name}
          </span>{' '}
          and its {deleteTarget?.cards.length ?? 0} cards will be permanently removed from this
          browser. Export a backup first if you may want it later.
        </p>
      </Modal>
    </div>
  );
}
