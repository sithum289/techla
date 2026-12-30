const prisma = require('../db');
const { loadAllReviews } = require('./reviewController');
const {
  isValidName,
  isValidSriLankanPhone,
  isValidEmail,
  isValidAddress,
  cleanPhone,
  VALID_PAYMENT_METHODS,
  VALID_ORDER_STATUSES,
} = require('../utils/validators');

const normalizePhoneLast9 = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length >= 9 ? digits.slice(-9) : digits;
};

/**
 * Place order (Guest or Registered User)
 */
exports.createOrder = async (req, res) => {
  try {
    const {
      customerName,
      customerPhone,
      customerEmail,
      shippingAddress,
      items,
      totalAmount,
      notes,
      paymentMethod,
      paymentReceipt,
    } = req.body;

    const cleanName = String(customerName || '').trim();
    const sanitizedPhone = cleanPhone(customerPhone);
    const cleanEmail = customerEmail ? String(customerEmail).trim().toLowerCase() : '';
    const cleanAddress = String(shippingAddress || '').trim();
    const method = paymentMethod || 'cod';

    if (!isValidName(cleanName)) {
      return res.status(400).json({ error: 'Please enter a valid customer name (at least 2 characters)' });
    }
    if (!isValidSriLankanPhone(sanitizedPhone)) {
      return res.status(400).json({ error: 'Please enter a valid Sri Lankan phone number (e.g. 0771234567)' });
    }
    if (cleanEmail && !isValidEmail(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address' });
    }
    if (!isValidAddress(cleanAddress)) {
      return res.status(400).json({ error: 'Please enter a complete delivery address (at least 8 characters)' });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Order must contain at least one item' });
    }
    if (!VALID_PAYMENT_METHODS.includes(method)) {
      return res.status(400).json({ error: 'Invalid payment method selected' });
    }

    // Validate each order item and verify real prices from Database (prevents price tampering!)
    const productIds = items.map((i) => i.productId).filter(Boolean);
    const dbProducts = productIds.length > 0
      ? await prisma.product.findMany({
          where: { id: { in: productIds } },
          select: { id: true, title: true, price: true, specs: true },
        })
      : [];
    const productMap = new Map(dbProducts.map((p) => [p.id, p]));

    let computedTotal = 0;
    const sanitizedItems = [];
    for (const item of items) {
      const dbProd = item.productId ? productMap.get(item.productId) : null;
      const variants = dbProd && Array.isArray(dbProd.specs?.variants) ? dbProd.specs.variants : [];
      const matchedVariant = item.variantLabel
        ? variants.find((v) => v && String(v.label).trim() === String(item.variantLabel).trim())
        : null;

      const title = dbProd
        ? matchedVariant
          ? `${dbProd.title} (${matchedVariant.label})`
          : dbProd.title
        : String(item.title || '').trim();
      // Always trust the real Database price (or DB variant price) when the product exists in DB
      const price = dbProd
        ? matchedVariant
          ? Number(matchedVariant.price)
          : Number(dbProd.price)
        : Number(item.price);
      const quantity = Number(item.quantity);
      if (!title || !Number.isFinite(price) || price < 0 || !Number.isInteger(quantity) || quantity < 1) {
        return res.status(400).json({ error: 'Invalid product item, price, or quantity in order' });
      }
      computedTotal += price * quantity;
      sanitizedItems.push({
        productId: dbProd ? dbProd.id : null,
        title,
        price,
        quantity,
      });
    }

    // Always use server-computed totalAmount so client cannot tamper with order total
    const finalTotal = computedTotal;

    const userId = req.user ? req.user.id : null;

    const order = await prisma.order.create({
      data: {
        userId,
        customerName: cleanName,
        customerPhone: sanitizedPhone,
        customerEmail: cleanEmail || (req.user ? req.user.email : null),
        shippingAddress: cleanAddress,
        totalAmount: finalTotal,
        notes: String(notes || '').trim().slice(0, 500),
        paymentMethod: method,
        paymentStatus: method === 'cod' ? 'pending' : 'pending_verification',
        paymentReceipt: paymentReceipt ? String(paymentReceipt).trim().slice(0, 200) : null,
        items: {
          create: sanitizedItems,
        },
      },
      include: {
        items: true,
      },
    });

    // Auto calculate & increment salesCount for ordered products to rank "Most Popular"
    for (const item of sanitizedItems) {
      if (item.productId) {
        try {
          await prisma.product.update({
            where: { id: item.productId },
            data: { salesCount: { increment: item.quantity } },
          });
        } catch (e) {
          // ignore if product is unlinked
        }
      }
    }

    res.status(201).json({
      message: 'Order placed successfully',
      order,
    });
  } catch (error) {
    console.error('Create order error:', error);
    res.status(500).json({ error: 'Failed to place order' });
  }
};

/**
 * Admin: Get all orders (with user & items)
 */
exports.getAllOrders = async (req, res) => {
  try {
    const orders = await prisma.order.findMany({
      include: {
        items: true,
        user: {
          select: { id: true, email: true, name: true, role: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json(orders);
  } catch (error) {
    console.error('Fetch orders error:', error);
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
};

/**
 * Admin: Update order status
 */
exports.updateOrderStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const { id } = req.params;

    if (!VALID_ORDER_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Invalid order status value' });
    }

    const updated = await prisma.order.update({
      where: { id },
      data: { status },
      include: { items: true },
    });

    res.json({ message: 'Order status updated', order: updated });
  } catch (error) {
    console.error('Update status error:', error);
    res.status(500).json({ error: 'Failed to update order status' });
  }
};

/**
 * Customer (Logged-in): Get their own orders + submitted review status per product
 */
exports.getMyOrders = async (req, res) => {
  try {
    const userId = req.user.id;
    const userEmail = req.user.email ? String(req.user.email).toLowerCase() : null;

    const whereClause = userEmail
      ? {
          OR: [
            { userId },
            { customerEmail: { equals: userEmail, mode: 'insensitive' } },
          ],
        }
      : { userId };

    const orders = await prisma.order.findMany({
      where: whereClause,
      include: {
        items: {
          include: {
            product: {
              select: { id: true, title: true, image: true, category: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const allReviews = await loadAllReviews();
    const enriched = orders.map((o) => {
      const orderReviews = allReviews
        .filter((r) => r && r.orderId === o.id)
        .map((r) => ({
          id: r.id,
          productId: r.productId,
          rating: r.rating,
          comment: r.comment,
          status: r.status,
          createdAt: r.createdAt,
        }));
      return {
        ...o,
        reviews: orderReviews,
      };
    });

    res.json(enriched);
  } catch (error) {
    console.error('Fetch my orders error:', error);
    res.status(500).json({ error: 'Failed to load your orders' });
  }
};

/**
 * Public (Guest or Logged-in): Track Order by Order ID OR Phone Number (or both!)
 */
exports.trackOrder = async (req, res) => {
  try {
    const { orderId, phone } = req.body || {};
    const cleanOrderId = String(orderId || '').trim().replace(/^#/, '');
    const providedLast9 = normalizePhoneLast9(phone);

    const hasOrderId = cleanOrderId.length >= 6;
    const hasPhone = providedLast9.length >= 9;

    if (!hasOrderId && !hasPhone) {
      return res.status(400).json({
        error: 'Please enter either your Order ID (e.g. #7A71A163) or Phone Number (e.g. 0771234567).',
      });
    }

    const itemInclude = {
      items: {
        include: {
          product: {
            select: { id: true, title: true, image: true, category: true },
          },
        },
      },
    };

    let matchedOrders = [];

    if (hasOrderId) {
      let candidates = [];
      if (cleanOrderId.length >= 32) {
        const single = await prisma.order.findUnique({
          where: { id: cleanOrderId },
          include: itemInclude,
        });
        if (single) candidates = [single];
      } else {
        candidates = await prisma.order.findMany({
          where: { id: { startsWith: cleanOrderId.toLowerCase() } },
          include: itemInclude,
          orderBy: { createdAt: 'desc' },
          take: 10,
        });
      }

      matchedOrders = hasPhone
        ? candidates.filter((o) => normalizePhoneLast9(o.customerPhone) === providedLast9)
        : candidates;
    } else if (hasPhone) {
      // Lookup recent orders matching the phone's last 9 digits
      const recent = await prisma.order.findMany({
        include: itemInclude,
        orderBy: { createdAt: 'desc' },
        take: 150,
      });
      matchedOrders = recent
        .filter((o) => normalizePhoneLast9(o.customerPhone) === providedLast9)
        .slice(0, 10);
    }

    if (matchedOrders.length === 0) {
      return res.status(404).json({
        error: hasOrderId && hasPhone
          ? 'No order found matching that Order ID and Phone Number. Please double-check.'
          : hasOrderId
          ? 'No order found matching that Order ID. Please double-check the code.'
          : 'No orders found for that Phone Number. Please check the number used at checkout.',
      });
    }

    const allReviews = await loadAllReviews();
    const formatOrder = (ord) => {
      const orderReviews = allReviews
        .filter((r) => r && r.orderId === ord.id)
        .map((r) => ({
          id: r.id,
          productId: r.productId,
          rating: r.rating,
          comment: r.comment,
          status: r.status,
          createdAt: r.createdAt,
        }));
      return {
        id: ord.id,
        status: ord.status,
        customerName: ord.customerName,
        customerPhone: ord.customerPhone,
        paymentMethod: ord.paymentMethod,
        paymentStatus: ord.paymentStatus,
        totalAmount: ord.totalAmount,
        notes: ord.notes || '',
        createdAt: ord.createdAt,
        updatedAt: ord.updatedAt,
        items: ord.items,
        reviews: orderReviews,
      };
    };

    const formattedList = matchedOrders.map(formatOrder);
    const primary = formattedList[0];

    res.json({
      ...primary,
      orders: formattedList,
    });
  } catch (error) {
    console.error('Track order error:', error);
    res.status(500).json({ error: 'Failed to track order' });
  }
};

/**
 * Admin: Permanently delete a CANCELLED or DELIVERED (Completed) order to free database storage
 */
exports.deleteOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await prisma.order.findUnique({ where: { id }, select: { id: true, status: true } });
    if (!existing) {
      return res.status(404).json({ error: 'Order not found' });
    }
    if (existing.status !== 'CANCELLED' && existing.status !== 'DELIVERED') {
      return res.status(400).json({
        error: 'Only CANCELLED or DELIVERED (Completed) orders can be deleted. Please cancel or complete the order first.',
      });
    }
    await prisma.order.delete({ where: { id } });
    res.json({ message: 'Order permanently deleted to free database storage', id });
  } catch (error) {
    console.error('Delete order error:', error);
    res.status(500).json({ error: 'Failed to delete order' });
  }
};
