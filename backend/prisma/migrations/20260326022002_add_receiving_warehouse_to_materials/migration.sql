-- AlterTable
ALTER TABLE "materials" ADD COLUMN     "receiving_warehouse_id" INTEGER;

-- AlterTable
ALTER TABLE "stock" ALTER COLUMN "updated_at" DROP DEFAULT;

-- CreateIndex
CREATE INDEX "idx_materials_receiving_warehouse" ON "materials"("receiving_warehouse_id");

-- AddForeignKey
ALTER TABLE "materials" ADD CONSTRAINT "materials_receiving_warehouse_id_fkey" FOREIGN KEY ("receiving_warehouse_id") REFERENCES "warehouses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- RenameIndex
ALTER INDEX "unique_material_warehouse" RENAME TO "stock_material_id_warehouse_id_key";
