/*
  Warnings:

  - A unique constraint covering the columns `[match_id,created_by_id]` on the table `report` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "report" ADD COLUMN     "match_id" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "report_match_id_created_by_id_key" ON "report"("match_id", "created_by_id");

-- AddForeignKey
ALTER TABLE "report" ADD CONSTRAINT "report_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "match"("id") ON DELETE SET NULL ON UPDATE CASCADE;
