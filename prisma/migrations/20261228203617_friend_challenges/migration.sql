-- CreateTable
CREATE TABLE "friend_challenge" (
    "id" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "event_type" TEXT NOT NULL,
    "target" INTEGER NOT NULL,
    "host_id" TEXT,
    "friend_id" TEXT,
    "host_guest" TEXT,
    "friend_guest" TEXT,
    "host_times" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "friend_times" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "scrambles" TEXT[] DEFAULT ARRAY[]::TEXT[],

    CONSTRAINT "friend_challenge_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "friend_challenge_host_id_updated_at_idx" ON "friend_challenge"("host_id", "updated_at");

-- CreateIndex
CREATE INDEX "friend_challenge_friend_id_updated_at_idx" ON "friend_challenge"("friend_id", "updated_at");

-- CreateIndex
CREATE INDEX "friend_challenge_host_guest_updated_at_idx" ON "friend_challenge"("host_guest", "updated_at");

-- CreateIndex
CREATE INDEX "friend_challenge_friend_guest_updated_at_idx" ON "friend_challenge"("friend_guest", "updated_at");

-- AddForeignKey
ALTER TABLE "friend_challenge" ADD CONSTRAINT "friend_challenge_host_id_fkey" FOREIGN KEY ("host_id") REFERENCES "user_account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "friend_challenge" ADD CONSTRAINT "friend_challenge_friend_id_fkey" FOREIGN KEY ("friend_id") REFERENCES "user_account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
