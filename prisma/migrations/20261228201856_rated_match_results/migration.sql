-- CreateEnum
CREATE TYPE "MatchEndReason" AS ENUM ('SCORE', 'RESIGNATION', 'DISCONNECT', 'INACTIVITY', 'SOLVE_TIMEOUT', 'ABORT', 'EMPTY_ROOM', 'EXPIRED', 'ACCOUNT_DELETED');

-- AlterTable
ALTER TABLE "game_options" ALTER COLUMN "head_to_head_target_win_count" SET DEFAULT 3;

-- AlterTable
ALTER TABLE "match" ADD COLUMN     "end_reason" "MatchEndReason";

-- AlterTable
ALTER TABLE "match_participant" ADD COLUMN     "disconnected_at" TIMESTAMP(3),
ADD COLUMN     "solve_started_at" TIMESTAMP(3);
