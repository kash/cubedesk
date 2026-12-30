-- AlterTable
ALTER TABLE "daily_attempt" ADD COLUMN     "smart_device_id" TEXT,
ADD COLUMN     "smart_turns" TEXT;

-- CreateIndex
CREATE INDEX "daily_attempt_smart_device_id_idx" ON "daily_attempt"("smart_device_id");

-- AddForeignKey
ALTER TABLE "daily_attempt" ADD CONSTRAINT "daily_attempt_smart_device_id_fkey" FOREIGN KEY ("smart_device_id") REFERENCES "smart_device"("id") ON DELETE SET NULL ON UPDATE CASCADE;
