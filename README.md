# CodeAlpha Full Stack Task 1 — Simple E-commerce Store (`Atelier Goods`)

A full-stack e-commerce web application built with **HTML, CSS, JavaScript**, **Express.js (Node.js)**, and **SQLite** (`node:sqlite`).

## Features

- **Product Catalog & Filtering**: Browse 12 seeded products, filter by category, search by keyword, and sort by featured, price, or name.
- **Product Details Page**: Dedicated view (`/product.html?id=<slug>`) with pricing, live stock status, quantity stepper, "Add to Cart" / "Buy Now", and related items.
- **Shopping Cart**: Client-side cart persistence (`localStorage`), quantity controls, item removal, and automatic shipping calculation (free over `$100.00`, otherwise `$8.00`).
- **User Registration & Login**: Password hashing with `bcryptjs` and stateless JWT sessions stored in `httpOnly` cookies.
- **Order Processing & History**: Atomic SQLite transactions validate stock, compute authoritative totals server-side, decrement product stock, store `orders` and `order_items`, and display receipts on `/orders.html`.

## Project Structure

```text
CodeAlpha_EcommerceStore/
├── server.js               # Server entry point
├── src/
│   ├── app.js              # Express app factory
│   ├── db.js               # SQLite schema & product seed data
│   ├── middleware/auth.js  # JWT cookie authentication middleware
│   └── routes/
│       ├── auth.js         # /api/auth/*
│       ├── products.js     # /api/products/*
│       └── orders.js       # /api/orders/*
├── public/
│   ├── index.html          # Storefront & product listings
│   ├── product.html        # Product details page
│   ├── cart.html           # Shopping cart & checkout
│   ├── orders.html         # Authenticated order history
│   ├── auth.html           # Login / Registration
│   ├── css/styles.css
│   ├── js/
│   └── images/products/
└── tests/
    └── api.test.js         # End-to-end API & DB transaction tests
```

## Getting Started

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Start the server**
   ```bash
   npm start
   ```
   Then open `http://localhost:3000`.

3. **Run tests**
   ```bash
   npm test
   ```

## API Endpoints

| Method | Endpoint | Description | Auth |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Register a new customer account | Public |
| `POST` | `/api/auth/login` | Log in and set session cookie | Public |
| `POST` | `/api/auth/logout` | Clear session cookie | Public |
| `GET` | `/api/auth/me` | Fetch current authenticated user | Required |
| `GET` | `/api/products` | List products (`?category=`, `?q=`, `?sort=`) | Public |
| `GET` | `/api/products/:idOrSlug` | Get product details + related items | Public |
| `POST` | `/api/orders` | Place order & decrement stock atomically | Required |
| `GET` | `/api/orders` | List authenticated user's orders | Required |
| `GET` | `/api/orders/:id` | Get a single order belonging to the user | Required |
---

## Author & Portfolio

Built by **Bright Bentum Eshun (DEV CYPHER)** — explore more projects and technical writing at **[https://phantom-cypher.github.io/](https://phantom-cypher.github.io/)**.