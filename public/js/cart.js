const CART_STORAGE_KEY = 'atelier_goods_cart_v1';
export const FREE_SHIPPING_THRESHOLD_CENTS = 10000;
export const FLAT_SHIPPING_CENTS = 800;

export function getCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCart(items) {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  window.dispatchEvent(new CustomEvent('cart:updated', { detail: items }));
}

export function addToCart(product, quantity = 1) {
  const items = getCart();
  const qty = Math.max(1, Math.min(99, Number(quantity) || 1));
  const existing = items.find((item) => item.id === product.id);
  const maxStock = Number(product.stock) || 99;

  if (existing) {
    existing.quantity = Math.min(maxStock, existing.quantity + qty);
    existing.stock = maxStock;
    existing.price_cents = product.price_cents;
  } else {
    items.push({
      id: product.id,
      name: product.name,
      slug: product.slug,
      price_cents: product.price_cents,
      image_url: product.image_url,
      stock: maxStock,
      quantity: Math.min(maxStock, qty),
    });
  }

  saveCart(items);
  return items;
}

export function updateCartQuantity(productId, quantity) {
  const items = getCart();
  const target = items.find((item) => item.id === productId);
  if (!target) return items;

  if (quantity <= 0) {
    return removeFromCart(productId);
  }

  target.quantity = Math.min(target.stock || 99, Math.max(1, Number(quantity)));
  saveCart(items);
  return items;
}

export function removeFromCart(productId) {
  const next = getCart().filter((item) => item.id !== productId);
  saveCart(next);
  return next;
}

export function clearCart() {
  saveCart([]);
}

export function getCartCount() {
  return getCart().reduce((sum, item) => sum + item.quantity, 0);
}

export function getCartTotals() {
  const items = getCart();
  const subtotalCents = items.reduce(
    (sum, item) => sum + item.price_cents * item.quantity,
    0
  );
  const shippingCents =
    items.length === 0
      ? 0
      : subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS
        ? 0
        : FLAT_SHIPPING_CENTS;
  return {
    items,
    subtotalCents,
    shippingCents,
    totalCents: subtotalCents + shippingCents,
  };
}
