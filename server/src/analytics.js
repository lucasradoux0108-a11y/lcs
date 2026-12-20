import { db } from './db.js';

const dayKey = (d) => d.toISOString().slice(0, 10);

/** Sales and funnel stats for the last `days` days, compared to the previous period. */
export function report(days = 30) {
  days = Math.min(Math.max(Number(days) || 30, 1), 365);
  const since = `-${days} days`;
  const prevSince = `-${days * 2} days`;

  const sales = (from, to) => db.prepare(`SELECT COUNT(*) AS orders, COALESCE(SUM(total - refunded), 0) AS revenue,
      COALESCE(SUM(refunded), 0) AS refunds
      FROM orders WHERE status != 'cancelled' AND financial_status != 'pending'
      AND created_at >= datetime('now', ?) AND created_at < datetime('now', ?)`).get(from, to);
  const cur = sales(since, '+1 day');
  const prev = sales(prevSince, since);

  const visitors = (from, to) => db.prepare(`SELECT COUNT(DISTINCT session_id) AS n FROM analytics_events WHERE created_at >= datetime('now', ?) AND created_at < datetime('now', ?)`).get(from, to).n;
  const funnelStep = (type) => db.prepare(`SELECT COUNT(DISTINCT session_id) AS n FROM analytics_events WHERE type = ? AND created_at >= datetime('now', ?)`).get(type, since).n;

  const sessions = visitors(since, '+1 day');
  const prevSessions = visitors(prevSince, since);
  const funnel = {
    sessions,
    product_views: funnelStep('product_view'),
    added_to_cart: funnelStep('add_to_cart'),
    reached_checkout: funnelStep('checkout_started'),
    purchased: funnelStep('purchase'),
  };

  // Daily series, zero-filled.
  const rows = db.prepare(`SELECT date(created_at) AS day, COUNT(*) AS orders, SUM(total - refunded) AS revenue
    FROM orders WHERE status != 'cancelled' AND financial_status != 'pending' AND created_at >= datetime('now', ?)
    GROUP BY day`).all(since);
  const map = new Map(rows.map((r) => [r.day, r]));
  const series = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = dayKey(new Date(Date.now() - i * 86400000));
    series.push({ day: d, orders: map.get(d)?.orders || 0, revenue: map.get(d)?.revenue || 0 });
  }

  const top_products = db.prepare(`SELECT oi.product_id, oi.title, SUM(oi.quantity) AS units, SUM(oi.price * oi.quantity) AS revenue
    FROM order_items oi JOIN orders o ON o.id = oi.order_id
    WHERE o.status != 'cancelled' AND o.created_at >= datetime('now', ?)
    GROUP BY oi.product_id, oi.title ORDER BY revenue DESC LIMIT 5`).all(since);

  const new_customers = db.prepare(`SELECT COUNT(*) AS n FROM customers WHERE created_at >= datetime('now', ?)`).get(since).n;
  const discount_usage = db.prepare(`SELECT discount_code AS code, COUNT(*) AS orders, SUM(discount) AS amount FROM orders
    WHERE discount_code IS NOT NULL AND status != 'cancelled' AND created_at >= datetime('now', ?) GROUP BY discount_code ORDER BY orders DESC`).all(since);

  const pct = (a, b) => (b ? Math.round(((a - b) / b) * 1000) / 10 : null);
  return {
    days,
    revenue: cur.revenue,
    revenue_change: pct(cur.revenue, prev.revenue),
    orders: cur.orders,
    orders_change: pct(cur.orders, prev.orders),
    refunds: cur.refunds,
    aov: cur.orders ? Math.round(cur.revenue / cur.orders) : 0,
    sessions,
    sessions_change: pct(sessions, prevSessions),
    conversion_rate: sessions ? Math.round((funnel.purchased / sessions) * 1000) / 10 : 0,
    new_customers,
    funnel,
    series,
    top_products,
    discount_usage,
  };
}

export function dashboard(days) {
  const r = report(days);
  const recent_orders = db.prepare(`SELECT o.id, o.number, o.email, o.total, o.financial_status, o.fulfillment_status, o.status, o.created_at,
    TRIM(COALESCE(c.first_name, '') || ' ' || COALESCE(c.last_name, '')) AS customer_name
    FROM orders o LEFT JOIN customers c ON c.id = o.customer_id ORDER BY o.id DESC LIMIT 6`).all();
  const low_stock = db.prepare(`SELECT v.id, v.product_id, p.title, v.title AS variant_title, v.inventory FROM variants v JOIN products p ON p.id = v.product_id
    WHERE p.status = 'active' AND v.inventory <= 5 ORDER BY v.inventory LIMIT 6`).all();
  const to_fulfill = db.prepare(`SELECT COUNT(*) AS n FROM orders WHERE status = 'open' AND fulfillment_status = 'unfulfilled' AND financial_status IN ('paid','partially_refunded')`).get().n;
  const pending_payment = db.prepare(`SELECT COUNT(*) AS n FROM orders WHERE status = 'open' AND financial_status = 'pending'`).get().n;
  const counts = {
    products: db.prepare('SELECT COUNT(*) AS n FROM products').get().n,
    customers: db.prepare('SELECT COUNT(*) AS n FROM customers').get().n,
  };
  const activity = db.prepare(`SELECT e.message, e.created_at, o.id AS order_id, o.number FROM order_events e JOIN orders o ON o.id = e.order_id ORDER BY e.id DESC LIMIT 8`).all();
  return { ...r, recent_orders, low_stock, to_fulfill, pending_payment, counts, activity };
}
