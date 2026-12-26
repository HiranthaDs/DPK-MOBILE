import { StrictMode } from 'react';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import { CartProvider } from './context/CartContext';
import { CatalogProvider } from './context/CatalogContext';
import { BrandProvider } from './context/BrandContext';

export default function Storefront({ initialProducts = [], prerendered = false }) {
  return <StrictMode>
    <ErrorBoundary>
      <CatalogProvider initialProducts={initialProducts}>
        <BrandProvider prerendered={prerendered}><CartProvider prerendered={prerendered}><App /></CartProvider></BrandProvider>
      </CatalogProvider>
    </ErrorBoundary>
  </StrictMode>;
}
