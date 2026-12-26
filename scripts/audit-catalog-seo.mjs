import { readdir, readFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { getPricing } from '../src/lib/catalog.js';
import { BRAND_NAMES, canonicalBrand } from '../src/lib/brands.js';
import { brandSlug, CACHE_PATH } from './catalog-build-data.mjs';

const ROOT = process.cwd();
const DIST = resolve(ROOT, 'dist');
const failures = [];
const fail = (message) => failures.push(message);
const readDist = (path) => readFile(resolve(DIST, path), 'utf8');
const catalog = JSON.parse(await readFile(CACHE_PATH, 'utf8'));
const products = Array.isArray(catalog.products) ? catalog.products : [];

if (!products.length) fail('catalog cache has no products');
const files = await readdir(resolve(DIST, 'product-static')).catch(() => []);
if (files.length !== products.length) fail(`expected ${products.length} product HTML files, found ${files.length}`);

const titles = new Set();
const canonicals = new Set();
for (const product of products) {
  const filename = `product-static/${encodeURIComponent(product.Product_ID)}.html`;
  let html;
  try { html = await readDist(filename); } catch { fail(`${filename}: missing`); continue; }
  const title = html.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.trim();
  const description = html.match(/<meta name="description" content="([^"]+)"/i)?.[1]?.trim();
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/i)?.[1];
  const schemaText = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/i)?.[1];
  const expectedCanonical = `https://dpkmobile.com/product/${encodeURIComponent(product.Product_ID)}`;
  if (!title || title.length > 72) fail(`${filename}: invalid title`);
  if (titles.has(title)) fail(`${filename}: duplicate title`);
  titles.add(title);
  if (!description || description.length < 90 || description.length > 180) fail(`${filename}: invalid meta description`);
  if (canonical !== expectedCanonical) fail(`${filename}: canonical mismatch`);
  if (canonicals.has(canonical)) fail(`${filename}: duplicate canonical`);
  canonicals.add(canonical);
  if ((html.match(/<h1\b/gi) || []).length !== 1) fail(`${filename}: expected exactly one H1`);
  if (!html.includes('Ja-Ela') || !html.includes('Kandana')) fail(`${filename}: local branch information missing`);
  if (!html.includes(product.Product_Name.replaceAll('&', '&amp;'))) fail(`${filename}: product name is not visible`);
  if (/before publishing/i.test(html)) fail(`${filename}: internal Sheet editorial note leaked into public HTML`);
  if (/name=["']keywords["']/i.test(html)) fail(`${filename}: obsolete keywords meta tag found`);
  try {
    const schema = JSON.parse(schemaText || '');
    const structuredProduct = schema['@graph']?.find((item) => item['@type'] === 'Product');
    if (!structuredProduct || structuredProduct.name !== product.Product_Name) fail(`${filename}: Product schema mismatch`);
    if (getPricing(product).current > 0 && (!structuredProduct?.offers || structuredProduct.offers.priceCurrency !== 'LKR')) {
      fail(`${filename}: priced product is missing an LKR Offer`);
    }
    if ((product.Stock_Qty === null || product.Stock_Qty === undefined) && structuredProduct?.offers?.availability) {
      fail(`${filename}: unknown stock must not be marked available`);
    }
  } catch { fail(`${filename}: invalid JSON-LD`); }
}

const brands = [...new Set([...products.map((product) => canonicalBrand(product.Brand) || 'Other'), ...BRAND_NAMES])];
const brandFiles = await readdir(resolve(DIST, 'brand-static')).catch(() => []);
if (brandFiles.length !== brands.length) fail(`expected ${brands.length} brand pages, found ${brandFiles.length}`);
for (const brand of brands) {
  const path = `brand-static/${brandSlug(brand)}.html`;
  let html;
  try { html = await readDist(path); } catch { fail(`${path}: missing`); continue; }
  if (!html.includes(`<link rel="canonical" href="https://dpkmobile.com/brands/${brandSlug(brand)}.html">`)) fail(`${path}: canonical mismatch`);
  const hasProducts = products.some((product) => (canonicalBrand(product.Brand) || 'Other') === brand);
  if (hasProducts && !html.includes('ItemList')) fail(`${path}: ItemList schema missing`);
  if (!hasProducts && !html.includes('<meta name="robots" content="noindex, follow">')) fail(`${path}: empty brand page must be noindex`);
}

const iphone18Products = products.filter((product) => /iphone\s*18/i.test(product.Product_Name));
if (!iphone18Products.length) fail('catalog contains no visible iPhone 18 product for the targeted searches');
if (!products.some((product) => /iphone\s*18\s*pro/i.test(product.Product_Name))) fail('catalog contains no visible iPhone 18 Pro product');
const applePage = await readDist('brand-static/apple.html').catch(() => '');
for (const product of iphone18Products) {
  if (!applePage.includes(product.Product_Name.replaceAll('&', '&amp;'))) fail(`Apple brand page is missing ${product.Product_Name}`);
}

const [redirects, sitemap] = await Promise.all([readDist('_redirects'), readDist('sitemap.xml')]);
if (!redirects.includes('/product/*   /product-static/:splat.html  200')) fail('_redirects: static product rewrite missing');
if (!redirects.includes('/brands/*    /brand-static/:splat')) fail('_redirects: static brand rewrite missing');
for (const product of products) {
  if (!sitemap.includes(`<loc>https://dpkmobile.com/product/${encodeURIComponent(product.Product_ID)}</loc>`)) {
    fail(`sitemap: missing product ${product.Product_ID}`);
  }
}
await stat(resolve(DIST, 'catalog-seo.css')).catch(() => fail('catalog-seo.css missing from dist'));

if (failures.length) {
  console.error('Catalog SEO audit failed:');
  failures.slice(0, 80).forEach((message) => console.error(`- ${message}`));
  if (failures.length > 80) console.error(`- ...and ${failures.length - 80} more`);
  process.exitCode = 1;
} else {
  console.log(`Catalog SEO audit: ${products.length} products, ${brands.length} brands and ${iphone18Products.length} iPhone 18 listings passed.`);
}
