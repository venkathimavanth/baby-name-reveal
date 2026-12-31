import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_CONFIG, PRIVATE_FAMILY_PHOTOS, STOCK_PLACEHOLDER_PHOTOS } from './defaultConfig';
import { AdminView } from './components/AdminView';
import { GalleryView } from './components/GalleryView';
import { Header } from './components/Header';
import { LeaderboardView } from './components/LeaderboardView';
import { QuizView } from './components/QuizView';
import { RevealView } from './components/RevealView';
import { WelcomeView } from './components/WelcomeView';
import {
  clearCompletedSession,
  loadConfig,
  loadScores,
  persistConfig,
  readCompletedSession,
  resolveShowPhotosFlag,
  saveCompletedSession,
  saveFirstMessage,
  saveScore,
} from './services/storage';
import type { AnswerRecord, AppView, PlayerScore, QuizConfig, SyncStatus } from './types';
import { generateId } from './utils/image';
import { musicBox } from './utils/musicBox';

export function App() {
  const [showRealPhotos] = useState<boolean>(() => resolveShowPhotosFlag());
  const [config, setConfig] = useState<QuizConfig>(DEFAULT_CONFIG);
  const [scores, setScores] = useState<PlayerScore[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({ mode: 'local', connected: true });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [view, setView] = useState<AppView>(() =>
    readCompletedSession() ? 'reveal' : 'welcome'
  );
  const [previousView, setPreviousView] = useState<AppView>(() =>
    readCompletedSession() ? 'reveal' : 'welcome'
  );
  const [playerName, setPlayerName] = useState(() => readCompletedSession()?.playerName ?? '');
  const [latestScore, setLatestScore] = useState<PlayerScore | null>(() => readCompletedSession());
  const [quizRunKey, setQuizRunKey] = useState(0);
  // Sound is ON by default; if the browser blocks autoplay before a gesture,
  // it starts automatically on the visitor's very first click/tap/keypress.
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [musicPlaying, setMusicPlaying] = useState(false);

  useEffect(() => {
    let active = true;

    const tryStart = async () => {
      const ok = await musicBox.start();
      if (active && ok) {
        setMusicPlaying(true);
      }
    };

    if (musicEnabled) {
      void tryStart();
    } else {
      musicBox.stop();
      setMusicPlaying(false);
    }

    const onFirstGesture = (e: Event) => {
      if (!musicEnabled || musicBox.isPlaying()) return;
      const target = e.target as HTMLElement | null;
      // Let the explicit mute toggle button handle its own click
      if (target?.closest?.('[data-music-toggle="true"]')) return;
      void tryStart();
    };

    window.addEventListener('pointerdown', onFirstGesture);
    window.addEventListener('keydown', onFirstGesture);

    return () => {
      active = false;
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    };
  }, [musicEnabled]);

  useEffect(() => {
    return () => {
      musicBox.stop();
    };
  }, []);

  const handleToggleMusic = async () => {
    if (musicEnabled && musicPlaying) {
      musicBox.stop();
      setMusicPlaying(false);
      setMusicEnabled(false);
    } else {
      setMusicEnabled(true);
      const started = await musicBox.start();
      setMusicPlaying(started);
    }
  };

  const refreshAll = useCallback(async () => {
    setRefreshing(true);
    const [cfgRes, scoreRes] = await Promise.all([loadConfig(), loadScores()]);
    setConfig(cfgRes.config);
    setScores(scoreRes.scores);
    setSyncStatus(
      cfgRes.status.mode === 'supabase' && !cfgRes.status.connected
        ? cfgRes.status
        : scoreRes.status
    );
    document.title = `${cfgRes.config.title} — Family Quiz & Gallery`;
    setRefreshing(false);
    setLoading(false);
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const hasCompletedQuiz = Boolean(latestScore);

  const navigate = (next: AppView) => {
    // Keep Gallery hidden until the guest has guessed the name and completed the quiz.
    // If the user already completed the quiz, clicking Home/Welcome sends them to the Reveal screen
    // until they explicitly choose "Let Another Guest Play".
    const target: AppView =
      next === 'gallery' && !hasCompletedQuiz
        ? 'welcome'
        : next === 'welcome' && hasCompletedQuiz
          ? 'reveal'
          : next;
    if (view !== target && (view === 'welcome' || view === 'reveal')) {
      setPreviousView(view);
    }
    setView(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartQuiz = (name: string) => {
    setPlayerName(name);
    setLatestScore(null);
    setQuizRunKey((k) => k + 1);
    if (musicEnabled && !musicPlaying) {
      void musicBox.start().then((ok) => {
        if (ok) setMusicPlaying(true);
      });
    }
    navigate('quiz');
  };

  const handleQuizComplete = async (result: {
    score: number;
    totalQuestions: number;
    nameGuessedFirstTry: boolean;
    nameAttempts: number;
    answers: AnswerRecord[];
  }) => {
    const entry: PlayerScore = {
      id: generateId('score'),
      playerName,
      score: result.score,
      totalQuestions: result.totalQuestions,
      nameGuessedFirstTry: result.nameGuessedFirstTry,
      nameAttempts: result.nameAttempts,
      answers: result.answers,
      completedAt: new Date().toISOString(),
    };

    saveCompletedSession(entry);
    setLatestScore(entry);
    setPreviousView('reveal');
    setView('reveal');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    const saved = await saveScore(entry);
    setScores(saved.scores);
    setSyncStatus(saved.status);
  };

  const handleSaveConfig = async (nextConfig: QuizConfig): Promise<SyncStatus> => {
    setConfig(nextConfig);
    document.title = `${nextConfig.title} — Family Quiz & Gallery`;
    const status = await persistConfig(nextConfig);
    setSyncStatus(status);
    return status;
  };

  const handleSaveFirstMessage = async (message: string) => {
    if (!latestScore) return;
    const updated = { ...latestScore, firstMessage: message.trim() };
    setLatestScore(updated);
    const saved = await saveFirstMessage(latestScore, message);
    setScores(saved.scores);
    setSyncStatus(saved.status);
  };

  // Keep slideshow and gallery showing the exact same photo set based on the saved ?images=true flag.
  const activePhotos = showRealPhotos ? PRIVATE_FAMILY_PHOTOS : STOCK_PLACEHOLDER_PHOTOS;
  const effectiveConfig: QuizConfig = {
    ...config,
    babyBirthMeta:
      config.babyBirthMeta?.includes('Born on a Sunday') || !config.babyBirthMeta
        ? DEFAULT_CONFIG.babyBirthMeta
        : config.babyBirthMeta,
    celebrationSlides: activePhotos,
    galleryPhotos: activePhotos,
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ivory text-ink-muted">
        <div className="text-center animate-fade-up">
          <p className="font-display text-3xl text-ink">Preparing your invitation…</p>
          <p className="mt-2 text-xs uppercase tracking-[0.2em] text-champagne-dark">
            Just a moment
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header
        title={config.title}
        currentView={view}
        onNavigate={navigate}
        hasScores={scores.length > 0}
        canViewGallery={hasCompletedQuiz}
        musicPlaying={musicPlaying}
        onToggleMusic={() => void handleToggleMusic()}
      />

      <main className="flex-1">
        {view === 'welcome' && (
          <WelcomeView
            config={config}
            totalScores={scores.length}
            lastPlayerName={playerName}
            onStart={handleStartQuiz}
            onOpenLeaderboard={() => navigate('leaderboard')}
          />
        )}

        {view === 'quiz' && (
          <QuizView
            key={quizRunKey}
            config={config}
            playerName={playerName}
            onComplete={handleQuizComplete}
            onQuit={() => navigate('welcome')}
          />
        )}

        {view === 'reveal' && (
          <RevealView
            config={effectiveConfig}
            latestScore={latestScore}
            scores={scores}
            onSaveMessage={handleSaveFirstMessage}
            onOpenGallery={() => navigate('gallery')}
            onOpenLeaderboard={() => navigate('leaderboard')}
            onPlayAgain={() => {
              clearCompletedSession();
              setPlayerName('');
              setLatestScore(null);
              setPreviousView('welcome');
              setView('welcome');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {view === 'gallery' && hasCompletedQuiz && (
          <GalleryView
            photos={effectiveConfig.galleryPhotos}
            babyName={effectiveConfig.babyName}
            onBack={() => navigate(previousView)}
          />
        )}

        {view === 'leaderboard' && (
          <LeaderboardView
            scores={scores}
            isRefreshing={refreshing}
            onRefresh={() => void refreshAll()}
            onBack={() => navigate(previousView)}
            onPlay={() => navigate('welcome')}
          />
        )}

        {view === 'admin' && (
          <AdminView
            config={config}
            scores={scores}
            syncStatus={syncStatus}
            onSaveConfig={handleSaveConfig}
            onScoresChange={(nextScores, nextStatus) => {
              setScores(nextScores);
              setSyncStatus(nextStatus);
            }}
            onSyncRefresh={refreshAll}
            onBack={() => navigate('welcome')}
          />
        )}
      </main>

      <footer className="mt-10 border-t border-border-warm/60 py-6 text-center text-xs text-ink-muted">
        <p className="font-display text-sm italic text-ink/70">
          Made with love for family &amp; friends
        </p>
      </footer>
    </div>
  );
}

export default App;
