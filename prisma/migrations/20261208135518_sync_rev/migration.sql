-- DropIndex
DROP INDEX "solve_user_id_idx";

-- AlterTable
ALTER TABLE "session" ADD COLUMN     "rev" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "solve" ADD COLUMN     "rev" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "user_account" ADD COLUMN     "sync_rev" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "sync_tombstone" (
    "id" SERIAL NOT NULL,
    "user_id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "record_id" TEXT NOT NULL,
    "rev" INTEGER NOT NULL,

    CONSTRAINT "sync_tombstone_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sync_tombstone_user_id_rev_idx" ON "sync_tombstone"("user_id", "rev");

-- CreateIndex
CREATE INDEX "solve_user_id_rev_idx" ON "solve"("user_id", "rev");

-- AddForeignKey
ALTER TABLE "sync_tombstone" ADD CONSTRAINT "sync_tombstone_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user_account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
