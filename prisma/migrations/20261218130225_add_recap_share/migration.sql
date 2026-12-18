-- CreateTable
CREATE TABLE "recap_share" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "data" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recap_share_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "recap_share_code_key" ON "recap_share"("code");

-- CreateIndex
CREATE UNIQUE INDEX "recap_share_user_id_year_key" ON "recap_share"("user_id", "year");

-- AddForeignKey
ALTER TABLE "recap_share" ADD CONSTRAINT "recap_share_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user_account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
