const prisma = require('../db');
const { getCache, setCache, invalidateCache } = require('../utils/cache');

// Default initial categories seeded if database table is empty
const DEFAULT_CATEGORIES = [
  {
    slug: 'laptops-accessories',
    name: 'LAPTOP AND ACCESSORIES',
    icon: 'fa-laptop',
    order: 1,
    columns: [
      {
        title: 'ACCESSORIES',
        items: [
          'Notebook Adapters',
          'Carry Case & Backpacks',
          'Notebook Batteries',
          'Cooler Pads & Stands',
          'Notebook Keyboards',
          'Notebook RAMs & SSDs',
          'Type-C Docks & Hubs',
          'Power Sockets & Cables',
        ],
      },
      {
        title: 'LAPTOPS',
        items: [
          'Brand New Laptops',
          'Ultrabooks & Business',
          'Student Laptops',
          'Used & Refurbished Laptops',
        ],
      },
      {
        title: 'GAMING LAPTOP',
        items: [
          'Asus ROG & TUF Gaming',
          'Lenovo Legion & LOQ',
          'Acer Predator & Nitro',
          'MSI Gaming Series',
          'Dell Alienware & G-Series',
          'HP OMEN & Victus',
        ],
      },
    ],
  },
  {
    slug: 'computer-hardware',
    name: 'COMPUTER AND ACCESSORIES',
    icon: 'fa-desktop',
    order: 2,
    columns: [
      {
        title: 'PC COMPONENTS',
        items: [
          'Processors (Intel & AMD)',
          'Motherboards',
          'Graphics Cards (NVIDIA & AMD)',
          'Desktop RAMs (DDR4 / DDR5)',
          'Power Supplies (PSU)',
          'Computer Casings & Fans',
          'Liquid & Air Coolers',
        ],
      },
      {
        title: 'STORAGE DRIVES',
        items: [
          'NVMe M.2 SSDs',
          '2.5 SATA SSDs',
          'Internal Hard Drives',
          'External Portable Hard Drives',
          'USB Flash Drives',
        ],
      },
      {
        title: 'MONITORS & PERIPHERALS',
        items: [
          'Gaming Monitors (144Hz - 240Hz)',
          'Standard LED Monitors',
          'Mechanical Keyboards',
          'Gaming Mice & Mousepads',
          'Gaming Headsets & Speakers',
        ],
      },
    ],
  },
  {
    slug: 'electronics-appliances',
    name: 'ELECTRONICS & APPLIANCES',
    icon: 'fa-blender',
    order: 3,
    columns: [
      {
        title: 'REFRIGERATORS & FREEZERS',
        items: [
          'Inverter Double Door Fridges',
          'Single Door Fridges',
          'Deep Freezers & Chest Freezers',
          'Beverage Coolers & Showcase',
        ],
      },
      {
        title: 'WASHING MACHINES',
        items: [
          'Fully Automatic Top Loaders',
          'Front Loading Inverter Washers',
          'Semi-Automatic Washers',
          'Clothes Dryers',
        ],
      },
      {
        title: 'KITCHEN & SMALL APPLIANCES',
        items: [
          'Air Fryers & Pressure Cookers',
          'Microwave & Electric Ovens',
          'Blenders, Grinders & Juicers',
          'Electric Kettles & Rice Cookers',
          'Induction & Gas Cooktops',
        ],
      },
    ],
  },
  {
    slug: 'mobile-phones',
    name: 'MOBILE PHONES & TABLETS',
    icon: 'fa-mobile-screen-button',
    order: 4,
    columns: [
      {
        title: 'FLAGSHIP & 5G SMARTPHONES',
        items: [
          'Apple iPhone (16 / 15 / 14 Series)',
          'Samsung Galaxy S & Z Series',
          'Google Pixel Flagships',
          'OnePlus & Xiaomi Flagships',
        ],
      },
      {
        title: 'BUDGET & MID-RANGE PHONES',
        items: [
          'Samsung Galaxy A Series',
          'Redmi & POCO Series',
          'Vivo & Oppo Smartphones',
          'Infinix & Tecno Devices',
        ],
      },
      {
        title: 'MOBILE ACCESSORIES',
        items: [
          'Fast Chargers & GaN Adapters',
          'Power Banks (10,000 - 30,000mAh)',
          'Wireless Earbuds & TWS',
          'Smartwatches & Fitness Bands',
          'Screen Protectors & Rugged Cases',
        ],
      },
    ],
  },
  {
    slug: 'audio-visual',
    name: 'AUDIO & ENTERTAINMENT',
    icon: 'fa-tv',
    order: 5,
    columns: [
      {
        title: 'SMART TELEVISIONS',
        items: [
          '4K Ultra HD Android / Google TVs',
          'QLED & OLED Smart TVs',
          '32-inch & 43-inch LED TVs',
          'TV Wall Mounts & Brackets',
        ],
      },
      {
        title: 'HOME AUDIO & SOUNDBARS',
        items: [
          'Dolby Atmos Soundbars',
          'Party Speakers & Karaoke',
          'Bluetooth Portable Speakers',
          'Home Theater Systems',
        ],
      },
      {
        title: 'STREAMING & ACCESSORIES',
        items: [
          'Android TV Sticks & Boxes',
          'HDMI 2.1 4K/8K High Speed Cables',
          'Optical & AUX Audio Cables',
          'Universal TV Remotes',
        ],
      },
    ],
  },
  {
    slug: 'networking-security',
    name: 'NETWORKING & SECURITY',
    icon: 'fa-shield-halved',
    order: 6,
    columns: [
      {
        title: 'CCTV & SECURITY',
        items: [
          'Complete 4-Cam CCTV Packages',
          '8-Cam & 16-Cam Systems',
          'ColorVu & Night Vision Cameras',
          'WiFi Smart Security Cameras',
          'DVRs, NVRs & Surveillance HDDs',
        ],
      },
      {
        title: 'NETWORKING EQUIPMENT',
        items: [
          'Dual Band WiFi 6 Routers',
          'Mesh WiFi Systems',
          '4G / LTE WiFi Routers',
          'Network Switches (8/16/24 Port)',
          'Cat6 Network Cables & Crimpers',
        ],
      },
      {
        title: 'POWER BACKUP & UPS',
        items: [
          'Computer UPS (650VA - 2000VA)',
          'Router Mini UPS (Power Outages)',
          'Pure Sine Wave Inverters',
          'Deep Cycle Solar Batteries',
        ],
      },
    ],
  },
];

