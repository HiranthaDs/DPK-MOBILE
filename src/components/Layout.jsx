import { Link, Outlet, useLocation } from 'react-router-dom';
import { Headphones, Mail, MapPin, Phone, ShieldCheck, Store, Truck } from 'lucide-react';
import StoreHeader, { StoreBrand } from './StoreHeader';
import { CONFIG } from '../config';
import PageTransition from './PageTransition';
import MobileDock from './MobileDock';
import WhatsAppIcon from './WhatsAppIcon';
import { categoryPath } from '../lib/seo';
import ChristmasSeason from './ChristmasSeason';

export default function Layout() {
  const { pathname } = useLocation();
  if (pathname.startsWith("/admin")) return <div className="admin-app-shell"><Outlet /></div>;
  return <div className="app-shell">
    <a className="skip-link" href="#main-content">Skip to content</a>
    <StoreHeader />
    <ChristmasSeason />
    <PageTransition><Outlet /></PageTransition>
    <section className="store-services" aria-label="Shopping with DPK Mobile"><div className="shell"><article><Truck /><div><strong>Islandwide delivery</strong><span>Ask us about delivery to your door</span></div></article><article><ShieldCheck /><div><strong>Warranty support</strong><span>Clear cover for your chosen device</span></div></article><article><Headphones /><div><strong>Friendly expert advice</strong><span>Real people, ready to help</span></div></article><article><Store /><div><strong>Visit us in store</strong><span>Ja-Ela & Kandana</span></div></article></div></section>
    <section className="support-strip"><div className="shell"><div><WhatsAppIcon size={28} /><span><strong>Not sure which one to choose?</strong><small>Tell us what you need. We’ll help you find it.</small></span></div><a href={`https://wa.me/${CONFIG.whatsapp}`} target="_blank" rel="noreferrer"><WhatsAppIcon size={18} /> Let’s talk on WhatsApp</a></div></section>
    <footer className="footer"><div className="shell footer-top"><div className="footer-lead"><Link to="/" aria-label="DPK Mobile home"><StoreBrand /></Link><p>Your local phone and technology shop in Ja-Ela and Kandana. Browse online or visit our team in store.</p><a className="footer-hotline" href={`tel:${CONFIG.phone}`}><Headphones /><span><small>Got a question? Call us</small><strong>077 385 2437</strong></span></a></div><div><h3>Shop with us</h3><Link to="/brands">Shop by brand</Link><Link to={categoryPath('Mobile')}>Smartphones</Link><Link to={categoryPath('Tablets')}>Tablets & iPads</Link><Link to={categoryPath('Laptops')}>Laptops</Link><Link to={categoryPath('Wearables')}>Smart watches</Link><Link to={categoryPath('Accessories')}>Accessories</Link><Link to="/shop?offers=1">Latest deals</Link></div><div><h3>Popular local guides</h3><a href="/iphones-ja-ela-kandana.html">iPhones in Ja-Ela & Kandana</a><a href="/iphone-18-ja-ela-kandana.html">iPhone 18 local guide</a><a href="/iphone-18-pro-ja-ela-kandana.html">iPhone 18 Pro local guide</a><a href="/iphone-18-pro-max-ja-ela-kandana.html">iPhone 18 Pro Max local guide</a><a href="/local-phone-shopping-guides.html">All buying guides</a></div><div><h3>Here to help</h3><Link to="/about">About DPK Mobile</Link><Link to="/cart">Shopping cart</Link><a href={`https://wa.me/${CONFIG.whatsapp}`} target="_blank" rel="noreferrer">Delivery enquiries</a><a href={`https://wa.me/${CONFIG.whatsapp}?text=Hello%2C%20I%20have%20a%20warranty%20question.`} target="_blank" rel="noreferrer">Warranty & aftercare</a><a href={`mailto:${CONFIG.email}`}>Contact us</a><Link to="/admin-key.html" rel="nofollow">Store administration</Link></div><div className="footer-contact"><h3>Visit our phone shops</h3>{CONFIG.stores.map((store) => <Link key={store.slug} to={`/stores/${store.slug}`}><MapPin size={17} />{store.address}</Link>)}<a href={`tel:${CONFIG.phone}`}><Phone size={15} /> 077 385 2437</a><a href={`mailto:${CONFIG.email}`}><Mail size={15} /> {CONFIG.email}</a></div></div><div className="footer-bottom"><div className="shell"><span>© {new Date().getFullYear()} DPK Mobile. All rights reserved.</span><span>Made for everyday connections. <b>Ja-Ela · Kandana</b></span></div></div><div className="footer-credit">
      <div className="shell">
        <div className="footer-credit__details">
          <span>Website designed and developed by</span>
          <div className="footer-credit__links">
            <a className="footer-credit__company" href="https://www.hichweb.com" target="_blank" rel="noreferrer">HICH WEB</a>
            <a href="https://www.hichweb.com" target="_blank" rel="noreferrer">www.hichweb.com</a>
            <a href="tel:0714112113">0714112113</a>
          </div>
        </div>
        <a className="footer-credit__logo" href="https://www.hichweb.com" target="_blank" rel="noreferrer" aria-label="HICH WEB website">
          <img src="/assets/hich-web-logo.svg" alt="" width="70" height="45" />
          <span>WEB<br />DEVELOPMENT</span>
        </a>
      </div>
    </div></footer>
    <a className="whatsapp-float" href={`https://wa.me/${CONFIG.whatsapp}`} target="_blank" rel="noreferrer" aria-label="Chat with DPK Mobile on WhatsApp"><span className="whatsapp-float__icon"><WhatsAppIcon size={25} /></span><span className="whatsapp-float__copy"><small>WhatsApp</small><strong>How can we<br />help?</strong></span></a>
    <MobileDock />
  </div>;
}
