const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const prisma = require('../db');

const TEMP_POSTER_DIR = path.join(os.tmpdir(), 'techla-marketing-posters');
try {
  fs.mkdirSync(TEMP_POSTER_DIR, { recursive: true });
} catch {
  // fallback to RAM-only if tmpdir unavailable
}

let nodemailer = null;
try {
  nodemailer = require('nodemailer');
} catch {
  // nodemailer optional fallback
}

const QUEUE_SLUG = 'system-marketing-queue';
const CONFIG_SLUG = 'system-marketing-config';
const TWO_FA_CONFIG_SLUG = 'system-admin-2fa-config';

// STRICT OWNER-ONLY EMAIL for viewing full unmasked Marketing API credentials
const MARKETING_SECRETS_OWNER_EMAIL = 'sithumgimhan746@gmail.com';
const marketingRevealChallenges = new Map();
let lastRevealOtpSentAt = 0;

// Ephemeral RAM store (10-min TTL) for serving branded posters over HTTPS to Instagram Graph API
const tempPosterStore = new Map();

const parseImageDataUrl = (dataUrl) => {
  const raw = String(dataUrl || '').trim();
  const match = raw.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) return null;
  const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (!buffer || buffer.length === 0 || buffer.length > 8 * 1024 * 1024) return null;
  return { buffer, mimeType, ext };
};

const storeTempPoster = (buffer, mimeType) => {
  const now = Date.now();
  // Clean expired entries in RAM
  for (const [k, v] of tempPosterStore.entries()) {
    if (v.expiresAt <= now) tempPosterStore.delete(k);
  }
  while (tempPosterStore.size >= 20) {
    const oldestKey = tempPosterStore.keys().next().value;
    if (oldestKey) tempPosterStore.delete(oldestKey);
    else break;
  }
  const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
  const token = crypto.randomBytes(18).toString('hex');
  tempPosterStore.set(token, {
    buffer,
    mimeType,
    expiresAt: now + 15 * 60 * 1000,
  });
  // Also persist to tmpdir so multi-worker cPanel Passenger processes can serve it reliably
  try {
    fs.writeFileSync(path.join(TEMP_POSTER_DIR, `${token}.${ext}`), buffer);
  } catch {
    // ignore disk cache errors
  }
  return token;
};

exports.serveTempPoster = (req, res) => {
  const token = String(req.params.token || '').replace(/[^a-f0-9]/gi, '');
  const entry = tempPosterStore.get(token);
  if (entry && entry.expiresAt > Date.now()) {
    res.setHeader('Content-Type', entry.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res.send(entry.buffer);
  }
  if (entry) tempPosterStore.delete(token);

  // Fallback to disk cache (handles multi-worker cPanel Passenger requests)
  for (const [ext, mime] of [
    ['jpg', 'image/jpeg'],
    ['png', 'image/png'],
    ['webp', 'image/webp'],
  ]) {
    const filePath = path.join(TEMP_POSTER_DIR, `${token}.${ext}`);
    try {
      if (fs.existsSync(filePath)) {
        const stat = fs.statSync(filePath);
        if (Date.now() - stat.mtimeMs <= 15 * 60 * 1000) {
          res.setHeader('Content-Type', mime);
          res.setHeader('Cache-Control', 'public, max-age=300');
          return res.send(fs.readFileSync(filePath));
        }
        fs.unlinkSync(filePath);
      }
    } catch {
      // ignore
    }
  }
  return res.status(404).send('Poster expired');
};

// Safe CORS-enabled image proxy for client-side Auto Promo Poster <canvas> rendering
// (Allows Firebase Storage product images to draw cleanly onto HTML5 canvas without CORS taint)
const ALLOWED_PROXY_HOSTS = new Set([
  'firebasestorage.googleapis.com',
  'techla.lk',
  'www.techla.lk',
  'techlabackend.techla.lk',
]);

exports.proxyMarketingImage = async (req, res) => {
  try {
    const rawUrl = String(req.query.url || '').trim();
    if (!rawUrl) return res.status(400).send('Missing url');
    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return res.status(400).send('Invalid url');
    }
    if (parsed.protocol !== 'https:' || !ALLOWED_PROXY_HOSTS.has(parsed.hostname.toLowerCase())) {
      return res.status(403).send('Host not allowed');
    }

    const upstream = await fetch(parsed.toString(), {
      signal: AbortSignal.timeout(10000),
      headers: { Accept: 'image/*,*/*;q=0.8' },
    });
    if (!upstream.ok) return res.status(upstream.status).send('Upstream image error');

    const contentType = String(upstream.headers.get('content-type') || '').toLowerCase();
    if (!contentType.startsWith('image/')) {
      return res.status(415).send('Not an image');
    }

    const buf = Buffer.from(await upstream.arrayBuffer());
    res.setHeader('Content-Type', contentType);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.send(buf);
  } catch (err) {
    return res.status(502).send('Image proxy failed');
  }
};

const DEFAULT_CONFIG = {
  requireAdminApproval: true, // HARD-LOCKED: AI agents can NEVER bypass Admin approval
  defaultLanguage: 'english',
  geminiApiKey: '',
  facebookPageId: '',
  facebookPageAccessToken: '',
  instagramBusinessId: '',
  tiktokAccessToken: '',
  n8nWebhookUrl: '',
  agentIngestSecret: '',
};

const maskSecret = (val) => {
  const s = String(val || '').trim();
  if (!s) return '';
  if (s.length <= 8) return '••••••••';
  return `${s.slice(0, 4)}••••••••${s.slice(-4)}`;
};

const isMaskedValue = (val) => typeof val === 'string' && val.includes('••••');

const loadQueue = async () => {
  const record = await prisma.category.findUnique({ where: { slug: QUEUE_SLUG } });
  if (!record || !Array.isArray(record.columns)) return [];
  return record.columns;
};

const saveQueue = async (posts) => {
  await prisma.category.upsert({
    where: { slug: QUEUE_SLUG },
    update: {
      name: 'SYSTEM MARKETING QUEUE',
      icon: 'fa-bullhorn',
      order: 996,
      columns: posts,
    },
    create: {
      slug: QUEUE_SLUG,
      name: 'SYSTEM MARKETING QUEUE',
      icon: 'fa-bullhorn',
      order: 996,
      columns: posts,
    },
  });
};

const loadConfig = async () => {
  const record = await prisma.category.findUnique({ where: { slug: CONFIG_SLUG } });
  const stored = record && record.columns && typeof record.columns === 'object' && !Array.isArray(record.columns)
    ? record.columns
    : {};
  let config = {
    ...DEFAULT_CONFIG,
    ...stored,
    requireAdminApproval: true, // Always enforced
  };
  if (!config.agentIngestSecret) {
    config.agentIngestSecret = 'techla_agent_' + crypto.randomBytes(16).toString('hex');
    await saveConfig(config);
  }
  return config;
};

const saveConfig = async (config) => {
  const safeConfig = {
    ...DEFAULT_CONFIG,
    ...config,
    requireAdminApproval: true, // Always enforced
  };
  await prisma.category.upsert({
    where: { slug: CONFIG_SLUG },
    update: {
      name: 'SYSTEM MARKETING CONFIG',
      icon: 'fa-robot',
      order: 995,
      columns: safeConfig,
    },
    create: {
      slug: CONFIG_SLUG,
      name: 'SYSTEM MARKETING CONFIG',
      icon: 'fa-robot',
      order: 995,
      columns: safeConfig,
    },
  });
  return safeConfig;
};

const formatLkr = (val) => `LKR ${Number(val || 0).toLocaleString('en-US')}`;

const formatWhatsappDisplay = (num) => {
  const d = String(num || '94717427412').replace(/\D/g, '');
  const norm = d.startsWith('0') && d.length === 10 ? `94${d.slice(1)}` : d.startsWith('94') ? d : '94717427412';
  return norm.length === 11 ? `+${norm.slice(0, 2)} ${norm.slice(2, 4)} ${norm.slice(4, 7)} ${norm.slice(7)}` : `+${norm}`;
};

const getStoreMeta = async () => {
  try {
    const settings = await prisma.siteSetting.findFirst();
    const waDigits = String(settings?.whatsappNumber || '94717427412').replace(/\D/g, '');
    const waNorm = waDigits.startsWith('0') && waDigits.length === 10 ? `94${waDigits.slice(1)}` : waDigits || '94717427412';
    return {
      hotline: settings?.hotlinePhone || '+94 75 640 4100',
      whatsapp: waNorm,
      whatsappDisplay: formatWhatsappDisplay(waNorm),
      whatsappLink: `https://wa.me/${waNorm}`,
      address: settings?.showroomAddress || 'No. 13/6, Nugapitiya, Matale',
      email: settings?.storeEmail || 'support@techla.lk',
    };
  } catch {
    return {
      hotline: '+94 75 640 4100',
      whatsapp: '94717427412',
      whatsappDisplay: '+94 71 742 7412',
      whatsappLink: 'https://wa.me/94717427412',
      address: 'No. 13/6, Nugapitiya, Matale',
      email: 'support@techla.lk',
    };
  }
};

