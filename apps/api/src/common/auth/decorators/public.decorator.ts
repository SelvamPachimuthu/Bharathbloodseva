import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Marks an endpoint as reachable without a token. If a token is present the
 * guard still populates `request.principal` (used by donor registration).
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
