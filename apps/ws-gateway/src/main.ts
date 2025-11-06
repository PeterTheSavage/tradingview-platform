import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  
  app.enableShutdownHooks();
  
  const port = process.env.WS_GATEWAY_PORT || 3001;
  await app.listen(port, '0.0.0.0');
  console.log(`🌐 WebSocket Gateway running on ws://localhost:${port}`);
}

bootstrap();
