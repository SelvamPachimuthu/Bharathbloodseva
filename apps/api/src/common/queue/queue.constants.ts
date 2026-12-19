export const QUEUES = {
  NOTIFICATIONS: 'notifications',
  INVENTORY: 'inventory',
  REQUESTS: 'requests',
  REPORTS: 'reports',
} as const;

export type QueueName = (typeof QUEUES)[keyof typeof QUEUES];

export const JOBS = {
  DISPATCH_NOTIFICATION: 'dispatch-notification',
  SCAN_EXPIRY: 'scan-expiry',
  EXPIRE_RESERVATIONS: 'expire-reservations',
  EXPIRE_REQUESTS: 'expire-requests',
  CHECK_LOW_STOCK: 'check-low-stock',
  MONITOR_FRESHNESS: 'monitor-freshness',
  SNAPSHOT_INVENTORY: 'snapshot-inventory',
  BUILD_REPORT: 'build-report',
} as const;