const resolvePublicImageUrl = (img) => {
  const raw = String(img || '').trim();
  if (!raw) return '';
  if (raw.startsWith('https://') || raw.startsWith('http://')) return raw;
  if (raw.startsWith('/')) return `https://techla.lk${raw}`;
  return ''; // Base64 data URLs cannot be fetched directly by Meta Graph API URL mode
};

/**
 * Smart Built-In TECHLA Sri Lankan Marketing Copy Generator (Instant fallback + Zero API key required)
 */
const buildSmartTemplateCampaign = (product, storeMeta, language = 'english', tone = 'sales') => {
  const title = product.title || 'TECHLA Tech Product';
  const brand = product.brand || 'TECHLA';
  const category = product.category || 'Electronics';
  const price = Number(product.price || 0);
  const originalPrice = Number(product.originalPrice || 0);
  const hasOffer = originalPrice > price && price > 0;
  const savings = hasOffer ? originalPrice - price : 0;
  const discountPct = hasOffer ? Math.round((savings / originalPrice) * 100) : 0;
  const kokoPerMonth = Math.round(price / 3);
  const condition = product.condition || 'TECHLA Tested & Verified Warranty';
  const variants = Array.isArray(product.specs?.variants) ? product.specs.variants : [];
  const variantLine = variants.length > 0
    ? variants.map((v) => `${v.label} (${formatLkr(v.price)})`).join(' | ')
    : '';
  const productUrl = `https://techla.lk/catalog`;

  const baseHashtags = [
    '#TechlaLK',
    '#TechlaSriLanka',
    '#SriLankaTech',
    '#Matale',
    '#OnlineShoppingSriLanka',
    category.toLowerCase().includes('desktop') || category.toLowerCase().includes('cpu')
      ? '#DesktopPCSriLanka #ComputerShopSL #PCBuildSL'
      : category.toLowerCase().includes('laptop')
      ? '#LaptopsSriLanka #StudentLaptopSL'
      : '#ElectronicsSriLanka #SmartDevicesSL',
    '#KokoPaySL #IslandwideDelivery',
  ].join(' ');

  if (language === 'sinhala') {
    const offerHeadline = hasOffer
      ? `🔥 විශේෂ වට්ටමක්! ${discountPct}% OFF — රු. ${savings.toLocaleString('en-US')} ක් ඉතිරි කරගන්න!`
      : `⚡ අලුත්ම තොග දැන් TECHLA.LK වෙතින්!`;

    const facebookCaption = [
      offerHeadline,
      ``,
      `💻 ${title}`,
      `✅ විශේෂ මිල: ${formatLkr(price)}${hasOffer ? ` (සාමාන්‍ය මිල: ${formatLkr(originalPrice)})` : ''}`,
      `💳 Koko Pay වාරික 3කින් පොළී රහිතව: ${formatLkr(kokoPerMonth)} x 3`,
      variantLine ? `📦 තෝරාගත හැකි පැකේජ: ${variantLine}` : null,
      `🛡️ වගකීම: ${condition}`,
      `🚚 දිවයින පුරා ආරක්ෂිත කුරියර් සේවාව | මාතලේ අවට Cash on Delivery!`,
      ``,
      `📲 දැන්ම ඇණවුම් කරන්න: ${productUrl}`,
      `📞 Hotline / WhatsApp: ${storeMeta.hotline}`,
      `📍 ලිපිනය: ${storeMeta.address}`,
      ``,
      baseHashtags,
    ].filter((l) => l !== null).join('\n');

    const instagramCaption = [
      `${hasOffer ? `🔥 ${discountPct}% OFF SPECIAL DEAL!` : '✨ FEATURED AT TECHLA.LK'} — ${title}`,
      ``,
      `💰 මිල: ${formatLkr(price)}${hasOffer ? ` (Save ${formatLkr(savings)})` : ''}`,
      `💜 Koko Pay (0% Interest): 3 x ${formatLkr(kokoPerMonth)}`,
      `🛡️ ${condition}`,
      `🚚 Island-wide Courier Delivery | Cash on Delivery Available`,
      ``,
      `👉 Order via link in bio (techla.lk) or WhatsApp ${storeMeta.hotline}`,
      ``,
      baseHashtags,
    ].join('\n');

    const tiktokCaption = `${hasOffer ? `🔥 ${discountPct}% OFF!` : '⚡'} ${title} — දැන් ${formatLkr(price)} කට TECHLA.LK වෙතින්! Koko 3x ${formatLkr(kokoPerMonth)} 💳🚚 ${baseHashtags}`;

    const tiktokScript = [
      { time: '0–3s (Hook)', visual: `Close-up zoom on ${title} + bold price pop-up "${formatLkr(price)}"`, audio: `"රු. ${price.toLocaleString('en-US')} ට මේ වගේ ${category} එකක් හොයනවද? මේක බලන්න!"` },
      { time: '3–10s (Specs & Value)', visual: 'Fast pan showing key specs, clean setup, ports & condition', audio: `"${title} — ${condition} එක්කමයි එන්නෙ.${variantLine ? ' ඔයාට කැමති package එකක් තෝරගන්නත් පුළුවන්!' : ''}"` },
      { time: '10–18s (Offer & Koko)', visual: 'Show original price crossed out + Koko 3x installment badge', audio: `"${hasOffer ? `සාමාන්‍ය මිල ${formatLkr(originalPrice)}, දැන් offer එක ${formatLkr(price)} විතරයි! ` : ''}Koko Pay එකෙන් පොළී නැතුව මාස 3න් ${formatLkr(kokoPerMonth)} ගානේ ගෙවන්නත් පුළුවන්!"` },
      { time: '18–25s (CTA)', visual: 'Show techla.lk website screen & WhatsApp number on screen', audio: `"ලංකාවේ කොහේ හිටියත් delivery කරනවා — දැන්ම bio එකේ techla.lk ලින්ක් එකෙන් order කරන්න!"` },
    ];

    return {
      facebookCaption,
      instagramCaption,
      tiktokCaption,
      tiktokScript,
      hashtags: baseHashtags,
      posterBadge: hasOffer ? `${discountPct}% OFF DEAL` : 'HOT IN STOCK',
      posterHeadline: title.slice(0, 65),
      posterSubheadline: `Koko 3x ${formatLkr(kokoPerMonth)} • Island-wide Delivery`,
    };
  }

  if (language === 'english') {
    const tonePrefix =
      tone === 'educational'
        ? `💡 Smart Buyer's Pick at TECHLA.LK:`
        : hasOffer
        ? `🔥 LIMITED-TIME OFFER — SAVE ${formatLkr(savings)} (${discountPct}% OFF)!`
        : `🚀 NOW IN STOCK AT TECHLA.LK!`;

    const facebookCaption = [
      tonePrefix,
      ``,
      `✨ ${title}`,
      `💰 Offer Price: ${formatLkr(price)}${hasOffer ? ` (Regular: ${formatLkr(originalPrice)})` : ''}`,
      `💳 Koko Pay 0% Installments: 3 x ${formatLkr(kokoPerMonth)}/mo`,
      variantLine ? `⚙️ Available Options: ${variantLine}` : null,
      `🛡️ Warranty: ${condition}`,
      `🚚 Fast Island-wide Courier Delivery (1–3 Working Days) | Cash on Delivery Available`,
      ``,
      `🛒 Order Online 24/7: ${productUrl}`,
      `📞 Direct Hotline / WhatsApp: ${storeMeta.hotline}`,
      `📍 ${storeMeta.address}`,
      ``,
      baseHashtags,
    ].filter((l) => l !== null).join('\n');

    const instagramCaption = [
      `${hasOffer ? `🔥 ${discountPct}% OFF` : '⚡ IN STOCK'} — ${title}`,
      ``,
      `💸 Only ${formatLkr(price)}${hasOffer ? ` (Was ${formatLkr(originalPrice)})` : ''}`,
      `💜 Koko Pay: 3 x ${formatLkr(kokoPerMonth)} (0% Interest)`,
      `🛡️ ${condition}`,
      `🚚 Island-wide Delivery Across Sri Lanka`,
      ``,
      `🔗 Shop now at techla.lk (link in bio) or DM / WhatsApp ${storeMeta.hotline}`,
      ``,
      baseHashtags,
    ].join('\n');

    const tiktokCaption = `${hasOffer ? `${discountPct}% OFF 🔥 ` : ''}${title} — Only ${formatLkr(price)} at TECHLA.LK! Koko 3x ${formatLkr(kokoPerMonth)} 💳 ${baseHashtags}`;

    const tiktokScript = [
      { time: '0–3s (Hook)', visual: `Dynamic zoom reveal of ${title} with "${formatLkr(price)}" text pop`, audio: `"Looking for the best value ${category} in Sri Lanka under ${formatLkr(price)}? Stop scrolling!"` },
      { time: '3–10s (Features)', visual: 'Quick 3-angle showcase of product & specs overlay', audio: `"Meet the ${title}. Fully tested by TECHLA with ${condition}.${variantLine ? ' Choose the exact package that fits your desk!' : ''}"` },
      { time: '10–18s (Payment & Delivery)', visual: 'Show Bank Transfer / LankaQR / Koko 3x & courier box animation', audio: `"Pay via Bank Transfer, LankaQR, or split it into 3 interest-free Koko payments of just ${formatLkr(kokoPerMonth)}!"` },
      { time: '18–25s (CTA)', visual: 'Show techla.lk mobile checkout & hotline overlay', audio: `"Island-wide delivery in 1 to 3 working days. Tap the link in bio to order from TECHLA.LK today!"` },
    ];

    return {
      facebookCaption,
      instagramCaption,
      tiktokCaption,
      tiktokScript,
      hashtags: baseHashtags,
      posterBadge: hasOffer ? `SAVE ${discountPct}%` : 'VERIFIED STOCK',
      posterHeadline: title.slice(0, 65),
      posterSubheadline: `Koko 3x ${formatLkr(kokoPerMonth)} • ${condition.slice(0, 34)}`,
    };
  }

  // Bilingual: English + සිංහල (Modern Sri Lankan Retail Style)
  if (language === 'english_sinhala') {
    const hookLine =
      tone === 'educational'
        ? `💡 Smart Buyer's Pick at TECHLA.LK | ඔබට ගැළපෙනම ${category} තේරීම!`
        : hasOffer
        ? `🔥 LIMITED-TIME OFFER — ${discountPct}% OFF! | රු. ${savings.toLocaleString('en-US')} ක් ඉතිරි කරගන්න!`
        : `⚡ NOW IN STOCK AT TECHLA.LK! | අලුත්ම තොග දැන් ලබාගත හැක!`;

    const facebookCaption = [
      hookLine,
      ``,
      `💻 ${title}`,
      `✅ Offer Price / විශේෂ මිල: ${formatLkr(price)}${hasOffer ? ` (Regular: ${formatLkr(originalPrice)})` : ''}`,
      `💜 Koko Pay (0% Interest / පොළී රහිත වාරික 3): 3 x ${formatLkr(kokoPerMonth)}/mo`,
      variantLine ? `📦 Available Options / පැකේජ: ${variantLine}` : null,
      `🛡️ Warranty / වගකීම: ${condition}`,
      `🚚 Island-wide Courier Delivery (1–3 Days) | දිවයින පුරා බෙදාහැරීම & මාතලේ අවට Cash on Delivery!`,
      ``,
      `🛒 Order Online 24/7: ${productUrl}`,
      `📞 Hotline / WhatsApp: ${storeMeta.hotline}`,
      `📍 ${storeMeta.address}`,
      ``,
      baseHashtags,
    ].filter((l) => l !== null).join('\n');

    const instagramCaption = [
      `${hasOffer ? `🔥 ${discountPct}% OFF DEAL!` : '⚡ IN STOCK AT TECHLA.LK'} — ${title}`,
      ``,
      `💰 Only ${formatLkr(price)}${hasOffer ? ` (Save ${formatLkr(savings)})` : ''} | විශේෂ මිල`,
      `💜 Koko Pay 0% Interest: 3 x ${formatLkr(kokoPerMonth)}`,
      `🛡️ ${condition}`,
      `🚚 Island-wide Delivery | දිවයින පුරා ආරක්ෂිත කුරියර් සේවාව`,
      ``,
      `👉 Shop now at techla.lk (link in bio) or WhatsApp ${storeMeta.hotline}`,
      ``,
      baseHashtags,
    ].join('\n');

    const tiktokCaption = `${hasOffer ? `🔥 ${discountPct}% OFF! ` : '⚡ '}${title} — Only ${formatLkr(price)} | දැන් TECHLA.LK වෙතින්! Koko 3x ${formatLkr(kokoPerMonth)} 💳🚚 ${baseHashtags}`;

    const tiktokScript = [
      { time: '0–3s (Hook)', visual: `Fast zoom on ${title} + bold price pop-up "${formatLkr(price)}"`, audio: `"Best value ${category} in Sri Lanka for just ${formatLkr(price)}! රු. ${price.toLocaleString('en-US')} ට මේ offer එක මගහරින්න එපා!"` },
      { time: '3–10s (Showcase)', visual: 'Clean close-up shots + specs bullet overlay on screen', audio: `"${title} — ${condition} සමඟ TECHLA.LK වෙතින්.${variantLine ? ' Choose the exact package that fits your setup!' : ''}"` },
      { time: '10–18s (Offer & Koko)', visual: 'Show original price crossed out + Koko Pay 3x badge', audio: `"${hasOffer ? `Was ${formatLkr(originalPrice)}, now only ${formatLkr(price)}! ` : ''}Koko Pay එකෙන් 0% interest මාස 3න් ${formatLkr(kokoPerMonth)} ගානේ ගෙවන්නත් පුළුවන්!"` },
      { time: '18–25s (Call to Action)', visual: 'Show techla.lk checkout page + WhatsApp hotline overlay', audio: `"Island-wide courier delivery & Cash on Delivery available! Tap techla.lk in bio or WhatsApp ${storeMeta.hotline} today!"` },
    ];

    return {
      facebookCaption,
      instagramCaption,
      tiktokCaption,
      tiktokScript,
      hashtags: baseHashtags,
      posterBadge: hasOffer ? `${discountPct}% OFF OFFER` : 'BEST SELLER',
      posterHeadline: title.slice(0, 65),
      posterSubheadline: `Koko 3x ${formatLkr(kokoPerMonth)} • Island-wide Delivery`,
    };
  }

  // Default fallback: English
  const fallbackPrefix =
    tone === 'educational'
      ? `💡 Smart Buyer's Pick at TECHLA.LK:`
      : hasOffer
      ? `🔥 LIMITED-TIME OFFER — SAVE ${formatLkr(savings)} (${discountPct}% OFF)!`
      : `🚀 NOW IN STOCK AT TECHLA.LK!`;

  return {
    facebookCaption: [
      fallbackPrefix,
      ``,
      `✨ ${title}`,
      `💰 Offer Price: ${formatLkr(price)}${hasOffer ? ` (Regular: ${formatLkr(originalPrice)})` : ''}`,
      `💳 Koko Pay 0% Installments: 3 x ${formatLkr(kokoPerMonth)}/mo`,
      variantLine ? `⚙️ Available Options: ${variantLine}` : null,
      `🛡️ Warranty: ${condition}`,
      `🚚 Fast Island-wide Courier Delivery (1–3 Working Days) | Cash on Delivery Available`,
      ``,
      `🛒 Order Online 24/7: ${productUrl}`,
      `📞 Direct Hotline / WhatsApp: ${storeMeta.hotline}`,
      `📍 ${storeMeta.address}`,
      ``,
      baseHashtags,
    ].filter((l) => l !== null).join('\n'),
    instagramCaption: [
      `${hasOffer ? `🔥 ${discountPct}% OFF` : '⚡ IN STOCK'} — ${title}`,
      ``,
      `💸 Only ${formatLkr(price)}${hasOffer ? ` (Was ${formatLkr(originalPrice)})` : ''}`,
      `💜 Koko Pay: 3 x ${formatLkr(kokoPerMonth)} (0% Interest)`,
      `🛡️ ${condition}`,
      `🚚 Island-wide Delivery Across Sri Lanka`,
      ``,
      `🔗 Shop now at techla.lk (link in bio) or DM / WhatsApp ${storeMeta.hotline}`,
      ``,
      baseHashtags,
    ].join('\n'),
    tiktokCaption: `${hasOffer ? `${discountPct}% OFF 🔥 ` : ''}${title} — Only ${formatLkr(price)} at TECHLA.LK! Koko 3x ${formatLkr(kokoPerMonth)} 💳 ${baseHashtags}`,
    tiktokScript: [
      { time: '0–3s (Hook)', visual: `Dynamic zoom reveal of ${title} with "${formatLkr(price)}" text pop`, audio: `"Looking for the best value ${category} in Sri Lanka under ${formatLkr(price)}? Stop scrolling!"` },
      { time: '3–10s (Features)', visual: 'Quick 3-angle showcase of product & specs overlay', audio: `"Meet the ${title}. Fully tested by TECHLA with ${condition}."` },
      { time: '10–18s (Payment & Delivery)', visual: 'Show Bank Transfer / LankaQR / Koko 3x & courier box animation', audio: `"Pay via Bank Transfer, LankaQR, or split it into 3 interest-free Koko payments of just ${formatLkr(kokoPerMonth)}!"` },
      { time: '18–25s (CTA)', visual: 'Show techla.lk mobile checkout & hotline overlay', audio: `"Island-wide delivery in 1 to 3 working days. Tap the link in bio to order from TECHLA.LK today!"` },
    ],
    hashtags: baseHashtags,
    posterBadge: hasOffer ? `SAVE ${discountPct}%` : 'VERIFIED STOCK',
    posterHeadline: title.slice(0, 65),
    posterSubheadline: `Koko 3x ${formatLkr(kokoPerMonth)} • ${condition.slice(0, 34)}`,
  };
};

