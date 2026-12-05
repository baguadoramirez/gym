// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Sensores de movimiento del móvil (acelerómetro con gravedad y giroscopio) desde el navegador.
// Muestras: { t (s), ax, ay, az (m/s²), gx, gy, gz (°/s) } en ejes del móvil.
// Mientras se graba, la pantalla no se apaga (si se apaga, el navegador deja de enviar datos).

export const motionAvailable = () => typeof window !== 'undefined' && 'DeviceMotionEvent' in window;

/** En iPhone hay que pedir permiso (al tocar un botón). Devuelve true si se puede usar. */
export async function requestMotion() {
  if (!motionAvailable()) return false;
  const ask = window.DeviceMotionEvent.requestPermission;
  if (typeof ask !== 'function') return true;
  try { return (await ask.call(window.DeviceMotionEvent)) === 'granted'; } catch { return false; }
}

/** Escucha los sensores: onSample(muestra) en cada lectura. Devuelve la función para parar. */
export function listenMotion(onSample) {
  if (!motionAvailable()) return () => {};
  const handler = (e) => {
    const a = e.accelerationIncludingGravity;
    if (!a || a.x == null) return;
    const r = e.rotationRate ?? {};
    // rotationRate: alpha gira alrededor de z, beta de x y gamma de y
    onSample({ t: e.timeStamp / 1000, ax: a.x, ay: a.y, az: a.z, gx: r.beta ?? 0, gy: r.gamma ?? 0, gz: r.alpha ?? 0 });
  };
  addEventListener('devicemotion', handler);
  return () => removeEventListener('devicemotion', handler);
}

let lock = null;
/** Pantalla siempre encendida mientras se mide (si el navegador lo permite). */
export async function keepAwake(on) {
  try {
    if (on && !lock && navigator.wakeLock) {
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => { lock = null; });
    } else if (!on && lock) {
      await lock.release();
      lock = null;
    }
  } catch { lock = null; }
}

/** Graba: listenMotion + pantalla encendida. Devuelve la función para parar. */
export function recordMotion(onSample) {
  keepAwake(true);
  const stop = listenMotion(onSample);
  return () => { stop(); keepAwake(false); };
}
