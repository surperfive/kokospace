/**
 * Lightweight zero-dependency Web Audio procedural SFX engine for KokoSpace
 * Portrait Mobile Game UI. Produces crisp, gentle Cloud-Candy chimes and tactile
 * pops without bundling external audio files.
 */

const SFX_STORAGE_KEY = 'koko_mobile_sfx_enabled';

let audioCtx: AudioContext | null = null;
let sfxEnabledCache: boolean | null = null;

export function isSfxEnabled(): boolean {
  if (sfxEnabledCache !== null) return sfxEnabledCache;
  if (typeof window === 'undefined') return true;
  const saved = window.localStorage.getItem(SFX_STORAGE_KEY);
  sfxEnabledCache = saved === null ? true : saved === '1';
  return sfxEnabledCache;
}

export function setSfxEnabled(enabled: boolean): void {
  sfxEnabledCache = enabled;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SFX_STORAGE_KEY, enabled ? '1' : '0');
    } catch {
      // ignore storage quota errors
    }
  }
}

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!isSfxEnabled()) return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freqStart: number,
  freqEnd: number,
  durationSec: number,
  gainPeak: number,
  type: OscillatorType = 'sine',
  delaySec = 0
): void {
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + durationSec);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + Math.min(0.014, durationSec * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.015);
}

/** Tactile candy button tap */
export function playTapSfx(): void {
  playTone(540, 740, 0.065, 0.06, 'triangle');
}

/** Bottom-sheet slide open whoosh-pop */
export function playOpenSheetSfx(): void {
  playTone(420, 660, 0.085, 0.055, 'sine', 0);
  playTone(660, 880, 0.075, 0.045, 'triangle', 0.045);
}

/** Bottom-sheet close gentle drop */
export function playCloseSheetSfx(): void {
  playTone(600, 390, 0.075, 0.045, 'sine');
}

/** Sit / Carry / Interact boing */
export function playActionSfx(): void {
  playTone(360, 720, 0.11, 0.07, 'sine', 0);
  playTone(720, 960, 0.08, 0.045, 'triangle', 0.05);
}

/** Cheer / Reaction ascending chime (pitch rises with combo streak) */
export function playCheerSfx(combo = 1): void {
  const shift = Math.min(combo - 1, 6) * 55;
  playTone(580 + shift, 820 + shift, 0.09, 0.065, 'sine', 0);
  playTone(860 + shift, 1140 + shift, 0.12, 0.055, 'triangle', 0.055);
}
