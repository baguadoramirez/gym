// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Logros: resumen, últimos conseguidos y los 200 por categoría con su progreso. Y el aviso que
// sale al guardar una sesión que desbloquea alguno.

import { h, useEffect, useMemo, useState, useStore } from '../ui/dom.js';
import { Icon } from '../ui/icons.js';
import { ChipRow } from '../ui/components.js';
import { navigate } from '../ui/router.js';
import { vibrate } from '../ui/feedback.js';
import { CATEGORIES } from '../data/achievements.js';
import { achievementNews, achievements, rawData } from '../data/store.js';
import { formatNumber } from '../data/text.js';

const TIERS = { 1: 'bronze', 2: 'silver', 3: 'gold' };
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];
const formatDate = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}` : d);

/** "37 / 50": enteros o ≥ 100 hacia abajo; si no, un decimal. */
function formatValue(value, target) {
  const shown = Math.min(value, target);
  const rounded = shown >= 100 || shown === Math.floor(shown) ? Math.floor(shown) : Math.round(shown * 10) / 10;
  return `${formatNumber(rounded, 1)} / ${formatNumber(target, 0)}`;
}

const Bar = ({ fraction }) => h('div', { class: 'progress' }, h('i', { style: { width: `${Math.min(1, Math.max(0, fraction)) * 100}%` } }));

function AchievementCard({ result }) {
  const a = result.achievement;
  const done = result.date !== null;
  return h('div', { class: `card achievement ${TIERS[a.tier]}${done ? ' done' : ''}` },
    h('div', { class: 'ach-icon tile' }, h(Icon, { name: a.cat, size: 26 })),
    h('div', { class: 'grow' },
      h('strong', null, a.name),
      h('div', { class: 'small muted' }, a.desc),
      done ? h('div', { class: 'small ach-date' }, `Conseguido el ${formatDate(result.date)}`)
        : a.target > 1 ? [h(Bar, { key: 'b', fraction: result.value / a.target }), h('div', { key: 'v', class: 'small muted' }, formatValue(result.value, a.target))] : null));
}

export function AchievementsScreen({ user }) {
  const [filter, setFilter] = useState('all');
  const data = rawData();
  const list = useMemo(() => (user ? achievements(user.key) : []), [user, data]);
  if (!user || !user.sessions.length) return h('div', { class: 'screen muted' }, 'Importa una copia o guarda una sesión para ver tus logros.');
  const done = list.filter((r) => r.date !== null);
  const latest = [...done].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).slice(0, 3);
  return h('div', { class: 'screen stack' },
    h('div', null,
      h('div', { class: 'row ach-total' }, h('span', { class: 'big-number' }, String(done.length)), h('span', { class: 'muted' }, `/ ${list.length} logros`)),
      h(Bar, { fraction: done.length / list.length }),
      h('div', { class: 'wrap tiers' }, [[1, 'Bronce'], [2, 'Plata'], [3, 'Oro']].map(([tier, label]) => h('span', { key: tier, class: `tag ${TIERS[tier]}` },
        h(Icon, { name: 'medal', size: '1.1em', class: 'inline tier-color' }), `${label} ${done.filter((r) => r.achievement.tier === tier).length}/${list.filter((r) => r.achievement.tier === tier).length}`)))),
    latest.length ? [h('h3', { key: 'h', class: 'label spaced-top' }, 'Últimos conseguidos'), ...latest.map((r) => h(AchievementCard, { key: `l${r.achievement.id}`, result: r }))] : null,
    h(ChipRow, { options: [['all', 'Todos'], ['done', 'Conseguidos'], ['pending', 'Pendientes']], selected: filter, onSelect: setFilter }),
    CATEGORIES.map(([cat, label]) => {
      const all = list.filter((r) => r.achievement.cat === cat);
      const shown = all.filter((r) => filter === 'all' || (filter === 'done') === (r.date !== null));
      if (!shown.length) return null;
      return h('section', { key: cat, class: 'stack' },
        h('h3', { class: 'label spaced-top' }, label, h('span', { class: 'muted count-label' }, ` ${all.filter((r) => r.date !== null).length}/${all.length}`)),
        shown.map((r) => h(AchievementCard, { key: r.achievement.id, result: r })));
    }));
}

/** Aviso al guardar una sesión con logros nuevos: 4 s; tocarlo abre Logros. */
export function AchievementBanner() {
  const news = useStore(achievementNews);
  useEffect(() => {
    if (!news.length) return undefined;
    vibrate([0, 80, 60, 160]);
    const id = setTimeout(() => achievementNews.set([]), 4200);
    return () => clearTimeout(id);
  }, [news]);
  if (!news.length) return null;
  const first = news[0].achievement;
  return h('button', { class: `achievement-banner card ${TIERS[first.tier]}`, role: 'status', onClick: () => { achievementNews.set([]); navigate('logros'); } },
    h('span', { class: 'ach-banner-icon' }, h(Icon, { name: first.cat, size: 30 })),
    h('span', { class: 'grow' },
      h('strong', null, news.length === 1 ? '¡Logro desbloqueado!' : `¡${news.length} logros desbloqueados!`),
      h('div', { class: 'muted' }, news.slice(0, 3).map((r) => r.achievement.name).join(' · ') + (news.length > 3 ? '…' : ''))));
}
