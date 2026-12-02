const prisma = require('../db');
const {
  isValidName,
  isValidSriLankanPhone,
  isValidEmail,
  isValidAddress,
  cleanPhone,
  VALID_PAYMENT_METHODS,
  VALID_ORDER_STATUSES,
} = require('../utils/validators');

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
          select: { id: true, title: true, price: true },
        })
      : [];
    const productMap = new Map(dbProducts.map((p) => [p.id, p]));

    let computedTotal = 0;
    const sanitizedItems = [];
    for (const item of items) {
      const dbProd = item.productId ? productMap.get(item.productId) : null;
      const title = dbProd ? dbProd.title : String(item.title || '').trim();
      // Always trust the real Database price when the product exists in DB
      const price = dbProd ? Number(dbProd.price) : Number(item.price);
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
