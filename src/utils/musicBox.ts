/**
 * Gentle, cheerful nursery music-box synthesizer powered by the Web Audio API.
 * Zero external audio files needed — always loads smoothly and respects mute state.
 */

interface NoteStep {
  freq: number | null;
  beats: number;
  bass?: number;
}

// Sweet, calming F-major / C-pentatonic inspired lullaby loop
const MELODY: NoteStep[] = [
  { freq: 523.25, beats: 1, bass: 261.63 }, // C5
  { freq: 659.25, beats: 1 }, // E5
  { freq: 783.99, beats: 1.5 }, // G5
  { freq: 659.25, beats: 0.5 }, // E5

  { freq: 698.46, beats: 1, bass: 174.61 }, // F5
  { freq: 659.25, beats: 1 }, // E5
  { freq: 587.33, beats: 2 }, // D5

  { freq: 523.25, beats: 1, bass: 220.0 }, // C5
  { freq: 587.33, beats: 1 }, // D5
  { freq: 659.25, beats: 1.5 }, // E5
  { freq: 523.25, beats: 0.5 }, // C5

  { freq: 587.33, beats: 1, bass: 196.0 }, // D5
  { freq: 493.88, beats: 1 }, // B4
  { freq: 523.25, beats: 2 }, // C5

  { freq: 783.99, beats: 1, bass: 261.63 }, // G5
  { freq: 880.0, beats: 1 }, // A5
  { freq: 783.99, beats: 1.5 }, // G5
  { freq: 659.25, beats: 0.5 }, // E5

  { freq: 698.46, beats: 1, bass: 174.61 }, // F5
  { freq: 783.99, beats: 1 }, // G5
  { freq: 659.25, beats: 2 }, // E5

  { freq: 587.33, beats: 1, bass: 196.0 }, // D5
  { freq: 659.25, beats: 1 }, // E5
  { freq: 587.33, beats: 1 }, // D5
  { freq: 493.88, beats: 1 }, // B4

  { freq: 523.25, beats: 3, bass: 261.63 }, // C5
  { freq: null, beats: 1 }, // gentle breath before repeating
];

const BEAT_SECONDS = 0.62;

class MusicBoxPlayer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private timer: number | null = null;
  private stepIndex = 0;
  private playing = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.16;
      this.masterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  private playTone(freq: number, duration: number, volume: number, type: OscillatorType = 'sine'): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    const overtoneGain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    // Subtle music-box bell shimmer one octave higher
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, now);
    overtoneGain.gain.setValueAtTime(0.14, now);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(volume, now + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(env);
    overtone.connect(overtoneGain);
    overtoneGain.connect(env);
    env.connect(this.masterGain);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + duration + 0.05);
    overtone.stop(now + duration + 0.05);
  }

  private scheduleNext(): void {
    if (!this.playing) return;
    const step = MELODY[this.stepIndex];
    const stepMs = step.beats * BEAT_SECONDS * 1000;

    if (step.freq) {
      this.playTone(step.freq, Math.max(1.4, step.beats * BEAT_SECONDS * 1.9), 0.34, 'sine');
    }
    if (step.bass) {
      this.playTone(step.bass, 2.8, 0.16, 'sine');
    }

    this.stepIndex = (this.stepIndex + 1) % MELODY.length;
    this.timer = window.setTimeout(() => this.scheduleNext(), stepMs);
  }

  async start(): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return false;
      }
    }
    if (ctx.state !== 'running') {
      return false;
    }
    if (this.playing) return true;
    this.playing = true;
    this.scheduleNext();
    return true;
  }

  stop(): void {
    this.playing = false;
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
  }

  isPlaying(): boolean {
    return this.playing;
  }
}

export const musicBox = new MusicBoxPlayer();
