// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Pitidos (generados en el navegador, sin archivos de sonido) y vibración, si el móvil la tiene.

let audio = null;

/** El navegador solo deja sonar tras un toque: se prepara al pulsar Empezar o ▶. */
export function unlockAudio() {
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
  } catch {
    audio = null;
  }
}

/** [count] pitidos cortos. */
export function beep(count = 1, frequency = 880) {
  if (!audio) return;
  const start = audio.currentTime + 0.02;
  for (let i = 0; i < count; i++) {
    const t = start + i * 0.28;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'sine';
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.35, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + 0.2);
  }
}

export const vibrate = (pattern) => { try { navigator.vibrate?.(pattern); } catch { /* sin vibración */ } };

/** Aviso de fin: pitidos y vibración. */
export function alert() {
  beep(3);
  vibrate([0, 400, 200, 400]);
}
