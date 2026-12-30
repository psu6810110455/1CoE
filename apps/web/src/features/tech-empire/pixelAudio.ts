/**
 * Lightweight 8-bit Web Audio API SFX synthesizer (zero external mp3 files).
 */

type SfxKind = 'click' | 'build' | 'endTurn' | 'error' | 'repair';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  type: OscillatorType = 'square',
  gainPeak = 0.045,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const now = ctx.currentTime + startOffsetSec;

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.01);
}

export function playPixelSfx(kind: SfxKind, enabled: boolean): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    switch (kind) {
      case 'click':
        playTone(ctx, 620, 0, 0.045, 'square', 0.03);
        break;
      case 'build':
        playTone(ctx, 440, 0, 0.06, 'square', 0.045);
        playTone(ctx, 660, 0.065, 0.09, 'triangle', 0.055);
        break;
      case 'repair':
        playTone(ctx, 520, 0, 0.05, 'square', 0.04);
        playTone(ctx, 780, 0.055, 0.08, 'square', 0.04);
        break;
      case 'endTurn':
        playTone(ctx, 523.25, 0, 0.07, 'triangle', 0.05);
        playTone(ctx, 659.25, 0.075, 0.07, 'triangle', 0.05);
        playTone(ctx, 783.99, 0.15, 0.12, 'triangle', 0.055);
        break;
      case 'error':
        playTone(ctx, 210, 0, 0.07, 'sawtooth', 0.045);
        playTone(ctx, 165, 0.08, 0.1, 'sawtooth', 0.045);
        break;
    }
  } catch {
    // Ignore audio context restrictions
  }
}
