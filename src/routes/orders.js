const express = require('express');
const { requireAuth } = require('../middleware/auth');

const FREE_SHIPPING_THRESHOLD_CENTS = 10000;
const FLAT_SHIPPING_CENTS = 800;
const ALLOWED_PAYMENT_METHODS = new Set(['card', 'cod', 'upi']);

/**
 * Compute shipping fee in cents based on subtotal.
 * @param {number} subtotalCents
 * @returns {number}
 */
function calculateShippingCents(subtotalCents) {
  return subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : FLAT_SHIPPING_CENTS;
}

/**
 * Custom error for expected validation/business rule failures during checkout.
 */
class CheckoutError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/**
 * Create orders router (place order with atomic stock update, list user orders, order details).
 * @param {import('node:sqlite').DatabaseSync} db
 */
function createOrdersRouter(db) {
  const router = express.Router();
  const auth = requireAuth(db);

  const findProductStmt = db.prepare(
    'SELECT id, name, price_cents, stock FROM products WHERE id = ?'
  );
  const decrementStockStmt = db.prepare(
    'UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?'
  );
  const insertOrderStmt = db.prepare(`
    INSERT INTO orders (
      user_id, customer_name, shipping_address, city, postal_code,
      payment_method, subtotal_cents, shipping_cents, total_cents, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed')
  `);
  const insertItemStmt = db.prepare(`
    INSERT INTO order_items (order_id, product_id, product_name, unit_price_cents, quantity)
    VALUES (?, ?, ?, ?, ?)
  `);
  const listUserOrdersStmt = db.prepare(
    'SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC'
  );
  const findOrderByIdStmt = db.prepare('SELECT * FROM orders WHERE id = ?');
  const listOrderItemsStmt = db.prepare(
    'SELECT oi.*, p.image_url, p.slug FROM order_items oi LEFT JOIN products p ON p.id = oi.product_id WHERE oi.order_id = ? ORDER BY oi.id ASC'
  );

  router.use(auth);

  router.post('/', (req, res) => {
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const shipping = req.body?.shipping || {};
    const customerName =
      typeof shipping.customerName === 'string' ? shipping.customerName.trim() : '';
    const address = typeof shipping.address === 'string' ? shipping.address.trim() : '';
    const city = typeof shipping.city === 'string' ? shipping.city.trim() : '';
    const postalCode =
      typeof shipping.postalCode === 'string' ? shipping.postalCode.trim() : '';
    const paymentMethod =
      typeof req.body?.paymentMethod === 'string' ? req.body.paymentMethod.trim() : 'card';

    if (rawItems.length === 0) {
      return res.status(400).json({ error: 'Your cart is empty' });
    }
    if (customerName.length < 2 || address.length < 5 || city.length < 2 || postalCode.length < 3) {
      return res.status(400).json({ error: 'Please complete all shipping address fields' });
    }
    if (!ALLOWED_PAYMENT_METHODS.has(paymentMethod)) {
      return res.status(400).json({ error: 'Unsupported payment method' });
    }

    // Merge duplicate productIds in the request payload
    const quantityByProductId = new Map();
    for (const item of rawItems) {
      const productId = Number(item?.productId);
      const quantity = Number(item?.quantity);
      if (!Number.isInteger(productId) || productId <= 0) {
        return res.status(400).json({ error: 'Invalid product ID in cart' });
      }
      if (!Number.isInteger(quantity) || quantity <= 0 || quantity > 99) {
        return res.status(400).json({ error: 'Item quantity must be between 1 and 99' });
      }
      quantityByProductId.set(
        productId,
        (quantityByProductId.get(productId) || 0) + quantity
      );
    }

    db.exec('BEGIN IMMEDIATE');
    try {
      const resolvedItems = [];
      let subtotalCents = 0;

      for (const [productId, quantity] of quantityByProductId.entries()) {
        const product = findProductStmt.get(productId);
        if (!product) {
          throw new CheckoutError(404, `Product #${productId} no longer exists`);
        }
        if (product.stock < quantity) {
          throw new CheckoutError(
            409,
            `Only ${product.stock} unit(s) left in stock for "${product.name}"`
          );
        }

        const updated = decrementStockStmt.run(quantity, productId, quantity);
        if (updated.changes !== 1) {
          throw new CheckoutError(409, `Insufficient stock for "${product.name}"`);
        }

        subtotalCents += product.price_cents * quantity;
        resolvedItems.push({
          productId: product.id,
          productName: product.name,
          unitPriceCents: product.price_cents,
          quantity,
        });
      }

      const shippingCents = calculateShippingCents(subtotalCents);
      const totalCents = subtotalCents + shippingCents;

      const orderResult = insertOrderStmt.run(
        req.user.id,
        customerName,
        address,
        city,
        postalCode,
        paymentMethod,
        subtotalCents,
        shippingCents,
        totalCents
      );
      const orderId = Number(orderResult.lastInsertRowid);

      for (const item of resolvedItems) {
        insertItemStmt.run(
          orderId,
          item.productId,
          item.productName,
          item.unitPriceCents,
          item.quantity
        );
      }

      db.exec('COMMIT');

      const order = findOrderByIdStmt.get(orderId);
      const items = listOrderItemsStmt.all(orderId);
      return res.status(201).json({ order: { ...order, items } });
    } catch (err) {
      db.exec('ROLLBACK');
      if (err instanceof CheckoutError) {
        return res.status(err.status).json({ error: err.message });
      }
      throw err;
    }
  });

  router.get('/', (req, res) => {
    const orders = listUserOrdersStmt.all(req.user.id).map((order) => ({
      ...order,
      items: listOrderItemsStmt.all(order.id),
    }));
    return res.json({ orders });
  });

  router.get('/:id', (req, res) => {
    const orderId = Number(req.params.id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return res.status(400).json({ error: 'Invalid order ID' });
    }

    const order = findOrderByIdStmt.get(orderId);
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }
    if (order.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const items = listOrderItemsStmt.all(order.id);
    return res.json({ order: { ...order, items } });
  });

  return router;
}

module.exports = {
  createOrdersRouter,
  calculateShippingCents,
  FREE_SHIPPING_THRESHOLD_CENTS,
  FLAT_SHIPPING_CENTS,
};
