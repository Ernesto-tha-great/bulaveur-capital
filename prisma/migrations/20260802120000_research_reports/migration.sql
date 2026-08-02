-- CreateEnum
CREATE TYPE "ReportKind" AS ENUM ('equity', 'fixed_income', 'sector', 'deep_research');

-- CreateTable
CREATE TABLE "ResearchReport" (
    "id" TEXT NOT NULL,
    "kind" "ReportKind" NOT NULL,
    "subject" TEXT NOT NULL,
    "region" TEXT,
    "profile" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "executiveSummary" TEXT,
    "bodyMarkdown" TEXT NOT NULL,
    "sections" JSONB,
    "teaser" TEXT,
    "tweet" TEXT,
    "status" "NoteStatus" NOT NULL DEFAULT 'in_review',
    "costUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ResearchReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Finding" (
    "id" TEXT NOT NULL,
    "reportId" TEXT NOT NULL,
    "objective" TEXT NOT NULL,
    "claim" TEXT NOT NULL,
    "value" TEXT,
    "sourceUrl" TEXT NOT NULL,
    "sourceTitle" TEXT,
    "sourceClass" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Finding_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ResearchReport_kind_createdAt_idx" ON "ResearchReport"("kind", "createdAt");

-- CreateIndex
CREATE INDEX "Finding_reportId_idx" ON "Finding"("reportId");

-- AddForeignKey
ALTER TABLE "Finding" ADD CONSTRAINT "Finding_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "ResearchReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;
