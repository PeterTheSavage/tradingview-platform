import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🔧 Creating custom admin user...');

  const email = 'admin@bandlayer.com';
  const password = 'Portugal@2025*';
  const hashedPassword = await bcrypt.hash(password, 10);

  // Check if user already exists
  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser) {
    console.log(`✅ User ${email} already exists. Updating password...`);
    await prisma.user.update({
      where: { email },
      data: {
        passwordHash: hashedPassword,
        role: 'ADMIN',
        status: 'ACTIVE',
      },
    });
    console.log(`✅ Password updated for ${email}`);
  } else {
    console.log(`✅ Creating new admin user ${email}...`);
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash: hashedPassword,
        firstName: 'Admin',
        lastName: 'Bandlayer',
        role: 'ADMIN',
        status: 'ACTIVE',
      },
    });
    console.log(`✅ Admin user created: ${user.email}`);
  }

  console.log('\n📝 Admin Credentials:');
  console.log(`   Email: ${email}`);
  console.log(`   Password: ${password}`);
  console.log(`   Role: ADMIN\n`);
}

main()
  .catch((e) => {
    console.error('Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
