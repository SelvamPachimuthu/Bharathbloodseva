import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedPrincipal } from '../auth.types';

export const CurrentUser = createParamDecorator(
  (data: keyof AuthenticatedPrincipal | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<Request & { principal?: AuthenticatedPrincipal }>();
    const principal = request.principal;
    if (!principal) return undefined;
    return data ? principal[data] : principal;
  },
);
