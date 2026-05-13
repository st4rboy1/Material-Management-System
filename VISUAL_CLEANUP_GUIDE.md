# Database Cleanup - Visual Guide

## 🎯 What You Have Now

```
┌─────────────────────────────────────────────────────┐
│   Material Management System Database               │
├─────────────────────────────────────────────────────┤
│                                                     │
│  ✅ Dummy Data (from seed.js):                     │
│     • 4 test users (admin, manager, staff x2)      │
│     • 2 test companies                              │
│     • 8 categories                                  │
│     • 12+ warehouses                                │
│     • 30+ materials                                 │
│     • 100+ transactions                             │
│     • 200+ stock records                            │
│     • And more test data...                         │
│                                                     │
│  ✅ System Defaults (NOT deleted):                 │
│     • Roles: admin, manager, staff                  │
│     • Database schema                               │
│                                                     │
└─────────────────────────────────────────────────────┘
```

## 🚀 Three-Step Transformation

### Step 1️⃣: Clean (5 seconds)
```
$ cd backend && npm run clean:database

🗑️  Starting database cleanup...

📊 Records before cleanup:
   notifications: 45
   auditLogs: 156
   transactions: 342
   stock: 156
   materials: 127
   ...and more

✅ Deleted 45 notifications
✅ Deleted 156 audit logs
✅ Deleted 342 transactions
✅ Deleted 156 stock records
✅ Deleted 127 materials
...and more

✅ Database cleanup completed successfully!
```

### Step 2️⃣: Verify (Optional)
```
$ npm run db:studio

🌐 Opens Prisma Studio at http://localhost:5555
   ✓ All test tables now empty
   ✓ Roles table still has: admin, manager, staff
   ✓ Schema unchanged
```

### Step 3️⃣: Import Real Data
```
Choose your method:

A) Template Script (Easiest)
   $ npm run seed:real

B) API Calls (During operation)
   POST /api/companies
   POST /api/materials
   etc...

C) SQL Import (For batch)
   psql $DATABASE_URL < data.sql

D) Custom Script (Most flexible)
   Create your own seedReal.js
```

---

## 📊 Data Dependency Graph

```
                    ┌─────────┐
                    │  Roles  │ ← System (KEPT)
                    └────┬────┘
                         │
                    ┌────▼─────┐
                    │  Companies│
                    └────┬─────┘
                         │
        ┌────────────────┼────────────────┐
        │                │                │
    ┌───▼──┐        ┌───▼────┐      ┌───▼──┐
    │Users │        │Departments    │Company│
    └───┬──┘        │Users│         └───────┘
        │           └────┬─────┘
        │                │
        ├────────────────┼────────────────────────┐
        │                │                        │
    ┌───▼──────┐  ┌─────▼────┐  ┌──────────────┐ │
    │Warehouses│  │Employees │  │ Floor Plans  │ │
    └───┬──────┘  └─────┬────┘  └──────┬───────┘ │
        │               │               │         │
    ┌───▼────┐          │          ┌───▼────┐    │
    │Stock   │  ┌──────▼─┐        │FloorZones   │
    └────────┘  │Trans-  │        └───┬────┘    │
               │actions │            │         │
               └─────┬──┘        ┌───▼────┐    │
                     │           │FloorSeats   │
               ┌─────▼──────┐    └──────────┘  │
               │Materials   │                  │
               ├─────┬──────┤                  │
               │Suppliers   │                  │
               │Categories  │                  │
               └────────────┘                  │
                                              │
        ┌─────────────────────────────────────┘
        │
    ┌───▼──────────┐
    │Purchase      │
    │OrderItems    │
    │Orders        │
    │Notifications│
    │AuditLogs    │
    └─────────────┘

[All shown above are DELETED]
[Only ROLES and SCHEMA remain]
```

---

## 🔄 Deletion Sequence

The cleanup script processes tables in this order to avoid constraint violations:

```
Step 1: Leaf Tables (No dependencies on other data)
┌─────────────────────────────────┐
│ • Notifications (45 records)    │
│ • AuditLogs (156 records)       │
└─────────────────────────────────┘
         ↓ (1 second)

Step 2: Intermediate Tables (Reference leaf tables)
┌─────────────────────────────────┐
│ • FloorSeats (28 records)       │
│ • FloorZones (4 records)        │
│ • FloorPlans (2 records)        │
├─────────────────────────────────┤
│ • PurchaseOrderItems (89 rec)   │
│ • PurchaseOrders (15 records)   │
└─────────────────────────────────┘
         ↓ (1 second)

Step 3: Core Data Tables (Reference business entities)
┌─────────────────────────────────┐
│ • Transactions (342 records)    │
│ • Stock (156 records)           │
│ • Materials (127 records)       │
├─────────────────────────────────┤
│ • Employees (234 records)       │
│ • Departments (8 records)       │
│ • Suppliers (19 records)        │
│ • Warehouses (12 records)       │
│ • Categories (8 records)        │
└─────────────────────────────────┘
         ↓ (2 seconds)

Step 4: Base Tables (Top-level entities)
┌─────────────────────────────────┐
│ • Users (4 records)             │
│ • Companies (2 records)         │
└─────────────────────────────────┘
         ↓ (1 second)

Result:
┌─────────────────────────────────┐
│ ✅ All dummy data removed        │
│ ✅ Roles table intact            │
│ ✅ Schema preserved              │
│ ✅ Ready for real data           │
└─────────────────────────────────┘
```

