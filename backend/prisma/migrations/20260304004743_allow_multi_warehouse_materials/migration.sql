/*
  Warnings:

  - A unique constraint covering the columns `[sku,warehouse_id]` on the table `materials` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[barcode,warehouse_id]` on the table `materials` will be added. If there are existing duplicate values, this will fail.
  - Made the column `warehouse_id` on table `materials` required. This step will fail if there are existing NULL values in that column.

*/
-- DropForeignKey
ALTER TABLE "materials" DROP CONSTRAINT "materials_warehouse_id_fkey";

-- DropIndex
DROP INDEX "materials_barcode_key";

-- DropIndex
DROP INDEX "materials_sku_key";

-- AlterTable
ALTER TABLE "materials" ALTER COLUMN "warehouse_id" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "materials_sku_warehouse_id_key" ON "materials"("sku", "warehouse_id");

-- CreateIndex
CREATE UNIQUE INDEX "materials_barcode_warehouse_id_key" ON "materials"("barcode", "warehouse_id");

-- AddForeignKey
ALTER TABLE "materials" ADD CONSTRAINT "materials_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
