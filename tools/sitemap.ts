/* ==========================================================================
   Sitemap generator — updates public/sitemap.xml with lastmod from git.
   Run: bun run tools/sitemap.ts  (also wired into `bun run build`)
   ========================================================================== */

import { writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');

const pages: { loc: string; file: string; priority: string }[] = [
  { loc: 'https://www.ivanovishado.dev/', file: 'index.html', priority: '1.0' },
  { loc: 'https://www.ivanovishado.dev/resume/', file: 'resume/index.html', priority: '0.9' },
  { loc: 'https://www.ivanovishado.dev/mentorship/', file: 'mentorship/index.html', priority: '0.9' },
  { loc: 'https://www.ivanovishado.dev/trajectory/', file: 'trajectory/index.html', priority: '0.7' },
  { loc: 'https://www.ivanovishado.dev/shelf/', file: 'shelf/index.html content/shelf.yaml', priority: '0.5' },
  { loc: 'https://www.ivanovishado.dev/privacy/', file: 'privacy/index.html', priority: '0.3' },
  { loc: 'https://www.ivanovishado.dev/work/netflix/', file: 'work/netflix/index.html', priority: '0.7' },
  { loc: 'https://www.ivanovishado.dev/work/mcb-1/', file: 'work/mcb-1/index.html', priority: '0.7' },
  { loc: 'https://www.ivanovishado.dev/work/nubank/', file: 'work/nubank/index.html', priority: '0.7' },
  { loc: 'https://www.ivanovishado.dev/work/wizeline/', file: 'work/wizeline/index.html', priority: '0.7' },
];

function lastmod(file: string): string {
  const today = new Date().toISOString().split('T')[0] ?? '';
  try {
    return execSync(`git log -1 --format=%cI -- ${file}`, { cwd: root })
      .toString().trim().split('T')[0] || today;
  } catch {
    return today;
  }
}

const urls = pages.map((p) => `  <url>
    <loc>${p.loc}</loc>
    <lastmod>${lastmod(p.file)}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>${p.priority}</priority>
  </url>`).join('\n');

const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;

const out = resolve(root, 'public/sitemap.xml');
writeFileSync(out, xml);
console.log(`✓ Sitemap generated → public/sitemap.xml (${pages.length} urls)`);
