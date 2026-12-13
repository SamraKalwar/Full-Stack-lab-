import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

const DATE_COL_TYPE =
  (process.env.DB_TYPE || 'sqlite').toLowerCase() === 'postgres' ? 'timestamp' : 'datetime';

@Entity({ name: 'categories' })
export class CategoryEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 120, unique: true })
  name!: string;

  @Column({ type: 'text' })
  description!: string;

  @Column({ type: 'boolean', default: true })
  active!: boolean;

  @Column({ type: DATE_COL_TYPE })
  createdAt!: Date;

  @Column({ type: DATE_COL_TYPE })
  updatedAt!: Date;
}
