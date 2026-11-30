const prisma = require('../db');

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
exports.getAllCategories = async (req, res) => {
  try {
    let categories = await prisma.category.findMany({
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
        orderBy: { order: 'asc' },
      });
    }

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
    res.json({ message: 'Category deleted successfully' });
  } catch (error) {
    console.error('Delete category error:', error);
    res.status(500).json({ error: 'Failed to delete category' });
  }
};
