-- CreateTable
CREATE TABLE "daily_scramble" (
    "day" DATE NOT NULL,
    "scramble" TEXT NOT NULL,

    CONSTRAINT "daily_scramble_pkey" PRIMARY KEY ("day")
);

-- CreateTable
CREATE TABLE "daily_attempt" (
    "day" DATE NOT NULL,
    "user_id" TEXT NOT NULL,
    "revealed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "started_at" TIMESTAMP(3),
    "time_ms" INTEGER,
    "plus_two" BOOLEAN NOT NULL DEFAULT false,
    "submitted" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "daily_attempt_pkey" PRIMARY KEY ("user_id","day")
);

-- CreateIndex
CREATE INDEX "daily_attempt_day_submitted_time_ms_idx" ON "daily_attempt"("day", "submitted", "time_ms");

-- AddForeignKey
ALTER TABLE "daily_attempt" ADD CONSTRAINT "daily_attempt_day_fkey" FOREIGN KEY ("day") REFERENCES "daily_scramble"("day") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_attempt" ADD CONSTRAINT "daily_attempt_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user_account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
