import { HttpStatus } from '@nestjs/common';
import { AppError } from './app.error';

export class NotFoundError extends AppError {
  constructor(
    code: string,
    message: string,
    details: Record<string, any> = {},
  ) {
    super(code, message, HttpStatus.NOT_FOUND, details);
  }
}
