import { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowRight,
  Check,
  HelpCircle,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import type { AnswerRecord, QuizConfig } from '../types';

interface QuizViewProps {
  config: QuizConfig;
  playerName: string;
  onComplete: (result: {
    score: number;
    totalQuestions: number;
    nameGuessedFirstTry: boolean;
    nameAttempts: number;
    answers: AnswerRecord[];
  }) => void;
  onQuit: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

const FUNNY_GRUMPY_TITLES = [
  'Baby Strongly Objects!',
  'Little Boss Disapproves!',
  'Major Side-Eye Unlocked!',
  'Baby Says: Nice Try!',
];

export function QuizView({ config, playerName, onComplete, onQuit }: QuizViewProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [records, setRecords] = useState<Record<string, AnswerRecord>>({});
  const [wrongPicks, setWrongPicks] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<{
    kind: 'correct' | 'wrong';
    title: string;
    message: string;
    canRetry: boolean;
    key: number;
  } | null>(null);
  const [resolved, setResolved] = useState(false);

  // Rotating 10-name finale state
  const [visibleNames, setVisibleNames] = useState<string[]>([]);
  const [reserveWrong, setReserveWrong] = useState<string[]>([]);
  const [realNamePlaced, setRealNamePlaced] = useState(false);
  const [eliminatedSlots, setEliminatedSlots] = useState<number[]>([]);
  const [wrongCount, setWrongCount] = useState(0);
  const [swapTick, setSwapTick] = useState<Record<number, number>>({});
  const reactionRef = useRef<HTMLDivElement>(null);

  const scrollToReaction = useCallback(() => {
    const runScroll = () => {
      const target = reactionRef.current;
      const bottomY = Math.max(
        0,
        (document.scrollingElement?.scrollHeight ?? document.documentElement.scrollHeight) -
          window.innerHeight
      );
      try {
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'end' });
        }
        window.scrollTo({ top: bottomY, behavior: 'smooth' });
      } catch {
        window.scrollTo(0, bottomY);
      }
    };

    window.requestAnimationFrame(() => {
      window.setTimeout(runScroll, 80);
    });
  }, []);

  useEffect(() => {
    if (feedback) {
      scrollToReaction();
    }
  }, [feedback, scrollToReaction]);

  const questions = config.questions;
  const question = questions[currentIndex];
  const totalQuestions = questions.length;
  const isLast = currentIndex === totalQuestions - 1;
  const isNameReveal = Boolean(question?.isNameReveal);
  const isRotatingReveal = Boolean(
    isNameReveal && question?.reserveWrongOptions && question.reserveWrongOptions.length > 0
  );

  // Compute live first-try score
  const currentScore = Object.values(records).filter((r) => r.correctFirstTry).length;

  useEffect(() => {
    setWrongPicks([]);
    setFeedback(null);
    setResolved(false);
    setEliminatedSlots([]);
    setWrongCount(0);
    setRealNamePlaced(false);
    setSwapTick({});
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (question?.isNameReveal && question.reserveWrongOptions?.length) {
      setVisibleNames([...question.options]);
      setReserveWrong([...question.reserveWrongOptions]);
    } else {
      setVisibleNames([]);
      setReserveWrong([]);
    }
  }, [currentIndex, question]);

  if (!question) {
    return null;
  }

  const pickGrumpyTitle = (attemptNum: number) =>
    FUNNY_GRUMPY_TITLES[(attemptNum - 1) % FUNNY_GRUMPY_TITLES.length];

  const handleRotatingPick = (slotIndex: number) => {
    if (resolved || eliminatedSlots.includes(slotIndex)) return;

    const pickedName = visibleNames[slotIndex] ?? '';
    const realName = config.babyName.trim();
    const isCorrect = pickedName.toLowerCase() === realName.toLowerCase();

    const existing = records[question.id];
    const nextAttempts = (existing?.attempts ?? 0) + 1;
    const updatedRecord: AnswerRecord = existing
      ? { ...existing, attempts: nextAttempts }
      : {
          questionId: question.id,
          firstGuessIndex: slotIndex,
          correctFirstTry: isCorrect,
          attempts: 1,
        };
    setRecords((prev) => ({ ...prev, [question.id]: updatedRecord }));

    if (isCorrect) {
      setResolved(true);
      setFeedback({
        kind: 'correct',
        title: 'You Found the Name!',
        message: question.correctCaption?.trim() || `Hello, world — my name is ${realName}!`,
        canRetry: false,
        key: Date.now(),
      });
      confetti({
        particleCount: 115,
        spread: 82,
        origin: { y: 0.6 },
        colors: ['#c4a46a', '#5f7464', '#faf7f2', '#e8dcc4', '#b86b5e'],
      });
      return;
    }

    const nextWrong = wrongCount + 1;
    setWrongCount(nextWrong);

    const revealAfter = question.revealAfterWrongCount ?? 6;
    const replies = question.wrongReplyMessages ?? [];
    const template =
      replies[nextWrong - 1] ??
      replies[replies.length - 1] ??
      `Nope, not {name}! Guess again!`;
    const replyMessage = template.replace(/\{name\}/g, pickedName);

    const nextVisible = [...visibleNames];
    const nextReserve = [...reserveWrong];

    if (!realNamePlaced && nextWrong >= revealAfter) {
      // Reveal the real baby name in the clicked slot right after the 6th wrong guess!
      nextVisible[slotIndex] = realName;
      setVisibleNames(nextVisible);
      setRealNamePlaced(true);
      setSwapTick((prev) => ({ ...prev, [slotIndex]: (prev[slotIndex] ?? 0) + 1 }));
    } else if (nextReserve.length > 0) {
      // Swap in the next decoy name from the pool
      const replacement = nextReserve.shift()!;
      nextVisible[slotIndex] = replacement;
      setVisibleNames(nextVisible);
      setReserveWrong(nextReserve);
      setSwapTick((prev) => ({ ...prev, [slotIndex]: (prev[slotIndex] ?? 0) + 1 }));
    } else {
      // Pool exhausted and real name is already on the board — eliminate this wrong slot
      setEliminatedSlots((prev) => [...prev, slotIndex]);
    }

    setFeedback({
      kind: 'wrong',
      title: pickGrumpyTitle(nextWrong),
      message: replyMessage,
      canRetry: true,
      key: Date.now(),
    });
  };

  const handleSelectOption = (optionIndex: number) => {
    if (isRotatingReveal) {
      handleRotatingPick(optionIndex);
      return;
    }
    if (resolved || wrongPicks.includes(optionIndex)) return;

    const isCorrect = optionIndex === question.correctIndex;
    const existing = records[question.id];
    const nextAttempts = (existing?.attempts ?? 0) + 1;

    const updatedRecord: AnswerRecord = existing
      ? { ...existing, attempts: nextAttempts }
      : {
          questionId: question.id,
          firstGuessIndex: optionIndex,
          correctFirstTry: isCorrect,
          attempts: 1,
        };

    const nextRecords = { ...records, [question.id]: updatedRecord };
    setRecords(nextRecords);

    if (isCorrect) {
      setResolved(true);
      setFeedback({
        kind: 'correct',
        title: isNameReveal ? 'You Found the Name!' : 'Baby Approves!',
        message: question.correctCaption?.trim() || config.happyMessage,
        canRetry: false,
        key: Date.now(),
      });

      if (isNameReveal) {
        confetti({
          particleCount: 95,
          spread: 75,
          origin: { y: 0.62 },
          colors: ['#c4a46a', '#5f7464', '#faf7f2', '#e8dcc4', '#b86b5e'],
        });
      } else {
        confetti({
          particleCount: 28,
          spread: 48,
          origin: { y: 0.72 },
          scalar: 0.85,
          colors: ['#c4a46a', '#5f7464', '#e8dcc4'],
        });
      }
    } else if (isNameReveal) {
      setWrongPicks((prev) => [...prev, optionIndex]);
      setFeedback({
        kind: 'wrong',
        title: pickGrumpyTitle(nextAttempts),
        message:
          question.wrongCaption?.trim() ||
          `${config.angryMessage} Try another name!`,
        canRetry: true,
        key: Date.now(),
      });
    } else {
      setWrongPicks([optionIndex]);
      setResolved(true);
      setFeedback({
        kind: 'wrong',
        title: pickGrumpyTitle(currentIndex + 1),
        message: question.wrongCaption?.trim() || config.angryMessage,
        canRetry: false,
        key: Date.now(),
      });
    }
  };

  const handleAdvance = () => {
    if (!isLast) {
      setCurrentIndex((i) => i + 1);
      return;
    }

    const answerList = questions.map((q) => {
      const rec = records[q.id];
      return (
        rec ?? {
          questionId: q.id,
          firstGuessIndex: -1,
          correctFirstTry: false,
          attempts: 0,
        }
      );
    });

    const revealQuestion =
      [...questions].reverse().find((q) => q.isNameReveal) ?? questions[questions.length - 1];
    const revealRecord = revealQuestion ? records[revealQuestion.id] : undefined;
    const score = answerList.filter((a) => a.correctFirstTry).length;

    onComplete({
      score,
      totalQuestions,
      nameGuessedFirstTry: Boolean(revealRecord?.correctFirstTry),
      nameAttempts: revealRecord?.attempts || 1,
      answers: answerList,
    });
  };

  const progressPercent = ((currentIndex + (resolved ? 1 : 0)) / totalQuestions) * 100;
  const displayedOptions = isRotatingReveal ? visibleNames : question.options;
  const realNameLower = config.babyName.trim().toLowerCase();

  return (
    <section className="mx-auto max-w-3xl px-4 py-6 sm:py-10 animate-fade-up">
      {/* Top status bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-ink-muted">
        <div className="flex items-center gap-2.5">
          <span className="rounded-full border border-border-warm bg-cream px-3 py-1 font-medium text-ink">
            {playerName}
          </span>
          <span>
            Score:{' '}
            <strong className="font-semibold text-sage-dark">
              {currentScore} / {totalQuestions}
            </strong>
          </span>
        </div>

        <button
          type="button"
          onClick={onQuit}
          className="inline-flex items-center gap-1 text-xs text-ink-muted hover:text-ink transition cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Restart
        </button>
      </div>

      {/* Progress Track */}
      <div className="mb-6 h-1.5 w-full overflow-hidden rounded-full bg-parchment">
        <div
          className="h-full rounded-full bg-gradient-to-r from-champagne to-sage transition-all duration-500 ease-out"
          style={{ width: `${Math.max(progressPercent, 6)}%` }}
        />
      </div>

      {/* Main Quiz Card */}
      <div className="heirloom-card heirloom-frame rounded-3xl px-5 py-7 sm:px-10 sm:py-10 mb-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] ${
              isNameReveal
                ? 'bg-champagne-soft/80 text-champagne-dark border border-champagne/40'
                : 'bg-sage-soft text-sage-dark'
            }`}
          >
            {isNameReveal ? (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                The Grand Finale
              </>
            ) : (
              `Question ${currentIndex + 1} of ${totalQuestions}`
            )}
          </span>

          {isRotatingReveal && wrongCount > 0 && !resolved && (
            <span className="rounded-full border border-blush/30 bg-blush-soft/70 px-3 py-1 text-xs font-medium text-blush">
              Wrong guesses: {wrongCount}
            </span>
          )}
        </div>

        <h2 className="mt-2 font-display text-3xl sm:text-4xl font-medium leading-snug text-ink">
          {question.prompt}
        </h2>

        {question.hint && (
          <p className="mt-3 flex items-start gap-2 text-xs sm:text-sm italic text-ink-muted">
            <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-champagne-dark" />
            <span>{question.hint}</span>
          </p>
        )}

        {/* Answer Choices */}
        <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {displayedOptions.map((option, idx) => {
            const isCorrectOption = isRotatingReveal
              ? option.toLowerCase() === realNameLower
              : idx === question.correctIndex;
            const isPickedWrong = isRotatingReveal
              ? eliminatedSlots.includes(idx)
              : wrongPicks.includes(idx);
            const showAsCorrect = resolved && isCorrectOption;
            const showAsWrong = isPickedWrong;
            const disabled = resolved || isPickedWrong;

            let cardStyle =
              'border-border-warm bg-ivory/75 text-ink hover:border-champagne hover:bg-cream hover:shadow-sm';
            let badgeStyle = 'border-border-warm bg-cream text-ink-muted';

            if (showAsCorrect) {
              cardStyle = 'border-sage bg-sage-soft/90 text-sage-dark shadow-sm';
              badgeStyle = 'border-sage bg-sage text-cream';
            } else if (showAsWrong) {
              cardStyle = 'border-blush/70 bg-blush-soft/80 text-blush line-through decoration-blush/40';
              badgeStyle = 'border-blush bg-blush text-cream';
            } else if (disabled) {
              cardStyle = 'border-border-warm/60 bg-ivory/40 text-ink-muted opacity-70';
            }

            return (
              <button
                key={`${question.id}-slot-${idx}-${swapTick[idx] ?? 0}`}
                type="button"
                disabled={disabled}
                onClick={() => handleSelectOption(idx)}
                className={`group flex items-center gap-3.5 rounded-2xl border px-4 py-4 text-left transition-all ${
                  swapTick[idx] && !resolved ? 'animate-joyful-pop' : ''
                } ${
                  disabled ? 'cursor-default' : 'cursor-pointer active:scale-[0.99]'
                } ${cardStyle}`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition ${badgeStyle}`}
                >
                  {showAsCorrect ? (
                    <Check className="h-4 w-4" />
                  ) : showAsWrong ? (
                    <X className="h-4 w-4" />
                  ) : question.type === 'yes-no' ? (
                    idx === 0 ? 'Y' : 'N'
                  ) : (
                    OPTION_LETTERS[idx] ?? idx + 1
                  )}
                </span>
                <span className="text-sm sm:text-base font-medium leading-snug">{option}</span>
              </button>
            );
          })}
        </div>

        {/* Baby Face Reaction Panel */}
        {feedback && (
          <div
            ref={reactionRef}
            key={feedback.key}
            className={`mt-7 scroll-mb-8 flex flex-col sm:flex-row items-center gap-5 rounded-2xl border p-4 sm:p-5 ${
              feedback.kind === 'correct'
                ? 'border-sage/40 bg-sage-soft/55 animate-joyful-pop'
                : 'border-blush/40 bg-blush-soft/65 animate-gentle-shake'
            }`}
          >
            <div
              className={`h-32 w-32 sm:h-36 sm:w-36 shrink-0 overflow-hidden rounded-2xl border-2 bg-cream shadow-sm ${
                feedback.kind === 'correct' ? 'border-sage/50' : 'border-blush/50'
              }`}
            >
              <img
                src={feedback.kind === 'correct' ? config.happyImage : config.angryImage}
                alt={feedback.kind === 'correct' ? 'Happy reaction' : 'Grumpy reaction'}
                onLoad={scrollToReaction}
                className="h-full w-full object-cover"
              />
            </div>

            <div className="flex-1 text-center sm:text-left">
              <p
                className={`text-xs font-semibold uppercase tracking-[0.2em] ${
                  feedback.kind === 'correct' ? 'text-sage-dark' : 'text-blush'
                }`}
              >
                {feedback.title}
              </p>
              <p className="mt-1.5 font-display text-2xl font-medium text-ink leading-snug">
                {feedback.message}
              </p>

              {!resolved && feedback.canRetry && (
                <p className="mt-2 text-xs text-ink-muted">
                  Pick another option above to keep guessing until you unlock the reveal!
                </p>
              )}

              {resolved && (
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={handleAdvance}
                    className={`inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold text-cream shadow-sm transition cursor-pointer ${
                      isLast
                        ? 'bg-champagne-dark hover:bg-champagne'
                        : 'bg-sage hover:bg-sage-dark'
                    }`}
                  >
                    {isLast ? (
                      <>
                        <Sparkles className="h-4 w-4" />
                        See the Celebration Reveal
                      </>
                    ) : (
                      <>
                        Next Question
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
