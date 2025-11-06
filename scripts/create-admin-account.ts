import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🔧 Creating admin trading account...');

  const email = 'admin@bandlayer.com';

  // Get the user
  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    console.error('❌ User not found!');
    process.exit(1);
  }

  // Create or update account
  const account = await prisma.account.upsert({
    where: {
      userId_type_currency: {
        userId: user.id,
        type: 'FUTURES',
        currency: 'USDT',
      },
    },
    create: {
      userId: user.id,
      type: 'FUTURES',
      currency: 'USDT',
      status: 'ACTIVE',
    },
    update: {
      status: 'ACTIVE',
    },
  });

  console.log(`✅ Account created: ${account.id}`);

  // Create or update balance
  const balance = await prisma.balance.upsert({
    where: {
      accountId_currency: {
        accountId: account.id,
        currency: 'USDT',
      },
    },
    create: {
      accountId: account.id,
      currency: 'USDT',
      available: 10000,
      locked: 0,
      total: 10000,
    },
    update: {
      available: 10000,
      locked: 0,
      total: 10000,
    },
  });

  console.log(`✅ Balance created: ${balance.available} USDT`);
  console.log('\n📝 Admin Account:');
  console.log(`   Email: ${email}`);
  console.log(`   Account Type: FUTURES`);
  console.log(`   Currency: USDT`);
  console.log(`   Balance: 10,000 USDT\n`);
}

main()
  .catch((e) => {
    console.error('Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
