export type Difficulty = 'Beginner' | 'Intermediate' | 'Advanced';
export type Rating = 'again' | 'hard' | 'good' | 'easy';
export type TutorAction = 'simpler' | 'example' | 'mnemonic';

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  hint: string;
  /** SRS: days until next review (0 = review again in minutes) */
  interval: number;
  /** SRS: easiness factor (SM-2), clamped 1.3–2.8 */
  easeFactor: number;
  /** SRS: consecutive successful reviews */
  repetitions: number;
  /** SRS: epoch ms of next review */
  nextReview: number;
  lapses: number;
  lastReviewed?: number;
  createdAt: number;
}

export interface Deck {
  id: string;
  name: string;
  topic: string;
  difficulty: Difficulty;
  cards: Flashcard[];
  createdAt: number;
  updatedAt: number;
}

export interface AppSettings {
  apiKey: string;
  apiBaseUrl: string;
  apiModel: string;
  darkMode: boolean;
}

export type StudyHistory = Record<string, number>;

export interface QuizQuestion {
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export const DEFAULT_SETTINGS: AppSettings = {
  apiKey: '',
  apiBaseUrl: 'https://freellmapi.com/v1',
  apiModel: 'gpt-4o-mini',
  darkMode: false,
};

export const CARD_COUNT_OPTIONS = [5, 10, 15, 20] as const;
export const DIFFICULTIES: Difficulty[] = ['Beginner', 'Intermediate', 'Advanced'];

export function uid(prefix = ''): string {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function todayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
