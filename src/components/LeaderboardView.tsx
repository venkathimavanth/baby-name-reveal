import { ArrowLeft, Award, Heart, RefreshCw, Sparkles, Trophy } from 'lucide-react';
import type { PlayerScore } from '../types';
import { formatShortDate } from '../utils/image';

interface LeaderboardViewProps {
  scores: PlayerScore[];
  isRefreshing: boolean;
  onRefresh: () => void;
  onBack: () => void;
  onPlay: () => void;
}

export function LeaderboardView({
  scores,
  isRefreshing,
  onRefresh,
  onBack,
  onPlay,
}: LeaderboardViewProps) {
  const rankBadge = (index: number) => {
    if (index === 0) {
      return (
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-champagne text-cream shadow-xs">
          <Trophy className="h-3.5 w-3.5" />
        </span>
      );
    }
    if (index === 1) {
      return (
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-sage text-cream text-xs font-semibold">
          2
        </span>
      );
    }
    if (index === 2) {
      return (
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-champagne-soft text-champagne-dark text-xs font-semibold border border-champagne/40">
          3
        </span>
      );
    }
    return (
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-parchment text-ink-muted text-xs font-medium">
        {index + 1}
      </span>
    );
  };

  return (
    <section className="mx-auto max-w-4xl px-4 py-8 sm:py-12 animate-fade-up">
      <div className="mb-8 text-center">
        <button
          type="button"
          onClick={onBack}
          className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-border-warm bg-cream px-4 py-1.5 text-xs font-medium text-ink-muted transition hover:text-ink hover:border-champagne cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </button>

        <p className="text-xs font-semibold uppercase tracking-[0.26em] text-champagne-dark">
          Family &amp; Friends Leaderboard
        </p>
        <h1 className="mt-2 font-display text-4xl sm:text-5xl font-medium text-ink">
          Who Knows Baby Best?
        </h1>
        <div className="ornament-divider mx-auto mt-4 max-w-xs">
          <Award className="h-3.5 w-3.5" />
        </div>
      </div>

      {/* Refresh Control */}
      <div className="mb-4 flex justify-end px-1">
        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="inline-flex items-center gap-1.5 rounded-full border border-border-warm bg-cream px-3.5 py-1.5 text-xs font-medium text-ink-muted transition hover:text-ink cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`h-3 w-3 ${isRefreshing ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="heirloom-card overflow-hidden rounded-3xl">
        {scores.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Sparkles className="mx-auto h-7 w-7 text-champagne" />
            <h2 className="mt-3 font-display text-3xl text-ink">No guesses recorded yet</h2>
            <p className="mx-auto mt-2 max-w-sm text-sm text-ink-muted">
              Be the very first family member or friend to take the quiz and claim the top spot!
            </p>
            <button
              type="button"
              onClick={onPlay}
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-sage px-6 py-2.5 text-sm font-semibold text-cream transition hover:bg-sage-dark cursor-pointer"
            >
              Play the Quiz
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left">
              <thead>
                <tr className="border-b border-border-warm bg-parchment/55 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted">
                  <th className="px-5 py-3.5 w-16">Rank</th>
                  <th className="px-4 py-3.5">Guest</th>
                  <th className="px-4 py-3.5">Score</th>
                  <th className="px-4 py-3.5">Name Guess</th>
                  <th className="px-5 py-3.5 text-right">Played</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-warm/60 text-sm">
                {scores.map((entry, idx) => {
                  const pct = entry.totalQuestions
                    ? Math.round((entry.score / entry.totalQuestions) * 100)
                    : 0;
                  return (
                    <tr key={entry.id} className="transition hover:bg-ivory/70">
                      <td className="px-5 py-3.5">{rankBadge(idx)}</td>
                      <td className="px-4 py-3.5">
                        <span className="font-medium text-ink">{entry.playerName}</span>
                        {entry.firstMessage && (
                          <p className="mt-1 flex items-start gap-1.5 font-display text-base italic leading-snug text-ink-muted max-w-xs">
                            <Heart className="mt-1 h-3 w-3 shrink-0 fill-champagne/35 text-champagne-dark" />
                            <span>“{entry.firstMessage}”</span>
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <span className="font-semibold text-ink tabular-nums">
                            {entry.score} / {entry.totalQuestions}
                          </span>
                          <div className="hidden sm:block h-1.5 w-16 overflow-hidden rounded-full bg-parchment">
                            <div
                              className="h-full rounded-full bg-sage"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-xs text-ink-muted tabular-nums">{pct}%</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        {entry.nameGuessedFirstTry ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-sage-soft px-2.5 py-0.5 text-xs font-medium text-sage-dark">
                            <Sparkles className="h-3 w-3" />
                            1st try!
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full bg-parchment px-2.5 py-0.5 text-xs text-ink-muted">
                            {entry.nameAttempts} {entry.nameAttempts === 1 ? 'try' : 'tries'}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right text-xs text-ink-muted whitespace-nowrap">
                        {formatShortDate(entry.completedAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
