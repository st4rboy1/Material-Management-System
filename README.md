# Material Management System (MMS)

A comprehensive full-stack Material Management System built with **React**, **Node.js/Express**, and **PostgreSQL**. Features JWT authentication, role-based access control, real-time dashboard analytics, inventory tracking, purchase order management, and more.

---

## Features

### Core
- **Dashboard** — Real-time stats, stock trends (LineChart), category distribution (PieChart), monthly usage (BarChart), low-stock alerts, recent transactions
- **Materials CRUD** — Full inventory management with SKU, barcode/QR code generation, category/warehouse assignment, low-stock thresholds
- **Categories CRUD** — Hierarchical category management with parent-child support
- **Suppliers CRUD** — Supplier profiles with contact info, rating, and payment terms
- **Inventory Transactions** — Stock-in, stock-out, transfer, adjustment, return tracking with automatic quantity updates
- **Purchase Orders** — Create, approve/reject workflow with line items and automatic stock update on approval
- **Warehouses** — Multi-warehouse support with manager assignment

### Advanced
- **Authentication & Authorization** — JWT tokens, bcrypt password hashing, role-based access (Admin / Manager / Staff)
- **Dark/Light Mode** — Persistent theme toggle via `ThemeContext` + localStorage
- **CSV & Excel Export** — Export materials, transactions, and purchase orders
- **QR Code/Barcode** — Generate QR codes for materials
- **Email Notifications** — Low-stock alert emails via Nodemailer
- **Audit Log** — Track all user actions with filters (action, entity, date)
- **User Management** — Admin panel for managing users, roles, and account status
- **API Documentation** — Auto-generated Swagger/OpenAPI docs at `/api-docs`

---

## Tech Stack

| Layer      | Technology |
|------------|-----------|
| Frontend   | React 18, Material UI 6, React Router 6, Recharts, Axios, Notistack, **TypeScript** |
| Backend    | Node.js, Express.js, PostgreSQL (pg), JWT, bcryptjs, express-validator |
| Database   | PostgreSQL 14+ with UUID extension |
| Docs       | Swagger (swagger-jsdoc + swagger-ui-express) |
| Security   | Helmet, CORS, express-rate-limit, input validation |
| Export     | xlsx, csv-writer, qrcode |
| Email      | Nodemailer |

---

## Project Structure

