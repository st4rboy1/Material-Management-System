# Database Cleanup Guide

## Overview

The Material Management System now includes a database cleanup script that removes all dummy/test data while preserving the database schema. This allows you to:

- Remove all seeded dummy data
- Keep the database structure intact
- Import your own real data
- Reset to a clean state for production use

## Available Commands

### Clean Database (Remove All Dummy Data)

```bash
# From the backend directory
cd backend
npm run clean:database

# Or from the root directory
npm run backend:exec -- npm run clean:database
```

### Re-seed with Dummy Data (After Cleanup)

```bash
cd backend
npm run seed
```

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
# 1. Clean the database
cd backend
npm run clean:database

# 2. Verify cleanup succeeded
npx prisma studio  # Opens visual database browser at http://localhost:5555

# 3. Now import your real data using:
#    - Direct SQL scripts
#    - API calls with your data
#    - Prisma seed with your real data
```

### Scenario 2: Reset Development Environment

```bash
# 1. Clean everything
cd backend
npm run clean:database

# 2. Re-seed with fresh dummy data
npm run seed

# 3. Continue development
npm run dev
```

### Scenario 3: Quick Reset During Testing

```bash
# Combine operations
cd backend
npm run clean:database && npm run seed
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

## Importing Real Data

After cleanup, you can import data in several ways:

### Option 1: Custom Seed Script

Create `backend/src/database/seedReal.js` based on the cleanup script structure:

```javascript
const prisma = require('../config/prisma');

async function seedReal() {
  try {
    console.log('📥 Importing real data...');
    
    // Create your companies
    const company = await prisma.company.create({
      data: { name: 'Your Company', code: 'YC001' }
    });
    
    // Create users, departments, etc.
    // ...
    
    console.log('✅ Real data imported successfully!');
  } catch (error) {
    console.error('❌ Import failed:', error.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

seedReal();
```

Then run:
```bash
node src/database/seedReal.js
```

### Option 2: API-Based Import

Once the backend is running, use the REST API to create resources:

```bash
# Example: Create a company
# First, obtain a JWT token from the login endpoint
# Then use it in the Authorization header (replace placeholder with actual token)
curl -X POST http://localhost:5000/api/companies \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer [JWT_TOKEN_FROM_LOGIN]" \
  -d '{"name": "Your Company", "code": "YC001"}'

# Note: [JWT_TOKEN_FROM_LOGIN] is a placeholder - get it from POST /api/auth/login
```

### Option 3: Direct SQL

Connect to PostgreSQL directly:

```bash
psql $DATABASE_URL < import_data.sql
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
