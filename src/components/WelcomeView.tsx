import { useState, type FormEvent } from 'react';
import { ArrowRight, Award, Heart, Images, Sparkles } from 'lucide-react';
import type { QuizConfig } from '../types';

interface WelcomeViewProps {
  config: QuizConfig;
  totalScores: number;
  lastPlayerName: string;
  onStart: (playerName: string) => void;
  onOpenLeaderboard: () => void;
  onOpenGallery: () => void;
}

export function WelcomeView({
  config,
  totalScores,
  lastPlayerName,
  onStart,
  onOpenLeaderboard,
  onOpenGallery,
}: WelcomeViewProps) {
  const [name, setName] = useState(lastPlayerName);
  const [error, setError] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = name.trim();
    if (!cleaned) {
      setError('Please enter your name so we can record your score.');
      return;
    }
    setError('');
    onStart(cleaned);
  };

  return (
    <section className="mx-auto max-w-2xl px-4 py-8 sm:py-14 animate-fade-up">
      <div className="heirloom-card heirloom-frame rounded-3xl px-6 py-10 sm:px-12 sm:py-14 text-center">
        {/* Monogram / Crest */}
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full border border-champagne/60 bg-ivory text-champagne-dark shadow-inner">
          <Heart className="h-6 w-6 fill-champagne/20 stroke-[1.6]" />
        </div>

        <h1 className="font-display text-4xl sm:text-6xl font-medium tracking-tight text-ink leading-[1.08]">
          {config.title}
        </h1>

        <div className="ornament-divider mx-auto my-6 max-w-xs">
          <Sparkles className="h-3.5 w-3.5" />
        </div>

        <p className="mx-auto max-w-lg text-sm sm:text-base leading-relaxed text-ink-muted">
          {config.welcomeNote}
        </p>

        {/* Quick meta chips */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs text-ink-muted">
          <span className="rounded-full border border-border-warm bg-ivory px-3 py-1">
            {config.questions.length} Playful {config.questions.length === 1 ? 'Question' : 'Questions'}
          </span>
          <span className="rounded-full border border-border-warm bg-ivory px-3 py-1">
            Let’s see how well you know me
          </span>
        </div>

        {/* Name Entry Form */}
        <form onSubmit={handleSubmit} className="mx-auto mt-9 max-w-sm text-left">
          <label
            htmlFor="player-name"
            className="block text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted mb-2 text-center"
          >
            Enter Your Name to Play
          </label>
          <input
            id="player-name"
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError('');
            }}
            placeholder="What should I call you?"
            maxLength={40}
            autoComplete="name"
            className="w-full rounded-xl border border-border-warm bg-ivory px-4 py-3.5 text-center text-base text-ink placeholder:text-ink-muted/60 outline-none transition focus:border-sage focus:bg-cream focus:ring-4 focus:ring-sage/10"
          />
          {error && (
            <p className="mt-2 text-center text-xs font-medium text-blush">{error}</p>
          )}

          <button
            type="submit"
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-sage px-6 py-3.5 text-sm font-semibold tracking-wide text-cream shadow-sm transition hover:bg-sage-dark active:scale-[0.99] cursor-pointer"
          >
            Begin the Journey with Me
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        {/* Secondary links */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-5 border-t border-border-warm/70 pt-6 text-xs sm:text-sm">
          <button
            type="button"
            onClick={onOpenLeaderboard}
            className="inline-flex items-center gap-1.5 text-ink-muted transition hover:text-sage-dark cursor-pointer"
          >
            <Award className="h-4 w-4 text-champagne-dark" />
            <span>
              Family &amp; Friends Leaderboard{totalScores > 0 ? ` (${totalScores})` : ''}
            </span>
          </button>
          <span className="h-3.5 w-px bg-border-warm" aria-hidden="true" />
          <button
            type="button"
            onClick={onOpenGallery}
            className="inline-flex items-center gap-1.5 text-ink-muted transition hover:text-sage-dark cursor-pointer"
          >
            <Images className="h-4 w-4 text-champagne-dark" />
            <span>Explore Gallery</span>
          </button>
        </div>
      </div>
    </section>
  );
}
