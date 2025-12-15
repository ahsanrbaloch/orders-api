import { HttpStatus } from '@nestjs/common';
import { AppError } from './app.error';

export class PreconditionFailedError extends AppError {
  constructor(
    code: string,
    message: string,
    details: Record<string, any> = {},
  ) {
    super(code, message, HttpStatus.PRECONDITION_FAILED, details);
  }
}
