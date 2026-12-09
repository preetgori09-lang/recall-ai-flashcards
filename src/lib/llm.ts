import type {
  AppSettings,
  Difficulty,
  Flashcard,
  QuizQuestion,
  TutorAction,
} from '../types';
import { uid } from '../types';

export class LLMError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = 'LLMError';
  }
}

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

function endpoint(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '');
  if (!trimmed) throw new LLMError('API Base URL is empty. Open Settings and add it.');
  if (/\/chat\/completions$/.test(trimmed)) return trimmed;
  return `${trimmed}/chat/completions`;
}

/** Low-level OpenAI-compatible chat completion call. */
export async function chatCompletion(
  settings: AppSettings,
  messages: ChatMessage[],
  options: { temperature?: number; maxTokens?: number; timeoutMs?: number } = {},
): Promise<string> {
  if (!settings.apiKey.trim()) {
    throw new LLMError('No API key set. Open Settings and add your key.');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 60_000);

  let response: Response;
  try {
    response = await fetch(endpoint(settings.apiBaseUrl), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: settings.apiModel.trim() || 'gpt-4o-mini',
        messages,
        temperature: options.temperature ?? 0.7,
        max_tokens: options.maxTokens ?? 1500,
      }),
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new LLMError('The request timed out. Try again or check your API endpoint.');
    }
    throw new LLMError(
      'Could not reach the API. Check your internet connection and API Base URL.',
    );
  } finally {
    clearTimeout(timeout);
  }

  const bodyText = await response.text();

  if (!response.ok) {
    let detail = bodyText.slice(0, 300);
    try {
      const parsed = JSON.parse(bodyText) as {
        error?: { message?: string } | string;
        message?: string;
      };
      const err = parsed.error;
      detail =
        (typeof err === 'string' ? err : err?.message) ||
        parsed.message ||
        detail;
    } catch {
      // keep raw snippet
    }
    throw new LLMError(
      `API error ${response.status}: ${detail || 'Unknown error'}`,
      response.status,
    );
  }

  let data: any;
  try {
    data = JSON.parse(bodyText);
  } catch {
    throw new LLMError('The API returned a response that was not valid JSON.');
  }

  const content: unknown =
    data?.choices?.[0]?.message?.content ??
    data?.choices?.[0]?.text ??
    (typeof data?.output_text === 'string' ? data.output_text : undefined);

  if (typeof content !== 'string' || !content.trim()) {
    throw new LLMError('The model returned an empty response.');
  }
  return content.trim();
}

/**
 * Pull the first JSON value out of an LLM reply. Handles ```json fences,
 * preamble text, and trailing commentary that free models often add.
 */
export function extractJson<T>(raw: string): T {
  let text = raw.trim().replace(/^\uFEFF/, '');

  const fence = text.match(/```(?:json|jsonc|JSON)?\s*([\s\S]*?)```/);
  if (fence?.[1]) text = fence[1].trim();

  try {
    return JSON.parse(text) as T;
  } catch {
    // fall through to bracket scanning
  }

  const start = text.search(/[[{]/);
  if (start === -1) {
    throw new LLMError('The model did not return JSON. Try again or switch models.');
  }

  const open = text[start];
  const close = open === '[' ? ']' : '}';
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
    } else if (ch === '"') {
      inString = true;
    } else if (ch === open) {
      depth += 1;
    } else if (ch === close) {
      depth -= 1;
      if (depth === 0) {
        const candidate = text.slice(start, i + 1);
        try {
          return JSON.parse(candidate) as T;
        } catch {
          throw new LLMError('The model returned malformed JSON. Try again.');
        }
      }
    }
  }

  throw new LLMError('The model returned incomplete JSON. Try again.');
}

export interface GeneratedCard {
  front: string;
  back: string;
  hint: string;
}

