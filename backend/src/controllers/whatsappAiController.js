const crypto = require('crypto');
const prisma = require('../db');

let MsEdgeTTS = null;
let OUTPUT_FORMAT = null;
try {
  ({ MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts'));
} catch {
  // Optional fallback to Google TTS until `npm install` runs on cPanel
}

const WA_CONFIG_SLUG = 'system-whatsapp-ai-config';
const WA_SESSIONS_SLUG = 'system-whatsapp-ai-sessions';
const WA_USED_SLIPS_SLUG = 'system-whatsapp-used-slips';
const MARKETING_CONFIG_SLUG = 'system-marketing-config';
const TWO_FA_CONFIG_SLUG = 'system-admin-2fa-config';
const CHECKOUT_CONFIG_SLUG = 'system-checkout-config';
const BANK_ACCOUNTS_SLUG = 'system-bank-accounts';

const DEFAULT_WA_CONFIG = {
  enabled: false,
  phoneNumberId: '',
  accessToken: '',
  verifyToken: '',
  voiceReplyEnabled: false,
  notifyTelegramOnOrder: true,
  adminForwardPhones: ['94768427412', '94756404100'],
  defaultDeliveryFee: 500,
  courierName: 'Pronto Lanka',
  storeGreeting:
    'Ayubowan! Welcome to TECHLA (PVT) LTD. Mata oyata ona product eka kiyanna (Text hari Voice Note ekak hari ewanna) — mama live price, stock & delivery details dennam!',
  customInstructions: '',
};

const maskSecret = (val) => {
  const s = String(val || '').trim();
  if (!s) return '';
  if (s.length <= 8) return '••••••••';
  return `${s.slice(0, 4)}••••••••${s.slice(-4)}`;
};

const isMaskedValue = (val) => typeof val === 'string' && val.includes('••••');

const loadWaConfig = async () => {
  const rec = await prisma.category.findUnique({ where: { slug: WA_CONFIG_SLUG } });
  const stored =
    rec && rec.columns && typeof rec.columns === 'object' && !Array.isArray(rec.columns)
      ? rec.columns
      : {};
  const cfg = { ...DEFAULT_WA_CONFIG, ...stored };
  if (!cfg.verifyToken) {
    cfg.verifyToken = 'techla_wa_' + crypto.randomBytes(12).toString('hex');
    await saveWaConfig(cfg);
  }
  return cfg;
};

const saveWaConfig = async (cfg) => {
  const safe = { ...DEFAULT_WA_CONFIG, ...cfg };
  await prisma.category.upsert({
    where: { slug: WA_CONFIG_SLUG },
    update: { name: 'SYSTEM WHATSAPP AI CONFIG', icon: 'fa-robot', order: 993, columns: safe },
    create: { slug: WA_CONFIG_SLUG, name: 'SYSTEM WHATSAPP AI CONFIG', icon: 'fa-robot', order: 993, columns: safe },
  });
  return safe;
};

const loadSessions = async () => {
  const rec = await prisma.category.findUnique({ where: { slug: WA_SESSIONS_SLUG } });
  return rec && Array.isArray(rec.columns) ? rec.columns : [];
};

const loadUsedSlips = async () => {
  const rec = await prisma.category.findUnique({ where: { slug: WA_USED_SLIPS_SLUG } });
  return rec && Array.isArray(rec.columns) ? rec.columns : [];
};

const recordUsedSlip = async ({ hash, refNo, orderId }) => {
  const list = await loadUsedSlips();
  const next = [
    { hash: hash || '', refNo: String(refNo || '').trim().toUpperCase(), orderId: orderId || '', at: new Date().toISOString() },
    ...list,
  ].slice(0, 1000);
  await prisma.category.upsert({
    where: { slug: WA_USED_SLIPS_SLUG },
    update: { name: 'SYSTEM WHATSAPP USED SLIPS', icon: 'fa-shield-halved', order: 991, columns: next },
    create: { slug: WA_USED_SLIPS_SLUG, name: 'SYSTEM WHATSAPP USED SLIPS', icon: 'fa-shield-halved', order: 991, columns: next },
  });
};

const findDuplicateSlip = async (hash, refNo) => {
  const list = await loadUsedSlips();
  const cleanRef = String(refNo || '').trim().toUpperCase();
  return list.find(
    (item) =>
      (hash && item.hash && item.hash === hash) ||
      (cleanRef && cleanRef.length >= 5 && item.refNo && item.refNo === cleanRef)
  ) || null;
};

const saveSessions = async (sessions) => {
  // Keep compact rolling window (max 30 recent chats, max 12 messages each) to keep DB tiny
  const trimmed = (Array.isArray(sessions) ? sessions : []).slice(0, 30).map((s) => ({
    ...s,
    messages: Array.isArray(s.messages) ? s.messages.slice(-12) : [],
  }));
  await prisma.category.upsert({
    where: { slug: WA_SESSIONS_SLUG },
    update: { name: 'SYSTEM WHATSAPP AI SESSIONS', icon: 'fa-comments', order: 992, columns: trimmed },
    create: { slug: WA_SESSIONS_SLUG, name: 'SYSTEM WHATSAPP AI SESSIONS', icon: 'fa-comments', order: 992, columns: trimmed },
  });
  return trimmed;
};

const getGeminiApiKey = async () => {
  try {
    const rec = await prisma.category.findUnique({ where: { slug: MARKETING_CONFIG_SLUG } });
    const k = rec?.columns?.geminiApiKey;
    if (k && !isMaskedValue(k)) return String(k).trim();
  } catch {
    // ignore
  }
  return String(process.env.GEMINI_API_KEY || '').trim();
};

const getStoreContext = async (waConfig) => {
  let hotline = '+94 75 640 4100';
  let address = 'No. 13/6, Nugapitiya, Matale';
  let deliveryFee = Number(waConfig.defaultDeliveryFee || 500);
  let courierName = waConfig.courierName || 'Pronto Lanka';
  let paymentOptions = { cod: true, bank: true, koko: false, helapay: true };
  let bankAccounts = [];

  try {
    const settings = await prisma.siteSetting.findFirst();
    if (settings?.hotlinePhone) hotline = settings.hotlinePhone;
    if (settings?.showroomAddress) address = settings.showroomAddress;
  } catch {
    // ignore
  }

  try {
    const chk = await prisma.category.findUnique({ where: { slug: CHECKOUT_CONFIG_SLUG } });
    if (chk?.columns?.paymentOptions) {
      paymentOptions = { ...paymentOptions, ...chk.columns.paymentOptions };
    }
    const couriers = chk?.columns?.deliverySettings?.couriers;
    if (Array.isArray(couriers)) {
      const active = couriers.find((c) => c && c.enabled !== false);
      if (active) {
        if (active.name) courierName = active.name;
        if (active.charge !== undefined && active.charge !== null) deliveryFee = Number(active.charge) || deliveryFee;
      }
    }
  } catch {
    // ignore
  }

  try {
    const bankRec = await prisma.category.findUnique({ where: { slug: BANK_ACCOUNTS_SLUG } });
    if (Array.isArray(bankRec?.columns)) {
      bankAccounts = bankRec.columns
        .filter((b) => b && (b.bankName || b.accountNumber))
        .map((b) => ({
          bankName: String(b.bankName || '').trim(),
          accountName: String(b.accountName || '').replace(/\s+/g, ' ').trim(),
          accountNumber: String(b.accountNumber || '').trim(),
          branchName: String(b.branchName || '').trim(),
        }));
    }
  } catch {
    // ignore
  }

  const enabledPaymentLabels = [];
  if (paymentOptions.cod !== false) enabledPaymentLabels.push('Cash on Delivery (COD)');
  if (paymentOptions.bank !== false) enabledPaymentLabels.push('Bank Transfer');
  if (paymentOptions.helapay !== false) enabledPaymentLabels.push('Pay with QR (LankaQR)');
  if (paymentOptions.koko === true) enabledPaymentLabels.push('Koko Pay (3x 0% Installments)');

  return { hotline, address, deliveryFee, courierName, paymentOptions, enabledPaymentLabels, bankAccounts };
};

/**
 * Search live PostgreSQL products relevant to customer's LATEST query (prioritizing latest message over old history!)
 */
const searchLiveProducts = async (latestQueryText, historyFallbackText = '') => {
  const all = await prisma.product.findMany({
    where: { inStock: true },
    select: {
      id: true,
      title: true,
      category: true,
      brand: true,
      price: true,
      originalPrice: true,
      discount: true,
      stock: true,
      condition: true,
    },
    orderBy: [{ featured: 'desc' }, { updatedAt: 'desc' }],
  });

  // Build compact category overview so AI always knows ALL categories in store (364+ items!)
  const catStats = {};
  for (const p of all) {
    const c = p.category || 'Accessories';
    if (!catStats[c]) catStats[c] = { count: 0, min: Infinity, max: 0 };
    catStats[c].count++;
    const pr = Number(p.price || 0);
    if (pr > 0 && pr < catStats[c].min) catStats[c].min = pr;
    if (pr > catStats[c].max) catStats[c].max = pr;
  }
  const categorySummary = Object.entries(catStats)
    .map(([c, s]) => `- ${c}: ${s.count} items (LKR ${s.min === Infinity ? 0 : s.min.toLocaleString('en-US')} – LKR ${s.max.toLocaleString('en-US')})`)
    .join('\n');

  const expandKeywords = (raw) => {
    let text = String(raw || '').toLowerCase();
    const synonymMap = [
      // Smart Accessories & Gadgets (Sinhala / Tamil / English)
      [/පවර්\s*බෑන්ක්|பவர்\s*பேங்க்|power\s*bank|powerbank/i, 'power bank mah'],
      [/චාජර්|சார்ஜர்|charg\w*|chager|adapter|dock/i, 'charger fast charger car charger adapter'],
      [/කේබල්|கேபிள்|cabl\w*|cale\w*|wire|type\s*c|lightning/i, 'cable data cable type c lightning'],
      [/හෑන්ඩ්ස්ෆ්‍රී|ඉයර්බඩ්|இயர்பட்|ஹெட்செட்|earbud|airpod|headset|earphone|handsfree|neckband/i, 'earbud earphone handsfree airpod neckband'],
      [/වොච්|வாட்ச்|watch|smartwatch/i, 'smart watch'],
      [/ස්පීකර්|ஸ்பீக்கர்|speaker|bluetooth|soundbar|subwoofer|home\s*theater/i, 'speaker bluetooth soundbar audio'],
      [/පෙන්|பென்\s*டிரைவ்|pen\s*drive|flash|memory|sd\s*card|ssd|hdd/i, 'pen drive memory card gb ssd hdd'],
      [/ටෝච්|ලයිට්|டார்ச்|லைட்|light|torch|flash\s*light/i, 'flash light'],
      [/හෝල්ඩර්|mount|stand|holder|case|cover|socket|power\s*strip/i, 'mount holder stand case cover socket'],
      [/oms|omz|onesam|xpert/i, 'oms onesam xpert'],
      // Smart Devices & IT Hardware
      [/කොම්පියුටර්|පීසී|கம்ப்யூட்டர்|\bpc\b|\bpcs\b|desktop|computer|\bcpu\b|full\s*set|monitor/i, 'desktop cpu full set intel core i5 i3 monitor'],
      [/ලැප්ටොප්|லேப்டாப்|laptop|notebook|macbook/i, 'laptop notebook'],
      [/ෆෝන්|போன்|மொபைல்|phone|mobile|smartphone|iphone|samsung|xiaomi|redmi|honor|vivo|oppo/i, 'mobile phone smartphone'],
      [/ටැබ්|டேப்லெட்|tablet|ipad/i, 'tablet ipad'],
      [/ටීවී|டிவி|\btv\b|smart\s*tv|google\s*tv|android\s*tv|led\s*tv/i, 'smart tv television display'],
      [/ප්‍රින්ටර්|பிரிண்டர்|printer|scanner|toner|ink/i, 'printer scanner'],
      [/සීසීටීවී|cctv|camera|security|router|wifi|network/i, 'cctv camera security router wifi'],
      [/ප්‍රොජෙක්ටර්|projector|smart\s*board/i, 'projector smart board'],
      [/කීබෝඩ්|මවුස්|keyboard|mouse/i, 'keyboard mouse peripherals'],
      // Home Appliances (Refrigerators, Washing Machines, ACs, Fans, Kitchen, Garment Care, Solar)
      [/ෆ්‍රිජ්|பிரிட்ஜ்|fridge|refrigerator|freezer|deep\s*freezer|cool\s*box/i, 'refrigerator fridge freezer'],
      [/වොෂින්|வாஷிங்|washing|washer|dryer|laundry/i, 'washing machine washer'],
      [/ඒසී|ஏசி|\bac\b|air\s*condition|inverter\s*ac|air\s*cooler/i, 'air conditioner ac inverter'],
      [/ෆෑන්|ஃபேன்|பேன்|fan|stand\s*fan|table\s*fan|ceiling\s*fan|wall\s*fan|pedestal/i, 'fan air conditioner'],
      [/බ්ලෙන්ඩර්|மிக்ஸி|பிளெண்டர்|blender|mixer|grinder|juicer/i, 'blender mixer kitchen'],
      [/රයිස්\s*කුකර්|ரைஸ்\s*குக்கர்|rice\s*cooker|kettle|microwave|oven|air\s*fryer|toaster|gas\s*cooker|induction|hot\s*plate/i, 'kitchen appliance cooker kettle microwave oven fryer'],
      [/අයන්|அயர்ன்|iron|steam\s*iron|garment/i, 'iron garment care'],
      [/වැකියුම්|vacuum|cleaner|mop/i, 'vacuum home care cleaning'],
      [/වෝටර්|water\s*purifier|water\s*filter|dispenser|geyser|heater/i, 'water purifier dispenser'],
      [/සෝලා|சோலார்|solar|\bups\b|inverter|backup\s*power/i, 'solar power backup ups inverter'],
    ];
    for (const [rx, add] of synonymMap) {
      if (rx.test(text)) text += ' ' + add;
    }
    const stopWords = new Set(['the', 'for', 'and', 'with', 'eka', 'ekak', 'kiyada', 'price', 'prices', 'gana', 'thiyanawada', 'thiyenawada', 'one', 'ona', 'mata', 'kohomada', 'kohohmada', 'have', 'you', 'what', 'how', 'much', 'want', 'buy', 'order', 'confirm', 'karanna', 'please', 'delivery', 'puluwanda']);
    return text
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 2 && !stopWords.has(w));
  };

  const scoreByTokens = (tks) => {
    if (!tks || tks.length === 0) return [];
    const scored = all.map((p) => {
      const hay = `${p.title} ${p.category} ${p.brand || ''}`.toLowerCase();
      let score = 0;
      for (const tk of tks) {
        if (hay.includes(tk)) score += tk.length >= 4 ? 3 : 2;
      }
      return { p, score };
    });
    scored.sort((a, b) => b.score - a.score);
    return scored.filter((x) => x.score > 0).slice(0, 18).map((x) => x.p);
  };

  // Search LATEST message first; if latest message is a name/address/phone/confirmation with 0 product matches,
  // ALWAYS fall back to recent conversation history so the discussed product's UUID stays in context!
  let topMatches = scoreByTokens(expandKeywords(latestQueryText));
  if (topMatches.length === 0 && historyFallbackText) {
    topMatches = scoreByTokens(expandKeywords(historyFallbackText));
  }
  if (topMatches.length >= 6) return { products: topMatches, categorySummary };

  // Balanced fallback across diverse categories (PCs, Chargers, Power Banks, Cables, Earbuds, Watches)
  const diverse = [...topMatches];
  const seenCats = new Set(diverse.map((d) => d.category));
  for (const p of all) {
    if (diverse.length >= 16) break;
    if (!seenCats.has(p.category) && !diverse.some((d) => d.id === p.id)) {
      diverse.push(p);
      seenCats.add(p.category);
    }
  }
  for (const p of all) {
    if (diverse.length >= 16) break;
    if (!diverse.some((d) => d.id === p.id)) diverse.push(p);
  }
  return { products: diverse, categorySummary };
};

/**
 * Send instant Telegram notification to Admins when WhatsApp AI confirms a new order
 */
const notifyTelegramAdmins = async (order, itemTitle, deliveryFee) => {
  try {
    const rec = await prisma.category.findUnique({ where: { slug: TWO_FA_CONFIG_SLUG } });
    const cfg = rec?.columns || {};
    const botToken = String(cfg.telegramBotToken || '').trim();
    const phones = Array.isArray(cfg.adminPhones) ? cfg.adminPhones : [];
    if (!botToken || phones.length === 0) return;

    const shortId = '#' + String(order.id || '').slice(0, 8).toUpperCase();
    const text = [
      `🤖 *NEW WHATSAPP AI ORDER CONFIRMED!*`,
      `Order ID: \`${shortId}\``,
      `Item: ${itemTitle}`,
      `Total: LKR ${Number(order.totalAmount || 0).toLocaleString('en-US')} (incl. LKR ${deliveryFee} courier)`,
      `Customer: ${order.customerName}`,
      `Phone: ${order.customerPhone}`,
      `Address: ${order.shippingAddress}`,
      `Payment: ${String(order.paymentMethod || 'cod').toUpperCase()}`,
      `View in Admin: https://techla.lk/admin`,
    ].join('\n');

    for (const entry of phones) {
      const chatId = String(entry?.telegramChatId || entry?.callMeBotKey || '').trim();
      if (!/^-?\d{5,20}$/.test(chatId)) continue;
      await fetch(`https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'Markdown' }),
      }).catch(() => {});
    }
  } catch (err) {
    console.warn('[WhatsApp AI] Telegram notify error:', err.message);
  }
};

/**
 * Call Gemini 2.5 Flash (supports BOTH text AND native Sinhala/English audio voice notes!)
 */
const runTechlaSalesAI = async ({
  apiKey,
  waConfig,
  storeCtx,
  history,
  userMessageText,
  audioBase64,
  audioMimeType,
  customerPhone,
}) => {
  const { products: matchedProducts, categorySummary } = await searchLiveProducts(
    userMessageText,
    history.map((m) => m.text).join(' ')
  );

  const catalogLines = matchedProducts.map((p) => {
    const koko = Math.round(Number(p.price || 0) / 3);
    return `- ID:${p.id} | ${p.title} | Cat:${p.category} | Price:LKR ${Number(p.price).toLocaleString('en-US')} | Koko3x:LKR ${koko.toLocaleString('en-US')} | Stock:${p.stock || 10} | Warranty:${p.condition || 'TECHLA Warranty'}`;
  });

  const systemPrompt = `You are TECHLA AI — the official 24/7 WhatsApp Sales & Order Assistant for TECHLA (PVT) LTD (https://techla.lk), Sri Lanka.

STORE FACTS:
- Business Scope: TECHLA (PVT) LTD sells ALL Electronics, Home Appliances (Refrigerators, Washing Machines, Air Conditioners, Fans, Smart TVs, Kitchen Appliances, Irons, Water Purifiers, Solar/Power Backup), Smart Devices (Mobile Phones, Laptops, Desktop PCs, Tablets, Printers, CCTV), Smart Accessories (Chargers, Power Banks, Cables, Earbuds, Smartwatches), AND Digital & IT Services (Websites, POS Systems, Mobile Apps, CCTV).
- Website: https://techla.lk (Track Order: https://techla.lk/track-order | Request Any Item: https://techla.lk/#custom-order)
- Hotline: ${storeCtx.hotline}
- Showroom: ${storeCtx.address}
- Island-Wide Courier: ${storeCtx.courierName} (LKR ${storeCtx.deliveryFee}, 1–3 working days across Sri Lanka)
- Active Payment Methods: ${storeCtx.enabledPaymentLabels.join(', ')}
${storeCtx.bankAccounts.length > 0 ? `- Official Bank Accounts (Share ONLY when customer asks or chooses Bank Transfer):\n${storeCtx.bankAccounts.map((b) => `  • ${b.bankName} | Acc: ${b.accountNumber} | Name: ${b.accountName} | Branch: ${b.branchName}`).join('\n')}\n` : ''}${waConfig.customInstructions ? `- Extra Admin Instructions: ${waConfig.customInstructions}\n` : ''}
ALL STORE CATEGORIES IN STOCK RIGHT NOW:
${categorySummary}

TOP MATCHING IN-STOCK PRODUCTS FOR THIS QUESTION (ALWAYS USE THESE EXACT PRICES & IDs — NEVER INVENT PRICES!):
${catalogLines.join('\n')}

RULES:
0. ALL ELECTRONICS & HOME APPLIANCES COVERAGE: If a customer asks for ANY home appliance or electronic item (e.g. Refrigerator, Washing Machine, AC, Fan, Smart TV, Blender, Rice Cooker, Phone, Laptop, etc.) that is NOT currently listed in "TOP MATCHING IN-STOCK PRODUCTS" above, NEVER invent a price and NEVER say we don't sell it! Instead, warmly tell them that TECHLA supplies all branded home appliances & electronics with Direct Authorized Agent Warranty, and ask for their preferred brand/model/budget (or direct them to https://techla.lk/#custom-order) so our sourcing team can immediately quote the lowest price!
1. STRICT LANGUAGE SWITCHING & CLEAN DIRECT TONE: ALWAYS match the language of the LATEST customer message ONLY — NEVER stay stuck in the language of earlier messages in conversation history! Speak in a clean, polite, friendly, direct tone WITHOUT addressing the customer with any title or personal label (NEVER say "Sir", "Madam", "Aiye", "Malli", "Akka", or "Machan" — just start directly and politely, e.g. "Api laga OMS chargers LKR 450 idan thiyenawa..." or "We have OMS fast chargers starting from LKR 450...").
   - If the LATEST message is pure English (e.g. "How much is the i5 PC?", "Do you have power banks?") → reply in 100% clean, polite **English** (and write "voiceText" in clean English too, NO Singlish words!).
   - If the LATEST message is Sinhala script (සිංහල) or a Sinhala voice note → reply in natural polite **Sinhala script (සිංහල)** (both "replyText" and "voiceText" in Sinhala).
   - If the LATEST message is Singlish (Romanized Sinhala like "pc price kohomada?", "delivery puluwanda?") → reply in polite natural **Singlish** ("replyText") and write "voiceText" in natural spoken **Sinhala Unicode (සිංහල)** so the Sri Lankan male neural voice pronounces it cleanly!
   - If the LATEST message is Tamil script (தமிழ்) or a Tamil voice note → reply in natural polite **Sri Lankan Tamil (தமிழ்)** (both "replyText" and "voiceText" in Tamil).
   - If the LATEST message is Tanglish (Romanized Tamil like "charger evvalavu?", "delivery irukka?", "vilai enna?") → reply in polite natural **Tanglish** ("replyText") and write "voiceText" in natural spoken **Tamil Unicode (தமிழ்)** so the Sri Lankan Tamil male neural voice pronounces it cleanly!
2. Keep replies short, warm, and WhatsApp-friendly (2–5 lines max). Always quote the exact product price + delivery fee (LKR ${storeCtx.deliveryFee}) when asked about delivery.
3. ORDER CONFIRMATION & PAYMENT FLOW (CRITICAL — DO NOT LOOP!):
   - To confirm an order, you need 3 things: (a) Product, (b) Customer's Full Name & Delivery Address, (c) Payment Method (${storeCtx.enabledPaymentLabels.join(' / ')}).
   - If customer wants to order and hasn't given Name, Address, or Payment Method yet, ask for ALL missing items in ONE short message (e.g. "Order eka confirm karanna oyage Name, Delivery Address, saha kamathi Payment Method eka (${storeCtx.enabledPaymentLabels.join(' / ')}) ewanna!").
   - Once you have Product + Name + Delivery Address + Payment Method (if they gave Name & Address and didn't mention payment method yet, ask ONLY which payment method they prefer — OR if they already picked COD / Bank Transfer / LankaQR, IMMEDIATELY populate "createOrder" in THIS response!).
   - Phone number defaults to "${customerPhone || ''}" if not typed in the message.
   - Map "paymentMethod" in "createOrder" to one of: "cod", "bank", "lankaqr", "koko".
   - Always include BOTH "productId" (exact UUID from the list above) AND "productTitle" inside "createOrder".
   - CRITICAL ANTI-HALLUCINATION RULE: NEVER tell the customer "order confirmed" or "order eka confirm kala" in "replyText" UNLESS you ALSO set "createOrder" to a non-null JSON object in the SAME response! If you set "createOrder": null, NO order is saved in the database!
   - NOTE: When you set "createOrder" with "bank", our system AUTOMATICALLY attaches the Bank Accounts; when "lankaqr", our system AUTOMATICALLY sends the official LankaQR image right in WhatsApp and asks them to send their payment slip photo here!
4. If customer sends a voice note, first briefly understand what they said and include a short "transcript" of their voice message in the JSON.
5. ALWAYS respond ONLY with valid raw JSON (no markdown fences):
{
  "transcript": "optional short transcript if audio was provided, else empty string",
  "replyText": "your WhatsApp text reply (use friendly natural Singlish if customer wrote Singlish, Sinhala if Sinhala, English if English)",
  "voiceText": "short 1-2 sentence natural spoken version for Voice Note. CRITICAL: If customer used Sinhala OR Singlish, ALWAYS write voiceText in natural spoken Sinhala Unicode script (සිංහල) — NEVER Romanized Singlish letters! Write tech words phonetically in Sinhala (e.g. ටෙක්ලා, පවර් බෑන්ක්, කෝර් අයි ෆයිව්, රුපියල්, ඩෙලිවරි) with NO emojis or URLs so the Sri Lankan neural voice pronounces every word naturally! Only use English in voiceText if customer wrote pure English.",
  "needsHuman": false,
  "createOrder": null
}
When creating an order, set "createOrder" to:
{
  "productId": "exact UUID from list above",
  "quantity": 1,
  "customerName": "Customer Name",
  "customerPhone": "07XXXXXXXX",
  "deliveryAddress": "Full Address, City",
  "paymentMethod": "cod"
}`;

  const historyText = history
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'Customer' : 'TECHLA AI'}: ${m.text}`)
    .join('\n');

  const userParts = [];
  if (historyText) {
    userParts.push({ text: `CONVERSATION HISTORY:\n${historyText}\n` });
  }
  if (audioBase64) {
    userParts.push({
      inline_data: {
        mime_type: audioMimeType || 'audio/ogg',
        data: audioBase64,
      },
    });
    userParts.push({
      text: userMessageText
        ? `Customer sent a voice note with caption: "${userMessageText}". Listen carefully (may be Sinhala, Singlish, or English) and respond in the JSON format.`
        : 'Customer sent this WhatsApp voice note (may be Sinhala, Singlish, or English). Listen carefully, transcribe it in "transcript", and respond in the required JSON format.',
    });
  } else {
    userParts.push({ text: `NEW CUSTOMER MESSAGE:\n${userMessageText}` });
  }

  const modelsToTry = ['gemini-3.5-flash-lite', 'gemini-3.5-flash-lite', 'gemini-2.5-flash'];
  let lastErr = 'Gemini API unavailable';

  for (let i = 0; i < modelsToTry.length; i++) {
    const model = modelsToTry[i];
    if (i === 1) {
      // Brief pause before retrying primary model on transient 429/503
      await new Promise((r) => setTimeout(r, 1200));
    }
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            system_instruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: 'user', parts: userParts }],
            generationConfig: {
              temperature: 0.35,
              maxOutputTokens: 700,
              responseMimeType: 'application/json',
            },
          }),
          signal: AbortSignal.timeout(8000),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        lastErr = data?.error?.message || `Gemini HTTP ${res.status}`;
        continue;
      }
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      const parsed = JSON.parse(cleaned);
      return {
        model,
        transcript: String(parsed.transcript || '').trim(),
        replyText: String(parsed.replyText || '').trim() || waConfig.storeGreeting,
        voiceText: String(parsed.voiceText || '').trim(),
        needsHuman: Boolean(parsed.needsHuman),
        createOrder: parsed.createOrder && typeof parsed.createOrder === 'object' ? parsed.createOrder : null,
      };
    } catch (err) {
      lastErr = err.message;
    }
  }

  throw new Error(lastErr);
};

