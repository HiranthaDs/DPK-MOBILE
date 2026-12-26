import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { createServer } from 'vite';
import { CONFIG } from '../src/config.js';
import { CACHE_PATH } from './catalog-build-data.mjs';

const root = process.cwd();
const dist = resolve(root, 'dist');
const site = CONFIG.siteUrl;
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;',
}[character]));
const safeJson = (value) => JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');

const categoryPages = [
  ['/shop', 'Phones, Tech & Accessories in Ja-Ela & Kandana | DPK Mobile', 'Browse phones, tablets, laptops, smart watches and accessories from DPK Mobile in Ja-Ela and Kandana.', 'Shop'],
  ['/phones', 'Mobile Phones in Ja-Ela & Kandana | DPK Mobile', 'Shop mobile phones at DPK Mobile in Ja-Ela and Kandana. Compare smartphones, prices, condition, warranty information and current availability.', 'Mobile Phones'],
  ['/tablets', 'Tablets & iPads in Ja-Ela & Kandana | DPK Mobile', 'Shop tablets and iPads from DPK Mobile in Ja-Ela and Kandana. Browse current models, prices and available options.', 'Tablets'],
  ['/laptops', 'Laptops in Ja-Ela & Kandana | DPK Mobile', 'Shop laptops at DPK Mobile in Ja-Ela and Kandana. Explore current models and ask our local team about price, specifications and availability.', 'Laptops'],
  ['/smart-watches', 'Smart Watches in Ja-Ela & Kandana | DPK Mobile', 'Shop smart watches and wearables at DPK Mobile in Ja-Ela and Kandana. Compare current options from our live catalog.', 'Smart Watches'],
  ['/accessories', 'Mobile Accessories in Ja-Ela & Kandana | DPK Mobile', 'Shop chargers, power banks, cases, audio products and mobile accessories at DPK Mobile in Ja-Ela and Kandana.', 'Accessories'],
];
const pages = [
  { path: '/', title: 'DPK Mobile | Phone Shop in Ja-Ela & Kandana', description: 'DPK Mobile is your local phone shop in Ja-Ela and Kandana for smartphones, tablets, laptops, smart watches, accessories and friendly advice.' },
  ...categoryPages.map(([path, title, description, name]) => ({ path, title, description, crumbs: [['Home', '/'], [name, path]] })),
  { path: '/brands', title: 'Shop Phones by Brand in Ja-Ela & Kandana | DPK Mobile', description: 'Explore Apple, Samsung, Google, Xiaomi and other phone and accessory brands at DPK Mobile in Ja-Ela and Kandana.', crumbs: [['Home', '/'], ['Brands', '/brands']] },
  { path: '/about', title: 'About DPK Mobile | Phone Shops in Ja-Ela & Kandana', description: 'Meet DPK Mobile and visit our phone shops in Ja-Ela and Kandana for phones, accessories, clear product advice and dependable aftercare.', crumbs: [['Home', '/'], ['About DPK Mobile', '/about']] },
  ...CONFIG.stores.map((store) => ({
    path: `/stores/${store.slug}`,
    title: `Phone Shop in ${store.town} | DPK Mobile ${store.town}`,
    description: `Visit DPK Mobile ${store.town} at ${store.address}. Shop phones and accessories, compare options and speak with our local team.`,
    crumbs: [['Home', '/'], ['Our stores', '/about'], [`DPK Mobile ${store.town}`, `/stores/${store.slug}`]],
    store,
  })),
];

function replaceMeta(html, attribute, key, value) {
  const pattern = new RegExp(`<meta ${attribute}="${key}" content="[^"]*"\\s*/?>`);
  const tag = `<meta ${attribute}="${key}" content="${escapeHtml(value)}" />`;
  if (!pattern.test(html)) throw new Error(`Missing ${key} meta tag in index.html`);
  return html.replace(pattern, tag);
}

