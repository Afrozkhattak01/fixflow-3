import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { DEMO_ACCOUNTS, DEMO_PASSWORD, SeedService } from './seed/seed.service';

/**
 * `npm run seed` - boots the Nest DI container, resets the store and loads the demo data, then
 * prints the demo accounts. With the in-memory store the data lives in the process that ran it,
 * so the API server ALSO runs the same SeedService at boot (SEED_ON_START=true). With a database
 * implementation of FIXFLOW_STORE this command would persist the data.
 */
async function main() {
  process.env.SEED_ON_START = 'false';
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn', 'log'] });
  app.get(SeedService).run();
  console.log('\nDemo accounts (password for all: %s)', DEMO_PASSWORD);
  console.table(DEMO_ACCOUNTS);
  await app.close();
}
main();
