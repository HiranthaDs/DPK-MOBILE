import { mkdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { CONFIG } from '../src/config.js';
import { BRAND_NAMES, canonicalBrand } from '../src/lib/brands.js';
import { formatPrice, getPricing, optimizeImage } from '../src/lib/catalog.js';
import { brandSlug, loadBuildCatalog, saveBuildCatalog, validDate } from './catalog-build-data.mjs';

const ROOT = process.cwd();
const PUBLIC = resolve(ROOT, 'public');
const PRODUCT_DIR = resolve(PUBLIC, 'product-static');
const BRAND_DIR = resolve(PUBLIC, 'brand-static');
const SITE_URL = CONFIG.siteUrl;
const FALLBACK_IMAGE = `${SITE_URL}/Icon.png`;

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[character]));
const safeJson = (value) => JSON.stringify(value).replaceAll('<', '\\u003c');
const cleanSentence = (value) => String(value || '').replace(/\s+/g, ' ').trim();
const truncate = (value, limit) => value.length <= limit ? value : `${value.slice(0, limit - 1).replace(/\s+\S*$/, '')}…`;
const absoluteImage = (value) => {
  const image = optimizeImage(value);
  if (!image || image.startsWith('data:')) return '';
  try { return new URL(image, SITE_URL).href; } catch { return ''; }
};
const conditionUrl = (value) => /used|pre.?owned|refurb/i.test(value || '')
  ? 'https://schema.org/UsedCondition' : 'https://schema.org/NewCondition';
const encodedProductPath = (id) => `/product/${encodeURIComponent(id)}`;

function pageShell({ title, description, canonical, image, schema, body, robots = 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1', extraHead = '', scripts = '' }) {
  return `<!doctype html>
<html lang="en-LK">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="robots" content="${robots}">
  <link rel="canonical" href="${escapeHtml(canonical)}">
  <link rel="alternate" hreflang="en-LK" href="${escapeHtml(canonical)}">
  <link rel="alternate" hreflang="x-default" href="${escapeHtml(canonical)}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="DPK Mobile">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  <meta property="og:image" content="${escapeHtml(image || FALLBACK_IMAGE)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${escapeHtml(image || FALLBACK_IMAGE)}">
  <link rel="icon" href="/Icon.png">
  <link rel="stylesheet" href="/catalog-seo.css">
  ${extraHead}
  <script type="application/ld+json">${safeJson(schema)}</script>
</head>
<body>
  <header class="top"><div class="wrap"><a class="logo" href="/">DPK <span>MOBILE</span></a><nav class="nav" aria-label="Primary"><a href="/phones">Phones</a><a href="/brands/apple.html">Apple</a><a href="/stores/ja-ela">Ja-Ela</a><a href="/stores/kandana">Kandana</a><a href="/shop">Shop</a><a href="/cart">Cart</a></nav></div></header>
  ${body}
  <footer class="footer"><div class="wrap"><div><strong>DPK Mobile</strong><br>Phone shops in Ja-Ela and Kandana, Sri Lanka.</div><div><a href="tel:${CONFIG.phoneInternational}">${CONFIG.phone}</a> · <a href="https://wa.me/${CONFIG.whatsapp}">WhatsApp</a><br><a href="/local-phone-shopping-guides.html">Local buying guides</a></div></div></footer>
  ${scripts}
</body>
</html>`;
}

function stockDetails(product) {
  if (product.Stock_Qty === null || product.Stock_Qty === undefined) {
    return { label: 'Check current availability', className: 'check', schema: '' };
  }
  if (product.Stock_Qty > 0) return { label: 'In stock', className: '', schema: 'https://schema.org/InStock' };
  return { label: 'Out of stock', className: 'out', schema: 'https://schema.org/OutOfStock' };
}

function productDescription(product) {
  // Sheet copy occasionally contains an internal editorial reminder. It is not
  // customer content and must never leak into an indexable product page.
  const supplied = cleanSentence(product.Description)
    .replace(/\s*Note:\s*.*?\bbefore publishing\b[^.]*\.\s*$/i, '')
    .trim();
  if (supplied) return supplied;
  const condition = product.Condition ? `${product.Condition.toLowerCase()} ` : '';
  return `${product.Product_Name} is listed as a ${condition}${product.category.toLowerCase()} product at DPK Mobile. Compare its current price, variants and availability, then contact our Ja-Ela or Kandana team before visiting.`;
}

function productSchema(product, price, stock, canonical, images, description) {
  const offer = price.current > 0 ? {
    '@type': 'Offer',
    url: canonical,
    priceCurrency: 'LKR',
    price: price.current,
    itemCondition: conditionUrl(product.Condition),
    seller: { '@id': `${SITE_URL}/#organization` },
    ...(stock.schema ? { availability: stock.schema } : {}),
  } : null;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization', '@id': `${SITE_URL}/#organization`, name: 'DPK Mobile', url: SITE_URL,
        telephone: CONFIG.phoneInternational, email: CONFIG.email,
      },
      {
        '@type': 'Product', '@id': `${canonical}#product`, name: product.Product_Name,
        description, url: canonical,
        ...(images.length ? { image: images } : {}),
        ...(product.Brand ? { brand: { '@type': 'Brand', name: product.Brand } } : {}),
        ...(product.SKU ? { sku: product.SKU } : { sku: product.Product_ID }),
        ...(product.Model_Number ? { mpn: product.Model_Number } : {}),
        itemCondition: conditionUrl(product.Condition),
        ...(offer ? { offers: offer } : {}),
      },
      {
        '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: product.Brand || 'Products', item: product.Brand ? `${SITE_URL}/brands/${brandSlug(product.Brand)}.html` : `${SITE_URL}/shop` },
          { '@type': 'ListItem', position: 3, name: product.Product_Name, item: canonical },
        ],
      },
    ],
  };
}

