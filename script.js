/* Mi Matriz — interfaz del lienzo. El cálculo vive en engine.js (window.MM). */
(() => {
  'use strict';
  const { MM } = window;
  const VERSION = '1.2.0';
  const STORE = 'mi-matriz-v1';
  const PREFS = 'mi-matriz-prefs';
  const MAX = 12;

  /* ───────── Utilidades ───────── */
  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } },
  };
  // Íconos: plantillas fijas (nunca texto del usuario).
  const ICONS = {
    more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
    minus: '<path d="M6 12h12"/>',
    plus: '<path d="M12 6v12M6 12h12"/>',
    steps: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M15 9V6.5A2.5 2.5 0 0 0 12.5 4h-6A2.5 2.5 0 0 0 4 6.5v6A2.5 2.5 0 0 0 6.5 15H9"/>',
    edit: '<path d="M7 4H5v16h2M17 4h2v16h-2"/><path d="m10 14 4-4"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
    dup: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    ident: '<path d="M7 4H5v16h2M17 4h2v16h-2"/><path d="M9 8l2 2M13 12l2 2"/>',
    zero: '<path d="M7 4H5v16h2M17 4h2v16h-2"/><ellipse cx="12" cy="12" rx="2.5" ry="3.5"/>',
    dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 8.5h.01M15.5 15.5h.01M12 12h.01M15.5 8.5h.01M8.5 15.5h.01"/>',
    flip: '<path d="M4 20 20 4"/><path d="M7 4h4M4 7v4M17 20h-4M20 17v-4"/>',
    latex: '<path d="M4 7h6M7 7v10M13 7l6 10M19 7l-6 10"/>',
    text: '<path d="M4 6h16M4 10h16M4 14h10M4 18h7"/>',
    pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    err: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/>',
    plot: '<path d="M4 4v16h16"/><path d="m7 15 4-5 3 3 5-6"/>',
    method: '<path d="M4 6h10M4 12h7M4 18h10"/><circle cx="17" cy="6" r="2"/><circle cx="14" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
    play: '<path d="M7 5v14l11-7z"/>',
    reset: '<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5"/><path d="M4 4v4.5h4.5"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    share: '<path d="M12 15V4M8 8l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7a1 1 0 0 0-1-1h-1"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    chev: '<path d="m7 10 5 5 5-5"/>',
  };
  function icon(name) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = ICONS[name];
    return s;
  }

  /* ───────── Estado ───────── */
  const state = { nodes: [], view: { x: 0, y: 0, z: 1 }, nextId: 1 };
  const prefs = Object.assign({ dark: null, grid: true, fmt: 'frac', br: 'b', seenHelp: false }, store.get(PREFS) || {});
  let selected = null;
  const dom = new Map(); // id → refs
  let stepsFor = null;   // id del nodo cuyo paso a paso está abierto

  const stage = $('#stage'), world = $('#world'), wireG = $('#wireG'), dragWire = $('#dragWire');
  const byId = (id) => state.nodes.find((n) => n.id === id);
  const RESERVED = new Set(Object.keys(MM.FUNCS));
  const validName = (s) => /^[A-Za-zÁÉÍÓÚáéíóúÑñ][A-Za-zÁÉÍÓÚáéíóúÑñ0-9_]{0,7}$/.test(s) && !RESERVED.has(s.toLowerCase());
  const nameTaken = (name, exceptId) => state.nodes.some((n) => n.id !== exceptId && n.name.toLowerCase() === name.toLowerCase());
  function nextMatrixName() {
    const L = 'ABCDEFGHJKLMNOPQSUVWXYZ'; // sin I, R y T para evitar confusiones
    for (let k = 0; k < 20; k++) for (const ch of L) { const nm = k ? ch + k : ch; if (!nameTaken(nm)) return nm; }
    return 'M' + state.nextId;
  }
  function nextResultName(pre = 'R') { for (let k = 1; ; k++) if (!nameTaken(pre + k)) return pre + k; }
  const isPlotExpr = (e) => /^\s*(plot|graficar|grafica|gráfica|graf)\s*\(/i.test(e);

  /* ───────── Vista (zoom y desplazamiento) ───────── */
  function applyView() {
    const { x, y, z } = state.view;
    world.style.transform = `translate(${x}px, ${y}px) scale(${z})`;
    stage.style.setProperty('--gs', 24 * z + 'px');
    stage.style.setProperty('--gx', x + 'px');
    stage.style.setProperty('--gy', y + 'px');
    $('#zoomLabel').textContent = Math.round(z * 100) + '%';
  }
  const toWorld = (sx, sy) => ({ x: (sx - state.view.x) / state.view.z, y: (sy - state.view.y) / state.view.z });
  function zoomAt(sx, sy, z) {
    z = clamp(z, 0.25, 2.5);
    const w = toWorld(sx, sy);
    state.view.z = z; state.view.x = sx - w.x * z; state.view.y = sy - w.y * z;
    applyView(); saveSoon();
  }
  let viewAnim = 0;
  function animateView(to) {
    cancelAnimationFrame(viewAnim);
    const from = { ...state.view }, t0 = performance.now(), dur = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 260;
    const ease = (t) => 1 - Math.pow(1 - t, 3);
    const step = (now) => {
      const t = Math.min(1, (now - t0) / dur), e = ease(t);
      state.view.x = from.x + (to.x - from.x) * e; state.view.y = from.y + (to.y - from.y) * e; state.view.z = from.z + (to.z - from.z) * e;
      applyView();
      if (t < 1) viewAnim = requestAnimationFrame(step); else saveSoon();
    };
    viewAnim = requestAnimationFrame(step);
  }
  function zoomBy(f) {
    const z = clamp(state.view.z * f, 0.25, 2.5), sx = innerWidth / 2, sy = innerHeight / 2;
    const w = toWorld(sx, sy);
    animateView({ z, x: sx - w.x * z, y: sy - w.y * z });
  }
  function nodeRect(n) { const r = dom.get(n.id)?.root; return { x: n.x, y: n.y, w: r ? r.offsetWidth : 220, h: r ? r.offsetHeight : 160 }; }
  function fitView(animate = true) {
    if (!state.nodes.length) { const to = { x: innerWidth / 2, y: innerHeight / 2, z: 1 }; animate ? animateView(to) : (Object.assign(state.view, to), applyView()); return; }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    state.nodes.forEach((n) => { const r = nodeRect(n); x0 = Math.min(x0, r.x); y0 = Math.min(y0, r.y); x1 = Math.max(x1, r.x + r.w); y1 = Math.max(y1, r.y + r.h); });
    const mobile = innerWidth <= 760;
    const padX = mobile ? 24 : 90, top = mobile ? 76 : 90, bottom = mobile ? 80 : 100;
    const aw = innerWidth - padX * 2, ah = innerHeight - top - bottom;
    const z = clamp(Math.min(aw / (x1 - x0), ah / (y1 - y0)), 0.3, 1.15);
    const to = { z, x: padX + (aw - (x1 - x0) * z) / 2 - x0 * z, y: top + (ah - (y1 - y0) * z) / 2 - y0 * z };
    animate ? animateView(to) : (Object.assign(state.view, to), applyView());
  }
  const viewCenterWorld = () => toWorld(innerWidth / 2, innerHeight / 2 - 30);
  function ensureVisible(n) {
    const r = nodeRect(n), { x, y, z } = state.view;
    const sx0 = r.x * z + x, sy0 = r.y * z + y, sx1 = sx0 + r.w * z, sy1 = sy0 + r.h * z;
    let dx = 0, dy = 0;
    if (sx1 > innerWidth - 20) dx = innerWidth - 20 - sx1; if (sx0 + dx < 20) dx = 20 - sx0;
    if (sy1 > innerHeight - 80) dy = innerHeight - 80 - sy1; if (sy0 + dy < 70) dy = 70 - sy0;
    if (dx || dy) animateView({ z, x: x + dx, y: y + dy });
  }

  /* ───────── Crear y construir tarjetas ───────── */
  function findFreeSpot(x, y, w = 240, h = 170, ignore) {
    const hits = (yy) => state.nodes.some((n) => { if (n.id === ignore) return false; const r = nodeRect(n); return x < r.x + r.w + 24 && x + w + 24 > r.x && yy < r.y + r.h + 24 && yy + h + 24 > r.y; });
    for (let i = 0; i < 40; i++) { const yy = y + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 40; if (!hits(yy)) return { x, y: yy }; }
    // Sin hueco en esa columna: a la derecha de todo.
    const right = Math.max(...state.nodes.filter((n) => n.id !== ignore).map((n) => { const r = nodeRect(n); return r.x + r.w; }));
    return { x: right + 80, y };
  }
  function addMatrix(opt = {}) {
    const rows = opt.cells ? opt.cells.length : opt.rows || 3, cols = opt.cells ? opt.cells[0].length : opt.cols || 3;
    let pos = opt.pos;
    if (!pos) { const c = viewCenterWorld(); pos = findFreeSpot(c.x - 110, c.y - 100, 220, 220); }
    const n = { id: state.nextId++, kind: 'm', name: opt.name || nextMatrixName(), x: Math.round(pos.x), y: Math.round(pos.y),
      cells: opt.cells || Array.from({ length: rows }, () => Array(cols).fill('')) };
    state.nodes.push(n); build(n); select(n.id); schedule(); record();
    if (opt.focus !== false) requestAnimationFrame(() => { ensureVisible(n); const c = dom.get(n.id).root.querySelector('.cell'); c && c.focus({ preventScroll: true }); });
    return n;
  }
  function addExpr(expr, opt = {}) {
    let pos = opt.pos;
    if (!pos) {
      const deps = depsOfText(expr).map(byId).filter(Boolean);
      if (deps.length) {
        const rs = deps.map(nodeRect);
        const x = Math.max(...rs.map((r) => r.x + r.w)) + 90, y = rs.reduce((s, r) => s + r.y, 0) / rs.length;
        pos = isPlotExpr(expr) ? findFreeSpot(x, y, 400, 540) : findFreeSpot(x, y);
      } else { const c = viewCenterWorld(); pos = isPlotExpr(expr) ? findFreeSpot(c.x - 190, c.y - 250, 400, 540) : findFreeSpot(c.x - 110, c.y - 70); }
    }
    const n = { id: state.nextId++, kind: 'e', name: opt.name || nextResultName(isPlotExpr(expr) ? 'G' : 'R'), x: Math.round(pos.x), y: Math.round(pos.y), expr };
    state.nodes.push(n); build(n); select(n.id); schedule(); record();
    requestAnimationFrame(() => ensureVisible(n));
    return n;
  }

  function stepper(label, act) {
    const s = el('div', 'stp');
    s.append(el('span', null, label));
    const m = el('button'); m.type = 'button'; m.dataset.act = act + '-'; m.setAttribute('aria-label', 'Quitar ' + label.toLowerCase().replace(/s$/, '')); m.append(icon('minus'));
    const v = el('b');
    const p = el('button'); p.type = 'button'; p.dataset.act = act + '+'; p.setAttribute('aria-label', 'Agregar ' + label.toLowerCase().replace(/s$/, '')); p.append(icon('plus'));
    s.append(m, v, p);
    return { s, m, v, p };
  }
  function build(n) {
    const root = el('div', 'node ' + (n.kind === 'm' ? 'mat' : 'expr'));
    root.dataset.id = n.id;
    root.style.left = n.x + 'px'; root.style.top = n.y + 'px';
    const head = el('div', 'nh');
    const name = el('input', 'nname'); name.value = n.name; name.spellcheck = false; name.autocomplete = 'off'; name.setAttribute('aria-label', 'Nombre');
    const more = el('button', 'ib sm'); more.type = 'button'; more.dataset.act = 'more'; more.setAttribute('aria-label', 'Opciones'); more.append(icon('more'));
    const refs = { root, name, more };
    if (n.kind === 'm') {
      const dim = el('span', 'ndim');
      head.append(name, dim, el('span', 'grow'), more);
      const body = el('div', 'mxin'), brk = el('div', 'brk'), cells = el('div', 'cells');
      brk.append(cells); body.append(brk);
      const foot = el('div', 'nf');
      const r = stepper('Filas', 'rows'), c = stepper('Columnas', 'cols');
      foot.append(r.s, c.s);
      root.append(head, body, foot);
      Object.assign(refs, { dim, cells, r, c });
    } else {
      const eq = el('span', 'eq', '=');
      const fx = el('input', 'fx'); fx.value = n.expr; fx.spellcheck = false; fx.autocomplete = 'off'; fx.setAttribute('autocapitalize', 'off'); fx.setAttribute('aria-label', 'Operación');
      head.append(name, eq, fx, more);
      const out = el('div', 'res');
      const foot = el('div', 'nf');
      const bSteps = el('button', 'chip accent'); bSteps.type = 'button'; bSteps.dataset.act = 'steps'; bSteps.append(icon('steps'), el('span', null, 'Paso a paso'));
      const bMethod = el('button', 'chip'); bMethod.type = 'button'; bMethod.dataset.act = 'method'; bMethod.append(icon('method'), el('span'), icon('chev'));
      const chipIcon = (act, ic, tipT, tipD) => { const b = el('button', 'chip ico'); b.type = 'button'; b.dataset.act = act; b.dataset.tip = tipT + (tipD ? '|' + tipD : ''); b.setAttribute('aria-label', tipT); b.append(icon(ic)); return b; };
      const bCopy = chipIcon('copy', 'copy', 'Copiar', 'Como texto o LaTeX');
      const bPlot = chipIcon('plot', 'plot', 'Graficar', 'Crea una gráfica conectada');
      const bMat = chipIcon('tomatrix', 'edit', 'Editar como matriz', 'Copia el resultado a una matriz editable');
      const bAnim = el('button', 'chip'); bAnim.type = 'button'; bAnim.dataset.act = 'anim'; bAnim.append(icon('play'), el('span', null, 'Animar'));
      const bReset = chipIcon('reset3d', 'reset', 'Restablecer vista');
      foot.append(bSteps, bMethod, bAnim, bReset, bCopy, bPlot, bMat);
      const pin = el('div', 'port in');
      root.append(head, out, foot, pin);
      Object.assign(refs, { fx, out, foot, bSteps, bMethod, bCopy, bPlot, bMat, bAnim, bReset });
      sizeFx(fx);
    }
    const port = el('div', 'port out'); port.title = 'Arrastra para operar con esta matriz';
    root.append(port);
    sizeName(name);
    world.append(root);
    dom.set(n.id, refs);
    if (n.kind === 'm') renderCells(n);
    ro.observe(root);
  }
  const sizeName = (inp) => { inp.style.width = Math.max(2, inp.value.length) + 1.2 + 'ch'; };
  const sizeFx = (inp) => { inp.style.width = clamp(inp.value.length + 2, 12, 42) + 'ch'; };

  function renderCells(n) {
    const d = dom.get(n.id); if (!d) return;
    const rows = n.cells.length, cols = n.cells[0].length;
    d.cells.textContent = '';
    d.cells.style.gridTemplateColumns = `repeat(${cols}, auto)`;
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const c = el('input', 'cell');
      c.value = n.cells[i][j]; c.placeholder = '0'; c.dataset.r = i; c.dataset.c = j;
      c.autocomplete = 'off'; c.spellcheck = false; c.setAttribute('inputmode', 'text'); c.setAttribute('enterkeyhint', 'next');
      c.setAttribute('aria-label', `${n.name}, fila ${i + 1}, columna ${j + 1}`);
      d.cells.append(c);
    }
    sizeCells(n);
    d.dim.textContent = `${rows}×${cols}`;
    d.r.v.textContent = rows; d.c.v.textContent = cols;
    d.r.m.disabled = rows <= 1; d.r.p.disabled = rows >= MAX;
    d.c.m.disabled = cols <= 1; d.c.p.disabled = cols >= MAX;
  }
  function sizeCells(n) {
    const d = dom.get(n.id);
    const len = Math.max(1, ...n.cells.flat().map((s) => String(s).length));
    d.cells.style.setProperty('--cw', Math.min(14, len + 2.2) + 'ch');
  }
  function resize(n, rows, cols) {
    rows = clamp(rows, 1, MAX); cols = clamp(cols, 1, MAX);
    n.cells = Array.from({ length: rows }, (_, i) => Array.from({ length: cols }, (_, j) => n.cells[i]?.[j] ?? ''));
    renderCells(n); schedule(); record();
  }

  function removeNode(id, silent) {
    const n = byId(id); if (!n) return;
    state.nodes = state.nodes.filter((x) => x.id !== id);
    const d = dom.get(id); if (d) { ro.unobserve(d.root); d.root.remove(); }
    dom.delete(id);
    if (selected === id) selected = null;
    if (stepsFor === id) closeSteps();
    schedule(); record();
    if (!silent) toast(`Se eliminó ${n.name}`, 'Deshacer', undo);
  }
  function duplicate(id) {
    const n = byId(id); if (!n) return;
    const r = nodeRect(n), pos = findFreeSpot(n.x + 30, n.y + r.h + 30, r.w, r.h);
    if (n.kind === 'm') addMatrix({ cells: n.cells.map((r) => r.slice()), pos, focus: false });
    else addExpr(n.expr, { pos });
  }
  function rebuildAll() {
    dom.forEach((d) => { ro.unobserve(d.root); d.root.remove(); });
    dom.clear();
    state.nodes.forEach(build);
    if (selected && !byId(selected)) selected = null;
    select(selected);
    if (stepsFor && !byId(stepsFor)) closeSteps();
    schedule();
  }

  /* ───────── Selección ───────── */
  function select(id) {
    selected = id;
    dom.forEach((d, k) => d.root.classList.toggle('sel', k === id));
    drawWires();
  }

  /* ───────── Cálculo ───────── */
  const astCache = new Map();
  function getAst(expr) {
    if (astCache.has(expr)) return astCache.get(expr);
    let r; try { r = { ast: MM.parse(expr) }; } catch (e) { r = { err: e }; }
    if (astCache.size > 300) astCache.clear();
    astCache.set(expr, r); return r;
  }
  function findByName(name) {
    return state.nodes.find((n) => n.name === name) || state.nodes.filter((n) => n.name.toLowerCase() === name.toLowerCase())[0];
  }
  function depsOfText(expr) {
    const { ast } = getAst(expr);
    let names;
    if (ast) names = [...MM.varsOf(ast)];
    else names = (expr.match(/[A-Za-zÁÉÍÓÚáéíóúÑñ_][\wÁÉÍÓÚáéíóúÑñ]*/g) || []);
    const ids = [];
    names.forEach((nm) => { const n = findByName(nm); if (n && !ids.includes(n.id)) ids.push(n.id); });
    return ids;
  }
  function makeLookup() {
    const cache = new Map(), visiting = new Set();
    function valueOf(n) {
      if (cache.has(n.id)) { const c = cache.get(n.id); if (c.err) throw c.err; return c.v; }
      if (visiting.has(n.id)) throw new MM.MathError(`Hay un ciclo: ${n.name} depende de sí mismo.`);
      visiting.add(n.id);
      try {
        let v;
        if (n.kind === 'm') v = matrixValue(n);
        else { const { ast, err } = getAst(n.expr); if (err) throw err; n._argDims = null; v = MM.evaluate(ast, lookup, null, { fmt: prefs.fmt, br: prefs.br, onArgs: (f, d) => { n._argDims = d; } }); }
        cache.set(n.id, { v }); return v;
      } catch (e) { cache.set(n.id, { err: e }); throw e; }
      finally { visiting.delete(n.id); }
    }
    function lookup(name) {
      const n = findByName(name);
      if (!n) throw new MM.MathError(`No hay ninguna matriz llamada «${name}».`);
      try { return valueOf(n); }
      catch (e) {
        if (n.kind === 'e' && !/ciclo/.test(e.message)) throw new MM.MathError(`${n.name} tiene un error; corrígelo primero.`);
        throw e;
      }
    }
    return { lookup, valueOf };
  }
  function matrixValue(n) {
    return { type: 'matrix', m: n.cells.map((row, i) => row.map((s, j) => {
      const q = MM.parseCell(s);
      if (!q) throw new MM.MathError(`En ${n.name}, la celda de la fila ${i + 1}, columna ${j + 1} no es un número.`);
      return q;
    })) };
  }

  let raf = 0;
  function schedule() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; recompute(); }); }
  function recompute() {
    const { valueOf } = makeLookup();
    state.nodes.forEach((n) => {
      const d = dom.get(n.id); if (!d) return;
      if (n.kind === 'm') {
        d.cells.querySelectorAll('.cell').forEach((c) => c.classList.toggle('bad', !MM.parseCell(c.value)));
        return;
      }
      n._deps = depsOfText(n.expr);
      let v, err;
      try { v = valueOf(n); } catch (e) { err = e; }
      renderResult(n, d, v, err);
    });
    $('#emptyHint').hidden = state.nodes.length > 0;
    drawWires();
    if (stepsFor) renderSteps();
  }

  /* ───────── Fórmulas: LaTeX con MathJax (SVG) ───────── */
  let mj = 'none';
  const mjReady = () => mj === 'ready';
  function loadMathJax() {
    if (mj !== 'none') return;
    mj = 'loading';
    window.MathJax = {
      loader: { load: [] },
      startup: { typeset: false, ready: () => { window.MathJax.startup.defaultReady(); mj = 'ready'; texCache.clear(); schedule(); updCmdPreview(); } },
      svg: { fontCache: 'none' }, tex: { packages: { '[+]': ['ams'] } },
    };
    const sc = document.createElement('script'); sc.src = 'vendor/mathjax/tex-svg-full.js?v=3'; sc.async = true;
    sc.onerror = () => { mj = 'fail'; };
    document.head.append(sc);
  }
  const texCache = new Map();
  // Respaldo sin MathJax: convierte el LaTeX a texto legible.
  function texPlain(s) {
    return s.replace(/\\begin\{[a-z]*\}(\{[^}]*\})?|\\end\{[a-z]*\}/g, '').replace(/\\\\/g, ' ; ').replace(/&/g, ' ')
      .replace(/\\[td]?frac\{([^{}]*)\}\{([^{}]*)\}/g, '($1/$2)').replace(/\\to/g, '→').replace(/\\leftrightarrow/g, '↔')
      .replace(/\\cdot/g, '·').replace(/\\lambda/g, 'λ').replace(/\\left|\\right|\\[,;! ]/g, '').replace(/\\(operatorname|mathrm|hat)/g, '')
      .replace(/\\([a-z]+)/g, '$1').replace(/[{}]/g, '').replace(/_/g, '').replace(/\s+/g, ' ').trim();
  }
  function texEl(tex, cls = '') {
    const box = el('span', 'tex ' + cls);
    if (!mjReady()) { box.classList.add('raw'); box.textContent = texPlain(tex); return box; }
    let node = texCache.get(tex);
    if (!node) {
      try {
        const c = window.MathJax.tex2svg(tex, { display: false });
        node = c.querySelector('svg');
        if (!node) throw new Error('svg');
        node.setAttribute('role', 'img'); node.setAttribute('aria-label', texPlain(tex)); node.removeAttribute('focusable');
      } catch (e) { box.textContent = texPlain(tex); return box; }
      if (texCache.size > 600) texCache.clear();
      texCache.set(tex, node);
    }
    box.append(node.cloneNode(true));
    return box;
  }

  /* ───────── Pintar números y resultados ───────── */
  function numEl(q) {
    const f = MM.fmtQ(q, prefs.fmt);
    if (f.text != null) return el('span', null, f.text);
    const w = el('span');
    if (f.neg) w.append(el('span', 'sg', '−'));
    const fr = el('span', 'fr'); fr.append(el('span', null, f.n), el('span', null, f.d));
    w.append(fr);
    return w;
  }
  function matrixEl(m, aug = 0) {
    const brk = el('div', 'brk');
    const g = el('div', 'mx');
    const cols = m[0].length;
    g.style.gridTemplateColumns = `repeat(${cols}, auto)`;
    m.forEach((row) => row.forEach((q, j) => {
      const c = numEl(q);
      if (aug && j === cols - aug) c.classList.add('augl');
      g.append(c);
    }));
    brk.append(g);
    return brk;
  }
  const methodOf = (n, list) => list.find((m) => m.id === n.method) || list[0];
  const methodOk = (n, m) => !m.ok || !n._argDims || m.ok(...n._argDims);
  function renderResult(n, d, v, err) {
    const { ast } = getAst(n.expr);
    const top = ast ? MM.topFunc(ast) : null;
    const stepable = top && MM.STEP_FUNCS.has(top);
    const methods = top && MM.METHODS[top];
    const isPlot = !err && v && v.type === 'plot';
    d.root.classList.toggle('plotnode', isPlot);
    if (!isPlot) { d.out.textContent = ''; d.plot = null; }
    const show = (b, on) => { b.hidden = !on; };
    [d.bSteps, d.bMethod, d.bCopy, d.bPlot, d.bMat, d.bAnim, d.bReset].forEach((b) => show(b, false));
    if (methods) d.bMethod.querySelector('span').textContent = methodOf(n, methods).label;
    if (err) {
      const box = el('div', 'err'); box.append(icon('err'), el('span', null, err instanceof MM.MathError ? err.message : 'No se pudo calcular.'));
      d.out.append(box);
      if (!(err instanceof MM.MathError)) console.error(err);
      const blocked = /no hay ninguna|tiene un error|ciclo|celda|incompleta|sobra|entiendo|escribe una/i.test(err.message);
      show(d.bSteps, stepable && !blocked); show(d.bMethod, !!methods && !blocked);
      d.foot.hidden = !(stepable && !blocked);
      n._val = null;
      return;
    }
    n._val = v;
    show(d.bSteps, stepable); show(d.bMethod, !!methods);
    show(d.bCopy, v.type === 'matrix' || v.type === 'scalar');
    show(d.bPlot, v.type === 'matrix'); show(d.bMat, v.type === 'matrix');
    if (isPlot) renderPlot(n, d, v);
    else if (mjReady()) {
      const lhs = top === 'solve' ? 'X' : MM.exprTex(ast);
      const o = { fmt: prefs.fmt, br: prefs.br };
      if (v.type === 'scalar') d.out.append(texEl(`${lhs} = ${MM.qTex(v.q, prefs.fmt)}`, 'big'));
      else if (v.type === 'matrix') d.out.append(texEl(`${lhs} = ${MM.matTex(v.m, o)}`));
      else if (v.type === 'text') {
        d.out.append(el('div', 'txthead', v.head));
        if (v.texs.length) d.out.append(texEl(`\\begin{aligned} ${v.texs.map((t) => t.replace(' = ', ' &= ')).join(' \\\\ ')} \\end{aligned}`));
      } else if (v.type === 'eig') {
        d.out.append(texEl(`\\begin{aligned} ${v.vals.map((x, i) => `\\lambda_{${i + 1}} &= ${MM.eigTex(x, prefs.fmt)}`).join(' \\\\ ')} \\end{aligned}`));
      }
    } else if (v.type === 'scalar') { const s = el('div', 'scalar'); s.append(numEl(v.q)); d.out.append(s); }
    else if (v.type === 'matrix') d.out.append(matrixEl(v.m));
    else if (v.type === 'text') { const t = el('div', 'txtres'); v.lines.forEach((l) => t.append(el('div', null, l))); d.out.append(t); }
    else if (v.type === 'eig') {
      const g = el('div', 'eigs');
      v.vals.forEach((x, i) => { g.append(el('span', null, `λ${i + 1} =`), el('span', null, MM.eigText(x, prefs.fmt))); });
      d.out.append(g);
    }
    d.foot.hidden = [...d.foot.children].every((c) => c.hidden);
  }

  /* ───────── Gráficas ───────── */
  const SERIES_L = ['#0071E3', '#FF9500', '#AF52DE', '#34C759', '#FF2D55', '#00A3BF'];
  const SERIES_D = ['#3E9BFF', '#FF9F0A', '#BF5AF2', '#30D158', '#FF375F', '#40C8E0'];
  function plotColors() {
    const cs = getComputedStyle(document.body), g = (k) => cs.getPropertyValue(k).trim();
    const dark = document.body.classList.contains('dark');
    return { ink: g('--ink'), soft: g('--ink-soft'), faint: g('--ink-faint'), panel: g('--panel'), font: g('--font-ui'),
      grid: dark ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.07)', axis: dark ? 'rgba(255,255,255,.38)' : 'rgba(0,0,0,.38)',
      series: dark ? SERIES_D : SERIES_L, dark };
  }
  function plotModes(v) {
    const r = v.m.length, c = v.m[0].length, out = [];
    if (v.sys && c === 3) out.push(['sys', 'Sistema']);
    if (r === 2 && c === 2) out.push(['t2', 'Transformación']);
    if (r === 3 && c === 3) out.push(['t3', 'Transformación 3D']);
    if (!v.sys && c === 3 && r <= 6) out.push(['sys', 'Sistema']);
    if (r === 2) out.push(['vec', 'Vectores']);
    out.push(['heat', 'Mapa de calor']);
    return out;
  }
  function renderPlot(n, d, v) {
    const modes = plotModes(v);
    const mode = modes.some((m) => m[0] === n.plotMode) ? n.plotMode : modes[0][0];
    n._plot = v; n._mode = mode;
    if (!d.plot) {
      d.out.textContent = '';
      const wrap = el('div', 'plot'), seg = el('div', 'seg pseg'), cvw = el('div', 'pcvw'), cv = el('canvas', 'pcv'), legend = el('div', 'plegend');
      cv.setAttribute('role', 'img');
      const zb = el('div', 'pzoom');
      const zbtn = (act, ic, label) => { const b2 = el('button', 'pzb'); b2.type = 'button'; b2.dataset.act = act; b2.setAttribute('aria-label', label); b2.append(icon(ic)); return b2; };
      zb.append(zbtn('pzout', 'minus', 'Alejar la gráfica'), zbtn('pzin', 'plus', 'Acercar la gráfica'), zbtn('pzreset', 'reset', 'Vista inicial'));
      cvw.append(cv, zb);
      wrap.append(seg, cvw, legend);
      d.out.append(wrap);
      d.plot = { wrap, seg, cv, legend, zb, key: '' };
      const id = n.id;
      const pts = new Map(); let g = null;
      const dist = () => { const [p1, p2] = [...pts.values()]; return { d: Math.hypot(p1.x - p2.x, p1.y - p2.y) || 1, x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 }; };
      cv.addEventListener('pointerdown', (e) => {
        const nn = byId(id); if (!nn || nn._mode === 'heat') return;
        e.stopPropagation(); e.preventDefault(); hideTip();
        try { cv.setPointerCapture(e.pointerId); } catch (er) { /* nada */ }
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const pz = plotView(nn);
        if (pts.size === 2) { const m = dist(); g = { type: 'pinch', d0: m.d, z0: pz.z }; return; }
        if (pts.size > 2) return;
        g = nn._mode === 't3'
          ? { type: 'rot', sx: e.clientX, sy: e.clientY, y0: nn._yaw ?? -0.65, p0: nn._pitch ?? 0.42 }
          : { type: 'pan', sx: e.clientX, sy: e.clientY, px0: pz.px, py0: pz.py };
        cv.classList.add('grabbing');
      });
      const poiAt = (nn, e) => {
        if (!nn._pois || !nn._pois.length) return null;
        const r = cv.getBoundingClientRect(), k = 340 / r.width;
        const mx = (e.clientX - r.left) * k, my = (e.clientY - r.top) * k;
        let best = null, bd = (e.pointerType === 'touch' ? 22 : 12) * Math.max(1, k);
        nn._pois.forEach((p) => { const dd = Math.hypot(p.x - mx, p.y - my) - (p.main ? 3 : 0); if (dd < bd) { bd = dd; best = p; } });
        return best;
      };
      cv.addEventListener('pointermove', (e) => {
        if (!pts.size && e.pointerType === 'mouse') {
          const nn = byId(id); const p = nn && poiAt(nn, e);
          if (p) { showTipAt(e.clientX, e.clientY, p.title, p.desc); cv.style.cursor = 'pointer'; } else { hideTip(); cv.style.cursor = ''; }
          return;
        }
        if (!pts.has(e.pointerId)) return;
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const nn = byId(id); if (!nn || !g) return;
        if (g.type === 'pinch') { if (pts.size < 2) return; const m = dist(); plotZoomAt(nn, m.x, m.y, g.z0 * m.d / g.d0); return; }
        if (g.type === 'rot') { nn._yaw = g.y0 + (e.clientX - g.sx) * 0.012; nn._pitch = clamp(g.p0 + (e.clientY - g.sy) * 0.01, -1.4, 1.4); drawPlot(nn); return; }
        const v = nn._pv; if (!v) return;
        const r = cv.getBoundingClientRect(), k = v.W / r.width;
        const pz = plotView(nn);
        if (!g.moved && Math.hypot(e.clientX - g.sx, e.clientY - g.sy) < 4) return;
        g.moved = true; hideTip();
        pz.px = g.px0 - (e.clientX - g.sx) * k / v.s; pz.py = g.py0 + (e.clientY - g.sy) * k / v.s;
        drawPlot(nn);
      });
      const end = (e) => {
        if (g && g.type === 'pan' && !g.moved && e.type === 'pointerup') {
          const nn = byId(id), p = nn && poiAt(nn, e);
          if (p) { showTipAt(e.clientX, e.clientY, p.title, p.desc); clearTimeout(tipTimer); tipTimer = setTimeout(hideTip, 2600); }
        }
        pts.delete(e.pointerId); if (pts.size === 0 || (g && g.type === 'pinch')) { g = null; cv.classList.remove('grabbing'); }
      };
      cv.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hideTip(); });
      cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
      cv.addEventListener('wheel', (e) => {
        const nn = byId(id); if (!nn || nn._mode === 'heat') return;
        e.preventDefault(); e.stopPropagation();
        const k = e.deltaMode === 1 ? 0.05 : 0.0022;
        plotZoomAt(nn, e.clientX, e.clientY, plotView(nn).z * Math.exp(-e.deltaY * k * (e.ctrlKey && Math.abs(e.deltaY) < 50 ? 2.5 : 1)));
      }, { passive: false });
      cv.addEventListener('dblclick', (e) => { const nn = byId(id); if (!nn) return; e.stopPropagation(); resetPlotView(nn); });
    }
    const key = modes.map((m) => m[0]).join();
    if (d.plot.key !== key) {
      d.plot.key = key; d.plot.seg.textContent = '';
      modes.forEach(([id, label]) => { const b = el('button', null, label); b.type = 'button'; b.dataset.act = 'pmode'; b.dataset.mode = id; d.plot.seg.append(b); });
    }
    d.plot.seg.hidden = modes.length < 2;
    d.plot.seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
    d.bAnim.hidden = !(mode === 't2' || mode === 't3');
    d.bReset.hidden = true;
    d.plot.zb.hidden = mode === 'heat';
    d.plot.cv.classList.toggle('rot', mode === 't3');
    d.plot.cv.classList.toggle('pan', mode !== 't3' && mode !== 'heat');
    d.plot.cv.dataset.tip = mode === 'heat' ? '' : mode === 't3' ? 'Arrastra para girar|Rueda o pellizco para acercar · doble clic para volver' : 'Acercar y mover|Rueda o pellizco para acercar · arrastra para mover · doble clic para volver';
    drawPlot(n);
  }
  // Vista de cada gráfica: zoom y desplazamiento (en unidades de la gráfica). No se guarda.
  function plotView(n) { if (!n._pz) n._pz = { z: 1, px: 0, py: 0 }; return n._pz; }
  function resetPlotView(n) { n._pz = { z: 1, px: 0, py: 0 }; n._yaw = undefined; n._pitch = undefined; drawPlot(n); }
  function plotZoomAt(n, clientX, clientY, z) {
    const pz = plotView(n), d = dom.get(n.id); if (!d || !d.plot) return;
    z = clamp(z, 0.2, 40);
    const v = n._pv;
    if (!v) { pz.z = z; drawPlot(n); return; }
    const r = d.plot.cv.getBoundingClientRect();
    const mx = (clientX - r.left) * v.W / r.width, my = (clientY - r.top) * v.H / r.height;
    const wx = v.cx + (mx - v.W / 2) / v.s, wy = v.cy - (my - v.H / 2) / v.s;
    const s2 = v.baseS * z;
    pz.z = z; pz.px = wx - (mx - v.W / 2) / s2 - v.baseCx; pz.py = wy + (my - v.H / 2) / s2 - v.baseCy;
    drawPlot(n);
  }
  function plotZoomBy(n, f) {
    const d = dom.get(n.id); if (!d || !d.plot) return;
    const r = d.plot.cv.getBoundingClientRect();
    plotZoomAt(n, r.left + r.width / 2, r.top + r.height / 2, plotView(n).z * f);
  }
  function prepCanvas(cv, W, H) {
    const r = Math.min(3, (devicePixelRatio || 1) * 1.5);
    cv.width = Math.round(W * r); cv.height = Math.round(H * r);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    const ctx = cv.getContext('2d');
    ctx.setTransform(r, 0, 0, r, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    return ctx;
  }
  const niceStep = (R) => { const raw = R / 4, p = Math.pow(10, Math.floor(Math.log10(raw))); const f = raw / p; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p; };
  const fmtN = (x) => MM.fmtNumber(Math.abs(x) < 1e-10 ? 0 : x);
  function arrow(ctx, x0, y0, x1, y1, color, w = 2.5) {
    const a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0), h = Math.min(10, L * 0.45);
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - Math.cos(a) * h * 0.7, y1 - Math.sin(a) * h * 0.7); ctx.stroke();
    if (L < 1) return;
    ctx.beginPath(); ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - h * Math.cos(a - 0.42), y1 - h * Math.sin(a - 0.42));
    ctx.lineTo(x1 - h * Math.cos(a + 0.42), y1 - h * Math.sin(a + 0.42)); ctx.closePath(); ctx.fill();
  }
  function label(ctx, text, x, y, C, opt = {}) {
    ctx.font = `${opt.weight || 600} ${opt.size || 12}px ${C.font}`;
    ctx.textAlign = opt.align || 'center'; ctx.textBaseline = 'middle';
    if (opt.halo !== false) { ctx.lineWidth = 4; ctx.strokeStyle = C.panel; ctx.strokeText(text, x, y); }
    ctx.fillStyle = opt.color || C.ink; ctx.fillText(text, x, y);
  }
  function grid2D(ctx, W, H, X, Y, s, cx, cy, C, ticks) {
    const Rx = W / (2 * s), Ry = H / (2 * s), step = niceStep(Math.max(Rx, Ry));
    ctx.lineWidth = 1; ctx.strokeStyle = C.grid;
    for (let k = Math.ceil((cx - Rx) / step); k * step <= cx + Rx; k++) { const x = Math.round(X(k * step)) + 0.5; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let k = Math.ceil((cy - Ry) / step); k * step <= cy + Ry; k++) { const y = Math.round(Y(k * step)) + 0.5; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.strokeStyle = C.axis; ctx.lineWidth = 1.2;
    const ax = clamp(X(0), 0, W), ay = clamp(Y(0), 0, H);
    ctx.beginPath(); ctx.moveTo(0, ay); ctx.lineTo(W, ay); ctx.moveTo(ax, 0); ctx.lineTo(ax, H); ctx.stroke();
    if (ticks) {
      ctx.font = `500 10px ${C.font}`; ctx.fillStyle = C.faint; ctx.textBaseline = 'top'; ctx.textAlign = 'center';
      for (let k = Math.ceil((cx - Rx) / step); k * step <= cx + Rx; k++) if (k) { const x = X(k * step); if (x > 12 && x < W - 12) ctx.fillText(fmtN(k * step), x, clamp(ay + 4, 2, H - 14)); }
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      for (let k = Math.ceil((cy - Ry) / step); k * step <= cy + Ry; k++) if (k) { const y = Y(k * step); if (y > 10 && y < H - 10) ctx.fillText(fmtN(k * step), clamp(ax - 5, 24, W - 2), y); }
    }
  }
  function drawPlot(n, t = 1) {
    const d = dom.get(n.id); if (!d || !d.plot || !n._plot) return;
    const v = n._plot, mode = n._mode, C = plotColors(), cv = d.plot.cv, lg = d.plot.legend;
    const num = v.m.map((r) => r.map((q) => q.toNumber()));
    lg.textContent = '';
    const item = (color, tex, txt) => {
      const it = el('div', 'li');
      if (color) { const dot = el('span', 'dot'); dot.style.background = color; it.append(dot); }
      if (tex) it.append(texEl(tex)); if (txt) it.append(el('span', null, txt));
      lg.append(it); return it;
    };
    const note = (txt) => lg.append(el('p', 'pnote', txt));
    const W = 340, H = 280;
    n._pv = null; n._pois = [];
    const view = (baseCx, baseCy, baseS) => { const pz = plotView(n); const vv = { baseCx, baseCy, baseS, W, H, cx: baseCx + pz.px, cy: baseCy + pz.py, s: baseS * pz.z }; n._pv = vv; return vv; };
    if (mode === 't2') {
      const ctx = prepCanvas(cv, W, H);
      const [[a, b], [c, dd]] = num;
      const m = [[1 + (a - 1) * t, b * t], [c * t, 1 + (dd - 1) * t]];
      const c1 = [m[0][0], m[1][0]], c2 = [m[0][1], m[1][1]];
      const ext = Math.max(1, ...[a, b, c, dd, a + b, c + dd].map(Math.abs));
      const R = Math.max(2.2, ext * 1.3), V = view(0, 0, Math.min(W, H) / (2 * R)), s = V.s;
      const VR = Math.max(W, H) / s;
      const X = (x) => W / 2 + (x - V.cx) * s, Y = (y) => H / 2 - (y - V.cy) * s;
      grid2D(ctx, W, H, X, Y, s, V.cx, V.cy, C, V.s / V.baseS > 1.6);
      // cuadrícula transformada
      ctx.strokeStyle = C.series[0] + '55'; ctx.lineWidth = 1;
      const line = (p, dir) => {
        const L2 = dir[0] * dir[0] + dir[1] * dir[1]; if (L2 < 1e-18) return;
        const t0 = ((V.cx - p[0]) * dir[0] + (V.cy - p[1]) * dir[1]) / L2, k = VR / Math.sqrt(L2);
        ctx.beginPath(); ctx.moveTo(X(p[0] + dir[0] * (t0 - k)), Y(p[1] + dir[1] * (t0 - k))); ctx.lineTo(X(p[0] + dir[0] * (t0 + k)), Y(p[1] + dir[1] * (t0 + k))); ctx.stroke();
      };
      // Solo las líneas de la red que caen en la parte visible
      const lattice = (u, w) => {
        const cr = u[0] * w[1] - u[1] * w[0]; if (Math.abs(cr) < 1e-12) { line([0, 0], w); return; }
        const kc = (V.cx * w[1] - V.cy * w[0]) / cr, span = VR * Math.hypot(w[0], w[1]) / Math.abs(cr);
        const k0 = Math.ceil(kc - span), k1 = Math.floor(kc + span);
        if (k1 - k0 > 160) return;
        for (let k = k0; k <= k1; k++) line([k * u[0], k * u[1]], w);
      };
      lattice(c1, c2); lattice(c2, c1);
      // cuadrado unidad transformado
      ctx.beginPath(); ctx.moveTo(X(0), Y(0)); ctx.lineTo(X(c1[0]), Y(c1[1])); ctx.lineTo(X(c1[0] + c2[0]), Y(c1[1] + c2[1])); ctx.lineTo(X(c2[0]), Y(c2[1])); ctx.closePath();
      ctx.fillStyle = C.series[0] + '26'; ctx.fill(); ctx.strokeStyle = C.series[0] + 'AA'; ctx.lineWidth = 1.5; ctx.stroke();
      // direcciones propias (solo con la transformación completa)
      if (t === 1) {
        const tr = a + dd, det = a * dd - b * c, disc = tr * tr - 4 * det;
        if (disc >= -1e-12 && !(Math.abs(b) < 1e-12 && Math.abs(c) < 1e-12 && Math.abs(a - dd) < 1e-12)) {
          const ls = disc < 1e-12 ? [tr / 2] : [(tr + Math.sqrt(disc)) / 2, (tr - Math.sqrt(disc)) / 2];
          ctx.setLineDash([5, 5]); ctx.strokeStyle = C.soft; ctx.lineWidth = 1.2;
          ls.forEach((l) => {
            let dir = Math.abs(b) > 1e-12 ? [b, l - a] : Math.abs(c) > 1e-12 ? [l - dd, c] : (Math.abs(l - a) < 1e-12 ? [1, 0] : [0, 1]);
            const L = Math.hypot(dir[0], dir[1]); dir = [dir[0] / L, dir[1] / L];
            line([0, 0], dir);
            const k = Math.min(R * 0.82, VR * 0.4), px = X(dir[0] * k), py = Y(dir[1] * k);
            ctx.setLineDash([]); label(ctx, `λ = ${fmtN(l)}`, clamp(px, 34, W - 34), clamp(py - 10, 10, H - 10), C, { weight: 500, size: 11, color: C.soft }); ctx.setLineDash([5, 5]);
          });
          ctx.setLineDash([]);
        }
      }
      arrow(ctx, X(0), Y(0), X(c1[0]), Y(c1[1]), C.series[0], 2.6);
      arrow(ctx, X(0), Y(0), X(c2[0]), Y(c2[1]), C.series[1], 2.6);
      const off = (v2) => { const L = Math.hypot(v2[0], v2[1]) || 1; return [v2[0] / L * 14, v2[1] / L * 14]; };
      const o1 = off(c1), o2 = off(c2);
      label(ctx, 'î', X(c1[0]) + o1[0], Y(c1[1]) - o1[1], C); label(ctx, 'ĵ', X(c2[0]) + o2[0], Y(c2[1]) - o2[1], C);
      n._pois.push({ x: X(c1[0]), y: Y(c1[1]), title: 'î se transforma en', desc: `(${fmtN(c1[0])}, ${fmtN(c1[1])})` }, { x: X(c2[0]), y: Y(c2[1]), title: 'ĵ se transforma en', desc: `(${fmtN(c2[0])}, ${fmtN(c2[1])})` }, { x: X(c1[0] + c2[0]), y: Y(c1[1] + c2[1]), title: 'Esquina del cuadrado unidad', desc: `(${fmtN(c1[0] + c2[0])}, ${fmtN(c1[1] + c2[1])})` });
      const q = v.m, detQ = q[0][0].mul(q[1][1]).sub(q[0][1].mul(q[1][0]));
      item(C.series[0], `\\hat{\\imath} \\mapsto ${MM.matTex([[q[0][0]], [q[1][0]]], { fmt: prefs.fmt, br: prefs.br })}`);
      item(C.series[1], `\\hat{\\jmath} \\mapsto ${MM.matTex([[q[0][1]], [q[1][1]]], { fmt: prefs.fmt, br: prefs.br })}`);
      const dv = detQ.toNumber();
      note(dv === 0 ? 'det = 0: el plano se aplasta en una recta (o en un punto).'
        : `det = ${MM.qPlain(detQ, prefs.fmt).replace('-', '−')}: las áreas se multiplican por ${fmtN(Math.abs(dv))}${dv < 0 ? ' y la orientación se invierte' : ''}.${t === 1 ? ' Las líneas punteadas son las direcciones propias.' : ''}`);
      cv.setAttribute('aria-label', 'Transformación lineal del plano');
    } else if (mode === 't3') {
      const ctx = prepCanvas(cv, W, H);
      const yaw = n._yaw ?? -0.65, pitch = n._pitch ?? 0.42;
      const M = num.map((r, i) => r.map((x, j) => (i === j ? 1 : 0) + (x - (i === j ? 1 : 0)) * t));
      const col = (j) => [M[0][j], M[1][j], M[2][j]];
      const cs = [col(0), col(1), col(2)];
      const addV = (...vs) => vs.reduce((s2, v2) => [s2[0] + v2[0], s2[1] + v2[1], s2[2] + v2[2]], [0, 0, 0]);
      const corners = []; for (let k = 0; k < 8; k++) corners.push(addV(...[0, 1, 2].filter((j) => k & (1 << j)).map((j) => cs[j])));
      const ext = Math.max(1.2, ...num.flat().map(Math.abs), ...corners.flat().map(Math.abs));
      const extC = Math.max(1.2, ...num.flat().map(Math.abs)), s = Math.min(W, H) / (2 * Math.min(ext, extC * 1.6) * 1.05) * plotView(n).z;
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const P = (p) => { const x1 = p[0] * cy - p[1] * sy, y1 = p[0] * sy + p[1] * cy; return [W / 2 + x1 * s, H / 2 + 10 - (p[2] * cp + y1 * sp) * s]; };
      const seg = (p, q2, color, w = 1, dash) => { const a1 = P(p), b1 = P(q2); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.beginPath(); ctx.moveTo(a1[0], a1[1]); ctx.lineTo(b1[0], b1[1]); ctx.stroke(); ctx.setLineDash([]); };
      const G = Math.ceil(ext * 1.2), st = niceStep(G * 2);
      for (let k = -G; k <= G; k += st) { seg([k, -G, 0], [k, G, 0], C.grid); seg([-G, k, 0], [G, k, 0], C.grid); }
      const AX = ext * 1.25;
      [['x', [AX, 0, 0]], ['y', [0, AX, 0]], ['z', [0, 0, AX]]].forEach(([nm, p]) => { seg(p.map((x) => -x * 0.4), p, C.axis, 1.2); const q2 = P(p); label(ctx, nm, q2[0], q2[1] - 8, C, { color: C.faint, weight: 500, size: 11 }); });
      const edges = []; for (let a1 = 0; a1 < 8; a1++) for (let j = 0; j < 3; j++) if (!(a1 & (1 << j))) edges.push([a1, a1 | (1 << j)]);
      const unit = []; for (let k = 0; k < 8; k++) unit.push([k & 1, (k >> 1) & 1, (k >> 2) & 1]);
      if (t < 1 || true) edges.forEach(([a1, b1]) => seg(unit[a1], unit[b1], C.faint, 1, [3, 4]));
      // caras desde el origen, translúcidas
      [[0, 1], [0, 2], [1, 2]].forEach(([i, j]) => {
        const pts = [[0, 0, 0], cs[i], addV(cs[i], cs[j]), cs[j]].map(P);
        ctx.beginPath(); pts.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath();
        ctx.fillStyle = C.series[0] + '1A'; ctx.fill();
      });
      edges.forEach(([a1, b1]) => seg(corners[a1], corners[b1], C.series[0] + '99', 1.4));
      const names = ['î', 'ĵ', 'k̂'];
      cs.forEach((v2, j) => {
        const o = P([0, 0, 0]), e = P(v2);
        arrow(ctx, o[0], o[1], e[0], e[1], C.series[j], 2.6);
        const dx = e[0] - o[0], dy = e[1] - o[1], L = Math.hypot(dx, dy) || 1;
        label(ctx, names[j], e[0] + dx / L * 13, e[1] + dy / L * 13, C);
      });
      const q = v.m;
      ['\\hat{\\imath}', '\\hat{\\jmath}', '\\hat{k}'].forEach((nm, j) => item(C.series[j], `${nm} \\mapsto ${MM.matTex([[q[0][j]], [q[1][j]], [q[2][j]]], { fmt: prefs.fmt, br: prefs.br })}`));
      let detQ = null; try { detQ = MM.det(q, null); } catch (e) { /* nada */ }
      if (detQ) { const dv = detQ.toNumber(); note(dv === 0 ? 'det = 0: el espacio se aplasta en un plano, una recta o un punto.' : `det = ${MM.qPlain(detQ, prefs.fmt).replace('-', '−')}: los volúmenes se multiplican por ${fmtN(Math.abs(dv))}${dv < 0 ? ' y la orientación se invierte' : ''}. Arrastra la gráfica para girarla.`); }
      cv.setAttribute('aria-label', 'Transformación lineal del espacio en 3D');
    } else if (mode === 'sys') {
      const ctx = prepCanvas(cv, W, H);
      const rowsQ = v.m.map((r) => r.slice(0, 3));
      let sol = null, status = '';
      try {
        const out = MM.solve(rowsQ.map((r) => [r[0], r[1]]), rowsQ.map((r) => [r[2]]), null);
        if (out.type === 'matrix') { sol = out.m.map((r) => r[0]); status = 'Solución única: es el punto donde se cruzan todas las rectas.'; }
        else status = 'Infinitas soluciones: las rectas coinciden.';
      } catch (e) { status = 'Sin solución: las rectas no pasan todas por un mismo punto.'; }
      const sn = sol ? sol.map((q) => q.toNumber()) : null;
      let cx = 0, cyy = 0, R = 6;
      if (sn) { const L = Math.hypot(sn[0], sn[1]); if (L < 9) R = Math.max(5, L * 1.45); else { cx = sn[0]; cyy = sn[1]; R = 6; } }
      const V = view(cx, cyy, Math.min(W, H) / (2 * R)), s = V.s;
      const X = (x) => W / 2 + (x - V.cx) * s, Y = (y) => H / 2 - (y - V.cy) * s;
      grid2D(ctx, W, H, X, Y, s, V.cx, V.cy, C, true);
      const Rx = W / (2 * s);
      num.forEach((r, i) => {
        const [a, b, c] = r, color = i < 6 ? C.series[i] : C.soft;
        ctx.strokeStyle = color; ctx.lineWidth = 2.2; ctx.beginPath();
        if (Math.abs(b) > 1e-12) { const x0 = V.cx - Rx * 1.2, x1 = V.cx + Rx * 1.2; ctx.moveTo(X(x0), Y((c - a * x0) / b)); ctx.lineTo(X(x1), Y((c - a * x1) / b)); }
        else if (Math.abs(a) > 1e-12) { const x = c / a; ctx.moveTo(X(x), 0); ctx.lineTo(X(x), H); }
        ctx.stroke();
        const q = rowsQ[i];
        const term = (k, vname, first) => { if (k.isZero()) return ''; const neg = k.sign() < 0, ka = k.abs(); const co = ka.isOne() ? '' : MM.qTex(ka, prefs.fmt); return `${neg ? '-' : first ? '' : '+'} ${co}${vname}`; };
        let lhs = term(q[0], 'x', true); lhs += ' ' + term(q[1], 'y', !lhs); if (!lhs.trim()) lhs = '0';
        item(color, `${lhs} = ${MM.qTex(q[2], prefs.fmt)}`).prepend(el('span', 'lnum', String(i + 1)));
      });
      const P = (qx, qy) => `\\left(${MM.qTex(qx, prefs.fmt)},\\ ${MM.qTex(qy, prefs.fmt)}\\right)`;
      const plainP = (qx, qy) => `(${MM.qPlain(qx, prefs.fmt)}, ${MM.qPlain(qy, prefs.fmt)})`.replace(/-/g, '−');
      const pois = [];
      const dot = (x, y, r, fill, ring) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = ring; ctx.stroke(); };
      // Cortes con los ejes de cada recta
      rowsQ.forEach((q, i) => {
        const color = i < 6 ? C.series[i] : C.soft;
        const add = (qx, qy, eje) => { const px = X(qx.toNumber()), py = Y(qy.toNumber()); pois.push({ x: px, y: py, title: `Recta ${i + 1}: corte con el eje ${eje}`, desc: plainP(qx, qy) }); if (px > -5 && px < W + 5 && py > -5 && py < H + 5) dot(px, py, 3.5, C.panel, color); };
        const throughOrigin = q[2].isZero();
        if (!q[0].isZero()) add(q[2].div(q[0]), MM.ZERO, throughOrigin ? 'x y el eje y (origen)' : 'x');
        if (!q[1].isZero() && !(throughOrigin && !q[0].isZero())) add(MM.ZERO, q[2].div(q[1]), 'y');
      });
      // Cruces entre pares de rectas (cuando no hay una solución común)
      const pairs = [];
      if (!sn && rowsQ.length >= 2) {
        for (let i = 0; i < rowsQ.length; i++) for (let j = i + 1; j < rowsQ.length; j++) {
          const [a1, b1, c1] = rowsQ[i], [a2, b2, c2] = rowsQ[j];
          const dd = a1.mul(b2).sub(a2.mul(b1));
          if (dd.isZero()) {
            const same = a1.mul(c2).sub(a2.mul(c1)).isZero() && b1.mul(c2).sub(b2.mul(c1)).isZero();
            pairs.push({ i, j, txt: same ? 'son la misma recta' : 'son paralelas (no se cruzan)' });
            continue;
          }
          const qx = c1.mul(b2).sub(c2.mul(b1)).div(dd), qy = a1.mul(c2).sub(a2.mul(c1)).div(dd);
          const px = X(qx.toNumber()), py = Y(qy.toNumber());
          pois.push({ x: px, y: py, title: `Cruce de las rectas ${i + 1} y ${j + 1}`, desc: plainP(qx, qy) });
          dot(px, py, 4.5, C.soft, C.panel);
          pairs.push({ i, j, tex: P(qx, qy) });
        }
      }
      if (sn) {
        const px = X(sn[0]), py = Y(sn[1]);
        dot(px, py, 6, C.ink, C.panel);
        label(ctx, `(${fmtN(sn[0])}, ${fmtN(sn[1])})`, clamp(px + 9, 8, W - 70), clamp(py - 15, 10, H - 10), C, { align: 'left', size: 12 });
        pois.push({ x: px, y: py, title: 'Solución del sistema', desc: `x = ${MM.qPlain(sol[0], prefs.fmt)}, y = ${MM.qPlain(sol[1], prefs.fmt)}`.replace(/-/g, '−'), main: true });
        n._solPt = sn;
        const it = el('div', 'li sol');
        it.append(el('span', 'sol-k', 'Solución'), texEl(`(x,\\ y) = ${P(sol[0], sol[1])}`));
        const go = el('button', 'chip'); go.type = 'button'; go.dataset.act = 'psol'; go.append(el('span', null, 'Ir al punto'));
        it.append(go);
        lg.append(it);
      } else n._solPt = null;
      pairs.forEach((pr) => {
        const it = el('div', 'li pair');
        it.append(el('span', null, `Rectas ${pr.i + 1} y ${pr.j + 1}: `));
        if (pr.tex) { it.append(el('span', null, 'se cruzan en ')); it.append(texEl(pr.tex)); } else it.append(el('span', null, pr.txt));
        lg.append(it);
      });
      n._pois = pois;
      note(status + ' Toca o pasa el mouse sobre un punto para ver sus coordenadas.');
      cv.setAttribute('aria-label', 'Rectas del sistema de ecuaciones');
    } else if (mode === 'vec') {
      const ctx = prepCanvas(cv, W, H);
      const cols = num[0].map((_, j) => [num[0][j], num[1][j]]);
      const R = Math.max(2, ...cols.flat().map(Math.abs)) * 1.3, V = view(0, 0, Math.min(W, H) / (2 * R)), s = V.s;
      const X = (x) => W / 2 + (x - V.cx) * s, Y = (y) => H / 2 - (y - V.cy) * s;
      grid2D(ctx, W, H, X, Y, s, V.cx, V.cy, C, true);
      cols.forEach((p, j) => {
        const color = j < 6 ? C.series[j] : C.soft;
        arrow(ctx, X(0), Y(0), X(p[0]), Y(p[1]), color, 2.4);
        const L = Math.hypot(p[0], p[1]) || 1;
        label(ctx, `v${j + 1}`, X(p[0]) + p[0] / L * 14, Y(p[1]) - p[1] / L * 14, C, { size: 11 });
        item(color, `\\vec{v}_{${j + 1}} = ${MM.matTex([[v.m[0][j]], [v.m[1][j]]], { fmt: prefs.fmt, br: prefs.br })}`);
        n._pois.push({ x: X(p[0]), y: Y(p[1]), title: `Vector v${j + 1}`, desc: `(${MM.qPlain(v.m[0][j], prefs.fmt)}, ${MM.qPlain(v.m[1][j], prefs.fmt)})`.replace(/-/g, '−') });
      });
      cv.setAttribute('aria-label', 'Columnas como vectores en el plano');
    } else {
      const r = num.length, c = num[0].length;
      const cell = clamp(Math.floor(Math.min(300 / c, 260 / r)), 20, 46);
      const W2 = c * cell + 26, H2 = r * cell + 22;
      const ctx = prepCanvas(cv, W2, H2);
      const mx = Math.max(1e-12, ...num.flat().map(Math.abs));
      ctx.font = `500 10px ${C.font}`; ctx.fillStyle = C.faint; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let j = 0; j < c; j++) ctx.fillText(String(j + 1), 26 + j * cell + cell / 2, 10);
      for (let i = 0; i < r; i++) ctx.fillText(String(i + 1), 11, 22 + i * cell + cell / 2);
      for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) {
        const x = num[i][j], k = Math.abs(x) / mx, a = x === 0 ? 0 : 0.14 + 0.78 * k;
        const px = 26 + j * cell + 1, py = 22 + i * cell + 1, w = cell - 2;
        ctx.fillStyle = x === 0 ? C.grid : (x > 0 ? C.series[0] : C.series[1]) + Math.round(a * 255).toString(16).padStart(2, '0');
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(px, py, w, w, 4) : ctx.rect(px, py, w, w); ctx.fill();
        if (cell >= 26) { ctx.font = `600 ${cell >= 36 ? 12 : 10.5}px ${C.font}`; ctx.fillStyle = a > 0.6 ? '#fff' : C.ink; ctx.fillText(MM.qPlain(v.m[i][j], 'dec').replace('-', '−').slice(0, 6), px + w / 2, py + w / 2 + 0.5); }
      }
      item(C.series[0], null, 'Positivo'); item(C.series[1], null, 'Negativo');
      note(`Más intenso = mayor valor absoluto (máximo ${fmtN(mx)}).`);
      cv.setAttribute('aria-label', 'Mapa de calor de la matriz');
    }
    drawWires();
  }
  const plotAnims = new Map();
  function animatePlot(n) {
    if (!(n._mode === 't2' || n._mode === 't3')) return;
    cancelAnimationFrame(plotAnims.get(n.id));
    const t0 = performance.now(), dur = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 1100;
    const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
    const step = (now) => {
      const nn = byId(n.id); if (!nn) return;
      const k = Math.min(1, (now - t0) / dur);
      drawPlot(nn, ease(k));
      if (k < 1) plotAnims.set(n.id, requestAnimationFrame(step));
    };
    plotAnims.set(n.id, requestAnimationFrame(step));
  }
  async function sharePlotImage(n) {
    const d = dom.get(n.id); if (!d || !d.plot) return;
    const blob = await new Promise((res) => d.plot.cv.toBlob(res, 'image/png'));
    if (!blob) { toast('No se pudo crear la imagen'); return; }
    const file = new File([blob], `mi-matriz-${n.name}.png`, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: `Gráfica ${n.name}` }); }
      catch (e) { if (e && e.name !== 'AbortError') toast('No se pudo compartir'); }
      return;
    }
    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); toast('Imagen copiada. Pégala donde quieras.'); }
    catch (e) { toast('Tu navegador no deja compartir imágenes desde aquí'); }
  }

  /* ───────── Métodos ───────── */
  function setMethod(n, id) {
    n.method = id; record(); schedule();
    if (stepsFor === n.id) requestAnimationFrame(renderSteps);
  }
  function methodMenu(n, btn) {
    const { ast } = getAst(n.expr); const list = ast && MM.METHODS[MM.topFunc(ast)]; if (!list) return;
    const cur = methodOf(n, list).id;
    ctxPop.textContent = '';
    ctxPop.append(el('h4', null, 'Método'));
    list.forEach((m) => {
      const ok = methodOk(n, m);
      const b = el('button', 'item' + (m.id === cur ? ' on' : '')); b.type = 'button'; b.disabled = !ok;
      if (m.id === cur) b.append(icon('check')); else b.append(el('span', 'op-sym'));
      const tx = el('span', null, m.label); tx.append(el('small', null, ok ? m.desc : m.desc + ' · no aplica aquí'));
      b.append(tx);
      b.addEventListener('click', () => { closePops(); setMethod(n, m.id); });
      ctxPop.append(b);
    });
    const f = el('p', 'pop-note', 'El resultado es el mismo; cambia el paso a paso.');
    ctxPop.append(f);
    openPop(ctxPop, rectAt(btn.getBoundingClientRect()), { btn });
  }

  /* ───────── Cables ───────── */
  const ro = new ResizeObserver(() => drawWires());
  function drawWires() {
    wireG.textContent = '';
    const NS = 'http://www.w3.org/2000/svg';
    state.nodes.forEach((n) => {
      if (n.kind !== 'e' || !n._deps) return;
      const t = dom.get(n.id); if (!t) return;
      n._deps.forEach((sid) => {
        const s = byId(sid), sd = dom.get(sid); if (!s || !sd || sid === n.id) return;
        const x1 = s.x + sd.root.offsetWidth, y1 = s.y + 22, x2 = n.x, y2 = n.y + 23;
        const dx = Math.max(40, Math.abs(x2 - x1) * 0.5) + (x2 < x1 ? 60 : 0);
        const p = document.createElementNS(NS, 'path');
        p.setAttribute('d', `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`);
        p.setAttribute('class', 'wire' + (selected === n.id || selected === sid ? ' hot' : ''));
        wireG.append(p);
      });
    });
  }

  /* ───────── Paso a paso ───────── */
  function openSteps(id) {
    stepsFor = id;
    renderSteps();
    $('#stepsSheet').classList.add('show');
  }
  function closeSteps() { stepsFor = null; $('#stepsSheet').classList.remove('show'); }
  function renderSteps() {
    const n = byId(stepsFor); if (!n) return closeSteps();
    $('#stepsTitle').textContent = `${n.name} = ${n.expr}`;
    const list = $('#stepsList'); list.textContent = '';
    const { ast, err: pe } = getAst(n.expr);
    const methods = ast && MM.METHODS[MM.topFunc(ast)];
    const mbox = $('#stepsMethods'); mbox.textContent = ''; mbox.hidden = !methods;
    if (methods) {
      const cur = methodOf(n, methods);
      const row = el('div', 'mrow');
      methods.forEach((m) => {
        const b = el('button', 'mchip' + (m.id === cur.id ? ' on' : ''), m.label); b.type = 'button';
        b.disabled = !methodOk(n, m); b.title = m.desc;
        b.addEventListener('click', () => setMethod(n, m.id));
        row.append(b);
      });
      mbox.append(row, el('p', 'mdesc', cur.desc));
    }
    const rec = []; let err = null;
    try { if (pe) throw pe; MM.evaluate(ast, makeLookup().lookup, rec, { method: n.method, fmt: prefs.fmt, br: prefs.br }); }
    catch (e) { err = e; }
    if (!rec.length && !err) { list.append(el('li', 'op', 'Esta operación no tiene pasos intermedios.')); return; }
    rec.forEach((s) => {
      const li = el('li');
      if (s.say) li.append(el('div', 'op', s.say));
      if (s.ops) { const box = el('div', 'rowops'); s.ops.forEach((o) => box.append(texEl(o))); li.append(box); }
      const addTex = (t) => { const w = el('div', 'ftex'); w.append(texEl(t)); li.append(w); };
      if (s.tex) addTex(s.tex);
      (s.texs || []).forEach(addTex);
      if (s.m) { if (mjReady()) addTex(MM.matTex(s.m, { aug: s.aug || 0, fmt: prefs.fmt, br: prefs.br })); else li.append(matrixEl(s.m, s.aug || 0)); }
      list.append(li);
    });
    if (err) { const li = el('li'); const b = el('div', 'err'); b.append(icon('err'), el('span', null, err.message)); li.append(b); list.append(li); }
  }

  /* ───────── Copiar ───────── */
  function asText(v) {
    if (v.type === 'scalar') return MM.qPlain(v.q, prefs.fmt);
    return v.m.map((r) => r.map((q) => MM.qPlain(q, prefs.fmt)).join('\t')).join('\n');
  }
  function asLatex(v) {
    if (v.type === 'scalar') return MM.qLatex(v.q, prefs.fmt);
    return MM.matTex(v.m, { fmt: prefs.fmt, br: prefs.br }).replace(/ \\\\ /g, ' \\\\\n').replace(/^(\\begin\{[a-z]+\}) /, '$1\n').replace(/ (\\end\{[a-z]+\})$/, '\n$1');
  }
  async function copyText(t, what) {
    try { await navigator.clipboard.writeText(t); }
    catch (e) {
      const ta = el('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.append(ta); ta.select();
      try { document.execCommand('copy'); } catch (e2) { /* nada */ } ta.remove();
    }
    toast(`Copiado ${what}`);
  }
  function valueForCopy(n) {
    if (n.kind === 'e') return n._val;
    try { return matrixValue(n); } catch (e) { toast(e.message); return null; }
  }

  /* ───────── Menús ───────── */
  const ctxPop = $('#ctxPop'), menuPop = $('#menuPop');
  let openPopEl = null, popCleanup = null;
  function openPop(pop, at, opts = {}) {
    closePops();
    pop.classList.remove('up');
    pop.style.left = '0px'; pop.style.top = '0px'; pop.style.maxHeight = '';
    const w = pop.offsetWidth, h = pop.scrollHeight;
    let x = at.x, y = at.y;
    const below = innerHeight - at.y - 8, above = (at.top ?? at.y) - 8;
    let up = opts.up || (h > below && above > below);
    if (up) { y = (at.top ?? at.y) - Math.min(h, above) - 6; pop.style.maxHeight = above - 6 + 'px'; pop.classList.add('up'); }
    else { y = at.y + 6; pop.style.maxHeight = below - 6 + 'px'; }
    if (opts.alignRight) x = at.right - w;
    x = clamp(x, 8, innerWidth - w - 8); y = Math.max(8, y);
    pop.style.left = x + 'px'; pop.style.top = y + 'px';
    requestAnimationFrame(() => pop.classList.add('show'));
    openPopEl = pop; popCleanup = opts.onClose || null;
    if (opts.btn) { opts.btn.setAttribute('aria-expanded', 'true'); opts.btn.classList.add('on'); const b = opts.btn; const prev = popCleanup; popCleanup = () => { b.setAttribute('aria-expanded', 'false'); b.classList.remove('on'); prev && prev(); }; }
    requestAnimationFrame(() => { const f = pop.querySelector('button.item'); if (opts.focus && f) f.focus(); });
  }
  function closePops() {
    if (!openPopEl) return;
    openPopEl.classList.remove('show');
    const c = popCleanup; openPopEl = null; popCleanup = null; c && c();
  }
  const rectAt = (r) => ({ x: r.left, y: r.bottom, top: r.top, right: r.right });
  function buildItems(items) {
    ctxPop.textContent = '';
    items.forEach((it) => {
      if (it === '-') { ctxPop.append(el('hr')); return; }
      if (it.h) { ctxPop.append(el('h4', null, it.h)); return; }
      const b = el('button', 'item' + (it.danger ? ' danger' : '')); b.type = 'button';
      if (it.icon) b.append(icon(it.icon)); else b.append(el('span', 'op-sym', it.sym || ''));
      b.append(el('span', null, it.label));
      if (it.code) b.append(el('code', null, it.code));
      if (it.kbd) b.append(el('kbd', null, it.kbd));
      b.addEventListener('click', () => { closePops(); it.run(); });
      ctxPop.append(b);
    });
  }
  function unaryOps(N, place) {
    const mk = (sym, label, expr) => ({ sym, label, code: expr, run: () => addExpr(expr, place) });
    return [
      mk('|A|', 'Determinante', `det(${N})`),
      mk('A⁻¹', 'Inversa', `inv(${N})`),
      mk('Aᵀ', 'Transpuesta', `${N}^T`),
      mk('≡', 'Gauss-Jordan', `rref(${N})`),
      mk('r', 'Rango', `rank(${N})`),
      mk('tr', 'Traza', `trace(${N})`),
      mk('A²', 'Al cuadrado', `${N}^2`),
      mk('k·A', 'Por un número', `2${N}`),
      mk('λ', 'Valores propios', `eig(${N})`),
      { icon: 'plot', label: 'Graficar', code: `graficar(${N})`, run: () => addExpr(`graficar(${N})`, place.pos ? { pos: findFreeSpot(place.pos.x, place.pos.y, 400, 540) } : {}) },
    ];
  }
  function binaryOps(A, B, place) {
    const mk = (sym, label, expr) => ({ sym, label, code: expr, run: () => addExpr(expr, place) });
    return [
      mk('+', 'Sumar', `${A} + ${B}`),
      mk('−', 'Restar', `${A} - ${B}`),
      mk('×', 'Multiplicar', `${A}*${B}`),
      mk('×', `Multiplicar al revés`, `${B}*${A}`),
      mk('x', `Resolver ${A}·X = ${B}`, `solve(${A}, ${B})`),
      { icon: 'plot', label: `Graficar el sistema ${A}·x = ${B}`, code: `graficar(${A}, ${B})`, run: () => addExpr(`graficar(${A}, ${B})`, place) },
    ];
  }
  function nodeMenu(n, btn) {
    const items = [];
    if (n.kind === 'm') {
      items.push({ h: 'Llenar' },
        { icon: 'ident', label: 'Identidad', run: () => fill(n, 'id') },
        { icon: 'zero', label: 'Ceros', run: () => fill(n, '0') },
        { icon: 'dice', label: 'Números al azar', run: () => fill(n, 'rnd') },
        { icon: 'flip', label: 'Transponer aquí', run: () => fill(n, 'T') },
        '-');
    } else if (n._val && n._val.type === 'plot') {
      items.push({ icon: 'share', label: 'Compartir imagen', run: () => sharePlotImage(n) }, '-');
    } else {
      items.push({ icon: 'edit', label: 'Convertir en matriz editable', run: () => toMatrix(n) }, '-');
    }
    items.push(
      { icon: 'text', label: 'Copiar como texto', run: () => { const v = valueForCopy(n); v && copyText(asText(v), 'como texto'); } },
      { icon: 'latex', label: 'Copiar como LaTeX', run: () => { const v = valueForCopy(n); v && copyText(asLatex(v), 'como LaTeX'); } },
      '-',
      { icon: 'dup', label: 'Duplicar', kbd: 'Ctrl D', run: () => duplicate(n.id) },
      { icon: 'trash', label: 'Eliminar', kbd: 'Supr', danger: true, run: () => removeNode(n.id) });
    buildItems(items);
    openPop(ctxPop, rectAt(btn.getBoundingClientRect()), { btn, alignRight: true });
  }
  function fill(n, how) {
    const r = n.cells.length, c = n.cells[0].length;
    if (how === 'id') { const k = Math.max(r, c); n.cells = Array.from({ length: k }, (_, i) => Array.from({ length: k }, (_, j) => (i === j ? '1' : '0'))); }
    if (how === '0') n.cells = n.cells.map((row) => row.map(() => '0'));
    if (how === 'rnd') n.cells = n.cells.map((row) => row.map(() => String(Math.floor(Math.random() * 19) - 9)));
    if (how === 'T') n.cells = n.cells[0].map((_, j) => n.cells.map((row) => row[j]));
    renderCells(n); schedule(); record();
  }
  function toMatrix(n) {
    if (!n._val || n._val.type !== 'matrix') return;
    const r = nodeRect(n);
    addMatrix({ cells: n._val.m.map((row) => row.map((q) => MM.qPlain(q, 'frac'))), pos: findFreeSpot(n.x + r.w + 80, n.y, 220, 220), focus: false });
    toast('Se creó una matriz editable con el resultado');
  }

  /* ───────── Lienzo: arrastrar, desplazar, pellizcar ───────── */
  const pointers = new Map();
  let gesture = null; // {type:'pan'|'node'|'wire'|'pinch', ...}
  let lastTap = { t: 0, x: 0, y: 0 };

  function onDown(e) {
    if (e.button > 1) return;
    hideTip();
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) { startPinch(); return; }
    if (pointers.size > 2) return;
    const port = e.target.closest('.port.out');
    const nodeEl = e.target.closest('.node');
    if (port && nodeEl) { e.preventDefault(); startWire(e, +nodeEl.dataset.id, port); return; }
    if (nodeEl) {
      const id = +nodeEl.dataset.id;
      if (selected !== id) select(id);
      if (e.target.closest('input, button, .stp')) return;
      e.preventDefault();
      if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
      const n = byId(id);
      gesture = { type: 'node', id, sx: e.clientX, sy: e.clientY, ox: n.x, oy: n.y, moved: false, pid: e.pointerId };
      return;
    }
    // Fondo
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    select(null);
    gesture = { type: 'pan', sx: e.clientX, sy: e.clientY, vx: state.view.x, vy: state.view.y, moved: false, pid: e.pointerId };
    cancelAnimationFrame(viewAnim);
  }
  function onMove(e) {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!gesture) return;
    if (gesture.type === 'pinch') { movePinch(); return; }
    if (e.pointerId !== gesture.pid) return;
    const dx = e.clientX - gesture.sx, dy = e.clientY - gesture.sy;
    if (!gesture.moved && Math.hypot(dx, dy) < 4) return;
    if (!gesture.moved) {
      gesture.moved = true;
      if (gesture.type === 'pan') stage.classList.add('panning');
      if (gesture.type === 'node') dom.get(gesture.id)?.root.classList.add('dragging');
    }
    if (gesture.type === 'pan') { state.view.x = gesture.vx + dx; state.view.y = gesture.vy + dy; applyView(); }
    else if (gesture.type === 'node') {
      const n = byId(gesture.id), d = dom.get(gesture.id); if (!n || !d) return;
      n.x = Math.round(gesture.ox + dx / state.view.z); n.y = Math.round(gesture.oy + dy / state.view.z);
      d.root.style.left = n.x + 'px'; d.root.style.top = n.y + 'px';
      drawWires();
    } else if (gesture.type === 'wire') moveWire(e);
  }
  function onUp(e) {
    pointers.delete(e.pointerId);
    if (!gesture) return;
    if (gesture.type === 'pinch') { if (pointers.size < 2) { gesture = null; saveSoon(); } return; }
    if (e.pointerId !== gesture.pid) return;
    const g = gesture; gesture = null;
    stage.classList.remove('panning');
    if (g.type === 'pan') {
      if (g.moved) saveSoon();
      else if (e.type === 'pointerup') { // doble toque / doble clic en el vacío
        const now = performance.now();
        if (now - lastTap.t < 350 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 24) {
          lastTap.t = 0;
          const w = toWorld(e.clientX, e.clientY);
          addMatrix({ pos: { x: w.x - 30, y: w.y - 22 } });
        } else lastTap = { t: now, x: e.clientX, y: e.clientY };
      }
    } else if (g.type === 'node') {
      dom.get(g.id)?.root.classList.remove('dragging');
      if (g.moved) record();
    } else if (g.type === 'wire') endWire(e, g, e.type === 'pointercancel');
  }
  function startPinch() {
    if (gesture && gesture.type === 'node') { const n = byId(gesture.id); if (n) { n.x = gesture.ox; n.y = gesture.oy; const d = dom.get(n.id); d.root.style.left = n.x + 'px'; d.root.style.top = n.y + 'px'; d.root.classList.remove('dragging'); } }
    if (gesture && gesture.type === 'wire') { dragWire.setAttribute('d', ''); clearDrop(); }
    const [a, b] = [...pointers.values()];
    gesture = { type: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, c0: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, v0: { ...state.view } };
    stage.classList.remove('panning');
  }
  function movePinch() {
    if (pointers.size < 2) return;
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y), c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const { v0, d0, c0 } = gesture;
    const z = clamp(v0.z * d / d0, 0.25, 2.5);
    const wx = (c0.x - v0.x) / v0.z, wy = (c0.y - v0.y) / v0.z;
    state.view.z = z; state.view.x = c.x - wx * z; state.view.y = c.y - wy * z;
    applyView();
  }

  // Cable desde el puerto
  function portPos(id) { const n = byId(id), d = dom.get(id); return { x: n.x + d.root.offsetWidth, y: n.y + 22 }; }
  let dropTarget = null;
  function clearDrop() { if (dropTarget) dom.get(dropTarget)?.root.classList.remove('drop'); dropTarget = null; }
  function startWire(e, id, port) {
    select(id);
    try { port.setPointerCapture(e.pointerId); } catch (er) { /* nada */ }
    gesture = { type: 'wire', id, sx: e.clientX, sy: e.clientY, moved: false, pid: e.pointerId, port };
  }
  function wirePath(a, b) {
    const dx = Math.max(40, Math.abs(b.x - a.x) * 0.5);
    return `M${a.x},${a.y} C${a.x + dx},${a.y} ${b.x - dx},${b.y} ${b.x},${b.y}`;
  }
  function moveWire(e) {
    const g = gesture;
    const p = toWorld(e.clientX, e.clientY);
    dragWire.setAttribute('d', wirePath(portPos(g.id), p));
    const under = document.elementFromPoint(e.clientX, e.clientY)?.closest('.node');
    const tid = under ? +under.dataset.id : null;
    if (tid !== dropTarget) { clearDrop(); if (tid && tid !== g.id) { dropTarget = tid; under.classList.add('drop'); } }
    // desplaza el lienzo si el cable llega al borde
    const m = 40, sp = 12;
    let vx = 0, vy = 0;
    if (e.clientX < m) vx = sp; else if (e.clientX > innerWidth - m) vx = -sp;
    if (e.clientY < m) vy = sp; else if (e.clientY > innerHeight - m) vy = -sp;
    if (vx || vy) { state.view.x += vx; state.view.y += vy; applyView(); }
  }
  function endWire(e, g, cancelled) {
    const tid = dropTarget; clearDrop();
    if (cancelled) { dragWire.setAttribute('d', ''); return; }
    const src = byId(g.id); if (!src) return;
    const done = () => dragWire.setAttribute('d', '');
    if (!g.moved) {
      dragWire.setAttribute('d', '');
      const r = nodeRect(src);
      buildItems([{ h: `Operar con ${src.name}` }, ...unaryOps(src.name, { pos: findFreeSpot(src.x + r.w + 90, src.y) })]);
      const pr = g.port.getBoundingClientRect();
      openPop(ctxPop, { x: pr.right + 4, y: pr.top - 4, top: pr.top, right: pr.right }, { focus: false });
      return;
    }
    const w = toWorld(e.clientX, e.clientY);
    if (tid && tid !== g.id) {
      const t = byId(tid), tr = nodeRect(t);
      const place = { pos: findFreeSpot(Math.max(src.x + nodeRect(src).w, t.x + tr.w) + 90, (src.y + t.y) / 2) };
      dragWire.setAttribute('d', wirePath(portPos(g.id), { x: t.x, y: t.y + 23 }));
      buildItems([{ h: `${src.name} con ${t.name}` }, ...binaryOps(src.name, t.name, place)]);
    } else {
      const place = { pos: findFreeSpot(Math.round(w.x + 8), Math.round(w.y - 22)) };
      buildItems([{ h: `Operar con ${src.name}` }, ...unaryOps(src.name, place)]);
    }
    openPop(ctxPop, { x: e.clientX + 6, y: e.clientY, top: e.clientY }, { onClose: done });
  }

  stage.addEventListener('pointerdown', onDown);
  addEventListener('pointermove', onMove);
  addEventListener('pointerup', onUp);
  addEventListener('pointercancel', onUp);
  stage.addEventListener('wheel', (e) => {
    if (e.target.closest('.steps')) return;
    e.preventDefault();
    cancelAnimationFrame(viewAnim);
    if (e.ctrlKey || e.metaKey) {
      const k = e.deltaMode === 1 ? 0.05 : 0.0022;
      zoomAt(e.clientX, e.clientY, state.view.z * Math.exp(-e.deltaY * k * (e.ctrlKey && Math.abs(e.deltaY) < 50 ? 2.5 : 1)));
    } else {
      const k = e.deltaMode === 1 ? 20 : 1;
      state.view.x -= (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * k;
      state.view.y -= (e.shiftKey && !e.deltaX ? 0 : e.deltaY) * k;
      applyView(); saveSoon();
    }
  }, { passive: false });
  // Safari: gesto de pellizco en trackpad
  let gz = 1;
  stage.addEventListener('gesturestart', (e) => { e.preventDefault(); gz = state.view.z; });
  stage.addEventListener('gesturechange', (e) => { e.preventDefault(); zoomAt(e.clientX, e.clientY, gz * e.scale); });

  /* ───────── Edición dentro de las tarjetas ───────── */
  world.addEventListener('input', (e) => {
    const t = e.target, nodeEl = t.closest('.node'); if (!nodeEl) return;
    const n = byId(+nodeEl.dataset.id); if (!n) return;
    if (t.classList.contains('cell')) {
      n.cells[+t.dataset.r][+t.dataset.c] = t.value;
      sizeCells(n); schedule(); recordSoon();
    } else if (t.classList.contains('fx')) {
      n.expr = t.value; sizeFx(t); schedule(); recordSoon();
    } else if (t.classList.contains('nname')) {
      sizeName(t);
      const v = t.value.trim();
      t.classList.toggle('bad', !(v === n.name || (validName(v) && !nameTaken(v, n.id))));
    }
  });
  world.addEventListener('change', (e) => {
    const t = e.target; if (!t.classList.contains('nname')) return;
    const n = byId(+t.closest('.node').dataset.id); if (!n) return;
    const v = t.value.trim();
    t.classList.remove('bad');
    if (v === n.name) return;
    if (!validName(v) || nameTaken(v, n.id)) {
      toast(!validName(v) ? 'El nombre debe empezar con una letra (máx. 8 caracteres) y no ser una función.' : `Ya hay otra con el nombre ${v}.`);
      t.value = n.name; sizeName(t); return;
    }
    rename(n, v);
  });
  function rename(n, v) {
    const old = n.name; n.name = v;
    // Sin «lookbehind» (no existe en Safari antiguo): se captura el carácter anterior.
    const re = new RegExp(`(^|[^\\wÁÉÍÓÚáéíóúÑñ]|(?:^|[^\\wÁÉÍÓÚáéíóúÑñ])\\d+(?:\\.\\d+)?)${old.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\wÁÉÍÓÚáéíóúÑñ(])`, 'g');
    state.nodes.forEach((x) => {
      if (x.kind !== 'e') return;
      const ne = x.expr.replace(re, (m, pre) => pre + v);
      if (ne !== x.expr) { x.expr = ne; const d = dom.get(x.id); d.fx.value = ne; sizeFx(d.fx); }
    });
    if (n.kind === 'm') dom.get(n.id).cells.querySelectorAll('.cell').forEach((c) => c.setAttribute('aria-label', `${v}, fila ${+c.dataset.r + 1}, columna ${+c.dataset.c + 1}`));
    schedule(); record();
  }
  world.addEventListener('focusin', (e) => {
    if (e.target.classList.contains('cell')) e.target.select();
    const nodeEl = e.target.closest('.node'); if (nodeEl && selected !== +nodeEl.dataset.id) select(+nodeEl.dataset.id);
  });
  world.addEventListener('keydown', (e) => {
    const t = e.target;
    if (t.classList.contains('nname') || t.classList.contains('fx')) {
      if (e.key === 'Enter') { e.preventDefault(); t.blur(); }
      if (e.key === 'Escape') { if (t.classList.contains('nname')) { const n = byId(+t.closest('.node').dataset.id); t.value = n.name; sizeName(t); t.classList.remove('bad'); } t.blur(); }
      return;
    }
    if (!t.classList.contains('cell')) return;
    const n = byId(+t.closest('.node').dataset.id);
    const r = +t.dataset.r, c = +t.dataset.c, R = n.cells.length, C = n.cells[0].length;
    const go = (i, j) => { const nx = dom.get(n.id).cells.querySelector(`.cell[data-r="${i}"][data-c="${j}"]`); if (nx) { e.preventDefault(); nx.focus(); } };
    const linear = (k) => { const idx = r * C + c + k; if (idx >= 0 && idx < R * C) go(Math.floor(idx / C), idx % C); else if (k > 0) { e.preventDefault(); t.blur(); } };
    const atStart = t.selectionStart === 0 && t.selectionEnd === 0, atEnd = t.selectionStart === t.value.length && t.selectionEnd === t.value.length;
    const all = t.selectionStart === 0 && t.selectionEnd === t.value.length;
    switch (e.key) {
      case 'Enter': linear(e.shiftKey ? -1 : 1); break;
      case ' ': if (t.value.trim()) linear(1); else e.preventDefault(); break;
      case 'ArrowUp': go(r - 1, c); break;
      case 'ArrowDown': go(r + 1, c); break;
      case 'ArrowLeft': if (atStart || all) linear(-1); break;
      case 'ArrowRight': if (atEnd || all) linear(1); break;
      case 'Escape': t.blur(); break;
    }
  });
  world.addEventListener('paste', (e) => {
    const t = e.target; if (!t.classList.contains('cell')) return;
    const txt = (e.clipboardData || window.clipboardData)?.getData('text') || '';
    const table = parseTable(txt);
    if (!table) return;
    e.preventDefault();
    const n = byId(+t.closest('.node').dataset.id);
    n.cells = table;
    renderCells(n); schedule(); record();
    toast(`Se pegó una matriz de ${table.length}×${table[0].length}`);
  });
  function parseTable(txt) {
    let s = txt.trim().replace(/\\\\/g, '\n').replace(/\\begin\{[a-z]*matrix\}|\\end\{[a-z]*matrix\}/g, '').replace(/&/g, '\t');
    s = s.replace(/^[[({\s]+|[\])}\s]+$/g, '');
    let rows = s.split(/\s*(?:\r?\n|;|\]\s*,?\s*\[)\s*/).map((r) => r.replace(/^[[({\s]+|[\])}\s,]+$/g, '')).filter((r) => r.length);
    if (!rows.length) return null;
    rows = rows.map((r) => {
      if (r.includes('\t')) return r.split('\t').map((x) => x.trim());
      const ws = r.trim().split(/\s+/);
      if (ws.length > 1) return ws.map((x) => x.replace(/,$/, ''));
      return r.split(/\s*,\s*/);
    });
    const cols = Math.max(...rows.map((r) => r.length));
    if (rows.length === 1 && cols === 1) return null;
    if (rows.length > MAX || cols > MAX) { toast(`Máximo ${MAX}×${MAX}.`); return null; }
    return rows.map((r) => Array.from({ length: cols }, (_, j) => (r[j] ?? '').trim()));
  }
  world.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]'); if (!b) return;
    const n = byId(+b.closest('.node').dataset.id); if (!n) return;
    const act = b.dataset.act;
    if (act === 'pmode') { n.plotMode = b.dataset.mode; n._pz = null; record(); schedule(); return; }
    if (act === 'pzin') { plotZoomBy(n, 1.4); return; }
    if (act === 'pzout') { plotZoomBy(n, 1 / 1.4); return; }
    if (act === 'pzreset') { resetPlotView(n); return; }
    if (act === 'psol') { const v = n._pv, sp = n._solPt; if (v && sp) { const pz = plotView(n); pz.z = Math.max(pz.z, 2.5); pz.px = sp[0] - v.baseCx; pz.py = sp[1] - v.baseCy; drawPlot(n); } return; }
    if (act === 'more') { if (openPopEl === ctxPop && b.classList.contains('on')) closePops(); else nodeMenu(n, b); return; }
    if (act === 'rows+') resize(n, n.cells.length + 1, n.cells[0].length);
    if (act === 'rows-') resize(n, n.cells.length - 1, n.cells[0].length);
    if (act === 'cols+') resize(n, n.cells.length, n.cells[0].length + 1);
    if (act === 'cols-') resize(n, n.cells.length, n.cells[0].length - 1);
    if (act === 'steps') openSteps(n.id);
    if (act === 'method') { if (openPopEl === ctxPop && b.classList.contains('on')) closePops(); else methodMenu(n, b); return; }
    if (act === 'plot') { const r = nodeRect(n); addExpr(`graficar(${n.name})`, { pos: findFreeSpot(n.x + r.w + 90, n.y, 400, 540) }); }
    if (act === 'anim') animatePlot(n);
    if (act === 'reset3d') { n._yaw = undefined; n._pitch = undefined; drawPlot(n); }
    if (act === 'tomatrix') toMatrix(n);
    if (act === 'copy') {
      buildItems([
        { icon: 'text', label: 'Como texto', code: 'Excel', run: () => n._val && copyText(asText(n._val), 'como texto') },
        { icon: 'latex', label: 'Como LaTeX', code: 'pmatrix', run: () => n._val && copyText(asLatex(n._val), 'como LaTeX') },
      ]);
      openPop(ctxPop, rectAt(b.getBoundingClientRect()), { btn: b });
    }
  });

  /* ───────── Dock y barras ───────── */
  const cmd = $('#cmd'), cmdLabel = cmd.closest('.cmd');
  const cmdPrev = $('#cmdPrev');
  function updCmdPreview() {
    const src = cmd.value.trim();
    cmdPrev.textContent = '';
    if (!src || !mjReady() || document.activeElement !== cmd) { cmdPrev.classList.remove('show'); return; }
    const asg = /^([A-Za-zÁÉÍÓÚáéíóúÑñ][\wÁÉÍÓÚáéíóúÑñ]*)\s*=\s*(.+)$/.exec(src);
    const { ast } = getAst(asg ? asg[2] : src);
    if (!ast) { cmdPrev.classList.remove('show'); return; }
    let tex = MM.exprTex(ast); if (asg) tex = MM.exprTex(MM.parse(asg[1])) + ' = ' + tex;
    cmdPrev.append(texEl(tex));
    cmdPrev.classList.add('show');
  }
  cmd.addEventListener('input', () => { cmdLabel.classList.remove('bad'); updCmdPreview(); });
  cmd.addEventListener('focus', updCmdPreview);
  cmd.addEventListener('blur', () => cmdPrev.classList.remove('show'));
  cmd.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { cmd.blur(); return; }
    if (e.key !== 'Enter') return;
    e.preventDefault();
    runCommand(cmd.value.trim());
  });
  function runCommand(src) {
    if (!src) return;
    const bad = (msg) => { cmdLabel.classList.add('bad'); toast(msg); };
    // Asignación: "A = [1,2;3,4]" o "C = A*B"
    const asg = /^([A-Za-zÁÉÍÓÚáéíóúÑñ][\wÁÉÍÓÚáéíóúÑñ]*)\s*=\s*(.+)$/.exec(src);
    let name = null, expr = src;
    if (asg) {
      name = asg[1]; expr = asg[2];
      if (!validName(name)) return bad('Ese nombre no sirve: debe empezar con letra y no ser una función.');
    }
    const { ast, err } = getAst(expr);
    if (err) return bad(err.message);
    const missing = [...MM.varsOf(ast)].filter((v) => !findByName(v));
    if (missing.length) return bad(`No hay ninguna matriz llamada «${missing[0]}».`);
    const existing = name && findByName(name);
    // Solo un nombre: ir a esa tarjeta
    if (!name && ast.k === 'var') { const n = findByName(ast.name); select(n.id); ensureVisible(n); cmd.value = ''; return; }
    if (MM.varsOf(ast).size === 0) {
      // Valor fijo: si es matriz, crea (o reemplaza) una matriz editable
      let v; try { v = MM.evaluate(ast, () => null, null); } catch (e) { return bad(e.message); }
      if (v.type === 'matrix') {
        const cells = v.m.map((r) => r.map((q) => MM.qPlain(q, 'frac')));
        if (cells.length > MAX || cells[0].length > MAX) return bad(`Máximo ${MAX}×${MAX}.`);
        if (existing && existing.kind === 'm') { existing.cells = cells; renderCells(existing); select(existing.id); ensureVisible(existing); schedule(); record(); }
        else if (existing) return bad(`Ya hay un resultado llamado ${existing.name}.`);
        else addMatrix({ cells, name: name || undefined, focus: false });
        cmd.value = ''; return;
      }
    }
    if (existing) {
      if (existing.kind === 'e') { existing.expr = expr; const d = dom.get(existing.id); d.fx.value = expr; sizeFx(d.fx); select(existing.id); ensureVisible(existing); schedule(); record(); cmd.value = ''; return; }
      return bad(`${existing.name} ya es una matriz editable; usa otro nombre.`);
    }
    addExpr(expr, { name: name || undefined });
    cmd.value = ''; updCmdPreview();
  }

  $('#addMatrixBtn').addEventListener('click', (e) => { e.currentTarget.blur(); addMatrix(); });
  $('#opsBtn').addEventListener('click', (e) => {
    const b = e.currentTarget;
    if (openPopEl === ctxPop && b.classList.contains('on')) { closePops(); return; }
    const src = byId(selected) || [...state.nodes].reverse().find((n) => n.kind === 'm');
    if (!src) { toast('Primero crea una matriz'); return; }
    const other = state.nodes.find((n) => n.id !== src.id && n.kind === 'm') || state.nodes.find((n) => n.id !== src.id);
    const items = [{ h: `Con ${src.name}` }, ...unaryOps(src.name, {})];
    if (other) items.push('-', { h: `${src.name} con ${other.name}` }, ...binaryOps(src.name, other.name, {}).slice(0, 3));
    items.push('-', { icon: 'pen', label: 'Escribir otra operación…', kbd: '/', run: () => cmd.focus() });
    buildItems(items);
    openPop(ctxPop, rectAt(b.getBoundingClientRect()), { btn: b, up: true });
  });
  $('#zoomIn').addEventListener('click', () => zoomBy(1.25));
  $('#zoomOut').addEventListener('click', () => zoomBy(0.8));
  $('#zoomLabel').addEventListener('click', () => zoomBy(1 / state.view.z));
  $('#fitBtn').addEventListener('click', () => fitView());
  $('#undoBtn').addEventListener('click', (e) => { e.currentTarget.blur(); undo(); });
  $('#redoBtn').addEventListener('click', (e) => { e.currentTarget.blur(); redo(); });
  $('#fmtSeg').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-fmt]'); if (!b) return;
    setFmt(b.dataset.fmt);
  });
  $('#brSeg').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-br]'); if (!b) return;
    setBr(b.dataset.br);
  });
  function setBr(v) {
    prefs.br = v; store.set(PREFS, prefs);
    document.querySelectorAll('#brSeg button').forEach((x) => { const on = x.dataset.br === v; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); });
    schedule();
  }
  function setFmt(f) {
    prefs.fmt = f; store.set(PREFS, prefs);
    document.querySelectorAll('#fmtSeg button').forEach((x) => { const on = x.dataset.fmt === f; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); });
    schedule();
  }
  $('#menuBtn').addEventListener('click', (e) => {
    const b = e.currentTarget;
    if (openPopEl === menuPop) { closePops(); return; }
    openPop(menuPop, rectAt(b.getBoundingClientRect()), { btn: b, alignRight: true });
  });
  $('#mHelp').addEventListener('click', () => { closePops(); openModal('helpModal'); });
  $('#mNews').addEventListener('click', () => { closePops(); openModal('newsModal'); });
  $('#mAbout').addEventListener('click', () => { closePops(); openModal('aboutModal'); });
  $('#mDemo').addEventListener('click', () => { closePops(); loadDemo(true); });
  $('#mClear').addEventListener('click', () => { closePops(); if (state.nodes.length) openModal('confirmModal'); });
  $('#confirmOk').addEventListener('click', () => {
    closeModal();
    state.nodes = []; selected = null; rebuildAll(); record();
    toast('Lienzo vacío', 'Deshacer', undo);
  });
  $('#ehNew').addEventListener('click', () => addMatrix());
  $('#ehDemo').addEventListener('click', () => loadDemo(false));
  $('#stepsClose').addEventListener('click', closeSteps);

  // Apariencia
  const darkToggle = $('#darkToggle'), gridToggle = $('#gridToggle');
  const mqDark = matchMedia('(prefers-color-scheme: dark)');
  function applyTheme() {
    const dark = prefs.dark ?? mqDark.matches;
    document.body.classList.toggle('dark', dark);
    darkToggle.checked = dark;
    document.body.classList.toggle('nogrid', !prefs.grid);
    gridToggle.checked = prefs.grid;
    schedule();
  }
  mqDark.addEventListener?.('change', applyTheme);
  darkToggle.addEventListener('change', () => { prefs.dark = darkToggle.checked; store.set(PREFS, prefs); applyTheme(); });
  gridToggle.addEventListener('change', () => { prefs.grid = gridToggle.checked; store.set(PREFS, prefs); applyTheme(); });

  // Modales
  let modalOpen = null, modalReturn = null;
  function openModal(id) {
    closePops();
    modalReturn = document.activeElement;
    modalOpen = $('#' + id);
    modalOpen.classList.add('show'); modalOpen.setAttribute('aria-hidden', 'false');
    modalOpen.querySelector('.modal').scrollTop = 0;
    requestAnimationFrame(() => { const f = modalOpen.querySelector('.btn.primary'); f && f.focus({ preventScroll: true }); });
  }
  function closeModal() {
    if (!modalOpen) return;
    modalOpen.classList.remove('show'); modalOpen.setAttribute('aria-hidden', 'true');
    modalOpen = null;
    if (modalReturn && modalReturn.focus) modalReturn.focus({ preventScroll: true });
  }
  document.querySelectorAll('.modal-bg').forEach((m) => {
    m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-close]')) closeModal(); });
  });

  // Cerrar menús al tocar fuera
  addEventListener('pointerdown', (e) => {
    if (!openPopEl) return;
    if (e.target.closest('.pop') || e.target.closest('[aria-expanded="true"]') || e.target.closest('button[data-act="more"].on') || e.target.closest('button[data-act="copy"].on')) return;
    closePops();
  }, true);

  // Atajos de teclado
  addEventListener('keydown', (e) => {
    const typing = e.target.matches('input, textarea, [contenteditable]');
    const mod = e.ctrlKey || e.metaKey;
    if (e.key === 'Escape') {
      if (modalOpen) return closeModal();
      if (openPopEl) return closePops();
      if (stepsFor) return closeSteps();
      if (!typing) select(null);
      return;
    }
    if (modalOpen) return;
    if (mod && !e.altKey && (e.key === 'z' || e.key === 'Z' || e.key === 'y')) {
      if (typing && e.target.id !== 'cmd') return; // deshacer nativo dentro del campo
      if (typing) return;
      e.preventDefault();
      (e.key === 'y' || e.shiftKey) ? redo() : undo();
      return;
    }
    if (typing) return;
    if (mod && (e.key === 'd' || e.key === 'D')) { if (selected) { e.preventDefault(); duplicate(selected); } return; }
    if (mod) return;
    if ((e.key === 'Delete' || e.key === 'Backspace') && selected) { e.preventDefault(); removeNode(selected); return; }
    if (e.key === 'n' || e.key === 'N') { e.preventDefault(); addMatrix(); return; }
    if (e.key === '/') { e.preventDefault(); cmd.focus(); return; }
    if (e.key === '1') { fitView(); return; }
    if (e.key === '+' || e.key === '=') { zoomBy(1.25); return; }
    if (e.key === '-') { zoomBy(0.8); return; }
    if (e.key === '?') { openModal('helpModal'); return; }
    if (e.key === 'Enter' && selected) {
      const d = dom.get(selected); const f = d && (d.root.querySelector('.cell') || d.fx); if (f) { e.preventDefault(); f.focus(); }
    }
  });

  /* ───────── Compartir ───────── */
  const APP_URL = 'https://lucianomejia.github.io/mi-matriz/';
  const baseUrl = () => (/github\.io$/.test(location.hostname) ? location.href.split('#')[0].split('?')[0] : APP_URL);
  async function copyLink(url, okMsg) {
    try { await navigator.clipboard.writeText(url); toast(okMsg); }
    catch (e) {
      const ta = el('textarea'); ta.value = url; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.append(ta); ta.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (e2) { /* nada */ } ta.remove();
      toast(ok ? okMsg : 'Comparte este enlace: ' + url.replace('https://', ''));
    }
  }
  async function shareApp() {
    const data = { title: 'Mi Matriz', text: 'Calculadora de matrices en un lienzo, con fracciones exactas y paso a paso:', url: APP_URL };
    if (navigator.share) {
      try { await navigator.share(data); } catch (e) { if (e && e.name !== 'AbortError') toast('No se pudo compartir'); }
      return;
    }
    copyLink(APP_URL, 'Enlace copiado');
  }
  // El lienzo viaja dentro del enlace (#lienzo=…), comprimido cuando el navegador puede.
  const b64u = (bytes) => { let bin = ''; bytes.forEach((b) => { bin += String.fromCharCode(b); }); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64u = (str) => { const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(bin, (c) => c.charCodeAt(0)); };
  async function pipe(bytes, stream) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer()); }
  async function encodeCanvas() {
    const data = state.nodes.map((n) => [n.kind, n.name, n.x, n.y, n.kind === 'm' ? n.cells : n.expr, n.method || 0, n.plotMode || 0]);
    const bytes = new TextEncoder().encode(JSON.stringify(data));
    if (window.CompressionStream) { try { return 'z' + b64u(await pipe(bytes, new CompressionStream('deflate-raw'))); } catch (e) { /* sin compresión */ } }
    return 'j' + b64u(bytes);
  }
  async function decodeCanvas(code) {
    let bytes = unb64u(code.slice(1));
    if (code[0] === 'z') bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
    const data = JSON.parse(new TextDecoder().decode(bytes));
    if (!Array.isArray(data)) throw new Error('formato');
    return data.slice(0, 200).map(([kind, name, x, y, body, method, plotMode], i) => {
      const n = { id: i + 1, kind: kind === 'm' ? 'm' : 'e', name: String(name).slice(0, 8), x: +x || 0, y: +y || 0 };
      if (n.kind === 'm') n.cells = body.slice(0, MAX).map((r) => r.slice(0, MAX).map((c) => String(c).slice(0, 40)));
      else n.expr = String(body).slice(0, 400);
      if (method) n.method = String(method); if (plotMode) n.plotMode = String(plotMode);
      return n;
    }).filter((n) => validName(n.name) && (n.kind === 'e' || (n.cells.length && n.cells[0].length)));
  }
  async function shareCanvas() {
    if (!state.nodes.length) { toast('El lienzo está vacío'); return; }
    const url = baseUrl() + '#lienzo=' + await encodeCanvas();
    if (url.length > 8000) toast('El lienzo es grande: el enlace es largo, pero funciona.');
    const data = { title: 'Mi lienzo de matrices', text: 'Mira estas matrices en Mi Matriz:', url };
    if (navigator.share) {
      try { await navigator.share(data); } catch (e) { if (e && e.name !== 'AbortError') copyLink(url, 'Enlace del lienzo copiado'); }
      return;
    }
    copyLink(url, 'Enlace del lienzo copiado');
  }
  let pendingShared = null;
  async function maybeOpenShared() {
    const m = /^#lienzo=([A-Za-z0-9_-]+)$/.exec(location.hash);
    if (!m) return;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* nada */ }
    try { pendingShared = await decodeCanvas(m[1]); } catch (e) { toast('No se pudo abrir el lienzo compartido'); return; }
    if (!pendingShared.length) return;
    $('#sharedCount').textContent = `${pendingShared.length} tarjeta${pendingShared.length === 1 ? '' : 's'}`;
    openModal('sharedModal');
  }
  $('#sharedOk').addEventListener('click', () => {
    closeModal();
    if (!pendingShared) return;
    state.nodes = pendingShared; pendingShared = null;
    state.nextId = Math.max(1, ...state.nodes.map((n) => n.id + 1));
    selected = null; rebuildAll(); record();
    requestAnimationFrame(() => requestAnimationFrame(() => fitView()));
    toast('Lienzo abierto', 'Deshacer', undo);
  });
  $('#shareAppBtn').addEventListener('click', (e) => { e.currentTarget.blur(); shareApp(); });
  $('#mShareApp').addEventListener('click', () => { closePops(); shareApp(); });
  $('#mShareCanvas').addEventListener('click', () => { closePops(); shareCanvas(); });

  /* ───────── Ayudas: tooltip y aviso ───────── */
  const tip = $('#tipcard'); let tipTimer = 0;
  function hideTip() { clearTimeout(tipTimer); tip.classList.remove('show'); }
  function showTipAt(x, y, title, desc) {
    clearTimeout(tipTimer);
    tip.querySelector('b').textContent = title; tip.querySelector('p').textContent = desc || '';
    tip.style.left = '0px'; tip.style.top = '0px';
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = clamp(x - w / 2, 8, innerWidth - w - 8) + 'px';
    tip.style.top = (y - h - 14 > 8 ? y - h - 14 : y + 18) + 'px';
    tip.classList.add('show');
  }
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
    document.addEventListener('pointerover', (e) => {
      const t = e.target.closest('[data-tip]');
      if (!t || t.classList.contains('pcv')) return;
      clearTimeout(tipTimer);
      tipTimer = setTimeout(() => {
        if (t.classList.contains('on')) return;
        const [title, desc] = t.dataset.tip.split('|');
        tip.querySelector('b').textContent = title; tip.querySelector('p').textContent = desc || '';
        const r = t.getBoundingClientRect();
        tip.style.left = '0px'; tip.style.top = '0px';
        const w = tip.offsetWidth, h = tip.offsetHeight;
        const below = r.bottom + 8 + h < innerHeight - 70;
        tip.style.left = clamp(r.left + r.width / 2 - w / 2, 8, innerWidth - w - 8) + 'px';
        tip.style.top = (below ? r.bottom + 8 : r.top - h - 8) + 'px';
        tip.classList.add('show');
      }, 550);
    });
    document.addEventListener('pointerout', (e) => { if (e.target.closest('[data-tip]')) hideTip(); });
  }
  const toastEl = $('#toast'); let toastTimer = 0;
  function toast(msg, actionLabel, action) {
    toastEl.textContent = '';
    toastEl.append(el('span', null, msg));
    if (actionLabel) {
      const b = el('button', 'toast-act', actionLabel); b.type = 'button';
      b.addEventListener('click', () => { toastEl.classList.remove('show'); action(); });
      toastEl.append(b);
    }
    toastEl.style.pointerEvents = actionLabel ? 'auto' : 'none';
    toastEl.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastEl.classList.remove('show'); toastEl.style.pointerEvents = 'none'; }, actionLabel ? 4500 : 2400);
  }

  /* ───────── Historial y guardado ───────── */
  let hist = [], hi = -1, recTimer = 0, saveTimer = 0;
  const snapshot = () => JSON.stringify(state.nodes.map(({ id, kind, name, x, y, cells, expr, method, plotMode }) => ({ id, kind, name, x, y, cells, expr, method, plotMode })));
  function record() {
    clearTimeout(recTimer); recTimer = 0;
    const s = snapshot();
    if (hist[hi] !== s) { hist = hist.slice(0, hi + 1); hist.push(s); if (hist.length > 200) hist.shift(); hi = hist.length - 1; }
    updUndo(); save();
  }
  function recordSoon() { clearTimeout(recTimer); recTimer = setTimeout(record, 450); saveSoon(); }
  function restore(s) {
    state.nodes = JSON.parse(s);
    state.nextId = Math.max(state.nextId, ...state.nodes.map((n) => n.id + 1));
    rebuildAll(); updUndo(); save();
  }
  function undo() { if (recTimer) record(); if (hi <= 0) return; hi--; restore(hist[hi]); }
  function redo() { if (hi >= hist.length - 1) return; hi++; restore(hist[hi]); }
  function updUndo() { $('#undoBtn').disabled = hi <= 0; $('#redoBtn').disabled = hi >= hist.length - 1; }
  function save() { clearTimeout(saveTimer); store.set(STORE, { v: 1, nodes: JSON.parse(snapshot()), view: state.view, nextId: state.nextId }); }
  function saveSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(save, 500); }
  addEventListener('pagehide', save);

  /* ───────── Ejemplo ───────── */
  function loadDemo(keep) {
    if (!keep) state.nodes = [];
    const base = keep && state.nodes.length ? Math.max(...state.nodes.map((n) => nodeRect(n).y + nodeRect(n).h)) + 120 : 0;
    const used = new Set(state.nodes.map((n) => n.name.toLowerCase()));
    const A = used.has('a') ? nextMatrixName() : 'A';
    const mk = (kind, name, x, y, data) => { const n = { id: state.nextId++, kind, name, x, y: y + base }; if (kind === 'm') n.cells = data; else n.expr = data; state.nodes.push(n); return n; };
    mk('m', A, 0, 0, [['2', '1', '1'], ['1', '3', '2'], ['1', '0', '0']]);
    used.add(A.toLowerCase());
    const B = (() => { for (const c of 'BCDEFGH') if (!used.has(c.toLowerCase())) return c; return nextMatrixName(); })();
    mk('m', B, 0, 290, [['1', '2', '0'], ['0', '1', '1/2'], ['3', '0', '1']]);
    mk('e', nextResultName(), 400, -60, `det(${A})`);
    mk('e', nextResultName(), 400, 110, `inv(${A})`);
    mk('e', nextResultName(), 400, 370, `${A}*${B}`);
    const Cn = (() => { for (const c of 'CDEFGH') if (!used.has(c.toLowerCase()) && c !== B) return c; return nextMatrixName(); })();
    mk('m', Cn, 0, 640, [['2', '1'], ['1', '2']]);
    mk('e', nextResultName('G'), 400, 620, `graficar(${Cn})`);
    selected = null;
    rebuildAll(); record();
    requestAnimationFrame(() => requestAnimationFrame(() => fitView()));
  }

  /* ───────── Inicio ───────── */
  loadMathJax();
  applyTheme();
  setFmt(prefs.fmt);
  setBr(prefs.br);
  const saved = store.get(STORE);
  if (saved && Array.isArray(saved.nodes)) {
    state.nodes = saved.nodes; state.nextId = saved.nextId || 1;
    state.nextId = Math.max(state.nextId, ...state.nodes.map((n) => n.id + 1), 1);
    if (saved.view) Object.assign(state.view, saved.view);
    rebuildAll(); applyView(); record();
  } else {
    applyView();
    loadDemo(false);
  }
  updUndo();
  maybeOpenShared();

  // Instalar como app (igual que Mi QR)
  let installEvt = null;
  const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  function refreshInstallUI() {
    const show = !isStandalone();
    $('#installBtn').hidden = !(show && installEvt);
    $('#mInstall').hidden = !show;
  }
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; refreshInstallUI(); });
  addEventListener('appinstalled', () => { installEvt = null; refreshInstallUI(); toast('Mi Matriz quedó instalada'); });
  async function installApp() {
    if (installEvt) {
      installEvt.prompt();
      try { await installEvt.userChoice; } catch (e) { /* nada */ }
      installEvt = null; refreshInstallUI();
      return;
    }
    if (!/^https?:$/.test(location.protocol) || !/github\.io$|localhost/.test(location.hostname)) { toast('Para instalarla abre la versión web: lucianomejia.github.io/mi-matriz'); return; }
    const ua = navigator.userAgent;
    const iOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (iOS) toast('En iPhone/iPad: botón Compartir → «Agregar a inicio»');
    else if (/Firefox/.test(ua)) toast('Firefox no instala apps web: abre esta página en Chrome o Edge');
    else if (/Safari/.test(ua) && !/Chrome|Chromium|Edg/.test(ua)) toast('En Safari para Mac: menú Archivo → «Agregar al Dock»');
    else toast('Usa el ícono de instalar en la barra de direcciones (⊕) o menú ⋮ → Instalar Mi Matriz');
  }
  $('#mInstall').addEventListener('click', () => { closePops(); installApp(); });
  $('#installBtn').addEventListener('click', (e) => { e.currentTarget.blur(); installApp(); });
  refreshInstallUI();
  if ('serviceWorker' in navigator && location.protocol === 'https:' && window.top === window.self) {
    addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
  window.__miMatriz = { state, version: VERSION };
})();
