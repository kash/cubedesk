/*
  Warnings:

  - A unique constraint covering the columns `[match_id,player_id]` on the table `elo_log` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "elo_log_match_player_since_20261207_key" ON "elo_log"("match_id", "player_id") WHERE (created_at >= '2026-12-07 00:00:00'::timestamp without time zone);
