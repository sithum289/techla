const prisma = require('../db');
const { getCache, setCache, invalidateCache } = require('../utils/cache');

const BANK_ACCOUNTS_SLUG = 'system-bank-accounts';
const CHECKOUT_CONFIG_SLUG = 'system-checkout-config';

const DEFAULT_PAYMENT_OPTIONS = {
  cod: true,
  bank: true,
  koko: true,
  helapay: true,
};

const DEFAULT_DELIVERY_SETTINGS = {
  showDeliveryCharges: true,
  couriers: [
    { id: 'courier-pronto', name: 'Pronto Lanka', charge: 550, eta: '1–3 Working Days', enabled: true },
    { id: 'courier-koombiyo', name: 'Koombiyo Delivery', charge: 500, eta: '1–3 Working Days', enabled: true },
  ],
};

const isValidImageRef = (val) => {
  const s = String(val || '').trim();
  return s.startsWith('data:image/') || /^https?:\/\//i.test(s) ? s : '';
};

const loadCheckoutConfig = async () => {
  const rec = await prisma.category.findUnique({ where: { slug: CHECKOUT_CONFIG_SLUG } });
  const stored =
    rec && rec.columns && typeof rec.columns === 'object' && !Array.isArray(rec.columns)
      ? rec.columns
      : {};
  return {
    paymentOptions: {
      ...DEFAULT_PAYMENT_OPTIONS,
      ...(stored.paymentOptions || {}),
    },
    deliverySettings: {
      showDeliveryCharges:
        stored.deliverySettings?.showDeliveryCharges !== undefined
          ? Boolean(stored.deliverySettings.showDeliveryCharges)
          : DEFAULT_DELIVERY_SETTINGS.showDeliveryCharges,
      couriers: Array.isArray(stored.deliverySettings?.couriers)
        ? stored.deliverySettings.couriers
        : DEFAULT_DELIVERY_SETTINGS.couriers,
    },
  };
};

const sanitizeDeliverySettings = (raw) => {
  const obj = raw && typeof raw === 'object' ? raw : {};
  const couriers = (Array.isArray(obj.couriers) ? obj.couriers : [])
    .slice(0, 15)
    .map((c, idx) => ({
      id: String(c?.id || `courier-${idx + 1}`).trim(),
      name: String(c?.name || '').trim(),
      charge: Math.max(0, Number(c?.charge) || 0),
      eta: String(c?.eta || '').trim(),
      enabled: c?.enabled !== undefined ? Boolean(c.enabled) : true,
    }))
    .filter((c) => c.name);
  return {
    showDeliveryCharges: obj.showDeliveryCharges !== undefined ? Boolean(obj.showDeliveryCharges) : true,
    couriers,
  };
};

const loadBankAccounts = async (siteSettings) => {
  const rec = await prisma.category.findUnique({ where: { slug: BANK_ACCOUNTS_SLUG } });
  if (rec && Array.isArray(rec.columns) && rec.columns.length > 0) {
    return rec.columns;
  }
  if (siteSettings?.bankName || siteSettings?.accountNumber) {
    return [
      {
        id: 'bank-1',
        bankName: siteSettings.bankName || '',
        branchName: siteSettings.branchName || '',
        accountName: siteSettings.accountName || '',
        accountNumber: siteSettings.accountNumber || '',
        qrImageUrl: isValidImageRef(siteSettings.bankQrCodeUrl),
        bankLogoUrl: '',
      },
    ];
  }
  return [];
};

const sanitizeBankAccounts = (rawList) =>
  (Array.isArray(rawList) ? rawList : [])
    .slice(0, 15)
    .map((acc, idx) => {
      return {
        id: String(acc?.id || `bank-${idx + 1}`).trim(),
        bankName: String(acc?.bankName || '').trim(),
        branchName: String(acc?.branchName || '').trim(),
        accountName: String(acc?.accountName || '').trim(),
        accountNumber: String(acc?.accountNumber || '').trim(),
        qrImageUrl: isValidImageRef(acc?.qrImageUrl),
        bankLogoUrl: isValidImageRef(acc?.bankLogoUrl),
      };
    })
    .filter((acc) => acc.bankName || acc.accountNumber || acc.accountName);