function productCard(product) {
  const pricing = getPricing(product);
  const image = absoluteImage(product.images?.[0] || product.Image_URL1) || '/Icon.png';
  return `<article class="card"><a href="${escapeHtml(encodedProductPath(product.Product_ID))}"><img src="${escapeHtml(image)}" alt="${escapeHtml(product.Product_Name)}" loading="lazy" width="520" height="520"></a><div class="card-body"><h3><a href="${escapeHtml(encodedProductPath(product.Product_ID))}">${escapeHtml(product.Product_Name)}</a></h3><div class="card-price">${pricing.current > 0 ? `${pricing.from ? 'From ' : ''}${escapeHtml(formatPrice(pricing.current))}` : 'Ask for price'}</div></div></article>`;
}

function productPage(product, allProducts) {
  const path = encodedProductPath(product.Product_ID);
  const canonical = `${SITE_URL}${path}`;
  const pricing = getPricing(product);
  const stock = stockDetails(product);
  const description = productDescription(product);
  const duplicateName = allProducts.filter((item) => item.Product_Name.toLowerCase() === product.Product_Name.toLowerCase()).length > 1;
  const listingReference = duplicateName ? ` · Ref ${product.SKU || product.Model_Number || product.Product_ID}` : '';
  const metaDescription = truncate(`${product.Product_Name}${listingReference}: check current LKR price, specifications, variants and availability from DPK Mobile in Ja-Ela and Kandana, Sri Lanka.`, 170);
  const title = truncate(`${product.Product_Name}${listingReference} Price | DPK Mobile`, 68);
  const images = [...new Set((product.images || []).map(absoluteImage).filter(Boolean))];
  const primaryImage = images[0] || '/Icon.png';
  const variants = (product.variants || []).filter((variant) => variant.ram || variant.rom || variant.color || variant.price > 0);
  const gallery = images.slice(1, 6).map((image, index) => `<img src="${escapeHtml(image)}" alt="${escapeHtml(product.Product_Name)}, view ${index + 2}" loading="lazy" width="180" height="180">`).join('');
  const priceMarkup = pricing.current > 0
    ? `<div class="price">${pricing.from ? 'From ' : ''}${escapeHtml(formatPrice(pricing.current))}</div>${pricing.discounted ? `<div class="old-price">Regular ${escapeHtml(formatPrice(pricing.regular))}</div>` : ''}`
    : '<div class="price">Ask for current price</div>';
  const variantRows = variants.map((variant) => {
    const variantPrice = variant.discountPrice > 0 ? variant.discountPrice : variant.price;
    const availability = variant.stockQty === null ? 'Check' : variant.stockQty > 0 ? 'Available' : 'Out of stock';
    return `<tr><td>${escapeHtml([variant.ram, variant.rom].filter(Boolean).join(' / ') || 'Standard')}</td><td>${escapeHtml(variant.color || '—')}</td><td>${variantPrice > 0 ? escapeHtml(formatPrice(variantPrice)) : 'Ask'}</td><td>${availability}</td></tr>`;
  }).join('');
  const specs = [
    ['Brand', product.Brand], ['Category', product.category], ['Condition', product.Condition],
    ['Warranty', product.Warranty], ['Model', product.Model_Number], ['SKU', product.SKU || product.Product_ID],
  ].filter(([, value]) => value).map(([label, value]) => `<div><dt>${label}</dt><dd>${escapeHtml(value)}</dd></div>`).join('');
  const related = allProducts.filter((item) => item.Product_ID !== product.Product_ID && (
    item.Brand?.toLowerCase() === product.Brand?.toLowerCase() || item.category === product.category
  )).slice(0, 4);
  const whatsappText = encodeURIComponent(`Hello DPK Mobile, I am interested in ${product.Product_Name} (${product.Product_ID}). Please confirm the current price and availability.`);
  const cartVariant = variants.find((variant) => variant.stockQty === null || variant.stockQty > 0) || null;
  const cartPrice = getPricing(product, cartVariant).current || pricing.current;
  const cartPayload = {
    Product_ID: product.Product_ID, Product_Name: product.Product_Name, Brand: product.Brand,
    Image_URL1: product.Image_URL1 || images[0] || '', selectedVariant: cartVariant,
    cartPrice, qty: 1,
  };
  cartPayload.cartItemId = [product.Product_ID, cartVariant?.ram, cartVariant?.rom, cartVariant?.color].filter(Boolean).join('-');
  const canCart = cartPrice > 0 && product.Stock_Qty !== 0;
  const body = `<main>
    <div class="wrap crumbs"><a href="/">Home</a> / <a href="/brands/${escapeHtml(brandSlug(product.Brand))}.html">${escapeHtml(product.Brand || 'Products')}</a> / ${escapeHtml(product.Product_Name)}</div>
    <section class="hero"><div class="wrap product-hero"><div class="media"><img src="${escapeHtml(primaryImage)}" alt="${escapeHtml(product.Product_Name)} at DPK Mobile" width="800" height="800">${gallery ? `<div class="gallery">${gallery}</div>` : ''}</div><div><div class="eyebrow">${escapeHtml(product.Brand || product.category)} · DPK Mobile</div><h1>${escapeHtml(product.Product_Name)}</h1><p class="lede">${escapeHtml(description)}</p>${priceMarkup}<div class="stock ${stock.className}">${stock.label}</div><div class="actions"><button class="button primary" id="add-cart" ${canCart ? '' : 'disabled'}>${canCart ? 'Add to cart' : stock.label}</button><a class="button secondary" href="https://wa.me/${CONFIG.whatsapp}?text=${whatsappText}">Confirm on WhatsApp</a><a class="button light" href="tel:${CONFIG.phoneInternational}">Call ${CONFIG.phone}</a></div><p class="notice">Prices and availability can change. Contact the Ja-Ela or Kandana branch to confirm the exact model, colour, warranty and collection details before travelling.</p></div></div></section>
    <section class="section"><div class="wrap two-col"><article><div class="eyebrow">Product information</div><h2>Details from the current DPK Mobile catalogue</h2><p>${escapeHtml(description)}</p>${product.Highlights ? `<p><strong>Highlights:</strong> ${escapeHtml(product.Highlights)}</p>` : ''}${variants.length ? `<h2>Available configurations</h2><div style="overflow-x:auto"><table class="variants"><thead><tr><th>Memory</th><th>Colour</th><th>Price</th><th>Status</th></tr></thead><tbody>${variantRows}</tbody></table></div>` : ''}</article><aside class="panel"><h2>Product facts</h2><dl class="specs">${specs}</dl></aside></div></section>
    <section class="section alt"><div class="wrap"><div class="eyebrow">Local service</div><h2>Ask at our Ja-Ela or Kandana phone shop</h2><div class="branches">${CONFIG.stores.map((store) => `<article><h3>${escapeHtml(store.name)}</h3><p>${escapeHtml(store.address)}</p><a href="/stores/${store.slug}">Branch details and map</a></article>`).join('')}</div></div></section>
    ${related.length ? `<section class="section"><div class="wrap"><div class="eyebrow">Compare options</div><h2>Related ${escapeHtml(product.Brand || product.category)} products</h2><div class="cards">${related.map(productCard).join('')}</div></div></section>` : ''}
    <section class="section alt"><div class="wrap"><h2>Buying an iPhone or phone locally?</h2><p>Use our practical guides to compare storage, condition, battery health, warranty and accessories before choosing.</p><div class="actions"><a class="button light" href="/iphones-ja-ela-kandana.html">iPhones in Ja-Ela &amp; Kandana</a><a class="button light" href="/iphone-buying-guide-ja-ela-kandana.html">iPhone buying guide</a><a class="button light" href="/used-iphone-inspection-checklist-ja-ela-kandana.html">Used iPhone checklist</a></div></div></section>
  </main><div class="toast" id="toast" role="status">Added to cart.</div>`;
  const scripts = `<script id="cart-product" type="application/json">${safeJson(cartPayload)}</script><script>
  (() => { const button = document.getElementById('add-cart'); if (!button || button.disabled) return; button.addEventListener('click', () => { try { const item = JSON.parse(document.getElementById('cart-product').textContent); const key = 'dpk_mobile_cart'; const cart = JSON.parse(localStorage.getItem(key) || '[]'); const found = cart.find((entry) => entry.cartItemId === item.cartItemId); if (found) found.qty += 1; else cart.push(item); localStorage.setItem(key, JSON.stringify(cart)); const toast = document.getElementById('toast'); toast.classList.add('show'); button.textContent = 'Added — view cart'; button.onclick = () => { location.href = '/cart'; }; setTimeout(() => toast.classList.remove('show'), 2500); } catch { location.href = '/cart'; } }); })();
  </script>`;
  return pageShell({ title, description: metaDescription, canonical, image: images[0], schema: productSchema(product, pricing, stock, canonical, images, description), body, scripts });
}

