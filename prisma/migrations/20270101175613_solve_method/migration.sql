-- CreateEnum
CREATE TYPE "SolveMethod" AS ENUM ('cfop', 'roux', 'zz');

-- AlterTable
ALTER TABLE "solve" ADD COLUMN     "smart_method" "SolveMethod";
