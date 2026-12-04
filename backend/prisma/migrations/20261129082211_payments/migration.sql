-- CreateEnum
CREATE TYPE "PaymentKind" AS ENUM ('donation', 'membership', 'student');

-- CreateEnum
CREATE TYPE "LedgerStatus" AS ENUM ('pending', 'confirmed', 'rejected');

-- CreateTable
CREATE TABLE "payment_records" (
    "id" SERIAL NOT NULL,
    "kind" "PaymentKind" NOT NULL,
    "userId" INTEGER,
    "payerName" TEXT NOT NULL,
    "payerEmail" TEXT,
    "payerPhone" TEXT,
    "amount" INTEGER NOT NULL,
    "method" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "paidOn" DATE NOT NULL,
    "purpose" TEXT,
    "message" TEXT,
    "anonymous" BOOLEAN NOT NULL DEFAULT false,
    "proofPath" TEXT,
    "proofName" TEXT,
    "status" "LedgerStatus" NOT NULL DEFAULT 'pending',
    "receiptNo" TEXT,
    "decidedById" INTEGER,
    "decidedAt" TIMESTAMP(3),
    "decisionNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_records_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "payment_records_receiptNo_key" ON "payment_records"("receiptNo");

-- CreateIndex
CREATE INDEX "payment_records_status_idx" ON "payment_records"("status");

-- CreateIndex
CREATE INDEX "payment_records_kind_idx" ON "payment_records"("kind");

-- CreateIndex
CREATE INDEX "payment_records_createdAt_idx" ON "payment_records"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "payment_records_method_reference_key" ON "payment_records"("method", "reference");

-- AddForeignKey
ALTER TABLE "payment_records" ADD CONSTRAINT "payment_records_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_records" ADD CONSTRAINT "payment_records_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
