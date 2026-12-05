import { escapeHtml, formatPrice } from './api.js';
import { addToCart } from './cart.js';
import { showToast } from './layout.js';

export function getStockBadge(stock) {
  if (stock <= 0) return '<span class="stock-badge stock-out">Out of stock</span>';
  if (stock <= 5) return `<span class="stock-badge stock-low">Only ${stock} left</span>`;
  return `<span class="stock-badge stock-in">In stock</span>`;
}

export function renderProductGrid(container, products) {
  if (!products.length) {
    container.innerHTML = `
      <div class="empty-state" style="grid-column:1 / -1;">
        <h2>No matching products</h2>
        <p>Try clearing your search or choosing another category.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = products
    .map((product) => {
      const detailHref = `/product.html?id=${encodeURIComponent(product.slug)}`;
      const disabled = product.stock <= 0 ? 'disabled' : '';
      return `
        <article class="product-card">
          <a class="product-thumb" href="${detailHref}">
            <img src="${escapeHtml(product.image_url)}" alt="${escapeHtml(product.name)}" loading="lazy" />
          </a>
          <div class="product-card-body">
            <span class="category-tag">${escapeHtml(product.category)}</span>
            <h3 class="product-title">
              <a href="${detailHref}">${escapeHtml(product.name)}</a>
            </h3>
            <p class="product-desc-short">${escapeHtml(product.description)}</p>
            <div style="margin-top:0.2rem;">${getStockBadge(product.stock)}</div>
            <div class="product-footer">
              <span class="price">${formatPrice(product.price_cents)}</span>
              <button
                class="btn btn-primary btn-sm add-cart-btn"
                type="button"
                data-product-id="${product.id}"
                ${disabled}
              >
                ${product.stock > 0 ? 'Add to Cart' : 'Sold Out'}
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  const byId = new Map(products.map((p) => [p.id, p]));
  container.querySelectorAll('.add-cart-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const product = byId.get(Number(btn.dataset.productId));
      if (!product) return;
      addToCart(product, 1);
      showToast(`Added "${product.name}" to cart`);
    });
  });
}
