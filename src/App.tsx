import { useCallback, useEffect, useRef, useState } from 'react';
import { Layers, Moon, Plus, Settings, Sun } from 'lucide-react';
import type { AppSettings, Deck, Rating, StudyHistory } from './types';
import { todayKey, uid } from './types';
import { createCard, computeStreak, scheduleCard } from './lib/srs';
import {
  downloadJson,
  loadDecks,
  loadHistory,
  loadSettings,
  normalizeImportedDeck,
  saveDecks,
  saveHistory,
  saveSettings,
} from './lib/storage';
import { Dashboard } from './components/Dashboard';
import { DeckCreator } from './components/DeckCreator';
import { StudyView } from './components/StudyView';
import { QuizView } from './components/QuizView';
import { CardManager } from './components/CardManager';
import { SettingsModal } from './components/SettingsModal';
import { Toasts, type ToastMessage } from './components/Toasts';

type View =
  | { name: 'dashboard' }
  | { name: 'create' }
  | { name: 'study'; deckId: string }
  | { name: 'quiz'; deckId: string }
  | { name: 'cards'; deckId: string };

function useNow(intervalMs = 60_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'deck'
  );
}

export default function App() {
  const [decks, setDecks] = useState<Deck[]>(() => loadDecks());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [history, setHistory] = useState<StudyHistory>(() => loadHistory());
  const [view, setView] = useState<View>({ name: 'dashboard' });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastId = useRef(0);
  const now = useNow();

  const notify = useCallback(
    (kind: ToastMessage['kind'], message: string) => {
      const id = ++toastId.current;
      setToasts((prev) => [...prev.slice(-3), { id, kind, message }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5000);
    },
    [],
  );

  useEffect(() => {
    saveDecks(decks);
  }, [decks]);

  useEffect(() => {
    saveSettings(settings);
    document.documentElement.classList.toggle('dark', settings.darkMode);
  }, [settings]);

  useEffect(() => {
    saveHistory(history);
  }, [history]);

  // Each screen starts at the top, like a normal page navigation.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);

  // If the active deck disappears (deleted), return to the dashboard.
  useEffect(() => {
    if (view.name !== 'dashboard' && view.name !== 'create') {
      if (!decks.some((d) => d.id === view.deckId)) setView({ name: 'dashboard' });
    }
  }, [decks, view]);

  const recordStudy = useCallback((count: number) => {
    if (count <= 0) return;
    const key = todayKey();
    setHistory((prev) => ({ ...prev, [key]: (prev[key] ?? 0) + count }));
  }, []);

  const streak = computeStreak(history);

  const activeDeck =
    view.name !== 'dashboard' && view.name !== 'create'
      ? decks.find((d) => d.id === view.deckId)
      : undefined;

  // ----- Deck actions -----
  const handleCreateDeck = (deck: Deck) => {
    setDecks((prev) => [deck, ...prev]);
    notify(
      'success',
      deck.cards.length > 0
        ? `Generated “${deck.name}” with ${deck.cards.length} cards.`
        : `Created “${deck.name}”. Add some cards to get started.`,
    );
    setView(
      deck.cards.length > 0
        ? { name: 'study', deckId: deck.id }
        : { name: 'cards', deckId: deck.id },
    );
  };

  const handleDeleteDeck = (deckId: string) => {
    setDecks((prev) => prev.filter((d) => d.id !== deckId));
    notify('info', 'Deck deleted.');
  };

  const handleRate = (deckId: string, cardId: string, rating: Rating) => {
    setDecks((prev) =>
      prev.map((deck) =>
        deck.id === deckId
          ? {
              ...deck,
              updatedAt: Date.now(),
              cards: deck.cards.map((card) =>
                card.id === cardId ? scheduleCard(card, rating) : card,
              ),
            }
          : deck,
      ),
    );
    recordStudy(1);
  };

  const handleAddCard = (deckId: string, front: string, back: string, hint: string) => {
    const card = createCard(front, back, hint);
    setDecks((prev) =>
      prev.map((deck) =>
        deck.id === deckId
          ? { ...deck, cards: [...deck.cards, card], updatedAt: Date.now() }
          : deck,
      ),
    );
  };

  const handleUpdateCard = (deckId: string, card: Deck['cards'][number]) => {
    setDecks((prev) =>
      prev.map((deck) =>
        deck.id === deckId
          ? {
              ...deck,
              updatedAt: Date.now(),
              cards: deck.cards.map((c) => (c.id === card.id ? card : c)),
            }
          : deck,
      ),
    );
  };

  const handleDeleteCard = (deckId: string, cardId: string) => {
    setDecks((prev) =>
      prev.map((deck) =>
        deck.id === deckId
          ? { ...deck, cards: deck.cards.filter((c) => c.id !== cardId), updatedAt: Date.now() }
          : deck,
      ),
    );
    notify('info', 'Card deleted.');
  };

  const handleResetProgress = (deckId: string) => {
    setDecks((prev) =>
      prev.map((deck) =>
        deck.id === deckId
          ? {
              ...deck,
              updatedAt: Date.now(),
              cards: deck.cards.map((card) => ({
                ...card,
                interval: 0,
                easeFactor: 2.5,
                repetitions: 0,
                nextReview: Date.now(),
                lapses: 0,
                lastReviewed: undefined,
              })),
            }
          : deck,
      ),
    );
  };

  // ----- Export / import -----
  const handleExport = (deck: Deck) => {
    downloadJson(`${slugify(deck.name)}.json`, deck);
    notify('success', `Exported “${deck.name}”.`);
  };

  const handleExportAll = () => {
    downloadJson('recall-all-decks.json', {
      app: 'Recall AI',
      version: 1,
      exportedAt: new Date().toISOString(),
      decks,
    });
    notify('success', `Exported all ${decks.length} decks.`);
  };

  const handleImport = (data: unknown) => {
    try {
      const raw = data as any;
      const entries: unknown[] = Array.isArray(raw?.decks)
        ? raw.decks
        : Array.isArray(data) && data.every((item) => item && typeof item === 'object' && 'cards' in item)
          ? data
          : [data];

      const imported = entries.map((entry) => normalizeImportedDeck(entry));
      setDecks((prev) => [...imported, ...prev]);
      notify(
        'success',
        imported.length === 1
          ? `Imported “${imported[0].name}” (${imported[0].cards.length} cards).`
          : `Imported ${imported.length} decks.`,
      );
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not import that file.');
    }
  };

  const goDashboard = () => setView({ name: 'dashboard' });

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[70] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-brand-700"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/80 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/80">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={goDashboard}
            className="group flex items-center gap-2.5 rounded-xl p-1 text-left transition hover:opacity-90"
            title="Go to dashboard"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-violet-600 text-white shadow-md shadow-brand-500/30">
              <Layers className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-sm font-extrabold leading-tight tracking-tight text-slate-900 dark:text-white">
                Recall AI
              </span>
              <span
                aria-hidden="true"
                className="hidden text-[10px] font-medium uppercase tracking-widest text-slate-500 dark:text-slate-400 sm:block"
              >
                Flashcards that think
              </span>
            </span>
          </button>

          <div className="flex items-center gap-1.5">
            {view.name === 'dashboard' && (
              <button
                type="button"
                onClick={() => setView({ name: 'create' })}
                className="mr-1 hidden items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-700 sm:inline-flex"
              >
                <Plus className="h-4 w-4" /> New deck
              </button>
            )}
            <button
              type="button"
              onClick={() => setSettings((prev) => ({ ...prev, darkMode: !prev.darkMode }))}
              aria-label={settings.darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              title={settings.darkMode ? 'Light mode' : 'Dark mode'}
              className="rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              {settings.darkMode ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Open API settings"
              title="API settings"
              className="rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <Settings className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {view.name === 'dashboard' && (
          <Dashboard
            decks={decks}
            now={now}
            streak={streak}
            onNewDeck={() => setView({ name: 'create' })}
            onStudy={(deckId) => setView({ name: 'study', deckId })}
            onQuiz={(deckId) => setView({ name: 'quiz', deckId })}
            onManage={(deckId) => setView({ name: 'cards', deckId })}
            onDelete={handleDeleteDeck}
            onExport={handleExport}
            onExportAll={handleExportAll}
            onImport={handleImport}
            notify={notify}
          />
        )}

        {view.name === 'create' && (
          <DeckCreator
            settings={settings}
            onBack={goDashboard}
            onCreate={handleCreateDeck}
            onNeedSettings={() => setSettingsOpen(true)}
          />
        )}

        {view.name === 'study' && activeDeck && (
          <StudyView
            key={`study-${activeDeck.id}`}
            deck={activeDeck}
            settings={settings}
            onRate={(cardId, rating) => handleRate(activeDeck.id, cardId, rating)}
            onBack={goDashboard}
            onManage={() => setView({ name: 'cards', deckId: activeDeck.id })}
            onNeedSettings={() => setSettingsOpen(true)}
            notify={notify}
          />
        )}

        {view.name === 'quiz' && activeDeck && (
          <QuizView
            key={`quiz-${activeDeck.id}`}
            deck={activeDeck}
            settings={settings}
            onBack={goDashboard}
            onManage={() => setView({ name: 'cards', deckId: activeDeck.id })}
            onCompleted={recordStudy}
          />
        )}

        {view.name === 'cards' && activeDeck && (
          <CardManager
            key={`cards-${activeDeck.id}`}
            deck={activeDeck}
            onBack={goDashboard}
            onStudy={() => setView({ name: 'study', deckId: activeDeck.id })}
            onQuiz={() => setView({ name: 'quiz', deckId: activeDeck.id })}
            onAddCard={(front, back, hint) => handleAddCard(activeDeck.id, front, back, hint)}
            onUpdateCard={(card) => handleUpdateCard(activeDeck.id, card)}
            onDeleteCard={(cardId) => handleDeleteCard(activeDeck.id, cardId)}
            onResetProgress={() => handleResetProgress(activeDeck.id)}
            onExport={() => handleExport(activeDeck)}
            notify={notify}
          />
        )}
      </main>

      <footer className="border-t border-slate-200/70 py-5 dark:border-slate-800">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-1 px-4 text-center text-[11px] text-slate-500 dark:text-slate-400 sm:flex-row sm:px-6">
          <p>Recall AI · decks, progress and keys stay in this browser.</p>
          <p>AI-generated content can be wrong — verify important facts.</p>
        </div>
      </footer>

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onSave={(next) => {
          setSettings(next);
          notify('success', 'Settings saved.');
        }}
      />

      <Toasts toasts={toasts} onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))} />
    </div>
  );
}
