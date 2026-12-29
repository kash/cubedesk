-- AlterTable
ALTER TABLE "solve" ADD COLUMN     "phase_splits_ms" INTEGER[] DEFAULT ARRAY[]::INTEGER[];
