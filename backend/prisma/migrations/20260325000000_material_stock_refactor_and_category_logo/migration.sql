-- Add logo_url to categories table if not already present
ALTER TABLE "categories"
ADD COLUMN IF NOT EXISTS "logo_url" TEXT;

-- Create stock table for material warehouse inventory
CREATE TABLE IF NOT EXISTS "stock" (
  "id" SERIAL NOT NULL,
  "material_id" INTEGER NOT NULL,
  "warehouse_id" INTEGER NOT NULL,
  "quantity" NUMERIC(15,3) NOT NULL DEFAULT 0,
  "minimum_stock" NUMERIC(15,3) NOT NULL DEFAULT 0,
  "maximum_stock" NUMERIC(15,3),
  "reorder_point" NUMERIC(15,3),
  "warehouse_location" VARCHAR(100),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "stock_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "stock_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "materials"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "stock_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "unique_material_warehouse" UNIQUE("material_id","warehouse_id")
);

-- Create indexes for stock table
CREATE INDEX IF NOT EXISTS "idx_stock_material" ON "stock"("material_id");
CREATE INDEX IF NOT EXISTS "idx_stock_warehouse" ON "stock"("warehouse_id");
CREATE INDEX IF NOT EXISTS "idx_stock_low_stock" ON "stock"("quantity","minimum_stock");

-- Migrate existing material data to stock table
-- This creates one stock record per existing material (preserving warehouse assignment)
INSERT INTO "stock" ("material_id", "warehouse_id", "quantity", "minimum_stock", "maximum_stock", "reorder_point", "warehouse_location", "created_at", "updated_at")
SELECT 
  "id",
  "warehouse_id",
  "quantity",
  "minimum_stock",
  "maximum_stock",
  "reorder_point",
  "warehouse_location",
  "created_at",
  "updated_at"
FROM "materials"
WHERE "warehouse_id" IS NOT NULL
ON CONFLICT ("material_id", "warehouse_id") DO NOTHING;

-- Remove warehouse-specific columns from materials table
ALTER TABLE "materials"
DROP CONSTRAINT IF EXISTS "materials_warehouse_id_fkey",
DROP CONSTRAINT IF EXISTS "unique_material_per_warehouse",
DROP CONSTRAINT IF EXISTS "unique_barcode_per_warehouse",
DROP COLUMN IF EXISTS "warehouse_id",
DROP COLUMN IF EXISTS "quantity",
DROP COLUMN IF EXISTS "minimum_stock",
DROP COLUMN IF EXISTS "maximum_stock",
DROP COLUMN IF EXISTS "reorder_point",
DROP COLUMN IF EXISTS "warehouse_location";

-- Note: SKU and barcode indexes for lookups, but no strict unique constraint
-- because data migration from per-warehouse uniqueness may have duplicates
-- Application-level validation will prevent new duplicates
-- Drop old warehouse index on materials
DROP INDEX IF EXISTS "idx_materials_warehouse";

-- Recreate materials indexes without warehouse
CREATE INDEX IF NOT EXISTS "idx_materials_sku" ON "materials"("sku");
CREATE INDEX IF NOT EXISTS "idx_materials_barcode" ON "materials"("barcode");
CREATE INDEX IF NOT EXISTS "idx_materials_category" ON "materials"("category_id");
CREATE INDEX IF NOT EXISTS "idx_materials_supplier" ON "materials"("supplier_id");
