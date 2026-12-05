// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Pieza mínima para pintar pantallas, sin dependencias:
//   h(tipo, props, ...hijos) describe un nodo; los componentes son funciones (props) => nodo, con
//   estado (useState), efectos (useEffect), memoria (useMemo/useRef); render() lo pinta y luego
//   solo cambia lo que cambió.
// Límites, a propósito, para que sea pequeño y fiable: un componente devuelve un solo nodo (o
// null); para listas se usan arrays de hijos, mejor con `key`.

const TEXT = Symbol('text');
const EMPTY = Symbol('empty'); // hueco de un componente que devuelve null
const SVG_NS = 'http://www.w3.org/2000/svg';

/** Nodo virtual. Los hijos se aplanan; null, undefined, true y false no pintan nada. */
export function h(type, props, ...children) {
  props = props || {};
  const flat = [];
  const add = (c) => {
    if (Array.isArray(c)) c.forEach(add);
    else if (c === null || c === undefined || c === false || c === true) return;
    else if (typeof c === 'object') flat.push(c);
    else flat.push({ type: TEXT, props: { value: String(c) }, children: [] });
  };
  add(children.length ? children : props.children);
  // Los componentes reciben su contenido interior como props.children
  if (typeof type === 'function') props = { ...props, children: flat };
  return { type, props, key: props.key, children: flat };
}

// ---------- Componentes y hooks ----------

let current = null; // instancia que se está pintando
let hookIndex = 0;
const dirty = new Set();
let scheduled = false;
let pendingEffects = [];

class Instance {
  constructor(vnode) {
    this.vnode = vnode;
    this.hooks = [];
    this.rendered = null; // nodo que devolvió la última vez
    this.parentInstance = null; // componente cuyo resultado es directamente este
    this.alive = true;
  }

  callRender() {
    const prev = current;
    current = this;
    hookIndex = 0;
    try {
      const out = this.vnode.type(this.vnode.props);
      return out === null || out === undefined || out === false ? { type: EMPTY, props: {}, children: [] } : out;
    } finally {
      current = prev;
    }
  }
}

function hook() {
  if (!current) throw new Error('Los hooks solo se pueden usar dentro de un componente');
  const inst = current;
  const i = hookIndex++;
  return [inst, i];
}

export function useState(initial) {
  const [inst, i] = hook();
  if (!(i in inst.hooks)) {
    const state = [typeof initial === 'function' ? initial() : initial, null];
    state[1] = (next) => {
      const value = typeof next === 'function' ? next(state[0]) : next;
      if (Object.is(value, state[0])) return;
      state[0] = value;
      schedule(inst);
    };
    inst.hooks[i] = state;
  }
  return inst.hooks[i];
}

const depsChanged = (a, b) => !a || !b || a.length !== b.length || a.some((v, k) => !Object.is(v, b[k]));

/** Se ejecuta tras pintar; si devuelve una función, se llama al cambiar [deps] o al desaparecer. */
export function useEffect(fn, deps) {
  const [inst, i] = hook();
  const old = inst.hooks[i];
  if (!old || depsChanged(old.deps, deps)) {
    const entry = { deps, cleanup: old?.cleanup, fn };
    inst.hooks[i] = entry;
    pendingEffects.push(() => {
      if (!inst.alive) return;
      if (typeof entry.cleanup === 'function') entry.cleanup();
      entry.cleanup = entry.fn();
    });
  }
}

export function useMemo(fn, deps) {
  const [inst, i] = hook();
  const old = inst.hooks[i];
  if (!old || depsChanged(old.deps, deps)) inst.hooks[i] = { deps, value: fn() };
  return inst.hooks[i].value;
}

export function useRef(initial = null) {
  const [inst, i] = hook();
  if (!(i in inst.hooks)) inst.hooks[i] = { current: initial };
  return inst.hooks[i];
}

