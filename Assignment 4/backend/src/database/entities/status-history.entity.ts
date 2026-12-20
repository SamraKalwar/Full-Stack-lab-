import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { RequestStatus } from '../../common/enums/request-status.enum';
import { ServiceRequestEntity } from './service-request.entity';
import { UserEntity } from './user.entity';

const DATE_COL_TYPE =
  (process.env.DB_TYPE || 'sqlite').toLowerCase() === 'postgres' ? 'timestamp' : 'datetime';

@Entity({ name: 'status_history' })
export class StatusHistoryEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'integer' })
  requestId!: number;

  @ManyToOne(() => ServiceRequestEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'requestId' })
  request!: ServiceRequestEntity;

  @Column({ type: 'varchar', length: 30, nullable: true })
  oldStatus!: RequestStatus | null;

  @Column({ type: 'varchar', length: 30 })
  newStatus!: RequestStatus;

  @Column({ type: 'integer' })
  actorId!: number;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'actorId' })
  actor!: UserEntity;

  @Column({ type: DATE_COL_TYPE })
  timestamp!: Date;

  @Column({ type: 'text', nullable: true })
  note!: string | null;
}
