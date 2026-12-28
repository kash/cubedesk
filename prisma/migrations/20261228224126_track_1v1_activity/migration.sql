-- AlterTable
ALTER TABLE "friend_challenge" ADD COLUMN     "completed_at" TIMESTAMP(3),
ADD COLUMN     "created_at" TIMESTAMP(3),
ADD COLUMN     "joined_at" TIMESTAMP(3),
ADD COLUMN     "opened_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "match" ADD COLUMN     "rematch_accepted_at" TIMESTAMP(3),
ADD COLUMN     "rematch_requested_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "match_lobby" ADD COLUMN     "offered_at" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "play_visit" (
    "user_id" TEXT NOT NULL,
    "day" DATE NOT NULL,

    CONSTRAINT "play_visit_pkey" PRIMARY KEY ("day","user_id")
);

-- CreateTable
CREATE TABLE "match_search" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL,
    "offered_at" TIMESTAMP(3),
    "ready" BOOLEAN NOT NULL,
    "ended_at" TIMESTAMP(3) NOT NULL,
    "outcome" TEXT NOT NULL,
    "match_id" TEXT,

    CONSTRAINT "match_search_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "play_visit_user_id_idx" ON "play_visit"("user_id");

-- CreateIndex
CREATE INDEX "match_search_created_at_idx" ON "match_search"("created_at");

-- CreateIndex
CREATE INDEX "match_search_user_id_idx" ON "match_search"("user_id");

-- CreateIndex
CREATE INDEX "match_search_match_id_idx" ON "match_search"("match_id");

-- CreateIndex
CREATE INDEX "friend_challenge_created_at_idx" ON "friend_challenge"("created_at");

-- CreateIndex
CREATE INDEX "match_session_created_at_idx" ON "match_session"("created_at");

-- AddForeignKey
ALTER TABLE "play_visit" ADD CONSTRAINT "play_visit_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user_account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_search" ADD CONSTRAINT "match_search_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user_account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_search" ADD CONSTRAINT "match_search_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "match"("id") ON DELETE SET NULL ON UPDATE CASCADE;
