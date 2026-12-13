import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { RequestPriority } from '../../common/enums/request-priority.enum';
import { RequestStatus } from '../../common/enums/request-status.enum';
import { CategoryEntity } from './category.entity';
import { UserEntity } from './user.entity';

const DATE_COL_TYPE =
  (process.env.DB_TYPE || 'sqlite').toLowerCase() === 'postgres' ? 'timestamp' : 'datetime';

@Entity({ name: 'service_requests' })
export class ServiceRequestEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 200 })
  title!: string;

  @Column({ type: 'text' })
  description!: string;

  @Column({ type: 'integer' })
  categoryId!: number;

  @ManyToOne(() => CategoryEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'categoryId' })
  category!: CategoryEntity;

  @Column({ type: 'varchar', length: 120 })
  building!: string;

  @Column({ type: 'varchar', length: 120 })
  room!: string;

  @Column({ type: 'varchar', length: 20 })
  priority!: RequestPriority;

  @Column({ type: 'integer' })
  requesterId!: number;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'requesterId' })
  requester!: UserEntity;

  @Column({ type: 'integer', nullable: true })
  assignedTechnicianId!: number | null;

  @ManyToOne(() => UserEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'assignedTechnicianId' })
  assignedTechnician!: UserEntity | null;

  @Column({ type: 'integer', nullable: true })
  lastResolvedByTechnicianId!: number | null;

  @ManyToOne(() => UserEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'lastResolvedByTechnicianId' })
  lastResolvedByTechnician!: UserEntity | null;

  @Column({ type: 'varchar', length: 30 })
  status!: RequestStatus;

  @Column({ type: 'text', nullable: true })
  resolutionNote!: string | null;

  @Column({ type: DATE_COL_TYPE })
  createdAt!: Date;

  @Column({ type: DATE_COL_TYPE })
  updatedAt!: Date;
}
