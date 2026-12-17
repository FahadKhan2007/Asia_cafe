# ASIA CAFE — Enterprise Restaurant Ordering & Management Ecosystem

**Tagline:** *Delicious Food, Delivered Fresh!*  
**Interfaces:** Customer Website (`/`) • Self-Service Touch Kiosk (`/kiosk`) • QR Table Ordering (`/qr/:qrToken`) • Waiter Mobile Portal (`/waiter`) • POS Register (`/pos`) • Restaurant Admin (`/admin/*`) • Kitchen Display System (`/kitchen`) • Delivery Rider Portal (`/delivery`)

---

## 1. Project Overview
ASIA CAFE is a full-stack enterprise Quick Service Restaurant (QSR) ordering, kitchen operations, delivery dispatch, inventory management, and customer loyalty platform built with the MERN stack, Express 5, React 19, Tailwind CSS, Recharts, and Socket.IO.

## 2. Three Integrated Interfaces
1. **Customer Website (`/`)**: Browse 16 food categories and 160 dishes priced in Pakistani Rupees (`Rs.` / PKR), customize meals dynamically, manage persistent carts, reserve tables, redeem loyalty points, pay via Cash on Delivery or configurable Pakistan payment gateways, and track orders in real time via Socket.IO.
2. **Restaurant Admin Dashboard (`/admin/*`)**: 14 enterprise modules covering Recharts revenue/product analytics, product & category CRUD, live order orchestration, customer moderation, coupon limits, review moderation, ingredient BOM inventory deduction, RBAC staff management, delivery zones & rider dispatch, table reservations, CSV/printable financial reports, CRM notifications, and store settings.
3. **Kitchen Display System (`/kitchen`) & Rider Portal (`/delivery`)**: Live 4-column kitchen ticket board synchronized over Socket.IO with live prep timers and optional chime alerts, paired with a dedicated Rider Delivery Portal for assigned dispatches.

## 3. Technology Stack
- **Frontend:** React 19, Vite 6, React Router 6, Tailwind CSS, Lucide React, Framer Motion, Axios, Context API, Recharts, Socket.IO Client
- **Backend:** Node.js 24 LTS, Express 5, MongoDB / MongoDB Atlas, Mongoose 8, JWT Auth + HttpOnly Cookies, bcryptjs, Socket.IO, Multer, Cloudinary, Nodemailer, Zod validation
- **Testing:** Vitest + React Testing Library + JSDOM (Frontend), Node.js Test Runner + Supertest (Backend)

## 4. Brand Identity & Theme System
- **Primary Red:** `#DC2626`
- **Golden Yellow:** `#F59E0B`
- **Dark Slate:** `#0F172A`
- **White:** `#FFFFFF`
- Full Light and Dark mode switching persisted via `ThemeContext` (`asia_cafe_theme`).

## 5. Folder Structure
```text
d:\Asia cafe
├── .env.example
├── render.yaml
├── README.md
├── backend
│   ├── config/db.js
│   ├── controllers/        # auth, product, category, order, payment, coupon, review, setting, reservation, notification, inventory, staff, engagement, audit, supplier, expense, tenant
│   ├── middleware/         # authMiddleware (RBAC + cookies + session revocation), errorMiddleware, securityMiddleware (Express 5 mongoSanitize + CSRF), tenantMiddleware
│   ├── models/             # User, Product, Category, Order, Coupon, Review, Setting, Payment, Refund, Reservation, Notification, Inventory, InventoryPurchase, InventoryMovement, Supplier, OperationalExpense, AuditLog, Tenant, Staff, Delivery, LoyaltyTransaction, ContactMessage, Subscriber
│   ├── routes/             # 18 modular route groups
│   ├── services/           # inventoryService, notificationService, paymentService, auditService, payments/* adapters
│   ├── sockets/index.js    # Socket.IO JWT rooms & public tracking rooms
│   ├── tests/              # api.test.js + enterprise.test.js (node --test + Supertest suite)
│   ├── utils/              # money.js (integer paisa math), totp.js (RFC 6238 2FA), transaction.js, sendEmail.js
│   ├── validators/schemas.js
│   ├── seeder.js           # Seeds 16 categories, 160 PKR dishes, inventory, staff, coupons, orders
│   └── server.js
└── frontend
    ├── vercel.json
    ├── vite.config.js
    └── src
        ├── api/api.js
        ├── context/        # AuthContext, CartContext, ThemeContext, ToastContext, SocketContext, WishlistContext
        ├── components/     # layout/*, ui/*
        ├── pages/          # Home, Menu, FoodDetails, Cart, Checkout, OrderConfirmation, OrderTracking, OrderDetail, Reservations, MyAccount, MyOrders, Offers, Favorites, ContactUs, Auth pages
        ├── pages/kitchen/  # KitchenKDS.jsx
        ├── pages/delivery/ # DeliveryPortal.jsx
        ├── pages/admin/    # All 14 Admin Dashboard pages
        ├── tests/          # Vitest + RTL component tests
        └── utils/currency.js
```

