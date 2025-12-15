import { MigrationInterface, QueryRunner, TableIndex } from 'typeorm';

export class CreateIndexes1705000000003 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createIndex(
      'orders',
      new TableIndex({
        name: 'idx_orders_tenant_created_id',
        columnNames: ['tenant_id', 'created_at', 'id'],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropIndex('orders', 'idx_orders_tenant_created_id');
  }
}
