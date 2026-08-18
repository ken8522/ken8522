/* Hand-built SVG charts.

   Design rules applied throughout: thin marks, 2px lines, a 2px surface gap
   between adjacent fills, recessive grid and axes, selective direct labels
   (never a number on every point), and a hover tooltip on every plotted form.
   Colours come from CSS custom properties so light and dark both work. */

const Charts = (function () {
  'use strict';

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const hit = (title, val) => 'class="ct-hit" data-t="' + esc(title) + '" data-v="' + esc(val) + '"';

  /* ---------- Progress ring (calories remaining) ---------- */
  function ring(opts) {
    const size = opts.size || 168, sw = opts.stroke || 14;
    const r = (size - sw) / 2, cx = size / 2, cy = size / 2;
    const circ = 2 * Math.PI * r;
    const pct = Math.max(0, Math.min(1, opts.value / Math.max(1, opts.max)));
    const over = opts.value > opts.max;
    const color = over ? 'var(--critical)' : (opts.color || 'var(--accent)');
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="' + esc(opts.aria || 'Progress') + '">' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="var(--track)" stroke-width="' + sw + '"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="' + sw + '"' +
        ' stroke-dasharray="' + (circ * pct) + ' ' + circ + '" stroke-linecap="round"' +
        ' transform="rotate(-90 ' + cx + ' ' + cy + ')"/>' +
      '<text x="' + cx + '" y="' + (cy - 4) + '" text-anchor="middle" class="ring-num">' + esc(opts.centerValue) + '</text>' +
      '<text x="' + cx + '" y="' + (cy + 16) + '" text-anchor="middle" class="ring-lbl">' + esc(opts.centerLabel) + '</text>' +
      (opts.subLabel ? '<text x="' + cx + '" y="' + (cy + 34) + '" text-anchor="middle" class="ring-sub">' + esc(opts.subLabel) + '</text>' : '') +
      '</svg>';
  }

  /* ---------- Donut (macro split) ---------- */
  function donut(opts) {
    const size = opts.size || 150, cx = size / 2, cy = size / 2;
    const rOut = size / 2 - 6, rIn = rOut - (opts.thickness || 22);
    const parts = (opts.parts || []).filter(p => p.value > 0);
    const total = parts.reduce((s, p) => s + p.value, 0);
    let svg = '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="' + esc(opts.aria || 'Breakdown') + '">';
    if (total <= 0) {
      svg += '<circle cx="' + cx + '" cy="' + cy + '" r="' + ((rOut + rIn) / 2) + '" fill="none" stroke="var(--track)" stroke-width="' + (rOut - rIn) + '"/>';
    } else {
      let a0 = -Math.PI / 2;
      parts.forEach(p => {
        const a1 = a0 + (p.value / total) * Math.PI * 2;
        svg += slice(cx, cy, rIn, rOut, a0, a1, p.color, p.label, p.display || Math.round(p.value / total * 100) + '%');
        a0 = a1;
      });
    }
    if (opts.centerValue != null) {
      svg += '<text x="' + cx + '" y="' + (cy - 2) + '" text-anchor="middle" class="ring-num">' + esc(opts.centerValue) + '</text>';
      svg += '<text x="' + cx + '" y="' + (cy + 16) + '" text-anchor="middle" class="ring-lbl">' + esc(opts.centerLabel || '') + '</text>';
    }
    return svg + '</svg>';
  }

  function slice(cx, cy, rIn, rOut, a0, a1, color, label, val) {
    if (a1 - a0 >= Math.PI * 2 - 0.0001) {
      return '<circle cx="' + cx + '" cy="' + cy + '" r="' + ((rOut + rIn) / 2) + '" fill="none" stroke="' + color + '" stroke-width="' + (rOut - rIn) + '" ' + hit(label, val) + '/>';
    }
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const pt = (r, a) => (cx + r * Math.cos(a)).toFixed(2) + ',' + (cy + r * Math.sin(a)).toFixed(2);
    return '<path d="M ' + pt(rOut, a0) + ' A ' + rOut + ' ' + rOut + ' 0 ' + large + ' 1 ' + pt(rOut, a1) +
      ' L ' + pt(rIn, a1) + ' A ' + rIn + ' ' + rIn + ' 0 ' + large + ' 0 ' + pt(rIn, a0) + ' Z" ' +
      'fill="' + color + '" stroke="var(--surface-1)" stroke-width="2" ' + hit(label, val) + '/>';
  }

  /* ---------- Horizontal stacked bar (macro composition) ---------- */
  function stackedBar(parts, height) {
    const h = height || 8;
    const total = parts.reduce((s, p) => s + p.value, 0);
    if (total <= 0) return '<div class="stack-empty" style="height:' + h + 'px"></div>';
    let html = '<div class="stack" style="height:' + h + 'px">';
    parts.forEach(p => {
      if (p.value <= 0) return;
      html += '<span style="width:' + (p.value / total * 100) + '%;background:' + p.color + '" title="' + esc(p.label) + '"></span>';
    });
    return html + '</div>';
  }

  /* ---------- Vertical bars over days ---------- */
  function bars(opts) {
    const data = opts.data;                    // [{label, value, sub}]
    const W = opts.width || 640, H = opts.height || 200;
    const padL = opts.padL == null ? 44 : opts.padL, padR = 14, padT = 12, padB = 26;
    const goal = opts.goal;
    const maxVal = Math.max(goal ? goal * 1.15 : 0, ...data.map(d => d.value), 10);
    const innerW = W - padL - padR;
    const step = innerW / Math.max(1, data.length);
    const bw = Math.min(opts.barWidth || 26, step - 5);
    const Y = v => padT + (1 - v / maxVal) * (H - padT - padB);

    let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" class="chart-svg" role="img" aria-label="' + esc(opts.aria || 'Daily values') + '">';
    for (let i = 0; i <= 3; i++) {
      const v = maxVal * i / 3, y = Y(v);
      svg += '<line x1="' + padL + '" y1="' + y + '" x2="' + (W - padR) + '" y2="' + y + '" stroke="var(--grid)" stroke-width="1"/>';
      svg += '<text x="' + (padL - 8) + '" y="' + (y + 4) + '" text-anchor="end" class="ax">' + fmtNum(v) + '</text>';
    }
    if (goal) {
      svg += '<line x1="' + padL + '" y1="' + Y(goal) + '" x2="' + (W - padR) + '" y2="' + Y(goal) + '" stroke="var(--muted)" stroke-width="1" stroke-dasharray="5,4"/>';
      svg += '<text x="' + (W - padR) + '" y="' + (Y(goal) - 5) + '" text-anchor="end" class="ax">goal ' + fmtNum(goal) + '</text>';
    }
    data.forEach((d, i) => {
      const x = padL + i * step + (step - bw) / 2;
      const y = Y(d.value), base = H - padB;
      const color = d.color || (goal && d.value > goal ? 'var(--critical)' : 'var(--accent)');
      if (d.value > 0) {
        const h = Math.max(2, base - y), rr = Math.min(4, h);
        svg += '<path d="M ' + x + ' ' + base + ' L ' + x + ' ' + (y + rr) + ' Q ' + x + ' ' + y + ' ' + (x + rr) + ' ' + y +
          ' L ' + (x + bw - rr) + ' ' + y + ' Q ' + (x + bw) + ' ' + y + ' ' + (x + bw) + ' ' + (y + rr) +
          ' L ' + (x + bw) + ' ' + base + ' Z" fill="' + color + '" ' + hit(d.label, d.sub || fmtNum(d.value)) + '/>';
      } else {
        svg += '<rect x="' + x + '" y="' + (base - 2) + '" width="' + bw + '" height="2" fill="var(--track)" ' + hit(d.label, 'not logged') + '/>';
      }
      if (data.length <= 10 || i % Math.ceil(data.length / 7) === 0) {
        svg += '<text x="' + (x + bw / 2) + '" y="' + (H - 8) + '" text-anchor="middle" class="ax">' + esc(d.tick || d.label) + '</text>';
      }
    });
    return svg + '</svg>';
  }

  /* ---------- Line chart with optional overlay series ---------- */
  function line(opts) {
    const W = opts.width || 640, H = opts.height || 220;
    const padL = 46, padR = 16, padT = 14, padB = 26;
    const pts = opts.data;                     // [{label, value|null}]
    const overlay = opts.overlay;              // [value|null] same length
    const vals = pts.map(p => p.value).filter(v => v != null);
    if (vals.length < 2) return '<p class="muted pad">' + esc(opts.emptyText || 'Not enough data yet.') + '</p>';
    let lo = Math.min(...vals), hi = Math.max(...vals);
    if (overlay) overlay.filter(v => v != null).forEach(v => { lo = Math.min(lo, v); hi = Math.max(hi, v); });
    if (opts.goalLine != null) { lo = Math.min(lo, opts.goalLine); hi = Math.max(hi, opts.goalLine); }
    const pad = Math.max(0.4, (hi - lo) * 0.18);
    lo -= pad; hi += pad;
    const X = i => padL + (i / Math.max(1, pts.length - 1)) * (W - padL - padR);
    const Y = v => padT + (hi - v) / (hi - lo) * (H - padT - padB);

    let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" class="chart-svg" role="img" aria-label="' + esc(opts.aria || 'Trend') + '">';
    for (let i = 0; i <= 3; i++) {
      const v = lo + (hi - lo) * i / 3, y = Y(v);
      svg += '<line x1="' + padL + '" y1="' + y + '" x2="' + (W - padR) + '" y2="' + y + '" stroke="var(--grid)" stroke-width="1"/>';
      svg += '<text x="' + (padL - 8) + '" y="' + (y + 4) + '" text-anchor="end" class="ax">' + v.toFixed(opts.decimals == null ? 1 : opts.decimals) + '</text>';
    }
    if (opts.goalLine != null) {
      svg += '<line x1="' + padL + '" y1="' + Y(opts.goalLine) + '" x2="' + (W - padR) + '" y2="' + Y(opts.goalLine) +
        '" stroke="var(--series-4)" stroke-width="1" stroke-dasharray="5,4"/>' +
        '<text x="' + (W - padR) + '" y="' + (Y(opts.goalLine) - 5) + '" text-anchor="end" class="ax">' + esc(opts.goalLabel || 'goal') + '</text>';
    }
    // 7-day average underneath the raw series
    if (overlay) {
      const seg = [];
      overlay.forEach((v, i) => { if (v != null) seg.push(X(i).toFixed(1) + ',' + Y(v).toFixed(1)); });
      if (seg.length > 1) svg += '<polyline points="' + seg.join(' ') + '" fill="none" stroke="var(--series-2)" stroke-width="2" stroke-linejoin="round" opacity="0.95"/>';
    }
    // raw series, broken across gaps
    let run = [];
    const flush = () => {
      if (run.length > 1) svg += '<polyline points="' + run.join(' ') + '" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
      run = [];
    };
    pts.forEach((p, i) => { if (p.value == null) flush(); else run.push(X(i).toFixed(1) + ',' + Y(p.value).toFixed(1)); });
    flush();
    pts.forEach((p, i) => {
      if (p.value == null) return;
      const x = X(i), y = Y(p.value);
      svg += '<circle cx="' + x + '" cy="' + y + '" r="3" fill="var(--accent)" stroke="var(--surface-1)" stroke-width="2"/>';
      svg += '<circle cx="' + x + '" cy="' + y + '" r="11" fill="transparent" ' + hit(p.label, p.display || p.value) + '/>';
    });
    [0, pts.length - 1].forEach(i => {
      svg += '<text x="' + X(i) + '" y="' + (H - 7) + '" text-anchor="' + (i === 0 ? 'start' : 'end') + '" class="ax">' + esc(pts[i].tick || pts[i].label) + '</text>';
    });
    return svg + '</svg>';
  }

  /* ---------- Sparkline ---------- */
  function sparkline(values, w, h) {
    const vals = values.filter(v => v != null);
    if (vals.length < 2) return '';
    const W = w || 90, H = h || 24;
    const lo = Math.min(...vals), hi = Math.max(...vals);
    const span = hi - lo || 1;
    const pts = values.map((v, i) => v == null ? null :
      ((i / (values.length - 1)) * W).toFixed(1) + ',' + (H - ((v - lo) / span) * H).toFixed(1)).filter(Boolean);
    return '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" class="spark">' +
      '<polyline points="' + pts.join(' ') + '" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round"/></svg>';
  }

  /* ---------- Consistency heat strip ---------- */
  function heatStrip(days) {           // [{date, level 0-3, label}]
    const cell = 15, gap = 3, perRow = 14;
    const rows = Math.ceil(days.length / perRow);
    const W = perRow * (cell + gap), H = rows * (cell + gap);
    let svg = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Logging consistency">';
    days.forEach((d, i) => {
      const x = (i % perRow) * (cell + gap), y = Math.floor(i / perRow) * (cell + gap);
      const fill = ['var(--track)', 'var(--heat-1)', 'var(--heat-2)', 'var(--heat-3)'][d.level] || 'var(--track)';
      svg += '<rect x="' + x + '" y="' + y + '" width="' + cell + '" height="' + cell + '" rx="3" fill="' + fill + '" ' + hit(d.label, d.sub || '') + '/>';
    });
    return svg + '</svg>';
  }

  /* ---------- Shared tooltip ---------- */
  function bindTips(root) {
    const tip = document.getElementById('chartTip');
    if (!tip) return;
    root.querySelectorAll('.ct-hit').forEach(el => {
      el.addEventListener('mousemove', ev => {
        tip.innerHTML = '<div class="tip-title"></div><div class="tip-val"></div>';
        tip.querySelector('.tip-title').textContent = el.dataset.t;
        tip.querySelector('.tip-val').textContent = el.dataset.v;
        tip.hidden = false;
        const w = tip.offsetWidth || 160;
        let x = ev.clientX + 14;
        if (x + w > window.innerWidth - 8) x = ev.clientX - w - 14;
        tip.style.left = Math.max(8, x) + 'px';
        tip.style.top = Math.min(window.innerHeight - 60, ev.clientY + 14) + 'px';
      });
      el.addEventListener('mouseleave', () => { tip.hidden = true; });
    });
  }

  return { ring, donut, stackedBar, bars, line, sparkline, heatStrip, bindTips };
})();
