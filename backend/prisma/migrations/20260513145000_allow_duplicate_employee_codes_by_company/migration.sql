-- Drop the global unique constraint on employeeCode
DROP INDEX IF EXISTS "employees_employeeCode_key";

-- Add composite unique constraint on employeeCode + company_id
ALTER TABLE "employees"
ADD CONSTRAINT "idx_employees_code_company" UNIQUE ("employee_code", "company_id");
