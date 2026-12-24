import { DEFAULT_CONFIG } from '../defaultConfig';
import type { PlayerScore, QuizConfig, SyncStatus } from '../types';

const CONFIG_STORAGE_KEY = 'baby_reveal_config_v3';
const SCORES_STORAGE_KEY = 'baby_reveal_scores_v1';
const SUPABASE_SETTINGS_KEY = 'baby_reveal_supabase_v1';
const COMPLETED_SESSION_KEY = 'baby_reveal_completed_session_v1';
const SHOW_PHOTOS_KEY = 'baby_reveal_show_photos_v1';

/**
 * Checks for ?images=true in the URL. When present, persists the flag in
 * localStorage and strips the query param cleanly from the browser address bar.
 */
export function resolveShowPhotosFlag(): boolean {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.get('images') === 'true') {
      localStorage.setItem(SHOW_PHOTOS_KEY, 'true');
      url.searchParams.delete('images');
      const cleanUrl = `${url.pathname}${url.search}${url.hash}`;
      window.history.replaceState({}, '', cleanUrl);
      return true;
    }
    return localStorage.getItem(SHOW_PHOTOS_KEY) === 'true';
  } catch {
    return false;
  }
}

export function readCompletedSession(): PlayerScore | null {
  try {
    const raw = localStorage.getItem(COMPLETED_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PlayerScore>;
    if (parsed && typeof parsed.playerName === 'string' && parsed.playerName.trim()) {
      return parsed as PlayerScore;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveCompletedSession(entry: PlayerScore): void {
  try {
    localStorage.setItem(COMPLETED_SESSION_KEY, JSON.stringify(entry));
  } catch {
    // ignore storage quota errors
  }
}

export function clearCompletedSession(): void {
  try {
    localStorage.removeItem(COMPLETED_SESSION_KEY);
  } catch {
    // ignore
  }
}

interface SupabaseCreds {
  url: string;
  anonKey: string;
}

export function getSupabaseCreds(): SupabaseCreds | null {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();
  if (envUrl && envKey) {
    return { url: envUrl.replace(/\/+$/, ''), anonKey: envKey };
  }

  try {
    const raw = localStorage.getItem(SUPABASE_SETTINGS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SupabaseCreds>;
    if (parsed.url && parsed.anonKey) {
      return { url: parsed.url.replace(/\/+$/, ''), anonKey: parsed.anonKey };
    }
  } catch {
    // ignore malformed storage
  }
  return null;
}

export function hasEnvSupabaseCreds(): boolean {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();
  return Boolean(envUrl && envKey);
}

export function saveLocalSupabaseCreds(url: string, anonKey: string): void {
  const trimmedUrl = url.trim().replace(/\/+$/, '');
  const trimmedKey = anonKey.trim();
  if (!trimmedUrl || !trimmedKey) {
    localStorage.removeItem(SUPABASE_SETTINGS_KEY);
    return;
  }
  localStorage.setItem(
    SUPABASE_SETTINGS_KEY,
    JSON.stringify({ url: trimmedUrl, anonKey: trimmedKey })
  );
}

function supabaseHeaders(anonKey: string, prefer?: string): HeadersInit {
  const headers: Record<string, string> = {
    apikey: anonKey,
    Authorization: `Bearer ${anonKey}`,
    'Content-Type': 'application/json',
  };
  if (prefer) {
    headers.Prefer = prefer;
  }
  return headers;
}

function normalizeConfig(input: Partial<QuizConfig> | null | undefined): QuizConfig {
  if (!input || !Array.isArray(input.questions) || input.questions.length === 0) {
    return DEFAULT_CONFIG;
  }
  return {
    ...DEFAULT_CONFIG,
    ...input,
    questions: input.questions.map((q, idx) => ({
      ...q,
      id: q.id || `q-${idx + 1}`,
      type: q.type === 'yes-no' ? 'yes-no' : 'multiple-choice',
      options: q.type === 'yes-no' ? ['Yes', 'No'] : q.options?.length ? q.options : ['Option A', 'Option B'],
      correctIndex:
        typeof q.correctIndex === 'number' && q.correctIndex >= 0
          ? q.correctIndex
          : 0,
    })),
    celebrationSlides: Array.isArray(input.celebrationSlides)
      ? input.celebrationSlides
      : DEFAULT_CONFIG.celebrationSlides,
    galleryPhotos: Array.isArray(input.galleryPhotos)
      ? input.galleryPhotos
      : DEFAULT_CONFIG.galleryPhotos,
  };
}

export function readLocalConfig(): QuizConfig | null {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return null;
    return normalizeConfig(JSON.parse(raw) as Partial<QuizConfig>);
  } catch {
    return null;
  }
}

export function saveLocalConfig(config: QuizConfig): void {
  localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
}

export function clearLocalConfig(): void {
  localStorage.removeItem(CONFIG_STORAGE_KEY);
  // Also clear server-side override if running with server.mjs
  void fetch('./api/config', { method: 'DELETE' }).catch(() => {});
}

export async function fetchPublishedConfig(): Promise<QuizConfig> {
  try {
    const res = await fetch(`./quiz-data.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return DEFAULT_CONFIG;
    const data = (await res.json()) as Partial<QuizConfig>;
    return normalizeConfig(data);
  } catch {
    return DEFAULT_CONFIG;
  }
}

export async function loadConfig(): Promise<{ config: QuizConfig; status: SyncStatus }> {
  const creds = getSupabaseCreds();

  if (creds) {
    try {
      const res = await fetch(
        `${creds.url}/rest/v1/quiz_config?id=eq.default&select=config,updated_at`,
        { headers: supabaseHeaders(creds.anonKey) }
      );
      if (res.ok) {
        const rows = (await res.json()) as Array<{ config: Partial<QuizConfig>; updated_at?: string }>;
        if (rows.length > 0 && rows[0].config) {
          const config = normalizeConfig(rows[0].config);
          saveLocalConfig(config);
          return {
            config,
            status: {
              mode: 'supabase',
              connected: true,
              lastSyncedAt: new Date().toISOString(),
            },
          };
        }
        const fallback = readLocalConfig() ?? (await fetchPublishedConfig());
        return {
          config: fallback,
          status: {
            mode: 'supabase',
            connected: true,
            lastSyncedAt: new Date().toISOString(),
          },
        };
      }
      const errText = await res.text();
      throw new Error(errText || `HTTP ${res.status}`);
    } catch (err) {
      const fallback = readLocalConfig() ?? (await fetchPublishedConfig());
      return {
        config: fallback,
        status: {
          mode: 'supabase',
          connected: false,
          error: err instanceof Error ? err.message : 'Unable to reach Supabase.',
        },
      };
    }
  }

  // Try shared backend API (persisted to data/quiz-config.json on disk)
  try {
    const res = await fetch(`./api/config?t=${Date.now()}`, { cache: 'no-store' });
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      const data = (await res.json()) as { config?: Partial<QuizConfig> | null };
      if (data?.config) {
        const config = normalizeConfig(data.config);
        saveLocalConfig(config);
        return {
          config,
          status: { mode: 'server', connected: true, lastSyncedAt: new Date().toISOString() },
        };
      }
      const published = await fetchPublishedConfig();
      return {
        config: published,
        status: { mode: 'server', connected: true, lastSyncedAt: new Date().toISOString() },
      };
    }
  } catch {
    // static-only host without /api — fall back smoothly
  }

  const local = readLocalConfig();
  if (local) {
    return { config: local, status: { mode: 'local', connected: true } };
  }
  const published = await fetchPublishedConfig();
  return { config: published, status: { mode: 'local', connected: true } };
}

export async function persistConfig(config: QuizConfig): Promise<SyncStatus> {
  saveLocalConfig(config);
  const creds = getSupabaseCreds();

  if (creds) {
    try {
      const res = await fetch(`${creds.url}/rest/v1/quiz_config?on_conflict=id`, {
        method: 'POST',
        headers: supabaseHeaders(creds.anonKey, 'resolution=merge-duplicates,return=minimal'),
        body: JSON.stringify({
          id: 'default',
          config,
          updated_at: new Date().toISOString(),
        }),
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `HTTP ${res.status}`);
      }
      return {
        mode: 'supabase',
        connected: true,
        lastSyncedAt: new Date().toISOString(),
      };
    } catch (err) {
      return {
        mode: 'supabase',
        connected: false,
        error: err instanceof Error ? err.message : 'Failed to sync config to Supabase.',
      };
    }
  }

  // Try shared backend API so all devices see Admin edits immediately
  try {
    const res = await fetch('./api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ config }),
    });
    if (res.ok) {
      return { mode: 'server', connected: true, lastSyncedAt: new Date().toISOString() };
    }
  } catch {
    // static-only host — localStorage saved already
  }

  return { mode: 'local', connected: true };
}

export function readLocalScores(): PlayerScore[] {
  try {
    const raw = localStorage.getItem(SCORES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PlayerScore[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalScores(scores: PlayerScore[]): void {
  localStorage.setItem(SCORES_STORAGE_KEY, JSON.stringify(scores));
}

export function sortScores(scores: PlayerScore[]): PlayerScore[] {
  return [...scores].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.nameGuessedFirstTry !== b.nameGuessedFirstTry) {
      return a.nameGuessedFirstTry ? -1 : 1;
    }
    if (a.nameAttempts !== b.nameAttempts) return a.nameAttempts - b.nameAttempts;
    return new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime();
  });
}

const FIRST_MESSAGE_SENTINEL = '__first_message__';

function mergeScoreAndMessageRows(rawScores: PlayerScore[]): PlayerScore[] {
  const realScores: PlayerScore[] = [];
  const latestMessageByTarget = new Map<string, { text: string; at: number }>();

  for (const row of rawScores) {
    const answers = Array.isArray(row.answers) ? row.answers : [];
    const msgEntry = answers.find((a) => a && a.questionId === FIRST_MESSAGE_SENTINEL);
    if (row.totalQuestions === 0 && msgEntry && typeof msgEntry.text === 'string') {
      const targetId = msgEntry.targetScoreId || row.id.replace(/^msg-/, '');
      const at = new Date(row.completedAt || 0).getTime();
      const prev = latestMessageByTarget.get(targetId);
      if (!prev || at >= prev.at) {
        latestMessageByTarget.set(targetId, { text: msgEntry.text.trim(), at });
      }
      continue;
    }

    const inlineMsg =
      typeof row.firstMessage === 'string' && row.firstMessage.trim()
        ? row.firstMessage.trim()
        : typeof msgEntry?.text === 'string' && msgEntry.text.trim()
        ? msgEntry.text.trim()
        : undefined;

    realScores.push({
      ...row,
      answers: answers.filter((a) => a && a.questionId !== FIRST_MESSAGE_SENTINEL),
      firstMessage: inlineMsg,
    });
  }

  return sortScores(
    realScores.map((s) => {
      const attached = latestMessageByTarget.get(s.id);
      if (attached && attached.text) {
        return { ...s, firstMessage: attached.text };
      }
      return s;
    })
  );
}

export async function loadScores(): Promise<{ scores: PlayerScore[]; status: SyncStatus }> {
  const creds = getSupabaseCreds();
  const localScores = readLocalScores();

  if (creds) {
    try {
      const res = await fetch(
        `${creds.url}/rest/v1/quiz_scores?select=id,player_name,score,total_questions,name_guessed_first_try,name_attempts,answers,completed_at&order=completed_at.desc&limit=500`,
        { headers: supabaseHeaders(creds.anonKey) }
      );
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `HTTP ${res.status}`);
      }
      const rows = (await res.json()) as Array<{
        id: string;
        player_name: string;
        score: number;
        total_questions: number;
        name_guessed_first_try: boolean;
        name_attempts: number;
        answers: PlayerScore['answers'];
        completed_at: string;
      }>;
      const cloudRaw: PlayerScore[] = rows.map((r) => ({
        id: r.id,
        playerName: r.player_name,
        score: r.score,
        totalQuestions: r.total_questions,
        nameGuessedFirstTry: Boolean(r.name_guessed_first_try),
        nameAttempts: r.name_attempts ?? 1,
        answers: Array.isArray(r.answers) ? r.answers : [],
        completedAt: r.completed_at,
        source: 'cloud',
      }));

      return {
        scores: mergeScoreAndMessageRows(cloudRaw),
        status: {
          mode: 'supabase',
          connected: true,
          lastSyncedAt: new Date().toISOString(),
        },
      };
    } catch (err) {
      return {
        scores: mergeScoreAndMessageRows(localScores),
        status: {
          mode: 'supabase',
          connected: false,
          error: err instanceof Error ? err.message : 'Unable to load cloud leaderboard.',
        },
      };
    }
  }

  // Try shared backend API (persisted to data/leaderboard.json on disk)
  try {
    const res = await fetch(`./api/scores?t=${Date.now()}`, { cache: 'no-store' });
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      const data = (await res.json()) as { scores?: PlayerScore[] };
      const serverScores = mergeScoreAndMessageRows(Array.isArray(data.scores) ? data.scores : []);
      saveLocalScores(serverScores);
      return {
        scores: serverScores,
        status: { mode: 'server', connected: true, lastSyncedAt: new Date().toISOString() },
      };
    }
  } catch {
    // static-only host without /api — fall back to localStorage
  }

  return {
    scores: mergeScoreAndMessageRows(localScores),
    status: { mode: 'local', connected: true },
  };
}

export async function saveScore(entry: PlayerScore): Promise<{ scores: PlayerScore[]; status: SyncStatus }> {
  const creds = getSupabaseCreds();

  if (creds) {
    const updatedLocal = sortScores([{ ...entry, source: 'local' }, ...readLocalScores()]);
    saveLocalScores(updatedLocal);
    try {
      const res = await fetch(`${creds.url}/rest/v1/quiz_scores`, {
        method: 'POST',
        headers: supabaseHeaders(creds.anonKey, 'return=minimal'),
        body: JSON.stringify({
          id: entry.id,
          player_name: entry.playerName,
          score: entry.score,
          total_questions: entry.totalQuestions,
          name_guessed_first_try: entry.nameGuessedFirstTry,
          name_attempts: entry.nameAttempts,
          answers: entry.answers,
          completed_at: entry.completedAt,
        }),
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `HTTP ${res.status}`);
      }
      return await loadScores();
    } catch (err) {
      return {
        scores: updatedLocal,
        status: {
          mode: 'supabase',
          connected: false,
          error: err instanceof Error ? err.message : 'Score saved locally only.',
        },
      };
    }
  }

  // Try shared backend API first
  try {
    const res = await fetch('./api/scores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    });
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      const data = (await res.json()) as { scores?: PlayerScore[] };
      const serverScores = sortScores(Array.isArray(data.scores) ? data.scores : []);
      saveLocalScores(serverScores);
      return {
        scores: serverScores,
        status: { mode: 'server', connected: true, lastSyncedAt: new Date().toISOString() },
      };
    }
  } catch {
    // static-only host fallback
  }

  const updatedLocal = sortScores([{ ...entry, source: 'local' }, ...readLocalScores()]);
  saveLocalScores(updatedLocal);
  return { scores: updatedLocal, status: { mode: 'local', connected: true } };
}

export async function saveFirstMessage(
  targetScore: PlayerScore,
  message: string
): Promise<{ scores: PlayerScore[]; status: SyncStatus }> {
  const cleaned = message.trim().slice(0, 300);
  const updatedScore: PlayerScore = { ...targetScore, firstMessage: cleaned };

  // Keep local session & local score cache updated immediately
  saveCompletedSession(updatedScore);
  const localUpdated = readLocalScores().map((s) =>
    s.id === targetScore.id ? { ...s, firstMessage: cleaned } : s
  );
  if (!localUpdated.some((s) => s.id === targetScore.id)) {
    localUpdated.unshift(updatedScore);
  }
  saveLocalScores(sortScores(localUpdated));

  const msgId = `msg-${targetScore.id}-${Date.now().toString(36)}`;
  const msgAnswers: PlayerScore['answers'] = [
    {
      questionId: FIRST_MESSAGE_SENTINEL,
      firstGuessIndex: -1,
      correctFirstTry: false,
      attempts: 0,
      text: cleaned,
      targetScoreId: targetScore.id,
    },
  ];
  const nowIso = new Date().toISOString();
  const creds = getSupabaseCreds();

  if (creds) {
    try {
      const res = await fetch(`${creds.url}/rest/v1/quiz_scores`, {
        method: 'POST',
        headers: supabaseHeaders(creds.anonKey, 'return=minimal'),
        body: JSON.stringify({
          id: msgId,
          player_name: targetScore.playerName,
          score: 0,
          total_questions: 0,
          name_guessed_first_try: false,
          name_attempts: 0,
          answers: msgAnswers,
          completed_at: nowIso,
        }),
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `HTTP ${res.status}`);
      }
      return await loadScores();
    } catch (err) {
      return {
        scores: sortScores(localUpdated),
        status: {
          mode: 'supabase',
          connected: false,
          error: err instanceof Error ? err.message : 'Message saved locally only.',
        },
      };
    }
  }

  // Try shared Node server API
  try {
    const res = await fetch('./api/scores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: msgId,
        playerName: targetScore.playerName,
        score: 0,
        totalQuestions: 0,
        nameGuessedFirstTry: false,
        nameAttempts: 0,
        answers: msgAnswers,
        completedAt: nowIso,
      }),
    });
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      const data = (await res.json()) as { scores?: PlayerScore[] };
      const merged = mergeScoreAndMessageRows(Array.isArray(data.scores) ? data.scores : []);
      saveLocalScores(merged);
      return {
        scores: merged,
        status: { mode: 'server', connected: true, lastSyncedAt: nowIso },
      };
    }
  } catch {
    // static-only host fallback
  }

  return { scores: sortScores(localUpdated), status: { mode: 'local', connected: true } };
}

export async function deleteScore(scoreId: string): Promise<{ scores: PlayerScore[]; status: SyncStatus }> {
  const creds = getSupabaseCreds();

  if (creds) {
    const updatedLocal = readLocalScores().filter((s) => s.id !== scoreId);
    saveLocalScores(updatedLocal);
    try {
      const res = await fetch(
        `${creds.url}/rest/v1/quiz_scores?id=eq.${encodeURIComponent(scoreId)}`,
        {
          method: 'DELETE',
          headers: supabaseHeaders(creds.anonKey),
        }
      );
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `HTTP ${res.status}`);
      }
      // Best-effort cleanup of companion message rows for this score
      void fetch(
        `${creds.url}/rest/v1/quiz_scores?id=like.${encodeURIComponent(`msg-${scoreId}%`)}`,
        {
          method: 'DELETE',
          headers: supabaseHeaders(creds.anonKey),
        }
      ).catch(() => {});
      return await loadScores();
    } catch (err) {
      return {
        scores: sortScores(updatedLocal),
        status: {
          mode: 'supabase',
          connected: false,
          error: err instanceof Error ? err.message : 'Could not delete from Supabase.',
        },
      };
    }
  }

  try {
    const res = await fetch(`./api/scores/${encodeURIComponent(scoreId)}`, {
      method: 'DELETE',
    });
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      const data = (await res.json()) as { scores?: PlayerScore[] };
      const serverScores = sortScores(Array.isArray(data.scores) ? data.scores : []);
      saveLocalScores(serverScores);
      return {
        scores: serverScores,
        status: { mode: 'server', connected: true, lastSyncedAt: new Date().toISOString() },
      };
    }
  } catch {
    // fallback below
  }

  const updatedLocal = readLocalScores().filter((s) => s.id !== scoreId);
  saveLocalScores(updatedLocal);
  return { scores: sortScores(updatedLocal), status: { mode: 'local', connected: true } };
}

export async function clearAllScores(): Promise<{ scores: PlayerScore[]; status: SyncStatus }> {
  saveLocalScores([]);
  const creds = getSupabaseCreds();

  if (creds) {
    try {
      const res = await fetch(`${creds.url}/rest/v1/quiz_scores?id=neq.__none__`, {
        method: 'DELETE',
        headers: supabaseHeaders(creds.anonKey),
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `HTTP ${res.status}`);
      }
      return {
        scores: [],
        status: { mode: 'supabase', connected: true, lastSyncedAt: new Date().toISOString() },
      };
    } catch (err) {
      return {
        scores: [],
        status: {
          mode: 'supabase',
          connected: false,
          error: err instanceof Error ? err.message : 'Could not clear cloud scores.',
        },
      };
    }
  }

  try {
    const res = await fetch('./api/scores', { method: 'DELETE' });
    if (res.ok) {
      return {
        scores: [],
        status: { mode: 'server', connected: true, lastSyncedAt: new Date().toISOString() },
      };
    }
  } catch {
    // static-only host fallback
  }

  return { scores: [], status: { mode: 'local', connected: true } };
}

export function exportScoresAsCsv(scores: PlayerScore[]): string {
  const header = ['Rank', 'Name', 'Score', 'Total Questions', 'Accuracy %', 'Name First Try', 'Name Attempts', 'First Message', 'Completed At'];
  const rows = sortScores(scores).map((s, i) => {
    const pct = s.totalQuestions ? Math.round((s.score / s.totalQuestions) * 100) : 0;
    const msg = (s.firstMessage ?? '').replace(/"/g, '""');
    return [
      i + 1,
      `"${s.playerName.replace(/"/g, '""')}"`,
      s.score,
      s.totalQuestions,
      `${pct}%`,
      s.nameGuessedFirstTry ? 'Yes' : 'No',
      s.nameAttempts,
      `"${msg}"`,
      `"${s.completedAt}"`,
    ].join(',');
  });
  return [header.join(','), ...rows].join('\n');
}
