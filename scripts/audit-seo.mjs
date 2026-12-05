import { readFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { searchLandingHub, searchLandingPages } from './search-landing-data.mjs';

const root = process.cwd();
const dist = resolve(root, 'dist');
const failures = [];
const titles = new Set();
const descriptions = new Set();
const fail = (message) => failures.push(message);
const read = (path) => readFile(resolve(dist, path), 'utf8');
const textContent = (html) => html
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&[a-z0-9#]+;/gi, ' ')
  .replace(/\s+/g, ' ')
  .trim();

for (const page of [searchLandingHub, ...searchLandingPages]) {
  const path = `${page.slug}.html`;
  let html = '';
  try {
    html = await read(path);
  } catch {
    fail(`${path}: missing from dist`);
    continue;
  }
  const title = html.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.trim();
  const description = html.match(/<meta\s+name="description"\s+content="([^"]+)"/i)?.[1]?.trim();
  const canonical = html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i)?.[1];
  const h1Count = (html.match(/<h1\b/gi) || []).length;
  const jsonLd = html.match(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/i)?.[1];
  const words = textContent(html).split(/\s+/).filter(Boolean).length;

  if (!title || title.length > 68) fail(`${path}: title is missing or longer than 68 characters`);
  if (titles.has(title)) fail(`${path}: duplicate title`);
  titles.add(title);
  if (!description || description.length < 80 || description.length > 180) fail(`${path}: description must be 80–180 characters`);
  if (descriptions.has(description)) fail(`${path}: duplicate description`);
  descriptions.add(description);
  if (canonical !== `https://dpkmobile.com/${path}`) fail(`${path}: canonical does not match its public URL`);
  if (h1Count !== 1) fail(`${path}: expected one H1, found ${h1Count}`);
  if (/name=["']keywords["']/i.test(html)) fail(`${path}: obsolete meta keywords tag found`);
  if (!html.includes('href="/stores/ja-ela"') || !html.includes('href="/stores/kandana"')) fail(`${path}: both store links are required`);
  if (!html.includes(`<meta property="og:image" content="https://dpkmobile.com${page.image.src}"`)) fail(`${path}: page-specific social image missing`);
  if (!html.includes(`alt="${page.image.alt}"`)) fail(`${path}: descriptive article image alt text missing`);
  if (!html.includes('<picture>') || !html.includes('srcset=')) fail(`${path}: responsive article image missing`);
  if (words < (page === searchLandingHub ? 140 : 300)) fail(`${path}: only ${words} visible words`);
  try {
    JSON.parse(jsonLd || '');
  } catch {
    fail(`${path}: invalid JSON-LD`);
  }
}

const imageFiles = new Set();
for (const page of [searchLandingHub, ...searchLandingPages]) {
  imageFiles.add(page.image.src.replace(/^\//, ''));
  imageFiles.add(page.image.src.replace(/^\//, '').replace('-1600.webp', '-800.webp'));
}
for (const imagePath of imageFiles) {
  try {
    const imageStat = await stat(resolve(dist, imagePath));
    if (imageStat.size > 350_000) fail(`${imagePath}: image is larger than the 350 KB performance budget`);
  } catch {
    fail(`${imagePath}: generated article image missing from dist`);
  }
}

const [robots, sitemap, redirects, home] = await Promise.all([
  read('robots.txt'),
  read('sitemap.xml'),
  read('_redirects'),
  read('index.html'),
]);
if (!robots.includes('Sitemap: https://dpkmobile.com/sitemap.xml')) fail('robots.txt: sitemap declaration missing');
const cloudflare = JSON.parse(await readFile(resolve(root, 'wrangler.json'), 'utf8'));
if (cloudflare.assets?.directory !== './dist' || cloudflare.assets?.not_found_handling !== 'single-page-application') {
  fail('wrangler.json: static asset directory or SPA fallback missing');
}
if (cloudflare.assets?.html_handling !== 'none') fail('wrangler.json: explicit HTML URLs must be preserved');
if (/^\/\*\s+\/index\.html\s+200\s*$/m.test(redirects)) fail('_redirects: catch-all rewrite causes a Cloudflare redirect loop');
if (!redirects.includes('/product-static/:splat.html') || !redirects.includes('/brand-static/:splat.html')) {
  fail('_redirects: product or brand HTML rewrite missing');
}
if (!home.includes('<link rel="canonical" href="https://dpkmobile.com/"')) fail('index.html: homepage canonical missing');
for (const page of [searchLandingHub, ...searchLandingPages]) {
  const location = `<loc>https://dpkmobile.com/${page.slug}.html</loc>`;
  if (!sitemap.includes(location)) fail(`sitemap.xml: missing ${page.slug}.html`);
  const imageLocation = `<image:loc>https://dpkmobile.com${page.image.src}</image:loc>`;
  if (!sitemap.includes(imageLocation)) fail(`sitemap.xml: missing image for ${page.slug}.html`);
}

if (failures.length) {
  console.error('SEO audit failed:');
  failures.forEach((message) => console.error(`- ${message}`));
  process.exitCode = 1;
} else {
  console.log(`SEO audit: ${searchLandingPages.length + 1} static guide pages, sitemap, robots and redirects passed.`);
}
