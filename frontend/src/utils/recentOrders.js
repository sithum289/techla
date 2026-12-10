const STORAGE_KEY = 'techla_recent_orders_v1';
const MAX_RECENT_ORDERS = 8;

export function getRecentOrders() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRecentOrder(order) {
  if (!order || !order.id || !order.customerPhone) return;
  try {
    const existing = getRecentOrders();
    const shortId = String(order.id).slice(0, 8).toUpperCase();
    const firstItemTitle =
      Array.isArray(order.items) && order.items.length > 0
        ? order.items.length === 1
          ? order.items[0].title
          : `${order.items[0].title} + ${order.items.length - 1} more`
        : 'TECHLA Order';

    const entry = {
      id: order.id,
      shortId,
      phone: order.customerPhone,
      customerName: order.customerName || 'Customer',
      totalAmount: Number(order.totalAmount || 0),
      itemSummary: firstItemTitle,
      createdAt: order.createdAt || new Date().toISOString(),
    };

    const filtered = existing.filter((o) => o && o.id !== order.id && o.shortId !== shortId);
    const next = [entry, ...filtered].slice(0, MAX_RECENT_ORDERS);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

export function removeRecentOrder(orderId) {
  try {
    const existing = getRecentOrders();
    const next = existing.filter((o) => o && o.id !== orderId && o.shortId !== orderId);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}
