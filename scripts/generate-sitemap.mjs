import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { optimizeImage } from '../src/lib/catalog.js';
import { canonicalBrand } from '../src/lib/brands.js';
import { brandSlug, CACHE_PATH, loadBuildCatalog, validDate } from './catalog-build-data.mjs';
import { searchLandingHub, searchLandingPages } from './search-landing-data.mjs';

const ROOT = process.cwd();
const SITE_URL = 'https://dpkmobile.com';
const CONTENT_LAST_MODIFIED = '2026-12-26';

const corePages = [
  ['/', '1.0', 'daily'],
  ['/phones', '.9', 'daily'],
  ['/accessories', '.9', 'daily'],
  ['/tablets', '.8', 'daily'],
  ['/laptops', '.8', 'daily'],
  ['/smart-watches', '.8', 'daily'],
  ['/brands', '.8', 'weekly'],
  ['/stores/ja-ela', '.9', 'weekly'],
  ['/stores/kandana', '.9', 'weekly'],
  ['/about', '.7', 'monthly'],
  ['/shop', '.8', 'daily'],
  [`/${searchLandingHub.slug}.html`, '.8', 'monthly', searchLandingHub.updated, searchLandingHub.image],
  ...searchLandingPages.map(({ slug, updated, image }) => [`/${slug}.html`, '.8', 'monthly', updated, image]),
];

async function catalogFromBuild() {
  try {
    const cached = JSON.parse(await readFile(CACHE_PATH, 'utf8'));
    if (Array.isArray(cached?.products) && cached.products.length) return cached.products;
  } catch {
    // Direct script runs can fetch the catalog when the generator has not run yet.
  }
  return (await loadBuildCatalog()).products;
}

function xmlEscape(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
}

const products = await catalogFromBuild();
const productLastmod = (product) => [product.Timestamp, product.Timestampup].map(validDate).filter(Boolean).sort().at(-1) || '';
const urls = corePages.map(([path, priority, changefreq, lastmod, image]) => ({
  path, priority, changefreq, lastmod: lastmod || CONTENT_LAST_MODIFIED, image,
}));
const brands = [...new Set(products.map((product) => canonicalBrand(product.Brand)).filter(Boolean))];
brands.forEach((brand) => urls.push({
  path: `/brands/${encodeURIComponent(brandSlug(brand))}.html`, priority: '.7', changefreq: 'daily',
  lastmod: products.filter((product) => canonicalBrand(product.Brand) === brand).map(productLastmod).filter(Boolean).sort().at(-1) || '',
}));
products.forEach((product) => urls.push({
  path: `/product/${encodeURIComponent(product.Product_ID)}`,
  priority: '.7',
  changefreq: 'daily',
  lastmod: productLastmod(product),
  image: product.Image_URL1 ? { src: optimizeImage(product.Image_URL1), caption: `${product.Product_Name} at DPK Mobile` } : null,
}));

const unique = [...new Map(urls.map((entry) => [entry.path, entry])).values()];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${unique.map((entry) => `  <url>
    <loc>${xmlEscape(`${SITE_URL}${entry.path}`)}</loc>
    ${entry.image ? `<image:image>
      <image:loc>${xmlEscape(new URL(entry.image.src, SITE_URL).href)}</image:loc>
      <image:caption>${xmlEscape(entry.image.caption)}</image:caption>
    </image:image>
    ` : ''}${entry.lastmod ? `<lastmod>${entry.lastmod}</lastmod>` : ''}
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`).join('\n')}
</urlset>
`;

await mkdir(resolve(ROOT, 'public'), { recursive: true });
await writeFile(resolve(ROOT, 'public', 'sitemap.xml'), sitemap, 'utf8');
console.log(`Sitemap: wrote ${unique.length} URLs (${products.length} products).`);
