-- CreateTable
CREATE TABLE "upload_cleanup" (
    "storage_path" TEXT NOT NULL,
    "next_attempt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "attempts" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "upload_cleanup_pkey" PRIMARY KEY ("storage_path")
);

-- CreateIndex
CREATE INDEX "upload_cleanup_next_attempt_idx" ON "upload_cleanup"("next_attempt");
