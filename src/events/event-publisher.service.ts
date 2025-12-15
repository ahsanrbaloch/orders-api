import { Injectable } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { EventEnvelope } from './event-envelope.interface';
import { PulsarMockService } from './pulsar-mock.service';
import { CorrelationContextService } from '../common/storage/correlation-context';

@Injectable()
export class EventPublisherService {
  constructor(
    private readonly pulsarMock: PulsarMockService,
    private readonly correlationContext: CorrelationContextService,
  ) {}

  async publish(event: {
    type: string;
    orderId: string;
    tenantId: string;
    data: any;
  }): Promise<void> {
    const envelope: EventEnvelope = {
      id: uuidv4(),
      type: event.type,
      source: 'orders-service',
      tenantId: event.tenantId,
      time: new Date().toISOString(),
      schemaVersion: '1',
      traceId: this.correlationContext.getCorrelationId(),
      data: {
        orderId: event.orderId,
        ...event.data,
      },
    };

    await this.pulsarMock.publish(event.type, envelope);
  }
}
