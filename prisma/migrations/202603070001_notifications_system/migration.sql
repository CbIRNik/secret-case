-- Notification system (K1-K6)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'Notification'
  ) THEN
    ALTER TABLE "Notification"
      ADD COLUMN IF NOT EXISTS "metadata" JSONB,
      ADD COLUMN IF NOT EXISTS "readAt" TIMESTAMP(3);

    IF EXISTS (
      SELECT 1
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'Notification' AND column_name = 'data'
    ) THEN
      UPDATE "Notification"
      SET "metadata" = "data"
      WHERE "metadata" IS NULL;
    END IF;

    IF EXISTS (
      SELECT 1
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'Notification' AND column_name = 'read'
    ) THEN
      UPDATE "Notification"
      SET "readAt" = CASE WHEN "read" THEN "createdAt" ELSE NULL END
      WHERE "readAt" IS NULL;
    END IF;

    UPDATE "Notification"
    SET "body" = ''
    WHERE "body" IS NULL;

    ALTER TABLE "Notification"
      ALTER COLUMN "body" SET NOT NULL,
      DROP COLUMN IF EXISTS "data",
      DROP COLUMN IF EXISTS "read";
  ELSE
    CREATE TABLE "Notification" (
      "id" TEXT NOT NULL,
      "userId" TEXT NOT NULL,
      "type" TEXT NOT NULL,
      "title" TEXT NOT NULL,
      "body" TEXT NOT NULL,
      "metadata" JSONB,
      "readAt" TIMESTAMP(3),
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

      CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
    );

    ALTER TABLE "Notification"
      ADD CONSTRAINT "Notification_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DROP INDEX IF EXISTS "Notification_userId_read_idx";
CREATE INDEX IF NOT EXISTS "Notification_userId_readAt_idx" ON "Notification"("userId", "readAt");
CREATE INDEX IF NOT EXISTS "Notification_userId_createdAt_idx" ON "Notification"("userId", "createdAt");

CREATE TABLE IF NOT EXISTS "NotificationTelegramChat" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "chatId" TEXT NOT NULL,
  "linkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "NotificationTelegramChat_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "NotificationTelegramChat_userId_key" ON "NotificationTelegramChat"("userId");
CREATE UNIQUE INDEX IF NOT EXISTS "NotificationTelegramChat_chatId_key" ON "NotificationTelegramChat"("chatId");
CREATE INDEX IF NOT EXISTS "NotificationTelegramChat_chatId_idx" ON "NotificationTelegramChat"("chatId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'NotificationTelegramChat_userId_fkey'
  ) THEN
    ALTER TABLE "NotificationTelegramChat"
      ADD CONSTRAINT "NotificationTelegramChat_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
