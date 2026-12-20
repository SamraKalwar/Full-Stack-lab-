import { Logger } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { FIXFLOW_STORE } from '../common/constants/tokens';
import { Role } from '../common/enums/role.enum';
import { AppDataSource } from '../database/data-source';
import { DEMO_PASSWORD, seedFixFlowStore } from '../storage/seed-data';
import { TypeOrmFixFlowStore } from '../storage/typeorm-fixflow.store';

async function runSeed(): Promise<void> {
  const logger = new Logger('SeedCommand');
  const options = AppDataSource.options;
  if (options.type === 'sqlite' && typeof options.database === 'string') {
    fs.mkdirSync(path.dirname(options.database), { recursive: true });
  }

  await AppDataSource.initialize();
  await AppDataSource.runMigrations({ transaction: 'all' });

  const store = new TypeOrmFixFlowStore(AppDataSource);
  const summary = await seedFixFlowStore(store, { reset: true });

  const dispatchers = await store.listUsersByRole(Role.DISPATCHER);
  const technicians = await store.listUsersByRole(Role.TECHNICIAN);
  const requesters = await store.listUsersByRole(Role.REQUESTER);
  const categories = await store.listCategories(false);

  logger.log(
    `[${FIXFLOW_STORE} -> ${options.type.toUpperCase()}] Seed complete: ${summary.categories} categories, ${summary.users} users, ${summary.requests} requests, ${summary.feedbacks} feedback records.`,
  );
  logger.log(`Demo password for all seeded accounts: ${DEMO_PASSWORD}`);
  logger.log(
    `Dispatchers: ${dispatchers.map((u) => `${u.email} (id=${u.id})`).join(', ')}`,
  );
  logger.log(
    `Technicians: ${technicians
      .map((u) => `${u.email} (id=${u.id}, categories=[${u.supportedCategoryIds.join(',')}])`)
      .join(', ')}`,
  );
  logger.log(
    `Requesters: ${requesters.map((u) => `${u.email} (id=${u.id})`).join(', ')}`,
  );
  logger.log(
    `Categories: ${categories.map((c) => `${c.id}:${c.name}`).join(', ')}`,
  );

  await AppDataSource.destroy();
}

runSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
