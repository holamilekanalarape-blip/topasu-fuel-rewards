import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding TOPASU demo data...');

  const merchant = await prisma.merchant.upsert({
    where: { code: 'TOPASU-DEMO' },
    update: {},
    create: {
      name: 'TOPASU Partner Stations',
      code: 'TOPASU-DEMO',
    },
  });

  const station = await prisma.station.upsert({
    where: { code: 'ST-000184' },
    update: {},
    create: {
      merchantId: merchant.id,
      name: 'TOPASU Partner Station – Ikorodu',
      code: 'ST-000184',
      address: 'Ikorodu Road',
      city: 'Ikorodu',
      state: 'Lagos',
      latitude: 6.6194,
      longitude: 3.5105,
    },
  });

  await prisma.pump.upsert({
    where: { stationId_code: { stationId: station.id, code: '04' } },
    update: {},
    create: {
      stationId: station.id,
      code: '04',
      product: 'PMS',
    },
  });

  await prisma.rewardRule.create({
    data: {
      name: 'Standard',
      description: '₦100 spent = 1 TOPASU Point',
      pointsPerHundredNaira: 1,
      multiplier: 1,
      isActive: true,
    },
  });

  console.log('Seed complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
