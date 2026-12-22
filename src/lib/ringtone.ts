"use client";

/**
 * Ring sounds for attention calls, made with Web Audio so there is no file to load.
 * Phones only allow sound after the person has touched the app once since opening it,
 * so AppShell calls armRingtone() to unlock it on the first touch.
 */

type Kind = "incoming" | "outgoing";

let ctx: AudioContext | null = null;
let ringing = false;

function audio(): AudioContext | null {
  if (typeof window === "undefined" || !("AudioContext" in window)) return null;
  ctx ??= new AudioContext();
  return ctx;
}

/** Unlocks sound on touch. Returns a cleanup. */
export function armRingtone(): () => void {
  let unlocked = false;
  const unlock = () => {
    if (unlocked && !ringing) return;
    const a = audio();
    if (!a || a.state === "running") return;
    void a
      .resume()
      .then(() => {
        unlocked = true;
        // Sleep until a call comes, so other audio on the phone isn't affected.
        if (!ringing) void a.suspend();
      })
      .catch(() => {});
  };
  // iPhone only counts the end of a touch as permission to play sound.
  window.addEventListener("pointerup", unlock);
  window.addEventListener("keydown", unlock);
  return () => {
    window.removeEventListener("pointerup", unlock);
    window.removeEventListener("keydown", unlock);
  };
}

function note(a: AudioContext, freq: number, at: number, length: number, volume: number) {
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = "triangle";
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(volume, at + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, at + length);
  osc.connect(gain).connect(a.destination);
  osc.start(at);
  osc.stop(at + length);
}

function pattern(a: AudioContext, kind: Kind) {
  const t = a.currentTime + 0.05;
  if (kind === "outgoing") {
    // A soft "tuut" so the caller knows it is ringing.
    note(a, 425, t, 0.9, 0.08);
    return;
  }
  [784, 988, 1175, 988, 784, 988, 1175, 1568].forEach((f, i) => note(a, f, t + i * 0.16, 0.3, 0.5));
}

const EVERY = { incoming: 2200, outgoing: 3000 } as const;

/** Rings (and vibrates, where the phone lets web apps) until the returned function is called. */
export function startRing(kind: Kind): () => void {
  const a = audio();
  ringing = true;
  const play = () => {
    if (kind === "incoming") navigator.vibrate?.([400, 200, 400]);
    // Nothing is queued while sound is locked, or it would all play at once later.
    if (a?.state === "running") pattern(a, kind);
  };
  void a?.resume().catch(() => {});
  const first = setTimeout(play, 120);
  const id = setInterval(play, EVERY[kind]);
  return () => {
    ringing = false;
    clearTimeout(first);
    clearInterval(id);
    if (kind === "incoming") navigator.vibrate?.(0);
    void a?.suspend().catch(() => {});
  };
}
