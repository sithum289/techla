export const DEFAULT_STORE_CARDS = [
  {
    cardKey: 'smart-devices',
    slug: 'card-smart-devices',
    name: 'Smart Devices',
    icon: 'fa-mobile-screen-button',
    order: 1,
    subcategories: [
      'Mobile Phones',
      'Laptops',
      'Desktop CPUs',
      'Desktop Full Sets',
      'Computer Hardware & Parts',
      'Smart TVs & Audio',
      'Smart Boards',
      'Tablets & iPads',
      'Projectors & Displays',
      'Gaming Consoles',
    ],
  },
  {
    cardKey: 'smart-accessories',
    slug: 'card-smart-accessories',
    name: 'Smart Accessories',
    icon: 'fa-headphones-simple',
    order: 2,
    subcategories: [
      'Accessories & Gadgets',
      'Chargers & Power Banks',
      'Earbuds & Headphones',
      'Keyboards, Mice & Peripherals',
      'CCTV & Security Systems',
      'Networking & Routers',
      'Cables, Hubs & Adapters',
      'Smartwatches & Wearables',
    ],
  },
  {
    cardKey: 'home-appliances',
    slug: 'card-home-appliances',
    name: 'Home Appliances',
    icon: 'fa-blender',
    order: 3,
    subcategories: [
      'Refrigerators & Freezers',
      'Washing Machines',
      'Kitchen Appliances',
      'Air Conditioners & Fans',
      'Home Care & Cleaning',
      'Solar & Power Backup',
      'Water Purifiers & Dispensers',
      'Irons & Garment Care',
    ],
  },
];

/**
 * Find the Storefront Card object matching a cardKey ('smart-devices') or name ('Smart Devices')
 */
export function findStoreCard(storeCards, keyOrName) {
  if (!keyOrName) return null;
  const normalized = String(keyOrName).toLowerCase().trim();
  const list = Array.isArray(storeCards) && storeCards.length > 0 ? storeCards : DEFAULT_STORE_CARDS;
  return (
    list.find(
      (c) =>
        c.cardKey?.toLowerCase() === normalized ||
        c.name?.toLowerCase() === normalized ||
        c.slug?.toLowerCase() === normalized
    ) || null
  );
}

/**
 * Find which Storefront Card owns a given subcategory name
 */
export function findCardForSubcategory(storeCards, subcategoryName) {
  if (!subcategoryName) return null;
  const normalized = String(subcategoryName).toLowerCase().trim();
  const list = Array.isArray(storeCards) && storeCards.length > 0 ? storeCards : DEFAULT_STORE_CARDS;

  // Direct card match first
  const direct = findStoreCard(list, normalized);
  if (direct) return direct;

  // Match inside subcategories array
  return (
    list.find((card) =>
      (card.subcategories || []).some(
        (sub) => sub.toLowerCase().trim() === normalized
      )
    ) || null
  );
}

/**
 * Check if a product's category belongs to a given Storefront Card
 */
export function productBelongsToCard(productCategory, card) {
  if (!productCategory || !card) return false;
  const itemCat = productCategory.toLowerCase().trim();
  const cardName = (card.name || '').toLowerCase().trim();

  // Direct match to card name (e.g. product.category === 'Smart Devices')
  if (itemCat === cardName) return true;

  // Match against any dynamic subcategory in this card
  const subs = Array.isArray(card.subcategories) ? card.subcategories : [];
  for (const sub of subs) {
    const subLower = sub.toLowerCase().trim();
    if (!subLower) continue;
    if (itemCat === subLower || itemCat.includes(subLower) || subLower.includes(itemCat)) {
      return true;
    }
  }

  return false;
}
