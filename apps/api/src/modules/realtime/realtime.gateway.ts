import { Logger } from '@nestjs/common';
import { OnGatewayConnection, OnGatewayInit, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { AuthService } from '../auth/auth.service';
import { RealtimeService } from './realtime.service';

@WebSocketGateway({ namespace: 'realtime', cors: { origin: true, credentials: true } })
export class RealtimeGateway implements OnGatewayInit, OnGatewayConnection {
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly realtime: RealtimeService,
    private readonly auth: AuthService,
  ) {}

  afterInit() {
    this.realtime.attach(this.server);
  }

  async handleConnection(client: Socket) {
    try {
      const headerToken =
        typeof client.handshake.headers.authorization === 'string'
          ? client.handshake.headers.authorization.replace(/^Bearer\s+/i, '')
          : undefined;
      const token = (client.handshake.auth?.token as string | undefined) ?? headerToken;
      if (!token) throw new Error('missing token');

      const claims = await this.auth.verifyToken(token);
      const requestedTenant = client.handshake.headers['x-tenant-id'];
      const principal = await this.auth.buildPrincipal(
        claims,
        typeof requestedTenant === 'string' ? requestedTenant : undefined,
      );

      client.data.principal = principal;
      client.join(`user:${principal.user.id}`);
      if (principal.activeTenantId) client.join(`tenant:${principal.activeTenantId}`);
      for (const membership of principal.memberships) {
        if (membership.facilityId) client.join(`facility:${membership.facilityId}`);
      }
    } catch (error) {
      this.logger.debug(`WS auth failed: ${(error as Error).message}`);
      client.disconnect(true);
    }
  }
}