```
Material Management System/
├── backend/
│   ├── package.json
│   ├── .env                        # Environment variables
│   ├── src/
│   │   ├── server.js               # Entry point
│   │   ├── app.js                  # Express app setup
│   │   ├── config/
│   │   │   ├── database.js         # PostgreSQL pool
│   │   │   └── swagger.js          # Swagger config
│   │   ├── controllers/
│   │   │   ├── auth.controller.js
│   │   │   ├── user.controller.js
│   │   │   ├── material.controller.js
│   │   │   ├── category.controller.js
│   │   │   ├── supplier.controller.js
│   │   │   ├── transaction.controller.js
│   │   │   ├── purchaseOrder.controller.js
│   │   │   ├── warehouse.controller.js
│   │   │   ├── dashboard.controller.js
│   │   │   ├── audit.controller.js
│   │   │   └── export.controller.js
│   │   ├── routes/
│   │   │   ├── auth.routes.js
│   │   │   ├── user.routes.js
│   │   │   ├── material.routes.js
│   │   │   ├── category.routes.js
│   │   │   ├── supplier.routes.js
│   │   │   ├── transaction.routes.js
│   │   │   ├── purchaseOrder.routes.js
│   │   │   ├── warehouse.routes.js
│   │   │   ├── dashboard.routes.js
│   │   │   ├── audit.routes.js
│   │   │   └── export.routes.js
│   │   ├── middleware/
│   │   │   ├── auth.js             # JWT verification
│   │   │   ├── roleCheck.js        # Role-based guard
│   │   │   ├── errorHandler.js     # Global error handler
│   │   │   ├── validators.js       # express-validator rules
│   │   │   └── validate.js         # Validation runner
│   │   ├── utils/
│   │   │   ├── auditLog.js         # Audit logger
│   │   │   ├── pagination.js       # Pagination helpers
│   │   │   └── email.js            # Email sender
│   │   └── database/
│   │       ├── migrate.js          # Schema migrations
│   │       └── seed.js             # Sample data seeder
│   └── .gitignore
│
└── frontend/
    ├── package.json
    ├── public/index.html
    └── src/
        ├── index.js
        ├── App.js
        ├── theme.js
        ├── routes.js
        ├── services/api.js          # Axios instance
        ├── context/
        │   ├── AuthContext.js        # Auth state & methods
        │   └── ThemeContext.js        # Dark/light mode
        ├── components/
        │   ├── layout/MainLayout.js  # Sidebar + AppBar
        │   └── common/
        │       ├── StatCard.js
        │       ├── PageHeader.js
        │       └── ConfirmDialog.js
        └── pages/
            ├── Login.js
            ├── Register.js
            ├── Dashboard.js
            ├── AuditLog.js
            ├── NotFound.js
            ├── materials/
            │   ├── MaterialList.js
            │   └── MaterialForm.js
            ├── categories/CategoryList.js
            ├── suppliers/
            │   ├── SupplierList.js
            │   └── SupplierForm.js
            ├── transactions/
            │   ├── TransactionList.js
            │   └── TransactionForm.js
            ├── purchaseOrders/
            │   ├── PurchaseOrderList.js
            │   ├── PurchaseOrderForm.js
            │   └── PurchaseOrderDetail.js
            ├── warehouses/WarehouseList.js
            └── users/UserList.js
```

---

## Prerequisites

- **Node.js** 18+ & npm
- **PostgreSQL** 14+

---

## Setup Instructions

### 1. Clone & Install

```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### 2. Configure Environment

Edit `backend/.env` with your settings:

```env
PORT=5000
DB_HOST=localhost
DB_PORT=5432
DB_NAME=material_management
DB_USER=postgres
DB_PASSWORD=your_password
JWT_SECRET=your-secret-key-change-in-production
JWT_EXPIRES_IN=24h
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
FRONTEND_URL=http://localhost:3000
```

### 3. Create Database & Run Migrations

```bash
# Create the PostgreSQL database
createdb material_management

# Run migrations (creates all tables, indexes, triggers)
cd backend
npm run migrate

# Seed sample data (roles, users, categories, warehouses, suppliers, materials, etc.)
npm run seed
```

### 4. Start the Application

```bash
# Terminal 1 — Backend (port 5000)
cd backend
npm run dev

