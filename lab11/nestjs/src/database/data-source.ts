import 'reflect-metadata';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { DataSource, DataSourceOptions } from 'typeorm';
import { Product } from '../products/entities/product.entity';
import { Customer } from '../customers/entities/customer.entity';
import { Order } from '../orders/entities/order.entity';
import { OrderItem } from '../orders/entities/order-item.entity';
import { InitialEcommerceSchema1700000000000 } from './migrations/1700000000000-InitialEcommerceSchema';

dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env') });

export function getDataSourceOptions(): DataSourceOptions {
  const dbType = (process.env.DB_TYPE || 'sqlite').toLowerCase();
  const entities = [Product, Customer, Order, OrderItem];
  const migrations = [InitialEcommerceSchema1700000000000];
  const synchronize = process.env.DB_SYNCHRONIZE === 'true';

  if (dbType === 'postgres') {
    return {
      type: 'postgres',
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      username: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
      database: process.env.DB_NAME || 'ecommerce_db',
      entities,
      migrations,
      synchronize,
      logging: process.env.NODE_ENV === 'development' && process.env.DB_LOGGING === 'true',
    };
  }

  const sqliteRelPath = process.env.DB_SQLITE_PATH || './data/ecommerce.sqlite';
  const sqliteAbsPath = path.isAbsolute(sqliteRelPath)
    ? sqliteRelPath
    : path.resolve(__dirname, '..', '..', sqliteRelPath);

  return {
    type: 'sqlite',
    database: sqliteAbsPath,
    entities,
    migrations,
    synchronize,
    logging: process.env.NODE_ENV === 'development' && process.env.DB_LOGGING === 'true',
  };
}

export const AppDataSource = new DataSource(getDataSourceOptions());
