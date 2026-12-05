const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const SEED_PRODUCTS = [
  {
    name: 'Studio ANC Wireless Headphones',
    slug: 'studio-anc-wireless-headphones',
    category: 'Audio',
    price_cents: 18900,
    stock: 18,
    image_url: '/images/products/headphones.svg',
    description:
      'Over-ear active noise-cancelling headphones with 40mm custom dynamic drivers, 38-hour battery life, multipoint Bluetooth 5.3, and plush memory-foam ear cushions.',
    featured: 1,
  },
  {
    name: 'Tactile Mechanical Keyboard 75%',
    slug: 'tactile-mechanical-keyboard-75',
    category: 'Workspace',
    price_cents: 13500,
    stock: 24,
    image_url: '/images/products/keyboard.svg',
    description:
      'Compact 75% gasket-mounted mechanical keyboard featuring hot-swappable tactile switches, doubleshot PBT keycaps, aluminum rotary knob, and tri-mode wireless connectivity.',
    featured: 1,
  },
  {
    name: 'Minimalist Ceramic Desk Lamp',
    slug: 'minimalist-ceramic-desk-lamp',
    category: 'Home Office',
    price_cents: 7400,
    stock: 15,
    image_url: '/images/products/lamp.svg',
    description:
      'Matte-glazed ceramic desk lamp with a stepless warm-to-daylight LED dimmer (2700K–5000K), flicker-free optics, and braided linen power cord.',
    featured: 1,
  },
  {
    name: 'Precision Wireless Mouse',
    slug: 'precision-wireless-mouse',
    category: 'Workspace',
    price_cents: 6900,
    stock: 30,
    image_url: '/images/products/mouse.svg',
    description:
      'Ergonomic sculpted wireless mouse with an 8,000 DPI optical sensor, magnetic smooth-scroll wheel, quiet micro-switches, and USB-C fast charging.',
    featured: 0,
  },
  {
    name: '27" 4K USB-C Studio Monitor',
    slug: '27-4k-usb-c-studio-monitor',
    category: 'Electronics',
    price_cents: 42900,
    stock: 9,
    image_url: '/images/products/monitor.svg',
    description:
      'Factory-calibrated 27-inch IPS 4K UHD display covering 99% DCI-P3, single-cable 90W USB-C power delivery, and an anodized height-adjustable stand.',
    featured: 1,
  },
  {
    name: 'Full-Grain Leather Laptop Sleeve',
    slug: 'full-grain-leather-laptop-sleeve',
    category: 'Accessories',
    price_cents: 5800,
    stock: 27,
    image_url: '/images/products/sleeve.svg',
    description:
      'Hand-stitched vegetable-tanned leather sleeve lined with soft microfiber to fit 13" to 14" laptops, finished with a hidden magnetic closure.',
    featured: 0,
  },
  {
    name: 'GaN 100W 4-Port Fast Charger',
    slug: 'gan-100w-4-port-fast-charger',
    category: 'Electronics',
    price_cents: 5400,
    stock: 42,
    image_url: '/images/products/charger.svg',
    description:
      'Pocket-sized Gallium Nitride desktop and travel charger with three USB-C PD 3.0 ports and one USB-A port to power a laptop, tablet, and phone simultaneously.',
    featured: 0,
  },
  {
    name: 'Insulated Pour-Over Coffee Carafe',
    slug: 'insulated-pour-over-coffee-carafe',
    category: 'Home Office',
    price_cents: 4600,
    stock: 20,
    image_url: '/images/products/carafe.svg',
    description:
      'Double-wall borosilicate and brushed steel pour-over coffee maker with a reusable laser-etched stainless filter for clean, aromatic deskside brews.',
    featured: 0,
  },
  {
    name: 'Hi-Fi Desktop Bookshelf Speakers',
    slug: 'hifi-desktop-bookshelf-speakers',
    category: 'Audio',
    price_cents: 21500,
    stock: 11,
    image_url: '/images/products/speakers.svg',
    description:
      'Compact powered studio speakers in walnut veneer with silk-dome tweeters, woven Kevlar woofers, USB DAC input, and aptX HD Bluetooth.',
    featured: 1,
  },
  {
    name: 'Anodized Aluminum Laptop Stand',
    slug: 'anodized-aluminum-laptop-stand',
    category: 'Workspace',
    price_cents: 4900,
    stock: 35,
    image_url: '/images/products/stand.svg',
    description:
      'CNC-machined aluminum riser that elevates your laptop to eye level, improves airflow, and leaves clear space underneath for a keyboard.',
    featured: 0,
  },
  {
    name: 'Braided MagSafe Power Bank 10K',
    slug: 'braided-magsafe-power-bank-10k',
    category: 'Accessories',
    price_cents: 6200,
    stock: 22,
    image_url: '/images/products/powerbank.svg',
    description:
      '10,000mAh Qi2 magnetic wireless battery pack wrapped in woven fabric with a fold-out aluminum kickstand and 30W bidirectional USB-C.',
    featured: 0,
  },
  {
    name: 'Studio Condenser USB Microphone',
    slug: 'studio-condenser-usb-microphone',
    category: 'Audio',
    price_cents: 11900,
    stock: 14,
    image_url: '/images/products/microphone.svg',
    description:
      'Cardioid condenser microphone with built-in pop filter, zero-latency headphone monitoring, tap-to-mute ring, and weighted desktop shock base.',
    featured: 1,
  },
];

/**
 * Open (or create) the SQLite database, initialize tables, and seed initial catalog data.
 * @param {string} [dbPath] - Filesystem path for SQLite database or ':memory:' for tests.
 * @returns {DatabaseSync}
 */
function initDatabase(dbPath) {
  const resolvedPath =
    dbPath || process.env.DB_PATH || path.join(__dirname, '..', 'data', 'store.db');

  if (resolvedPath !== ':memory:') {
    fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
  }

  const db = new DatabaseSync(resolvedPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (resolvedPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL,
      price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
      stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
      image_url TEXT NOT NULL,
      description TEXT NOT NULL,
      featured INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      customer_name TEXT NOT NULL,
      shipping_address TEXT NOT NULL,
      city TEXT NOT NULL,
      postal_code TEXT NOT NULL,
      payment_method TEXT NOT NULL,
      subtotal_cents INTEGER NOT NULL CHECK (subtotal_cents >= 0),
      shipping_cents INTEGER NOT NULL CHECK (shipping_cents >= 0),
      total_cents INTEGER NOT NULL CHECK (total_cents >= 0),
      status TEXT NOT NULL DEFAULT 'confirmed',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      product_name TEXT NOT NULL,
      unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id)
    );
  `);

  const countRow = db.prepare('SELECT COUNT(*) AS count FROM products').get();
  if (countRow.count === 0) {
    const insertProduct = db.prepare(`
      INSERT INTO products (name, slug, category, price_cents, stock, image_url, description, featured)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    db.exec('BEGIN');
    try {
      for (const item of SEED_PRODUCTS) {
        insertProduct.run(
          item.name,
          item.slug,
          item.category,
          item.price_cents,
          item.stock,
          item.image_url,
          item.description,
          item.featured
        );
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  return db;
}

module.exports = { initDatabase, SEED_PRODUCTS };
