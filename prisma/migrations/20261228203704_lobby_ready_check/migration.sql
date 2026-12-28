-- AlterTable
ALTER TABLE "match_lobby" ADD COLUMN     "pair_id" TEXT,
ADD COLUMN     "ready" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "ready_until" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "match_lobby_pair_id_idx" ON "match_lobby"("pair_id");