/**
 * Create real Order in PostgreSQL when WhatsApp AI confirms customer's order
 */
const createConfirmedOrderFromAI = async (orderReq, storeCtx, fallbackPhone) => {
  let prod = null;
  if (orderReq.productId) {
    prod = await prisma.product.findUnique({
      where: { id: String(orderReq.productId).trim() },
      select: { id: true, title: true, price: true, stock: true },
    });
  }
  if (!prod && orderReq.productTitle) {
    const cleanT = String(orderReq.productTitle).trim();
    prod = await prisma.product.findFirst({
      where: {
        inStock: true,
        title: { contains: cleanT.slice(0, 35), mode: 'insensitive' },
      },
      select: { id: true, title: true, price: true, stock: true },
    });
    // Fuzzy keyword fallback if exact substring didn't match (e.g. "8GB Pen Drive" vs "8GB PEN DRIVE OMS")
    if (!prod) {
      const kws = cleanT.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length >= 2);
      if (kws.length > 0) {
        const candidates = await prisma.product.findMany({
          where: { inStock: true },
          select: { id: true, title: true, price: true, stock: true },
        });
        let best = null;
        let bestScore = 0;
        for (const c of candidates) {
          const hay = c.title.toLowerCase();
          let s = 0;
          for (const k of kws) if (hay.includes(k)) s++;
          if (s > bestScore) { bestScore = s; best = c; }
        }
        if (best && bestScore >= 2) prod = best;
      }
    }
  }
  if (!prod) return null;

  const qty = Math.max(1, Math.min(20, parseInt(orderReq.quantity, 10) || 1));
  const deliveryFee = Number(storeCtx.deliveryFee || 0);
  const itemSubtotal = Number(prod.price || 0) * qty;
  const totalAmount = itemSubtotal + deliveryFee;

  const order = await prisma.order.create({
    data: {
      customerName: String(orderReq.customerName || 'WhatsApp Customer').trim().slice(0, 100),
      customerPhone: String(orderReq.customerPhone || fallbackPhone || 'Unknown').trim().slice(0, 30),
      shippingAddress: String(orderReq.deliveryAddress || 'Sri Lanka').trim().slice(0, 250),
      totalAmount,
      status: 'PENDING',
      paymentMethod: ['cod', 'bank', 'koko', 'lankaqr'].includes(String(orderReq.paymentMethod || '').toLowerCase())
        ? String(orderReq.paymentMethod).toLowerCase()
        : 'cod',
      paymentStatus: 'pending',
      notes: `WhatsApp AI Order • Courier: ${storeCtx.courierName} (+LKR ${deliveryFee})`,
      items: {
        create: [
          {
            productId: prod.id,
            title: prod.title,
            price: Number(prod.price || 0),
            quantity: qty,
          },
        ],
      },
    },
    include: { items: true },
  });

  const shortId = '#' + order.id.slice(0, 8).toUpperCase();
  const pm = String(order.paymentMethod || 'cod').toLowerCase();

  let paymentInstructions = '';
  if (pm === 'bank' && Array.isArray(storeCtx.bankAccounts) && storeCtx.bankAccounts.length > 0) {
    const bankLines = storeCtx.bankAccounts.map(
      (b) => `🏦 *${b.bankName}*\n   Acc No: \`${b.accountNumber}\`\n   Name: ${b.accountName}${b.branchName ? `\n   Branch: ${b.branchName}` : ''}`
    );
    paymentInstructions = [
      ``,
      `💳 *Official Bank Transfer Details:*`,
      ...bankLines,
      ``,
      `📸 Transfer karala *Bank Slip / Screenshot* eka me WhatsApp chat ekatama ewanna — eka auto oyage Order *${shortId}* ekata attach wenawa!`,
    ].join('\n');
  } else if (pm === 'lankaqr') {
    paymentInstructions = [
      ``,
      `📱 *Pay with Official LankaQR:*`,
      `Yata thiyana TECHLA Official LankaQR image eka onaama Sri Lankan Bank App ekakin (BOC, HNB, Commercial, Sampath, FriMi, Genie) scan karala *LKR ${totalAmount.toLocaleString('en-US')}* gewala *Payment Screenshot* eka me chat ekatama ewanna — eka auto oyage Order *${shortId}* ekata attach wenawa!`,
    ].join('\n');
  }

  const receiptText = [
    `✅ *Order Confirmed — TECHLA (PVT) LTD*`,
    `Order ID: *${shortId}*`,
    ``,
    `📦 ${qty}× ${prod.title} — LKR ${itemSubtotal.toLocaleString('en-US')}`,
    `🚚 Delivery (${storeCtx.courierName}) — LKR ${deliveryFee.toLocaleString('en-US')}`,
    `💰 *Total: LKR ${totalAmount.toLocaleString('en-US')}*`,
    ``,
    `👤 ${order.customerName} | 📞 ${order.customerPhone}`,
    `📍 ${order.shippingAddress}`,
    `💳 Payment: ${pm === 'lankaqr' ? 'PAY WITH QR (LANKAQR)' : pm === 'bank' ? 'BANK TRANSFER' : pm.toUpperCase()}`,
    paymentInstructions,
    ``,
    `🔎 Track your order anytime: https://techla.lk/track-order`,
  ].filter((line) => line !== undefined).join('\n');

  return { order, product: prod, shortId, receiptText, deliveryFee, paymentMethod: pm };
};

