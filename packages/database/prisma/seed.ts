import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // 1. Create admin user
  console.log('👤 Creating admin user...');
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@12345';
  const adminPasswordHash = await bcrypt.hash(adminPassword, 12);

  const admin = await prisma.user.upsert({
    where: { email: process.env.ADMIN_EMAIL || 'admin@tradingplatform.com' },
    update: {},
    create: {
      email: process.env.ADMIN_EMAIL || 'admin@tradingplatform.com',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
      status: 'ACTIVE',
      kycStatus: 'APPROVED',
      firstName: 'Admin',
      lastName: 'User',
    },
  });
  console.log(`✅ Admin user created: ${admin.email}`);

  // 2. Create default AI configuration
  console.log('🤖 Creating AI configuration...');
  const aiConfig = await prisma.aIConfig.upsert({
    where: { id: '00000000-0000-0000-0000-000000000001' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000001',
      apiUrl: process.env.AI_API_URL || 'https://api.airouter.bandlayer.com/api/v1',
      model: process.env.AI_MODEL || 'gpt-4-turbo-preview',
      apiKey: process.env.AI_API_KEY || 'your_ai_api_key_here',
      temperature: parseFloat(process.env.AI_TEMPERATURE || '0.7'),
      maxTokens: parseInt(process.env.AI_MAX_TOKENS || '2000'),
      enabled: true,
      rateLimitPerMinute: 60,
      updatedBy: admin.id,
    },
  });
  console.log(`✅ AI configuration created`);

  // 3. Fetch and seed all USDT perpetual instruments from Bybit
  console.log('📊 Fetching USDT perpetual instruments from Bybit...');
  
  let importedCount = 0;
  let cursor = '';
  
  try {
    do {
      const url = `https://api.bybit.com/v5/market/instruments-info?category=linear&limit=1000${cursor ? `&cursor=${cursor}` : ''}`;
      const response = await fetch(url);
      
      if (!response.ok) {
        console.warn(`⚠️  Failed to fetch from Bybit: ${response.status} ${response.statusText}`);
        break;
      }

      const data = await response.json();
      
      if (data.retCode !== 0) {
        console.warn(`⚠️  Bybit API error: ${data.retMsg}`);
        break;
      }

      const instruments = data.result?.list || [];
      const usdtInstruments = instruments.filter(
        (inst: any) => 
          inst.quoteCoin === 'USDT' && 
          inst.status === 'Trading' &&
          inst.contractType === 'LinearPerpetual'
      );

      console.log(`  Fetched ${usdtInstruments.length} USDT perpetual instruments (page)`);

      for (const inst of usdtInstruments) {
        try {
          // Parse leverage filter to get max leverage
          const leverageFilter = inst.leverageFilter || {};
          const maxLeverage = parseFloat(leverageFilter.maxLeverage || '100');

          // Parse lot size filter for order sizes
          const lotSizeFilter = inst.lotSizeFilter || {};
          const minOrderQty = lotSizeFilter.minOrderQty || '0.001';
          const maxOrderQty = lotSizeFilter.maxOrderQty || '10000';
          const qtyStep = lotSizeFilter.qtyStep || '0.001';

          // Parse price filter for tick size
          const priceFilter = inst.priceFilter || {};
          const tickSize = priceFilter.tickSize || '0.01';

          // Funding interval in hours
          const fundingInterval = parseInt(inst.fundingInterval || '8');

          const asset = await prisma.asset.upsert({
            where: { symbol: inst.symbol },
            update: {
              name: `${inst.baseCoin}/USDT Perpetual`,
              enabled: true,
              minOrderSize: minOrderQty,
              maxOrderSize: maxOrderQty,
              tickSize: tickSize,
              stepSize: qtyStep,
              maxLeverage: maxLeverage,
              fundingInterval: fundingInterval,
              venueSymbol: inst.symbol,
            },
            create: {
              symbol: inst.symbol,
              name: `${inst.baseCoin}/USDT Perpetual`,
              baseCoin: inst.baseCoin,
              quoteCoin: 'USDT',
              assetClass: 'LINEAR_PERPETUAL',
              enabled: true,
              minOrderSize: minOrderQty,
              maxOrderSize: maxOrderQty,
              tickSize: tickSize,
              stepSize: qtyStep,
              makerFee: '0.0002',
              takerFee: '0.0006',
              maxLeverage: maxLeverage,
              maintenanceMarginRate: '0.005',
              fundingInterval: fundingInterval,
              settlementCurrency: 'USDT',
              venueSymbol: inst.symbol,
            },
          });

          // Create default leverage tiers if they don't exist
          const existingTiers = await prisma.leverageTier.count({
            where: { assetId: asset.id },
          });

          if (existingTiers === 0) {
            await prisma.leverageTier.createMany({
              data: [
                {
                  assetId: asset.id,
                  minNotional: '0',
                  maxNotional: '50000',
                  maxLeverage: Math.min(maxLeverage, 100),
                  maintenanceMarginRate: '0.005',
                  startingMargin: '0.01',
                },
                {
                  assetId: asset.id,
                  minNotional: '50000',
                  maxNotional: '250000',
                  maxLeverage: Math.min(maxLeverage, 50),
                  maintenanceMarginRate: '0.01',
                  startingMargin: '0.02',
                },
                {
                  assetId: asset.id,
                  minNotional: '250000',
                  maxNotional: '1000000',
                  maxLeverage: Math.min(maxLeverage, 25),
                  maintenanceMarginRate: '0.025',
                  startingMargin: '0.04',
                },
                {
                  assetId: asset.id,
                  minNotional: '1000000',
                  maxNotional: '99999999999',
                  maxLeverage: Math.min(maxLeverage, 10),
                  maintenanceMarginRate: '0.05',
                  startingMargin: '0.1',
                },
              ],
              skipDuplicates: true,
            });
          }

          importedCount++;
        } catch (err) {
          console.error(`  ✗ Failed to import ${inst.symbol}:`, err.message);
        }
      }

      // Get cursor for next page
      cursor = data.result?.nextPageCursor || '';
      
      if (cursor) {
        console.log(`  Fetching next page (cursor: ${cursor.substring(0, 20)}...)`);
      }
    } while (cursor);

    console.log(`✅ Successfully imported ${importedCount} USDT perpetual instruments from Bybit`);
  } catch (error) {
    console.error('❌ Failed to fetch instruments from Bybit:', error.message);
    console.log('   Falling back to seeding popular symbols manually...');
    
    // Fallback: Seed popular symbols manually if API fails
    const fallbackSymbols = [
      { symbol: 'BTCUSDT', baseCoin: 'BTC', name: 'Bitcoin/USDT Perpetual' },
      { symbol: 'ETHUSDT', baseCoin: 'ETH', name: 'Ethereum/USDT Perpetual' },
      { symbol: 'SOLUSDT', baseCoin: 'SOL', name: 'Solana/USDT Perpetual' },
      { symbol: 'BNBUSDT', baseCoin: 'BNB', name: 'BNB/USDT Perpetual' },
      { symbol: 'ADAUSDT', baseCoin: 'ADA', name: 'Cardano/USDT Perpetual' },
    ];

    for (const sym of fallbackSymbols) {
      const asset = await prisma.asset.upsert({
        where: { symbol: sym.symbol },
        update: {},
        create: {
          symbol: sym.symbol,
          name: sym.name,
          baseCoin: sym.baseCoin,
          quoteCoin: 'USDT',
          assetClass: 'LINEAR_PERPETUAL',
          enabled: true,
          minOrderSize: '0.001',
          maxOrderSize: '10000',
          tickSize: '0.01',
          stepSize: '0.001',
          makerFee: '0.0002',
          takerFee: '0.0006',
          maxLeverage: 100,
          maintenanceMarginRate: '0.005',
          fundingInterval: 8,
          settlementCurrency: 'USDT',
          venueSymbol: sym.symbol,
        },
      });

      await prisma.leverageTier.createMany({
        data: [
          {
            assetId: asset.id,
            minNotional: '0',
            maxNotional: '50000',
            maxLeverage: 100,
            maintenanceMarginRate: '0.005',
            startingMargin: '0.01',
          },
          {
            assetId: asset.id,
            minNotional: '50000',
            maxNotional: '250000',
            maxLeverage: 50,
            maintenanceMarginRate: '0.01',
            startingMargin: '0.02',
          },
          {
            assetId: asset.id,
            minNotional: '250000',
            maxNotional: '1000000',
            maxLeverage: 25,
            maintenanceMarginRate: '0.025',
            startingMargin: '0.04',
          },
          {
            assetId: asset.id,
            minNotional: '1000000',
            maxNotional: '99999999999',
            maxLeverage: 10,
            maintenanceMarginRate: '0.05',
            startingMargin: '0.1',
          },
        ],
        skipDuplicates: true,
      });

      importedCount++;
      console.log(`  ✓ ${sym.symbol} with leverage tiers`);
    }
  }

  // 4. Create fee tiers
  console.log('💰 Creating fee tiers...');
  await prisma.feeTier.createMany({
    data: [
      {
        tier: 0,
        minVolume30d: '0',
        makerFee: '0.0002',
        takerFee: '0.0006',
        withdrawalFeeDiscount: '0',
      },
      {
        tier: 1,
        minVolume30d: '1000000',
        makerFee: '0.00015',
        takerFee: '0.0005',
        withdrawalFeeDiscount: '0.05',
      },
      {
        tier: 2,
        minVolume30d: '5000000',
        makerFee: '0.0001',
        takerFee: '0.0004',
        withdrawalFeeDiscount: '0.1',
      },
      {
        tier: 3,
        minVolume30d: '25000000',
        makerFee: '0.00005',
        takerFee: '0.0003',
        withdrawalFeeDiscount: '0.15',
      },
    ],
    skipDuplicates: true,
  });
  console.log(`✅ Fee tiers created`);

  // 5. Create test user with account
  console.log('👥 Creating test user...');
  const testUserPassword = 'Test@12345';
  const testUserPasswordHash = await bcrypt.hash(testUserPassword, 12);

  const testUser = await prisma.user.upsert({
    where: { email: 'test@tradingplatform.com' },
    update: {},
    create: {
      email: 'test@tradingplatform.com',
      passwordHash: testUserPasswordHash,
      role: 'USER',
      status: 'ACTIVE',
      kycStatus: 'APPROVED',
      firstName: 'Test',
      lastName: 'User',
    },
  });

  const testAccount = await prisma.account.create({
    data: {
      userId: testUser.id,
      type: 'FUTURES',
      currency: 'USDT',
      status: 'ACTIVE',
      balances: {
        create: {
          currency: 'USDT',
          available: '10000',
          locked: '0',
          total: '10000',
        },
      },
    },
  });

  console.log(`✅ Test user created: ${testUser.email} (password: ${testUserPassword})`);
  console.log(`   Account: ${testAccount.id} with 10,000 USDT`);

  console.log('\n🎉 Database seeding completed successfully!');
  console.log('\n📝 Summary:');
  console.log(`   - Admin: ${admin.email} (password: ${adminPassword})`);
  console.log(`   - Test User: ${testUser.email} (password: ${testUserPassword})`);
  console.log(`   - Assets: ${importedCount} USDT perpetual trading pairs`);
  console.log(`   - Fee Tiers: 4 tiers`);
  console.log(`   - AI Config: ${aiConfig.model}`);
}

main()
  .catch((e) => {
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
