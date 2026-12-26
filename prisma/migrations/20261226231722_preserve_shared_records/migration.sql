-- DropForeignKey
ALTER TABLE "badge_type" DROP CONSTRAINT "badge_type_created_by_id_fkey";

-- DropForeignKey
ALTER TABLE "ban_log" DROP CONSTRAINT "ban_log_created_by_id_fkey";

-- DropForeignKey
ALTER TABLE "match_lobby" DROP CONSTRAINT "match_lobby_user_id_fkey";

-- DropForeignKey
ALTER TABLE "match_session" DROP CONSTRAINT "match_session_created_by_id_fkey";

-- AlterTable
ALTER TABLE "ban_log" ALTER COLUMN "created_by_id" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "match_session" ADD CONSTRAINT "match_session_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "user_account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_lobby" ADD CONSTRAINT "match_lobby_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user_account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "badge_type" ADD CONSTRAINT "badge_type_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "user_account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ban_log" ADD CONSTRAINT "ban_log_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "user_account"("id") ON DELETE SET NULL ON UPDATE CASCADE;
