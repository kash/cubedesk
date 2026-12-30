-- CreateTable
CREATE TABLE "solve_gyro" (
    "solve_id" TEXT NOT NULL,
    "data" BYTEA NOT NULL,

    CONSTRAINT "solve_gyro_pkey" PRIMARY KEY ("solve_id")
);

-- AddForeignKey
ALTER TABLE "solve_gyro" ADD CONSTRAINT "solve_gyro_solve_id_fkey" FOREIGN KEY ("solve_id") REFERENCES "solve"("id") ON DELETE CASCADE ON UPDATE CASCADE;
