import * as fs from 'fs';
import * as path from 'path';
import { AppDataSource } from './data-source';

async function runMigrations(): Promise<void> {
  const options = AppDataSource.options;
  if (options.type === 'sqlite' && typeof options.database === 'string') {
    fs.mkdirSync(path.dirname(options.database), { recursive: true });
  }

  console.log(`[db:migrate] Initializing ${options.type.toUpperCase()} data source...`);
  try {
    await AppDataSource.initialize();
    const executed = await AppDataSource.runMigrations({ transaction: 'all' });

    if (executed.length === 0) {
      console.log('[db:migrate] All migrations are already up to date.');
    } else {
      console.log(`[db:migrate] Executed ${executed.length} migration(s):`);
      for (const m of executed) {
        console.log(`  - ${m.name}`);
      }
    }

    await AppDataSource.destroy();
    console.log('[db:migrate] Migration complete.');
    process.exit(0);
  } catch (err: any) {
    console.error('[db:migrate] Migration failed:', err?.message || err);
    process.exit(1);
  }
}

runMigrations();