function brandPage(brand, products) {
  const slug = brandSlug(brand);
  const canonical = `${SITE_URL}/brands/${slug}.html`;
  if (!products.length) {
    const title = `${brand} Products | DPK Mobile`;
    const description = `There are no ${brand} products listed in the DPK Mobile catalog right now. Browse other phones and accessories or contact our Ja-Ela and Kandana team.`;
    const schema = { '@context': 'https://schema.org', '@graph': [
      { '@type': 'CollectionPage', name: title, url: canonical, description },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: 'Brands', item: `${SITE_URL}/brands` },
        { '@type': 'ListItem', position: 3, name: brand, item: canonical },
      ] },
    ] };
    const body = `<main><div class="wrap crumbs"><a href="/">Home</a> / <a href="/brands">Brands</a> / ${escapeHtml(brand)}</div><section class="hero"><div class="wrap collection-hero"><h1>${escapeHtml(brand)} products</h1><p class="lede">${escapeHtml(description)}</p><div class="actions" style="justify-content:center"><a class="button primary" href="/shop">Browse current products</a><a class="button light" href="/brands">All brands</a></div></div></section><section class="section alt"><div class="wrap"><h2>Ask our local team</h2><p>Stock changes. Call or message DPK Mobile if you are looking for a specific ${escapeHtml(brand)} model.</p><div class="actions"><a class="button secondary" href="https://wa.me/${CONFIG.whatsapp}">Ask on WhatsApp</a><a class="button light" href="/stores/ja-ela">Ja-Ela branch</a><a class="button light" href="/stores/kandana">Kandana branch</a></div></div></section></main>`;
    return pageShell({ title: truncate(title, 68), description: truncate(description, 170), canonical, schema, body, robots: 'noindex, follow' });
  }
  const isApple = slug === 'apple';
  const heading = isApple ? 'Apple iPhones and products in Ja-Ela & Kandana' : `${brand} products in Ja-Ela & Kandana`;
  const description = isApple
    ? `Browse ${products.length} current Apple catalogue listings from DPK Mobile. Compare iPhone prices and models, then confirm availability at Ja-Ela or Kandana.`
    : `Browse ${products.length} current ${brand} products from DPK Mobile, compare listed prices and contact our Ja-Ela or Kandana branch to confirm availability.`;
  const itemList = products.map((product, index) => ({
    '@type': 'ListItem', position: index + 1, name: product.Product_Name,
    url: `${SITE_URL}${encodedProductPath(product.Product_ID)}`,
  }));
  const schema = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'CollectionPage', '@id': `${canonical}#page`, name: heading, description, url: canonical, mainEntity: { '@id': `${canonical}#products` } },
    { '@type': 'ItemList', '@id': `${canonical}#products`, numberOfItems: products.length, itemListElement: itemList },
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
      { '@type': 'ListItem', position: 2, name: 'Brands', item: `${SITE_URL}/brands` },
      { '@type': 'ListItem', position: 3, name: brand, item: canonical },
    ] },
  ] };
  const image = products.map((product) => absoluteImage(product.Image_URL1)).find(Boolean);
  const body = `<main><div class="wrap crumbs"><a href="/">Home</a> / <a href="/brands">Brands</a> / ${escapeHtml(brand)}</div><section class="hero"><div class="wrap collection-hero"><div class="eyebrow">Live Google Sheet catalogue · ${products.length} listings</div><h1>${escapeHtml(heading)}</h1><p class="lede">${escapeHtml(description)}</p>${isApple ? '<div class="actions" style="justify-content:center"><a class="button light" href="/iphone-18-ja-ela-kandana.html">iPhone 18 in Ja-Ela</a><a class="button light" href="/iphone-18-pro-ja-ela-kandana.html">iPhone 18 Pro in Ja-Ela</a><a class="button light" href="/iphones-ja-ela-kandana.html">iPhone buying options</a></div>' : ''}</div></section><section class="section"><div class="wrap"><h2>Current ${escapeHtml(brand)} catalogue</h2><p>These listings are generated from the same product data used by the DPK Mobile shop. Open a product to see its current listed price, variants and contact options.</p><div class="cards">${products.map(productCard).join('')}</div></div></section><section class="section alt"><div class="wrap"><h2>Confirm before visiting</h2><p>Online prices and branch availability may change. Contact DPK Mobile in Ja-Ela or Kandana to confirm the exact product, colour, condition and warranty.</p><div class="actions"><a class="button secondary" href="https://wa.me/${CONFIG.whatsapp}">Ask on WhatsApp</a><a class="button light" href="/stores/ja-ela">Ja-Ela branch</a><a class="button light" href="/stores/kandana">Kandana branch</a></div></div></section></main>`;
  return pageShell({ title: truncate(`${heading} | DPK Mobile`, 68), description: truncate(description, 170), canonical, image, schema, body });
}

