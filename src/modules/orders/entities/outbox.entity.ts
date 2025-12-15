import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from 'typeorm';

@Entity('outbox')
export class Outbox {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('text', { name: 'event_type' })
  eventType: string;

  @Column('uuid', { name: 'order_id' })
  orderId: string;

  @Column('text', { name: 'tenant_id' })
  tenantId: string;

  @Column('jsonb')
  payload: Record<string, any>;

  @Column('timestamptz', { name: 'published_at', nullable: true })
  publishedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;
}
