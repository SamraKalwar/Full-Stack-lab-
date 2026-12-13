import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
} from 'typeorm';

export class InitialFixFlowSchema1700000000000 implements MigrationInterface {
  name = 'InitialFixFlowSchema1700000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const isPostgres = queryRunner.connection.options.type === 'postgres';
    const timestampType = isPostgres ? 'timestamp' : 'datetime';
    const nowDefault = isPostgres ? 'CURRENT_TIMESTAMP' : "(datetime('now'))";

    // 1. Categories
    await queryRunner.createTable(
      new Table({
        name: 'categories',
        columns: [
          {
            name: 'id',
            type: 'integer',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          },
          { name: 'name', type: 'varchar', length: '120', isUnique: true, isNullable: false },
          { name: 'description', type: 'text', isNullable: false },
          { name: 'active', type: 'boolean', default: true },
          { name: 'createdAt', type: timestampType, default: nowDefault },
          { name: 'updatedAt', type: timestampType, default: nowDefault },
        ],
      }),
      true,
    );

    // 2. Users
    await queryRunner.createTable(
      new Table({
        name: 'users',
        columns: [
          {
            name: 'id',
            type: 'integer',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          },
          { name: 'fullName', type: 'varchar', length: '150', isNullable: false },
          { name: 'email', type: 'varchar', length: '150', isUnique: true, isNullable: false },
          { name: 'passwordHash', type: 'varchar', length: '255', isNullable: false },
          { name: 'role', type: 'varchar', length: '30', isNullable: false },
          { name: 'createdAt', type: timestampType, default: nowDefault },
        ],
      }),
      true,
    );

    // 3. Join Table: user_supported_categories
    await queryRunner.createTable(
      new Table({
        name: 'user_supported_categories',
        columns: [
          { name: 'userId', type: 'integer', isPrimary: true },
          { name: 'categoryId', type: 'integer', isPrimary: true },
        ],
      }),
      true,
    );

    await queryRunner.createForeignKey(
      'user_supported_categories',
      new TableForeignKey({
        name: 'FK_usc_user',
        columnNames: ['userId'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createForeignKey(
      'user_supported_categories',
      new TableForeignKey({
        name: 'FK_usc_category',
        columnNames: ['categoryId'],
        referencedTableName: 'categories',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );

    // 4. Service Requests
    await queryRunner.createTable(
      new Table({
        name: 'service_requests',
        columns: [
          {
            name: 'id',
            type: 'integer',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          },
          { name: 'title', type: 'varchar', length: '200', isNullable: false },
          { name: 'description', type: 'text', isNullable: false },
          { name: 'categoryId', type: 'integer', isNullable: false },
          { name: 'building', type: 'varchar', length: '120', isNullable: false },
          { name: 'room', type: 'varchar', length: '120', isNullable: false },
          { name: 'priority', type: 'varchar', length: '20', isNullable: false },
          { name: 'requesterId', type: 'integer', isNullable: false },
          { name: 'assignedTechnicianId', type: 'integer', isNullable: true },
          { name: 'lastResolvedByTechnicianId', type: 'integer', isNullable: true },
          { name: 'status', type: 'varchar', length: '30', isNullable: false },
          { name: 'resolutionNote', type: 'text', isNullable: true },
          { name: 'createdAt', type: timestampType, default: nowDefault },
          { name: 'updatedAt', type: timestampType, default: nowDefault },
        ],
      }),
      true,
    );

    await queryRunner.createForeignKey(
      'service_requests',
      new TableForeignKey({
        name: 'FK_sr_category',
        columnNames: ['categoryId'],
        referencedTableName: 'categories',
        referencedColumnNames: ['id'],
        onDelete: 'RESTRICT',
      }),
    );

    await queryRunner.createForeignKey(
      'service_requests',
      new TableForeignKey({
        name: 'FK_sr_requester',
        columnNames: ['requesterId'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createForeignKey(
      'service_requests',
      new TableForeignKey({
        name: 'FK_sr_assigned_tech',
        columnNames: ['assignedTechnicianId'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'SET NULL',
      }),
    );

    await queryRunner.createForeignKey(
      'service_requests',
      new TableForeignKey({
        name: 'FK_sr_resolved_tech',
        columnNames: ['lastResolvedByTechnicianId'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'SET NULL',
      }),
    );

    // 5. Status History
    await queryRunner.createTable(
      new Table({
        name: 'status_history',
        columns: [
          {
            name: 'id',
            type: 'integer',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          },
          { name: 'requestId', type: 'integer', isNullable: false },
          { name: 'oldStatus', type: 'varchar', length: '30', isNullable: true },
          { name: 'newStatus', type: 'varchar', length: '30', isNullable: false },
          { name: 'actorId', type: 'integer', isNullable: false },
          { name: 'timestamp', type: timestampType, default: nowDefault },
          { name: 'note', type: 'text', isNullable: true },
        ],
      }),
      true,
    );

    await queryRunner.createForeignKey(
      'status_history',
      new TableForeignKey({
        name: 'FK_sh_request',
        columnNames: ['requestId'],
        referencedTableName: 'service_requests',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createForeignKey(
      'status_history',
      new TableForeignKey({
        name: 'FK_sh_actor',
        columnNames: ['actorId'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );

    // 6. Feedbacks
    await queryRunner.createTable(
      new Table({
        name: 'feedbacks',
        columns: [
          {
            name: 'id',
            type: 'integer',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          },
          { name: 'requestId', type: 'integer', isUnique: true, isNullable: false },
          { name: 'requesterId', type: 'integer', isNullable: false },
          { name: 'technicianId', type: 'integer', isNullable: false },
          { name: 'rating', type: 'integer', isNullable: false },
          { name: 'comment', type: 'text', isNullable: true },
          { name: 'createdAt', type: timestampType, default: nowDefault },
        ],
      }),
      true,
    );

    await queryRunner.createForeignKey(
      'feedbacks',
      new TableForeignKey({
        name: 'FK_fb_request',
        columnNames: ['requestId'],
        referencedTableName: 'service_requests',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createForeignKey(
      'feedbacks',
      new TableForeignKey({
        name: 'FK_fb_requester',
        columnNames: ['requesterId'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createForeignKey(
      'feedbacks',
      new TableForeignKey({
        name: 'FK_fb_technician',
        columnNames: ['technicianId'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('feedbacks', true);
    await queryRunner.dropTable('status_history', true);
    await queryRunner.dropTable('service_requests', true);
    await queryRunner.dropTable('user_supported_categories', true);
    await queryRunner.dropTable('users', true);
    await queryRunner.dropTable('categories', true);
  }
}
