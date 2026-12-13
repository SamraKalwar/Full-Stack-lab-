import * as fs from 'fs';
import * as path from 'path';
import { AppDataSource } from './data-source';

async function checkDatabase(): Promise<void> {
  const options = AppDataSource.options;
  if (options.type === 'sqlite' && typeof options.database === 'string') {
    fs.mkdirSync(path.dirname(options.database), { recursive: true });
  }

  console.log(`[db:check] Checking ${options.type.toUpperCase()} database connection...`);
  try {
    await AppDataSource.initialize();
    await AppDataSource.query('SELECT 1');

    const queryRunner = AppDataSource.createQueryRunner();
    const expectedTables = [
      'categories',
      'users',
      'user_supported_categories',
      'service_requests',
      'status_history',
      'feedbacks',
    ];
    const existing: string[] = [];
    for (const table of expectedTables) {
      if (await queryRunner.hasTable(table)) {
        existing.push(table);
      }
    }
    await queryRunner.release();

    console.log('[db:check] Database connection verified successfully.');
    console.log(`[db:check] Driver: ${options.type}`);
    if (options.type === 'sqlite') {
      console.log(`[db:check] File: ${options.database}`);
    } else {
      console.log(`[db:check] Database: ${(options as any).database}@${(options as any).host}`);
    }
    console.log(
      `[db:check] Existing tables (${existing.length}/${expectedTables.length}): ${
        existing.join(', ') || 'none (run npm run db:migrate)'
      }`,
    );

    await AppDataSource.destroy();
    process.exit(0);
  } catch (err: any) {
    console.error('[db:check] Database check failed:', err?.message || err);
    process.exit(1);
  }
}

checkDatabase();
