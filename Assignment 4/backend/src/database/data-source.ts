import 'reflect-metadata';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { DataSource, DataSourceOptions } from 'typeorm';
import { CategoryEntity } from './entities/category.entity';
import { UserEntity } from './entities/user.entity';
import { ServiceRequestEntity } from './entities/service-request.entity';
import { StatusHistoryEntity } from './entities/status-history.entity';
import { FeedbackEntity } from './entities/feedback.entity';
import { InitialFixFlowSchema1700000000000 } from './migrations/1700000000000-InitialFixFlowSchema';

dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env') });

export function getDataSourceOptions(): DataSourceOptions {
  const dbType = (process.env.DB_TYPE || 'sqlite').toLowerCase();
  const entities = [
    CategoryEntity,
    UserEntity,
    ServiceRequestEntity,
    StatusHistoryEntity,
    FeedbackEntity,
  ];
  const migrations = [InitialFixFlowSchema1700000000000];
  const synchronize = process.env.DB_SYNCHRONIZE === 'true';

  if (dbType === 'postgres') {
    return {
      type: 'postgres',
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      username: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
      database: process.env.DB_NAME || 'fixflow_db',
      entities,
      migrations,
      synchronize,
      migrationsRun: false,
      logging: process.env.DB_LOGGING === 'true',
    };
  }

  const sqliteRelPath = process.env.DB_SQLITE_PATH || './data/fixflow.sqlite';
  const sqliteAbsPath = path.isAbsolute(sqliteRelPath)
    ? sqliteRelPath
    : path.resolve(__dirname, '..', '..', sqliteRelPath);

  return {
    type: 'sqlite',
    database: sqliteAbsPath,
    entities,
    migrations,
    synchronize,
    migrationsRun: false,
    logging: process.env.DB_LOGGING === 'true',
  };
}

export const AppDataSource = new DataSource(getDataSourceOptions());
