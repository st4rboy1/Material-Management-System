-- CreateTable
CREATE TABLE "floor_plans" (
    "id" SERIAL NOT NULL,
    "company_id" INTEGER NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "floor" INTEGER NOT NULL DEFAULT 1,
    "width" INTEGER NOT NULL DEFAULT 1200,
    "height" INTEGER NOT NULL DEFAULT 800,
    "bg_image_url" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "floor_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "floor_zones" (
    "id" SERIAL NOT NULL,
    "floor_plan_id" INTEGER NOT NULL,
    "department_id" INTEGER,
    "label" VARCHAR(150) NOT NULL,
    "x" INTEGER NOT NULL,
    "y" INTEGER NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "color" VARCHAR(50),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "floor_zones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "floor_seats" (
    "id" SERIAL NOT NULL,
    "zone_id" INTEGER NOT NULL,
    "employee_id" INTEGER,
    "label" VARCHAR(80) NOT NULL,
    "x" INTEGER NOT NULL,
    "y" INTEGER NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'empty',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "floor_seats_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_floor_plans_company" ON "floor_plans"("company_id");

-- CreateIndex
CREATE INDEX "idx_floor_plans_active" ON "floor_plans"("is_active");

-- CreateIndex
CREATE UNIQUE INDEX "uniq_floor_plan_company_name" ON "floor_plans"("company_id", "name");

-- CreateIndex
CREATE INDEX "idx_floor_zones_floor_plan" ON "floor_zones"("floor_plan_id");

-- CreateIndex
CREATE INDEX "idx_floor_zones_department" ON "floor_zones"("department_id");

-- CreateIndex
CREATE INDEX "idx_floor_seats_zone" ON "floor_seats"("zone_id");

-- CreateIndex
CREATE INDEX "idx_floor_seats_employee" ON "floor_seats"("employee_id");

-- CreateIndex
CREATE UNIQUE INDEX "uniq_floor_seat_zone_label" ON "floor_seats"("zone_id", "label");

-- AddForeignKey
ALTER TABLE "floor_plans" ADD CONSTRAINT "floor_plans_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "floor_zones" ADD CONSTRAINT "floor_zones_floor_plan_id_fkey" FOREIGN KEY ("floor_plan_id") REFERENCES "floor_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "floor_zones" ADD CONSTRAINT "floor_zones_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "floor_seats" ADD CONSTRAINT "floor_seats_zone_id_fkey" FOREIGN KEY ("zone_id") REFERENCES "floor_zones"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "floor_seats" ADD CONSTRAINT "floor_seats_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE SET NULL ON UPDATE CASCADE;
