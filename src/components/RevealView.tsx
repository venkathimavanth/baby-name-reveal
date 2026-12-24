import { useCallback, useEffect, useState, type FormEvent } from 'react';
import confetti from 'canvas-confetti';
import {
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  Images,
  MessageCircleHeart,
  Pause,
  Play,
  RotateCcw,
  Send,
  Share2,
  Sparkles,
} from 'lucide-react';
import type { PlayerScore, QuizConfig } from '../types';
import { formatShortDate } from '../utils/image';

interface RevealViewProps {
  config: QuizConfig;
  latestScore: PlayerScore | null;
  scores: PlayerScore[];
  onSaveMessage: (message: string) => Promise<void>;
  onOpenGallery: () => void;
  onOpenLeaderboard: () => void;
  onPlayAgain: () => void;
}

export function RevealView({
  config,
  latestScore,
  scores,
  onSaveMessage,
  onOpenGallery,
  onOpenLeaderboard,
  onPlayAgain,
}: RevealViewProps) {
  const slides =
    config.celebrationSlides.length > 0
      ? config.celebrationSlides
      : config.galleryPhotos;

  const [slideIndex, setSlideIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [copied, setCopied] = useState(false);

  const [messageText, setMessageText] = useState(latestScore?.firstMessage ?? '');
  const [savingMsg, setSavingMsg] = useState(false);
  const [msgSaved, setMsgSaved] = useState(Boolean(latestScore?.firstMessage));
  const [msgError, setMsgError] = useState('');

  useEffect(() => {
    if (latestScore?.firstMessage) {
      setMessageText(latestScore.firstMessage);
      setMsgSaved(true);
    }
  }, [latestScore?.id, latestScore?.firstMessage]);

  const handleMessageSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = messageText.trim();
    if (!cleaned) {
      setMsgError('Write a sweet little note before sending!');
      return;
    }
    setMsgError('');
    setSavingMsg(true);
    try {
      await onSaveMessage(cleaned);
      setMsgSaved(true);
    } catch {
      setMsgError('Could not save your message right now. Please try again.');
    } finally {
      setSavingMsg(false);
    }
  };

  const guestMessages = [...scores]
    .filter((s) => Boolean(s.firstMessage?.trim()))
    .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());

  const fireCelebration = useCallback(() => {
    const colors = ['#c4a46a', '#5f7464', '#faf7f2', '#e8dcc4', '#b86b5e'];
    confetti({
      particleCount: 70,
      angle: 60,
      spread: 65,
      origin: { x: 0.08, y: 0.65 },
      colors,
    });
    confetti({
      particleCount: 70,
      angle: 120,
      spread: 65,
      origin: { x: 0.92, y: 0.65 },
      colors,
    });
  }, []);

  useEffect(() => {
    fireCelebration();
    const timer = window.setTimeout(() => {
      confetti({
        particleCount: 50,
        spread: 85,
        origin: { y: 0.4 },
        colors: ['#c4a46a', '#5f7464', '#e8dcc4'],
      });
    }, 650);
    return () => window.clearTimeout(timer);
  }, [fireCelebration]);

  useEffect(() => {
    if (!isPlaying || slides.length <= 1) return;
    const interval = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % slides.length);
    }, 4500);
    return () => window.clearInterval(interval);
  }, [isPlaying, slides.length]);

  const handleShare = async () => {
    const summary = latestScore
      ? `I played "${config.title}" and scored ${latestScore.score}/${latestScore.totalQuestions}${
          latestScore.nameGuessedFirstTry
            ? ' — and guessed the baby’s name on the very first try!'
            : ` — guessed the name in ${latestScore.nameAttempts} tries!`
        }`
      : `Come play "${config.title}" and guess our baby’s name!`;

    const shareUrl = window.location.href.split('#')[0];
    const fullText = `${summary}\n${shareUrl}`;

    if (navigator.share) {
      try {
        await navigator.share({ title: config.title, text: summary, url: shareUrl });
        return;
      } catch {
        // user dismissed or unsupported — fall back to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(fullText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2600);
    } catch {
      setCopied(false);
    }
  };

  const activeSlide = slides[slideIndex] ?? slides[0];

  return (
    <section className="mx-auto max-w-4xl px-4 py-8 sm:py-12 animate-fade-up">
      {/* Grand Baby Name Banner */}
      <div className="heirloom-card heirloom-frame rounded-3xl px-6 py-10 sm:px-12 sm:py-14 text-center">
        <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.28em] text-champagne-dark">
          <Sparkles className="h-3.5 w-3.5" />
          Introducing Our Little One
          <Sparkles className="h-3.5 w-3.5" />
        </p>

        <h1 className="mt-4 font-display text-4xl sm:text-6xl font-semibold tracking-tight gold-shimmer leading-[1.12]">
          Samaira V Palempati
        </h1>

        {config.babyBirthMeta && (
          <p className="mt-4 text-sm sm:text-base font-medium tracking-wide text-ink-muted">
            {config.babyBirthMeta}
          </p>
        )}

        {config.babyMeaning && (
          <p className="mx-auto mt-3 max-w-lg font-display text-lg sm:text-xl italic text-ink/85">
            {config.babyMeaning}
          </p>
        )}

        <div className="ornament-divider mx-auto my-7 max-w-sm">
          <Sparkles className="h-3.5 w-3.5" />
        </div>

        {/* Player Score Summary Pill */}
        {latestScore && (
          <div className="mx-auto mb-8 inline-flex flex-wrap items-center justify-center gap-x-4 gap-y-2 rounded-2xl border border-sage/30 bg-sage-soft/60 px-5 py-3 text-sm text-sage-dark">
            <span>
              Well played, <strong className="font-semibold text-ink">{latestScore.playerName}</strong>!
            </span>
            <span className="hidden sm:inline h-4 w-px bg-sage/30" aria-hidden="true" />
            <span>
              Score:{' '}
              <strong className="font-semibold text-ink">
                {latestScore.score} / {latestScore.totalQuestions}
              </strong>
            </span>
            <span className="hidden sm:inline h-4 w-px bg-sage/30" aria-hidden="true" />
            <span>
              Name:{' '}
              <strong className="font-semibold text-ink">
                {latestScore.nameGuessedFirstTry
                  ? '1st try!'
                  : `${latestScore.nameAttempts} tries`}
              </strong>
            </span>
          </div>
        )}

        {/* Celebratory Photo Slideshow */}
        {activeSlide && (
          <div className="mx-auto max-w-2xl">
            <div className="relative overflow-hidden rounded-2xl border border-champagne/45 bg-parchment shadow-md h-[390px] sm:h-[500px]">
              {/* Soft blurred ambient backdrop so portrait & landscape photos both fit uncropped */}
              <img
                src={activeSlide.src}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover blur-2xl opacity-45"
              />
              <img
                key={activeSlide.id + '-' + slideIndex}
                src={activeSlide.src}
                alt={activeSlide.caption || 'Celebration slide'}
                className="relative z-[1] h-full w-full object-contain pb-16 sm:pb-20 animate-ken-burns"
              />
              <div className="absolute inset-x-0 bottom-0 z-[2] bg-gradient-to-t from-ink/82 via-ink/42 to-transparent px-5 pb-4 pt-12 text-left text-cream">
                <p className="font-display text-2xl sm:text-3xl font-medium leading-tight">
                  {activeSlide.caption}
                </p>
                {activeSlide.subcaption && (
                  <p className="mt-1 text-xs sm:text-sm text-cream/90">{activeSlide.subcaption}</p>
                )}
              </div>

              {slides.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setSlideIndex((prev) => (prev - 1 + slides.length) % slides.length)
                    }
                    aria-label="Previous slide"
                    className="absolute left-3 top-1/2 z-[3] -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-cream/85 text-ink shadow-sm transition hover:bg-cream cursor-pointer"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSlideIndex((prev) => (prev + 1) % slides.length)}
                    aria-label="Next slide"
                    className="absolute right-3 top-1/2 z-[3] -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-cream/85 text-ink shadow-sm transition hover:bg-cream cursor-pointer"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>

            {slides.length > 1 && (
              <div className="mt-4 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border-warm bg-ivory px-3 py-1 text-xs font-medium text-ink-muted hover:text-ink transition cursor-pointer"
                >
                  {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                  {isPlaying ? 'Pause' : 'Autoplay'}
                </button>
                <div className="flex items-center gap-1.5">
                  {slides.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSlideIndex(idx)}
                      aria-label={`Go to slide ${idx + 1}`}
                      className={`h-2 rounded-full transition-all cursor-pointer ${
                        idx === slideIndex
                          ? 'w-6 bg-sage'
                          : 'w-2 bg-border-warm hover:bg-champagne'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Action Buttons */}
        <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onOpenGallery}
            className="inline-flex items-center gap-2 rounded-full bg-sage px-6 py-3 text-sm font-semibold text-cream shadow-sm transition hover:bg-sage-dark cursor-pointer"
          >
            <Images className="h-4 w-4" />
            Explore Gallery
          </button>

          <button
            type="button"
            onClick={onOpenLeaderboard}
            className="inline-flex items-center gap-2 rounded-full border border-champagne/70 bg-ivory px-6 py-3 text-sm font-semibold text-ink transition hover:bg-champagne-soft/50 cursor-pointer"
          >
            <Award className="h-4 w-4 text-champagne-dark" />
            Family &amp; Friends Leaderboard
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-2 rounded-full border border-border-warm bg-cream px-5 py-3 text-sm font-medium text-ink-muted transition hover:text-ink hover:border-champagne cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-sage" />
                Copied Result!
              </>
            ) : (
              <>
                <Share2 className="h-4 w-4" />
                Share Score
              </>
            )}
          </button>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-5 text-xs text-ink-muted">
          <button
            type="button"
            onClick={fireCelebration}
            className="inline-flex items-center gap-1 hover:text-champagne-dark transition cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Replay Confetti
          </button>
          <span className="h-3 w-px bg-border-warm" aria-hidden="true" />
          <button
            type="button"
            onClick={onPlayAgain}
            className="inline-flex items-center gap-1 hover:text-ink transition cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Let Another Guest Play
          </button>
        </div>

        {/* First Message Input Box */}
        {latestScore && (
          <div className="mx-auto mt-10 max-w-xl border-t border-border-warm/80 pt-9 text-left">
            <div className="text-center">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.22em] text-champagne-dark">
                <MessageCircleHeart className="h-4 w-4" />
                Leave a Keepsake Note
              </p>
              <h2 className="mt-1.5 font-display text-3xl sm:text-4xl font-medium text-ink">
                What is your first message to me?
              </h2>
            </div>

            <form onSubmit={(e) => void handleMessageSubmit(e)} className="mt-5 space-y-3">
              <textarea
                rows={3}
                maxLength={300}
                value={messageText}
                onChange={(e) => {
                  setMessageText(e.target.value);
                  setMsgSaved(false);
                  if (msgError) setMsgError('');
                }}
                placeholder={`Write a wish, blessing, or sweet note for ${config.babyName}…`}
                className="w-full rounded-2xl border border-border-warm bg-ivory px-4 py-3.5 text-sm sm:text-base text-ink placeholder:text-ink-muted/60 outline-none transition focus:border-sage focus:bg-cream focus:ring-4 focus:ring-sage/10 resize-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-ink-muted">
                  {msgError ? (
                    <span className="font-medium text-blush">{msgError}</span>
                  ) : msgSaved ? (
                    <span className="inline-flex items-center gap-1 font-medium text-sage-dark">
                      <Check className="h-3.5 w-3.5" />
                      Saved! Thank you for the love.
                    </span>
                  ) : (
                    `${messageText.length} / 300`
                  )}
                </span>

                <button
                  type="submit"
                  disabled={savingMsg}
                  className="inline-flex items-center gap-2 rounded-full bg-sage px-5 py-2.5 text-xs sm:text-sm font-semibold text-cream shadow-sm transition hover:bg-sage-dark disabled:opacity-60 cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                  {savingMsg
                    ? 'Saving…'
                    : msgSaved
                    ? 'Message Saved'
                    : latestScore.firstMessage
                    ? 'Update Message'
                    : 'Send Message'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Shared Wall of First Messages */}
        {guestMessages.length > 0 && (
          <div className="mx-auto mt-10 max-w-2xl border-t border-border-warm/80 pt-9">
            <div className="text-center mb-6">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.24em] text-champagne-dark">
                <Heart className="h-3.5 w-3.5 fill-champagne/30" />
                First Messages for {config.babyName}
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 text-left">
              {guestMessages.map((entry) => (
                <article
                  key={`msg-card-${entry.id}`}
                  className="flex flex-col justify-between rounded-2xl border border-border-warm bg-ivory/80 p-4 sm:p-5 shadow-xs"
                >
                  <p className="font-display text-xl italic leading-relaxed text-ink">
                    “{entry.firstMessage}”
                  </p>
                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-border-warm/60 pt-2.5 text-xs text-ink-muted">
                    <span className="font-semibold text-sage-dark">— {entry.playerName}</span>
                    <span>{formatShortDate(entry.completedAt)}</span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