/**
 * Optional Live Gemini AI Copywriter (when Admin saves a free/paid Gemini API Key)
 */
const generateWithGeminiIfConfigured = async (config, product, storeMeta, language, tone) => {
  const apiKey = String(config.geminiApiKey || process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;

  const langInstruction =
    language === 'sinhala'
      ? 'Write natural, engaging Sri Lankan Sinhala (සිංහල Unicode script) with English tech specs.'
      : language === 'english_sinhala'
      ? 'Write clean, high-converting bilingual copy combining crisp English with natural Sri Lankan Sinhala (සිංහල Unicode script — NOT Singlish/romanized Sinhala). Keep product specs, pricing and headers clear in English and highlight key offers, Koko installments, delivery & CTA naturally in both English and Sinhala.'
      : 'Write crisp, professional, high-converting Sri Lankan English e-commerce copy (pure English, no Singlish).';

  const prompt = `You are TECHLA (PVT) LTD's Senior Digital Marketing AI Agent in Sri Lanka (techla.lk, island-wide courier delivery, Koko Pay 3x 0% installments, Bank Transfer, LankaQR, Cash on Delivery Available).
Create a complete social media campaign for this product:
- Title: ${product.title}
- Brand: ${product.brand || 'TECHLA'}
- Category: ${product.category}
- Offer Price: LKR ${Number(product.price || 0).toLocaleString('en-US')}
- Regular Price: ${product.originalPrice ? 'LKR ' + Number(product.originalPrice).toLocaleString('en-US') : 'N/A'}
- Warranty/Condition: ${product.condition || 'Official Warranty'}
- Description: ${String(product.description || '').slice(0, 400)}
- 24/7 Instant WhatsApp Order Number (ALWAYS feature this prominently as the primary 24/7 order CTA!): ${storeMeta.whatsappDisplay} (${storeMeta.whatsappLink})
- Store Hotline: ${storeMeta.hotline}
- Address: ${storeMeta.address}
- Campaign Tone: ${tone}
- Language Rule: ${langInstruction}

Return ONLY valid JSON with these exact keys (no markdown fences):
{
  "facebookCaption": "Full engaging Facebook post with emojis, price, delivery info, prominent 24/7 Instant WhatsApp Order CTA (${storeMeta.whatsappDisplay} / ${storeMeta.whatsappLink}), website techla.lk, hotline & hashtags",
  "instagramCaption": "Punchy Instagram caption with spacing, 24/7 WhatsApp order number (${storeMeta.whatsappDisplay}), CTA to link in bio techla.lk & hashtags",
  "tiktokCaption": "Short punchy TikTok caption under 220 chars with hashtags",
  "tiktokScript": [
    {"time": "0-3s (Hook)", "visual": "...", "audio": "..."},
    {"time": "3-10s (Showcase)", "visual": "...", "audio": "..."},
    {"time": "10-18s (Offer & Payment)", "visual": "...", "audio": "..."},
    {"time": "18-25s (CTA)", "visual": "...", "audio": "..."}
  ],
  "hashtags": "#TechlaLK ...",
  "posterBadge": "Short 2-3 word badge like 12% OFF DEAL",
  "posterHeadline": "Short punchy product headline max 60 chars",
  "posterSubheadline": "Short subline max 50 chars e.g. Koko 3x LKR ... • Island-wide Delivery"
}`;

  const modelsToTry = ['gemini-3.5-flash-lite', 'gemini-flash-latest'];
  for (const modelName of modelsToTry) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.75,
              responseMimeType: 'application/json',
            },
          }),
        }
      );
      clearTimeout(timeoutId);

      if (!resp.ok) {
        console.warn(`Gemini marketing API (${modelName}) non-OK:`, resp.status);
        continue;
      }

      const json = await resp.json();
      const parts = json?.candidates?.[0]?.content?.parts || [];
      const rawText = parts.map((p) => p.text || '').join('').trim();
      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
      const parsed = JSON.parse(cleaned);
      if (parsed && parsed.facebookCaption && parsed.instagramCaption) {
        return { ...parsed, _modelUsed: modelName };
      }
    } catch (err) {
      console.warn(`Gemini marketing (${modelName}) fallback:`, err.message);
    }
  }
  return null;
};