## 6. Menu Catalog (16 Categories × 10 Dishes = 160 Products)
1. Burgers (10)
2. Pizza (10)
3. Fried Chicken (10)
4. Sandwiches (10)
5. Shawarma (10)
6. French Fries (10)
7. Pasta (10)
8. BBQ (10)
9. Rice and Biryani (10)
10. Fast Food Combos (10)
11. Snacks (10)
12. Desserts (10)
13. Ice Cream (10)
14. Cold Drinks (10)
15. Fresh Juices (10)
16. Coffee and Tea (10)

Every dish includes unique SKU (`AC-001-BUR` .. `AC-160-COF`), PKR pricing, stock quantity, preparation time, nutrition breakdown, Veg/Non-Veg flag, ingredients, and customizable sizes/add-ons/drink choices/spice levels.

## 7. Pricing Integrity & Integer Paisa Math
All checkout math in `backend/utils/money.js` operates in integer paisa (`Rs. 1 = 100 paisa`) before converting back for display. Client-supplied unit prices during `POST /api/orders` are ignored — the backend re-reads every product, size surcharge, drink surcharge, add-on, coupon, loyalty redemption, zone fee, and tax percentage directly from MongoDB.

## 8. Customer Features & Customization Engine
- Multi-criteria menu filtering: category, live search, max price (PKR), Veg/Non-Veg, Spicy, Best Sellers, and sorting (recommended, price asc/desc, popularity, rating, newest) with pagination.
- Food Customizer Modal supporting add-to-cart and in-cart editing for sizes, extra toppings/sauces, spice level, drink selection, ingredient removals, and cooking instructions.
- Persistent database-backed cart (`PUT /api/auth/cart`) for signed-in users and localStorage persistence for guests.

## 9. Checkout, Delivery Zones & Pickup Orders
- Guest checkout & logged-in checkout with quick-fill saved addresses.
- Toggle between **Home Delivery** (by configured zone fee/min-order) and **Self Pickup** (zero delivery fee + pickup time slot).
- Dynamic Free Delivery Progress Bar (`Rs. 2,500` default threshold).

## 10. Payment Methods (Cash on Delivery & Pakistan Gateways)
- **Cash on Delivery (COD)** is always functional.
- **Online Payment** supports configurable integration for **Safepay Pakistan**, **PayFast Pakistan**, **JazzCash**, and **Easypaisa**:
  - Gateway configuration readiness is reported via `GET /api/payments/config`.
  - Webhooks verify HMAC signatures against raw request bodies (`req.rawBody`) and prevent duplicate webhook processing (`processedWebhookIds`).
  - No fake online payments are ever simulated when merchant credentials are absent.

## 11. Real-Time Order Lifecycle (Socket.IO)
Supports `Order Placed`, `Order Confirmed`, `Preparing`, `Ready for Pickup`, `Out for Delivery`, `Arriving`, `Delivered`, `Picked Up`, `Cancelled`, and `Rejected`. Every transition appends a permanent entry (`previousStatus`, `status`, `timestamp`, `updatedBy`, `note`) to `statusTimeline` and broadcasts updates via Socket.IO.

## 12. Kitchen Display System (KDS) & Rider Portal
- `/kitchen`: Real-time 4-column board (`New Orders`, `Preparing`, `Ready for Pickup`, `Dispatched`) with live per-ticket elapsed timer and optional audio chime.
- `/delivery`: Dedicated portal showing assigned rider tasks, customer address/phone, COD collection amount, and status progression synced back to `Order`.

