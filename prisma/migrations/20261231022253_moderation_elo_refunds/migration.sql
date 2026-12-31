-- AlterTable
ALTER TABLE "ban_log" ADD COLUMN     "refunded_match_ids" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "warning_log" ADD COLUMN     "refunded_match_ids" TEXT[] DEFAULT ARRAY[]::TEXT[];