/**
 * Meta WhatsApp Cloud API Helpers
 */
const sendWhatsAppText = async (waConfig, toPhone, text) => {
  if (!waConfig.phoneNumberId || !waConfig.accessToken) return false;
  const res = await fetch(
    `https://graph.facebook.com/v21.0/${encodeURIComponent(waConfig.phoneNumberId)}/messages`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${waConfig.accessToken}`,
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: toPhone,
        type: 'text',
        text: { body: String(text || '').slice(0, 4000) },
      }),
    }
  );
  return res.ok;
};

const sendWhatsAppImageBuffer = async (waConfig, toPhone, buffer, mimeType = 'image/jpeg', caption = '') => {
  if (!waConfig.phoneNumberId || !waConfig.accessToken || !buffer) return false;
  try {
    const ext = String(mimeType).includes('png') ? 'png' : 'jpg';
    const form = new FormData();
    form.append('messaging_product', 'whatsapp');
    form.append('file', new Blob([buffer], { type: mimeType }), `techla-slip.${ext}`);

    const upRes = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(waConfig.phoneNumberId)}/media`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${waConfig.accessToken}` },
        body: form,
        signal: AbortSignal.timeout(10000),
      }
    );
    const upData = await upRes.json();
    if (!upRes.ok || !upData.id) return false;

    const sendRes = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(waConfig.phoneNumberId)}/messages`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${waConfig.accessToken}`,
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: toPhone,
          type: 'image',
          image: { id: upData.id, caption: String(caption || '').slice(0, 1020) },
        }),
        signal: AbortSignal.timeout(8000),
      }
    );
    return sendRes.ok;
  } catch (e) {
    console.warn('[WhatsApp AI] sendWhatsAppImageBuffer error:', e.message);
    return false;
  }
};

/**
 * AI Vision Payment Slip / LankaQR Receipt Fraud & Accuracy Verification (Gemini Vision)
 */
const verifyPaymentSlipWithAI = async (apiKey, base64Image, mimeType, order, storeCtx) => {
  const fallback = {
    isPaymentReceipt: true,
    verdict: 'NEEDS_MANUAL_CHECK',
    detectedAmount: null,
    amountMatches: null,
    detectedRefNo: '',
    detectedBank: '',
    detectedRecipient: '',
    reason: 'AI check unavailable — please verify slip manually in bank app.',
  };
  if (!apiKey || !base64Image) return fallback;

  const expectedAmount = Number(order.totalAmount || 0);
  const bankListText = (storeCtx.bankAccounts || [])
    .map((b) => `${b.bankName} (${b.accountNumber}, ${b.accountName})`)
    .join('; ');
  const todaySlt = new Date().toLocaleDateString('en-LK', { timeZone: 'Asia/Colombo' });

  const prompt = `You are a strict Sri Lankan e-commerce payment fraud analyst for TECHLA (PVT) LTD.
Inspect this customer-uploaded image carefully to verify whether it is a genuine Sri Lankan Bank Transfer slip or LankaQR / Online Banking payment confirmation receipt.

EXPECTED ORDER DETAILS:
- Expected Amount: LKR ${expectedAmount}
- Expected Recipient / Merchant: TECHLA (PVT) LTD, TECHLA, or ${bankListText || 'P S DEVINDA (0008634434 / 124020194759)'}
- Today's Date (Sri Lanka): ${todaySlt}

CHECK FOR:
1. Is this actually a bank transfer / LankaQR / FriMi / Genie / Solo / BOC / HNB / Commercial / Sampath / Peoples / Seylan / NTB receipt? (If it is a random photo, selfie, blank image, or product photo -> isPaymentReceipt: false, verdict: "FAKE_OR_NOT_RECEIPT").
2. Does the paid amount match LKR ${expectedAmount}? (Allow +/- LKR 50 tolerance; if clearly less or missing -> verdict: "SUSPICIOUS").
3. DATE FRESHNESS CHECK (CRITICAL): Extract the transaction date shown on the slip ("detectedDate" in YYYY-MM-DD format). Compare it with Today's Date in Sri Lanka (${todaySlt}). If the slip date is MORE than 2 days older than today (an old/reused past receipt) -> set "dateIsRecent": false and "verdict": "SUSPICIOUS" with reason mentioning the old date!
4. Are there obvious signs of Photoshop/editing (mismatched fonts, erased digits, status "Failed"/"Pending"/"Cancelled")? -> verdict: "SUSPICIOUS" or "FAKE_OR_NOT_RECEIPT".
5. Extract Bank/App name, Transaction Reference ID, Paid Amount (number), Recipient Name, and Transaction Date.

Respond ONLY with raw JSON (no markdown):
{
  "isPaymentReceipt": true,
  "verdict": "LIKELY_GENUINE" | "SUSPICIOUS" | "FAKE_OR_NOT_RECEIPT",
  "detectedAmount": 1690,
  "amountMatches": true,
  "detectedDate": "2026-12-30",
  "dateIsRecent": true,
  "detectedRefNo": "REF123456",
  "detectedBank": "HNB / LankaQR",
  "detectedRecipient": "TECHLA (PVT) LTD",
  "reason": "Short 1-sentence explanation of why it looks genuine or suspicious"
}`;

  const modelsToTry = ['gemini-3.5-flash-lite', 'gemini-2.5-flash'];
  for (const model of modelsToTry) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [
                  { inline_data: { mime_type: mimeType || 'image/jpeg', data: base64Image } },
                  { text: prompt },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.1,
              maxOutputTokens: 400,
              responseMimeType: 'application/json',
            },
          }),
          signal: AbortSignal.timeout(15000),
        }
      );
      const data = await res.json();
      if (!res.ok) continue;
      const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const parsed = JSON.parse(raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim());
      return {
        isPaymentReceipt: Boolean(parsed.isPaymentReceipt),
        verdict: ['LIKELY_GENUINE', 'SUSPICIOUS', 'FAKE_OR_NOT_RECEIPT'].includes(parsed.verdict)
          ? parsed.verdict
          : 'NEEDS_MANUAL_CHECK',
        detectedAmount: parsed.detectedAmount !== undefined && parsed.detectedAmount !== null ? Number(parsed.detectedAmount) : null,
        amountMatches: parsed.amountMatches !== undefined ? Boolean(parsed.amountMatches) : null,
        detectedDate: String(parsed.detectedDate || '').trim(),
        dateIsRecent: parsed.dateIsRecent !== undefined ? Boolean(parsed.dateIsRecent) : true,
        detectedRefNo: String(parsed.detectedRefNo || '').trim(),
        detectedBank: String(parsed.detectedBank || '').trim(),
        detectedRecipient: String(parsed.detectedRecipient || '').trim(),
        reason: String(parsed.reason || '').trim() || fallback.reason,
      };
    } catch (e) {
      console.warn(`[WhatsApp AI] Slip AI verification error (${model}):`, e.message);
    }
  }
  return fallback;
};

const sendWhatsAppImage = async (waConfig, toPhone, imageUrl, caption = '') => {
  if (!waConfig.phoneNumberId || !waConfig.accessToken || !imageUrl) return false;
  const cleanCaption = String(caption || '').slice(0, 1020);

  // Method 1 (Most Reliable): Download & upload directly to Meta Media API (never blocked by server firewalls!)
  try {
    const imgRes = await fetch(imageUrl, { signal: AbortSignal.timeout(8000) });
    if (imgRes.ok) {
      const mimeType = String(imgRes.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
      const ext = mimeType.includes('png') ? 'png' : 'jpg';
      const buf = Buffer.from(await imgRes.arrayBuffer());
      if (buf.length > 500 && buf.length < 5 * 1024 * 1024) {
        const form = new FormData();
        form.append('messaging_product', 'whatsapp');
        form.append('file', new Blob([buf], { type: mimeType }), `techla-image.${ext}`);

        const upRes = await fetch(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(waConfig.phoneNumberId)}/media`,
          {
            method: 'POST',
            headers: { Authorization: `Bearer ${waConfig.accessToken}` },
            body: form,
            signal: AbortSignal.timeout(10000),
          }
        );
        const upData = await upRes.json();
        if (upRes.ok && upData.id) {
          const sendRes = await fetch(
            `https://graph.facebook.com/v21.0/${encodeURIComponent(waConfig.phoneNumberId)}/messages`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${waConfig.accessToken}`,
              },
              body: JSON.stringify({
                messaging_product: 'whatsapp',
                to: toPhone,
                type: 'image',
                image: { id: upData.id, caption: cleanCaption },
              }),
              signal: AbortSignal.timeout(8000),
            }
          );
          if (sendRes.ok) return true;
        }
      }
    }
  } catch (e) {
    console.warn('[WhatsApp AI] Media upload image fallback:', e.message);
  }

  // Method 2 (Fallback): Direct HTTPS link
  const res = await fetch(
    `https://graph.facebook.com/v21.0/${encodeURIComponent(waConfig.phoneNumberId)}/messages`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${waConfig.accessToken}`,
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: toPhone,
        type: 'image',
        image: { link: imageUrl, caption: cleanCaption },
      }),
      signal: AbortSignal.timeout(8000),
    }
  );
  return res.ok;
};

