import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import Storefront from './Storefront';
import './styles.css';
import './styles/theme.css';
import './styles/catalog.css';
import './styles/pages.css';
import './styles/admin.css';

const root = document.getElementById('root');
async function start() {
  if (root.hasChildNodes()) {
    try {
      const response = await fetch('/catalog-snapshot.json');
      if (!response.ok) throw new Error(`Catalog snapshot returned ${response.status}`);
      const initialProducts = await response.json();
      const prerendered = root.dataset.prerenderedPath === window.location.pathname && !window.location.search;
      const app = <BrowserRouter><Storefront initialProducts={initialProducts} prerendered={prerendered} /></BrowserRouter>;
      if (prerendered) hydrateRoot(root, app);
      else createRoot(root).render(app);
      return;
    } catch {
      root.replaceChildren();
    }
  }
  createRoot(root).render(<BrowserRouter><Storefront /></BrowserRouter>);
}
start();