---

## 📈 State Transformations

### Before Cleanup
```
Database Status
├── Users: 4 (admin, manager, staff x2)
├── Companies: 2
├── Warehouses: 12
├── Materials: 127
├── Stock: 156 records
├── Transactions: 342
├── Purchase Orders: 15
├── Audit Logs: 156
├── Notifications: 45
└── Other: 100+ more records
    Status: ⚠️ FULL OF DUMMY DATA
```

### After Step 1 (Run clean:database)
```
Database Status
├── Users: 0 ✅
├── Companies: 0 ✅
├── Warehouses: 0 ✅
├── Materials: 0 ✅
├── Stock: 0 ✅
├── Transactions: 0 ✅
├── Purchase Orders: 0 ✅
├── Audit Logs: 0 ✅
├── Notifications: 0 ✅
├── Roles: 3 (admin, manager, staff) ← PRESERVED
└── Schema: Intact ✅
    Status: ✅ CLEAN & READY FOR REAL DATA
```

### After Step 2 (Run seed:real)
```
Database Status
├── Users: N (your real users)
├── Companies: N (your real companies)
├── Warehouses: N (your real warehouses)
├── Materials: N (your real materials)
├── Stock: N (actual inventory)
├── Transactions: 0 (starts from here)
├── Purchase Orders: 0 (starts from here)
├── Audit Logs: 0 (starts from here)
├── Notifications: 0 (starts from here)
├── Roles: 3 (admin, manager, staff) ✅
└── Schema: Intact ✅
    Status: ✅ PRODUCTION READY
```

---

## 🎯 Use Case Examples

### Use Case 1: Developer Wants Fresh Test Data
```
Current State:
Database: Polluted with test data from last session

Action:
$ npm run clean:database && npm run seed

Result:
Database: Fresh dummy data (clean slate for new testing)
```

### Use Case 2: Moving to Production
```
Current State:
Database: Full of seeded dummy data

Action:
$ npm run clean:database
$ npm run seed:real  (with real company data)

Result:
Database: Real production data ready to deploy
```

### Use Case 3: Switching Between Test & Production
```
Session 1: Test with dummy data
$ npm run seed
... run tests ...

Session 2: Test with real data
$ npm run clean:database
$ npm run seed:real
... verify with real data ...

Session 3: Back to dummy data
$ npm run clean:database
$ npm run seed
... continue testing ...
```

### Use Case 4: Database Troubleshooting
```
Problem: Some old test data causing issues

Action:
$ npm run clean:database
$ npm run seed:real  (reimport from source)

Result:
Database: Clean state with current real data
```

---

## 🛡️ Safety Checklist

Before running cleanup:

- [ ] You have a backup (especially for production)
- [ ] You understand what data will be deleted
- [ ] You have an import strategy ready
- [ ] Your DATABASE_URL is correct
- [ ] You have permission to modify the database
- [ ] You're aware this is irreversible without backup

After running cleanup:

- [ ] Cleanup completed successfully
- [ ] Verified via Prisma Studio (empty tables)
- [ ] Roles still present (admin, manager, staff)
- [ ] Started real data import
- [ ] Verified new data is correct

---

## 🎓 Command Reference

```bash
# Cleanup Operations
npm run clean:database          # Remove all dummy data
npm run db:studio              # Verify in GUI (http://localhost:5555)

# Import Operations
npm run seed                   # Restore dummy data
npm run seed:real              # Import real data (customize first!)

# Development
npm run dev                    # Start server

# Database
npx prisma migrate status      # Check migration status
npx prisma generate           # Regenerate Prisma client
npx prisma db push            # Push schema
```

---

## ⚡ Quick Decision Tree

```
START: "I want to clean my database"
│
├─ "And restore dummy data"
│  └─ npm run clean:database && npm run seed ✅
│
├─ "And import real data"
│  ├─ "Using a script"
│  │  ├─ "Template provided" 
│  │  │  └─ npm run clean:database && npm run seed:real ✅
│  │  └─ "Custom script"
│  │     └─ npm run clean:database && node seedCustom.js ✅
│  │
│  ├─ "Using API"
│  │  └─ npm run clean:database + POST /api/* calls ✅
│  │
│  └─ "Using SQL"
│     └─ npm run clean:database + psql < data.sql ✅
│
└─ "And check what will be deleted"
   └─ Read: CLEANUP_SCRIPT_README.md ✅
```

---

## 📞 Getting Help

1. **Quick Start?** → Read `CLEANUP_SCRIPT_README.md` (1 page)
2. **Detailed Guide?** → Read `docs/database-cleanup-guide.md` (comprehensive)
3. **Script Help?** → Run `npm run clean:database` (shows progress)
4. **Implementation?** → Check `backend/src/database/seedReal.js` (template)
5. **Still Stuck?** → Review this file (you are here!)

---

**You're all set! The cleanup system is ready to use.** 🚀
