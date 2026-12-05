import { apiFetch, escapeHtml, formatPrice } from './api.js';
import { addToCart } from './cart.js';
import { initLayout, showToast } from './layout.js';
import { getStockBadge, renderProductGrid } from './render-card.js';

async function loadProductDetails() {
  const root = document.getElementById('product-detail-root');
  const breadcrumb = document.getElementById('breadcrumb');
  const params = new URLSearchParams(window.location.search);
  const idOrSlug = params.get('id');

  if (!idOrSlug) {
    root.innerHTML = `
      <div class="empty-state">
        <h2>Product not specified</h2>
        <p><a class="btn btn-primary" href="/">Return to store</a></p>
      </div>
    `;
    return;
  }

  try {
    const { product, related } = await apiFetch(
      `/api/products/${encodeURIComponent(idOrSlug)}`
    );

    document.title = `${product.name} — Atelier Goods`;
    breadcrumb.innerHTML = `
      <a href="/">Store</a>
      <span>/</span>
      <span>${escapeHtml(product.category)}</span>
      <span>/</span>
      <span>${escapeHtml(product.name)}</span>
    `;

    let quantity = 1;
    const outOfStock = product.stock <= 0;

    root.innerHTML = `
      <section class="product-detail-layout">
        <div class="product-detail-visual">
          <img src="${escapeHtml(product.image_url)}" alt="${escapeHtml(product.name)}" />
        </div>
        <div class="product-detail-info">
          <span class="category-tag">${escapeHtml(product.category)}</span>
          <h1>${escapeHtml(product.name)}</h1>
          <div class="detail-price-row">
            <span class="detail-price">${formatPrice(product.price_cents)}</span>
            ${getStockBadge(product.stock)}
          </div>
          <p class="detail-description">${escapeHtml(product.description)}</p>

          <div class="detail-actions">
            <div class="qty-stepper" aria-label="Quantity selector">
              <button id="qty-dec" type="button" ${outOfStock ? 'disabled' : ''}>-</button>
              <span id="qty-val">1</span>
              <button id="qty-inc" type="button" ${outOfStock ? 'disabled' : ''}>+</button>
            </div>
            <button id="add-to-cart-btn" class="btn btn-primary" type="button" ${outOfStock ? 'disabled' : ''}>
              ${outOfStock ? 'Out of Stock' : 'Add to Cart'}
            </button>
            <button id="buy-now-btn" class="btn btn-accent" type="button" ${outOfStock ? 'disabled' : ''}>
              Buy Now
            </button>
          </div>

          <div class="perks-box">
            <span>Free shipping on orders over $100.00 ($8.00 flat rate otherwise)</span>
            <span>30-day studio return policy &amp; 2-year hardware warranty</span>
            <span>Stock remaining: ${product.stock} unit(s)</span>
          </div>
        </div>
      </section>
    `;

    const qtyVal = document.getElementById('qty-val');
    document.getElementById('qty-dec').addEventListener('click', () => {
      if (quantity > 1) {
        quantity -= 1;
        qtyVal.textContent = String(quantity);
      }
    });
    document.getElementById('qty-inc').addEventListener('click', () => {
      if (quantity < product.stock && quantity < 99) {
        quantity += 1;
        qtyVal.textContent = String(quantity);
      }
    });
    document.getElementById('add-to-cart-btn').addEventListener('click', () => {
      addToCart(product, quantity);
      showToast(`Added ${quantity} × "${product.name}" to cart`);
    });
    document.getElementById('buy-now-btn').addEventListener('click', () => {
      addToCart(product, quantity);
      window.location.href = '/cart.html';
    });

    if (related && related.length > 0) {
      document.getElementById('related-section').style.display = 'block';
      renderProductGrid(document.getElementById('related-grid'), related);
    }
  } catch (err) {
    root.innerHTML = `
      <div class="empty-state">
        <h2>Product not found</h2>
        <p>${escapeHtml(err.message)}</p>
        <p><a class="btn btn-primary" href="/">Back to catalog</a></p>
      </div>
    `;
  }
}

await initLayout('shop');
await loadProductDetails();
