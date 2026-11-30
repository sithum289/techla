const express = require('express');
const router = express.Router();
const prisma = require('../db');
const { requireAdmin } = require('../middleware/auth');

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
          'Side by Side French Door',
          'Beverage Coolers',
        ],
      },
      {
        title: 'WASHING & CLEANING',
        items: [
          'Top Load Washing Machines',
          'Front Load Fully Automatic',
          'Twin Tub Semi Automatic',
          'Vacuum Cleaners',
          'Steam & Dry Irons',
        ],
      },
      {
        title: 'KITCHEN APPLIANCES',
        items: [
          'Microwave & Electric Ovens',
          'Air Fryers & Grills',
          'Blenders & Food Processors',
          'Rice Cookers & Pressure Cookers',
          'Electric Kettles & Flasks',
          'Gas Stoves & Induction Cookers',
        ],
      },
    ],
  },
  {
    slug: 'audio-visual',
    name: 'AUDIO & VISUAL',
    icon: 'fa-tv',
    order: 4,
    columns: [
      {
        title: 'SMART TELEVISIONS',
        items: [
          '32" HD Smart Android TVs',
          '43" Full HD Smart TVs',
          '50" & 55" 4K UHD Google TVs',
          '65" - 75" 4K Cinema TVs',
          'TV Wall Mount Brackets',
        ],
      },
      {
        title: 'HOME AUDIO',
        items: [
          'Soundbars & Subwoofers',
          'Bluetooth Party Speakers',
          'Home Theater Systems',
          'Portable Bluetooth Speakers',
        ],
      },
      {
        title: 'HEADPHONES & EARBUDS',
        items: [
          'Noise Cancelling Headphones',
          'True Wireless Earbuds (TWS)',
          'Gaming Headsets',
          'Neckbands & Wireless Earphones',
        ],
      },
    ],
  },
  {
    slug: 'mobile-gadgets',
    name: 'MOBILE & GADGETS',
    icon: 'fa-mobile-screen',
    order: 5,
    columns: [
      {
        title: 'SMARTPHONES',
        items: [
          'Apple iPhone Series',
          'Samsung Galaxy Series',
          'Xiaomi & Redmi Phones',
          'Google Pixel Phones',
          'Budget Smartphones',
        ],
      },
      {
        title: 'TABLETS & WEARABLES',
        items: [
          'Apple iPad Series',
          'Samsung Galaxy Tabs',
          'Smartwatches & Fitness Bands',
          'Kids Smartwatches',
        ],
      },
      {
        title: 'MOBILE ACCESSORIES',
        items: [
          'Fast Chargers & Adapters',
          'Type-C & Lightning Cables',
          'High Capacity Power Banks',
          'Wireless Car Chargers & Mounts',
          'Tempered Glass & Cases',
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

// Public: Get all active categories with their columns & accessories
router.get('/', async (req, res) => {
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
});

// Admin: Create new category
router.post('/', requireAdmin, async (req, res) => {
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
});

// Admin: Update category (Name, Icon, Columns, Accessories)
router.put('/:id', requireAdmin, async (req, res) => {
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
});

// Admin: Delete category
router.delete('/:id', requireAdmin, async (req, res) => {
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
});

module.exports = router;
