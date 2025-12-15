import { Injectable } from '@nestjs/common';
import { AsyncLocalStorage } from 'async_hooks';

@Injectable()
export class CorrelationContextService {
  private readonly storage = new AsyncLocalStorage<Map<string, any>>();

  run<T>(correlationId: string, callback: () => T): T {
    const store = new Map();
    store.set('correlationId', correlationId);
    return this.storage.run(store, callback);
  }

  getCorrelationId(): string | undefined {
    return this.storage.getStore()?.get('correlationId');
  }
}
