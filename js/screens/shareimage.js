// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Imagen de una sesión guardada: vista previa y botón para compartirla (o descargarla).

import { h, useEffect, useState } from '../ui/dom.js';
import { Dialog } from '../ui/dialog.js';
import { toast } from '../ui/components.js';
import { catalog, rawData } from '../data/store.js';
import * as DataFormat from '../data/dataformat.js';
import { sessionImageData, sessionImageFileName } from '../data/sessionimage.js';
import { canvasToBlob, renderSessionImage, shareImage } from '../ui/sessionimage.js';

/** { blob, url, name } de la imagen de la sesión, o null si no existe. */
export async function buildSessionImage(user, sessionKey) {
  const history = DataFormat.array(rawData(), `gym_history_v1_${user.key}`).filter((s) => s && typeof s === 'object');
  const saved = history.find((s) => s.key === sessionKey);
  if (!saved) return null;
  const blob = await canvasToBlob(renderSessionImage(sessionImageData(saved, history, user.name, catalog())));
  if (!blob) return null;
  return { blob, url: URL.createObjectURL(blob), name: sessionImageFileName(String(saved.date ?? ''), String(saved.day ?? '')) };
}

/** Prepara la imagen de [sessionKey] (y la libera al salir). undefined: preparando; null: error. */
export function useSessionImage(user, sessionKey) {
  const [image, setImage] = useState(undefined);
  useEffect(() => {
    let alive = true;
    let made = null;
    setImage(undefined);
    if (sessionKey) {
      buildSessionImage(user, sessionKey).then((img) => {
        made = img;
        if (alive) setImage(img); else if (img) URL.revokeObjectURL(img.url);
      }, () => alive && setImage(null));
    }
    return () => { alive = false; if (made) URL.revokeObjectURL(made.url); };
  }, [sessionKey]);
  return image;
}

export async function share(image) {
  const error = await shareImage(image?.blob, image?.name ?? 'sesion.png');
  if (error) toast(error);
}

/** Vista previa de la imagen (sale en "Sesión guardada" y en el diálogo de compartir). */
export function ImagePreview({ image }) {
  if (image === undefined) return h('p', { class: 'muted' }, 'Preparando la imagen…');
  if (!image) return h('p', { class: 'warn' }, 'No se pudo crear la imagen.');
  return h('img', { class: 'share-preview', src: image.url, alt: 'Imagen de la sesión con sus ejercicios, series y sensaciones' });
}

/** Diálogo desde el detalle de la sesión. */
export function ShareImageDialog({ user, sessionKey, onClose }) {
  const image = useSessionImage(user, sessionKey);
  return h(Dialog, {
    title: 'Imagen de la sesión', onClose,
    actions: [
      h('button', { key: 'c', class: 'text-btn', onClick: onClose }, 'Cerrar'),
      h('button', { key: 's', class: 'text-btn', disabled: !image, onClick: () => share(image) }, 'Compartir'),
    ],
  }, h(ImagePreview, { image }));
}
