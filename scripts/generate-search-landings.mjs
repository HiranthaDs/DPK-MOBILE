import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { searchLandingHub, searchLandingPages } from './search-landing-data.mjs';

const siteUrl = 'https://dpkmobile.com';
const output = (slug) => resolve('public', `${slug}.html`);
const pageUrl = (slug) => `${siteUrl}/${slug}.html`;
const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);
const safeJson = (value) => JSON.stringify(value).replace(/</g, '\\u003c');
const stripHtml = (value) => String(value).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

function relatedPages(page) {
  const requested = new Set(page.related || []);
  const matches = searchLandingPages.filter((item) => item.slug !== page.slug && requested.has(item.slug));
  return matches.length ? matches : searchLandingPages.filter((item) => item.slug !== page.slug).slice(0, 4);
}

function schemaFor(page) {
  const url = pageUrl(page.slug);
  const breadcrumbId = `${url}#breadcrumb`;
  const webpageId = `${url}#webpage`;
  const content = [
    page.intro,
    page.advice,
    ...(page.sections || []).flatMap((section) => [section.title, ...(section.paragraphs || [])]),
    ...(page.checklist || []),
  ].join(' ');
  const webPage = {
    '@type': page.type === 'article' ? 'WebPage' : 'CollectionPage',
    '@id': webpageId,
    url,
    name: page.title,
    description: page.description,
    inLanguage: 'en-LK',
    isPartOf: { '@id': `${siteUrl}/#website` },
    publisher: { '@id': `${siteUrl}/#organization` },
    about: { '@type': 'Thing', name: page.focus },
    breadcrumb: { '@id': breadcrumbId },
    dateModified: page.updated,
    primaryImageOfPage: {
      '@type': 'ImageObject',
      contentUrl: new URL(page.image.src, siteUrl).href,
      caption: page.image.caption,
      width: page.image.width,
      height: page.image.height,
    },
  };
  const article = page.type === 'article' ? {
    '@type': 'Article',
    '@id': `${url}#article`,
    headline: page.heading,
    description: page.description,
    inLanguage: 'en-LK',
    datePublished: page.published,
    dateModified: page.updated,
    wordCount: stripHtml(content).split(/\s+/).filter(Boolean).length,
    author: { '@id': `${siteUrl}/#organization` },
    publisher: { '@id': `${siteUrl}/#organization` },
    about: { '@type': 'Thing', name: page.focus },
    keywords: page.tags,
    mainEntityOfPage: { '@id': webpageId },
    image: new URL(page.image.src, siteUrl).href,
  } : null;
  const breadcrumb = {
    '@type': 'BreadcrumbList',
    '@id': breadcrumbId,
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${siteUrl}/` },
      { '@type': 'ListItem', position: 2, name: 'Local shopping guides', item: pageUrl(searchLandingHub.slug) },
      { '@type': 'ListItem', position: 3, name: page.focus, item: url },
    ],
  };
  const faq = {
    '@type': 'FAQPage',
    '@id': `${url}#faq`,
    mainEntity: (page.faq || []).map(([question, answer]) => ({
      '@type': 'Question',
      name: question,
      acceptedAnswer: { '@type': 'Answer', text: answer },
    })),
  };
  const itemList = {
    '@type': 'ItemList',
    '@id': `${url}#options`,
    name: `${page.focus} options and resources`,
    itemListElement: (page.cards || []).map(([name, detail, href], index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name,
      description: detail,
      ...(href ? { url: new URL(href, `${siteUrl}/`).href } : {}),
    })),
  };
  return safeJson({
    '@context': 'https://schema.org',
    '@graph': [webPage, article, breadcrumb, faq, itemList].filter(Boolean),
  });
}

function renderCards(page) {
  return page.cards.map(([name, detail, href]) => `<article class="option-card">
            <span class="option-card__mark" aria-hidden="true"></span>
            <h3>${escapeHtml(name)}</h3>
            <p>${escapeHtml(detail)}</p>
            ${href ? `<a href="${escapeHtml(href)}" aria-label="Read more about ${escapeHtml(name)}">View details</a>` : ''}
          </article>`).join('\n          ');
}

function renderSections(page) {
  return (page.sections || []).map((section, index) => `<section class="guide-section" aria-labelledby="guide-${index}">
        <div><span class="guide-number" aria-hidden="true">${String(index + 1).padStart(2, '0')}</span><h2 id="guide-${index}">${escapeHtml(section.title)}</h2></div>
        <div>${(section.paragraphs || []).map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join('')}</div>
      </section>`).join('\n      ');
}

