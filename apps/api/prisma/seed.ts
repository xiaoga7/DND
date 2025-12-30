import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Create demo world
  const demoWorld = await prisma.world.create({
    data: {
      name: 'Demo World',
      description: 'A demo world for testing the DND application',
    },
  });

  console.log('✅ Created demo world:', demoWorld.name);

  // Create demo session
  const demoSession = await prisma.session.create({
    data: {
      worldId: demoWorld.id,
      title: 'Demo Session',
      description: 'The first session in the demo world',
      sessionDate: new Date(),
    },
  });

  console.log('✅ Created demo session:', demoSession.title);

  console.log('🎉 Seeding completed!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });


