import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { DEMO_ACCOUNTS, DEMO_PASSWORD, SeedService } from './seed/seed.service';

/**
 * `npm run seed` - boots the Nest DI container and runs the idempotent SeedService
 * against PostgreSQL, then prints the demo accounts.
 */
async function main() {
  process.env.SEED_ON_START = 'false';
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn', 'log'] });
  try {
    await app.get(SeedService).run();
    console.log('\nDemo accounts (password for all: %s)', DEMO_PASSWORD);
    console.table(DEMO_ACCOUNTS);
  } finally {
    await app.close();
  }
}
main();
