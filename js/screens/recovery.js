// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Recuperación: mapa muscular (experimental), carga de 7 días frente a la media de 6 semanas y el
// detalle por grupo con la frescura de cada zona. Cálculos en data/load.js.

import { h, useMemo, useState } from '../ui/dom.js';
import { Card, SectionNote } from '../ui/components.js';
import { GroupIcon } from '../ui/groups.js';
import { XYChart, niceAxis } from '../ui/charts.js';
import { BACK_X, BODY_PARTS, MAP_FIGURE_W, MAP_H, MAP_W } from '../data/bodymap.js';
import { CALIBRATION_DAYS, Fresh, GROUPS, Status, exerciseZones, freshness, groupFreshness, workload, zone, zonesInGroup, ZONES } from '../data/load.js';
import { addDays, daysBetween, formatFixed, formatShortDate, today } from '../data/text.js';

const FRESH_STATES = {
  [Fresh.FRESH]: ['Recuperado', '#22C55E'], [Fresh.TIRED]: ['Fatigado', '#EAB308'],
  [Fresh.EXHAUSTED]: ['Agotado', '#EF4444'], [Fresh.CALIBRATING]: ['Calibrando', '#94A3B8'],
};
const LOAD_STATES = {
  [Status.DETRAINING]: ['Desentrenando', '#64748B'], [Status.MAINTAINING]: ['Manteniendo', '#38BDF8'],
  [Status.PRODUCTIVE]: ['Productivo', '#22C55E'], [Status.PEAKING]: ['Pico', '#F97316'],
  [Status.OVERREACHING]: ['Sobrecarga', '#EF4444'], [Status.CALIBRATING]: ['Calibrando', '#94A3B8'],
};
const MAP_COLORS = { [Fresh.FRESH]: '#22C55E', [Fresh.TIRED]: '#EAB308', [Fresh.EXHAUSTED]: '#EF4444', [Fresh.CALIBRATING]: '#64748B' };
const ORANGE = '#F97316';

export function readyText(hours) {
  if (hours <= 0) return 'Listo para entrenar';
  if (hours < 1) return 'Listo en menos de 1 h';
  if (hours < 36) return `Listo en ~${Math.round(hours)} h`;
  return `Listo en ~${formatFixed(hours / 24)} días`;
}

export function lastText(date, todayIso = today()) {
  if (!date) return 'Sin entrenar';
  const days = daysBetween(date, todayIso);
  return days <= 0 ? 'Entrenado hoy' : days === 1 ? 'Entrenado ayer' : `Hace ${days} días`;
}

const stateText = (item) => {
  const [label] = FRESH_STATES[item.status];
  return item.pct != null ? `${item.pct} % · ${label.toLowerCase()}` : label;
};

/** "Listo para entrenar · Entrenado ayer.", "Listo en ~20 h…" o por qué está calibrando. */
function freshnessDetail(item) {
  if (item.status === Fresh.CALIBRATING) {
    return item.days < CALIBRATION_DAYS ? `Calibrando: ${item.days} de ${CALIBRATION_DAYS} días con carga.` : 'Más de 6 semanas sin entrenarla: vuelve a calibrar.';
  }
  return `${item.status === Fresh.FRESH ? 'Listo para entrenar' : readyText(item.readyInHours ?? 0)} · ${lastText(item.lastDate)}.`;
}

