import { Injectable } from '@nestjs/common';
import type { Server } from 'socket.io';

/**
 * Thin wrapper around the socket.io server so domain services can publish
 * events without depending on the gateway. No-ops in worker processes where
 * no server is attached.
 */
@Injectable()
export class RealtimeService {
  private server?: Server;

  attach(server: Server) {
    this.server = server;
  }

  emitToUser(userId: string, event: string, payload: unknown) {
    this.server?.to(`user:${userId}`).emit(event, payload);
  }

  emitToFacility(facilityId: string, event: string, payload: unknown) {
    this.server?.to(`facility:${facilityId}`).emit(event, payload);
  }

  emitToTenant(tenantId: string, event: string, payload: unknown) {
    this.server?.to(`tenant:${tenantId}`).emit(event, payload);
  }

  emitToRequest(requestId: string, event: string, payload: unknown) {
    this.server?.to(`request:${requestId}`).emit(event, payload);
  }
}
