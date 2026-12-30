-- CreateEnum
CREATE TYPE "WarningEmailStatus" AS ENUM ('PENDING', 'SENT', 'FAILED');

-- CreateTable
CREATE TABLE "warning_log" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "created_by_id" TEXT,
    "reason" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "email_status" "WarningEmailStatus" NOT NULL DEFAULT 'PENDING',

    CONSTRAINT "warning_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "warning_log_user_id_created_at_idx" ON "warning_log"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "warning_log_created_by_id_idx" ON "warning_log"("created_by_id");

-- AddForeignKey
ALTER TABLE "warning_log" ADD CONSTRAINT "warning_log_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user_account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warning_log" ADD CONSTRAINT "warning_log_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "user_account"("id") ON DELETE SET NULL ON UPDATE CASCADE;
