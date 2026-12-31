import type { Accent } from './leitner';

const synth = typeof speechSynthesis === 'undefined' ? undefined : speechSynthesis;
const lang = (v: SpeechSynthesisVoice) => v.lang.replace('_', '-');

/** Przeglądarka podaje listę głosów z opóźnieniem, dlatego chwilę na nią czekamy. */
function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  return new Promise((done) => {
    if (!synth) return done([]);
    const ready = () => synth.getVoices().some((v) => lang(v).startsWith('en'));
    if (ready()) return done(synth.getVoices());
    const finish = () => {
      synth.removeEventListener('voiceschanged', check);
      clearTimeout(timer);
      done(synth.getVoices());
    };
    const check = () => ready() && finish();
    const timer = setTimeout(finish, 1500);
    synth.addEventListener('voiceschanged', check);
  });
}

/** Czyta słowo. Zwraca false, gdy nie ma angielskiego głosu: polski czytałby po polsku. */
export async function speak(text: string, accent: Accent, slow = false): Promise<boolean> {
  const all = (await loadVoices()).filter((v) => lang(v).startsWith('en'));
  const exact = all.filter((v) => lang(v) === accent);
  const pool = exact.length ? exact : all;
  const voice = pool.find((v) => /natural|premium|enhanced|google/i.test(v.name)) ?? pool[0];
  if (!synth || !voice) return false;
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice;
  u.lang = lang(voice);
  u.rate = slow ? 0.55 : 0.95;
  synth.cancel();
  synth.speak(u);
  return true;
}
