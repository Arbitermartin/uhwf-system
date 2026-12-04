-- CreateEnum
CREATE TYPE "ResearchStatus" AS ENUM ('draft', 'submitted', 'in_review', 'changes_needed', 'scored', 'implementation', 'completed');

-- CreateEnum
CREATE TYPE "ResearchDecision" AS ENUM ('changes_needed', 'accepted');

-- CreateTable
CREATE TABLE "research_topics" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "courseId" INTEGER,
    "createdById" INTEGER NOT NULL,
    "deadline" DATE,
    "maxScore" INTEGER NOT NULL DEFAULT 100,
    "open" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "research_topics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "research" (
    "id" SERIAL NOT NULL,
    "studentId" INTEGER NOT NULL,
    "topicId" INTEGER,
    "supervisorId" INTEGER,
    "title" TEXT NOT NULL,
    "abstract" TEXT NOT NULL,
    "status" "ResearchStatus" NOT NULL DEFAULT 'draft',
    "finalScore" DOUBLE PRECISION,
    "scoredById" INTEGER,
    "scoredAt" TIMESTAMP(3),
    "implOwnerId" INTEGER,
    "implPlan" TEXT,
    "implProgress" INTEGER NOT NULL DEFAULT 0,
    "implStartedAt" TIMESTAMP(3),
    "implDoneAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "research_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "research_versions" (
    "id" SERIAL NOT NULL,
    "researchId" INTEGER NOT NULL,
    "number" INTEGER NOT NULL,
    "reportPath" TEXT,
    "reportName" TEXT,
    "datasetPath" TEXT,
    "datasetName" TEXT,
    "datasetSize" INTEGER,
    "datasetSha256" TEXT,
    "datasetNote" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "research_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "research_feedback" (
    "id" SERIAL NOT NULL,
    "researchId" INTEGER NOT NULL,
    "versionId" INTEGER,
    "authorId" INTEGER NOT NULL,
    "body" TEXT NOT NULL,
    "decision" "ResearchDecision",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "research_feedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "research_updates" (
    "id" SERIAL NOT NULL,
    "researchId" INTEGER NOT NULL,
    "authorId" INTEGER NOT NULL,
    "body" TEXT NOT NULL,
    "progress" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "research_updates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "research_topics_open_createdAt_idx" ON "research_topics"("open", "createdAt");

-- CreateIndex
CREATE INDEX "research_status_updatedAt_idx" ON "research"("status", "updatedAt");

-- CreateIndex
CREATE INDEX "research_supervisorId_idx" ON "research"("supervisorId");

-- CreateIndex
CREATE UNIQUE INDEX "research_studentId_topicId_key" ON "research"("studentId", "topicId");

-- CreateIndex
CREATE UNIQUE INDEX "research_versions_researchId_number_key" ON "research_versions"("researchId", "number");

-- CreateIndex
CREATE INDEX "research_feedback_researchId_createdAt_idx" ON "research_feedback"("researchId", "createdAt");

-- CreateIndex
CREATE INDEX "research_updates_researchId_createdAt_idx" ON "research_updates"("researchId", "createdAt");

-- AddForeignKey
ALTER TABLE "research_topics" ADD CONSTRAINT "research_topics_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "research_topics" ADD CONSTRAINT "research_topics_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "research" ADD CONSTRAINT "research_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "research" ADD CONSTRAINT "research_supervisorId_fkey" FOREIGN KEY ("supervisorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "research" ADD CONSTRAINT "research_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "research_topics"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "research_versions" ADD CONSTRAINT "research_versions_researchId_fkey" FOREIGN KEY ("researchId") REFERENCES "research"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "research_feedback" ADD CONSTRAINT "research_feedback_researchId_fkey" FOREIGN KEY ("researchId") REFERENCES "research"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "research_feedback" ADD CONSTRAINT "research_feedback_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "research_versions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "research_feedback" ADD CONSTRAINT "research_feedback_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "research_updates" ADD CONSTRAINT "research_updates_researchId_fkey" FOREIGN KEY ("researchId") REFERENCES "research"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "research_updates" ADD CONSTRAINT "research_updates_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
