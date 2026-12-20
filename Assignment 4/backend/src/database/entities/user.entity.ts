import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToMany,
  JoinTable,
} from 'typeorm';
import { Role } from '../../common/enums/role.enum';
import { CategoryEntity } from './category.entity';

const DATE_COL_TYPE =
  (process.env.DB_TYPE || 'sqlite').toLowerCase() === 'postgres' ? 'timestamp' : 'datetime';

@Entity({ name: 'users' })
export class UserEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 150 })
  fullName!: string;

  @Column({ type: 'varchar', length: 150, unique: true })
  email!: string;

  @Column({ type: 'varchar', length: 255 })
  passwordHash!: string;

  @Column({ type: 'varchar', length: 30 })
  role!: Role;

  @ManyToMany(() => CategoryEntity, { eager: true })
  @JoinTable({
    name: 'user_supported_categories',
    joinColumn: { name: 'userId', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'categoryId', referencedColumnName: 'id' },
  })
  supportedCategories!: CategoryEntity[];

  @Column({ type: DATE_COL_TYPE })
  createdAt!: Date;
}