function renderShell({ title, description, canonical, image, imageAlt, ogType = 'website', published, updated, tags = [], schema, body }) {
  const socialImage = new URL(image || '/Icon.png', siteUrl).href;
  const articleMeta = ogType === 'article' ? `
  <meta property="article:published_time" content="${escapeHtml(published)}" />
  <meta property="article:modified_time" content="${escapeHtml(updated)}" />
  <meta property="article:section" content="Local phone buying guides" />
  ${tags.map((tag) => `<meta property="article:tag" content="${escapeHtml(tag)}" />`).join('\n  ')}` : '';
  return `<!doctype html>
<html lang="en-LK">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />
  <meta name="googlebot" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />
  <meta name="author" content="DPK Mobile" />
  <meta name="theme-color" content="#000092" />
  <link rel="canonical" href="${canonical}" />
  <link rel="alternate" hreflang="en-LK" href="${canonical}" />
  <link rel="alternate" hreflang="x-default" href="${canonical}" />
  <link rel="icon" href="/Icon.png" type="image/png" />
  <meta property="og:site_name" content="DPK Mobile" />
  <meta property="og:locale" content="en_LK" />
  <meta property="og:type" content="${ogType}" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:url" content="${canonical}" />
  <meta property="og:image" content="${socialImage}" />
  <meta property="og:image:width" content="1600" />
  <meta property="og:image:height" content="900" />
  <meta property="og:image:alt" content="${escapeHtml(imageAlt || 'DPK Mobile phone and technology shopping guide')}" />
  ${articleMeta}
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(title)}" />
  <meta name="twitter:description" content="${escapeHtml(description)}" />
  <meta name="twitter:image" content="${socialImage}" />
  <link rel="stylesheet" href="/search-landings.css" />
  <script type="application/ld+json">${schema}</script>
</head>
<body>
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header"><div class="wrap header-inner">
    <a class="brand" href="/" aria-label="DPK Mobile home"><span class="brand-icon"><img src="/Icon.png" alt="" width="38" height="38" /></span><span><strong>DPK MOBILE</strong><small>JA-ELA · KANDANA</small></span></a>
    <nav aria-label="Main navigation"><a href="/phones">Phones</a><a href="/brands/apple.html">Apple</a><a href="/stores/ja-ela">Ja-Ela shop</a><a href="/stores/kandana">Kandana shop</a><a href="/local-phone-shopping-guides.html">Buying guides</a></nav>
    <a class="header-call" href="tel:0773852437">Call 077 385 2437</a>
  </div></header>
  ${body}
  <footer class="site-footer"><div class="wrap footer-inner"><div><a class="footer-brand" href="/">DPK MOBILE</a><p>Your local phone and technology shop in Ja-Ela and Kandana.</p></div><div><a href="/about">About DPK Mobile</a><a href="/brands">All brands</a><a href="/local-phone-shopping-guides.html">Local shopping guides</a><a href="tel:0773852437">077 385 2437</a><a href="mailto:info@dpkmobiles.com">info@dpkmobiles.com</a></div></div><div class="wrap footer-bottom"><span>© ${new Date().getFullYear()} DPK Mobile</span><span>Website designed and developed by <a href="https://www.hichweb.com" rel="noreferrer">HICH WEB</a></span></div></footer>
</body>
</html>
`;
}