const catalog = await loadBuildCatalog();
await rm(PRODUCT_DIR, { recursive: true, force: true });
await rm(BRAND_DIR, { recursive: true, force: true });
await mkdir(PRODUCT_DIR, { recursive: true });
await mkdir(BRAND_DIR, { recursive: true });

const brands = new Map();
for (const product of catalog.products) {
  const filename = `${encodeURIComponent(product.Product_ID)}.html`;
  await writeFile(resolve(PRODUCT_DIR, filename), productPage(product, catalog.products), 'utf8');
  const brand = canonicalBrand(product.Brand) || 'Other';
  if (!brands.has(brand)) brands.set(brand, []);
  brands.get(brand).push(product);
}
for (const brand of BRAND_NAMES) if (!brands.has(brand)) brands.set(brand, []);
for (const [brand, products] of brands) {
  await writeFile(resolve(BRAND_DIR, `${brandSlug(brand)}.html`), brandPage(brand, products), 'utf8');
}

await saveBuildCatalog({ products: catalog.products, source: catalog.source });
const appleProducts = catalog.products.filter((product) => /apple|iphone/i.test(`${product.Brand} ${product.Product_Name}`));
const iphone18 = appleProducts.filter((product) => /iphone\s*18/i.test(product.Product_Name));
console.log(`Catalog SEO: wrote ${catalog.products.length} product pages and ${brands.size} brand pages from ${catalog.source}.`);
console.log(`Catalog SEO: ${appleProducts.length} Apple/iPhone listings, including ${iphone18.length} iPhone 18 listings.`);