/**
 * Public: Get site settings (Hotlines, WhatsApp, Banners) - RAM-cached
 */
exports.getSettings = async (req, res) => {
  try {
    const cached = getCache('settings:global');
    if (cached) {
      res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
      res.setHeader('X-Cache', 'HIT');
      return res.json(cached);
    }

    let settings = await prisma.siteSetting.findUnique({
      where: { id: 'global_settings' },
    });

    if (!settings) {
      settings = await prisma.siteSetting.create({
        data: {
          id: 'global_settings',
          hotlinePhone: '+94 77 123 4567',
          whatsappNumber: '94771234567',
          storeEmail: 'sales@techla.lk',
          noticeBanner: 'Island-wide Cash on Delivery | Direct Authorized Agent Barcode Warranty | Showroom Pickup Available',
          showroomAddress: 'Colombo, Sri Lanka',
          bankName: 'Commercial Bank of Ceylon',
          accountName: 'TECHLA (PVT) LTD',
          accountNumber: '100012345678',
          branchName: 'Kollupitiya Branch',
          bankQrCodeUrl: '',
          codAvailableArea: 'Matale & Surrounding Area Only (මාතලේ සහ ඒ අවට ප්‍රදේශ සඳහා පමණි)',
          paymentHotline: '+94 77 123 4567',
          kokoMerchantLink: '',
          kokoInstructions: 'Koko 3-month installment payment. Transfer or contact hotline/WhatsApp for payment approval.',
          helaPayMerchantLink: '',
          helaPayInstructions: 'Scan LankaQR / HelaPay with any Sri Lankan bank app (Commercial, Sampath, BOC, FriMi) and send receipt to WhatsApp.',
        },
      });
    }

    const [bankAccounts, checkoutConfig] = await Promise.all([
      loadBankAccounts(settings),
      loadCheckoutConfig(),
    ]);
    const enriched = {
      ...settings,
      bankAccounts,
      paymentOptions: checkoutConfig.paymentOptions,
      deliverySettings: checkoutConfig.deliverySettings,
    };

    setCache('settings:global', enriched, 120000);
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.json(enriched);
  } catch (error) {
    console.error('Get settings error:', error);
    res.status(500).json({ error: 'Failed to fetch settings' });
  }
};

/**
 * Admin: Update site settings (Hotline, WhatsApp, Bank details, QR, COD Area, etc.)
 */
