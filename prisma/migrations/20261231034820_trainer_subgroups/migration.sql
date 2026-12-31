-- AlterTable
ALTER TABLE "trainer_algorithm" ADD COLUMN     "sort_order" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "subgroup_name" TEXT NOT NULL DEFAULT '';
