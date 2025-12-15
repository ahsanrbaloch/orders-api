import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable, from } from 'rxjs';
import { map, switchMap } from 'rxjs/operators';
import { v4 as uuidv4 } from 'uuid';
import { CorrelationContextService } from '../storage/correlation-context';

@Injectable()
export class CorrelationIdInterceptor implements NestInterceptor {
  constructor(
    private readonly correlationContext: CorrelationContextService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const response = context.switchToHttp().getResponse();
    const correlationId = request.headers['x-request-id'] || uuidv4();

    response.setHeader('X-Request-ID', correlationId);

    return from(
      Promise.resolve(
        this.correlationContext.run(correlationId, () =>
          next.handle().toPromise(),
        ),
      ),
    ).pipe(
      switchMap((data) => {
        if (data instanceof Observable) {
          return data;
        }
        return from([data]);
      }),
    );
  }
}