function renderPage(page) {
  const url = pageUrl(page.slug);
  const whatsapp = `https://wa.me/94773852437?text=${encodeURIComponent(`Hello DPK Mobile, I would like to ask about ${page.focus}. Please confirm the exact model, price and branch availability.`)}`;
  const faqs = page.faq.map(([question, answer]) => `<details><summary>${escapeHtml(question)}</summary><p>${escapeHtml(answer)}</p></details>`).join('');
  const related = relatedPages(page).map((item) => `<a href="/${escapeHtml(item.slug)}.html"><strong>${escapeHtml(item.focus)}</strong><span>${escapeHtml(item.description)}</span></a>`).join('');
  const sources = (page.sources || []).length ? `<aside class="source-note" aria-labelledby="source-heading"><h2 id="source-heading">Official sources for technical details</h2><p>Use official manufacturer information for specifications. Contact DPK Mobile for local price, condition, warranty and availability.</p><ul>${page.sources.map(([label, href]) => `<li><a href="${escapeHtml(href)}" rel="noreferrer">${escapeHtml(label)}</a></li>`).join('')}</ul></aside>` : '';
  const body = `<main id="main">
    <div class="wrap"><nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><a href="/local-phone-shopping-guides.html">Local guides</a><span aria-hidden="true">/</span><span aria-current="page">${escapeHtml(page.focus)}</span></nav></div>
    <article>
      <header class="hero wrap">
        <div class="hero-copy"><span class="eyebrow">${escapeHtml(page.eyebrow)}</span><h1>${escapeHtml(page.heading)}</h1><p>${escapeHtml(page.intro)}</p><div class="hero-actions"><a class="button button-primary" href="${escapeHtml(page.catalogUrl)}">${escapeHtml(page.catalogLabel)}</a><a class="button button-outline" href="${escapeHtml(whatsapp)}">Ask on WhatsApp</a></div><p class="updated">Reviewed ${escapeHtml(page.updated)} · Availability changes, so contact us before travelling.</p></div>
        <aside class="hero-aside" aria-label="Shop locally"><span class="hero-aside__eyebrow">SHOP WITH LOCAL SUPPORT</span><strong>Search online.<br />Confirm nearby.</strong><p>Check current listings, then ask which branch has the exact item.</p><div class="hero-aside__places"><a href="/stores/ja-ela">Ja-Ela store</a><a href="/stores/kandana">Kandana store</a></div></aside>
      </header>
      <figure class="article-media wrap"><picture><source srcset="${escapeHtml(page.image.srcset)}" sizes="(max-width: 620px) calc(100vw - 32px), (max-width: 1248px) calc(100vw - 48px), 1200px" type="image/webp" /><img src="${escapeHtml(page.image.src)}" alt="${escapeHtml(page.image.alt)}" width="${page.image.width}" height="${page.image.height}" fetchpriority="high" decoding="async" /></picture><figcaption>${escapeHtml(page.image.caption)}</figcaption></figure>
      <div class="topic-tags wrap" aria-label="Page topics"><span>Topics</span>${page.tags.map((tag) => `<a href="/local-phone-shopping-guides.html">${escapeHtml(tag)}</a>`).join('')}</div>
      <section class="section wrap" aria-labelledby="options-heading"><div class="section-heading"><div><span class="eyebrow">START HERE</span><h2 id="options-heading">${escapeHtml(page.focus)}</h2></div><p>Compare exact products and confirm current retail details before making a journey or payment.</p></div><div class="option-grid">${renderCards(page)}</div></section>
      <section class="advice-band" aria-labelledby="advice-heading"><div class="wrap advice-inner"><div><span class="eyebrow">PRACTICAL BUYING ADVICE</span><h2 id="advice-heading">${escapeHtml(page.adviceTitle)}</h2></div><p>${escapeHtml(page.advice)}</p></div></section>
      <section class="checklist-section wrap" aria-labelledby="checklist-heading"><div><span class="eyebrow">SAVE THIS CHECKLIST</span><h2 id="checklist-heading">${escapeHtml(page.checklistTitle)}</h2><p>Use the same questions for every listing so your comparison stays fair.</p></div><ol>${page.checklist.map((item) => `<li><span aria-hidden="true">✓</span>${escapeHtml(item)}</li>`).join('')}</ol></section>
      <div class="guide-sections wrap">${renderSections(page)}</div>
      ${sources}
      <section class="section wrap" aria-labelledby="stores-heading"><div class="section-heading"><div><span class="eyebrow">VISIT A PHONE SHOP NEAR YOU</span><h2 id="stores-heading">DPK Mobile in Ja-Ela and Kandana</h2></div><p>Contact us first when you need a particular model, capacity, colour or accessory.</p></div><div class="store-grid">
        <article class="store-card"><span>JA-ELA</span><h3>DPK Mobile Ja-Ela</h3><p>EL 15/1, Ground Floor, Realty Plaza,<br />Ja-Ela 11350</p><a href="/stores/ja-ela">Store details and directions</a></article>
        <article class="store-card"><span>KANDANA</span><h3>DPK Mobile Kandana</h3><p>No. 53, Colombo Road,<br />Kandana</p><a href="/stores/kandana">Store details and directions</a></article>
      </div></section>
      <section class="section section-faq wrap" aria-labelledby="faq-heading"><span class="eyebrow">QUICK ANSWERS</span><h2 id="faq-heading">Frequently asked questions</h2><div class="faqs">${faqs}</div></section>
      <section class="related-section wrap" aria-labelledby="related-heading"><div><span class="eyebrow">CONTINUE RESEARCHING</span><h2 id="related-heading">Related local buying guides</h2></div><div class="related-links">${related}</div></section>
    </article>
  </main>`;
  return renderShell({ title: page.title, description: page.description, canonical: url, image: page.image.src, imageAlt: page.image.alt, ogType: page.type === 'article' ? 'article' : 'website', published: page.published, updated: page.updated, tags: page.tags, schema: schemaFor(page), body });
}

