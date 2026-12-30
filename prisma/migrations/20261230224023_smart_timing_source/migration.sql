-- CreateEnum
CREATE TYPE "SmartTimingSource" AS ENUM ('hardware', 'host', 'mixed');

-- AlterTable
ALTER TABLE "solve" ADD COLUMN     "smart_timing_source" "SmartTimingSource";
