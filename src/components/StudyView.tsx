import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  Brain,
  CalendarCheck2,
  Globe2,
  Layers,
  Lightbulb,
  Loader2,
  PartyPopper,
  PencilLine,
  RotateCcw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { AppSettings, Deck, Flashcard, Rating, TutorAction } from '../types';
import { formatInterval, isDue, previewIntervals } from '../lib/srs';
import { tutorHelp } from '../lib/llm';
import { btnGhost, btnPrimary, btnSecondary } from './ui';

interface Props {
  deck: Deck;
  settings: AppSettings;
  onRate: (cardId: string, rating: Rating) => void;
  onBack: () => void;
  onManage: () => void;
  onNeedSettings: () => void;
  notify: (kind: 'success' | 'error' | 'info', message: string) => void;
}

const ratingConfig: {
  rating: Rating;
  label: string;
  hint: string;
  key: string;
  className: string;
}[] = [
  {
    rating: 'again',
    label: 'Again',
    hint: 'Forgot it',
    key: '1',
    className:
      'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-900/50',
  },
  {
    rating: 'hard',
    label: 'Hard',
    hint: 'Struggled',
    key: '2',
    className:
      'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-amber-900/50',
  },
  {
    rating: 'good',
    label: 'Good',
    hint: 'Got it',
    key: '3',
    className:
      'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-900/50',
  },
  {
    rating: 'easy',
    label: 'Easy',
    hint: 'Too easy',
    key: '4',
    className:
      'border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 dark:border-sky-900/60 dark:bg-sky-950/50 dark:text-sky-300 dark:hover:bg-sky-900/50',
  },
];

const tutorActions: { action: TutorAction; label: string; icon: ReactNode }[] = [
  { action: 'simpler', label: 'Explain simpler', icon: <Lightbulb className="h-3.5 w-3.5" /> },
  { action: 'example', label: 'Real-world example', icon: <Globe2 className="h-3.5 w-3.5" /> },
  { action: 'mnemonic', label: 'Create mnemonic', icon: <Brain className="h-3.5 w-3.5" /> },
];

