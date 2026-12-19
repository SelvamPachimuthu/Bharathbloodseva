import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const status = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;

    let message: string | string[] = 'Internal server error';
    if (exception instanceof HttpException) {
      const payload = exception.getResponse();
      if (typeof payload === 'string') message = payload;
      else if (payload && typeof payload === 'object' && 'message' in payload) {
        const m = (payload as { message: unknown }).message;
        message = Array.isArray(m) ? (m as string[]) : String(m);
      }
    }

    if (status >= 500) {
      this.logger.error(
        `${request.method} ${request.originalUrl} → ${status}: ${(exception as Error)?.message ?? exception}`,
        (exception as Error)?.stack,
      );
      // Hook point for Sentry.captureException(exception).
      if (process.env.NODE_ENV === 'production') message = 'Internal server error';
    }

    response.status(status).json({
      statusCode: status,
      message,
      error: HttpStatus[status],
      requestId: request.requestId ?? null,
      path: request.originalUrl,
      timestamp: new Date().toISOString(),
    });
  }
}