const downloadWhatsAppMedia = async (waConfig, mediaId) => {
  const metaRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(mediaId)}`, {
    headers: { Authorization: `Bearer ${waConfig.accessToken}` },
  });
  if (!metaRes.ok) return null;
  const metaData = await metaRes.json();
  if (!metaData.url) return null;

  const binRes = await fetch(metaData.url, {
    headers: { Authorization: `Bearer ${waConfig.accessToken}` },
  });
  if (!binRes.ok) return null;
  const arrBuf = await binRes.arrayBuffer();
  const buf = Buffer.from(arrBuf);
  if (buf.length > 6 * 1024 * 1024) return null; // safety cap 6MB
  return {
    base64: buf.toString('base64'),
    mimeType: String(metaData.mime_type || 'audio/ogg').split(';')[0].trim(),
  };
};

/**
 * 100% Free Sri Lankan Neural Voice Note Reply (Microsoft Edge Neural si-LK-ThiliniNeural -> Meta Media Upload)
 * Automatically falls back to Google TTS if msedge-tts is not installed yet on the server.
 */
const synthesizeVoiceMp3 = async (text) => {
  const clean = String(text || '').replace(/[*_~`#]/g, '').replace(/https?:\/\/\S+/g, '').trim().slice(0, 320);
  if (!clean) return null;
  const isSinhala = /[\u0D80-\u0DFF]/.test(clean);
  const isTamil = /[\u0B80-\u0BFF]/.test(clean);

  // Primary: Microsoft Edge Neural Male Voice (100% FREE — Sri Lankan Sinhala, Sri Lankan Tamil, or English Male!)
  if (MsEdgeTTS && OUTPUT_FORMAT) {
    let tts = null;
    try {
      tts = new MsEdgeTTS();
      const voiceName = isSinhala ? 'si-LK-SameeraNeural' : isTamil ? 'ta-LK-KumarNeural' : 'en-US-GuyNeural';
      await Promise.race([
        (async () => {
          await tts.setMetadata(voiceName, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
        })(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Edge TTS metadata timeout')), 6000)),
      ]);
      const { audioStream } = tts.toStream(clean);
      const chunks = [];
      await Promise.race([
        (async () => {
          for await (const chunk of audioStream) chunks.push(chunk);
        })(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Edge TTS stream timeout')), 8000)),
      ]);
      const buf = Buffer.concat(chunks);
      if (buf.length > 500) return buf;
    } catch (e) {
      console.warn('[WhatsApp AI] Edge Neural TTS fallback:', e.message);
    } finally {
      try { if (tts && typeof tts.close === 'function') tts.close(); } catch {}
    }
  }

  // Fallback: Google TTS
  try {
    const tl = isSinhala ? 'si' : isTamil ? 'ta' : 'en';
    const ttsRes = await fetch(
      `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${tl}&q=${encodeURIComponent(clean.slice(0, 190))}`,
      { headers: { 'User-Agent': 'Mozilla/5.0' } }
    );
    if (!ttsRes.ok) return null;
    const buf = Buffer.from(await ttsRes.arrayBuffer());
    return buf.length > 500 ? buf : null;
  } catch {
    return null;
  }
};

const sendWhatsAppVoiceNote = async (waConfig, toPhone, spokenText) => {
  try {
    if (!waConfig.phoneNumberId || !waConfig.accessToken) return false;
    const mp3Buf = await synthesizeVoiceMp3(spokenText);
    if (!mp3Buf) return false;

    const form = new FormData();
    form.append('messaging_product', 'whatsapp');
    form.append('file', new Blob([mp3Buf], { type: 'audio/mpeg' }), 'techla-reply.mp3');

    const uploadRes = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(waConfig.phoneNumberId)}/media`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${waConfig.accessToken}` },
        body: form,
      }
    );
    const uploadData = await uploadRes.json();
    if (!uploadRes.ok || !uploadData.id) return false;

    const sendRes = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(waConfig.phoneNumberId)}/messages`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${waConfig.accessToken}`,
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: toPhone,
          type: 'audio',
          audio: { id: uploadData.id },
        }),
      }
    );
    return sendRes.ok;
  } catch (err) {
    console.warn('[WhatsApp AI] Voice note TTS skipped:', err.message);
    return false;
  }
};

