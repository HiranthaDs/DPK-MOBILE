# DPK Mobile SEO deployment and indexing checklist

The code can make the site crawlable and relevant, but no code or meta tag can guarantee the first Google result. Ranking also depends on deployment, inventory, Google Business Profile signals, competitors, links, reviews, user location and time.

## Current live-site blocker found on 2026-11-21

Before this update is deployed:

- `https://dpkmobile.com/robots.txt` returns Netlify's 404 page.
- `https://dpkmobile.com/sitemap.xml` returns Netlify's 404 page.
- `https://dpkmobile.com/iphone-pro-max-ja-ela-kandana.html` returns 404.
- The live homepage is an older 775-byte build, not the current repository build.

That means the new SEO work is not live yet. A successful repository build is not enough; Netlify must publish the resulting `dist` directory.

## Deploy

1. In Netlify, confirm the production branch is the branch containing these changes.
2. Confirm the build command is `npm run build`.
3. Confirm the publish directory is `dist`.
4. Trigger a production deploy and wait for a successful result.
5. Do not manually upload only `index.html`; the complete `dist` directory is required.
6. Run `npm run seo:live`. Do not submit URLs to Google until every live check passes.

The checked-in `netlify.toml` defines the same settings. The build fails if the generated SEO pages have duplicate or invalid metadata, invalid JSON-LD, insufficient visible content, missing store links, missing sitemap entries or missing crawl files.

The current build creates 19 static guide/hub pages that do not depend on the product CSV for their visible article content. It also creates responsive local editorial images, page-specific social previews and image-sitemap records.

The build also reads the Apps Script catalogue API and falls back to the published Google Sheet CSV. It currently generates 237 server-readable product pages and 35 brand collections. Netlify internally serves those files at the existing public `/product/{Product_ID}` and `/brands/{brand}.html` URLs, so Google receives the product name, price, images, description, canonical and Product/Offer JSON-LD in the initial HTML. The generated directories are intentionally ignored by Git because `npm run build` recreates and audits them from the current Sheet every time.

## Verify immediately after deploy

Each URL must return HTTP 200 and the correct content type:

- `https://dpkmobile.com/`
- `https://dpkmobile.com/robots.txt`
- `https://dpkmobile.com/sitemap.xml`
- `https://dpkmobile.com/local-phone-shopping-guides.html`
- `https://dpkmobile.com/iphones-ja-ela-kandana.html`
- `https://dpkmobile.com/iphone-18-ja-ela-kandana.html`
- `https://dpkmobile.com/iphone-18-pro-ja-ela-kandana.html`
- `https://dpkmobile.com/iphone-18-pro-max-ja-ela-kandana.html`
- `https://dpkmobile.com/iphone-battery-health-guide-ja-ela-kandana.html`
- `https://dpkmobile.com/used-iphone-inspection-checklist-ja-ela-kandana.html`
- `https://dpkmobile.com/product/PRD004`
- `https://dpkmobile.com/brands/apple.html`
- `https://dpkmobile.com/stores/ja-ela`
- `https://dpkmobile.com/stores/kandana`

Also verify that a generated guide's page source contains its title, description, canonical, visible content and JSON-LD without requiring JavaScript.

## Google Search Console

1. Create or open a Domain property for `dpkmobile.com`.
2. Submit `https://dpkmobile.com/sitemap.xml`.
3. Use URL Inspection on the homepage, both store pages, the guide hub and the four main iPhone pages.
4. Run **Test live URL**, then request indexing only after the live test sees the new content.
5. Check **Page indexing**, **Sitemaps**, **Core Web Vitals** and **Enhancements** weekly.
6. In **Performance**, track query, page, country and device. Compare 28-day periods instead of checking a single manual search.

Do not repeatedly request indexing every day. Resubmit only after a meaningful page change or when Google reports a crawl problem.

## Local SEO outside the website

Maintain a separate, verified Google Business Profile for each real branch:

- DPK Mobile Ja-Ela — EL 15/1, Ground Floor, Realty Plaza, Ja-Ela 11350
- DPK Mobile Kandana — No. 53, Colombo Road, Kandana

For each profile:

- Use the same name, address and phone shown on the website.
- Set the correct primary and secondary categories.
- Add accurate hours, storefront photos, interior photos and product photos.
- Link each profile to its matching store page.
- Answer questions and respond to reviews professionally.
- Ask real customers for honest reviews without incentives or fabricated content.
- Keep temporary hours and closures current.

The local map pack is heavily influenced by Google Business Profile relevance, distance and prominence; website meta tags alone cannot control it.

## Inventory and content maintenance

- Publish real iPhone product listings when the business actually has them.
- Every listing needs an exact product name, original description, price, condition, storage, colour, warranty, availability and useful images.
- Remove or mark sold-out products accurately; never leave false “in stock” claims.
- Update guide dates only after a genuine content review.
- Add useful guides in response to Search Console queries and real customer questions, not by cloning city/model keyword pages.
- Do not add a `meta keywords` tag. Google ignores it.
- Do not buy spam links, fabricate reviews, hide keywords or generate hundreds of near-duplicate location pages.

## Expectations

Indexing can begin after a successful deploy and Search Console submission, but competitive local rankings usually require sustained inventory quality, Business Profile work, genuine reviews, citations/links and measurement over weeks or months. Record the pre-deploy Search Console baseline so progress can be shown to the client with evidence.
