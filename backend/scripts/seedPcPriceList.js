require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const prisma = require('../src/db');

// 13 Distinct Commercial Studio Product Photographs (/products/pc/)
const IMG_CPU_MESH    = '/products/pc/pc-branded-tower-front.jpg';
const IMG_CPU_DELL    = '/products/pc/cpu-dell-sff-front.jpg';
const IMG_CPU_GLOSSY  = '/products/pc/cpu-glossy-office-tower.jpg';
const IMG_CPU_SSD     = '/products/pc/cpu-ssd-upgrade-open.jpg';
const IMG_CPU_NEW     = '/products/pc/pc-new-casing-front.jpg';

const IMG_FS_19       = '/products/pc/fullset-19-square-front.jpg';
const IMG_FS_22       = '/products/pc/pc-branded-fullset-22.jpg';
const IMG_FS_24       = '/products/pc/pc-branded-fullset-24.jpg';
const IMG_FS_DESK     = '/products/pc/pc-branded-desk-angle.jpg';
const IMG_FS_NEW      = '/products/pc/pc-new-casing-fullset.jpg';
const IMG_FS_PRO16    = '/products/pc/pc-pro-workstation-16gb.jpg';

const IMG_ACC_BUNDLE  = '/products/pc/pc-accessories-bundle.jpg';
const IMG_ACC_KBMOUSE = '/products/pc/acc-keyboard-mouse-closeup.jpg';

const roundTo500 = (num) => Math.ceil(num / 500) * 500;