function relativeDue(nextReview: number): string {
  const diff = nextReview - Date.now();
  if (diff <= 0) return 'now';
  const minutes = Math.round(diff / 60_000);
  if (minutes < 60) return `in ${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `in ${hours}h`;
  const days = Math.round(hours / 24);
  return `in ${days}d`;
}

export function StudyView({
  deck,
  settings,
  onRate,
  onBack,
  onManage,
  onNeedSettings,
  notify,
}: Props) {
  const dueCards = useMemo(
    () =>
      deck.cards
        .filter((c) => isDue(c))
        .sort((a, b) => a.nextReview - b.nextReview),
    // Session queue is intentionally captured once per mounted deck.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [deck.id],
  );

  const [queue, setQueue] = useState<Flashcard[]>(dueCards);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [results, setResults] = useState<Rating[]>([]);
  const [ai, setAi] = useState<{ loading: boolean; text?: string; error?: string } | null>(null);

  const current = queue[index];
  const finished = queue.length > 0 && index >= queue.length;

  useEffect(() => {
    setFlipped(false);
    setShowHint(false);
    setAi(null);
  }, [index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'Space') {
        if (!current) return;
        e.preventDefault();
        setFlipped((f) => !f);
        return;
      }
      if (!flipped || !current) return;
      const map: Record<string, Rating> = { '1': 'again', '2': 'hard', '3': 'good', '4': 'easy' };
      const rating = map[e.key];
      if (rating) {
        e.preventDefault();
        handleRate(rating);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // handleRate is stable enough for this session-scoped handler.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flipped, current, index]);

  const handleRate = (rating: Rating) => {
    if (!current) return;
    onRate(current.id, rating);
    setResults((prev) => [...prev, rating]);
    setFlipped(false);
    setShowHint(false);
    setAi(null);
    setIndex((i) => i + 1);
  };

  const askTutor = async (action: TutorAction) => {
    if (!current) return;
    if (!settings.apiKey.trim()) {
      notify('info', 'Add your API key to use the AI tutor.');
      onNeedSettings();
      return;
    }
    setAi({ loading: true });
    try {
      const text = await tutorHelp(settings, action, current);
      setAi({ loading: false, text });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'The AI tutor could not respond.';
      setAi({ loading: false, error: message });
      notify('error', message);
    }
  };

  const startSession = (cards: Flashcard[]) => {
    setQueue(cards);
    setIndex(0);
    setResults([]);
    setFlipped(false);
    setShowHint(false);
    setAi(null);
  };

  const studyAll = () => startSession(deck.cards);
  const studyDueAgain = () => {
    const due = deck.cards.filter((c) => isDue(c));
    startSession(due.length > 0 ? due : deck.cards);
  };

  const counts = useMemo(() => {
    const tally: Record<Rating, number> = { again: 0, hard: 0, good: 0, easy: 0 };
    results.forEach((r) => {
      tally[r] += 1;
    });
    return tally;
  }, [results]);

  // ---------- Empty / caught-up ----------
  if (queue.length === 0) {
    const nextDue =
      deck.cards.length > 0
        ? Math.min(...deck.cards.map((c) => c.nextReview))
        : Date.now();
    return (
      <div className="mx-auto max-w-lg py-8 text-center">
        <button
          type="button"
          onClick={onBack}
          className="mb-8 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 transition hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Back to decks
        </button>
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-emerald-400 to-teal-500 text-white shadow-lg shadow-emerald-500/30">
          <PartyPopper className="h-10 w-10" />
        </div>
        <h1 className="mt-5 text-2xl font-bold text-slate-900 dark:text-white">
          You're all caught up
        </h1>
        <p className="mx-auto mt-2 max-w-sm text-sm text-slate-500 dark:text-slate-400">
          No cards in <span className="font-semibold">{deck.name}</span> are due right now.
          {deck.cards.length > 0 && ` The next review is ${relativeDue(nextDue)}.`}
        </p>
        <div className="mt-6 flex flex-col items-center justify-center gap-2 sm:flex-row">
          {deck.cards.length > 0 && (
            <button type="button" onClick={studyAll} className={btnPrimary}>
              <Layers className="h-4 w-4" /> Study all {deck.cards.length} cards
            </button>
          )}
          <button type="button" onClick={onManage} className={btnSecondary}>
            <PencilLine className="h-4 w-4" /> Manage cards
          </button>
          <button type="button" onClick={onBack} className={btnGhost}>
            Back
          </button>
        </div>
      </div>
    );
  }

  // ---------- Session complete ----------
  if (finished) {
    const accuracy = results.length
      ? Math.round(((counts.good + counts.easy) / results.length) * 100)
      : 0;
    const remainingDue = deck.cards.filter((c) => isDue(c)).length;

    return (
      <div className="mx-auto max-w-xl py-6">
        <div className="animate-fade-up rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-brand-500 to-violet-500 text-white shadow-lg shadow-brand-500/30">
            <Trophy className="h-10 w-10" />
          </div>
          <h1 className="mt-5 text-2xl font-bold text-slate-900 dark:text-white">
            Session complete!
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            You reviewed {results.length} card{results.length === 1 ? '' : 's'} in{' '}
            <span className="font-semibold">{deck.name}</span>.
          </p>

          <div className="mt-6 grid grid-cols-4 gap-2">
            {ratingConfig.map(({ rating, label }) => (
              <div
                key={rating}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60"
              >
                <p className="text-xl font-bold text-slate-900 dark:text-white">{counts[rating]}</p>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {label}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-800 dark:bg-brand-950/50 dark:text-brand-200">
            <span className="font-bold">{accuracy}%</span> felt solid (Good + Easy)
            {remainingDue > 0 ? ` · ${remainingDue} card${remainingDue === 1 ? '' : 's'} still due` : ''}
          </div>

          <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
            <button type="button" onClick={studyDueAgain} className={btnPrimary}>
              <RotateCcw className="h-4 w-4" /> Keep studying
            </button>
            <button type="button" onClick={onBack} className={btnSecondary}>
              <ArrowLeft className="h-4 w-4" /> Back to decks
            </button>
          </div>
        </div>
        <p className="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">
          Spaced repetition keeps scheduling cards at the moment you're about to forget them.
        </p>
      </div>
    );
  }

  // ---------- Active card ----------
  const intervals = previewIntervals(current);
  const progress = Math.round((index / queue.length) * 100);
  const remaining = queue.length - index;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 transition hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" /> {deck.name}
        </button>
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <CalendarCheck2 className="h-3.5 w-3.5" />
          {remaining} left in this session
        </div>
      </div>

      <div className="mb-4">
        <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
          <span>
            Card {index + 1} of {queue.length}
          </span>
          <span>{progress}%</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-brand-500 to-violet-500 transition-all duration-300"
            style={{ width: `${Math.max(progress, 3)}%` }}
          />
        </div>
      </div>

      {/* 3D flip card */}
      <div
        className="perspective-1200 w-full cursor-pointer select-none"
        onClick={() => setFlipped((f) => !f)}
        role="button"
        tabIndex={0}
        aria-label={flipped ? 'Flashcard answer. Press Space to flip.' : 'Flashcard question. Press Space to flip.'}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.code === 'Space') {
            e.preventDefault();
            setFlipped((f) => !f);
          }
        }}
      >
        <div
          className={`preserve-3d relative h-[360px] transition-transform duration-500 ease-out sm:h-[400px] ${
            flipped ? 'rotate-y-180' : ''
          }`}
        >
          {/* Front */}
          <div className="backface-hidden absolute inset-0 flex flex-col rounded-3xl border border-slate-200 bg-white p-6 shadow-lg shadow-slate-900/5 dark:border-slate-700 dark:bg-slate-900 sm:p-8">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-brand-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-brand-600 dark:bg-brand-950/60 dark:text-brand-300">
                Question
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">Tap or press Space</span>
            </div>
            <div className="flex flex-1 items-center justify-center overflow-y-auto px-2 py-4">
              <p className="text-center text-xl font-semibold leading-snug text-slate-900 dark:text-white sm:text-2xl">
                {current.front}
              </p>
            </div>
            <div className="flex min-h-[44px] items-center justify-center">
              {current.hint && !showHint && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowHint(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                >
                  <Lightbulb className="h-3.5 w-3.5" /> Show hint
                </button>
              )}
              {current.hint && showHint && (
                <p className="rounded-xl bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                  {current.hint}
                </p>
              )}
            </div>
          </div>

          {/* Back */}
          <div className="backface-hidden absolute inset-0 rotate-y-180 flex flex-col overflow-hidden rounded-3xl border border-brand-200 bg-gradient-to-b from-white to-brand-50/50 p-6 shadow-lg shadow-slate-900/5 dark:border-brand-800 dark:from-slate-900 dark:to-brand-950/30 sm:p-8">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                Answer
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">{current.repetitions > 0 ? `Reviewed ${current.repetitions}×` : 'New card'}</span>
            </div>

            <div className="mt-3 max-h-[150px] flex-1 overflow-y-auto pr-1">
              <p className="text-lg font-semibold leading-snug text-slate-900 dark:text-white sm:text-xl">
                {current.back}
              </p>
              {current.hint && (
                <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">Hint:</span>{' '}
                  {current.hint}
                </p>
              )}
            </div>

            {/* AI tutor */}
            <div
              className="mt-3 border-t border-slate-200/70 pt-3 dark:border-slate-700/70"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex flex-wrap gap-1.5">
                {tutorActions.map(({ action, label, icon }) => (
                  <button
                    key={action}
                    type="button"
                    onClick={() => void askTutor(action)}
                    disabled={ai?.loading}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white/80 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 disabled:cursor-wait disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:border-brand-700 dark:hover:bg-brand-950/50 dark:hover:text-brand-200"
                  >
                    {icon}
                    {label}
                  </button>
                ))}
              </div>
              {ai && (
                <div className="mt-2 max-h-[88px] overflow-y-auto rounded-xl bg-white/80 px-3 py-2 text-xs leading-relaxed text-slate-700 shadow-sm dark:bg-slate-950/50 dark:text-slate-200">
                  {ai.loading ? (
                    <span className="inline-flex items-center gap-2 text-slate-500 dark:text-slate-400">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Thinking…
                    </span>
                  ) : ai.error ? (
                    <span className="text-rose-600 dark:text-rose-300">{ai.error}</span>
                  ) : (
                    <span className="whitespace-pre-wrap">{ai.text}</span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Rating */}
      <div className="mt-5">
        {flipped ? (
          <div className="animate-pop">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                How well did you recall it?
              </p>
              <span className="hidden text-[11px] text-slate-500 dark:text-slate-400 sm:inline">
                Keys 1–4 to rate
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {ratingConfig.map(({ rating, label, hint, key, className }) => (
                <button
                  key={rating}
                  type="button"
                  onClick={() => handleRate(rating)}
                  className={`flex flex-col items-center rounded-xl border px-1 py-2.5 text-center transition active:scale-[0.98] ${className}`}
                >
                  <span className="text-sm font-bold">{label}</span>
                  <span className="mt-0.5 text-[10px] font-medium opacity-70">{hint}</span>
                  <span className="mt-1 rounded-full bg-white/70 px-1.5 py-0.5 text-[10px] font-semibold opacity-80 dark:bg-black/20">
                    {intervals[rating]}
                  </span>
                  <span className="sr-only">Press {key}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white/60 px-4 py-3.5 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-400">
            <Sparkles className="h-4 w-4 text-brand-400" />
            Flip the card to reveal the answer and rate yourself
          </div>
        )}
      </div>

      <p className="mt-3 text-center text-[11px] text-slate-500 dark:text-slate-400">
        <kbd className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-sans text-[10px] dark:border-slate-600 dark:bg-slate-800">
          Space
        </kbd>{' '}
        flip ·{' '}
        <kbd className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-sans text-[10px] dark:border-slate-600 dark:bg-slate-800">
          1
        </kbd>
        –
        <kbd className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-sans text-[10px] dark:border-slate-600 dark:bg-slate-800">
          4
        </kbd>{' '}
        rate
      </p>
    </div>
  );
}
