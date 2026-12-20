import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import * as fs from 'fs';
import * as path from 'path';
import { getDataSourceOptions } from './data-source';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => {
        const options = getDataSourceOptions();
        if (options.type === 'sqlite' && typeof options.database === 'string') {
          fs.mkdirSync(path.dirname(options.database), { recursive: true });
        }
        return {
          ...options,
          migrationsRun: true,
        };
      },
    }),
  ],
})
export class DatabaseModule {}
