import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  
  app.enableShutdownHooks();
  
  const port = process.env.MARKET_DATA_SERVICE_PORT || 4002;
  await app.listen(port, '0.0.0.0');
  console.log(`📊 Market Data Service running on http://localhost:${port}`);
}

bootstrap();