const maskWebhookUrl = (val) => {
  const s = String(val || '').trim();
  if (!s) return '';
  try {
    const u = new URL(s);
    const tail = s.length > 6 ? s.slice(-4) : '';
    return `${u.origin}/••••••••${tail}`;
  } catch {
    return maskSecret(s);
  }
};

/**
 * Admin: Get Marketing Config (ALL Secrets Masked — Full Values Require Owner 2FA)
 */
exports.getMarketingConfig = async (req, res) => {
  try {
    const config = await loadConfig();
    res.json({
      requireAdminApproval: true,
      defaultLanguage: config.defaultLanguage || 'english',
      hasGeminiKey: Boolean(config.geminiApiKey || process.env.GEMINI_API_KEY),
      geminiApiKeyMasked: maskSecret(config.geminiApiKey),
      facebookPageId: config.facebookPageId || '',
      hasFacebookToken: Boolean(config.facebookPageAccessToken),
      facebookTokenMasked: maskSecret(config.facebookPageAccessToken),
      instagramBusinessId: config.instagramBusinessId || '',
      hasTiktokToken: Boolean(config.tiktokAccessToken),
      tiktokTokenMasked: maskSecret(config.tiktokAccessToken),
      hasN8nWebhook: Boolean(config.n8nWebhookUrl),
      n8nWebhookUrl: maskWebhookUrl(config.n8nWebhookUrl),
      agentIngestSecret: maskSecret(config.agentIngestSecret),
    });
  } catch (err) {
    console.error('getMarketingConfig error:', err);
    res.status(500).json({ error: 'Failed to load marketing configuration' });
  }
};

/**
 * Admin: Save Marketing Config (Preserves existing secrets when masked value sent)
 */
exports.updateMarketingConfig = async (req, res) => {
  try {
    const existing = await loadConfig();
    const body = req.body || {};

    const keepOrUpdate = (incoming, current) => {
      if (incoming === undefined) return current;
      if (incoming === '') return '';
      if (isMaskedValue(incoming)) return current;
      return String(incoming).trim();
    };

    const nextConfig = {
      ...existing,
      requireAdminApproval: true, // Always locked ON
      defaultLanguage: ['english', 'english_sinhala', 'sinhala'].includes(body.defaultLanguage)
        ? body.defaultLanguage
        : existing.defaultLanguage,
      geminiApiKey: keepOrUpdate(body.geminiApiKey, existing.geminiApiKey),
      facebookPageId: body.facebookPageId !== undefined ? String(body.facebookPageId).trim() : existing.facebookPageId,
      facebookPageAccessToken: keepOrUpdate(body.facebookPageAccessToken, existing.facebookPageAccessToken),
      instagramBusinessId:
        body.instagramBusinessId !== undefined ? String(body.instagramBusinessId).trim() : existing.instagramBusinessId,
      tiktokAccessToken: keepOrUpdate(body.tiktokAccessToken, existing.tiktokAccessToken),
      n8nWebhookUrl: keepOrUpdate(body.n8nWebhookUrl, existing.n8nWebhookUrl),
      agentIngestSecret: body.regenerateAgentSecret
        ? 'techla_agent_' + crypto.randomBytes(16).toString('hex')
        : existing.agentIngestSecret,
    };

    const saved = await saveConfig(nextConfig);
    res.json({
      message: 'Marketing API settings saved! Admin approval protection remains strictly enabled.',
      config: {
        requireAdminApproval: true,
        defaultLanguage: saved.defaultLanguage,
        hasGeminiKey: Boolean(saved.geminiApiKey || process.env.GEMINI_API_KEY),
        geminiApiKeyMasked: maskSecret(saved.geminiApiKey),
        facebookPageId: saved.facebookPageId,
        hasFacebookToken: Boolean(saved.facebookPageAccessToken),
        facebookTokenMasked: maskSecret(saved.facebookPageAccessToken),
        instagramBusinessId: saved.instagramBusinessId,
        hasTiktokToken: Boolean(saved.tiktokAccessToken),
        tiktokTokenMasked: maskSecret(saved.tiktokAccessToken),
        hasN8nWebhook: Boolean(saved.n8nWebhookUrl),
        n8nWebhookUrl: maskWebhookUrl(saved.n8nWebhookUrl),
        agentIngestSecret: maskSecret(saved.agentIngestSecret),
      },
    });
  } catch (err) {
    console.error('updateMarketingConfig error:', err);
    res.status(500).json({ error: 'Failed to save marketing configuration' });
  }
};