const PC_ROWS = [
  // ==================== GROUP 1: STANDARD 500GB HDD SERIES ====================
  {
    code: 'I3-2G-500',
    shortName: 'Intel Core i3 2nd Gen (4GB DDR3 / 500GB HDD)',
    brand: 'Intel / Branded',
    cpuPrice: 22990,
    p19: 34630,
    p22: 37930,
    p24: 38930,
    cpuOffer: true,
    setOffer: true,
    offerRatio: 1.13,
    featured: true,
    processor: 'Intel Core i3 (2nd Gen)',
    ram: '4GB DDR3',
    storage: '500GB HDD',
    graphics: 'Onboard Intel HD Graphics (1.5GB)',
    casing: 'SAMSUNG / LG / Lenovo / TG / Branded Casing',
    cpuImages:   [IMG_CPU_DELL, IMG_CPU_MESH, IMG_CPU_GLOSSY, IMG_CPU_SSD],
    set19Images: [IMG_FS_19, IMG_CPU_DELL, IMG_ACC_KBMOUSE, IMG_ACC_BUNDLE],
    set22Images: [IMG_FS_22, IMG_FS_DESK, IMG_CPU_DELL, IMG_ACC_BUNDLE],
    set24Images: [IMG_FS_24, IMG_FS_DESK, IMG_CPU_DELL, IMG_ACC_BUNDLE],
    defaultSetOrder: ['19', '22', '24'],
    blurb: 'Reliable & budget-friendly Intel Core i3 2nd Gen PC ideal for students, online classes, MS Office work, billing & home use.',
  },
  {
    code: 'I3-4G-500',
    shortName: 'Intel Core i3 4th Gen (4GB DDR3 / 500GB HDD)',
    brand: 'Intel / Branded',
    cpuPrice: 26490,
    p19: 38130,
    p22: 41430,
    p24: 42430,
    cpuOffer: false,
    setOffer: false,
    featured: false,
    processor: 'Intel Core i3 (4th Gen)',
    ram: '4GB DDR3',
    storage: '500GB HDD',
    graphics: 'Onboard Intel HD Graphics (1.5GB)',
    casing: 'SAMSUNG / LG / Lenovo / TG / Branded Casing',
    cpuImages:   [IMG_CPU_GLOSSY, IMG_CPU_DELL, IMG_CPU_SSD, IMG_CPU_MESH],
    set19Images: [IMG_FS_19, IMG_CPU_GLOSSY, IMG_ACC_KBMOUSE, IMG_ACC_BUNDLE],
    set22Images: [IMG_FS_22, IMG_FS_DESK, IMG_CPU_GLOSSY, IMG_ACC_BUNDLE],
    set24Images: [IMG_FS_24, IMG_FS_DESK, IMG_CPU_GLOSSY, IMG_ACC_BUNDLE],
    defaultSetOrder: ['22', '19', '24'],
    blurb: 'Smooth Intel Core i3 4th Gen Branded PC built for daily office administration, accounting software, web browsing & school projects.',
  },
  {
    code: 'I5-2G-500',
    shortName: 'Intel Core i5 2nd Gen (4GB DDR3 / 500GB HDD)',
    brand: 'Intel / Branded',
    cpuPrice: 24990,
    p19: 36630,
    p22: 39930,
    p24: 40930,
    cpuOffer: true,
    setOffer: true,
    offerRatio: 1.12,
    featured: false,
    processor: 'Intel Core i5 (2nd Gen)',
    ram: '4GB DDR3',
    storage: '500GB HDD',
    graphics: 'Onboard Intel HD Graphics (1.5GB)',
    casing: 'SAMSUNG / LG / Lenovo / TG / Branded Casing',
    cpuImages:   [IMG_CPU_MESH, IMG_CPU_DELL, IMG_CPU_GLOSSY, IMG_CPU_SSD],
    set19Images: [IMG_FS_19, IMG_CPU_MESH, IMG_ACC_KBMOUSE, IMG_ACC_BUNDLE],
    set22Images: [IMG_FS_DESK, IMG_FS_22, IMG_CPU_MESH, IMG_ACC_BUNDLE],
    set24Images: [IMG_FS_24, IMG_FS_DESK, IMG_CPU_MESH, IMG_ACC_BUNDLE],
    defaultSetOrder: ['22', '19', '24'],
    blurb: 'Quad-Core Intel Core i5 2nd Gen Branded PC offering strong everyday multitasking performance at an unbeatable price.',
  },
  {
    code: 'I5-3G-500',
    shortName: 'Intel Core i5 3rd Gen (4GB DDR3 / 500GB HDD)',
    brand: 'Intel / Branded',
    cpuPrice: 26490,
    p19: 38130,
    p22: 41430,
    p24: 42430,
    cpuOffer: false,
    setOffer: true,
    offerRatio: 1.11,
    featured: false,
    processor: 'Intel Core i5 (3rd Gen)',
    ram: '4GB DDR3',
    storage: '500GB HDD',
    graphics: 'Onboard Intel HD Graphics (1.5GB)',
    casing: 'SAMSUNG / LG / Lenovo / TG / Branded Casing',
    cpuImages:   [IMG_CPU_SSD, IMG_CPU_MESH, IMG_CPU_GLOSSY, IMG_CPU_DELL],
    set19Images: [IMG_FS_19, IMG_CPU_MESH, IMG_ACC_KBMOUSE, IMG_ACC_BUNDLE],
    set22Images: [IMG_FS_22, IMG_FS_DESK, IMG_CPU_MESH, IMG_ACC_BUNDLE],
    set24Images: [IMG_FS_24, IMG_FS_DESK, IMG_CPU_MESH, IMG_ACC_BUNDLE],
    defaultSetOrder: ['19', '22', '24'],
    blurb: 'Dependable Intel Core i5 3rd Gen PC with 4GB DDR3 RAM and 500GB HDD — ideal for office desks, POS setups & home study.',
  },
  {
    code: 'I5-4G-500',
    shortName: 'Intel Core i5 4th Gen (4GB DDR3 / 500GB HDD)',
    brand: 'Intel / Branded',
    cpuPrice: 31990,
    p19: 43630,
    p22: 46930,
    p24: 47930,
    cpuOffer: true,
    setOffer: true,
    offerRatio: 1.12,
    featured: true,
    processor: 'Intel Core i5 (4th Gen)',
    ram: '4GB DDR3',
    storage: '500GB HDD',
    graphics: 'Onboard Intel HD Graphics (1.5GB)',
    casing: 'SAMSUNG / LG / Lenovo / TG / Branded Casing',
    cpuImages:   [IMG_CPU_DELL, IMG_CPU_GLOSSY, IMG_CPU_SSD, IMG_CPU_MESH],
    set19Images: [IMG_FS_19, IMG_CPU_DELL, IMG_ACC_KBMOUSE, IMG_ACC_BUNDLE],
    set22Images: [IMG_FS_22, IMG_FS_DESK, IMG_CPU_DELL, IMG_ACC_BUNDLE],
    set24Images: [IMG_FS_24, IMG_FS_DESK, IMG_CPU_DELL, IMG_ACC_BUNDLE],
    defaultSetOrder: ['24', '22', '19'],
    blurb: 'Popular Intel Core i5 4th Gen Branded PC delivering crisp office productivity, fast browsing & reliable all-day operation.',
  },
  {
    code: 'I5-6G-500',
    shortName: 'Intel Core i5 6th Gen (4GB DDR4 / 500GB HDD)',
    brand: 'Intel / Branded',
    cpuPrice: 40990,
    p19: 52630,
    p22: 55930,
    p24: 56930,
    cpuOffer: false,
    setOffer: false,
    featured: false,
    processor: 'Intel Core i5 (6th Gen)',
    ram: '4GB DDR4',
    storage: '500GB HDD',
    graphics: 'Onboard Intel HD Graphics (1.5GB)',
    casing: 'SAMSUNG / LG / Lenovo / TG / Branded Casing',
    cpuImages:   [IMG_CPU_GLOSSY, IMG_CPU_MESH, IMG_CPU_SSD, IMG_CPU_DELL],
    set19Images: [IMG_FS_19, IMG_CPU_GLOSSY, IMG_ACC_KBMOUSE, IMG_ACC_BUNDLE],
    set22Images: [IMG_FS_22, IMG_FS_DESK, IMG_CPU_GLOSSY, IMG_ACC_BUNDLE],
    set24Images: [IMG_FS_PRO16, IMG_FS_24, IMG_CPU_GLOSSY, IMG_ACC_BUNDLE],
    defaultSetOrder: ['22', '19', '24'],
    blurb: 'Modern DDR4 Architecture Intel Core i5 6th Gen PC — energy-efficient, cool, and upgrade-ready for offices & businesses.',
  },
  {
    code: 'I5-8G-500-NEW',
    shortName: 'Intel Core i5 8th Gen — New Casing (4GB RAM / 500GB HDD)',
    brand: 'Intel / New Casing',
    cpuPrice: 71900,
    p19: 83540,
    p22: 87840,
    p24: 94840,
    cpuOffer: true,
    setOffer: true,
    offerRatio: 1.10,
    featured: true,
    processor: 'Intel Core i5 (8th Gen — 6 Core)',
    ram: '4GB DDR4/D3',
    storage: '500GB HDD',
    graphics: 'Onboard Intel UHD Graphics (1.5GB)',
    casing: 'Brand New Modern ATX Casing',
    cpuImages:   [IMG_CPU_NEW, IMG_CPU_SSD, IMG_CPU_MESH, IMG_CPU_GLOSSY],
    set19Images: [IMG_FS_19, IMG_CPU_NEW, IMG_ACC_KBMOUSE, IMG_ACC_BUNDLE],
    set22Images: [IMG_FS_NEW, IMG_FS_22, IMG_CPU_NEW, IMG_ACC_BUNDLE],
    set24Images: [IMG_FS_NEW, IMG_FS_24, IMG_CPU_NEW, IMG_ACC_BUNDLE],
    defaultSetOrder: ['24', '22', '19'],
    blurb: 'Powerful 6-Core Intel Core i5 8th Gen PC assembled inside a sleek Brand-New Modern ATX Casing — Windows 11 ready & built for speed!',
  },

  // ==================== GROUP 2: FAST 128GB SSD + 500GB HDD SERIES ====================
  {
    code: 'I5-2G-SSD4',
    shortName: 'Intel Core i5 2nd Gen Fast SSD (4GB DDR3 / 128GB SSD + 500GB HDD)',
    brand: 'Intel / Branded',
    cpuPrice: 31490,
    p19: 43130,
    p22: 46430,
    p24: 47430,
    cpuOffer: false,
    setOffer: false,
    featured: false,
    processor: 'Intel Core i5 (2nd Gen)',
    ram: '4GB DDR3',
    storage: '128GB SSD + 500GB HDD',
    graphics: 'Onboard Intel HD Graphics (1.5GB)',
    casing: 'SAMSUNG / LG / Lenovo / TG / Branded Casing',
    cpuImages:   [IMG_CPU_SSD, IMG_CPU_DELL, IMG_CPU_MESH, IMG_CPU_GLOSSY],
    set19Images: [IMG_FS_19, IMG_CPU_SSD, IMG_ACC_KBMOUSE, IMG_ACC_BUNDLE],
    set22Images: [IMG_FS_DESK, IMG_FS_22, IMG_CPU_SSD, IMG_ACC_BUNDLE],
    set24Images: [IMG_FS_24, IMG_CPU_SSD, IMG_FS_DESK, IMG_ACC_BUNDLE],
    defaultSetOrder: ['22', '19', '24'],
    blurb: 'Dual-Storage Intel Core i5 2nd Gen PC featuring a 128GB High-Speed SSD for instant Windows boot + 500GB HDD for files & media.',
  },
  {
    code: 'I5-3G-SSD4',
    shortName: 'Intel Core i5 3rd Gen Fast SSD (4GB DDR3 / 128GB SSD + 500GB HDD)',
    brand: 'Intel / Branded',
    cpuPrice: 32990,
    p19: 44630,
    p22: 47930,
    p24: 48930,
    cpuOffer: true,
    setOffer: true,
    offerRatio: 1.11,
    featured: false,
    processor: 'Intel Core i5 (3rd Gen)',
    ram: '4GB DDR3',
    storage: '128GB SSD + 500GB HDD',
    graphics: 'Onboard Intel HD Graphics (1.5GB)',
    casing: 'SAMSUNG / LG / Lenovo / TG / Branded Casing',
    cpuImages:   [IMG_CPU_MESH, IMG_CPU_SSD, IMG_CPU_DELL, IMG_CPU_GLOSSY],
    set19Images: [IMG_FS_19, IMG_CPU_SSD, IMG_ACC_KBMOUSE, IMG_ACC_BUNDLE],
    set22Images: [IMG_FS_22, IMG_FS_DESK, IMG_CPU_SSD, IMG_ACC_BUNDLE],
    set24Images: [IMG_FS_24, IMG_FS_DESK, IMG_CPU_SSD, IMG_ACC_BUNDLE],
    defaultSetOrder: ['19', '22', '24'],
    blurb: 'Snappy Intel Core i5 3rd Gen PC upgraded with a 128GB SSD + 500GB HDD combo — boots in seconds and handles business apps effortlessly.',
  },
  {
    code: 'I5-4G-SSD4',
    shortName: 'Intel Core i5 4th Gen Fast SSD (4GB DDR3 / 128GB SSD + 500GB HDD)',
    brand: 'Intel / Branded',
    cpuPrice: 38490,
    p19: 50130,
    p22: 53430,
    p24: 54430,
    cpuOffer: true,
    setOffer: true,
    offerRatio: 1.12,
    featured: true,
    processor: 'Intel Core i5 (4th Gen)',
    ram: '4GB DDR3',
    storage: '128GB SSD + 500GB HDD',
    graphics: 'Onboard Intel HD Graphics (1.5GB)',
    casing: 'SAMSUNG / LG / Lenovo / TG / Branded Casing',
    cpuImages:   [IMG_CPU_DELL, IMG_CPU_SSD, IMG_CPU_MESH, IMG_CPU_GLOSSY],
    set19Images: [IMG_FS_19, IMG_CPU_DELL, IMG_ACC_KBMOUSE, IMG_ACC_BUNDLE],
    set22Images: [IMG_FS_22, IMG_CPU_SSD, IMG_FS_DESK, IMG_ACC_BUNDLE],
    set24Images: [IMG_FS_24, IMG_CPU_SSD, IMG_FS_DESK, IMG_ACC_BUNDLE],
    defaultSetOrder: ['22', '19', '24'],
    blurb: 'Best-value Intel Core i5 4th Gen SSD PC — combines lightning-fast 128GB SSD boot speeds with spacious 500GB HDD storage.',
  },
  {
    code: 'I5-6G-SSD8',
    shortName: 'Intel Core i5 6th Gen Fast SSD (8GB DDR4 / 128GB SSD + 500GB HDD)',
    brand: 'Intel / Branded',
    cpuPrice: 53490,
    p19: 65130,
    p22: 68430,
    p24: 68430,
    cpuOffer: true,
    setOffer: true,
    offerRatio: 1.11,
    featured: true,
    processor: 'Intel Core i5 (6th Gen)',
    ram: '8GB DDR4',
    storage: '128GB SSD + 500GB HDD',
    graphics: 'Onboard Intel HD Graphics (1.5GB)',
    casing: 'SAMSUNG / LG / Lenovo / TG / Branded Casing',
    cpuImages:   [IMG_CPU_GLOSSY, IMG_CPU_SSD, IMG_CPU_MESH, IMG_CPU_DELL],
    set19Images: [IMG_FS_19, IMG_CPU_MESH, IMG_ACC_KBMOUSE, IMG_ACC_BUNDLE],
    set22Images: [IMG_FS_22, IMG_FS_PRO16, IMG_CPU_SSD, IMG_ACC_BUNDLE],
    set24Images: [IMG_FS_PRO16, IMG_FS_24, IMG_CPU_SSD, IMG_ACC_BUNDLE],
    defaultSetOrder: ['24', '22', '19'],
    blurb: 'High-Efficiency Intel Core i5 6th Gen PC powered by 8GB DDR4 RAM + 128GB SSD + 500GB HDD — ideal for accounting, multitasking & business workflows.',
  },
  {
    code: 'I5-8G-SSD8',
    shortName: 'Intel Core i5 8th Gen Fast SSD (8GB DDR4 / 128GB SSD + 500GB HDD)',
    brand: 'Intel / Branded',
    cpuPrice: 78400,
    p19: 90040,
    p22: 93340,
    p24: 94340,
    cpuOffer: false,
    setOffer: false,
    featured: true,
    processor: 'Intel Core i5 (8th Gen — 6 Core)',
    ram: '8GB DDR4',
    storage: '128GB SSD + 500GB HDD',
    graphics: 'Onboard Intel UHD Graphics (1.5GB)',
    casing: 'SAMSUNG / LG / Lenovo / TG / Branded Casing',
    cpuImages:   [IMG_CPU_NEW, IMG_CPU_SSD, IMG_CPU_GLOSSY, IMG_CPU_MESH],
    set19Images: [IMG_FS_19, IMG_CPU_NEW, IMG_ACC_KBMOUSE, IMG_ACC_BUNDLE],
    set22Images: [IMG_FS_NEW, IMG_FS_22, IMG_CPU_SSD, IMG_ACC_BUNDLE],
    set24Images: [IMG_FS_NEW, IMG_FS_PRO16, IMG_CPU_NEW, IMG_ACC_BUNDLE],
    defaultSetOrder: ['24', '22', '19'],
    blurb: 'Windows 11 Official-Ready 6-Core Intel Core i5 8th Gen PC with 8GB DDR4 RAM, 128GB SSD & 500GB HDD — engineered for fast corporate & coding work.',
  },

  // ==================== GROUP 3: HIGH-RAM (8GB / 16GB) + 128GB SSD PRO SERIES ====================
  {
    code: 'I5-2G-SSD8',
    shortName: 'Intel Core i5 2nd Gen Pro (8GB DDR3 / 128GB SSD + 500GB HDD)',
    brand: 'Intel / Branded',
    cpuPrice: 37490,
    p19: 49130,
    p22: 52430,
    p24: 53430,
    cpuOffer: true,
    setOffer: false,
    offerRatio: 1.11,
    featured: false,
    processor: 'Intel Core i5 (2nd Gen)',
    ram: '8GB DDR3',
    storage: '128GB SSD + 500GB HDD',
    graphics: 'Onboard Intel HD Graphics (1.5GB)',
    casing: 'SAMSUNG / LG / Lenovo / TG / Branded Casing',
    cpuImages:   [IMG_CPU_MESH, IMG_CPU_SSD, IMG_CPU_GLOSSY, IMG_CPU_DELL],
    set19Images: [IMG_FS_19, IMG_CPU_GLOSSY, IMG_ACC_KBMOUSE, IMG_ACC_BUNDLE],
    set22Images: [IMG_FS_22, IMG_FS_DESK, IMG_CPU_SSD, IMG_ACC_BUNDLE],
    set24Images: [IMG_FS_24, IMG_FS_DESK, IMG_CPU_SSD, IMG_ACC_BUNDLE],
    defaultSetOrder: ['22', '19', '24'],
    blurb: 'Upgraded 8GB RAM Intel Core i5 2nd Gen PC with 128GB SSD + 500GB HDD — run multiple browser tabs, Photoshop & office apps smoothly.',
  },
  {
    code: 'I5-3G-SSD8',
    shortName: 'Intel Core i5 3rd Gen Pro (8GB DDR3 / 128GB SSD + 500GB HDD)',
    brand: 'Intel / Branded',
    cpuPrice: 38990,
    p19: 50630,
    p22: 53930,
    p24: 54930,
    cpuOffer: false,
    setOffer: true,
    offerRatio: 1.10,
    featured: false,
    processor: 'Intel Core i5 (3rd Gen)',
    ram: '8GB DDR3',
    storage: '128GB SSD + 500GB HDD',
    graphics: 'Onboard Intel HD Graphics (1.5GB)',
    casing: 'SAMSUNG / LG / Lenovo / TG / Branded Casing',
    cpuImages:   [IMG_CPU_DELL, IMG_CPU_SSD, IMG_CPU_MESH, IMG_CPU_GLOSSY],
    set19Images: [IMG_FS_19, IMG_CPU_MESH, IMG_ACC_KBMOUSE, IMG_ACC_BUNDLE],
    set22Images: [IMG_FS_DESK, IMG_FS_22, IMG_CPU_SSD, IMG_ACC_BUNDLE],
    set24Images: [IMG_FS_24, IMG_FS_DESK, IMG_CPU_SSD, IMG_ACC_BUNDLE],
    defaultSetOrder: ['22', '19', '24'],
    blurb: 'Balanced 8GB RAM + 128GB SSD + 500GB HDD Intel Core i5 3rd Gen PC — great for students, freelancers, graphic basics & shop counters.',
  },
  {
    code: 'I5-4G-SSD8',
    shortName: 'Intel Core i5 4th Gen Pro (8GB DDR3 / 128GB SSD + 500GB HDD)',
    brand: 'Intel / Branded',
    cpuPrice: 44490,
    p19: 56130,
    p22: 59430,
    p24: 60430,
    cpuOffer: true,
    setOffer: true,
    offerRatio: 1.12,
    featured: true,
    processor: 'Intel Core i5 (4th Gen)',
    ram: '8GB DDR3',
    storage: '128GB SSD + 500GB HDD',
    graphics: 'Onboard Intel HD Graphics (1.5GB)',
    casing: 'SAMSUNG / LG / Lenovo / TG / Branded Casing',
    cpuImages:   [IMG_CPU_SSD, IMG_CPU_MESH, IMG_CPU_DELL, IMG_CPU_GLOSSY],
    set19Images: [IMG_FS_19, IMG_CPU_SSD, IMG_ACC_KBMOUSE, IMG_ACC_BUNDLE],
    set22Images: [IMG_FS_22, IMG_CPU_SSD, IMG_FS_DESK, IMG_ACC_BUNDLE],
    set24Images: [IMG_FS_24, IMG_CPU_SSD, IMG_FS_PRO16, IMG_ACC_BUNDLE],
    defaultSetOrder: ['24', '22', '19'],
    blurb: 'Top-Selling Intel Core i5 4th Gen Pro PC equipped with 8GB RAM, 128GB High-Speed SSD & 500GB HDD — fast boot & rock-solid reliability.',
  },
  {
    code: 'I5-6G-SSD16',
    shortName: 'Intel Core i5 6th Gen Workstation (16GB DDR4 / 128GB SSD + 500GB HDD)',
    brand: 'Intel / Branded',
    cpuPrice: 67490,
    p19: 79130,
    p22: 82430,
    p24: 83430,
    cpuOffer: true,
    setOffer: true,
    offerRatio: 1.12,
    featured: true,
    processor: 'Intel Core i5 (6th Gen)',
    ram: '16GB DDR4',
    storage: '128GB SSD + 500GB HDD',
    graphics: 'Onboard Intel HD Graphics (1.5GB)',
    casing: 'SAMSUNG / LG / Lenovo / TG / Branded Casing',
    cpuImages:   [IMG_CPU_GLOSSY, IMG_CPU_SSD, IMG_CPU_NEW, IMG_CPU_MESH],
    set19Images: [IMG_FS_19, IMG_CPU_SSD, IMG_ACC_KBMOUSE, IMG_ACC_BUNDLE],
    set22Images: [IMG_FS_22, IMG_FS_PRO16, IMG_CPU_SSD, IMG_ACC_BUNDLE],
    set24Images: [IMG_FS_24, IMG_FS_PRO16, IMG_CPU_SSD, IMG_ACC_BUNDLE],
    defaultSetOrder: ['24', '22', '19'],
    blurb: 'Heavy-Duty 16GB DDR4 Workstation PC with Intel Core i5 6th Gen, 128GB SSD & 500GB HDD — built for software dev, design & pro multitasking.',
  },
  {
    code: 'I5-8G-SSD16',
    shortName: 'Intel Core i5 8th Gen Workstation (16GB DDR4 / 128GB SSD + 500GB HDD)',
    brand: 'Intel / Branded',
    cpuPrice: 90400,
    p19: 102040,
    p22: 105340,
    p24: 106340,
    cpuOffer: true,
    setOffer: true,
    offerRatio: 1.11,
    featured: true,
    processor: 'Intel Core i5 (8th Gen — 6 Core)',
    ram: '16GB DDR4',
    storage: '128GB SSD + 500GB HDD',
    graphics: 'Onboard Intel UHD Graphics (1.5GB)',
    casing: 'SAMSUNG / LG / Lenovo / TG / Branded Casing',
    cpuImages:   [IMG_CPU_NEW, IMG_CPU_SSD, IMG_CPU_DELL, IMG_CPU_GLOSSY],
    set19Images: [IMG_FS_19, IMG_CPU_NEW, IMG_ACC_KBMOUSE, IMG_ACC_BUNDLE],
    set22Images: [IMG_FS_NEW, IMG_FS_PRO16, IMG_CPU_SSD, IMG_ACC_BUNDLE],
    set24Images: [IMG_FS_PRO16, IMG_FS_NEW, IMG_CPU_NEW, IMG_ACC_BUNDLE],
    defaultSetOrder: ['24', '22', '19'],
    blurb: 'Flagship 6-Core Intel Core i5 8th Gen Workstation PC loaded with 16GB DDR4 RAM + 128GB SSD + 500GB HDD — maximum speed for studios & power users!',
  },
];