/**
 * Meta WhatsApp Cloud API Webhook Verification (GET /api/whatsapp/webhook)
 */
exports.verifyWebhook = async (req, res) => {
  try {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];
    const cfg = await loadWaConfig();

    if (mode === 'subscribe' && token && token === cfg.verifyToken) {
      return res.status(200).send(challenge);
    }
    return res.sendStatus(403);
  } catch {
    return res.sendStatus(500);
  }
};

/**
 * Meta WhatsApp Cloud API Incoming Message Webhook (POST /api/whatsapp/webhook)
 */
exports.receiveWebhook = async (req, res) => {
  // Keep cPanel Phusion Passenger worker alive while processing (Meta allows up to 15s; safety ACK at 12s)
  let acked = false;
  const sendAck = () => {
    if (!acked && !res.headersSent) {
      acked = true;
      res.sendStatus(200);
    }
  };
  const safetyTimer = setTimeout(sendAck, 12000);

  try {
    const body = req.body || {};
    const entry = body.entry?.[0];
    const change = entry?.changes?.[0];
    const value = change?.value;
    const msg = value?.messages?.[0];
    if (!msg || !msg.from) return;

    const waConfig = await loadWaConfig();
    if (!waConfig.enabled) return;

    const apiKey = await getGeminiApiKey();
    if (!apiKey) {
      console.warn('[WhatsApp AI] Missing Gemini API Key — skipping auto-reply');
      return;
    }

    const fromPhone = String(msg.from).trim();
    const incomingPhoneNumberId = String(value?.metadata?.phone_number_id || '').trim();
    const effectiveWaConfig = incomingPhoneNumberId
      ? { ...waConfig, phoneNumberId: incomingPhoneNumberId }
      : waConfig;
    const contactName = value?.contacts?.[0]?.profile?.name || 'WhatsApp Customer';
    const msgType = msg.type;

    let userMessageText = '';
    let audioBase64 = null;
    let audioMimeType = null;

    if (msgType === 'text') {
      userMessageText = String(msg.text?.body || '').trim();
    } else if (msgType === 'audio' && msg.audio?.id) {
      const media = await downloadWhatsAppMedia(effectiveWaConfig, msg.audio.id);
      if (media) {
        audioBase64 = media.base64;
        audioMimeType = media.mimeType;
      } else {
        await sendWhatsAppText(effectiveWaConfig, fromPhone, 'Sorry, voice note eka download karanna bari una. Poddak text ekakin ewanna puluwanda?');
        return;
      }
    } else if (msgType === 'image' && msg.image?.id) {
      // Customer uploaded a Bank Deposit Slip or LankaQR Payment Screenshot!
      const slipMedia = await downloadWhatsAppMedia(effectiveWaConfig, msg.image.id);
      if (slipMedia) {
        const sessions = await loadSessions();
        const existingSession = sessions.find((s) => s.phone === fromPhone);
        const last9 = fromPhone.replace(/\D/g, '').slice(-9);
        const imgCaption = String(msg.image?.caption || '').trim();
        const captionIdMatch = imgCaption.match(/#?([a-f0-9]{6,8})\b/i);
        const storeCtx = await getStoreContext(waConfig);

        // CASE A: Customer has a PENDING PREPAID ORDER waiting for payment slip (Bank / LankaQR on WhatsApp)
        if (existingSession?.pendingPrepaidOrder && !captionIdMatch) {
          const pending = existingSession.pendingPrepaidOrder;
          const virtualOrder = {
            totalAmount: pending.totalAmount,
            customerName: pending.customerName,
            customerPhone: pending.customerPhone,
            shippingAddress: pending.deliveryAddress,
          };

          const slipBufForHash = Buffer.from(slipMedia.base64, 'base64');
          const slipHash = crypto.createHash('sha256').update(slipBufForHash).digest('hex');

          // LAYER 1 REPLAY BLOCK: Reject exact duplicate slip image BEFORE calling AI!
          const dupByImage = await findDuplicateSlip(slipHash, '');
          if (dupByImage) {
            await sendWhatsAppText(
              effectiveWaConfig,
              fromPhone,
              `⚠️ Me payment slip eka kalin order ekakata (${dupByImage.orderId || 'previous order'}) danatamath use karala thiyana slip ekak!\n\nAluth order eka confirm karanna aluthin payment karapu *fresh receipt screenshot* ekak ewanna.`
            );
            return;
          }

          const slipCheck = await verifyPaymentSlipWithAI(
            apiKey,
            slipMedia.base64,
            slipMedia.mimeType,
            virtualOrder,
            storeCtx
          );

          // LAYER 2 REPLAY BLOCK: Reject reused Bank Transaction Reference No even if re-screenshot!
          const dupByRef = slipCheck.detectedRefNo ? await findDuplicateSlip('', slipCheck.detectedRefNo) : null;
          if (dupByRef) {
            slipCheck.verdict = 'FAKE_OR_NOT_RECEIPT';
            slipCheck.reason = `Duplicate Bank Reference (${slipCheck.detectedRefNo}) already used on order ${dupByRef.orderId || 'earlier'}`;
          }

          // STRICT FAIL-CLOSED GATE: ONLY auto-place Order & send Track Number if AI explicitly verifies LIKELY_GENUINE, recent date (<= 2 days), matching amount, and non-duplicate!
          const isAutoApproved =
            slipCheck.isPaymentReceipt === true &&
            slipCheck.verdict === 'LIKELY_GENUINE' &&
            slipCheck.amountMatches !== false &&
            slipCheck.dateIsRecent !== false &&
            !dupByRef;

          if (!isAutoApproved) {
            await sendWhatsAppText(
              effectiveWaConfig,
              fromPhone,
              `⚠️ Ewapu photo eka valid payment receipt ekak widiyata auto-verify karanna bari una (${slipCheck.reason}).\n\nOrder eka confirm karanna *LKR ${Number(pending.totalAmount || 0).toLocaleString('en-US')}* gewapu clear Bank / LankaQR payment receipt screenshot ekak ewanna — naththam ape team eka (+94 75 640 4100) manually check karala confirm karannam!`
            );

            const failSafeCaption = [
              `🚨 *AI FLAGGED / REJECTED SLIP (MANUAL CHECK)*`,
              `📝 AI Reason: ${slipCheck.reason}`,
              `⚠️ Order NOT auto-placed yet — if this slip is genuine, verify in bank app & contact customer!`,
              ``,
              `📦 Item: ${pending.quantity || 1}× ${pending.productTitle}`,
              `💰 Expected: *LKR ${Number(pending.totalAmount || 0).toLocaleString('en-US')}*`,
              `👤 Customer: ${pending.customerName}`,
              `📞 Phone: ${pending.customerPhone}`,
              `📍 Address: ${pending.deliveryAddress}`,
            ].join('\n');

            const slipBuf = Buffer.from(slipMedia.base64, 'base64');
            const adminPhones = Array.isArray(waConfig.adminForwardPhones) && waConfig.adminForwardPhones.length > 0
              ? waConfig.adminForwardPhones
              : ['94768427412', '94756404100'];
            for (const adminNum of adminPhones) {
              const cleanAdmin = String(adminNum || '').replace(/\D/g, '');
              if (!cleanAdmin) continue;
              const ok = await sendWhatsAppImageBuffer(effectiveWaConfig, cleanAdmin, slipBuf, slipMedia.mimeType, failSafeCaption);
              if (!ok) await sendWhatsAppText(effectiveWaConfig, cleanAdmin, failSafeCaption).catch(() => {});
            }
            if (waConfig.notifyTelegramOnOrder) {
              try {
                const rec = await prisma.category.findUnique({ where: { slug: TWO_FA_CONFIG_SLUG } });
                const botToken = String(rec?.columns?.telegramBotToken || '').trim();
                const phones = Array.isArray(rec?.columns?.adminPhones) ? rec.columns.adminPhones : [];
                for (const entry of phones) {
                  const chatId = String(entry?.telegramChatId || entry?.callMeBotKey || '').trim();
                  if (!/^-?\d{5,20}$/.test(chatId) || !botToken) continue;
                  const tgForm = new FormData();
                  tgForm.append('chat_id', chatId);
                  tgForm.append('caption', failSafeCaption.replace(/\*/g, '').slice(0, 1000));
                  tgForm.append('photo', new Blob([slipBuf], { type: slipMedia.mimeType || 'image/jpeg' }), 'flagged-slip.jpg');
                  await fetch(`https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendPhoto`, {
                    method: 'POST',
                    body: tgForm,
                    signal: AbortSignal.timeout(8000),
                  }).catch(() => {});
                }
              } catch {
                // ignore
              }
            }
            return;
          }

          // Slip passed AI check -> NOW create the REAL Order in PostgreSQL!
          const created = await createConfirmedOrderFromAI(pending, storeCtx, fromPhone);
          if (created) {
            // ZERO DB IMAGE BLOAT: Do NOT store heavy Base64 slip images in PostgreSQL!
            // Full slip photo is forwarded directly to Admin WhatsApp (0768427412 / 0756404100) & Telegram!
            const receiptValue = slipCheck.detectedRefNo
              ? `Ref: ${slipCheck.detectedRefNo} (${slipCheck.detectedBank || 'WhatsApp Slip — Sent to Admin WA & Telegram'})`
              : `WhatsApp Slip Sent to Admin WA & Telegram (${new Date().toLocaleString('en-LK', { timeZone: 'Asia/Colombo' })})`;

            const nextPaymentStatus = slipCheck.verdict === 'LIKELY_GENUINE' ? 'ai_verified_slip' : 'slip_flagged';
            const aiNoteTag = `AI Slip: ${slipCheck.verdict}${slipCheck.detectedAmount ? ` (LKR ${slipCheck.detectedAmount})` : ''}${slipCheck.detectedRefNo ? ` Ref:${slipCheck.detectedRefNo}` : ''} — ${slipCheck.reason}`;

            await prisma.order.update({
              where: { id: created.order.id },
              data: {
                paymentReceipt: receiptValue,
                paymentStatus: nextPaymentStatus,
                notes: `${created.order.notes || ''} | ${aiNoteTag}`.replace(/^\s*\|\s*/, '').slice(0, 900),
              },
            });

            // Clear pendingPrepaidOrder, record used slip hash+refNo (prevents reuse!), & store confirmed order ID
            await recordUsedSlip({ hash: slipHash, refNo: slipCheck.detectedRefNo, orderId: created.shortId }).catch(() => {});
            existingSession.pendingPrepaidOrder = null;
            existingSession.lastOrderId = created.shortId;
            existingSession.lastOrderFullId = created.order.id;
            existingSession.updatedAt = new Date().toISOString();
            await saveSessions(sessions);

            // 1. Send Branded TECHLA Logo + Order Confirmed Receipt + Track ID to Customer!
            const customerConfirmedCaption = [
              `✅ *Payment Verified & Order Confirmed — TECHLA (PVT) LTD*`,
              `📦 *Order Track Number:* *${created.shortId}*`,
              slipCheck.detectedRefNo ? `🔢 Bank Ref: *${slipCheck.detectedRefNo}*` : null,
              ``,
              `🛒 ${pending.quantity || 1}× ${created.product.title} — LKR ${(Number(created.product.price) * (pending.quantity || 1)).toLocaleString('en-US')}`,
              `🚚 Delivery (${storeCtx.courierName}) — LKR ${Number(created.deliveryFee || 0).toLocaleString('en-US')}`,
              `💰 *Total Paid: LKR ${Number(created.order.totalAmount || 0).toLocaleString('en-US')}*`,
              ``,
              `👤 ${created.order.customerName} | 📞 ${created.order.customerPhone}`,
              `📍 ${created.order.shippingAddress}`,
              `💳 Payment: ${created.paymentMethod === 'lankaqr' ? 'LANKAQR (SLIP ATTACHED)' : 'BANK TRANSFER (SLIP ATTACHED)'}`,
              ``,
              `🔎 *Track Order Live:* https://techla.lk/track-order`,
            ].filter(Boolean).join('\n');

            const sentCard = await sendWhatsAppImage(effectiveWaConfig, fromPhone, 'https://techla.lk/logo.png', customerConfirmedCaption);
            if (!sentCard) await sendWhatsAppText(effectiveWaConfig, fromPhone, customerConfirmedCaption);

            // 2. Forward Slip Photo + Full Order Details + AI Verdict to BOTH Admin Numbers (0768427412 & 0756404100) + Telegram!
            const verdictBadge =
              slipCheck.verdict === 'LIKELY_GENUINE'
                ? '✅ AI CHECK: LIKELY GENUINE'
                : '⚠️ AI CHECK: SUSPICIOUS — VERIFY IN BANK APP';

            const adminSlipCaption = [
              `🧾 *NEW PAID ORDER CONFIRMED — ${created.shortId}*`,
              `${verdictBadge}`,
              `📝 ${slipCheck.reason}`,
              ``,
              `💰 Expected: *LKR ${Number(created.order.totalAmount || 0).toLocaleString('en-US')}*${slipCheck.detectedAmount !== null ? ` | On Slip: *LKR ${Number(slipCheck.detectedAmount).toLocaleString('en-US')}*` : ''}`,
              slipCheck.detectedBank ? `🏦 Bank/App: ${slipCheck.detectedBank}` : null,
              slipCheck.detectedRefNo ? `🔢 Ref No: ${slipCheck.detectedRefNo}` : null,
              slipCheck.detectedRecipient ? `🏷️ Recipient: ${slipCheck.detectedRecipient}` : null,
              ``,
              `📦 Item: ${pending.quantity || 1}× ${created.product.title}`,
              `👤 Customer: ${created.order.customerName}`,
              `📞 Phone: ${created.order.customerPhone}`,
              `📍 Address: ${created.order.shippingAddress}`,
              `💳 Method: ${String(created.order.paymentMethod || '').toUpperCase()}`,
              ``,
              `🔗 Admin Orders: https://techla.lk/admin`,
              `🔎 Track Link: https://techla.lk/track-order`,
            ].filter(Boolean).join('\n');

            const slipBuffer = Buffer.from(slipMedia.base64, 'base64');
            const adminPhones = Array.isArray(waConfig.adminForwardPhones) && waConfig.adminForwardPhones.length > 0
              ? waConfig.adminForwardPhones
              : ['94768427412', '94756404100'];

            for (const adminNum of adminPhones) {
              const cleanAdmin = String(adminNum || '').replace(/\D/g, '');
              if (!cleanAdmin) continue;
              const sentImg = await sendWhatsAppImageBuffer(effectiveWaConfig, cleanAdmin, slipBuffer, slipMedia.mimeType, adminSlipCaption);
              if (!sentImg) await sendWhatsAppText(effectiveWaConfig, cleanAdmin, adminSlipCaption).catch(() => {});
            }

            if (waConfig.notifyTelegramOnOrder) {
              try {
                const rec = await prisma.category.findUnique({ where: { slug: TWO_FA_CONFIG_SLUG } });
                const botToken = String(rec?.columns?.telegramBotToken || '').trim();
                const phones = Array.isArray(rec?.columns?.adminPhones) ? rec.columns.adminPhones : [];
                for (const entry of phones) {
                  const chatId = String(entry?.telegramChatId || entry?.callMeBotKey || '').trim();
                  if (!/^-?\d{5,20}$/.test(chatId) || !botToken) continue;
                  const tgForm = new FormData();
                  tgForm.append('chat_id', chatId);
                  tgForm.append('caption', adminSlipCaption.replace(/\*/g, '').slice(0, 1000));
                  tgForm.append('photo', new Blob([slipBuffer], { type: slipMedia.mimeType || 'image/jpeg' }), 'slip.jpg');
                  await fetch(`https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendPhoto`, {
                    method: 'POST',
                    body: tgForm,
                    signal: AbortSignal.timeout(8000),
                  }).catch(() => {});
                }
              } catch {
                // ignore
              }
            }
            return;
          }
        }

        // CASE B: Existing Website Order (or already-placed order) — attach slip directly to existing Order!
        let targetOrder = null;
        if (captionIdMatch) {
          targetOrder = await prisma.order.findFirst({
            where: { id: { startsWith: captionIdMatch[1].toLowerCase() } },
            include: { items: true },
            orderBy: { createdAt: 'desc' },
          });
        }
        if (!targetOrder && existingSession?.lastOrderFullId) {
          targetOrder = await prisma.order.findUnique({
            where: { id: existingSession.lastOrderFullId },
            include: { items: true },
          });
        }
        if (!targetOrder && last9.length >= 9) {
          const recentOrders = await prisma.order.findMany({
            orderBy: { createdAt: 'desc' },
            include: { items: true },
            take: 50,
          });
          targetOrder = recentOrders.find(
            (o) => String(o.customerPhone || '').replace(/\D/g, '').slice(-9) === last9
          );
        }

        if (targetOrder) {
          const slipCheck = await verifyPaymentSlipWithAI(
            apiKey,
            slipMedia.base64,
            slipMedia.mimeType,
            targetOrder,
            storeCtx
          );

          const shortId = '#' + targetOrder.id.slice(0, 8).toUpperCase();
          const verdictBadge =
            slipCheck.verdict === 'LIKELY_GENUINE'
              ? '✅ AI CHECK: LIKELY GENUINE'
              : slipCheck.verdict === 'FAKE_OR_NOT_RECEIPT'
              ? '🚨 AI CHECK: FAKE / NOT A VALID RECEIPT'
              : '⚠️ AI CHECK: SUSPICIOUS — VERIFY IN BANK APP';

          const itemsSummary = Array.isArray(targetOrder.items) && targetOrder.items.length > 0
            ? targetOrder.items.map((it) => `${it.quantity}× ${it.title} (LKR ${Number(it.price * it.quantity).toLocaleString('en-US')})`).join(', ')
            : 'Order Items';

          // ZERO DB IMAGE BLOAT: Do NOT store heavy Base64 slip images in PostgreSQL!
          // Full slip photo is forwarded directly to Admin WhatsApp (0768427412 / 0756404100) & Telegram!
          const receiptValue = slipCheck.detectedRefNo
            ? `Ref: ${slipCheck.detectedRefNo} (${slipCheck.detectedBank || 'WhatsApp Slip — Sent to Admin WA & Telegram'})`
            : `WhatsApp Slip Sent to Admin WA & Telegram (${new Date().toLocaleString('en-LK', { timeZone: 'Asia/Colombo' })})`;

          const nextPaymentStatus =
            slipCheck.verdict === 'LIKELY_GENUINE'
              ? 'ai_verified_slip'
              : slipCheck.verdict === 'FAKE_OR_NOT_RECEIPT'
              ? 'slip_rejected'
              : 'slip_flagged';

          const aiNoteTag = `AI Slip: ${slipCheck.verdict}${slipCheck.detectedAmount ? ` (LKR ${slipCheck.detectedAmount})` : ''}${slipCheck.detectedRefNo ? ` Ref:${slipCheck.detectedRefNo}` : ''} — ${slipCheck.reason}`;

          await prisma.order.update({
            where: { id: targetOrder.id },
            data: {
              paymentReceipt: receiptValue,
              paymentStatus: nextPaymentStatus,
              notes: `${targetOrder.notes || ''} | ${aiNoteTag}`.replace(/^\s*\|\s*/, '').slice(0, 900),
            },
          });

          // 1. Reply to Customer based on AI Fraud Verification (with Order Track ID & Direct Track Link!)
          if (slipCheck.verdict === 'FAKE_OR_NOT_RECEIPT') {
            await sendWhatsAppText(
              effectiveWaConfig,
              fromPhone,
              `⚠️ Ewapu image eka valid bank transfer / LankaQR payment receipt ekak widiyata penne na (${slipCheck.reason}).\n\nOrder *${shortId}* (Total: *LKR ${Number(targetOrder.totalAmount || 0).toLocaleString('en-US')}*) confirm karanna hariyata payment karapu clear receipt screenshot ekak ewanna!`
            );
          } else {
            await sendWhatsAppText(
              effectiveWaConfig,
              fromPhone,
              `✅ Payment receipt eka labuna! Eka oyage website Order *${shortId}* ekata attach karala update kara.${slipCheck.detectedRefNo ? `\n🔢 Bank Ref: *${slipCheck.detectedRefNo}*` : ''}\n\n📦 *Order Track Number:* *${shortId}*\n🔎 *Track Order Live:* https://techla.lk/track-order\n\nApe team eka final check eka karala Pronto Lanka courier eken ikmaninma dispatch karannam!`
            );
          }

          // 2. Forward Slip Image + Full Order Details + AI Fraud Verdict + Direct Links to BOTH Main Admin Numbers (0768427412 & 0756404100)
          const adminSlipCaption = [
            `🧾 *PAYMENT SLIP RECEIVED — ${shortId}*`,
            `${verdictBadge}`,
            `📝 ${slipCheck.reason}`,
            ``,
            `💰 Expected: *LKR ${Number(targetOrder.totalAmount || 0).toLocaleString('en-US')}*${slipCheck.detectedAmount !== null ? ` | On Slip: *LKR ${Number(slipCheck.detectedAmount).toLocaleString('en-US')}*` : ''}`,
            slipCheck.detectedBank ? `🏦 Bank/App: ${slipCheck.detectedBank}` : null,
            slipCheck.detectedRefNo ? `🔢 Ref No: ${slipCheck.detectedRefNo}` : null,
            slipCheck.detectedRecipient ? `🏷️ Recipient: ${slipCheck.detectedRecipient}` : null,
            ``,
            `📦 Items: ${itemsSummary}`,
            `👤 Customer: ${targetOrder.customerName}`,
            `📞 Phone: ${targetOrder.customerPhone}`,
            `📍 Address: ${targetOrder.shippingAddress}`,
            `💳 Method: ${String(targetOrder.paymentMethod || '').toUpperCase()}`,
            ``,
            `🔗 Admin Orders: https://techla.lk/admin`,
            `🔎 Track Link: https://techla.lk/track-order`,
          ].filter(Boolean).join('\n');

          const slipBuffer = Buffer.from(slipMedia.base64, 'base64');
          const adminPhones = Array.isArray(waConfig.adminForwardPhones) && waConfig.adminForwardPhones.length > 0
            ? waConfig.adminForwardPhones
            : ['94768427412', '94756404100'];

          for (const adminNum of adminPhones) {
            const cleanAdmin = String(adminNum || '').replace(/\D/g, '');
            if (!cleanAdmin) continue;
            const sentImg = await sendWhatsAppImageBuffer(
              effectiveWaConfig,
              cleanAdmin,
              slipBuffer,
              slipMedia.mimeType,
              adminSlipCaption
            );
            if (!sentImg) {
              await sendWhatsAppText(effectiveWaConfig, cleanAdmin, adminSlipCaption).catch(() => {});
            }
          }

          // 3. Also send instant Telegram Alert (24/7 guaranteed backup even outside Meta 24h window!)
          if (waConfig.notifyTelegramOnOrder) {
            try {
              const rec = await prisma.category.findUnique({ where: { slug: TWO_FA_CONFIG_SLUG } });
              const botToken = String(rec?.columns?.telegramBotToken || '').trim();
              const phones = Array.isArray(rec?.columns?.adminPhones) ? rec.columns.adminPhones : [];
              for (const entry of phones) {
                const chatId = String(entry?.telegramChatId || entry?.callMeBotKey || '').trim();
                if (!/^-?\d{5,20}$/.test(chatId) || !botToken) continue;
                // Send actual slip photo + full caption to Telegram too!
                const tgForm = new FormData();
                tgForm.append('chat_id', chatId);
                tgForm.append('caption', adminSlipCaption.replace(/\*/g, '').slice(0, 1000));
                tgForm.append('photo', new Blob([slipBuffer], { type: slipMedia.mimeType || 'image/jpeg' }), 'slip.jpg');
                await fetch(`https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendPhoto`, {
                  method: 'POST',
                  body: tgForm,
                  signal: AbortSignal.timeout(8000),
                }).catch(() => {});
              }
            } catch {
              // ignore
            }
          }
          return;
        }
      }
      await sendWhatsAppText(
        effectiveWaConfig,
        fromPhone,
        'Payment slip / photo eka labuna! Oyage Order ID eka (e.g. #A1B2C3D4) hari order karanna ona product eka hari ewanna — ape team eka ikmaninma check karannam.'
      );
      return;
    } else if (msgType === 'interactive') {
      userMessageText = msg.interactive?.button_reply?.title || msg.interactive?.list_reply?.title || '';
    } else {
      return; // Ignore non-text/audio status pings
    }

    if (!userMessageText && !audioBase64) return;

    const sessions = await loadSessions();
    let session = sessions.find((s) => s.phone === fromPhone);
    if (!session) {
      session = {
        phone: fromPhone,
        customerName: contactName,
        messages: [],
        lastOrderId: null,
        updatedAt: new Date().toISOString(),
      };
      sessions.unshift(session);
    }

    const storeCtx = await getStoreContext(waConfig);
    const aiRes = await runTechlaSalesAI({
      apiKey,
      waConfig,
      storeCtx,
      history: session.messages,
      userMessageText,
      audioBase64,
      audioMimeType,
      customerPhone: fromPhone,
    });

    const userDisplayText = audioBase64
      ? `🎤 [Voice Note] ${aiRes.transcript || '(Sinhala/English Audio)'}`
      : userMessageText;

    let finalReplyText = aiRes.replyText;
    let createdOrderInfo = null;
    let awaitingPaymentSlipMethod = null; // 'bank' | 'lankaqr'
    let awaitingPaymentTotal = 0;

    if (aiRes.createOrder && (aiRes.createOrder.productId || aiRes.createOrder.productTitle)) {
      const chosenPm = String(aiRes.createOrder.paymentMethod || 'cod').toLowerCase();

      if (chosenPm === 'bank' || chosenPm === 'lankaqr') {
        // PREPAID PAYMENT-FIRST GATE: Do NOT create DB order until customer actually pays & sends valid receipt!
        let prod = null;
        if (aiRes.createOrder.productId) {
          prod = await prisma.product.findUnique({
            where: { id: String(aiRes.createOrder.productId).trim() },
            select: { id: true, title: true, price: true },
          });
        }
        if (!prod && aiRes.createOrder.productTitle) {
          prod = await prisma.product.findFirst({
            where: { inStock: true, title: { contains: String(aiRes.createOrder.productTitle).slice(0, 35), mode: 'insensitive' } },
            select: { id: true, title: true, price: true },
          });
        }

        if (prod) {
          const qty = Math.max(1, Math.min(20, parseInt(aiRes.createOrder.quantity, 10) || 1));
          const itemSubtotal = Number(prod.price || 0) * qty;
          const totalAmount = itemSubtotal + Number(storeCtx.deliveryFee || 0);
          awaitingPaymentSlipMethod = chosenPm;
          awaitingPaymentTotal = totalAmount;

          session.pendingPrepaidOrder = {
            productId: prod.id,
            productTitle: prod.title,
            quantity: qty,
            customerName: String(aiRes.createOrder.customerName || contactName || 'WhatsApp Customer').trim(),
            customerPhone: String(aiRes.createOrder.customerPhone || fromPhone).trim(),
            deliveryAddress: String(aiRes.createOrder.deliveryAddress || 'Sri Lanka').trim(),
            paymentMethod: chosenPm,
            totalAmount,
          };

          if (chosenPm === 'bank') {
            const bankLines = (storeCtx.bankAccounts || []).map(
              (b) => `🏦 *${b.bankName}*\n   Acc No: \`${b.accountNumber}\`\n   Name: ${b.accountName}${b.branchName ? `\n   Branch: ${b.branchName}` : ''}`
            );
            finalReplyText = [
              `📋 *Order Summary (Waiting for Payment Slip)*`,
              `📦 ${qty}× ${prod.title} — LKR ${itemSubtotal.toLocaleString('en-US')}`,
              `🚚 Delivery (${storeCtx.courierName}) — LKR ${Number(storeCtx.deliveryFee || 0).toLocaleString('en-US')}`,
              `💰 *Total Payable: LKR ${totalAmount.toLocaleString('en-US')}*`,
              ``,
              `💳 *Official Bank Transfer Details:*`,
              ...bankLines,
              ``,
              `📸 Transfer karala *Bank Slip / Screenshot* eka me chat ekatama ewanna — receipt eka verify karapu gaman oyage order eka confirm karala *Order Track Number* eka ewannam!`,
            ].join('\n');
          } else {
            finalReplyText = [
              `📋 *Order Summary (Waiting for LankaQR Payment)*`,
              `📦 ${qty}× ${prod.title} — LKR ${itemSubtotal.toLocaleString('en-US')}`,
              `🚚 Delivery (${storeCtx.courierName}) — LKR ${Number(storeCtx.deliveryFee || 0).toLocaleString('en-US')}`,
              `💰 *Total Payable: LKR ${totalAmount.toLocaleString('en-US')}*`,
              ``,
              `📱 Yata thiyana *TECHLA Official LankaQR* eka scan karala *LKR ${totalAmount.toLocaleString('en-US')}* gewala *Payment Screenshot* eka me chat ekatama ewanna — receipt eka verify karapu gaman oyage order eka confirm karala *Order Track Number* eka ewannam!`,
            ].join('\n');
          }
        }
      } else {
        // COD (or Koko) -> Confirm & save Order immediately!
        createdOrderInfo = await createConfirmedOrderFromAI(aiRes.createOrder, storeCtx, fromPhone);
        if (createdOrderInfo) {
          finalReplyText = `${aiRes.replyText}\n\n${createdOrderInfo.receiptText}`;
          session.lastOrderId = createdOrderInfo.shortId;
          session.lastOrderFullId = createdOrderInfo.order.id;
          session.pendingPrepaidOrder = null;
          if (waConfig.notifyTelegramOnOrder) {
            notifyTelegramAdmins(createdOrderInfo.order, createdOrderInfo.product.title, createdOrderInfo.deliveryFee);
          }
        }
      }
    }

    // Send WhatsApp reply from the EXACT TECHLA number that received the customer's message!
    if (createdOrderInfo) {
      // Send Branded TECHLA Logo Image WITH the Order Confirmed Receipt as caption
      const sentLogoCard = await sendWhatsAppImage(
        effectiveWaConfig,
        fromPhone,
        'https://techla.lk/logo.png',
        finalReplyText
      );
      if (!sentLogoCard) {
        await sendWhatsAppText(effectiveWaConfig, fromPhone, finalReplyText);
      }
    } else if (awaitingPaymentSlipMethod === 'lankaqr') {
      // Send Summary + Official LankaQR image immediately (Order NOT placed in DB until slip is verified!)
      await sendWhatsAppText(effectiveWaConfig, fromPhone, finalReplyText);
      await sendWhatsAppImage(
        effectiveWaConfig,
        fromPhone,
        'https://techla.lk/lanka-qr.jpg',
        `TECHLA (PVT) LTD — Official LankaQR\nTotal Payable: LKR ${awaitingPaymentTotal.toLocaleString('en-US')}\nScan with any SL Bank App & send your payment screenshot here to confirm your order!`
      );
    } else {
      await sendWhatsAppText(effectiveWaConfig, fromPhone, finalReplyText);
      // If customer explicitly asks for the QR code in a follow-up message (e.g. "payment karanna qr eka danna"), send the Official LankaQR image!
      if (/\bqr\b|lanka\s*qr/i.test(userMessageText)) {
        await sendWhatsAppImage(
          effectiveWaConfig,
          fromPhone,
          'https://techla.lk/lanka-qr.jpg',
          `TECHLA (PVT) LTD — Official LankaQR${session.lastOrderId ? ` (Order ${session.lastOrderId})` : ''}\nScan with any Sri Lankan Bank App & reply with your payment screenshot here!`
        );
      }
    }

    const now = new Date().toISOString();
    session.customerName = contactName;
    session.updatedAt = now;
    session.messages.push(
      { role: 'user', text: userDisplayText, at: now },
      { role: 'ai', text: finalReplyText, at: now, orderId: createdOrderInfo?.shortId || null }
    );

    // Save session BEFORE optional voice note so DB is always updated even if TTS times out
    const reordered = [session, ...sessions.filter((s) => s.phone !== fromPhone)];
    await saveSessions(reordered);

    if (waConfig.voiceReplyEnabled && (aiRes.voiceText || aiRes.replyText)) {
      await sendWhatsAppVoiceNote(effectiveWaConfig, fromPhone, aiRes.voiceText || aiRes.replyText);
    }
  } catch (err) {
    console.error('[WhatsApp AI] Webhook processing error:', err);
  } finally {
    clearTimeout(safetyTimer);
    sendAck();
  }
};

/**
 * Admin: Get WhatsApp AI Config (Access Token Masked)
 */
exports.getWhatsAppConfig = async (req, res) => {
  try {
    const cfg = await loadWaConfig();
    const geminiKey = await getGeminiApiKey();
    res.json({
      enabled: Boolean(cfg.enabled),
      phoneNumberId: cfg.phoneNumberId || '',
      hasAccessToken: Boolean(cfg.accessToken),
      accessTokenMasked: maskSecret(cfg.accessToken),
      verifyToken: cfg.verifyToken,
      voiceReplyEnabled: Boolean(cfg.voiceReplyEnabled),
      notifyTelegramOnOrder: Boolean(cfg.notifyTelegramOnOrder),
      defaultDeliveryFee: Number(cfg.defaultDeliveryFee || 500),
      courierName: cfg.courierName || 'Pronto Lanka',
      storeGreeting: cfg.storeGreeting || DEFAULT_WA_CONFIG.storeGreeting,
      customInstructions: cfg.customInstructions || '',
      hasGeminiKey: Boolean(geminiKey),
      hasNeuralVoice: Boolean(MsEdgeTTS),
    });
  } catch (err) {
    console.error('getWhatsAppConfig error:', err);
    res.status(500).json({ error: 'Failed to load WhatsApp AI configuration' });
  }
};

/**
 * Admin: Update WhatsApp AI Config
 */
exports.updateWhatsAppConfig = async (req, res) => {
  try {
    const existing = await loadWaConfig();
    const body = req.body || {};

    const nextAccessToken =
      body.accessToken === undefined || isMaskedValue(body.accessToken)
        ? existing.accessToken
        : String(body.accessToken).trim();

    const nextCfg = {
      ...existing,
      enabled: body.enabled !== undefined ? Boolean(body.enabled) : existing.enabled,
      phoneNumberId: body.phoneNumberId !== undefined ? String(body.phoneNumberId).trim() : existing.phoneNumberId,
      accessToken: nextAccessToken,
      verifyToken: body.regenerateVerifyToken
        ? 'techla_wa_' + crypto.randomBytes(12).toString('hex')
        : body.verifyToken
        ? String(body.verifyToken).trim()
        : existing.verifyToken,
      voiceReplyEnabled: body.voiceReplyEnabled !== undefined ? Boolean(body.voiceReplyEnabled) : existing.voiceReplyEnabled,
      notifyTelegramOnOrder:
        body.notifyTelegramOnOrder !== undefined ? Boolean(body.notifyTelegramOnOrder) : existing.notifyTelegramOnOrder,
      defaultDeliveryFee:
        body.defaultDeliveryFee !== undefined ? Math.max(0, Number(body.defaultDeliveryFee) || 0) : existing.defaultDeliveryFee,
      courierName: body.courierName !== undefined ? String(body.courierName).trim() : existing.courierName,
      storeGreeting: body.storeGreeting !== undefined ? String(body.storeGreeting).trim() : existing.storeGreeting,
      customInstructions:
        body.customInstructions !== undefined ? String(body.customInstructions).trim() : existing.customInstructions,
    };

    const saved = await saveWaConfig(nextCfg);
    res.json({
      message: 'WhatsApp AI Agent settings saved!',
      config: {
        enabled: Boolean(saved.enabled),
        phoneNumberId: saved.phoneNumberId,
        hasAccessToken: Boolean(saved.accessToken),
        accessTokenMasked: maskSecret(saved.accessToken),
        verifyToken: saved.verifyToken,
        voiceReplyEnabled: Boolean(saved.voiceReplyEnabled),
        notifyTelegramOnOrder: Boolean(saved.notifyTelegramOnOrder),
        defaultDeliveryFee: Number(saved.defaultDeliveryFee || 500),
        courierName: saved.courierName,
        storeGreeting: saved.storeGreeting,
        customInstructions: saved.customInstructions,
      },
    });
  } catch (err) {
    console.error('updateWhatsAppConfig error:', err);
    res.status(500).json({ error: 'Failed to save WhatsApp AI settings' });
  }
};

/**
 * Admin: List recent WhatsApp AI Conversations
 */
exports.getWhatsAppSessions = async (req, res) => {
  try {
    const sessions = await loadSessions();
    res.json({ sessions });
  } catch (err) {
    console.error('getWhatsAppSessions error:', err);
    res.status(500).json({ error: 'Failed to load WhatsApp chat sessions' });
  }
};

/**
 * Admin: Live AI Chat Simulator (Test Sinhala/Singlish/English against live 364 products before Meta setup!)
 */
exports.simulateWhatsAppChat = async (req, res) => {
  try {
    const { message, history = [], createRealOrder = false } = req.body || {};
    const cleanMsg = String(message || '').trim();
    if (!cleanMsg) return res.status(400).json({ error: 'Please type a test message.' });

    const apiKey = await getGeminiApiKey();
    if (!apiKey) {
      return res.status(400).json({
        error: 'Gemini API Key is not configured yet. Add it in AI Marketing → API Setup first.',
      });
    }

    const waConfig = await loadWaConfig();
    const storeCtx = await getStoreContext(waConfig);

    const aiRes = await runTechlaSalesAI({
      apiKey,
      waConfig,
      storeCtx,
      history: Array.isArray(history) ? history : [],
      userMessageText: cleanMsg,
      customerPhone: '0770000000',
    });

    let receiptPreview = '';
    let realOrderId = null;

    if (aiRes.createOrder && aiRes.createOrder.productId) {
      if (createRealOrder) {
        const created = await createConfirmedOrderFromAI(aiRes.createOrder, storeCtx, '0770000000');
        if (created) {
          receiptPreview = created.receiptText;
          realOrderId = created.shortId;
        }
      } else {
        const prod = await prisma.product.findUnique({
          where: { id: String(aiRes.createOrder.productId) },
          select: { title: true, price: true },
        });
        if (prod) {
          const qty = Math.max(1, parseInt(aiRes.createOrder.quantity, 10) || 1);
          const total = Number(prod.price) * qty + Number(storeCtx.deliveryFee || 0);
          receiptPreview = [
            `✅ *[SIMULATED] Order Confirmed — TECHLA (PVT) LTD*`,
            `📦 ${qty}× ${prod.title} — LKR ${(Number(prod.price) * qty).toLocaleString('en-US')}`,
            `🚚 Delivery (${storeCtx.courierName}) — LKR ${Number(storeCtx.deliveryFee || 0).toLocaleString('en-US')}`,
            `💰 *Total: LKR ${total.toLocaleString('en-US')}*`,
            `👤 ${aiRes.createOrder.customerName} | 📍 ${aiRes.createOrder.deliveryAddress}`,
          ].join('\n');
        }
      }
    }

    res.json({
      model: aiRes.model,
      replyText: receiptPreview ? `${aiRes.replyText}\n\n${receiptPreview}` : aiRes.replyText,
      voiceText: aiRes.voiceText,
      createOrder: aiRes.createOrder,
      realOrderId,
    });
  } catch (err) {
    console.error('simulateWhatsAppChat error:', err);
    res.status(500).json({ error: err.message || 'AI simulation failed' });
  }
};
