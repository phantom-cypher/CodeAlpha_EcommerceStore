import { apiFetch, escapeHtml, formatPrice } from './api.js';
import { initLayout } from './layout.js';

async function loadOrders(user) {
  const root = document.getElementById('orders-root');

  if (!user) {
    root.innerHTML = `
      <div class="empty-state" style="margin-bottom:3rem;">
        <h2>Sign in to view your orders</h2>
        <p>Your order receipts and delivery details are tied to your account.</p>
        <p style="margin-top:1rem;">
          <a class="btn btn-primary" href="/auth.html?next=/orders.html">Sign In / Register</a>
        </p>
      </div>
    `;
    return;
  }

  try {
    const { orders } = await apiFetch('/api/orders');
    if (!orders.length) {
      root.innerHTML = `
        <div class="empty-state" style="margin-bottom:3rem;">
          <h2>No orders placed yet</h2>
          <p>Browse our catalog and place your first order.</p>
          <p style="margin-top:1rem;"><a class="btn btn-primary" href="/">Shop Now</a></p>
        </div>
      `;
      return;
    }

    root.innerHTML = `
      <div class="orders-list">
        ${orders
          .map(
            (order) => `
          <article class="card">
            <div class="order-card-header">
              <div>
                <strong style="font-size:1.08rem;">Order #${order.id}</strong>
                <div style="font-size:0.86rem;color:var(--ink-muted);">
                  Placed on ${escapeHtml(order.created_at)}
                </div>
              </div>
              <span class="stock-badge stock-in" style="text-transform:capitalize;">
                ${escapeHtml(order.status)}
              </span>
            </div>

            <div class="order-items-table">
              ${order.items
                .map(
                  (item) => `
                <div class="order-item-row">
                  <span>
                    ${
                      item.slug
                        ? `<a href="/product.html?id=${encodeURIComponent(item.slug)}" style="text-decoration:underline;">${escapeHtml(item.product_name)}</a>`
                        : escapeHtml(item.product_name)
                    }
                    &times; ${item.quantity}
                  </span>
                  <span>${formatPrice(item.unit_price_cents * item.quantity)}</span>
                </div>
              `
                )
                .join('')}
            </div>

            <div class="order-meta">
              <span>
                Ship to: ${escapeHtml(order.customer_name)}, ${escapeHtml(order.shipping_address)},
                ${escapeHtml(order.city)} ${escapeHtml(order.postal_code)}
              </span>
              <strong style="color:var(--ink);">
                Total: ${formatPrice(order.total_cents)}
                (${order.shipping_cents === 0 ? 'Free shipping' : `${formatPrice(order.shipping_cents)} shipping`})
              </strong>
            </div>
          </article>
        `
          )
          .join('')}
      </div>
    `;
  } catch (err) {
    root.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message)}</div>`;
  }
}

const user = await initLayout('orders');
await loadOrders(user);
