import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  ListChecks,
  Loader2,
  PencilLine,
  RotateCcw,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import type { AppSettings, Deck, QuizQuestion } from '../types';
import { generateQuiz } from '../lib/llm';
import { btnPrimary, btnSecondary } from './ui';

interface Props {
  deck: Deck;
  settings: AppSettings;
  onBack: () => void;
  onManage: () => void;
  onCompleted: (answered: number) => void;
}

const optionLetters = ['A', 'B', 'C', 'D'];

export function QuizView({ deck, settings, onBack, onManage, onCompleted }: Props) {
  const [questions, setQuestions] = useState<QuizQuestion[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [answers, setAnswers] = useState<{ chosen: number; correct: boolean }[]>([]);
  const [finished, setFinished] = useState(false);
  const [round, setRound] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    setQuestions(null);
    setIndex(0);
    setSelected(null);
    setAnswers([]);
    setFinished(false);

    generateQuiz(settings, deck.cards)
      .then((qs) => {
        if (!alive) return;
        if (qs.length === 0) {
          setError('This deck needs at least one card with an answer to build a quiz.');
        } else {
          setQuestions(qs);
        }
      })
      .catch((err) => {
        if (alive) setError(err instanceof Error ? err.message : 'Could not build the quiz.');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deck.id, round]);

  const current = questions?.[index];
  const score = useMemo(() => answers.filter((a) => a.correct).length, [answers]);

  const choose = (optionIndex: number) => {
    if (!current || selected !== null) return;
    setSelected(optionIndex);
    setAnswers((prev) => [
      ...prev,
      { chosen: optionIndex, correct: optionIndex === current.answerIndex },
    ]);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (finished || !current) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (selected === null) {
        const map: Record<string, number> = {
          '1': 0,
          '2': 1,
          '3': 2,
          '4': 3,
          a: 0,
          b: 1,
          c: 2,
          d: 3,
        };
        const pick = map[e.key.toLowerCase()];
        if (pick !== undefined) choose(pick);
      } else if (e.key === 'Enter') {
        next();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, current, finished, index]);

  const next = () => {
    if (!questions) return;
    if (index + 1 >= questions.length) {
      setFinished(true);
      onCompleted(answers.length || questions.length);
      return;
    }
    setIndex((i) => i + 1);
    setSelected(null);
  };

  const retry = () => setRound((r) => r + 1);

  if (loading) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center justify-center py-20 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-brand-500 to-violet-500 text-white shadow-lg shadow-brand-500/30">
          <Sparkles className="h-8 w-8 animate-pulse" />
        </div>
        <h2 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
          Writing your quiz…
        </h2>
        <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
          The AI is drafting four options per card. Without an API key it falls back to a local quiz
          from your deck.
        </p>
        <Loader2 className="mt-5 h-6 w-6 animate-spin text-brand-500" />
      </div>
    );
  }

  if (error || !questions || questions.length === 0) {
    return (
      <div className="mx-auto max-w-xl py-10 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
          <XCircle className="h-8 w-8" />
        </div>
        <h2 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
          Couldn't build the quiz
        </h2>
        <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
          {error ?? 'No questions were generated.'}
        </p>
        <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
          <button type="button" onClick={retry} className={btnPrimary}>
            <RotateCcw className="h-4 w-4" /> Try again
          </button>
          <button type="button" onClick={onBack} className={btnSecondary}>
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
        </div>
      </div>
    );
  }

  if (finished) {
    const total = questions.length;
    const pct = Math.round((score / total) * 100);
    const missed = questions
      .map((q, i) => ({ q, a: answers[i] }))
      .filter(({ a }) => a && !a.correct)
      .slice(0, 4);

    const message =
      pct >= 90
        ? 'Outstanding — you own this deck.'
        : pct >= 70
          ? 'Nice work. A little review and it’s locked in.'
          : pct >= 50
            ? 'Good start — review the missed cards next.'
            : 'Plenty of room to grow. Study the deck, then retry.';

    return (
      <div className="mx-auto max-w-2xl space-y-5 py-2">
        <div className="animate-fade-up rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-lg shadow-amber-500/30">
            <Trophy className="h-8 w-8" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-white">Quiz complete</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{message}</p>

          <div
            className="mx-auto mt-6 flex h-32 w-32 items-center justify-center rounded-full"
            style={{
              background: `conic-gradient(#6366f1 ${pct * 3.6}deg, #e2e8f0 ${pct * 3.6}deg)`,
            }}
          >
            <div className="flex h-[104px] w-[104px] flex-col items-center justify-center rounded-full bg-white dark:bg-slate-900">
              <span className="text-3xl font-extrabold text-slate-900 dark:text-white">{pct}%</span>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {score}/{total} correct
              </span>
            </div>
          </div>

          <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
            <button type="button" onClick={retry} className={btnPrimary}>
              <RotateCcw className="h-4 w-4" /> New quiz
            </button>
            <button type="button" onClick={onBack} className={btnSecondary}>
              <ArrowLeft className="h-4 w-4" /> Back to decks
            </button>
            <button type="button" onClick={onManage} className={btnSecondary}>
              <PencilLine className="h-4 w-4" /> Manage cards
            </button>
          </div>
        </div>

        {missed.length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
              Review these ({missed.length})
            </h2>
            <ul className="space-y-3">
              {missed.map(({ q }, i) => (
                <li key={i} className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60">
                  <p className="font-medium text-slate-800 dark:text-slate-100">{q.question}</p>
                  <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-300">
                    Correct: {q.options[q.answerIndex]}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  const progress = Math.round((index / questions.length) * 100);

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
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
            <ListChecks className="h-3.5 w-3.5" /> Quiz
          </span>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {score}/{answers.length} correct
          </span>
        </div>
      </div>

      <div className="mb-4">
        <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
          <span>
            Question {index + 1} of {questions.length}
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

      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7">
        <p className="text-lg font-semibold leading-snug text-slate-900 dark:text-white sm:text-xl">
          {current?.question}
        </p>

        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          {current?.options.map((option, i) => {
            const isCorrect = i === current.answerIndex;
            const isChosen = selected === i;
            const revealed = selected !== null;

            let style =
              'border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:bg-brand-50/50 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-200 dark:hover:border-brand-700 dark:hover:bg-brand-950/30';
            if (revealed && isCorrect) {
              style =
                'border-emerald-400 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-100';
            } else if (revealed && isChosen) {
              style =
                'border-rose-400 bg-rose-50 text-rose-900 dark:border-rose-700 dark:bg-rose-950/50 dark:text-rose-100';
            } else if (revealed) {
              style =
                'border-slate-200 bg-white text-slate-400 opacity-60 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-500';
            }

            return (
              <button
                key={i}
                type="button"
                disabled={revealed}
                onClick={() => choose(i)}
                className={`flex items-start gap-3 rounded-xl border px-3.5 py-3 text-left text-sm font-medium transition ${style}`}
              >
                <span
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-[11px] font-bold ${
                    revealed
                      ? isCorrect
                        ? 'border-emerald-400 bg-emerald-500 text-white'
                        : isChosen
                          ? 'border-rose-400 bg-rose-500 text-white'
                          : 'border-slate-300 text-slate-400 dark:border-slate-600'
                      : 'border-slate-300 text-slate-500 dark:border-slate-600 dark:text-slate-400'
                  }`}
                >
                  {revealed && isCorrect ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : revealed && isChosen ? (
                    <XCircle className="h-4 w-4" />
                  ) : (
                    optionLetters[i]
                  )}
                </span>
                <span className="leading-snug">{option}</span>
              </button>
            );
          })}
        </div>

        {selected !== null && (
          <div
            className={`animate-pop mt-5 rounded-2xl border px-4 py-3 ${
              selected === current?.answerIndex
                ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-900/60 dark:bg-emerald-950/40'
                : 'border-rose-200 bg-rose-50 dark:border-rose-900/60 dark:bg-rose-950/40'
            }`}
          >
            <p
              className={`flex items-center gap-2 text-sm font-bold ${
                selected === current?.answerIndex
                  ? 'text-emerald-800 dark:text-emerald-200'
                  : 'text-rose-800 dark:text-rose-200'
              }`}
            >
              {selected === current?.answerIndex ? (
                <>
                  <CheckCircle2 className="h-4 w-4" /> Correct!
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4" /> Not quite
                </>
              )}
            </p>
            {current?.explanation && (
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {current.explanation}
              </p>
            )}
            <div className="mt-3 flex justify-end">
              <button type="button" onClick={next} className={btnPrimary}>
                {index + 1 >= questions.length ? 'See results' : 'Next question'}
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="mt-3 text-center text-[11px] text-slate-500 dark:text-slate-400">
        Keys 1–4 (or A–D) select an answer · Enter continues
      </p>
    </div>
  );
}
