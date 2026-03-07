-- Track G: production anti-fraud
ALTER TABLE "User"
  ADD COLUMN "blockedAt" TIMESTAMP(3);

CREATE TABLE "AntiFraudEvent" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "allowed" BOOLEAN NOT NULL,
  "reason" TEXT NOT NULL,
  "riskScore" INTEGER NOT NULL,
  "signals" JSONB NOT NULL,
  "ipAddress" TEXT,
  "country" TEXT,
  "deviceFingerprint" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "AntiFraudEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AntiFraudEvent_userId_createdAt_idx" ON "AntiFraudEvent"("userId", "createdAt");
CREATE INDEX "AntiFraudEvent_riskScore_createdAt_idx" ON "AntiFraudEvent"("riskScore", "createdAt");
CREATE INDEX "AntiFraudEvent_allowed_createdAt_idx" ON "AntiFraudEvent"("allowed", "createdAt");

ALTER TABLE "AntiFraudEvent"
  ADD CONSTRAINT "AntiFraudEvent_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