/** Estado compartido fuera de los componentes: get/set/subscribe. */
export function createStore(initial) {
  let value = initial;
  const listeners = new Set();
  return {
    get: () => value,
    set(next) {
      const v = typeof next === 'function' ? next(value) : next;
      if (Object.is(v, value)) return;
      value = v;
      listeners.forEach((l) => l(value));
    },
    subscribe(l) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}

/** El valor de una store, y se vuelve a pintar al cambiar. */
export function useStore(store) {
  const [, force] = useState(0);
  useEffect(() => store.subscribe(() => force((n) => n + 1)), [store]);
  return store.get();
}

function schedule(inst) {
  dirty.add(inst);
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(flush);
}

function depth(inst) {
  let d = 0;
  for (let n = inst.vnode._parentDom; n; n = n.parentNode) d++;
  return d;
}

function flush() {
  scheduled = false;
  // De fuera hacia dentro: si se pinta un padre, sus hijos ya quedan al día
  const list = [...dirty].sort((a, b) => depth(a) - depth(b));
  dirty.clear();
  for (const inst of list) if (inst.alive) rerender(inst);
  runEffects();
}

function runEffects() {
  while (pendingEffects.length) {
    const list = pendingEffects;
    pendingEffects = [];
    list.forEach((fn) => fn());
  }
}

function rerender(inst) {
  const parentDom = inst.vnode._dom?.parentNode;
  if (!parentDom) return;
  const next = inst.callRender();
  const dom = patch(parentDom, inst.rendered, next, parentDom.namespaceURI === SVG_NS, inst);
  inst.rendered = next;
  setDom(inst, dom);
}

// El nodo de un componente cambió: se avisa a los componentes que lo tienen como resultado
function setDom(inst, dom) {
  for (let i = inst; i; i = i.parentInstance) {
    if (i.vnode._dom === dom) break;
    i.vnode._dom = dom;
  }
}

// ---------- DOM ----------

function setProp(el, name, value, old, svg) {
  if (name === 'children' || name === 'key') return;
  if (name === 'ref') {
    if (typeof value === 'function') value(el);
    else if (value) value.current = el;
    return;
  }
  if (name.startsWith('on')) {
    const event = name.slice(2).toLowerCase();
    el._listeners ??= {};
    // Un solo oyente por evento, que llama al último manejador (sin duplicados al cambiarlo)
    if (!(event in el._listeners)) el.addEventListener(event, (e) => el._listeners[event]?.(e));
    el._listeners[event] = value || null;
    return;
  }
  if (name === 'style') {
    if (typeof value === 'string') el.style.cssText = value;
    else {
      const oldStyle = old && typeof old === 'object' ? old : {};
      for (const k in oldStyle) if (!value || !(k in value)) el.style.setProperty(k.startsWith('--') ? k : kebab(k), '');
      for (const k in value || {}) el.style.setProperty(k.startsWith('--') ? k : kebab(k), value[k] == null ? '' : String(value[k]));
    }
    return;
  }
  if (name === 'html') {
    if (value !== old) el.innerHTML = value ?? '';
    return;
  }
  if (name === 'class' || name === 'className') name = 'class';
  if (!svg && (name === 'value' || name === 'checked' || name === 'selected' || name === 'indeterminate')) {
    if (el[name] !== value) el[name] = value ?? '';
    return;
  }
  if (value === null || value === undefined || value === false) el.removeAttribute(name);
  else el.setAttribute(name, value === true ? '' : value);
}

const kebab = (k) => k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());

function create(vnode, svg, parentInstance) {
  if (vnode.type === TEXT) return (vnode._dom = document.createTextNode(vnode.props.value));
  if (vnode.type === EMPTY) return (vnode._dom = document.createComment(''));
  if (typeof vnode.type === 'function') {
    const inst = new Instance(vnode);
    inst.parentInstance = parentInstance;
    vnode._inst = inst;
    const out = inst.callRender();
    inst.rendered = out;
    vnode._dom = create(out, svg, inst);
    return vnode._dom;
  }
  const isSvg = svg || vnode.type === 'svg';
  const el = isSvg ? document.createElementNS(SVG_NS, vnode.type) : document.createElement(vnode.type);
  for (const k in vnode.props) setProp(el, k, vnode.props[k], undefined, isSvg);
  if (!('html' in vnode.props)) for (const c of vnode.children) { const d = create(c, isSvg && vnode.type !== 'foreignObject', null); el.appendChild(d); c._parentDom = el; }
  vnode._dom = el;
  return el;
}

