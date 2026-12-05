// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Análisis de las grabaciones de los sensores: dominadas,
// balanceo de cadera (Pallof en el bolsillo) y ángulo del muslo (contador de bolsillo).
// Muestra: { t (s), ax, ay, az (m/s², con gravedad), gx, gy, gz (°/s) }, en ejes del móvil.

const mean = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);
const rms = (v) => Math.sqrt(mean(v.map((x) => x * x)));
function std(v) {
  const m = mean(v);
  return Math.sqrt(mean(v.map((x) => (x - m) * (x - m))));
}
const hyp = (...v) => Math.sqrt(v.reduce((a, x) => a + x * x, 0));
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
// Como Math.max(...lista) pero sin límite de tamaño
const maxOf = (v) => v.reduce((a, b) => (b > a || Number.isNaN(b) ? b : a), -Infinity);
const minOf = (v) => v.reduce((a, b) => (b < a || Number.isNaN(b) ? b : a), Infinity);

/** Media móvil centrada de windowSeconds: suaviza sin desplazar la señal en el tiempo. */
export function smooth(values, times, windowSeconds) {
  const half = windowSeconds / 2;
  let start = 0; let end = 0; let sum = 0;
  return values.map((_, index) => {
    while (end < values.length && times[end] <= times[index] + half) sum += values[end++];
    while (times[start] < times[index] - half) sum -= values[start++];
    return sum / (end - start);
  });
}

function localStd(values, times, windowSeconds) {
  const average = smooth(values, times, windowSeconds);
  const squares = smooth(values.map((v) => v * v), times, windowSeconds);
  return squares.map((sq, i) => Math.sqrt(Math.max(0, sq - average[i] * average[i])));
}

/** Intervalo entre muestras, acotado para que un hueco en los eventos no dispare la integración. */
const getSteps = (times) => times.map((t, i) => (i === 0 ? 0 : Math.min(Math.max(t - times[i - 1], 0), 0.1)));

function integrate(values, steps) {
  let total = 0;
  return values.map((v, i) => {
    if (i > 0) total += ((v + values[i - 1]) / 2) * steps[i];
    return total;
  });
}

/** Resta la recta de mínimos cuadrados (sesgo del giroscopio integrado). */
function detrend(values, times) {
  const tMean = mean(times);
  const vMean = mean(values);
  let num = 0; let den = 0;
  times.forEach((t, i) => { num += (t - tMean) * (values[i] - vMean); den += (t - tMean) * (t - tMean); });
  const slope = den !== 0 ? num / den : 0;
  return values.map((v, i) => v - (vMean + slope * (times[i] - tMean)));
}

export function normalizeSamples(samples) {
  const valid = samples.filter((s) => [s.t, s.ax, s.ay, s.az].every(Number.isFinite));
  const t0 = valid[0]?.t ?? 0;
  const fin = (x) => (Number.isFinite(x) ? x : 0);
  return valid.map((s) => ({ t: s.t - t0, ax: s.ax, ay: s.ay, az: s.az, gx: fin(s.gx), gy: fin(s.gy), gz: fin(s.gz) }));
}

const gyro = (s, axis) => (axis === 0 ? s.gx : axis === 1 ? s.gy : s.gz);
const accel = (s, axis) => (axis === 0 ? s.ax : axis === 1 ? s.ay : s.az);
function normalize(v) {
  const length = hyp(...v) || 1;
  return v.map((x) => x / length);
}
// Gira [up] con la velocidad angular w (rad/s) durante [step] segundos
const rotate = (up, w, step) => [
  up[0] - ((w[1] * up[2]) - (w[2] * up[1])) * step,
  up[1] - ((w[2] * up[0]) - (w[0] * up[2])) * step,
  up[2] - ((w[0] * up[1]) - (w[1] * up[0])) * step,
];

// ---------- Puntos de giro ----------

