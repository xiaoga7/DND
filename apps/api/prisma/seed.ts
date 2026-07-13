import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Create default DM user
  const hashedPassword = await bcrypt.hash('admin123', 10);
  const dm = await prisma.user.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      passwordHash: hashedPassword,
      role: 'DM',
    },
  });

  console.log('✅ Created default DM user:', dm.username);

  // Demo world (idempotent — do not create duplicates on re-seed)
  let demoWorld = await prisma.world.findFirst({
    where: { name: 'Demo World' },
  });
  if (!demoWorld) {
    demoWorld = await prisma.world.create({
      data: {
        name: 'Demo World',
        description: 'A demo world for testing the DND application',
      },
    });
    console.log('✅ Created demo world:', demoWorld.name);
  } else {
    console.log('ℹ️  Demo world already exists:', demoWorld.name);
  }

  // Demo session bound to that world
  let demoSession = await prisma.session.findFirst({
    where: { worldId: demoWorld.id, title: 'Demo Session' },
  });
  if (!demoSession) {
    demoSession = await prisma.session.create({
      data: {
        worldId: demoWorld.id,
        title: 'Demo Session',
        description: 'The first session in the demo world',
        sessionDate: new Date(),
      },
    });
    console.log('✅ Created demo session:', demoSession.title);
  } else {
    console.log('ℹ️  Demo session already exists:', demoSession.title);
  }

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
