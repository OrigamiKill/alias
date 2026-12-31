export type SoundKind = 'start' | 'correct' | 'skip' | 'tick' | 'end';

let audioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (audioContext) return audioContext;

  const AudioContextClass = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return null;

  try {
    audioContext = new AudioContextClass();
  } catch {
    return null;
  }
  return audioContext;
}

function tone(context: AudioContext, frequency: number, startOffset: number, duration: number, volume = 0.05): void {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const startAt = context.currentTime + startOffset;
  const endAt = startAt + duration;

  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(frequency, startAt);
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(volume, startAt + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, endAt);

  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(startAt);
  oscillator.stop(endAt + 0.02);
}

export function playSound(kind: SoundKind, enabled: boolean): void {
  if (!enabled) return;
  const context = getAudioContext();
  if (!context) return;
  if (context.state === 'suspended') {
    void context.resume().catch(() => undefined);
  }

  switch (kind) {
    case 'start':
      tone(context, 392, 0, 0.11);
      tone(context, 523.25, 0.1, 0.16);
      break;
    case 'correct':
      tone(context, 659.25, 0, 0.09, 0.045);
      tone(context, 880, 0.07, 0.14, 0.045);
      break;
    case 'skip':
      tone(context, 246.94, 0, 0.11, 0.035);
      tone(context, 196, 0.09, 0.16, 0.035);
      break;
    case 'tick':
      tone(context, 587.33, 0, 0.07, 0.025);
      break;
    case 'end':
      tone(context, 523.25, 0, 0.13, 0.045);
      tone(context, 392, 0.13, 0.13, 0.045);
      tone(context, 261.63, 0.26, 0.26, 0.045);
      break;
  }
}
