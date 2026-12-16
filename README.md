<div align="center">
  <img src="docs/banner.svg" alt="Recall AI — turn any topic into a study habit" width="100%" />
  <h1>🧠 Recall AI</h1>
  <p>
    <strong>Turn any topic into a study habit.</strong><br />
    AI flashcards, spaced repetition, quizzes and an on-card tutor — local-first, no account, no backend.
  </p>
  <p>
    <img alt="React 19" src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white" />
    <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" />
    <img alt="Vite 8" src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white" />
    <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind_CSS-4-38BDF8?logo=tailwindcss&logoColor=white" />
    <img alt="Local-first" src="https://img.shields.io/badge/local--first-100%25-8B5CF6" />
  </p>
  <p>
    <a href="#-quick-start"><strong>⚡ Quick start</strong></a> ·
    <a href="#-screenshots"><strong>📸 Screenshots</strong></a> ·
    <a href="#-ai-configuration"><strong>🔌 AI setup</strong></a>
  </p>
</div>

> [!TIP]
> **Stop rereading. Start recalling.** Paste a topic or your notes and Recall AI builds a deck, schedules every card with SM-2, quizzes you, and explains the hard parts on demand — powered by any OpenAI-compatible model.

## 📸 Screenshots

| 📊 Dashboard | 🎴 Study mode |
| :---: | :---: |
| ![Dashboard](docs/screenshots/dashboard-light.png) | ![Study mode](docs/screenshots/study-answer.png) |
| 🧪 **Quiz mode** | 🌙 **Dark mode** |
| ![Quiz mode](docs/screenshots/quiz.png) | ![Dark dashboard](docs/screenshots/dashboard-dark.png) |

<p align="center">
  <img src="docs/screenshots/mobile.png" width="270" alt="Recall AI dashboard on a phone" />
  <br />
  <sub>Responsive down to a 390 px viewport — study on the bus, not just at your desk.</sub>
</p>

## ✨ Why Recall AI?

- 🎯 **Active recall, not rereading** — every card forces you to retrieve the answer before you rate it.
- 🧠 **SM-2 spaced repetition** — cards come back right before you'd forget them, not on a fixed schedule.
- 🤖 **Your model, your key** — works with OpenAI, FreeLLMAPI, OpenRouter, Groq or any OpenAI-compatible endpoint.
- 🔒 **Private by default** — decks, reviews and keys live in your browser's localStorage.
- ⚡ **Zero setup** — no sign-up, no database, no server. Open the page and start studying.

## 🚀 Features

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
We also have a site!
https://recall-ai-flashcards.vercel.app/
## 🛠️ Tech stack

React 19 · TypeScript · Vite 8 · Tailwind CSS v4 (`@tailwindcss/vite`) · lucide-react · localStorage

## ⚡ Quick start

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

## 🔌 AI configuration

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

## 🎓 Using the app

1. **Create a deck** — click *Generate a deck*, pick a topic or notes, card count and difficulty. You can also create a blank deck and add cards manually.
2. **Study** — open a deck and press **Study**. Flip with a click or `Space`, then rate recall with `1`–`4`. Due counts update as you go.
3. **Quiz** — press **Quiz** for multiple-choice questions. Answer with `1`–`4` or `A`–`D`, then `Enter` for the next question.
4. **Manage cards** — edit text or hints, delete cards, or reset a deck's progress.
5. **Import/export** — use the buttons on the dashboard or in a deck. Imported decks are validated and normalized, so hand-edited JSON is fine.

### ⌨️ Keyboard shortcuts

| Key | Action |
| --- | --- |
| `Space` | Flip the card |
| `1` / `2` / `3` / `4` | Again / Hard / Good / Easy |
| `Escape` | Close a modal |

## 🧠 Spaced repetition

Each card stores an ease factor, interval, repetition count and next-review timestamp.

- **Again** — resets repetitions, schedules in 10 minutes and lowers ease.
- **Hard** — small interval increase, slightly lower ease.
- **Good** — normal SM-2 interval increase.
- **Easy** — larger increase and a small ease bonus.

Only cards whose `nextReview` has passed are shown in a normal study session; choose *Study all* when you want to review ahead. The dashboard streak counts consecutive days with at least one rated card.

## 🔐 Local data

All state lives in localStorage under:

- `recall.decks.v1` — decks, cards and scheduling state
- `recall.settings.v1` — API base URL, key, model, theme
- `recall.history.v1` — daily review counts for the streak

Use **Export all decks** for a backup before clearing browser data. Import accepts either a single deck object or `{ "decks": [...] }`.

## 📁 Project structure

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

## 📝 Notes

- AI-generated content can be wrong; verify important facts.
- The default FreeLLMAPI URL and model are editable in Settings — use whichever OpenAI-compatible router and model you have access to.
- No analytics, no telemetry, no cloud storage.
