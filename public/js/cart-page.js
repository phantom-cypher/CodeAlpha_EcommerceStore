import { apiFetch, escapeHtml, formatPrice } from './api.js';
import {
  clearCart,
  getCartTotals,
  removeFromCart,
  updateCartQuantity,
} from './cart.js';
import { initLayout, showToast } from './layout.js';

let currentUser = null;
let lastConfirmedOrder = null;

function renderCartPage() {
  const root = document.getElementById('cart-root');

  if (lastConfirmedOrder) {
    const order = lastConfirmedOrder;
    root.innerHTML = `
      <div class="card" style="max-width:680px;margin:0 auto 3rem;">
        <div class="alert alert-success">
          <strong>Order #${order.id} confirmed!</strong> Thank you for shopping with Atelier Goods.
        </div>
        <h2 style="font-family:var(--font-serif);margin-top:0;">Order Receipt</h2>
        <div class="order-items-table">
          ${order.items
            .map(
              (item) => `
            <div class="order-item-row">
              <span>${escapeHtml(item.product_name)} &times; ${item.quantity}</span>
              <strong>${formatPrice(item.unit_price_cents * item.quantity)}</strong>
            </div>
          `
            )
            .join('')}
        </div>
        <div class="summary-row">
          <span>Subtotal</span>
          <span>${formatPrice(order.subtotal_cents)}</span>
        </div>
        <div class="summary-row">
          <span>Shipping</span>
          <span>${order.shipping_cents === 0 ? 'Free' : formatPrice(order.shipping_cents)}</span>
        </div>
        <div class="summary-row summary-total">
          <span>Total Paid</span>
          <span>${formatPrice(order.total_cents)}</span>
        </div>
        <p style="color:var(--ink-muted);font-size:0.9rem;">
          Shipping to ${escapeHtml(order.customer_name)}, ${escapeHtml(order.shipping_address)},
          ${escapeHtml(order.city)} ${escapeHtml(order.postal_code)}
        </p>
        <div style="display:flex;gap:0.75rem;flex-wrap:wrap;margin-top:1.25rem;">
          <a class="btn btn-primary" href="/orders.html">View My Orders</a>
          <a class="btn btn-outline" href="/">Continue Shopping</a>
        </div>
      </div>
    `;
    return;
  }

  const { items, subtotalCents, shippingCents, totalCents } = getCartTotals();

  if (items.length === 0) {
    root.innerHTML = `
      <div class="empty-state" style="margin-bottom:3rem;">
        <h2>Your cart is empty</h2>
        <p>Add some studio essentials from the catalog to get started.</p>
        <p style="margin-top:1rem;"><a class="btn btn-primary" href="/">Browse Products</a></p>
      </div>
    `;
    return;
  }

  root.innerHTML = `
    <div class="cart-layout">
      <div class="card">
        ${items
          .map(
            (item) => `
          <div class="cart-item" data-id="${item.id}">
            <a class="cart-item-img" href="/product.html?id=${encodeURIComponent(item.slug)}">
              <img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.name)}" />
            </a>
            <div>
              <a href="/product.html?id=${encodeURIComponent(item.slug)}" style="font-weight:600;">
                ${escapeHtml(item.name)}
              </a>
              <div style="color:var(--ink-muted);font-size:0.88rem;margin:0.2rem 0 0.5rem;">
                ${formatPrice(item.price_cents)} each
              </div>
              <div style="display:flex;align-items:center;gap:0.75rem;flex-wrap:wrap;">
                <div class="qty-stepper">
                  <button class="cart-dec" data-id="${item.id}" type="button">-</button>
                  <span>${item.quantity}</span>
                  <button class="cart-inc" data-id="${item.id}" type="button">+</button>
                </div>
                <button class="btn btn-danger-ghost cart-remove" data-id="${item.id}" type="button">
                  Remove
                </button>
              </div>
            </div>
            <div style="font-weight:700;font-size:1.02rem;">
              ${formatPrice(item.price_cents * item.quantity)}
            </div>
          </div>
        `
          )
          .join('')}
      </div>

      <div class="card">
        <h2 style="font-family:var(--font-serif);margin:0 0 1rem;">Order Summary</h2>
        <div class="summary-row">
          <span>Subtotal</span>
          <span>${formatPrice(subtotalCents)}</span>
        </div>
        <div class="summary-row">
          <span>Shipping</span>
          <span>${shippingCents === 0 ? 'Free' : formatPrice(shippingCents)}</span>
        </div>
        <div class="summary-row summary-total">
          <span>Total</span>
          <span>${formatPrice(totalCents)}</span>
        </div>

        ${
          !currentUser
            ? `
          <div class="alert alert-info" style="margin-top:1rem;">
            Please <a href="/auth.html?next=/cart.html" style="text-decoration:underline;font-weight:700;">sign in or register</a> to complete your order. Your cart will be saved.
          </div>
        `
            : ''
        }

        <div id="checkout-error" class="alert alert-error" style="display:none;margin-top:1rem;"></div>

        <form id="checkout-form" class="form-stack" style="margin-top:1.1rem;">
          <div class="field">
            <label for="ship-name">Full Name</label>
            <input
              class="input"
              id="ship-name"
              type="text"
              required
              minlength="2"
              value="${escapeHtml(currentUser?.name || '')}"
              placeholder="Alex Rivera"
            />
          </div>
          <div class="field">
            <label for="ship-address">Street Address</label>
            <input
              class="input"
              id="ship-address"
              type="text"
              required
              minlength="5"
              placeholder="420 Market Street, Apt 4B"
            />
          </div>
          <div class="field-row">
            <div class="field">
              <label for="ship-city">City</label>
              <input class="input" id="ship-city" type="text" required minlength="2" placeholder="Austin" />
            </div>
            <div class="field">
              <label for="ship-postal">Postal Code</label>
              <input class="input" id="ship-postal" type="text" required minlength="3" placeholder="78701" />
            </div>
          </div>
          <div class="field">
            <label for="payment-method">Payment Method</label>
            <select class="select" id="payment-method">
              <option value="card">Credit / Debit Card</option>
              <option value="upi">UPI / Instant Transfer</option>
              <option value="cod">Cash on Delivery</option>
            </select>
          </div>
          <button class="btn btn-accent" id="place-order-btn" type="submit">
            ${currentUser ? `Place Order (${formatPrice(totalCents)})` : 'Sign In to Place Order'}
          </button>
        </form>
      </div>
    </div>
  `;

  root.querySelectorAll('.cart-dec').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.dataset.id);
      const item = items.find((i) => i.id === id);
      if (item) {
        updateCartQuantity(id, item.quantity - 1);
        renderCartPage();
      }
    });
  });

  root.querySelectorAll('.cart-inc').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.dataset.id);
      const item = items.find((i) => i.id === id);
      if (item) {
        updateCartQuantity(id, item.quantity + 1);
        renderCartPage();
      }
    });
  });

  root.querySelectorAll('.cart-remove').forEach((btn) => {
    btn.addEventListener('click', () => {
      removeFromCart(Number(btn.dataset.id));
      renderCartPage();
    });
  });

  document.getElementById('checkout-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentUser) {
      window.location.href = '/auth.html?next=/cart.html';
      return;
    }

    const errorEl = document.getElementById('checkout-error');
    const submitBtn = document.getElementById('place-order-btn');
    errorEl.style.display = 'none';
    submitBtn.disabled = true;
    submitBtn.textContent = 'Processing order...';

    try {
      const payload = {
        items: items.map((item) => ({
          productId: item.id,
          quantity: item.quantity,
        })),
        shipping: {
          customerName: document.getElementById('ship-name').value.trim(),
          address: document.getElementById('ship-address').value.trim(),
          city: document.getElementById('ship-city').value.trim(),
          postalCode: document.getElementById('ship-postal').value.trim(),
        },
        paymentMethod: document.getElementById('payment-method').value,
      };

      const data = await apiFetch('/api/orders', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      lastConfirmedOrder = data.order;
      clearCart();
      showToast(`Order #${data.order.id} placed successfully!`);
      renderCartPage();
    } catch (err) {
      errorEl.textContent = err.message;
      errorEl.style.display = 'block';
      submitBtn.disabled = false;
      submitBtn.textContent = `Place Order (${formatPrice(totalCents)})`;
    }
  });
}

currentUser = await initLayout('cart');
renderCartPage();
