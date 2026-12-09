import type { Flashcard, Rating } from '../types';
import { uid } from '../types';

const DAY_MS = 24 * 60 * 60 * 1000;
const AGAIN_MS = 10 * 60 * 1000;

export function createCard(front: string, back: string, hint = ''): Flashcard {
  return {
    id: uid('c_'),
    front: front.trim(),
    back: back.trim(),
    hint: hint.trim(),
    interval: 0,
    easeFactor: 2.5,
    repetitions: 0,
    nextReview: Date.now(),
    lapses: 0,
    createdAt: Date.now(),
  };
}

/** Simplified SM-2 scheduling. Returns the updated card. */
export function scheduleCard(card: Flashcard, rating: Rating, now = Date.now()): Flashcard {
  let { interval, easeFactor, repetitions } = card;
  let nextReview: number;

  switch (rating) {
    case 'again':
      repetitions = 0;
      interval = 0;
      easeFactor = Math.max(1.3, easeFactor - 0.2);
      nextReview = now + AGAIN_MS;
      break;
    case 'hard':
      repetitions = Math.max(1, repetitions);
      interval = interval <= 0 ? 1 : Math.max(1, Math.round(interval * 1.2));
      easeFactor = Math.max(1.3, easeFactor - 0.15);
      nextReview = now + interval * DAY_MS;
      break;
    case 'easy':
      easeFactor = Math.min(2.8, easeFactor + 0.15);
      interval = repetitions === 0 ? 3 : Math.max(1, Math.round(interval * easeFactor * 1.3));
      repetitions += 1;
      nextReview = now + interval * DAY_MS;
      break;
    case 'good':
    default:
      if (repetitions === 0) interval = 1;
      else if (repetitions === 1) interval = 3;
      else interval = Math.max(1, Math.round(interval * easeFactor));
      repetitions += 1;
      nextReview = now + interval * DAY_MS;
      break;
  }

  return {
    ...card,
    interval,
    easeFactor: Number(easeFactor.toFixed(2)),
    repetitions,
    nextReview,
    lapses: card.lapses + (rating === 'again' ? 1 : 0),
    lastReviewed: now,
  };
}

export function isDue(card: Flashcard, now = Date.now()): boolean {
  return card.nextReview <= now;
}

export function dueCount(cards: Flashcard[], now = Date.now()): number {
  return cards.reduce((n, c) => n + (isDue(c, now) ? 1 : 0), 0);
}

export function formatInterval(days: number): string {
  if (days <= 0) return '10m';
  if (days === 1) return '1d';
  if (days < 30) return `${days}d`;
  const months = Math.round(days / 30);
  return `${months}mo`;
}

/** Preview the interval each rating would produce (for button labels). */
export function previewIntervals(card: Flashcard): Record<Rating, string> {
  return {
    again: '10m',
    hard: formatInterval(scheduleCard(card, 'hard').interval),
    good: formatInterval(scheduleCard(card, 'good').interval),
    easy: formatInterval(scheduleCard(card, 'easy').interval),
  };
}

export function computeStreak(history: Record<string, number>, now = new Date()): number {
  let streak = 0;
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const keyFor = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  // If nothing studied today yet, allow the streak to stand on yesterday.
  if (!history[keyFor(cursor)]) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (history[keyFor(cursor)] > 0) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
