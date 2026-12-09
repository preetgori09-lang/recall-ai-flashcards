import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  Download,
  ListChecks,
  PencilLine,
  Play,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { Deck, Flashcard } from '../types';
import { isDue } from '../lib/srs';
import {
  Modal,
  btnDanger,
  btnGhost,
  btnPrimary,
  btnSecondary,
  inputClass,
  labelClass,
} from './ui';

interface Props {
  deck: Deck;
  onBack: () => void;
  onStudy: () => void;
  onQuiz: () => void;
  onAddCard: (front: string, back: string, hint: string) => void;
  onUpdateCard: (card: Flashcard) => void;
  onDeleteCard: (cardId: string) => void;
  onResetProgress: () => void;
  onExport: () => void;
  notify: (kind: 'success' | 'error' | 'info', message: string) => void;
}

function dueLabel(card: Flashcard): string {
  if (isDue(card)) return card.lastReviewed ? 'Due now' : 'New';
  const diff = card.nextReview - Date.now();
  const days = Math.ceil(diff / 86_400_000);
  return days <= 1 ? 'Due tomorrow' : `Due in ${days}d`;
}

export function CardManager({
  deck,
  onBack,
  onStudy,
  onQuiz,
  onAddCard,
  onUpdateCard,
  onDeleteCard,
  onResetProgress,
  onExport,
  notify,
}: Props) {
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [hint, setHint] = useState('');
  const [editing, setEditing] = useState<Flashcard | null>(null);
  const [editFront, setEditFront] = useState('');
  const [editBack, setEditBack] = useState('');
  const [editHint, setEditHint] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Flashcard | null>(null);
  const [resetOpen, setResetOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return deck.cards;
    return deck.cards.filter(
      (c) =>
        c.front.toLowerCase().includes(q) ||
        c.back.toLowerCase().includes(q) ||
        c.hint.toLowerCase().includes(q),
    );
  }, [deck.cards, query]);

  const due = deck.cards.filter((c) => isDue(c)).length;

  const startEdit = (card: Flashcard) => {
    setEditing(card);
    setEditFront(card.front);
    setEditBack(card.back);
    setEditHint(card.hint);
  };

  const saveEdit = () => {
    if (!editing) return;
    if (!editFront.trim() || !editBack.trim()) {
      notify('error', 'A card needs both a front and a back.');
      return;
    }
    onUpdateCard({
      ...editing,
      front: editFront.trim(),
      back: editBack.trim(),
      hint: editHint.trim(),
    });
    setEditing(null);
    notify('success', 'Card updated.');
  };

  const addCard = () => {
    if (!front.trim() || !back.trim()) {
      notify('error', 'Add a question and an answer first.');
      return;
    }
    onAddCard(front, back, hint);
    setFront('');
    setBack('');
    setHint('');
    setAdding(false);
    notify('success', 'Card added to the deck.');
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <button
          type="button"
          onClick={onBack}
          className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 transition hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Back to decks
        </button>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{deck.name}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {deck.difficulty}
              </span>
              <span>{deck.cards.length} cards</span>
              <span aria-hidden>·</span>
              <span className={due > 0 ? 'font-semibold text-brand-600 dark:text-brand-300' : ''}>
                {due} due
              </span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onStudy} disabled={deck.cards.length === 0} className={btnPrimary}>
              <Play className="h-4 w-4" /> Study
            </button>
            <button type="button" onClick={onQuiz} disabled={deck.cards.length === 0} className={btnSecondary}>
              <ListChecks className="h-4 w-4" /> Quiz
            </button>
            <button
              type="button"
              onClick={onExport}
              className={btnSecondary}
              title="Export this deck"
              aria-label="Export this deck"
            >
              <Download className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setAdding((v) => !v)} className={adding ? btnSecondary : btnPrimary}>
          {adding ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {adding ? 'Cancel' : 'Add card'}
        </button>
        <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search cards…"
            aria-label="Search cards"
            className={`${inputClass} pl-9`}
          />
        </div>
        <button
          type="button"
          onClick={() => setResetOpen(true)}
          className={`${btnGhost} ml-auto`}
          disabled={deck.cards.length === 0}
          title="Reset spaced repetition progress"
        >
          <RotateCcw className="h-4 w-4" /> Reset progress
        </button>
      </div>

      {adding && (
        <div className="animate-fade-up space-y-3 rounded-2xl border border-brand-200 bg-brand-50/50 p-4 dark:border-brand-900/60 dark:bg-brand-950/30">
          <div>
            <label htmlFor="new-front" className={labelClass}>
              Front (question)
            </label>
            <textarea
              id="new-front"
              value={front}
              onChange={(e) => setFront(e.target.value)}
              placeholder="What is…?"
              className={`${inputClass} min-h-[70px] resize-y`}
            />
          </div>
          <div>
            <label htmlFor="new-back" className={labelClass}>
              Back (answer)
            </label>
            <textarea
              id="new-back"
              value={back}
              onChange={(e) => setBack(e.target.value)}
              placeholder="The answer…"
              className={`${inputClass} min-h-[70px] resize-y`}
            />
          </div>
          <div>
            <label htmlFor="new-hint" className={labelClass}>
              Hint <span className="normal-case">(optional)</span>
            </label>
            <input
              id="new-hint"
              value={hint}
              onChange={(e) => setHint(e.target.value)}
              placeholder="A small nudge…"
              className={inputClass}
            />
          </div>
          <div className="flex justify-end">
            <button type="button" onClick={addCard} className={btnPrimary}>
              <Plus className="h-4 w-4" /> Add to deck
            </button>
          </div>
        </div>
      )}

      {deck.cards.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-950/60 dark:text-brand-300">
            <Plus className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">No cards yet</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            Add your first card manually, or create a new AI-generated deck from the dashboard.
          </p>
          <button type="button" onClick={() => setAdding(true)} className={`${btnPrimary} mt-4`}>
            <Plus className="h-4 w-4" /> Add a card
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
          No cards match “{query}”.
        </p>
      ) : (
        <ul className="space-y-2.5">
          {filtered.map((card, i) => {
            const isNew = !card.lastReviewed;
            return (
              <li
                key={card.id}
                className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-brand-200 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-brand-900"
              >
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-[11px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-snug text-slate-900 dark:text-white">
                      {card.front}
                    </p>
                    <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                      {card.back}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${
                          isDue(card)
                            ? 'bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                            : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        <CalendarClock className="h-3 w-3" /> {dueLabel(card)}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        EF {card.easeFactor.toFixed(2)}
                      </span>
                      {isNew && (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                          New
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => startEdit(card)}
                      title="Edit card"
                      aria-label="Edit card"
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                    >
                      <PencilLine className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(card)}
                      title="Delete card"
                      aria-label="Delete card"
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Edit modal */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Edit card"
        footer={
          <>
            <button type="button" className={btnSecondary} onClick={() => setEditing(null)}>
              Cancel
            </button>
            <button type="button" className={btnPrimary} onClick={saveEdit}>
              Save changes
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="edit-front" className={labelClass}>
              Front (question)
            </label>
            <textarea
              id="edit-front"
              value={editFront}
              onChange={(e) => setEditFront(e.target.value)}
              className={`${inputClass} min-h-[90px] resize-y`}
            />
          </div>
          <div>
            <label htmlFor="edit-back" className={labelClass}>
              Back (answer)
            </label>
            <textarea
              id="edit-back"
              value={editBack}
              onChange={(e) => setEditBack(e.target.value)}
              className={`${inputClass} min-h-[90px] resize-y`}
            />
          </div>
          <div>
            <label htmlFor="edit-hint" className={labelClass}>
              Hint
            </label>
            <input
              id="edit-hint"
              value={editHint}
              onChange={(e) => setEditHint(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
      </Modal>

      {/* Delete modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete card?"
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
                if (deleteTarget) onDeleteCard(deleteTarget.id);
                setDeleteTarget(null);
              }}
            >
              <Trash2 className="h-4 w-4" /> Delete card
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">
          “{deleteTarget?.front}” will be permanently removed from this deck.
        </p>
      </Modal>

      {/* Reset modal */}
      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset study progress?"
        size="sm"
        footer={
          <>
            <button type="button" className={btnSecondary} onClick={() => setResetOpen(false)}>
              Cancel
            </button>
            <button
              type="button"
              className={btnDanger}
              onClick={() => {
                onResetProgress();
                setResetOpen(false);
                notify('success', 'Study progress reset. All cards are due now.');
              }}
            >
              <RotateCcw className="h-4 w-4" /> Reset progress
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Every card in this deck will be due for review again and its interval, ease factor and
          review count will be reset. The cards themselves are kept.
        </p>
      </Modal>
    </div>
  );
}
