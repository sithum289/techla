const prisma = require('../db');
const { getCache, setCache, invalidateCache } = require('../utils/cache');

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

    setCache('settings:global', settings, 120000);
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.json(settings);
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
    } = req.body;

    const updated = await prisma.siteSetting.upsert({
      where: { id: 'global_settings' },
      update: {
        ...(hotlinePhone !== undefined && { hotlinePhone }),
        ...(whatsappNumber !== undefined && { whatsappNumber }),
        ...(storeEmail !== undefined && { storeEmail }),
        ...(noticeBanner !== undefined && { noticeBanner }),
        ...(showroomAddress !== undefined && { showroomAddress }),
        ...(bankName !== undefined && { bankName }),
        ...(accountName !== undefined && { accountName }),
        ...(accountNumber !== undefined && { accountNumber }),
        ...(branchName !== undefined && { branchName }),
        ...(bankQrCodeUrl !== undefined && { bankQrCodeUrl }),
        ...(codAvailableArea !== undefined && { codAvailableArea }),
        ...(paymentHotline !== undefined && { paymentHotline }),
        ...(kokoMerchantLink !== undefined && { kokoMerchantLink }),
        ...(kokoInstructions !== undefined && { kokoInstructions }),
        ...(helaPayMerchantLink !== undefined && { helaPayMerchantLink }),
        ...(helaPayInstructions !== undefined && { helaPayInstructions }),
      },
      create: {
        id: 'global_settings',
        hotlinePhone: hotlinePhone || '+94 77 123 4567',
        whatsappNumber: whatsappNumber || '94771234567',
        storeEmail: storeEmail || 'sales@techla.lk',
        noticeBanner: noticeBanner || 'Island-wide Delivery Available',
        showroomAddress: showroomAddress || 'Colombo, Sri Lanka',
        bankName: bankName || 'Commercial Bank of Ceylon',
        accountName: accountName || 'TECHLA (PVT) LTD',
        accountNumber: accountNumber || '100012345678',
        branchName: branchName || 'Kollupitiya Branch',
        bankQrCodeUrl: bankQrCodeUrl || '',
        codAvailableArea: codAvailableArea || 'Matale & Surrounding Area Only',
        paymentHotline: paymentHotline || '+94 77 123 4567',
        kokoMerchantLink: kokoMerchantLink || '',
        kokoInstructions: kokoInstructions || 'Koko installment instructions',
        helaPayMerchantLink: helaPayMerchantLink || '',
        helaPayInstructions: helaPayInstructions || 'LankaQR instructions',
      },
    });

    invalidateCache('settings:');
    res.json(updated);
  } catch (error) {
    console.error('Update settings error:', error);
    res.status(500).json({ error: 'Failed to update settings' });
  }
};