export function RecoveryScreen({ user }) {
  const sessions = user?.sessions ?? [];
  const fresh = useMemo(() => freshness(sessions), [sessions]);
  const load = useMemo(() => workload(sessions), [sessions]);
  const [selected, setSelected] = useState(null);
  if (!user) return h('div', { class: 'screen muted' }, 'Importa una copia o crea un usuario en Ajustes.');
  return h('div', { class: 'screen' },
    h('p', { class: 'muted', style: { marginTop: 0 } }, 'Estimación a partir de tus series (con el RIR como esfuerzo). Es orientativa: escucha también a tu cuerpo.'),
    h('div', { class: 'row', style: { margin: '16px 0 8px' } },
      h('h2', { class: 'section-header', style: { margin: 0 } }, 'Mapa muscular'),
      h('span', { class: 'badge' }, 'Experimental')),
    h(BodyMap, { fresh, selected, onSelect: setSelected }),
    h('div', { class: 'wrap map-legend' }, [Fresh.FRESH, Fresh.TIRED, Fresh.EXHAUSTED, Fresh.CALIBRATING].map((s) => h('span', { key: s, class: 'legend' },
      h('i', { class: 'square', style: { '--c': MAP_COLORS[s] } }), FRESH_STATES[s][0]))),
    h(MapInfo, { zoneKey: selected, item: selected ? fresh[selected] : null, sessions }),
    h('h2', { class: 'section-header' }, 'Carga de entrenamiento'),
    h(Card, null, h(LoadChart, { series: load.series })),
    h(SectionNote, null, 'Naranja: carga de los últimos 7 días. Gris: tu media semanal de las últimas 6 semanas.'),
    h('h2', { class: 'section-header' }, 'Por grupo muscular'),
    h('p', { class: 'small muted', style: { margin: '-4px 0 8px' } }, 'Toca un grupo para ver sus zonas.'),
    h('div', { class: 'stack' }, GROUPS.map((g) => h(GroupFold, { key: g, group: g, fresh, load }))),
    h('details', { class: 'help' },
      h('summary', null, '¿Cómo se calcula?'),
      h(HelpText, { bold: 'Serie efectiva:' }, 'cada serie de trabajo vale según su RIR (al fallo o RIR 0 = 1; RIR 2 = 0,9; RIR 4 = 0,7; sin RIR = 0,85). Los isométricos y las bajadas de los dropsets valen la mitad; los calentamientos y el cardio no cuentan. No se usan kilos, porque no cansan igual en todos los ejercicios.'),
      h(HelpText, { bold: 'Zonas:' }, '17 zonas en 7 grupos. Cada ejercicio carga entera su zona principal y a la mitad las que también trabajan: el press de pecho, tríceps y deltoides anterior; el press militar, deltoides lateral y tríceps; dominadas y remos, bíceps y espalda alta; el peso muerto rumano, glúteos, lumbar y agarre; sentadillas y prensa, glúteos. Las secundarias no suman a la carga total. Cada grupo muestra el estado de su zona más cansada.'),
      h(HelpText, { bold: 'Frescura:' }, 'la fatiga de cada zona se va disipando con el tiempo (más despacio en cuádriceps, isquios, glúteos, dorsales y pecho que en deltoides, brazos o core) y se compara con tu sesión habitual de esa zona. Recuperado desde 75 %, fatigado entre 35 y 75 %, agotado por debajo de 35 %. Necesita 3 días con carga en la zona para empezar.'),
      h(HelpText, { bold: 'Carga:' }, 'series efectivas de los últimos 7 días frente a tu media semanal de las últimas 6 semanas. Menos de 0,6 = desentrenando · 0,6–0,85 = manteniendo · 0,85–1,25 = productivo · 1,25–1,5 = pico · más de 1,5 = sobrecarga. Necesita 10 días entrenados en 6 semanas (6 por zona).')));
}

const HelpText = ({ bold, children }) => h('p', { class: 'small muted' }, h('strong', null, bold), ' ', children);

// ---------- Mapa muscular: figura de frente y de espaldas (data/bodymap.js) ----------

function BodyMap({ fresh, selected, onSelect }) {
  const description = ZONES.map((z) => `${z.label}: ${stateText(fresh[z.key])}`).join(', ');
  // Entre piezas hay huecos: si el toque no cae en ninguna, la más cercana (hasta ~3 unidades)
  const onClick = (e) => {
    const svg = e.currentTarget;
    const direct = e.target?.getAttribute?.('data-zone');
    if (direct) { onSelect(direct); return; }
    const scale = svg.getBoundingClientRect().width / MAP_W;
    for (const r of [0, 1, 2, 3]) {
      for (let a = 0; a < (r ? 12 : 1); a++) {
        const angle = (a * Math.PI) / 6;
        const el = document.elementFromPoint(e.clientX + Math.cos(angle) * r * scale, e.clientY + Math.sin(angle) * r * scale);
        const key = el?.getAttribute?.('data-zone');
        if (key && svg.contains(el)) { onSelect(key); return; }
      }
    }
  };
  return h(Card, { class: 'body-map' },
    h('svg', { viewBox: `0 0 ${MAP_W} ${MAP_H}`, role: 'img', 'aria-label': `Frescura por zona muscular, de frente y de espaldas. ${description}`, onClick },
      BODY_PARTS.map(([key, d], i) => (key
        ? h('path', { key: i, d, 'data-zone': key, fill: MAP_COLORS[fresh[key].status], 'fill-opacity': key === selected ? 1 : 0.9, class: `zone${key === selected ? ' selected' : ''}` })
        : h('path', { key: i, d, class: 'silhouette' }))),
      [[MAP_FIGURE_W / 2, 'Delante'], [BACK_X + MAP_FIGURE_W / 2, 'Detrás']].map(([cx, text]) => h('text', { key: text, x: cx, y: MAP_H - 2, class: 'map-caption', 'text-anchor': 'middle' }, text))));
}

