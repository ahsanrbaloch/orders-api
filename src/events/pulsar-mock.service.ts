import { Injectable, Logger } from '@nestjs/common';
import { EventEnvelope } from './event-envelope.interface';

@Injectable()
export class PulsarMockService {
  private readonly logger = new Logger('PulsarMock');

  async publish(topic: string, envelope: EventEnvelope): Promise<void> {
    this.logger.log(
      `📤 Publishing event to topic "${topic}": ${JSON.stringify(envelope, null, 2)}`,
    );
    return Promise.resolve();
  }
}
