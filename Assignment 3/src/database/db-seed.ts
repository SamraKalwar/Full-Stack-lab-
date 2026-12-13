import * as fs from 'fs';
import * as path from 'path';
import { Role } from '../common/enums/role.enum';
import { DEMO_PASSWORD, seedFixFlowStore } from '../storage/seed-data';
import { TypeOrmFixFlowStore } from '../storage/typeorm-fixflow.store';
import { AppDataSource } from './data-source';

async function runDbSeed(): Promise<void> {
  const options = AppDataSource.options;
  if (options.type === 'sqlite' && typeof options.database === 'string') {
    fs.mkdirSync(path.dirname(options.database), { recursive: true });
  }

  console.log(`[db:seed] Connecting to ${options.type.toUpperCase()} database...`);
  try {
    await AppDataSource.initialize();
    await AppDataSource.runMigrations({ transaction: 'all' });

    const store = new TypeOrmFixFlowStore(AppDataSource);
    const summary = await seedFixFlowStore(store, { reset: true });

    const dispatchers = await store.listUsersByRole(Role.DISPATCHER);
    const technicians = await store.listUsersByRole(Role.TECHNICIAN);
    const requesters = await store.listUsersByRole(Role.REQUESTER);
    const categories = await store.listCategories(false);

    console.log(
      `[db:seed] Seed complete: ${summary.categories} categories, ${summary.users} users, ${summary.requests} requests, ${summary.feedbacks} feedback records.`,
    );
    console.log(`[db:seed] Demo password: ${DEMO_PASSWORD}`);
    console.log(
      `[db:seed] Dispatchers: ${dispatchers.map((u) => `${u.email} (id=${u.id})`).join(', ')}`,
    );
    console.log(
      `[db:seed] Technicians: ${technicians
        .map((u) => `${u.email} (id=${u.id}, categories=[${u.supportedCategoryIds.join(',')}])`)
        .join(', ')}`,
    );
    console.log(
      `[db:seed] Requesters: ${requesters.map((u) => `${u.email} (id=${u.id})`).join(', ')}`,
    );
    console.log(
      `[db:seed] Categories: ${categories.map((c) => `${c.id}:${c.name}`).join(', ')}`,
    );

    await AppDataSource.destroy();
    process.exit(0);
  } catch (err: any) {
    console.error('[db:seed] Seeding failed:', err?.message || err);
    process.exit(1);
  }
}

runDbSeed();
