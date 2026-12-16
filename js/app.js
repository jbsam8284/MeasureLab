/* JB Measure app: screens, saving and reports. The maths lives in methods.js and expr.js. */
(function () {
  'use strict';

  var M = window.MLMethods, X = window.MLExpr, TEMPLATES = window.MLTemplates, C = window.MLCharts, esc = C.esc;
  var STORE = 'ml-measurements-v1';
  var main = document.getElementById('main');

  var STEPS = [['model', 'Model'], ['inputs', 'Inputs'], ['budget', 'Budget'], ['montecarlo', 'Monte Carlo'], ['report', 'Report']];
  var MAX_INPUTS = 15, MAX_B = 10, MAX_CORR = 20, MAX_READINGS = 500;
  var LEVELS = [[0.6827, '68.27% (k = 1 for many degrees of freedom)'], [0.9, '90%'], [0.95, '95%'],
    [0.9545, '95.45% (k = 2 for many degrees of freedom)'], [0.99, '99%'], [0.9973, '99.73% (k = 3 for many degrees of freedom)']];
  var RUNS = [10000, 100000, 1000000];
  var DIST_KEYS = ['rect', 'tri', 'u', 'norm', 'std'];

  // ---------- saving ----------
  var items = load();

  function load() {
    try {
      var a = JSON.parse(localStorage.getItem(STORE) || '[]');
      return Array.isArray(a) ? a.map(clean).filter(Boolean) : [];
    } catch (e) { return []; }
  }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(items)); }
    catch (e) { toast('This device would not save your work. Save a file to keep it.'); }
  }
  var saveTimer = null;
  function touch(d) {
    d.updated = new Date().toISOString();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 250);
  }
  function find(id) { for (var i = 0; i < items.length; i++) if (items[i].id === id) return items[i]; return null; }
  function uid() { return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4); }

  function str(v, max) { return typeof v === 'string' ? v.slice(0, max) : ''; }
  function num(v) { return typeof v === 'number' && isFinite(v) ? v : null; }
  function symOk(s) { return typeof s === 'string' && /^[\p{L}_][\p{L}\p{N}_]*$/u.test(s) && s.length <= 20 && !X.FUNCS[s] && !X.CONSTS.hasOwnProperty(s); }

  function cleanB(b) {
    if (!b || typeof b !== 'object') return null;
    return {
      id: str(b.id, 40) || uid(), name: str(b.name, 120),
      dist: DIST_KEYS.indexOf(b.dist) >= 0 ? b.dist : 'rect',
      a: num(b.a), k: num(b.k) && b.k > 0 ? b.k : 2, pct: !!b.pct,
      dof: num(b.dof) && b.dof > 0 ? b.dof : null
    };
  }

  // Rebuild a measurement from saved or imported data, keeping only known fields.
  function clean(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.inputs)) return null;
    var o = raw.out && typeof raw.out === 'object' ? raw.out : {};
    var d = {
      id: str(raw.id, 40) || uid(),
      title: str(raw.title, 120) || 'Untitled measurement',
      template: str(raw.template, 20),
      created: str(raw.created, 40) || new Date().toISOString(),
      updated: str(raw.updated, 40) || new Date().toISOString(),
      example: !!raw.example,
      out: { sym: str(o.sym, 20) || 'y', name: str(o.name, 120), unit: str(o.unit, 30) },
      formula: str(raw.formula, 500),
      plain: str(raw.plain, 400), plainFormula: str(raw.plainFormula, 500),
      inputs: [], corr: [], settings: {}
    };
    var seen = {};
    raw.inputs.slice(0, 40).forEach(function (r) {
      if (!r || typeof r !== 'object' || !symOk(r.sym) || seen[r.sym]) return;
      seen[r.sym] = true;
      var inp = {
        id: str(r.id, 40) || uid(), sym: r.sym, name: str(r.name, 120), unit: str(r.unit, 30),
        mode: r.mode === 'value' ? 'value' : 'readings',
        readingsText: str(r.readingsText, 20000), value: num(r.value), B: []
      };
      (Array.isArray(r.B) ? r.B : []).slice(0, MAX_B).forEach(function (b) { var c = cleanB(b); if (c) inp.B.push(c); });
      d.inputs.push(inp);
    });
    (Array.isArray(raw.corr) ? raw.corr : []).slice(0, MAX_CORR).forEach(function (c) {
      if (!c || typeof c !== 'object') return;
      var r = num(c.r);
      d.corr.push({ id: str(c.id, 40) || uid(), a: str(c.a, 20), b: str(c.b, 20), r: r == null ? 0 : Math.max(-1, Math.min(1, r)) });
    });
    var s = raw.settings || {};
    d.settings = {
      level: LEVELS.some(function (l) { return l[0] === s.level; }) ? s.level : 0.9545,
      kMode: s.kMode === 'normal' ? 'normal' : 'eff',
      sig: s.sig === 1 ? 1 : 2,
      runs: RUNS.indexOf(s.runs) >= 0 ? s.runs : 100000,
      seed: num(s.seed) == null ? 20261216 : Math.floor(Math.abs(s.seed)) % 4294967296,
      typeA: s.typeA === 'normal' ? 'normal' : 't',
      specLo: num(s.specLo), specHi: num(s.specHi),
      hideExample: !!s.hideExample
    };
    return d;
  }

  function fromTemplate(t) {
    var now = new Date().toISOString();
    var d = {
      id: uid(), title: t.id === 'custom' ? 'New measurement' : t.title, template: t.id, created: now, updated: now,
      example: t.id !== 'custom', out: { sym: t.out.sym, name: t.out.name, unit: t.out.unit }, formula: t.formula,
      plain: t.plain || '', plainFormula: t.plain ? t.formula : '',
      inputs: t.inputs.map(function (x) {
        return {
          id: uid(), sym: x.sym, name: x.name, unit: x.unit, mode: x.value != null ? 'value' : 'readings',
          readingsText: x.readings || '', value: x.value != null ? x.value : null,
          B: x.B.map(function (b) {
            var extra = b[3], o = { id: uid(), name: b[0], dist: b[1], a: b[2], k: 2, pct: false, dof: null };
            if (typeof extra === 'number') o.k = extra;
            else if (extra && extra.pct) o.pct = true;
            return o;
          })
        };
      }),
      corr: [],
      settings: { level: t.level || 0.9545, specLo: t.spec ? t.spec[0] : null, specHi: t.spec ? t.spec[1] : null }
    };
    var c = clean(d);
    if (t.corrFromReadings) {
      for (var i = 0; i < c.inputs.length; i++) for (var j = i + 1; j < c.inputs.length; j++) {
        var row = { id: uid(), a: c.inputs[i].sym, b: c.inputs[j].sym, r: 0 };
        var r = pairedR(c, row);
        if (isFinite(r)) { row.r = Math.round(r * 1000) / 1000; c.corr.push(row); }
      }
    }
    return c;
  }

  // ---------- small helpers ----------
  function go(h) { if (location.hash === h) route(); else location.hash = h; }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function parseNum(s) {
    s = String(s).trim().replace(/[,\s]/g, '').replace(/[−–]/g, '-');
    if (s === '') return null;
    var v = Number(s);
    return isFinite(v) ? v : NaN;
  }
  function parseReadings(text) {
    var toks = String(text || '').replace(/[−–]/g, '-').split(/[\s,;]+/).filter(Boolean), vals = [], bad = [];
    toks.forEach(function (t) { var v = Number(t); if (isFinite(v)) vals.push(v); else bad.push(t); });
    return { vals: vals.slice(0, MAX_READINGS), bad: bad, over: vals.length > MAX_READINGS };
  }
  function niceNum(v) { return v == null || !isFinite(v) ? '' : String(Number(v.toPrecision(12))); }
  function slug(s) { return (s || 'measurement').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'measurement'; }
  function dateText(iso) {
    try { return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); }
    catch (e) { return ''; }
  }
  var toastTimer = null;
  function toast(msg) {
    var t = document.getElementById('toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 3200);
  }
  function download(name, text, type) {
    var blob = new Blob([text], { type: type });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }
  function isNarrow() { return window.innerWidth < 600; }
  function pct(v, dp) { if (!isFinite(v)) return '–'; if (v > 0 && v < 0.001 && (dp == null || dp <= 1)) return '<0.1%'; var f = Math.pow(10, dp == null ? 1 : dp); return (Math.round(v * 100 * f) / f).toString() + '%'; }
  function levelText(p) { return (Math.round(p * 10000) / 100) + '%'; }
  function sym(s) { return X.varHtml(s); }
  function unitText(u) { return u ? ' ' + u : ''; }
  function sf(v, n) { return M.sigfig(v, n || 3); }
  // An estimate shown to the place of the second significant digit of its uncertainty.
  function est(x, u) {
    if (!isFinite(x)) return '–';
    if (!(u > 0) || x === 0) return sf(x, 6);
    var digits = Math.floor(Math.log10(Math.abs(x))) - (Math.floor(Math.log10(u)) - 1) + 1;
    return sf(x, Math.max(1, Math.min(15, digits)));
  }
  function relText(r) { return !isFinite(r) ? '' : r < 0.001 ? sf(r * 1e6, 2) + ' ppm' : pct(r, 2); }
  function rich(t) { return esc(t).replace(/ν_eff/g, 'ν<sub>eff</sub>').replace(/u_c/g, 'u<sub>c</sub>'); }
  function dofText(nu) { return isFinite(nu) ? String(Math.floor(nu + 1e-9)) : '∞'; }
  function findInp(d, id) { for (var i = 0; i < d.inputs.length; i++) if (d.inputs[i].id === id) return d.inputs[i]; return null; }
  function inpBySym(d, s) { for (var i = 0; i < d.inputs.length; i++) if (d.inputs[i].sym === s) return d.inputs[i]; return null; }

  // ---------- working out results ----------
  function parsed(d) { return X.tryParse(d.formula); }
  function calcModel(d) {
    return {
      formula: d.formula, level: d.settings.level, kMode: d.settings.kMode, corr: d.corr,
      inputs: d.inputs.map(function (i) {
        return { sym: i.sym, mode: i.mode, readings: parseReadings(i.readingsText).vals, value: i.value, B: i.B };
      })
    };
  }
  var budCache = { key: '', res: null };
  function budget(d) {
    var cm = calcModel(d), key = JSON.stringify(cm);
    if (budCache.key === key) return budCache.res;
    var res = M.budget(cm);
    res.model = cm;
    budCache = { key: key, res: res };
    return res;
  }
  var mcCache = { key: '', res: null };
  function mcKey(d) { return JSON.stringify([calcModel(d), d.settings.runs, d.settings.seed, d.settings.typeA]); }
  function monteCarlo(d) {
    var key = mcKey(d);
    if (mcCache.key === key) return mcCache.res;
    var b = budget(d);
    if (!b.ok) return null;
    var t0 = performance.now();
    var res = M.monteCarlo(b.model, b, { runs: d.settings.runs, seed: d.settings.seed, typeA: d.settings.typeA, level: d.settings.level });
    res.ms = performance.now() - t0;
    res.val = M.validate(b, res);
    mcCache = { key: key, res: res };
    return res;
  }

  // Inputs in formula order, then any no longer used.
  function syncInputs(d) {
    var p = parsed(d), added = [];
    if (!p.ok) return { p: p, added: added };
    p.vars.forEach(function (v) {
      if (!inpBySym(d, v) && d.inputs.length < 40) {
        d.inputs.push({ id: uid(), sym: v, name: '', unit: '', mode: 'readings', readingsText: '', value: null, B: [] });
        added.push(v);
      }
    });
    return { p: p, added: added };
  }
  function orderedInputs(d) {
    var p = parsed(d), used = [], unused = [];
    if (p.ok) {
      p.vars.forEach(function (v) { var i = inpBySym(d, v); if (i) used.push(i); });
      d.inputs.forEach(function (i) { if (p.vars.indexOf(i.sym) < 0) unused.push(i); });
    } else used = d.inputs.slice();
    return { used: used, unused: unused, p: p };
  }

  function pairedR(d, c) {
    var a = inpBySym(d, c.a), b = inpBySym(d, c.b);
    if (!a || !b || a.mode !== 'readings' || b.mode !== 'readings') return NaN;
    var xa = parseReadings(a.readingsText).vals, xb = parseReadings(b.readingsText).vals;
    if (xa.length !== xb.length || xa.length < 3) return NaN;
    var r = M.correlation(xa, xb);
    // r applies to the means; scale it to the inputs' full standard uncertainties
    var ea = M.evalInput({ sym: a.sym, mode: 'readings', readings: xa, B: a.B }), eb = M.evalInput({ sym: b.sym, mode: 'readings', readings: xb, B: b.B });
    var uaA = ea.comps[0] ? ea.comps[0].u : 0, ubA = eb.comps[0] ? eb.comps[0].u : 0;
    return ea.u > 0 && eb.u > 0 ? r * uaA * ubA / (ea.u * eb.u) : NaN;
  }

  // The result as text, e.g. g = (9.780 ± 0.039) m/s²
  function resultParts(d, b) {
    var rr = M.roundResult(b.y, b.U, d.settings.sig);
    if (!rr.ok) return { ok: false, text: d.out.sym + ' = ' + sf(b.y, 6) + unitText(d.out.unit), html: sym(d.out.sym) + ' = ' + esc(sf(b.y, 6)) + esc(unitText(d.out.unit)) };
    var p10 = rr.pow10 ? ' × 10' + M.supNum(rr.pow10) : '';
    var core = '(' + rr.y + ' ± ' + rr.U + ')' + p10;
    var ru = M.roundResult(b.y, b.uc, d.settings.sig);
    return {
      ok: true, rr: rr, ru: ru,
      text: d.out.sym + ' = ' + core + unitText(d.out.unit),
      html: sym(d.out.sym) + ' = ' + esc(core) + esc(unitText(d.out.unit)),
      concise: d.out.sym + ' = ' + ru.concise + (ru.pow10 ? ' × 10' + M.supNum(ru.pow10) : '') + unitText(d.out.unit)
    };
  }
  function kSentence(d, b) {
    return d.settings.kMode === 'normal' ? 'k = ' + b.k.toFixed(2) + ' from the normal distribution'
      : (isFinite(b.dofEff) ? 'k = ' + b.k.toFixed(2) + ' from the t-distribution for ν_eff = ' + dofText(b.dofEff) + ' effective degrees of freedom'
        : 'k = ' + b.k.toFixed(2) + ' (many effective degrees of freedom)');
  }
  function statement(d, b) {
    var r = resultParts(d, b);
    return r.text + ', where the number after ± is the expanded uncertainty U = k·u_c, with u_c the combined standard uncertainty and ' +
      kSentence(d, b) + '. The interval y ± U is expected to contain the value of ' + (d.out.name ? d.out.name.toLowerCase() : d.out.sym) +
      ' with a coverage probability of about ' + levelText(b.level) + '.';
  }
  function decisionInfo(code) {
    return {
      pass: ['Pass', 'r1', 'The whole interval y ± U lies within the limits.'],
      cpass: ['Conditional pass', 'r2', 'The value is within the limits, but the interval y ± U crosses a limit.'],
      cfail: ['Conditional fail', 'r3', 'The value is outside the limits, but the interval y ± U crosses a limit.'],
      fail: ['Fail', 'r4', 'The whole interval y ± U lies outside the limits.']
    }[code];
  }
  function hasSpec(d) { return d.settings.specLo != null || d.settings.specHi != null; }
  function specText(d) {
    var s = d.settings, u = unitText(d.out.unit);
    if (s.specLo != null && s.specHi != null) return 'from ' + niceNum(s.specLo) + ' to ' + niceNum(s.specHi) + u;
    if (s.specLo != null) return 'at least ' + niceNum(s.specLo) + u;
    return 'at most ' + niceNum(s.specHi) + u;
  }

  // The result in everyday words: the range, the decision against any limits, and the template's own line.
  function plainLevel(p) { return p === 0.9973 ? '99.7%' : Math.floor(p * 100 + 1e-9) + '%'; }
  function plainNum(v, dec) {
    if (!isFinite(v)) return '–';
    var s = v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    return /^-0(\.0*)?$/.test(s) ? s.slice(1) : s;
  }
  function plainWords(d, b) {
    var rr = M.roundResult(b.y, b.U, d.settings.sig);
    if (!rr.ok) return '';
    var unit = d.out.unit || '', u = unitText(unit), lo = rr.yv - rr.Uv, hi = rr.yv + rr.Uv, dec = Math.max(0, -rr.place);
    var f = rr.pow10 ? function (v) { return sf(v, 4); } : function (v) { return plainNum(v, dec); };
    var name = d.out.name ? 'The ' + (/^[A-Z]{2}/.test(d.out.name) ? d.out.name : d.out.name.charAt(0).toLowerCase() + d.out.name.slice(1)) : 'The result';
    var out = [name + ' is about ' + f(rr.yv) + u + '. Allowing for the uncertainty, it is very probably between ' + f(lo) + ' and ' + f(hi) + u + ' (about ' + plainLevel(b.level) + ' sure).'];
    if (hasSpec(d)) {
      var lim = specText(d), code = M.decision(b.y, b.U, d.settings.specLo, d.settings.specHi);
      out.push({
        pass: 'It meets the limit (' + lim + ') even after allowing for the uncertainty.',
        cpass: 'The best estimate meets the limit (' + lim + '), but the range crosses it, so you cannot be sure. Measure more carefully before deciding.',
        cfail: 'The best estimate is outside the limit (' + lim + '), but the range crosses it, so you cannot be sure. Measure more carefully before deciding.',
        fail: 'It does not meet the limit (' + lim + '), even after allowing for the uncertainty.'
      }[code]);
    }
    if (d.plain && d.plainFormula === d.formula) {
      var vals = { y: rr.yv, lo: lo, hi: hi, U: rr.Uv };
      b.inputs.forEach(function (x) { if (!(x.sym in vals)) vals[x.sym] = x.x; });
      var ok = true;
      var line = d.plain.replace(/\{=([^}|]{1,120})(?:\|(\d))?\}/g, function (m, ex, dp) {
        var pr = X.tryParse(ex);
        if (!pr.ok) { ok = false; return ''; }
        try {
          var names = Object.keys(vals), v = X.compile(pr.tree, names)(names.map(function (k) { return vals[k]; }));
          if (!isFinite(v)) { ok = false; return ''; }
          return plainNum(v, dp ? Number(dp) : 0);
        } catch (e) { ok = false; return ''; }
      }).replace(/\{(y|lo|hi|U|unit|hiUp|loDown)\}/g, function (m, k) {
        return k === 'unit' ? unit : k === 'hiUp' ? plainNum(Math.ceil(hi - 1e-9), 0) : k === 'loDown' ? plainNum(Math.floor(lo + 1e-9), 0) : f(vals[k]);
      });
      if (ok) out.push(line);
    }
    return out.join(' ');
  }
  function plainBox(d, b) {
    var t = plainWords(d, b);
    return t ? '<div class="plain-words"><p class="eyebrow">In plain words</p><p>' + esc(t) + '</p></div>' : '';
  }

  // ---------- screens ----------
  function route() {
    var parts = location.hash.replace(/^#\/?/, '').split('/');
    window.scrollTo(0, 0);
    if (parts[0] === 'm' && parts[1]) {
      var d = find(parts[1]);
      if (!d) { go('#/'); return; }
      var step = STEPS.some(function (s) { return s[0] === parts[2]; }) ? parts[2] : 'model';
      renderItem(d, step);
    } else if (parts[0] === 'about') renderAbout();
    else renderHome();
  }

  function renderHome() {
    current.d = null;
    document.title = 'JB Measure';
    var list = items.slice().sort(function (a, b) { return a.updated < b.updated ? 1 : -1; });
    var html = [];
    html.push('<section class="hero"><h1>Every measurement has an uncertainty. Work it out properly.</h1>' +
      '<p>Enter your readings and the formula. JB Measure builds the uncertainty budget the way the GUM sets it out, propagates it through the formula, checks it with Monte Carlo simulation, and states the result the way a calibration certificate does.</p>' +
      '<div class="hero-actions"><button type="button" class="primary" data-act="new" data-t="custom">New measurement</button>' +
      '<button type="button" class="secondary" data-act="import">Open a measurement file</button></div></section>');
    html.push('<section class="install-banner" id="install-banner" hidden><div><strong>Install JB Measure</strong>' +
      '<p>Add it to your home screen. It works without internet, on site too.</p></div>' +
      '<button type="button" class="primary" id="install-main">Install app</button></section>');
    if (list.length) {
      html.push('<h2 class="section-title">Your measurements</h2><ul class="decision-list">');
      list.forEach(function (d) {
        var b = budget(d), line = b.ok ? resultParts(d, b).html + ' <span class="muted">(k = ' + b.k.toFixed(2) + ')</span>' : '<span class="muted">' + esc(b.error || 'Not finished') + '</span>';
        html.push('<li class="decision-card"><a href="#/m/' + esc(d.id) + '/' + (b.ok ? 'budget' : 'model') + '">' +
          '<strong>' + esc(d.title) + '</strong>' +
          '<span class="muted small">' + plural(orderedInputs(d).used.length, 'input', 'inputs') + ' · ' + esc(dateText(d.updated)) + '</span>' +
          '<span class="small res-line">' + line + '</span></a>' +
          '<button type="button" class="icon-btn" data-act="delete" data-id="' + esc(d.id) + '" aria-label="Delete ' + esc(d.title) + '" title="Delete">✕</button></li>');
      });
      html.push('</ul>');
    }
    html.push('<h2 class="section-title">Start from an everyday example</h2><ul class="template-grid">');
    TEMPLATES.forEach(function (t) {
      html.push('<li><button type="button" class="template" data-act="new" data-t="' + t.id + '">' +
        '<span class="t-mark" aria-hidden="true">' + esc(t.mark) + '</span><strong>' + esc(t.title) + '</strong>' +
        '<span class="muted small">' + esc(t.blurb) + '</span></button></li>');
    });
    html.push('</ul>');
    html.push('<p class="footnote">Your measurements are saved on this device only. Nothing is sent anywhere. ' +
      '<a href="#/about">How JB Measure works</a></p>');
    main.innerHTML = html.join('');
    refreshInstall();
  }

  function renderAbout() {
    current.d = null;
    document.title = 'How it works · JB Measure';
    var dists = DIST_KEYS.map(function (k) {
      var x = M.DISTS[k];
      return '<tr><td>' + esc(x.name) + '</td><td>' + (k === 'norm' ? 'U / k' : k === 'std' ? 'u as given' : 'a / ' + (k === 'rect' ? '√3' : k === 'tri' ? '√6' : '√2')) + '</td><td class="small">' + esc(x.help) + '</td></tr>';
    }).join('');
    main.innerHTML = '<article class="prose">' +
      '<p><a href="#/" class="back">← All measurements</a></p>' +
      '<h1>How JB Measure works</h1>' +
      '<p>JB Measure follows the <em>Guide to the expression of uncertainty in measurement</em> (GUM, JCGM 100:2008), its Supplement 1 on Monte Carlo propagation (JCGM 101:2008), and JCGM 106:2012 with ILAC G8 for decisions against a specification.</p>' +
      '<h2>The model</h2>' +
      '<p>The result <var>y</var> is worked out from the inputs by a formula, <var>y</var> = <var>f</var>(<var>x</var><sub>1</sub>, …, <var>x</var><sub>N</sub>). Type it with + − * / ^ and brackets, <code>pi</code>, and the functions sqrt, exp, ln, log (base 10), abs, sin, cos, tan, asin, acos, atan, sinh, cosh, tanh (radians) and sind, cosd, tand (degrees). Every other name in the formula becomes an input. The formula works on the numbers as entered, so any change of unit goes in the formula (for example /100 for centimetres to metres).</p>' +
      '<h2>Type A evaluation</h2>' +
      '<p>For repeated readings <var>q</var><sub>1</sub> … <var>q</var><sub>n</sub> the estimate is the mean, the experimental standard deviation is <var>s</var> = √(Σ(<var>q</var> − <var>q̄</var>)² / (<var>n</var> − 1)), and the standard uncertainty of the mean is <var>s</var>/√<var>n</var>, with <var>n</var> − 1 degrees of freedom. Grubbs’ test at the 5% level flags a reading that may be an outlier; JB Measure never removes a reading by itself.</p>' +
      '<h2>Type B evaluation</h2>' +
      '<p>Other knowledge, such as resolution, a calibration certificate or a maker’s tolerance, is turned into a standard uncertainty by the distribution it suggests:</p>' +
      '<div class="table-wrap"><table class="mini"><thead><tr><th>Distribution</th><th>Standard uncertainty</th><th>When to use it</th></tr></thead><tbody>' + dists + '</tbody></table></div>' +
      '<p>A Type B source can be given in the input’s unit or as a percentage of its value, and can carry its own degrees of freedom when the source itself is uncertain (GUM G.4.2). Left blank, they are taken as many (∞).</p>' +
      '<h2>Sensitivity coefficients and the combined uncertainty</h2>' +
      '<p>Each sensitivity coefficient <var>c<sub>i</sub></var> = ∂<var>f</var>/∂<var>x<sub>i</sub></var> is found by differentiating the formula symbolically and checked against a numerical derivative. The combined standard uncertainty follows the law of propagation of uncertainty:</p>' +
      '<p class="eq"><var>u</var><sub>c</sub>²(<var>y</var>) = Σ <var>c<sub>i</sub></var>² <var>u</var>²(<var>x<sub>i</sub></var>) + 2 Σ<sub><var>i</var>&lt;<var>j</var></sub> <var>c<sub>i</sub></var> <var>c<sub>j</sub></var> <var>u</var>(<var>x<sub>i</sub></var>) <var>u</var>(<var>x<sub>j</sub></var>) <var>r</var>(<var>x<sub>i</sub></var>, <var>x<sub>j</sub></var>)</p>' +
      '<p>The second sum is used only for inputs you mark as correlated. For readings taken together in sets, JB Measure can work out the correlation from the paired readings (GUM 5.2.3 and example H.2).</p>' +
      '<h2>Effective degrees of freedom, coverage factor and expanded uncertainty</h2>' +
      '<p>The Welch–Satterthwaite formula gives <var>ν</var><sub>eff</sub> = <var>u</var><sub>c</sub>⁴ / Σ (<var>c<sub>i</sub></var><var>u<sub>i</sub></var>)⁴/<var>ν<sub>i</sub></var>. The coverage factor <var>k</var> is the t-distribution value for <var>ν</var><sub>eff</sub> (rounded down) at the chosen coverage probability, and the expanded uncertainty is <var>U</var> = <var>k u</var><sub>c</sub>. You can instead take <var>k</var> from the normal distribution. The Welch–Satterthwaite formula assumes independent inputs, so correlated inputs are taken together as one term, with the covariances included and the smallest of their degrees of freedom. For readings taken together in sets this gives <var>n</var> − 1, as in GUM example H.2.</p>' +
      '<h2>Rounding</h2>' +
      '<p>The uncertainty is given to two significant digits (or one, if you choose), and the value is rounded to the same decimal place (GUM 7.2.6). The concise form 9.780(19) gives the standard uncertainty in the last digits.</p>' +
      '<h2>Monte Carlo propagation</h2>' +
      '<p>The law of propagation uses a straight-line (first-order) approximation of the formula. Monte Carlo makes no such approximation: it draws every input from its distribution many times (10 000 to 1 000 000), works out the formula each time, and reads the result’s standard uncertainty and coverage intervals from the spread of the results. Following Supplement 1, repeated readings are drawn from a t-distribution with <var>n</var> − 1 degrees of freedom (for 4 or more readings; you can choose a normal distribution instead), each Type B source from its own distribution, and correlated inputs together from a joint normal distribution, or a multivariate t-distribution when they come from few readings. JB Measure gives both the probabilistically symmetric and the shortest coverage interval.</p>' +
      '<p>The GUM result is then checked as in Supplement 1, section 8: with the tolerance δ set by two significant digits of <var>u</var><sub>c</sub>, the GUM interval agrees when both its ends lie within δ of the Monte Carlo interval. When they do not, the Monte Carlo interval is the better one. The random numbers come from a fixed seed, so the same settings give the same result.</p>' +
      '<h2>Specification limits</h2>' +
      '<p>Given limits, JB Measure works out the probability that the value lies within them (the conformance probability of JCGM 106) and gives the ILAC G8 decision with the expanded uncertainty as a guard band: pass, conditional pass, conditional fail or fail.</p>' +
      '<p class="muted">JB Measure works with the inputs and sources you enter. It cannot know about effects you leave out, such as a temperature change or an operator’s habit, so think through every influence on the measurement.</p>' +
      '</article>';
  }

  function itemHeader(d, step) {
    var tabs = STEPS.map(function (s, i) {
      return '<a href="#/m/' + esc(d.id) + '/' + s[0] + '" class="tab' + (s[0] === step ? ' active' : '') + '"' +
        (s[0] === step ? ' aria-current="page"' : '') + '><span class="n">' + (i + 1) + '</span>' + s[1] + '</a>';
    }).join('');
    return '<div class="dhead"><a href="#/" class="back">← All measurements</a>' +
      '<div class="title-row"><input class="title-input" data-f="title" value="' + esc(d.title) + '" aria-label="Measurement name" maxlength="120">' +
      '<details class="menu"><summary aria-label="More actions">⋯</summary><div class="menu-list">' +
      '<button type="button" data-act="export">Save as a file</button>' +
      '<button type="button" data-act="csv">Download the budget (CSV)</button>' +
      '<button type="button" data-act="duplicate">Make a copy</button>' +
      '<button type="button" data-act="delete" data-id="' + esc(d.id) + '">Delete</button></div></details></div>' +
      '<nav class="tabs" aria-label="Steps">' + tabs + '</nav></div>' +
      (d.example && !d.settings.hideExample ? '<div class="example-banner" role="note"><p>The readings and sources here are examples. Replace them with your own.</p>' +
        '<div><button type="button" class="link-btn" data-act="hide-example">Hide this</button></div></div>' : '');
  }

  function stepNav(d, step) {
    var i = STEPS.findIndex(function (s) { return s[0] === step; });
    var prev = STEPS[i - 1], next = STEPS[i + 1];
    return '<div class="step-nav">' +
      (prev ? '<a class="secondary btn" href="#/m/' + esc(d.id) + '/' + prev[0] + '">← ' + prev[1] + '</a>' : '<span></span>') +
      (next ? '<a class="primary btn" href="#/m/' + esc(d.id) + '/' + next[0] + '">' + next[1] + ' →</a>' : '<span></span>') + '</div>';
  }

  var current = { d: null, step: null };
  var openInputs = {};

  function renderItem(d, step) {
    current.d = d; current.step = step;
    document.title = d.title + ' · JB Measure';
    main.innerHTML = itemHeader(d, step) + '<div id="step" class="step"></div>' + stepNav(d, step);
    renderStep();
    var act = main.querySelector('.tab.active');
    if (act && act.scrollIntoView) act.scrollIntoView({ block: 'nearest', inline: 'center' });
  }

  function renderStep() {
    var el = document.getElementById('step');
    if (!el) return;
    var fn = { model: stepModel, inputs: stepInputs, budget: stepBudget, montecarlo: stepMC, report: stepReport }[current.step];
    el.innerHTML = fn(current.d);
    if (current.step === 'montecarlo') runMCInto(current.d);
  }

  function needBudget(d, b) {
    if (b.ok) return '';
    var where = /formula/i.test(b.error) ? 'model' : 'inputs';
    return '<div class="card notice"><p><strong>The result cannot be worked out yet.</strong></p><p>' + esc(b.error) + '</p>' +
      '<a class="secondary btn" href="#/m/' + esc(d.id) + '/' + where + '">Go to ' + (where === 'model' ? 'Model' : 'Inputs') + '</a></div>';
  }

  // ---------- Model ----------
  function formulaPreview(d) {
    var p = parsed(d);
    if (!p.ok) return '<p class="f-err warn-text" role="alert">' + esc(p.error) + '</p>';
    return '<p class="formula-view">' + sym(d.out.sym) + ' = ' + X.toHtml(p.tree) + '</p>';
  }
  function inputListHtml(d) {
    var o = orderedInputs(d);
    if (!o.used.length) return '<p class="muted">The inputs appear here as you type the formula.</p>';
    return '<ul class="inp-list">' + o.used.map(function (i) {
      var e = M.evalInput(calcModel({ formula: d.formula, settings: d.settings, corr: [], inputs: [i] }).inputs[0]);
      var val = e.ok && isFinite(e.x) ? esc(est(e.x, e.u)) + (e.u > 0 ? ' ± ' + esc(sf(e.u, 2)) : '') + esc(unitText(i.unit)) : '<span class="warn-text">' + esc(e.error || 'Needs a value') + '</span>';
      return '<li><span class="symbox">' + sym(i.sym) + '</span><span class="il-main"><strong>' + esc(i.name || 'No description yet') + '</strong>' +
        '<span class="small muted">' + (i.mode === 'readings' ? 'Repeated readings' : 'Single value') + ' · ' + plural(i.B.length, 'Type B source', 'Type B sources') + '</span></span>' +
        '<span class="il-val small">' + val + '</span></li>';
    }).join('') + '</ul>';
  }

  function stepModel(d) {
    return '<section class="card"><h2>What are you measuring?</h2>' +
      '<div class="out-grid"><label class="field">Name<input data-f="out-name" value="' + esc(d.out.name) + '" maxlength="120" placeholder="Acceleration due to gravity"></label>' +
      '<label class="field">Symbol<input data-f="out-sym" value="' + esc(d.out.sym) + '" maxlength="20" placeholder="g"></label>' +
      '<label class="field">Unit<input data-f="out-unit" value="' + esc(d.out.unit) + '" maxlength="30" placeholder="m/s²"></label></div></section>' +
      '<section class="card"><h2>Formula</h2><p class="muted">How the result is worked out from the inputs. Every name in the formula becomes an input.</p>' +
      '<div class="formula-row"><span class="f-lhs" id="f-lhs">' + sym(d.out.sym) + ' =</span><input class="formula-in" data-f="formula" value="' + esc(d.formula) + '" maxlength="500" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Formula"></div>' +
      '<div id="f-view">' + formulaPreview(d) + '</div>' +
      '<details class="help"><summary>What you can type</summary><ul class="small">' +
      '<li>+ − * / and ^ for powers, with brackets: <code>4*pi^2*L/T^2</code>. Put a * between terms.</li>' +
      '<li><code>pi</code> for π. Names can be letters, digits and _, such as <code>m_S</code> (shown as <var>m</var><sub>S</sub>) or Greek letters.</li>' +
      '<li>Functions: sqrt, exp, ln, log (base 10), abs, sin, cos, tan, asin, acos, atan, sinh, cosh, tanh (radians) and sind, cosd, tand (degrees).</li>' +
      '<li>The formula uses the numbers as you enter them. Put any change of unit in the formula, for example /100 when lengths are in centimetres and the result is in metres.</li></ul></details></section>' +
      '<section class="card"><h2>Inputs in the formula</h2><div id="f-inputs">' + inputListHtml(d) + '</div>' +
      '<div class="btn-row"><a class="secondary btn" href="#/m/' + esc(d.id) + '/inputs">Enter readings and sources</a></div></section>' +
      '<section class="card"><h2>Specification limits <span class="muted small">(optional)</span></h2>' +
      '<p class="muted">If the result must lie within limits, such as a tolerance on a part or a resistor, enter them to see the chance it does and a pass or fail decision.</p>' +
      '<div class="form-grid"><label class="field">Lower limit<input class="num-in" type="text" inputmode="decimal" data-f="specLo" value="' + niceNum(d.settings.specLo) + '" placeholder="None"></label>' +
      '<label class="field">Upper limit<input class="num-in" type="text" inputmode="decimal" data-f="specHi" value="' + niceNum(d.settings.specHi) + '" placeholder="None"></label></div></section>';
  }

  // ---------- Inputs ----------
  function readingsPanel(d, inp) {
    var pr = parseReadings(inp.readingsText), xs = pr.vals, st = M.stats(xs), out = [];
    if (pr.bad.length) out.push('<p class="small warn-text">Not read as numbers: ' + esc(pr.bad.slice(0, 5).join(', ')) + (pr.bad.length > 5 ? ' …' : '') + '. Use a full stop for decimals.</p>');
    if (pr.over) out.push('<p class="small warn-text">Only the first ' + MAX_READINGS + ' readings are used.</p>');
    if (!xs.length) return out.join('') + '<p class="small muted">No readings yet.</p>';
    var u = unitText(inp.unit);
    out.push('<div class="rstats"><span><b>n</b> ' + st.n + '</span><span><b>Mean</b> ' + esc(est(st.mean, st.sem || st.sd || 0)) + esc(u) + '</span>' +
      (st.n > 1 ? '<span><b>s</b> ' + esc(sf(st.sd, 3)) + esc(u) + '</span><span><b>s/√n</b> ' + esc(sf(st.sem, 3)) + esc(u) + '</span><span><b>ν</b> ' + (st.n - 1) + '</span>' : '') + '</div>');
    var gr = st.n >= 3 ? M.grubbs(xs, 0.05) : null;
    if (st.n > 1 && st.sd > 0) out.push('<div class="chart-box">' + C.dotPlot(xs, st, { narrow: isNarrow(), unit: inp.unit, flag: gr && gr.outlier ? gr.index : -1, label: 'Readings of ' + inp.sym }) + '</div>');
    if (gr && gr.outlier) out.push('<p class="small callout warn-callout">Reading ' + (gr.index + 1) + ' (' + esc(String(gr.value)) + ') may be an outlier (Grubbs’ test at 5%, G = ' + gr.G.toFixed(2) + ' above ' + gr.Gcrit.toFixed(2) + '). Check it. Remove it only if you find a reason, such as a misread scale.</p>');
    if (st.n === 1) out.push('<p class="small muted">One reading gives no spread. Add more readings, or change to a single value.</p>');
    return out.join('');
  }

  function bRow(d, inp, b) {
    var e = M.evalInput(calcModel({ formula: '', settings: d.settings, corr: [], inputs: [inp] }).inputs[0]);
    var u = M.typeBu(b, e.x), da = 'data-iid="' + esc(inp.id) + '" data-bid="' + esc(b.id) + '"';
    var aLabel = b.dist === 'norm' ? 'Expanded U' : b.dist === 'std' ? 'Standard uncertainty u' : 'Half-width a (±)';
    return '<li class="bsrc" data-b="' + esc(b.id) + '"><div class="b-top"><input data-f="b" ' + da + ' data-k="name" value="' + esc(b.name) + '" maxlength="120" placeholder="Source, such as resolution or calibration" aria-label="Source">' +
      '<button type="button" class="icon-btn" data-act="b-del" ' + da + ' aria-label="Remove this source" title="Remove">✕</button></div>' +
      '<div class="b-grid"><label><span>Distribution</span><select data-f="b" ' + da + ' data-k="dist">' + DIST_KEYS.map(function (k) {
        return '<option value="' + k + '"' + (b.dist === k ? ' selected' : '') + '>' + esc(M.DISTS[k].name) + '</option>';
      }).join('') + '</select></label>' +
      '<label><span>' + aLabel + (b.pct ? ' (%)' : inp.unit ? ' (' + esc(inp.unit) + ')' : '') + '</span><input class="num-in" type="text" inputmode="decimal" data-f="b" ' + da + ' data-k="a" value="' + niceNum(b.a) + '"></label>' +
      (b.dist === 'norm' ? '<label><span>Coverage factor k</span><input class="num-in" type="text" inputmode="decimal" data-f="b" ' + da + ' data-k="k" value="' + niceNum(b.k) + '"></label>' : '') +
      '<label><span>Degrees of freedom</span><input class="num-in" type="text" inputmode="decimal" data-f="b" ' + da + ' data-k="dof" value="' + niceNum(b.dof) + '" placeholder="∞"></label></div>' +
      (b.dist !== 'std' ? '<label class="check"><input type="checkbox" data-f="b" ' + da + ' data-k="pct"' + (b.pct ? ' checked' : '') + '> Given as a percentage of the value</label>' : '') +
      '<p class="small muted b-u" id="bu-' + esc(b.id) + '">' + bUText(inp, b, u) + '</p></li>';
  }
  function bUText(inp, b, u) {
    if (!isFinite(u)) return '<span class="warn-text">Enter the size of this source.</span>';
    var how = b.dist === 'norm' ? 'U / k' : b.dist === 'std' ? 'as given' : 'a / ' + (b.dist === 'rect' ? '√3' : b.dist === 'tri' ? '√6' : '√2');
    return 'Standard uncertainty ' + how + ' = <b>' + esc(sf(u, 3)) + esc(unitText(inp.unit)) + '</b>';
  }

  function inputSummary(d, inp) {
    var e = M.evalInput(calcModel({ formula: '', settings: d.settings, corr: [], inputs: [inp] }).inputs[0]);
    var val = e.ok && isFinite(e.x) ? esc(est(e.x, e.u)) + (e.u > 0 ? ' ± ' + esc(sf(e.u, 2)) : '') + esc(unitText(inp.unit)) : '<span class="warn-text">' + esc(e.error || 'Needs a value') + '</span>';
    return '<span class="symbox">' + sym(inp.sym) + '</span><span class="rs-main"><strong>' + esc(inp.name || 'No description yet') + '</strong>' +
      '<span class="small rs-val">' + val + '</span></span>';
  }
  function uLine(d, inp) {
    var e = M.evalInput(calcModel({ formula: '', settings: d.settings, corr: [], inputs: [inp] }).inputs[0]);
    if (!e.ok || !isFinite(e.x)) return '<span class="warn-text">' + esc(e.error || 'Needs a value.') + '</span>';
    var parts = e.comps.map(function (c) { return (c.type === 'A' ? 'Type A ' : 'Type B ') + sf(c.u, 2); });
    return 'Estimate <b>' + sym(inp.sym) + ' = ' + esc(est(e.x, e.u)) + esc(unitText(inp.unit)) + '</b>, standard uncertainty <b><var>u</var>(' + sym(inp.sym) + ') = ' + esc(sf(e.u, 3)) + esc(unitText(inp.unit)) + '</b>' +
      (parts.length > 1 ? ' <span class="muted">(√ of the sum of squares of ' + esc(parts.join(', ')) + ')</span>' : '') +
      (isFinite(e.dof) ? ', ν = ' + esc(dofText(e.dof)) : '') + '.';
  }

  function inputBody(d, inp) {
    var a = 'data-iid="' + esc(inp.id) + '"';
    var seg = '<div class="seg" role="group" aria-label="How the value was found">' + [['readings', 'Repeated readings'], ['value', 'Single value']].map(function (m) {
      return '<button type="button" data-act="mode" ' + a + ' data-m="' + m[0] + '" aria-pressed="' + (inp.mode === m[0]) + '">' + m[1] + '</button>';
    }).join('') + '</div>';
    var how = inp.mode === 'readings'
      ? '<label class="field wide">Readings<textarea rows="3" data-f="readings" ' + a + ' placeholder="Type or paste readings, separated by spaces, commas or new lines" spellcheck="false">' + esc(inp.readingsText) + '</textarea></label><div id="rp-' + esc(inp.id) + '">' + readingsPanel(d, inp) + '</div>'
      : '<label class="field">Value' + (inp.unit ? ' (' + esc(inp.unit) + ')' : '') + '<input class="num-in" type="text" inputmode="decimal" data-f="inp" ' + a + ' data-k="value" value="' + niceNum(inp.value) + '"></label>' +
        '<p class="small muted">For a value read once, from a certificate or a handbook, or a correction that is zero but uncertain.</p>';
    return '<div class="form-grid"><label class="field">Description<input data-f="inp" ' + a + ' data-k="name" value="' + esc(inp.name) + '" maxlength="120" placeholder="What this input is"></label>' +
      '<label class="field narrow-field2">Unit<input data-f="inp" ' + a + ' data-k="unit" value="' + esc(inp.unit) + '" maxlength="30"></label></div>' +
      '<p class="lbl">How was it found?</p>' + seg + '<div class="how">' + how + '</div>' +
      '<h3>Other sources of uncertainty (Type B)</h3>' +
      '<ul class="bsrcs">' + inp.B.map(function (b) { return bRow(d, inp, b); }).join('') + '</ul>' +
      (inp.B.length < MAX_B ? '<div class="btn-row quick-add"><span class="small muted">Add:</span>' +
        '<button type="button" class="secondary small-btn" data-act="b-add" ' + a + ' data-q="res">Resolution</button>' +
        '<button type="button" class="secondary small-btn" data-act="b-add" ' + a + ' data-q="cert">Calibration certificate</button>' +
        '<button type="button" class="secondary small-btn" data-act="b-add" ' + a + ' data-q="tol">Tolerance or specification</button>' +
        '<button type="button" class="secondary small-btn" data-act="b-add" ' + a + ' data-q="other">Other</button></div>' : '') +
      '<p class="uline" id="ul-' + esc(inp.id) + '">' + uLine(d, inp) + '</p>';
  }

  function corrCard(d, used) {
    if (used.length < 2) return '';
    var opts = function (val) {
      return used.map(function (i) { return '<option value="' + esc(i.sym) + '"' + (i.sym === val ? ' selected' : '') + '>' + esc(i.sym) + (i.name ? ' · ' + esc(i.name.slice(0, 30)) : '') + '</option>'; }).join('');
    };
    var rows = d.corr.map(function (c) {
      var can = isFinite(pairedR(d, c));
      return '<li class="corr-row"><select data-f="corr" data-cid="' + esc(c.id) + '" data-k="a" aria-label="First input">' + opts(c.a) + '</select>' +
        '<select data-f="corr" data-cid="' + esc(c.id) + '" data-k="b" aria-label="Second input">' + opts(c.b) + '</select>' +
        '<label class="r-in"><span>r</span><input class="num-in" type="text" inputmode="decimal" data-f="corr" data-cid="' + esc(c.id) + '" data-k="r" value="' + niceNum(c.r) + '" aria-label="Correlation coefficient"></label>' +
        (can ? '<button type="button" class="link-btn" data-act="corr-calc" data-cid="' + esc(c.id) + '">From paired readings</button>' : '') +
        '<button type="button" class="icon-btn" data-act="corr-del" data-cid="' + esc(c.id) + '" aria-label="Remove this correlation" title="Remove">✕</button></li>';
    }).join('');
    return '<section class="card"><h2>Correlated inputs <span class="muted small">(optional)</span></h2>' +
      '<p class="muted">Inputs are correlated when they share a cause, such as two readings from the same meter, or readings taken together in sets. Enter the correlation coefficient r, from −1 to 1. Leave this empty when the inputs are independent.</p>' +
      '<ul class="corr-list">' + rows + '</ul>' +
      (d.corr.length < MAX_CORR ? '<button type="button" class="secondary" data-act="corr-add">+ Add a correlation</button>' : '') + '</section>';
  }

  function stepInputs(d) {
    var o = orderedInputs(d);
    var html = '';
    if (!o.p.ok) html += '<div class="card notice"><p>The formula has a problem: ' + esc(o.p.error) + '</p><a class="secondary btn" href="#/m/' + esc(d.id) + '/model">Fix the formula</a></div>';
    html += '<section class="card"><h2>Inputs</h2><p class="muted">For each input, enter repeated readings (Type A) or a single value, then the other sources of uncertainty (Type B). Tap an input to open it.</p>' +
      '<ul class="risk-list">' + o.used.map(function (inp, k) {
        var open = openInputs[inp.id] != null ? openInputs[inp.id] : (k === 0 && o.used.length <= 3);
        return '<li><details class="risk inp" data-inp="' + esc(inp.id) + '"' + (open ? ' open' : '') + '><summary data-sum="' + esc(inp.id) + '">' + inputSummary(d, inp) + '</summary>' +
          '<div class="risk-body">' + inputBody(d, inp) + '</div></details></li>';
      }).join('') + '</ul></section>';
    if (o.unused.length) {
      html += '<section class="card"><h2>No longer in the formula</h2><p class="muted">These inputs are kept in case you put them back. Remove them if you do not need them.</p><ul class="plain">' +
        o.unused.map(function (i) { return '<li><span class="symbox">' + sym(i.sym) + '</span> ' + esc(i.name || '') + ' <button type="button" class="link-btn danger" data-act="inp-del" data-iid="' + esc(i.id) + '">Remove</button></li>'; }).join('') + '</ul></section>';
    }
    html += corrCard(d, o.used);
    return html;
  }

  // ---------- Budget ----------
  function tiles(list) {
    return '<div class="tiles">' + list.map(function (x) {
      return '<div class="tile' + (x.cls ? ' ' + x.cls : '') + '"><span class="tl">' + x.label + '</span><span class="tv">' + x.value + '</span>' + (x.sub ? '<span class="ts">' + x.sub + '</span>' : '') + '</div>';
    }).join('') + '</div>';
  }

  function resultCard(d, b) {
    var r = resultParts(d, b), uy = unitText(d.out.unit);
    return '<section class="card result-card"><p class="eyebrow">Result · GUM uncertainty budget</p>' +
      '<h2 class="big-result">' + r.html + '</h2>' + plainBox(d, b) +
      '<p class="lead-2">Expanded uncertainty with ' + rich(kSentence(d, b)) + ', for a coverage probability of about ' + levelText(b.level) + '.</p>' +
      tiles([
        { label: 'Value', value: esc(est(b.y, b.uc)), sub: esc(d.out.unit || '') },
        { label: 'Standard uncertainty u<sub>c</sub>', value: esc(sf(b.uc, 3)), sub: esc((d.out.unit ? d.out.unit + ' · ' : '') + (isFinite(b.rel) ? relText(b.rel) + ' of the value' : '')) },
        { label: 'Expanded uncertainty U', value: esc(sf(b.U, 3)), sub: esc(d.out.unit || '') },
        { label: 'Coverage factor k', value: b.k.toFixed(2), sub: 'ν<sub>eff</sub> = ' + esc(dofText(b.dofEff)) }
      ]) +
      '<p class="callout statement-text">' + rich(statement(d, b)) + '</p>' +
      '<p class="small muted">Short form: ' + esc(r.concise || '') + ', with the standard uncertainty in brackets in the last digits.' + '</p></section>';
  }

  function conformCard(d, b, forFile) {
    if (!hasSpec(d)) return '';
    var s = d.settings, dec = decisionInfo(M.decision(b.y, b.U, s.specLo, s.specHi)), pc = M.conformNormal(b.y, b.uc, s.specLo, s.specHi);
    return '<section class="card"><h2>Against the specification</h2>' +
      '<p class="lead-2"><span class="chip ' + dec[1] + '">' + dec[0] + '</span> ' + esc(dec[2]) + '</p>' +
      '<p>The specification is ' + esc(specText(d)) + '. The probability that ' + esc(d.out.name ? d.out.name.toLowerCase() : d.out.sym) + ' lies within it is <b>' + pct(pc, pc > 0.999 || pc < 0.001 ? 2 : 1) + '</b> (normal distribution with the GUM value and u<sub>c</sub>).</p>' +
      '<p class="small muted">Decision rule: ILAC G8 with the expanded uncertainty U as the guard band. Conformance probability as in JCGM 106.' + (forFile ? '' : ' The Monte Carlo step gives the same probability without the normal approximation.') + '</p></section>';
  }

  function budgetTable(d, b, forFile) {
    var uy = d.out.unit || '';
    var head = '<tr><th>Source</th><th>Type</th><th class="num">Value or ±a</th><th class="num">Divisor</th><th class="num"><var>u</var>(<var>x<sub>i</sub></var>)</th><th class="num"><var>c<sub>i</sub></var></th><th class="num">|<var>c<sub>i</sub></var>|·<var>u</var><small>' + esc(uy) + '</small></th><th class="num">ν</th><th class="num">Share</th></tr>';
    var body = b.inputs.map(function (x, i) {
      var inp = inpBySym(d, x.sym), u = unitText(inp.unit);
      var rows = '<tr class="grp"><td colspan="9">' + sym(x.sym) + ' = ' + esc(est(x.x, x.u)) + esc(u) + (inp.name ? ' <span class="muted">· ' + esc(inp.name) + '</span>' : '') +
        ' <span class="muted">· <var>u</var> = ' + esc(sf(x.u, 3)) + esc(u) + ', <var>c</var> = ' + esc(sf(x.c, 4)) + '</span></td></tr>';
      x.comps.forEach(function (c) {
        var uyc = Math.abs(x.c) * c.u, share = b.uc > 0 ? uyc * uyc / (b.uc * b.uc) : 0;
        var div = c.type === 'A' ? '√' + c.n : c.dist === 'norm' ? 'k = ' + niceNum(inp.B[c.idx].k) : c.dist === 'std' ? '1' : c.dist === 'rect' ? '√3' : c.dist === 'tri' ? '√6' : '√2';
        var val = c.type === 'A' ? 's = ' + sf(c.sd, 3) : (c.dist === 'norm' ? 'U = ' : c.dist === 'std' ? 'u = ' : '±') + sf(c.a, 3);
        rows += '<tr><td class="src">' + esc(c.type === 'A' ? 'Repeated readings (n = ' + c.n + ')' : c.name) + '</td><td>' + (c.type === 'A' ? 'A' : 'B, ' + esc(M.DISTS[c.dist].name.replace(/ \(.*\)/, '').toLowerCase())) + '</td>' +
          '<td class="num">' + esc(val) + '</td><td class="num">' + esc(div) + '</td><td class="num">' + esc(sf(c.u, 3)) + '</td><td class="num">' + esc(sf(x.c, 3)) + '</td>' +
          '<td class="num">' + esc(sf(uyc, 3)) + '</td><td class="num">' + esc(dofText(c.dof)) + '</td><td class="num">' + pct(share) + '</td></tr>';
      });
      return rows;
    }).join('');
    var corrRows = b.corr.length ? '<tr><td colspan="6">Correlation terms (2 Σ c<sub>i</sub> c<sub>j</sub> u<sub>i</sub> u<sub>j</sub> r<sub>ij</sub>, in variance)</td><td class="num" colspan="3">' + esc(sf(b.covTerm, 3)) + '</td></tr>' : '';
    var foot = corrRows + '<tr class="total"><td colspan="6">Combined standard uncertainty u<sub>c</sub></td><td class="num">' + esc(sf(b.uc, 3)) + '</td><td class="num">' + esc(dofText(b.dofEff)) + '</td><td class="num">' + (b.corr.length ? '' : '100%') + '</td></tr>' +
      '<tr class="total"><td colspan="6">Expanded uncertainty U = k·u<sub>c</sub>, k = ' + b.k.toFixed(2) + ' (' + levelText(b.level) + ')</td><td class="num">' + esc(sf(b.U, 3)) + '</td><td colspan="2"></td></tr>';
    return '<div class="table-wrap"><table class="mini budget"><thead>' + head + '</thead><tbody>' + body + foot + '</tbody></table></div>' +
      '<p class="small muted">Share is each source’s part of the variance u<sub>c</sub>². ν is the degrees of freedom (∞ when a source is taken as exact). ' +
      (b.corr.length ? 'With correlations, the shares do not add up to 100%. For ν<sub>eff</sub>, correlated inputs count as one term with the smallest of their degrees of freedom, so ν<sub>eff</sub> is approximate.' : '') + '</p>';
  }

  function contributions(d, b) {
    var list = b.inputs.map(function (x, i) { return { x: x, i: i }; }).sort(function (p, q) { return q.x.share - p.x.share; });
    var top = list[0];
    var line = top && top.x.share >= 0.5 ? sym(top.x.sym) + ' gives ' + pct(top.x.share, 0) + ' of the variance. A better measurement of ' + sym(top.x.sym) + ' would improve the result most; improving the other inputs would change little.'
      : 'No single input dominates. The result improves only if several inputs are measured better.';
    return '<div class="ranking">' + list.map(function (p, k) {
      var inp = inpBySym(d, p.x.sym);
      return '<div class="rankrow"><span class="nm" title="' + esc(inp.name) + '">' + sym(p.x.sym) + (inp.name ? ' <span class="muted small">' + esc(inp.name) + '</span>' : '') + '</span>' +
        '<span class="bar"><span class="fill s' + ((k % 8) + 1) + '" style="width:' + Math.max(0.5, p.x.share * 100).toFixed(1) + '%"></span></span><span class="val">' + pct(p.x.share, 0) + '</span></div>';
    }).join('') + '</div><p>' + line + '</p>';
  }

  function derivList(d, b) {
    return '<ul class="derivs">' + b.inputs.map(function (x) {
      var txt = X.toText(x.deriv), show = txt.length <= 140;
      return '<li><span class="eqn">∂' + sym(d.out.sym) + '/∂' + sym(x.sym) + (show ? ' = ' + X.toHtml(x.deriv) : '') + ' = <b>' + esc(sf(x.c, 5)) + '</b></span>' +
        (x.cSym ? '' : ' <span class="small muted">(numerical)</span>') + '</li>';
    }).join('') + '</ul><p class="small muted">Found by differentiating the formula and checked against a numerical derivative.</p>';
  }

  function settingsCard(d) {
    var s = d.settings;
    return '<section class="card"><h2>How the result is stated</h2><div class="form-grid">' +
      '<label class="field">Coverage probability<select data-f="level">' + LEVELS.map(function (l) { return '<option value="' + l[0] + '"' + (s.level === l[0] ? ' selected' : '') + '>' + esc(l[1]) + '</option>'; }).join('') + '</select></label>' +
      '<label class="field">Coverage factor k from<select data-f="kMode"><option value="eff"' + (s.kMode === 'eff' ? ' selected' : '') + '>t-distribution with ν_eff (GUM Annex G)</option><option value="normal"' + (s.kMode === 'normal' ? ' selected' : '') + '>Normal distribution</option></select></label>' +
      '<label class="field">Significant digits in the uncertainty<select data-f="sig"><option value="2"' + (s.sig === 2 ? ' selected' : '') + '>Two (GUM)</option><option value="1"' + (s.sig === 1 ? ' selected' : '') + '>One</option></select></label></div></section>';
  }

  function stepBudget(d) {
    var b = budget(d), miss = needBudget(d, b);
    if (miss) return miss + settingsCard(d);
    return resultCard(d, b) + conformCard(d, b) +
      '<section class="card"><h2>Uncertainty budget</h2>' + budgetTable(d, b) + '</section>' +
      '<section class="card"><h2>Which input matters most</h2>' + contributions(d, b) + '</section>' +
      '<details class="card"><summary><h2>Sensitivity coefficients</h2></summary>' + derivList(d, b) + '</details>' +
      settingsCard(d);
  }

  // ---------- Monte Carlo ----------
  function stepMC(d) {
    var s = d.settings, b = budget(d), miss = needBudget(d, b);
    if (miss) return miss;
    return '<section class="card"><h2>Check the result by simulation</h2>' +
      '<p class="muted">Monte Carlo draws every input from its distribution many times and works out the formula each time, with no straight-line approximation (GUM Supplement 1).</p>' +
      '<div class="form-grid"><label class="field">Number of trials<select data-f="runs">' + RUNS.map(function (n) {
        return '<option value="' + n + '"' + (s.runs === n ? ' selected' : '') + '>' + n.toLocaleString('en-US') + '</option>';
      }).join('') + '</select></label>' +
      '<label class="field">Repeated readings drawn from<select data-f="typeA"><option value="t"' + (s.typeA === 't' ? ' selected' : '') + '>t-distribution (Supplement 1)</option><option value="normal"' + (s.typeA === 'normal' ? ' selected' : '') + '>Normal distribution</option></select></label></div>' +
      '<div class="btn-row"><button type="button" class="secondary" data-act="reseed">Run again with new random numbers</button></div></section>' +
      '<div id="mc-out"><div class="card"><p class="muted">Running the simulation…</p></div></div>';
  }

  function runMCInto(d) {
    var el = document.getElementById('mc-out');
    if (!el) return;
    var b = budget(d);
    if (!b.ok) return;
    var go2 = function () {
      if (current.d !== d || current.step !== 'montecarlo') return;
      var t = document.getElementById('mc-out');
      if (t) t.innerHTML = mcHtml(d, false);
    };
    if (mcCache.key === mcKey(d) || d.settings.runs <= 100000) go2();
    else setTimeout(go2, 30);
  }

  function gumDensity(b) {
    var nu = b.dofEff, s = b.uc;
    if (!isFinite(nu) || nu > 1000 || b.model.kMode === 'normal') {
      return function (y) { var z = (y - b.y) / s; return Math.exp(-0.5 * z * z) / (s * Math.sqrt(2 * Math.PI)); };
    }
    // scaled t-distribution with the effective degrees of freedom (scale u_c, as the GUM's k implies)
    var c = Math.exp(M.lnGamma((nu + 1) / 2) - M.lnGamma(nu / 2)) / Math.sqrt(nu * Math.PI);
    return function (y) { var z = (y - b.y) / s; return c * Math.pow(1 + z * z / nu, -(nu + 1) / 2) / s; };
  }

  function mcHtml(d, forFile) {
    var b = budget(d), mc = monteCarlo(d);
    if (!mc) return '';
    var v = mc.val, uy = unitText(d.out.unit), narrow = !forFile && isNarrow(), s = d.settings;
    var worst = pct(v.worst, 1);
    var head = v.pass ? 'Monte Carlo confirms the GUM result.'
      : v.worst <= 0.05 ? 'Monte Carlo agrees closely, but not to the last digit.' : 'Monte Carlo gives a different interval from the GUM result.';
    var lead = v.pass ? 'Both ends of the GUM interval y ± U lie within δ = ' + sf(v.delta, 2) + uy + ' of the Monte Carlo interval, so the GUM result holds to two significant digits of u_c.'
      : 'The ends of the GUM interval differ from the Monte Carlo interval by up to ' + worst + ' of U, more than δ = ' + sf(v.delta, 2) + uy + '. ' +
        (v.worst <= 0.05 ? 'For most purposes the GUM result is fine. Where the last digit matters, quote the Monte Carlo interval.'
          : 'Quote the Monte Carlo interval, which makes no straight-line approximation' + (mc.tUsed && mc.u > 1.03 * b.uc ? ' and allows for the small number of readings' : ' and uses the actual shape of each input’s distribution') + '.' +
            (mc.sym.hi - mc.sym.lo < 0.97 * (v.gumHi - v.gumLo) ? ' Here it is narrower: one evenly spread (rectangular) source dominates, so the result is spread more evenly than the normal curve the GUM assumes, and the GUM interval is on the safe side.'
              : mc.sym.hi - mc.sym.lo > 1.03 * (v.gumHi - v.gumLo) ? ' Here it is wider than the GUM interval.' : ''));
    var p = mc.level, w = mc.sym.hi - mc.sym.lo;
    var hlo = Math.min(mc.sym.lo, v.gumLo) - 0.45 * w, hhi = Math.max(mc.sym.hi, v.gumHi) + 0.45 * w;
    hlo = Math.max(hlo, mc.min); hhi = Math.min(hhi, mc.max);
    var hist = M.histogram(mc.sorted, narrow ? 40 : 70, hlo, hhi);
    var marks = [{ x: v.gumLo, label: 'GUM', cls: 'gum' }, { x: v.gumHi, label: 'GUM', cls: 'gum' }, { x: mc.sym.lo, label: 'MC', cls: 'mcm' }, { x: mc.sym.hi, label: 'MC', cls: 'mcm' }];
    var specShown = (s.specLo != null && s.specLo > hlo && s.specLo < hhi) || (s.specHi != null && s.specHi > hlo && s.specHi < hhi);
    if (s.specLo != null) marks.push({ x: s.specLo, label: 'Lower limit', cls: 'spec' });
    if (s.specHi != null) marks.push({ x: s.specHi, label: 'Upper limit', cls: 'spec' });
    var html = '<section class="card"><p class="eyebrow">Monte Carlo · ' + mc.runs.toLocaleString('en-US') + ' trials</p><h2>' + esc(head) + '</h2><p class="lead-2">' + rich(lead) + '</p>' +
      tiles([
        { label: 'Mean', value: esc(est(mc.mean, mc.u)), sub: esc(d.out.unit || '') },
        { label: 'Standard uncertainty', value: esc(sf(mc.u, 3)), sub: esc('GUM: ' + sf(b.uc, 3)) },
        { label: levelText(p) + ' interval', value: esc(est(mc.sym.lo, mc.u / 10) + ' to ' + est(mc.sym.hi, mc.u / 10)), sub: 'probabilistically symmetric' },
        { label: 'Shortest ' + levelText(p) + ' interval', value: esc(est(mc.shortest.lo, mc.u / 10) + ' to ' + est(mc.shortest.hi, mc.u / 10)), sub: esc('width ' + sf(mc.shortest.hi - mc.shortest.lo, 3)) }
      ]) + '</section>';
    html += '<section class="card"><h2>Distribution of the result</h2><p class="muted small">Bars: Monte Carlo trials. Line: the distribution the GUM result assumes. Markers: the ' + levelText(p) + ' intervals.</p><div class="chart-box">' +
      C.mcHistogram(hist, mc.M, { narrow: narrow, curve: gumDensity(b), marks: marks, xTitle: d.out.sym + (d.out.unit ? ' (' + d.out.unit + ')' : '') }) + '</div>' +
      '<ul class="legend"><li><span class="swatch mcbar"></span>Monte Carlo</li><li><span class="swatch gumline"></span>GUM</li><li><span class="swatch mcmark"></span>Monte Carlo interval</li>' + (specShown ? '<li><span class="swatch specmark"></span>Specification limit</li>' : '') + '</ul></section>';
    var rows = [
      ['Estimate', est(b.y, b.uc / 10), est(mc.mean, b.uc / 10)],
      ['Standard uncertainty', sf(b.uc, 3), sf(mc.u, 3)],
      ['Lower end of the ' + levelText(p) + ' interval', est(v.gumLo, b.uc / 10), est(mc.sym.lo, b.uc / 10)],
      ['Upper end', est(v.gumHi, b.uc / 10), est(mc.sym.hi, b.uc / 10)]
    ];
    html += '<section class="card"><h2>GUM and Monte Carlo side by side</h2><div class="table-wrap"><table class="mini cmp"><thead><tr><th></th><th class="num">GUM</th><th class="num">Monte Carlo</th></tr></thead><tbody>' +
      rows.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td class="num">' + esc(r[1]) + '</td><td class="num">' + esc(r[2]) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<p class="small">Check (Supplement 1, section 8): tolerance δ = ' + esc(sf(v.delta, 2)) + esc(uy) + ' from two significant digits of u<sub>c</sub>; difference at the lower end ' + esc(sf(v.dLow, 2)) + ', at the upper end ' + esc(sf(v.dHigh, 2)) + '. ' +
      (v.pass ? '<span class="ok-text strong">Agrees.</span>' : '<span class="warn-text strong">Does not agree.</span>') +
      (v.precise ? '' : ' The Monte Carlo ends themselves vary by about ' + esc(sf(v.noise, 2)) + ' from run to run' + (s.runs < 1000000 ? ', so 1,000,000 trials would make this check sharper.' : '.')) + '</p>';
    var notes = [];
    if (mc.tUsed) notes.push('Repeated readings are drawn from a t-distribution with n − 1 degrees of freedom, as Supplement 1 says. With few readings this makes the Monte Carlo standard uncertainty larger than u_c; the GUM allows for the same effect through ν_eff and a larger k instead.');
    if (mc.joint) notes.push(mc.jointT ? 'Correlated inputs are drawn together from a multivariate t-distribution with ' + mc.jointT + ' degrees of freedom, with their standard uncertainties and correlations.'
      : 'Correlated inputs are drawn together from a joint normal distribution with their standard uncertainties and correlations.');
    if (mc.bad) notes.push(mc.bad.toLocaleString('en-US') + ' trials gave no number (for example the square root of a negative value) and were left out.');
    notes.push(mc.runs.toLocaleString('en-US') + ' trials' + (forFile ? '' : ' in ' + Math.max(1, Math.round(mc.ms)) + ' ms') + ', random seed ' + s.seed + '.');
    html += '<p class="small muted">' + rich(notes.join(' ')) + '</p></section>';
    if (hasSpec(d)) {
      var pm = M.conformMC(mc.sorted, s.specLo, s.specHi), pn = M.conformNormal(b.y, b.uc, s.specLo, s.specHi);
      html += '<section class="card"><h2>Against the specification</h2><p>' + pct(pm, pm > 0.999 || pm < 0.001 ? 2 : 1) + ' of the trials lie ' + esc(specText(d)) + ' (normal approximation: ' + pct(pn, pn > 0.999 || pn < 0.001 ? 2 : 1) + ').</p></section>';
    }
    return html;
  }

  // ---------- Report ----------
  function reportBody(d) {
    var b = budget(d);
    if (!b.ok) return { ok: false, html: needBudget(d, b) };
    var r = resultParts(d, b), parts = [], s = d.settings;
    parts.push('<header class="r-head"><p class="r-brand">JB Measure uncertainty report</p><h1>' + esc(d.title) + '</h1>' +
      '<p class="muted">' + esc(dateText(new Date().toISOString())) + ' · ' + esc(d.out.name || d.out.sym) + ' · ' + plural(b.inputs.length, 'input', 'inputs') + '</p></header>');
    parts.push('<section><h2>Result</h2><p class="big-result">' + r.html + '</p>' + plainBox(d, b) + '<p class="r-lead">' + rich(statement(d, b)) + '</p>' +
      tiles([
        { label: 'Value', value: esc(est(b.y, b.uc)), sub: esc(d.out.unit || '') }, { label: 'Standard uncertainty u<sub>c</sub>', value: esc(sf(b.uc, 3)), sub: esc(isFinite(b.rel) ? relText(b.rel) + ' relative' : '') },
        { label: 'Expanded uncertainty U', value: esc(sf(b.U, 3)), sub: 'k = ' + b.k.toFixed(2) }, { label: 'Effective degrees of freedom', value: esc(dofText(b.dofEff)), sub: levelText(b.level) + ' coverage' }
      ]) + '</section>');
    if (hasSpec(d)) parts.push(conformCard(d, b, true).replace('<section class="card">', '<section>'));
    parts.push('<section><h2>Model</h2><p class="formula-view">' + sym(d.out.sym) + ' = ' + X.toHtml(b.tree) + '</p>' +
      '<div class="table-wrap"><table class="mini"><thead><tr><th>Input</th><th>Description</th><th>Found from</th><th class="num">Estimate</th><th class="num">Standard uncertainty</th></tr></thead><tbody>' +
      b.inputs.map(function (x) {
        var inp = inpBySym(d, x.sym), u = unitText(inp.unit);
        return '<tr><td>' + sym(x.sym) + '</td><td>' + esc(inp.name || '–') + '</td><td>' + (inp.mode === 'readings' ? plural(x.stats.n, 'reading', 'readings') : 'Single value') + '</td><td class="num">' + esc(est(x.x, x.u)) + esc(u) + '</td><td class="num">' + esc(sf(x.u, 3)) + esc(u) + '</td></tr>';
      }).join('') + '</tbody></table></div></section>');
    var withReadings = b.inputs.filter(function (x) { return x.stats && x.stats.n > 0; });
    if (withReadings.length) {
      parts.push('<section><h2>Repeated readings</h2>' + withReadings.map(function (x) {
        var inp = inpBySym(d, x.sym), st = x.stats, u = unitText(inp.unit), vals = parseReadings(inp.readingsText).vals;
        var gr = st.n >= 3 ? M.grubbs(vals, 0.05) : null;
        return '<p><strong>' + sym(x.sym) + (inp.name ? ', ' + esc(inp.name) : '') + '</strong> (' + esc(inp.unit || 'no unit') + '): ' + esc(vals.join(', ')) + '</p>' +
          '<p class="small">n = ' + st.n + ', mean = ' + esc(est(st.mean, st.sem || 0)) + esc(u) + (st.n > 1 ? ', s = ' + esc(sf(st.sd, 3)) + esc(u) + ', s/√n = ' + esc(sf(st.sem, 3)) + esc(u) + ', ν = ' + (st.n - 1) : '') +
          (gr ? (gr.outlier ? '. Grubbs’ test at 5% flags reading ' + (gr.index + 1) + ' (' + esc(String(gr.value)) + ') as a possible outlier; it is kept.' : '. No outlier by Grubbs’ test at 5%.') : '') + '</p>';
      }).join('') + '</section>');
    }
    parts.push('<section><h2>Uncertainty budget</h2>' + budgetTable(d, b, true) + '</section>');
    if (b.corr.length) {
      parts.push('<section><h2>Correlations</h2><ul class="plain">' + b.corr.map(function (c) {
        return '<li>r(' + sym(b.inputs[c.i].sym) + ', ' + sym(b.inputs[c.j].sym) + ') = ' + esc(String(Math.round(c.r * 1000) / 1000)) + '</li>';
      }).join('') + '</ul></section>');
    }
    parts.push('<section><h2>Which input matters most</h2>' + contributions(d, b) + '</section>');
    parts.push('<section><h2>Sensitivity coefficients</h2>' + derivList(d, b) + '</section>');
    parts.push('<div class="r-sim"><h2 class="r-h">Monte Carlo check (GUM Supplement 1)</h2>' + mcHtml(d, true) + '</div>');
    parts.push('<footer class="r-foot"><p>Made with JB Measure. Methods: GUM (JCGM 100:2008) law of propagation of uncertainty with symbolic sensitivity coefficients, Welch–Satterthwaite effective degrees of freedom and a t-distribution coverage factor; Monte Carlo propagation as in GUM Supplement 1 (JCGM 101:2008)' +
      (hasSpec(d) ? '; conformity as in JCGM 106:2012 and ILAC G8:2019' : '') + '. ' + (d.example ? 'Some readings and sources come from a template and are examples. ' : '') +
      'The result covers only the sources of uncertainty listed.</p></footer>');
    return { ok: true, html: '<article class="report">' + parts.join('') + '</article>' };
  }

  function stepReport(d) {
    var r = reportBody(d);
    if (!r.ok) return r.html;
    return '<div class="btn-row report-actions"><button type="button" class="primary" data-act="report-download">Download report</button>' +
      '<button type="button" class="secondary" data-act="print">Print or save as PDF</button>' +
      '<button type="button" class="secondary" data-act="csv">Download budget (CSV)</button>' +
      '<button type="button" class="secondary" data-act="export">Save measurement as a file</button></div>' +
      '<p class="small muted">The report is a web page you can open on any device, email or print. The CSV opens in Excel or Google Sheets. The measurement file opens again in JB Measure.</p>' +
      r.html;
  }

  var reportCss = null;
  function getReportCss() {
    if (reportCss) return Promise.resolve(reportCss);
    return fetch('css/report.css').then(function (r) { return r.text(); }).then(function (t) { reportCss = t; return t; });
  }

  // The budget as a spreadsheet. Cells that start like a formula get a leading apostrophe.
  function csvText(d) {
    var b = budget(d);
    function cell(v) {
      var s = v == null ? '' : String(v);
      if (/^[=+\-@\t\r]/.test(s) && !/^-?\d/.test(s)) s = "'" + s;
      return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }
    var lines = [['Input', 'Description', 'Unit', 'Estimate', 'Source', 'Type', 'Distribution', 'Value or half-width', 'Standard uncertainty', 'Sensitivity coefficient', 'Contribution |c|u', 'Degrees of freedom', 'Share of variance'].map(cell).join(',')];
    if (b.ok) {
      b.inputs.forEach(function (x) {
        var inp = inpBySym(d, x.sym);
        x.comps.forEach(function (c) {
          var uyc = Math.abs(x.c) * c.u;
          lines.push([x.sym, inp.name, inp.unit, x.x, c.type === 'A' ? 'Repeated readings (n = ' + c.n + ')' : c.name, c.type, c.type === 'A' ? 'Normal (mean of readings)' : M.DISTS[c.dist].name,
            c.type === 'A' ? c.sd : c.a, c.u, x.c, uyc, isFinite(c.dof) ? c.dof : 'inf', b.uc > 0 ? uyc * uyc / (b.uc * b.uc) : ''].map(cell).join(','));
        });
      });
      lines.push('');
      lines.push(['Result', d.out.sym, d.out.unit, b.y].map(cell).join(','));
      lines.push(['Combined standard uncertainty', '', '', b.uc].map(cell).join(','));
      lines.push(['Effective degrees of freedom', '', '', isFinite(b.dofEff) ? b.dofEff : 'inf'].map(cell).join(','));
      lines.push(['Coverage factor k', '', '', b.k].map(cell).join(','));
      lines.push(['Expanded uncertainty U', '', '', b.U].map(cell).join(','));
      lines.push(['Stated result', resultParts(d, b).text].map(cell).join(','));
    }
    return '﻿' + lines.join('\r\n') + '\r\n';
  }

  // ---------- events ----------
  function addB(inp, q) {
    var b = { id: uid(), name: '', dist: 'rect', a: null, k: 2, pct: false, dof: null };
    if (q === 'res') b.name = 'Resolution (half the least count)';
    else if (q === 'cert') { b.name = 'Calibration certificate'; b.dist = 'norm'; }
    else if (q === 'tol') b.name = 'Tolerance or specification';
    inp.B.push(b);
    return b;
  }

  main.addEventListener('click', function (e) {
    var t = e.target.closest('[data-act]');
    if (!t) return;
    var act = t.getAttribute('data-act'), d = current.d;
    if (act === 'new') {
      var tpl = TEMPLATES.find(function (x) { return x.id === t.getAttribute('data-t'); }) || TEMPLATES[TEMPLATES.length - 1];
      var nd = fromTemplate(tpl);
      items.push(nd); save();
      go('#/m/' + nd.id + '/' + (tpl.id === 'custom' ? 'model' : 'budget'));
    } else if (act === 'import') {
      document.getElementById('import-file').click();
    } else if (act === 'delete') {
      var dd = find(t.getAttribute('data-id'));
      if (!dd) return;
      if (confirm('Delete “' + dd.title + '”? This cannot be undone.')) {
        items = items.filter(function (x) { return x.id !== dd.id; }); save();
        toast('Deleted.');
        go('#/');
      }
      closeMenus();
    } else if (act === 'duplicate' && d) {
      var copy = clean(JSON.parse(JSON.stringify(d)));
      copy.id = uid(); copy.title = d.title + ' (copy)'; copy.created = copy.updated = new Date().toISOString();
      items.push(copy); save(); closeMenus();
      toast('Copy made.');
      go('#/m/' + copy.id + '/' + current.step);
    } else if (act === 'export' && d) {
      download(slug(d.title) + '.measurelab.json', JSON.stringify({ app: 'MeasureLab', version: 1, measurement: d }, null, 2), 'application/json');
      closeMenus(); toast('Saved as a file.');
    } else if (act === 'csv' && d) {
      download(slug(d.title) + '-uncertainty-budget.csv', csvText(d), 'text/csv');
      closeMenus(); toast('Budget downloaded.');
    } else if (act === 'hide-example' && d) {
      d.settings.hideExample = true; touch(d);
      var bn = main.querySelector('.example-banner'); if (bn) bn.remove();
    } else if (act === 'mode' && d) {
      var inp = findInp(d, t.getAttribute('data-iid'));
      inp.mode = t.getAttribute('data-m'); touch(d);
      redrawInput(d, inp);
    } else if (act === 'b-add' && d) {
      var inp2 = findInp(d, t.getAttribute('data-iid'));
      if (inp2.B.length >= MAX_B) return;
      var nb = addB(inp2, t.getAttribute('data-q')); touch(d);
      redrawInput(d, inp2);
      var row = main.querySelector('[data-b="' + nb.id + '"] input[data-k="' + (nb.name ? 'a' : 'name') + '"]');
      if (row) row.focus();
    } else if (act === 'b-del' && d) {
      var inp3 = findInp(d, t.getAttribute('data-iid')), bid = t.getAttribute('data-bid');
      inp3.B = inp3.B.filter(function (x) { return x.id !== bid; }); touch(d);
      redrawInput(d, inp3);
    } else if (act === 'inp-del' && d) {
      var iid = t.getAttribute('data-iid');
      d.inputs = d.inputs.filter(function (x) { return x.id !== iid; }); touch(d); renderStep();
    } else if (act === 'corr-add' && d) {
      var used = orderedInputs(d).used;
      if (used.length < 2) return;
      d.corr.push({ id: uid(), a: used[0].sym, b: used[1].sym, r: 0 }); touch(d); renderStep();
    } else if (act === 'corr-del' && d) {
      var cid = t.getAttribute('data-cid');
      d.corr = d.corr.filter(function (x) { return x.id !== cid; }); touch(d); renderStep();
    } else if (act === 'corr-calc' && d) {
      var c = d.corr.find(function (x) { return x.id === t.getAttribute('data-cid'); });
      var rv = pairedR(d, c);
      if (isFinite(rv)) { c.r = Math.round(rv * 1000) / 1000; touch(d); renderStep(); toast('r = ' + c.r + ' from ' + c.a + ' and ' + c.b + ' readings.'); }
    } else if (act === 'reseed' && d) {
      d.settings.seed = Math.floor(Math.random() * 4294967295); touch(d); renderStep();
    } else if (act === 'report-download' && d) {
      var rb = reportBody(d);
      if (!rb.ok) return;
      getReportCss().then(function (css) {
        var doc = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + esc(d.title) + ' · JB Measure report</title><style>body{margin:0;padding:16px 0;background:#f0f2f5}' + css + '</style></head><body>' + rb.html + '</body></html>';
        download(slug(d.title) + '-uncertainty-report.html', doc, 'text/html');
        toast('Report downloaded.');
      }).catch(function () { toast('The report could not be made offline. Try again online once.'); });
    } else if (act === 'print') {
      window.print();
    }
  });

  main.addEventListener('toggle', function (e) {
    var el = e.target;
    if (el.matches && el.matches('details.inp')) openInputs[el.getAttribute('data-inp')] = el.open;
  }, true);

  function closeMenus() { main.querySelectorAll('details.menu[open]').forEach(function (m) { m.open = false; }); }
  document.addEventListener('click', function (e) { if (!e.target.closest('details.menu')) closeMenus(); });

  // Redraw one input's body, keeping it open.
  function redrawInput(d, inp) {
    var det = main.querySelector('details[data-inp="' + inp.id + '"]');
    if (!det) { renderStep(); return; }
    det.querySelector('.risk-body').innerHTML = inputBody(d, inp);
    det.querySelector('summary').innerHTML = inputSummary(d, inp);
  }
  // Update the figures of an input without redrawing what is being typed in.
  function refreshInput(d, inp, withReadings) {
    var sm = main.querySelector('summary[data-sum="' + inp.id + '"]');
    if (sm) sm.innerHTML = inputSummary(d, inp);
    var ul = document.getElementById('ul-' + inp.id);
    if (ul) ul.innerHTML = uLine(d, inp);
    if (withReadings) { var rp = document.getElementById('rp-' + inp.id); if (rp) rp.innerHTML = readingsPanel(d, inp); }
    var e = M.evalInput(calcModel({ formula: '', settings: d.settings, corr: [], inputs: [inp] }).inputs[0]);
    inp.B.forEach(function (b) { var el = document.getElementById('bu-' + b.id); if (el) el.innerHTML = bUText(inp, b, M.typeBu(b, e.x)); });
  }

  function setBad(t, bad) { t.classList.toggle('bad', !!bad); }
  var readTimer = null;

  main.addEventListener('input', function (e) {
    var t = e.target, f = t.getAttribute('data-f'), d = current.d;
    if (!f || !d) return;
    var k = t.getAttribute('data-k');
    if (f === 'title') { d.title = t.value.slice(0, 120) || 'Untitled measurement'; document.title = d.title + ' · JB Measure'; touch(d); return; }
    if (f === 'out-name') { d.out.name = t.value.slice(0, 120); touch(d); return; }
    if (f === 'out-unit') { d.out.unit = t.value.slice(0, 30); touch(d); return; }
    if (f === 'out-sym') {
      d.out.sym = t.value.trim().slice(0, 20) || 'y'; touch(d);
      var lhs = document.getElementById('f-lhs'); if (lhs) lhs.innerHTML = sym(d.out.sym) + ' =';
      var fv = document.getElementById('f-view'); if (fv) fv.innerHTML = formulaPreview(d);
      return;
    }
    if (f === 'formula') {
      d.formula = t.value.slice(0, 500);
      var sres = syncInputs(d);
      touch(d);
      setBad(t, !sres.p.ok && t.value.trim() !== '');
      document.getElementById('f-view').innerHTML = formulaPreview(d);
      document.getElementById('f-inputs').innerHTML = inputListHtml(d);
      return;
    }
    if (f === 'specLo' || f === 'specHi') {
      var sv = parseNum(t.value);
      setBad(t, Number.isNaN(sv));
      if (!Number.isNaN(sv)) { d.settings[f] = sv; touch(d); }
      return;
    }
    if (f === 'inp') {
      var inp = findInp(d, t.getAttribute('data-iid'));
      if (k === 'name') inp.name = t.value.slice(0, 120);
      else if (k === 'unit') inp.unit = t.value.slice(0, 30);
      else if (k === 'value') { var v = parseNum(t.value); setBad(t, Number.isNaN(v)); if (Number.isNaN(v)) return; inp.value = v; }
      touch(d); refreshInput(d, inp, false);
      return;
    }
    if (f === 'readings') {
      var inp2 = findInp(d, t.getAttribute('data-iid'));
      inp2.readingsText = t.value.slice(0, 20000); touch(d);
      clearTimeout(readTimer);
      readTimer = setTimeout(function () { refreshInput(d, inp2, true); }, 200);
      return;
    }
    if (f === 'b') {
      var inp3 = findInp(d, t.getAttribute('data-iid')), b = inp3.B.find(function (x) { return x.id === t.getAttribute('data-bid'); });
      if (!b) return;
      if (k === 'name') b.name = t.value.slice(0, 120);
      else if (k === 'a' || k === 'k' || k === 'dof') {
        var bv = parseNum(t.value);
        var ok = !Number.isNaN(bv) && (bv == null || bv >= 0) && !(k === 'k' && bv === 0);
        setBad(t, !ok);
        if (!ok) return;
        b[k] = k === 'dof' ? (bv > 0 ? bv : null) : (k === 'k' ? (bv || 2) : bv);
      } else return;
      touch(d); refreshInput(d, inp3, false);
      return;
    }
    if (f === 'corr' && k === 'r') {
      var c = d.corr.find(function (x) { return x.id === t.getAttribute('data-cid'); }), rv = parseNum(t.value);
      var okr = rv != null && !Number.isNaN(rv) && rv >= -1 && rv <= 1;
      setBad(t, !okr && t.value.trim() !== '');
      if (okr) { c.r = rv; touch(d); }
    }
  });

  main.addEventListener('change', function (e) {
    var t = e.target, f = t.getAttribute('data-f'), d = current.d;
    if (!f || !d) return;
    var k = t.getAttribute('data-k');
    if (f === 'b' && (k === 'dist' || k === 'pct')) {
      var inp = findInp(d, t.getAttribute('data-iid')), b = inp.B.find(function (x) { return x.id === t.getAttribute('data-bid'); });
      if (k === 'dist') { b.dist = t.value; if (b.dist === 'std') b.pct = false; } else b.pct = t.checked;
      touch(d); redrawInput(d, inp);
    } else if (f === 'corr' && (k === 'a' || k === 'b')) {
      var c = d.corr.find(function (x) { return x.id === t.getAttribute('data-cid'); });
      c[k] = t.value; touch(d); renderStep();
    } else if (f === 'level' || f === 'runs') {
      d.settings[f] = Number(t.value); touch(d); renderStep();
    } else if (f === 'sig') {
      d.settings.sig = Number(t.value) === 1 ? 1 : 2; touch(d); renderStep();
    } else if (f === 'kMode' || f === 'typeA') {
      d.settings[f] = t.value; touch(d); renderStep();
    } else if (f === 'formula' && current.step === 'model') {
      // tidy: show the inputs list again once typing stops
      document.getElementById('f-inputs').innerHTML = inputListHtml(d);
    }
  });

  // Open a measurement file.
  document.getElementById('import-file').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 3000000) { toast('That file is too large to be a measurement file.'); return; }
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(reader.result);
        var d = clean(data && data.measurement ? data.measurement : data);
        if (!d) throw new Error('bad');
        if (find(d.id)) d.id = uid();
        items.push(d); save();
        toast('Opened “' + d.title + '”.');
        go('#/m/' + d.id + '/' + (budget(d).ok ? 'budget' : 'model'));
      } catch (err) { toast('That file is not a JB Measure measurement.'); }
    };
    reader.readAsText(file);
  });

  // ---------- theme ----------
  var themeBtn = document.getElementById('theme');
  function applyTheme(t) {
    if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t);
    else document.documentElement.removeAttribute('data-theme');
    themeBtn.textContent = t === 'light' ? 'Light' : t === 'dark' ? 'Dark' : 'Auto';
    themeBtn.setAttribute('aria-label', 'Theme: ' + themeBtn.textContent + '. Change theme');
  }
  themeBtn.addEventListener('click', function () {
    var cur = localStorage.getItem('ml-theme') || 'auto';
    var next = cur === 'auto' ? 'light' : cur === 'light' ? 'dark' : 'auto';
    try { localStorage.setItem('ml-theme', next); } catch (e) {}
    applyTheme(next);
  });
  applyTheme(localStorage.getItem('ml-theme') || 'auto');

  // ---------- install ----------
  var installPrompt = null;
  var workerReady = !('serviceWorker' in navigator);
  var ua = navigator.userAgent || '';
  var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function isInstalled() {
    return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  }
  function refreshInstall() {
    var can = !isInstalled() && ((installPrompt !== null && workerReady) || isIOS);
    var banner = document.getElementById('install-banner'), top = document.getElementById('install-top');
    if (banner) banner.hidden = !can;
    if (top) top.hidden = !can || !!banner;
  }
  function startInstall() {
    if (installPrompt) {
      var p = installPrompt;
      p.prompt();
      p.userChoice.then(function (c) { if (c && c.outcome === 'accepted') installPrompt = null; refreshInstall(); });
      return;
    }
    if (isIOS) {
      var dlg = document.getElementById('ios-install');
      if (dlg && dlg.showModal) dlg.showModal(); else alert('To install: tap Share, then Add to Home Screen.');
    }
  }
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); installPrompt = e; refreshInstall(); });
  window.addEventListener('appinstalled', function () { installPrompt = null; refreshInstall(); });
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (t && (t.id === 'install-main' || t.id === 'install-top')) startInstall();
  });
  window.addEventListener('hashchange', function () { refreshInstall(); });

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(function () {});
    navigator.serviceWorker.ready.then(function () { workerReady = true; refreshInstall(); });
  }

  // Redraw charts when the screen width crosses the phone size.
  var wasNarrow = isNarrow();
  window.addEventListener('resize', function () {
    if (isNarrow() !== wasNarrow) { wasNarrow = isNarrow(); if (current.d && (current.step === 'montecarlo' || current.step === 'inputs')) renderStep(); }
  });

  window.addEventListener('hashchange', route);
  route();
})();
