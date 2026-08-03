-- CreateTable
CREATE TABLE "ScoutSignal" (
    "id" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "region" TEXT,
    "profile" TEXT NOT NULL,
    "headline" TEXT NOT NULL,
    "rationale" TEXT NOT NULL,
    "score" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'watch',
    "reportId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ScoutSignal_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ScoutSignal_status_createdAt_idx" ON "ScoutSignal"("status", "createdAt");
