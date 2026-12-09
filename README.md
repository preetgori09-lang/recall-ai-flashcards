# Recall AI — Smart Flashcards

An AI-powered study app that turns a topic or your own notes into a flashcard deck, then keeps you reviewing with spaced repetition, quizzes and an on-card AI tutor. Everything runs in the browser — no backend, no account.

## Features

- **AI deck generation** from a topic or pasted notes — 5, 10, 15 or 20 cards at Beginner, Intermediate or Advanced difficulty.
- **3D flip study mode** with keyboard shortcuts and a simplified SM-2 scheduler.
- **Four ratings** — Again, Hard, Good, Easy — each showing the next review interval before you press it.
- **AI tutor on every card** — Explain simpler, Real-world example, Create mnemonic.
- **Quiz mode** — AI-written multiple-choice questions with instant feedback and a final score. Falls back to a locally generated quiz from your deck if AI is unavailable.
- **Deck and card management** — create blank decks, add/edit/delete cards, and reset a deck's progress.
- **JSON import/export** — back up a single deck or all decks and restore them later.
- **Dashboard** — deck search, due counts, daily streak and study/quiz shortcuts.
- **Dark and light themes** that persist between sessions.
- **Responsive layout** tested down to a 390 px mobile viewport.

## Tech stack

React 19 · TypeScript · Vite 8 · Tailwind CSS v4 (`@tailwindcss/vite`) · lucide-react · localStorage

## Getting started

Requires Node.js 20+.

```bash
npm install
npm run dev
```

Open the printed local URL (usually `http://localhost:5173`).

Production build and preview:

```bash
npm run build
npm run preview
```

`npm run build` runs a strict TypeScript check first, so a broken build fails loudly.

## AI configuration

Open the gear icon in the header and fill in:

| Field | Default |
| --- | --- |
| API base URL | `https://freellmapi.com/v1` |
| API key | *(empty)* |
| Model name | `gpt-4o-mini` |

The endpoint must be **OpenAI-compatible** — the app calls `POST {baseUrl}/chat/completions`. Any router or provider that speaks that protocol works; if your URL already ends in `/chat/completions`, it is used as-is.

The key is stored only in your browser's localStorage and sent directly to the endpoint you configure. There is no server in between. If your provider blocks browser requests (CORS), use a router/proxy that allows them.

The **Test** button sends a tiny ping using the draft settings before you save.

If no API key is set (or a request fails), the app still works: deck generation explains what to fix, quizzes fall back to your cards, and the tutor shows the setup prompt.

## Using the app

1. **Create a deck** — click *Generate a deck*, pick a topic or notes, card count and difficulty. You can also create a blank deck and add cards manually.
2. **Study** — open a deck and press **Study**. Flip with a click or `Space`, then rate recall with `1`–`4`. Due counts update as you go.
3. **Quiz** — press **Quiz** for multiple-choice questions. Answer with `1`–`4` or `A`–`D`, then `Enter` for the next question.
4. **Manage cards** — edit text or hints, delete cards, or reset a deck's progress.
5. **Import/export** — use the buttons on the dashboard or in a deck. Imported decks are validated and normalized, so hand-edited JSON is fine.

### Keyboard shortcuts

| Key | Action |
| --- | --- |
| `Space` | Flip the card |
| `1` / `2` / `3` / `4` | Again / Hard / Good / Easy |
| `Escape` | Close a modal |

## Spaced repetition

Each card stores an ease factor, interval, repetition count and next-review timestamp.

- **Again** — resets repetitions, schedules in 10 minutes and lowers ease.
- **Hard** — small interval increase, slightly lower ease.
- **Good** — normal SM-2 interval increase.
- **Easy** — larger increase and a small ease bonus.

Only cards whose `nextReview` has passed are shown in a normal study session; choose *Study all* when you want to review ahead. The dashboard streak counts consecutive days with at least one rated card.

## Local data

All state lives in localStorage under:

- `recall.decks.v1` — decks, cards and scheduling state
- `recall.settings.v1` — API base URL, key, model, theme
- `recall.history.v1` — daily review counts for the streak

Use **Export all decks** for a backup before clearing browser data. Import accepts either a single deck object or `{ "decks": [...] }`.

## Project structure

```
.
├── index.html                 # Entry, pre-paint theme script
├── main.tsx                   # React root
├── vite.config.mjs            # React + Tailwind plugins
├── src/
│   ├── App.tsx                # State, routing between views, actions
│   ├── types.ts               # Deck/card/settings types + defaults
│   ├── index.css              # Tailwind v4 import, theme tokens, 3D flip
│   ├── lib/
│   │   ├── llm.ts             # fetch-based API, JSON extraction, prompts
│   │   ├── srs.ts             # SM-2 scheduling, due counts, streak
│   │   └── storage.ts         # localStorage, import normalization, download
│   └── components/
│       ├── Dashboard.tsx      # Hero, stats, deck grid, import/export
│       ├── DeckCreator.tsx    # Topic/notes generation + manual deck
│       ├── StudyView.tsx      # Flip card, ratings, AI tutor, summary
│       ├── QuizView.tsx       # MCQ flow, feedback, score
│       ├── CardManager.tsx    # Card CRUD, search, reset progress
│       ├── SettingsModal.tsx  # API config, theme, connection test
│       ├── Toasts.tsx         # Transient notifications
│       └── ui.tsx             # Buttons, inputs, modal, badges
└── dist/                      # Production build output
```

## Notes

- AI-generated content can be wrong; verify important facts.
- The default FreeLLMAPI URL and model are editable in Settings — use whichever OpenAI-compatible router and model you have access to.
- No analytics, no telemetry, no cloud storage.
