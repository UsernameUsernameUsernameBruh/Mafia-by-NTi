const SEAT_PITCHES = [
  1.0, 0.84, 1.18, 0.9, 1.12, 0.82, 1.2, 0.94,
  1.08, 0.86, 1.15, 0.92, 1.05, 0.88, 1.17, 0.96,
];

const PREFERRED_VOICES = [
  'google us english',
  'google uk english male',
  'google uk english female',
  'samantha',
  'daniel',
  'alex',
  'aaron',
  'nicky',
  'karen',
  'arthur',
  'martha',
  'microsoft david',
  'microsoft zira',
  'microsoft mark',
  'microsoft aria',
  'microsoft guy',
  'microsoft jenny',
];

const BLOCKED_VOICES = [
  'cello',
  'good news',
  'bad news',
  'organ',
  'bells',
  'boing',
  'bubble',
  'zarvox',
  'trinoid',
  'albert',
  'fred',
  'bahh',
  'deranged',
  'hysterical',
  'junior',
  'princess',
  'ralph',
  'whisper',
  'kathy',
  'jester',
  'superstar',
  'wobble',
  'eddy',
  'flo',
  'grandma',
  'grandpa',
  'reed',
  'rocko',
  'sandy',
  'shelley',
];

function selectCleanVoices(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice[] {
  const enVoices = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith('en'));
  const pool = (enVoices.length > 0 ? enVoices : voices).filter((v) => {
    const lower = v.name.toLowerCase();
    return !BLOCKED_VOICES.some((bad) => lower.includes(bad));
  });
  const preferred = pool.filter((v) => {
    const lower = v.name.toLowerCase();
    return PREFERRED_VOICES.some((good) => lower.includes(good));
  });
  return (preferred.length > 0 ? preferred : pool).slice(0, 3);
}

class NoirAudioController {
  private ctx: AudioContext | null = null;
  private voices: SpeechSynthesisVoice[] = [];
  private activeTimer: number | null = null;
  public muted = false;
  public voiceEnabled = false;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const refresh = () => {
        this.voices = selectCleanVoices(window.speechSynthesis.getVoices());
      };
      refresh();
      window.speechSynthesis.addEventListener?.('voiceschanged', refresh);
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  stopSpeech(): void {
    if (this.activeTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.activeTimer);
      this.activeTimer = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser speech errors
      }
    }
  }

  speakLine(text: string, speakerId = 0, onDone?: () => void): boolean {
    this.stopSpeech();
    if (
      this.muted ||
      !this.voiceEnabled ||
      typeof window === 'undefined' ||
      !('speechSynthesis' in window)
    ) {
      return false;
    }
    try {
      if (this.voices.length === 0) {
        this.voices = selectCleanVoices(window.speechSynthesis.getVoices());
      }
      const utter = new SpeechSynthesisUtterance(text);
      const picked =
        this.voices.length > 0 ? this.voices[Math.abs(speakerId) % this.voices.length] : null;
      if (picked) utter.voice = picked;
      utter.pitch = SEAT_PITCHES[Math.abs(speakerId) % SEAT_PITCHES.length];
      const lowerName = picked?.name.toLowerCase() || '';
      utter.rate = lowerName.includes('uk') || lowerName.includes('google') ? 1.0 : 0.96;
      utter.volume = 0.88;

      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        if (this.activeTimer !== null) {
          window.clearTimeout(this.activeTimer);
          this.activeTimer = null;
        }
        onDone?.();
      };
      utter.onend = finish;
      utter.onerror = finish;
      const fallbackMs = Math.min(9000, Math.max(2400, text.length * 65 + 1200));
      this.activeTimer = window.setTimeout(finish, fallbackMs);
      window.speechSynthesis.speak(utter);
      return true;
    } catch {
      return false;
    }
  }

  playClick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.045);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  playNightFall(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [146.83, 174.61].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      gain.gain.setValueAtTime(0.001, now + idx * 0.08);
      gain.gain.linearRampToValueAtTime(0.06, now + idx * 0.08 + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.58);
    });
  }

  playDawnBell(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(784, now);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.62);
  }

  playGavel(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.16);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  playVictory(won: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = won ? [261.63, 329.63, 392, 523.25] : [220, 196, 174.61];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.07, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.44);
    });
  }
}

export const noirAudio = new NoirAudioController();
