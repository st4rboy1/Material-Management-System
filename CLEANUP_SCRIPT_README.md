# Dummy Data Removal - Quick Reference

## 🎯 What Was Created

1. **`backend/src/database/cleanDatabase.js`** - The cleanup script that:
   - Safely deletes all dummy data in correct dependency order
   - Preserves the database schema
   - Shows before/after record counts
   - Keeps system roles (admin, manager, staff)

2. **Updated `backend/package.json`** - Added npm script:
   ```json
   "clean:database": "node src/database/cleanDatabase.js"
   ```

3. **`docs/database-cleanup-guide.md`** - Comprehensive documentation with:
   - Step-by-step usage instructions
   - Safety features explanation
   - Real data import strategies
   - Troubleshooting guide
   - Example output

## 🚀 Quick Start

### Clean Your Database

```bash
cd backend
npm run clean:database
```

### Then Choose One:

**A) Re-seed dummy data** (for development)
```bash
npm run seed
```

**B) Import real data** (for production)
- Create a custom seed script based on `seed.js`
- Use the API endpoints to import data
- Write custom SQL import scripts

## 📋 What Gets Deleted

✅ All user-created records:
- Users, Companies, Departments
- Materials, Categories, Suppliers
- Warehouses, Stock levels
- Purchase Orders, Transactions
- Employees, Floor Plans
- Audit logs, Notifications

❌ NOT deleted (system defaults):
- Roles table (admin, manager, staff)
- Database schema

## ⚙️ How It Works

The script deletes in reverse dependency order:

1. **Leaf tables first** - Notifications, Audit logs, Floor seats
2. **Middle tables** - Purchase orders, Transactions, Stock
3. **Core tables** - Materials, Suppliers, Warehouses
4. **Base tables** - Categories, Users, Companies

This prevents foreign key constraint violations.

## 📊 Example Workflow

```
Step 1: Clean
┌─────────────────────────────────────┐
│ npm run clean:database              │
│ ✅ Deleted 45 notifications         │
│ ✅ Deleted 156 audit logs           │
│ ✅ Deleted 342 transactions         │
│ ✅ Deleted 127 materials            │
│ (and more...)                       │
└─────────────────────────────────────┘

Step 2: Verify
┌─────────────────────────────────────┐
│ npm run db:studio                   │
│ (Opens http://localhost:5555)       │
│ Confirm all data tables are empty   │
└─────────────────────────────────────┘

Step 3: Import Real Data
┌─────────────────────────────────────┐
│ Option A: npm run seed              │
│ Option B: Custom import script      │
│ Option C: API calls                 │
│ Option D: Direct SQL                │
└─────────────────────────────────────┘
```

## 🔒 Safety Features

✅ **Proper deletion order** - Respects foreign keys
✅ **No data loss** - Unless you want it
✅ **Schema preserved** - Ready for new data immediately
✅ **Idempotent** - Safe to run multiple times
✅ **Progress reporting** - Shows what's being deleted

## 📝 Important Notes

⚠️ **One-way operation** - Once deleted, dummy data is gone
⚠️ **Dev only by default** - Use caution in production
⚠️ **Always backup first** - Before running in production

## 🎓 Next Steps

1. Read `docs/database-cleanup-guide.md` for detailed instructions
2. Run `npm run clean:database` when ready
3. Verify with `npm run db:studio`
4. Import your real data using one of the provided methods

---

**The script is production-ready and can be run immediately once dependencies are installed.**
