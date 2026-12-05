import { apiFetch, escapeHtml } from './api.js';
import { getCartCount } from './cart.js';

let currentUserCache = null;

export function showToast(message, type = 'info') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast ${type === 'error' ? 'error' : ''}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 3000);
}

export async function getCurrentUser(force = false) {
  if (currentUserCache !== null && !force) {
    return currentUserCache;
  }
  try {
    const data = await apiFetch('/api/auth/me');
    currentUserCache = data.user;
    return currentUserCache;
  } catch {
    currentUserCache = null;
    return null;
  }
}

export async function initLayout(activePage = '') {
  const header = document.getElementById('site-header');
  const footer = document.getElementById('site-footer');
  const user = await getCurrentUser(true);

  if (header) {
    header.className = 'site-header';
    header.innerHTML = `
      <div class="container header-inner">
        <a class="brand" href="/">
          <span class="brand-mark">A</span>
          <span>Atelier Goods</span>
        </a>
        <nav class="nav-links" aria-label="Main navigation">
          <a class="nav-link ${activePage === 'shop' ? 'active' : ''}" href="/">Shop</a>
          <a class="nav-link ${activePage === 'orders' ? 'active' : ''}" href="/orders.html">Orders</a>
          ${
            user
              ? `
                <span class="nav-user-pill">Hi, ${escapeHtml(user.name.split(' ')[0])}</span>
                <button class="nav-link" id="logout-btn" type="button" style="border:none;background:transparent;cursor:pointer;">Sign out</button>
              `
              : `<a class="nav-link ${activePage === 'auth' ? 'active' : ''}" href="/auth.html">Sign in</a>`
          }
          <a class="cart-link" href="/cart.html">
            <span>Cart</span>
            <span class="cart-badge" id="header-cart-count">${getCartCount()}</span>
          </a>
        </nav>
      </div>
    `;

    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', async () => {
        try {
          await apiFetch('/api/auth/logout', { method: 'POST' });
          currentUserCache = null;
          showToast('Signed out');
          window.location.href = '/';
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  }

  if (footer) {
    footer.className = 'site-footer';
    footer.innerHTML = `
      <div class="container footer-inner">
        <span>Atelier Goods &mdash; Curated Studio &amp; Everyday Essentials</span>
        <span>Free shipping on orders over $100 &bull; CodeAlpha Full Stack Task 1</span>
      </div>
    `;
  }

  window.addEventListener('cart:updated', () => {
    const badge = document.getElementById('header-cart-count');
    if (badge) badge.textContent = String(getCartCount());
  });

  return user;
}