function renderHub() {
  const url = pageUrl(searchLandingHub.slug);
  const groups = [
    ['iPhone model and local search guides', searchLandingPages.filter((page) => /^(?:iphones-ja-ela|iphone-18|iphone-pro-max)/.test(page.slug))],
    ['iPhone buying advice', searchLandingPages.filter((page) => /^(?:iphone|used-iphone|new-vs)/.test(page.slug) && !/^(?:iphones-ja-ela|iphone-18|iphone-pro-max)/.test(page.slug))],
    ['Other phone and accessory guides', searchLandingPages.filter((page) => !(/^(?:iphone|iphones|used-iphone|new-vs)/.test(page.slug)))],
  ];
  const schema = safeJson({
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'CollectionPage', '@id': `${url}#webpage`, url, name: searchLandingHub.title, description: searchLandingHub.description, inLanguage: 'en-LK', isPartOf: { '@id': `${siteUrl}/#website` }, publisher: { '@id': `${siteUrl}/#organization` }, dateModified: searchLandingHub.updated, primaryImageOfPage: { '@type': 'ImageObject', contentUrl: new URL(searchLandingHub.image.src, siteUrl).href, caption: searchLandingHub.image.caption, width: searchLandingHub.image.width, height: searchLandingHub.image.height } },
      { '@type': 'ItemList', '@id': `${url}#guides`, itemListElement: searchLandingPages.map((page, index) => ({ '@type': 'ListItem', position: index + 1, name: page.focus, url: pageUrl(page.slug) })) },
      { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: `${siteUrl}/` }, { '@type': 'ListItem', position: 2, name: 'Local shopping guides', item: url }] },
    ],
  });
  const lists = groups.map(([heading, pages], index) => `<section class="hub-group" aria-labelledby="hub-${index}"><h2 id="hub-${index}">${escapeHtml(heading)}</h2><div class="hub-grid">${pages.map((page) => `<a href="/${escapeHtml(page.slug)}.html"><img src="${escapeHtml(page.image.src.replace('-1600.webp', '-800.webp'))}" alt="" width="800" height="450" loading="lazy" decoding="async" /><span>${escapeHtml(page.type === 'article' ? 'BUYING GUIDE' : 'LOCAL SHOPPING PAGE')}</span><h3>${escapeHtml(page.focus)}</h3><p>${escapeHtml(page.description)}</p></a>`).join('')}</div></section>`).join('');
  const body = `<main id="main"><div class="wrap"><nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><span aria-current="page">Local shopping guides</span></nav></div><header class="hub-hero wrap"><span class="eyebrow">DPK MOBILE KNOWLEDGE CENTRE</span><h1>Phone and iPhone buying guides for Ja-Ela and Kandana.</h1><p>${escapeHtml(searchLandingHub.description)} Every page is written for shoppers, uses truthful availability language and links to the real local branches.</p></header><figure class="article-media wrap"><picture><source srcset="${escapeHtml(searchLandingHub.image.srcset)}" sizes="(max-width: 620px) calc(100vw - 32px), (max-width: 1248px) calc(100vw - 48px), 1200px" type="image/webp" /><img src="${escapeHtml(searchLandingHub.image.src)}" alt="${escapeHtml(searchLandingHub.image.alt)}" width="${searchLandingHub.image.width}" height="${searchLandingHub.image.height}" fetchpriority="high" decoding="async" /></picture><figcaption>${escapeHtml(searchLandingHub.image.caption)}</figcaption></figure><div class="hub-groups wrap">${lists}</div><section class="contact-band"><div class="wrap"><div><span class="eyebrow">NEED A CURRENT ANSWER?</span><h2>Ask about the exact product before you travel.</h2><p>Send the model, storage, colour and preferred branch. We will help you check current details.</p></div><a class="button button-primary" href="https://wa.me/94773852437">Ask DPK Mobile on WhatsApp</a></div></section></main>`;
  return renderShell({ title: searchLandingHub.title, description: searchLandingHub.description, canonical: url, image: searchLandingHub.image.src, imageAlt: searchLandingHub.image.alt, schema, body });
}

await Promise.all([
  ...searchLandingPages.map((page) => writeFile(output(page.slug), renderPage(page), 'utf8')),
  writeFile(output(searchLandingHub.slug), renderHub(), 'utf8'),
]);
console.log(`Landing pages: wrote ${searchLandingPages.length} guides plus the local guide hub.`);