function unmount(vnode) {
  if (vnode._inst) {
    const inst = vnode._inst;
    inst.alive = false;
    dirty.delete(inst);
    for (const hk of inst.hooks) if (hk && typeof hk.cleanup === 'function') hk.cleanup();
    if (inst.rendered) unmount(inst.rendered);
  } else {
    for (const c of vnode.children || []) unmount(c);
    if (vnode.props?.ref && typeof vnode.props.ref === 'object') vnode.props.ref.current = null;
  }
}

const sameKind = (a, b) => a.type === b.type && a.key === b.key;

/** Pinta [next] en lugar de [prev] dentro de [parent]; devuelve su nodo DOM. */
function patch(parent, prev, next, svg, parentInstance = null) {
  if (!prev) return create(next, svg, parentInstance);
  if (!sameKind(prev, next)) {
    const dom = create(next, svg, parentInstance);
    prev._dom.parentNode?.replaceChild(dom, prev._dom);
    unmount(prev);
    return dom;
  }
  if (next.type === TEXT) {
    const dom = (next._dom = prev._dom);
    if (dom.nodeValue !== next.props.value) dom.nodeValue = next.props.value;
    return dom;
  }
  if (next.type === EMPTY) return (next._dom = prev._dom);
  if (typeof next.type === 'function') {
    const inst = (next._inst = prev._inst);
    inst.vnode = next;
    inst.parentInstance = parentInstance;
    next._parentDom = prev._parentDom;
    const out = inst.callRender();
    const dom = patch(parent, inst.rendered, out, svg, inst);
    inst.rendered = out;
    next._dom = dom;
    dirty.delete(inst); // ya está al día
    return dom;
  }
  const el = (next._dom = prev._dom);
  const isSvg = svg || next.type === 'svg';
  for (const k in prev.props) if (!(k in next.props)) setProp(el, k, null, prev.props[k], isSvg);
  for (const k in next.props) if (next.props[k] !== prev.props[k] || k === 'value' || k === 'checked') setProp(el, k, next.props[k], prev.props[k], isSvg);
  if (!('html' in next.props)) patchChildren(el, prev.children, next.children, isSvg && next.type !== 'foreignObject');
  return el;
}

function patchChildren(el, oldCh, newCh, svg) {
  const byKey = new Map();
  const unkeyed = [];
  for (const c of oldCh) (c.key != null ? byKey.set(c.key, c) : unkeyed.push(c));
  const used = new Set();
  let u = 0;
  newCh.forEach((c, i) => {
    let match = null;
    if (c.key != null) match = byKey.get(c.key) ?? null;
    else {
      // Sin key: el siguiente sin key del mismo tipo
      while (u < unkeyed.length && used.has(unkeyed[u])) u++;
      if (u < unkeyed.length && unkeyed[u].type === c.type) match = unkeyed[u++];
    }
    if (match) used.add(match);
    const dom = patch(el, match, c, svg);
    c._parentDom = el;
    const at = el.childNodes[i];
    if (at !== dom) el.insertBefore(dom, at ?? null);
  });
  for (const c of oldCh) if (!used.has(c)) { c._dom?.parentNode === el && el.removeChild(c._dom); unmount(c); }
}

/** Pinta [vnode] dentro de [container] (y, si ya había algo, solo cambia lo distinto). */
export function render(vnode, container) {
  const prev = container._vnode;
  if (!prev) {
    container.textContent = '';
    container.appendChild(create(vnode, false, null));
  } else {
    patch(container, prev, vnode, false);
  }
  vnode._parentDom = container;
  container._vnode = vnode;
  runEffects();
}