exports.updateSettings = async (req, res) => {
  try {
    const {
      hotlinePhone,
      whatsappNumber,
      storeEmail,
      noticeBanner,
      showroomAddress,
      bankName,
      accountName,
      accountNumber,
      branchName,
      bankQrCodeUrl,
      codAvailableArea,
      paymentHotline,
      kokoMerchantLink,
      kokoInstructions,
      helaPayMerchantLink,
      helaPayInstructions,
      bankAccounts: incomingBankAccounts,
      paymentOptions: incomingPaymentOptions,
      deliverySettings: incomingDeliverySettings,
    } = req.body;

    let savedCheckoutConfig = null;
    if (incomingPaymentOptions !== undefined || incomingDeliverySettings !== undefined) {
      const prevCfg = await loadCheckoutConfig();
      const nextPaymentOptions = incomingPaymentOptions
        ? {
            cod: incomingPaymentOptions.cod !== undefined ? Boolean(incomingPaymentOptions.cod) : prevCfg.paymentOptions.cod,
            bank: incomingPaymentOptions.bank !== undefined ? Boolean(incomingPaymentOptions.bank) : prevCfg.paymentOptions.bank,
            koko: incomingPaymentOptions.koko !== undefined ? Boolean(incomingPaymentOptions.koko) : prevCfg.paymentOptions.koko,
            helapay: incomingPaymentOptions.helapay !== undefined ? Boolean(incomingPaymentOptions.helapay) : prevCfg.paymentOptions.helapay,
          }
        : prevCfg.paymentOptions;
      const nextDeliverySettings =
        incomingDeliverySettings !== undefined
          ? sanitizeDeliverySettings(incomingDeliverySettings)
          : prevCfg.deliverySettings;

      savedCheckoutConfig = {
        paymentOptions: nextPaymentOptions,
        deliverySettings: nextDeliverySettings,
      };

      await prisma.category.upsert({
        where: { slug: CHECKOUT_CONFIG_SLUG },
        update: {
          name: 'SYSTEM CHECKOUT CONFIG',
          icon: 'fa-sliders',
          order: 989,
          columns: savedCheckoutConfig,
        },
        create: {
          slug: CHECKOUT_CONFIG_SLUG,
          name: 'SYSTEM CHECKOUT CONFIG',
          icon: 'fa-sliders',
          order: 989,
          columns: savedCheckoutConfig,
        },
      });
    }

    let savedBankAccounts = null;
    let firstBank = null;
    if (Array.isArray(incomingBankAccounts)) {
      savedBankAccounts = sanitizeBankAccounts(incomingBankAccounts);
      firstBank = savedBankAccounts[0] || null;
      await prisma.category.upsert({
        where: { slug: BANK_ACCOUNTS_SLUG },
        update: {
          name: 'SYSTEM BANK ACCOUNTS',
          icon: 'fa-building-columns',
          order: 990,
          columns: savedBankAccounts,
        },
        create: {
          slug: BANK_ACCOUNTS_SLUG,
          name: 'SYSTEM BANK ACCOUNTS',
          icon: 'fa-building-columns',
          order: 990,
          columns: savedBankAccounts,
        },
      });
    }

    const effBankName = firstBank ? firstBank.bankName : bankName;
    const effBranchName = firstBank ? firstBank.branchName : branchName;
    const effAccountName = firstBank ? firstBank.accountName : accountName;
    const effAccountNumber = firstBank ? firstBank.accountNumber : accountNumber;
    const effBankQrCodeUrl = firstBank ? firstBank.qrImageUrl : bankQrCodeUrl;

    const updated = await prisma.siteSetting.upsert({
      where: { id: 'global_settings' },
      update: {
        ...(hotlinePhone !== undefined && { hotlinePhone }),
        ...(whatsappNumber !== undefined && { whatsappNumber }),
        ...(storeEmail !== undefined && { storeEmail }),
        ...(noticeBanner !== undefined && { noticeBanner }),
        ...(showroomAddress !== undefined && { showroomAddress }),
        ...(effBankName !== undefined && { bankName: effBankName }),
        ...(effAccountName !== undefined && { accountName: effAccountName }),
        ...(effAccountNumber !== undefined && { accountNumber: effAccountNumber }),
        ...(effBranchName !== undefined && { branchName: effBranchName }),
        ...(effBankQrCodeUrl !== undefined && { bankQrCodeUrl: effBankQrCodeUrl }),
        ...(codAvailableArea !== undefined && { codAvailableArea }),
        ...(paymentHotline !== undefined && { paymentHotline }),
        ...(kokoMerchantLink !== undefined && { kokoMerchantLink }),
        ...(kokoInstructions !== undefined && { kokoInstructions }),
        ...(helaPayMerchantLink !== undefined && { helaPayMerchantLink }),
        ...(helaPayInstructions !== undefined && { helaPayInstructions }),
      },
      create: {
        id: 'global_settings',
        hotlinePhone: hotlinePhone || '+94 75 640 4100',
        whatsappNumber: whatsappNumber || '94756404100',
        storeEmail: storeEmail || 'support@techla.lk',
        noticeBanner: noticeBanner || 'Island-wide Delivery Available',
        showroomAddress: showroomAddress || 'No. 13/6, Nugapitiya, Matale',
        bankName: effBankName || 'Bank Of Ceylon',
        accountName: effAccountName || 'TECHLA (PVT) LTD',
        accountNumber: effAccountNumber || '',
        branchName: effBranchName || '',
        bankQrCodeUrl: effBankQrCodeUrl || '',
        codAvailableArea: codAvailableArea || 'Matale & Surrounding Area Only',
        paymentHotline: paymentHotline || '+94 75 640 4100',
        kokoMerchantLink: kokoMerchantLink || '',
        kokoInstructions: kokoInstructions || 'Koko installment instructions',
        helaPayMerchantLink: helaPayMerchantLink || '',
        helaPayInstructions: helaPayInstructions || 'LankaQR instructions',
      },
    });

    const finalBankAccounts = savedBankAccounts !== null ? savedBankAccounts : await loadBankAccounts(updated);
    const finalCheckoutConfig = savedCheckoutConfig !== null ? savedCheckoutConfig : await loadCheckoutConfig();
    invalidateCache('settings:');
    res.json({
      ...updated,
      bankAccounts: finalBankAccounts,
      paymentOptions: finalCheckoutConfig.paymentOptions,
      deliverySettings: finalCheckoutConfig.deliverySettings,
    });
  } catch (error) {
    console.error('Update settings error:', error);
    res.status(500).json({ error: 'Failed to update settings' });
  }
};