/**
 * High-Security 2FA Step 1: Request 6-digit OTP to reveal full unmasked Marketing API credentials.
 * STRICTLY delivers ONLY to MARKETING_SECRETS_OWNER_EMAIL (sithumgimhan746@gmail.com).
 */
exports.requestMarketingSecretsReveal = async (req, res) => {
  try {
    if (!nodemailer) {
      return res.status(503).json({ error: 'Email service (nodemailer) is not available on the server.' });
    }

    const now = Date.now();
    if (now - lastRevealOtpSentAt < 15 * 1000) {
      const waitSec = Math.ceil((15 * 1000 - (now - lastRevealOtpSentAt)) / 1000);
      return res.status(429).json({
        error: `Please wait ${waitSec}s before requesting another verification code.`,
      });
    }

    // Load SMTP settings from Admin 2FA config
    const twoFaRec = await prisma.category.findUnique({ where: { slug: TWO_FA_CONFIG_SLUG } });
    const twoFaCfg =
      twoFaRec && twoFaRec.columns && typeof twoFaRec.columns === 'object' && !Array.isArray(twoFaRec.columns)
        ? twoFaRec.columns
        : {};

    if (!twoFaCfg.smtpHost || !twoFaCfg.smtpUser || !twoFaCfg.smtpPass) {
      return res.status(400).json({
        error: 'SMTP email is not configured yet. Please configure Gmail SMTP in 2FA Security first.',
      });
    }

    // Clean expired challenges
    for (const [k, v] of marketingRevealChallenges.entries()) {
      if (v.expiresAt <= now) marketingRevealChallenges.delete(k);
    }

    const otpCode = String(crypto.randomInt(100000, 1000000));
    const codeHash = crypto.createHash('sha256').update(otpCode).digest('hex');
    const challengeId = crypto.randomBytes(16).toString('hex');
    const expiryMinutes = 5;

    const transporter = nodemailer.createTransport({
      host: twoFaCfg.smtpHost,
      port: Number(twoFaCfg.smtpPort) || 465,
      secure: Boolean(twoFaCfg.smtpSecure ?? Number(twoFaCfg.smtpPort) === 465),
      auth: {
        user: twoFaCfg.smtpUser,
        pass: twoFaCfg.smtpPass,
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
    });

    const fromName = twoFaCfg.smtpFromName || 'TECHLA Admin Security';
    const timeStr = new Date().toLocaleString('en-LK', { timeZone: 'Asia/Colombo' });

    const html = `
      <div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;background:#0b1220;color:#f8fafc;border-radius:16px;overflow:hidden;border:1px solid #1e293b;">
        <div style="background:linear-gradient(135deg,#0f172a,#1e3a8a);padding:22px 24px;border-bottom:1px solid #1e293b;">
          <div style="font-size:11px;letter-spacing:2px;font-weight:800;color:#93c5fd;text-transform:uppercase;">HIGH-SECURITY VAULT ACCESS</div>
          <div style="font-size:20px;font-weight:900;color:#ffffff;margin-top:4px;">TECHLA&#8203;.LK Marketing API Reveal</div>
        </div>
        <div style="padding:24px;">
          <p style="font-size:14px;color:#cbd5e1;margin:0 0 14px;line-height:1.5;">
            Someone requested to view the full unmasked <strong>AI Marketing API Credentials</strong> (Gemini API Key, Meta Access Token &amp; Webhook URL) in the Admin Dashboard.
          </p>
          <div style="background:#020617;border:1px solid #334155;border-radius:12px;padding:18px;text-align:center;margin:18px 0;">
            <div style="font-size:11px;color:#94a3b8;text-transform:uppercase;letter-spacing:1.5px;margin-bottom:6px;">One-Time Verification Code</div>
            <div style="font-size:34px;font-weight:900;letter-spacing:8px;color:#38bdf8;font-family:monospace;">${otpCode}</div>
            <div style="font-size:11px;color:#94a3b8;margin-top:8px;">Expires in ${expiryMinutes} minutes • Single use only</div>
          </div>
          <p style="font-size:12px;color:#94a3b8;margin:12px 0 4px;"><strong>Requested By:</strong> TECHLA&#8203;.LK</p>
          <p style="font-size:12px;color:#94a3b8;margin:4px 0 14px;"><strong>Time (SLT):</strong> ${timeStr}</p>
          <p style="font-size:12px;color:#fca5a5;margin:0;line-height:1.5;">
            If you did not request this, ignore this email — your full API keys remain completely hidden and locked.
          </p>
        </div>
      </div>
    `;

    await transporter.sendMail({
      from: `"${fromName}" <${twoFaCfg.smtpUser}>`,
      to: MARKETING_SECRETS_OWNER_EMAIL,
      subject: `🔐 TECHLA.LK High-Security Code: ${otpCode} (View Marketing API Keys)`,
      text: `Your TECHLA.LK high-security verification code to reveal full Marketing API credentials is: ${otpCode}\nExpires in ${expiryMinutes} minutes. Single use only.\nRequested at: ${timeStr} SLT.`,
      html,
    });

    lastRevealOtpSentAt = now;
    marketingRevealChallenges.set(challengeId, {
      codeHash,
      expiresAt: now + expiryMinutes * 60 * 1000,
      attempts: 0,
      maxAttempts: 5,
      userId: req.user?.userId || req.user?.id || 'admin',
    });

    res.json({
      challengeId,
      maskedEmail: 'si***@gmail.com',
      expiresInSeconds: expiryMinutes * 60,
      message: '6-digit high-security code sent exclusively to si***@gmail.com.',
    });
  } catch (err) {
    console.error('requestMarketingSecretsReveal error:', err);
    res.status(500).json({ error: 'Failed to send verification code email. Please check SMTP settings.' });
  }
};

/**
 * High-Security 2FA Step 2: Verify 6-digit OTP and return full unmasked Marketing API credentials once.
 */
exports.verifyMarketingSecretsReveal = async (req, res) => {
  try {
    const { challengeId, code } = req.body || {};
    const cleanId = String(challengeId || '').trim();
    const cleanCode = String(code || '').replace(/\D/g, '').trim();

    if (!cleanId || cleanCode.length !== 6) {
      return res.status(400).json({ error: 'Please enter the 6-digit verification code sent to your email.' });
    }

    const entry = marketingRevealChallenges.get(cleanId);
    if (!entry) {
      return res.status(400).json({ error: 'Verification session expired or invalid. Please request a new code.' });
    }

    if (Date.now() > entry.expiresAt) {
      marketingRevealChallenges.delete(cleanId);
      return res.status(400).json({ error: 'Verification code expired. Please request a new code.' });
    }

    if (entry.attempts >= entry.maxAttempts) {
      marketingRevealChallenges.delete(cleanId);
      return res.status(429).json({ error: 'Too many invalid attempts. Please request a fresh code.' });
    }

    const providedHash = crypto.createHash('sha256').update(cleanCode).digest('hex');
    const isMatch = crypto.timingSafeEqual(Buffer.from(providedHash), Buffer.from(entry.codeHash));

    if (!isMatch) {
      entry.attempts += 1;
      const remaining = Math.max(0, entry.maxAttempts - entry.attempts);
      if (remaining === 0) marketingRevealChallenges.delete(cleanId);
      return res.status(401).json({
        error: remaining > 0
          ? `Invalid 6-digit code. ${remaining} attempt(s) remaining.`
          : 'Too many invalid attempts. Please request a new code.',
      });
    }

    // Consume challenge immediately (one-time use)
    marketingRevealChallenges.delete(cleanId);

    const config = await loadConfig();
    res.json({
      message: 'Identity verified! Full Marketing API credentials unlocked temporarily.',
      revealed: {
        geminiApiKey: config.geminiApiKey || '',
        n8nWebhookUrl: config.n8nWebhookUrl || '',
        facebookPageId: config.facebookPageId || '',
        instagramBusinessId: config.instagramBusinessId || '',
        facebookPageAccessToken: config.facebookPageAccessToken || '',
        tiktokAccessToken: config.tiktokAccessToken || '',
        agentIngestSecret: config.agentIngestSecret || '',
      },
    });
  } catch (err) {
    console.error('verifyMarketingSecretsReveal error:', err);
    res.status(500).json({ error: 'Failed to verify security code.' });
  }
};

/**
 * Admin: List All Marketing Posts in Queue
 */
exports.getMarketingPosts = async (req, res) => {
  try {
    const posts = await loadQueue();
    const sorted = [...posts].sort(
      (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );
    res.json(sorted);
  } catch (err) {
    console.error('getMarketingPosts error:', err);
    res.status(500).json({ error: 'Failed to fetch marketing queue' });
  }
};

/**
 * Admin: AI Agent Campaign Generator (Single product OR Batch Auto-Draft)
 * STRICT RULE: Always creates posts in 'PENDING_APPROVAL' status — NEVER auto-publishes!
 */
exports.generateCampaignDrafts = async (req, res) => {
  try {
    const {
      productId,
      mode = 'single', // 'single' | 'batch'
      batchCount = 3,
      language = 'english',
      tone = 'sales',
      platforms = ['facebook', 'instagram', 'tiktok'],
    } = req.body || {};

    const config = await loadConfig();
    const storeMeta = await getStoreMeta();
    const queue = await loadQueue();

    let targetProducts = [];
    if (mode === 'batch') {
      const allProducts = await prisma.product.findMany({
        where: { inStock: true },
        orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }],
        take: 40,
      });
      // Prefer products not already pending/approved in queue
      const activeIds = new Set(
        queue.filter((p) => p.status === 'PENDING_APPROVAL' || p.status === 'APPROVED').map((p) => p.productId)
      );
      const fresh = allProducts.filter((p) => !activeIds.has(p.id));
      const pool = fresh.length >= batchCount ? fresh : allProducts;
      // Pick diverse items (mix categories when possible)
      const count = Math.min(Math.max(1, Number(batchCount) || 3), 5);
      targetProducts = pool.slice(0, count);
    } else {
      if (!productId) {
        return res.status(400).json({ error: 'Please select a product to generate a campaign.' });
      }
      const prod = await prisma.product.findUnique({ where: { id: productId } });
      if (!prod) {
        return res.status(404).json({ error: 'Selected product not found.' });
      }
      targetProducts = [prod];
    }

    if (targetProducts.length === 0) {
      return res.status(400).json({ error: 'No in-stock products available to draft campaigns.' });
    }

    const safePlatforms = Array.isArray(platforms) && platforms.length > 0
      ? platforms.filter((p) => ['facebook', 'instagram', 'tiktok'].includes(p))
      : ['facebook', 'instagram', 'tiktok'];

    const createdPosts = [];
    for (const prod of targetProducts) {
      const aiCopy =
        (await generateWithGeminiIfConfigured(config, prod, storeMeta, language, tone)) ||
        buildSmartTemplateCampaign(prod, storeMeta, language, tone);

      const now = new Date().toISOString();
      const postObj = {
        id: 'mkt_' + crypto.randomBytes(6).toString('hex'),
        productId: prod.id,
        productTitle: prod.title,
        productBrand: prod.brand || 'TECHLA',
        productCategory: prod.category || 'Electronics',
        productImage: prod.image || (Array.isArray(prod.images) ? prod.images[0] : '') || '',
        productPrice: Number(prod.price || 0),
        productOriginalPrice: prod.originalPrice ? Number(prod.originalPrice) : null,
        productCondition: prod.condition || 'TECHLA Verified Warranty',
        language,
        tone,
        platforms: safePlatforms,
        facebookCaption: aiCopy.facebookCaption || '',
        instagramCaption: aiCopy.instagramCaption || '',
        tiktokCaption: aiCopy.tiktokCaption || '',
        tiktokScript: Array.isArray(aiCopy.tiktokScript) ? aiCopy.tiktokScript : [],
        hashtags: aiCopy.hashtags || '#TechlaLK',
        posterBadge: aiCopy.posterBadge || 'TECHLA DEAL',
        posterHeadline: aiCopy.posterHeadline || prod.title.slice(0, 60),
        posterSubheadline: aiCopy.posterSubheadline || `Hotline: ${storeMeta.hotline}`,
        hotline: storeMeta.hotline,
        status: 'PENDING_APPROVAL', // ALWAYS requires Admin approval
        generatedEngine: aiCopy._modelUsed
          ? `Gemini AI (${aiCopy._modelUsed})`
          : 'TECHLA Smart AI Engine',
        createdBy: 'AI_AGENT',
        approvedBy: null,
        approvedAt: null,
        publishedAt: null,
        publishResults: null,
        createdAt: now,
        updatedAt: now,
      };
      createdPosts.push(postObj);
    }

    const nextQueue = [...createdPosts, ...queue].slice(0, 100);
    await saveQueue(nextQueue);

    res.status(201).json({
      message: `${createdPosts.length} AI campaign draft${createdPosts.length > 1 ? 's' : ''} created and placed in Pending Approval Queue.`,
      posts: createdPosts,
    });
  } catch (err) {
    console.error('generateCampaignDrafts error:', err);
    res.status(500).json({ error: 'Failed to generate AI campaign drafts' });
  }
};

