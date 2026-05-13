-- Drop the global unique constraints on name and code
DROP INDEX IF EXISTS "departments_name_key";
DROP INDEX IF EXISTS "departments_code_key";

-- Add composite unique constraint on code + company_id
-- (allows same name across different companies, same code only within different companies)
ALTER TABLE "departments"
ADD CONSTRAINT "idx_departments_code_company" UNIQUE ("code", "company_id");