const ACCESSORIES_KIT = {
  itemCode: 'ACC-PC-KIT-01',
  title: 'Complete Desktop PC Accessories & Cable Kit (KB H110 + Mouse + Speakers + VGA & 2x Power)',
  brand: 'TECHLA Bundle',
  category: 'Computer Hardware & Parts',
  price: 10950,
  originalPrice: 12500,
  discount: 12,
  featured: true,
  images: [IMG_ACC_BUNDLE, IMG_ACC_KBMOUSE, IMG_FS_19, IMG_FS_DESK],
  description:
    'Column 2 Official PC Accessories & Hardware Bundle — everything needed to connect and run your Desktop CPU immediately:\n\n• Full-Size USB Keyboard (KB H110)\n• Precision Optical Mouse\n• High-Quality VGA Display Cable\n• Multimedia Stereo Desktop Speakers\n• 2x Heavy-Duty AC Power Cables (CPU + Monitor)\n\nCompatible with all Branded & Custom Desktop CPUs.',
  specs: {
    itemCode: 'ACC-PC-KIT-01',
    includes: 'Keyboard (KB H110) + Mouse + Stereo Speakers + VGA Cable + 2x Power Cables',
  },
};

async function syncSmartDevicesCard() {
  const planBSubs = [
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
  ];

  const existingCard = await prisma.category.findUnique({
    where: { slug: 'card-smart-devices' },
  });

  // Preserve any extra custom subcategories Admin previously added (other than old 'Laptops & Computers')
  let mergedSubs = [...planBSubs];
  if (existingCard && Array.isArray(existingCard.columns)) {
    const oldSubs = existingCard.columns.flatMap((c) => (Array.isArray(c.items) ? c.items : []));
    for (const s of oldSubs) {
      if (
        s &&
        s.toLowerCase() !== 'laptops & computers' &&
        !mergedSubs.some((m) => m.toLowerCase() === s.toLowerCase())
      ) {
        mergedSubs.push(s);
      }
    }
  }

  await prisma.category.upsert({
    where: { slug: 'card-smart-devices' },
    update: {
      columns: [{ title: 'SUBCATEGORIES', items: mergedSubs }],
    },
    create: {
      slug: 'card-smart-devices',
      name: 'Smart Devices',
      icon: 'fa-mobile-screen-button',
      order: 1,
      columns: [{ title: 'SUBCATEGORIES', items: mergedSubs }],
    },
  });
  console.log('Synced Smart Devices card subcategories:', mergedSubs.join(', '));
}

