DROP INDEX "WalletTopup_idempotencyKey_key";

CREATE UNIQUE INDEX "WalletTopup_userId_idempotencyKey_key"
  ON "WalletTopup"("userId", "idempotencyKey");