/**
 * Public: Get all active categories with their columns & accessories
 */
// Default 3 Storefront Navigation Cards & their Subcategories
const DEFAULT_STORE_CARDS = [
  {
    slug: 'card-smart-devices',
    name: 'Smart Devices',
    icon: 'fa-mobile-screen-button',
    order: 1,
    columns: [
      {
        title: 'SUBCATEGORIES',
        items: [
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
    ],
  },
  {
    slug: 'card-smart-accessories',
    name: 'Smart Accessories',
    icon: 'fa-headphones-simple',
    order: 2,
    columns: [
      {
        title: 'SUBCATEGORIES',
        items: [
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
    ],
  },
  {
    slug: 'card-home-appliances',
    name: 'Home Appliances',
    icon: 'fa-blender',
    order: 3,
    columns: [
      {
        title: 'SUBCATEGORIES',
        items: [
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
    ],
  },
];

const formatStoreCard = (record) => {
  const cols = Array.isArray(record.columns) ? record.columns : [];
  const subcategories = cols.flatMap((c) => (Array.isArray(c.items) ? c.items : []));
  return {
    id: record.id,
    slug: record.slug,
    cardKey: record.slug.replace(/^card-/, ''),
    name: record.name,
    icon: record.icon,
    order: record.order,
    subcategories,
  };
};

/**
 * Public: Get the 3 Storefront Cards (Smart Devices, Smart Accessories, Home Appliances) with dynamic subcategories
 */
exports.getStoreCards = async (req, res) => {
  try {
    const cached = getCache('categories:store-cards');
    if (cached) {
      res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
      res.setHeader('X-Cache', 'HIT');
      return res.json(cached);
    }

    let cards = await prisma.category.findMany({
      where: {
        slug: { startsWith: 'card-' },
      },
      orderBy: { order: 'asc' },
    });

    // Auto-seed any missing storefront cards
    const existingSlugs = new Set(cards.map((c) => c.slug));
    let seededAny = false;
    for (const def of DEFAULT_STORE_CARDS) {
      if (!existingSlugs.has(def.slug)) {
        await prisma.category.create({ data: def });
        seededAny = true;
      }
    }

    if (seededAny) {
      cards = await prisma.category.findMany({
        where: {
          slug: { startsWith: 'card-' },
        },
        orderBy: { order: 'asc' },
      });
    }

    const formatted = cards.map(formatStoreCard);
    setCache('categories:store-cards', formatted, 120000);
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.json(formatted);
  } catch (error) {
    console.error('Fetch store cards error:', error);
    res.status(500).json({ error: 'Failed to fetch storefront cards' });
  }
};

/**
 * Admin: Update subcategories of a Storefront Card (smart-devices, smart-accessories, home-appliances)
 */
exports.updateStoreCard = async (req, res) => {
  try {
    const { cardKey } = req.params;
    const { subcategories, name, icon } = req.body;
    const slug = cardKey.startsWith('card-') ? cardKey : `card-${cardKey}`;

    if (!Array.isArray(subcategories)) {
      return res.status(400).json({ error: 'subcategories must be an array of strings' });
    }

    // Deduplicate & trim subcategory names
    const cleanedItems = Array.from(
      new Set(subcategories.map((s) => String(s).trim()).filter(Boolean))
    );

    const def = DEFAULT_STORE_CARDS.find((d) => d.slug === slug);

    const updated = await prisma.category.upsert({
      where: { slug },
      update: {
        ...(name && { name }),
        ...(icon && { icon }),
        columns: [{ title: 'SUBCATEGORIES', items: cleanedItems }],
      },
      create: {
        slug,
        name: name || def?.name || cardKey,
        icon: icon || def?.icon || 'fa-layer-group',
        order: def?.order || 99,
        columns: [{ title: 'SUBCATEGORIES', items: cleanedItems }],
      },
    });

    invalidateCache('categories:');
    res.json(formatStoreCard(updated));
  } catch (error) {
    console.error('Update store card error:', error);
    res.status(500).json({ error: 'Failed to update storefront card subcategories' });
  }
};

// Default Demo Seasonal Banners (1920x600 Desktop + 16:9 Mobile — Auto-seeded once until Admin edits/replaces/deletes them)
const DEFAULT_HERO_BANNERS = {
  banners: [
    {
      id: 'demo-festive-sale',
      title: 'Seasonal Mega Sale — Up to 30% OFF',
      image: '/banners/demo-festive-sale-desktop.jpg',
      mobileImage: '/banners/demo-festive-sale.jpg',
      linkUrl: '/catalog',
      active: true,
      order: 1,
    },
    {
      id: 'demo-smart-devices',
      title: 'Next-Gen Smart Devices — Official Barcode Warranty',
      image: '/banners/demo-smart-devices-desktop.jpg',
      mobileImage: '/banners/demo-smart-devices.jpg',
      linkUrl: '/catalog/smart-devices',
      active: true,
      order: 2,
    },
    {
      id: 'demo-home-appliances',
      title: 'Upgrade Your Home — Inverter Appliances & Smart TVs',
      image: '/banners/demo-home-appliances-desktop.jpg',
      mobileImage: '/banners/demo-home-appliances.jpg',
      linkUrl: '/catalog/home-appliances',
      active: true,
      order: 3,
    },
  ],
  showDefaultSlide: true,
};

/**
 * Public: Get Hero Banner Carousel Slides (Singer.lk Style Seasonal Banners)
 */
exports.getHeroBanners = async (req, res) => {
  try {
    const cached = getCache('banners:hero');
    if (cached) {
      res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
      res.setHeader('X-Cache', 'HIT');
      return res.json(cached);
    }

    let record = await prisma.category.findUnique({
      where: { slug: 'system-hero-banners' },
    });

    // Auto-seed demo seasonal banners on first run so the slider works out-of-the-box
    // (Admin can edit, hide, reorder, or delete any of them from Admin Dashboard -> Hero Banners)
    if (!record) {
      record = await prisma.category.create({
        data: {
          slug: 'system-hero-banners',
          name: 'SYSTEM HERO BANNERS',
          icon: 'fa-images',
          order: 999,
          columns: DEFAULT_HERO_BANNERS,
        },
      });
    } else if (
      record.columns &&
      Array.isArray(record.columns.banners) &&
      record.columns.banners.length > 0 &&
      record.columns.banners.every(
        (b) => typeof b.image === 'string' && /^\/banners\/demo-[a-z-]+\.jpg$/.test(b.image) && !b.mobileImage
      )
    ) {
      // Seamless one-time upgrade from initial 16:9-only demo seed to Desktop (1920x600) + Mobile (16:9) paired demo slides
      const upgradedBanners = record.columns.banners.map((b) => ({
        ...b,
        mobileImage: b.image,
        image: b.image.replace(/\.jpg$/, '-desktop.jpg'),
      }));
      const upgradedPayload = {
        banners: upgradedBanners,
        showDefaultSlide: Boolean(record.columns.showDefaultSlide),
      };
      record = await prisma.category.update({
        where: { slug: 'system-hero-banners' },
        data: { columns: upgradedPayload },
      });
    }

    let payload = DEFAULT_HERO_BANNERS;
    if (record && record.columns) {
      if (Array.isArray(record.columns)) {
        payload = { banners: record.columns, showDefaultSlide: false };
      } else if (typeof record.columns === 'object') {
        payload = {
          banners: Array.isArray(record.columns.banners) ? record.columns.banners : [],
          showDefaultSlide: Boolean(record.columns.showDefaultSlide),
        };
      }
    }

    setCache('banners:hero', payload, 60000);
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
    res.json(payload);
  } catch (error) {
    console.error('Fetch hero banners error:', error);
    res.status(500).json({ error: 'Failed to fetch hero banners' });
  }
};

/**
 * Admin: Save / Update Hero Banner Carousel Slides
 */
exports.updateHeroBanners = async (req, res) => {
  try {
    const { banners, showDefaultSlide } = req.body;
    if (!Array.isArray(banners)) {
      return res.status(400).json({ error: 'banners must be an array' });
    }

    const cleanedBanners = banners
      .filter((b) => b && typeof b.image === 'string' && b.image.trim().length > 0)
      .map((b, idx) => ({
        id: b.id || `banner-${Date.now()}-${idx}`,
        title: String(b.title || `Promo Banner ${idx + 1}`).trim().slice(0, 120),
        image: b.image.trim(),
        mobileImage: typeof b.mobileImage === 'string' ? b.mobileImage.trim() : '',
        linkUrl: typeof b.linkUrl === 'string' ? b.linkUrl.trim() : '',
        active: b.active !== false,
        order: idx + 1,
      }));

    const payload = {
      banners: cleanedBanners,
      showDefaultSlide: Boolean(showDefaultSlide),
    };

    await prisma.category.upsert({
      where: { slug: 'system-hero-banners' },
      update: {
        name: 'SYSTEM HERO BANNERS',
        icon: 'fa-images',
        order: 999,
        columns: payload,
      },
      create: {
        slug: 'system-hero-banners',
        name: 'SYSTEM HERO BANNERS',
        icon: 'fa-images',
        order: 999,
        columns: payload,
      },
    });

    invalidateCache('banners:');
    res.json(payload);
  } catch (error) {
    console.error('Update hero banners error:', error);
    res.status(500).json({ error: 'Failed to save hero banners' });
  }
};

/**
 * Public: Get all active categories with their columns & accessories
 */
exports.getAllCategories = async (req, res) => {
  try {
    const cached = getCache('categories:all');
    if (cached) {
      res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
      res.setHeader('X-Cache', 'HIT');
      return res.json(cached);
    }

    let categories = await prisma.category.findMany({
      where: {
        AND: [
          { NOT: { slug: { startsWith: 'card-' } } },
          { NOT: { slug: { startsWith: 'system-' } } },
        ],
      },
      orderBy: { order: 'asc' },
    });

    // Auto-seed defaults if table is empty
    if (!categories || categories.length === 0) {
      for (const def of DEFAULT_CATEGORIES) {
        await prisma.category.create({
          data: def,
        });
      }
      categories = await prisma.category.findMany({
        where: {
          AND: [
            { NOT: { slug: { startsWith: 'card-' } } },
            { NOT: { slug: { startsWith: 'system-' } } },
          ],
        },
        orderBy: { order: 'asc' },
      });
    }

    setCache('categories:all', categories, 120000);
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.json(categories);
  } catch (error) {
    console.error('Fetch categories error:', error);
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
};

/**
 * Admin: Create new category
 */
exports.createCategory = async (req, res) => {
  try {
    const { name, icon, columns, order } = req.body;
    if (!name) return res.status(400).json({ error: 'Category name is required' });

    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const count = await prisma.category.count();

    const newCategory = await prisma.category.create({
      data: {
        slug: slug || `category-${Date.now()}`,
        name,
        icon: icon || 'fa-layer-group',
        order: order !== undefined ? Number(order) : count + 1,
        columns: Array.isArray(columns) ? columns : [],
      },
    });

    invalidateCache('categories:');
    res.status(201).json(newCategory);
  } catch (error) {
    console.error('Create category error:', error);
    res.status(500).json({ error: 'Failed to create category' });
  }
};

/**
 * Admin: Update category (Name, Icon, Columns, Accessories)
 */
exports.updateCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, icon, columns, order, slug } = req.body;

    const updated = await prisma.category.update({
      where: { id },
      data: {
        ...(name && { name }),
        ...(icon && { icon }),
        ...(columns !== undefined && { columns }),
        ...(order !== undefined && { order: Number(order) }),
        ...(slug && { slug }),
      },
    });

    invalidateCache('categories:');
    res.json(updated);
  } catch (error) {
    console.error('Update category error:', error);
    res.status(500).json({ error: 'Failed to update category' });
  }
};

/**
 * Admin: Delete category
 */
exports.deleteCategory = async (req, res) => {
  try {
    const { id } = req.params;
    await prisma.category.delete({
      where: { id },
    });
    invalidateCache('categories:');
    res.json({ message: 'Category deleted successfully' });
  } catch (error) {
    console.error('Delete category error:', error);
    res.status(500).json({ error: 'Failed to delete category' });
  }
};
