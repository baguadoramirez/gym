// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Catálogo de ejercicios y rutinas (assets/catalog.json) y sus reglas de grupo, tipo y carga.
// Plantilla: { name, group, muscle, section, isometric, loadMode, noEquipment, howTo, avoid, tips }

import { ExerciseType, LoadMode } from './models.js';
import { plainText, str } from './text.js';

// Mismo mapa que muscleGroupMap de la web
const MUSCLE_GROUP = {
  Pectoral: 'Pecho', Deltoides: 'Hombros', 'Bíceps': 'Brazos', 'Tríceps': 'Brazos',
  Espalda: 'Espalda', Dorsal: 'Espalda', 'Cuádriceps': 'Piernas', Femoral: 'Piernas',
  Gemelos: 'Piernas', 'Glúteo': 'Piernas', Cardio: 'Cardio', Antebrazo: 'Antebrazos',
  Trapecio: 'Espalda', Abdominales: 'Core', Oblicuos: 'Core', Transverso: 'Core',
  Inferior: 'Core', Lateral: 'Core',
};

// mapMuscleToGroup de la web
function groupFromWords(label) {
  const raw = plainText(label);
  if (!raw) return '';
  if (raw.includes('cardio')) return 'Cardio';
  if (raw.includes('pecho') || raw.includes('pectoral')) return 'Pecho';
  if (raw.includes('espalda') || raw.includes('dorsal') || raw.includes('trapec')) return 'Espalda';
  if (raw.includes('hombro') || raw.includes('delto')) return 'Hombros';
  if (['bicep', 'tricep', 'antebrazo', 'brazo'].some((w) => raw.includes(w))) return 'Brazos';
  if (['pierna', 'cuadricep', 'isquio', 'femoral', 'gemel', 'pantorr', 'glute', 'aductor', 'abductor'].some((w) => raw.includes(w))) return 'Piernas';
  if (raw.includes('core') || raw.includes('abd') || raw.includes('lumbar')) return 'Core';
  return '';
}

const loadModeFromKey = (key) => (key === 'sumar' ? LoadMode.ADD : key === 'restar' ? LoadMode.SUBTRACT : LoadMode.NONE);
const loadModeKey = (mode) => (mode === LoadMode.ADD ? 'sumar' : mode === LoadMode.SUBTRACT ? 'restar' : '');

/** Ejercicios en el formato del catálogo ({ nombre: { grupo, musculo, tipo, cargaCorporal, hacer, noHacer, trucos } }). */
export function templatesFrom(exercises) {
  const map = new Map();
  for (const [name, t] of Object.entries(exercises ?? {})) {
    if (!t || typeof t !== 'object') continue;
    map.set(name, {
      name,
      group: str(t.grupo),
      muscle: str(t.musculo),
      section: str(t.seccion),
      isometric: t.tipo === 'isometrico',
      loadMode: loadModeFromKey(t.cargaCorporal),
      noEquipment: t.sinMaterial === true,
      howTo: str(t.hacer),
      avoid: str(t.noHacer),
      tips: str(t.trucos),
    });
  }
  return map;
}

/** Una plantilla en el formato del catálogo (para guardar un personalizado). */
export function templateToJson(t) {
  return {
    grupo: t.group, musculo: t.muscle, seccion: t.section, tipo: t.isometric ? 'isometrico' : '',
    cargaCorporal: loadModeKey(t.loadMode), sinMaterial: t.noEquipment, hacer: t.howTo, noHacer: t.avoid, trucos: t.tips,
  };
}

export class Catalog {
  /** @param {Map<string, object>} templates @param {object} routines { semana: { día: [ejercicios] } } */
  constructor(templates = new Map(), routines = {}) {
    this.templates = templates;
    this.routines = routines;
  }

  static parse(json) {
    const data = typeof json === 'string' ? JSON.parse(json) : json;
    return new Catalog(templatesFrom(data?.exercises), data?.routines ?? {});
  }

  /** El catálogo con más ejercicios (los personalizados del usuario); los del catálogo mandan. */
  plus(more) {
    if (!more || more.size === 0) return this;
    return new Catalog(new Map([...more, ...this.templates]), this.routines);
  }

  template(name) {
    return this.templates.get(name) ?? null;
  }

  /** Grupo muscular: músculo conocido → grupo de la plantilla → por palabras. */
  groupOf(name, savedMuscle) {
    const template = this.templates.get(name);
    const muscle = template?.muscle ?? savedMuscle;
    if (MUSCLE_GROUP[muscle]) return MUSCLE_GROUP[muscle];
    if (template?.group) return template.group;
    return groupFromWords(muscle) || 'Otros';
  }

  typeOf(name, savedTipo, savedMuscle) {
    const template = this.templates.get(name);
    if (str(savedTipo).startsWith('isom') || template?.isometric) return ExerciseType.ISOMETRIC;
    // Sin músculo guardado, el de la plantilla (aunque esté vacío)
    const muscle = savedMuscle || (template ? template.muscle : '');
    return muscle.toLowerCase() === 'cardio' || template?.group === 'Cardio' ? ExerciseType.CARDIO : ExerciseType.STRENGTH;
  }

  /** Lo guardado en el propio ejercicio (personalizados) manda; si no, la plantilla. */
  loadModeOf(name, saved) {
    if (saved === 'sumar') return LoadMode.ADD;
    if (saved === 'restar') return LoadMode.SUBTRACT;
    return this.templates.get(name)?.loadMode ?? LoadMode.NONE;
  }
}

export const EMPTY_CATALOG = new Catalog();
