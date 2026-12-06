-- CreateEnum
CREATE TYPE "TrainerLearningState" AS ENUM ('learning', 'learned');

-- CreateTable
CREATE TABLE "trainer_progress" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "cube_key" TEXT NOT NULL,
    "learning_state" "TrainerLearningState" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "trainer_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trainer_solution" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "cube_key" TEXT NOT NULL,
    "solution" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "trainer_solution_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "trainer_progress_user_id_cube_key_key" ON "trainer_progress"("user_id", "cube_key");

-- CreateIndex
CREATE INDEX "trainer_solution_user_id_cube_key_idx" ON "trainer_solution"("user_id", "cube_key");

-- AddForeignKey
ALTER TABLE "trainer_progress" ADD CONSTRAINT "trainer_progress_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user_account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trainer_solution" ADD CONSTRAINT "trainer_solution_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user_account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