function normalizeCards(input: unknown, count: number): GeneratedCard[] {
  const raw = input as any;
  const arr: unknown[] = Array.isArray(raw)
    ? raw
    : Array.isArray(raw?.cards)
      ? raw.cards
      : Array.isArray(raw?.flashcards)
        ? raw.flashcards
        : [];

  const cards: GeneratedCard[] = [];
  for (const item of arr) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    const front = typeof o.front === 'string' ? o.front.trim() : '';
    const back = typeof o.back === 'string' ? o.back.trim() : '';
    if (!front || !back) continue;
    cards.push({
      front,
      back,
      hint: typeof o.hint === 'string' ? o.hint.trim() : '',
    });
    if (cards.length >= count) break;
  }
  return cards;
}

export async function generateFlashcards(
  settings: AppSettings,
  params: { topic: string; notes: string; count: number; difficulty: Difficulty; deckName: string },
): Promise<GeneratedCard[]> {
  const source = params.notes.trim()
    ? `Study notes to turn into cards:\n"""\n${params.notes.trim().slice(0, 12000)}\n"""`
    : `Topic: ${params.topic.trim()}`;

  const system = [
    'You are an expert educator who writes high-quality spaced-repetition flashcards.',
    'Return ONLY a valid JSON array — no markdown, no code fences, no commentary.',
    `The array must contain exactly ${params.count} objects.`,
    'Every object must have exactly these string keys: "front", "back", "hint".',
    '"front" is a clear question or prompt. "back" is a concise, accurate answer.',
    '"hint" is one short nudge that does not give away the full answer (may be an empty string).',
    `Target difficulty: ${params.difficulty}.`,
    'Cover distinct ideas; do not repeat the same question. Use the same language as the source material.',
    'Example shape: [{"front":"What is osmosis?","back":"Movement of water across a semipermeable membrane from low to high solute concentration.","hint":"Think about water balancing solute levels."}]',
  ].join('\n');

  const user = `Deck name: ${params.deckName || params.topic || 'Study deck'}\n${source}`;

  const raw = await chatCompletion(
    settings,
    [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    { temperature: 0.7, maxTokens: 3500, timeoutMs: 90_000 },
  );

  const parsed = extractJson<unknown>(raw);
  const cards = normalizeCards(parsed, params.count);

  if (cards.length === 0) {
    throw new LLMError('The model reply did not contain any usable cards. Try again.');
  }
  return cards;
}

const TUTOR_INSTRUCTIONS: Record<TutorAction, string> = {
  simpler:
    'Explain the answer in the simplest possible terms, as if teaching a curious beginner. Use 2-3 short sentences and a tiny analogy if helpful.',
  example:
    'Give one vivid, concrete real-world example that makes this concept click. 2-3 short sentences.',
  mnemonic:
    'Create a memorable mnemonic, acronym, or short story that helps recall the answer. 2-3 short sentences. Bold the mnemonic itself.',
};

export async function tutorHelp(
  settings: AppSettings,
  action: TutorAction,
  card: Flashcard,
): Promise<string> {
  const raw = await chatCompletion(
    settings,
    [
      {
        role: 'system',
        content:
          'You are a friendly, concise study tutor. Answer in plain text (no markdown tables). Never mention that you are an AI.',
      },
      {
        role: 'user',
        content: [
          `Flashcard front: ${card.front}`,
          `Flashcard back: ${card.back}`,
          card.hint ? `Hint: ${card.hint}` : '',
          '',
          TUTOR_INSTRUCTIONS[action],
        ]
          .filter(Boolean)
          .join('\n'),
      },
    ],
    { temperature: 0.8, maxTokens: 350, timeoutMs: 45_000 },
  );
  return raw.replace(/^```[\s\S]*?```$/, (m) => m.replace(/```/g, '')).trim();
}

function normalizeQuiz(input: unknown, deckCards: Flashcard[]): QuizQuestion[] {
  const raw = input as any;
  const arr: unknown[] = Array.isArray(raw)
    ? raw
    : Array.isArray(raw?.questions)
      ? raw.questions
      : [];

  const questions: QuizQuestion[] = [];
  for (const item of arr) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    const question = typeof o.question === 'string' ? o.question.trim() : '';
    const options = Array.isArray(o.options)
      ? o.options.filter((x): x is string => typeof x === 'string').map((s) => s.trim())
      : [];
    const answerIndex = typeof o.answerIndex === 'number' ? o.answerIndex : -1;
    if (!question || options.length !== 4 || !Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex > 3) {
      continue;
    }
    if (new Set(options.map((s) => s.toLowerCase())).size !== 4) continue;

    questions.push({
      question,
      options,
      answerIndex,
      explanation:
        typeof o.explanation === 'string'
          ? o.explanation.trim()
          : deckCards.find((c) => c.front === question)?.back ?? '',
    });
    if (questions.length >= 20) break;
  }
  return questions;
}

function shuffled<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Build a quiz locally from the deck's own answers (offline fallback). */
export function buildLocalQuiz(deckCards: Flashcard[]): QuizQuestion[] {
  const cards = shuffled(deckCards).slice(0, 12);
  const allAnswers = Array.from(new Set(deckCards.map((c) => c.back.trim()).filter(Boolean)));
  const fillers = ['None of the above', 'All of the above', 'Not enough information', 'None of these answers'];

  return cards.map((card) => {
    const correct = card.back.trim();
    const pool = allAnswers.filter((a) => a !== correct);
    const distractors = shuffled(pool).slice(0, 3);

    // Pad with generic options when the deck is tiny; avoid duplicates.
    for (const filler of fillers) {
      if (distractors.length >= 3) break;
      if (filler.toLowerCase() !== correct.toLowerCase() && !distractors.includes(filler)) {
        distractors.push(filler);
      }
    }

    const options = shuffled([correct, ...distractors.slice(0, 3)]);
    return {
      question: card.front,
      options,
      answerIndex: options.indexOf(correct),
      explanation: card.hint ? `${correct} — Hint: ${card.hint}` : correct,
    };
  });
}

export async function generateQuiz(settings: AppSettings, deckCards: Flashcard[]): Promise<QuizQuestion[]> {
  if (!settings.apiKey.trim() || deckCards.length < 2) {
    return buildLocalQuiz(deckCards);
  }

  const cardList = deckCards
    .slice(0, 25)
    .map((c, i) => `${i + 1}. Front: ${c.front}\n   Back: ${c.back}`)
    .join('\n');

  const system = [
    'You are an exam writer creating multiple-choice questions from flashcards.',
    'Return ONLY a valid JSON array — no markdown, no code fences.',
    'Each object must have: "question" (string), "options" (array of exactly 4 strings),',
    '"answerIndex" (integer 0-3, index of the correct option), "explanation" (one short sentence).',
    'Test understanding, not trivia. Exactly one option must be correct. Keep options short and plausible.',
    'Write one question per flashcard, preserving the source language.',
  ].join('\n');

  try {
    const raw = await chatCompletion(
      settings,
      [
        { role: 'system', content: system },
        { role: 'user', content: `Flashcards:\n${cardList}` },
      ],
      { temperature: 0.6, maxTokens: 3500, timeoutMs: 90_000 },
    );
    const questions = normalizeQuiz(extractJson<unknown>(raw), deckCards);
    if (questions.length === 0) throw new LLMError('No usable questions in the reply.');
    return questions;
  } catch (err) {
    // Network/API failure shouldn't block studying: build questions locally.
    console.warn('Quiz generation fell back to local mode:', err);
    return buildLocalQuiz(deckCards);
  }
}

/** Create a deck-shaped card with SRS defaults from a generated card. */
export function toFlashcard(card: GeneratedCard): Flashcard {
  return {
    id: uid('c_'),
    front: card.front,
    back: card.back,
    hint: card.hint,
    interval: 0,
    easeFactor: 2.5,
    repetitions: 0,
    nextReview: Date.now(),
    lapses: 0,
    createdAt: Date.now(),
  };
}
