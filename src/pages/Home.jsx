import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Camera, ChevronLeft, ChevronRight, Grid2X2, Headphones, Laptop, LayoutGrid, Monitor, ShieldCheck, Smartphone, Sparkles, Tablet, Tag, Watch, Zap } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { useBrands } from '../context/BrandContext';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { formatPrice, getPricing, lower } from '../lib/catalog';
import { brandPath, canonicalBrand } from '../lib/brands';
import { FEATURED_BRANDS, FEATURED_COLLECTIONS, isAvailableFeatureProduct, matchesFeaturedBrand, matchesFeaturedCollection } from '../lib/featuredCollections';
import { categoryPath } from '../lib/seo';
import BrandLogo from '../components/BrandLogo';
import SmartImage from '../components/SmartImage';
import CatalogNotice from '../components/CatalogNotice';
import ProductCard from '../components/ProductCard';
import { ProductSkeletons } from '../components/ProductGrid';
import '../styles/featureCards.css';

const departments = [
  { label: 'Smartphones', category: 'Mobile', icon: Smartphone },
  { label: 'Tablets & iPads', category: 'Tablets', icon: Tablet },
  { label: 'Laptops & computers', category: 'Laptops', icon: Laptop },
  { label: 'Smart watches', category: 'Wearables', icon: Watch },
  { label: 'Mobile accessories', category: 'Accessories', icon: Zap },
  { label: 'Earbuds & headphones', query: 'buds', icon: Headphones },
  { label: 'Cameras & more', query: 'camera', icon: Camera },
];
const slides = [
  { brand: 'Apple', kicker: 'YOUR NEXT UPGRADE STARTS HERE', title: <>Big on possibilities.<br /><em>Made for you.</em></>, description: 'Discover your next iPhone. The models you love, with advice you can trust.', label: 'Explore Apple', path: brandPath('Apple'), category: 'Mobile' },
  { brand: 'Samsung', kicker: 'A WORLD OF POSSIBILITIES', title: <>Find your Galaxy.<br /><em>Make it yours.</em></>, description: 'Everyday essentials to flagship favourites. Find your perfect Samsung.', label: 'Explore Samsung', path: brandPath('Samsung'), category: 'Mobile' },
  { brand: '', kicker: 'SMALL UPGRADES. BIG DIFFERENCE.', title: <>Complete your setup.<br /><em>Your way.</em></>, description: 'Discover audio, power and accessories that make every day a little better.', label: 'Shop accessories', path: categoryPath('Accessories'), category: 'Accessories' },
];

function BrandShelf() {
  const { brands } = useBrands();
  const sortedBrands = useMemo(() => {
    const priority = ['Apple', 'Samsung', 'Google', 'Xiaomi', 'OnePlus', 'HONOR', 'JBL', 'Anker'];
    return brands.filter((brand) => brand.visible).sort((a, b) => {
      const rank = (name) => priority.includes(name) ? priority.indexOf(name) : 99;
      return Number(b.productCount > 0) - Number(a.productCount > 0) || rank(a.name) - rank(b.name) || a.name.localeCompare(b.name);
    });
  }, [brands]);
  if (!sortedBrands.length) return null;
  return <section className="brand-section shell" id="brands"><div className="section-heading"><div><span className="section-kicker">THE NAMES YOU LOVE</span><h2>Shop by brand<span>.</span></h2><p>Find your favourite. Discover something new.</p></div><Link className="text-link" to="/brands">All brands <ArrowRight size={16} /></Link></div><div className="brand-grid">{sortedBrands.slice(0, 8).map((brand) => <Link key={brand.name} to={brandPath(brand.name)} className="brand-tile" aria-label={`Shop ${brand.name}`}><BrandLogo brand={brand.name} /><span>{brand.productCount ? `${brand.productCount} products` : 'Explore brand'} <ChevronRight size={12} /></span></Link>)}</div></section>;
}

function iconForProductType(type) {
  const value = lower(type);
  if (/watch|wearable/.test(value)) return Watch;
  if (/tablet|ipad/.test(value)) return Tablet;
  if (/laptop|computer|desktop/.test(value)) return Laptop;
  if (/phone|mobile|smartphone/.test(value)) return Smartphone;
  if (/audio|earbud|headphone|speaker/.test(value)) return Headphones;
  if (/camera/.test(value)) return Camera;
  return Zap;
}

