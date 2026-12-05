const checks = [
  {
    path: '/',
    contains: '<title>DPK Mobile | Phone Shop in Ja-Ela & Kandana</title>',
  },
  {
    path: '/robots.txt',
    contains: 'Sitemap: https://dpkmobile.com/sitemap.xml',
    contentType: 'text/plain',
  },
  {
    path: '/sitemap.xml',
    contains: '<loc>https://dpkmobile.com/iphone-18-ja-ela-kandana.html</loc>',
    contentType: 'xml',
  },
  {
    path: '/iphone-18-ja-ela-kandana.html',
    contains: '<h1>Find the right iPhone 18 option near Ja-Ela or Kandana.</h1>',
  },
  {
    path: '/iphone-18-pro-ja-ela-kandana.html',
    contains: '<title>iPhone 18 Pro in Ja-Ela &amp; Kandana | DPK Mobile</title>',
  },
  {
    path: '/iphones-ja-ela-kandana.html',
    contains: '<title>iPhones in Ja-Ela &amp; Kandana | DPK Mobile</title>',
  },
  {
    path: '/product/PRD004',
    contains: '<h1>Apple iPhone 18 Pro (eSIM)</h1>',
  },
  {
    path: '/brands/apple.html',
    contains: '<h1>Apple iPhones and products in Ja-Ela &amp; Kandana</h1>',
  },
];

const origin = 'https://dpkmobile.com';
const failures = [];

for (const check of checks) {
  const url = `${origin}${check.path}`;
  try {
    const response = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(20_000),
      headers: { 'user-agent': 'DPK-Mobile-SEO-Deployment-Check/1.0' },
    });
    const body = await response.text();
    const contentType = response.headers.get('content-type') || '';
    if (!response.ok) failures.push(`${url}: HTTP ${response.status}`);
    else if (check.contentType && !contentType.includes(check.contentType)) failures.push(`${url}: unexpected content type ${contentType}`);
    else if (!body.includes(check.contains)) failures.push(`${url}: expected production SEO content is missing`);
    else console.log(`PASS ${response.status} ${url}`);
  } catch (error) {
    failures.push(`${url}: ${error.message}`);
  }
}

if (failures.length) {
  console.error('\nLive SEO deployment check failed:');
  failures.forEach((failure) => console.error(`- ${failure}`));
  console.error('\nDeploy the complete dist directory, then run npm run seo:live again.');
  process.exitCode = 1;
} else {
  console.log('\nLive SEO deployment check passed. Submit the sitemap and inspect the priority URLs in Google Search Console.');
}
