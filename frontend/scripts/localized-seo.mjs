import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { deployment, frontendDir } from './deployment.mjs';
import { ADMIN_ROUTE } from '../src/lib/adminRoute.js';

// Output is written into Vite's dist and therefore published by GitHub Pages.
const dist = resolve(frontendDir, 'dist');
const original = await readFile(join(dist, 'index.html'), 'utf8');
const variants = {
  uk: {
    title: 'Kodumi Games — онлайн-ігри для двох',
    description: 'Kodumi Games — безкоштовні онлайн-ігри на двох. Обирай гру, знаходь суперника та грай у браузері в реальному часі.',
    teaser: 'Безкоштовні онлайн-ігри для двох у браузері.',
    locale: 'uk_UA',
  },
  ru: {
    title: 'Kodumi Games — онлайн-игры на двоих',
    description: 'Kodumi Games — бесплатные онлайн-игры на двоих. Выбирай игру, находи соперника и играй прямо в браузере.',
    teaser: 'Бесплатные онлайн-игры на двоих в браузере.',
    locale: 'ru_RU',
  },
  en: {
    title: 'Kodumi Games — two-player online games',
    description: 'Kodumi Games offers free online games for two players. Choose a game, find an opponent and play in real time.',
    teaser: 'Free two-player online games in your browser.',
    locale: 'en_US',
  },
};

// Use the actual public URL, never publish the old domain as a canonical
// address on a new hosting. GitHub Actions supplies the current Pages URL.
const { base, siteUrl } = deployment();
let root = null;
if (siteUrl) {
  try {
    root = new URL(siteUrl);
    if (!['https:', 'http:'].includes(root.protocol)) throw new Error('Invalid protocol');
    root.search = '';
    root.hash = '';
    root.pathname = root.pathname.replace(/\/+$/, '') + '/';
    if (root.pathname !== base) throw new Error('Site URL pathname differs from VITE_BASE_PATH');
  } catch (error) {
    throw new Error(`[seo] Invalid VITE_SITE_URL: ${siteUrl} (${error.message})`);
  }
}

const escapeXml = (value) => String(value)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const urlFor = (lang) => new URL(lang === 'uk' ? './' : `${lang}/`, root).href;
const languages = Object.keys(variants);
const alternates = root ? languages.map((lang) =>
  `<link rel="alternate" hreflang="${lang}" href="${escapeXml(urlFor(lang))}" />`) : [];
if (root) alternates.push(`<link rel="alternate" hreflang="x-default" href="${escapeXml(urlFor('uk'))}" />`);

for (const [language, copy] of Object.entries(variants)) {
  let html = original
    .replace(/<html lang="[^"]*">/, `<html lang="${language}">`)
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeXml(copy.title)}</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/>/, `<meta name="description" content="${escapeXml(copy.description)}" />`)
    .replace(/<meta property="og:title" content="[^"]*"\s*\/>/, `<meta property="og:title" content="${escapeXml(copy.title)}" />`)
    .replace(/<meta property="og:description" content="[^"]*"\s*\/>/, `<meta property="og:description" content="${escapeXml(copy.teaser)}" />`);
  const metadata = [
    ...(root ? [`<link rel="canonical" href="${escapeXml(urlFor(language))}" />`,
    ...alternates,
    `<meta property="og:url" content="${escapeXml(urlFor(language))}" />`] : []),
    `<meta property="og:locale" content="${copy.locale}" />`,
    '<meta name="twitter:card" content="summary" />',
  ].join('\n    ');
  html = html.replace('</head>', `    ${metadata}\n  </head>`);
  const outputFolder = language === 'uk' ? dist : join(dist, language);
  await mkdir(outputFolder, { recursive: true });
  await writeFile(join(outputFolder, 'index.html'), html, 'utf8');
}

// GitHub Pages doesn't rewrite arbitrary paths to the SPA. Create a real
// index.html for this private-use route so direct /ops-vault-6n8q/ works.
const adminFolder = join(dist, ADMIN_ROUTE);
const adminHtml = original
  .replace(/<title>[\s\S]*?<\/title>/, '<title>Kodumi Games — Admin</title>')
  .replace(/<meta name="robots" content="[^"]*"\s*\/>/, '<meta name="robots" content="noindex,nofollow,noarchive" />')
  .replace(/<meta name="description" content="[^"]*"\s*\/>/, '<meta name="description" content="Панель администратора Kodumi Games" />');
await mkdir(adminFolder, { recursive: true });
await writeFile(join(adminFolder, 'index.html'), adminHtml, 'utf8');

if (root) {
  const alternateForSitemap = languages.map((lang) =>
    `    <xhtml:link rel="alternate" hreflang="${lang}" href="${escapeXml(urlFor(lang))}" />`);
  alternateForSitemap.push(`    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(urlFor('uk'))}" />`);
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
  <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
  ${languages.map((language) => `  <url>\n    <loc>${escapeXml(urlFor(language))}</loc>\n${alternateForSitemap.join('\n')}\n  </url>`).join('\n')}
  </urlset>
  `;
  await writeFile(join(dist, 'sitemap.xml'), sitemap, 'utf8');
}

const robots = [
  'User-agent: *',
  `Allow: ${base}`,
  ...(root ? ['', `Sitemap: ${new URL('sitemap.xml', root).href}`] : []),
  '',
].join('\n');
await writeFile(join(dist, 'robots.txt'), robots, 'utf8');
console.log(root ? `[seo] ${languages.length} locale pages, sitemap.xml and robots.txt for ${root.href}`
  : '[seo] Locale pages and robots.txt created; set VITE_SITE_URL to generate sitemap.xml and canonical URLs.');
