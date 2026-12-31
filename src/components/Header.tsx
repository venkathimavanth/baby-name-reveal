import { Award, Images, Lock, Volume2, VolumeX } from 'lucide-react';
import type { AppView } from '../types';

interface HeaderProps {
  title: string;
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  hasScores: boolean;
  canViewGallery: boolean;
  musicPlaying: boolean;
  onToggleMusic: () => void;
}

export function Header({
  title,
  currentView,
  onNavigate,
  hasScores,
  canViewGallery,
  musicPlaying,
  onToggleMusic,
}: HeaderProps) {
  const navBtnClass = (active: boolean) =>
    `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs sm:text-sm font-medium transition-all cursor-pointer ${
      active
        ? 'bg-sage text-cream shadow-sm'
        : 'text-ink-muted hover:text-ink hover:bg-parchment/80'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-border-warm/70 bg-ivory/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={() => onNavigate('welcome')}
          className="group flex items-center gap-2.5 text-left cursor-pointer"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-champagne/60 bg-cream shadow-xs transition-transform group-hover:scale-105">
            <img
              src="./images/baby-girl-icon.svg"
              alt="Baby girl emblem"
              className="h-full w-full object-cover"
            />
          </span>
          <span className="font-display text-lg sm:text-xl font-semibold tracking-wide text-ink leading-none">
            {title}
          </span>
        </button>

        <nav className="flex items-center gap-1 sm:gap-2" aria-label="Primary navigation">
          <button
            type="button"
            data-music-toggle="true"
            onClick={onToggleMusic}
            title={musicPlaying ? 'Mute background music' : 'Play background music'}
            aria-label={musicPlaying ? 'Mute background music' : 'Play background music'}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs sm:text-sm font-medium transition-all cursor-pointer ${
              musicPlaying
                ? 'bg-champagne-soft/75 text-champagne-dark border border-champagne/40'
                : 'text-ink-muted hover:text-ink hover:bg-parchment/80'
            }`}
          >
            {musicPlaying ? (
              <Volume2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            )}
            <span className="hidden md:inline">{musicPlaying ? 'Music' : 'Muted'}</span>
          </button>

          {canViewGallery && (
            <button
              type="button"
              onClick={() => onNavigate('gallery')}
              className={navBtnClass(currentView === 'gallery')}
            >
              <Images className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="hidden sm:inline">Gallery</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigate('leaderboard')}
            className={navBtnClass(currentView === 'leaderboard')}
          >
            <Award className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="hidden sm:inline">Scores</span>
            {hasScores && currentView !== 'leaderboard' && (
              <span className="ml-0.5 inline-block h-1.5 w-1.5 rounded-full bg-champagne" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className={navBtnClass(currentView === 'admin')}
            title="Admin Studio"
            aria-label="Admin Studio"
          >
            <Lock className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="hidden sm:inline">Admin</span>
          </button>
        </nav>
      </div>
    </header>
  );
}
