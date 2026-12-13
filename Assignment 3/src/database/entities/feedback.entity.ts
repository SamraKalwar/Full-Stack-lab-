import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { ServiceRequestEntity } from './service-request.entity';
import { UserEntity } from './user.entity';

const DATE_COL_TYPE =
  (process.env.DB_TYPE || 'sqlite').toLowerCase() === 'postgres' ? 'timestamp' : 'datetime';

@Entity({ name: 'feedbacks' })
export class FeedbackEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'integer', unique: true })
  requestId!: number;

  @ManyToOne(() => ServiceRequestEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'requestId' })
  request!: ServiceRequestEntity;

  @Column({ type: 'integer' })
  requesterId!: number;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'requesterId' })
  requester!: UserEntity;

  @Column({ type: 'integer' })
  technicianId!: number;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'technicianId' })
  technician!: UserEntity;

  @Column({ type: 'integer' })
  rating!: number;

  @Column({ type: 'text', nullable: true })
  comment!: string | null;

  @Column({ type: DATE_COL_TYPE })
  createdAt!: Date;
}
