-- AlterTable
ALTER TABLE "materials" ADD COLUMN     "conversion_factor" DECIMAL(15,4),
ADD COLUMN     "purchase_unit" VARCHAR(50);

-- AlterTable
ALTER TABLE "purchase_order_items" ADD COLUMN     "conversion_factor" DECIMAL(15,4),
ADD COLUMN     "purchase_unit" VARCHAR(50);
