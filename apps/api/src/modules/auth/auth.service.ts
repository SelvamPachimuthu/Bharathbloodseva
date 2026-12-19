import { Injectable, Logger, OnModuleInit, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Membership, Tenant, User } from '@prisma/client';
import { permissionsForRoles, type Permission, type Role } from '@raktasetu/shared';
import { createRemoteJWKSet, jwtVerify, SignJWT, type JWTVerifyGetKey } from 'jose';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { AuthenticatedPrincipal, CentralTokenClaims, MembershipWithTenant } from '../../common/auth/auth.types';

const DEV_SECRET_FALLBACK = 'raktasetu-local-dev-secret';

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);
  private jwks?: JWTVerifyGetKey;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  onModuleInit() {
    const jwksUri = this.config.get<string>('CENTRAL_JWKS_URI');
    if (jwksUri) {
      this.jwks = createRemoteJWKSet(new URL(jwksUri));
    } else if (this.isProduction() && !this.demoLoginEnabled()) {
      throw new Error('CENTRAL_JWKS_URI is required in production');
    } else {
      this.logger.warn('CENTRAL_JWKS_URI not set – using local HS256 dev tokens only');
    }
  }

  private isProduction(): boolean {
    return this.config.get<string>('NODE_ENV') === 'production';
  }

  /**
   * Explicit opt-in for demo deployments that run with NODE_ENV=production
   * but have no central identity provider. NEVER enable on a real deployment
   * holding real patient or donor data.
   */
  private demoLoginEnabled(): boolean {
    return this.config.get<string>('DEMO_LOGIN_ENABLED') === 'true';
  }

  async verifyToken(token: string): Promise<CentralTokenClaims> {
    if (this.jwks) {
      const { payload } = await jwtVerify(token, this.jwks, {
        issuer: this.config.get<string>('CENTRAL_ISSUER') || undefined,
        audience: this.config.get<string>('CENTRAL_AUDIENCE') || undefined,
        algorithms: ['RS256', 'ES256', 'EdDSA'],
      });
      return payload as unknown as CentralTokenClaims;
    }

    if (this.isProduction() && !this.demoLoginEnabled()) {
      throw new UnauthorizedException('Identity provider not configured');
    }

    const secret = this.config.get<string>('JWT_LOCAL_SECRET') || DEV_SECRET_FALLBACK;
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret), {
      algorithms: ['HS256'],
    });
    return payload as unknown as CentralTokenClaims;
  }

  /** Dev-only token issuer. Never reachable in production. */
  async issueDevToken(input: {
    centralUserId: string;
    email?: string;
    name?: string;
    tenantId?: string;
  }): Promise<{ accessToken: string; expiresIn: number }> {
    if (this.isProduction() && !this.demoLoginEnabled()) {
      throw new UnauthorizedException('Dev tokens are disabled');
    }
    const secret = this.config.get<string>('JWT_LOCAL_SECRET') || DEV_SECRET_FALLBACK;
    const expiresIn = 60 * 60 * 12;
    const accessToken = await new SignJWT({
      email: input.email,
      name: input.name ?? input.centralUserId,
      tenant_id: input.tenantId,
      roles: ['PATIENT'],
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(input.centralUserId)
      .setIssuedAt()
      .setIssuer(this.config.get<string>('CENTRAL_ISSUER') ?? 'raktasetu-local')
      .setExpirationTime(`${expiresIn}s`)
      .sign(new TextEncoder().encode(secret));
    return { accessToken, expiresIn };
  }

  /**
   * Projects central identity claims into the local user, resolves memberships
   * and computes effective roles/permissions.
   */
  async buildPrincipal(claims: CentralTokenClaims, requestedTenant?: string | null): Promise<AuthenticatedPrincipal> {
    const user = await this.syncUser(claims);

    const memberships = (await this.prisma.membership.findMany({
      where: { userId: user.id, isActive: true },
      include: { tenant: true },
      orderBy: { createdAt: 'asc' },
    })) as MembershipWithTenant[];

    const donorProfile = await this.prisma.donorProfile.findUnique({ where: { userId: user.id } });

    const roleSet = new Set<Role>();
    for (const m of memberships) roleSet.add(m.role as Role);
    if (donorProfile) roleSet.add('DONOR');
    if (roleSet.size === 0) roleSet.add('PATIENT');
    const roles = Array.from(roleSet) as Role[];
    const permissions = permissionsForRoles(roles) as Permission[];

    const activeTenantId = this.resolveTenant(memberships, requestedTenant ?? claims.tenant_id ?? null);
    const activeMembership = memberships.find((m) => m.tenantId === activeTenantId) ?? null;

    return { user, memberships, roles, permissions, activeTenantId, activeMembership, claims };
  }

  private resolveTenant(memberships: MembershipWithTenant[], requested?: string | null): string | null {
    if (!requested) return memberships[0]?.tenantId ?? null;
    const match = memberships.find((m) => m.tenantId === requested || m.tenant.slug === requested);
    return match?.tenantId ?? memberships[0]?.tenantId ?? null;
  }

  private async syncUser(claims: CentralTokenClaims): Promise<User> {
    const existing = await this.prisma.user.findUnique({ where: { centralUserId: claims.sub } });
    if (existing) {
      return this.prisma.user.update({
        where: { id: existing.id },
        data: { lastLoginAt: new Date() },
      });
    }

    // Preserve uniqueness on email/phone if another projection already owns it.
    let email = claims.email ?? null;
    let phone = claims.phone ?? null;
    if (email) {
      const clash = await this.prisma.user.findUnique({ where: { email } });
      if (clash) email = null;
    }
    if (phone) {
      const clash = await this.prisma.user.findUnique({ where: { phone } });
      if (clash) phone = null;
    }

    return this.prisma.user.create({
      data: {
        centralUserId: claims.sub,
        email,
        phone,
        fullName: claims.name ?? claims.email ?? 'RaktaSetu User',
        lastLoginAt: new Date(),
      },
    });
  }
}
