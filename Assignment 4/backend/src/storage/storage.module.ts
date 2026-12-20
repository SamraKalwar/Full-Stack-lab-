import { Inject, Module, OnModuleInit } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { FIXFLOW_STORE } from '../common/constants/tokens';
import { Role } from '../common/enums/role.enum';
import { DatabaseModule } from '../database/database.module';
import { CategoryEntity } from '../database/entities/category.entity';
import { FeedbackEntity } from '../database/entities/feedback.entity';
import { ServiceRequestEntity } from '../database/entities/service-request.entity';
import { StatusHistoryEntity } from '../database/entities/status-history.entity';
import { UserEntity } from '../database/entities/user.entity';
import { FixFlowStore } from './fixflow-store.interface';
import { seedFixFlowStore } from './seed-data';
import { TypeOrmFixFlowStore } from './typeorm-fixflow.store';

@Module({
  imports: [
    DatabaseModule,
    TypeOrmModule.forFeature([
      CategoryEntity,
      UserEntity,
      ServiceRequestEntity,
      StatusHistoryEntity,
      FeedbackEntity,
    ]),
  ],
  providers: [
    {
      provide: FIXFLOW_STORE,
      inject: [DataSource],
      useFactory: (dataSource: DataSource) => new TypeOrmFixFlowStore(dataSource),
    },
  ],
  exports: [FIXFLOW_STORE],
})
export class StorageModule implements OnModuleInit {
  constructor(@Inject(FIXFLOW_STORE) private readonly store: FixFlowStore) {}

  async onModuleInit(): Promise<void> {
    if (process.env.AUTO_SEED !== 'false') {
      const dispatchers = await this.store.listUsersByRole(Role.DISPATCHER);
      if (dispatchers.length === 0) {
        await seedFixFlowStore(this.store, { reset: false });
      }
    }
  }
}
