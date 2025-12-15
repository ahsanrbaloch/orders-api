import { HttpException, HttpStatus } from '@nestjs/common';

export class AppError extends HttpException {
  constructor(
    public readonly code: string,
    message: string,
    statusCode: HttpStatus,
    public readonly details: Record<string, any> = {},
  ) {
    super({ code, message, details }, statusCode);
  }
}
