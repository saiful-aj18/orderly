# Orderly — Restaurant WhatsApp Ordering Website

A JavaScript/JSX starter for a restaurant storefront built with Next.js App Router, Tailwind CSS v4, MongoDB/Mongoose, and WhatsApp click-to-chat checkout for shortcut E- Commerce.

## Requirements
- Node.js 20.9+ (Node 22 LTS recommended)
- npm
- MongoDB Atlas account for persistent menu management (the storefront also has demo mode without MongoDB)

## 1. Install and run

```bash
npm install
cp .env.example .env.local
npm run dev
```

On Windows PowerShell, copy the environment file with:

```powershell
Copy-Item .env.example .env.local
```

Open http://localhost:3000.

## 2. Configure environment variables

Edit `.env.local`:

- `MONGODB_URI`: MongoDB Atlas connection string. Replace username/password and database name. In Atlas, add your current IP under Network Access and create a database user.
- `ADMIN_EMAIL`: admin login email.
- `ADMIN_PASSWORD`: strong admin password; do not use the sample value in production.
- `JWT_SECRET`: a random secret of at least 32 characters.
- `NEXT_PUBLIC_RESTAURANT_NAME`: name displayed on the storefront.
- `NEXT_PUBLIC_WHATSAPP_NUMBER`: WhatsApp number including country code, digits only. Bangladesh numbers use `8801...`, without `+`, spaces, or dashes.
- `NEXT_PUBLIC_CURRENCY`: reserved for later currency-label customization; current starter UI displays `৳`.

Restart `npm run dev` after changing `.env.local`.

## 3. Routes
- `/` — restaurant storefront, categories, search, product cards
- `/cart` — local-storage cart and quantity controls
- `/checkout` — customer details and WhatsApp pre-filled message
- `/admin/login` — admin login
- `/admin/products` — add and delete menu items (requires MongoDB)
- `GET /api/products` — public menu endpoint
- `POST /api/products` — authenticated create endpoint
- `PATCH /api/products/:id` — authenticated update endpoint
- `DELETE /api/products/:id` — authenticated delete endpoint

## 4. Demo mode and MongoDB
Without `MONGODB_URI`, `GET /api/products` serves sample menu items so you can test the customer-facing pages. Persistent admin product management requires MongoDB Atlas. Demo items are read-only and cannot be edited/deleted.

## 5. Before selling/deploying
- Change all example credentials and use a unique long `JWT_SECRET`.
- Add your real restaurant name, menu, prices, images, WhatsApp number, delivery areas and opening hours.
- Use image URLs you have permission to use; preferably upload client-owned photos to an image service.
- Add rate limiting and CSRF/origin protections before production use, especially if exposing admin login publicly.
- Test the WhatsApp message on mobile and desktop. The customer must press Send in WhatsApp; opening the link does not itself submit an order.
- The starter does not process payments or automatically store orders. Do not claim orders are confirmed until the restaurant replies.

## Build

```bash
npm run build
npm start
```
