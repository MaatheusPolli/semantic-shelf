import { readFileSync, writeFileSync } from 'node:fs';
import type { SystemReport } from '../packages/core/src/index.js';

/** Gera report/chart.svg (barras agrupadas por métrica) a partir de report/eval.json. */
const reports = JSON.parse(readFileSync('report/eval.json', 'utf8')) as SystemReport[];

const METRICS: { key: 'ndcg10' | 'mrr' | 'recall20'; label: string }[] = [
  { key: 'ndcg10', label: 'NDCG@10' },
  { key: 'mrr', label: 'MRR' },
  { key: 'recall20', label: 'Recall@20' },
];
// baseline em cinza neutro; sistemas propostos em tons crescentes de verde
const COLORS = ['#a8a29e', '#6ee7b7', '#059669', '#064e3b'];

const W = 720, H = 380;
const M = { top: 64, right: 24, bottom: 56, left: 48 };
const plotW = W - M.left - M.right, plotH = H - M.top - M.bottom;
const groupW = plotW / METRICS.length;
const barW = Math.min(44, (groupW - 32) / reports.length);
const y = (v: number) => M.top + plotH * (1 - v);
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

const parts: string[] = [];
parts.push(`<rect width="${W}" height="${H}" fill="#ffffff"/>`);
parts.push(`<text x="${M.left}" y="26" font-size="17" font-weight="600" fill="#1c1917">Busca tradicional vs. híbrida — mesmas ${reports[0]!.queries.length} consultas</text>`);

// legenda
let lx = M.left;
reports.forEach((r, i) => {
  parts.push(`<rect x="${lx}" y="40" width="11" height="11" rx="2" fill="${COLORS[i % COLORS.length]}"/>`);
  parts.push(`<text x="${lx + 16}" y="50" font-size="12" fill="#44403c">${esc(r.name)}</text>`);
  lx += 26 + r.name.length * 7;
});

// grade
for (const t of [0, 0.25, 0.5, 0.75, 1]) {
  parts.push(`<line x1="${M.left}" x2="${W - M.right}" y1="${y(t)}" y2="${y(t)}" stroke="#e7e5e4"/>`);
  parts.push(`<text x="${M.left - 8}" y="${y(t) + 4}" font-size="11" text-anchor="end" fill="#78716c">${t.toFixed(2)}</text>`);
}

METRICS.forEach((m, gi) => {
  const gx = M.left + gi * groupW + (groupW - barW * reports.length - 4 * (reports.length - 1)) / 2;
  reports.forEach((r, i) => {
    const v = r[m.key];
    const x = gx + i * (barW + 4);
    parts.push(`<rect x="${x}" y="${y(v)}" width="${barW}" height="${plotH * v}" rx="3" fill="${COLORS[i % COLORS.length]}"><title>${esc(r.name)} — ${m.label}: ${v.toFixed(3)}</title></rect>`);
    parts.push(`<text x="${x + barW / 2}" y="${y(v) - 5}" font-size="11" text-anchor="middle" fill="#292524">${v.toFixed(2)}</text>`);
  });
  parts.push(`<text x="${M.left + gi * groupW + groupW / 2}" y="${H - M.bottom + 22}" font-size="13" font-weight="600" text-anchor="middle" fill="#292524">${m.label}</text>`);
});

parts.push(`<text x="${M.left}" y="${H - 12}" font-size="11" fill="#78716c">Catálogo sintético de ${'5 mil'} produtos · julgamentos graduados 0–3 · detalhes em report/eval.md</text>`);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="system-ui, -apple-system, Segoe UI, sans-serif" role="img" aria-label="Comparação de NDCG@10, MRR e Recall@20 entre os modos de busca">\n${parts.join('\n')}\n</svg>\n`;
writeFileSync('report/chart.svg', svg);
console.log('report/chart.svg gravado');
