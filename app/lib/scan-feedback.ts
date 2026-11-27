/**
 * Sound + vibration for each scan, so warehouse staff can keep their eyes on the box.
 * Fired on the same tick as the on-screen result. Silent where the browser does not allow audio yet.
 */
import { Platform, Vibration } from "react-native";

type Tone = "ok" | "warn" | "error";

const VIBRATION: Record<Tone, number | number[]> = { ok: 40, warn: [0, 60, 40, 60], error: [0, 120, 60, 120] };

let audio: AudioContext | null = null;

function beep(frequency: number, startAt: number, duration: number) {
  if (!audio) return;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.frequency.value = frequency;
  oscillator.type = "sine";
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(0.25, startAt + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(startAt);
  oscillator.stop(startAt + duration + 0.02);
}

export function scanFeedback(tone: Tone) {
  // In the app a vibration is enough: the phone is in the courier's hand.
  if (Platform.OS !== "web") {
    Vibration.vibrate(VIBRATION[tone]);
    return;
  }
  try {
    if (typeof window === "undefined") return;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctor && !audio) audio = new Ctor();
    if (audio?.state === "suspended") void audio.resume();
    const now = audio?.currentTime ?? 0;
    if (tone === "ok") beep(1320, now, 0.09);
    else if (tone === "warn") beep(880, now, 0.14);
    else {
      beep(330, now, 0.12);
      beep(330, now + 0.18, 0.12);
    }
    navigator.vibrate?.(tone === "ok" ? 40 : tone === "warn" ? [60, 40, 60] : [120, 60, 120]);
  } catch {
    // Feedback is a courtesy; never break a scan because of it.
  }
}