/** Un máximo o mínimo cuenta cuando la señal se aleja threshold de él: [{ type: 'high'|'low', index }]. */
export function findPivots(values, threshold, includeTrailing = true) {
  const pivots = [];
  let mode = 0; let maxIndex = 0; let minIndex = 0; let candidate = 0;
  for (let index = 1; index < values.length; index++) {
    const value = values[index];
    if (mode === 0) {
      if (value > values[maxIndex]) maxIndex = index;
      if (value < values[minIndex]) minIndex = index;
      if (values[maxIndex] - values[minIndex] >= threshold) {
        if (maxIndex > minIndex) { pivots.push({ type: 'low', index: minIndex }); mode = 1; candidate = maxIndex; } else { pivots.push({ type: 'high', index: maxIndex }); mode = -1; candidate = minIndex; }
      }
    } else if (mode === 1) {
      if (value > values[candidate]) candidate = index;
      else if (values[candidate] - value >= threshold) { pivots.push({ type: 'high', index: candidate }); mode = -1; candidate = index; }
    } else if (value < values[candidate]) {
      candidate = index;
    } else if (value - values[candidate] >= threshold) {
      pivots.push({ type: 'low', index: candidate }); mode = 1; candidate = index;
    }
  }
  // Si la grabación acaba arriba, esa subida también cuenta
  if (mode === 1 && includeTrailing) pivots.push({ type: 'high', index: candidate });
  return pivots;
}

// ---------- Dominadas (y el modo "vertical" del contador de bolsillo) ----------

export const DEFAULT_PULLUP_OPTIONS = Object.freeze({ minRom: 0.15, maxRom: 1.0, pivotThreshold: 0.1, extremeThreshold: 0.08, stillStd: 0.2, stillMean: 0.25 });

/**
 * { duration, reps: [{ rom, duration, meanVelocity, peakVelocity, highTime }], romMean, romSd,
 * meanVelocity, discarded, series: { t, value } } o null si la grabación es muy corta.
 */