/**
 * External AI Agent (n8n / Zapier / Make) Ingest Endpoint
 * Protected by x-agent-secret header.
 * HARD RULE: External agents can ONLY submit drafts into PENDING_APPROVAL — NEVER approve or publish!
 */
exports.ingestExternalAgentDraft = async (req, res) => {
  try {
    const config = await loadConfig();
    const providedSecret = String(req.headers['x-agent-secret'] || req.body?.agentSecret || '').trim();
    if (!providedSecret || providedSecret !== config.agentIngestSecret) {
      return res.status(401).json({ error: 'Invalid or missing x-agent-secret header' });
    }

    const body = req.body || {};
    if (!body.facebookCaption && !body.instagramCaption && !body.tiktokCaption) {
      return res.status(400).json({ error: 'At least one platform caption is required' });
    }

    const storeMeta = await getStoreMeta();
    const now = new Date().toISOString();
    const draft = {
      id: 'mkt_' + crypto.randomBytes(6).toString('hex'),
      productId: body.productId || null,
      productTitle: String(body.productTitle || 'External AI Agent Draft').slice(0, 140),
      productBrand: String(body.productBrand || 'TECHLA').slice(0, 60),
      productCategory: String(body.productCategory || 'Marketing').slice(0, 60),
      productImage: String(body.productImage || '').slice(0, 500),
      productPrice: Number(body.productPrice || 0),
      productOriginalPrice: body.productOriginalPrice ? Number(body.productOriginalPrice) : null,
      productCondition: String(body.productCondition || 'TECHLA Verified').slice(0, 80),
      language: body.language || 'english',
      tone: body.tone || 'sales',
      platforms: Array.isArray(body.platforms) ? body.platforms : ['facebook', 'instagram', 'tiktok'],
      facebookCaption: String(body.facebookCaption || ''),
      instagramCaption: String(body.instagramCaption || ''),
      tiktokCaption: String(body.tiktokCaption || ''),
      tiktokScript: Array.isArray(body.tiktokScript) ? body.tiktokScript : [],
      hashtags: String(body.hashtags || '#TechlaLK'),
      posterBadge: String(body.posterBadge || 'AI DRAFT'),
      posterHeadline: String(body.posterHeadline || body.productTitle || 'TECHLA OFFER').slice(0, 65),
      posterSubheadline: String(body.posterSubheadline || `Hotline: ${storeMeta.hotline}`).slice(0, 80),
      hotline: storeMeta.hotline,
      status: 'PENDING_APPROVAL', // FORCED: External agents can NEVER self-approve
      generatedEngine: 'External n8n / AI Agent',
      createdBy: 'N8N_AGENT',
      approvedBy: null,
      approvedAt: null,
      publishedAt: null,
      publishResults: null,
      createdAt: now,
      updatedAt: now,
    };

    const queue = await loadQueue();
    await saveQueue([draft, ...queue].slice(0, 100));

    res.status(201).json({
      message: 'Draft queued for Admin approval. It will NOT be published until approved by Admin.',
      id: draft.id,
      status: draft.status,
    });
  } catch (err) {
    console.error('ingestExternalAgentDraft error:', err);
    res.status(500).json({ error: 'Failed to queue external AI draft' });
  }
};

/**
 * Admin: Edit Draft Content Before Approving / Publishing
 */
