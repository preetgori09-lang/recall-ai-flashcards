import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Loader2,
  Moon,
  RotateCcw,
  Server,
  Sparkles,
  Sun,
  XCircle,
} from 'lucide-react';
import type { AppSettings } from '../types';
import { DEFAULT_SETTINGS } from '../types';
import { chatCompletion } from '../lib/llm';
import { Modal, btnPrimary, btnSecondary, inputClass, labelClass } from './ui';

interface Props {
  open: boolean;
  settings: AppSettings;
  onClose: () => void;
  onSave: (settings: AppSettings) => void;
}

export function SettingsModal({ open, settings, onClose, onSave }: Props) {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    if (open) {
      setDraft(settings);
      setTestResult(null);
      setShowKey(false);
    }
  }, [open, settings]);

  const update = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setTestResult(null);
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const reply = await chatCompletion(
        draft,
        [
          { role: 'system', content: 'You are a connectivity test. Reply with exactly: OK' },
          { role: 'user', content: 'ping' },
        ],
        { maxTokens: 8, temperature: 0, timeoutMs: 30_000 },
      );
      setTestResult({ ok: true, message: `Connected — model replied "${reply.slice(0, 40)}"` });
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : 'Connection failed.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = () => {
    onSave({
      ...draft,
      apiBaseUrl: draft.apiBaseUrl.trim() || DEFAULT_SETTINGS.apiBaseUrl,
      apiModel: draft.apiModel.trim() || DEFAULT_SETTINGS.apiModel,
      apiKey: draft.apiKey.trim(),
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        <span className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-brand-500" /> AI settings
        </span>
      }
      subtitle="Bring your own OpenAI-compatible provider. Everything is stored in this browser."
      footer={
        <>
          <button type="button" className={btnSecondary} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={btnPrimary} onClick={handleSave}>
            Save settings
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <div>
          <label htmlFor="api-base" className={labelClass}>
            <span className="inline-flex items-center gap-1.5">
              <Link2 className="h-3.5 w-3.5" /> API base URL
            </span>
          </label>
          <input
            id="api-base"
            className={inputClass}
            value={draft.apiBaseUrl}
            onChange={(e) => update('apiBaseUrl', e.target.value)}
            placeholder="https://freellmapi.com/v1"
            spellCheck={false}
            autoComplete="off"
          />
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Defaults to the FreeLLMAPI endpoint. Must be OpenAI-compatible (ends with{' '}
            <code className="rounded bg-slate-100 px-1 py-0.5 dark:bg-slate-800">/v1</code> or{' '}
            <code className="rounded bg-slate-100 px-1 py-0.5 dark:bg-slate-800">/chat/completions</code>).
          </p>
        </div>

        <div>
          <label htmlFor="api-key" className={labelClass}>
            <span className="inline-flex items-center gap-1.5">
              <KeyRound className="h-3.5 w-3.5" /> API key
            </span>
          </label>
          <div className="relative">
            <input
              id="api-key"
              type={showKey ? 'text' : 'password'}
              className={`${inputClass} pr-11`}
              value={draft.apiKey}
              onChange={(e) => update('apiKey', e.target.value)}
              placeholder="sk-..."
              spellCheck={false}
              autoComplete="off"
            />
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              aria-label={showKey ? 'Hide API key' : 'Show API key'}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            The key is never sent anywhere except directly to your chosen API endpoint.
          </p>
        </div>

        <div>
          <label htmlFor="api-model" className={labelClass}>
            <span className="inline-flex items-center gap-1.5">
              <Server className="h-3.5 w-3.5" /> Model name
            </span>
          </label>
          <input
            id="api-model"
            className={inputClass}
            value={draft.apiModel}
            onChange={(e) => update('apiModel', e.target.value)}
            placeholder="gpt-4o-mini"
            list="model-suggestions"
            spellCheck={false}
            autoComplete="off"
          />
          <datalist id="model-suggestions">
            <option value="gpt-4o-mini" />
            <option value="gpt-4o" />
            <option value="gpt-4.1-mini" />
            <option value="meta-llama/llama-3.3-70b-instruct:free" />
            <option value="deepseek/deepseek-chat" />
          </datalist>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Use the exact model id supported by your router.
          </p>
        </div>

        <div>
          <span className={labelClass}>Appearance</span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => update('darkMode', false)}
              className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                !draft.darkMode
                  ? 'border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-500 dark:bg-brand-950/40 dark:text-brand-200'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Sun className="h-4 w-4" /> Light
            </button>
            <button
              type="button"
              onClick={() => update('darkMode', true)}
              className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                draft.darkMode
                  ? 'border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-500 dark:bg-brand-950/40 dark:text-brand-200'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Moon className="h-4 w-4" /> Dark
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950/40">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                Test connection
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sends a tiny request with your current draft settings.
              </p>
            </div>
            <button
              type="button"
              onClick={handleTest}
              disabled={testing || !draft.apiKey.trim()}
              className={btnSecondary}
            >
              {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {testing ? 'Testing…' : 'Test'}
            </button>
          </div>
          {testResult && (
            <div
              className={`mt-3 flex items-start gap-2 rounded-xl px-3 py-2 text-xs font-medium ${
                testResult.ok
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                  : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              ) : (
                <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              )}
              <span className="break-words">{testResult.message}</span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setDraft({ ...DEFAULT_SETTINGS, darkMode: draft.darkMode });
            setTestResult(null);
          }}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Reset API fields to defaults
        </button>
      </div>
    </Modal>
  );
}
