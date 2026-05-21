# Database Management Guide

## Overview

The Material Management System includes tools for comprehensive database management, including cleanup and real data import. This guide covers:

- Removing all seeded dummy data
- Importing your real business data using the seedReal.js template
- Keeping the database structure intact
- Resetting to a clean state for production use
- Alternative import methods (API and direct SQL)

## Available Commands

### Clean Database (Remove All Dummy Data)

#### Using Docker (Recommended - When Containers Are Running)

```bash
# From any directory, runs the cleanup inside the running backend container
docker exec mms-backend-api npm run clean:database
```

#### Using Local Node (Requires DATABASE_URL Environment Variable)

```bash
# From the backend directory
cd backend
npm run clean:database

# Or from the root directory
npm run backend:exec -- npm run clean:database
```

**Note:** The Docker approach is recommended because the `DATABASE_URL` environment variable is automatically configured in the container. Running locally requires the environment variable to be set in your shell.

### Re-seed with Dummy Data (After Cleanup)

```bash
# Using Docker (Recommended)
docker exec mms-backend-api npm run seed

# Or locally
cd backend
npm run seed
```

### Import Real Data (Using Template)

```bash
# Using Docker (Recommended)
docker exec mms-backend-api npm run seed:real

# Or locally
cd backend
npm run seed:real
```

**Important:** Before running this command:
1. Clean your database first: `docker exec mms-backend-api npm run clean:database`
2. Customize `backend/src/database/seedReal.js` with your actual data
3. See the "Real Data Import" section below for detailed instructions

## What Gets Deleted

The cleanup script removes data from the following tables in dependency order:

| Table | Count | Purpose |
|-------|-------|---------|
| Notifications | ✅ | User notifications |
| Audit Logs | ✅ | System audit trail |
| Floor Seats | ✅ | Office seating assignments |
| Floor Zones | ✅ | Office zone definitions |
| Floor Plans | ✅ | Office floor plans |
| Purchase Order Items | ✅ | Line items in POs |
| Purchase Orders | ✅ | Purchase orders |
| Transactions | ✅ | Material transactions |
| Stock | ✅ | Material inventory levels |
| Materials | ✅ | Material catalog |
| Employees | ✅ | Employee records |
| Departments | ✅ | Department definitions |
| Suppliers | ✅ | Supplier information |
| Warehouses | ✅ | Warehouse locations |
| Categories | ✅ | Material categories |
| Users | ✅ | System users |
| Companies | ✅ | Company records |

## What Is NOT Deleted

The following system-critical data is **preserved**:

- **Roles** - `admin`, `manager`, `staff` (system defaults)
- **Database Schema** - All tables and relationships remain

## Usage Workflow

### Scenario 1: Clean Database for Production Data Import

```bash
# 1. Clean the database (using Docker)
docker exec mms-backend-api npm run clean:database

# 2. Verify cleanup succeeded
npx prisma studio  # Opens visual database browser at http://localhost:5555

# 3. Now import your real data using:
#    - Direct SQL scripts
#    - API calls with your data
#    - Prisma seed with your real data
```

### Scenario 2: Reset Development Environment

```bash
# 1. Clean everything (using Docker)
docker exec mms-backend-api npm run clean:database

# 2. Re-seed with fresh dummy data
docker exec mms-backend-api npm run seed

# 3. Continue development
cd backend
npm run dev
```

### Scenario 3: Quick Reset During Testing

```bash
# Combine operations (using Docker)
docker exec mms-backend-api npm run clean:database && docker exec mms-backend-api npm run seed
```

## Safety Features

✅ **Foreign Key Order** - Deletes are performed in correct dependency order
✅ **Counts Before/After** - Shows how many records were deleted
✅ **Schema Preservation** - Database structure remains unchanged
✅ **Transaction Safety** - Uses Prisma transactions where possible
✅ **Idempotent** - Safe to run multiple times

## Example Output

```
🗑️  Starting database cleanup...

📊 Records before cleanup:
   notifications: 45
   auditLogs: 156
   floorSeats: 28
   floorZones: 4
   floorPlans: 2
   purchaseOrderItems: 89
   purchaseOrders: 15
   transactions: 342
   stock: 156
   materials: 127
   employees: 234
   departments: 8
   suppliers: 19
   warehouses: 12
   categories: 8
   users: 4
   companies: 2

✅ Deleted 45 notifications
✅ Deleted 156 audit logs
✅ Deleted 28 floor seats
✅ Deleted 4 floor zones
✅ Deleted 2 floor plans
✅ Deleted 89 purchase order items
✅ Deleted 15 purchase orders
✅ Deleted 342 transactions
✅ Deleted 156 stock records
✅ Deleted 127 materials
✅ Deleted 234 employees
✅ Deleted 8 departments
✅ Deleted 19 suppliers
✅ Deleted 12 warehouses
✅ Deleted 8 categories
✅ Deleted 4 users
✅ Deleted 2 companies

✅ Database cleanup completed successfully!
🔧 The database schema is preserved. You can now run:

   npm run seed          # to re-seed with dummy data
   or import your own real data
```