const CONTACT_DIRECTORY_SLUG = 'system-contact-directory';

const splitPhones = (raw) =>
  String(raw || '')
    .split(/\s*(?:\/|\||,|\n)\s*/)
    .map((s) => s.trim())
    .filter(Boolean);

const buildDefaultContactDirectory = (siteSettings) => {
  const hotlines = splitPhones(siteSettings?.hotlinePhone);
  const primaryPhones = hotlines.length > 0 ? hotlines : ['+94 75 640 4100'];
  const paymentPhones = splitPhones(siteSettings?.paymentHotline);
  const waNum = String(siteSettings?.whatsappNumber || primaryPhones[0] || '+94 75 640 4100').trim();
  const storeEmail = String(siteSettings?.storeEmail || 'support@techla.lk').trim();
  const showroomAddress = String(siteSettings?.showroomAddress || 'No. 13/6, Nugapitiya, Matale').trim();

  return {
    sections: [
      {
        id: 'sales',
        title: 'Sales & Store Inquiries',
        subtitle: 'Product availability, laptops, PC builds & general store assistance',
        icon: 'fa-solid fa-phone-volume',
        accent: 'blue',
        isWhatsApp: false,
        phones: primaryPhones,
        emails: storeEmail ? [storeEmail] : [],
      },
      {
        id: 'it-solutions',
        title: 'IT Solutions & Digital Services',
        subtitle: 'Websites, POS software, mobile apps, CCTV, networking & digital marketing',
        icon: 'fa-solid fa-laptop-code',
        accent: 'indigo',
        isWhatsApp: false,
        phones: [primaryPhones[0]],
        emails: storeEmail ? [storeEmail] : [],
      },
      {
        id: 'whatsapp',
        title: 'Official WhatsApp Support',
        subtitle: 'Fastest replies, product photos, quotations & bank slip submissions',
        icon: 'fa-brands fa-whatsapp',
        accent: 'emerald',
        isWhatsApp: true,
        phones: waNum ? [waNum] : [primaryPhones[0]],
        emails: [],
      },
      {
        id: 'payments',
        title: 'Payment & Order Support',
        subtitle: 'Bank transfers, Koko 3x installments, HelaPay / LankaQR & COD confirmations',
        icon: 'fa-solid fa-credit-card',
        accent: 'amber',
        isWhatsApp: false,
        phones: paymentPhones.length > 0 ? paymentPhones : [primaryPhones[0]],
        emails: [],
      },
      {
        id: 'warranty',
        title: 'Warranty & Technical Support',
        subtitle: 'Authorized barcode warranty claims, repairs & technical troubleshooting',
        icon: 'fa-solid fa-screwdriver-wrench',
        accent: 'rose',
        isWhatsApp: false,
        phones: [primaryPhones[0]],
        emails: storeEmail ? [storeEmail] : [],
      },
    ],
    showroomAddress,
    businessHours: 'Mon – Sat: 9:00 AM – 7:00 PM',
  };
};

