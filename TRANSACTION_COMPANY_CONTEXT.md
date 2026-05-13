# Transaction Company Context Tracking - Implementation Summary

## Issue
When a transaction of type "return" was created, the company context was inferred from the associated department. However, if:
- An employee resigns/is deleted
- A department is archived/deleted  
- The employee-department relationship changes

The ability to track back which company the return transaction was originally for would be lost, making it impossible to properly process returns for that company/department/employee context.

## Solution
Added direct `company_id` field to the `Transaction` model in Prisma so that company context is explicitly stored and persists independently of department/employee status.

## Changes Made

### 1. Database Schema (`backend/prisma/schema.prisma`)
- Added `companyId` field to `Transaction` model
- Added relationship: `company    Company?    @relation(fields: [companyId], references: [id], onDelete: SetNull)`
- Added index: `@@index([companyId], map: "idx_transactions_company")`
- Added `transactions Transaction[]` relation to `Company` model

### 2. Database Migration (`backend/prisma/migrations/20260513155000_add_company_id_to_transactions/migration.sql`)
```sql
-- Add company_id column to transactions table
ALTER TABLE "transactions"
ADD COLUMN "company_id" INTEGER;

-- Create foreign key constraint
ALTER TABLE "transactions"
ADD CONSTRAINT "transactions_company_id_fkey"
FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE SET NULL;

-- Create index on company_id
CREATE INDEX "idx_transactions_company" ON "transactions"("company_id");

-- Backfill company_id from existing department->company relationships
UPDATE "transactions" t
SET "company_id" = d."company_id"
FROM "departments" d
WHERE t."department_id" = d."id" AND t."company_id" IS NULL;
```

**Key aspects:**
- Migration backfills existing transactions with company_id from their departments
- Uses `ON DELETE SET NULL` to gracefully handle company deletion
- Index on `company_id` for query performance

### 3. Backend Controller (`backend/src/controllers/transaction.controller.js`)
- Updated `exports.create()` to:
  - Accept `company_id` from request body
  - Extract and parse it: `const parsedCompanyId = company_id ? parseInt(company_id) : null;`
  - Pass it to both transaction.create() calls (transfer and main transaction types)
  - Store it in the database transaction record

### 4. Backend Validation (`backend/src/middleware/validators.js`)
- Added optional validator: `body('company_id').optional({ nullable: true }).isInt()`
- Allows company_id to be optionally provided in request

### 5. Frontend Form (`frontend/src/pages/transactions/hooks/useTransactionForm.ts`)
- `company_id` field already existed in `TransactionFormState` interface
- Updated validation to **require** company_id for "return" type transactions:
  ```typescript
  if (form.type === 'return' && !form.company_id) {
    enqueueSnackbar('Company is required when returning materials', { variant: 'warning' });
    return;
  }
  ```
- Updated API payload to include company_id: `if (form.company_id) payload.company_id = parseInt(form.company_id);`

## Benefits

1. **Audit Trail Persistence**: Return transactions maintain company context even if related employees/departments are deleted
2. **Better Data Integrity**: Company relationship is explicit, not inferred
3. **Easier Queries**: Can query transactions by company directly without joining through department
4. **Resigned Employee Handling**: When an employee resigns, their return transactions still have full context
5. **Backward Compatible**: Existing transactions are backfilled during migration

## Usage in Return Transactions

When creating a "return" type transaction:
1. User selects **Company** (required) ✓
2. User selects **Department** (required) ✓
3. User optionally selects **Employee** (who is returning)
4. User selects **To Warehouse** (where material goes)
5. Backend stores all context including `company_id`

This ensures that even if the employee later leaves the company or the department is restructured, the original company context is preserved.

## Testing
- Run migration: `npx prisma migrate deploy`
- Regenerate Prisma client: `npx prisma generate`
- Test creating return transactions through the UI
- Verify company_id is stored in database
- Test archived employee scenarios to ensure context persists