export function analyzePullups(raw, options = DEFAULT_PULLUP_OPTIONS) {
  const o = { ...DEFAULT_PULLUP_OPTIONS, ...options };
  const samples = normalizeSamples(raw);
  if (samples.length < 20) return null;
  const times = samples.map((s) => s.t);
  const steps = getSteps(times);
  const n = samples.length;

  const magnitude = samples.map((s) => hyp(s.ax, s.ay, s.az));
  const sortedMagnitude = [...magnitude].sort((a, b) => a - b);
  const gravityNorm = sortedMagnitude[Math.floor(n / 2)] || 9.81;
  const gyroBias = [0, 1, 2].map((axis) => mean(samples.map((s) => gyro(s, axis))));
  const startSamples = samples.filter((s) => s.t <= 0.5);
  let up = normalize([0, 1, 2].map((axis) => mean(startSamples.map((s) => accel(s, axis)))));
  const gravityTimeConstant = 2;
  const vertical = smooth(samples.map((sample, index) => {
    const step = steps[index];
    if (step > 0) {
      const w = [0, 1, 2].map((axis) => ((gyro(sample, axis) - gyroBias[axis]) * Math.PI) / 180);
      const rotated = rotate(up, w, step);
      const measured = normalize([sample.ax, sample.ay, sample.az]);
      const weight = step / (gravityTimeConstant + step);
      up = normalize([0, 1, 2].map((k) => ((1 - weight) * rotated[k]) + (weight * measured[k])));
    }
    return (sample.ax * up[0]) + (sample.ay * up[1]) + (sample.az * up[2]) - gravityNorm;
  }), times, 0.1);

  const localMean = smooth(vertical, times, 0.5);
  const verticalStd = localStd(vertical, times, 0.5);
  const turning = smooth(samples.map((s) => hyp(s.gx - gyroBias[0], s.gy - gyroBias[1], s.gz - gyroBias[2])), times, 0.5);
  const still = Array.from({ length: n }, (_, i) => verticalStd[i] < o.stillStd && Math.abs(localMean[i]) < o.stillMean && turning[i] < 25);

  const findRuns = (mask) => {
    const runs = [];
    let start = 0;
    while (start < n) {
      let end = start;
      while (end < n && mask[end] === mask[start]) end++;
      if (mask[start]) runs.push({ start, end, length: times[end - 1] - times[start] });
      start = end;
    }
    return runs;
  };
  for (const run of findRuns(still)) {
    const atEdge = run.start === 0 || run.end === n;
    if (run.length < 0.25 || (!atEdge && run.length < 0.8)) still.fill(false, run.start, run.end);
  }
  const fineMean = smooth(vertical, times, 0.2);
  const fineStd = localStd(vertical, times, 0.2);
  const shortPauses = findRuns(Array.from({ length: n }, (_, i) => !still[i] && fineStd[i] < o.stillStd && Math.abs(fineMean[i]) < o.stillMean && turning[i] < 25))
    .filter((r) => r.length >= 0.15);

  const integrateAnchored = (anchors) => {
    const result = new Array(n).fill(0);
    let index = 0;
    while (index < n) {
      if (anchors[index]) { index++; continue; }
      const start = index;
      while (index < n && !anchors[index]) index++;
      const end = index;
      let current = 0;
      for (let i = start; i < end; i++) {
        if (i > 0) current += ((vertical[i] + vertical[i - 1]) / 2) * steps[i];
        result[i] = current;
      }
      if (end < n) {
        const origin = times[Math.max(start - 1, 0)];
        const closing = current + ((vertical[end] + vertical[end - 1]) / 2) * steps[end];
        const span = (times[end] - origin) || 1;
        for (let i = start; i < end; i++) result[i] -= closing * ((times[i] - origin) / span);
      }
    }
    return result;
  };

  let velocity = integrateAnchored(still);
  let position = integrate(velocity, steps);
  for (let k = 0; k < 3; k++) {
    const trend = smooth(position, times, 8);
    const extremes = findPivots(position.map((v, i) => v - trend[i]), o.extremeThreshold, true);
    const anchors = [...still];
    for (const pivot of extremes) {
      const pause = shortPauses.find((run) => times[pivot.index] >= times[run.start] - 0.3 && times[pivot.index] <= times[run.end - 1] + 0.3);
      if (pause) anchors.fill(true, pause.start, pause.end); else anchors[pivot.index] = true;
    }
    velocity = integrateAnchored(anchors);
    position = integrate(velocity, steps);
  }

  // Gráfico: se resta una línea por los puntos bajos (la deriva no hace subir la curva)
  const lows = findPivots(position, o.pivotThreshold, true).filter((p) => p.type === 'low');
  let display = position;
  if (lows.length >= 2) {
    const first = lows[0].index;
    const last = lows.at(-1).index;
    let segment = 0;
    const baseline = position.map((_, i) => {
      if (i <= first) return position[first];
      if (i >= last) return position[last];
      while (lows[segment + 1].index < i) segment++;
      const a = lows[segment].index;
      const b = lows[segment + 1].index;
      return position[a] + ((position[b] - position[a]) * (times[i] - times[a])) / ((times[b] - times[a]) || 1);
    });
    display = position.map((v, i) => v - baseline[i]);
  }

  // Sin quietud al final, la última subida no tiene corrección de deriva: no se cuenta
  const pivots = findPivots(position, o.pivotThreshold, still[n - 1]);
  const reps = [];
  let discarded = 0;
  pivots.forEach((pivot, pivotIndex) => {
    const previous = pivots[pivotIndex - 1];
    if (pivot.type !== 'high' || previous?.type !== 'low') return;
    const rom = position[pivot.index] - position[previous.index];
    if (rom < o.minRom) return;
    if (rom > o.maxRom) { discarded++; return; }
    let riseStart = previous.index;
    while (riseStart < pivot.index && position[riseStart + 1] - position[previous.index] < 0.005) riseStart++;
    let riseEnd = riseStart;
    while (riseEnd < pivot.index && position[pivot.index] - position[riseEnd] > 0.005) riseEnd++;
    const duration = times[riseEnd] - times[riseStart];
    reps.push({ rom, duration, meanVelocity: duration > 0 ? rom / duration : null, peakVelocity: maxOf(velocity.slice(riseStart, riseEnd + 1)), highTime: times[pivot.index] });
  });
  const roms = reps.map((r) => r.rom);
  const lowest = minOf(display);
  return {
    duration: times[n - 1],
    reps,
    romMean: roms.length ? mean(roms) : null,
    romSd: roms.length > 1 ? std(roms) : null,
    meanVelocity: reps.length ? mean(reps.map((r) => r.meanVelocity).filter((v) => v != null && Number.isFinite(v))) : null,
    discarded,
    series: { t: times, value: display.map((v) => v - lowest) },
  };
}