## 13. Inventory & Automated Recipe Deduction
Confirming orders atomically decrements product `stockQuantity` and linked `Inventory` ingredient BOM quantities via `inventoryService.js`. Low-stock/out-of-stock states trigger admin Socket.IO notifications and automatically mark dependent dishes unavailable when ingredients hit `0`.

## 14. Customer Account, Loyalty & Reservations
- Password reset flow (never leaks reset tokens in API responses), profile & address book CRUD, wishlist sync, recently viewed products, account deletion requests, order cancellation, 1-click reorder, printable tax invoices, and table reservations (`/reservations`).
- Customers earn loyalty points on completed orders and can redeem points directly at checkout.

## 15. Security, 2FA, Audit Logs & Multi-Tenancy Architecture
- Express 5-safe recursive key sanitization (`mongoSanitize`) without reassigning `req.query`.
- Double-submit CSRF guard (`asia_cafe_csrf` + `X-CSRF-Token`) alongside HttpOnly JWT cookies (`asia_cafe_token`) and Bearer headers.
- Server-side **session revocation** (`tokenVersion` + `passwordChangedAt`) on logout, password change, and `/api/auth/logout-all`.
- Optional **TOTP 2FA** (`backend/utils/totp.js`) with Base32 enrollment, 6-digit code enforcement, one-time hashed recovery codes, and password re-authentication to disable for `restaurant_admin` & `super_admin`.
- **Immutable `AuditLog`** tracking actor, action, entity, previous/updated values, IP, and user-agent while redacting sensitive secrets.
- **Granular RBAC Permissions Matrix** (`requirePermission(...)`) across Products, Categories, Orders, Customers, Payments, Refunds, Inventory, Staff, Reservations, Reports, Settings, Audit, and Tenants.
- **Multi-Tenant Isolation** (`tenantMiddleware.js`) scoping tenant-bound users and queries strictly by `tenantId` + Super Admin `/api/tenants` management.

## 16. Environment Configuration
Copy `.env.example` to `backend/.env` and configure values:
- `MONGO_URI`, `JWT_SECRET`, `FRONTEND_URL`, `BACKEND_URL`
- Optional Cloudinary (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`) — automatically falls back to local `backend/uploads` when omitted.
- Optional SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_EMAIL`, `SMTP_PASSWORD`) — when omitted, `sendEmail.js` logs skipped delivery honestly without claiming email delivery.
- Optional Gateway credentials for Safepay, PayFast, JazzCash, Easypaisa.
- Optional V2 integrations (`GEMINI_API_KEY` for AI ranking, `SMS_API_KEY`/`SMS_SENDER_ID`, `REDIS_URL`) — free deterministic fallbacks remain active when omitted.

## 17. Local Setup & Database Seeding
```bash
# 1. Install dependencies
cd backend && npm install
cd ../frontend && npm install

# 2. Seed local MongoDB database (16 categories, 160 PKR products, inventory, staff, coupons)
cd ../backend && npm run seed

# 3. Start backend (port 5000) & frontend (port 5173)
npm run dev
# In a second terminal:
cd ../frontend && npm run dev
```

## 18. Testing & Verification
```bash
# Backend integration & API security tests (Node test runner + Supertest)
cd backend && npm test

# Frontend UI & component tests (Vitest + React Testing Library)
cd ../frontend && npm test

# Frontend production build check
npm run build
```

## 19. Deployment Guide (Vercel + Render + MongoDB Atlas)
1. Provision a MongoDB Atlas cluster and set `MONGO_URI` in Render.
2. Deploy `backend/` as a Node web service using `render.yaml`, setting `FRONTEND_URL`, `BACKEND_URL`, `JWT_SECRET`, and any optional Cloudinary/SMTP/payment gateway secrets via environment variables.
3. Deploy `frontend/` to Vercel (SPA fallback configured in `frontend/vercel.json`) with `VITE_API_URL` pointing to your Render backend `/api` origin.
4. Change or rotate seeded administrative passwords before going live in production; never store production credentials in version control.

