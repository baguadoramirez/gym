// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Menú lateral (izquierda) y panel de entreno rápido (derecha): abrir uno cierra el otro.

import { createStore } from './dom.js';

/** { drawer, quick, inExercises } — inExercises: Entrenar está en los ejercicios (⏱ arriba). */
export const panels = createStore({ drawer: false, quick: false, inExercises: false });

export const openDrawer = () => panels.set({ ...panels.get(), drawer: true, quick: false });
export const openQuick = () => panels.set({ ...panels.get(), drawer: false, quick: true });
export const closePanels = () => panels.set({ ...panels.get(), drawer: false, quick: false });
export const setInExercises = (value) => panels.set({ ...panels.get(), inExercises: value, quick: value && panels.get().quick });