function MapInfo({ zoneKey, item, sessions }) {
  const z = zoneKey ? zone(zoneKey) : null;
  // Qué la ha cargado estos 7 días (principal o a la mitad)
  const recent = useMemo(() => {
    if (!z) return [];
    const since = addDays(today(), -6);
    const seen = new Set();
    const out = [];
    for (const s of [...sessions].filter((x) => x.date >= since).sort((a, b) => (a.date < b.date ? 1 : -1))) {
      for (const e of s.exercises.filter((x) => !x.warmup)) {
        const hit = exerciseZones(e).find(([k]) => k === z.key);
        if (hit && !seen.has(e.name)) { seen.add(e.name); out.push([s.date, e.name, hit[1] < 1]); }
      }
    }
    return out;
  }, [sessions, zoneKey]);
  if (!z || !item) return h(Card, { class: 'map-info' }, h('span', { class: 'muted' }, 'Toca una zona para ver su frescura.'));
  const [, color] = FRESH_STATES[item.status];
  return h(Card, { class: 'map-info', style: { borderColor: color } },
    h('strong', { style: { color } }, `${z.label} · ${stateText(item)}`),
    h('div', null, freshnessDetail(item)),
    recent.length ? [
      h('div', { key: 't', class: 'small muted', style: { marginTop: '6px' } }, 'Últimos 7 días:'),
      recent.slice(0, 6).map(([date, name, secondary]) => h('div', { key: name, class: 'small' }, `· ${name}${secondary ? ' (a la mitad)' : ''} · ${lastText(date).toLowerCase()}`)),
    ] : null);
}

// ---------- Gráfico de carga: 7 días (naranja, relleno) y media semanal (gris, discontinua) ----------

function LoadChart({ series }) {
  const [selected, setSelected] = useState(null);
  const acute = series.map((p) => Math.round(p.acute * 10) / 10);
  const chronic = series.map((p) => Math.round(p.chronic * 10) / 10);
  const n = series.length;
  const yAxis = niceAxis(0, Math.max(1, ...acute, ...chronic), 4, (v, step) => formatFixed(v, step < 1 ? 1 : 0), { fromZero: true });
  const every = Math.ceil(n / 6);
  const xTicks = series.map((p, i) => [i, formatShortDate(p.date)]).filter(([i]) => (n - 1 - i) % every === 0);
  const muted = 'var(--on-surface-variant)';
  return h('div', null,
    h(XYChart, {
      height: 200, left: 36, label: `Carga de 7 días frente a la media semanal: hoy ${formatFixed(acute.at(-1), 1)} frente a ${formatFixed(chronic.at(-1), 1)} series`,
      x: { min: 0, max: n - 1, ticks: xTicks }, y: yAxis,
      lines: [{ points: acute.map((v, i) => [i, v]), color: ORANGE, fill: true }, { points: chronic.map((v, i) => [i, v]), color: muted, dashed: true, width: 1.5 }],
      cursor: selected,
      markers: selected != null ? [{ x: selected, y: acute[selected], color: ORANGE }, { x: selected, y: chronic[selected], color: muted, r: 3 }] : [],
      onPick: (x) => setSelected(Math.round(x)),
    }),
    h('div', { class: 'small muted' }, selected != null
      ? `${formatShortDate(series[selected].date)}: últimos 7 días ${formatFixed(acute[selected], 1)} · media semanal ${formatFixed(chronic[selected], 1)} series`
      : 'Toca o desliza sobre el gráfico para ver cada día.'));
}

// ---------- Fila por grupo: estado (el de la zona más cansada) y, al abrirlo, cada zona ----------

function GroupFold({ group, fresh, load }) {
  const summary = groupFreshness(fresh, group);
  const [label, color] = FRESH_STATES[summary.status];
  const zones = zonesInGroup(group);
  return h('details', { class: 'card fold' },
    h('summary', { class: 'row' },
      h(GroupIcon, { group, size: 20 }),
      h('div', { class: 'grow' }, h('strong', null, group), zones.length > 1 ? h('div', { class: 'small muted' }, `${zones.length} zonas`) : null),
      h('i', { class: 'state-dot', style: { background: MAP_COLORS[summary.status] } }),
      h('span', { style: { color, fontWeight: 700 } }, summary.pct != null ? `${summary.pct} % · ${label.toLowerCase()}` : label)),
    h('div', { class: 'fold-body' }, zones.map((z) => h(ZoneRow, { key: z.key, z, item: fresh[z.key], work: load.groups[z.key] }))));
}

function ZoneRow({ z, item, work }) {
  const [, freshColor] = FRESH_STATES[item.status];
  const [state, stateColor] = LOAD_STATES[work.status];
  const calibrating = work.status === Status.CALIBRATING;
  return h('div', { class: 'zone-row' },
    h('div', { class: 'row' },
      h('i', { class: 'state-dot', style: { background: MAP_COLORS[item.status] } }),
      h('strong', { class: 'grow' }, z.label),
      h('strong', { style: { color: freshColor } }, item.pct != null ? `${item.pct} %` : '—')),
    h('div', { class: 'small muted' }, freshnessDetail(item)),
    h('div', { class: 'small', style: { color: calibrating ? 'var(--on-surface-variant)' : stateColor } },
      `Carga: ${formatFixed(work.acute, 1)} series esta semana · media ${formatFixed(work.chronic, 1)} · `
        + (calibrating ? `calibrando (${work.days}/${work.minDays})` : `${state.toLowerCase()} (× ${formatFixed(work.ratio, 2)})`)));
}