## 20. API Reference Summary
- `/api/health` — Service & DB health check
- `/api/auth/*` — Register, login, logout, profile, addresses, cart sync, wishlist, loyalty, delete request, admin customer management
- `/api/categories` & `/api/products` — Menu catalog, filters, CRUD
- `/api/orders` — Checkout, masked public tracking, customer cancel, admin analytics (`stats/summary`), CSV export
- `/api/payments` — Gateway config readiness, initiation, HMAC webhooks, admin refunds
- `/api/reservations` — Dine-in table reservations & status workflow
- `/api/inventory` & `/api/staff` — Stock management, RBAC staff accounts, delivery rider dispatch
- `/api/notifications` & `/api/engagement` — Real-time broadcasts, contact inquiries, newsletter subscribers
- `/api/coupons`, `/api/reviews`, `/api/settings`, `/api/upload`
- `/api/pos/*` — POS cashier shift open/close/cash movements, dining tables, counter billing & receipt refunds
- `/api/crm/*` — Customer LTV segments (`VIP`/`Frequent`/`At-Risk`/`New`), campaigns, abandoned cart recovery, digital gift cards & referrals
- `/api/recommendations` & `/api/meal-deals/*` — Personalized AI/smart food recommendations & Custom Meal Deal Builder
- `/api/hr/*` — Employee clock-in/out attendance, shift schedules, leave approvals & PKR payroll
- `/api/branches/*` — Multi-branch & franchise management, branch inventory isolation & revenue comparison
- `/api/inventory/expiring`, `/api/inventory/transfers`, `/api/inventory/reconcile` — Batch expiry alerts, inter-branch stock transfers & cycle count reconciliation
- `/api/docs` & `/api/docs.json` — Interactive OpenAPI 3.0.3 API Reference

## 20B. Enterprise V2.0 & V3.0 Operations Modules
- **Self-Service Ordering Kiosk (`/kiosk`):** Full-screen touchscreen interface with all 16 categories, Meal Builder mode, full item customization, Dine-in table selection & Takeaway, server integer paisa tax calculation, token generation (`K-XXX`), printable receipts, idle auto-reset, and Admin Kiosk configuration (`/admin/settings`).
- **QR Code Table Ordering (`/qr/:qrToken` & `/admin/operations`):** Unique ISO-standard scannable SVG/PNG QR codes generated per table (`GET /api/ops/tables/:id/qr`), branch & table auto-detection, guest ordering without login, full customization & ingredient substitutions, multiple concurrent orders per table (`activeOrderIds`), Socket.IO live table updates, and strict anti-table-reassignment guards.
- **7-Station Kitchen Display System (`/kitchen`):** Automatic item-to-station routing (`Burger Station`, `Pizza Station`, `Fried Chicken Station`, `BBQ Station`, `Drinks Station`, `Desserts Station`, `General Preparation Station`), per-item `Pending`/`Preparing`/`Ready` workflow (`PATCH /api/ops/kitchen/orders/:orderId/items/:itemId/status`), automatic parent-order readiness combination across stations, prep timers, overdue alerts, workload balancing & audio chimes.
- **Operations & Workforce Hub (`/admin/operations` & `/waiter`):** Interactive 2D dining floor plan editor, Waiter mobile ordering portal, Recipe version history & rollback, Prep waste inventory logging, Opening/Closing checklists, Equipment maintenance scheduling, and Automated shift handover reports.
- **Security V2:** Brute-force 5-attempt lockout (`423`), multi-device session listing/revocation, Email & Phone OTP verification, Pakistani phone number validation, suspicious IP login notifications.
- **Live Rider GPS & Delivery OTP:** Real browser Geolocation telemetry relayed via Socket.IO to OpenStreetMap tracking maps (never simulated), 4-digit customer Delivery OTP confirmation, rider earnings ledger.
- **Infrastructure & CI/CD:** In-memory TTL cache abstraction (`backend/services/cacheService.js`), async background job queue (`backend/services/jobQueue.js`), structured JSON secret-redacting logger (`backend/utils/logger.js`), MongoDB snapshot backup/restore (`backend/utils/backup.js`), and GitHub Actions CI (`.github/workflows/ci.yml`).

## 21. License
MIT License — ASIA CAFE Enterprise Ecosystem.
