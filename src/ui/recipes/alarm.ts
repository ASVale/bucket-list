import { Platform, Vibration } from 'react-native';

import { haptic } from '@/forms/shared/haptics';
import { useSettings } from '@/state/settings';

let audio: AudioContext | null = null;

/**
 * A browser only lets a page make a sound once the person has pressed something
 * on it, so this is called by the press that starts a timer.
 */
export function readyAlarm(): void {
  if (Platform.OS !== 'web') return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume();
  } catch {
    // No sound here. The timer still says so on the page.
  }
}

/**
 * Three double pips in a browser, made on the spot. On a phone it buzzes (if
 * taps are allowed to), and the sound is the notification's: see `scheduleTimer`.
 */
export function soundAlarm(): void {
  haptic.warned();
  if (Platform.OS !== 'web') {
    if (useSettings.getState().haptics) Vibration.vibrate([0, 500, 250, 500, 250, 500]);
    return;
  }
  if (!audio) return;
  for (const at of [0, 0.18, 0.7, 0.88, 1.4, 1.58]) {
    const [pip, loudness] = [audio.createOscillator(), audio.createGain()];
    const start = audio.currentTime + at;
    pip.frequency.value = 1046;
    loudness.gain.setValueAtTime(0.0001, start);
    loudness.gain.exponentialRampToValueAtTime(0.22, start + 0.015);
    loudness.gain.exponentialRampToValueAtTime(0.0001, start + 0.14);
    pip.connect(loudness).connect(audio.destination);
    pip.start(start);
    pip.stop(start + 0.15);
  }
}
