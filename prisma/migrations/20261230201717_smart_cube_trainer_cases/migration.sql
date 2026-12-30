/*
  Warnings:

  - A unique constraint covering the columns `[source_solve_id,trainer_name]` on the table `solve` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "setting" ADD COLUMN     "record_smart_cube_cases" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "solve" ADD COLUMN     "source_solve_id" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "solve_smart_trainer_case_key" ON "solve"("source_solve_id", "trainer_name") WHERE (source_solve_id IS NOT NULL);

-- AddForeignKey
ALTER TABLE "solve" ADD CONSTRAINT "solve_source_solve_id_fkey" FOREIGN KEY ("source_solve_id") REFERENCES "solve"("id") ON DELETE CASCADE ON UPDATE CASCADE;