# Terminal 2 — Frontend (port 3000)
cd frontend
npm start
```

Open **http://localhost:3000** in your browser.

---

## Test Accounts

| Role    | Email              | Password     |
|---------|-------------------|-------------|
| Admin   | admin@mms.com     | Password123! |
| Manager | manager@mms.com   | Password123! |
| Staff   | staff1@mms.com    | Password123! |
| Staff   | staff2@mms.com    | Password123! |

---

## API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login & get JWT |
| GET  | `/api/auth/me` | Get current user |
| PUT  | `/api/auth/change-password` | Change password |

### Materials
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET    | `/api/materials` | List (search, filter, paginate) |
| GET    | `/api/materials/:id` | Get by ID |
| POST   | `/api/materials` | Create (Admin/Manager) |
| PUT    | `/api/materials/:id` | Update (Admin/Manager) |
| DELETE | `/api/materials/:id` | Delete (Admin) |
| GET    | `/api/materials/low-stock` | Low stock alerts |
| GET    | `/api/materials/:id/barcode` | Generate QR code |

### Categories
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET    | `/api/categories` | List all |
| GET    | `/api/categories/:id` | Get by ID |
| POST   | `/api/categories` | Create (Admin/Manager) |
| PUT    | `/api/categories/:id` | Update (Admin/Manager) |
| DELETE | `/api/categories/:id` | Delete (Admin) |

### Suppliers
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET    | `/api/suppliers` | List all |
| GET    | `/api/suppliers/:id` | Get by ID |
| POST   | `/api/suppliers` | Create (Admin/Manager) |
| PUT    | `/api/suppliers/:id` | Update (Admin/Manager) |
| DELETE | `/api/suppliers/:id` | Delete (Admin) |

### Transactions
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET    | `/api/transactions` | List (filter by type) |
| GET    | `/api/transactions/:id` | Get by ID |
| POST   | `/api/transactions` | Create (auto-updates stock) |

### Purchase Orders
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET    | `/api/purchase-orders` | List all |
| GET    | `/api/purchase-orders/:id` | Get with items |
| POST   | `/api/purchase-orders` | Create new order |
| PUT    | `/api/purchase-orders/:id` | Update (pending only) |
| PUT    | `/api/purchase-orders/:id/approve` | Approve & receive stock |
| PUT    | `/api/purchase-orders/:id/reject` | Reject order |

### Warehouses
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET    | `/api/warehouses` | List all |
| POST   | `/api/warehouses` | Create (Admin/Manager) |
| PUT    | `/api/warehouses/:id` | Update |
| DELETE | `/api/warehouses/:id` | Delete (Admin) |

### Dashboard
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET    | `/api/dashboard/stats` | Summary statistics |
| GET    | `/api/dashboard/monthly-usage` | Monthly usage chart data |
| GET    | `/api/dashboard/stock-by-category` | Category distribution |
| GET    | `/api/dashboard/recent-transactions` | Latest 10 transactions |
| GET    | `/api/dashboard/low-stock-alerts` | Low stock items |
| GET    | `/api/dashboard/stock-trends` | Stock trends over time |

### Users (Admin)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET    | `/api/users` | List users |
| POST   | `/api/users` | Create user |
| PUT    | `/api/users/:id` | Update user |
| DELETE | `/api/users/:id` | Delete user |
| GET    | `/api/users/roles/list` | List roles |

### Export
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET    | `/api/export/materials/csv` | Export materials CSV |
| GET    | `/api/export/materials/excel` | Export materials Excel |
| GET    | `/api/export/transactions/csv` | Export transactions CSV |
| GET    | `/api/export/transactions/excel` | Export transactions Excel |

### Audit Log
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET    | `/api/audit` | List logs (filter by action, entity) |

---

## Swagger API Docs

Once the backend is running, visit:

**http://localhost:5000/api-docs**

Interactive exploration of all endpoints with request/response schemas.

---

## Role Permissions

| Feature | Admin | Manager | Staff |
|---------|-------|---------|-------|
| View Dashboard | ✅ | ✅ | ✅ |
| View Materials | ✅ | ✅ | ✅ |
| Create/Edit Materials | ✅ | ✅ | ❌ |
| Delete Materials | ✅ | ❌ | ❌ |
| Manage Categories | ✅ | ✅ | ❌ |
| Manage Suppliers | ✅ | ✅ | ❌ |
| Create Transactions | ✅ | ✅ | ✅ |
| Create Purchase Orders | ✅ | ✅ | ✅ |
| Approve/Reject POs | ✅ | ✅ | ❌ |
| Manage Warehouses | ✅ | ✅ | ❌ |
| Manage Users | ✅ | ❌ | ❌ |
| View Audit Log | ✅ | ✅ | ❌ |
| Export Data | ✅ | ✅ | ✅ |

---

## TypeScript Support

The frontend is configured with full TypeScript support. See [TYPESCRIPT_MIGRATION.md](TYPESCRIPT_MIGRATION.md) for:
- Status of ongoing TypeScript migration
- Guide for converting remaining `.js` files to `.tsx`
- Type definitions and best practices
- VS Code setup recommendations

---
