// Draws the README chart from real loadwake output.
// Usage: node chart/render.mjs <path to a built loadwake checkout>
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const loadwake = resolve(process.argv[2] ?? '../loadwake');
const out = fileURLToPath(new URL('.', import.meta.url));

function simulate(example) {
  const args = [join(loadwake, 'dist/cli.js'), 'simulate', join(loadwake, 'examples', example), '--json'];
  try {
    return JSON.parse(execFileSync(process.execPath, args, { encoding: 'utf8' }));
  } catch (error) {
    // loadwake exits 1 when a design fails its policy, which is expected here.
    if (error.status === 1) return JSON.parse(error.stdout);
    throw error;
  }
}

const FAULT = { start: 15, end: 27 };
const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;

const runs = [
  { title: 'Unbudgeted retries', tone: 'bad', ...simulate('checkout.yaml') },
  { title: 'Retry budgets and deadlines', tone: 'good', ...simulate('checkout-hardened.yaml') },
].map((run) => ({
  ...run,
  outcome: run.verdict.recoveryMs === null ? `Still down ${run.simulation.duration / 1000 - FAULT.end} s later` : `Recovers within ${seconds(run.verdict.recoveryMs)}`,
  detail: `Peak amplification ${run.verdict.peakAmplification.toFixed(1)}×`,
}));

const themes = {
  light: { text: '#1f2328', muted: '#59636e', grid: '#d1d9e0', fault: '#818b98', bad: '#cf222e', good: '#0969da' },
  dark: { text: '#f0f6fc', muted: '#9198a1', grid: '#3d444d', fault: '#9198a1', bad: '#ff7b72', good: '#58a6ff' },
};

const layouts = {
  wide: { width: 840, height: 270, panel: { width: 396, height: 270 }, at: [[0, 0], [444, 0]] },
  narrow: { width: 380, height: 500, panel: { width: 380, height: 240 }, at: [[0, 0], [0, 260]] },
};

function panel(run, { width, height }, c) {
  const left = 42;
  const right = width - 6;
  const top = 66;
  const bottom = height - 30;
  const span = run.simulation.duration / 1000;
  const x = (t) => +(left + (t / span) * (right - left)).toFixed(1);
  const y = (v) => +(bottom - v * (bottom - top)).toFixed(1);

  const points = run.simulation.timeline.map((b) => [x(b.t / 1000), y(b.success)]);
  points.push([right, points.at(-1)[1]]);
  const line = points.map(([px, py], i) => `${i ? 'L' : 'M'}${px} ${py}`).join('');

  const gridlines = [0, 0.5, 1]
    .map((v) => `<path d="M${left} ${y(v)}H${right}" stroke="${c.grid}"/><text x="${left - 8}" y="${y(v) + 4}" text-anchor="end">${v * 100}%</text>`)
    .join('');
  const ticks = [0, 30, 60, 90]
    .map((t) => `<text x="${x(t)}" y="${bottom + 20}" text-anchor="${t === 0 ? 'start' : t === span ? 'end' : 'middle'}">${t} s</text>`)
    .join('');

  return `
    <text x="0" y="18" font-size="16" font-weight="600" fill="${c.text}">${run.title}</text>
    <text x="0" y="40" font-size="14" fill="${c.muted}"><tspan font-weight="600" fill="${c[run.tone]}">${run.outcome}</tspan> · ${run.detail}</text>
    <rect x="${x(FAULT.start)}" y="${top}" width="${x(FAULT.end) - x(FAULT.start)}" height="${bottom - top}" fill="${c.fault}" fill-opacity="0.2"/>
    <g font-size="12" fill="${c.muted}">${gridlines}${ticks}<text x="${(x(FAULT.start) + x(FAULT.end)) / 2}" y="${top + 18}" text-anchor="middle">fault</text></g>
    <path d="${line}" fill="none" stroke="${c[run.tone]}" stroke-width="2.5" stroke-linejoin="round"/>`;
}

for (const [layoutName, layout] of Object.entries(layouts)) {
  for (const [themeName, colors] of Object.entries(themes)) {
    const panels = runs.map((run, i) => `<g transform="translate(${layout.at[i].join(' ')})">${panel(run, layout.panel, colors)}\n  </g>`).join('\n  ');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${layout.width}" height="${layout.height}" viewBox="0 0 ${layout.width} ${layout.height}" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif">
  <title>Request success rate over 90 seconds, with a 12 second fault</title>
  ${panels}
</svg>
`;
    writeFileSync(join(out, `${layoutName}-${themeName}.svg`), svg);
  }
}
