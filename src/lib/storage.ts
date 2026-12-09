import type { AppSettings, Deck, StudyHistory } from '../types';
import { DEFAULT_SETTINGS, uid } from '../types';

const DECKS_KEY = 'recall.decks.v1';
const SETTINGS_KEY = 'recall.settings.v1';
const HISTORY_KEY = 'recall.history.v1';

function safeParse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function loadDecks(): Deck[] {
  const data = safeParse<Deck[]>(localStorage.getItem(DECKS_KEY));
  if (!Array.isArray(data)) return [];
  return data.filter((d) => d && typeof d.id === 'string' && Array.isArray(d.cards));
}

export function saveDecks(decks: Deck[]): void {
  try {
    localStorage.setItem(DECKS_KEY, JSON.stringify(decks));
  } catch {
    // Storage can be full or blocked (private mode) — fail silently.
  }
}

export function loadSettings(): AppSettings {
  const data = safeParse<Partial<AppSettings>>(localStorage.getItem(SETTINGS_KEY));
  if (!data || typeof data !== 'object') return { ...DEFAULT_SETTINGS };
  return {
    apiKey: typeof data.apiKey === 'string' ? data.apiKey : '',
    apiBaseUrl:
      typeof data.apiBaseUrl === 'string' && data.apiBaseUrl.trim()
        ? data.apiBaseUrl
        : DEFAULT_SETTINGS.apiBaseUrl,
    apiModel:
      typeof data.apiModel === 'string' && data.apiModel.trim()
        ? data.apiModel
        : DEFAULT_SETTINGS.apiModel,
    darkMode: Boolean(data.darkMode),
  };
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function loadHistory(): StudyHistory {
  const data = safeParse<StudyHistory>(localStorage.getItem(HISTORY_KEY));
  if (!data || typeof data !== 'object') return {};
  return data;
}

export function saveHistory(history: StudyHistory): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  } catch {
    // ignore
  }
}

/** Accepts a deck exported by this app (or a bare array of cards) and returns a safe deck. */
export function normalizeImportedDeck(input: unknown): Deck {
  const raw = input as Record<string, unknown>;
  const rawCards = Array.isArray(raw?.cards)
    ? raw.cards
    : Array.isArray(input)
      ? input
      : null;

  if (!rawCards) throw new Error('This file does not look like a deck (missing "cards").');

  const deckId = uid('d_');
  const cards = rawCards
    .map((c) => c as Record<string, unknown>)
    .filter((c) => c && typeof c.front === 'string' && typeof c.back === 'string')
    .map((c) => ({
      id: uid('c_'),
      front: String(c.front),
      back: String(c.back),
      hint: typeof c.hint === 'string' ? c.hint : '',
      interval: typeof c.interval === 'number' ? c.interval : 0,
      easeFactor: typeof c.easeFactor === 'number' ? c.easeFactor : 2.5,
      repetitions: typeof c.repetitions === 'number' ? c.repetitions : 0,
      nextReview: typeof c.nextReview === 'number' ? c.nextReview : Date.now(),
      lapses: typeof c.lapses === 'number' ? c.lapses : 0,
      lastReviewed: typeof c.lastReviewed === 'number' ? c.lastReviewed : undefined,
      createdAt: typeof c.createdAt === 'number' ? c.createdAt : Date.now(),
    }));

  if (cards.length === 0) throw new Error('No valid cards were found in this file.');

  return {
    id: deckId,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : 'Imported deck',
    topic: typeof raw.topic === 'string' ? raw.topic : '',
    difficulty:
      raw.difficulty === 'Intermediate' || raw.difficulty === 'Advanced'
        ? raw.difficulty
        : 'Beginner',
    cards,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

export function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