function ProductTypeShelf({ products }) {
  const productTypes = useMemo(() => {
    const types = new Map();
    products.forEach((product) => {
      const name = String(product.Product_Type || '').trim();
      if (!name) return;
      const key = lower(name);
      const current = types.get(key) || { name, count: 0, product: null };
      current.count += 1;
      if (!current.product && product.Image_URL1) current.product = product;
      types.set(key, current);
    });
    return [...types.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [products]);
  if (!productTypes.length) return null;
  return <section className="product-type-section shell" aria-labelledby="product-type-title"><div className="section-heading"><div><span className="section-kicker">SHOP YOUR WAY</span><h2 id="product-type-title">What are you looking for<span>?</span></h2><p>Phones, watches, power banks and more from our live collection.</p></div><Link className="text-link" to="/shop">See everything <ArrowRight size={16} /></Link></div><div className="product-type-rail">{productTypes.map((item) => { const Icon = iconForProductType(item.name); return <Link key={lower(item.name)} className="product-type-tile" to={`/shop?type=${encodeURIComponent(item.name)}`} aria-label={`Shop ${item.name}`}><span className="product-type-art">{item.product ? <SmartImage src={item.product.Image_URL1} alternatives={item.product.images} imageWidth={180} width={120} height={120} alt="" /> : <Icon size={38} strokeWidth={1.25} />}</span><strong>{item.name}</strong><small>{item.count} product{item.count === 1 ? '' : 's'} <ChevronRight size={12} /></small></Link>; })}</div></section>;
}

function OfferBrandStrip({ brands }) {
  const { getBrand } = useBrands();
  const visibleBrands = brands?.filter((brand) => getBrand(brand).visible) || [];
  if (!visibleBrands.length) return null;
  return <div className="home-offer-brand-strip"><span>Offers from</span>{visibleBrands.map((brand) => <Link key={brand} to={`${brandPath(brand)}?offers=1`} aria-label={`Shop ${brand} offers`}><BrandLogo brand={brand} /></Link>)}</div>;
}

function FeatureCards({ products }) {
  const { getBrand } = useBrands();
  const cards = useMemo(() => {
    const available = products.filter(isAvailableFeatureProduct);
    return FEATURED_COLLECTIONS.map((card) => {
      if (card.brand && !getBrand(card.brand).visible) return null;
      const collectionProducts = available.filter((product) => !card.collection || matchesFeaturedCollection(product, card.collection));
      if (!collectionProducts.length) return null;
      const variant = card.brandVariants?.find(({ brand }) => getBrand(brand).visible
        && collectionProducts.some((product) => matchesFeaturedBrand(product, brand)));
      const brand = card.brand || variant?.brand || '';
      const matching = brand
        ? collectionProducts.filter((product) => matchesFeaturedBrand(product, brand))
        : collectionProducts;
      if (!matching.length) return null;
      const image = variant?.image || card.image || card.fallbackImage;
      const theme = variant?.theme || card.theme || card.fallbackTheme;
      const href = brand
        ? `${brandPath(brand)}${card.collection ? `?collection=${card.collection}` : ''}`
        : `/shop?collection=${card.collection}`;
      const offerBrands = FEATURED_BRANDS.filter((brand) => getBrand(brand).visible
        && matching.some((product) => matchesFeaturedBrand(product, brand) && getPricing(product).discounted));
      return { ...card, brand, image, theme, href, offerBrands };
    }).filter(Boolean);
  }, [products, getBrand]);
  if (!cards.length) return null;
  return <section className="feature-collections shell" aria-labelledby="feature-collections-title"><div className="section-heading"><div><span className="section-kicker">MORE TO EXPLORE</span><h2 id="feature-collections-title">Find your finishing touch<span>.</span></h2><p>Explore the collections currently in our catalog.</p></div></div><div className="feature-collections-grid">{cards.map((card) => <Link key={card.id} to={card.href} className={`feature-collection-card feature-collection-card--${card.theme}${card.lead ? ' feature-collection-card--lead' : ''}`} style={{ '--feature-collection-image': `url("${card.image}")` }} aria-label={card.action}><div className="feature-collection-card__content"><div className="feature-collection-card__top"><span className="feature-collection-card__kicker">{card.kicker}</span>{card.brand && <BrandLogo brand={card.brand} />}</div><h3>{card.title}</h3><p>{card.description}</p><span className="feature-collection-card__action">{card.action} <ArrowRight size={17} /></span>{card.offerBrands.length > 0 && <span className="feature-collection-card__offer-label">Offers available</span>}</div></Link>)}</div></section>;
}

function ProductSection({ title, subtitle, products, href, offerBrands, children }) {
  const track = useRef(null);
  if (!products.length) return null;
  const scroll = (direction) => track.current?.scrollBy({ left: direction * track.current.clientWidth * .8, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  return <section className="product-section shell"><div className="section-heading"><div><h2>{title}<span>.</span></h2>{subtitle && <p>{subtitle}</p>}<OfferBrandStrip brands={offerBrands} /></div><div className="section-actions">{children}<Link className="text-link" to={href}>View all <ArrowRight size={16} /></Link><div className="rail-controls"><button aria-label={`Previous ${title} products`} onClick={() => scroll(-1)}><ChevronLeft size={18} /></button><button aria-label={`Next ${title} products`} onClick={() => scroll(1)}><ChevronRight size={18} /></button></div></div></div><div className="product-rail home-product-rail" ref={track}>{products.map((product) => <ProductCard key={product.Product_ID} product={product} />)}</div></section>;
}

export default function Home() {
  const { products, loading } = useCatalog();
  const [slideIndex, setSlideIndex] = useState(0);
  const [tab, setTab] = useState('featured');
  useDocumentMeta('DPK Mobile | Phone Shop in Ja-Ela & Kandana', 'DPK Mobile is your local phone shop in Ja-Ela and Kandana for smartphones, tablets, laptops, smart watches, accessories and friendly advice.', { canonical: '/' });
  const selection = useMemo(() => {
    const indexed = products.map((product) => ({ product, pricing: getPricing(product) }));
    const byCategory = new Map();
    const byBrandCategory = new Map();
    const pricingById = new Map();
    indexed.forEach(({ product, pricing }) => {
      pricingById.set(product.Product_ID, pricing);
      if (!byCategory.has(product.category)) byCategory.set(product.category, []);
      byCategory.get(product.category).push(product);
      const key = `${canonicalBrand(product.Brand)}:${product.category}`;
      if (!byBrandCategory.has(key)) byBrandCategory.set(key, []);
      byBrandCategory.get(key).push(product);
    });
    const newest = [...products].sort((a, b) => (Date.parse(b.Timestamp) || 0) - (Date.parse(a.Timestamp) || 0));
    const featured = products.filter((product) => ['yes', 'true', '1', 'featured'].includes(lower(product.Featured)));
    const offers = indexed.filter((item) => item.pricing.discounted).sort((a, b) => b.pricing.percent - a.pricing.percent).map((item) => item.product);
    return {
      featured: (featured.length ? featured : products).slice(0, 10),
      newest: newest.slice(0, 10),
      offers: offers.slice(0, 10),
      offerBrands: FEATURED_BRANDS.filter((brand) => offers.some((product) => isAvailableFeatureProduct(product) && matchesFeaturedBrand(product, brand))),
      accessories: (byCategory.get('Accessories') || []).slice(0, 10),
      byCategory,
      byBrandCategory,
      pricingById,
    };
  }, [products]);
  const slide = slides[slideIndex];
  const heroProducts = (slide.brand ? selection.byBrandCategory.get(`${slide.brand}:${slide.category}`) : selection.byCategory.get(slide.category)) || [];
  const heroProduct = heroProducts[0];
  const heroPrice = heroProduct && selection.pricingById.get(heroProduct.Product_ID)?.current;
  const watch = selection.byCategory.get('Wearables')?.find((product) => product.Image_URL1);
  const tablet = selection.byCategory.get('Tablets')?.find((product) => product.Image_URL1);
  const categoryItems = departments.filter((item) => item.category).map((item) => {
    const categoryProducts = selection.byCategory.get(item.category) || [];
    return { ...item, product: categoryProducts.find((product) => product.Image_URL1), count: categoryProducts.length };
  });

  return <main className="home-page">
    <div className="home-stage"><div className="shell home-stage-grid">
      <aside className="department-menu" aria-label="Shop departments"><div className="department-heading"><Grid2X2 size={17} /><strong>Shop departments</strong></div><Link className="department-special" to="/shop?offers=1"><Tag size={17} /> Best deals <span>SALE</span></Link><Link className="department-special" to="/shop?sort=newest"><Sparkles size={17} /> New arrivals <ChevronRight size={14} /></Link><a href="#brands"><LayoutGrid size={17} /> All brands <ChevronRight size={14} /></a>{departments.map(({ label, category, query, icon: Icon }) => <Link key={label} to={category ? categoryPath(category) : `/shop?q=${query}`}><Icon size={17} /> {label}<ChevronRight size={14} /></Link>)}<Link className="department-all" to="/shop">Explore all products <ArrowRight size={15} /></Link></aside>
      <div className="home-stage-center">
        <section className={`feature-banner feature-banner--${slideIndex}`} aria-label="Featured collections" aria-roledescription="carousel">
          <div className="feature-copy" key={`copy-${slideIndex}`}><span className="feature-kicker"><i />{slide.kicker}</span><h1>{slide.title}</h1><p>{slide.description}</p><Link className="button button--dark" to={slide.path}>{slide.label} <ArrowRight size={17} /></Link><div className="feature-assurance"><ShieldCheck size={15} /> Clear advice. Dependable aftercare.</div></div>
          <div className="feature-art" key={`art-${slideIndex}`}><span className="feature-ring" /><div className="feature-device">{heroProduct ? <><SmartImage key={heroProduct.Product_ID} src={heroProduct.Image_URL1} alternatives={heroProduct.images} imageWidth={600} width={600} height={600} priority alt="" /><span className="feature-device-skeleton" aria-hidden="true" /></> : loading ? <span className="feature-device-skeleton" aria-hidden="true" /> : null}</div>{heroProduct && <Link className="feature-product-tag" to={`/product/${encodeURIComponent(heroProduct.Product_ID)}`}><span>{heroProduct.Product_Name}</span>{heroPrice > 0 && <strong>From {formatPrice(heroPrice)}</strong>}<ArrowRight size={17} /></Link>}</div>
          <div className="feature-controls"><div className="feature-dots">{slides.map((item, index) => <button key={item.kicker} className={index === slideIndex ? 'active' : ''} aria-label={`Show ${item.label} collection`} aria-pressed={index === slideIndex} onClick={() => setSlideIndex(index)} />)}</div><span>{String(slideIndex + 1).padStart(2, '0')} <i>/ 03</i></span><button aria-label="Previous collection" onClick={() => setSlideIndex((slideIndex + slides.length - 1) % slides.length)}><ChevronLeft size={17} /></button><button aria-label="Next collection" onClick={() => setSlideIndex((slideIndex + 1) % slides.length)}><ChevronRight size={17} /></button></div>
        </section>
        <div className="quick-categories">{categoryItems.map(({ label, category, icon: Icon, product }) => <Link to={categoryPath(category)} key={category}><div>{product ? <SmartImage src={product.Image_URL1} imageWidth={160} width={100} height={100} alt="" /> : <Icon size={38} strokeWidth={1.2} />}</div><span>{label.replace(' & computers', '').replace(' & iPads', '').replace('Mobile accessories', 'Accessories')}</span></Link>)}</div>
      </div>
      <aside className="side-promos" aria-label="More to explore"><Link className="side-promo side-promo--watch" to={categoryPath('Wearables')}><span>STAY CONNECTED</span><h2>A smarter<br />every day.</h2><b>Shop watches <ArrowRight size={15} /></b>{watch ? <SmartImage src={watch.Image_URL1} imageWidth={320} width={240} height={240} alt="Smart watches" /> : <Watch size={90} />}</Link><Link className="side-promo side-promo--tablet" to={categoryPath('Tablets')}><span>WORK. PLAY. CREATE.</span><h2>A little more<br />possibility.</h2><b>Explore tablets <ArrowRight size={15} /></b>{tablet ? <SmartImage src={tablet.Image_URL1} imageWidth={320} width={240} height={240} alt="Tablets and iPads" /> : <Tablet size={90} />}</Link></aside>
    </div></div>
    <CatalogNotice />
    <section className="local-store-intro shell" aria-labelledby="local-store-intro-title"><div><span className="section-kicker">YOUR LOCAL PHONE SHOP</span><h2 id="local-store-intro-title">Phones and tech in <span>Ja-Ela & Kandana.</span></h2></div><p>DPK Mobile brings smartphones, tablets, laptops, smart watches and accessories together with clear, friendly advice. Browse our live catalog, then visit our <Link to="/stores/ja-ela">Ja-Ela phone shop</Link> or <Link to="/stores/kandana">Kandana phone shop</Link> for local support.</p></section>
    <section className="home-local-guides shell" aria-labelledby="home-local-guides-title"><div className="section-heading"><div><span className="section-kicker">LOCAL PHONE BUYING GUIDES</span><h2 id="home-local-guides-title">Research before you visit<span>.</span></h2><p>Useful, honest guidance for popular phone searches near Ja-Ela and Kandana.</p></div><a className="text-link" href="/local-phone-shopping-guides.html">View all guides <ArrowRight size={16} /></a></div><div><a href="/iphones-ja-ela-kandana.html"><strong>iPhones in Ja-Ela & Kandana</strong><span>Compare model, storage, condition and warranty.</span></a><a href="/iphone-18-ja-ela-kandana.html"><strong>iPhone 18 local guide</strong><span>Turn a broad search into an exact request.</span></a><a href="/iphone-18-pro-ja-ela-kandana.html"><strong>iPhone 18 Pro local guide</strong><span>Check the exact variant before travelling.</span></a><a href="/iphone-18-pro-max-ja-ela-kandana.html"><strong>iPhone 18 Pro Max local guide</strong><span>Compare size, storage, condition and price.</span></a></div></section>
    <BrandShelf />
    <ProductTypeShelf products={products} />
    {loading && !products.length ? <section className="product-section shell"><div className="section-heading"><h2>Finding your next favourite…</h2></div><ProductSkeletons count={5} /></section> : <>
      <ProductSection title="Discover your next favourite" subtitle="Great tech. Carefully selected for you." products={selection[tab]} href={tab === 'offers' ? '/shop?offers=1' : `/shop?sort=${tab}`} offerBrands={tab === 'offers' ? selection.offerBrands : undefined}><div className="product-tabs" role="group" aria-label="Product collections">{[['featured', 'Featured'], ['newest', 'New arrivals'], ['offers', 'Deals']].map(([key, label]) => <button key={key} className={tab === key ? 'active' : ''} aria-pressed={tab === key} onClick={() => setTab(key)}>{label}</button>)}</div></ProductSection>
      <section className="collection-banners shell"><Link to={brandPath('Apple')} className="collection-banner collection-banner--apple"><div><BrandLogo brand="Apple" /><h2>Everything you love.<br />One great ecosystem.</h2><span>Discover Apple <ArrowRight size={17} /></span></div><SmartImage src={products.find((product) => canonicalBrand(product.Brand) === 'Apple' && product.category === 'Mobile')?.Image_URL1} imageWidth={400} width={400} height={400} alt="Explore Apple devices" /></Link><Link to={categoryPath('Accessories')} className="collection-banner collection-banner--accessories"><div><span className="eyebrow">THE FINISHING TOUCH</span><h2>Small essentials.<br />Everyday difference.</h2><span>Shop accessories <ArrowRight size={17} /></span></div><SmartImage src={selection.accessories[0]?.Image_URL1} imageWidth={400} width={400} height={400} alt="Explore accessories" /></Link></section>
      <ProductSection title="Deals worth discovering" subtitle="A little less to spend. A lot more to love." products={selection.offers} href="/shop?offers=1" offerBrands={selection.offerBrands} />
      <ProductSection title="Complete your setup" subtitle="Power, protection and sound. Find the right finishing touch." products={selection.accessories} href={categoryPath('Accessories')} />
      <FeatureCards products={products} />
    </>}
    <section className="store-invitation shell"><div className="store-invitation-icon"><Monitor size={36} /><Smartphone size={24} /></div><div><span className="eyebrow">ONLINE CONVENIENCE. IN-STORE CARE.</span><h2>Good tech. Real people.</h2><p>Come try it, ask a question, and find what feels right. Visit DPK Mobile in Ja-Ela or Kandana.</p></div><Link className="button button--outline" to="/about">Find our stores <ArrowRight size={17} /></Link></section>
  </main>;
}
