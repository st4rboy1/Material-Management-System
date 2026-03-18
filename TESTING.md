# Testing Guide - Material Management System

This guide covers how to run, test, and validate the Material Management System.

## Table of Contents

- [Running the Application](#running-the-application)
- [Login Credentials](#login-credentials)
- [Testing Features](#testing-features)
- [Running Tests](#running-tests)
- [API Testing](#api-testing)
- [Load Testing](#load-testing)

---

## Running the Application

### Option 1: Docker (Recommended)

**Fastest and easiest way to get started:**

```bash
docker-compose up
```

Access the application:
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:5000
- **API Docs**: http://localhost:5000/api-docs

For detailed Docker setup, see [DOCKER_SETUP.md](./DOCKER_SETUP.md).

### Option 2: Manual Setup (Without Docker)

**Prerequisites:**
- Node.js 20+
- npm 10+
- PostgreSQL 14+ (or use Laragon)
- Git

**Setup:**

```bash
# Install dependencies
npm ci

# Configure environment variables
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

# Set up database
cd backend
npx prisma migrate dev
npm run seed
cd ..

# Start development servers (in separate terminals)
npm run dev        # Both frontend + backend
# OR:
npm run backend    # Terminal 1
npm run frontend   # Terminal 2
```

Access the application:
- **Frontend**: http://localhost:3000
- **Backend**: http://localhost:5000

---

## Login Credentials

Once seeded with sample data, use these test accounts:

### Admin Account
```
Email:    admin@example.com
Password: Admin@123
```

### Manager Account
```
Email:    manager@example.com
Password: Manager@123
```

### Staff Account
```
Email:    staff@example.com
Password: Staff@123
```

---

## Testing Features

### 1. Dashboard

✅ **Verify on dashboard loads with:**
- Real-time statistics
- Charts and graphs
- Low-stock alerts
- Reorder alerts
- Recent transactions

**Steps:**
1. Login with any account
2. Check all widgets render with data
3. Verify numbers update correctly after creating materials/POs

### 2. Materials Management

✅ **Create a Material:**
1. Go to **Inventory Management → Materials**
2. Click **+ Add Material**
3. Fill in:
   - SKU: `TEST-001`
   - Name: `Test Material`
   - Category: (select any)
   - Warehouse: (select any)
   - Stock: `100`
   - Low Stock Threshold: `10`
   - Reorder Point: `20`
4. Click **Create**
5. Verify material appears in list

✅ **Edit a Material:**
1. Click the **Pencil icon** on any material row
2. Change the name or stock quantity
3. Click **Update**
4. Verify changes saved

✅ **View Material Details:**
1. Click the **Eye icon** on any material row
2. Verify all details display correctly

✅ **Generate QR Code:**
1. Click **QR Code** button in material view modal
2. Verify QR code generates and is scannable

### 3. Purchase Orders

✅ **Create a Purchase Order:**
1. Go to **Supply Chain → Purchase Orders**
2. Click **+ New Order**
3. Fill in:
   - Supplier: (select any)
   - Warehouse: (select any)
4. In **Order Items**:
   - Material: (select any)
   - Quantity: `10`
5. Click **Create**
6. Verify PO appears in list with "Draft" status

✅ **Approve a Purchase Order:**
1. Click on the draft PO
2. Click **Approve**
3. Verify status changes to "Approved"

✅ **Receive a Purchase Order:**
1. Click on approved PO
2. Click **Receive**
3. Set received quantity (e.g., `8` if ordered `10`)
4. Click **Confirm**
5. Verify:
   - PO status → "Received"
   - Material stock increased

### 4. Inventory Transactions

✅ **Create an Issue Transaction:**
1. Go to **Inventory Management → Transactions**
2. Click **+ Add Transaction**
3. Select Type: **Issue**
4. Fill in:
   - Material: (select any)
   - Quantity: `5`
   - Department: (select any)
   - Warehouse: (select source)
5. Click **Create**
6. Verify:
   - Transaction appears in list
   - Material stock decreased by 5

✅ **Create a Transfer:**
1. **Type**: Transfer
2. Fill in:
   - Material
   - Quantity
   - From Warehouse
   - To Warehouse
3. Click **Create**
4. Verify material quantity redistributed across warehouses

### 5. User Management (Admin Only)

✅ **Create a New User:**
1. Go to **Admin → Users**
2. Click **+ Add User**
3. Fill in:
   - Email: `newuser@example.com`
   - First Name: `Test`
   - Last Name: `User`
   - Role: `Staff`
4. Click **Create**
5. Verify user appears in list

✅ **Edit User:**
1. Click **Pencil icon** on any user
2. Change name or role
3. Click **Update**
4. Verify changes saved

### 6. Dark/Light Mode

✅ **Toggle Theme:**
1. Click **Theme toggle** (circle/moon icon) in top-right
2. Verify UI switches between light and dark
3. Refresh page
4. Verify theme persists

### 7. Permissions Testing

✅ **Test Role Restrictions:**

**As Admin:**
- Can create/edit/delete materials ✅
- Can manage users ✅
- Can approve POs ✅

**As Manager:**
- Can create/edit materials ✅
- Can approve POs ✅
- Cannot delete materials ❌
- Cannot manage users ❌

**As Staff:**
- Can create transactions ✅
- Cannot approve POs ❌
- Cannot create materials ❌

### 8. Search & Filter

✅ **Test Material Search:**
1. Go to Materials
2. Type in search (e.g., "Steel")
3. Verify results filter in real-time

✅ **Test Category Filter:**
1. Click category dropdown
2. Select a category
3. Verify materials filter by category

### 9. Export

✅ **Export Materials to Excel:**
1. Go to Materials
2. Click **Export → Excel**
3. Verify `.xlsx` file downloads
4. Open in Excel/Google Sheets
5. Verify data matches UI

### 10. Notifications

✅ **Test Notification Bell:**
1. Click **Bell icon** (top-right)
2. Verify Alerts/Activity/Inbox tabs show data
3. Create a PO and approve it
4. Verify notification appears

---

## Running Tests

### Backend Tests

```bash
cd backend

# Run all tests with coverage
npm test

# Run in watch mode (re-runs on file changes)
npm run test:watch

# Run coverage report
npm test -- --coverage
```

**Test Coverage:**
- Unit tests: Controllers, middleware, utilities
- Integration tests: Full API endpoint workflows
- Mock Prisma for database operations

### Frontend Tests

```bash
cd frontend

# Run all tests
npm test

# Run in watch mode
npm run test:watch

# Run with UI
npm run test:ui
```

**Test Coverage:**
- Component rendering
- User interactions
- API mocking
- Form validation

### E2E Tests (Playwright)

```bash
# Install Playwright (first time only)
npx playwright install chromium

# Run tests
npx playwright test

# Run specific test
npx playwright test auth.spec.ts

# Visual mode (watch tests as they run)
npx playwright test --headed

# Debug mode (step through tests)
npx playwright test --debug
```

**Test Scenarios:**
- User authentication (login/logout)
- Material CRUD operations
- Purchase order workflow
- Role-based access control

---

## API Testing

### Using Swagger/OpenAPI Docs

**Interactive API Testing (No code required):**

1. Start the backend: `npm run backend` (or via Docker)
2. Visit: http://localhost:5000/api-docs
3. Click on any endpoint
4. Click **Try it out**
5. Fill in parameters
6. Click **Execute**
7. View response

### Using cURL

**Test Material List:**

```bash
# Get all materials
curl -X GET http://localhost:5000/api/materials \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"

# Search materials
curl -X GET "http://localhost:5000/api/materials?search=steel" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

**Test User Login:**

```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@example.com",
    "password": "Admin@123"
  }'
```

Response includes JWT token:
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": { "id": "...", "email": "...", "role": "..." }
}
```

### Using Postman

1. Import API spec: `http://localhost:5000/api-docs`
2. Create a new request
3. Set method (GET, POST, etc.)
4. Set URL (e.g., `http://localhost:5000/api/materials`)
5. Add JWT in **Authorization** tab:
   - Type: **Bearer Token**
   - Token: (paste from login response)
6. Click **Send**

---

## Load Testing

### Using k6 (Performance Testing)

**Prerequisites:**
- k6 installed: https://k6.io/docs/get-started/installation/

**Run Load Tests:**

```bash
# Auth flow test
k6 run k6/auth.js

# Materials test
k6 run k6/materials.js

# Purchase orders test
k6 run k6/purchaseOrders.js

# Custom load profile
k6 run --duration 30s --vus 10 k6/materials.js
```

**Load Profile Options:**

```bash
# Smoke test: 1 user, 60 seconds
k6 run -e PROFILE=smoke k6/materials.js

# Load test: 50 users
k6 run -e PROFILE=load k6/materials.js

# Stress test: 200 users
k6 run -e PROFILE=stress k6/materials.js
```

**Expected Results:**
- Sub-500ms response times under load
- No error rate under 1%
- Database handles concurrent requests

---

## Troubleshooting

### "Cannot connect to Docker daemon"

**Solution:**
1. Ensure Docker Desktop is running
2. Restart Docker Desktop
3. Verify: `docker ps`

### "Database connection refused"

**Docker:**
```bash
# Check database is healthy
docker-compose ps

# View database logs
docker-compose logs database
```

**Manual Setup:**
- Ensure PostgreSQL is running
- Verify connection string in `backend/.env`
- Check username/password match

### "Login fails with 403 Forbidden"

**Solution:**
- Verify user account is **active** (not deactivated)
- Check user exists in database via Prisma Studio: `npm run db:studio`
- Try default test credentials (see [Login Credentials](#login-credentials))

### "Port already in use"

**Docker:**
```bash
# Change ports in .env
FRONTEND_PORT=3001
API_PORT=5001

# Restart
docker-compose down && docker-compose up
```

**Manual:**
- Kill process using the port
- Or change `vite.config.ts` and `backend/.env`

### "Tests fail with connection errors"

**Solution:**
```bash
# Ensure test database is ready
npx prisma migrate deploy --skip-generate

# Clear all data and reseed
npx prisma migrate reset

# Run tests again
npm test
```

---

## Checklist: Quick Verification

After running the app, verify these work:

- [ ] Frontend loads at http://localhost:3000
- [ ] Backend API responds at http://localhost:5000
- [ ] Login works with test credentials
- [ ] Dashboard displays with data
- [ ] Can create a material
- [ ] Can create a purchase order
- [ ] Can receive a PO (stock increases)
- [ ] Dark mode toggle works
- [ ] Logout works
- [ ] API docs visible at /api-docs

---

## Next Steps

1. ✅ Run the application (Docker or manual)
2. ✅ Login with test credentials
3. ✅ Test features listed above
4. ✅ Run unit/integration tests
5. ✅ Run E2E tests
6. ✅ Report issues to GitHub

For issues or questions, check the relevant documentation or create a GitHub issue.
