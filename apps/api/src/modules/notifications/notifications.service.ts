import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import type { NotificationChannel } from '@prisma/client';
import { Queue } from 'bullmq';
import { JOBS, QUEUES } from '../../common/queue/queue.constants';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { EmailProvider } from './providers/email.provider';
import { PushProvider } from './providers/push.provider';
import { SmsProvider } from './providers/sms.provider';

export interface NotifyInput {
  userIds: string[];
  tenantId?: string | null;
  title: string;
  body: string;
  channels?: NotificationChannel[];
  metadata?: Record<string, unknown>;
}

/**
 * Notification engine. Every delivery is persisted before dispatch so the
 * user can always read it in-app, and push/SMS/email run asynchronously on
 * BullMQ with retries.
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
    private readonly push: PushProvider,
    private readonly sms: SmsProvider,
    private readonly email: EmailProvider,
    @InjectQueue(QUEUES.NOTIFICATIONS) private readonly queue: Queue,
  ) {}

  async notify(input: NotifyInput) {
    const userIds = Array.from(new Set(input.userIds));
    const channels = Array.from(new Set<NotificationChannel>(['IN_APP', ...(input.channels ?? ['PUSH'])]));
    if (userIds.length === 0) return [];

    const created = [];
    for (const userId of userIds) {
      for (const channel of channels) {
        const notification = await this.prisma.withService((tx) =>
          tx.notification.create({
            data: {
              tenantId: input.tenantId ?? null,
              userId,
              channel,
              title: input.title,
              body: input.body,
              metadata: (input.metadata ?? undefined) as never,
            },
          }),
        );
        created.push(notification);

        if (channel === 'IN_APP') {
          await this.prisma.withService((tx) =>
            tx.notification.update({
              where: { id: notification.id },
              data: { status: 'SENT', sentAt: new Date() },
            }),
          );
          this.realtime.emitToUser(userId, 'notification.new', {
            id: notification.id,
            title: input.title,
            body: input.body,
            createdAt: notification.createdAt,
          });
        } else {
          await this.queue.add(
            JOBS.DISPATCH_NOTIFICATION,
            { notificationId: notification.id },
            {
              jobId: `notif-${notification.id}`,
              attempts: 4,
              backoff: { type: 'exponential', delay: 5000 },
              removeOnComplete: { count: 1000 },
              removeOnFail: { count: 5000 },
            },
          );
        }
      }
    }
    return created;
  }

  /** Executed by the BullMQ worker; throws so BullMQ retries transient errors. */
  async dispatch(notificationId: string): Promise<void> {
    const notification = await this.prisma.withService((tx) =>
      tx.notification.findUnique({
        where: { id: notificationId },
        include: { user: { include: { deviceTokens: true } } },
      }),
    );
    if (!notification) throw new NotFoundException(`Notification ${notificationId} not found`);
    if (notification.status === 'SENT' || notification.status === 'DELIVERED' || notification.status === 'READ') {
      return;
    }

    try {
      let providerRef = 'noop';
      switch (notification.channel) {
        case 'PUSH': {
          const tokens = notification.user.deviceTokens;
          if (tokens.length === 0) {
            providerRef = 'no-device-token';
            break;
          }
          const refs: string[] = [];
          let failures = 0;
          for (const device of tokens) {
            try {
              const result = await this.push.send(device.token, notification.title, notification.body, {
                notificationId: notification.id,
                ...(notification.metadata as Record<string, unknown> | null),
              });
              refs.push(result.providerRef);
            } catch (error) {
              failures += 1;
              this.logger.warn(`Push failed for device ${device.id}: ${(error as Error).message}`);
            }
          }
          if (refs.length === 0 && failures > 0) throw new Error('All push deliveries failed');
          providerRef = refs.join(',') || 'no-device-token';
          break;
        }
        case 'SMS': {
          if (!notification.user.phone) {
            providerRef = 'no-phone';
            break;
          }
          providerRef = (await this.sms.send(notification.user.phone, `${notification.title}: ${notification.body}`))
            .providerRef;
          break;
        }
        case 'EMAIL': {
          if (!notification.user.email) {
            providerRef = 'no-email';
            break;
          }
          providerRef = (await this.email.send(notification.user.email, notification.title, notification.body))
            .providerRef;
          break;
        }
        default:
          providerRef = 'in-app';
      }

      await this.prisma.withService((tx) =>
        tx.notification.update({
          where: { id: notification.id },
          data: { status: 'SENT', sentAt: new Date(), providerRef },
        }),
      );
    } catch (error) {
      this.logger.warn(`Dispatch failed for ${notificationId}: ${(error as Error).message}`);
      await this.prisma.withService((tx) =>
        tx.notification.update({ where: { id: notification.id }, data: { status: 'FAILED' } }),
      );
      throw error;
    }
  }

  list(userId: string, unreadOnly = false) {
    return this.prisma.withTenant({ userId }, (tx) =>
      tx.notification.findMany({
        where: { userId, ...(unreadOnly ? { readAt: null } : {}) },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
    );
  }

  async markRead(userId: string, id: string) {
    const result = await this.prisma.withTenant({ userId }, (tx) =>
      tx.notification.updateMany({
        where: { id, userId },
        data: { readAt: new Date(), status: 'READ' },
      }),
    );
    if (result.count === 0) throw new NotFoundException('Notification not found');
    return { id, read: true };
  }

  async markAllRead(userId: string) {
    const result = await this.prisma.withTenant({ userId }, (tx) =>
      tx.notification.updateMany({
        where: { userId, readAt: null },
        data: { readAt: new Date(), status: 'READ' },
      }),
    );
    return { updated: result.count };
  }

  registerDeviceToken(userId: string, token: string, platform: string) {
    return this.prisma.deviceToken.upsert({
      where: { token },
      update: { userId, platform, lastSeenAt: new Date() },
      create: { userId, token, platform },
    });
  }

  async removeDeviceToken(userId: string, token: string) {
    const result = await this.prisma.deviceToken.deleteMany({ where: { userId, token } });
    return { removed: result.count };
  }
}