/**
 * Public: Get Dedicated Contact Us Directory (Department-specific phones & emails)
 */
exports.getContactDirectory = async (req, res) => {
  try {
    const cached = getCache('settings:contact-directory');
    if (cached) {
      res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
      return res.json(cached);
    }

    const rec = await prisma.category.findUnique({ where: { slug: CONTACT_DIRECTORY_SLUG } });
    if (rec && rec.columns && typeof rec.columns === 'object' && Array.isArray(rec.columns.sections)) {
      setCache('settings:contact-directory', rec.columns, 120000);
      res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
      return res.json(rec.columns);
    }

    const siteSettings = await prisma.siteSetting.findUnique({ where: { id: 'global_settings' } });
    const defaults = buildDefaultContactDirectory(siteSettings);
    setCache('settings:contact-directory', defaults, 120000);
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    return res.json(defaults);
  } catch (error) {
    console.error('Get contact directory error:', error);
    res.status(500).json({ error: 'Failed to load contact directory' });
  }
};

/**
 * Admin-Only: Save Dedicated Contact Us Directory (Unlimited manual phones & emails per department)
 */
exports.updateContactDirectory = async (req, res) => {
  try {
    const body = req.body || {};
    const rawSections = Array.isArray(body.sections) ? body.sections : [];

    if (rawSections.length === 0) {
      return res.status(400).json({ error: 'At least one contact section is required.' });
    }

    const cleanSections = rawSections.slice(0, 12).map((sec, idx) => ({
      id: String(sec.id || `section-${idx + 1}`).trim(),
      title: String(sec.title || `Department ${idx + 1}`).trim(),
      subtitle: String(sec.subtitle || '').trim(),
      icon: String(sec.icon || 'fa-solid fa-phone').trim(),
      accent: ['blue', 'indigo', 'emerald', 'amber', 'rose'].includes(sec.accent) ? sec.accent : 'blue',
      isWhatsApp: Boolean(sec.isWhatsApp),
      phones: (Array.isArray(sec.phones) ? sec.phones : [])
        .map((p) => String(p || '').trim())
        .filter(Boolean)
        .slice(0, 15),
      emails: (Array.isArray(sec.emails) ? sec.emails : [])
        .map((e) => String(e || '').trim())
        .filter(Boolean)
        .slice(0, 15),
    }));

    const payload = {
      sections: cleanSections,
      showroomAddress: String(body.showroomAddress || 'No. 13/6, Nugapitiya, Matale').trim(),
      businessHours: String(body.businessHours || 'Mon – Sat: 9:00 AM – 7:00 PM').trim(),
      updatedAt: new Date().toISOString(),
    };

    await prisma.category.upsert({
      where: { slug: CONTACT_DIRECTORY_SLUG },
      update: {
        name: 'SYSTEM CONTACT DIRECTORY',
        icon: 'fa-address-book',
        order: 991,
        columns: payload,
      },
      create: {
        slug: CONTACT_DIRECTORY_SLUG,
        name: 'SYSTEM CONTACT DIRECTORY',
        icon: 'fa-address-book',
        order: 991,
        columns: payload,
      },
    });

    invalidateCache('settings:');
    res.json(payload);
  } catch (error) {
    console.error('Update contact directory error:', error);
    res.status(500).json({ error: 'Failed to save contact directory' });
  }
};
