ALTER TABLE "Wallet"
  ALTER COLUMN "balanceBerries" TYPE DECIMAL(18,2) USING "balanceBerries"::DECIMAL(18,2),
  ALTER COLUMN "balanceBerries" SET DEFAULT 0,
  ALTER COLUMN "holdBerries" TYPE DECIMAL(18,2) USING "holdBerries"::DECIMAL(18,2),
  ALTER COLUMN "holdBerries" SET DEFAULT 0;

ALTER TABLE "WalletEntry"
  ALTER COLUMN "amountBerries" TYPE DECIMAL(18,2) USING "amountBerries"::DECIMAL(18,2),
  ALTER COLUMN "balanceAfter" TYPE DECIMAL(18,2) USING "balanceAfter"::DECIMAL(18,2),
  ALTER COLUMN "holdAfter" TYPE DECIMAL(18,2) USING "holdAfter"::DECIMAL(18,2);

ALTER TABLE "WalletHold"
  ALTER COLUMN "amountBerries" TYPE DECIMAL(18,2) USING "amountBerries"::DECIMAL(18,2);

ALTER TABLE "WalletTopup"
  ALTER COLUMN "berriesCredited" TYPE DECIMAL(18,2) USING "berriesCredited"::DECIMAL(18,2);

ALTER TABLE "Spin"
  ALTER COLUMN "priceBerries" TYPE DECIMAL(18,2) USING "priceBerries"::DECIMAL(18,2),
  ALTER COLUMN "discountBerries" TYPE DECIMAL(18,2) USING "discountBerries"::DECIMAL(18,2),
  ALTER COLUMN "discountBerries" SET DEFAULT 0,
  ALTER COLUMN "commissionBerries" TYPE DECIMAL(18,2) USING "commissionBerries"::DECIMAL(18,2);
