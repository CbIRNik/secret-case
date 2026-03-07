import { PrismaPg } from "@prisma/adapter-pg"
import {
  GiftCodeStatus,
  PrismaClient,
  PromoStatus,
  PromoType,
  Role,
  UserStatus,
} from "@prisma/client"
import { Pool } from "pg"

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
    where: { email: "seed@spinberry.local" },
    update: {
      name: "SpinBerry Seed",
      status: UserStatus.ACTIVE,
    },
    create: {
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
