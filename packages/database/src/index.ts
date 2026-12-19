export * from '@prisma/client';
import { PrismaClient } from '@prisma/client';

/**
 * Singleton Prisma client. In serverless/worker environments create one per
 * process and share it; never create one per request.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
