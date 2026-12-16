/* MeasureLab charts: small SVG builders that return markup (no chart library). */
(function (root) {
  'use strict';

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function f1(v) { return (Math.round(v * 10) / 10).toFixed(1); }

  // Tidy tick values covering lo..hi.
  function ticks(lo, hi, n) {
    var span = hi - lo;
    if (!(span > 0)) return { step: 1, list: [lo] };
    var raw = span / (n || 5), p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p;
    var step = (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
    var list = [], start = Math.ceil(lo / step - 1e-9) * step;
    for (var v = start; v <= hi + step * 1e-9; v += step) list.push(Math.abs(v) < step * 1e-9 ? 0 : v);
    return { step: step, list: list };
  }
  function tickText(v, step) {
    var dec = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
    if (step === 2.5 * Math.pow(10, Math.floor(Math.log10(step)))) dec++;
    if (Math.abs(v) >= 1e6 || (Math.abs(v) < 1e-4 && v !== 0)) return v.toExponential(Math.min(4, Math.max(0, Math.round(Math.log10(Math.abs(v) / step)))));
    return v.toFixed(Math.min(10, dec));
  }

  function frame(o) {
    var narrow = !!o.narrow;
    var W = narrow ? 360 : 640, H = o.h || (narrow ? 250 : 290), L = o.left != null ? o.left : (narrow ? 46 : 56), R = 16, T = 20, B = 44;
    return { W: W, H: H, L: L, R: R, T: T, B: B, pw: W - L - R, ph: H - T - B, narrow: narrow };
  }
  function xAxis(out, fr, lo, hi, title) {
    var tk = ticks(lo, hi, fr.narrow ? 4 : 6);
    tk.list.forEach(function (v) {
      var x = fr.L + (v - lo) / (hi - lo) * fr.pw;
      out.push('<line class="grid" x1="' + f1(x) + '" x2="' + f1(x) + '" y1="' + fr.T + '" y2="' + (fr.T + fr.ph) + '"/>');
      out.push('<text class="tick" x="' + f1(x) + '" y="' + (fr.H - fr.B + 16) + '" text-anchor="middle">' + esc(tickText(v, tk.step)) + '</text>');
    });
    if (title) out.push('<text class="axis-title" x="' + f1(fr.L + fr.pw / 2) + '" y="' + (fr.H - 6) + '" text-anchor="middle">' + esc(title) + '</text>');
  }

  // Repeated readings as dots, with the mean and one standard deviation either side.
  function dotPlot(xs, st, opts) {
    opts = opts || {};
    var fr = frame({ narrow: opts.narrow, h: opts.narrow ? 120 : 130, left: 14 });
    var lo = Math.min(st.min, st.mean - st.sd), hi = Math.max(st.max, st.mean + st.sd);
    var pad = (hi - lo) * 0.08 || Math.abs(st.mean) * 0.01 || 1;
    lo -= pad; hi += pad;
    function X(v) { return fr.L + (v - lo) / (hi - lo) * fr.pw; }
    var out = ['<svg class="chart dots" viewBox="0 0 ' + fr.W + ' ' + fr.H + '" role="img" aria-label="' + esc(opts.label || 'Readings') + '">'];
    xAxis(out, fr, lo, hi, opts.unit ? 'Reading (' + opts.unit + ')' : 'Reading');
    var base = fr.T + fr.ph - 8;
    if (st.n > 1) {
      out.push('<rect class="sdband" x="' + f1(X(st.mean - st.sd)) + '" y="' + fr.T + '" width="' + f1(X(st.mean + st.sd) - X(st.mean - st.sd)) + '" height="' + fr.ph + '"><title>Mean ± one standard deviation</title></rect>');
    }
    out.push('<line class="meanline" x1="' + f1(X(st.mean)) + '" x2="' + f1(X(st.mean)) + '" y1="' + fr.T + '" y2="' + (fr.T + fr.ph) + '"/>');
    out.push('<text class="tick strong" x="' + f1(X(st.mean)) + '" y="' + (fr.T - 6) + '" text-anchor="middle">mean</text>');
    // stack readings that fall on the same spot
    var used = {};
    xs.forEach(function (v, i) {
      var px = X(v), key = Math.round(px / 9), lvl = used[key] || 0;
      used[key] = lvl + 1;
      var cy = base - lvl * 10;
      out.push('<circle class="dot' + (opts.flag === i ? ' flagged' : '') + '" cx="' + f1(px) + '" cy="' + f1(Math.max(fr.T + 4, cy)) + '" r="4.5"><title>Reading ' + (i + 1) + ': ' + esc(v) + '</title></circle>');
    });
    out.push('</svg>');
    return out.join('');
  }

  // Monte Carlo histogram with the GUM distribution drawn over it and interval markers.
  // h: {counts, lo, hi, width}, total: number of values, curve: function(y) -> density, marks: [{x, label, cls}]
  function mcHistogram(h, total, opts) {
    opts = opts || {};
    var fr = frame(opts), bins = h.counts.length, maxd = 0, i;
    var dens = h.counts.map(function (c) { return c / total / h.width; });
    dens.forEach(function (d) { maxd = Math.max(maxd, d); });
    var curvePts = [];
    if (opts.curve) {
      for (i = 0; i <= 160; i++) {
        var yv = h.lo + (h.hi - h.lo) * i / 160, dv = opts.curve(yv);
        curvePts.push([yv, dv]); maxd = Math.max(maxd, dv);
      }
    }
    var yTop = maxd * 1.12 || 1;
    function X(v) { return fr.L + (v - h.lo) / (h.hi - h.lo) * fr.pw; }
    function Y(d) { return fr.T + fr.ph * (1 - d / yTop); }
    var out = ['<svg class="chart" viewBox="0 0 ' + fr.W + ' ' + fr.H + '" role="img" aria-label="' + esc(opts.label || 'Distribution of the result from Monte Carlo') + '">'];
    xAxis(out, fr, h.lo, h.hi, opts.xTitle);
    out.push('<line class="grid" x1="' + fr.L + '" x2="' + (fr.W - fr.R) + '" y1="' + (fr.T + fr.ph) + '" y2="' + (fr.T + fr.ph) + '"/>');
    var bw = fr.pw / bins;
    out.push('<g class="mcbars">');
    dens.forEach(function (d, k) {
      if (d <= 0) return;
      var y0 = Y(d);
      out.push('<rect class="hbar" x="' + f1(fr.L + k * bw) + '" y="' + f1(y0) + '" width="' + f1(Math.max(0.5, bw - (bins > 60 ? 0 : 1))) + '" height="' + f1(fr.T + fr.ph - y0) + '"/>');
    });
    out.push('</g>');
    if (curvePts.length) {
      out.push('<path class="gumcurve" d="' + curvePts.map(function (p, k) { return (k ? 'L' : 'M') + f1(X(p[0])) + ' ' + f1(Y(p[1])); }).join(' ') + '"><title>GUM result</title></path>');
    }
    var placed = [];
    (opts.marks || []).forEach(function (m) {
      if (!(m.x >= h.lo && m.x <= h.hi)) return;
      var x = X(m.x);
      out.push('<line class="mark ' + (m.cls || '') + '" x1="' + f1(x) + '" x2="' + f1(x) + '" y1="' + fr.T + '" y2="' + (fr.T + fr.ph) + '"/>');
      if (m.label) {
        var row = 0;
        while (placed.some(function (p) { return p.row === row && Math.abs(p.x - x) < 70; })) row++;
        placed.push({ x: x, row: row });
        var anchor = x > fr.L + fr.pw * 0.8 ? 'end' : x < fr.L + fr.pw * 0.2 ? 'start' : 'middle';
        out.push('<text class="tick mk ' + (m.cls || '') + '" x="' + f1(x) + '" y="' + (fr.T - 6 + row * 13) + '" text-anchor="' + anchor + '">' + esc(m.label) + '</text>');
      }
    });
    out.push('</svg>');
    return out.join('');
  }

  root.MLCharts = { dotPlot: dotPlot, mcHistogram: mcHistogram, ticks: ticks, esc: esc };
})(typeof self !== 'undefined' ? self : this);