// ---------- Contador de bolsillo: orientación del muslo ----------

function trackOrientation(samples, bias = null) {
  const steps = getSteps(samples.map((s) => s.t));
  const startSamples = samples.filter((s) => s.t <= 0.5);
  const base = startSamples.length >= 5 ? startSamples : samples.slice(0, 10);
  const b = bias ?? [0, 1, 2].map((axis) => mean(base.map((s) => gyro(s, axis))));
  let up = normalize([0, 1, 2].map((axis) => mean(base.map((s) => accel(s, axis)))));
  const up0 = [...up];
  let yaw = 0;
  const tilt = []; const yaws = []; const ups = [];
  samples.forEach((sample, index) => {
    const step = steps[index];
    const w = [0, 1, 2].map((axis) => ((gyro(sample, axis) - b[axis]) * Math.PI) / 180);
    if (step > 0) {
      const rotated = rotate(up, w, step);
      const measured = normalize([sample.ax, sample.ay, sample.az]);
      const weight = step / (1.5 + step);
      up = normalize([0, 1, 2].map((k) => ((1 - weight) * rotated[k]) + (weight * measured[k])));
      yaw += ((w[0] * up[0]) + (w[1] * up[1]) + (w[2] * up[2])) * step * 180 / Math.PI;
    }
    const dot = clamp((up[0] * up0[0]) + (up[1] * up0[1]) + (up[2] * up0[2]), -1, 1);
    tilt.push(Math.acos(dot) * 180 / Math.PI);
    yaws.push(yaw);
    ups.push(up);
  });
  return { tilt, yaw: yaws, bias: b, ups };
}

/** Sesgo del giroscopio con todos los momentos quietos de la grabación. */
function estimateGyroBias(samples, times) {
  const magnitude = samples.map((s) => hyp(s.ax, s.ay, s.az));
  const accelStd = localStd(magnitude, times, 0.5);
  const turning = smooth(samples.map((s) => hyp(s.gx, s.gy, s.gz)), times, 0.5);
  const isStill = samples.map((_, i) => accelStd[i] < 0.15 && turning[i] < 6);
  const still = samples.filter((_, i) => isStill[i]);
  const steps = getSteps(times);
  const stillSeconds = samples.reduce((a, _, i) => a + (isStill[i] ? steps[i] : 0), 0);
  if (stillSeconds < 0.5 || !still.length) return null;
  return [0, 1, 2].map((axis) => mean(still.map((s) => gyro(s, axis))));
}

/**
 * Repeticiones por el ángulo del muslo (tilt: inclinación; yaw: giro alrededor de la vertical):
 * { duration, reps: [{ rom, out, back, velocity, time }], romMean, outMean, backMean, series }.
 */
