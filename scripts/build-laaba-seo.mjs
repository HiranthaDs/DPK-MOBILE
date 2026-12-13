import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { loadEnv } from "vite";
import {
  loadBuildCatalog,
  saveBuildCatalog,
  brandSlug,
} from "./catalog-build-data.mjs";
import { getPricing } from "../src/lib/catalog.js";
import { conditionGroup } from "../src/lib/condition.js";

const dist = resolve("dist");
const env = loadEnv("production", process.cwd(), "VITE_");
const site = (env.VITE_SITE_URL || "").replace(/\/$/, "");
if (site && !/^https?:\/\//.test(site))
  throw new Error("VITE_SITE_URL must be an absolute HTTP(S) URL.");
const escape = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const json = (value) => JSON.stringify(value).replaceAll("<", "\\u003c");
const template = await readFile(resolve(dist, "index.html"), "utf8");
const catalog = await loadBuildCatalog();
await saveBuildCatalog(catalog);
const store = {
  "@context": "https://schema.org",
  "@type": "ElectronicsStore",
  name: "Laaba Phones",
  telephone: "+94779019714",
  address: {
    "@type": "PostalAddress",
    streetAddress: "3XRR+GW8, Ja Ela-Ekala-Gampaha-Yakkala Hwy",
    addressLocality: "Gampaha",
    addressCountry: "LK",
  },
  ...(site ? { url: site, image: `${site}/laaba-logo.png` } : {}),
  hasMap: "https://www.google.com/maps?cid=1920491911681389002",
};
function page(
  title,
  description,
  path,
  schema = store,
  fallback = "",
  image = "/laaba-logo.png",
) {
  const canonical = site
    ? `<link rel="canonical" href="${escape(site + path)}"><meta property="og:url" content="${escape(site + path)}">`
    : "";
  return template
    .replace(/<title>.*?<\/title>/, `<title>${escape(title)}</title>`)
    .replace(
      /<meta name="description" content="[^"]*"\s*\/?\s*>/,
      `<meta name="description" content="${escape(description)}">`,
    )
    .replace(
      /<meta property="og:title" content="[^"]*"\s*\/?\s*>/,
      `<meta property="og:title" content="${escape(title)}">`,
    )
    .replace(
      /<meta property="og:description" content="[^"]*"\s*\/?\s*>/,
      `<meta property="og:description" content="${escape(description)}">`,
    )
    .replace(
      "</head>",
      `${canonical}<meta property="og:image" content="${escape(image.startsWith("http") ? image : site + image)}"><script id="page-structured-data" type="application/ld+json">${json(schema)}</script></head>`,
    )
    .replace(
      /<noscript>[\s\S]*?<\/noscript>/,
      `<noscript><h1>${escape(title)}</h1><p>${escape(description)}</p>${fallback}<a href="tel:0779019714">Call Laaba Phones: 077 901 9714</a></noscript>`,
    );
}
await mkdir(resolve(dist, "product-static"), { recursive: true });
await mkdir(resolve(dist, "brand-static"), { recursive: true });
const paths = [
  "/",
  "/phones",
  "/shop",
  "/accessories",
  "/tablets",
  "/laptops",
  "/smart-watches",
  "/brands",
  "/about",
  "/stores/gampaha",
];
for (const product of catalog.products) {
  const path = `/product/${encodeURIComponent(product.Product_ID)}`;
  const price = getPricing(product).current;
  const description = String(
    product.Description ||
      `${product.Product_Name} at Laaba Phones in Gampaha. Confirm condition, battery health, warranty and availability with our team.`,
  ).slice(0, 300);
  const soldOut =
    product.Stock_Qty === 0 ||
    /out[\s_-]*of[\s_-]*stock|sold[\s_-]*out/i.test(product.Status || "");
  const condition = conditionGroup(product.Condition);
  const schema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.Product_Name,
    description,
    ...(product.Image_URL1 ? { image: product.Image_URL1 } : {}),
    ...(product.Brand
      ? { brand: { "@type": "Brand", name: product.Brand } }
      : {}),
    ...(site ? { url: site + path } : {}),
    ...(price > 0
      ? {
          offers: {
            "@type": "Offer",
            price,
            priceCurrency: "LKR",
            seller: { "@type": "Organization", name: "Laaba Phones" },
            ...(soldOut
              ? { availability: "https://schema.org/OutOfStock" }
              : product.Stock_Qty > 0
                ? { availability: "https://schema.org/InStock" }
                : {}),
            ...(condition !== "unspecified"
              ? {
                  itemCondition: `https://schema.org/${condition === "preowned" ? "UsedCondition" : "NewCondition"}`,
                }
              : {}),
          },
        }
      : {}),
  };
  await writeFile(
    resolve(
      dist,
      "product-static",
      `${encodeURIComponent(product.Product_ID)}.html`,
    ),
    page(
      `${product.Product_Name} | Laaba Phones`,
      description,
      path,
      schema,
      `<p>${escape(product.Condition)} · ${price ? `LKR ${price}` : "Ask for price"}</p>`,
      product.Image_URL1 || "/laaba-logo.png",
    ),
  );
  paths.push(path);
}
const brands = [
  ...new Set(catalog.products.map((p) => p.Brand).filter(Boolean)),
];
for (const brand of brands) {
  const path = `/brands/${brandSlug(brand)}`;
  await writeFile(
    resolve(dist, "brand-static", `${brandSlug(brand)}.html`),
    page(
      `${brand} | Laaba Phones Gampaha`,
      `Browse ${brand} devices and accessories at Laaba Phones. Compare current prices and availability.`,
      path,
    ),
  );
  paths.push(path);
}
await writeFile(
  resolve(dist, "index.html"),
  page(
    "Laaba Phones | Pre-owned phones in Gampaha",
    "Your next great phone. A little less. Explore pre-owned devices and everyday upgrades at Laaba Phones, Gampaha.",
    "/",
  ),
);
if (site) {
  await writeFile(
    resolve(dist, "sitemap.xml"),
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[...new Set(paths)].map((path) => `<url><loc>${escape(site + path)}</loc></url>`).join("")}</urlset>`,
  );
  await writeFile(
    resolve(dist, "robots.txt"),
    `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /cart\nSitemap: ${site}/sitemap.xml\n`,
  );
} else
  console.log(
    "Set VITE_SITE_URL to the final Laaba domain to generate absolute canonicals and the sitemap.",
  );
console.log(
  `Laaba SEO: ${catalog.products.length} products and ${brands.length} brands generated from ${catalog.source}.`,
);
