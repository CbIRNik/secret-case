-- Notification system (K1-K6)
ALTER TABLE "Notification"
  ADD COLUMN "metadata" JSONB,
  ADD COLUMN "readAt" TIMESTAMP(3);

UPDATE "Notification"
SET
  "metadata" = "data",
  "readAt" = CASE WHEN "read" THEN "createdAt" ELSE NULL END;

UPDATE "Notification"
SET "body" = ''
WHERE "body" IS NULL;

ALTER TABLE "Notification"
  ALTER COLUMN "body" SET NOT NULL;

ALTER TABLE "Notification"
  DROP COLUMN "data",
  DROP COLUMN "read";

DROP INDEX IF EXISTS "Notification_userId_read_idx";
CREATE INDEX "Notification_userId_readAt_idx" ON "Notification"("userId", "readAt");

CREATE TABLE "NotificationTelegramChat" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "chatId" TEXT NOT NULL,
  "linkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "NotificationTelegramChat_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "NotificationTelegramChat_userId_key" ON "NotificationTelegramChat"("userId");
CREATE UNIQUE INDEX "NotificationTelegramChat_chatId_key" ON "NotificationTelegramChat"("chatId");
CREATE INDEX "NotificationTelegramChat_chatId_idx" ON "NotificationTelegramChat"("chatId");

ALTER TABLE "NotificationTelegramChat"
  ADD CONSTRAINT "NotificationTelegramChat_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