exports.updateMarketingPost = async (req, res) => {
  try {
    const { id } = req.params;
    const body = req.body || {};
    const queue = await loadQueue();
    const idx = queue.findIndex((p) => p.id === id);
    if (idx === -1) return res.status(404).json({ error: 'Marketing draft not found' });

    const current = queue[idx];
    const updated = {
      ...current,
      facebookCaption: body.facebookCaption !== undefined ? String(body.facebookCaption) : current.facebookCaption,
      instagramCaption: body.instagramCaption !== undefined ? String(body.instagramCaption) : current.instagramCaption,
      tiktokCaption: body.tiktokCaption !== undefined ? String(body.tiktokCaption) : current.tiktokCaption,
      tiktokScript: Array.isArray(body.tiktokScript) ? body.tiktokScript : current.tiktokScript,
      hashtags: body.hashtags !== undefined ? String(body.hashtags) : current.hashtags,
      posterBadge: body.posterBadge !== undefined ? String(body.posterBadge) : current.posterBadge,
      posterHeadline: body.posterHeadline !== undefined ? String(body.posterHeadline) : current.posterHeadline,
      posterSubheadline: body.posterSubheadline !== undefined ? String(body.posterSubheadline) : current.posterSubheadline,
      platforms: Array.isArray(body.platforms) ? body.platforms : current.platforms,
      updatedAt: new Date().toISOString(),
    };

    queue[idx] = updated;
    await saveQueue(queue);
    res.json(updated);
  } catch (err) {
    console.error('updateMarketingPost error:', err);
    res.status(500).json({ error: 'Failed to update marketing draft' });
  }
};

/**
 * Admin: Explicitly Approve, Reject, or Reset a Draft
 */
exports.updateApprovalStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { action, note } = req.body || {};
    const queue = await loadQueue();
    const idx = queue.findIndex((p) => p.id === id);
    if (idx === -1) return res.status(404).json({ error: 'Marketing draft not found' });

    const now = new Date().toISOString();
    const adminIdentity = req.user?.email || req.user?.name || 'Admin';
    const current = queue[idx];

    if (action === 'approve') {
      queue[idx] = {
        ...current,
        status: 'APPROVED',
        approvedBy: adminIdentity,
        approvedAt: now,
        rejectionNote: null,
        updatedAt: now,
      };
    } else if (action === 'reject') {
      queue[idx] = {
        ...current,
        status: 'REJECTED',
        approvedBy: null,
        approvedAt: null,
        rejectionNote: note ? String(note).slice(0, 200) : 'Rejected by Admin',
        updatedAt: now,
      };
    } else if (action === 'mark_published') {
      if (current.status !== 'APPROVED') {
        return res.status(403).json({
          error: 'Admin approval is required before marking a post as published.',
        });
      }
      queue[idx] = {
        ...current,
        status: 'PUBLISHED',
        publishedAt: now,
        publishResults: {
          ...(current.publishResults || {}),
          manual: { ok: true, message: `Marked as published manually by ${adminIdentity}` },
        },
        updatedAt: now,
      };
    } else if (action === 'reset') {
      queue[idx] = {
        ...current,
        status: 'PENDING_APPROVAL',
        approvedBy: null,
        approvedAt: null,
        updatedAt: now,
      };
    } else {
      return res.status(400).json({ error: 'Invalid action. Use approve, reject, reset, or mark_published.' });
    }

    await saveQueue(queue);
    res.json(queue[idx]);
  } catch (err) {
    console.error('updateApprovalStatus error:', err);
    res.status(500).json({ error: 'Failed to update approval status' });
  }
};

/**
 * Scheduled Daily AI Agent Auto-Draft Endpoint (GitHub Actions Cron / n8n)
 * Protected by x-agent-secret header.
 * HARD RULE: Picks fresh in-stock store product(s), drafts via Gemini AI, and ALWAYS saves as PENDING_APPROVAL.
 * NEVER approves and NEVER publishes!
 */
exports.triggerDailyAutoDraft = async (req, res) => {
  try {
    const config = await loadConfig();
    const providedSecret = String(req.headers['x-agent-secret'] || req.body?.agentSecret || '').trim();
    if (!providedSecret || providedSecret !== config.agentIngestSecret) {
      return res.status(401).json({ error: 'Invalid or missing x-agent-secret header' });
    }

    const body = req.body || {};
    const count = Math.min(Math.max(1, Number(body.count) || 1), 3);
    const language = ['english', 'english_sinhala', 'sinhala'].includes(body.language)
      ? body.language
      : ['english', 'english_sinhala', 'sinhala'].includes(config.defaultLanguage)
      ? config.defaultLanguage
      : 'english';
    const tone = ['sales', 'promo', 'educational'].includes(body.tone) ? body.tone : 'sales';

    const storeMeta = await getStoreMeta();
    const queue = await loadQueue();

    // Prevent queue bloat: if there are already 10+ unreviewed pending drafts, skip gently
    const pendingCount = queue.filter((p) => p.status === 'PENDING_APPROVAL').length;
    if (pendingCount >= 12 && !body.force) {
      return res.json({
        skipped: true,
        message: `Skipped auto-draft: ${pendingCount} drafts already waiting for Admin approval.`,
      });
    }

    const allProducts = await prisma.product.findMany({
      where: { inStock: true },
      orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }],
      take: 60,
    });
    if (allProducts.length === 0) {
      return res.status(400).json({ error: 'No in-stock products available' });
    }

    // Rotate cleanly: avoid products drafted in the last 15 queue entries first
    const recentIds = new Set(queue.slice(0, 15).map((p) => p.productId).filter(Boolean));
    const freshPool = allProducts.filter((p) => !recentIds.has(p.id));
    const pool = freshPool.length >= count ? freshPool : allProducts;

    // Pick randomized fresh items from pool
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const chosen = shuffled.slice(0, count);

    const created = [];
    for (const prod of chosen) {
      const aiCopy =
        (await generateWithGeminiIfConfigured(config, prod, storeMeta, language, tone)) ||
        buildSmartTemplateCampaign(prod, storeMeta, language, tone);

      const now = new Date().toISOString();
      created.push({
        id: 'mkt_' + crypto.randomBytes(6).toString('hex'),
        productId: prod.id,
        productTitle: prod.title,
        productBrand: prod.brand || 'TECHLA',
        productCategory: prod.category || 'Electronics',
        productImage: prod.image || (Array.isArray(prod.images) ? prod.images[0] : '') || '',
        productPrice: Number(prod.price || 0),
        productOriginalPrice: prod.originalPrice ? Number(prod.originalPrice) : null,
        productCondition: prod.condition || 'TECHLA Verified Warranty',
        language,
        tone,
        platforms: ['facebook', 'instagram', 'tiktok'],
        facebookCaption: aiCopy.facebookCaption || '',
        instagramCaption: aiCopy.instagramCaption || '',
        tiktokCaption: aiCopy.tiktokCaption || '',
        tiktokScript: Array.isArray(aiCopy.tiktokScript) ? aiCopy.tiktokScript : [],
        hashtags: aiCopy.hashtags || '#TechlaLK',
        posterBadge: aiCopy.posterBadge || 'DAILY DEAL',
        posterHeadline: aiCopy.posterHeadline || prod.title.slice(0, 60),
        posterSubheadline: aiCopy.posterSubheadline || `Hotline: ${storeMeta.hotline}`,
        hotline: storeMeta.hotline,
        status: 'PENDING_APPROVAL', // FORCED: NEVER auto-publishes!
        generatedEngine: aiCopy._modelUsed
          ? `Daily AI Agent (${aiCopy._modelUsed})`
          : 'Daily TECHLA AI Agent',
        createdBy: 'DAILY_AI_AGENT',
        approvedBy: null,
        approvedAt: null,
        publishedAt: null,
        publishResults: null,
        createdAt: now,
        updatedAt: now,
      });
    }

    await saveQueue([...created, ...queue].slice(0, 100));

    res.status(201).json({
      message: `Daily AI Agent created ${created.length} draft(s) in PENDING_APPROVAL. Waiting for Admin approval.`,
      ids: created.map((c) => c.id),
      titles: created.map((c) => c.productTitle),
      status: 'PENDING_APPROVAL',
    });
  } catch (err) {
    console.error('triggerDailyAutoDraft error:', err);
    res.status(500).json({ error: 'Daily AI auto-draft failed' });
  }
};

/**
 * Admin: Publish Approved Post to Connected Social Channels (FB / IG / n8n Webhook)
 * STRICT SECURITY GATE: Rejects with 403 if status !== 'APPROVED'!
 */
