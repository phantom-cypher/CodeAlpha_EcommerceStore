import { apiFetch, escapeHtml } from './api.js';
import { initLayout, showToast } from './layout.js';
import { renderProductGrid } from './render-card.js';

const state = {
  category: 'All',
  q: '',
  sort: 'featured',
  categoriesLoaded: false,
};

async function loadProducts() {
  const grid = document.getElementById('product-grid');
  const params = new URLSearchParams();
  if (state.category !== 'All') params.set('category', state.category);
  if (state.q) params.set('q', state.q);
  params.set('sort', state.sort);

  try {
    const data = await apiFetch(`/api/products?${params.toString()}`);
    if (!state.categoriesLoaded) {
      renderCategories(['All', ...data.categories]);
      state.categoriesLoaded = true;
    }
    renderProductGrid(grid, data.products);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function renderCategories(categories) {
  const container = document.getElementById('category-pills');
  container.innerHTML = categories
    .map(
      (cat) => `
      <button
        class="pill ${cat === state.category ? 'active' : ''}"
        type="button"
        data-category="${escapeHtml(cat)}"
      >
        ${escapeHtml(cat)}
      </button>
    `
    )
    .join('');

  container.querySelectorAll('.pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      state.category = pill.dataset.category;
      container.querySelectorAll('.pill').forEach((p) => p.classList.remove('active'));
      pill.classList.add('active');
      loadProducts();
    });
  });
}

let searchTimer = null;
document.getElementById('search-input').addEventListener('input', (e) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.q = e.target.value.trim();
    loadProducts();
  }, 180);
});

document.getElementById('sort-select').addEventListener('change', (e) => {
  state.sort = e.target.value;
  loadProducts();
});

await initLayout('shop');
await loadProducts();
