-- CreateEnum
CREATE TYPE "FundingKind" AS ENUM ('grant', 'ecosystem', 'investment', 'accelerator', 'angel');

-- CreateEnum
CREATE TYPE "FundingStatus" AS ENUM ('scouted', 'drafting', 'in_review', 'approved', 'submitted', 'rejected', 'won');

-- CreateTable
CREATE TABLE "FundingOpportunity" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "funder" TEXT NOT NULL,
    "kind" "FundingKind" NOT NULL,
    "url" TEXT,
    "amount" TEXT,
    "deadline" TIMESTAMP(3),
    "priorities" TEXT,
    "fields" JSONB,
    "status" "FundingStatus" NOT NULL DEFAULT 'scouted',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FundingOpportunity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FundingApplication" (
    "id" TEXT NOT NULL,
    "opportunityId" TEXT NOT NULL,
    "archetype" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "status" "FundingStatus" NOT NULL DEFAULT 'in_review',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FundingApplication_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FundingOpportunity_status_deadline_idx" ON "FundingOpportunity"("status", "deadline");

-- CreateIndex
CREATE INDEX "FundingApplication_opportunityId_idx" ON "FundingApplication"("opportunityId");

-- AddForeignKey
ALTER TABLE "FundingApplication" ADD CONSTRAINT "FundingApplication_opportunityId_fkey" FOREIGN KEY ("opportunityId") REFERENCES "FundingOpportunity"("id") ON DELETE CASCADE ON UPDATE CASCADE;