exports.publishApprovedPost = async (req, res) => {
  try {
    const { id } = req.params;
    const { targetPlatforms, posterDataUrl } = req.body || {};
    const queue = await loadQueue();
    const idx = queue.findIndex((p) => p.id === id);
    if (idx === -1) return res.status(404).json({ error: 'Marketing draft not found' });

    const post = queue[idx];

    // STRICT HUMAN-IN-THE-LOOP GATE: NEVER publish without explicit Admin approval!
    if (post.status !== 'APPROVED') {
      return res.status(403).json({
        error: 'BLOCKED: Admin approval is strictly required before publishing to social media.',
        currentStatus: post.status,
      });
    }

    const config = await loadConfig();
    const requested = Array.isArray(targetPlatforms) && targetPlatforms.length > 0
      ? targetPlatforms
      : post.platforms || ['facebook', 'instagram', 'tiktok'];

    const publicImageUrl = resolvePublicImageUrl(post.productImage);
    const parsedPoster = posterDataUrl ? parseImageDataUrl(posterDataUrl) : null;
    const parsedProductDataUrl = !publicImageUrl ? parseImageDataUrl(post.productImage) : null;

    // For Instagram & Make.com/n8n Webhooks, ALWAYS expose a real public HTTPS image URL
    let igImageUrl = publicImageUrl;
    const rawHost = String(req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
    const isLocalHost = !rawHost || /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(rawHost);
    const publicHost = isLocalHost
      ? String(process.env.PUBLIC_BACKEND_HOST || 'techlabackend.techla.lk').replace(/^https?:\/\//i, '').replace(/\/+$/, '')
      : rawHost;
    const isPublicHost = Boolean(publicHost);

    const imageForTempHost = parsedPoster || parsedProductDataUrl;
    if (imageForTempHost && isPublicHost) {
      const tempToken = storeTempPoster(imageForTempHost.buffer, imageForTempHost.mimeType);
      igImageUrl = `https://${publicHost}/api/marketing/poster-temp/${tempToken}`;
    }

    const results = {};
    let anyPublished = false;
    let anyConfigured = false;

    // 1. Official Facebook Page Graph API (Supports Direct Binary Branded Poster Upload!)
    if (requested.includes('facebook') && config.facebookPageId && config.facebookPageAccessToken) {
      anyConfigured = true;
      try {
        let fbRes;
        if (parsedPoster) {
          const fbEndpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(config.facebookPageId)}/photos`;
          const form = new FormData();
          const blob = new Blob([parsedPoster.buffer], { type: parsedPoster.mimeType });
          form.append('source', blob, `techla-promo.${parsedPoster.ext}`);
          form.append('caption', post.facebookCaption || '');
          form.append('access_token', config.facebookPageAccessToken);

          fbRes = await fetch(fbEndpoint, {
            method: 'POST',
            body: form,
          });
        } else {
          const fbEndpoint = publicImageUrl
            ? `https://graph.facebook.com/v21.0/${encodeURIComponent(config.facebookPageId)}/photos`
            : `https://graph.facebook.com/v21.0/${encodeURIComponent(config.facebookPageId)}/feed`;
          const fbBody = publicImageUrl
            ? {
                url: publicImageUrl,
                caption: post.facebookCaption,
                access_token: config.facebookPageAccessToken,
              }
            : {
                message: post.facebookCaption,
                access_token: config.facebookPageAccessToken,
              };

          fbRes = await fetch(fbEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(fbBody),
          });
        }

        const fbData = await fbRes.json();
        if (fbRes.ok && (fbData.id || fbData.post_id)) {
          anyPublished = true;
          results.facebook = {
            ok: true,
            postId: fbData.post_id || fbData.id,
            message: parsedPoster
              ? 'Published Branded TECHLA Poster to Facebook Page!'
              : 'Published to Facebook Page!',
          };
        } else {
          results.facebook = { ok: false, message: fbData?.error?.message || 'Facebook Graph API rejected request' };
        }
      } catch (e) {
        results.facebook = { ok: false, message: e.message };
      }
    } else if (requested.includes('facebook')) {
      results.facebook = { ok: false, notConfigured: true, message: 'Facebook Page API not connected yet — copy caption & poster to post manually or add token in API Settings.' };
    }

    // 2. Official Instagram Business Graph API (Uses Branded Poster HTTPS URL on live host, or product URL)
    if (requested.includes('instagram') && config.instagramBusinessId && config.facebookPageAccessToken) {
      anyConfigured = true;
      if (!igImageUrl) {
        results.instagram = {
          ok: false,
          message: 'Instagram API requires a public HTTPS image URL. Publish from live techla.lk/admin for automatic Branded Poster IG upload!',
        };
      } else {
        try {
          const createRes = await fetch(
            `https://graph.facebook.com/v21.0/${encodeURIComponent(config.instagramBusinessId)}/media`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                image_url: igImageUrl,
                caption: post.instagramCaption,
                access_token: config.facebookPageAccessToken,
              }),
            }
          );
          const createData = await createRes.json();
          if (!createRes.ok || !createData.id) {
            results.instagram = { ok: false, message: createData?.error?.message || 'IG media container creation failed' };
          } else {
            const pubRes = await fetch(
              `https://graph.facebook.com/v21.0/${encodeURIComponent(config.instagramBusinessId)}/media_publish`,
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  creation_id: createData.id,
                  access_token: config.facebookPageAccessToken,
                }),
              }
            );
            const pubData = await pubRes.json();
            if (pubRes.ok && pubData.id) {
              anyPublished = true;
              results.instagram = {
                ok: true,
                postId: pubData.id,
                message: parsedPoster && isPublicHost
                  ? 'Published Branded TECHLA Poster to Instagram!'
                  : 'Published to Instagram Business!',
              };
            } else {
              results.instagram = { ok: false, message: pubData?.error?.message || 'IG publish step failed' };
            }
          }
        } catch (e) {
          results.instagram = { ok: false, message: e.message };
        }
      }
    } else if (requested.includes('instagram')) {
      results.instagram = { ok: false, notConfigured: true, message: 'Instagram Business ID not added yet — add it in API Settings anytime once your IG Business account is ready.' };
    }

    // 3. n8n / Zapier / TikTok Approved-Post Webhook (ONLY fires after Admin Approval!)
    if (config.n8nWebhookUrl) {
      anyConfigured = true;
      try {
        const whRes = await fetch(config.n8nWebhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            event: 'TECHLA_MARKETING_POST_APPROVED',
            approvedBy: post.approvedBy,
            approvedAt: post.approvedAt,
            platforms: requested,
            post: {
              id: post.id,
              productTitle: post.productTitle,
              productPrice: post.productPrice,
              productImageUrl: igImageUrl || publicImageUrl,
              facebookCaption: post.facebookCaption,
              instagramCaption: post.instagramCaption,
              tiktokCaption: post.tiktokCaption,
              tiktokScript: post.tiktokScript,
              hashtags: post.hashtags,
            },
          }),
        });
        if (whRes.ok) {
          anyPublished = true;
          results.webhook = { ok: true, message: 'Dispatched approved post to n8n / automation webhook!' };
        } else {
          results.webhook = { ok: false, message: `Webhook returned HTTP ${whRes.status}` };
        }
      } catch (e) {
        results.webhook = { ok: false, message: e.message };
      }
    } else if (requested.includes('tiktok')) {
      results.tiktok = {
        ok: false,
        notConfigured: true,
        message: 'TikTok: Download the 9:16 Poster & Copy Script above (or connect n8n Webhook in API Settings).',
      };
    }

    if (!anyConfigured) {
      return res.status(400).json({
        error:
          'No social API or n8n Webhook is connected yet. Connect Facebook/Instagram/n8n in "API & n8n Settings", OR download the branded poster & copy the captions and click "Mark Posted".',
        results,
      });
    }

    const now = new Date().toISOString();
    queue[idx] = {
      ...post,
      status: anyPublished ? 'PUBLISHED' : 'APPROVED',
      publishedAt: anyPublished ? now : post.publishedAt,
      publishResults: results,
      updatedAt: now,
    };
    await saveQueue(queue);

    res.json({
      published: anyPublished,
      post: queue[idx],
      results,
    });
  } catch (err) {
    console.error('publishApprovedPost error:', err);
    res.status(500).json({ error: 'Failed to publish approved post' });
  }
};

/**
 * Admin: Delete Marketing Draft
 */
exports.deleteMarketingPost = async (req, res) => {
  try {
    const { id } = req.params;
    const queue = await loadQueue();
    const nextQueue = queue.filter((p) => p.id !== id);
    if (nextQueue.length === queue.length) {
      return res.status(404).json({ error: 'Marketing draft not found' });
    }
    await saveQueue(nextQueue);
    res.json({ message: 'Marketing draft deleted', id });
  } catch (err) {
    console.error('deleteMarketingPost error:', err);
    res.status(500).json({ error: 'Failed to delete marketing draft' });
  }
};