## Real Data Import

The system includes a **seedReal.js template** (`backend/src/database/seedReal.js`) for importing your real data. This is the recommended approach.

### Using seedReal.js Template (Recommended)

The template provides a structured way to import all your business data in the correct dependency order.

#### Step 1: Customize the Template

Edit `backend/src/database/seedReal.js` and replace the sample data with your actual information:

```javascript
// Example: Update your company data
const companies = [
  {
    name: 'Acme Manufacturing Inc',
    code: 'ACME-001',
    description: 'Your actual company description',
  },
  // Add all your companies here
];

// Example: Update users
const users = [
  {
    username: 'john.doe',
    email: 'john.doe@acmemanufacturing.com',
    passwordHash: hash,  // Will be hashed automatically
    firstName: 'John',
    lastName: 'Doe',
    roleId: managerRole.id,
    companyId: adminCompany.id,
  },
  // Add all your users here
];

// Continue with departments, warehouses, suppliers, materials, etc.
```

#### Step 2: Prepare Your Data

The template creates data in this order (respecting database relationships):
1. **Roles** - System defaults (created automatically)
2. **Companies** - Your business entities
3. **Users** - System users with login credentials
4. **Departments** - Organizational divisions
5. **Warehouses** - Physical inventory locations
6. **Categories** - Material classification
7. **Suppliers** - Vendor information
8. **Materials** - Products with pricing
9. **Stock Levels** - Initial inventory quantities

#### Step 3: Run the Import

```bash
# Using Docker (Recommended)
docker exec mms-backend-api npm run seed:real

# Or locally (after cleaning)
cd backend
npm run seed:real
```

#### Step 4: Verify the Import

```bash
# Open Prisma Studio to view imported data
npm run db:studio

# Visit http://localhost:5555 and browse your tables
```

### Alternative: API-Based Import

Once the backend is running, use REST API endpoints to create resources:

```bash
# Example: Create a company
# First, login to get a JWT token
TOKEN=$(curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin.real","password":"SecurePassword123!"}' \
  | jq -r '.token')

# Create a company using the token
curl -X POST http://localhost:5000/api/companies \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "name": "Your Company Name",
    "code": "YC001",
    "description": "Company description"
  }'
```

### Alternative: Direct SQL Import

Connect to PostgreSQL and import from SQL:

```bash
# Connect to the running container
docker exec -it mms-postgres-db psql -U postgres -d material_management

# Then run your SQL import commands
\i import_data.sql
```

Or directly from the command line:

```bash
docker exec mms-postgres-db psql -U postgres -d material_management < import_data.sql
```

## Troubleshooting

### Q: Can I undo the cleanup?

**A:** If you have a backup, restore from it. Otherwise, re-run `npm run seed` to get dummy data back.

### Q: Will cleanup affect production data?

**A:** This script only removes data seeded by `seed.js`. Any data imported manually or via API will be deleted if the table is in the cleanup list. **Use with caution in production!**

### Q: How long does cleanup take?

**A:** Typically 1-5 seconds depending on the amount of data. The script will display progress for each deletion.

### Q: Can I selectively delete some data?

**A:** Yes! Edit `cleanDatabase.js` and comment out the sections for tables you want to keep:

```javascript
// Skip deleting suppliers
// if (countBefore.suppliers > 0) {
//   const deleted = await prisma.supplier.deleteMany({});
//   console.log(`✅ Deleted ${deleted.count} suppliers`);
// }
```

## Related Commands

```bash
# View database content
npm run db:studio

# Check database migrations status
npx prisma migrate status

# Validate schema
npx prisma generate

# Reset entire database (destructive - removes schema too)
npx prisma migrate reset
```

## Next Steps

1. **Clean your database**: `npm run clean:database`
2. **Verify via Prisma Studio**: `npm run db:studio`
3. **Import your real data** using one of the methods above
4. **Test API endpoints** to ensure data integrity
5. **Deploy to production** with confidence

---

For questions or issues, refer to the main [README.md](../../README.md) or development guide.
