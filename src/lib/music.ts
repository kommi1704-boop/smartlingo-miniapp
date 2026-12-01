// Gentle generative ambient pad (Web Audio, no audio files, no network).
// Rules: OFF by default, never starts before a user tap, very quiet, smooth fades, ducks for listening/speaking.
import { audio } from './sfx';

const CHORDS = [
  [220, 261.63, 329.63], // Am
  [174.61, 220, 261.63], // F
  [261.63, 329.63, 392], // C
  [196, 246.94, 293.66], // G
];
const MAX_GAIN = 0.07; // overall ceiling: background, never loud
const CHORD_SEC = 8;

let master: GainNode | null = null;
let timer: number | null = null;
let step = 0;
let wanted = false;
let volume = 0.5;
let duck = 1; // 1 = normal, 0 = silent
let live = new Set<OscillatorNode>();

function level(): number {
  return wanted ? MAX_GAIN * volume * duck : 0;
}

function apply(seconds = 0.6): void {
  const c = audio();
  if (!c || !master) return;
  master.gain.cancelScheduledValues(c.currentTime);
  master.gain.setTargetAtTime(level(), c.currentTime, seconds / 3);
}

function playChord(c: AudioContext, out: AudioNode, freqs: number[]): void {
  const g = c.createGain();
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 900;
  g.gain.setValueAtTime(0.0001, c.currentTime);
  g.gain.linearRampToValueAtTime(1, c.currentTime + 2.5);
  g.gain.linearRampToValueAtTime(0.0001, c.currentTime + CHORD_SEC + 2);
  g.connect(lp).connect(out);
  freqs.forEach((f, i) => {
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.value = f;
    o.detune.value = (i - 1) * 6;
    o.connect(g);
    o.start();
    o.stop(c.currentTime + CHORD_SEC + 2.2);
    live.add(o);
    o.onended = () => live.delete(o);
  });
}

export function startMusic(): void {
  wanted = true;
  const c = audio();
  if (!c) return;
  if (!master) {
    master = c.createGain();
    master.gain.value = 0.0001;
    master.connect(c.destination);
  }
  if (timer === null) {
    const tick = () => {
      if (!wanted || !master) return;
      playChord(c, master, CHORDS[step % CHORDS.length]!);
      step += 1;
    };
    tick();
    timer = window.setInterval(tick, CHORD_SEC * 1000);
  }
  apply(1.5);
}

export function stopMusic(): void {
  wanted = false;
  apply(1);
  if (timer !== null) {
    window.clearInterval(timer);
    timer = null;
  }
}

export function setMusicVolume(v: number): void {
  volume = Math.min(1, Math.max(0, v));
  apply(0.3);
}

/** 1 = normal, 0 = silent (listening/speaking exercises), values between = lowered. */
export function setMusicDuck(factor: number): void {
  duck = Math.min(1, Math.max(0, factor));
  apply(0.5);
}

export function musicStatus(): { playing: boolean; level: number; ducked: boolean } {
  return { playing: wanted && timer !== null, level: master?.gain.value ?? 0, ducked: duck < 1 };
}
