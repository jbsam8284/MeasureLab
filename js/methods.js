/* JB Measure uncertainty methods.
   Pure maths, no page code, so it can be tested on its own with Node.
   Follows the GUM (JCGM 100:2008) for the uncertainty budget, GUM Supplement 1 (JCGM 101:2008)
   for Monte Carlo propagation, and JCGM 106:2012 / ILAC G8 for conformity with a specification. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root.MLExpr || (typeof require === 'function' ? require('./expr.js') : null));
  else root.MLMethods = factory(root.MLExpr);
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';

  // ---------- statistics of repeated readings ----------
  function stats(xs) {
    var n = xs.length, mean = 0, i;
    for (i = 0; i < n; i++) mean += xs[i];
    mean = n ? mean / n : NaN;
    var ss = 0, min = Infinity, max = -Infinity;
    for (i = 0; i < n; i++) { ss += (xs[i] - mean) * (xs[i] - mean); if (xs[i] < min) min = xs[i]; if (xs[i] > max) max = xs[i]; }
    var sd = n > 1 ? Math.sqrt(ss / (n - 1)) : NaN;
    return { n: n, mean: mean, sd: sd, sem: n > 1 ? sd / Math.sqrt(n) : NaN, min: min, max: max, dof: n - 1 };
  }

  // Sample correlation of two equally long series of readings taken together.
  function correlation(xs, ys) {
    var n = xs.length;
    if (n !== ys.length || n < 3) return NaN;
    var mx = stats(xs).mean, my = stats(ys).mean, sxy = 0, sxx = 0, syy = 0;
    for (var i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) * (xs[i] - mx); syy += (ys[i] - my) * (ys[i] - my); }
    return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : NaN;
  }

  // ---------- special functions ----------
  function lnGamma(x) {
    var g = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
    var y = x, tmp = x + 5.5;
    tmp -= (x + 0.5) * Math.log(tmp);
    var ser = 1.000000000190015;
    for (var j = 0; j < 6; j++) ser += g[j] / ++y;
    return -tmp + Math.log(2.5066282746310005 * ser / x);
  }
  // Continued fraction for the incomplete beta function (Numerical Recipes).
  function betacf(a, b, x) {
    var qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < 1e-300) d = 1e-300;
    d = 1 / d;
    var h = d;
    for (var m = 1; m <= 300; m++) {
      var m2 = 2 * m, aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-300) d = 1e-300;
      c = 1 + aa / c; if (Math.abs(c) < 1e-300) c = 1e-300;
      d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-300) d = 1e-300;
      c = 1 + aa / c; if (Math.abs(c) < 1e-300) c = 1e-300;
      d = 1 / d;
      var del = d * c; h *= del;
      if (Math.abs(del - 1) < 3e-16) break;
    }
    return h;
  }
  // Regularised incomplete beta I_x(a, b).
  function betai(a, b, x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    var bt = Math.exp(lnGamma(a + b) - lnGamma(a) - lnGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    if (x < (a + 1) / (a + b + 2)) return bt * betacf(a, b, x) / a;
    return 1 - bt * betacf(b, a, 1 - x) / b;
  }
  // Complementary error function, accurate to about 1e-7 relative (Numerical Recipes erfcc, refined).
  function erfc(x) {
    var z = Math.abs(x), t = 1 / (1 + 0.5 * z);
    var r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 +
      t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
    return x >= 0 ? r : 2 - r;
  }
  function normCdf(z) { return 0.5 * erfc(-z / Math.SQRT2); }
  // Inverse of the standard normal distribution (Acklam), polished with one Newton step.
  function normInv(p) {
    if (p <= 0) return -Infinity;
    if (p >= 1) return Infinity;
    var a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.383577518672690e2, -3.066479806614716e1, 2.506628277459239],
      b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1],
      c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783],
      d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
    var q, r, x;
    if (p < 0.02425) { q = Math.sqrt(-2 * Math.log(p)); x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    else if (p > 1 - 0.02425) { q = Math.sqrt(-2 * Math.log(1 - p)); x = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    else { q = p - 0.5; r = q * q; x = (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1); }
    var e = normCdf(x) - p, u = e * Math.sqrt(2 * Math.PI) * Math.exp(x * x / 2);
    return x - u / (1 + x * u / 2);
  }

  // Chance that |T| <= t for Student's t with nu degrees of freedom.
  function tCoverage(t, nu) {
    if (!isFinite(nu) || nu > 1e7) return 1 - 2 * normCdf(-Math.abs(t));
    return 1 - betai(nu / 2, 0.5, nu / (nu + t * t));
  }
  // Coverage factor k: P(|T| <= k) = p. nu = Infinity gives the normal value.
  function tFactor(p, nu) {
    if (!isFinite(nu) || nu > 1e7) return normInv(0.5 + p / 2);
    var lo = 0, hi = 1;
    while (tCoverage(hi, nu) < p && hi < 1e12) hi *= 2;
    for (var i = 0; i < 200; i++) {
      var mid = (lo + hi) / 2;
      if (tCoverage(mid, nu) < p) lo = mid; else hi = mid;
      if (hi - lo < 1e-12 * hi) break;
    }
    return (lo + hi) / 2;
  }

  // ---------- Type B evaluation ----------
  var DISTS = {
    rect: { name: 'Rectangular', div: Math.sqrt(3), help: 'Equally likely anywhere within ± a. Use for resolution, a tolerance or a specification.' },
    tri: { name: 'Triangular', div: Math.sqrt(6), help: 'Values near the middle more likely than near ± a.' },
    u: { name: 'U-shaped', div: Math.SQRT2, help: 'Values near ± a more likely, as for a quantity that swings between limits.' },
    norm: { name: 'Normal (from U and k)', div: null, help: 'An expanded uncertainty U with coverage factor k, as on a calibration certificate.' },
    std: { name: 'Standard uncertainty', div: 1, help: 'A standard uncertainty you already know, such as one from earlier repeated measurements.' }
  };

  // Standard uncertainty of a Type B source. x is the input's value, for a source given as a percentage.
  function typeBu(b, x) {
    var a = Number(b.a);
    if (!isFinite(a) || a < 0) return NaN;
    if (b.pct) a = Math.abs(x) * a / 100;
    if (b.dist === 'norm') { var k = Number(b.k); return k > 0 ? a / k : NaN; }
    var d = DISTS[b.dist];
    return d ? a / d.div : NaN;
  }
  // Half-width (or U) of the source in the input's unit.
  function typeBa(b, x) { var a = Number(b.a); return b.pct ? Math.abs(x) * a / 100 : a; }

  // ---------- the input quantities ----------
  // inp: { sym, mode: 'readings'|'value', readings: [..], value, B: [...] }
  // Returns the estimate x, the Type A part and the Type B parts, each with u and degrees of freedom.
  function evalInput(inp) {
    var r = { sym: inp.sym, ok: true, error: '', comps: [] };
    if (inp.mode === 'readings') {
      var st = stats(inp.readings || []);
      r.stats = st;
      if (st.n < 1) { r.ok = false; r.error = 'No readings yet.'; r.x = NaN; }
      else {
        r.x = st.mean;
        if (st.n >= 2) r.comps.push({ type: 'A', name: 'Repeated readings', u: st.sem, dof: st.n - 1, n: st.n, sd: st.sd });
        else r.error = 'One reading gives no Type A uncertainty. Add more readings.';
      }
    } else {
      r.x = Number(inp.value);
      if (!isFinite(r.x)) { r.ok = false; r.error = 'Enter a value.'; }
    }
    (inp.B || []).forEach(function (b, i) {
      var u = typeBu(b, r.x);
      var dof = b.dof == null || b.dof === '' || !(Number(b.dof) > 0) ? Infinity : Number(b.dof);
      r.comps.push({ type: 'B', idx: i, id: b.id, name: b.name || 'Type B source', dist: b.dist, a: typeBa(b, r.x), u: u, dof: dof });
      if (!isFinite(u)) { r.ok = false; r.error = r.error || 'A Type B source has no usable size.'; }
    });
    var v = 0;
    r.comps.forEach(function (c) { if (isFinite(c.u)) v += c.u * c.u; });
    r.u = Math.sqrt(v);
    // degrees of freedom of the input on its own (Welch-Satterthwaite over its parts)
    var den = 0;
    r.comps.forEach(function (c) { if (isFinite(c.dof) && c.u > 0) den += Math.pow(c.u, 4) / c.dof; });
    r.dof = den > 0 ? Math.pow(r.u, 4) / den : Infinity;
    return r;
  }

  // Cholesky factor of a symmetric matrix; null when it is not positive semi-definite.
  function cholesky(A) {
    var n = A.length, L = [];
    for (var i = 0; i < n; i++) {
      L.push(new Array(n).fill(0));
      for (var j = 0; j <= i; j++) {
        var s = A[i][j];
        for (var k = 0; k < j; k++) s -= L[i][k] * L[j][k];
        if (i === j) {
          if (s < -1e-10 * Math.max(1, Math.abs(A[i][i]))) return null;
          L[i][j] = Math.sqrt(Math.max(0, s));
        } else L[i][j] = L[j][j] > 0 ? s / L[j][j] : 0;
      }
    }
    return L;
  }

  // ---------- the GUM uncertainty budget ----------
  // m: { formula, inputs: [...], corr: [{a, b, r}], level, kMode: 'eff'|'normal' }
  function budget(m) {
    var res = { ok: false, error: '', inputs: [], rows: [] };
    var p = E.tryParse(m.formula || '');
    if (!p.ok) { res.error = 'The formula has a problem: ' + p.error; return res; }
    res.tree = p.tree; res.vars = p.vars;
    var bySym = {};
    (m.inputs || []).forEach(function (inp) { bySym[inp.sym] = inp; });
    var missing = p.vars.filter(function (v) { return !bySym[v]; });
    if (missing.length) { res.error = 'No input for ' + missing.join(', ') + '.'; return res; }
    var ins = p.vars.map(function (v) { return evalInput(bySym[v]); });
    res.inputs = ins;
    var bad = ins.filter(function (x) { return !x.ok; });
    if (bad.length) { res.error = bad[0].sym + ': ' + bad[0].error; return res; }
    var f = E.compile(p.tree, p.vars), xs = ins.map(function (x) { return x.x; });
    var y = f(xs);
    if (!isFinite(y)) { res.error = 'The formula gives no number with these values (for example a division by zero).'; return res; }
    res.f = f; res.y = y;
    // sensitivity coefficients: symbolic, with a numerical check and fallback
    ins.forEach(function (x, i) {
      var dt = E.diff(p.tree, p.vars[i]), c = NaN;
      try { c = E.compile(dt, p.vars)(xs); } catch (e) { c = NaN; }
      var cn = E.numDiff(f, xs, i);
      x.deriv = dt; x.cSym = isFinite(c);
      x.c = isFinite(c) ? c : cn;
      x.cNum = cn;
      x.uy = Math.abs(x.c) * x.u;
    });
    // correlations between inputs
    var idx = {};
    p.vars.forEach(function (v, i) { idx[v] = i; });
    var R = ins.map(function (_, i) { return ins.map(function (_, j) { return i === j ? 1 : 0; }); });
    res.corr = [];
    (m.corr || []).forEach(function (c) {
      var i = idx[c.a], j = idx[c.b], r = Number(c.r);
      if (i == null || j == null || i === j || !isFinite(r) || r === 0) return;
      r = Math.max(-1, Math.min(1, r));
      R[i][j] = R[j][i] = r;
      res.corr.push({ i: i, j: j, r: r });
    });
    var var0 = 0, covTerm = 0;
    ins.forEach(function (x) { var0 += x.uy * x.uy; });
    res.corr.forEach(function (c) { covTerm += 2 * ins[c.i].c * ins[c.j].c * ins[c.i].u * ins[c.j].u * c.r; });
    if (res.corr.length && !cholesky(R)) { res.error = 'These correlations cannot all be true together. Make them smaller.'; return res; }
    res.R = R;
    var uc2 = var0 + covTerm;
    if (uc2 < 0) uc2 = 0;
    res.uc = Math.sqrt(uc2); res.covTerm = covTerm;
    // budget rows: every Type A and Type B part of every input
    ins.forEach(function (x, i) {
      x.comps.forEach(function (c) {
        var uy = Math.abs(x.c) * c.u;
        res.rows.push({ i: i, sym: x.sym, comp: c, c: x.c, uy: uy, share: res.uc > 0 ? uy * uy / uc2 : 0 });
      });
      x.share = res.uc > 0 ? x.uy * x.uy / uc2 : 0;
    });
    // Welch-Satterthwaite effective degrees of freedom. The formula holds only for independent inputs, so
    // inputs linked by correlations are taken together as one term: its variance includes their covariance
    // terms and its degrees of freedom are the smallest of theirs (as in GUM H.2, where the result has n - 1).
    var den = 0;
    var grp = ins.map(function (_, i) { return i; });
    function root(i) { while (grp[i] !== i) i = grp[i] = grp[grp[i]]; return i; }
    res.corr.forEach(function (c) { grp[root(c.i)] = root(c.j); });
    var groups = {};
    ins.forEach(function (x, i) { var g = root(i); (groups[g] = groups[g] || []).push(i); });
    res.dofApprox = false;
    Object.keys(groups).forEach(function (g) {
      var members = groups[g];
      if (members.length === 1) {
        res.rows.forEach(function (r) { if (r.i === members[0] && isFinite(r.comp.dof) && r.uy > 0) den += Math.pow(r.uy, 4) / r.comp.dof; });
        return;
      }
      res.dofApprox = true;
      var v = 0, nu = Infinity;
      members.forEach(function (a) {
        members.forEach(function (b) { v += ins[a].c * ins[b].c * ins[a].u * ins[b].u * R[a][b]; });
        if (isFinite(ins[a].dof) && ins[a].dof < nu) nu = ins[a].dof;
      });
      if (v > 0 && isFinite(nu)) den += v * v / nu;
    });
    res.dofEff = den > 0 ? Math.pow(res.uc, 4) / den : Infinity;
    res.level = m.level || 0.9545;
    var nuK = isFinite(res.dofEff) ? Math.max(1, Math.floor(res.dofEff + 1e-9)) : Infinity;   // GUM G.6.4: truncate
    res.k = m.kMode === 'normal' ? tFactor(res.level, Infinity) : tFactor(res.level, nuK);
    res.U = res.k * res.uc;
    res.rel = y !== 0 ? res.uc / Math.abs(y) : NaN;
    res.ok = true;
    return res;
  }

  // ---------- rounding the result ----------
  // GUM 7.2.6: the uncertainty to at most two significant digits, the value to the same decimal place.
  function roundResult(y, U, sig) {
    sig = sig || 2;
    if (!(U > 0) || !isFinite(U) || !isFinite(y)) return { ok: false };
    var e = Math.floor(Math.log10(U)), place = e - sig + 1;
    var Ur = Math.round(U / Math.pow(10, place)) * Math.pow(10, place);
    if (Ur >= Math.pow(10, e + 1)) { e++; place = e - sig + 1; Ur = Math.round(U / Math.pow(10, place)) * Math.pow(10, place); }
    var yr = Math.round(y / Math.pow(10, place)) * Math.pow(10, place);
    // Scientific notation when the numbers are very large or very small.
    var mag = Math.floor(Math.log10(Math.max(Math.abs(yr), Ur)));
    var pow10 = 0;
    if (mag >= 6 || mag <= -4) pow10 = 3 * Math.floor(mag / 3);
    if (mag <= -4 && pow10 > mag) pow10 -= 3;
    var dec = Math.max(0, pow10 - place);
    function fmt(v) { var s = (v / Math.pow(10, pow10)).toFixed(dec); return s === '-0' || /^-0\.0*$/.test(s) ? s.slice(1) : s; }
    var digits = Math.round(Ur / Math.pow(10, place));
    return { ok: true, y: fmt(yr), U: fmt(Ur), pow10: pow10, place: place, yv: yr, Uv: Ur, concise: fmt(yr) + '(' + digits + ')' };
  }

  // Significant figures for showing a number in a table.
  function sigfig(v, n) {
    if (v == null || !isFinite(v)) return '–';
    if (v === 0) return '0';
    n = n || 3;
    v = Number(v.toPrecision(n));
    var a = Math.abs(v), e = Math.floor(Math.log10(a) + 1e-12);
    if (e >= 6 || e <= -5) return (v / Math.pow(10, e)).toFixed(n - 1) + '×10' + supNum(e);
    return v.toFixed(Math.max(0, Math.min(12, n - 1 - e)));
  }
  function supNum(e) {
    return String(e).split('').map(function (ch) { return { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' }[ch]; }).join('');
  }

  // ---------- random numbers ----------
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // A random number generator with normal, gamma and Student t draws.
  function rng(seed) {
    var u = mulberry32(seed || 1), spare = null;
    function unif() { var v; do { v = u(); } while (v === 0); return v; }
    function normal() {
      if (spare !== null) { var s = spare; spare = null; return s; }
      var r = Math.sqrt(-2 * Math.log(unif())), th = 2 * Math.PI * u();
      spare = r * Math.sin(th);
      return r * Math.cos(th);
    }
    // Marsaglia and Tsang
    function gamma(shape) {
      if (shape < 1) return gamma(shape + 1) * Math.pow(unif(), 1 / shape);
      var d = shape - 1 / 3, c = 1 / Math.sqrt(9 * d);
      for (;;) {
        var x, v;
        do { x = normal(); v = 1 + c * x; } while (v <= 0);
        v = v * v * v;
        var w = unif();
        if (w < 1 - 0.0331 * x * x * x * x || Math.log(w) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
      }
    }
    function student(nu) { return normal() / Math.sqrt(2 * gamma(nu / 2) / nu); }
    return { u: u, normal: normal, gamma: gamma, student: student };
  }

  // One draw from a Type B source with standard uncertainty-free parameters: half-width a (or U and k).
  function drawB(g, dist, a, k) {
    switch (dist) {
      case 'rect': return a * (2 * g.u() - 1);
      case 'tri': return a * (g.u() + g.u() - 1);
      case 'u': return a * Math.sin(2 * Math.PI * g.u());
      case 'norm': return (a / k) * g.normal();
      case 'std': return a * g.normal();
    }
    return 0;
  }

  // ---------- Monte Carlo propagation (GUM Supplement 1) ----------
  // opts: { runs, seed, typeA: 't'|'normal', level }
  function monteCarlo(m, bud, opts) {
    var runs = opts.runs || 100000, g = rng(opts.seed || 1), ins = bud.inputs, n = ins.length;
    var bySym = {};
    (m.inputs || []).forEach(function (inp) { bySym[inp.sym] = inp; });
    // inputs that take part in a correlation are drawn together as a joint normal distribution
    var inCorr = new Array(n).fill(false);
    bud.corr.forEach(function (c) { inCorr[c.i] = inCorr[c.j] = true; });
    var group = [];
    for (var i = 0; i < n; i++) if (inCorr[i]) group.push(i);
    var Lc = null;
    if (group.length) {
      var cov = group.map(function (a) { return group.map(function (b) { return bud.R[a][b] * ins[a].u * ins[b].u; }); });
      Lc = cholesky(cov);
    }
    var plans = ins.map(function (x, i) {
      var raw = bySym[x.sym], parts = [];
      x.comps.forEach(function (c) {
        if (c.type === 'A') {
          var useT = opts.typeA !== 'normal' && c.dof >= 3;
          parts.push({ kind: useT ? 't' : 'n', s: c.u, nu: c.dof });
        } else {
          var b = raw.B[c.idx];
          parts.push({ kind: 'b', dist: b.dist, a: typeBa(b, x.x), k: Number(b.k) });
        }
      });
      return { x: x.x, parts: parts };
    });
    var gNu = 0;
    if (group.length && opts.typeA !== 'normal') {
      var mnu = Infinity;
      group.forEach(function (i) { if (isFinite(ins[i].dof) && ins[i].dof < mnu) mnu = ins[i].dof; });
      if (isFinite(mnu) && mnu >= 3) gNu = mnu;
    }
    var ys = new Float64Array(runs), vals = new Array(n), z = new Array(group.length), bad = 0;
    var tUsed = gNu > 0 || plans.some(function (pl) { return pl.parts.some(function (q) { return q.kind === 't'; }); });
    for (var r = 0; r < runs; r++) {
      for (var a = 0; a < n; a++) {
        if (inCorr[a]) continue;
        var pl = plans[a], v = pl.x;
        for (var q = 0; q < pl.parts.length; q++) {
          var pt = pl.parts[q];
          if (pt.kind === 't') v += pt.s * g.student(pt.nu);
          else if (pt.kind === 'n') v += pt.s * g.normal();
          else v += drawB(g, pt.dist, pt.a, pt.k);
        }
        vals[a] = v;
      }
      if (group.length) {
        // multivariate t when the correlated inputs come from few readings (as for single inputs), else joint normal
        var sc = gNu ? Math.sqrt(gNu / (2 * g.gamma(gNu / 2))) : 1;
        for (var s = 0; s < group.length; s++) z[s] = g.normal() * sc;
        for (var s2 = 0; s2 < group.length; s2++) {
          var acc = 0;
          for (var t = 0; t <= s2; t++) acc += Lc[s2][t] * z[t];
          vals[group[s2]] = ins[group[s2]].x + acc;
        }
      }
      var yv = bud.f(vals);
      if (!isFinite(yv)) { bad++; yv = NaN; }
      ys[r] = yv;
    }
    var good = ys;
    if (bad) good = ys.filter(function (v) { return isFinite(v); });
    var sorted = Float64Array.from(good).sort();
    var M = sorted.length, mean = 0;
    for (var k2 = 0; k2 < M; k2++) mean += sorted[k2];
    mean /= M;
    var ss = 0;
    for (var k3 = 0; k3 < M; k3++) ss += (sorted[k3] - mean) * (sorted[k3] - mean);
    var sd = Math.sqrt(ss / (M - 1));
    var p = opts.level || bud.level;
    // Numerical accuracy (GUM S1 7.9.4): repeat the estimates on 10 blocks of the trials in drawing order.
    var H = 10, bl = Math.floor(runs / H), est = { y: [], u: [], lo: [], hi: [] };
    if (bl >= 100) {
      for (var h = 0; h < H; h++) {
        var blk = [];
        for (var k4 = h * bl; k4 < (h + 1) * bl; k4++) if (isFinite(ys[k4])) blk.push(ys[k4]);
        if (blk.length < 50) continue;
        var bs = Float64Array.from(blk).sort(), bm = 0, bss = 0;
        for (var k5 = 0; k5 < bs.length; k5++) bm += bs[k5];
        bm /= bs.length;
        for (var k6 = 0; k6 < bs.length; k6++) bss += (bs[k6] - bm) * (bs[k6] - bm);
        var bi = symmetricInterval(bs, p);
        est.y.push(bm); est.u.push(Math.sqrt(bss / (bs.length - 1))); est.lo.push(bi.lo); est.hi.push(bi.hi);
      }
    }
    function sdm(a) {
      if (a.length < 2) return NaN;
      var mm = 0; a.forEach(function (v) { mm += v; }); mm /= a.length;
      var q = 0; a.forEach(function (v) { q += (v - mm) * (v - mm); });
      return Math.sqrt(q / (a.length - 1)) / Math.sqrt(a.length);   // standard deviation of the full-run estimate
    }
    var acc = { y: sdm(est.y), u: sdm(est.u), lo: sdm(est.lo), hi: sdm(est.hi) };
    return {
      acc: acc,
      runs: runs, M: M, bad: bad, sorted: sorted, mean: mean, u: sd, min: sorted[0], max: sorted[M - 1],
      sym: symmetricInterval(sorted, p), shortest: shortestInterval(sorted, p), level: p, tUsed: tUsed, joint: group.length > 0, jointT: gNu
    };
  }

  // GUM S1 7.7: probabilistically symmetric coverage interval from sorted values.
  function quantile(sorted, prob) {
    var M = sorted.length, h = prob * (M - 1), lo = Math.floor(h), hi = Math.min(M - 1, lo + 1);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (h - lo);
  }
  function symmetricInterval(sorted, p) { return { lo: quantile(sorted, (1 - p) / 2), hi: quantile(sorted, (1 + p) / 2) }; }
  // GUM S1 7.7.2: the shortest interval that holds a fraction p of the values.
  function shortestInterval(sorted, p) {
    var M = sorted.length, q = Math.round(p * M);
    if (q >= M) return { lo: sorted[0], hi: sorted[M - 1] };
    var best = Infinity, at = 0;
    for (var r = 0; r + q < M; r++) { var w = sorted[r + q] - sorted[r]; if (w < best) { best = w; at = r; } }
    return { lo: sorted[at], hi: sorted[at + q] };
  }

  // GUM S1 section 8: does the GUM result agree with Monte Carlo?
  // Numerical tolerance delta from two significant digits of u_c.
  function validate(bud, mc) {
    var u = bud.uc, ndig = 2;
    if (!(u > 0)) return { ok: false };
    var l = Math.floor(Math.log10(u)) - (ndig - 1);
    var delta = 0.5 * Math.pow(10, l);
    var lo = bud.y - bud.U, hi = bud.y + bud.U;
    var dLow = Math.abs(lo - mc.sym.lo), dHigh = Math.abs(hi - mc.sym.hi);
    // S1 7.9: the Monte Carlo ends are good enough for the check when twice their standard deviation is within delta.
    var acc = mc.acc || {}, noise = Math.max(acc.lo || 0, acc.hi || 0);
    return { ok: true, delta: delta, dLow: dLow, dHigh: dHigh, pass: dLow <= delta && dHigh <= delta, gumLo: lo, gumHi: hi,
      noise: noise, precise: isFinite(noise) && 2 * noise <= delta, worst: Math.max(dLow, dHigh) / bud.U };
  }

  // Counts for a histogram of Monte Carlo values.
  function histogram(sorted, bins, lo, hi) {
    var counts = new Array(bins).fill(0), w = (hi - lo) / bins, out = 0;
    for (var i = 0; i < sorted.length; i++) {
      var b = Math.floor((sorted[i] - lo) / w);
      if (sorted[i] === hi) b = bins - 1;
      if (b < 0 || b >= bins) { out++; continue; }
      counts[b]++;
    }
    return { counts: counts, width: w, lo: lo, hi: hi, out: out };
  }

  // ---------- conformity with a specification (JCGM 106, ILAC G8) ----------
  // Chance that the true value lies within the limits, from a normal distribution of y and u.
  function conformNormal(y, u, lo, hi) {
    var a = lo == null ? 0 : normCdf((lo - y) / u), b = hi == null ? 1 : normCdf((hi - y) / u);
    return Math.max(0, b - a);
  }
  function conformMC(sorted, lo, hi) {
    var M = sorted.length, c = 0;
    for (var i = 0; i < M; i++) { var v = sorted[i]; if ((lo == null || v >= lo) && (hi == null || v <= hi)) c++; }
    return c / M;
  }
  // ILAC G8:2019 decision with the expanded uncertainty as a guard band.
  function decision(y, U, lo, hi) {
    var inside = (lo == null || y >= lo) && (hi == null || y <= hi);
    var allIn = (lo == null || y - U >= lo) && (hi == null || y + U <= hi);
    var allOut = (lo != null && y + U < lo) || (hi != null && y - U > hi);
    if (allIn) return 'pass';
    if (allOut) return 'fail';
    return inside ? 'cpass' : 'cfail';
  }

  // ---------- outlier check (Grubbs' test, two-sided) ----------
  function grubbs(xs, alpha) {
    var st = stats(xs), n = st.n;
    alpha = alpha || 0.05;
    if (n < 3 || !(st.sd > 0)) return null;
    var gi = 0, G = 0;
    xs.forEach(function (x, i) { var g = Math.abs(x - st.mean) / st.sd; if (g > G) { G = g; gi = i; } });
    var t = tFactor(1 - alpha / n, n - 2);     // upper alpha/(2n) point of t with n-2 dof
    var Gcrit = (n - 1) / Math.sqrt(n) * Math.sqrt(t * t / (n - 2 + t * t));
    return { index: gi, value: xs[gi], G: G, Gcrit: Gcrit, outlier: G > Gcrit };
  }

  return {
    stats: stats, correlation: correlation, lnGamma: lnGamma, betai: betai, normCdf: normCdf, normInv: normInv,
    tCoverage: tCoverage, tFactor: tFactor, DISTS: DISTS, typeBu: typeBu, typeBa: typeBa, evalInput: evalInput,
    cholesky: cholesky, budget: budget, roundResult: roundResult, sigfig: sigfig, supNum: supNum,
    mulberry32: mulberry32, rng: rng, drawB: drawB, monteCarlo: monteCarlo, quantile: quantile,
    symmetricInterval: symmetricInterval, shortestInterval: shortestInterval, validate: validate, histogram: histogram,
    conformNormal: conformNormal, conformMC: conformMC, decision: decision, grubbs: grubbs
  };
});
