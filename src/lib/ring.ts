// Two or three notes when something new has come in. A browser allows sound only after a real touch, so the first touch
// opens it. Nothing rings while an app plays by itself.
import { embedded, read, write } from './shared.ts';

let sound: AudioContext | null = null;
let notesLeft = 0;
const open = (event: Event) => {
  if (!event.isTrusted) return;
  for (const kind of ['click', 'keydown']) removeEventListener(kind, open, true);
  sound = new AudioContext();
};
for (const kind of ['click', 'keydown']) addEventListener(kind, open, true);

const plays = () => document.documentElement.dataset.auto === 'on';

/** Notes in hertz, one after the other, and for a phone in a pocket the same as shakes in milliseconds. */
export function ring(notes: number[], shakes: number[] = []) {
  if (plays()) return;
  if (sound && shakes.length) navigator.vibrate?.(shakes);
  if (!sound) return;
  void sound.resume();
  const from = sound.currentTime + 0.02;
  notes.forEach((note, i) => {
    const [at, tone, loud] = [from + i * 0.17, sound!.createOscillator(), sound!.createGain()];
    tone.type = 'triangle';
    tone.frequency.value = note;
    loud.gain.setValueAtTime(0.0001, at);
    loud.gain.exponentialRampToValueAtTime(0.32, at + 0.012);
    loud.gain.exponentialRampToValueAtTime(0.0001, at + 0.5);
    tone.connect(loud).connect(sound!.destination);
    tone.start(at);
    tone.stop(at + 0.52);
    notesLeft++;
    // An open loudspeaker costs battery.
    tone.onended = () => --notesLeft || void sound!.suspend();
  });
}

const name = 'luqma.quiet';
export const isQuiet = () => !embedded && read(name) !== null;
export const keepQuiet = (quiet: boolean) => write(name, quiet ? 'yes' : null);
