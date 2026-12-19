import { Injectable, NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { NextFunction, Request, Response } from 'express';

@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(request: Request, response: Response, next: NextFunction) {
    const incoming = request.header('x-request-id');
    request.requestId = incoming && incoming.length <= 128 ? incoming : randomUUID();
    response.setHeader('x-request-id', request.requestId);
    next();
  }
}
