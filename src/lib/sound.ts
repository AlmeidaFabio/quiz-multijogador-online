export type SoundKind =
  | 'click'
  | 'pop'
  | 'correct'
  | 'wrong'
  | 'notice'
  | 'countdown'
  | 'tick'
  | 'start'
  | 'finish';

type SoundNote = {
  frequency: number;
  duration: number;
  delay?: number;
  type?: OscillatorType;
  volume?: number;
  slideTo?: number;
};

const SOUND_NOTES: Record<SoundKind, SoundNote[]> = {
  click: [{ frequency: 640, duration: 0.06, type: 'triangle', volume: 0.05 }],
  pop: [{ frequency: 420, duration: 0.09, type: 'sine', volume: 0.045, slideTo: 760 }],
  correct: [
    { frequency: 660, duration: 0.12, type: 'triangle', volume: 0.06 },
    { frequency: 880, duration: 0.14, delay: 0.1, type: 'triangle', volume: 0.045 },
    { frequency: 1320, duration: 0.18, delay: 0.2, type: 'sine', volume: 0.035 }
  ],
  wrong: [
    { frequency: 240, duration: 0.16, type: 'sawtooth', volume: 0.05, slideTo: 150 },
    { frequency: 170, duration: 0.18, delay: 0.12, type: 'sawtooth', volume: 0.035, slideTo: 110 }
  ],
  notice: [{ frequency: 540, duration: 0.09, type: 'sine', volume: 0.05 }],
  countdown: [{ frequency: 440, duration: 0.08, type: 'square', volume: 0.032 }],
  tick: [{ frequency: 920, duration: 0.05, type: 'square', volume: 0.032 }],
  start: [
    { frequency: 392, duration: 0.1, type: 'sine', volume: 0.035 },
    { frequency: 523.25, duration: 0.1, delay: 0.09, type: 'sine', volume: 0.035 },
    { frequency: 659.25, duration: 0.12, delay: 0.18, type: 'sine', volume: 0.035 },
    { frequency: 1046.5, duration: 0.22, delay: 0.3, type: 'sine', volume: 0.03 }
  ],
  finish: [
    { frequency: 523.25, duration: 0.14, type: 'triangle', volume: 0.04 },
    { frequency: 659.25, duration: 0.14, delay: 0.12, type: 'triangle', volume: 0.04 },
    { frequency: 783.99, duration: 0.16, delay: 0.24, type: 'triangle', volume: 0.04 },
    { frequency: 1046.5, duration: 0.34, delay: 0.38, type: 'triangle', volume: 0.035 }
  ]
};

const MASTER_GAIN = 8;

export class SoundEngine {
  private context: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  private ensureOutput(context: AudioContext): GainNode {
    if (this.masterGain) return this.masterGain;
    const master = context.createGain();
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -3;
    limiter.knee.value = 6;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.25;
    master.connect(limiter);
    limiter.connect(context.destination);
    this.masterGain = master;
    return master;
  }

  play(kind: SoundKind, volume = 1): void {
    if (volume <= 0) return;
    const level = Math.min(1, Math.max(0, volume));
    const AudioCtor = window.AudioContext
      ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor || typeof AudioCtor !== 'function') return;
    if (!this.context) {
      this.context = new AudioCtor();
    }
    const context = this.context;
    if (context.state === 'suspended') {
      void context.resume();
    }
    const output = this.ensureOutput(context);
    output.gain.setValueAtTime(level * MASTER_GAIN, context.currentTime);

    const startAt = context.currentTime + 0.01;
    for (const note of SOUND_NOTES[kind]) {
      const oscillator = context.createOscillator();
      const gainNode = context.createGain();
      const noteStart = startAt + (note.delay ?? 0);
      const noteEnd = noteStart + note.duration;
      oscillator.type = note.type ?? 'sine';
      oscillator.frequency.setValueAtTime(note.frequency, noteStart);
      if (note.slideTo) {
        oscillator.frequency.exponentialRampToValueAtTime(note.slideTo, noteEnd);
      }
      gainNode.gain.setValueAtTime(0.0001, noteStart);
      gainNode.gain.exponentialRampToValueAtTime(Math.max(0.0001, note.volume ?? 0.03), noteStart + 0.012);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, noteEnd);
      oscillator.connect(gainNode);
      gainNode.connect(output);
      oscillator.start(noteStart);
      oscillator.stop(noteEnd + 0.02);
    }
  }
}
