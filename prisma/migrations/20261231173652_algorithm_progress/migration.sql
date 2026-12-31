-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "TrainerLearningState" ADD VALUE 'not_learned';
ALTER TYPE "TrainerLearningState" ADD VALUE 'no_data';

-- AlterTable
ALTER TABLE "algorithm_progress" ADD COLUMN     "is_manual" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "user_feature_state" ADD COLUMN     "algorithm_progress_rev" INTEGER NOT NULL DEFAULT -1;
