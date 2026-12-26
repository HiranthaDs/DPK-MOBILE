# DPK Mobile SEO deployment and indexing checklist

The code can make the site crawlable and relevant, but no code or meta tag can guarantee the first Google result. Ranking also depends on deployment, inventory, Google Business Profile signals, competitors, links, reviews, user location and time.

## Live-site findings checked on 2026-12-26

Before this update is deployed, the live Cloudflare site serves:

- `robots.txt`, `sitemap.xml`, guide pages and product pages correctly.
- The homepage, shop, About and store pages with an empty React root in the initial HTML. The new build pre-renders those routes and hydrates the same UI in the browser.
- `/brands/apple.html` as the homepage because the Cloudflare `_redirects` rule adds `.html` twice. The new rule corrects the target.
- HTTP and `www` homepages with HTTP 200. They need a Cloudflare zone-level redirect rule to consolidate the canonical host.

The new build must be published before those code fixes appear on the live domain.

## Deploy

1. Publish the branch containing these changes through the existing Cloudflare Workers deployment. Its build command is `npm run build`, and its asset directory is `dist` as specified in `wrangler.json`.
2. Publish the complete `dist` directory, including `_redirects`, `_headers`, `seo-static/`, `catalog-snapshot.json`, products and guides.
3. In Cloudflare **Rules → Redirect Rules**, create one **Single Redirect** with this match expression:

   `((http.host eq "www.dpkmobile.com") or ((http.host eq "dpkmobile.com") and (http.request.scheme eq "http"))) and not starts_with(http.request.uri.path, "/.well-known/")`

   Set **Dynamic target URL** to `concat("https://dpkmobile.com", http.request.uri.path)`, **status** to `301`, and **Preserve query string** to **On**. The rule needs proxied DNS records for both hostnames. Cloudflare's static asset `_redirects` file does not support domain-level redirects.
4. Run `npm run seo:live`. It now checks initial HTML, product and brand rewrites, sitemap and all three alternate-host redirects.

The checked-in `netlify.toml` defines the same settings. The build fails if the generated SEO pages have duplicate or invalid metadata, invalid JSON-LD, insufficient visible content, missing store links, missing sitemap entries or missing crawl files.

The build creates 19 static guide/hub pages that do not depend on the product CSV for their visible article content. It also creates responsive local editorial images, page-specific social previews and image-sitemap records.

The build also reads the Apps Script catalogue API and falls back to the published Google Sheet CSV. It generates server-readable product pages and brand collections from current visible products. Cloudflare and Netlify rewrites serve those files at the existing public `/product/{Product_ID}` and `/brands/{brand}.html` URLs, so crawlers receive the product name, price, images, description, canonical and Product/Offer JSON-LD in the initial HTML. The generated directories are intentionally ignored by Git because `npm run build` recreates and audits them from the current Sheet every time.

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
