// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Entrenar: preparar la sesión, registrar ejercicios y series, valorar y guardar. La sesión en
// curso se guarda como borrador en este navegador en cada cambio (sobrevive a cerrar la página).

import { h, useEffect, useRef, useState } from '../../ui/dom.js';
import { navigate } from '../../ui/router.js';
import { cancelRest } from '../../ui/resttimer.js';
import { draftKey } from '../../data/draft.js';
import { discardDraft, loadDraft, overwriteSession, saveDraft, saveSession } from '../../data/store.js';
import { missingForSave } from '../../data/train.js';
import { ExercisesStep } from './exercises.js';
import { DoneStep, RatingStep } from './finish.js';
import { StartStep } from './start.js';

const nowSeconds = () => Math.floor(Date.now() / 1000);

/** Guarda el borrador 0,4 s después del último cambio (y al salir o cerrar la página). */
function useDraftSaver(user, draft) {
  const pending = useRef(null);
  pending.current = draft ? { user, draft } : null;
  const flush = () => {
    const p = pending.current;
    if (p) saveDraft(p.user.key, p.user.name, p.draft);
  };
  useEffect(() => {
    if (!draft) return undefined;
    const id = setTimeout(flush, 400);
    return () => clearTimeout(id);
  }, [draft]);
  useEffect(() => {
    addEventListener('pagehide', flush);
    return () => { removeEventListener('pagehide', flush); flush(); };
  }, []);
  return () => { pending.current = null; };
}

export function TrainScreen({ user, catalog }) {
  if (!user) return h('div', { class: 'screen muted' }, 'Importa una copia o crea un usuario en Ajustes para empezar a entrenar.');
  return h(Train, { key: user.key, user, catalog });
}

function Train({ user, catalog }) {
  const [loaded, setLoaded] = useState(false);
  const [draft, setDraft] = useState(null);
  const [step, setStep] = useState('start');
  const [touched, setTouched] = useState(true); // un borrador recuperado cuenta como tocado
  const [atEnd, setAtEnd] = useState(false);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savedKey, setSavedKey] = useState(null);
  const [resaving, setResaving] = useState(null); // sesión ya guardada que se vuelve a valorar
  const forget = useDraftSaver(user, step === 'exercises' || step === 'rating' ? draft : null);

  useEffect(() => {
    loadDraft(user.key).then((d) => {
      setDraft(d);
      if (d) setStep('exercises');
      setLoaded(true);
    });
  }, []);
  // La sesión guardada se borró desde "Ver la sesión": vuelta al principio
  useEffect(() => {
    if (step === 'done' && savedKey && !user.sessions.some((s) => s.key === savedKey)) { setSavedKey(null); setStep('start'); }
  }, [user.sessions]);

  if (!loaded) return h('div', { class: 'screen muted' }, 'Cargando…');
  const update = (fn) => { setDraft((d) => (d ? fn(d) : d)); setTouched(true); };
  const drop = () => { forget(); discardDraft(user.key); setDraft(null); setResaving(null); setStep('start'); };

  if (step === 'start' || !draft && step !== 'done') {
    return h(StartStep, {
      user, catalog,
      onStart: (d) => { setDraft({ ...d, startedAt: nowSeconds() }); setTouched(false); setAtEnd(false); setResaving(null); localStorage.setItem(`trainFocus_${user.key}`, '0'); setStep('exercises'); },
    });
  }
  if (step === 'exercises') {
    const focus = Number(localStorage.getItem(`trainFocus_${user.key}`)) || 0;
    return h(ExercisesStep, {
      user, catalog, history: user.sessions, draft, update,
      startIndex: atEnd ? Math.max(0, draft.exercises.length - 1) : Math.min(focus, Math.max(0, draft.exercises.length - 1)),
      onDiscard: () => { cancelRest(); drop(); },
      onNext: () => { update((d) => ({ ...d, finishedAt: nowSeconds() })); setError(null); setStep('rating'); },
      askBeforeChange: touched,
      onChangeRoutine: () => drop(),
    });
  }
  if (step === 'rating') {
    return h(RatingStep, {
      draft, update, error, saving,
      onBack: () => { setAtEnd(true); setStep('exercises'); },
      onSave: async () => {
        const missing = missingForSave(draft);
        if (missing) { setError(missing); return; }
        setSaving(true);
        // Retomada desde "Guardada": se edita la sesión guardada
        const result = resaving && savedKey ? await overwriteSession(user.key, user.name, savedKey, draft)
          : await saveSession(user.key, user.name, draft);
        setSaving(false);
        if (result) { setError(result); return; }
        forget();
        await discardDraft(user.key);
        setResaving(draft);
        setSavedKey(draftKey(draft, user.key));
        setDraft(null);
        setError(null);
        setStep('done');
      },
    });
  }
  return h(DoneStep, {
    user, savedKey,
    onOpen: () => savedKey && navigate('sesion', savedKey),
    onRating: () => { if (resaving) { setDraft(resaving); setStep('rating'); } },
    onNew: () => { setResaving(null); setStep('start'); },
  });
}
