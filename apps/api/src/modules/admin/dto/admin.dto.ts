import { Type } from 'class-transformer';
import { IsDateString, IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class AuditLogQuery {
  @IsOptional() @IsString() entityType?: string;
  @IsOptional() @IsString() entityId?: string;
  @IsOptional() @IsString() actorUserId?: string;
  @IsOptional() @IsString() action?: string;
  @IsOptional() @IsDateString() from?: string;
  @IsOptional() @IsDateString() to?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) pageSize?: number = 25;
}

export class AdminUsersQuery {
  @IsOptional() @IsString() q?: string;
  @IsOptional() @IsString() role?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) pageSize?: number = 20;
}

export class VerificationQueueQuery {
  @IsOptional() @IsIn(['blood-bank', 'hospital', 'all']) type?: 'blood-bank' | 'hospital' | 'all' = 'all';
  @IsOptional() @IsIn(['OPEN', 'PENDING', 'UNDER_REVIEW', 'VERIFIED', 'REJECTED', 'SUSPENDED'])
  status?: string = 'OPEN';
}

export class EmergencyMonitorQuery {
  @IsOptional() @IsString() status?: string;
  @IsOptional() @IsString() cityId?: string;
  @IsOptional() @IsIn(['CRITICAL', 'URGENT', 'ROUTINE']) urgency?: string;
}

export class RunJobDto {
  @IsIn(['expiry-scan', 'snapshot', 'low-stock', 'expire-reservations', 'expire-requests'])
  job!: string;
}
