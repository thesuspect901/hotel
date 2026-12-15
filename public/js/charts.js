// Мінімалістичні SVG-графіки без зовнішніх бібліотек (стовпчиковий, горизонтальний, кругова діаграма).
const COLORS = ['#1f3b2d', '#c39a4e', '#2f5d8a', '#7a9e7e', '#b4423a', '#8a6fb0', '#d08c3d', '#4a8c8c'];
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const fmt = (v) => Number(v).toLocaleString('uk-UA', { maximumFractionDigits: 1 });

/** «Кругле» значення верхньої межі осі (1, 2, 2.5, 5 × 10ⁿ). */
function niceMax(v) {
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map((k) => k * p).find((x) => x >= v);
}

export function barChart({ labels, values, unit = '', max }) {
  const W = 900; const H = 300; const P = { l: 84, r: 16, t: 20, b: 46 };
  const top = max || niceMax(Math.max(1, ...values) * 1.1);
  const bw = (W - P.l - P.r) / labels.length;
  const y = (v) => H - P.b - (v / top) * (H - P.t - P.b);
  const ticks = [0, .25, .5, .75, 1].map((k) => k * top);
  return `<svg viewBox="0 0 ${W} ${H}" role="img">
    ${ticks.map((t) => `<line x1="${P.l}" x2="${W - P.r}" y1="${y(t)}" y2="${y(t)}" stroke="#e3ded4"/>
      <text x="${P.l - 8}" y="${y(t) + 4}" text-anchor="end" font-size="11" fill="#6b746f">${fmt(t)}</text>`).join('')}
    ${values.map((v, i) => `
      <rect x="${P.l + i * bw + bw * 0.18}" y="${y(v)}" width="${bw * 0.64}" height="${H - P.b - y(v)}" rx="4" fill="${COLORS[0]}"><title>${esc(labels[i])}: ${fmt(v)} ${unit}</title></rect>
      ${v ? `<text x="${P.l + i * bw + bw / 2}" y="${y(v) - 6}" text-anchor="middle" font-size="10.5" fill="#1d2420">${fmt(v)}</text>` : ''}
      <text x="${P.l + i * bw + bw / 2}" y="${H - P.b + 18}" text-anchor="middle" font-size="11.5" fill="#6b746f">${esc(labels[i])}</text>`).join('')}
    <text x="${P.l}" y="${H - 8}" font-size="11" fill="#6b746f">${esc(unit)}</text>
  </svg>`;
}

export function hbarChart({ labels, values, unit = '' }) {
  const W = 900; const row = 34; const H = labels.length * row + 20; const L = 210;
  const max = Math.max(1, ...values);
  return `<svg viewBox="0 0 ${W} ${H}" role="img">
    ${values.map((v, i) => `
      <text x="${L - 10}" y="${i * row + 26}" text-anchor="end" font-size="13" fill="#1d2420">${esc(labels[i])}</text>
      <rect x="${L}" y="${i * row + 10}" width="${((W - L - 110) * v) / max}" height="22" rx="4" fill="${COLORS[i % 2 ? 1 : 0]}"/>
      <text x="${L + ((W - L - 110) * v) / max + 8}" y="${i * row + 26}" font-size="12" fill="#6b746f">${fmt(v)} ${esc(unit)}</text>`).join('')}
  </svg>`;
}

export function pieChart({ labels, values }) {
  const total = values.reduce((s, v) => s + v, 0) || 1;
  const R = 110; const cx = 150; const cy = 140;
  let angle = -Math.PI / 2;
  const slices = values.map((v, i) => {
    const a = (v / total) * Math.PI * 2;
    const x1 = cx + R * Math.cos(angle); const y1 = cy + R * Math.sin(angle);
    angle += a;
    const x2 = cx + R * Math.cos(angle); const y2 = cy + R * Math.sin(angle);
    if (v / total > 0.999) return `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${COLORS[i]}"/>`;
    return `<path d="M${cx},${cy} L${x1},${y1} A${R},${R} 0 ${a > Math.PI ? 1 : 0} 1 ${x2},${y2} Z" fill="${COLORS[i % COLORS.length]}" stroke="#fff" stroke-width="2"/>`;
  }).join('');
  const legend = labels.map((l, i) => `
    <rect x="320" y="${70 + i * 34}" width="16" height="16" rx="3" fill="${COLORS[i % COLORS.length]}"/>
    <text x="346" y="${83 + i * 34}" font-size="14" fill="#1d2420">${esc(l)} — ${fmt(values[i])}%</text>`).join('');
  return `<svg viewBox="0 0 640 280" role="img" style="max-width:640px">${slices}
    <circle cx="${cx}" cy="${cy}" r="52" fill="#fff"/>${legend}</svg>`;
}

export function renderChart(chart) {
  if (!chart) return '';
  if (chart.kind === 'pie') return pieChart(chart);
  if (chart.kind === 'hbar') return hbarChart(chart);
  return barChart(chart);
}
