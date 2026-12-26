const origin = 'https://dpkmobile.com';
const checks = [
  { path: '/', title: 'DPK Mobile | Phone Shop in Ja-Ela & Kandana', h1: 'Big on possibilities.' },
  { path: '/shop', title: 'Phones, Tech & Accessories in Ja-Ela & Kandana | DPK Mobile', h1: 'Explore all products' },
  { path: '/phones', title: 'Mobile Phones in Ja-Ela & Kandana | DPK Mobile', h1: 'Mobile phones' },
  { path: '/about', title: 'About DPK Mobile | Phone Shops in Ja-Ela & Kandana', h1: 'Great technology.' },
  { path: '/stores/ja-ela', title: 'Phone Shop in Ja-Ela | DPK Mobile Ja-Ela', h1: 'Phone shop in' },
  { path: '/stores/kandana', title: 'Phone Shop in Kandana | DPK Mobile Kandana', h1: 'Phone shop in' },
  { path: '/robots.txt', contains: 'Sitemap: https://dpkmobile.com/sitemap.xml', type: 'text/plain' },
  { path: '/sitemap.xml', contains: '<loc>https://dpkmobile.com/phones</loc>', type: 'xml' },
  { path: '/iphone-18-ja-ela-kandana.html', h1: 'Find the right iPhone 18 option near Ja-Ela or Kandana.' },
  { path: '/product/PRD004', h1: 'Apple iPhone 18 Pro (eSIM)' },
  { path: '/brands/apple.html', h1: 'Apple iPhones and products in Ja-Ela &amp; Kandana' },
];
const failures = [];

for (const check of checks) {
  const url = `${origin}${check.path}`;
  try {
    const response = await fetch(url, {
      redirect: 'follow', signal: AbortSignal.timeout(20_000),
      headers: { 'user-agent': 'DPK-Mobile-SEO-Deployment-Check/2.0' },
    });
    const body = await response.text();
    const type = response.headers.get('content-type') || '';
    if (!response.ok) failures.push(`${url}: HTTP ${response.status}`);
    else if (check.type && !type.includes(check.type)) failures.push(`${url}: unexpected content type ${type}`);
    else if (check.contains && !body.includes(check.contains)) failures.push(`${url}: expected content missing`);
    else if (check.title && !body.includes(`<title>${check.title.replaceAll('&', '&amp;')}</title>`)) failures.push(`${url}: page-specific title missing`);
    else if (check.h1 && !body.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]?.includes(check.h1)) failures.push(`${url}: server-rendered H1 missing`);
    else if (check.title && !body.includes(`<link rel="canonical" href="${url}"`)) failures.push(`${url}: self-canonical missing`);
    else if (check.title && body.includes('<div id="root"></div>')) failures.push(`${url}: initial HTML has an empty root`);
    else console.log(`PASS ${response.status} ${url}`);
  } catch (error) {
    failures.push(`${url}: ${error.message}`);
  }
}

for (const url of ['http://dpkmobile.com/', 'http://www.dpkmobile.com/', 'https://www.dpkmobile.com/']) {
  try {
    const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(20_000) });
    const location = response.headers.get('location') || '';
    if (![301, 308].includes(response.status) || location !== `${origin}/`) {
      failures.push(`${url}: expected a permanent one-hop redirect to ${origin}/, received HTTP ${response.status}${location ? ` to ${location}` : ''}`);
    } else console.log(`PASS ${response.status} ${url} → ${location}`);
  } catch (error) {
    failures.push(`${url}: ${error.message}`);
  }
}

if (failures.length) {
  console.error('\nLive SEO deployment check failed:');
  failures.forEach((failure) => console.error(`- ${failure}`));
  process.exitCode = 1;
} else {
  console.log('\nLive SEO deployment check passed. Submit the sitemap and inspect priority URLs in Google Search Console.');
}
