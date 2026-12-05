import { canonicalBrand } from './brands';

export const FEATURED_BRANDS = ['JBL', 'Anker', 'Soundcore', 'Baseus', 'UGREEN'];

export const FEATURED_COLLECTIONS = [
  {
    id: 'chargers',
    label: 'Chargers',
    collection: 'chargers',
    brandVariants: [
      { brand: 'Anker', image: '/assets/cards/chargers-feature.webp', theme: 'light' },
      { brand: 'Baseus', image: '/assets/cards/chargers-feature.webp', theme: 'light' },
    ],
    kicker: 'CHARGE SMARTER',
    title: 'Smaller chargers. Serious power.',
    description: 'Charging solutions for phones, tablets and laptops.',
    action: 'Explore chargers',
    fallbackImage: '/assets/cards/chargers-feature.webp',
    fallbackTheme: 'light',
    lead: true,
  },
  {
    id: 'power-banks',
    label: 'Power banks',
    collection: 'power-banks',
    brandVariants: [
      { brand: 'UGREEN', image: '/assets/cards/ugreen-family.webp', theme: 'light' },
      { brand: 'Anker', image: '/assets/cards/anker-blue.webp', theme: 'dark' },
    ],
    kicker: 'POWER ON THE GO',
    title: 'Take more power with you.',
    description: 'Portable backup power for the days that keep moving.',
    action: 'Explore power banks',
    fallbackImage: '/assets/cards/power-banks-feature.webp',
    fallbackTheme: 'light',
  },
  {
    id: 'earphones',
    label: 'Earphones',
    collection: 'earphones',
    brandVariants: [
      { brand: 'Soundcore', image: '/assets/cards/anker-soundcore-earbuds.webp', theme: 'dark' },
    ],
    kicker: 'LISTEN YOUR WAY',
    title: 'Your sound, your space.',
    description: 'Find earbuds and headphones for every day.',
    action: 'Explore earphones',
    fallbackImage: '/assets/cards/earphones-feature.webp',
    fallbackTheme: 'dark',
  },
  {
    id: 'jbl',
    label: 'JBL audio',
    brand: 'JBL',
    kicker: 'FEEL THE MUSIC',
    title: 'Bring the sound along.',
    description: 'Portable sound and personal audio from JBL.',
    action: 'Explore JBL',
    image: '/assets/cards/jbl-feature.webp',
    theme: 'dark',
  },
  {
    id: 'ugreen',
    label: 'UGREEN accessories',
    brand: 'UGREEN',
    kicker: 'CONNECT MORE',
    title: 'The details make it work.',
    description: 'Explore UGREEN charging and everyday connections.',
    action: 'Explore UGREEN',
    image: '/assets/cards/ugreen-feature.webp',
    theme: 'light',
  },
];

const powerBankPattern = /\bpower[\s-]*banks?\b|\bportable[\s-]+chargers?\b/i;
const chargerPattern = /\bchargers?\b|\bcharging\b|\b(?:wall|power)\s+adapters?\b|\bgan\b/i;
const earphonePattern = /\bearbuds?\b|\bearphones?\b|\bheadphones?\b|\bheadsets?\b|\bairpods?\b|\btws\b|\bbuds\b/i;

export function matchesFeaturedCollection(product, id) {
  const description = `${product.Product_Name || ''} ${product.Product_Type || ''}`;
  if (id === 'chargers') return !powerBankPattern.test(description) && chargerPattern.test(description);
  if (id === 'power-banks') return powerBankPattern.test(description);
  if (id === 'earphones') return earphonePattern.test(description);
  return false;
}

export function matchesFeaturedBrand(product, brand, productBrand = canonicalBrand(product.Brand)) {
  return productBrand === brand || (brand === 'Soundcore' && productBrand === 'Anker'
    && /\bsoundcore\b/i.test(product.Product_Name || ''));
}

export function isAvailableFeatureProduct(product) {
  return product.Stock_Qty !== 0 && !/out[\s_-]*of[\s_-]*stock|sold[\s_-]*out/i.test(product.Status || '');
}
