import { PrismaPg } from "@prisma/adapter-pg"
import {
  CurrencyCode,
  GiftCodeStatus,
  PrismaClient,
  ProductSource,
  ProductStatus,
  PromoStatus,
  PromoType,
  Role,
  UserStatus,
} from "@prisma/client"
import { Pool } from "pg"
import {
  DEFAULT_CATALOG_PRODUCTS,
  SEED_CATALOG_USER_ID,
} from "../backend/lib/catalog/default-products"

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    throw new Error("DATABASE_URL is required for prisma seed")
  }

  const pool = new Pool({ connectionString })
  const adapter = new PrismaPg(pool)

  return new PrismaClient({ adapter })
}

const prisma = createPrismaClient()

async function ensureSeedUser() {
  const user = await prisma.user.upsert({
    where: { id: SEED_CATALOG_USER_ID },
    update: {
      name: "SpinBerry Seed",
      status: UserStatus.ACTIVE,
      email: "seed@spinberry.local",
    },
    create: {
      id: SEED_CATALOG_USER_ID,
      email: "seed@spinberry.local",
      name: "SpinBerry Seed",
      status: UserStatus.ACTIVE,
    },
  })

  await prisma.userRole.upsert({
    where: {
      userId_role: {
        userId: user.id,
        role: Role.ADMIN,
      },
    },
    update: {},
    create: {
      userId: user.id,
      role: Role.ADMIN,
    },
  })

  await prisma.userRole.upsert({
    where: {
      userId_role: {
        userId: user.id,
        role: Role.SELLER,
      },
    },
    update: {},
    create: {
      userId: user.id,
      role: Role.SELLER,
    },
  })

  await prisma.wallet.upsert({
    where: { userId: user.id },
    update: {},
    create: {
      userId: user.id,
      balanceBerries: 0,
      holdBerries: 0,
    },
  })

  return user
}

async function ensureCatalogProducts() {
  for (const product of DEFAULT_CATALOG_PRODUCTS) {
    await prisma.product.upsert({
      where: { id: product.id },
      update: {
        sellerId: product.sellerId,
        source: product.source as ProductSource,
        title: product.title,
        priceMinor: product.priceMinor,
        currency: product.currency as CurrencyCode,
        status: product.status as ProductStatus,
        version: product.version,
        deletedAt: null,
      },
      create: {
        id: product.id,
        sellerId: product.sellerId,
        source: product.source as ProductSource,
        title: product.title,
        priceMinor: product.priceMinor,
        currency: product.currency as CurrencyCode,
        stock: 1,
        status: product.status as ProductStatus,
        version: product.version,
      },
    })
  }
}

async function ensurePromoCodes(issuerId: string) {
  const existingWelcome = await prisma.promoCode.findUnique({
    where: { code: "WELCOME10" },
    select: { id: true },
  })
  if (!existingWelcome) {
    await prisma.promoCode.create({
      data: {
        code: "WELCOME10",
        issuerId,
        type: PromoType.PERCENT,
        value: 10,
        status: PromoStatus.ACTIVE,
      },
    })
  }

  const existingBerry = await prisma.promoCode.findUnique({
    where: { code: "BERRY30" },
    select: { id: true },
  })
  if (!existingBerry) {
    await prisma.promoCode.create({
      data: {
        code: "BERRY30",
        issuerId,
        type: PromoType.FIXED_BERRIES,
        value: 30,
        status: PromoStatus.ACTIVE,
      },
    })
  }
}

async function ensureGiftCode(issuerId: string) {
  const existing = await prisma.giftCode.findUnique({
    where: { code: "GIFT50" },
    select: { id: true },
  })
  if (existing) {
    return
  }

  await prisma.giftCode.create({
    data: {
      code: "GIFT50",
      issuerId,
      maxUses: 1,
      status: GiftCodeStatus.ACTIVE,
      payload: {
        discountBerries: 50,
      },
    },
  })
}

async function main() {
  const seedUser = await ensureSeedUser()
  await ensureCatalogProducts()
  await ensurePromoCodes(seedUser.id)
  await ensureGiftCode(seedUser.id)
}

main()
  .then(async () => {
    await prisma.$disconnect()
  })
  .catch(async (error) => {
    console.error(error)
    await prisma.$disconnect()
    process.exit(1)
  })
