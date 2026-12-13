import { MigrationInterface, QueryRunner, Table, TableForeignKey } from 'typeorm';

export class InitialEcommerceSchema1700000000000 implements MigrationInterface {
  name = 'InitialEcommerceSchema1700000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const isPostgres = queryRunner.connection.options.type === 'postgres';
    const timestampType = isPostgres ? 'timestamp' : 'datetime';
    const nowDefault = isPostgres ? 'CURRENT_TIMESTAMP' : "(datetime('now'))";

    // 1. Products Table
    await queryRunner.createTable(
      new Table({
        name: 'products',
        columns: [
          {
            name: 'id',
            type: 'integer',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          },
          { name: 'name', type: 'varchar', length: '150', isNullable: false },
          { name: 'category', type: 'varchar', length: '100', default: "'General'" },
          { name: 'price', type: 'float', isNullable: false },
          { name: 'stock', type: 'integer', default: 0 },
          { name: 'createdAt', type: timestampType, default: nowDefault },
          { name: 'updatedAt', type: timestampType, default: nowDefault },
        ],
      }),
      true,
    );

    // 2. Customers Table
    await queryRunner.createTable(
      new Table({
        name: 'customers',
        columns: [
          {
            name: 'id',
            type: 'integer',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          },
          { name: 'name', type: 'varchar', length: '150', isNullable: false },
          { name: 'email', type: 'varchar', length: '150', isUnique: true, isNullable: false },
          { name: 'phone', type: 'varchar', length: '50', default: "''" },
          { name: 'city', type: 'varchar', length: '100', default: "''" },
          { name: 'createdAt', type: timestampType, default: nowDefault },
          { name: 'updatedAt', type: timestampType, default: nowDefault },
        ],
      }),
      true,
    );

    // 3. Orders Table
    await queryRunner.createTable(
      new Table({
        name: 'orders',
        columns: [
          {
            name: 'id',
            type: 'integer',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          },
          { name: 'customerId', type: 'integer', isNullable: false },
          { name: 'totalAmount', type: 'float', isNullable: false },
          { name: 'status', type: 'varchar', length: '30', default: "'confirmed'" },
          { name: 'createdAt', type: timestampType, default: nowDefault },
          { name: 'updatedAt', type: timestampType, default: nowDefault },
        ],
      }),
      true,
    );

    await queryRunner.createForeignKey(
      'orders',
      new TableForeignKey({
        name: 'FK_orders_customer',
        columnNames: ['customerId'],
        referencedTableName: 'customers',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );

    // 4. Order Items Table
    await queryRunner.createTable(
      new Table({
        name: 'order_items',
        columns: [
          {
            name: 'id',
            type: 'integer',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          },
          { name: 'orderId', type: 'integer', isNullable: false },
          { name: 'productId', type: 'integer', isNullable: false },
          { name: 'productName', type: 'varchar', length: '150', isNullable: false },
          { name: 'quantity', type: 'integer', isNullable: false },
          { name: 'unitPrice', type: 'float', isNullable: false },
        ],
      }),
      true,
    );

    await queryRunner.createForeignKey(
      'order_items',
      new TableForeignKey({
        name: 'FK_order_items_order',
        columnNames: ['orderId'],
        referencedTableName: 'orders',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createForeignKey(
      'order_items',
      new TableForeignKey({
        name: 'FK_order_items_product',
        columnNames: ['productId'],
        referencedTableName: 'products',
        referencedColumnNames: ['id'],
        onDelete: 'RESTRICT',
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('order_items', true);
    await queryRunner.dropTable('orders', true);
    await queryRunner.dropTable('customers', true);
    await queryRunner.dropTable('products', true);
  }
}
