import { Module, Global } from '@nestjs/common';
import { EventPublisherService } from './event-publisher.service';
import { PulsarMockService } from './pulsar-mock.service';
import { CorrelationContextService } from '../common/storage/correlation-context';

@Global()
@Module({
  providers: [EventPublisherService, PulsarMockService, CorrelationContextService],
  exports: [EventPublisherService],
})
export class EventsModule {}
