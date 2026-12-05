const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../src/app');

async function startTestServer() {
  const { app, db } = createApp({ dbPath: ':memory:' });
  const server = await new Promise((resolve) => {
    const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  return { server, db, baseUrl };
}

function extractCookie(res) {
  const setCookie = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  const raw = setCookie.find((c) => c.startsWith('token='));
  return raw ? raw.split(';')[0] : '';
}

test('products listing, filtering, search, and details', async () => {
  const { server, db, baseUrl } = await startTestServer();
  try {
    const listRes = await fetch(`${baseUrl}/api/products`);
    assert.equal(listRes.status, 200);
    const listData = await listRes.json();
    assert.equal(listData.products.length, 12);
    assert.ok(listData.categories.includes('Audio'));

    const audioRes = await fetch(`${baseUrl}/api/products?category=Audio&sort=price_asc`);
    const audioData = await audioRes.json();
    assert.equal(audioData.products.length, 3);
    assert.ok(audioData.products[0].price_cents <= audioData.products[1].price_cents);

    const searchRes = await fetch(`${baseUrl}/api/products?q=Tactile%20Mechanical`);
    const searchData = await searchRes.json();
    assert.equal(searchData.products.length, 1);
    assert.equal(searchData.products[0].slug, 'tactile-mechanical-keyboard-75');

    const detailRes = await fetch(`${baseUrl}/api/products/tactile-mechanical-keyboard-75`);
    assert.equal(detailRes.status, 200);
    const detailData = await detailRes.json();
    assert.equal(detailData.product.name, 'Tactile Mechanical Keyboard 75%');
    assert.ok(Array.isArray(detailData.related));

    const missingRes = await fetch(`${baseUrl}/api/products/non-existent-item`);
    assert.equal(missingRes.status, 404);
  } finally {
    await new Promise((r) => server.close(r));
    db.close();
  }
});

test('user registration, login, session check, and logout', async () => {
  const { server, db, baseUrl } = await startTestServer();
  try {
    const unauthMe = await fetch(`${baseUrl}/api/auth/me`);
    assert.equal(unauthMe.status, 401);

    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Alex Rivera',
        email: 'alex@example.com',
        password: 'password123',
      }),
    });
    assert.equal(regRes.status, 201);
    const cookie = extractCookie(regRes);
    assert.ok(cookie.startsWith('token='));
    const regData = await regRes.json();
    assert.equal(regData.user.email, 'alex@example.com');

    const dupRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Alex Two',
        email: 'alex@example.com',
        password: 'password123',
      }),
    });
    assert.equal(dupRes.status, 409);

    const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alex@example.com', password: 'wrong' }),
    });
    assert.equal(badLogin.status, 401);

    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: cookie },
    });
    assert.equal(meRes.status, 200);
    const meData = await meRes.json();
    assert.equal(meData.user.name, 'Alex Rivera');

    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, { method: 'POST' });
    assert.equal(logoutRes.status, 200);
  } finally {
    await new Promise((r) => server.close(r));
    db.close();
  }
});

test('order processing: stock validation, atomic decrement, shipping calculation, and ownership', async () => {
  const { server, db, baseUrl } = await startTestServer();
  try {
    // Register User A
    const regA = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'User A',
        email: 'usera@example.com',
        password: 'secret123',
      }),
    });
    const cookieA = extractCookie(regA);

    // Register User B
    const regB = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'User B',
        email: 'userb@example.com',
        password: 'secret123',
      }),
    });
    const cookieB = extractCookie(regB);

    // Unauthenticated order fails
    const unauthOrder = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: [{ productId: 1, quantity: 1 }] }),
    });
    assert.equal(unauthOrder.status, 401);

    // Fetch a low-price product (Carafe: id 8, $46.00, stock 20) and Monitor (id 5, $429.00, stock 9)
    const carafeRes = await fetch(`${baseUrl}/api/products/insulated-pour-over-coffee-carafe`);
    const { product: carafe } = await carafeRes.json();

    const monitorRes = await fetch(`${baseUrl}/api/products/27-4k-usb-c-studio-monitor`);
    const { product: monitor } = await monitorRes.json();

    // Insufficient stock across multi-item order rolls back all stock changes
    const overStockRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({
        items: [
          { productId: carafe.id, quantity: 2 },
          { productId: monitor.id, quantity: 50 },
        ],
        shipping: {
          customerName: 'User A',
          address: '100 Main St',
          city: 'Austin',
          postalCode: '78701',
        },
        paymentMethod: 'card',
      }),
    });
    assert.equal(overStockRes.status, 409);

    // Verify carafe stock was NOT decremented by failed order
    const carafeCheck = await (await fetch(`${baseUrl}/api/products/${carafe.id}`)).json();
    assert.equal(carafeCheck.product.stock, carafe.stock);

    // Valid order under $100 charges $8.00 shipping
    const orderRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({
        items: [{ productId: carafe.id, quantity: 1 }],
        shipping: {
          customerName: 'User A',
          address: '100 Main St',
          city: 'Austin',
          postalCode: '78701',
        },
        paymentMethod: 'card',
      }),
    });
    assert.equal(orderRes.status, 201);
    const orderData = await orderRes.json();
    assert.equal(orderData.order.subtotal_cents, 4600);
    assert.equal(orderData.order.shipping_cents, 800);
    assert.equal(orderData.order.total_cents, 5400);
    assert.equal(orderData.order.items.length, 1);

    // Stock decremented by 1
    const carafeAfter = await (await fetch(`${baseUrl}/api/products/${carafe.id}`)).json();
    assert.equal(carafeAfter.product.stock, carafe.stock - 1);

    // User A sees their order
    const ordersListA = await (
      await fetch(`${baseUrl}/api/orders`, { headers: { Cookie: cookieA } })
    ).json();
    assert.equal(ordersListA.orders.length, 1);

    // User B cannot access User A's order
    const forbiddenRes = await fetch(`${baseUrl}/api/orders/${orderData.order.id}`, {
      headers: { Cookie: cookieB },
    });
    assert.equal(forbiddenRes.status, 403);
  } finally {
    await new Promise((r) => server.close(r));
    db.close();
  }
});

test('static frontend HTML pages load cleanly', async () => {
  const { server, db, baseUrl } = await startTestServer();
  try {
    for (const page of ['/', '/product.html', '/cart.html', '/orders.html', '/auth.html']) {
      const res = await fetch(`${baseUrl}${page}`);
      assert.equal(res.status, 200, `Expected 200 for ${page}`);
      const html = await res.text();
      assert.ok(html.includes('Atelier Goods'));
    }
  } finally {
    await new Promise((r) => server.close(r));
    db.close();
  }
});
