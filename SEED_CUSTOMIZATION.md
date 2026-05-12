# MMS Seed Data Customization Guide

This guide explains how to customize the initial database seed for your company.

## Quick Customization

Run the automated setup script:

```bash
chmod +x scripts/update-seed.sh
./scripts/update-seed.sh
```

This will prompt you to enter:
- Admin user email
- Admin first/last name
- Main facility name and location
- Warehouse preferences

## Manual Customization

Edit `backend/src/database/seed.js` directly to:

### 1. Change Default Users

Find this section (around line 21):

```javascript
// ===== Users (password: "Password123!") =====
const hash = await bcrypt.hash('Password123!', 12);
const users = [
  {
    username: 'admin',
    email: 'admin@mms.com',              // ← Change this
    passwordHash: hash,
    firstName: 'System',                  // ← Change this
    lastName: 'Admin',                    // ← Change this
    roleId: adminRole.id,
  },
  // ... more users
];
```

### 2. Change Default Password (for all seed users)

⚠️ **Warning:** This password is stored in the seed file (not in .env). To use a different password:

```javascript
// Line 22: Replace 'Password123!' with your password
const hash = await bcrypt.hash('YourNewPassword123!', 12);
```

Then commit to `.gitignore` or use environment variable:

```javascript
const defaultPassword = process.env.SEED_PASSWORD || 'Password123!';
const hash = await bcrypt.hash(defaultPassword, 12);
```

### 3. Add More Users

Add to the users array:

```javascript
const users = [
  // ... existing users ...
  {
    username: 'john.doe',
    email: 'john.doe@company.com',
    passwordHash: hash,
    firstName: 'John',
    lastName: 'Doe',
    roleId: staffRole.id,
  },
];
```

### 4. Customize Warehouses/Facilities

Find the warehouse section (around line 76):

```javascript
const parentWarehouses = [
  {
    name: 'Houston Facility',           // ← Change this
    description: 'Main production facility',
    address: 'Houston, TX',              // ← Change this
    country: 'United States',
    capacity: 10000,
    // ... other fields
  },
];
```

### 5. Add Custom Categories

Find the categories section (around line 62):

```javascript
const categories = [
  { name: 'Raw Materials', description: 'Unprocessed materials used in production' },
  { name: 'Chemicals', description: 'Chemical substances and compounds' },
  // Add your own:
  { name: 'Custom Category', description: 'Your description here' },
];
```

### 6. Customize Sample Materials

Find the materials section (around line 150):

```javascript
const materials = [
  {
    name: 'Steel Sheets',
    description: 'Cold rolled steel sheets',
    category: 'Raw Materials',
    unit: 'kg',
    minimumThreshold: 100,
    maximumCapacity: 5000,
    // ... other fields
  },
];
```

Add or modify materials for your business:

```javascript
{
  name: 'Your Product Name',
  description: 'Brief description',
  category: 'Your Category',
  unit: 'pcs',  // or kg, liters, boxes, etc.
  minimumThreshold: 50,    // Reorder point
  maximumCapacity: 1000,   // Max stock
  status: 'active',
},
```

### 7. Customize Suppliers

Find the suppliers section (around line 200):

```javascript
const suppliers = [
  {
    name: 'ABC Industries',
    contactEmail: 'sales@abc.com',
    contactPhone: '+1-555-0123',
    address: 'New York, NY',
    // ... other fields
  },
];
```

## Applying Customizations

After editing the seed file:

```bash
# If containers are already running, reset the database
docker compose down -v

# Start fresh with new seed data
./dev.sh
```

## Example: Complete Customization

Here's a complete seed modification for a hypothetical company:

```javascript
// Change admin
{
  username: 'admin',
  email: 'admin@acmecorp.com',
  passwordHash: hash,
  firstName: 'Alice',
  lastName: 'Manager',
  roleId: adminRole.id,
},

// Change warehouse
{
  name: 'ACME Corp - New Jersey Warehouse',
  description: 'Primary storage facility',
  address: 'Newark, NJ',
  country: 'United States',
  capacity: 50000,
  storageType: 'climate_controlled',
},

// Add custom materials
{
  name: 'Titanium Alloy Bars',
  description: 'Grade 5 titanium for aerospace',
  categoryId: rawMaterialsCategory.id,
  unit: 'kg',
  minimumThreshold: 500,
  maximumCapacity: 10000,
  reorderQuantity: 2000,
  status: 'active',
},
```

## Reverting Changes

If you want to revert to defaults:

```bash
# Restore from backup (created automatically)
cp backend/src/database/seed.js.bak backend/src/database/seed.js

# Or manually revert in Git
git checkout backend/src/database/seed.js

# Reset database with original seed
docker compose down -v
./dev.sh
```

## Tips

1. **Keep a backup:** Before major changes, commit your seed.js
2. **Test first:** Always test on a local machine before deploying
3. **Use realistic data:** Better to have realistic sample data for testing
4. **Don't hardcode secrets:** Use .env variables for sensitive data
5. **Document changes:** Add comments explaining custom categories/suppliers

## Next Steps

After customizing:

1. Commit your changes:
   ```bash
   git add backend/src/database/seed.js
   git commit -m "chore: customize seed data for company"
   ```

2. Deploy to team machine:
   ```bash
   git clone repo
   ./dev.sh
   ```

3. Team members can log in with the credentials you defined

---

For more details on the seed file structure, see `backend/src/database/seed.js` comments.
