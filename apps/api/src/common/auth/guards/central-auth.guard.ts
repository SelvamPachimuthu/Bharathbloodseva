import { CanActivate, ExecutionContext, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { AuthService } from '../../../modules/auth/auth.service';
import type { AuthenticatedPrincipal } from '../auth.types';

export type PrincipalRequest = Request & { principal?: AuthenticatedPrincipal };

export function extractBearerToken(request: Request): string | null {
  const header = request.headers.authorization;
  if (!header) return null;
  const [scheme, token] = header.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) return null;
  return token;
}

/**
 * Verifies central SaaS OIDC tokens. Does not hit the identity provider on
 * every request – JWKS is cached by `jose`.
 */
@Injectable()
export class CentralAuthGuard implements CanActivate {
  private readonly logger = new Logger(CentralAuthGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly authService: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic =
      this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [context.getHandler(), context.getClass()]) ?? false;

    const request = context.switchToHttp().getRequest<PrincipalRequest>();
    const token = extractBearerToken(request);

    if (!token) {
      if (isPublic) return true;
      throw new UnauthorizedException('Missing bearer token');
    }

    try {
      const claims = await this.authService.verifyToken(token);
      request.principal = await this.authService.buildPrincipal(claims, request.header('x-tenant-id'));
      return true;
    } catch (error) {
      if (isPublic) return true;
      this.logger.debug(`Token rejected: ${(error as Error).message}`);
      throw new UnauthorizedException('Invalid or expired token');
    }
  }
}
