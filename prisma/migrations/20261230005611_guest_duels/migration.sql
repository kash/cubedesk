/*
  Warnings:

  - A unique constraint covering the columns `[match_id,guest_id]` on the table `match_participant` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "chat_message" ADD COLUMN     "guest_id" TEXT,
ALTER COLUMN "user_id" DROP NOT NULL;

-- AlterTable
ALTER TABLE "match" ADD COLUMN     "guest_winner_id" TEXT;

-- AlterTable
ALTER TABLE "match_participant" ADD COLUMN     "guest_id" TEXT,
ALTER COLUMN "user_id" DROP NOT NULL;

-- CreateTable
CREATE TABLE "guest_match_solve" (
    "id" TEXT NOT NULL,
    "participant_id" TEXT NOT NULL,
    "round" INTEGER NOT NULL,
    "time" DOUBLE PRECISION NOT NULL,
    "raw_time" DOUBLE PRECISION NOT NULL,
    "dnf" BOOLEAN NOT NULL,
    "plus_two" BOOLEAN NOT NULL,
    "scramble" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "guest_match_solve_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "guest_match_solve_participant_id_round_key" ON "guest_match_solve"("participant_id", "round");

-- CreateIndex
CREATE UNIQUE INDEX "match_participant_match_id_guest_id_key" ON "match_participant"("match_id", "guest_id");

-- AddForeignKey
ALTER TABLE "guest_match_solve" ADD CONSTRAINT "guest_match_solve_participant_id_fkey" FOREIGN KEY ("participant_id") REFERENCES "match_participant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