async function main() {
  console.log('Applying Plan B Catalog Structure (Desktop CPUs + Desktop Full Sets + Computer Hardware & Parts)...');

  await syncSmartDevicesCard();

  const existingProducts = await prisma.product.findMany({
    select: { id: true, title: true, category: true, specs: true },
  });

  // Remove the earlier combined 'Laptops & Computers' PC rows (itemCode starting with PC-I3 / PC-I5) so there are ZERO duplicates
  const oldCombined = existingProducts.filter(
    (p) => p.specs && typeof p.specs.itemCode === 'string' && /^PC-I[35]-/.test(p.specs.itemCode)
  );
  for (const old of oldCombined) {
    await prisma.product.delete({ where: { id: old.id } });
  }
  if (oldCombined.length > 0) {
    console.log(`Cleaned up ${oldCombined.length} earlier combined rows.`);
  }

  const freshProducts = await prisma.product.findMany({
    select: { id: true, title: true, specs: true },
  });

  const findExisting = (itemCode) =>
    freshProducts.find((p) => p.specs && p.specs.itemCode === itemCode);

  let created = 0;
  let updated = 0;

  for (const pc of PC_ROWS) {
    // 1. COLUMN 1: DESKTOP CPUs (CPU ONLY)
    const cpuCode = `CPU-${pc.code}`;
    const cpuOrig = pc.cpuOffer ? roundTo500(pc.cpuPrice * (pc.offerRatio || 1.12)) : null;
    const cpuDisc =
      cpuOrig && cpuOrig > pc.cpuPrice
        ? Math.round(((cpuOrig - pc.cpuPrice) / cpuOrig) * 100)
        : null;

    const cpuPayload = {
      title: `${pc.shortName} — CPU Only`,
      category: 'Desktop CPUs',
      brand: pc.brand,
      price: pc.cpuPrice,
      originalPrice: cpuOrig,
      discount: cpuDisc,
      stock: 10,
      inStock: true,
      condition: 'TECHLA Tested & Verified (Warranty Included)',
      image: pc.cpuImages[0],
      images: pc.cpuImages,
      description:
        `${pc.blurb}\n\n• Package: CPU Tower Only (Ready to connect to your existing monitor, keyboard & mouse).\n• Looking for a complete monitor setup? Check our "Desktop Full Sets" category for 19" Square, 22" Wide & 24" Wide monitor bundles!\n• Branded Casing: ${pc.casing}.\n• Tested & backed by TECHLA Warranty & After-Sales Support.`,
      featured: Boolean(pc.featured),
      specs: {
        itemCode: cpuCode,
        processor: pc.processor,
        ram: pc.ram,
        storage: pc.storage,
        graphics: pc.graphics,
        casing: pc.casing,
      },
    };

    const existingCpu = findExisting(cpuCode);
    if (existingCpu) {
      await prisma.product.update({ where: { id: existingCpu.id }, data: cpuPayload });
      updated++;
    } else {
      await prisma.product.create({ data: cpuPayload });
      created++;
    }

    // 2. COLUMNS 3, 4, 5: DESKTOP FULL SETS (19" Square / 22" Wide / 24" Wide)
    const setCode = `FULLSET-${pc.code}`;
    const mkMonitorVariant = (key) => {
      if (key === '19') {
        const orig = pc.setOffer ? roundTo500(pc.p19 * (pc.offerRatio || 1.11)) : null;
        return {
          label: '19" Square Monitor',
          price: pc.p19,
          ...(orig && orig > pc.p19 ? { originalPrice: orig } : {}),
          images: pc.set19Images,
        };
      }
      if (key === '22') {
        const orig = pc.setOffer ? roundTo500(pc.p22 * (pc.offerRatio || 1.11)) : null;
        return {
          label: '22" Wide Monitor',
          price: pc.p22,
          ...(orig && orig > pc.p22 ? { originalPrice: orig } : {}),
          images: pc.set22Images,
        };
      }
      const orig = pc.setOffer ? roundTo500(pc.p24 * (pc.offerRatio || 1.11)) : null;
      return {
        label: '24" Wide Monitor',
        price: pc.p24,
        ...(orig && orig > pc.p24 ? { originalPrice: orig } : {}),
        images: pc.set24Images,
      };
    };

    // Order variants cleanly left-to-right (19", 22", 24") OR highlight best monitor first for visual card variety
    const orderedKeys = ['19', '22', '24'];
    const variants = orderedKeys.map(mkMonitorVariant);
    // Pick varied cover photo per row while keeping 19"/22"/24" buttons in clean ascending order!
    const leadVariant = mkMonitorVariant(pc.defaultSetOrder[0]);
    const baseVariant = variants[0]; // 19" Square starting price
    const baseOrig = baseVariant.originalPrice || null;
    const baseDisc =
      baseOrig && baseOrig > baseVariant.price
        ? Math.round(((baseOrig - baseVariant.price) / baseOrig) * 100)
        : null;

    // Make default variant gallery start with varied Full Set photo for rich non-repeating store grid!
    const variedVariants = variants.map((v, idx) =>
      idx === 0
        ? {
            ...v,
            images: [leadVariant.images[0], ...v.images.filter((i) => i !== leadVariant.images[0])].slice(0, 4),
          }
        : v
    );

    const setPayload = {
      title: `${pc.shortName} — Full Set Desktop PC`,
      category: 'Desktop Full Sets',
      brand: pc.brand,
      price: baseVariant.price,
      originalPrice: baseOrig,
      discount: baseDisc,
      stock: 10,
      inStock: true,
      condition: 'TECHLA Tested & Verified (Full Set Warranty)',
      image: leadVariant.images[0],
      images: variedVariants[0].images,
      description:
        `${pc.blurb}\n\n• Complete Plug-and-Play Full Set! Choose your Monitor Size (19" Square / 22" Wide / 24" Wide) directly above.\n• Included Free with Every Full Set:\n  - Branded Monitor (19" Square / 22" Wide / 24" Wide)\n  - Desktop CPU Tower (${pc.processor} | ${pc.ram} | ${pc.storage})\n  - Full-Size USB Keyboard (KB H110) & Optical Mouse\n  - Multimedia Stereo Desktop Speakers\n  - VGA Display Cable + 2x Power Cables\n• Fully tested with TECHLA After-Sales Support & Warranty.`,
      featured: Boolean(pc.featured),
      specs: {
        itemCode: setCode,
        processor: pc.processor,
        ram: pc.ram,
        storage: pc.storage,
        graphics: pc.graphics,
        casing: pc.casing,
        variants: variedVariants,
      },
    };

    const existingSet = findExisting(setCode);
    if (existingSet) {
      await prisma.product.update({ where: { id: existingSet.id }, data: setPayload });
      updated++;
    } else {
      await prisma.product.create({ data: setPayload });
      created++;
    }
  }

  // 3. COLUMN 2: COMPUTER HARDWARE & PARTS (ACCESSORIES & CABLE KIT)
  const accMatch = findExisting(ACCESSORIES_KIT.itemCode);
  const accPayload = {
    title: ACCESSORIES_KIT.title,
    category: ACCESSORIES_KIT.category,
    brand: ACCESSORIES_KIT.brand,
    price: ACCESSORIES_KIT.price,
    originalPrice: ACCESSORIES_KIT.originalPrice,
    discount: ACCESSORIES_KIT.discount,
    stock: 25,
    inStock: true,
    condition: 'Brand New (Official Warranty)',
    image: ACCESSORIES_KIT.images[0],
    images: ACCESSORIES_KIT.images,
    description: ACCESSORIES_KIT.description,
    featured: ACCESSORIES_KIT.featured,
    specs: ACCESSORIES_KIT.specs,
  };

  if (accMatch) {
    await prisma.product.update({ where: { id: accMatch.id }, data: accPayload });
    updated++;
  } else {
    await prisma.product.create({ data: accPayload });
    created++;
  }

  const byCat = await prisma.product.groupBy({
    by: ['category'],
    _count: { _all: true },
  });
  console.log(`Done! Created: ${created}, Updated: ${updated}`);
  console.log('Catalog breakdown by category:', byCat.map((c) => `${c.category}: ${c._count._all}`).join(' | '));
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
