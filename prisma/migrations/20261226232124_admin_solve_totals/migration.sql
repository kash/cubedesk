-- CreateTable
CREATE TABLE "admin_solve_totals" (
    "id" INTEGER NOT NULL,
    "cutoff" TIMESTAMP(3),
    "registered" BIGINT NOT NULL DEFAULT 0,
    "imported" BIGINT NOT NULL DEFAULT 0,
    "revision" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "admin_solve_totals_pkey" PRIMARY KEY ("id")
);