function pageSchema(page) {
  const canonical = `${site}${page.path}`;
  const graph = [{
    '@type': 'WebPage', '@id': `${canonical}#webpage`, url: canonical, name: page.title,
    description: page.description, isPartOf: { '@id': `${site}/#website` }, inLanguage: 'en-LK',
  }];
  if (page.crumbs) graph.push({
    '@type': 'BreadcrumbList', itemListElement: page.crumbs.map(([name, path], index) => ({
      '@type': 'ListItem', position: index + 1, name, item: `${site}${path}`,
    })),
  });
  if (page.store) graph.push({
    '@type': 'ElectronicsStore', '@id': `${canonical}#store`, name: page.store.name,
    url: canonical, image: `${site}/Icon.png`, telephone: CONFIG.phoneInternational,
    email: CONFIG.email, parentOrganization: { '@id': `${site}/#organization` },
    address: {
      '@type': 'PostalAddress', streetAddress: page.store.streetAddress,
      addressLocality: page.store.town, ...(page.store.postalCode ? { postalCode: page.store.postalCode } : {}),
      addressRegion: 'Western Province', addressCountry: 'LK',
    },
    geo: { '@type': 'GeoCoordinates', latitude: page.store.latitude, longitude: page.store.longitude },
    hasMap: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(page.store.mapQuery)}`,
    currenciesAccepted: 'LKR',
  });
  return { '@context': 'https://schema.org', '@graph': graph };
}

function addPageMetadata(template, page) {
  if (page.path === '/') return template;
  const canonical = `${site}${page.path}`;
  let html = template.replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(page.title)}</title>`);
  html = replaceMeta(html, 'name', 'description', page.description);
  for (const name of ['twitter:title']) html = replaceMeta(html, 'name', name, page.title);
  for (const name of ['twitter:description']) html = replaceMeta(html, 'name', name, page.description);
  for (const name of ['og:title']) html = replaceMeta(html, 'property', name, page.title);
  for (const name of ['og:description']) html = replaceMeta(html, 'property', name, page.description);
  html = replaceMeta(html, 'property', 'og:url', canonical);
  html = html.replace(/<link rel="canonical" href="[^"]+" \/>/, `<link rel="canonical" href="${canonical}" />`);
  html = html.replace(/<link rel="alternate" hreflang="(en-LK|x-default)" href="[^"]+" \/>/g, (_, language) => `<link rel="alternate" hreflang="${language}" href="${canonical}" />`);
  const schema = `<script type="application/ld+json">${safeJson(pageSchema(page))}</script>`;
  return html.replace('</head>', `    ${schema}\n  </head>`);
}

const template = await readFile(resolve(dist, 'index.html'), 'utf8');
if (!template.includes('<div id="root"></div>')) throw new Error('Run vite build before prerendering; index.html already contains a rendered root');
const builtAssets = await readdir(resolve(dist, 'assets'));
const bundledImage = (name) => {
  const match = builtAssets.find((asset) => asset.startsWith(`${name}-`) && asset.endsWith('.png'));
  if (!match) throw new Error(`Missing bundled image: ${name}`);
  return `/assets/${match}`;
};
const logoAsset = bundledImage('Icon');
const lifestyleAsset = bundledImage('phonebar-lifestyle');
const { products } = JSON.parse(await readFile(CACHE_PATH, 'utf8'));
if (!products?.length) throw new Error('A nonempty catalog is required for storefront prerendering');
await writeFile(resolve(dist, 'catalog-snapshot.json'), JSON.stringify(products), 'utf8');
const vite = await createServer({
  server: { middlewareMode: true }, appType: 'custom', logLevel: 'error',
  resolve: { alias: [
    { find: /^react-router-dom$/, replacement: resolve(root, 'node_modules/react-router-dom/dist/index.mjs') },
    { find: /^react-router$/, replacement: resolve(root, 'node_modules/react-router/dist/development/index.mjs') },
  ] },
});
try {
  const { default: Storefront } = await vite.ssrLoadModule('/src/Storefront.jsx');
  const { MemoryRouter } = await vite.ssrLoadModule('/node_modules/react-router-dom/dist/index.mjs');
  const preload = '<link rel="preload" href="/catalog-snapshot.json" as="fetch" crossorigin="anonymous" />';
  const originalError = console.error;
  console.error = (...args) => {
    if (String(args[0]).startsWith('Warning: useLayoutEffect does nothing on the server')) return;
    originalError(...args);
  };
  for (const page of pages) {
    const content = renderToString(React.createElement(MemoryRouter, { initialEntries: [page.path] },
      React.createElement(Storefront, { initialProducts: products, prerendered: true })))
      .replaceAll('src="/Icon.png"', `src="${logoAsset}"`)
      .replaceAll('src="/phonebar-lifestyle.png"', `src="${lifestyleAsset}"`);
    if ((content.match(/<h1\b/g) || []).length !== 1) throw new Error(`${page.path}: expected exactly one H1`);
    const output = addPageMetadata(template, page)
      .replace('</head>', `    ${preload}\n  </head>`)
      .replace('<div id="root"></div>', `<div id="root" data-prerendered-path="${page.path}">${content}</div>`);
    const target = page.path === '/' ? resolve(dist, 'index.html') : resolve(dist, 'seo-static', `${page.path.slice(1).replaceAll('/', '-')}.html`);
    await mkdir(resolve(target, '..'), { recursive: true });
    await writeFile(target, output, 'utf8');
    console.log(`Prerendered ${page.path}`);
  }
  console.error = originalError;
} finally {
  await vite.close();
}
