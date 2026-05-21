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
-- For transactions with a department_id, fill in the company_id from that department
UPDATE "transactions" t
SET "company_id" = d."company_id"
FROM "departments" d
WHERE t."department_id" = d."id" AND t."company_id" IS NULL;
