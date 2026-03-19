-- CreateTable
CREATE TABLE "companies" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "warehouses"
ADD COLUMN "warehouse_type" VARCHAR(30) NOT NULL DEFAULT 'building',
ADD COLUMN "parent_warehouse_id" INTEGER;

-- AlterTable
ALTER TABLE "departments"
ADD COLUMN "company_id" INTEGER;

-- AlterTable
ALTER TABLE "users"
ADD COLUMN "employee_code" VARCHAR(50),
ADD COLUMN "company_id" INTEGER,
ADD COLUMN "department_id" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "companies_name_key" ON "companies"("name");

-- CreateIndex
CREATE UNIQUE INDEX "companies_code_key" ON "companies"("code");

-- CreateIndex
CREATE INDEX "idx_companies_code" ON "companies"("code");

-- CreateIndex
CREATE INDEX "idx_warehouses_parent" ON "warehouses"("parent_warehouse_id");

-- CreateIndex
CREATE INDEX "idx_warehouses_type" ON "warehouses"("warehouse_type");

-- CreateIndex
CREATE INDEX "idx_departments_company" ON "departments"("company_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_employee_code_key" ON "users"("employee_code");

-- CreateIndex
CREATE INDEX "idx_users_company" ON "users"("company_id");

-- CreateIndex
CREATE INDEX "idx_users_department" ON "users"("department_id");

-- AddForeignKey
ALTER TABLE "warehouses"
ADD CONSTRAINT "warehouses_parent_warehouse_id_fkey"
FOREIGN KEY ("parent_warehouse_id") REFERENCES "warehouses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "departments"
ADD CONSTRAINT "departments_company_id_fkey"
FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users"
ADD CONSTRAINT "users_company_id_fkey"
FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users"
ADD CONSTRAINT "users_department_id_fkey"
FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
