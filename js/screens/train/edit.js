// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Editar una sesión guardada con las mismas pantallas de Entrenar. Los cambios solo se escriben al
// pulsar "Guardar cambios"; la versión anterior queda como revisión.

import { h, useState } from '../../ui/dom.js';
import { back } from '../../ui/router.js';
import { toast } from '../../ui/components.js';
import { loadSessionForEdit, overwriteSession } from '../../data/store.js';
import { editError } from '../../data/train.js';
import { ExercisesStep } from './exercises.js';
import { RatingStep } from './finish.js';

export function EditSessionScreen({ user, sessionKey, catalog }) {
  const [draft, setDraft] = useState(() => (user ? loadSessionForEdit(user.key, sessionKey) : null));
  const [rating, setRating] = useState(false);
  const [error, setError] = useState(null);
  if (!user || !draft) return h('div', { class: 'screen' }, h('p', { class: 'warn' }, 'No se encontró la sesión.'));
  const update = (fn) => setDraft((d) => fn(d));
  // Otras sesiones para "Última vez" (la que se edita no cuenta)
  const history = user.sessions.filter((s) => s.key !== sessionKey);
  if (!rating) {
    return h(ExercisesStep, { user, catalog, history, draft, update, editing: true, onDiscard: back, onNext: () => setRating(true) });
  }
  return h(RatingStep, {
    draft, update, error, saveLabel: 'Guardar cambios', onBack: () => setRating(false),
    onSave: async () => {
      const problem = editError(draft);
      if (problem) { setError(problem); return; }
      const result = await overwriteSession(user.key, user.name, sessionKey, draft);
      if (result) setError(result);
      else { toast('Cambios guardados.'); back(); }
    },
  });
}
