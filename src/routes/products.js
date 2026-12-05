const express = require('express');

const SORT_CLAUSES = {
  featured: 'featured DESC, id ASC',
  price_asc: 'price_cents ASC, id ASC',
  price_desc: 'price_cents DESC, id ASC',
  name_asc: 'name ASC',
};

/**
 * Create products router for listing, filtering, searching, and product details.
 * @param {import('node:sqlite').DatabaseSync} db
 */
function createProductsRouter(db) {
  const router = express.Router();
  const listCategoriesStmt = db.prepare(
    'SELECT DISTINCT category FROM products ORDER BY category ASC'
  );
  const findByIdStmt = db.prepare('SELECT * FROM products WHERE id = ?');
  const findBySlugStmt = db.prepare('SELECT * FROM products WHERE slug = ?');
  const findRelatedStmt = db.prepare(
    'SELECT * FROM products WHERE category = ? AND id != ? ORDER BY featured DESC, id ASC LIMIT 4'
  );

  router.get('/', (req, res) => {
    const category =
      typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const sortKey =
      typeof req.query.sort === 'string' && SORT_CLAUSES[req.query.sort]
        ? req.query.sort
        : 'featured';

    const where = [];
    const params = [];

    if (category && category.toLowerCase() !== 'all') {
      where.push('category = ?');
      params.push(category);
    }

    if (query) {
      where.push('(name LIKE ? OR description LIKE ? OR category LIKE ?)');
      const pattern = `%${query}%`;
      params.push(pattern, pattern, pattern);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const sql = `SELECT * FROM products ${whereSql} ORDER BY ${SORT_CLAUSES[sortKey]}`;

    const products = db.prepare(sql).all(...params);
    const categories = listCategoriesStmt.all().map((row) => row.category);

    return res.json({ products, categories });
  });

  router.get('/:idOrSlug', (req, res) => {
    const raw = req.params.idOrSlug;
    const isNumeric = /^\d+$/.test(raw);
    const product = isNumeric ? findByIdStmt.get(Number(raw)) : findBySlugStmt.get(raw);

    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const related = findRelatedStmt.all(product.category, product.id);
    return res.json({ product, related });
  });

  return router;
}

module.exports = { createProductsRouter };
