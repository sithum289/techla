const prisma = require('../db');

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

    if (!customerName || !customerPhone || !shippingAddress || !items || items.length === 0) {
      return res.status(400).json({ error: 'Customer name, phone, address, and items are required' });
    }

    const userId = req.user ? req.user.id : null;

    const order = await prisma.order.create({
      data: {
        userId,
        customerName,
        customerPhone,
        customerEmail: customerEmail || (req.user ? req.user.email : null),
        shippingAddress,
        totalAmount: Number(totalAmount) || 0,
        notes: notes || '',
        paymentMethod: paymentMethod || 'cod',
        paymentStatus: paymentMethod === 'cod' ? 'pending' : 'pending_verification',
        paymentReceipt: paymentReceipt || null,
        items: {
          create: items.map((item) => ({
            productId: item.productId || null,
            title: item.title,
            price: Number(item.price) || 0,
            quantity: Number(item.quantity) || 1,
          })),
        },
      },
      include: {
        items: true,
      },
    });

    // Auto calculate & increment salesCount for ordered products to rank "Most Popular"
    for (const item of items) {
      if (item.productId) {
        try {
          await prisma.product.update({
            where: { id: item.productId },
            data: { salesCount: { increment: Number(item.quantity) || 1 } },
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
