-- DropForeignKey
ALTER TABLE "ad_view" DROP CONSTRAINT "ad_view_user_id_fkey";

-- DropForeignKey
ALTER TABLE "email_log" DROP CONSTRAINT "email_log_user_id_fkey";

-- AddForeignKey
ALTER TABLE "ad_view" ADD CONSTRAINT "ad_view_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user_account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_log" ADD CONSTRAINT "email_log_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user_account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