export function analyzeThighAngle(raw, axis = 'tilt', threshold = 15, minRomOption = null, concentric = null) {
  const samples = normalizeSamples(raw);
  if (samples.length < 30) return null;
  const times = samples.map((s) => s.t);
  const orientation = trackOrientation(samples);
  let signal = axis === 'yaw' ? detrend(orientation.yaw, times) : orientation.tilt;
  if (axis === 'yaw' && Math.abs(minOf(signal)) > Math.abs(maxOf(signal))) signal = signal.map((v) => -v);
  signal = smooth(signal, times, 0.15);
  const minRom = minRomOption ?? threshold;
  const pivots = findPivots(signal, threshold, false);
  const reps = [];
  pivots.forEach((pivot, index) => {
    if (pivot.type !== 'high') return;
    const before = pivots[index - 1];
    if (!before || before.type !== 'low') return;
    const after = pivots[index + 1]?.type === 'low' ? pivots[index + 1] : null;
    const endIndex = after?.index ?? samples.length - 1;
    const baseline = after ? (signal[before.index] + signal[after.index]) / 2 : signal[before.index];
    const rom = signal[pivot.index] - baseline;
    if (rom < minRom) return;
    const tolerance = Math.max(1, rom * 0.03);
    let start = before.index;
    while (start < pivot.index && signal[start + 1] - signal[before.index] < tolerance) start++;
    let end = endIndex;
    while (end > pivot.index && signal[end - 1] - signal[endIndex] < tolerance) end--;
    const out = times[pivot.index] - times[start];
    const back = times[end] - times[pivot.index];
    const concentricTime = concentric === 'out' ? out : back;
    reps.push({ rom, out, back, velocity: concentricTime > 0 ? rom / concentricTime : null, time: times[pivot.index] });
  });
  return {
    duration: times.at(-1),
    reps,
    romMean: reps.length ? mean(reps.map((r) => r.rom)) : null,
    outMean: reps.length ? mean(reps.map((r) => r.out)) : null,
    backMean: reps.length ? mean(reps.map((r) => r.back)) : null,
    series: { t: times, value: signal },
  };
}

const SWAY_REFERENCE_SECONDS = 3;

/** Balanceo de la cadera respecto a tu postura de los últimos segundos (índice = RMS). */
export function analyzeSway(raw) {
  const samples = normalizeSamples(raw);
  if (samples.length < 30) return null;
  const times = samples.map((s) => s.t);
  const o = trackOrientation(samples, estimateGyroBias(samples, times));
  const reference = [0, 1, 2].map((axis) => smooth(o.ups.map((u) => u[axis]), times, SWAY_REFERENCE_SECONDS));
  const tiltDeviation = o.ups.map((up, i) => {
    const ref = [reference[0][i], reference[1][i], reference[2][i]];
    const length = hyp(...ref) || 1;
    const dot = clamp(((up[0] * ref[0]) + (up[1] * ref[1]) + (up[2] * ref[2])) / length, -1, 1);
    return Math.acos(dot) * 180 / Math.PI;
  });
  const yawBaseline = smooth(o.yaw, times, SWAY_REFERENCE_SECONDS);
  const tiltCurve = smooth(tiltDeviation, times, 0.2);
  const yawCurve = smooth(o.yaw.map((v, i) => v - yawBaseline[i]), times, 0.2);
  const maxTilt = maxOf(tiltCurve);
  const maxYaw = maxOf(yawCurve.map(Math.abs));
  const rate = rms(samples.map((s) => hyp(s.gx - o.bias[0], s.gy - o.bias[1], s.gz - o.bias[2])));
  const score = rms(tiltCurve.map((v, i) => Math.hypot(v, yawCurve[i])));
  const label = score < 1.5 ? 'Muy estable' : score < 3 ? 'Estable' : score < 5 ? 'Balanceo moderado' : 'Mucho balanceo';
  return { duration: times.at(-1), maxTilt, maxYaw, rate, score, label, series: { t: times, value: tiltCurve, yaw: yawCurve } };
}

/** Pérdida de velocidad: mejor de las 3 primeras frente a la última (en %). */
export function velocityLoss(velocities) {
  const values = velocities.filter((v) => v != null && Number.isFinite(v) && v > 0);
  if (values.length < 3) return null;
  const best = Math.max(...values.slice(0, 3));
  return best > 0 ? Math.max(0, ((best - values.at(-1)) / best) * 100) : null;
}

/** Reduce una serie a ~400 puntos para guardarla (conserva value y yaw). */
export function downsample(series, maxPoints = 400) {
  const length = series.t.length;
  const stride = Math.max(1, Math.ceil(length / maxPoints));
  const idx = [];
  for (let i = 0; i < length; i += stride) idx.push(i);
  const fixed = (v, d) => Number(v.toFixed(d));
  return {
    t: idx.map((i) => fixed(series.t[i], 3)),
    value: idx.map((i) => fixed(series.value[i], 4)),
    ...(series.yaw ? { yaw: idx.map((i) => fixed(series.yaw[i], 4)) } : {}),
  };
}
