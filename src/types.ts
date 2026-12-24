export type QuestionType = 'multiple-choice' | 'yes-no';

export interface QuizQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  hint?: string;
  options: string[];
  correctIndex: number;
  isNameReveal?: boolean;
  correctCaption?: string;
  wrongCaption?: string;
  /** Optional extra wrong names that rotate into slots after wrong guesses (Final Name Reveal). */
  reserveWrongOptions?: string[];
  /** Optional number of wrong guesses required before the real answer rotates onto the board. */
  revealAfterWrongCount?: number;
  /** Optional unique playful responses cycled/indexed on each wrong guess (supports {name} token). */
  wrongReplyMessages?: string[];
}

export interface GalleryPhoto {
  id: string;
  src: string;
  caption: string;
  subcaption?: string;
}

export interface QuizConfig {
  version: number;
  title: string;
  subtitle: string;
  welcomeNote: string;
  babyName: string;
  babyBirthMeta: string;
  babyMeaning: string;
  happyImage: string;
  angryImage: string;
  happyMessage: string;
  angryMessage: string;
  adminPin: string;
  questions: QuizQuestion[];
  celebrationSlides: GalleryPhoto[];
  galleryPhotos: GalleryPhoto[];
}

export interface AnswerRecord {
  questionId: string;
  firstGuessIndex: number;
  correctFirstTry: boolean;
  attempts: number;
  text?: string;
  targetScoreId?: string;
}

export interface PlayerScore {
  id: string;
  playerName: string;
  score: number;
  totalQuestions: number;
  nameGuessedFirstTry: boolean;
  nameAttempts: number;
  answers: AnswerRecord[];
  completedAt: string;
  firstMessage?: string;
  source?: 'local' | 'server' | 'cloud';
}

export type AppView = 'welcome' | 'quiz' | 'reveal' | 'gallery' | 'leaderboard' | 'admin';

export type SyncStatus = {
  mode: 'local' | 'server' | 'supabase';
  connected: boolean;
  lastSyncedAt?: string;
  error?: string;
};
