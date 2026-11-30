// Sense.lk Style Hierarchical Multi-Column Categories definition for Techla Store & Admin
export const SENSE_CATEGORIES = [
  {
    id: 'laptops-accessories',
    name: 'LAPTOP AND ACCESSORIES',
    icon: 'fa-laptop',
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
    id: 'computer-hardware',
    name: 'COMPUTER AND ACCESSORIES',
    icon: 'fa-desktop',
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
    id: 'electronics-appliances',
    name: 'ELECTRONICS & APPLIANCES',
    icon: 'fa-blender',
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
    id: 'audio-visual',
    name: 'AUDIO & VISUAL',
    icon: 'fa-tv',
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
    id: 'mobile-gadgets',
    name: 'MOBILE & GADGETS',
    icon: 'fa-mobile-screen',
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
    id: 'networking-cctv',
    name: 'NETWORKING & SECURITY',
    icon: 'fa-shield-halved',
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

// Flat categories list maintained for store filters and backward compatibility
export const STORE_CATEGORIES = [
  { id: 'all', name: 'All Store Products', shortName: 'All Items', icon: 'fa-layer-group' },
  { id: 'Laptops & Computers', name: 'Laptops & Computers', shortName: 'Laptops', icon: 'fa-laptop' },
  { id: 'Computer Hardware & Parts', name: 'Computer Hardware & Parts', shortName: 'PC Parts', icon: 'fa-microchip' },
  { id: 'Refrigerators & Freezers', name: 'Refrigerators & Freezers', shortName: 'Refrigerators', icon: 'fa-temperature-arrow-down' },
  { id: 'Washing Machines', name: 'Washing Machines', shortName: 'Washing Machines', icon: 'fa-soap' },
  { id: 'Kitchen Appliances', name: 'Kitchen & Cooking Appliances', shortName: 'Kitchen', icon: 'fa-blender' },
  { id: 'Smart TVs & Audio', name: 'Smart TVs & Soundbars', shortName: 'Smart TVs', icon: 'fa-tv' },
  { id: 'Mobile Phones', name: 'Mobile Phones & Tablets', shortName: 'Phones', icon: 'fa-mobile-screen' },
  { id: 'Accessories & Gadgets', name: 'Accessories & Gadgets', shortName: 'Accessories', icon: 'fa-headphones-simple' },
  { id: 'CCTV & Security Systems', name: 'CCTV & Security Systems', shortName: 'CCTV', icon: 'fa-video' },
  { id: 'Air Conditioners & Fans', name: 'Air Conditioners & Cooling', shortName: 'AC & Fans', icon: 'fa-fan' },
  { id: 'Home Care & Cleaning', name: 'Home Care & Cleaning', shortName: 'Home Care', icon: 'fa-spray-can-sparkles' },
  { id: 'Solar & Power Backup', name: 'Solar & Power Backup', shortName: 'Solar & UPS', icon: 'fa-bolt' },
];
