/* Mi Matriz — motor matemático.
   Números racionales exactos (BigInt), parser de expresiones, operaciones con varios métodos
   y pasos escritos en LaTeX. No toca el DOM: se puede probar en Node. */
(function (root) {
  'use strict';

  /* ───────── Racionales ───────── */
  const abs = (a) => (a < 0n ? -a : a);
  const gcd = (a, b) => { a = abs(a); b = abs(b); while (b) { [a, b] = [b, a % b]; } return a; };

  class MathError extends Error {}

  class Q {
    constructor(n, d = 1n) {
      if (d === 0n) throw new MathError('No se puede dividir entre cero.');
      if (d < 0n) { n = -n; d = -d; }
      const g = gcd(n, d) || 1n;
      this.n = n / g; this.d = d / g;
    }
    static int(k) { return new Q(BigInt(k)); }
    add(o) { return new Q(this.n * o.d + o.n * this.d, this.d * o.d); }
    sub(o) { return new Q(this.n * o.d - o.n * this.d, this.d * o.d); }
    mul(o) { return new Q(this.n * o.n, this.d * o.d); }
    div(o) { if (o.n === 0n) throw new MathError('No se puede dividir entre cero.'); return new Q(this.n * o.d, this.d * o.n); }
    neg() { return new Q(-this.n, this.d); }
    abs() { return this.n < 0n ? this.neg() : this; }
    isZero() { return this.n === 0n; }
    isOne() { return this.n === 1n && this.d === 1n; }
    isInt() { return this.d === 1n; }
    eq(o) { return this.n === o.n && this.d === o.d; }
    sign() { return this.n > 0n ? 1 : this.n < 0n ? -1 : 0; }
    toNumber() {
      let n = this.n, d = this.d;
      const big = 10n ** 300n;
      while (abs(n) > big || d > big) { n /= 10n; d /= 10n; if (d === 0n) return n > 0n ? Infinity : -Infinity; }
      return Number(n) / Number(d);
    }
  }
  const ZERO = new Q(0n), ONE = new Q(1n);

  function parseDecimal(s) {
    const m = /^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(s);
    if (!m || (m[2] === '' && (m[3] === undefined || m[3] === ''))) return null;
    const frac = m[3] || '';
    let n = BigInt((m[2] || '0') + frac);
    let d = 10n ** BigInt(frac.length);
    if (m[4]) { const e = parseInt(m[4], 10); if (Math.abs(e) > 50) return null; if (e >= 0) n *= 10n ** BigInt(e); else d *= 10n ** BigInt(-e); }
    if (m[1] === '-') n = -n;
    return new Q(n, d);
  }

  /* ───────── Formato (texto y LaTeX) ───────── */
  // Opciones de los pasos: formato de números y estilo de corchetes. Las fija evaluate().
  let SO = { fmt: 'frac', br: 'b' };

  function fmtNumber(x) {
    if (!isFinite(x)) return x > 0 ? '∞' : '−∞';
    if (Object.is(x, -0) || Math.abs(x) < 1e-12) return '0';
    const a = Math.abs(x);
    let s;
    if (a >= 1e9 || a < 1e-4) s = x.toExponential(3).replace(/\.?0+e/, 'e').replace('e+', 'e');
    else s = String(Number(x.toFixed(a >= 1000 ? 2 : 4)));
    return s.replace('-', '−');
  }
  function fmtQ(q, mode) {
    if (mode === 'dec' && !q.isInt()) return { text: fmtNumber(q.toNumber()) };
    const neg = q.n < 0n;
    const nStr = abs(q.n).toString(), dStr = q.d.toString();
    if (q.d === 1n) return { text: (neg ? '−' : '') + nStr };
    return { neg, n: nStr, d: dStr };
  }
  function qPlain(q, mode) { const f = fmtQ(q, mode); return f.text != null ? f.text.replace('−', '-') : ((f.neg ? '-' : '') + f.n + '/' + f.d); }
  const numTex = (s) => s.replace('−', '-').replace(/e(-?\d+)$/, '\\times 10^{$1}');
  // Número en LaTeX. paren: entre paréntesis si es negativo; small: \tfrac.
  function qTex(q, mode = SO.fmt, opt = {}) {
    let s;
    if (mode === 'dec' && !q.isInt()) s = numTex(fmtNumber(q.toNumber()));
    else if (q.isInt()) s = q.n.toString();
    else s = (q.n < 0n ? '-' : '') + `\\${opt.small ? 'tfrac' : 'frac'}{${abs(q.n)}}{${q.d}}`;
    if (opt.paren && s.startsWith('-')) s = `\\left(${s}\\right)`;
    return s;
  }
  const qLatex = (q, mode) => qTex(q, mode);
  // Matriz en LaTeX. aug: columnas a la derecha de la raya; kind 'v' = determinante.
  function matTex(m, opt = {}) {
    const fmt = opt.fmt || SO.fmt, br = opt.br || SO.br, aug = opt.aug || 0;
    const cell = (x) => (typeof x === 'string' ? x : qTex(x, fmt));
    const body = m.map((r) => r.map(cell).join(' & ')).join(' \\\\ ');
    if (opt.kind === 'v') return `\\begin{vmatrix} ${body} \\end{vmatrix}`;
    if (aug) {
      const c = m[0].length;
      const L = br === 'p' ? '(' : '[', R = br === 'p' ? ')' : ']';
      return `\\left${L}\\begin{array}{${'c'.repeat(c - aug)}|${'c'.repeat(aug)}} ${body} \\end{array}\\right${R}`;
    }
    const env = br === 'p' ? 'pmatrix' : 'bmatrix';
    return `\\begin{${env}} ${body} \\end{${env}}`;
  }

  /* ───────── Matrices ───────── */
  const dimStr = (M) => `${M.length}×${M[0].length}`;
  const clone = (M) => M.map((r) => r.slice());
  const identity = (n) => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? ONE : ZERO)));
  const zeros = (r, c) => Array.from({ length: r }, () => Array.from({ length: c }, () => ZERO));
  const transpose = (M) => M[0].map((_, j) => M.map((r) => r[j]));
  const minor = (M, i, j) => M.filter((_, r) => r !== i).map((r) => r.filter((_, c) => c !== j));

  function add(A, B, sub) {
    if (A.length !== B.length || A[0].length !== B[0].length)
      throw new MathError(`Para ${sub ? 'restar' : 'sumar'}, las dos matrices deben tener el mismo tamaño (${dimStr(A)} y ${dimStr(B)}).`);
    return A.map((r, i) => r.map((x, j) => (sub ? x.sub(B[i][j]) : x.add(B[i][j]))));
  }
  function mul(A, B) {
    if (A[0].length !== B.length)
      throw new MathError(`Para multiplicar, las columnas de la primera (${A[0].length}) deben ser iguales a las filas de la segunda (${B.length}).`);
    const r = A.length, c = B[0].length, k = B.length;
    const out = zeros(r, c);
    for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) {
      let s = ZERO;
      for (let t = 0; t < k; t++) if (!A[i][t].isZero() && !B[t][j].isZero()) s = s.add(A[i][t].mul(B[t][j]));
      out[i][j] = s;
    }
    return out;
  }
  const scale = (M, q) => M.map((r) => r.map((x) => x.mul(q)));
  const needSquare = (M, what) => {
    if (M.length !== M[0].length) throw new MathError(`${what} solo existe para matrices cuadradas (esta es ${dimStr(M)}).`);
  };

  /* ───────── Operaciones entre filas (en LaTeX) ───────── */
  const Ft = (i) => `F_{${i + 1}}`;
  const coefTex = (k) => (k.isOne() ? '' : qTex(k, SO.fmt, { small: true }) + (SO.fmt === 'dec' && !k.isInt() ? '\\,' : ''));
  const opSwap = (a, b) => `${Ft(a)} \\leftrightarrow ${Ft(b)}`;
  const opScale = (r, k) => `${Ft(r)} \\to ${k.sign() < 0 ? '-' : ''}${coefTex(k.abs())}${Ft(r)}`;
  const opElim = (i, r, k) => `${Ft(i)} \\to ${Ft(i)} ${k.sign() < 0 ? '+' : '-'} ${coefTex(k.abs())}${Ft(r)}`;

  /* Gauss / Gauss-Jordan. rec: arreglo de pasos o null.
     reduce: true = Gauss-Jordan (ceros arriba y abajo); false = solo abajo. */
  function eliminate(M0, { limitCols, rec, aug = 0, reduce = true, scaleRows = true, first = 'Matriz inicial' }) {
    const M = clone(M0);
    const rows = M.length, cols = limitCols ?? M[0].length;
    let r = 0, swaps = 0;
    const pivots = [];
    if (rec && first) rec.push({ say: first, m: clone(M), aug });
    for (let c = 0; c < cols && r < rows; c++) {
      let p = -1;
      for (let i = r; i < rows; i++) if (!M[i][c].isZero()) { p = i; break; }
      if (p < 0) continue;
      const ops = [];
      if (p !== r) { [M[p], M[r]] = [M[r], M[p]]; swaps++; ops.push(opSwap(r, p)); }
      if (scaleRows && !M[r][c].isOne()) {
        const k = ONE.div(M[r][c]);
        M[r] = M[r].map((x) => x.mul(k));
        ops.push(opScale(r, k));
      }
      for (let i = reduce ? 0 : r + 1; i < rows; i++) {
        if (i === r || M[i][c].isZero()) continue;
        const k = M[i][c].div(M[r][c]);
        M[i] = M[i].map((x, j) => x.sub(k.mul(M[r][j])));
        ops.push(opElim(i, r, k));
      }
      if (rec && ops.length) rec.push({ ops, m: clone(M), aug });
      pivots.push([r, c]);
      r++;
    }
    return { M, pivots, swaps };
  }

  /* ───────── Métodos disponibles ───────── */
  const METHODS = {
    det: [
      { id: 'gauss', label: 'Eliminación de Gauss', desc: 'Se triangula y se multiplica la diagonal' },
      { id: 'cofactores', label: 'Cofactores (Laplace)', desc: 'Se desarrolla por la fila o columna con más ceros' },
      { id: 'sarrus', label: 'Regla de Sarrus', desc: 'Productos de diagonales. Solo 2×2 y 3×3', ok: (d) => d[0] === d[1] && d[0] <= 3 },
      { id: 'montante', label: 'Montante (Bareiss)', desc: 'Sin fracciones hasta el final' },
    ],
    inv: [
      { id: 'gaussjordan', label: 'Gauss-Jordan', desc: '[A | I] se reduce hasta [I | A⁻¹]' },
      { id: 'adjunta', label: 'Matriz adjunta', desc: 'A⁻¹ = adj(A) / det(A)' },
    ],
    solve: [
      { id: 'gaussjordan', label: 'Gauss-Jordan', desc: 'Forma escalonada reducida' },
      { id: 'gauss', label: 'Gauss + sustitución', desc: 'Triangular y despejar de abajo hacia arriba' },
      { id: 'cramer', label: 'Regla de Cramer', desc: 'Cocientes de determinantes. Sistemas cuadrados', ok: (d, d2) => d[0] === d[1] && (!d2 || d2[1] === 1) },
      { id: 'inversa', label: 'Matriz inversa', desc: 'X = A⁻¹·B. Sistemas cuadrados', ok: (d) => d[0] === d[1] },
    ],
  };

  /* ───────── Determinante ───────── */
  function detQuiet(A) {
    const n = A.length;
    const { M, swaps } = eliminate(A, { rec: null, reduce: false, scaleRows: false });
    let d = ONE; for (let i = 0; i < n; i++) d = d.mul(M[i][i]);
    return swaps % 2 ? d.neg() : d;
  }
  const P = (q) => qTex(q, SO.fmt, { paren: true });
  const prod = (qs) => qs.map(P).join(' \\cdot ');

  function det(A, rec, method = 'gauss', label = 'A') {
    needSquare(A, 'El determinante');
    const d = detQuiet(A);
    if (!rec) return d;
    const n = A.length, L = `\\det(${label})`;
    if (method === 'cofactores') detCofactor(A, rec, L);
    else if (method === 'sarrus') detSarrus(A, rec, L);
    else if (method === 'montante') detMontante(A, rec, L);
    else {
      const { M, swaps } = eliminate(A, { rec, reduce: false, scaleRows: false });
      const diag = M.map((r, i) => r[i]);
      rec.push({
        say: 'La matriz quedó triangular: el determinante es el producto de la diagonal' + (swaps ? `, y cambia de signo por cada intercambio de filas (${swaps}).` : '.'),
        tex: `${L} = ${swaps % 2 ? '-' : ''}${swaps ? '\\left(' : ''}${prod(diag)}${swaps ? '\\right)' : ''} = ${qTex(d)}`,
      });
    }
    void n;
    return d;
  }
  function det2Tex(M) { // a d − b c con números
    return `${P(M[0][0])} \\cdot ${P(M[1][1])} - ${P(M[0][1])} \\cdot ${P(M[1][0])}`;
  }
  function detCofactor(A, rec, L) {
    const n = A.length;
    if (n === 1) { rec.push({ tex: `${L} = ${qTex(A[0][0])}` }); return; }
    if (n === 2) {
      rec.push({ say: 'En una 2×2 el determinante es ad − bc.', m: A, tex: `${L} = ${det2Tex(A)} = ${qTex(detQuiet(A))}` });
      return;
    }
    // Fila o columna con más ceros
    let best = { col: false, k: 0, z: -1 };
    for (let i = 0; i < n; i++) { const z = A[i].filter((x) => x.isZero()).length; if (z > best.z) best = { col: false, k: i, z }; }
    for (let j = 0; j < n; j++) { const z = A.filter((r) => r[j].isZero()).length; if (z > best.z) best = { col: true, k: j, z }; }
    const where = `${best.col ? 'la columna' : 'la fila'} ${best.k + 1}`;
    rec.push({ say: `Se desarrolla por ${where}${best.z ? ` porque tiene ${best.z} cero${best.z === 1 ? '' : 's'}` : ''}. Cada término es el elemento por su cofactor.`, m: A, tex: `${L} = \\sum ${best.col ? '_i' : '_j'} (-1)^{i+j}\\, a_{ij}\\, M_{ij}` });
    const terms = [], vals = [];
    for (let t = 0; t < n; t++) {
      const i = best.col ? t : best.k, j = best.col ? best.k : t;
      const a = A[i][j]; if (a.isZero()) continue;
      const sg = (i + j) % 2 ? -1 : 1;
      const Mij = minor(A, i, j);
      const mv = detQuiet(Mij);
      terms.push({ a, sg, Mij, mv, i, j });
    }
    if (!terms.length) { rec.push({ say: `Toda ${where} es cero.`, tex: `${L} = 0` }); return; }
    const expand = terms.map((t, k) => `${t.sg < 0 ? '-' : k ? '+' : ''} ${P(t.a)}${matTex(t.Mij, { kind: 'v' })}`).join(' ');
    rec.push({ say: 'Desarrollo (se omiten los términos con 0):', tex: `${L} = ${expand}` });
    rec.push({
      say: 'Se calcula cada determinante menor:',
      texs: terms.map((t) => `${matTex(t.Mij, { kind: 'v' })} = ${t.Mij.length === 2 ? det2Tex(t.Mij) + ' = ' : ''}${qTex(t.mv)}`),
    });
    const total = terms.reduce((s, t) => s.add(t.a.mul(t.mv).mul(Q.int(t.sg))), ZERO);
    rec.push({ say: 'Se suman los términos:', tex: `${L} = ${terms.map((t, k) => `${t.sg < 0 ? '-' : k ? '+' : ''} ${P(t.a)} \\cdot ${P(t.mv)}`).join(' ')} = ${qTex(total)}` });
  }
  function detSarrus(A, rec, L) {
    const n = A.length;
    if (n > 3) throw new MathError('La regla de Sarrus solo sirve para matrices 2×2 y 3×3. Elige otro método.');
    if (n === 1) { rec.push({ tex: `${L} = ${qTex(A[0][0])}` }); return; }
    if (n === 2) { rec.push({ say: 'Diagonal principal menos diagonal secundaria.', m: A, tex: `${L} = ${det2Tex(A)} = ${qTex(detQuiet(A))}` }); return; }
    const ext = A.map((r) => r.concat(r.slice(0, 2)));
    rec.push({ say: 'Se repiten las dos primeras columnas a la derecha.', m: ext, aug: 2 });
    const d1 = [0, 1, 2].map((s) => [0, 1, 2].map((i) => A[i][(s + i) % 3]));
    const d2 = [0, 1, 2].map((s) => [0, 1, 2].map((i) => A[i][(s + 2 - i + 3) % 3]));
    const sum = (ds) => ds.reduce((acc, f) => acc.add(f.reduce((p, x) => p.mul(x), ONE)), ZERO);
    const D1 = sum(d1), D2 = sum(d2);
    rec.push({ say: 'Diagonales hacia la derecha (se suman):', tex: `D_1 = ${d1.map(prod).join(' + ')} = ${qTex(D1)}` });
    rec.push({ say: 'Diagonales hacia la izquierda (se restan):', tex: `D_2 = ${d2.map(prod).join(' + ')} = ${qTex(D2)}` });
    rec.push({ tex: `${L} = D_1 - D_2 = ${P(D1)} - ${P(D2)} = ${qTex(D1.sub(D2))}` });
  }
  function detMontante(A, rec, L) {
    const n = A.length;
    const M = clone(A);
    let prev = ONE, sign = 1;
    rec.push({ say: 'Matriz inicial. El pivote anterior empieza en 1.', m: clone(M) });
    for (let k = 0; k < n - 1; k++) {
      if (M[k][k].isZero()) {
        let p = -1; for (let i = k + 1; i < n; i++) if (!M[i][k].isZero()) { p = i; break; }
        if (p < 0) { rec.push({ say: `No hay pivote en la columna ${k + 1}: el determinante es 0.`, tex: `${L} = 0` }); return; }
        [M[p], M[k]] = [M[k], M[p]]; sign = -sign;
        rec.push({ ops: [opSwap(k, p)], m: clone(M), say: 'Pivote cero: se intercambian filas (el signo cambia).' });
      }
      const pv = M[k][k];
      for (let i = k + 1; i < n; i++) {
        for (let j = k + 1; j < n; j++) M[i][j] = M[i][j].mul(pv).sub(M[i][k].mul(M[k][j])).div(prev);
        M[i][k] = ZERO;
      }
      rec.push({
        say: `Pivote ${qPlain(pv, SO.fmt)}, pivote anterior ${qPlain(prev, SO.fmt)}. Cada elemento debajo y a la derecha cambia así:`,
        tex: `a_{ij} \\to \\frac{a_{ij}\\cdot ${P(pv)} - a_{i${k + 1}}\\, a_{${k + 1}j}}{${qTex(prev)}}`,
        m: clone(M),
      });
      prev = pv;
    }
    const last = M[n - 1][n - 1];
    rec.push({ say: 'El último elemento de la diagonal es el determinante' + (sign < 0 ? ' (con signo cambiado por el intercambio).' : '.'), tex: `${L} = ${sign < 0 ? '-' + P(last) + ' = ' + qTex(last.neg()) : qTex(last)}` });
  }

  /* ───────── Inversa ───────── */
  function cofactorMatrix(A) {
    const n = A.length;
    if (n === 1) return [[ONE]];
    return A.map((r, i) => r.map((_, j) => { const v = detQuiet(minor(A, i, j)); return (i + j) % 2 ? v.neg() : v; }));
  }
  function inverse(A, rec, method = 'gaussjordan', label = 'A') {
    needSquare(A, 'La inversa');
    const n = A.length;
    if (method === 'adjunta' && rec) {
      const d = detQuiet(A);
      rec.push({ say: 'Primero el determinante:', m: A, tex: `\\det(${label}) = ${qTex(d)}` });
      if (d.isZero()) { rec.push({ say: 'Como el determinante es 0, la matriz no tiene inversa.' }); throw new MathError('Esta matriz no tiene inversa: su determinante es 0.'); }
      const C = cofactorMatrix(A);
      rec.push({ say: 'Matriz de cofactores: cada elemento es el determinante de su menor, con signo alternado.', tex: `C_{ij} = (-1)^{i+j} M_{ij}`, m: C });
      const adj = transpose(C);
      rec.push({ say: 'La adjunta es la transpuesta de la matriz de cofactores.', tex: `\\operatorname{adj}(${label}) = C^{T}`, m: adj });
      const inv = scale(adj, ONE.div(d));
      rec.push({ say: 'Se divide la adjunta entre el determinante.', tex: `${label}^{-1} = \\frac{1}{${qTex(d)}}\\operatorname{adj}(${label}) = ${matTex(inv)}` });
      return inv;
    }
    const augM = A.map((r, i) => r.concat(identity(n)[i]));
    const { M, pivots } = eliminate(augM, { limitCols: n, rec, aug: n, first: 'Se escribe [A | I]' });
    if (pivots.length < n) {
      rec && rec.push({ say: 'A la izquierda no se llegó a la identidad: la matriz no tiene inversa (determinante 0).' });
      throw new MathError('Esta matriz no tiene inversa: su determinante es 0.');
    }
    rec && rec.push({ say: 'A la izquierda quedó la identidad; a la derecha está la inversa.' });
    return M.map((r) => r.slice(n));
  }

  function rref(A, rec) { return eliminate(A, { rec }).M; }
  function rank(A, rec) {
    const { pivots } = eliminate(A, { rec });
    rec && rec.push({ say: `Hay ${pivots.length} fila${pivots.length === 1 ? '' : 's'} con pivote: ese es el rango.`, tex: `\\operatorname{rango} = ${pivots.length}` });
    return pivots.length;
  }
  function trace(A) { needSquare(A, 'La traza'); return A.reduce((s, r, i) => s.add(r[i]), ZERO); }

  function power(A, k) {
    needSquare(A, 'La potencia');
    if (k > 1000 || k < -1000) throw new MathError('El exponente es demasiado grande (máximo 1000).');
    let base = k < 0 ? inverse(A) : A; let e = Math.abs(k);
    let out = identity(A.length);
    while (e > 0) { if (e & 1) out = mul(out, base); e >>= 1; if (e) base = mul(base, base); }
    return out;
  }

  /* ───────── Sistemas A·X = B ───────── */
  const xTex = (j) => `x_{${j + 1}}`;
  const SUBS = '₀₁₂₃₄₅₆₇₈₉';
  const subTxt = (k) => String(k).split('').map((c) => SUBS[+c]).join('');
  function solve(A, B, rec, method = 'gaussjordan') {
    if (A.length !== B.length)
      throw new MathError(`El sistema necesita el mismo número de filas a cada lado (${A.length} y ${B.length}).`);
    const n = A[0].length, m = B[0].length;
    if (rec && method === 'cramer') return solveCramer(A, B, rec);
    if (rec && method === 'inversa') return solveInverse(A, B, rec);
    if (rec && method === 'gauss') {
      const out = solveGauss(A, B, rec);
      if (out) return out;
    }
    const aug = A.map((r, i) => r.concat(B[i]));
    const { M, pivots } = eliminate(aug, { limitCols: n, rec, aug: m, first: 'Matriz aumentada [A | B]' });
    for (let i = pivots.length; i < M.length; i++)
      if (M[i].slice(n).some((x) => !x.isZero())) {
        rec && rec.push({ say: `La fila ${i + 1} dice 0 = algo distinto de 0: el sistema no tiene solución.` });
        throw new MathError('El sistema no tiene solución (es incompatible).');
      }
    if (pivots.length === n) {
      rec && rec.push({ say: 'Cada incógnita tiene pivote: la solución es única.' });
      return { type: 'matrix', m: M.slice(0, n).map((r) => r.slice(n)) };
    }
    const pivCols = new Set(pivots.map((p) => p[1]));
    const free = []; for (let j = 0; j < n; j++) if (!pivCols.has(j)) free.push(j);
    const tIdx = (j) => free.indexOf(j) + 1;
    const lines = [`Infinitas soluciones (${free.length} variable${free.length === 1 ? '' : 's'} libre${free.length === 1 ? '' : 's'}):`];
    const texs = [];
    if (m === 1) {
      const xs = Array(n), xt = Array(n);
      pivots.forEach(([r, c]) => {
        let s = M[r][n].isZero() ? '' : qPlain(M[r][n], SO.fmt).replace('-', '−');
        let t = M[r][n].isZero() ? '' : qTex(M[r][n]);
        free.forEach((j) => {
          const k = M[r][j].neg(); if (k.isZero()) return;
          const ka = k.abs(), neg = k.sign() < 0;
          const term = (ka.isOne() ? '' : qPlain(ka, SO.fmt) + '·') + 't' + subTxt(tIdx(j));
          const termT = coefTex(ka) + `t_{${tIdx(j)}}`;
          s += s ? ` ${neg ? '−' : '+'} ${term}` : (neg ? '−' : '') + term;
          t += t ? ` ${neg ? '-' : '+'} ${termT}` : (neg ? '-' : '') + termT;
        });
        xs[c] = s || '0'; xt[c] = t || '0';
      });
      free.forEach((j) => { xs[j] = 't' + subTxt(tIdx(j)); xt[j] = `t_{${tIdx(j)}}`; });
      xs.forEach((s, j) => { lines.push(`x${subTxt(j + 1)} = ${s}`); texs.push(`${xTex(j)} = ${xt[j]}`); });
    }
    rec && rec.push({ say: 'Hay columnas sin pivote: esas incógnitas son libres (se llaman t).' });
    return { type: 'text', lines, texs, head: lines[0] };
  }
  function solveGauss(A, B, rec) {
    const n = A[0].length, m = B[0].length;
    const aug = A.map((r, i) => r.concat(B[i]));
    const { M, pivots } = eliminate(aug, { limitCols: n, rec: null, reduce: false, scaleRows: false });
    const unique = pivots.length === n && m === 1 && !M.slice(n).some((r) => r.slice(n).some((x) => !x.isZero()));
    if (!unique) { rec.push({ say: 'Este sistema no tiene solución única (o tiene varias columnas): se continúa con Gauss-Jordan.' }); return null; }
    eliminate(aug, { rec, reduce: false, scaleRows: false, limitCols: n, aug: m, first: 'Matriz aumentada [A | b]. Se hacen ceros debajo de cada pivote.' });
    rec.push({ say: 'Queda un sistema triangular:', texs: M.slice(0, n).map((r) => {
      const lhs = r.slice(0, n).map((a, j) => ({ a, j })).filter((t) => !t.a.isZero())
        .map((t, k) => `${t.a.sign() < 0 ? '-' : k ? '+' : ''} ${coefTex(t.a.abs())}${xTex(t.j)}`).join(' ');
      return `${lhs} = ${qTex(r[n])}`;
    }) });
    const x = Array(n);
    const texs = [];
    for (let i = n - 1; i >= 0; i--) {
      let s = M[i][n]; const parts = [];
      for (let j = i + 1; j < n; j++) if (!M[i][j].isZero()) { s = s.sub(M[i][j].mul(x[j])); parts.push(`${P(M[i][j])}\\cdot${P(x[j])}`); }
      x[i] = s.div(M[i][i]);
      const num = parts.length ? `${qTex(M[i][n])} - ${parts.join(' - ')}` : qTex(M[i][n]);
      texs.push(M[i][i].isOne() && !parts.length ? `${xTex(i)} = ${qTex(x[i])}` : `${xTex(i)} = \\frac{${num}}{${qTex(M[i][i])}} = ${qTex(x[i])}`);
    }
    rec.push({ say: 'Sustitución hacia atrás, de la última ecuación a la primera:', texs });
    return { type: 'matrix', m: x.map((q) => [q]) };
  }
  function solveCramer(A, B, rec) {
    const n = A.length;
    if (n !== A[0].length || B[0].length !== 1) throw new MathError('Cramer solo sirve para sistemas cuadrados con una sola columna de resultados. Elige otro método.');
    const d = detQuiet(A);
    rec.push({ say: 'Determinante de la matriz del sistema:', tex: `\\det(A) = ${matTex(A, { kind: 'v' })} = ${qTex(d)}` });
    if (d.isZero()) { rec.push({ say: 'Como det(A) = 0, Cramer no sirve: el sistema no tiene solución única.' }); throw new MathError('det(A) = 0: el sistema no tiene solución única, así que Cramer no aplica.'); }
    const x = [], texs = [];
    for (let j = 0; j < n; j++) {
      const Aj = A.map((r, i) => r.map((v, c) => (c === j ? B[i][0] : v)));
      const dj = detQuiet(Aj);
      x.push(dj.div(d));
      rec.push({ say: `Se cambia la columna ${j + 1} por los resultados:`, tex: `\\det(A_{${j + 1}}) = ${matTex(Aj, { kind: 'v' })} = ${qTex(dj)}` });
      texs.push(`${xTex(j)} = \\frac{\\det(A_{${j + 1}})}{\\det(A)} = \\frac{${qTex(dj)}}{${qTex(d)}} = ${qTex(x[j])}`);
    }
    rec.push({ say: 'Cada incógnita es un cociente de determinantes:', texs });
    return { type: 'matrix', m: x.map((q) => [q]) };
  }
  function solveInverse(A, B, rec) {
    if (A.length !== A[0].length) throw new MathError('Con la inversa solo se resuelven sistemas cuadrados. Elige otro método.');
    const inv = inverse(A);
    rec.push({ say: 'Se calcula la inversa de A (con Gauss-Jordan):', tex: `A^{-1} = ${matTex(inv)}` });
    const X = mul(inv, B);
    rec.push({ say: 'Se multiplica por la derecha:', tex: `X = A^{-1}B = ${matTex(inv)}${matTex(B)} = ${matTex(X)}` });
    return { type: 'matrix', m: X };
  }

  /* ───────── Valores propios ───────── */
  function charPoly(A) {
    needSquare(A, 'Los valores propios');
    const n = A.length;
    const c = Array(n + 1).fill(ZERO); c[n] = ONE;
    let Mk = zeros(n, n);
    for (let k = 1; k <= n; k++) {
      const AM = mul(A, Mk);
      Mk = AM.map((r, i) => r.map((x, j) => (i === j ? x.add(c[n - k + 1]) : x)));
      c[n - k] = trace(mul(A, Mk)).neg().div(Q.int(k));
    }
    return c;
  }
  function polyTex(c) {
    let s = '';
    for (let i = c.length - 1; i >= 0; i--) {
      const q = c[i]; if (q.isZero()) continue;
      const neg = q.sign() < 0, a = q.abs();
      const coef = i > 0 && a.isOne() ? '' : (a.isInt() ? qTex(a) : (i ? `\\left(${qTex(a)}\\right)` : qTex(a)));
      const v = i === 0 ? '' : i === 1 ? '\\lambda' : `\\lambda^{${i}}`;
      s += s ? ` ${neg ? '-' : '+'} ${coef}${v}` : (neg ? '-' : '') + coef + v;
    }
    return s || '0';
  }
  function rationalGuess(x) {
    for (let d = 1; d <= 12; d++) { const n = Math.round(x * d); if (Math.abs(n / d - x) < 1e-7 * Math.max(1, Math.abs(x))) return new Q(BigInt(n), BigInt(d)); }
    return null;
  }
  function polyEvalQ(c, q) { let s = ZERO; for (let i = c.length - 1; i >= 0; i--) s = s.mul(q).add(c[i]); return s; }
  function eigen(A, rec) {
    const n = A.length;
    if (n > 10) throw new MathError('Los valores propios se calculan hasta 10×10.');
    const c = charPoly(A);
    const cf = c.map((q) => q.toNumber());
    const cm = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
    const cs = (a, b) => [a[0] - b[0], a[1] - b[1]];
    const cdv = (a, b) => { const d = b[0] * b[0] + b[1] * b[1] || 1e-300; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
    const pe = (z) => { let s = [0, 0]; for (let i = n; i >= 0; i--) { s = cm(s, z); s[0] += cf[i]; } return s; };
    const R = 1 + Math.max(...cf.slice(0, n).map(Math.abs));
    let z = Array.from({ length: n }, (_, k) => [R * 0.9 * Math.cos(2 * Math.PI * k / n + 0.4), R * 0.9 * Math.sin(2 * Math.PI * k / n + 0.4)]);
    for (let it = 0; it < 2000; it++) {
      let delta = 0;
      z = z.map((zi, i) => {
        let den = [1, 0];
        z.forEach((zj, j) => { if (j !== i) den = cm(den, cs(zi, zj)); });
        const step = cdv(pe(zi), den);
        delta = Math.max(delta, Math.hypot(step[0], step[1]));
        return cs(zi, step);
      });
      if (delta < 1e-14) break;
    }
    const out = z.map(([re, im]) => {
      if (Math.abs(im) < 1e-7 * Math.max(1, Math.abs(re))) {
        const g = rationalGuess(re);
        if (g && polyEvalQ(c, g).isZero()) return { exact: g, re: g.toNumber(), im: 0 };
        return { re, im: 0 };
      }
      return { re, im };
    });
    out.sort((a, b) => b.re - a.re || b.im - a.im);
    if (rec) {
      rec.push({ say: 'Los valores propios son las raíces del polinomio característico:', tex: `p(\\lambda) = \\det(\\lambda I - A) = ${polyTex(c)}` });
      rec.push({ say: 'Raíces' + (out.some((v) => !v.exact) ? ' (aproximadas cuando no son exactas):' : ':'), texs: out.map((v, i) => `\\lambda_{${i + 1}} = ${eigTex(v, SO.fmt)}`) });
    }
    return out;
  }
  function eigText(v, mode) {
    if (v.exact) return qPlain(v.exact, mode).replace('-', '−');
    if (!v.im) return fmtNumber(v.re);
    const re = Math.abs(v.re) < 1e-10 ? '' : fmtNumber(v.re);
    const im = fmtNumber(Math.abs(v.im));
    return `${re}${re ? (v.im < 0 ? ' − ' : ' + ') : (v.im < 0 ? '−' : '')}${im === '1' ? '' : im}i`;
  }
  function eigTex(v, mode) {
    if (v.exact) return qTex(v.exact, mode);
    return numTex(eigText(v, mode)).replace(/−/g, '-').replace(/i$/, '\\,i');
  }

  /* ───────── Expresiones ───────── */
  const FUNCS = {
    det: 'det', determinante: 'det',
    inv: 'inv', inversa: 'inv',
    t: 'transpose', tr: 'transpose', trans: 'transpose', transpose: 'transpose', transpuesta: 'transpose', traspuesta: 'transpose',
    rank: 'rank', rango: 'rank',
    trace: 'trace', traza: 'trace',
    rref: 'rref', gauss: 'rref', escalonada: 'rref',
    solve: 'solve', resolver: 'solve',
    eig: 'eig', eigen: 'eig', propios: 'eig',
    i: 'identity', id: 'identity', identidad: 'identity',
    pow: 'pow', potencia: 'pow',
    plot: 'plot', graficar: 'plot', grafica: 'plot', gráfica: 'plot', graf: 'plot',
  };
  const STEP_FUNCS = new Set(['det', 'inv', 'rref', 'rank', 'solve', 'eig']);

  function tokenize(src) {
    const s = src.replace(/[×·∙⋅]/g, '*').replace(/[−–]/g, '-').replace(/÷/g, '/').replace(/ᵀ/g, "'").replace(/[’′]/g, "'").replace(/⁻¹/g, '^-1').replace(/²/g, '^2').replace(/³/g, '^3');
    const out = []; let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (/\s/.test(ch)) { i++; continue; }
      const num = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i));
      if (num) { out.push({ t: 'num', v: parseDecimal(num[1]), s: num[1], i }); i += num[1].length; continue; }
      const id = /^[A-Za-zÁÉÍÓÚáéíóúÑñ_][A-Za-zÁÉÍÓÚáéíóúÑñ_0-9]*/.exec(s.slice(i));
      if (id) { out.push({ t: 'id', v: id[0], i }); i += id[0].length; continue; }
      if ('+-*/^(),;[]\'\\'.includes(ch)) { out.push({ t: ch, i }); i++; continue; }
      throw new MathError(`No entiendo el símbolo «${ch}».`);
    }
    out.push({ t: 'end', i: s.length });
    return out;
  }

  function parse(src) {
    const toks = tokenize(src); let p = 0;
    const peek = () => toks[p], next = () => toks[p++];
    const expect = (t, msg) => { if (peek().t !== t) throw new MathError(msg); return next(); };
    const startsPrimary = (t) => t.t === 'num' || t.t === 'id' || t.t === '(' || t.t === '[';
    function expr() {
      let a = term();
      while (peek().t === '+' || peek().t === '-') { const op = next().t; a = { k: 'bin', op, a, b: term() }; }
      return a;
    }
    function term() {
      let a = unary();
      for (;;) {
        const t = peek();
        if (t.t === '*' || t.t === '/' || t.t === '\\') { next(); a = { k: 'bin', op: t.t, a, b: unary() }; }
        else if (startsPrimary(t)) a = { k: 'bin', op: '*', a, b: unary(), implicit: true };
        else return a;
      }
    }
    function unary() {
      if (peek().t === '-') { next(); return { k: 'neg', a: unary() }; }
      if (peek().t === '+') { next(); return unary(); }
      return pow();
    }
    function pow() {
      const a = postfix();
      if (peek().t === '^') {
        next();
        const t = peek();
        if (t.t === 'id' && /^t$/i.test(t.v) && toks[p + 1].t !== '(') { next(); return { k: 'call', f: 'transpose', args: [a], post: true }; }
        return { k: 'pow', a, b: unary() };
      }
      return a;
    }
    function postfix() {
      let a = primary();
      while (peek().t === "'") { next(); a = { k: 'call', f: 'transpose', args: [a], post: true }; }
      return a;
    }
    function primary() {
      const t = next();
      if (t.t === 'num') return { k: 'num', v: t.v };
      if (t.t === '(') { const e = expr(); expect(')', 'Falta cerrar un paréntesis.'); return { k: 'paren', a: e }; }
      if (t.t === '[') {
        const rows = [[]];
        if (peek().t !== ']') for (;;) {
          rows[rows.length - 1].push(expr());
          const s = peek().t;
          if (s === ',') { next(); continue; }
          if (s === ';') { next(); rows.push([]); continue; }
          if (s === ']') break;
          throw new MathError('En [ ], separa números con coma y filas con punto y coma: [1, 2; 3, 4].');
        }
        next();
        if (rows.some((r) => r.length !== rows[0].length) || !rows[0].length) throw new MathError('Todas las filas de [ ] deben tener la misma cantidad de números.');
        return { k: 'lit', rows };
      }
      if (t.t === 'id') {
        if (peek().t === '(') {
          next();
          const args = [];
          if (peek().t !== ')') for (;;) { args.push(expr()); if (peek().t === ',' || peek().t === ';') { next(); continue; } break; }
          expect(')', 'Falta cerrar un paréntesis.');
          const f = FUNCS[t.v.toLowerCase()];
          if (!f) return { k: 'callvar', name: t.v, args };
          return { k: 'call', f, args, name: t.v };
        }
        return { k: 'var', name: t.v };
      }
      if (t.t === 'end') throw new MathError('La operación está incompleta.');
      throw new MathError(`Sobra «${t.t}» en la operación.`);
    }
    if (peek().t === 'end') throw new MathError('Escribe una operación, por ejemplo A*B o det(A).');
    const e = expr();
    if (peek().t !== 'end') throw new MathError(`Sobra «${peek().t === 'id' ? peek().v : peek().t}» en la operación.`);
    return e;
  }
  const unparen = (a) => { while (a && a.k === 'paren') a = a.a; return a; };

  function varsOf(ast, out = new Set()) {
    if (!ast) return out;
    if (ast.k === 'var' || ast.k === 'callvar') out.add(ast.name);
    for (const key of ['a', 'b']) if (ast[key]) varsOf(ast[key], out);
    if (ast.args) ast.args.forEach((x) => varsOf(x, out));
    if (ast.rows) ast.rows.forEach((r) => r.forEach((x) => varsOf(x, out)));
    return out;
  }

  /* Expresión → LaTeX (para mostrar el lado izquierdo del resultado) */
  function nameTex(name) {
    const m = /^([^\d_]+)_?(\d*)$/.exec(name);
    if (!m) return `\\mathrm{${name}}`;
    const base = m[1].length > 1 ? `\\mathrm{${m[1]}}` : m[1];
    return m[2] ? `${base}_{${m[2]}}` : base;
  }
  const opName = { rank: '\\operatorname{rango}', trace: '\\operatorname{tr}', rref: '\\operatorname{rref}', eig: '\\operatorname{eig}', solve: '\\operatorname{resolver}', plot: '\\operatorname{gráfica}' };
  function exprTex(ast) {
    const wrap = (s) => `\\left(${s}\\right)`;
    function t(node) {
      switch (node.k) {
        case 'num': return { s: qTex(node.v), p: 5 };
        case 'var': return { s: nameTex(node.name), p: 5 };
        case 'paren': return t(node.a);
        case 'lit': return { s: matTex(node.rows.map((r) => r.map((x) => t(x).s))), p: 5 };
        case 'callvar': return { s: `${nameTex(node.name)} \\cdot ${wrap(node.args.map((x) => t(x).s).join(', '))}`, p: 2 };
        case 'neg': { const a = t(node.a); return { s: '-' + (a.p <= 2 ? wrap(a.s) : a.s), p: 3 }; }
        case 'pow': { const a = t(node.a), b = t(node.b); return { s: `${a.p < 5 ? wrap(a.s) : a.s}^{${b.s}}`, p: 4 }; }
        case 'bin': {
          const a = t(node.a), b = t(node.b);
          if (node.op === '+' || node.op === '-') return { s: `${a.s} ${node.op} ${node.op === '-' && b.p <= 1 ? wrap(b.s) : (b.p === 3 ? wrap(b.s) : b.s)}`, p: 1 };
          if (node.op === '/') return { s: `\\frac{${a.s}}{${b.s}}`, p: 5 };
          const A = a.p <= 1 ? wrap(a.s) : a.s, B = b.p <= 1 || b.p === 3 ? wrap(b.s) : b.s;
          if (node.op === '\\') return { s: `${a.p < 5 ? wrap(a.s) : a.s}^{-1}${B}`, p: 2 };
          const implicitOk = unparen(node.a).k === 'num' && !/^[\d-]/.test(B);
          return { s: implicitOk ? `${A}${B}` : `${A} \\cdot ${B}`, p: 2 };
        }
        case 'call': {
          const args = node.args.map((x) => t(x));
          const one = args[0] ? (args[0].p < 5 ? wrap(args[0].s) : args[0].s) : '';
          switch (node.f) {
            case 'det': return { s: `\\det${wrap(args[0]?.s || '')}`, p: 5 };
            case 'inv': return { s: `${one}^{-1}`, p: 4 };
            case 'transpose': return { s: `${one}^{T}`, p: 4 };
            case 'identity': return { s: `I_{${args[0]?.s || ''}}`, p: 5 };
            case 'pow': return { s: `${one}^{${args[1]?.s || ''}}`, p: 4 };
            default: return { s: `${opName[node.f] || '\\operatorname{' + node.f + '}'}${wrap(args.map((x) => x.s).join(',\\ '))}`, p: 5 };
          }
        }
      }
      return { s: '', p: 5 };
    }
    return t(ast).s;
  }

  // Valores: {type:'scalar', q} | {type:'matrix', m} | {type:'text', lines, texs} | {type:'eig', vals} | {type:'plot', m, b}
  const S = (q) => ({ type: 'scalar', q });
  const Mx = (m) => ({ type: 'matrix', m });
  const asMatrix = (v, what) => {
    if (v.type === 'matrix') return v.m;
    if (v.type === 'scalar') return [[v.q]];
    throw new MathError(`${what} necesita una matriz.`);
  };
  const asScalar = (v, what) => {
    if (v.type === 'scalar') return v.q;
    if (v.type === 'matrix' && v.m.length === 1 && v.m[0].length === 1) return v.m[0][0];
    throw new MathError(`${what} necesita un número.`);
  };
  const asInt = (v, what) => {
    const q = asScalar(v, what);
    if (!q.isInt()) throw new MathError(`${what} debe ser un número entero.`);
    return Number(q.n);
  };

  /* Evalúa. rec: arreglo de pasos (o null). opts: {method, fmt, br, onArgs} */
  function evaluate(ast0, lookup, rec, opts = {}) {
    const prevSO = SO;
    SO = { fmt: opts.fmt || 'frac', br: opts.br || 'b' };
    const root = unparen(ast0);
    try { return ev(ast0); } finally { SO = prevSO; }
    function ev(node) {
      switch (node.k) {
        case 'num': return S(node.v);
        case 'var': return lookup(node.name);
        case 'paren': return ev(node.a);
        case 'callvar': {
          const v = lookup(node.name);
          if (node.args.length !== 1) throw new MathError(`«${node.name}» no es una función.`);
          return binop('*', v, ev(node.args[0]));
        }
        case 'lit': return Mx(node.rows.map((r) => r.map((x) => asScalar(ev(x), 'Cada elemento de [ ]'))));
        case 'neg': { const v = ev(node.a); return v.type === 'scalar' ? S(v.q.neg()) : Mx(scale(asMatrix(v, 'El signo menos'), ONE.neg())); }
        case 'bin': return binop(node.op, ev(node.a), ev(node.b), node === root);
        case 'pow': {
          const a = ev(node.a), k = asInt(ev(node.b), 'El exponente');
          if (a.type === 'scalar') {
            if (k < 0 && a.q.isZero()) throw new MathError('No se puede dividir entre cero.');
            if (Math.abs(k) > 2000) throw new MathError('El exponente es demasiado grande.');
            let r = ONE; for (let i = 0; i < Math.abs(k); i++) r = r.mul(a.q);
            return S(k < 0 ? ONE.div(r) : r);
          }
          if (k === -1) {
            const isRoot = node === root;
            if (isRoot && opts.onArgs) opts.onArgs('inv', [dimsOf(a)]);
            return Mx(inverse(a.m, isRoot ? rec : null, opts.method, exprTex(node.a)));
          }
          return Mx(power(asMatrix(a, 'La potencia'), k));
        }
        case 'call': return call(node, node === root);
      }
      throw new MathError('Operación desconocida.');
    }
    function dimsOf(v) { return v.type === 'matrix' ? [v.m.length, v.m[0].length] : [1, 1]; }
    function call(node, isRoot) {
      const r = isRoot ? rec : null;
      const { f, args } = node;
      const n1 = (count, label) => { if (args.length !== count) throw new MathError(`${label} recibe ${count === 1 ? 'una matriz' : count + ' valores'}, por ejemplo ${node.name ?? f}(${count === 1 ? 'A' : 'A, B'}).`); };
      const vals = () => args.map((a) => ev(a));
      const M = (v, what) => asMatrix(v, what);
      const lbl = (i) => exprTex(args[i]);
      switch (f) {
        case 'det': { n1(1, 'det'); const [v] = vals(); isRoot && opts.onArgs && opts.onArgs('det', [dimsOf(v)]); return S(det(M(v, 'El determinante'), r, opts.method, lbl(0))); }
        case 'inv': { n1(1, 'inv'); const [v] = vals(); isRoot && opts.onArgs && opts.onArgs('inv', [dimsOf(v)]); return Mx(inverse(M(v, 'La inversa'), r, opts.method, lbl(0))); }
        case 'transpose': { n1(1, 'La transpuesta'); const v = ev(args[0]); return v.type === 'scalar' ? v : Mx(transpose(asMatrix(v, 'La transpuesta'))); }
        case 'rank': n1(1, 'rank'); return S(Q.int(rank(M(ev(args[0]), 'El rango'), r)));
        case 'trace': n1(1, 'trace'); return S(trace(M(ev(args[0]), 'La traza')));
        case 'rref': n1(1, 'rref'); return Mx(rref(M(ev(args[0]), 'La forma escalonada'), r));
        case 'solve': {
          n1(2, 'solve'); const [a, b] = vals();
          isRoot && opts.onArgs && opts.onArgs('solve', [dimsOf(a), dimsOf(b)]);
          const out = solve(M(a, 'Resolver'), M(b, 'Resolver'), r, opts.method);
          return out.type === 'matrix' ? Mx(out.m) : out;
        }
        case 'eig': n1(1, 'eig'); return { type: 'eig', vals: eigen(M(ev(args[0]), 'Los valores propios'), r) };
        case 'identity': {
          n1(1, 'I'); const k = asInt(ev(args[0]), 'El tamaño de la identidad');
          if (k < 1 || k > 20) throw new MathError('La identidad va de 1×1 a 20×20.');
          return Mx(identity(k));
        }
        case 'pow': n1(2, 'pow'); return ev({ k: 'pow', a: args[0], b: args[1] });
        case 'plot': {
          if (!isRoot) throw new MathError('Una gráfica no se puede usar dentro de otra operación.');
          if (args.length < 1 || args.length > 2) throw new MathError('Escribe graficar(A) o graficar(A, b).');
          const [a, b] = vals();
          const m = M(a, 'La gráfica');
          if (b) {
            const bm = M(b, 'La gráfica');
            if (bm.length !== m.length || bm[0].length !== 1) throw new MathError('En graficar(A, b), b debe ser una columna con tantas filas como A.');
            return { type: 'plot', m: m.map((row, i) => row.concat(bm[i])), sys: true };
          }
          return { type: 'plot', m };
        }
      }
      throw new MathError('Función desconocida.');
    }
    function binop(op, a, b, isRoot) {
      if (['text', 'eig', 'plot'].includes(a.type) || ['text', 'eig', 'plot'].includes(b.type))
        throw new MathError('Ese resultado no se puede usar en otra operación.');
      const sa = a.type === 'scalar', sb = b.type === 'scalar';
      switch (op) {
        case '+': case '-':
          if (sa && sb) return S(op === '+' ? a.q.add(b.q) : a.q.sub(b.q));
          if (sa || sb) throw new MathError(`No se puede ${op === '+' ? 'sumar' : 'restar'} un número y una matriz. ¿Quisiste multiplicar?`);
          return Mx(add(a.m, b.m, op === '-'));
        case '*':
          if (sa && sb) return S(a.q.mul(b.q));
          if (sa) return Mx(scale(b.m, a.q));
          if (sb) return Mx(scale(a.m, b.q));
          return Mx(mul(a.m, b.m));
        case '/':
          if (sb) return sa ? S(a.q.div(b.q)) : Mx(scale(a.m, ONE.div(b.q)));
          return binop('*', a, Mx(inverse(b.m)));
        case '\\': {
          isRoot && opts.onArgs && opts.onArgs('solve', [[asMatrix(a).length, asMatrix(a)[0].length], [asMatrix(b).length, asMatrix(b)[0].length]]);
          const out = solve(asMatrix(a), asMatrix(b), isRoot ? rec : null, opts.method);
          return out.type === 'matrix' ? Mx(out.m) : out;
        }
      }
      throw new MathError('Operación desconocida.');
    }
  }

  // Qué función de pasos tiene la operación principal (para el selector de método)
  function topFunc(ast) {
    const a = unparen(ast);
    if (!a) return null;
    if (a.k === 'call') return a.f;
    if (a.k === 'pow' && unparen(a.b).k === 'neg' && unparen(unparen(a.b).a).k === 'num' && unparen(unparen(a.b).a).v.isOne()) return 'inv';
    if (a.k === 'bin' && a.op === '\\') return 'solve';
    return null;
  }

  function parseCell(str) {
    const s = String(str).trim().replace(/[−–]/g, '-').replace(',', '.');
    if (s === '' || s === '-' || s === '+') return ZERO;
    const simple = /^[+-]?[\d.]+(?:e[+-]?\d+)?$/i.test(s) ? parseDecimal(s) : null;
    if (simple) return simple;
    const fr = /^([+-]?[\d.]+)\/([+-]?[\d.]+)$/.exec(s);
    if (fr) { const a = parseDecimal(fr[1]), b = parseDecimal(fr[2]); if (a && b && !b.isZero()) return a.div(b); return null; }
    try {
      const ast = parse(s);
      if (varsOf(ast).size) return null;
      const v = evaluate(ast, () => { throw new MathError(''); }, null);
      return v.type === 'scalar' ? v.q : null;
    } catch (e) { return null; }
  }

  root.MM = {
    Q, ZERO, ONE, MathError, parseDecimal, parseCell, parse, varsOf, evaluate, exprTex, topFunc, FUNCS, STEP_FUNCS, METHODS,
    identity, zeros, transpose, mul, det, inverse, rref, rank, trace, power, solve, eigen, charPoly, polyTex,
    fmtQ, qPlain, qTex, qLatex, matTex, fmtNumber, eigText, eigTex, dimStr,
  };
})(typeof window !== 'undefined' ? window : globalThis);
