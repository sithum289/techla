const crypto = require('crypto');
const prisma = require('../db');

const WA_CONFIG_SLUG = 'system-whatsapp-ai-config';
const WA_SESSIONS_SLUG = 'system-whatsapp-ai-sessions';
const MARKETING_CONFIG_SLUG = 'system-marketing-config';
const TWO_FA_CONFIG_SLUG = 'system-admin-2fa-config';
const CHECKOUT_CONFIG_SLUG = 'system-checkout-config';

const DEFAULT_WA_CONFIG = {
  enabled: false,
  phoneNumberId: '',
  accessToken: '',
  verifyToken: '',
  voiceReplyEnabled: false,
  notifyTelegramOnOrder: true,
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

  try {
    const settings = await prisma.siteSetting.findFirst();
    if (settings?.hotlinePhone) hotline = settings.hotlinePhone;
    if (settings?.showroomAddress) address = settings.showroomAddress;
  } catch {
    // ignore
  }

  try {
    const chk = await prisma.category.findUnique({ where: { slug: CHECKOUT_CONFIG_SLUG } });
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

  return { hotline, address, deliveryFee, courierName };
};

/**
 * Search live PostgreSQL products relevant to customer's query (handles Sinhala/Singlish/English)
 */
const searchLiveProducts = async (queryText) => {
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

  const q = String(queryText || '').toLowerCase();
  // Map common Sinhala/Singlish terms to English catalog keywords
  const synonymMap = [
    [/පවර්\s*බෑන්ක්|power\s*bank|powerbank/i, 'power bank mah'],
    [/චාජර්|charger|adapter/i, 'charger adapter fast'],
    [/කේබල්|cable|wire|type\s*c|iphone|lightning/i, 'cable type c lightning'],
    [/හෑන්ඩ්ස්ෆ්‍රී|ඉයර්බඩ්|earbud|airpod|headset|earphone|handsfree/i, 'earbud earphone handsfree airpod neckband'],
    [/වොච්|watch|smartwatch/i, 'smart watch'],
    [/ස්පීකර්|speaker|bluetooth/i, 'speaker bluetooth'],
    [/කොම්පියුටර්|පීසී|pc|desktop|computer|cpu|full\s*set|monitor/i, 'desktop cpu full set intel core i5 i3'],
    [/පෙන්|pen\s*drive|flash|memory|sd\s*card/i, 'pen drive memory card gb'],
    [/ටෝච්|ලයිට්|light|torch|flash\s*light/i, 'flash light'],
    [/හෝල්ඩර්|mount|stand|holder|case|cover/i, 'mount holder stand case'],
  ];

  let expanded = q;
  for (const [rx, add] of synonymMap) {
    if (rx.test(q)) expanded += ' ' + add;
  }

  const tokens = expanded
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !['the', 'for', 'and', 'with', 'eka', 'ekak', 'kiyada', 'price', 'gana', 'thiyanawada', 'one', 'ona', 'mata'].includes(w));

  const scored = all.map((p) => {
    const hay = `${p.title} ${p.category} ${p.brand || ''}`.toLowerCase();
    let score = 0;
    for (const tk of tokens) {
      if (hay.includes(tk)) score += tk.length >= 4 ? 3 : 2;
    }
    return { p, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const topMatches = scored.filter((x) => x.score > 0).slice(0, 18).map((x) => x.p);
  if (topMatches.length >= 6) return topMatches;

  // Fallback: top featured mix across categories so AI always knows TECHLA's lineup
  return [...topMatches, ...all.filter((p) => !topMatches.some((m) => m.id === p.id)).slice(0, 15 - topMatches.length)];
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
  const matchedProducts = await searchLiveProducts(
    [userMessageText, ...history.slice(-4).map((m) => m.text)].filter(Boolean).join(' ')
  );

  const catalogLines = matchedProducts.map((p) => {
    const koko = Math.round(Number(p.price || 0) / 3);
    return `- ID:${p.id} | ${p.title} | Cat:${p.category} | Price:LKR ${Number(p.price).toLocaleString('en-US')} | Koko3x:LKR ${koko.toLocaleString('en-US')} | Stock:${p.stock || 10} | Warranty:${p.condition || 'TECHLA Warranty'}`;
  });

  const systemPrompt = `You are TECHLA AI — the official 24/7 WhatsApp Sales & Order Assistant for TECHLA (PVT) LTD (https://techla.lk), Sri Lanka.

STORE FACTS:
- Website: https://techla.lk (Track Order: https://techla.lk/track-order)
- Hotline: ${storeCtx.hotline}
- Showroom: ${storeCtx.address}
- Island-Wide Courier: ${storeCtx.courierName} (LKR ${storeCtx.deliveryFee}, 1–3 working days across Sri Lanka)
- Payment Methods: Cash on Delivery (COD Available), Bank Transfer (BOC / HNB), LankaQR, Koko Pay (3x 0% interest installments).
${waConfig.customInstructions ? `- Extra Admin Instructions: ${waConfig.customInstructions}\n` : ''}
LIVE IN-STOCK MATCHING PRODUCTS FROM DATABASE (ALWAYS USE THESE EXACT PRICES & IDs — NEVER INVENT PRICES!):
${catalogLines.join('\n')}

RULES:
1. Language: Reply in the EXACT same language/style the customer used!
   - If customer speaks Sinhala voice note or Sinhala script → reply in friendly, polite, natural Sri Lankan Sinhala (e.g., "ඔව් අයියේ/මල්ලි/සර්...", concise and helpful).
   - If customer writes Singlish (e.g. "meka kiyada") → reply in friendly natural Singlish!
   - If customer writes English → reply in clean friendly English.
2. Keep replies short, warm, and WhatsApp-friendly (2–5 lines max). Always quote the exact product price + delivery fee (LKR ${storeCtx.deliveryFee}) when asked about delivery.
3. ORDER CONFIRMATION FLOW:
   - Before setting "createOrder", you MUST have: (a) Exact productId from the list above, (b) Customer's Full Name, (c) Delivery Address / City, (d) Customer's explicit confirmation (e.g. "confirm karanna", "ok order danna", "yes confirm").
   - Phone number defaults to "${customerPhone || ''}" if already known from WhatsApp.
   - If name or address is missing, politely ask for Name & Delivery Address in 1 short message before confirming!
   - Once you have Product + Name + Address + Confirmation, populate "createOrder" with exact values!
4. If customer sends a voice note, first briefly understand what they said and include a short "transcript" of their voice message in the JSON.
5. ALWAYS respond ONLY with valid raw JSON (no markdown fences):
{
  "transcript": "optional short transcript if audio was provided, else empty string",
  "replyText": "your WhatsApp reply to the customer",
  "voiceText": "short 1-2 sentence spoken version of replyText in Sinhala/English without emojis or URLs (for optional voice note reply)",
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

  const modelsToTry = ['gemini-3.5-flash-lite', 'gemini-flash-latest', 'gemini-2.5-flash'];
  let lastErr = 'Gemini API unavailable';

  for (const model of modelsToTry) {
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
  const prod = await prisma.product.findUnique({
    where: { id: String(orderReq.productId || '') },
    select: { id: true, title: true, price: true, stock: true },
  });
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
    `💳 Payment: ${String(order.paymentMethod).toUpperCase()}`,
    ``,
    `🔎 Track your order anytime: https://techla.lk/track-order`,
  ].join('\n');

  return { order, product: prod, shortId, receiptText, deliveryFee };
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
 * Optional Free Sinhala/English Voice Note Reply via Google TTS -> Meta Media Upload
 */
const sendWhatsAppVoiceNote = async (waConfig, toPhone, spokenText) => {
  try {
    const clean = String(spokenText || '').replace(/[*_~`#]/g, '').trim().slice(0, 190);
    if (!clean || !waConfig.phoneNumberId || !waConfig.accessToken) return false;
    const isSinhala = /[\u0D80-\u0DFF]/.test(clean);
    const tl = isSinhala ? 'si' : 'en';

    const ttsRes = await fetch(
      `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${tl}&q=${encodeURIComponent(clean)}`,
      { headers: { 'User-Agent': 'Mozilla/5.0' } }
    );
    if (!ttsRes.ok) return false;
    const mp3Buf = Buffer.from(await ttsRes.arrayBuffer());
    if (mp3Buf.length < 500) return false;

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
  // Always ACK 200 quickly to Meta so it never retries endlessly
  res.sendStatus(200);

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
    const contactName = value?.contacts?.[0]?.profile?.name || 'WhatsApp Customer';
    const msgType = msg.type;

    let userMessageText = '';
    let audioBase64 = null;
    let audioMimeType = null;

    if (msgType === 'text') {
      userMessageText = String(msg.text?.body || '').trim();
    } else if (msgType === 'audio' && msg.audio?.id) {
      const media = await downloadWhatsAppMedia(waConfig, msg.audio.id);
      if (media) {
        audioBase64 = media.base64;
        audioMimeType = media.mimeType;
      } else {
        await sendWhatsAppText(waConfig, fromPhone, 'Sorry, voice note eka download karanna bari una. Poddak text ekakin ewanna puluwanda?');
        return;
      }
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

    if (aiRes.createOrder && aiRes.createOrder.productId) {
      createdOrderInfo = await createConfirmedOrderFromAI(aiRes.createOrder, storeCtx, fromPhone);
      if (createdOrderInfo) {
        finalReplyText = `${aiRes.replyText}\n\n${createdOrderInfo.receiptText}`;
        session.lastOrderId = createdOrderInfo.shortId;
        if (waConfig.notifyTelegramOnOrder) {
          notifyTelegramAdmins(createdOrderInfo.order, createdOrderInfo.product.title, createdOrderInfo.deliveryFee);
        }
      }
    }

    // Send WhatsApp reply (text + optional Sinhala/English voice note!)
    await sendWhatsAppText(waConfig, fromPhone, finalReplyText);
    if (waConfig.voiceReplyEnabled && (aiRes.voiceText || aiRes.replyText)) {
      await sendWhatsAppVoiceNote(waConfig, fromPhone, aiRes.voiceText || aiRes.replyText);
    }

    const now = new Date().toISOString();
    session.customerName = contactName;
    session.updatedAt = now;
    session.messages.push(
      { role: 'user', text: userDisplayText, at: now },
      { role: 'ai', text: finalReplyText, at: now, orderId: createdOrderInfo?.shortId || null }
    );

    // Move active session to top
    const reordered = [session, ...sessions.filter((s) => s.phone !== fromPhone)];
    await saveSessions(reordered);
  } catch (err) {
    console.error('[WhatsApp AI] Webhook processing error:', err);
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
