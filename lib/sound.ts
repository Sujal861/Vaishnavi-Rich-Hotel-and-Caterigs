/**
 * Stamp sound made with the Web Audio API: a low "thunk" plus a short ink slap.
 * No audio file, so it costs almost nothing on a cheap phone.
 */

let ctx: AudioContext | null = null;
let pending: (() => void) | null = null;

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!ctor) return null;
  if (!ctx) {
    try {
      ctx = new ctor();
    } catch {
      return null;
    }
  }
  return ctx;
}

function thunk(c: AudioContext, at: number, gainValue: number): void {
  // Low body of the stamp.
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(175, at);
  osc.frequency.exponentialRampToValueAtTime(52, at + 0.16);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(0.85 * gainValue, at + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.28);
  osc.connect(gain).connect(c.destination);
  osc.start(at);
  osc.stop(at + 0.3);

  // Short slap of the rubber stamp on paper.
  const length = Math.max(1, Math.floor(c.sampleRate * 0.09));
  const buffer = c.createBuffer(1, length, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2);
  }
  const source = c.createBufferSource();
  source.buffer = buffer;
  const filter = c.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 1350;
  filter.Q.value = 0.7;
  const noiseGain = c.createGain();
  noiseGain.gain.setValueAtTime(0.5 * gainValue, at);
  source.connect(filter).connect(noiseGain).connect(c.destination);
  source.start(at);
}

function chime(c: AudioContext, at: number): void {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, i) => {
    const osc = c.createOscillator();
    const gain = c.createGain();
    const start = at + i * 0.11;
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.22, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);
    osc.connect(gain).connect(c.destination);
    osc.start(start);
    osc.stop(start + 0.45);
  });
}

/** True while a stamp sound is waiting for the first tap (autoplay was blocked). */
export function hasPendingSound(): boolean {
  return pending !== null;
}

/** Call from a pointer event so the browser lets audio play later. */
export function unlockAudio(): void {
  const c = getContext();
  if (!c) return;
  if (c.state === "suspended") {
    c.resume()
      .then(() => {
        if (pending && c.state === "running") {
          const run = pending;
          pending = null;
          run();
        }
      })
      .catch(() => {
        /* Audio blocked. The next tap will try again. */
      });
  }
}

/** Play the stamp sound. If autoplay is blocked, it plays on the first tap. */
export function playStampSound(celebrate = false): void {
  const c = getContext();
  if (!c) return;

  const run = () => {
    const now = c.currentTime;
    thunk(c, now, 1);
    if (celebrate) chime(c, now + 0.36);
  };

  if (c.state === "suspended") {
    pending = run;
    c.resume()
      .then(() => {
        if (c.state === "running" && pending === run) {
          pending = null;
          run();
        }
      })
      .catch(() => {
        /* Stays pending until the first pointer tap. */
      });
    return;
  }
  run();
}
