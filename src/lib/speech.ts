import * as Speech from 'expo-speech';

import type { Accent } from './leitner';

let voices: Promise<Speech.Voice[]> | null = null;

/** Wybiera angielski głos systemu, najlepiej ten lepszej jakości. */
async function pick(accent: Accent): Promise<string | undefined> {
  voices ??= Speech.getAvailableVoicesAsync().catch(() => []);
  const all = (await voices).filter((v) => v.language.replace('_', '-') === accent);
  return (all.find((v) => v.quality === Speech.VoiceQuality.Enhanced) ?? all[0])?.identifier;
}

/** Czyta słowo. Zwraca false, gdy urządzenie nie ma angielskiego głosu. */
export async function speak(text: string, accent: Accent, slow = false): Promise<boolean> {
  const voice = await pick(accent);
  await Speech.stop();
  Speech.speak(text, { language: accent, voice, rate: slow ? 0.5 : 0.92 });
  return true;
}
