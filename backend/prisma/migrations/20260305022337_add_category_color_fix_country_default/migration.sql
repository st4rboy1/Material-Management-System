-- AlterTable
ALTER TABLE "categories" ADD COLUMN     "color" VARCHAR(50);

-- AlterTable
ALTER TABLE "warehouses" ALTER COLUMN "country" SET DEFAULT 'Philippines';
